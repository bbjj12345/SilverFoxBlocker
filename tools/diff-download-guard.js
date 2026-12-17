/**
 * 差异验证：拦截「决策」迁移前后逐项一致
 *
 * 方法：从 .bak 原件**按行号抽取**旧实现（checkAutoDownload 整个函数 + onCreated 主链判定段），
 *   与新领域层判决 + 编排层动作执行，喂**同一组事实桩**，比对「动作序列 + 参数」。
 *
 * 为什么两侧都注入同一组事实桩：本差分验证的是「同样的事实 → 同样的判决与动作」。
 *   「事实怎么算出来」是 _dlListTier / isHighRiskFile 那些函数的责任，它们本轮没动。
 *   如果让两侧各自去算，任何一处算错都会掩盖判决错误 —— 这是上一次审计里学到的教训
 *   （两边都坏得一样，测试全绿）。
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak/20261202_0000_step5_6_guard/background.js');
const B = require(path.join(ROOT, 'bg', 'background-main.js'));
const G = B.GUARD;

const src = fs.readFileSync(BAK, 'utf8');
const lines = src.split('\r\n');

function sliceLines(a, z) {
  return lines.slice(a - 1, z).join('\r\n');
}

let pass = 0, fail = 0;
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; return; }
  fail++;
  console.log('  ✗ ' + name + '\n      实际 ' + g + '\n      期望 ' + w);
}
function ok(name, cond, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log('  ✗ ' + name + (extra === undefined ? '' : '  ' + JSON.stringify(extra)));
}

/* ================================================================ 旧实现抽取 */
const OLD_A = sliceLines(712, 790);
if (!OLD_A.startsWith('function checkAutoDownload(')) throw new Error('checkAutoDownload 切片起点错');
if (!OLD_A.trimEnd().endsWith('}')) throw new Error('checkAutoDownload 切片终点错');

const OLD_B = sliceLines(4471, 4603);
if (!OLD_B.startsWith('      if (!settings.enabledGlobal || !settings.autoBlockDownloads) return;')) {
  throw new Error('主链切片起点错');
}
if (!OLD_B.trimEnd().endsWith('});')) throw new Error('主链切片终点错');

/**
 * 造一组「事实源」。两侧共用，保证看到的世界完全相同。
 */
function makeFacts(cfg) {
  const c = cfg || {};
  const log = [];
  const f = {
    log: log,
    // —— 事实函数
    isHighRisk: function () { return !!c.highRisk; },
    hardBad: function () { return !!c.hardBad; },
    hasStrong: function () { return !!c.strongGesture; },
    hasGesture: function () { return !!c.gesture; },
    blProtected: function () { return !!c.blProtected; },
    siteKey: function () { return c.siteKey || ''; },
    siteSeen: function () { return !!c.siteSeen; },
    auth: function () { return c.authVerdict || 'confirm'; },
    tierMain: function () { return c.tierMain || ''; },
    tierSrc: function () { return c.tierSrc || ''; },
    knownBadName: function () { return !!c.knownBadFilename; },
    trustedHost: function () { return !!c.trustedDownloadHost; },
    whiteUrl: function () { return !!c.cloudWhiteUrl; },
    learned: function () { return !!c.dlBlacklisted; },
    customWhite: function () { return !!c.customWhiteHost; },
    dangerMalicious: function () { return !!c.dangerMalicious; },
    dangerSrcHost: function () { return c.dangerSrcHost || ''; },
    dangerSrcTabIds: function () { return c.dangerSrcTabIds || []; },
    tainted: function () { return !!c.tainted; },
    linkType: function () { return c.linkType || 'other'; },
    spoof: function () { return !!c.srcSpoof; },
    navT0: function () { return c.navT0 || 0; },
    settings: function () {
      return {
        enabledGlobal: c.enabledGlobal !== false,
        autoBlockDownloads: c.autoBlockDownloads !== false,
        autoDownloadGuard: c.autoDownloadGuard !== false,
        allowlist: [],
        customBadDomains: [],
        exceptionDomains: []
      };
    }
  };
  return f;
}

/* ================================================================ ① 自动下载判定 */
function runOldAuto(item, cfg) {
  const f = makeFacts(cfg);
  const settings = f.settings();
  const fn = new Function(
    'item', 'settings', 'tabId',
    'PF', 'analysisState', '_analyzingTabBySource', '_dlUiTab', '_anyAnalyzingTab',
    'isHighRiskFile', '_hasStrongGesture', '_hasGesture', '_dlBlProtected', 'parseHost',
    'blockAutoDownload', '_isHardBadDownload', '_siteKeyOfItem', '_siteSeen',
    'confirmHighRiskDownload', '_authDecide', '_markAuthPass', '_notifyAuthAllow',
    'GESTURE_ANALYSIS_MS', 'GESTURE_FRESH_MS', 'console',
    'var _lastAuthReason = "";\r\n' + OLD_A + '\r\nreturn checkAutoDownload;'
  )(
    item, settings, cfg.tabId,
    { runtime: { id: 'self' } },
    cfg.analysisState || {},
    function () { return cfg.statTab === undefined ? cfg.tabId : cfg.statTab; },
    function () { return cfg.uiTab === undefined ? cfg.tabId : cfg.uiTab; },
    function () { return cfg.anyAnalyzingTab === undefined ? (cfg.tabId >= 0 ? cfg.tabId : null) : cfg.anyAnalyzingTab; },
    function () { return f.isHighRisk(); },
    function () { return f.hasStrong(); },
    function () { return f.hasGesture(); },
    function () { return f.blProtected(); },
    function () { return 'payload.test'; },
    function (it, tid, why) { f.log.push(['block', why, it.id, tid]); },
    function () { return f.hardBad(); },
    function () { return f.siteKey(); },
    function () { return f.siteSeen(); },
    function (it, tid, why, key) { f.log.push(['confirm', why, it.id, tid, key === undefined ? null : key]); },
    function () { f.log.push(['authDecide']); return f.auth(); },
    function (it) { f.log.push(['markPass', it.id]); },
    function (it, tid, why) { f.log.push(['notifyAllow', tid, why]); },
    3000, 5000,
    { log: function () {}, warn: function () {}, error: function () {} }
  );
  const r = fn(item, settings, cfg.tabId);
  return { ret: r, log: f.log };
}

function runNewAuto(item, cfg) {
  const f = makeFacts(cfg);
  const settings = f.settings();
  const log = [];
  const tabId = cfg.tabId;
  let dlTab = (tabId != null && tabId >= 0) ? tabId : (cfg.statTab === undefined ? tabId : cfg.statTab);
  if (dlTab == null || dlTab < 0) dlTab = (cfg.uiTab === undefined ? tabId : cfg.uiTab);
  const analysisState = cfg.analysisState || {};
  const analyzing = (dlTab != null && dlTab >= 0)
    ? (analysisState[dlTab] === 'analyzing')
    : (settings.enabledGlobal && !!(cfg.anyAnalyzingTab === undefined ? (tabId >= 0 ? tabId : null) : cfg.anyAnalyzingTab));

  const facts = {
    byExtensionOther: !!item.byExtensionId && item.byExtensionId !== 'self',
    highRisk: f.isHighRisk(),
    enabledGlobal: settings.enabledGlobal,
    autoDownloadGuard: settings.autoDownloadGuard,
    analyzing: analyzing,
    strongGesture: f.hasStrong(),
    gesture: f.hasGesture(),
    blProtected: f.blProtected(),
    hardBad: f.hardBad(),
    siteKey: f.siteKey(),
    siteSeen: false
  };
  facts.siteSeen = facts.siteKey ? f.siteSeen() : false;

  let v = G.judgeAutoDownload(facts);
  if (v.action === G.AUTO_ACTION.NEED_AUTH) {
    log.push(['authDecide']);
    facts.authVerdict = f.auth();
    v = G.judgeAutoDownload(facts);
  }
  if (v.action === G.AUTO_ACTION.BLOCK) {
    const tid = (dlTab != null) ? dlTab : (cfg.anyAnalyzingTab === undefined ? (tabId >= 0 ? tabId : null) : cfg.anyAnalyzingTab);
    log.push(['block', v.reason, item.id, tid]);
    return { ret: true, log: log };
  }
  if (v.action === G.AUTO_ACTION.CONFIRM) {
    const tid = (dlTab != null) ? dlTab : (cfg.uiTab === undefined ? tabId : cfg.uiTab);
    log.push(['confirm', v.reason, item.id, tid, v.siteKey === undefined ? null : v.siteKey]);
    return { ret: true, log: log };
  }
  if (v.action === G.AUTO_ACTION.AUTH_ALLOW) {
    log.push(['markPass', item.id]);
    log.push(['notifyAllow', dlTab, '']);
    return { ret: false, log: log };
  }
  return { ret: false, log: log };
}

function cmpAuto(name, cfg, item) {
  const it = Object.assign({ id: 11, url: 'https://cdn.example.com/a.exe', filename: 'a.exe' }, item || {});
  // cfg.byExtensionId 是「这条下载由谁发起」的事实，两侧都必须从 item 上读到同一个值
  if (cfg.byExtensionId && !it.byExtensionId) it.byExtensionId = cfg.byExtensionId;
  const o = runOldAuto(it, cfg);
  const n = runNewAuto(it, cfg);
  eq(name + ' · 返回值', n.ret, o.ret);
  eq(name + ' · 动作序列', n.log, o.log);
}

console.log('1) 自动下载判定（checkAutoDownload）');
cmpAuto('① 其它扩展发起 → 不抢判定', { byExtensionId: 'thunder', tabId: 5 });
cmpAuto('② 非高危 + 分析期 + 无强手势 → 拦', { tabId: 5, analysisState: { 5: 'analyzing' }, strongGesture: false });
cmpAuto('③ 非高危 + 分析期 + 强手势 → 放行', { tabId: 5, analysisState: { 5: 'analyzing' }, strongGesture: true, gesture: true });
cmpAuto('④ 非高危 + 无手势 + 普通主机 → 拦', { tabId: 5, gesture: false, blProtected: false });
cmpAuto('⑤ 非高危 + 无手势 + 受保护主机 → 放行', { tabId: 5, gesture: false, blProtected: true });
cmpAuto('⑥ 非高危 + 有手势 → 放行', { tabId: 5, gesture: true });
cmpAuto('⑦ 非高危 + 增强开关关 → 放行', { tabId: 5, autoDownloadGuard: false, gesture: false });
cmpAuto('⑧ 高危 + 硬黑名单 → 交给主链路', { tabId: 5, highRisk: true, hardBad: true });
cmpAuto('⑨ 高危 + 总开关关 → 放行', { tabId: 5, highRisk: true, enabledGlobal: false });
cmpAuto('⑩ 高危 + 增强关 + 非分析期 → 放行', { tabId: 5, highRisk: true, autoDownloadGuard: false });
cmpAuto('⑪ 高危 + 首站（非分析期）→ confirm siteFirst', { tabId: 5, highRisk: true, siteKey: 'evil.com', siteSeen: false });
cmpAuto('⑫ 高危 + 首站（分析期）→ confirm analysis + 打日志', { tabId: 5, highRisk: true, analyzing: true, analysisState: { 5: 'analyzing' }, siteKey: 'evil.com', siteSeen: false });
cmpAuto('⑬ 高危 + 已确认站 + 授权放行 → markPass + 轻提示', { tabId: 5, highRisk: true, siteKey: 'ok.com', siteSeen: true, authVerdict: 'allow' });
cmpAuto('⑭ 高危 + 已确认站 + 无授权 → confirm first', { tabId: 5, highRisk: true, siteKey: 'ok.com', siteSeen: true, authVerdict: 'confirm' });
cmpAuto('⑮ 高危 + 拿不到来源站 + 分析期 → confirm analysis', { tabId: 5, highRisk: true, analyzing: true, analysisState: { 5: 'analyzing' }, siteKey: '', authVerdict: 'confirm' });
cmpAuto('⑯ tabId=-1 靠来源反查（分析态）', { tabId: -1, statTab: 7, highRisk: false, analysisState: { 7: 'analyzing' }, strongGesture: false });
cmpAuto('⑰ tabId=-1 靠来源反查（高危首站）', { tabId: -1, statTab: 7, highRisk: true, siteKey: 'evil.com', siteSeen: false });

/* ================================================================ ② 主链判定 */
function runOldMain(item, cfg) {
  const f = makeFacts(cfg);
  const settings = f.settings();
  const body = 'return function (item, settings, host) {\n'
    + '  var __reachedEnd = false;\n'
    + '  var __run = function () {\n'
    + OLD_B + '\r\n'
    + '    __reachedEnd = true;\n'
    + '  };\n'
    + '  __run();\n'
    + '  return __reachedEnd;\n'
    + '};';
  const fn = new Function(
    'isMaliciousDanger', 'cancelDownload', '_dlListTier', 'isKnownBadFilename',
    'isTrustedDownloadHost', 'isCloudWhiteUrl', 'dlBlacklistHas', 'SF', 'hostMatch',
    '_dlBlProtected', 'isHighRiskFile', 'downloadSourceHost', 'downloadSourceUrl',
    'loadState', 'sourceHostOf', 'isTainted', 'markTainted', '_noteUnattributed',
    'navCommitTime', 'AUTO_WINDOW_MS', 'Date',
    body
  )(
    function () { return f.dangerMalicious(); },
    function (id, h, tabs, url, fn2, ext) { f.log.push(['cancel', id, h, tabs, ext === undefined ? null : !!ext]); },
    function (h) { return h === 'payload.test' ? f.tierMain() : f.tierSrc(); },
    function () { return f.knownBadName(); },
    function () { return f.trustedHost(); },
    function () { return f.whiteUrl(); },
    function () { return f.learned(); },
    { isOfficialDomain: function () { return !!cfg.srcOfficial; }, classifyLink: function () { return f.linkType(); }, detectSpoof: function () { return f.spoof(); } },
    function (h, list, kind) { return kind === 'customWhite' ? f.customWhite() : false; },
    function () { return !!cfg.blProtected; },
    function () { return f.isHighRisk(); },
    function () { return cfg.srcHost || ''; },
    function () { return cfg.srcUrl || ''; },
    // 同步 thenable：让 .then 立即执行，整段变成同步，便于逐项比对
    function () { return { then: function (cb) { cb({}); } }; },
    function () { return { host: f.dangerSrcHost(), tabIds: f.dangerSrcTabIds() }; },
    function () { return f.tainted(); },
    function (it, h) { f.log.push(['taint', h]); },
    function () { f.log.push(['unattributed']); },
    cfg.navT0 ? { 5: cfg.navT0 } : {},
    3000,
    { now: function () { return cfg.navT0 ? cfg.navT0 + 1000 : 0; } }
  )(item, settings, 'payload.test');
  return { reachedEnd: fn, log: f.log };
}

function runNewMain(item, cfg) {
  const f = makeFacts(cfg);
  const settings = f.settings();
  const log = [];
  const srcHost = cfg.srcHost || '';
  const host = 'payload.test';

  const mf = {
    enabledGlobal: settings.enabledGlobal,
    autoBlockDownloads: settings.autoBlockDownloads,
    dangerMalicious: f.dangerMalicious(),
    host: host,
    srcHost: srcHost,
    tabId: item.tabId,
    tierMain: f.tierMain(),
    tierSrc: srcHost ? f.tierSrc() : '',
    knownBadFilename: f.knownBadName(),
    trustedDownloadHost: f.trustedHost(),
    cloudWhiteUrl: f.whiteUrl(),
    dlBlacklisted: f.learned(),
    extOther: !!item.byExtensionId,
    customWhiteHost: f.customWhite(),
    srcOfficialOrWhite: !!srcHost && (!!cfg.srcOfficial || f.customWhite()),
    blProtected: !!cfg.blProtected,
    highRisk: f.isHighRisk()
  };
  const mv = G.judgeMainDownload(mf);
  if (mv.action === G.MAIN_ACTION.BLOCK || mv.action === G.MAIN_ACTION.BLOCK_ASK) {
    log.push(['cancel', item.id, mv.host, mv.tabIds, mv.ask ? true : null]);
    return { reachedEnd: false, log: log };
  }
  if (mv.action === G.MAIN_ACTION.SKIP) return { reachedEnd: false, log: log };

  const sf = {
    host: host,
    srcHost: srcHost,
    tabId: item.tabId,
    highRisk: mf.highRisk,
    dangerSrcHost: f.dangerSrcHost(),
    dangerSrcTabIds: f.dangerSrcTabIds(),
    tainted: f.tainted(),
    taintedLinkType: f.linkType(),
    customWhiteHost: mf.customWhiteHost,
    cloudWhiteUrl: mf.cloudWhiteUrl,
    srcOfficialOrWhite: mf.srcOfficialOrWhite,
    srcSpoof: !!srcHost && !cfg.srcOfficial && f.spoof(),
    sinceNavMs: cfg.navT0 ? 1000 : 0,
    autoWindowMs: 3000
  };
  const sv = G.judgeSourceStage(sf);
  // 旧实现的 return 发生在 loadState().then 回调里，同步段照样走到末尾 ——
  //   所以从这里往后 reachedEnd 恒为 true，只有第一段的提前 return 才算 false。
  if (sv.action === G.MAIN_ACTION.BLOCK) {
    if (sv.taint) log.push(['taint', sv.host]);
    log.push(['cancel', item.id, sv.host, sv.tabIds, null]);
    return { reachedEnd: true, log: log };
  }
  if (sv.reason === 'unattributed') log.push(['unattributed']);
  return { reachedEnd: true, log: log };
}

function cmpMain(name, cfg, item) {
  const it = item || { id: 21, url: 'https://cdn.example.com/a.exe', filename: 'a.exe', tabId: 5, danger: 'safe' };
  const o = runOldMain(it, cfg);
  const n = runNewMain(it, cfg);
  eq(name + ' · 是否走到段尾', n.reachedEnd, o.reachedEnd);
  eq(name + ' · 动作序列', n.log, o.log);
}

console.log('2) 主链判定（onCreated 判定段）');
cmpMain('① 总开关关 → 直接放行', { enabledGlobal: false });
cmpMain('② 拦截开关关 → 直接放行', { autoBlockDownloads: false });
cmpMain('③ Safe Browsing 判恶意 → 拦', { dangerMalicious: true });
cmpMain('④ 云端黑名单（载荷侧）→ 拦', { tierMain: 'bad' });
cmpMain('⑤ 云端黑名单（来源侧）→ 拦来源主机', { tierSrc: 'bad', srcHost: 'evil.com' });
cmpMain('⑥ 例外命中（exc）→ 不拦，继续往下', { tierMain: 'exc', tierSrc: 'exc' });
cmpMain('⑦ 文件名 IOC → 拦', { knownBadFilename: true });
cmpMain('⑧ 可信下载源 → 放行', { trustedDownloadHost: true });
cmpMain('⑨ 路径白名单 → 放行', { cloudWhiteUrl: true });
cmpMain('⑩ 学习黑名单 → 拦', { dlBlacklisted: true });
cmpMain('⑪ 其它扩展 + 用户白名单 → 放行', { byExt: true }, { id: 21, url: 'https://x.com/a.exe', filename: 'a.exe', tabId: 5, byExtensionId: 'idm' });
cmpMain('⑫ 其它扩展 + 高危 + 无白名单 → 拦并弹询问窗', { byExt: true, highRisk: true }, { id: 21, url: 'https://x.com/a.exe', filename: 'a.exe', tabId: 5, byExtensionId: 'idm' });
cmpMain('⑬ 其它扩展 + 非高危 → 放行', { byExt: true, highRisk: false }, { id: 21, url: 'https://x.com/a.mp4', filename: 'a.mp4', tabId: 5, byExtensionId: 'idm' });
cmpMain('⑭ 来源页判危 → 拦来源主机与标签页', { dangerSrcHost: 'evil.com', dangerSrcTabIds: [5] });
cmpMain('⑮ 跳转链污染 + 可执行 → 拦', { tainted: true, linkType: 'exec' });
cmpMain('⑯ 跳转链污染 + 普通类型 → 不拦', { tainted: true, linkType: 'other' });
cmpMain('⑰ 来源仿冒 + 高危 → 先标记污染再拦', { srcHost: 'deepseek-aps.com.cn', srcSpoof: true, highRisk: true });
cmpMain('⑱ 抢跑窗口内 + 高危 → 先标记污染再拦', { srcHost: 'evil.com', highRisk: true, navT0: 1000 });
cmpMain('⑲ 来源可信 + 高危 → 放行', { srcHost: 'qq.com', srcOfficial: true, highRisk: true });
cmpMain('⑳ 全都不命中 → 走到段尾 + 留未归因', {});

/* ================================================================ ③ 结构性护栏 */
console.log('3) 结构护栏');
(function () {
  const cur = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
  ok('background.js 不再自带判定顺序（_tierMain 已消失）', cur.indexOf('_tierMain') === -1);
  ok('主链只剩两处判决调用', (cur.match(/GUARD\.judge(MainDownload|SourceStage)/g) || []).length === 2);
  ok('checkAutoDownload 只剩一处判决调用入口', (cur.match(/GUARD\.judgeAutoDownload\(facts\)/g) || []).length === 2);
  /* ★ 2026-12-15：非高危静态资源豁免（assetSave）是**新实现独有**的分支 —— 旧实现里没有
     「图片/音视频/字体」这个概念，所以它不进「旧 vs 新」差分（事实桩不传 assetSave 时
     两侧仍然逐项一致，见上面 cmpAuto）。这里用两条单向断言锁住：
       · 传 assetSave 时必须 skip/asset，且**先于**分析期；
       · 同一事实去掉 assetSave 必须回到 block/analysis（旧语义没被顺手改掉）。
     为什么不留「改两处才生效」的隐患：这条分支是修「右键另存图片被拦」的唯一出口，
     被合并/删掉时若没人报错，用户会重新看到壁纸保存被拦。 */
  (function () {
    const b = {
      highRisk: false, enabledGlobal: true, autoDownloadGuard: true, byExtensionOther: false,
      analyzing: true, strongGesture: false, gesture: false, blProtected: false,
      siteKey: 'wp.example', siteSeen: true
    };
    const withAsset = G.judgeAutoDownload(Object.assign({}, b, { assetSave: true }));
    ok('非高危 + assetSave → skip/asset（且先于分析期）',
      withAsset.action === G.AUTO_ACTION.SKIP && withAsset.reason === 'asset',
      withAsset.action + '/' + withAsset.reason);
    const withoutAsset = G.judgeAutoDownload(Object.assign({}, b, { assetSave: false }));
    ok('同一事实去掉 assetSave → 仍 block/analysis（旧语义未改）',
      withoutAsset.action === G.AUTO_ACTION.BLOCK && withoutAsset.reason === 'analysis',
      withoutAsset.action + '/' + withoutAsset.reason);
  })();
  ok('领域层决策模块零 CJK', (function () {
    const a = fs.readFileSync(path.join(ROOT, 'src/domain/download/auto-guard.js'), 'utf8');
    const b = fs.readFileSync(path.join(ROOT, 'src/domain/download/main-guard.js'), 'utf8');
    // 去掉注释后再查汉字
    const strip = function (s) { return s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''); };
    return !/[\u4e00-\u9fa5]/.test(strip(a)) && !/[\u4e00-\u9fa5]/.test(strip(b));
  })());
  ok('决策模块不碰宿主 API', (function () {
    const a = fs.readFileSync(path.join(ROOT, 'src/domain/download/auto-guard.js'), 'utf8');
    const b = fs.readFileSync(path.join(ROOT, 'src/domain/download/main-guard.js'), 'utf8');
    return !/\b(chrome|browser)\s*\./.test(a + b) && !/\bself\s*\./.test(a + b);
  })());
  // 每个判决分支都必须被上面某个用例打到（防「写了分支但没人测」）
  const hit = new Set();
  const cases = [
    { highRisk: true, enabledGlobal: true, autoDownloadGuard: true, byExtensionOther: false, analyzing: false, siteKey: '', siteSeen: false, hardBad: true },
    { highRisk: false, enabledGlobal: true, analyzing: true, strongGesture: false, gesture: false, blProtected: false },
    { highRisk: false, enabledGlobal: true, analyzing: false, gesture: false, blProtected: false },
    { highRisk: true, enabledGlobal: true, autoDownloadGuard: true, analyzing: false, siteKey: 'a', siteSeen: false },
    { highRisk: true, enabledGlobal: true, autoDownloadGuard: true, analyzing: false, siteKey: 'a', siteSeen: true, authVerdict: 'confirm' }
  ];
  cases.forEach(function (c) { hit.add(G.judgeAutoDownload(c).action); });
  ok('AUTO 判决的主要分支都被用例覆盖', hit.has('skip') && hit.has('block') && hit.has('confirm'), [...hit]);
})();

/* ================================================================ ④ 非空护栏
 * 上一轮审计学到的教训：两边都不干活也会「逐项一致」。这里逐条确认用例群
 * 真的产出了差异化的结果 —— 全空、全同值、只有一种动作，都判失败。 */
console.log('4) 非空护栏');
(function () {
  const autoRets = [];
  const autoActs = new Set();
  [
    { byExtensionId: 'thunder', tabId: 5 },
    { tabId: 5, analysisState: { 5: 'analyzing' }, strongGesture: false },
    { tabId: 5, gesture: true },
    { tabId: 5, highRisk: true, siteKey: 'evil.com', siteSeen: false },
    { tabId: 5, highRisk: true, siteKey: 'ok.com', siteSeen: true, authVerdict: 'allow' },
    { tabId: 5, highRisk: true, siteKey: 'ok.com', siteSeen: true, authVerdict: 'confirm' }
  ].forEach(function (cfg) {
    const it = Object.assign({ id: 1, url: 'https://x/a.exe', filename: 'a.exe' }, {});
    if (cfg.byExtensionId) it.byExtensionId = cfg.byExtensionId;
    const r = runOldAuto(it, cfg);
    autoRets.push(r.ret);
    r.log.forEach(function (l) { autoActs.add(l[0]); });
  });
  ok('自动判定：既有拦也有放（不是全 true / 全 false）',
    autoRets.indexOf(true) >= 0 && autoRets.indexOf(false) >= 0, autoRets);
  ok('自动判定：block / confirm / markPass / authDecide 都被真实触发',
    autoActs.has('block') && autoActs.has('confirm') && autoActs.has('markPass') && autoActs.has('authDecide'),
    [...autoActs]);

  const mainEnds = [];
  const mainActs = new Set();
  [
    { enabledGlobal: false },
    { dangerMalicious: true },
    { tierMain: 'bad' },
    { trustedDownloadHost: true },
    { dangerSrcHost: 'evil.com', dangerSrcTabIds: [5] },
    { srcHost: 'a.cn', srcSpoof: true, highRisk: true },
    {}
  ].forEach(function (cfg) {
    const r = runOldMain({ id: 2, url: 'https://x/a.exe', filename: 'a.exe', tabId: 5, danger: 'safe' }, cfg);
    mainEnds.push(r.reachedEnd);
    r.log.forEach(function (l) { mainActs.add(l[0]); });
  });
  ok('主链：既有一段落就 return，也有走到第二段（不是恒为同一值）',
    mainEnds.indexOf(true) >= 0 && mainEnds.indexOf(false) >= 0, mainEnds);
  ok('主链：cancel / taint / unattributed 都被真实触发',
    mainActs.has('cancel') && mainActs.has('taint') && mainActs.has('unattributed'),
    [...mainActs]);

  // ask（弹询问窗）这条只有「其它扩展 + 高危」会走，单独钉住
  const askRun = runOldMain({ id: 3, url: 'https://x/a.exe', filename: 'a.exe', tabId: 5, byExtensionId: 'idm' }, { highRisk: true });
  ok('主链：其它扩展 + 高危 → cancel 带 extBlock=true',
    askRun.log.length === 1 && askRun.log[0][0] === 'cancel' && askRun.log[0][4] === true, askRun.log);
})();

/* ================================================================ 汇总 */
console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
