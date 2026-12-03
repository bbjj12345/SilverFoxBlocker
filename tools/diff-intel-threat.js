#!/usr/bin/env node
'use strict';
/**
 * tools/diff-intel-threat.js —— 5.18 威胁情报 provider 域搬迁的差分验证
 *
 * 这个域有 690 行、四个外部源、十几条早退分支，单测很容易「两边错得一样」。
 * 做法沿用本项目一贯的差分法：旧实现整段从 .bak 原文切出（不是手抄），
 * 与新 bundle 里的 createProviders 喂**同一组假 fetch 应答 + 同一组端口**，
 * 逐字段比对返回对象。
 *
 * 覆盖的分支（每条都曾经是线上可见行为）：
 *   VT       无 key / 空白 key / 401 / 500 / 网络异常 / 域名标红 / URL 标红 /
 *            仅 niches / 仅 second×3 / 顶级×2 / 无 last_analysis_results / 都干净
 *   URLhaus  host 在线 / 全离线 / 仅 URL 精确命中 / no_results / urls_online 汇总更大 /
 *            单条 json 抛错
 *   NetAPI   listed_now / 历史 3 个月前 / 历史 2 年前（不提示）/ 429 / api error /
 *            json 失败 / 网络异常
 *   GSB      无 key / 400 / 403 / 500 / matches 命中（多类型）/ matches 空
 * 中英两种语言各跑一遍：文案是这段代码的主要产出，不能只验中文。
 *
 * 用法：node tools/diff-intel-threat.js
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak', '20261202_2305_step5_18_next', 'background.js'), 'utf8')
  .replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* 稳定序列化：对象键排序，便于逐字段比较 */
function norm(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(norm);
  const out = {};
  Object.keys(v).sort().forEach(function (k) { out[k] = norm(v[k]); });
  return out;
}
const j = (v) => JSON.stringify(norm(v));

/* ---------------------------------------------------------------- 旧实现切片 */

const OLD_START = '// ===== 威胁情报 API 注册表（框架化）=====';
const OLD_END = '// ===== 银狐防护云端名单（FoxAPI';
const i0 = BAK.indexOf(OLD_START);
const i1 = BAK.indexOf(OLD_END);
if (i0 < 0 || i1 < 0 || i1 <= i0) throw new Error('旧实现切片定位失败（注释锚点被改过？）');
const OLD_SLICE = BAK.slice(i0, i1);
if (!/const THREAT_INTEL_PROVIDERS = \[/.test(OLD_SLICE)) throw new Error('切片里没有 provider 数组，锚点可疑');
if (!/function vtClassifyEngines/.test(OLD_SLICE)) throw new Error('切片缺 vtClassifyEngines');

/* 旧侧需要的外部依赖，全部由本测试注入（与被测代码无关） */
const FIXED_NOW = Date.parse('2026-12-02T12:00:00Z');
const FakeDate = { now: function () { return FIXED_NOW; }, parse: Date.parse };

function loadOld(SFBG, fakeFetch) {
  const factory = new Function(
    'SFBG', 'fetch', 'btoa', 'sfErrText', 'Date',
    OLD_SLICE + '\nreturn THREAT_INTEL_PROVIDERS;'
  );
  return factory(SFBG, fakeFetch, btoaOf, function (zh, en) { return SFBG.t(zh, en); }, FakeDate);
}

/* Node 里没有全局 btoa 时用 Buffer 等价实现；两侧共用同一个函数，保证可比 */
const btoaOf = (typeof btoa === 'function')
  ? btoa
  : function (bin) { return Buffer.from(bin, 'binary').toString('base64'); };

function loadNew(SFBG, fakeFetch) {
  return BG.INTEL_THREAT.createProviders({
    fetch: fakeFetch,
    t: function (zh, en) { return SFBG.t(zh, en); },
    urlIdOf: function (u) { return BG.INTEL_THREAT_PURE.urlIdOf(u, btoaOf); },
    classifyEngines: BG.INTEL_THREAT_PURE.classifyEngines,
    fmtIntelDate: BG.INTEL_THREAT_PURE.fmtIntelDate,
    now: function () { return FIXED_NOW; }
  });
}

function langApi(lang) {
  return { lang: lang, t: function (zh, en) { return lang === 'en' ? en : zh; } };
}

/* ---------------------------------------------------------------- 假 fetch */

/**
 * @param {function(string): any} responder 收到 URL，返回：
 *   { status, ok, json: () => any } 或 { throw: 'msg' }
 */
function makeFetch(responder) {
  const calls = [];
  const fn = async function (url, opt) {
    const u = String(url);
    calls.push({ url: u, opt: opt || null });
    const r = responder(u, opt);
    if (r && r.throw) throw new Error(r.throw);
    const status = (r && r.status) || 200;
    const payload = (r && r.body !== undefined) ? r.body : {};
    return {
      ok: (r && r.ok !== undefined) ? r.ok : (status >= 200 && status < 300),
      status: status,
      json: async function () {
        if (r && r.jsonThrows) throw new Error('bad json');
        return payload;
      }
    };
  };
  fn.calls = calls;
  return fn;
}

const noop = function () { return { status: 200, body: {} }; };

/* ---------------------------------------------------------------- 比对骨架 */

const DOMAIN = 'evil.test';
const PAGE = 'http://evil.test/a.exe';

async function compare(name, responder, invoke, lang) {
  const L = lang || 'zh';
  const api = langApi(L);
  const fetchOld = makeFetch(responder);
  const fetchNew = makeFetch(responder);
  const oldProv = loadOld(api, fetchOld);
  const newProv = loadNew(api, fetchNew);
  const byOld = {}, byNew = {};
  oldProv.forEach(function (p) { byOld[p.id] = p; });
  newProv.forEach(function (p) { byNew[p.id] = p; });

  let a = null, b = null, ea = null, eb = null;
  try { a = await invoke(byOld, fetchOld); } catch (e) { ea = e; }
  try { b = await invoke(byNew, fetchNew); } catch (e) { eb = e; }

  const same = !ea && !eb && j(a) === j(b);
  t(name, same, '旧=' + (ea ? 'THREW ' + ea.message : j(a)) + '  新=' + (eb ? 'THREW ' + eb.message : j(b)));
  return { a: a, b: b };
}

/* ---------------------------------------------------------------- 用例 */

(async function () {
  /* ---- 元数据：顺序、id、hasScore、order、encryptsKey ---- */
  {
    const oldProv = loadOld(langApi('zh'), makeFetch(noop));
    const newProv = loadNew(langApi('zh'), makeFetch(noop));
    const meta = function (arr) {
      return arr.map(function (p) {
        return { id: p.id, name: p.name, hasScore: p.hasScore, order: p.order, encryptsKey: p.encryptsKey };
      });
    };
    t('四源顺序与元数据一致（id / name / hasScore / order / encryptsKey）',
      j(meta(oldProv)) === j(meta(newProv)), j(meta(newProv)));
    t('VirusTotal 的 order 仍然缺省（不额外补 0）',
      oldProv[0].order === undefined && newProv[0].order === undefined,
      String(newProv[0].order));
  }

  /* ---------------- VirusTotal ---------------- */
  const vtNoKey = async function (by) { return by.virustotal.query(DOMAIN, '', PAGE); };
  const vtBlankKey = async function (by) { return by.virustotal.query(DOMAIN, '   ', PAGE); };

  await compare('VT：无 Key → no_key', noop, vtNoKey);
  await compare('VT：空白 Key（含空格）→ no_key', noop, vtBlankKey);

  await compare('VT：域名端点 401 → auth 错误（带 detail）', function (u) {
    if (u.indexOf('virustotal.com/api/v3/domains') >= 0) return { status: 401, ok: false };
    return { status: 200, body: {} };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：URL 端点 403 → auth 错误', function (u) {
    if (u.indexOf('/api/v3/urls/') >= 0) return { status: 403, ok: false };
    return { status: 200, body: { data: { attributes: { last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 5, undetected: 60, timeout: 0 } } } } };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  const vtStats = { malicious: 2, suspicious: 1, harmless: 10, undetected: 60, timeout: 0 };
  const vtResultsTopTwo = {
    BitDefender: { category: 'malicious', engine_name: 'BitDefender', result: 'phishing' },
    Kaspersky: { category: 'malicious', engine_name: 'Kaspersky', result: 'phishing' }
  };
  await compare('VT：顶级引擎 2 个 → alert 档，文案与明细逐字段一致', function (u) {
    return {
      status: 200,
      body: { data: { attributes: { last_analysis_stats: vtStats, last_analysis_results: vtResultsTopTwo } } }
    };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  const vtResultsMixed = {
    BitDefender: { category: 'malicious', engine_name: 'BitDefender', result: 'phishing' },
    alphaMountain: { category: 'suspicious', engine_name: 'alphaMountain.ai', result: 'suspicious' },
    CRDF: { category: 'malicious', engine_name: 'CRDF', result: 'malware' },
    CyRadar: { category: 'malicious', engine_name: 'CyRadar', result: 'malware' },
    Bkav: { category: 'malicious', engine_name: 'Bkav', result: 'weird' },
    harmless1: { category: 'harmless', engine_name: 'HarmlessCo', result: 'ok' }
  };
  await compare('VT：顶级 1 + 二级 3 + 小众 1 → caution；无害引擎不计', function (u) {
    return { status: 200, body: { data: { attributes: { last_analysis_stats: vtStats, last_analysis_results: vtResultsMixed } } } };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：只有小众引擎 → fp（可能是误报）', function (u) {
    if (u.indexOf('/api/v3/urls/') < 0) {
      return { status: 200, body: { data: { attributes: {
        last_analysis_stats: vtStats,
        last_analysis_results: { Bkav: { category: 'malicious', engine_name: 'Bkav', result: 'x' } }
      } } } };
    }
    return { status: 200, body: {} };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：只有未分级引擎 → fp（不在名单内）', function (u) {
    if (u.indexOf('/api/v3/urls/') < 0) {
      return { status: 200, body: { data: { attributes: {
        last_analysis_stats: vtStats,
        last_analysis_results: { NoName: { category: 'malicious', engine_name: 'NoName', result: 'x' } }
      } } } };
    }
    return { status: 200, body: {} };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：有标红但无 last_analysis_results → vtLevel/verdictText 为空串', function (u) {
    if (u.indexOf('/api/v3/urls/') < 0) {
      return { status: 200, body: { data: { attributes: { last_analysis_stats: vtStats } } } };
    }
    return { status: 200, body: {} };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  /* URL 端点更红：srcLabel 必须取「网址」而不是「域名」，且计数取 URL 端点 */
  await compare('VT：URL 端点标红优先于域名端点（src=网址）', function (u) {
    if (u.indexOf('/api/v3/urls/') >= 0) {
      return { status: 200, body: { data: { attributes: {
        last_analysis_stats: { malicious: 5, suspicious: 0, harmless: 3, undetected: 60, timeout: 0 },
        last_analysis_results: vtResultsTopTwo
      } } } };
    }
    return { status: 200, body: { data: { attributes: {
      last_analysis_stats: { malicious: 1, suspicious: 0, harmless: 10, undetected: 60, timeout: 0 }
    } } } };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：两端口都干净 → {malicious:false}', function () {
    return { status: 200, body: { data: { attributes: {
      last_analysis_stats: { malicious: 0, suspicious: 0, harmless: 10, undetected: 60, timeout: 0 }
    } } } };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：域名端点 500 且无标红 → http 错误', function (u) {
    if (u.indexOf('/api/v3/domains') >= 0) return { status: 500, ok: false };
    return { status: 200, body: {} };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：网络异常（Promise rejected）→ 不标红时按安全返回', function (u) {
    if (u.indexOf('virustotal.com') >= 0) return { throw: 'network down' };
    return { status: 200, body: {} };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); });

  await compare('VT：pageUrl 非 http(s) → 只查域名端点（不请求 urls 端点）', function () {
    return { status: 200, body: { data: { attributes: { last_analysis_stats: vtStats, last_analysis_results: vtResultsTopTwo } } } };
  }, async function (by, fetchFn) {
    const r = await by.virustotal.query(DOMAIN, 'KEY', 'ftp://x/y');
    return { r: r, urlCalls: fetchFn.calls.filter(function (c) { return c.url.indexOf('/api/v3/urls/') >= 0; }).length };
  });

  /* ---------------- URLhaus ---------------- */
  const uhActive = function (u) {
    if (u.indexOf('/v1/host') >= 0) {
      return { status: 200, body: {
        query_status: 'ok', urls_online: 2, url_count: 4, firstseen: '2026-10-01 08:00:00',
        urls: [
          { url_status: 'online', threat: 'malware_download', date_added: '2026-11-20 10:00:00' },
          { url_status: 'offline', threat: 'phishing', date_added: '2026-11-01 10:00:00' }
        ]
      } };
    }
    return { status: 200, body: { query_status: 'no_results' } };
  };
  await compare('URLhaus：主机在线记录 → active（含 facts 全文）', uhActive,
    async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); });

  await compare('URLhaus：只有历史（全离线）→ stale 降级', function (u) {
    if (u.indexOf('/v1/host') >= 0) {
      return { status: 200, body: {
        query_status: 'ok', url_count: 2, firstseen: '2025-01-02 03:04:05',
        urls: [
          { url_status: 'offline', threat: 'phishing', date_added: '2025-01-03 00:00:00' },
          { url_status: 'offline', threat: 'malware', date_added: '2025-02-03 00:00:00' }
        ]
      } };
    }
    return { status: 200, body: { query_status: 'no_results' } };
  }, async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); });

  await compare('URLhaus：主机无结果、URL 精确命中 online → onlineTotal=1', function (u) {
    if (u.indexOf('/v1/url') >= 0) {
      return { status: 200, body: { query_status: 'ok', url_status: 'online', threat: 'malware_download', date_added: '2026-12-01 00:00:00' } };
    }
    return { status: 200, body: { query_status: 'no_results' } };
  }, async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); });

  await compare('URLhaus：两端口都 no_results → {malicious:false}', function () {
    return { status: 200, body: { query_status: 'no_results' } };
  }, async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); });

  await compare('URLhaus：单条 json 抛错被跳过（url 端点坏、host 好）', function (u) {
    if (u.indexOf('/v1/url') >= 0) return { status: 200, jsonThrows: true };
    return { status: 200, body: { query_status: 'ok', urls_online: 1, url_count: 1,
      urls: [{ url_status: 'online', threat: 'c2', date_added: '2026-11-11 11:11:11' }] } };
  }, async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); });

  await compare('URLhaus：urls_online 汇总大于明细 → 采用汇总', function (u) {
    if (u.indexOf('/v1/host') >= 0) {
      return { status: 200, body: {
        query_status: 'ok', urls_online: 5, url_count: 9,
        urls: [{ url_status: 'online', threat: 'malware', date_added: '2026-11-01 00:00:00' }]
      } };
    }
    return { status: 200, body: { query_status: 'no_results' } };
  }, async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); });

  /* ---------------- NetAPI ---------------- */
  const naNow = function () {
    return { status: 200, body: {
      listed_now: true, listed_ever: true,
      first_seen: '2026-10-01', last_seen: '2026-11-20',
      block_reason: 'phishing', matched_value: 'evil.test'
    } };
  };
  await compare('NetAPI：listed_now → active（来源标签/匹配值/说明全量）', naNow,
    async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：仅历史且 3 个月前 → stale 提示', function () {
    return { status: 200, body: {
      listed_now: false, listed_ever: true,
      first_seen: '2026-01-01', last_seen: '2026-08-15', block_reason: 'compromised'
    } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：仅历史但超过 1 年 → 不提示（{malicious:false}）', function () {
    return { status: 200, body: {
      listed_now: false, listed_ever: true, first_seen: '2023-01-01', last_seen: '2023-02-01'
    } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：429 → ratelimit 错误', function () {
    return { status: 429, ok: false };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：HTTP 500 → http 错误', function () {
    return { status: 500, ok: false };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：响应体带 error → api 错误（用上游 message）', function () {
    return { status: 200, body: { error: { message: 'quota exceeded' } } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：json 解析失败 → json 错误', function () {
    return { status: 200, jsonThrows: true };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：网络异常 → network 错误（带 message）', function () {
    return { throw: 'ECONNRESET' };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：listed 都为 false → {malicious:false}', function () {
    return { status: 200, body: { listed_now: false, listed_ever: false } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：匹配值与大写域名相同 → 不出「匹配值」行', function () {
    return { status: 200, body: { listed_now: true, last_seen: '2026-11-20', matched_value: 'EVIL.TEST' } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  await compare('NetAPI：未收录的 block_reason 原样显示（两侧一致）', function () {
    return { status: 200, body: { listed_now: true, last_seen: '2026-11-20', block_reason: 'brand_new_type' } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); });

  /* ---------------- Google Safe Browsing ---------------- */
  await compare('GSB：无 Key → no_key', noop,
    async function (by) { return by.googlesafebrowsing.query(DOMAIN, '', PAGE); });

  await compare('GSB：400 → auth（长文案提示检查控制台）', function () {
    return { status: 400, ok: false };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); });

  await compare('GSB：403 → auth（配额耗尽）', function () {
    return { status: 403, ok: false };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); });

  await compare('GSB：500 → http 错误', function () {
    return { status: 500, ok: false };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); });

  await compare('GSB：多类型命中 → soft 判定 + 类型去重拼接', function () {
    return { status: 200, body: { matches: [
      { threatType: 'MALWARE' }, { threatType: 'SOCIAL_ENGINEERING' }, { threatType: 'MALWARE' }
    ] } };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); });

  await compare('GSB：matches 为空 → {malicious:false}', function () {
    return { status: 200, body: { matches: [] } };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); });

  await compare('GSB：未知 threatType 原样显示（不吞掉）', function () {
    return { status: 200, body: { matches: [{ threatType: 'SOME_NEW_TYPE' }] } };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); });

  await compare('GSB：无 pageUrl 时回退 http://domain/（请求体一致）', function () {
    return { status: 200, body: { matches: [] } };
  }, async function (by, fetchFn) {
    const r = await by.googlesafebrowsing.query(DOMAIN, 'KEY', '');
    return { r: r, body: JSON.parse(fetchFn.calls[0].opt.body).threatInfo.threatEntries[0].url };
  });

  /* ---------------- 英文路径（文案是主要产出） ---------------- */
  await compare('EN：VT 顶级 2 个的结论句与明细全英文', function () {
    return { status: 200, body: { data: { attributes: { last_analysis_stats: vtStats, last_analysis_results: vtResultsTopTwo } } } };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); }, 'en');

  await compare('EN：VT 顶级 1 + 二级 3（caution）的分号拼接', function () {
    return { status: 200, body: { data: { attributes: { last_analysis_stats: vtStats, last_analysis_results: vtResultsMixed } } } };
  }, async function (by) { return by.virustotal.query(DOMAIN, 'KEY', PAGE); }, 'en');

  await compare('EN：URLhaus stale 文案（历史记录口径）', function (u) {
    if (u.indexOf('/v1/host') >= 0) {
      return { status: 200, body: { query_status: 'ok', url_count: 1, urls: [
        { url_status: 'offline', threat: 'phishing', date_added: '2025-05-05 00:00:00' }
      ] } };
    }
    return { status: 200, body: { query_status: 'no_results' } };
  }, async function (by) { return by.urlhaus.query(DOMAIN, '', PAGE); }, 'en');

  await compare('EN：NetAPI 未标注 block_reason 时不出现来源标签行', function () {
    return { status: 200, body: { listed_now: true, last_seen: '2026-11-20' } };
  }, async function (by) { return by.netapi.query(DOMAIN, '', PAGE); }, 'en');

  await compare('EN：GSB 未命中类型显示 unknown', function () {
    return { status: 200, body: { matches: [{ threatType: 'SOME_NEW_TYPE' }] } };
  }, async function (by) { return by.googlesafebrowsing.query(DOMAIN, 'KEY', PAGE); }, 'en');

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', e && e.stack || e);
  process.exit(1);
});
