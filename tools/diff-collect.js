/*
 * tools/diff-collect.js —— 采集层迁移的差分测试（P2）
 *
 * 做法：同一份 HTML fixture + 同一套微型 DOM（tools/lib/mini-dom.js），
 *   一边跑 .bak 里迁移前的 content.js（在 IIFE 末尾注入探针把闭包里的函数取出来），
 *   一边跑构建产物 content/collect.js，逐字节比对三份输出：
 *     collectCore() / collectMetrics() / extractIcp()
 *   外加一组「SPA 换路由」时序：remember → 改 iframe src → snapshot → 谁是残留 → 采集是否排除它。
 *
 * 为什么不是「跑真浏览器」：真浏览器里 content.js 有几十处副作用（弹窗、上报、拦截钩子），
 *   无法在 CI 里稳定复现。这里锁的是**纯函数那条路**——采集层的全部逻辑都在里面，
 *   而副作用那条路由 tools/test-boot-order.js 负责「能不能在裸沙箱里跑起来」。
 *
 * 用法：node tools/diff-collect.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createDom } = require('./lib/mini-dom.js');

const ROOT = path.resolve(__dirname, '..');
const BAK_ROOT = path.join(ROOT, '.bak');

let pass = 0, fail = 0;
const t = (name, ok, detail) => {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? '\n      ' + detail : '')); }
};

/** 找最近的 p2_collect 备份（迁移前的 content.js） */
function findBaseline() {
  if (!fs.existsSync(BAK_ROOT)) throw new Error('没有 .bak/ 目录，无法取迁移前基线');
  const dirs = fs.readdirSync(BAK_ROOT).filter((d) => /_p2_collect$/.test(d)).sort();
  for (let i = dirs.length - 1; i >= 0; i--) {
    const f = path.join(BAK_ROOT, dirs[i], 'content', 'content.js');
    if (fs.existsSync(f)) return f;
  }
  throw new Error('.bak/ 里找不到 *_p2_collect/content/content.js 基线');
}

/* ------------------------------------------------------------------ fixture */
const FIXTURE = `<!DOCTYPE html>
<html><head>
<title>测试页面 - 高速下载站</title>
<meta http-equiv="refresh" content="3; url=/dl/setup.zip">
<link rel="stylesheet" href="https://cdn.example-cdn.com/a.css">
<link rel="icon" href="/favicon.ico">
<script type="application/ld+json">{"@context":"https://schema.org","name":"深信服博客"}</script>
<script>var a = 1; // 内联脚本，超过三十个字符才会计入 scripts 数组，这一行故意写长一点
function boot(){ return 1; }</script>
<script src="https://cdn.example-cdn.com/lib/jquery.min.js"></script>
</head>
<body>
<h1>某某软件官方下载</h1>
<p>本页面提供最新版安装包，支持 Windows / macOS。备案号：粤ICP备12345678号-1</p>
<p>公网安备 44030502001234号</p>
<p>备用地址：https://mirror.example.net/dl/app.7z</p>
<a href="/download/setup.exe">立即下载</a>
<a href="https://pan.example.com/s/abc">网盘下载</a>
<a href="javascript:void(0)">更多</a>
<a href="https://other.example.org/about">关于我们</a>
<img src="https://img.example-cdn.com/banner.png">
<img data-src="https://img.example-cdn.com/lazy.png">
<iframe src="https://player.example-cdn.com/embed/1"></iframe>
<iframe src="/local-frame.html"></iframe>
<script>var dl = "https://files.example.net/payload/setup.rar";</script>
</body></html>`;

/** 让壳代码能跑：一切副作用接口都做成空实现，DOMContentLoaded 永不触发（readyState=loading） */
function makeSandbox(dom, analyzer) {
  const sb = {};
  Object.assign(sb, dom.window);
  sb.window = sb;
  sb.self = sb;
  sb.globalThis = sb;
  sb.document = dom.document;
  sb.document.readyState = 'loading';
  sb.location = dom.location;
  sb.console = { log() {}, warn() {}, error() {} };
  sb.URL = URL;
  sb.setTimeout = setTimeout;
  sb.clearTimeout = clearTimeout;
  sb.setInterval = setInterval;
  sb.clearInterval = clearInterval;
  sb.MutationObserver = dom.window.MutationObserver;
  sb.fetch = async () => { throw new Error('采集层不应发网络请求'); };
  sb.chrome = {
    runtime: { sendMessage() {}, getManifest: () => ({ version: '0.0.0' }), lastError: null, onMessage: { addListener() {} } },
    storage: { local: { get(k, cb) { cb({}); }, set(o, cb) { if (cb) cb(); }, remove() {} }, onChanged: { addListener() {} } }
  };
  sb.SF_ANALYZER = analyzer;
  return sb;
}

/** 旧 content.js：在 IIFE 收尾前注入探针，把闭包里的采集函数取到 window 上 */
function loadOldContent(analyzer) {
  const file = findBaseline();
  const raw = fs.readFileSync(file, 'utf8');
  const marker = '})();';
  const idx = raw.lastIndexOf(marker);
  if (idx === -1) throw new Error('基线 content.js 结构变了：找不到 IIFE 收尾');
  const probe = 'window.__PROBE = { collectCore: collectCore, collectMetrics: collectMetrics, extractIcp: extractIcp, remember: _rememberRouteFrames, snapshot: _snapshotFramesBeforeRoute, isStale: _isStaleFrame };\n';
  const patched = raw.slice(0, idx) + probe + raw.slice(idx);
  const dom = createDom(FIXTURE, { hostname: 'example.com', href: 'https://example.com/page.html' });
  const sb = makeSandbox(dom, analyzer);
  vm.createContext(sb);
  vm.runInContext(patched, sb, { filename: 'baseline/content.js' });
  if (!sb.__PROBE) throw new Error('探针没取到：基线 content.js 的 IIFE 结构变了');
  return { api: sb.__PROBE, dom: dom, file: file };
}

/** 新产物：content/collect.js 直接跑，模块自己挂 SF_COLLECT */
function loadNewCollect(analyzer) {
  const dom = createDom(FIXTURE, { hostname: 'example.com', href: 'https://example.com/page.html' });
  const sb = makeSandbox(dom, analyzer);
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'content/collect.js'), 'utf8'), sb, { filename: 'content/collect.js' });
  if (!sb.SF_COLLECT) throw new Error('content/collect.js 没有挂出 SF_COLLECT');
  return { api: sb.SF_COLLECT, dom: dom };
}

/** Set / Map 也要能进 JSON，否则 _seen 会变成 {} 而两边都「一样」 */
function jsonOf(v) {
  return JSON.stringify(v, function (k, val) {
    if (val instanceof Set) return { __set: Array.from(val) };
    if (val instanceof Map) return { __map: Array.from(val.entries()) };
    return val;
  }, 2);
}

/** 逐键找出第一个差异，报得具体一点 */
function firstDiff(a, b, p) {
  const pre = p || '';
  if (a === b) return null;
  const ta = Object.prototype.toString.call(a), tb = Object.prototype.toString.call(b);
  if (ta !== tb) return pre + ': 类型不同 ' + ta + ' vs ' + tb;
  if (a && typeof a === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.join('|') !== kb.join('|')) return pre + ': 键不同 [' + ka.join(',') + '] vs [' + kb.join(',') + ']';
    for (const k of ka) {
      const d = firstDiff(a[k], b[k], pre + '.' + k);
      if (d) return d;
    }
    return null;
  }
  return pre + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b);
}

/* --------------------------------------------------------------- 开始比对 */
console.log('1) 采集层三份输出逐字段一致');
{
  const analyzer = require(path.join(ROOT, 'rules/analyzer.js'));
  const oldR = loadOldContent(analyzer);
  const newR = loadNewCollect(analyzer);

  for (const fn of ['collectCore', 'collectMetrics', 'extractIcp']) {
    let a, b, ea = '', eb = '';
    try { a = oldR.api[fn](); } catch (e) { ea = String(e && e.message); }
    try { b = newR.api[fn](); } catch (e) { eb = String(e && e.message); }
    const d = (ea || eb) ? (ea || eb) : firstDiff(JSON.parse(jsonOf(a)), JSON.parse(jsonOf(b)));
    t(fn + '() 一致' + (ea || eb ? '（抛错：' + (ea || eb) + '）' : ''), !ea && !eb && !d, d || '');
  }

  // 关键字段的绝对值也要对（否则「两边都空」也能通过）
  const core = newR.api.collectCore();
  t('collectCore 采到 5 条链接（4 个 a + 1 条正文裸链）', core.links.length === 5, JSON.stringify(core.links.map((l) => l.href)));
  t('JSON-LD 脚本没有进 scripts', core.scripts.length === 2 && core.scripts.every((s) => !/schema\.org/.test(s)),
    JSON.stringify(core.scripts.map((s) => s.slice(0, 20))));
  t('meta refresh 解析出 url 与 delay', core.metaRefreshUrls.length === 1 && core.metaRefreshUrls[0].delay === 3 &&
    core.metaRefreshUrls[0].url === '/dl/setup.zip', JSON.stringify(core.metaRefreshUrls));
  t('iframeSrcs 采到 2 个', core.iframeSrcs.length === 2, JSON.stringify(core.iframeSrcs));
  // 正文裸链要能被抓；而 <script> 里的裸链**不该**被当成证据（textHtml 会剥掉 script/style）
  t('正文裸链被抓成下载链接', core.links.some((l) => /app\.7z$/.test(l.href)), JSON.stringify(core.links.map((l) => l.href)));
  t('脚本文本里的裸链不进 links（script 已被剥离）', !core.links.some((l) => /setup\.rar$/.test(l.href)),
    JSON.stringify(core.links.map((l) => l.href)));

  const m = newR.api.collectMetrics();
  t('metrics：4 个 script（含 1 个 JSON-LD）、外链 1、可执行内联 2', m.scriptCount === 4 && m.externalScriptCount === 1 && m.inlineScriptCount === 2,
    JSON.stringify({ s: m.scriptCount, e: m.externalScriptCount, i: m.inlineScriptCount }));
  t('metrics：iframeCount=2（无残留）', m.iframeCount === 2, String(m.iframeCount));
  t('metrics：识别出中文页面（hasCJK）', m.hasCJK === true, String(m.cjkRatio));
  t('metrics：跨域资源计数 > 0（cdn 的 css/js/img）', m.externalResourceCount >= 5, String(m.externalResourceCount));

  const icp = newR.api.extractIcp();
  t('ICP：认出备案号与公网安备', icp.hasIcpNumber === true && icp.hasGovIcp === true, JSON.stringify(icp));
  t('ICP：备案号原文逐字一致', icp.icpNumber === '粤ICP备12345678号-1', String(icp.icpNumber));
}

console.log('\n2) SPA 换路由：残留框架的标记与排除');
{
  const analyzer = require(path.join(ROOT, 'rules/analyzer.js'));
  const oldR = loadOldContent(analyzer);
  const newR = loadNewCollect(analyzer);

  // 旧闭包叫 remember / snapshot / isStale，新 API 叫 rememberRouteFrames / snapshotFramesBeforeRoute / isStaleFrame
  const bind = (api, k, alt) => (api[k] || api[alt]).bind(api);
  const runSide = (r) => {
    const frames = r.dom.document.querySelectorAll('iframe');
    bind(r.api, 'rememberRouteFrames', 'remember')();          // 这一轮判定结束，记下当时的框架
    frames[1].attrs.src = '/local-frame-v2.html';              // 换路由：第二个 iframe 的 src 被改写
    bind(r.api, 'snapshotFramesBeforeRoute', 'snapshot')();    // 换路由瞬间：标残留
    return {
      stale: frames.map((f) => !!bind(r.api, 'isStaleFrame', 'isStale')(f)),
      coreIframes: r.api.collectCore().iframeSrcs.slice(),
      metricsIframeCount: r.api.collectMetrics().iframeCount
    };
  };
  const a = runSide(oldR);
  const b = runSide(newR);
  const d = firstDiff(a, b);
  t('残留标记 / 采集排除 / iframe 计数三项一致', !d, d || '');
  t('src 未变的框架 = 残留（不计入证据）', b.stale[0] === true && b.coreIframes.length === 1 && b.coreIframes[0] === '/local-frame-v2.html',
    JSON.stringify(b));
  t('src 被改写的框架 = 属于新路由（重新计入）', b.stale[1] === false);
  t('metrics 的 iframeCount 也排除了残留', b.metricsIframeCount === 1, String(b.metricsIframeCount));
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
