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
// 5.12：页面级拦截上报搬到了 src/app/handlers/download.js（调用变成了端口 p.dlLearn）。
const SRC = require('./lib/bg-src.js').readAll();
// 5.4：闸门状态机已下沉到领域层；断言要按逻辑的新归属去查，而不是往后台塞回旧字面量。
const GATE_SRC = fs.readFileSync(path.join(ROOT, 'src/domain/download/analysis-gate.js'), 'utf8');
// 5.7：cancelDownload 已下沉到 app 层（拦截动作）。它仍走 _dlLearn（learn 为注入端口），
//   断言查新归属，不要求后台保留旧字面量。
const CANCEL_SRC = fs.readFileSync(path.join(ROOT, 'src/app/download/cancel.js'), 'utf8');
// 消息形状集中到 notify.js（同一条消息以前在 confirm / cancel 里各拼一次），
//   所以「学到后回 toast」这件事要两处一起看：cancel 负责调，notify 负责形状。
const DLNOTIFY_SRC = fs.readFileSync(path.join(ROOT, 'src/app/download/notify.js'), 'utf8');
// 5.8：学习域已下沉到 src/domain/dl-learn + src/app/dl-learn。断言按新归属查，
//   纯函数与编排都直接用 bundle 的真实导出（不再是「从 background.js 切一段在 vm 里跑」）。
const B = require(path.join(ROOT, 'bg', 'background-main.js'));
const P = B.DLBL_PURE;
const B64_SRC = fs.readFileSync(path.join(ROOT, 'src/domain/dl-learn/b64.js'), 'utf8');
const LEARN_SRC = fs.readFileSync(path.join(ROOT, 'src/app/dl-learn/learn.js'), 'utf8');
const SNIFF_SRC = fs.readFileSync(path.join(ROOT, 'src/app/dl-learn/sniff.js'), 'utf8');
const FOLLOW_SRC = fs.readFileSync(path.join(ROOT, 'src/app/dl-learn/fetch-follow.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

// 两条真实 token（同一次访问里抓到的，仅签名有无不同）
const TOK_PLAIN = 'eyJzIjoiMzE2YTU3NDQtNDdjMC00MGZjLThkOTItOTU3MGZkY2I2NDdlIiwibiI6ImRvd25sb2FkIiwiayI6ImRvd25sb2FkIiwicCI6Ii8iLCJ0IjoiaG9tZSIsInUiOiJodHRwczovL3d3dy5uYjFkNXYuY29tL2RzbHVjIiwibCI6Iueri-WNs-S4i-i9vSIsImUiOjE3OTg1NTIxMTl9';
const TOK_SIGNED = 'eyJzIjoiMzE2YTU3NDQtNDdjMC00MGZjLThkOTItOTU3MGZkY2I2NDdlIiwibiI6ImRvd25sb2FkIiwiayI6ImRvd25sb2FkIiwicCI6Ii8iLCJ0IjoiaG9tZSIsInUiOiJodHRwczovL3d3dy5uYjFkNXYuY29tL2RzbHVjIiwibCI6Iueri-WNs-S4i-i9vSIsImUiOjE3OTg1NTM0MDd9.zUQtzpaGR2nCpFGvLfqn8hBv9uFFGa5PpA';
const GOTO = 'https://deepseek-nf.com/go/event?type=download&t=' + TOK_PLAIN;
const GOTO_SIGNED = 'https://deepseek-nf.com/go/event?type=download&t=' + TOK_SIGNED;

const learned = [];
let fetchCalls = [];
let learnLogs = [];

/** 等价简化版注册域（真实实现在 background.js 的 _regDomain，含 .com.cn 之类二级后缀） */
function regDomainOf(h) {
  const s = String(h || '').toLowerCase();
  if (!s) return '';
  const two = ['com.cn', 'com.tw', 'com.hk', 'co.uk', 'net.cn', 'org.cn'];
  const parts = s.split('.');
  if (parts.length < 2) return s;
  const last2 = parts.slice(-2).join('.');
  if (two.indexOf(last2) !== -1 && parts.length >= 3) return parts.slice(-3).join('.');
  return last2;
}

/**
 * 装配一次学习引擎（真工厂 + 假宿主）。
 * learned 由 storage.set 回填 —— 原来靠 dlBlacklistAdd 桩收集，现在状态只有 store 一个出口，
 * 所以直接看它落盘的内容（顺带验证「确实写了」）。
 */
function makeCtx(opts) {
  const o = opts || {};
  learned.length = 0;
  fetchCalls = [];
  learnLogs = [];
  let map = {};
  const storage = {
    local: {
      get: function (defs, cb) { cb({ dlBlacklist: map }); },
      set: function (obj) {
        if (!obj || !obj.dlBlacklist) return;
        map = obj.dlBlacklist;
        learned.length = 0;
        Object.keys(map).forEach(function (d) {
          learned.push(Object.assign({ domain: d }, map[d]));
        });
      }
    }
  };
  const regDomain = o.regThrows
    ? function () { throw new Error('boom'); }
    : regDomainOf;
  const store = B.DLBL.createDlBlacklist({
    storage: storage,
    now: function () { return Date.now(); },
    isSharedStorageHost: P.isSharedStorageHost,
    pruneBlacklist: P.pruneBlacklist
  });
  const follow = B.DLBL.createFetchFollower({
    fetch: function (url) {
      fetchCalls.push(url);
      if (o.fetchUrl) return Promise.resolve({ url: o.fetchUrl, body: { cancel: function () {} } });
      return Promise.reject(new Error('blocked'));
    },
    createAbortController: function () { return new AbortController(); },
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    now: function () { return Date.now(); }
  });
  const learner = B.DLBL.createLearner({
    store: store,
    isProtected: function () { return false; },
    getSettings: function () { return Promise.resolve({}); },
    decodeTarget: function (url, fromReg) {
      return P.decodeRedirectTarget(url, fromReg, function (x) { return atob(x); }, regDomain);
    },
    looksRedirect: P.looksRedirectEndpoint,
    resolveByFetch: function (url) { return follow.resolve(url); },
    isFollowEnabled: function () { return !(o.settings && o.settings.resolverFollow === false); },
    regDomain: regDomain,
    keyFor: function (h) { return P.keyFor(h, regDomain); },
    learnLog: function (kind, url, host, note) { learnLogs.push([kind, host, note]); }
  });
  return {
    __api: {
      _dlLearn: learner.learn,
      _dlDecodeRedirectTarget: function (url, fromReg) {
        return P.decodeRedirectTarget(url, fromReg, function (x) { return atob(x); }, regDomain);
      },
      _dlLooksRedirectEndpoint: P.looksRedirectEndpoint,
      _dlB64Urls: function (v) { return P.b64Urls(v, function (x) { return atob(x); }); },
      _dlUrlsInText: P.urlsInText,
      _dlRedirectLearnCandidate: function (d) { return P.redirectLearnCandidate(d, regDomain); }
    }
  };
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
  t('入库标记 goto-decode', learned[0] && learned[0].via === 'goto-decode', learned[0]);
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
  t('跟随入库标记 fetch-resolve', learned[0] && learned[0].via === 'fetch-resolve', learned[0]);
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
  t('cancelDownload 走 learn 端口（原 _dlLearn）',
    CANCEL_SRC.indexOf('learn(url, { filename: filename, from: host })') !== -1 &&
    /learn: _dlLearn/.test(SRC));
  t('cancelDownload 学到后回 sf-dl-learned（v1.16.16）',
    CANCEL_SRC.indexOf('notify.learned(') !== -1 &&
    DLNOTIFY_SRC.indexOf("type: 'sf-dl-learned'") !== -1);
  t('onBeforeRedirect 不再限定 types（v1.16.16）', SRC.indexOf("types: ['main_frame', 'xmlhttprequest', 'other', 'script', 'sub_frame'] }, []);") === -1);
  t('有 302 提前学习兜底函数', /function _dlRedirectLearnCandidate\(d\)/.test(SRC) &&
    /redirectLearnCandidate\(d, _dlRegDomain\)/.test(SRC));
  t('页面级拦截上报走 _dlLearn', /(?:\b_dlLearn|\bp\.dlLearn)\(\(msg\.url \|\| ''\)\.trim\(\), \{ filename: '', from: \(msg\.host \|\| ''\) \}\)/.test(SRC));
  // 逻辑已从 background.js 迁到 src/domain/download/analysis-gate.js（dlLearn 为注入端口）
  t('判危挂起下载走 _dlLearn（领域层 dlLearn 端口）',
    /dlLearn\(h\.url, \{ filename: h\.filename/.test(GATE_SRC) &&
    /dlLearn: _dlLearn/.test(SRC));
  // 5.8：抠 URL / 解 token 的实现在 src/domain/dl-learn/b64.js
  t('_dlB64Urls 按点切段', B64_SRC.indexOf("s.split('.')") !== -1);
  t('跟随兜底解析 res.url', FOLLOW_SRC.indexOf('res && res.url') !== -1);
  // 5.8：fetch 跟随在 src/app/dl-learn/fetch-follow.js（常量改名 timeoutMs / DEDUPE）
  t('跟随带超时与去重', FOLLOW_SRC.indexOf('p.timeoutMs || 6000') !== -1 && FOLLOW_SRC.indexOf('DEDUPE') !== -1);

  // ---------- 6. 诊断可观测性（v1.16.15） ----------
  // 5.8：统一入口与内层实现都在 src/app/dl-learn/learn.js
  t('有外层兜底（learn 包住 core）', /function core\(url, meta\)/.test(LEARN_SRC) && /try \{ return core\(url, meta\); \}/.test(LEARN_SRC));
  t('异常会落一条 kind:error 记录', /learnLog\('error', url, '', '内部异常 '/.test(LEARN_SRC));
  t('嗅探路径也写诊断日志', SNIFF_SRC.indexOf('嗅探：同注册域，非载荷') !== -1);
  t('启动时写 sf_bg_boot（用来确认跑的是哪一版）', SRC.indexOf('sf_bg_boot') !== -1);

  // 让 regDomain 抛错，验证异常被兜住而不是变成未处理的 Promise 拒绝
  // 5.8：regDomain 现在是装配时注入的端口，所以要重建一次引擎（不再是改 ctx 上的全局）
  ctx = makeCtx({ regThrows: true });
  let threw = false, rr = '';
  try { rr = await ctx.__api._dlLearn('https://cdn.payload-cdn.net/a.exe', { from: 'x.com' }); }
  catch (e) { threw = true; }
  t('内部异常被兜住（不向外抛）', threw === false && rr === '', { threw: threw, r: rr });
  t('兜住时落一条 kind:error 诊断（免得「没学到」无从判断）',
    learnLogs.some(function (l) { return l[0] === 'error'; }), learnLogs);

  console.log('\n通过 ' + pass + ' 项，失败 ' + fail + ' 项');
  process.exit(fail ? 1 : 0);
})();
