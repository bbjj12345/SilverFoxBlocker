// 解析器跟随（resolver follow）回归（2026-11-29，v1.16.12）
// 用法：node tools/test-resolver-follow.js
// 背景：Firefox 的 downloads.DownloadItem 没有 finalUrl、且 url 是**跳转前**地址
//   （Bugzilla #1624757；Chromium 的 url 同样是跳转前，靠 finalUrl 拿跳转后），
//   所以「跳转端点 → 真实载荷域」这一步只能靠 webRequest 拿到。
//   这里守三条不变量，任何一条被改回去，Firefox 上「自动学习的下载黑名单」都会退回
//   「只学到落地页自己」的状态（实测 deepseek-nf.com/go/event → 学到 deepseek-nf.com）：
//     ① 同注册域的「命中」不算载荷（不再自我污染）
//     ② 有 onBeforeRedirect 观察器（302 的下一跳，两家都实现）
//     ③ 探测标签的下载分支优先 item.finalUrl
const fs = require('fs');
const path = require('path');
const vm = require('vm');
// 真实的链接分类（rules/iocs.js 的 classifyLink）：_resolverLooksPayload 依赖它，
// 用真实现才能在「/dsluc 是否被判成载荷」这条上验到真东西。
const IOCS = require(path.join(__dirname, '..', 'rules', 'iocs.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const BG = path.join(__dirname, '..', 'background.js');
const src = fs.readFileSync(BG, 'utf8');

// 从真实源码里截函数体（不另写一份实现）
function sliceFn(name) {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) return '';
  const j = src.indexOf('\n}', i);
  if (j < 0) return '';
  return src.slice(i, j + 2);
}
const mWww = /const WWW_RE = [^\n;]+;/.exec(src);

const parts = [
  mWww ? mWww[0] : 'const WWW_RE = /^www\\./i;',
  sliceFn('parseHost'),
  sliceFn('_regDomain'),
  sliceFn('_resolverRegOf'),
  sliceFn('_resolverLooksPayload'),
  sliceFn('_resolverEnd')
];
if (parts.some((p) => !p)) {
  console.error('无法从 background.js 截取解析器跟随相关函数（文件结构可能已变）');
  process.exit(1);
}

// ---- 假上下文：只留 _resolverEnd 真正用到的依赖 ----
function makeCtx() {
  const rec = { added: [], removed: [], msgs: [] };
  const ctx = {
    console: { log: function () {} },
    URL: URL,
    String: String,
    SF: { classifyLink: IOCS.classifyLink },
    _resolverProbes: new Map(),
    chrome: { tabs: { remove: function (id) { rec.removed.push(id); } } },
    dlBlacklistAdd: function (host, meta) { rec.added.push({ host: host, meta: meta }); },
    safeTabMsg: function (tabId, msg) { rec.msgs.push({ tabId: tabId, msg: msg }); },
    _rec: rec
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(parts.join('\n'), ctx);
  return ctx;
}

function addProbe(ctx, tabId, fromUrl) {
  const fromHost = ctx.parseHost(fromUrl);
  ctx._resolverProbes.set(tabId, {
    fromHost: fromHost,
    fromReg: ctx._resolverRegOf(fromHost),
    url: fromUrl,
    started: Date.now(),
    srcTabId: 7,
    timer: null
  });
}

// ---------- ① 同注册域命中：不入库、不弹提示、但探测页照关 ----------
(function () {
  const ctx = makeCtx();
  // 真实场景：https://deepseek-nf.com/go/event?type=download&t=… → downloads 兜底传回 item.url
  addProbe(ctx, 31, 'https://deepseek-nf.com/go/event?type=download&t=abc');
  const hit = ctx._resolverEnd(31, 'deepseek-nf.com', 'https://deepseek-nf.com/go/event?type=download&t=abc', 'download-blocked');
  t('同域命中判定为「未命中」', hit === false, 'returned ' + hit);
  t('同域命中不入下载黑名单', ctx._rec.added.length === 0, JSON.stringify(ctx._rec.added));
  t('同域命中不向发起页回推 sf-resolver-hit', ctx._rec.msgs.length === 0, JSON.stringify(ctx._rec.msgs));
  t('同域命中仍关闭探测标签页', ctx._rec.removed.indexOf(31) !== -1, JSON.stringify(ctx._rec.removed));
  t('同域命中后探测记录被清理', ctx._resolverProbes.has(31) === false);
})();

// ---------- ② 跨域命中：正常入库并回推 ----------
(function () {
  const ctx = makeCtx();
  addProbe(ctx, 32, 'https://deepseek-nf.com/go/event?type=download&t=abc');
  const hit = ctx._resolverEnd(32, 'www.nb1d5v.com', 'https://www.nb1d5v.com/dsluc', 'before-redirect');
  t('跨域命中判定为命中', hit === true);
  t('跨域命中入库的是载荷域',
    ctx._rec.added.length === 1 && ctx._rec.added[0].host === 'www.nb1d5v.com',
    JSON.stringify(ctx._rec.added));
  t('跨域命中带上来源页元数据',
    ctx._rec.added[0] && ctx._rec.added[0].meta && ctx._rec.added[0].meta.from === 'deepseek-nf.com',
    JSON.stringify(ctx._rec.added[0] && ctx._rec.added[0].meta));
  t('跨域命中有回推 sf-resolver-hit',
    ctx._rec.msgs.length === 1 && ctx._rec.msgs[0].msg && ctx._rec.msgs[0].msg.type === 'sf-resolver-hit',
    JSON.stringify(ctx._rec.msgs));
})();

// ---------- ③ 同注册域但不同子域：同样不算载荷 ----------
(function () {
  const ctx = makeCtx();
  addProbe(ctx, 33, 'https://a.example.com/go/event?id=1');
  const hit = ctx._resolverEnd(33, 'dl.example.com', 'https://dl.example.com/setup.exe', 'before-redirect');
  t('同注册域不同子域也不算命中', hit === false && ctx._rec.added.length === 0,
    'hit=' + hit + ' added=' + JSON.stringify(ctx._rec.added));
})();

// ---------- ④ 载荷判定：补上 /dsluc 这类拼写变体 ----------
(function () {
  const ctx = makeCtx();
  t('/dsluc 被判为载荷（无扩展名、也不含 download）', ctx._resolverLooksPayload('https://www.nb1d5v.com/dsluc') === true);
  t('/dsnw 被判为载荷', ctx._resolverLooksPayload('https://x.example.net/dsnw') === true);
  t('普通统计接口不被误判', ctx._resolverLooksPayload('https://stat.example.org/api/collect') === false);
  t('exe 直链仍被判为载荷', ctx._resolverLooksPayload('https://cdn.example.org/a/setup.exe') === true);
})();

// ---------- ⑤ 源码不变量：onBeforeRedirect + finalUrl ----------
t('存在 onBeforeRedirect 观察器',
  /chrome\.webRequest\.onBeforeRedirect\.addListener/.test(src));
t('onBeforeRedirect 命中用的是 redirectUrl',
  /_resolverEnd\(d\.tabId, h, d\.redirectUrl, 'before-redirect'\)/.test(src));
t('探测标签下载分支优先读 item.finalUrl',
  /item\.finalUrl && \/\^https\?:\/i\.test\(item\.finalUrl\)\) \? item\.finalUrl : item\.url/.test(src));
t('onBeforeRedirect 不再限定 types（v1.16.16：object/media 等归类也不再漏）',
  !/onBeforeRedirect[\s\S]{0,600}types: \[/.test(src));
t('onBeforeRedirect 有 302 兜底学习（无探测标签页也入库）',
  /function _dlRedirectLearnCandidate\(d\)/.test(src));

console.log('\n共 ' + (pass + fail) + ' 条，通过 ' + pass + '，失败 ' + fail);
process.exit(fail ? 1 : 0);
