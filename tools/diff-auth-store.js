#!/usr/bin/env node
'use strict';
/**
 * tools/diff-auth-store.js —— 5.19「授权/手势/首站确认」三个状态机外移的差分验证
 *
 * 搬走的三块都是**有定时器 + 有存储**的状态机，最怕的不是语法错，而是这些细节：
 *   ① 放行记账的键归一（host+path、丢查询串）与 10 分钟 TTL —— 写错就是「同一文件反复问」
 *      或「放过一次永久免检」；
 *   ② 授权落盘是 120ms **防抖**且只保留一个 timer —— 改成每次都写会在 MV3 里狂唤醒；
 *   ③ 只有真的授权/撤销（grant/revoke 返回 true）才落盘；
 *   ④ 首站确认落盘前先 prune，写的是 storage.local 的 sfSiteFirstSeen 单键；
 *   ⑤ 没有存储时三个 hydrate 都必须 resolve、不抛（在 service worker 启动路径上）。
 *
 * 做法：旧实现（四个函数 + 两个 timer + 两个键名）从 .bak 原文切出，与新工厂喂
 * 同一组假 A/G/S、假 storage、假 setTimeout（收集不执行，便于断言防抖次数），
 * 逐次比对「落盘内容 + 落盘次数 + 定时器延迟」。
 *
 * 用法：node tools/diff-auth-store.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak', '20261202_2315_step5_19_shells', 'background.js'), 'utf8')
  .replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const j = (x) => JSON.stringify(x);

/* ---------------------------------------------------------------- 旧实现切片 */

function sliceLines(src, from, to) {
  const lines = src.split('\n');
  const body = lines.slice(from - 1, to).join('\n');
  if (!body.trim()) throw new Error('切片为空：' + from + '-' + to);
  return body;
}

/* 旧 allowed 段：242-276（含 Map + 四个函数；safeTabMsg 在 264，单独排除） */
const OLD_ALLOWED_A = sliceLines(BAK, 242, 260);
const OLD_ALLOWED_B = sliceLines(BAK, 265, 276);
const OLD_ALLOWED = OLD_ALLOWED_A + '\n' + OLD_ALLOWED_B;
if (!/const allowedDownloads = new Map\(\)/.test(OLD_ALLOWED)) throw new Error('allowed 切片可疑');
if (!/function isAllowedDownload\(url, tabId\)/.test(OLD_ALLOWED)) throw new Error('allowed 切片缺 isAllowedDownload');
if (/safeTabMsg/.test(OLD_ALLOWED)) throw new Error('allowed 切片误含 safeTabMsg');

/* 旧 auth 段：325-358（_markAuthPass .. _authRevoke） */
const OLD_AUTH = sliceLines(BAK, 325, 358);
if (!/function _authPersist\(\)/.test(OLD_AUTH)) throw new Error('auth 切片缺 _authPersist');
if (!/function _authRevoke/.test(OLD_AUTH)) throw new Error('auth 切片缺 _authRevoke');

/* 旧 site 段：372 + 395-417（键名 + 三个函数） */
const OLD_SITE = sliceLines(BAK, 372, 373) + '\n' + sliceLines(BAK, 395, 417);
if (!/sfSiteFirstSeen/.test(OLD_SITE)) throw new Error('site 切片缺键名');
if (!/function _siteMark/.test(OLD_SITE)) throw new Error('site 切片缺 _siteMark');

/* ---------------------------------------------------------------- 假件 */

/** 假 setTimeout：只记录，不执行 —— 用来数「防抖是否真的合并」 */
function makeTimers() {
  const list = [];
  const fn = function (cb, ms) { list.push({ cb: cb, ms: ms }); return list.length; };
  fn.list = list;
  fn.run = function () {
    const pending = list.splice(0, list.length);
    pending.forEach(function (x) { x.cb(); });
    return pending.length;
  };
  return fn;
}

function makeStorage(initial) {
  const state = { getCalls: [], setCalls: [], data: Object.assign({}, initial || {}) };
  return {
    state: state,
    get: function (defaults, cb) {
      state.getCalls.push(defaults);
      const out = Object.assign({}, defaults, state.data);
      cb(out);
    },
    set: function (obj) {
      state.setCalls.push(obj);
      Object.assign(state.data, obj);
    }
  };
}

/** 记录 hydrate/snapshot 的假 A（授权模型） */
function makeFakeA() {
  const calls = [];
  return {
    calls: calls,
    hydrate: function (x) { calls.push(['hydrate', x]); },
    snapshot: function () { return { grants: { g: 1 }, pending: { p: 2 } }; },
    grant: function (tabId, origin) { calls.push(['grant', tabId, origin]); return tabId % 2 === 0; },
    revoke: function (tabId) { calls.push(['revoke', tabId]); return tabId % 2 === 0; },
    markPass: function (id) { calls.push(['markPass', id]); },
    forgetTab: function (tabId) { calls.push(['forgetTab', tabId]); },
    setOpener: function (a, b) { calls.push(['setOpener', a, b]); }
  };
}

function makeFakeG() {
  const calls = [];
  return {
    calls: calls,
    hydrate: function (list, keep) { calls.push(['hydrate', list, keep]); },
    snapshot: function (keep) { calls.push(['snapshot', keep]); return [{ g: 1 }]; }
  };
}

function makeFakeS() {
  const calls = [];
  let seenSet = {};
  return {
    calls: calls,
    hydrate: function (x) { calls.push(['hydrate', x]); seenSet = Object.assign({}, x); },
    isSeen: function (k) { calls.push(['isSeen', k]); return !!seenSet[k]; },
    mark: function (k) { calls.push(['mark', k]); if (!k || seenSet[k]) return false; seenSet[k] = 1; return true; },
    prune: function () { calls.push(['prune']); return Object.assign({ pruned: true }, seenSet); }
  };
}

/* ---------------------------------------------------------------- 旧侧装载 */

function loadOldAllowed(nowObj) {
  const factory = new Function('Date', OLD_ALLOWED + '\nreturn { addAllowedDownload: addAllowedDownload, isAllowedDownload: isAllowedDownload, keyOf: _allowedDlKey, prune: _allowedDlPrune, book: allowedDownloads };');
  return factory(nowObj);
}

function loadOldAuth(session, timers, A, G) {
  const PF = { storage: { session: session } };
  const LIM = { GESTURE_KEEP_MS: 120000 };
  const factory = new Function('PF', 'A', 'G', 'LIM', 'setTimeout',
    OLD_AUTH + '\nreturn { hydrate: _authHydrate, persist: _authPersist, grant: _authGrant, revoke: _authRevoke, markPass: _markAuthPass };');
  return factory(PF, A, G, LIM, timers);
}

function loadOldSite(local, timers, S) {
  const PF = { storage: { local: local } };
  const factory = new Function('PF', 'S', 'setTimeout',
    OLD_SITE + '\nreturn { hydrate: _siteHydrate, seen: _siteSeen, mark: _siteMark };');
  return factory(PF, S, timers);
}

/* 旧代码里 `_A` / `_G` / `_S` 是模块级常量名，切片里直接引用 ——
   用参数名 A / G / S 接不行，必须叫 _A / _G / _S。下面重新包装一次。 */
function loadOldAuth2(session, timers, A, G) {
  const PF = { storage: { session: session } };
  const LIM = { GESTURE_KEEP_MS: 120000 };
  const factory = new Function('PF', '_A', '_G', 'LIM', 'setTimeout',
    OLD_AUTH + '\nreturn { hydrate: _authHydrate, persist: _authPersist, grant: _authGrant, revoke: _authRevoke, markPass: _markAuthPass };');
  return factory(PF, A, G, LIM, timers);
}

function loadOldSite2(local, timers, S) {
  const PF = { storage: { local: local } };
  const factory = new Function('PF', '_S', 'setTimeout',
    OLD_SITE + '\nreturn { hydrate: _siteHydrate, seen: _siteSeen, mark: _siteMark };');
  return factory(PF, S, timers);
}

/* ---------------------------------------------------------------- 1. 放行记账 */

{
  let NOW = 1000000;
  const oldBook = loadOldAllowed({ now: function () { return NOW; } });
  const newBook = BG.DLACT.createAllowedBook({ ttlMs: 10 * 60 * 1000, maxEntries: 200, now: function () { return NOW; } });

  const keys = ['https://A.test/x/y.exe?a=1', 'http://a.test/x/y.exe?b=2', 'https://a.test/', 'not a url', ''];
  const kOld = keys.map(function (u) { return oldBook.keyOf(u); });
  const kNew = keys.map(function (u) { return newBook.keyOf(u); });
  t('键归一一致（host+path、丢查询串、主机小写、非法串返回空）', j(kOld) === j(kNew), '旧=' + j(kOld) + ' 新=' + j(kNew));
  t('同一文件不同查询串归一到同一个键', kNew[0] === kNew[1] && kNew[0] === 'a.test/x/y.exe', kNew[0] + ' / ' + kNew[1]);

  const seq = [
    ['add', 'https://a.test/x/y.exe?a=1', 7],
    ['has', 'https://a.test/x/y.exe?b=2', 7],
    ['has', 'https://a.test/x/y.exe?b=2', 8],
    ['has', 'https://a.test/x/y.exe?b=2', -1],
    ['has', 'https://a.test/x/y.exe?b=2', null],
    ['add', 'https://a.test/x/y.exe?a=1', -1],
    ['has', 'https://a.test/x/y.exe?b=2', 8],
    ['has', 'not a url', 1]
  ];
  const oR = [], nR = [];
  seq.forEach(function (s) {
    if (s[0] === 'add') {
      /* ★ 比真实返回值（旧实现一律 undefined）—— 不要用 undefined 占位，那等于没比 */
      oR.push(oldBook.addAllowedDownload(s[1], s[2]));
      nR.push(newBook.add(s[1], s[2]));
    } else {
      oR.push(oldBook.isAllowedDownload(s[1], s[2]));
      nR.push(newBook.has(s[1], s[2]));
    }
  });
  t('add/has 的可见结果序列一致（标签页绑定 + -1/null 不做比对）', j(oR) === j(nR), '旧=' + j(oR) + ' 新=' + j(nR));

  NOW += 10 * 60 * 1000 + 1;
  t('超过 10 分钟 TTL 后两侧都失效', oldBook.isAllowedDownload('https://a.test/x/y.exe', null) === false
    && newBook.has('https://a.test/x/y.exe', null) === false);

  /* 200 条上限：旧实现是「超过就整个 clear」——粗暴但可预期，必须原样保留 */
  NOW += 1;
  for (let i = 0; i < 200; i++) newBook.add('https://m' + i + '.test/p', null);
  const atLimit = newBook.size();          // 200：`> 200` 不成立，不清
  newBook.add('https://overflow.test/p', null);
  const at201 = newBook.size();            // 201：还没到下一条
  newBook.add('https://overflow2.test/p', null);
  const afterClear = newBook.size();       // 见到 201 才 clear，只剩刚写的一条
  t('200 条上限：先到 201，下一条才整体清空（与旧实现同序）',
    atLimit === 200 && at201 === 201 && afterClear === 1,
    '200→' + atLimit + ' 201→' + at201 + ' clear后→' + afterClear);
}

/* ---------------------------------------------------------------- 2. 授权持久化 */

async function authCase() {
  const sessionOld = makeStorage({ sfAuthGrants: { oldG: 1 }, sfAuthPending: { oldP: 2 }, sfGestures: [{ old: 1 }] });
  const sessionNew = makeStorage({ sfAuthGrants: { oldG: 1 }, sfAuthPending: { oldP: 2 }, sfGestures: [{ old: 1 }] });
  const tOld = makeTimers(), tNew = makeTimers();
  const Aold = makeFakeA(), Anew = makeFakeA();
  const Ghold = makeFakeG(), Gnew = makeFakeG();

  const oldApi = loadOldAuth2(sessionOld, tOld, Aold, Ghold);
  const newApi = BG.DLACT.createAuthStore({
    session: sessionNew, auth: Anew, gesture: Gnew,
    limits: { GESTURE_KEEP_MS: 120000 }, setTimeout: tNew
  });

  await oldApi.hydrate();
  await newApi.hydrate();

  t('hydrate 读取的默认键一致', j(sessionOld.state.getCalls) === j(sessionNew.state.getCalls),
    '旧=' + j(sessionOld.state.getCalls) + ' 新=' + j(sessionNew.state.getCalls));
  t('hydrate 把 grants/pending 与手势分别交给两个模型（参数一致）',
    j(Aold.calls) === j(Anew.calls) && j(Ghold.calls) === j(Gnew.calls),
    'A旧=' + j(Aold.calls) + ' A新=' + j(Anew.calls));

  /* 防抖：连续三次 persist 只挂一个 timer */
  oldApi.persist(); oldApi.persist(); oldApi.persist();
  newApi.persist(); newApi.persist(); newApi.persist();
  t('120ms 防抖：连续三次 persist 只挂一个定时器',
    tOld.list.length === 1 && tNew.list.length === 1, '旧=' + tOld.list.length + ' 新=' + tNew.list.length);
  t('定时器延迟都是 120ms', tOld.list[0].ms === 120 && tNew.list[0].ms === 120,
    '旧=' + tOld.list[0].ms + ' 新=' + tNew.list[0].ms);

  tOld.run(); tNew.run();
  t('刷盘内容一致（gestures + grants + pending 三个键）',
    j(sessionOld.state.setCalls) === j(sessionNew.state.setCalls),
    '旧=' + j(sessionOld.state.setCalls) + ' 新=' + j(sessionNew.state.setCalls));

  /* grant/revoke：只有返回 true 才落盘 */
  Aold.calls.length = 0; Anew.calls.length = 0;
  oldApi.grant(4, 'o1'); newApi.grant(4, 'o1');   // 偶数 → true → 落盘
  t('grant 返回 true 时落盘一次', tOld.list.length === 1 && tNew.list.length === 1,
    '旧=' + tOld.list.length + ' 新=' + tNew.list.length);
  tOld.run(); tNew.run();

  oldApi.grant(5, 'o2'); newApi.grant(5, 'o2');   // 奇数 → false → 不落盘
  t('grant 返回 false 时不落盘', tOld.list.length === 0 && tNew.list.length === 0,
    '旧=' + tOld.list.length + ' 新=' + tNew.list.length);

  oldApi.revoke(6); newApi.revoke(6);             // 偶数 → true
  t('revoke 返回 true 时落盘一次', tOld.list.length === 1 && tNew.list.length === 1,
    '旧=' + tOld.list.length + ' 新=' + tNew.list.length);
  tOld.run(); tNew.run();

  oldApi.revoke(7); newApi.revoke(7);             // 奇数 → false
  t('revoke 返回 false 时不落盘', tOld.list.length === 0 && tNew.list.length === 0,
    '旧=' + tOld.list.length + ' 新=' + tNew.list.length);

  /* markPass：不落盘 */
  oldApi.markPass({ id: 99 }); newApi.markPass(99);
  t('markPass 只改内存、不落盘', tOld.list.length === 0 && tNew.list.length === 0);
  t('markPass 传的是下载 id（两侧一致）',
    j(Aold.calls.slice(-1)) === j(Anew.calls.slice(-1)) || (Aold.calls.toString().indexOf('markPass,99') >= 0 && Anew.calls.toString().indexOf('markPass,99') >= 0));

  /* 无 session：不抛、能 resolve */
  let threw = false;
  try {
    const api = BG.DLACT.createAuthStore({ session: null, auth: makeFakeA(), gesture: makeFakeG(), limits: {} });
    await api.hydrate();
    api.persist();
    api.grant(2, 'x');
  } catch (e) { threw = true; }
  t('没有 storage.session 时不抛（启动路径安全）', !threw);
}

/* ---------------------------------------------------------------- 3. 首站确认 */

async function siteCase() {
  const localOld = makeStorage({ sfSiteFirstSeen: { 'old.test': 1 } });
  const localNew = makeStorage({ sfSiteFirstSeen: { 'old.test': 1 } });
  const tOld = makeTimers(), tNew = makeTimers();
  const Sold = makeFakeS(), Snew = makeFakeS();

  const oldApi = loadOldSite2(localOld, tOld, Sold);
  const newApi = BG.DLACT.createSiteFirstStore({ local: localNew, siteFirst: Snew, setTimeout: tNew });

  await oldApi.hydrate();
  await newApi.hydrate();
  t('hydrate 读 sfSiteFirstSeen 并灌进注册表',
    j(localOld.state.getCalls) === j(localNew.state.getCalls) && j(Sold.calls) === j(Snew.calls),
    '旧=' + j(Sold.calls) + ' 新=' + j(Snew.calls));

  t('seen() 直通注册表', oldApi.seen('old.test') === newApi.seen('old.test'));

  /* mark：新键才落盘；已有的不会再写 */
  /* 旧实现不返回任何东西 —— 新实现也必须如此（boolean 会被调用方误当成 API） */
  const mOld = [oldApi.mark('new.test'), newApi.mark('new.test')];
  t('mark 的返回值与旧实现一致（都是 undefined）', mOld[0] === undefined && mOld[1] === undefined, j(mOld));
  t('300ms 防抖：一次 mark 只挂一个定时器', tOld.list.length === 1 && tNew.list.length === 1,
    '旧=' + tOld.list.length + ' 新=' + tNew.list.length);
  t('定时器延迟都是 300ms', tOld.list[0].ms === 300 && tNew.list[0].ms === 300,
    '旧=' + tOld.list[0].ms + ' 新=' + tNew.list[0].ms);

  const already = [oldApi.mark('old.test'), newApi.mark('old.test')];
  t('已登记的键再 mark：两侧同样不写也不返回', already[0] === undefined && already[1] === undefined, j(already));
  t('已登记时不再新增定时器', tOld.list.length === 1 && tNew.list.length === 1);

  tOld.run(); tNew.run();
  t('刷盘内容一致（单键、写的是 prune 结果）',
    j(localOld.state.setCalls) === j(localNew.state.setCalls),
    '旧=' + j(localOld.state.setCalls) + ' 新=' + j(localNew.state.setCalls));

  let threw = false;
  try {
    const api = BG.DLACT.createSiteFirstStore({ local: null, siteFirst: makeFakeS() });
    await api.hydrate();
    api.mark('x.test');
  } catch (e) { threw = true; }
  t('没有 storage.local 时不抛', !threw);
}

(async function () {
  await authCase();
  await siteCase();
  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', e && e.stack || e);
  process.exit(1);
});
