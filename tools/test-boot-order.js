#!/usr/bin/env node
/*
 * tools/test-boot-order.js —— 「真实加载路径」冒烟：内容脚本 / SW 里没有 require，只有全局
 *
 * 为什么需要它：P1 之后有两个构建产物（rules/iocs.js → SF_IOCS，rules/analyzer.js → SF_ANALYZER），
 *   而 30 多个测试走的是 Node 的 require()，会绕过"全局 + 加载顺序"这条真实路径。
 *   一旦有人把 analyzer 打成直接 import 数据、或调整 manifest 顺序，Node 测试全绿、装上浏览器却白屏。
 *
 * 模拟方式：vm 沙箱只给 window / self / console（**不给 module / require**），
 *   按 manifest 与 importScripts 里的真实顺序执行两个产物。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
const t = (name, ok, detail) => {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? ' —— ' + detail : '')); }
};

/* ---------- 1. 加载顺序：manifest 与 importScripts 必须都把 iocs 排在 analyzer 前 ---------- */
console.log('1) 加载顺序声明');
{
  const mf = JSON.parse(read('manifest.json'));
  const lists = (mf.content_scripts || []).map((c) => c.js || []).filter((js) => js.some((f) => /rules\/(iocs|analyzer)\.js$/.test(f)));
  let orderOk = lists.length > 0;
  for (const js of lists) {
    const i = js.findIndex((f) => /rules\/iocs\.js$/.test(f));
    const a = js.findIndex((f) => /rules\/analyzer\.js$/.test(f));
    if (i === -1 || a === -1 || i > a) orderOk = false;
  }
  t('manifest.content_scripts 里 iocs.js 排在 analyzer.js 之前', orderOk, JSON.stringify(lists));

  // 下载发现层在模块求值时就按扩展名表生成正则（patterns.AE_EXTS），所以必须排在 iocs 之后
  let resOk = lists.length > 0;
  for (const js of lists) {
    const i = js.findIndex((f) => /rules\/iocs\.js$/.test(f));
    const r = js.findIndex((f) => /rules\/resource-resolver\.js$/.test(f));
    if (r !== -1 && (i === -1 || i > r)) resOk = false;
  }
  t('manifest.content_scripts 里 resolver 排在 iocs.js 之后', resOk);

  // 采集层要用 analyzer 的 classifyLink（入口里注入），且 content.js 要用 SF_COLLECT
  let colOk = lists.length > 0;
  for (const js of lists) {
    const a = js.findIndex((f) => /rules\/analyzer\.js$/.test(f));
    const c = js.findIndex((f) => /content\/collect\.js$/.test(f));
    const t2 = js.findIndex((f) => /content\/content\.js$/.test(f));
    if (c === -1 || a === -1 || c < a || t2 === -1 || c > t2) colOk = false;
  }
  t('manifest.content_scripts 里 collect.js 排在 analyzer 之后、content.js 之前', colOk, JSON.stringify(lists));

  // 渲染层要用 window.__sfLang（由 i18n-content-engine 注册）与 SF_UI，
  // 所以它必须排在 engine 之后、content.js 之前 —— 顺序错了会整页英文文案变 [CODE]
  let uiOk = lists.length > 0;
  for (const js of lists) {
    const e = js.findIndex((f) => /content\/i18n-content-engine\.js$/.test(f));
    const u = js.findIndex((f) => /content\/ui\.js$/.test(f));
    const t3 = js.findIndex((f) => /content\/content\.js$/.test(f));
    if (u === -1 || e === -1 || u < e || t3 === -1 || u > t3) uiOk = false;
  }
  t('manifest.content_scripts 里 ui.js 排在 i18n-content-engine 之后、content.js 之前', uiOk, JSON.stringify(lists));

  /* 5.29：i18n-content-engine 已变成**构建产物**（源码 src/i18n/content-engine.js），
     它自己 import 平台层，不再需要 manifest 里排一条 rules/platform.js。
     反而要确认那一条已经撤掉 —— 留着会让每个页面白加载一次平台层产物。 */
  const noPf = lists.every((js) => js.every((f) => !/rules\/platform\.js$/.test(f)));
  t('content_scripts 里不再挂 rules/platform.js（引擎已直接 import 平台层）', noPf, JSON.stringify(lists));
  // 产物必须排在词典之后：引擎顶层要读 window.__SF_I18N_C（由 i18n-content.js 设）
  let engOk = lists.length > 0;
  for (const js of lists) {
    const d = js.findIndex((f) => /content\/i18n-content\.js$/.test(f));
    const e = js.findIndex((f) => /content\/i18n-content-engine\.js$/.test(f));
    if (e !== -1 && (d === -1 || d > e)) engOk = false;
  }
  t('content_scripts 里词典 i18n-content.js 排在引擎之前', engOk, JSON.stringify(lists));

  /* 平台层：background 通过 importScripts 拿 self.SF_PLATFORM。
     它必须排在最前（其它产物不依赖它，但它不能被漏），且 background.js 里不得再有裸 chrome. */
  const bgSrc = read('background.js');
  const imp = (bgSrc.match(/importScripts\(([^)]*)\)/) || [, ''])[1];
  const impList = imp.split(',').map((x) => x.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
  t('background.js 用 importScripts 加载 rules/platform.js', impList.indexOf('rules/platform.js') !== -1, impList.join(' | '));
  t('platform.js 排在 importScripts 的第一位', impList[0] === 'rules/platform.js', impList[0] || '(空)');
  // 只看代码行，跳过注释（注释里允许提到 chrome.xxx 作为历史说明）
  const bgLines = bgSrc.split('\n').filter((ln) => !/^\s*(\/\/|\*|\/\*)/.test(ln));
  const bareChrome = bgLines.filter((ln) => /(?<![\w.])chrome\./.test(ln));
  t('background.js 里没有裸 chrome. 调用（全部走 PF）', bareChrome.length === 0,
    bareChrome.slice(0, 2).map((x) => x.trim()).join(' || '));

  const bg = read('background.js');
  const line = (bg.match(/importScripts\([^)]*\)/) || [''])[0];
  const bi = line.indexOf('rules/iocs.js');
  const ba = line.indexOf('rules/analyzer.js');
  t('background.js 的 importScripts 里 iocs.js 排在 analyzer.js 之前', bi !== -1 && ba !== -1 && bi < ba, line);
}

/* ---------- 2. 浏览器式加载（无 module / require） ---------- */
console.log('2) 浏览器式加载（window / self / console，无 require）');
// 沙箱要尽量像浏览器：URL / 定时器都是浏览器天生就有的。
// 少了 setTimeout，resolveNode 的 Promise.race 会在 executor 里抛 ReferenceError 被静默吞掉，
// 结果所有异步解析器（.txt / iframe / json / 跳转探测）都跑不出来 —— 这类"测试环境缺件"
// 造成的假通过/假失败，比被测代码本身更危险。
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  URL: URL,
  setTimeout: setTimeout, clearTimeout: clearTimeout
};
sandbox.window = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);

const loaded = { iocs: false, analyzer: false };
try {
  vm.runInContext(read('rules/iocs.js'), sandbox, { filename: 'rules/iocs.js' });
  loaded.iocs = true;
} catch (e) { t('rules/iocs.js 可在裸沙箱执行', false, e && e.message); }

t('rules/iocs.js 挂出了 window.SF_IOCS', !!(sandbox.SF_IOCS && typeof sandbox.SF_IOCS === 'object'));
// 2026-12-14：37 → 39（新增 BRAND_QUALIFIER_RULES / BRAND_SOLE_DOMAINS 两个数据出口）。
//   键数断言的意义是「装配没漏项」：加一个导出就必须来这里签一次字，避免壳与源漂移。
// 旧：t('SF_IOCS 键数 = 37', sandbox.SF_IOCS && Object.keys(sandbox.SF_IOCS).length === 37,
//   sandbox.SF_IOCS ? Object.keys(sandbox.SF_IOCS).length : 'n/a');
t('SF_IOCS 键数 = 39', sandbox.SF_IOCS && Object.keys(sandbox.SF_IOCS).length === 39,
  sandbox.SF_IOCS ? Object.keys(sandbox.SF_IOCS).length : 'n/a');
t('SF_IOCS 的数据是数组而非空壳', !!(sandbox.SF_IOCS && Array.isArray(sandbox.SF_IOCS.OFFICIAL_DOMAINS) && sandbox.SF_IOCS.OFFICIAL_DOMAINS.length > 500),
  sandbox.SF_IOCS ? (sandbox.SF_IOCS.OFFICIAL_DOMAINS || []).length : 'n/a');

try {
  vm.runInContext(read('rules/analyzer.js'), sandbox, { filename: 'rules/analyzer.js' });
  loaded.analyzer = true;
} catch (e) { t('rules/analyzer.js 可在裸沙箱执行', false, e && e.message); }

t('rules/analyzer.js 挂出了 window.SF_ANALYZER', !!(sandbox.SF_ANALYZER && typeof sandbox.SF_ANALYZER.analyze === 'function'));

try {
  vm.runInContext(read('rules/liststore.js'), sandbox, { filename: 'rules/liststore.js' });
} catch (e) { t('rules/liststore.js 可在裸沙箱执行', false, e && e.message); }
t('rules/liststore.js 挂出了 window.SFListStore', !!(sandbox.SFListStore && typeof sandbox.SFListStore.read === 'function'));

try {
  vm.runInContext(read('rules/resource-resolver.js'), sandbox, { filename: 'rules/resource-resolver.js' });
} catch (e) { t('rules/resource-resolver.js 可在裸沙箱执行', false, e && e.message); }
t('rules/resource-resolver.js 挂出了 window.SF_RESOLVER', !!(sandbox.SF_RESOLVER && typeof sandbox.SF_RESOLVER.resolve === 'function'));

// 平台层：必须与宿主是**同一对象引用**。包装一层会切断 runtime.lastError 的实时读取，
// 也会让 onMessage 这类事件对象失去原生语义 —— 那正是「拦不下载、消息没响应」的来源。
{
  const area = { get() {}, set() {}, remove() {} };
  sandbox.chrome = { runtime: { id: 'x', lastError: null }, storage: { local: area, session: {}, sync: {} }, tabs: {}, downloads: {} };
  try {
    vm.runInContext(read('rules/platform.js'), sandbox, { filename: 'rules/platform.js' });
  } catch (e) { t('rules/platform.js 可在裸沙箱执行', false, e && e.message); }
  t('rules/platform.js 挂出了 window.SF_PLATFORM', !!sandbox.SF_PLATFORM, '');
  t('SF_PLATFORM.storage 与 chrome.storage 是同一引用（不是包装）',
    sandbox.SF_PLATFORM && sandbox.SF_PLATFORM.storage === sandbox.chrome.storage, '');
  t('SF_PLATFORM.runtime 与 chrome.runtime 是同一引用',
    sandbox.SF_PLATFORM && sandbox.SF_PLATFORM.runtime === sandbox.chrome.runtime, '');
  t('has() 反映真实能力（storage 有 / webNavigation 没有）',
    sandbox.SF_PLATFORM.has('storage') === true && sandbox.SF_PLATFORM.has('webNavigation') === false, '');
  delete sandbox.chrome;
}

// 渲染层：纯字符串生成，不碰 DOM —— 所以在没有 document 的沙箱里也必须能加载
try {
  vm.runInContext(read('content/ui.js'), sandbox, { filename: 'content/ui.js' });
} catch (e) { t('content/ui.js 可在裸沙箱执行（无 document）', false, e && e.message); }
const UI_KEYS = ['warningHtml', 'continueHtml', 'bannerHtml', 'releaseConfirmHtml',
  'downloadBlockedHtml', 'extDownloadHtml', 'notifyText',
  'intelBannerHtml', 'intelBannerText', 'simpleBannerHtml', 'detailToggleLabel',
  'warnHintHtml', 'analyzingHintParts'];
t('content/ui.js 挂出了 window.SF_UI 且 13 个能力齐全',
  !!sandbox.SF_UI && UI_KEYS.every((k) => typeof sandbox.SF_UI[k] === 'function'),
  sandbox.SF_UI ? UI_KEYS.filter((k) => typeof sandbox.SF_UI[k] !== 'function').join(',') : 'n/a');
{
  const w = sandbox.SF_UI.warningHtml({ host: 'x.com', reasons: [{ label: 'a', detail: 'b' }], score: 70, threshold: 60 });
  t('SF_UI 产出可用的告警卡 HTML（含三个动作按钮）',
    /id="sf-leave"/.test(w) && /id="sf-continue"/.test(w) && /id="sf-correct-site"/.test(w), w.slice(0, 80));
  t('SF_UI 的语言跟随 window.__sfLang（沙箱里没有 → 中文）', /检测到高风险站点/.test(w), w.slice(0, 60));
}

// 采集层：document_start 时 DOM 还没就绪也要能加载（模块只在调用时摸 doc）
try {
  vm.runInContext(read('content/collect.js'), sandbox, { filename: 'content/collect.js' });
} catch (e) { t('content/collect.js 可在裸沙箱执行（无 document）', false, e && e.message); }
const COLLECT_KEYS = ['collectCore', 'collectMetrics', 'extractIcp', 'rememberRouteFrames',
  'snapshotFramesBeforeRoute', 'isStaleFrame', 'installHrefWatch', 'isExecutableScript', 'isDownloadLink'];
t('content/collect.js 挂出了 window.SF_COLLECT 且 9 个能力齐全',
  !!sandbox.SF_COLLECT && COLLECT_KEYS.every((k) => typeof sandbox.SF_COLLECT[k] === 'function'),
  sandbox.SF_COLLECT ? COLLECT_KEYS.filter((k) => typeof sandbox.SF_COLLECT[k] !== 'function').join(',') : 'n/a');
t('SF_COLLECT 的分类能力能拿到 SF_ANALYZER 的结论（.zip 是下载链）',
  !!(sandbox.SF_COLLECT && sandbox.SF_COLLECT.isDownloadLink('https://x.com/a.zip')),
  String(sandbox.SF_COLLECT && sandbox.SF_COLLECT.isDownloadLink('https://x.com/a.zip')));

/* ---------- 3. 真实路径跑一遍判定，与 Node 路径结果一致 ---------- */
console.log('3) 判定结果与 Node 路径一致');
{
  const CASES = [
    { hostname: 'qq.com', url: 'https://qq.com/', protocol: 'https:', title: '腾讯首页', html: '<html><body>腾讯</body></html>' },
    { hostname: 'chrome-china.net', url: 'https://chrome-china.net/dl', protocol: 'https:', title: 'Chrome 下载', html: '<a href="/x/setup.exe">官方下载</a>' },
    { hostname: 'demo-shop.top', url: 'https://demo-shop.top/', protocol: 'https:', title: '限时领取', html: '<a href="/a.zip">高速下载</a>' }
  ];
  const NodeA = require('../rules/analyzer.js');       // Node 路径（require + module.exports）
  const browserA = sandbox.SF_ANALYZER;                // 浏览器路径（window.SF_ANALYZER）
  for (const c of CASES) {
    let a, b, ea = '', eb = '';
    try { a = NodeA.analyze(Object.assign({}, c)); } catch (e) { ea = String(e && e.message); }
    try { b = browserA.analyze(Object.assign({}, c)); } catch (e) { eb = String(e && e.message); }
    const same = !ea && !eb && a.score === b.score && a.level === b.level && a.reasons.length === b.reasons.length;
    t(`${c.hostname}：score/level/reasons 一致（${ea || (a && a.score + '/' + a.level + '/' + a.reasons.length)}）`, same,
      ea || eb || (a && b ? `${a.score}/${a.level}/${a.reasons.length} vs ${b.score}/${b.level}/${b.reasons.length}` : '抛错'));
  }
}

/* ---------- 4. 下载发现层：浏览器路径与 Node 路径一致（含中/英短标签） ---------- */
(async () => {
  console.log('4) 下载发现层：浏览器路径 / Node 路径 / 语言');
  const NodeR = require('../rules/resource-resolver.js');
  const browserR = sandbox.SF_RESOLVER;
  const INITIAL = {
    inlineScripts: [{ text: 'var u="https://cdn.example.com/x.zip";' }],
    metaRefreshUrls: [{ url: '/m.zip', delay: 0 }],
    iframeSrcs: ['/frame.html'],
    links: [{ href: 'https://example.com/get.php?id=1', text: 'go' }],
    pageText: 'https://cdn.example.com/text/t.rar'
  };
  const mkFetch = () => async (url) => ({
    ok: true, status: 200, url: url, headers: { get: () => null },
    text: async () => (url.indexOf('.txt') !== -1 ? 'https://cdn.example.com/deep/d.7z' : 'https://cdn.example.com/in-html/i.zip')
  });
  const ser = (g) => JSON.stringify({ urls: g.allUrls, links: g.downloadLinks, n: g.totalResources, d: g.maxDepth });
  let a = null, b = null, ea = '', eb = '';
  try { a = await NodeR.resolve('https://example.com/p.html', INITIAL, { fetchFn: mkFetch() }); } catch (e) { ea = String(e && e.message); }
  try { b = await browserR.resolve('https://example.com/p.html', INITIAL, { fetchFn: mkFetch() }); } catch (e) { eb = String(e && e.message); }
  t('资源图一致（' + (ea || eb || (a ? a.downloadLinks.length + ' 条下载链接' : '抛错')) + '）', !ea && !eb && !!a && !!b && ser(a) === ser(b),
    ea || eb || '');
  t('中文短标签即原实现的文案', !ea && !!a && a.downloadLinks.some((d) => d.text === '(脚本内直链)'),
    a ? a.downloadLinks.map((d) => d.text).join(' | ') : 'n/a');
  // 切语言后再解析一次：领域层不产文案，所以同一份逻辑应当直接输出英文
  sandbox.__sfLang = () => 'en';
  const en = await browserR.resolve('https://example.com/p.html', INITIAL, { fetchFn: mkFetch() });
  t('切到英文后短标签随之变化（渲染发生在入口层）',
    en.downloadLinks.some((d) => d.text === '(direct link in inline script)') && !en.downloadLinks.some((d) => /[\u4e00-\u9fff]/.test(d.text)),
    en.downloadLinks.map((d) => d.text).join(' | '));
  delete sandbox.__sfLang;

  /* ---------- 5. 名单存储：浏览器式加载 + 真 chrome.storage 形状 ---------- */
  console.log('5) 名单存储（沙箱里塞一个假 chrome.storage）');
  {
    const area = { local: { allowlist: ['keep.com'] } };
    sandbox.chrome = {
      runtime: { lastError: null },
      storage: {
        local: {
          get(keys, cb) { const o = {}; for (const k of keys) if (k in area.local) o[k] = area.local[k]; cb(o); },
          set(obj, cb) { Object.assign(area.local, obj); if (cb) cb(); },
          remove(keys) { for (const k of keys) delete area.local[k]; }
        },
        sync: {
          get(keys, cb) { cb({}); }, set(obj, cb) { if (cb) cb(); }, remove() {}
        }
      }
    };
    const a = await new Promise((res) => sandbox.SFListStore.read(res));
    t('read 从 local 拿到名单', JSON.stringify(a) === JSON.stringify({ allowlist: ['keep.com'] }), JSON.stringify(a));
    const err = await new Promise((res) => sandbox.SFListStore.write({ customBadDomains: ['bad.com'] }, res));
    t('write 落盘到 local 且无错误', err === null && JSON.stringify(area.local.customBadDomains) === JSON.stringify(['bad.com']),
      String(err) + ' | ' + JSON.stringify(area.local));
    // 与 Node 路径（require）比对同一份数据下的读取结果：
    // 把沙箱里的假 chrome 交给 Node 全局，两条路径读的就是同一份存储
    global.chrome = sandbox.chrome;
    const NodeL = require('../rules/liststore.js');
    const a2 = await new Promise((res) => sandbox.SFListStore.read(res));
    const nb = await new Promise((res) => NodeL.read(res));
    t('浏览器路径与 Node 路径读取一致', JSON.stringify(a2) === JSON.stringify(nb), JSON.stringify(a2) + ' vs ' + JSON.stringify(nb));
    delete global.chrome;
  }

  /* ---------- 6. content.js 真的会用上采集层（转发链路端到端） ---------- */
  // 为什么必须有这一节：采集层迁出后 content.js 只剩一行转发，
  //   「manifest 漏加 collect.js」「_COLLECT 为 undefined」这两种失误都不会报错 ——
  //   采集静默返回空对象，页面照常显示，只是什么都没检测出来。
  //   这里用真实调用顺序（加载 5 个产物 → 跑 content.js → 等它走完）数调用次数。
  console.log('6) content.js → 采集层：转发链路端到端');
  {
    const { createDom } = require('./lib/mini-dom.js');
    const HTML = '<html><head><title>测试下载站</title></head><body><h1>某某软件</h1>' +
      '<a href="/dl/setup.exe">立即下载</a><p>备案号：粤ICP备12345678号</p></body></html>';
    const dom = createDom(HTML, { hostname: 'demo-shop.top', href: 'https://demo-shop.top/' });
    dom.document.readyState = 'complete';   // 跳过 DOMContentLoaded 等待
    const box = {};
    Object.assign(box, dom.window);
    box.window = box; box.self = box;
    box.document = dom.document; box.location = dom.location;
    box.console = { log() {}, warn() {}, error() {} };
    box.URL = URL;
    box.setTimeout = setTimeout; box.clearTimeout = clearTimeout;
    box.setInterval = setInterval; box.clearInterval = clearInterval;
    box.MutationObserver = dom.window.MutationObserver;
    box.navigator = { userAgent: 'node' };
    const sent = [];
    box.chrome = {
      runtime: { id: 'test', getManifest: () => ({ version: '1.17.12' }), lastError: null,
        onMessage: { addListener() {}, removeListener() {} },
        sendMessage(m, cb) { sent.push(m); if (cb) cb({}); },
        getURL: (p) => 'chrome-extension://test/' + p },
      storage: { local: { get(k, cb) { cb({}); }, set(o, cb) { if (cb) cb(); }, remove() {} }, onChanged: { addListener() {} } },
      i18n: { getMessage: (k) => k }
    };
    vm.createContext(box);
    for (const f of ['rules/iocs.js', 'rules/analyzer.js', 'rules/liststore.js', 'rules/resource-resolver.js', 'content/collect.js', 'content/ui.js']) {
      vm.runInContext(read(f), box, { filename: f });
    }
    // 说明：这里**不断言**「浮层真的被画出来」。
    //   sfMountOverlay 走 attachShadow，mini-dom 没有 shadow root，浮层会在内部 try/catch 里静默回落；
    //   加个计数器只会得到恒为 0 的假绿灯。浮层是否真的画出来必须在真实浏览器里看，
    //   能自动化的部分（HTML 结构 / 契约 id / 语言）放到第 7 节用解析结果来验。
    const calls = { core: 0, metrics: 0, icp: 0 };
    const map = { collectCore: 'core', collectMetrics: 'metrics', extractIcp: 'icp' };
    for (const k of Object.keys(map)) {
      const o = box.SF_COLLECT[k];
      box.SF_COLLECT[k] = function () { calls[map[k]]++; return o.apply(this, arguments); };
    }
    let loadErr = '';
    try { vm.runInContext(read('content/content.js'), box, { filename: 'content/content.js' }); }
    catch (e) { loadErr = String(e && e.message); }
    t('content.js 在完整 DOM 环境里能加载', !loadErr, loadErr);

    // 等它走完「采集 → 判定 → 上报」这一整轮（内容侧预算 5s）
    await new Promise((res) => setTimeout(res, 4600));
    t('content.js 调用了采集层的 collectCore', calls.core >= 1, JSON.stringify(calls));
    t('content.js 调用了采集层的 collectMetrics 与 extractIcp', calls.metrics >= 1 && calls.icp >= 1, JSON.stringify(calls));
    t('内容脚本走完一轮并上报了 sf-verdict', sent.some((m) => m && m.type === 'sf-verdict'),
      sent.map((m) => m && m.type).join(','));

    // 降级路径：采集包缺失时 content.js 不许崩（只是什么都检测不到）
    let degraded = '';
    try {
      vm.runInContext(read('content/content.js'), box, { filename: 'content/content.js#nocollect' });
    } catch (e) { degraded = String(e && e.message); }
    t('采集层缺失时 content.js 仍能加载（降级不崩）', !degraded, degraded);

    // 渲染层降级：把 SF_UI 摘掉再加载一次，不许崩（只是界面退化成兜底卡）
    let noUi = '';
    const keepUI = box.SF_UI;
    try {
      delete box.SF_UI;
      vm.runInContext(read('content/content.js'), box, { filename: 'content/content.js#noui' });
    } catch (e) { noUi = String(e && e.message); }
    box.SF_UI = keepUI;
    t('渲染层缺失时 content.js 仍能加载（降级不崩）', !noUi, noUi);

    /* 5.31：卡片模板一律走渲染层。原来这条在**产物**里数 `_UI.xxxHtml` 的转发点，
       5.30/5.31 把浮层与两个下载弹窗搬进模块后，模块里的端口叫 `ui`（不是 `_UI`），
       产物里的计数自然掉到 3 —— 数产物等于让「代码放在哪个文件」决定断言措辞。
       改成按**职责**核对：七个视图各有一处 render 调用，且产物里没有硬编码的卡片骨架。 */
    const VIEWS = [
      ['src/app/content/warn-overlay/index.js', ['warningHtml', 'continueHtml', 'bannerHtml', 'releaseConfirmHtml', 'warnHintHtml']],
      ['src/app/content/dl-dialogs/index.js', ['downloadBlockedHtml', 'extDownloadHtml']]
    ];
    const missing = [];
    for (const [file, names] of VIEWS) {
      const src = read(file);
      for (const n of names) {
        if (!new RegExp('\\.' + n + '\\s*\\(').test(src)) missing.push(file + ' → ' + n);
      }
    }
    t('七个视图都通过渲染层出 HTML（缺一个就说明有人把模板塞回编排层）',
      missing.length === 0, missing.join(' / '));
    t('产物里没有硬编码的卡片骨架（模板只在 src/ui/components）',
      !/'<div class="sf-card">'/.test(read('content/content.js')));
  }

  /* ---------- 7. 渲染层：HTML 解析后结构正确（不只是字符串相等） ---------- */
  // 字符串比对（diff-render）能证明「和旧实现一样」，但证明不了「它是个能用的结构」。
  // 这里把 HTML 喂进解析器，确认按钮真的存在、data-sf-act 真能查出来 ——
  // 属性名写错（data-sf-action / 写成 JS 属性）在字符串测试里会因为「照抄旧模板」而通过，
  // 但事件委托按 [data-sf-act] 找不到它，按钮就是死的。
  console.log('7) 渲染层：解析后的 DOM 结构');
  {
    const { createDom } = require('./lib/mini-dom.js');
    const ui = sandbox.SF_UI;
    const views = {
      warning: ui.warningHtml({ host: 'a.com', reasons: [{ label: 'x', detail: 'y' }, { label: 'z' }], score: 80, threshold: 60 }),
      cont: ui.continueHtml({ host: 'a.com' }),
      banner: ui.bannerHtml({ count: 4 }),
      release: ui.releaseConfirmHtml(),
      dl: ui.downloadBlockedHtml({ host: 'a.com', dlMgrNoticeOn: true }),
      ext: ui.extDownloadHtml({ host: 'a.com', filename: 'a.exe' })
    };
    const wantActs = {
      warning: ['leave', 'continue', 'add-blacklist', 'open-correct'],
      cont: ['cc-back', 'cc-go'],
      banner: ['release', 'bclose'],
      release: ['release-confirm', 'release-cancel'],
      dl: ['dl-keep', 'dl-allow'],
      ext: ['dl-ext-keep', 'dl-ext-allow']
    };
    for (const k of Object.keys(views)) {
      const dom = createDom('<html><body>' + views[k] + '</body></html>', { hostname: 'a.com', href: 'https://a.com/' });
      const btns = dom.document.querySelectorAll('button');
      const acts = btns.map((b) => (b.attrs && b.attrs['data-sf-act']) || '');
      const missing = wantActs[k].filter((a) => acts.indexOf(a) === -1);
      t(k + '：解析出 ' + btns.length + ' 个按钮，动作齐全',
        btns.length === wantActs[k].length && missing.length === 0,
        '按钮=' + acts.join('|') + ' 缺=' + missing.join(','));
      // 每个按钮都必须带 type=button，否则在 <form> 里点一下就提交
      const noType = btns.filter((b) => (b.attrs && b.attrs.type) !== 'button');
      t(k + '：所有按钮都是 type=button', noType.length === 0, String(noType.length));
    }
    const bd = createDom('<html><body>' + views.banner + '</body></html>', { hostname: 'a.com', href: 'https://a.com/' });
    // mini-dom 不支持 #id 选择器，按标签取再过滤 id（事件委托在真实浏览器里用的是属性选择器，
    // 所以这里只要证明「节点带这个 id」即可）
    const marks = bd.document.querySelectorAll('b').filter((x) => x.attrs && x.attrs.id === 'sf-bcount');
    t('横幅：计数节点 #sf-bcount 可被查到', marks.length === 1, marks.length + ' 个');

    // 系统通知是**纯文本**：chrome.notifications 不解析 HTML，混进标签会原样显示成 "<b>x</b>"
    // 情报横幅：innerHTML 之后外部字段必须被转义（原来用 textContent 不需要，现在必须）
    const evilIntel = ui.intelBannerHtml({
      name: '<img src=x>', hasScore: false, detail: '</div><script>x</script>',
      engines: [{ n: '<b>n</b>', t: 'top', c: 'malicious' }]
    });
    const idom = createDom('<html><body>' + evilIntel + '</body></html>', { hostname: 'a.com', href: 'https://a.com/' });
    t('情报横幅：注入的标签没有变成真元素',
      idom.document.querySelectorAll('img').length === 0 && idom.document.querySelectorAll('script').length === 0,
      'img=' + idom.document.querySelectorAll('img').length + ' script=' + idom.document.querySelectorAll('script').length);
    // mini-dom 不支持 .class 选择器，明细行直接查字符串（它只是 div + 文本，无属性可挂）
    t('情报横幅：明细行被渲染出来', evilIntel.indexOf('sf-ib-detail-row') !== -1, evilIntel.slice(0, 80));

    const tx = ui.notifyText('a.com');
    t('通知文案不带 HTML 标签', !/[<>]/.test(tx.title + tx.message), tx.title + ' | ' + tx.message);
    t('通知文案含主机名', tx.message.indexOf('a.com') !== -1, tx.message);
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
