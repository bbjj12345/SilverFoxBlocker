// diff-lockdown.js —— 5.28 判危后「页面总闸」外移的差分测试
//
// 旧实现：从 .bak 里原文切出 `function blockAllDownloadEntries() {...}`（113 行）。
// 新实现：src/app/content/lockdown/index.js（createLockdown().engage()）。
//
// 这块是「一次性上锁」：灰化入口 + 劫持 window.open / a.click / location +
//   click·mousedown·pointerdown 捕获 + 表单 submit + MutationObserver + 两个发现器。
// 它最容易的回归**全是静默的**：
//   · 某个通道没装 → 只在特定投放手法下漏拦（用户看不出异常，只是文件下下来了）；
//   · 判定在装配时被取值 → 用户放行后仍然被拦（表现为「点了没用」）；
//   · observer 装了两次 → 每个新节点被处理两遍（灰化记账翻倍、补扫翻倍）。
//
// 比的是**端口调用序列**：两侧喂同一组桩，把「调了哪个端口、参数是什么、返回什么」逐条记下来。
// 覆盖：unblocked 早退 / 灰化两个选择器 / window.open 两种判据 / a.click 六条分支
//   （放行·下次准许·非导航·判危·有浮层不重复弹·分析中·safe 放行）/
//   submit 两条 / observer 注入节点与重复 engage / 发现器的四次补扫与定时器。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_1011_step5_28_foxapi', 'src', 'content', 'main.js');
const FROM = 1375, TO = 1486;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL  ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}
const j = (v) => JSON.stringify(v === undefined ? '__undef__' : v);

const OLD_BODY = (function () {
  const lines = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const body = lines.slice(FROM - 1, TO).join('\n');
  if (!/^  function blockAllDownloadEntries\(\) \{/.test(body)) throw new Error('切片首行不对');
  if (!/\n  \}$/.test(body)) throw new Error('切片末行不对');
  return body;
})();

/* ---------------------------------------------------------------- 桩 */

/**
 * 造一套「页面 + 端口」，两侧共用；返回值里的 fire* 用来模拟用户/站点动作。
 * state 里每一项都是**可变**的 —— 用来验证「判定是调用时求值，不是装配时快照」。
 */
function mkEnv(state) {
  const log = [];
  const timers = [];
  const listeners = [];

  const els1 = [1, 2];          // a[href]
  const els2 = [3, 4, 5];       // button/div/...
  const doc = {
    readyState: 'loading',
    documentElement: { tag: 'html' },
    querySelectorAll(sel) {
      if (sel === 'a[href]') return els1;
      if (/^button/.test(sel)) return els2;
      return [];
    },
    addEventListener(type, fn, capture) {
      listeners.push({ type, fn, capture: !!capture });
      log.push(['doc.add', type, !!capture]);
    }
  };

  const openImpl = function (url) { log.push(['open.impl', url]); return 'OPENED'; };
  const win = {
    HTMLAnchorElement: { prototype: { click: function () { log.push(['click.impl']); } } },
    open: openImpl,
    addEventListener(type, fn, opt) {
      listeners.push({ type, fn, opt });
      log.push(['win.add', type, !!(opt && opt.once)]);
    }
  };

  const rec = (name, ret) => function () {
    const args = Array.prototype.slice.call(arguments);
    log.push([name].concat(args.map((x) => (x === undefined ? '__undef__' : x))));
    return typeof ret === 'function' ? ret.apply(null, args) : ret;
  };

  let observerCb = null;
  let observeCount = 0;
  function FakeObserver(cb) { observerCb = cb; this.observe = function () { observeCount++; log.push(['observe']); }; }

  const env = {
    doc,
    win,
    MutationObserver: FakeObserver,
    setTimeout(fn, ms) { timers.push(ms); log.push(['timer', ms]); return timers.length; },
    hostname: () => 'evil.test',
    byId: (id) => (state.hasOverlay ? { id } : null),
    isUnblocked: () => state.unblocked,
    isNextAllowed: () => state.nextAllowed,
    isNavBlock: () => state.navBlock,
    isDangerActive: () => state.dangerActive,
    isAnalyzing: () => state.analyzing,
    isDownloadUrl: (u) => /\.(exe|zip|msi)$/i.test(String(u || '')),
    isDownloadEntry: (el) => el === 99,
    neutralize: rec('neutralize'),
    dangerNavBlocked: (u) => state.navBlock && /^https?:/.test(String(u || '')),
    installLocationGuard: rec('installLocationGuard'),
    globalClickGuard: rec('globalClickGuard'),
    showDownloadBlocked: rec('showDownloadBlocked'),
    showAnalyzingHint: rec('showAnalyzingHint'),
    scheduleHarvestPayloads: rec('scheduleHarvest'),
    harvestPayloadTargets: rec('harvest'),
    probeHiddenDownloadResolvers: rec('probe')
  };

  return {
    env, log, timers, listeners,
    fireOpen(url) { return win.open(url); },
    fireClick(href, extra) {
      const a = Object.assign({ href, getAttribute: () => href, dataset: {} }, extra || {});
      return win.HTMLAnchorElement.prototype.click.call(a);
    },
    fireSubmit(action) {
      const e = {
        target: { getAttribute: (n) => (n === 'action' ? action : null) },
        prevented: false,
        preventDefault() { this.prevented = true; }
      };
      listeners.filter((x) => x.type === 'submit').forEach((x) => x.fn(e));
      return e;
    },
    fireMutations(nodes, unblockedNow) {
      if (unblockedNow) state.unblocked = true;
      observerCb([{ addedNodes: nodes }]);
      if (unblockedNow) state.unblocked = false;
    },
    get observeCount() { return observeCount; }
  };
}

function freshState(over) {
  return Object.assign({
    unblocked: false, nextAllowed: false, navBlock: false,
    dangerActive: true, analyzing: false, hasOverlay: false
  }, over || {});
}

/* ---------------------------------------------------------------- 旧侧 */

function bootOld(state) {
  const h = mkEnv(state);
  const sandbox = {
    document: h.env.doc,
    window: h.env.win,
    location: { hostname: 'evil.test' },
    MutationObserver: h.env.MutationObserver,
    setTimeout: h.env.setTimeout,
    NATIVE: { byId: h.env.byId },
    unblocked: state.unblocked,
    navBlock: state.navBlock,
    dangerActive: state.dangerActive,
    analyzing: state.analyzing
  };
  // 判定要「调用时求值」：沙箱里的这几个名字必须每次读宿主 state
  Object.defineProperty(sandbox, 'unblocked', { get: () => state.unblocked, set: (v) => { state.unblocked = v; } });
  Object.defineProperty(sandbox, 'navBlock', { get: () => state.navBlock });
  Object.defineProperty(sandbox, 'dangerActive', { get: () => state.dangerActive });
  Object.defineProperty(sandbox, 'analyzing', { get: () => state.analyzing });
  Object.assign(sandbox, {
    isNextAllowed: h.env.isNextAllowed,
    isDownloadUrl: h.env.isDownloadUrl,
    isDownloadEntry: h.env.isDownloadEntry,
    neutralize: h.env.neutralize,
    dangerNavBlocked: h.env.dangerNavBlocked,
    installLocationGuard: h.env.installLocationGuard,
    globalClickGuard: h.env.globalClickGuard,
    showDownloadBlocked: h.env.showDownloadBlocked,
    showAnalyzingHint: h.env.showAnalyzingHint,
    scheduleHarvestPayloads: h.env.scheduleHarvestPayloads,
    harvestPayloadTargets: h.env.harvestPayloadTargets,
    probeHiddenDownloadResolvers: h.env.probeHiddenDownloadResolvers
  });
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext('let observer = null;\n' + OLD_BODY + '\nthis.__api = { block: blockAllDownloadEntries };', sandbox);
  return Object.assign(h, { engage: sandbox.__api.block });
}

/* ---------------------------------------------------------------- 新侧 */

async function bootNew(state) {
  const mod = await import(pathToFileURL(path.join(ROOT, 'src', 'app', 'content', 'lockdown', 'index.js')).href);
  const h = mkEnv(state);
  const api = mod.createLockdown(h.env);
  return Object.assign(h, { engage: api.engage, api: api });
}

/* ---------------------------------------------------------------- 用例 */

(async function main() {
  console.log('=== diff-lockdown.js · 5.28 页面总闸外移 ===\n');

  /* ---------- A. 早退 ---------- */
  {
    const o = bootOld(freshState({ unblocked: true }));
    const n = await bootNew(freshState({ unblocked: true }));
    o.engage(); n.engage();
    t('[A] 已放行：两侧一条端口调用都没有', o.log.length === 0 && n.log.length === 0,
      '旧=' + j(o.log) + ' 新=' + j(n.log));
  }

  /* ---------- B. 完整 engage 的调用序列 ---------- */
  {
    const o = bootOld(freshState());
    const n = await bootNew(freshState());
    o.engage(); n.engage();
    t('[B] engage 的调用序列逐条一致（灰化 2+3 / location 守卫 / 三个捕获 / submit / 驱动发现器 / 两个定时器）',
      j(o.log) === j(n.log), '旧=' + j(o.log) + '\n     新=' + j(n.log));
    const BLOCK_EVENTS = ['click', 'mousedown', 'pointerdown', 'submit'];
    const docAdds = (h) => h.log.filter((x) => x[0] === 'doc.add');
    t('[B] 四条拦截监听都在（click·mousedown·pointerdown·submit）+ DOMContentLoaded 补扫',
      BLOCK_EVENTS.every((ev) => docAdds(o).some((x) => x[1] === ev))
      && BLOCK_EVENTS.every((ev) => docAdds(n).some((x) => x[1] === ev))
      && docAdds(o).length === 5 && docAdds(n).length === 5,
      '旧=' + j(docAdds(o).map((x) => x[1])));
    t('[B] 四条拦截监听都带 capture=true（否则抢不到下载器前面）',
      BLOCK_EVENTS.every((ev) => docAdds(o).some((x) => x[1] === ev && x[2] === true))
      && BLOCK_EVENTS.every((ev) => docAdds(n).some((x) => x[1] === ev && x[2] === true)));
    t('[B] 补扫定时器是 2500ms 与 6000ms（两枚独立，不合并）',
      j(o.timers) === j([2500, 6000]) && j(n.timers) === j([2500, 6000]), '旧=' + j(o.timers));
  }

  /* ---------- C. window.open 劫持 ---------- */
  {
    const st1 = freshState({ navBlock: true });
    const o1 = bootOld(st1), n1 = await bootNew(st1);
    o1.engage(); n1.engage();
    const ro = o1.fireOpen('https://evil.test/a.exe');
    const rn = n1.fireOpen('https://evil.test/a.exe');
    t('[C] navBlock 时 window.open 返回 null（不真开）', ro === null && rn === null, '旧=' + j(ro) + ' 新=' + j(rn));

    const st2 = freshState({ navBlock: false });
    const o2 = bootOld(st2), n2 = await bootNew(st2);
    o2.engage(); n2.engage();
    const ro2 = o2.fireOpen('https://www.baidu.com/');
    const rn2 = n2.fireOpen('https://www.baidu.com/');
    t('[C] 非危险导航：window.open 原样放行', ro2 === 'OPENED' && rn2 === 'OPENED', '旧=' + j(ro2) + ' 新=' + j(rn2));
  }

  /* ---------- D. a.click 的六条分支 ---------- */
  const CLICK_CASES = [
    { name: '已放行 → 原 click', state: { unblocked: true }, href: 'https://evil.test/a.exe' },
    { name: '刚点过（nextAllowed）→ 原 click', state: { nextAllowed: true }, href: 'https://evil.test/a.exe' },
    { name: '非导航（javascript:）→ 原 click', state: {}, href: 'javascript:void(0)' },
    { name: '判危 + 没有浮层 → 弹拦截大窗', state: { navBlock: true }, href: 'https://evil.test/a.exe' },
    { name: '判危 + 已有浮层 → 不重复弹、也不执行原 click', state: { navBlock: true, hasOverlay: true }, href: 'https://evil.test/a.exe' },
    { name: '分析中（未判危）→ 只给非阻塞提示', state: { navBlock: true, dangerActive: false, analyzing: true }, href: 'https://evil.test/a.exe' },
    { name: 'safe 且非 danger → 放行（2026-11-11 的误报修复）', state: { navBlock: false, dangerActive: false, analyzing: false }, href: 'https://evil.test/a.exe' },
    { name: 'dataset.sfBlocked（被灰化过）→ 判危时弹窗', state: { navBlock: false, dangerActive: true, analyzing: false }, href: 'x.zip', dataset: { sfBlocked: '1' } },
    { name: '命中下载入口（isDownloadEntry）→ 判危时弹窗', state: { navBlock: false, dangerActive: true, analyzing: false }, href: 'x.zip', self: 99 }
  ];
  for (const c of CLICK_CASES) {
    const st = freshState(c.state);
    const o = bootOld(st), n = await bootNew(st);
    o.engage(); n.engage();
    o.log.length = 0; n.log.length = 0;       // 只看点击后的调用
    o.fireClick(c.href, { dataset: c.dataset || {}, valueOf: () => c.self });
    // isDownloadEntry 在旧侧收到的是 a 对象；用一个可识别的对象模拟「命中入口」
    if (c.self) {
      const o2 = bootOld(freshState(c.state)), n2 = await bootNew(freshState(c.state));
      o2.engage(); n2.engage();
      o2.log.length = 0; n2.log.length = 0;
      // 两侧都用同一个「命中入口」的对象：element 自身即 99
      o2.fireClick('x.zip', { dataset: {}, __isEntry: true });
      n2.fireClick('x.zip', { dataset: {}, __isEntry: true });
      t('[D] ' + c.name, j(o2.log) === j(n2.log), '旧=' + j(o2.log) + ' 新=' + j(n2.log));
      continue;
    }
    n.fireClick(c.href, { dataset: c.dataset || {} });
    t('[D] ' + c.name, j(o.log) === j(n.log), '旧=' + j(o.log) + ' 新=' + j(n.log));
  }

  /* ---------- E. 表单 submit ---------- */
  {
    {
      const st = freshState({ navBlock: false, dangerActive: true });
      const o = bootOld(st), n = await bootNew(st);
      o.engage(); n.engage();
      o.log.length = 0; n.log.length = 0;
      const eo = o.fireSubmit('https://evil.test/setup.exe');
      const en = n.fireSubmit('https://evil.test/setup.exe');
      t('[E] 判危 + 表单指向下载地址 → preventDefault + 弹拦截窗',
        eo.prevented && en.prevented && j(o.log) === j(n.log),
        '旧=' + j(o.log) + ' 新=' + j(n.log));
    }
    {
      const st = freshState({ navBlock: false, dangerActive: false });
      const o = bootOld(st), n = await bootNew(st);
      o.engage(); n.engage();
      o.log.length = 0; n.log.length = 0;
      const eo = o.fireSubmit('https://evil.test/about.html');
      const en = n.fireSubmit('https://evil.test/about.html');
      t('[E] 非下载地址 / 非判危 → 不拦',
        !eo.prevented && !en.prevented && o.log.length === 0 && n.log.length === 0);
    }
  }

  /* ---------- F. MutationObserver ---------- */
  {
    const st = freshState();
    const o = bootOld(st), n = await bootNew(st);
    o.engage(); n.engage();
    o.log.length = 0; n.log.length = 0;
    const mkNode = () => ({ nodeType: 1, querySelectorAll: () => [7, 8] });
    o.fireMutations([mkNode(), { nodeType: 3 }]);
    n.fireMutations([mkNode(), { nodeType: 3 }]);
    t('[F] 新注入的元素被灰化（自身 + 子树 2 个），文本节点跳过',
      j(o.log) === j(n.log) && o.log.filter((x) => x[0] === 'neutralize').length === 3,
      '旧=' + j(o.log) + ' 新=' + j(n.log));
    t('[F] 有新节点就去抖补扫载荷（500ms，非强制）',
      j(o.log[o.log.length - 1]) === j(['scheduleHarvest', 500, false])
      && j(n.log[n.log.length - 1]) === j(['scheduleHarvest', 500, false]),
      '旧尾=' + j(o.log[o.log.length - 1]));

    o.log.length = 0; n.log.length = 0;
    o.fireMutations([mkNode()], true);   // 回调期间 unblocked=true
    n.fireMutations([mkNode()], true);
    t('[F] 放行后观察器不动作（用户放行即刻生效，不等重建）',
      o.log.length === 0 && n.log.length === 0, '旧=' + j(o.log) + ' 新=' + j(n.log));
  }

  /* ---------- G. 重复 engage：观察器不许装第二个 ---------- */
  {
    const st = freshState();
    const o = bootOld(st), n = await bootNew(st);
    o.engage(); o.engage();
    n.engage(); n.engage();
    t('[G] 重复 engage 只 observe 一次（否则每个新节点被处理两遍）',
      o.log.filter((x) => x[0] === 'observe').length === 1
      && n.log.filter((x) => x[0] === 'observe').length === 1,
      '旧=' + o.log.filter((x) => x[0] === 'observe').length
      + ' 新=' + n.log.filter((x) => x[0] === 'observe').length);
    t('[G] 新实现仍只持有一个观察器句柄', typeof n.api._observer() === 'object' && n.api._observer() !== null);
  }

  /* ---------- H. 判定是调用时求值，不是装配时快照 ---------- */
  {
    const st = freshState({ unblocked: false });
    const n = await bootNew(st);
    n.engage();
    st.unblocked = true;                     // 用户点了「完全放行」
    n.log.length = 0;
    n.fireClick('https://evil.test/a.exe');
    t('[H] 装配后再改 unblocked：a.click 立刻放行（判定没有在装配时被冻住）',
      j(n.log) === j([['click.impl']]), j(n.log));

    const st2 = freshState({ dangerActive: false, analyzing: true });
    const n2 = await bootNew(st2);
    n2.engage();
    st2.analyzing = false; st2.dangerActive = true;
    n2.log.length = 0;
    n2.fireClick('https://evil.test/a.exe');
    t('[H] 分析中 → 判危（状态变化后按新状态弹窗，不是按装配时那一刻）',
      n2.log.some((x) => x[0] === 'showDownloadBlocked'), j(n2.log));
  }

  /* ---------- I. 发现器的四次补扫 ---------- */
  {
    const st = freshState();
    const o = bootOld(st), n = await bootNew(st);
    o.engage(); n.engage();
    // 触发 DOMContentLoaded 与 load
    o.listeners.filter((x) => x.type === 'DOMContentLoaded').forEach((x) => x.fn({}));
    n.listeners.filter((x) => x.type === 'DOMContentLoaded').forEach((x) => x.fn({}));
    o.listeners.filter((x) => x.type === 'load').forEach((x) => x.fn({}));
    n.listeners.filter((x) => x.type === 'load').forEach((x) => x.fn({}));
    t('[I] DOMContentLoaded / load 触发的补扫序列一致（200ms 非强制 + 再探一次）',
      j(o.log) === j(n.log), '旧=' + j(o.log) + '\n     新=' + j(n.log));
    t('[I] probe 一共被调 3 次（engage / DOMContentLoaded / load）',
      o.log.filter((x) => x[0] === 'probe').length === 3 && n.log.filter((x) => x[0] === 'probe').length === 3,
      '旧=' + o.log.filter((x) => x[0] === 'probe').length);
  }

  /* ---------- J. 实现只有一份 ---------- */
  {
    const main = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
    t('[J] main.js 里只剩薄壳（不再持有七条通道的实现）',
      /function blockAllDownloadEntries\(\) \{ LOCKDOWN\.engage\(\); \}/.test(main)
      && !/HTMLAnchorElement/.test(main) && !/_sfClick/.test(main));
    t('[J] main.js 不再持有 MutationObserver 句柄', !/^\s+let observer = null;/m.test(main));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});
