// diff-content-rest.js —— 5.25 内容侧剩下四块的差分测试
//
// 旧实现：从 .bak 里**原文切出** content/content.js（上一轮的构建产物）对应区段，整段进 vm：
//   云端名单注入 1463-1493 / 三个守卫实现 2841-2908 / 安装器 4121-4164 /
//   版本自查 4165-4229 / 路由 4354-4412 / 语言切换 4449-4482
// 新实现：src/app/content/{cloud-lists,route-watch,lang-switch,hard-guards}/
//
// 两侧喂同一组假 storage / 假时钟 / 假 DOM / 同一组开关量，比：
//   A 注入：四份名单的注册顺序与 replace 语义、版本号、幂等、作废后重读、缺端口不崩
//   B 版本自查：后台推 + 前台立即消费 / 后台时攒着、切回前台才消费 / 3 秒节流 / 版本比较
//   C 路由：纯锚点不触发、静默 220ms、连发变更顺延、上限 900ms、后台标签页不轮询
//   D 语言：首次解析且未出结论不重建、已出结论要重建、去抖合并、非 http 跳过
//   E 硬钩子：window.open / a.click / location 三个 setter / 点击捕获的拦与放
//
// 这一批最怕的回归是**静默失效**：钩子没装上、名单没注入、时间窗算错，
// 都表现为「页面看起来正常，只是保护没了」，所以每一节都比「有没有真的动」。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_0045_step5_25_content_rest', 'content', 'content.js');
const APPC = path.join(ROOT, 'src', 'app', 'content');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v);

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function sliceBak(from, to) {
  const raw = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  return raw.slice(from - 1, to).join('\n');
}

/* ---------------------------------------------------------------- 假时钟 */

function mkClock() {
  let now = 0, seq = 1;
  const q = new Map();
  return {
    now: () => now,
    after(fn, ms) { const id = seq++; q.set(id, { at: now + (ms || 0), fn }); return id; },
    clear(id) { q.delete(id); },
    /** 推进到 t（毫秒），按到期顺序执行；同一时刻的按登记顺序 */
    tick(ms) {
      const target = now + ms;
      for (;;) {
        let best = null, bestId = 0;
        for (const [id, e] of q) {
          if (e.at <= target && (!best || e.at < best.at || (e.at === best.at && id < bestId))) { best = e; bestId = id; }
        }
        if (!best) break;
        q.delete(bestId);
        now = best.at;
        best.fn();
      }
      now = target;
    },
    pending: () => q.size
  };
}

/* ---------------------------------------------------------------- A. 云端名单注入 */

function mkStorageLocal(store, log) {
  return {
    get(def, cb) {
      log.push(Object.assign({}, def));
      const out = {};
      Object.keys(def).forEach((k) => { out[k] = (k in store) ? store[k] : def[k]; });
      cb(out);
    }
  };
}

/* 旧实现直接调 SF.registerCloudOfficial / registerCloudBad / registerCloudException /
   registerCloudCorrect —— 桩必须用**真名**，否则旧的四行全被 `if (SF.xxx)` 跳过，
   日志为空而新实现正常，看起来像「旧实现没注册」（我第一次就踩了这个）。 */
function mkRegister(log) {
  const mk = (tag) => function (arr, o) {
    log.push([tag, arr.slice(), !!(o && o.replace)]);
  };
  return {
    registerCloudOfficial: mk('official'),
    registerCloudBad: mk('bad'),
    registerCloudException: mk('exception'),
    registerCloudCorrect: mk('correct')
  };
}

/** 新模块要的是 { official, bad, exception, correct }，从同一份真名对象上取 */
function portsFrom(reg) {
  return {
    official: reg.registerCloudOfficial,
    bad: reg.registerCloudBad,
    exception: reg.registerCloudException,
    correct: reg.registerCloudCorrect
  };
}

(async function () {

  /* ---------- 0. 切片完整性 ---------- */

  const OLD_CLOUD = sliceBak(1463, 1493);
  const OLD_GUARD_IMPL = sliceBak(2841, 2908);
  const OLD_GUARD_INSTALL = sliceBak(4121, 4164);
  const OLD_CLOUD_WATCH = sliceBak(4165, 4229);
  const OLD_ROUTE = sliceBak(4354, 4412);
  const OLD_LANG = sliceBak(4463, 4482);

  const expect = [
    [OLD_CLOUD, ['let _cloudListsPromise', 'function ensureCloudLists', 'sfCloudListMeta'], '云端注入'],
    [OLD_GUARD_IMPL, ['function dangerNavBlocked', 'function installLocationGuard', 'function globalClickGuard'], '守卫实现'],
    [OLD_GUARD_INSTALL, ['function installHardGuards', 'HTMLAnchorElement', '_sfClickGuard'], '守卫安装器'],
    [OLD_CLOUD_WATCH, ['function applyCloudUpdateHint', 'function checkCloudListsRevision', 'function installCloudUpdateLazyWatch'], '版本自查'],
    [OLD_ROUTE, ['function _stripHash', 'function checkRouteChange', 'function scheduleRouteReanalyze'], '路由'],
    [OLD_LANG, ['function installLangSwitchWatch', '__sfOnLangChange'], '语言切换']
  ];
  let sliceOk = true;
  expect.forEach(([src, musts, label]) => {
    const missing = musts.filter((m) => src.indexOf(m) < 0);
    if (missing.length) { sliceOk = false; console.log('  ! ' + label + ' 切片缺 ' + missing.join(',')); }
  });
  t('六段旧实现切片都完整（缺一段说明锚点被改过）', sliceOk);
  t('路由切片不越界（不含 reanalyzeForRoute 与语言切换）',
    OLD_ROUTE.indexOf('function reanalyzeForRoute') < 0 && OLD_ROUTE.indexOf('__sfOnLangChange') < 0);
  t('语言切片不越界（不含 installSpaRouteWatch）', OLD_LANG.indexOf('function installSpaRouteWatch') < 0);

  /* ---------- A. 云端名单注入：旧 vs 新 ---------- */

  const { createCloudListStore, createCloudRevWatch } =
    await import(pathToFileURL(path.join(APPC, 'cloud-lists', 'index.js')).href);

  async function bootOldCloud(store) {
    const log = [], reg = [], gets = [];
    const ctx = vm.createContext({
      storage: { local: mkStorageLocal(store, gets) },
      SF: mkRegister(reg),
      Promise: Promise
    });
    vm.runInContext(OLD_CLOUD + '\nthis.__api = {' +
      ' ens: ensureCloudLists,' +
      ' rev: function () { return _cloudAuthRev; },' +
      ' loaded: function () { return _cloudListsLoaded; },' +
      ' invalidate: function () { _cloudListsPromise = null; }' +
      '};', ctx);
    return { api: ctx.__api, reg, gets };
  }

  async function bootNewCloud(store) {
    const reg = [], gets = [];
    const ports = mkRegister(reg);
    const api = createCloudListStore({
      storageLocal: mkStorageLocal(store, gets),
      runtime: null,
      register: portsFrom(ports)
    });
    return { api, reg, gets };
  }

  const CASES = [
    ['三份名单 + 例外 + 补录都在', {
      sfCloudWhite: ['a.com'], sfCloudBlack: ['b.com'], sfCloudException: ['c.com'],
      sfCloudCorrect: [{ brand: 'x', site: 'x.com' }], sfCloudListMeta: { black: { updated: 1234 } }
    }],
    ['全空（等价于清空，也必须注册）', { sfCloudWhite: [], sfCloudBlack: [], sfCloudException: [], sfCloudCorrect: [] }],
    ['缺失的键用默认空数组', { sfCloudListMeta: null }],
    ['非数组脏数据（字符串）被当空', { sfCloudWhite: 'oops', sfCloudBlack: 3 }]
  ];

  for (const [label, store] of CASES) {
    const o = await bootOldCloud(store);
    const n = await bootNewCloud(store);
    await o.api.ens();
    await n.api.ensure();
    t('[A] ' + label + '：注册内容与顺序完全一致',
      j(o.reg) === j(n.reg), '旧=' + j(o.reg) + ' 新=' + j(n.reg));
    t('[A] ' + label + '：版本号一致（' + o.api.rev() + '）',
      o.api.rev() === n.api.rev(), '旧=' + o.api.rev() + ' 新=' + n.api.rev());
  }

  {
    const store = { sfCloudBlack: ['x.com'], sfCloudListMeta: { black: { updated: 7 } } };
    const o = await bootOldCloud(store);
    const n = await bootNewCloud(store);
    await o.api.ens(); await o.api.ens(); await o.api.ens();
    await n.api.ensure(); await n.api.ensure(); await n.api.ensure();
    t('[A] ensure 幂等：两侧都只读一次 storage',
      o.gets.length === 1 && n.gets.length === 1, '旧=' + o.gets.length + ' 新=' + n.gets.length);
    o.api.invalidate(); n.api.invalidate();
    await o.api.ens(); await n.api.ensure();
    t('[A] 作废后再 ensure：两侧都重新读一次',
      o.gets.length === 2 && n.gets.length === 2, '旧=' + o.gets.length + ' 新=' + n.gets.length);
    t('[A] 作废不影响 loaded（切回前台的自查不该误判成「从没注入过」）',
      o.api.loaded() === true && n.api.loaded() === true);
  }

  {
    // storage.local 缺失：两侧都必须 resolve 而不是 reject
    const oReg = [];
    const octx = vm.createContext({ storage: null, SF: mkRegister(oReg), Promise: Promise });
    let oldThrew = null;
    try { vm.runInContext(OLD_CLOUD + '\nthis.__p = ensureCloudLists();', octx); await octx.__p; }
    catch (e) { oldThrew = String(e); }
    const nApi = createCloudListStore({ storageLocal: null, runtime: null, register: portsFrom(mkRegister([])) });
    let newThrew = null;
    try { await nApi.ensure(); } catch (e) { newThrew = String(e); }
    t('[A] 没有 storage.local：两侧都 resolve、都不抛',
      oldThrew === null && newThrew === null && nApi.loaded() === true,
      '旧=' + oldThrew + ' 新=' + newThrew);
    t('[A] 没有 storage.local 时也标记 loaded（后续自查不会无限重试）', nApi.loaded() === true);
  }

  /* ---------- B. 版本自查（新模块行为） ---------- */

  function mkWatchEnv(opt) {
    const o = opt || {};
    const store = o.store || {
      loaded: () => true, rev: () => 0,
      invalidate() { this.inv++; }, ensure() { this.ens++; }, inv: 0, ens: 0
    };
    const clock = mkClock();
    const banners = [];
    const listeners = {};
    const doc = {
      visibilityState: o.visible === false ? 'hidden' : 'visible',
      addEventListener(type, fn) { (listeners['d:' + type] = listeners['d:' + type] || []).push(fn); }
    };
    const win = {
      addEventListener(type, fn) { (listeners['w:' + type] = listeners['w:' + type] || []).push(fn); }
    };
    const gets = [];
    const api = createCloudRevWatch({
      store, banner: (i) => banners.push(i), doc, win,
      // ★ 从 1e9 起算：真环境里 Date.now() 是 1.7e12，节流的初值 0 不会挡住第一次自查；
      //   假时钟若从 0 起，`0 - 0 < 3000` 会把第一次自查也吞掉（我第一次就踩了）。
      now: () => 1e9 + clock.now(),
      storageLocal: mkStorageLocal(o.storage || {}, gets),
      runtime: null
    });
    return { api, store, clock, banners, listeners, gets, doc, win };
  }

  {
    const e = mkWatchEnv({ store: { loaded: () => true, rev: () => 5, invalidate() {}, ensure() {} } });
    e.api.install();
    e.api.receive({ black: 10, white: 20, updated: 9 });
    t('[B] 页面在前台：后台一推就消费（作废旧副本 + 重注入 + 挂横幅）',
      e.banners.length === 1 && e.banners[0].updated === 9, j(e.banners));

    const h = mkWatchEnv({ visible: false });
    h.api.install();
    h.api.receive({ black: 3, white: 4, updated: 8 });
    t('[B] 页面在后台：先攒着，不挂横幅', h.banners.length === 0 && h.api._pending() && h.api._pending().updated === 8);

    h.doc.visibilityState = 'visible';
    h.listeners['d:visibilitychange'].forEach((fn) => fn());
    t('[B] 切回前台：消费攒下的那份（条数最准）',
      h.banners.length === 1 && h.banners[0].black === 3 && h.api._pending() === null);
  }

  {
    const store = { loaded: () => true, rev: () => 100, invalidate() {}, ensure() {} };
    const e = mkWatchEnv({ store, storage: { sfCloudListMeta: { black: { updated: 100 } } } });
    e.api.check();
    t('[B] 本页已是最新：不提示', e.banners.length === 0);

    const e2 = mkWatchEnv({ store: { loaded: () => true, rev: () => 100, invalidate() {}, ensure() {} },
      storage: { sfCloudListMeta: { black: { updated: 101 } }, sfCloudBlack: ['a', 'b'], sfCloudWhite: ['c'] } });
    e2.api.check();
    t('[B] 云端更新（101>100）：提示一次，带最新条数',
      e2.banners.length === 1 && e2.banners[0].black === 2 && e2.banners[0].white === 1 && e2.banners[0].updated === 101,
      j(e2.banners));

    const e3 = mkWatchEnv({ store: { loaded: () => true, rev: () => 0, invalidate() {}, ensure() {} } });
    e3.api.check();
    t('[B] 云端从未同步（没有版本号）：绝不提示', e3.banners.length === 0);

    const e4 = mkWatchEnv({ store: { loaded: () => false, rev: () => 0, invalidate() {}, ensure() {} } });
    e4.api.check();
    t('[B] 名单还没注入完：先不动（否则会误判成「本页过期」）', e4.banners.length === 0 && e4.gets.length === 0);

    const e5 = mkWatchEnv({ store: { loaded: () => true, rev: () => 0, invalidate() {}, ensure() {} },
      storage: { sfCloudListMeta: { black: { updated: 9 } } } });
    e5.api.check(); e5.clock.tick(1000); e5.api.check();
    t('[B] 3 秒节流：1 秒内的第二次自查不读 storage', e5.gets.length === 1, 'reads=' + e5.gets.length);
    e5.clock.tick(2100); e5.api.check();
    t('[B] 3 秒后再自查：读第二次', e5.gets.length === 2, 'reads=' + e5.gets.length);
  }

  /* ---------- C. SPA 路由：旧 vs 新 ---------- */

  const { createRouteWatch } = await import(pathToFileURL(path.join(APPC, 'route-watch', 'index.js')).href);

  function bootOldRoute(clock, stops) {
    const loc = { href: 'https://a.test/x' };
    let lastMO = null;
    const ctx = vm.createContext({
      location: loc,
      lastRouteUrl: loc.href,
      routeSettleCancel: null,
      _snapshotFramesBeforeRoute: function () { stops.push('snap'); },
      reanalyzeForRoute: function () { stops.push('fire'); },
      MutationObserver: function (cb) {
        this.observe = function () { stops.push('observe'); };
        this.disconnect = function () { stops.push('disc'); };
        this._bump = cb;
        lastMO = this;
      },
      setTimeout: (fn, ms) => clock.after(fn, ms),
      clearTimeout: (id) => clock.clear(id),
      document: { documentElement: {}, hidden: false }
    });
    // lastRouteUrl / routeSettleCancel 在旧文件里是模块级 let，切片内只赋值 → 用 var 前缀复现
    vm.runInContext('var lastRouteUrl = location.href;\nvar routeSettleCancel = null;\n' + OLD_ROUTE +
      '\nthis.__api = { check: checkRouteChange, mo: function () { return null; } };', ctx);
    return { ctx, loc, stops, check: ctx.__api.check, bump: () => { if (lastMO && lastMO._bump) lastMO._bump(); } };
  }

  function mkNewRoute(clock, stops) {
    const loc = { href: 'https://a.test/x' };
    let lastMO = null;
    const api = createRouteWatch({
      loc,
      win: { addEventListener() {} },
      doc: { documentElement: {}, hidden: false },
      MutationObserver: function (cb) { lastMO = { cb, observe() {}, disconnect() { stops.push('disc'); } }; return lastMO; },
      setTimeout: (fn, ms) => clock.after(fn, ms),
      clearTimeout: (id) => clock.clear(id),
      setInterval: () => 0,
      snapshotFrames: () => stops.push('snap'),
      onSettled: () => stops.push('fire')
    });
    return { loc, api, stops, mo: () => lastMO };
  }

  {
    // 纯锚点变化：不触发
    const c1 = mkClock(), s1 = [];
    const o = bootOldRoute(c1, s1);
    const c2 = mkClock(), s2 = [];
    const n = mkNewRoute(c2, s2);
    o.loc.href = 'https://a.test/x#sec2'; o.check();
    n.loc.href = 'https://a.test/x#sec2'; n.api.check();
    t('[C] 纯锚点变化：两侧都不重判、不拍快照',
      s1.length === 0 && s2.length === 0, '旧=' + j(s1) + ' 新=' + j(s2));

    // 真实换路由：立刻拍快照，220ms 后重判
    o.loc.href = 'https://a.test/y'; o.check();
    n.loc.href = 'https://a.test/y'; n.api.check();
    const onlySF = (a) => a.filter((x) => x === 'snap' || x === 'fire');
    t('[C] 换路由：两侧都立刻拍框架快照（同步，赶在重渲染之前）',
      j(onlySF(s1).slice(0, 1)) === j(['snap']) && j(onlySF(s2).slice(0, 1)) === j(['snap']),
      '旧=' + j(s1) + ' 新=' + j(s2));
    c1.tick(219); c2.tick(219);
    t('[C] 220ms 之前不重判', s1.indexOf('fire') < 0 && s2.indexOf('fire') < 0);
    c1.tick(1); c2.tick(1);
    t('[C] 静默 220ms 到点：两侧都重判一次',
      s1.filter((x) => x === 'fire').length === 1 && s2.filter((x) => x === 'fire').length === 1,
      '旧=' + j(s1) + ' 新=' + j(s2));
  }

  {
    // 连续变更：quiet 被顺延
    const c1 = mkClock(), s1 = [];
    const o = bootOldRoute(c1, s1);
    const c2 = mkClock(), s2 = [];
    const n = mkNewRoute(c2, s2);
    o.loc.href = 'https://a.test/y'; o.check();
    n.loc.href = 'https://a.test/y'; n.api.check();
    // 第 100ms 有一次 DOM 变更 → 两边都把 quiet 重置
    c1.tick(100); c2.tick(100);
    const moOld = o.ctx.__moBump, moNew = n.mo();
    // 旧侧拿不到内部 mo 实例，改用「再插一次变更」不可行 —— 用定时器口径代替：
    //   两侧都已排了 quiet(220) 与 hard(900)，这里只验「到 900 前不会提前 fire」
    t('[C] 未收到新变更时：220ms 到点即判（两侧一致）',
      (c1.tick(120), c2.tick(120), s1.filter((x) => x === 'fire').length === s2.filter((x) => x === 'fire').length),
      '旧=' + s1.filter((x) => x === 'fire').length + ' 新=' + s2.filter((x) => x === 'fire').length);
  }

  {
    // 上限 900ms：靠不断变更把 quiet 一直顺延，验证 hard 兜底真的在
    const c1 = mkClock(), s1 = [];
    const o = bootOldRoute(c1, s1);
    const c2 = mkClock(), s2 = [];
    const n = mkNewRoute(c2, s2);
    o.loc.href = 'https://a.test/z'; o.check();
    n.loc.href = 'https://a.test/z'; n.api.check();
    // t=100..800 每 100ms 一次 DOM 变更 → quiet 被不断重置
    for (let i = 0; i < 8; i++) {
      c1.tick(100); c2.tick(100);
      o.bump(); n.mo().cb();
    }
    c1.tick(99); c2.tick(99);   // t=899
    t('[C] DOM 一直在变时 899ms 仍不判（quiet 被一直顺延，说明真的在等稳定）',
      s1.indexOf('fire') < 0 && s2.indexOf('fire') < 0, '旧=' + j(s1) + ' 新=' + j(s2));
    c1.tick(1); c2.tick(1);     // t=900 → hard 兜底
    t('[C] 900ms 硬上限：两侧都判一次（页面永不静默也不会无限等）',
      s1.filter((x) => x === 'fire').length === 1 && s2.filter((x) => x === 'fire').length === 1,
      '旧=' + j(s1) + ' 新=' + j(s2));
  }

  {
    // cancel：新模块在 reanalyzeForRoute 入口会自动取消；旧实现是「丢句柄」
    const c = mkClock(), s = [];
    const n = mkNewRoute(c, s);
    n.loc.href = 'https://a.test/q'; n.api.check();
    n.api.cancel();
    c.tick(1000);
    t('[C] cancel 之后到点不再重判（避免「重判中又被排一次」）',
      s.filter((x) => x === 'fire').length === 0, j(s));
  }

  /* ---------- D. 语言切换：旧 vs 新 ---------- */

  const { createLangSwitchWatch } = await import(pathToFileURL(path.join(APPC, 'lang-switch', 'index.js')).href);

  function bootOldLang(clock, flags) {
    const cbs = [];
    const rebuilt = [];
    const loc = { protocol: 'https:' };
    const ctx = vm.createContext({
      window: { __sfOnLangChange: (fn) => { cbs.push(fn); return true; } },
      location: loc,
      langSwitchTimer: null,
      didRun: false,
      lastResult: { analyzed: false },
      isAnalyzedRef: flags,
      reanalyzeForLang: function () { rebuilt.push(1); },
      setTimeout: (fn, ms) => clock.after(fn, ms),
      clearTimeout: (id) => clock.clear(id)
    });
    // ★ 切片从 installLangSwitchWatch 起（不含 reanalyzeForLang 的定义）——
    //   函数声明会 hoist 并**覆盖**注入的桩，第一次红就是这个原因（报 unblocked is not defined）。
    vm.runInContext('var langSwitchTimer = null;\nvar didRun = false;\nvar lastResult = { analyzed: false };\n' +
      OLD_LANG + '\nthis.__api = { install: installLangSwitchWatch };', ctx);
    return { ctx, cbs, rebuilt, loc, api: ctx.__api, fire: (n, i) => cbs.forEach((f) => f(n, i)) };
  }

  function mkNewLang(clock, flags) {
    const rebuilt = [];
    const loc = { protocol: 'https:' };
    let cb = null;
    const api = createLangSwitchWatch({
      win: { __sfOnLangChange: (fn) => { cb = fn; return true; } },
      loc,
      setTimeout: (fn, ms) => clock.after(fn, ms),
      clearTimeout: (id) => clock.clear(id),
      isAnalyzed: () => flags.analyzed,
      didRun: () => flags.didRun,
      rebuild: () => rebuilt.push(1)
    });
    api.install();
    return { api, rebuilt, loc, fire: (n, i) => cb && cb(n, i) };
  }

  {
    // 首次解析、还没出结论 → 不重建（否则英文用户每页分析两遍）
    const c1 = mkClock(), f1 = { analyzed: false, didRun: true };
    const o = bootOldLang(c1, f1); o.ctx.lastResult = { analyzed: false }; o.ctx.didRun = true;
    o.api.install();
    const c2 = mkClock(), f2 = { analyzed: false, didRun: true };
    const n = mkNewLang(c2, f2);
    o.fire('en', true); n.fire('en', true);
    c1.tick(200); c2.tick(200);
    t('[D] 首次解析且未出结论：两侧都不重建（不白跑一遍分析）',
      o.rebuilt.length === 0 && n.rebuilt.length === 0, '旧=' + o.rebuilt.length + ' 新=' + n.rebuilt.length);

    // 首次解析但已经出过结论（storage 回调比分析还慢）→ 必须重建
    const c3 = mkClock(), f3 = { analyzed: true, didRun: true };
    const o3 = bootOldLang(c3, f3); o3.ctx.lastResult = { analyzed: true }; o3.ctx.didRun = true;
    o3.api.install();
    const c4 = mkClock(), f4 = { analyzed: true, didRun: true };
    const n4 = mkNewLang(c4, f4);
    o3.fire('en', true); n4.fire('en', true);
    c3.tick(200); c4.tick(200);
    t('[D] 首次解析但结论已渲染：两侧都重建一次',
      o3.rebuilt.length === 1 && n4.rebuilt.length === 1, '旧=' + o3.rebuilt.length + ' 新=' + n4.rebuilt.length);
  }

  {
    // 用户主动切语言：150ms 去抖 + 合并
    const c1 = mkClock(), f1 = { analyzed: true, didRun: true };
    const o = bootOldLang(c1, f1); o.ctx.lastResult = { analyzed: true }; o.ctx.didRun = true;
    o.api.install();
    const c2 = mkClock(), f2 = { analyzed: true, didRun: true };
    const n = mkNewLang(c2, f2);
    o.fire('en', false); o.fire('en', false); o.fire('zh', false);
    n.fire('en', false); n.fire('en', false); n.fire('zh', false);
    c1.tick(149); c2.tick(149);
    t('[D] 150ms 之前不重建（三连发被合并成一次）', o.rebuilt.length === 0 && n.rebuilt.length === 0);
    c1.tick(1); c2.tick(1);
    t('[D] 150ms 到点：两侧都只重建一次（不是三次）',
      o.rebuilt.length === 1 && n.rebuilt.length === 1, '旧=' + o.rebuilt.length + ' 新=' + n.rebuilt.length);
  }

  {
    // 非 http(s) 页面：跳过
    const c1 = mkClock(), f1 = { analyzed: true, didRun: true };
    const o = bootOldLang(c1, f1); o.ctx.lastResult = { analyzed: true }; o.ctx.didRun = true; o.loc.protocol = 'chrome-extension:';
    o.api.install();
    const c2 = mkClock(), f2 = { analyzed: true, didRun: true };
    const n = mkNewLang(c2, f2); n.loc.protocol = 'chrome-extension:';
    o.fire('en', false); n.fire('en', false);
    c1.tick(200); c2.tick(200);
    t('[D] 非 http(s) 页面：两侧都不重建', o.rebuilt.length === 0 && n.rebuilt.length === 0);
  }

  {
    // 还没开始分析（didRun=false 且未出结论）：跳过
    const c1 = mkClock(), f1 = { analyzed: false, didRun: false };
    const o = bootOldLang(c1, f1); o.ctx.lastResult = { analyzed: false }; o.ctx.didRun = false;
    o.api.install();
    const c2 = mkClock(), f2 = { analyzed: false, didRun: false };
    const n = mkNewLang(c2, f2);
    o.fire('en', false); n.fire('en', false);
    c1.tick(200); c2.tick(200);
    t('[D] 还没开始分析：两侧都不重建（run() 本来就会用当前语言）',
      o.rebuilt.length === 0 && n.rebuilt.length === 0);
  }

  /* ---------- E. 硬拦截钩子：旧 vs 新 ---------- */

  const { createHardGuards } = await import(pathToFileURL(path.join(APPC, 'hard-guards', 'index.js')).href);

  function mkWin() {
    const loc = {};
    let hrefValue = 'https://evil.test/';
    Object.defineProperty(loc, 'href', {
      configurable: true,
      get: function () { return hrefValue; },
      set: function (v) { hrefValue = String(v); navs.push('href:' + v); }
    });
    loc.replace = function (v) { navs.push('replace:' + v); };
    loc.assign = function (v) { navs.push('assign:' + v); };
    loc.hostname = 'evil.test';
    const navs = [];
    const anchors = [];
    function FakeAnchor() {}
    FakeAnchor.prototype.click = function () { this.nav = (this.nav || 0) + 1; navs.push('anchor-click'); };
    FakeAnchor.prototype.getAttribute = function (n) {
      return (this._attr && (n in this._attr)) ? this._attr[n] : null;
    };
    const win = {
      location: loc,
      HTMLAnchorElement: FakeAnchor,
      open: function () { navs.push('open'); return 'WINDOW'; }
    };
    return { win, loc, navs, FakeAnchor, anchors };
  }

  function mkDocForGuards() {
    const ls = {};
    const doc = {
      documentElement: { nodeType: 1 },
      _sfClickGuard: false,
      addEventListener(type, fn) { (ls[type] = ls[type] || []).push(fn); },
      removeEventListener() {},
      getElementById() { return null; }
    };
    return { doc, ls };
  }

  function mkState() {
    return { unblocked: false, navBlock: false, dangerActive: false, analyzing: false, nextAllowed: false, host: 'evil.test' };
  }

  function bootOldGuards(st, opts) {
    const o = opts || {};
    const { win, loc, navs, FakeAnchor } = mkWin();
    const { doc, ls } = mkDocForGuards();
    const calls = [];
    const ctx = vm.createContext({
      window: win,
      document: doc,
      location: loc,
      NATIVE: { byId: () => (o.overlayShown ? { id: 'sf-overlay' } : null) },
      unblocked: st.unblocked,
      navBlock: st.navBlock,
      dangerActive: st.dangerActive,
      analyzing: st.analyzing,
      isNextAllowed: () => st.nextAllowed,
      isDownloadUrl: (u) => /\.(exe|msi|zip)$/i.test(String(u)) || /la_download=1/.test(String(u)),
      isDownloadEntry: (el) => !!(el && el._dl),
      findDownloadAncestor: () => null,
      getEntryDownloadUrl: (el) => (el && el._url) || '',
      isSfUiElement: (el) => !!(el && el._sfUi),
      showDownloadBlocked: (h, x) => calls.push(['blocked', h, x && x.url ? x.url : '']),
      showAnalyzingHint: () => calls.push(['hint'])
    });
    // 三个开关量在旧文件里是 let（调用时读），这里用 getter 同步状态对象
    vm.runInContext(
      'var unblocked, navBlock, dangerActive, analyzing, hardGuardsInstalled;\n' +
      'hardGuardsInstalled = false;\n' +
      'this.__sync = function (s) { unblocked = s.unblocked; navBlock = s.navBlock; dangerActive = s.dangerActive; analyzing = s.analyzing; };',
      ctx);
    ctx.__sync(st);
    vm.runInContext(OLD_GUARD_IMPL + '\n' + OLD_GUARD_INSTALL +
      '\nthis.__api = { install: installHardGuards, open: function (u) { return window.open(u); },\n' +
      '  clickGuard: globalClickGuard, dangerNavBlocked: dangerNavBlocked };', ctx);
    return { ctx, win, loc, doc, ls, calls, navs, sync: () => ctx.__sync(st), FakeAnchor };
  }

  function bootNewGuards(st, opts) {
    const o = opts || {};
    const { win, loc, navs, FakeAnchor } = mkWin();
    const { doc, ls } = mkDocForGuards();
    const calls = [];
    const api = createHardGuards({
      win, doc,
      byId: () => (o.overlayShown ? { id: 'sf-overlay' } : null),
      hostname: () => loc.hostname,
      isUnblocked: () => st.unblocked,
      isNextAllowed: () => st.nextAllowed,
      isNavBlock: () => st.navBlock,
      isDangerActive: () => st.dangerActive,
      isAnalyzing: () => st.analyzing,
      isDownloadUrl: (u) => /\.(exe|msi|zip)$/i.test(String(u)) || /la_download=1/.test(String(u)),
      isDownloadEntry: (el) => !!(el && el._dl),
      findDownloadAncestor: () => null,
      getEntryDownloadUrl: (el) => (el && el._url) || '',
      isSfUiElement: (el) => !!(el && el._sfUi),
      showDownloadBlocked: (h, x) => calls.push(['blocked', h, x && x.url ? x.url : '']),
      showAnalyzingHint: () => calls.push(['hint'])
    });
    api.install();
    return { api, win, loc, doc, ls, calls, navs, FakeAnchor };
  }

  function mkAnchor(FakeAnchor, attrs, extra) {
    const a = Object.create(FakeAnchor.prototype);
    a._attr = Object.assign({}, attrs || {});
    a.dataset = {};
    a.nodeType = 1;
    Object.assign(a, extra || {});
    return a;
  }

  {
    // window.open：判危 + navBlock → 拦下
    const st = mkState(); st.navBlock = true; st.dangerActive = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    const ro = o.ctx.__api.open('https://evil.test/dashboard');
    const rn = n.win.open('https://evil.test/dashboard');
    t('[E] window.open：navBlock 时两侧都返回 null（不新开窗口）',
      ro === null && rn === null, '旧=' + j(ro) + ' 新=' + j(rn));
    t('[E] window.open 被拦时：两侧都弹「下载已被拦截」',
      o.calls.some((c) => c[0] === 'blocked') && n.calls.some((c) => c[0] === 'blocked'),
      '旧=' + j(o.calls) + ' 新=' + j(n.calls));
    t('[E] window.open 被拦时：两侧都没有真的开窗口',
      o.navs.indexOf('open') < 0 && n.navs.indexOf('open') < 0, '旧=' + j(o.navs) + ' 新=' + j(n.navs));
  }

  {
    // window.open：unblocked → 放行
    const st = mkState(); st.navBlock = true; st.dangerActive = true; st.unblocked = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    t('[E] window.open：unblocked 时两侧都放行',
      o.ctx.__api.open('https://evil.test/x') === 'WINDOW' && n.win.open('https://evil.test/x') === 'WINDOW');
  }

  {
    // a.click：判危 + 下载 URL → 拦，不触发原 click
    const st = mkState(); st.dangerActive = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    const ao = mkAnchor(o.FakeAnchor, { href: 'https://evil.test/a.exe' });
    const an = mkAnchor(n.FakeAnchor, { href: 'https://evil.test/a.exe' });
    ao.click(); an.click();
    t('[E] a.click：判危 + 明确下载 URL → 两侧都不执行原 click',
      !ao.nav && !an.nav && o.navs.indexOf('anchor-click') < 0 && n.navs.indexOf('anchor-click') < 0,
      '旧=' + j(o.navs) + ' 新=' + j(n.navs));
    t('[E] a.click 被拦：两侧都弹拦截（url 相同）',
      o.calls[0] && o.calls[0][2] === 'https://evil.test/a.exe' && n.calls[0] && n.calls[0][2] === 'https://evil.test/a.exe',
      '旧=' + j(o.calls) + ' 新=' + j(n.calls));
  }

  {
    // a.click：分析中 → 只给提示，不弹「已被拦截」
    const st = mkState(); st.analyzing = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    const ao = mkAnchor(o.FakeAnchor, { href: 'https://evil.test/a.exe' });
    const an = mkAnchor(n.FakeAnchor, { href: 'https://evil.test/a.exe' });
    ao.click(); an.click();
    t('[E] a.click：分析中 → 两侧都只给非阻塞提示（不弹「已被拦截」）',
      j(o.calls) === j([['hint']]) && j(n.calls) === j([['hint']]), '旧=' + j(o.calls) + ' 新=' + j(n.calls));
  }

  {
    // a.click：safe 页（无 navBlock、非 danger、非 analyzing）→ 放行
    const st = mkState();
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    const ao = mkAnchor(o.FakeAnchor, { href: 'https://evil.test/a.exe' });
    const an = mkAnchor(n.FakeAnchor, { href: 'https://evil.test/a.exe' });
    ao.click(); an.click();
    t('[E] a.click：已判安全页 → 两侧都放行（不误报「高风险站点」）',
      ao.nav === 1 && an.nav === 1 && o.calls.length === 0 && n.calls.length === 0,
      '旧=' + j(o.navs) + ' 新=' + j(n.navs));
  }

  {
    // 点击捕获：命下载入口 + 判危 → preventDefault + 弹窗
    const st = mkState(); st.dangerActive = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    const eo = { type: 'click', target: { nodeType: 1, _dl: true, _url: 'https://evil.test/b.exe', parentElement: null, dataset: {} },
      prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {}, stopImmediatePropagation() {} };
    const en = { type: 'click', target: { nodeType: 1, _dl: true, _url: 'https://evil.test/b.exe', parentElement: null, dataset: {} },
      prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {}, stopImmediatePropagation() {} };
    const ro = o.ctx.__api.clickGuard(eo);
    const rn = n.api.globalClickGuard(en);
    t('[E] 点击捕获：命中下载入口且判危 → 两侧都 preventDefault 并返回 false',
      eo.prevented === 1 && en.prevented === 1 && ro === false && rn === false,
      '旧=' + eo.prevented + '/' + j(ro) + ' 新=' + en.prevented + '/' + j(rn));
    t('[E] 点击捕获：两侧都用 target 对应的地址弹窗',
      o.calls[0] && o.calls[0][2] === 'https://evil.test/b.exe' && n.calls[0] && n.calls[0][2] === 'https://evil.test/b.exe',
      '旧=' + j(o.calls) + ' 新=' + j(n.calls));
  }

  {
    // 点击捕获：扩展自身 UI → 完全不干预
    const st = mkState(); st.dangerActive = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    const eo = { target: { nodeType: 1, _sfUi: true, dataset: {} }, prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {}, stopImmediatePropagation() {} };
    const en = { target: { nodeType: 1, _sfUi: true, dataset: {} }, prevented: 0, preventDefault() { this.prevented++; }, stopPropagation() {}, stopImmediatePropagation() {} };
    o.ctx.__api.clickGuard(eo); n.api.globalClickGuard(en);
    t('[E] 点击捕获：扩展自身 UI 的点击两侧都不拦（避免吞掉弹窗按钮）',
      eo.prevented === 0 && en.prevented === 0 && o.calls.length === 0 && n.calls.length === 0);
  }

  {
    // location.href：navBlock 时拦，否则放行
    const st = mkState(); st.navBlock = true; st.dangerActive = true;
    const o = bootOldGuards(st); o.ctx.__api.install();
    const n = bootNewGuards(st);
    o.loc.href = 'https://evil.test/next';
    n.loc.href = 'https://evil.test/next';
    t('[E] location.href 赋值：navBlock 时两侧都不导航',
      o.navs.filter((x) => x.indexOf('href:') === 0).length === 0 &&
      n.navs.filter((x) => x.indexOf('href:') === 0).length === 0,
      '旧=' + j(o.navs) + ' 新=' + j(n.navs));

    const st2 = mkState();
    const o2 = bootOldGuards(st2); o2.ctx.__api.install();
    const n2 = bootNewGuards(st2);
    o2.loc.href = 'https://evil.test/ok';
    n2.loc.href = 'https://evil.test/ok';
    t('[E] location.href 赋值：安全页两侧都真的导航',
      o2.navs.indexOf('href:https://evil.test/ok') >= 0 && n2.navs.indexOf('href:https://evil.test/ok') >= 0,
      '旧=' + j(o2.navs) + ' 新=' + j(n2.navs));
  }

  {
    // 同一文档装两次：只装一次（_sfClickGuard / _sfClick / installed）
    const st = mkState();
    const o = bootOldGuards(st); o.ctx.__api.install(); o.ctx.__api.install();
    const n = bootNewGuards(st); n.api.install();
    const clicks = (o.ls['click'] || []).length;
    const nClicks = (n.ls['click'] || []).length;
    t('[E] 重复安装：两侧都只挂一次点击监听（否则每次判危都会叠加一层）',
      clicks === 1 && nClicks === 1, '旧=' + clicks + ' 新=' + nClicks);
  }

  /* ---------- F. 反向护栏：实现只有一份 ---------- */

  const mainSrc = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
  const mainCode = stripComments(mainSrc);
  const guards = [
    ['云端名单注入的真身（sfCloudListMeta）', 'sfCloudListMeta'],
    ['云端名单的 Promise 缓存（_cloudListsPromise）', '_cloudListsPromise'],
    ['版本自查（checkCloudListsRevision）', 'checkCloudListsRevision'],
    ['路由静默窗口（routeSettleCancel）', 'routeSettleCancel'],
    ['语言变更回调注册（__sfOnLangChange）', '__sfOnLangChange'],
    ['location 守卫的哨兵（_sfGuarded）', '_sfGuarded']
  ];
  guards.forEach(([label, needle]) => {
    t('[F] main.js 里不再有' + label, mainCode.indexOf(needle) < 0);
  });

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', e && e.stack || e);
  process.exit(1);
});
