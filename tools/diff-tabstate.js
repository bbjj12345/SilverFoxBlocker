#!/usr/bin/env node
'use strict';
/**
 * tools/diff-tabstate.js —— 5.10 会话状态域搬迁的差分验证
 *
 * 为什么必须差分：会话状态是下载判定的**事实输入**（dangerSrcHost / tainted）。
 *   搬错一个字段（比如 setDanger 丢了 chained 继承、容 release 忘了写 releasedHosts），
 *   页面级的「危险、仍要下载、换跳转链」这些用户可见行为就变了，而现有单测几乎不覆盖。
 *
 * 做法：旧侧**逐字**从 .bak 原文切出每个状态转移的片段（loadState().then 的回调体），
 *   用 new Function 注入外部变量后执行；新侧调 domain/tabstate 的纯函数。
 *   同一个初始 state、同一组参数，比对「产物全文 + 是否落盘」。
 *
 * 用法：node tools/diff-tabstate.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(path.join(ROOT, '.bak', '20261202_0045_step5_10_tabstate_rdap', 'background.js'), 'utf8')
  .replace(/\r\n/g, '\n');
const P = require(path.join(ROOT, 'bg', 'background-main.js')).TABSTATE_PURE;
const STORE = require(path.join(ROOT, 'bg', 'background-main.js')).TABSTATE;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
function j(x) { return JSON.stringify(x); }
function clone(x) { return JSON.parse(JSON.stringify(x)); }
function st(dt, rh) { return { dangerTabs: dt || {}, releasedHosts: rh || {} }; }

/* ---------------------------------------------------------------- 旧片段提取 */

/**
 * 从 .bak 原文里切出「以 marker 所在的那次 loadState().then 回调体」。
 * 不手抄：改一行旧代码，这里拿到的就是改后的那段。
 */
function oldBody(marker) {
  const i = BAK.indexOf(marker);
  if (i < 0) throw new Error('旧片段定位失败：' + marker);
  const start = BAK.lastIndexOf('loadState().then(function (state) {', i);
  if (start < 0) throw new Error('旧片段缺少 loadState 前缀：' + marker);
  const seg = BAK.slice(start, i + 1500);
  const m = seg.match(/loadState\(\)\.then\(function \(state\) \{([\s\S]*?)\n\s*\}\);/);
  if (!m) throw new Error('旧片段切不出来：' + marker);
  return m[1];
}

const BODIES = {
  setDanger: oldBody('const prev = state.dangerTabs[sender.tab.id];'),
  clearChain: oldBody('const t = state.dangerTabs[tabId];\n        if (t && t.chained && !t.released)'),
  release: oldBody('state.dangerTabs[tabId].released = true;'),
  chainTo: oldBody('const prevWasDanger = tab && !tab.released'),
  dropIfHostChanged: oldBody('const tabHost = String(tab.hostname || \'\').toLowerCase();'),
  dropTab: oldBody('if (state.dangerTabs[tabId]) { delete state.dangerTabs[tabId];')
};

/**
 * 执行旧片段。旧实现是「原地改 state + 可能 saveState」，所以传副本进去、记录 save 次数。
 * @returns {{state:object, saved:number, cache:object}}
 */
function runOld(name, env) {
  const body = BODIES[name];
  if (!body) throw new Error('未知片段：' + name);
  const state = clone(env.state || st());
  const cache = clone(env.cache || {});
  const saves = [];
  const fn = new Function(
    'state', 'saveState', 'tabId', 'host', 'prevHost', 'sender', 'msg', 'lastTopUrl', 'url', 'releasedHostsCache',
    body + '\nreturn state;'
  );
  fn(state, function (s) { saves.push(s); }, env.tabId, env.host, env.prevHost,
    env.sender, env.msg, env.lastTopUrl || {}, env.url, cache);
  return { state: state, saved: saves.length, cache: cache };
}

/** 新侧：调 domain 纯函数。release 场景额外复刻编排层的两步 noteReleased。 */
function runNew(name, env) {
  const e = env || {};
  const s = clone(e.state || st());
  if (name === 'setDanger') {
    return P.setDanger(s, { tabId: e.sender.tab.id, hostname: e.msg.hostname || (e.msg.data && e.msg.data.hostname) || '' });
  }
  if (name === 'clearChain') return P.clearChain(s, e.tabId);
  if (name === 'release') return P.release(s, { tabId: e.tabId, host: e.host });
  if (name === 'chainTo') return P.chainTo(s, { tabId: e.tabId, host: e.host, prevHost: e.prevHost });
  if (name === 'dropIfHostChanged') return P.dropIfHostChanged(s, { tabId: e.tabId, host: e.host });
  if (name === 'dropTab') return P.dropTab(s, e.tabId);
  throw new Error('未知片段：' + name);
}

function cmp(name, label, env) {
  const o = runOld(name, env);
  const n = runNew(name, env);
  t('state 一致 · ' + name + ' · ' + label, j(o.state) === j(n.state), 'old=' + j(o.state) + ' new=' + j(n.state));
  t('写盘判定一致 · ' + name + ' · ' + label, (o.saved > 0) === !!n.changed,
    'old.saved=' + o.saved + ' new.changed=' + n.changed);
}

/* ---------------------------------------------------------------- 1) setDanger */
cmp('setDanger', '空状态新建', {
  state: st(), sender: { tab: { id: 5 } }, msg: { hostname: 'A.Example' }
});
cmp('setDanger', '继承 chained', {
  state: st({ 5: { hostname: 'evil.cn', released: false, chained: true } }),
  sender: { tab: { id: 5 } }, msg: { hostname: 'evil2.cn' }
});
cmp('setDanger', '已放行 → 重置为未放行', {
  state: st({ 5: { hostname: 'evil.cn', released: true, chained: false } }),
  sender: { tab: { id: 5 } }, msg: { hostname: 'evil3.cn' }
});
cmp('setDanger', '信封为空 → 回退 data.hostname', {
  state: st(), sender: { tab: { id: 7 } }, msg: { data: { hostname: 'Fallback.CN' } }
});

/* ---------------------------------------------------------------- 2) clearChain */
cmp('clearChain', '污染未放行 → 删除', {
  state: st({ 9: { hostname: 'x.cn', released: false, chained: true } }), tabId: 9
});
cmp('clearChain', '非污染 → 不动', {
  state: st({ 9: { hostname: 'x.cn', released: false, chained: false } }), tabId: 9
});
cmp('clearChain', '已放行 → 不动', {
  state: st({ 9: { hostname: 'x.cn', released: true, chained: true } }), tabId: 9
});
cmp('clearChain', '无记录 → 不动', { state: st(), tabId: 9 });

/* ---------------------------------------------------------------- 3) release */
cmp('release', '标签 + 站点', {
  state: st({ 3: { hostname: 'bad.cn', released: false, chained: true } }), tabId: 3, host: 'bad.cn'
});
cmp('release', '只有站点', { state: st(), tabId: null, host: 'site.cn' });
cmp('release', '只有标签', {
  state: st({ 4: { hostname: 'bad.cn', released: false, chained: false } }), tabId: 4, host: ''
});
cmp('release', '空 host + 空 tab', { state: st(), tabId: null, host: '' });

/* ---------------------------------------------------------------- 4) chainTo */
cmp('chainTo', 'A(危险)→B(新域名)', {
  state: st({ 2: { hostname: 'a.cn', released: false, chained: false } }),
  tabId: 2, host: 'b.cn', prevHost: 'a.cn', lastTopUrl: {}, url: 'https://b.cn/x'
});
cmp('chainTo', '同域名跳转', {
  state: st({ 2: { hostname: 'a.cn', released: false, chained: false } }),
  tabId: 2, host: 'a.cn', prevHost: 'a.cn', lastTopUrl: {}, url: 'https://a.cn/y'
});
cmp('chainTo', '上一页已放行 → 不污染', {
  state: st({ 2: { hostname: 'a.cn', released: true, chained: false } }),
  tabId: 2, host: 'b.cn', prevHost: 'a.cn', lastTopUrl: {}, url: 'https://b.cn/'
});
cmp('chainTo', '无记录 → 不污染', {
  state: st(), tabId: 2, host: 'b.cn', prevHost: 'a.cn', lastTopUrl: {}, url: 'https://b.cn/'
});
cmp('chainTo', '记录域名与上一跳不符 → 不污染', {
  state: st({ 2: { hostname: 'c.cn', released: false, chained: false } }),
  tabId: 2, host: 'b.cn', prevHost: 'a.cn', lastTopUrl: {}, url: 'https://b.cn/'
});

/* ---------------------------------------------------------------- 5) dropIfHostChanged */
cmp('dropIfHostChanged', '换 host → 删记录', {
  state: st({ 6: { hostname: 'a.cn', released: false, chained: true } }), tabId: 6, host: 'b.cn'
});
cmp('dropIfHostChanged', '同 host → 保留', {
  state: st({ 6: { hostname: 'a.cn', released: false, chained: true } }), tabId: 6, host: 'a.cn'
});
cmp('dropIfHostChanged', '无记录 → 不动', { state: st(), tabId: 6, host: 'b.cn' });

/* ---------------------------------------------------------------- 6) dropTab */
cmp('dropTab', '有记录 → 删', { state: st({ 8: { hostname: 'a.cn', released: false, chained: false } }), tabId: 8 });
cmp('dropTab', '无记录 → 不动', { state: st(), tabId: 8 });

/* ---------------------------------------------------------------- 7) isTainted */
{
  const OLD_FN_SRC = (function () {
    const i = BAK.indexOf('function isTainted(state, tabId) {');
    const j2 = BAK.indexOf('\n}', i) + 2;
    return BAK.slice(i, j2);
  })();
  const ctx = { console, Object, String, Number, JSON };
  ctx.self = ctx;
  const vm = require('vm');
  const c = vm.createContext(ctx);
  vm.runInContext(OLD_FN_SRC + '\n;globalThis.__f = isTainted;', c);

  const CASES = [
    ['污染未放行 → true', st({ 1: { hostname: 'a.cn', released: false, chained: true } }), 1],
    ['已放行 → false', st({ 1: { hostname: 'a.cn', released: true, chained: true } }), 1],
    ['非污染 → false', st({ 1: { hostname: 'a.cn', released: false, chained: false } }), 1],
    ['无记录 → false', st(), 1]
  ];
  for (const [label, state, tabId] of CASES) {
    const a = c.__f(state, tabId);
    const b = P.isTainted(state, tabId);
    t('isTainted 一致 · ' + label, a === b, 'old=' + a + ' new=' + b);
  }
}

/* ---------------------------------------------------------------- 8) markTainted */
{
  const i = BAK.indexOf('function markTainted(item, host, state) {');
  const j2 = BAK.indexOf('\n}', i) + 2;
  const OLD_SRC = BAK.slice(i, j2);
  const vm = require('vm');

  function oldMark(item, host, state) {
    const saves = [];
    const c = { console, Object, String, Number, JSON, saveState: function (s) { saves.push(s); } };
    c.self = c;
    const cc = vm.createContext(c);
    vm.runInContext(OLD_SRC + '\n;globalThis.__f = markTainted;', cc);
    const s = clone(state);
    cc.__f(item, host, s);
    return { state: s, saved: saves.length };
  }

  const CASES = [
    ['新建', { tabId: 11 }, 'evil.cn', st()],
    ['host 为空 → 沿用旧 hostname', { tabId: 11 }, '', st({ 11: { hostname: 'old.cn', released: false, chained: false } })],
    ['已放行 → 不动', { tabId: 11 }, 'evil.cn', st({ 11: { hostname: 'old.cn', released: true, chained: false } })],
    ['无效 tabId → 不动', { tabId: -1 }, 'evil.cn', st()]
  ];
  for (const [label, item, host, state] of CASES) {
    const o = oldMark(item, host, state);
    const n = P.markTainted(clone(state), { tabId: item.tabId, host: host });
    t('markTainted 一致 · ' + label, j(o.state) === j(n.state), 'old=' + j(o.state) + ' new=' + j(n.state));
    t('markTainted 写盘判定一致 · ' + label, (o.saved > 0) === !!n.changed, 'old=' + o.saved + ' new=' + n.changed);
  }
}

/* ---------------------------------------------------------------- 9) sourceHostOf */
{
  const i = BAK.indexOf('function sourceHostOf(item, state) {');
  const j2 = BAK.indexOf('\n}', i) + 2;
  const OLD_SRC = BAK.slice(i, j2);
  const vm = require('vm');
  const c = { console, Object, String, Number, JSON, URL: URL, Array: Array };
  c.self = c;
  const cc = vm.createContext(c);
  vm.runInContext(OLD_SRC + '\n;globalThis.__f = sourceHostOf;', cc);

  const hostOf = function (u) { try { return new URL(String(u)).hostname.toLowerCase(); } catch (e) { return ''; } };
  const CASES = [
    ['本标签即危险页', { tabId: 3, initiator: '' }, st({ 3: { hostname: 'evil.cn', released: false, chained: false } })],
    ['referrer 指向危险页', { tabId: -1, referrer: 'https://evil.cn/dl' }, st({ 3: { hostname: 'evil.cn', released: false, chained: false } })],
    ['referrer 指向已放行站', { tabId: -1, initiator: 'https://ok.cn/x' }, st({ 3: { hostname: 'ok.cn', released: false, chained: false } }, { 'ok.cn': true })],
    ['referrer 未判危', { tabId: -1, referrer: 'https://safe.cn/' }, st({ 3: { hostname: 'evil.cn', released: false, chained: false } })],
    ['本标签已放行 → 走 referrer', { tabId: 3, referrer: 'https://evil.cn/a' }, st({ 3: { hostname: 'evil.cn', released: true, chained: false }, 4: { hostname: 'evil.cn', released: false, chained: false } })],
    ['无任何来源', { tabId: -1 }, st()]
  ];
  for (const [label, item, state] of CASES) {
    const a = cc.__f(item, state);
    const b = P.sourceHostOf(item, state, hostOf);
    t('sourceHostOf 一致 · ' + label, j(a) === j(b), 'old=' + j(a) + ' new=' + j(b));
  }

  // 非空护栏：必须真的出现过「有来源」与「无来源」两种结果
  const hosts = CASES.map(([, item, state]) => cc.__f(item, state).host);
  t('护栏：sourceHostOf 既产出过来源也产出过空', hosts.some((h) => h) && hosts.some((h) => !h), j(hosts));
}

/* ---------------------------------------------------------------- 10) 端到端状态演化 */
{
  // 同一条时间线：判危 → 跳转 → 清链 → 判危 → 放行 → 换 host → 关标签
  const STEPS = [
    ['setDanger', { sender: { tab: { id: 1 } }, msg: { hostname: 'evil.cn' } }],
    ['chainTo', { tabId: 1, host: 'payload.cn', prevHost: 'evil.cn', lastTopUrl: {}, url: 'https://payload.cn/' }],
    ['clearChain', { tabId: 1 }],
    ['setDanger', { sender: { tab: { id: 1 } }, msg: { hostname: 'evil.cn' } }],
    ['release', { tabId: 1, host: 'evil.cn' }],
    ['dropIfHostChanged', { tabId: 1, host: 'other.cn' }],
    ['dropTab', { tabId: 1 }],
    ['dropTab', { tabId: 1 }]
  ];
  let oldState = st();
  let newState = st();
  let ok = true;
  const detail = [];
  for (const [name, env] of STEPS) {
    const o = runOld(name, Object.assign({}, env, { state: oldState }));
    const n = runNew(name, Object.assign({}, env, { state: newState }));
    oldState = o.state;
    newState = n.state;
    if (j(oldState) !== j(newState)) { ok = false; detail.push(name + ': ' + j(oldState) + ' vs ' + j(newState)); }
  }
  t('端到端 8 步状态演化全文一致', ok, detail.join(' | '));
  t('护栏：演化结束状态里有放行记录', !!(newState.releasedHosts && newState.releasedHosts['evil.cn']), j(newState));
  t('护栏：结束后危险标签已清空', Object.keys(newState.dangerTabs).length === 0, j(newState));
}

/* ---------------------------------------------------------------- 11) 放行镜像语义 */
(async () => {
  // 旧语义：release 时把 host 与 tab.hostname 直接塞进内存镜像（不落盘）；refresh 用盘上的值覆盖。
  function makeStore(sessionBox) {
    return STORE.createTabStateStore({
      storage: {
        get: function (defs, cb) {
          const out = {};
          for (const k of Object.keys(defs)) out[k] = (sessionBox[k] === undefined) ? defs[k] : sessionBox[k];
          cb(out);
        },
        set: function (obj) { for (const k of Object.keys(obj)) sessionBox[k] = obj[k]; }
      },
      normalizeState: P.normalizeState
    });
  }

  const box = { dangerTabs: {}, releasedHosts: { 'kept.cn': true } };
  const store = makeStore(box);

  t('初始：镜像未回读时 releasedHost 一律 false', store.releasedHost('kept.cn') === false);
  await store.refresh();
  t('refresh 后读到盘上的放行站', store.releasedHost('kept.cn') === true);
  t('盘上没有的主机 → false', store.releasedHost('new.cn') === false);

  store.noteReleased('new.cn');
  t('noteReleased 立即生效（不等 storage 回读）', store.releasedHost('new.cn') === true);

  await store.refresh();
  t('refresh 用盘上值覆盖 → 未落盘的放行被清掉（与旧 releasedHostsCache 语义一致）',
    store.releasedHost('new.cn') === false, j(box.releasedHosts));

  // 落盘：save 只写两张表，且不改镜像
  const st1 = st({ 2: { hostname: 'a.cn', released: true, chained: false } }, { 'a.cn': true });
  store.save(st1);
  t('save 写入两张表', j(box.dangerTabs) === j(st1.dangerTabs) && j(box.releasedHosts) === j(st1.releasedHosts), j(box));
  t('save 不改镜像（旧 saveState 同义）', store.releasedHost('a.cn') === false && store.releasedHost('new.cn') === false);

  await store.refresh();
  t('refresh 后与新写入的盘一致', store.releasedHost('a.cn') === true && store.releasedHost('kept.cn') === false, j(box.releasedHosts));

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
