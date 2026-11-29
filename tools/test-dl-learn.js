// test-dl-learn.js —— 「自动学习下载黑名单」统一入库入口（v1.16.14）的回归用例
//
// 实测链路：Firefox 上 deepseek-nf.com 的「立即下载」是
//   https://deepseek-nf.com/go/event?type=download&t=<payload>.<signature>
// payload 段是 base64url(JSON)，解开是 {"u":"https://www.nb1d5v.com/dsluc"}；签名段是 HMAC。
// 本文件用**真实抓到的两条 token**（无签名 / 两段式签名）跑真实实现，覆盖：
//   · payload.signature 两段式仍能解出目标（v1.16.13 就是栽在这里）
//   · 同注册域不入库、跨域直链入库
//   · 解不出时用 fetch 跟随跳转取终点（resolverFollow 关闭则完全不发请求）
//   · 源码里不许再出现绕过 _dlLearn 的裸入库
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

const iStart = SRC.indexOf('// 把一段文本里出现的 http(s) 地址抠出来');
const iEnd = SRC.indexOf('function dlBlacklistAdd(');
if (iStart < 0 || iEnd < 0 || iEnd < iStart) {
  console.log('FAIL 找不到 _dlLearn 代码段（_dlUrlsInText … dlBlacklistAdd）');
  process.exit(1);
}
const SEG = SRC.slice(iStart, iEnd);

// 两条真实 token（同一次访问里抓到的，仅签名有无不同）
const TOK_PLAIN = 'eyJzIjoiMzE2YTU3NDQtNDdjMC00MGZjLThkOTItOTU3MGZkY2I2NDdlIiwibiI6ImRvd25sb2FkIiwiayI6ImRvd25sb2FkIiwicCI6Ii8iLCJ0IjoiaG9tZSIsInUiOiJodHRwczovL3d3dy5uYjFkNXYuY29tL2RzbHVjIiwibCI6Iueri-WNs-S4i-i9vSIsImUiOjE3OTg1NTIxMTl9';
const TOK_SIGNED = 'eyJzIjoiMzE2YTU3NDQtNDdjMC00MGZjLThkOTItOTU3MGZkY2I2NDdlIiwibiI6ImRvd25sb2FkIiwiayI6ImRvd25sb2FkIiwicCI6Ii8iLCJ0IjoiaG9tZSIsInUiOiJodHRwczovL3d3dy5uYjFkNXYuY29tL2RzbHVjIiwibCI6Iueri-WNs-S4i-i9vSIsImUiOjE3OTg1NTM0MDd9.zUQtzpaGR2nCpFGvLfqn8hBv9uFFGa5PpA';
const GOTO = 'https://deepseek-nf.com/go/event?type=download&t=' + TOK_PLAIN;
const GOTO_SIGNED = 'https://deepseek-nf.com/go/event?type=download&t=' + TOK_SIGNED;

const learned = [];
let fetchCalls = [];

function makeCtx(opts) {
  const o = opts || {};
  learned.length = 0;
  fetchCalls = [];
  const ctx = {
    console: { log: function () {} },
    URL: URL, URLSearchParams: URLSearchParams, atob: atob,
    JSON: JSON, Promise: Promise, Date: Date, AbortController: AbortController,
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    chrome: { storage: { local: { get: function (d, cb) { cb({}); }, set: function () {} } } },
    // 真实 _regDomain 在 background.js 别处，这里用等价简化版
    _regDomain: function (h) {
      const s = String(h || '').toLowerCase();
      if (!s) return '';
      const two = ['com.cn', 'com.tw', 'com.hk', 'co.uk', 'net.cn', 'org.cn'];
      const parts = s.split('.');
      if (parts.length < 2) return s;
      const last2 = parts.slice(-2).join('.');
      if (two.indexOf(last2) !== -1 && parts.length >= 3) return parts.slice(-3).join('.');
      return last2;
    },
    dlBlacklistAdd: function (host, meta) { learned.push({ host: host, meta: meta || {} }); return Promise.resolve(); }
  };
  if (o.settings) ctx._settingsCache = o.settings;
  // fetch 桩：默认拒绝（模拟取不到），可指定返回的“重定向终点”
  ctx.fetch = function (url) {
    fetchCalls.push(url);
    if (o.fetchUrl) return Promise.resolve({ url: o.fetchUrl, body: { cancel: function () {} } });
    return Promise.reject(new Error('blocked'));
  };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(SEG + '\n;globalThis.__api = { _dlLearn: _dlLearn, _dlDecodeRedirectTarget: _dlDecodeRedirectTarget, _dlLooksRedirectEndpoint: _dlLooksRedirectEndpoint, _dlB64Urls: _dlB64Urls, _dlUrlsInText: _dlUrlsInText, _dlRedirectLearnCandidate: _dlRedirectLearnCandidate };', ctx);
  return ctx;
}

(async function () {
  // ---------- 1. token 解码 ----------
  let ctx = makeCtx();
  let dec = ctx.__api._dlDecodeRedirectTarget(GOTO, 'deepseek-nf.com');
  t('无签名 token 能解出真实分发域', dec && dec.host === 'www.nb1d5v.com', dec);

  dec = ctx.__api._dlDecodeRedirectTarget(GOTO_SIGNED, 'deepseek-nf.com');
  t('★ 两段式 payload.signature 也能解出（v1.16.13 的失败点）', dec && dec.host === 'www.nb1d5v.com', dec);

  const urls = ctx.__api._dlB64Urls(TOK_SIGNED);
  t('_dlB64Urls 接受带点号的 token', urls.length === 1 && urls[0] === 'https://www.nb1d5v.com/dsluc', urls);

  dec = ctx.__api._dlDecodeRedirectTarget('https://a.example.com/go?url=https%3A%2F%2Fdl.evil-cdn.net%2Fx.exe', 'a.example.com');
  t('?url= 百分号编码目标可解', dec && dec.host === 'dl.evil-cdn.net', dec);

  dec = ctx.__api._dlDecodeRedirectTarget('https://a.example.com/go?u=' + Buffer.from('https://www.a.example.com/x.exe').toString('base64'), 'example.com');
  t('token 指向同域 → 不当作载荷', dec === '', dec);

  t('参数里没地址 → 解不出', ctx.__api._dlDecodeRedirectTarget('https://a.example.com/go/event?type=download', 'a.example.com') === '');

  // ---------- 2. 端点判定 ----------
  t('/go/event 判为跳转端点', ctx.__api._dlLooksRedirectEndpoint('https://x.com/go/event?type=download&t=abc') === true);
  t('?url= 判为跳转端点', ctx.__api._dlLooksRedirectEndpoint('https://x.com/p?url=https%3A%2F%2Fy.com') === true);
  t('普通文件直链不算端点', ctx.__api._dlLooksRedirectEndpoint('https://cdn.y.com/setup.exe') === false);
  t('/download/setup.exe 不算端点', ctx.__api._dlLooksRedirectEndpoint('https://cdn.y.com/download/setup.exe') === false);

  // ---------- 3. _dlLearn 各分支 ----------
  ctx = makeCtx();
  let r = await ctx.__api._dlLearn(GOTO_SIGNED, { from: 'deepseek-nf.com' });
  t('★ 签名 token 的 goto 端点记为真实分发域', r === 'www.nb1d5v.com' && learned.length === 1, { r: r, learned: learned });
  t('入库标记 goto-decode', learned[0] && learned[0].meta.via === 'goto-decode', learned[0]);
  t('纯本地解码不发请求', fetchCalls.length === 0, fetchCalls);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('https://deepseek-nf.com/dl/setup.exe', { from: 'deepseek-nf.com' });
  t('同注册域直链 → 不记', r === '' && learned.length === 0, r);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('https://www.deepseek-nf.com/dl/setup.exe', { from: 'deepseek-nf.com' });
  t('同注册域子域也算自己 → 不记', r === '' && learned.length === 0, r);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('https://cdn.payload-cdn.net/setup.exe', { from: 'deepseek-nf.com' });
  t('跨域直链 → 照常入库', r === 'cdn.payload-cdn.net' && learned.length === 1, r);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('https://cdn.payload-cdn.net/setup.exe', {});
  t('没有来源页信息时也能入库', r === 'cdn.payload-cdn.net', r);

  // ---------- 4. 跟随兜底（token 解不出时） ----------
  ctx = makeCtx({ fetchUrl: 'https://www.nb1d5v.com/dsluc' });
  r = await ctx.__api._dlLearn('https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' });
  t('解不出 token → 跟随跳转拿到终点并入库', r === 'www.nb1d5v.com' && learned.length === 1, { r: r, learned: learned });
  t('跟随入库标记 fetch-resolve', learned[0] && learned[0].meta.via === 'fetch-resolve', learned[0]);
  t('确实发了一次跟随请求', fetchCalls.length === 1, fetchCalls);

  ctx = makeCtx({ fetchUrl: 'https://deepseek-nf.com/landing' });
  r = await ctx.__api._dlLearn('https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' });
  t('跟随结果仍同域 → 不入库', r === '' && learned.length === 0, r);

  ctx = makeCtx({ settings: { resolverFollow: false }, fetchUrl: 'https://www.nb1d5v.com/dsluc' });
  r = await ctx.__api._dlLearn('https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' });
  t('resolverFollow 关闭 → 一次请求都不发', r === '' && fetchCalls.length === 0 && learned.length === 0, fetchCalls);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('https://t.short-redir.com/out/abc123', { from: 'deepseek-nf.com' });
  t('跨域端点、跟随失败 → 不记（不把中转站当 CDN）', r === '' && learned.length === 0, r);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('chrome-extension://abc/x.exe', { from: 'deepseek-nf.com' });
  t('非 http(s) 跳过', r === '' && learned.length === 0, r);

  ctx = makeCtx();
  r = await ctx.__api._dlLearn('', { from: 'deepseek-nf.com' });
  t('空 url 不抛错', r === '' && learned.length === 0, r);

  // ---------- 4.5 302 提前学习兜底（v1.16.16） ----------
  const cand = function (d) { return ctx.__api._dlRedirectLearnCandidate(d); };
  ctx = makeCtx();
  let c = cand({ url: GOTO_SIGNED, redirectUrl: 'https://www.nb1d5v.com/dsluc', tabId: -1, initiator: 'https://deepseek-nf.com' });
  t('★ goto 302 → 跨注册域：给出候选', !!c && c.redirectUrl === 'https://www.nb1d5v.com/dsluc', c);
  t('候选来源域取 initiator', c && c.from === 'deepseek-nf.com', c);
  t('候选回传的是跳转端点（交给 _dlLearn 解 token）', c && c.url === GOTO_SIGNED, c);

  c = cand({ url: GOTO_SIGNED, redirectUrl: 'https://deepseek-nf.com/dl/x.exe', initiator: 'https://deepseek-nf.com' });
  t('同注册域下一跳 → 不给候选', c === null, c);

  c = cand({ url: 'https://cdn.y.com/setup.exe', redirectUrl: 'https://tracker.ad.net/r', initiator: 'https://news.site.com' });
  t('★ 普通直链的 302（非跳转端点）→ 不给候选（防误学广告）', c === null, c);

  c = cand({ url: 'https://cdn.y.com/go/r', redirectUrl: 'data:application/octet-stream;base64,AA', initiator: 'https://news.site.com' });
  t('非 http(s) 目标 → 不给候选', c === null, c);

  c = cand({ url: GOTO_SIGNED, redirectUrl: 'https://www.nb1d5v.com/dsluc', documentUrl: 'https://deepseek-nf.com/a' });
  t('没有 initiator 时退回 documentUrl', c && c.from === 'deepseek-nf.com', c);

  c = cand({ url: GOTO_SIGNED, initiator: 'https://deepseek-nf.com' });
  t('没有 redirectUrl → 不给候选', c === null, c);

  ctx = makeCtx();
  c = cand({ url: GOTO_SIGNED, redirectUrl: 'https://www.nb1d5v.com/dsluc', initiator: 'https://deepseek-nf.com' });
  const rb = await ctx.__api._dlLearn(c.url, { from: c.from, via: 'before-redirect' });
  t('兜底候选经 _dlLearn 解出真实分发域', rb === 'www.nb1d5v.com' && learned.length === 1, { r: rb, learned: learned });

  // ---------- 5. 源码不变量 ----------
  const body = SRC.replace(/^\s*\/\/.*$/gm, '');
  t('不再有「dlBlacklistAdd(parseHost(url)」裸入库', body.indexOf('dlBlacklistAdd(parseHost(url') === -1);
  t('cancelDownload 走 _dlLearn', SRC.indexOf('_dlLearn(url, { filename: filename, from: host })') !== -1);
  t('cancelDownload 学到后回 sf-dl-learned（v1.16.16）', SRC.indexOf("type: 'sf-dl-learned'") !== -1);
  t('onBeforeRedirect 不再限定 types（v1.16.16）', SRC.indexOf("types: ['main_frame', 'xmlhttprequest', 'other', 'script', 'sub_frame'] }, []);") === -1);
  t('有 302 提前学习兜底函数', /function _dlRedirectLearnCandidate\(d\)/.test(SRC));
  t('页面级拦截上报走 _dlLearn', /_dlLearn\(\(msg\.url \|\| ''\)\.trim\(\), \{ filename: '', from: \(msg\.host \|\| ''\) \}\)/.test(SRC));
  t('判危挂起下载走 _dlLearn', /_dlLearn\(h\.url, \{ filename: h\.filename/.test(SRC));
  t('_dlB64Urls 按点切段', SRC.indexOf("s.split('.')") !== -1);
  t('跟随兜底解析 res.url', SRC.indexOf('res && res.url') !== -1);
  t('跟随带超时与去重', SRC.indexOf('DL_FETCH_TIMEOUT_MS') !== -1 && SRC.indexOf('_dlFetchResolved') !== -1);

  // ---------- 6. 诊断可观测性（v1.16.15） ----------
  t('有外层兜底 _dlLearnCore', /function _dlLearnCore\(/.test(SRC));
  t('异常会落一条 kind:error 记录', /_dlLearnLog\('error', url, '', '内部异常 '/.test(SRC));
  t('嗅探路径也写诊断日志', SRC.indexOf('嗅探：同注册域，非载荷') !== -1);
  t('启动时写 sf_bg_boot（用来确认跑的是哪一版）', SRC.indexOf('sf_bg_boot') !== -1);

  // 让 _regDomain 抛错，验证异常被兜住而不是变成未处理的 Promise 拒绝
  ctx = makeCtx();
  ctx._regDomain = function () { throw new Error('boom'); };
  let threw = false, rr = '';
  try { rr = await ctx.__api._dlLearn('https://cdn.payload-cdn.net/a.exe', { from: 'x.com' }); }
  catch (e) { threw = true; }
  t('内部异常被兜住（不向外抛）', threw === false && rr === '', { threw: threw, r: rr });

  console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
  process.exit(fail ? 1 : 0);
})();
