// 解析器跟随（resolver follow）回归（2026-11-29 v1.16.12 起，5.20 改为直跑工厂）
// 用法：node tools/test-resolver-follow.js
//
// 背景：Firefox 的 downloads.DownloadItem 没有 finalUrl、且 url 是**跳转前**地址
//   （Bugzilla #1624757；Chromium 的 url 同样是跳转前，靠 finalUrl 拿跳转后），
//   所以「跳转端点 → 真实载荷域」这一步只能靠 webRequest 拿到。
//   这里守四条不变量，任何一条被改回去，Firefox 上「自动学习的下载黑名单」都会退回
//   「只学到落地页自己」的状态（实测 deepseek-nf.com/go/event → 学到 deepseek-nf.com）：
//     ① 同注册域的「命中」不算载荷（不再自我污染）
//     ② 有 onBeforeRedirect 观察器，且用 redirectUrl 判定
//     ③ 探测标签的下载分支优先 item.finalUrl（在 src/app/download/on-created.js）
//     ④ 子请求要能认出 /dsluc 这类拼写变体
//
// 5.20 起这段代码在 src/app/resolver/follow.js，本测试**直接构造工厂**跑真实模块
//   （不再从 background.js 切文本 —— 那种做法在被测代码搬家时只会报「结构已变」）。
const fs = require('fs');
const path = require('path');
const IOCS = require(path.join(__dirname, '..', 'rules', 'iocs.js'));
const BG = require(path.join(__dirname, '..', 'bg', 'background-main.js'));
const NET = BG.NET_PURE;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const ROOT = path.join(__dirname, '..');
const FOLLOW_SRC = fs.readFileSync(path.join(ROOT, 'src', 'app', 'resolver', 'follow.js'), 'utf8');
const ON_CREATED_SRC = fs.readFileSync(path.join(ROOT, 'src', 'app', 'download', 'on-created.js'), 'utf8');

/* ---------------------------------------------------------------- 假宿主 */

function makeEnv(over) {
  const rec = {
    created: [], updated: [], removed: [], learned: [], msgs: [], logs: [],
    listeners: { before: null, redirect: null, updated: null, removed: null },
    timers: []
  };
  const env = Object.assign({
    tabs: {
      create: function (opt, cb) { rec.created.push(opt); cb({ id: 100 }); },
      update: function (id, opt, cb) { rec.updated.push({ id: id, opt: opt }); if (cb) cb(); },
      remove: function (id) { rec.removed.push(id); },
      onUpdated: { addListener: function (fn) { rec.listeners.updated = fn; } },
      onRemoved: { addListener: function (fn) { rec.listeners.removed = fn; } }
    },
    webRequest: {
      onBeforeRequest: { addListener: function (fn) { rec.listeners.before = fn; } },
      onBeforeRedirect: { addListener: function (fn) { rec.listeners.redirect = fn; } }
    },
    runtime: { lastError: null },
    now: function () { return 1700000000000; },
    setTimeout: function (fn, ms) { rec.timers.push({ fn: fn, ms: ms }); return rec.timers.length; },
    clearTimeout: function () {},
    settingsPeek: function () { return { resolverFollow: true }; },
    parseHost: NET.hostOf,
    regDomain: NET.registrableDomain,
    classifyLink: IOCS.classifyLink,
    learn: function (host, meta) { rec.learned.push({ host: host, meta: meta }); },
    notifyTab: function (tabId, msg) { rec.msgs.push({ tabId: tabId, msg: msg }); },
    redirectLearnCandidate: function () { return null; },
    log: function (m) { rec.logs.push(String(m)); }
  }, over || {});
  const api = BG.RESOLVER.createResolverFollow(env);
  api.install();
  return { api: api, rec: rec, env: env };
}

/* ---------------------------------------------------------------- ① 同注册域命中 */

{
  const inst = makeEnv();
  const r = inst.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  t('follow() 先开 about:blank 再 update（避免第一跳抢在监听器之前）',
    r.ok === true && r.started === true
    && inst.rec.created.length === 1 && inst.rec.created[0].url === 'about:blank'
    && inst.rec.updated.length === 1
    && inst.rec.updated[0].opt.url === 'https://deepseek-nf.com/go/event?type=download&t=abc',
    JSON.stringify(inst.rec.created) + JSON.stringify(inst.rec.updated));

  const hit = inst.api.end(100, 'deepseek-nf.com', 'https://deepseek-nf.com/go/event?type=download&t=abc', 'download-blocked');
  t('同域命中判定为「未命中」', hit === false, 'returned ' + hit);
  t('同域命中不入下载黑名单', inst.rec.learned.length === 0, JSON.stringify(inst.rec.learned));
  t('同域命中不向发起页回推 sf-resolver-hit', inst.rec.msgs.length === 0, JSON.stringify(inst.rec.msgs));
  t('同域命中仍关闭探测标签页', inst.rec.removed.indexOf(100) !== -1, JSON.stringify(inst.rec.removed));
  t('同域命中后探测记录被清理', inst.api.isProbe(100) === false);
}

/* ---------------------------------------------------------------- ② 跨域命中 */

{
  const inst = makeEnv();
  inst.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  const hit = inst.api.end(100, 'www.nb1d5v.com', 'https://www.nb1d5v.com/dsluc', 'before-redirect');
  t('跨域命中判定为命中', hit === true);
  t('跨域命中入库的是载荷域',
    inst.rec.learned.length === 1 && inst.rec.learned[0].host === 'www.nb1d5v.com',
    JSON.stringify(inst.rec.learned));
  t('跨域命中带上来源页元数据（from + via=resolver）',
    !!(inst.rec.learned[0] && inst.rec.learned[0].meta)
    && inst.rec.learned[0].meta.from === 'deepseek-nf.com'
    && inst.rec.learned[0].meta.via === 'resolver',
    JSON.stringify(inst.rec.learned[0] && inst.rec.learned[0].meta));
  t('跨域命中有回推 sf-resolver-hit',
    inst.rec.msgs.length === 1 && inst.rec.msgs[0].msg && inst.rec.msgs[0].msg.type === 'sf-resolver-hit',
    JSON.stringify(inst.rec.msgs));
}

/* ---------------------------------------------------------------- ③ 同注册域不同子域 */

{
  const inst = makeEnv();
  inst.api.follow('https://a.example.com/go/event?id=1', 8);
  const hit = inst.api.end(100, 'dl.example.com', 'https://dl.example.com/setup.exe', 'before-redirect');
  t('同注册域不同子域也不算命中', hit === false && inst.rec.learned.length === 0,
    'hit=' + hit + ' learned=' + JSON.stringify(inst.rec.learned));
}

/* ---------------------------------------------------------------- ④ 观察器行为 */

{
  const inst = makeEnv();
  inst.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  inst.rec.listeners.before({ tabId: 100, type: 'main_frame', url: 'https://www.nb1d5v.com/dsluc' });
  t('onBeforeRequest：main_frame 跳域即收网', inst.rec.learned.length === 1 && inst.rec.removed.indexOf(100) >= 0,
    JSON.stringify(inst.rec.learned));

  const inst2 = makeEnv();
  inst2.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  inst2.rec.listeners.before({ tabId: 100, type: 'main_frame', url: 'https://deepseek-nf.com/next' });
  t('onBeforeRequest：同注册域 main_frame 跳转不收网', inst2.api.isProbe(100) === true && inst2.rec.learned.length === 0);

  inst2.rec.listeners.before({ tabId: 100, type: 'xmlhttprequest', url: 'https://stat.other.org/api/collect' });
  t('onBeforeRequest：跨域统计请求不当作载荷', inst2.api.isProbe(100) === true && inst2.rec.learned.length === 0,
    JSON.stringify(inst2.rec.learned));
  inst2.rec.listeners.before({ tabId: 100, type: 'xmlhttprequest', url: 'https://www.nb1d5v.com/dsluc' });
  t('onBeforeRequest：跨域 /dsluc 子请求被认成载荷并收网',
    inst2.rec.learned.length === 1 && inst2.rec.learned[0].host === 'www.nb1d5v.com',
    JSON.stringify(inst2.rec.learned));

  const inst3 = makeEnv();
  inst3.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  inst3.rec.listeners.redirect({ tabId: 100, url: 'https://deepseek-nf.com/go/event', redirectUrl: 'https://www.nb1d5v.com/dsluc', statusCode: 302 });
  t('onBeforeRedirect：302 的下一跳跨域即收网', inst3.rec.learned.length === 1 && inst3.rec.learned[0].host === 'www.nb1d5v.com',
    JSON.stringify(inst3.rec.learned));

  const inst4 = makeEnv();
  inst4.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  inst4.rec.listeners.redirect({ tabId: 100, url: 'https://deepseek-nf.com/a', redirectUrl: 'https://dl.deepseek-nf.com/b', statusCode: 302 });
  t('onBeforeRedirect：同注册域下一跳继续跟', inst4.api.isProbe(100) === true && inst4.rec.learned.length === 0);

  const inst5 = makeEnv();
  inst5.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  inst5.rec.listeners.updated(100, { url: 'https://www.nb1d5v.com/dsluc' });
  t('tabs.onUpdated 兜底：URL 跳到别的注册域也收网', inst5.rec.learned.length === 1);

  const inst6 = makeEnv();
  inst6.api.follow('https://deepseek-nf.com/go/event?type=download&t=abc', 7);
  inst6.rec.listeners.removed(100);
  t('tabs.onRemoved：用户关掉探测页只清记录、不误判入库',
    inst6.api.isProbe(100) === false && inst6.rec.learned.length === 0);
}

/* ---------------------------------------------------------------- ⑤ follow() 的入口校验 */

{
  const off = makeEnv({ settingsPeek: function () { return { resolverFollow: false }; } });
  t('设置关闭时不探测（返回 disabled）',
    off.api.follow('https://a.test/go', 1).reason === 'disabled' && off.rec.created.length === 0);

  const bad = makeEnv();
  t('非法 URL → bad-url', bad.api.follow('not a url', 1).reason === 'bad-url');
  t('非 http(s) → not-http', bad.api.follow('ftp://a.test/x', 1).reason === 'not-http');
  t('以上都没有开标签页', bad.rec.created.length === 0);

  const dedupe = makeEnv();
  const r1 = dedupe.api.follow('https://a.test/go?t=1', 1);
  const r2 = dedupe.api.follow('https://a.test/go?t=1', 1);
  t('同一 URL 60s 内只探一次（第二次 skipped=recent）',
    r1.ok === true && r1.started === true && r2.ok === true && r2.skipped === 'recent'
    && dedupe.rec.created.length === 1, JSON.stringify([r1, r2]));

  const timeout = makeEnv();
  timeout.api.follow('https://a.test/go', 1);
  t('5s 超时定时器被挂上', timeout.rec.timers.length === 1 && timeout.rec.timers[0].ms === 5000,
    JSON.stringify(timeout.rec.timers.map(function (x) { return x.ms; })));
  timeout.rec.timers[0].fn();
  t('超时后关标签页、不入库', timeout.api.isProbe(100) === false && timeout.rec.removed.indexOf(100) >= 0
    && timeout.rec.learned.length === 0);
}

/* ---------------------------------------------------------------- ⑥ 载荷判定（domain 纯函数） */

{
  const L = BG.RESOLVER_PURE.looksLikePayload;
  t('/dsluc 被判为载荷（无扩展名、也不含 download）', L('https://www.nb1d5v.com/dsluc', IOCS.classifyLink) === true);
  t('/dsnw 被判为载荷', L('https://x.example.net/dsnw', IOCS.classifyLink) === true);
  t('普通统计接口不被误判', L('https://stat.example.org/api/collect', IOCS.classifyLink) === false);
  t('exe 直链仍被判为载荷', L('https://cdn.example.org/a/setup.exe', IOCS.classifyLink) === true);
  t('classifyLink 缺失时不抛（退化成只认正则）', L('https://x.test/a.zip', null) === true);
}

/* ---------------------------------------------------------------- ⑦ 源码不变量 */

t('存在 onBeforeRedirect 观察器', /webRequest\.onBeforeRedirect\.addListener/.test(FOLLOW_SRC));
t('onBeforeRedirect 命中用的是 redirectUrl',
  /end\(d\.tabId, h, d\.redirectUrl, 'before-redirect'\)/.test(FOLLOW_SRC));
t('探测标签下载分支优先读 item.finalUrl',
  /item\.finalUrl && \/\^https\?:\/i\.test\(item\.finalUrl\)\) \? item\.finalUrl : item\.url/.test(ON_CREATED_SRC));
t('onBeforeRedirect 不再限定 types（v1.16.16：object/media 等归类也不再漏）',
  !/onBeforeRedirect[\s\S]{0,600}types: \[/.test(FOLLOW_SRC));
t('onBeforeRedirect 有 302 兜底学习（无探测标签页也入库）',
  /redirectLearnCandidate\(d\)/.test(FOLLOW_SRC));
t('background.js 里不再有解析器跟随的实现（已整体下沉）',
  !/function _resolverEnd|function followResolver/.test(
    fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8')));

console.log('\n共 ' + (pass + fail) + ' 条，通过 ' + pass + '，失败 ' + fail);
process.exit(fail ? 1 : 0);
