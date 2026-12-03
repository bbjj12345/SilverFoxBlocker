#!/usr/bin/env node
'use strict';
/**
 * tools/diff-on-created.js —— 5.14「拦截主流程」迁移的差分验证
 *
 * 旧实现（background.js 原 2872-3033 的 downloads.onCreated 监听器）整段从 .bak 切出，
 *   在 vm 里跑；新实现用真实的 src/app/download/{intake,on-created}.js 装配。
 *   两侧喂同一套桩，比对「端口调用序列 + 最终状态」。
 *
 * 这是本项目里分支最多的一段（7 个同步早退 + 7 个异步早退 + 两段判决），
 *   每一条早退挡的都是一类具体案例。功能测试只能证明「该拦的拦了」，
 *   只有把两侧的**调用序列**并排，才能证明「没多问一次、没少问一次、顺序没变」。
 *
 * 旧侧的自由变量全部由 ctx 上的同名桩提供（旧代码就是这么闭包取值的）；
 *   桩名与新的端口名**刻意对齐**（`_dlListTier` 记成 `dlListTier`、
 *   `_resolverEnd` 记成 `resolverEnd` …），否则没法逐行比。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak/20261202_1410_step5_14_oncreated/background.js'), 'utf8'
).replace(/\r\n/g, '\n');
const BUNDLE = require(path.join(ROOT, 'bg', 'background-main.js'));
const GUARD = require(path.join(ROOT, 'src', 'domain', 'download', 'main-guard.js'));

/* ---------------------------------------------------------------- 旧侧切片 */
const HEAD = 'PF.downloads.onCreated.addListener(function (item) {';
const TAIL = '\n  });\n}\n\n// ===== Chrome 自带 Safe Browsing 兜底';
const i0 = BAK.indexOf(HEAD);
const i1 = BAK.indexOf(TAIL, i0);
if (i0 < 0 || i1 < 0) throw new Error('旧 onCreated 切片失败');
const OLD_BODY = BAK.slice(i0 + HEAD.length, i1);

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

function ser(v, d) {
  const dep = d || 0;
  if (dep > 3) return '…';
  if (typeof v === 'function') return '[fn]';
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(function (x) { return ser(x, dep + 1); }).join(',') + ']';
  const ks = Object.keys(v).sort();
  return '{' + ks.map(function (k) { return k + ':' + ser(v[k], dep + 1); }).join(',') + '}';
}

/* ---------------------------------------------------------------- 桩 */
/*
 * 一条用例 = 一个 sc。两侧各建一份，避免旧侧跑过一次污染新侧（Set/Map 尤其危险）。
 * 所有「查询类」端口都记录调用，两侧记录名一致。
 */
function makeBox(scOrFactory) {
  const sc = (typeof scOrFactory === 'function') ? scOrFactory() : (scOrFactory || {});
  const log = [];
  function push(name, args) { log.push({ name: name, args: args || [] }); }
  function rec(name, impl) {
    return function () {
      const args = Array.prototype.slice.call(arguments);
      push(name, args);
      return impl ? impl.apply(null, args) : undefined;
    };
  }
  function val(name, v) {
    return rec(name, function () { return v; });
  }

  const settings = Object.assign({
    enabledGlobal: true,
    autoBlockDownloads: true,
    allowlist: []
  }, sc.settings || {});

  const probes = new Map(sc.probes || []);
  const reissued = new Set(sc.reissued || []);
  const analysisState = sc.analysisState || {};
  const navCommitTime = sc.navCommitTime || {};
  const state = sc.state || { dangerTabs: {}, releasedHosts: {} };

  /* 查询类端口（两侧同名） */
  const ports = {
    parseHost: rec('parseHost', function (u) {
      try { return new URL(String(u)).hostname.toLowerCase(); } catch (e) { return ''; }
    }),
    isMaliciousDanger: val('isMaliciousDanger', !!sc.dangerMalicious),
    downloadSourceHost: val('downloadSourceHost', sc.srcHost === undefined ? 'src.test' : sc.srcHost),
    downloadSourceUrl: val('downloadSourceUrl', 'https://src.test/p'),
    dlListTier: rec('dlListTier', function (h) {
      if (typeof sc.tier === 'function') return sc.tier(h);
      return sc.tier || '';
    }),
    isKnownBadFilename: val('isKnownBadFilename', !!sc.knownBadFilename),
    isTrustedDownloadHost: val('isTrustedDownloadHost', !!sc.trusted),
    isCloudWhiteUrl: val('isCloudWhiteUrl', !!sc.cloudWhite),
    dlBlacklistHas: val('dlBlacklistHas', !!sc.learned),
    hostMatch: val('hostMatch', !!sc.customWhite),
    isOfficialDomain: val('isOfficialDomain', !!sc.official),
    dlBlProtected: val('dlBlProtected', !!sc.blProtected),
    isHighRiskFile: val('isHighRiskFile', sc.highRisk === undefined ? true : !!sc.highRisk),
    sourceHostOf: val('sourceHostOf', sc.source || { host: '', tabIds: [] }),
    isTainted: val('isTainted', !!sc.tainted),
    classifyLink: val('classifyLink', sc.linkKind || 'none'),
    detectSpoof: val('detectSpoof', !!sc.spoof),
    // 裸读 navCommitTime[tabId]，旧实现不留痕迹 → 不记（否则序列差一条）
    navTimeOf: function (tabId) { return (sc.navCommitTime || {})[tabId]; },
    now: function () { return 1700000000000; },
    autoWindowMs: 1500
  };

  /* 编排类端口 */
  const orch = {
    resolverEnd: rec('resolverEnd'),
    cancelAndErase: rec('cancelAndErase'),
    isAllowedDownload: rec('isAllowedDownload', function () { return !!sc.allowed; }),
    isTabTempAllowed: rec('isTabTempAllowed', function () { return !!sc.tempAllowed; }),
    isSourceReleased: rec('isSourceReleased', function () { return !!sc.sourceReleased; }),
    checkAutoDownload: rec('checkAutoDownload', function () { return !!sc.autoDownload; }),
    warnSharedPayload: rec('warnSharedPayload', function () {
      return sc.warnShared ? { tabId: 9 } : null;
    }),
    confirmHighRisk: rec('confirmHighRisk'),
    siteKeyOfItem: rec('siteKeyOfItem', function () { return 'site.test'; }),
    holdDownload: rec('holdDownload'),
    hasPass: rec('hasPass', function () { return !!sc.hasPass; }),
    clearPass: rec('clearPass'),
    analyzingTabOf: rec('analyzingTabOf', function () { return sc.analyzingTabId; }),
    cancelDownload: rec('cancelDownload'),
    markTainted: rec('markTainted'),
    noteUnattributed: rec('noteUnattributed'),
    loadState: rec('loadState', function () { return Promise.resolve(state); }),
    getSettings: rec('getSettings', function () { return Promise.resolve(settings); }),
    cloudReady: rec('cloudReady', function () { return Promise.resolve(); })
  };

  const box = {
    log: log,
    rec: rec,
    initial: { probes: probes.size, reissued: reissued.size },
    sc: sc,
    ports: ports,
    orch: orch,
    settings: settings,
    probes: probes,
    reissued: reissued,
    analysisState: analysisState,
    navCommitTime: navCommitTime,
    state: state,

    /* ---- 旧侧同名自由变量 ---- */
    _resolverProbes: probes,
    reissuedUrls: reissued,
    AUTO_WINDOW_MS: 1500,
    _resolverEnd: orch.resolverEnd,
    _cancelAndErase: orch.cancelAndErase,
    isAllowedDownload: orch.isAllowedDownload,
    isTabTempAllowed: orch.isTabTempAllowed,
    isSourceReleased: orch.isSourceReleased,
    checkAutoDownload: orch.checkAutoDownload,
    _warnSourceSharedPayload: orch.warnSharedPayload,
    confirmHighRiskDownload: orch.confirmHighRisk,
    _siteKeyOfItem: orch.siteKeyOfItem,
    holdDownload: orch.holdDownload,
    _A: { hasPass: orch.hasPass, clearPass: orch.clearPass },
    _analyzingTabBySource: orch.analyzingTabOf,
    cancelDownload: orch.cancelDownload,
    markTainted: orch.markTainted,
    _noteUnattributed: orch.noteUnattributed,
    loadState: orch.loadState,
    getSettings: orch.getSettings,
    cloudReady: orch.cloudReady,
    _authReady: Promise.resolve(),
    _siteReady: Promise.resolve(),
    // 固定时钟：旧代码用真实 Date.now() 算 sinceNavMs，新侧走注入的 now()。
    //   不钉死时间轴，auto-window 那条用例两边会得到完全不同的结论（一个命中一个不命中）。
    Date: { now: function () { return 1700000000000; } },
    PF: { runtime: { id: 'self-ext' }, downloads: {} },
    GUARD: GUARD,
    console: { log: function () {} }
  };

  /* intake 的端口在旧侧是散落的自由函数，这里统一挂到 ctx 上（名字与 rec 记录名一致） */
  Object.keys(ports).forEach(function (k) { if (!(k in box)) box[k] = ports[k]; });
  box.SF = {
    isOfficialDomain: ports.isOfficialDomain,
    classifyLink: ports.classifyLink,
    detectSpoof: ports.detectSpoof
  };
  box.hostMatch = ports.hostMatch;
  box.dlBlacklistHas = ports.dlBlacklistHas;
  box._dlListTier = ports.dlListTier;
  box._dlBlProtected = ports.dlBlProtected;
  box.isHighRiskFile = ports.isHighRiskFile;
  box.isKnownBadFilename = ports.isKnownBadFilename;
  box.isTrustedDownloadHost = ports.isTrustedDownloadHost;
  box.isCloudWhiteUrl = ports.isCloudWhiteUrl;
  box.isMaliciousDanger = ports.isMaliciousDanger;
  box.downloadSourceHost = ports.downloadSourceHost;
  box.downloadSourceUrl = ports.downloadSourceUrl;
  box.parseHost = ports.parseHost;
  box.sourceHostOf = ports.sourceHostOf;
  box.isTainted = ports.isTainted;

  return box;
}

/* ---------------------------------------------------------------- 两侧 */
function runOld(use) {
  const box = makeBox(use.sc);
  const ctx = vm.createContext(box);
  vm.runInContext('globalThis.__h = (function (item) {' + OLD_BODY + '\n});', ctx);
  ctx.__h(use.item);
  return box;
}

function runNew(use) {
  const box = makeBox(use.sc);
  const intake = BUNDLE.DLACT.createIntake(box.ports);
  const handler = BUNDLE.DLACT.createOnCreatedHandler({
    parseHost: box.ports.parseHost,
    resolverProbe: {
      // 纯读：旧实现直接调 Map.has，不会留下任何可观察痕迹，这里也不记（否则序列对不上）
      has: function (id) { return box.probes.has(id); },
      end: box.orch.resolverEnd,
      cancelAndErase: box.orch.cancelAndErase
    },
    reissued: {
      // 同理：has / delete 在旧实现里是裸 Set 操作。clear 的效果看 snap 的 reissued 数组
      has: function (u) { return box.reissued.has(u); },
      clear: function (u) { box.reissued.delete(u); }
    },
    allowed: {
      isAllowed: box.orch.isAllowedDownload,
      isTempTab: box.orch.isTabTempAllowed,
      isSourceReleased: box.orch.isSourceReleased
    },
    isSelfExtension: function (id) { return id === 'self-ext'; },
    ready: function () {
      return Promise.all([box.orch.getSettings(), box.orch.cloudReady(), Promise.resolve(), Promise.resolve()]);
    },
    checkAutoDownload: box.orch.checkAutoDownload,
    warnSharedPayload: box.orch.warnSharedPayload,
    confirmHighRisk: box.orch.confirmHighRisk,
    siteKeyOfItem: box.orch.siteKeyOfItem,
    gate: {
      analyzingTabOf: box.orch.analyzingTabOf,
      isAnalyzing: function (tabId) { return box.analysisState[tabId] === 'analyzing'; },
      hasPass: box.orch.hasPass,
      clearPass: box.orch.clearPass,
      hold: box.orch.holdDownload
    },
    intake: intake,
    guard: {
      judgeMain: GUARD.judgeMainDownload,
      judgeSource: GUARD.judgeSourceStage,
      BLOCK: GUARD.MAIN_ACTION.BLOCK,
      BLOCK_ASK: GUARD.MAIN_ACTION.BLOCK_ASK,
      SKIP: GUARD.MAIN_ACTION.SKIP
    },
    cancelDownload: box.orch.cancelDownload,
    markTainted: box.orch.markTainted,
    noteUnattributed: box.orch.noteUnattributed,
    loadState: box.orch.loadState,
    log: function () {}
  });
  handler(use.item);
  return box;
}

function snap(box) {
  return {
    calls: box.log.map(function (c) {
      return c.name + '(' + c.args.map(function (a) { return ser(a); }).join(',') + ')';
    }),
    probes: box.probes.size,
    reissued: Array.from(box.reissued).sort(),
    analysisState: ser(box.analysisState)
  };
}

/* ---------------------------------------------------------------- 比对 */
const only = process.argv[2] || '';
let curGroup = '';

async function diff(name, use) {
  if (only && name.indexOf(only) === -1) return;
  const o = runOld(use);
  const n = runNew(use);
  // 两侧都有 ready().then / loadState().then，等一轮宏任务让整条链跑完
  await new Promise(function (r) { setTimeout(r, 20); });

  const a = JSON.stringify(snap(o)), b = JSON.stringify(snap(n));
  ok('[' + curGroup + '] ' + name, a === b, a === b ? '' : '\n  旧: ' + a + '\n  新: ' + b);

  // 护栏用「相对初值有没有变化」：② 那条用例的正确行为就是把 reissued 从 1 条清成 0 条
  const moved = n.log.length > 0
    || n.probes.size !== n.initial.probes
    || n.reissued.size !== n.initial.reissued;
  if (use.allowNoop) ok('[' + curGroup + '] ' + name + '（护栏：确实没动）', !moved, JSON.stringify(snap(n)));
  else ok('[' + curGroup + '] ' + name + '（护栏：确实动了）', moved, JSON.stringify(snap(n)));
}

function group(name, fn) { curGroup = name; return fn(); }

/* ================================================================ 用例 */
const ITEM = { id: 7, url: 'https://dl.test/a.exe', filename: 'a.exe', tabId: 9 };


(async function main() {
  console.log('[拦截主流程] 旧 onCreated（.bak 切片）vs 新装配（intake + on-created）');

  /* ---- 阶段 0：同步早退 ---- */
  await group('同步早退', async function () {
    await diff('item 没有 url → 直接忽略', {
      item: { id: 1 }, sc: function () { return {}; }, allowNoop: true
    });

    await diff('① 解析器探测页 → 结束跟随 + 取消擦除', {
      item: ITEM, sc: function () { return { probes: [[9, {}]] }; }
    });

    await diff('② 静默重下的 URL → 清标记放行', {
      item: ITEM, sc: function () { return { reissued: [ITEM.url] }; }
    });

    await diff('③ 放行账本命中 → 放行', {
      item: ITEM, sc: function () { return { allowed: true }; }
    });

    await diff('④ 本扩展自身发起 → 放行', {
      item: Object.assign({}, ITEM, { byExtensionId: 'self-ext' }),
      sc: function () { return {}; }
    });

    await diff('④ 其它扩展发起 → 继续判定（后被 extOther 拦下）', {
      item: Object.assign({}, ITEM, { byExtensionId: 'other-ext' }),
      sc: function () { return {}; }
    });

    await diff('⑤ 标签临时放行窗口 → 放行', {
      item: ITEM, sc: function () { return { tempAllowed: true }; }
    });

    await diff('⑥ 站点已完全放行 → 放行', {
      item: ITEM, sc: function () { return { sourceReleased: true }; }
    });

    await diff('tabId 为 -1 时仍走完全程', {
      item: Object.assign({}, ITEM, { tabId: -1 }),
      sc: function () { return {}; }
    });
  });

  /* ---- 阶段 1：异步早退 ---- */
  await group('异步早退', async function () {
    await diff('⑦ 自动下载命中 → 交给自动下载流程', {
      item: ITEM, sc: function () { return { autoDownload: true }; }
    });

    await diff('⑧ warn 页共享对象存储 → 补一次确认', {
      item: ITEM, sc: function () { return { warnShared: true }; }
    });

    await diff('⑨ 分析闸门命中 → 挂起', {
      item: ITEM,
      sc: function () { return { analysisState: { 9: 'analyzing' } }; }
    });

    await diff('⑨ 闸门期间已有 pass → 清标记后继续判', {
      item: ITEM,
      sc: function () { return { analysisState: { 9: 'analyzing' }, hasPass: true }; }
    });

    await diff('⑨ tabId=-1 时按来源反查到分析中的标签', {
      item: Object.assign({}, ITEM, { tabId: -1 }),
      sc: function () { return { analysisState: { 5: 'analyzing' }, analyzingTabId: 5 }; }
    });

    await diff('⑩ 总开关关闭 → 放弃', {
      item: ITEM, sc: function () { return { settings: { enabledGlobal: false } }; }
    });

    await diff('⑩ 拦截开关关闭 → 放弃', {
      item: ITEM, sc: function () { return { settings: { autoBlockDownloads: false } }; }
    });
  });

  /* ---- 第一段判决 ---- */
  await group('第一段判决', async function () {
    await diff('Safe Browsing 判恶意 → 取消', {
      item: ITEM, sc: function () { return { dangerMalicious: true }; }
    });

    await diff('名单命中（下载域）→ 取消', {
      item: ITEM, sc: function () { return { tier: 'bad' }; }
    });

    await diff('名单命中（来源域）→ 取消，host 取来源', {
      item: ITEM,
      sc: function () { return { tier: function (h) { return h === 'src.test' ? 'bad' : ''; } }; }
    });

    await diff('文件名 IOC → 取消', {
      item: ITEM, sc: function () { return { knownBadFilename: true }; }
    });

    await diff('可信下载源 → 放行', {
      item: ITEM, sc: function () { return { trusted: true }; }
    });

    await diff('云端路径白名单 → 放行', {
      item: ITEM, sc: function () { return { cloudWhite: true }; }
    });

    await diff('学习黑名单命中 → 取消', {
      item: ITEM, sc: function () { return { learned: true }; }
    });

    await diff('其它扩展 + 高危后缀 → 取消并询问', {
      item: Object.assign({}, ITEM, { byExtensionId: 'other-ext' }),
      sc: function () { return {}; }
    });

    await diff('其它扩展 + 用户白名单 → 放行', {
      item: Object.assign({}, ITEM, { byExtensionId: 'other-ext' }),
      sc: function () { return { customWhite: true }; }
    });

    await diff('其它扩展 + 非高危文件 → 放行', {
      item: Object.assign({}, ITEM, { byExtensionId: 'other-ext' }),
      sc: function () { return { highRisk: false }; }
    });
  });

  /* ---- 第二段判决 ---- */
  await group('第二段判决', async function () {
    await diff('来源页被判危险 → 取消', {
      item: ITEM,
      sc: function () { return { source: { host: 'evil.test', tabIds: [9] } }; }
    });

    await diff('跳转链污染 + 可执行链接 → 取消', {
      item: ITEM,
      sc: function () { return { tainted: true, linkKind: 'exec' }; }
    });

    await diff('跳转链污染 + 普通页面 → 继续判', {
      item: ITEM,
      sc: function () { return { tainted: true, linkKind: 'page', customWhite: true }; }
    });

    await diff('来源仿冒 → 标记污染链 + 取消', {
      item: ITEM, sc: function () { return { spoof: true }; }
    });

    await diff('刚载入就下高危文件 → 标记污染链 + 取消', {
      item: ITEM,
      sc: function () {
        return { navCommitTime: { 9: 1700000000000 - 300 }, linkKind: 'none' };
      }
    });

    await diff('来源可信 → 放行', {
      item: ITEM, sc: function () { return { official: true }; }
    });

    await diff('没有分支接住 → 留未归因记录', {
      item: ITEM, sc: function () { return { navCommitTime: { 9: 1700000000000 - 60000 } }; }
    });
  });

  console.log((fail ? 'FAIL' : 'PASS') + ' 拦截主流程差分：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
