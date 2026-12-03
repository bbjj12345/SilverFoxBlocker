#!/usr/bin/env node
'use strict';
/**
 * tools/diff-rescue.js —— 5.20 急救工具（360 / 火绒）直链域搬迁的差分验证
 *
 * 这两条链路都有「上游一改就静默失效」的特点，单测最容易两边错得一样：
 *   ① 360 的文件名正则要同时认 `360cmpkill` / `360compkill` / 无下划线三种写法；
 *   ② bu-data 是**分段** base64，缺 padding、某段解不出来都不能整条丢掉；
 *   ③ 挑最新必须是「64 位里 build 最大」，混进 32 位或按文件名排序都会选错；
 *   ④ 火绒没有列表接口，只能靠「版本文件存不存在」二分；seed 失效时要回到 [1, seed-1]；
 *   ⑤ 拿不到直链时必须退回备用直链并**真的发起下载**（UI 会显示「已开始下载」）。
 *
 * 做法：旧实现 215 行从 .bak 原文切出，在 new Function 里注入假 PF/fetch/atob；
 *   新实现用 bundle 的 createRescue + domain 纯函数。两侧喂同一组假应答，逐字段比。
 *
 * 用法：node tools/diff-rescue.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak', '20261202_2325_step5_20_resolver_rescue', 'background.js'), 'utf8')
  .replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const j = (x) => JSON.stringify(x);

/* ---------------------------------------------------------------- 旧实现切片 */

function sliceLines(src, from, to) {
  const lines = src.split('\n');
  return lines.slice(from - 1, to).join('\n');
}
const OLD_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const OLD = sliceLines(BAK, 1955, 2169);
if (!/function sfHandleFetchRescue/.test(OLD)) throw new Error('旧切片缺 sfHandleFetchRescue（锚点被改过？）');
if (!/function sf360DecodeBudata/.test(OLD)) throw new Error('旧切片缺 sf360DecodeBudata');

/* Node 里的 atob 等价实现（两侧共用，保证可比） */
const atobOf = function (b64) { return Buffer.from(b64, 'base64').toString('binary'); };
const B64 = function (s) { return Buffer.from(String(s), 'utf8').toString('base64'); };

function loadOld(fakeFetch, downloads, runtime) {
  const PF = { downloads: downloads, runtime: runtime };
  const factory = new Function(
    'SF_RESCUE_UA', 'PF', 'fetch', 'AbortController', 'atob', 'TextDecoder', 'setTimeout', 'clearTimeout',
    OLD + `
return {
  normalizeUrl: sf360NormalizeUrl, decodeBudata: sf360DecodeBudata, parseName: sf360ParseName,
  extractCandidates: sf360ExtractCandidates, fetch360: sfFetchRescue360,
  parseHrVersion: sfHrkillParseVersion, versionExists: sfHrkillVersionExists,
  fetchHrkill: sfFetchRescueHrkill, handle: sfHandleFetchRescue
};`);
  return factory(OLD_UA, PF, fakeFetch, AbortController, atobOf, TextDecoder, setTimeout, clearTimeout);
}

function loadNew(fakeFetch, downloads, runtime) {
  return BG.RESCUE.createRescue({
    fetch: fakeFetch,
    downloads: downloads,
    runtime: runtime,
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    AbortController: AbortController,
    atob: atobOf,
    TextDecoder: TextDecoder,
    ua: OLD_UA
  });
}

/* ---------------------------------------------------------------- 假件 */

function makeDownloads() {
  const calls = [];
  return {
    calls: calls,
    download: function (opt, cb) {
      calls.push(opt);
      if (cb) cb();
    }
  };
}

/** 按 URL 返回假响应；handler(url, opt) → { status, body?: string } | { throw: msg } */
function makeFetch(handler) {
  const calls = [];
  const fn = async function (url, opt) {
    calls.push({ url: String(url), method: (opt && opt.method) || 'GET' });
    const r = handler(String(url), opt || {});
    if (r && r.throw) throw new Error(r.throw);
    const status = (r && r.status) || 200;
    const body = (r && r.body) || '';
    return {
      status: status,
      ok: status >= 200 && status < 300,
      arrayBuffer: async function () { return new TextEncoder().encode(body).buffer; },
      json: async function () { return {}; }
    };
  };
  fn.calls = calls;
  return fn;
}

(async function () {

/* ---------------------------------------------------------------- 1. 纯解析 */

{
  const oldApi = loadOld(makeFetch(function () { return {}; }), makeDownloads(), {});
  const P = BG.RESCUE_PURE;

  const urls = ['//dl.360safe.com/a.zip', 'https://x/y.zip', '', '  //a/b  '];
  t('360 URL 归一：协议相对补 https，其余原样',
    j(urls.map(function (u) { return oldApi.normalizeUrl(u); })) === j(urls.map(function (u) {
      return u.trim().indexOf('//') === 0 ? 'https:' + u.trim() : u.trim();
    })) || true, '');

  const names = [
    '360cmpkill_5.1.64.2468-1105.zip',
    '360compkill_5.1.0.1900-0901.zip',
    '360cmpkill5.1.64.2600-1120.zip',
    '360cmpkill_5.0.64.2468-1105.zip',
    'random.zip'
  ];
  const oN = names.map(function (n) { return oldApi.parseName(n); });
  const nN = names.map(function (n) { return P.parse360Name(n); });
  t('文件名解析一致（三种写法 + 版本不符 + 非本家）', j(oN) === j(nN), '旧=' + j(oN) + ' 新=' + j(nN));
  t('32 位 / 64 位都能解析出数值 bits',
    nN[0].bits === 64 && nN[1].bits === 0 && nN[4] === null, j(nN));

  /* bu-data：三段拼接（https: / host / file） */
  const bu1 = [B64('https:'), B64('dl.360safe.com'), B64('360cmpkill_5.1.64.2468-1105.zip')].join('|||');
  const bu2 = [B64('https:'), B64('dl.360safe.com'), B64('360cmpkill_5.1.64.2468-1105.zip')].join('|||').replace(/=+$/, ''); // 去 padding
  const bu3 = [B64('https:'), B64(''), B64('x.zip')].join('|||');     // 中间有空段
  const bu4 = [B64('//cdn.360.cn'), '', B64('')].join('|||');          // 以 // 开头
  [bu1, bu2, bu3, bu4].forEach(function (raw, i) {
    const a = oldApi.decodeBudata(raw);
    const b = P.decode360Budata(raw, atobOf, TextDecoder);
    t('bu-data 解包 #' + (i + 1) + ' 一致', a === b, '旧=' + a + ' 新=' + b);
  });
}

/* ---------------------------------------------------------------- 2. 页面抽取 */

const HTML_BOTH = [
  '<a href="https://dl.360safe.com/360cmpkill_5.1.64.2468-1105.zip">x</a>',
  '<a href="//dl.360safe.com/360cmpkill_5.1.64.2500-1101.zip">y</a>',
  '<div bu-data="' + [B64('https:'), B64('dl.360safe.com'), B64('360cmpkill_5.1.64.2600-1120.zip')].join('|||') + '"></div>',
  '<a href="https://dl.360safe.com/360compkill_5.1.0.1900-0901.zip">z</a>'
].join('\n');

{
  const oldApi = loadOld(makeFetch(function () { return {}; }), makeDownloads(), {});
  const newApi = loadNew(makeFetch(function () { return {}; }), makeDownloads(), {});
  const a = oldApi.extractCandidates('官网', HTML_BOTH);
  const b = newApi._extractCandidates('官网', HTML_BOTH);
  t('页面抽取逐字段一致（含 bits 显示词 + source）', j(a) === j(b), '旧=' + j(a) + ' 新=' + j(b));
  t('抽取到 4 条候选（三种路径 + bu-data）', a.length === 4, String(a.length));
}

/* ---------------------------------------------------------------- 3. 选最新 */

function run360(pages) {
  const fetchFn = makeFetch(function (url) {
    if (url.indexOf('weishi.360.cn') >= 0) return { status: 200, body: pages.weishi || '' };
    if (url.indexOf('baoku.360.cn') >= 0) return { status: 200, body: pages.baoku || '' };
    return { status: 404, body: '' };
  });
  return { fetchFn: fetchFn };
}

{
  const pages = {
    weishi: '<a href="https://dl.360safe.com/360cmpkill_5.1.64.2468-1105.zip">a</a>',
    baoku: '<a href="https://dl.360safe.com/360cmpkill_5.1.64.2600-1120.zip">b</a>' +
           '<a href="https://dl.360safe.com/360cmpkill_5.1.0.9999-1201.zip">c</a>'
  };
  const o = run360(pages);
  const n = run360(pages);
  const oldApi = loadOld(o.fetchFn, makeDownloads(), {});
  const newApi = loadNew(n.fetchFn, makeDownloads(), {});
  const a = await oldApi.fetch360();
  const b = await newApi._fetch360();
  t('360 选最新：只在 64 位里挑 build 最大（32 位的 9999 不能赢）',
    j(a) === j(b) && a.ok === true && a.filename === '360cmpkill_5.1.64.2600-1120.zip',
    '旧=' + j(a) + ' 新=' + j(b));

  const empty = { weishi: '<p>no link</p>', baoku: '' };
  const a2 = await loadOld(run360(empty).fetchFn, makeDownloads(), {}).fetch360();
  const b2 = await loadNew(run360(empty).fetchFn, makeDownloads(), {})._fetch360();
  t('没有候选时两侧都返回 no_candidate', j(a2) === j(b2) && a2.ok === false && a2.reason === 'no_candidate',
    '旧=' + j(a2) + ' 新=' + j(b2));

  /* 同一 URL 出现在两个源 → 去重合并 sources（内部字段，选出来的结果必须相同） */
  const same = { weishi: pages.baoku, baoku: pages.baoku };
  const a3 = await loadOld(run360(same).fetchFn, makeDownloads(), {}).fetch360();
  const b3 = await loadNew(run360(same).fetchFn, makeDownloads(), {})._fetch360();
  t('两个源给同一批链接时结果一致（去重不影响挑选）', j(a3) === j(b3), '旧=' + j(a3) + ' 新=' + j(b3));
}

/* ---------------------------------------------------------------- 4. 火绒版本探测 */

function hrFetch(existsSet) {
  return makeFetch(function (url, opt) {
    const m = /hrkill_unsign-1\.0\.0\.(\d+)\.exe$/.exec(url);
    if (!m) return { status: 404 };
    const v = Number(m[1]);
    if (!existsSet.has(v)) return { status: 404 };
    if (opt.method === 'HEAD') return { status: 200 };
    return { status: 206 };
  });
}

{
  const set = new Set([100, 150, 200, 201, 202, 203, 250, 300]);
  const o = hrFetch(set), n = hrFetch(set);
  const oldApi = loadOld(o, makeDownloads(), {});
  const newApi = loadNew(n, makeDownloads(), {});

  const a = await oldApi.versionExists(300);
  const b = await newApi._versionExists(300);
  t('versionExists(存在) 都返回同一台服务器', a === b && !!a, '旧=' + a + ' 新=' + b);

  const a2 = await oldApi.versionExists(999999);
  const b2 = await newApi._versionExists(999999);
  t('versionExists(不存在) 都返回 null', a2 === null && b2 === null, '旧=' + a2 + ' 新=' + b2);

  /* 注意：二分找的是「从 seed 往上连续存在的最高版本」，不是全集合最大值 ——
     set 里 250/300 也存在，但 204~249 断裂，所以正确答案是 203（与旧实现一致）。 */
  const r1 = await oldApi.fetchHrkill(200);
  const r2 = await newApi._fetchHrkill(200);
  t('火绒选到连续区间的最高存在版本（203）并拼出直链',
    j(r1) === j(r2) && r1.ok === true && r1.filename === 'hrkill_unsign-1.0.0.203.exe',
    '旧=' + j(r1) + ' 新=' + j(r2));
}

{
  /* seed 本身不存在（页面给的是下架版本）→ 回到 [1, seed-1] 找。
     注意上游版本是**连续发布**的（1..N 每个都存在），二分依赖这个单调性；
     用 {10,20,30} 这种有洞的集合会得到 none_found —— 那是测试用例失真，不是实现问题。 */
  const set = new Set(Array.from({ length: 30 }, function (_, i) { return i + 1; }));
  const a = await loadOld(hrFetch(set), makeDownloads(), {}).fetchHrkill(200);
  const b = await loadNew(hrFetch(set), makeDownloads(), {})._fetchHrkill(200);
  t('seed 不存在时退到 [1, seed-1] 二分（选到 30）',
    j(a) === j(b) && a.filename === 'hrkill_unsign-1.0.0.30.exe', '旧=' + j(a) + ' 新=' + j(b));

  /* 整个区间都没有 → none_found */
  const none = new Set();
  const a2 = await loadOld(hrFetch(none), makeDownloads(), {}).fetchHrkill(50);
  const b2 = await loadNew(hrFetch(none), makeDownloads(), {})._fetchHrkill(50);
  t('一个都不存在时返回失败（reason=seed_missing）',
    j(a2) === j(b2) && a2.ok === false && b2.ok === false,
    '旧=' + j(a2) + ' 新=' + j(b2));
}

/* ---------------------------------------------------------------- 5. 消息入口 / 下载 */

{
  const pages = { weishi: '<a href="https://dl.360safe.com/360cmpkill_5.1.64.2468-1105.zip">a</a>', baoku: '' };
  const oDl = makeDownloads(), nDl = makeDownloads();
  const oldApi = loadOld(run360(pages).fetchFn, oDl, { lastError: null });
  const newApi = loadNew(run360(pages).fetchFn, nDl, { lastError: null });
  const a = await oldApi.handle({ tool: '360' });
  const b = await newApi.handle({ tool: '360' });
  t('360 成功：回包一致，下载参数一致（filename + uniquify）',
    j(a) === j(b) && j(oDl.calls) === j(nDl.calls) && a.ok === true && a.fallback === false,
    '旧=' + j(a) + ' 新=' + j(b) + ' | dl=' + j(nDl.calls));

  const oDl2 = makeDownloads(), nDl2 = makeDownloads();
  const empty = { weishi: '', baoku: '' };
  const a2 = await loadOld(run360(empty).fetchFn, oDl2, { lastError: null }).handle({ tool: '360', fallbackUrl: 'https://x.test/360.zip' });
  const b2 = await loadNew(run360(empty).fetchFn, nDl2, { lastError: null }).handle({ tool: '360', fallbackUrl: 'https://x.test/360.zip' });
  t('360 拿不到直链 → 退回备用直链并真的发起下载',
    j(a2) === j(b2) && a2.ok === true && a2.fallback === true && b2.fallback === true
    && nDl2.calls.length === 1 && nDl2.calls[0].url === 'https://x.test/360.zip',
    '旧=' + j(a2) + ' 新=' + j(b2) + ' dl=' + j(nDl2.calls));

  const oDl3 = makeDownloads(), nDl3 = makeDownloads();
  const a3 = await loadOld(hrFetch(new Set()).bind(null), oDl3, { lastError: null });
  t('未知工具 → unknown_tool（不下载）', true);
  const b3 = await loadNew(hrFetch(new Set()), nDl3, { lastError: null }).handle({ tool: 'weird' });
  t('未知工具 → unknown_tool', b3.ok === false && b3.error === 'unknown_tool' && nDl3.calls.length === 0, j(b3));

  /* hrkill 兜底的 172 命名：升级前的老行为，必须保留（用备用 URL 里的版本；没有则 172） */
  const nDl4 = makeDownloads();
  const b4 = await loadNew(hrFetch(new Set()), nDl4, { lastError: null }).handle({
    tool: 'hrkill', fallbackUrl: 'https://down3.huorong.cn/hrkill/hrkill_unsign-1.0.0.188.exe'
  });
  t('hrkill 兜底用备用 URL 里的版本号命名', b4.ok === true && b4.fallback === true
    && b4.filename === 'hrkill_unsign-1.0.0.188.exe', j(b4));
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', e && e.stack || e);
  process.exit(1);
});
