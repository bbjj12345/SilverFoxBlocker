/*
 * src/app/rescue/index.js —— 「急救工具直链」的抓取与下载编排（5.20）
 *
 * 三个工具，三条完全不同的获取路径：
 *   360 急救箱   —— 抓两个官方页面，从 HTML 里抠候选直链（路径正则 + bu-data 解包），
 *                  去重合并来源，64 位里挑构建号最大的；
 *   火绒专杀     —— 没有列表接口，只有「某版本文件是否存在」这一个信号，
 *                  用 seed + 倍增/二分找最大存在版本（算法在 domain/rescue/hrkill.js）；
 *   MSS          —— 微软只给一个「下载页」，页面上是 32/64 位两条 fwlink，
 *                  抓页面取出 64 位那条的 href（解析在 domain/rescue/msert.js）。
 *
 * 为什么放在后台：options 页面受 CORS 与 CSP 限制拿不到这些页面；后台有 host_permissions。
 *
 * 端口注入（零 import 宿主）：fetch / downloads / runtime / setTimeout / clearTimeout /
 *   AbortController / atob / TextDecoder / ua。domain 侧只提供纯解析。
 */
import {
  normalize360Url, parse360Name, pathRe, decode360Budata, budataRe,
  findHighestVersion, hrkillFileName, hrkillUrl, parseHrkillVersion,
  parseMsertUrl, MSERT_PAGE
} from '../../domain/rescue/index.js';

/** 360 官方下载页（两个源，任一可用即可） */
export const SF_360_SOURCES = [
  { name: '官网', url: 'https://weishi.360.cn/jijiuxiang/index.html' },
  { name: '软件宝库', url: 'https://baoku.360.cn/aqsd/221.html' }
];

/** 火绒的五个下载服务器：不确定哪个更新，并行探，取第一个存在的 */
export const SF_HRKILL_SERVERS = ['down3', 'down7', 'update', 'down2', 'down-tencent'];

const HTML_TIMEOUT_MS = 15000;
const PROBE_TIMEOUT_MS = 6000;

/**
 * @param {{
 *   fetch: Function, downloads: { download: Function }, runtime: { lastError: any },
 *   setTimeout: Function, clearTimeout: Function, AbortController: Function,
 *   atob: Function, TextDecoder: Function, ua: string
 * }} env
 */
export function createRescue(env) {
  const doFetch = env.fetch;
  const downloads = env.downloads;
  const runtime = env.runtime;
  const schedule = env.setTimeout;
  const unschedule = env.clearTimeout;
  const AbortCtl = env.AbortController;
  const atobFn = env.atob;
  const TextDecoderCtor = env.TextDecoder;
  const UA = env.ua;

  /** 带超时的 GET，返回解码后的 HTML（UTF-8 失败时退 GBK）；任何异常返回空串 */
  async function fetchHtml(url) {
    try {
      const ctrl = new AbortCtl();
      const t = schedule(function () { ctrl.abort(); }, HTML_TIMEOUT_MS);
      const resp = await doFetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
      unschedule(t);
      const bytes = new Uint8Array(await resp.arrayBuffer());
      let text = '';
      try { text = new TextDecoderCtor('utf-8').decode(bytes); } catch (e) {}
      if (!text) return '';
      /* 出现替换字符且高位字节落在 latin-1 区间 → 大概率是 GBK 页面（360 的老页就是这样） */
      if (/\uFFFD/.test(text) && /[\u0080-\u00ff]/.test(text)) {
        try { text = new TextDecoderCtor('gbk').decode(bytes); } catch (e2) {}
      }
      return text;
    } catch (e) { return ''; }
  }

  /** 从一页 HTML 里抠候选（路径正则 + bu-data），bits 在这里翻成显示用词 */
  function extractCandidates(sourceName, html) {
    const out = [];
    if (!html) return out;
    const bitsText = function (x) { return x === 0 ? '32位' : (x === 64 ? '64位' : '未知'); };

    const rePath = pathRe();
    let m;
    while ((m = rePath.exec(html))) {
      const prefix = m[1] || '';
      const fname = m[2];
      if (!prefix) continue;
      const url = normalize360Url(prefix + fname);
      const p = parse360Name(fname);
      if (!p) continue;
      out.push({ source: sourceName, url: url, x: p.bits, yyyy: p.build, name: fname, bits: bitsText(p.bits) });
    }

    const reBu = budataRe();
    while ((m = reBu.exec(html))) {
      const url = decode360Budata(m[1], atobFn, TextDecoderCtor);
      if (!url) continue;
      const fm = /\/([^/]+\.zip)$/i.exec(url);
      if (!fm) continue;
      const p = parse360Name(fm[1]);
      if (!p) continue;
      out.push({ source: sourceName, url: url, x: p.bits, yyyy: p.build, name: fm[1], bits: bitsText(p.bits) });
    }
    return out;
  }

  /** 抓两个源 → 按 URL 去重（合并来源）→ 64 位里挑 build 最大 */
  async function fetch360() {
    const all = [];
    for (let i = 0; i < SF_360_SOURCES.length; i++) {
      const src = SF_360_SOURCES[i];
      const html = await fetchHtml(src.url);
      const cands = extractCandidates(src.name, html);
      for (let j = 0; j < cands.length; j++) all.push(cands[j]);
    }
    const uniq = {};
    for (let i = 0; i < all.length; i++) {
      const c = all[i];
      const k = c.url.toLowerCase();
      if (!uniq[k]) { uniq[k] = c; uniq[k].sources = [c.source]; }
      else if (uniq[k].sources.indexOf(c.source) < 0) uniq[k].sources.push(c.source);
    }
    const list = [];
    for (const key in uniq) { if (Object.prototype.hasOwnProperty.call(uniq, key)) list.push(uniq[key]); }
    const c64 = list.filter(function (c) { return c.x === 64; }).sort(function (a, b) { return b.yyyy - a.yyyy; });
    if (c64.length) {
      const best = c64[0];
      return { ok: true, url: best.url, filename: best.name, fallback: false };
    }
    return { ok: false, reason: 'no_candidate' };
  }

  /**
   * 某版本在某个服务器上是否存在：先 HEAD（省流量），404 明确不存在；
   * 其它状态（405/403/超时）再用 Range GET 探 1 字节 —— 有的 CDN 不支持 HEAD。
   * @returns {Promise<string|null>} 存在的服务器名
   */
  async function versionExists(v) {
    const checks = SF_HRKILL_SERVERS.map(function (server) {
      const url = hrkillUrl(server, v);
      return (async function () {
        try {
          const ctrl = new AbortCtl();
          const t = schedule(function () { ctrl.abort(); }, PROBE_TIMEOUT_MS);
          const resp = await doFetch(url, { method: 'HEAD', signal: ctrl.signal });
          unschedule(t);
          if (resp.status === 200) return server;
          if (resp.status === 404) return null;
          const ctrl2 = new AbortCtl();
          const t2 = schedule(function () { ctrl2.abort(); }, PROBE_TIMEOUT_MS);
          const r2 = await doFetch(url, { method: 'GET', headers: { 'Range': 'bytes=0-0' }, signal: ctrl2.signal });
          unschedule(t2);
          if (r2.status === 200 || r2.status === 206) return server;
          return null;
        } catch (e) { return null; }
      })();
    });
    const results = await Promise.all(checks);
    for (let i = 0; i < results.length; i++) if (results[i]) return results[i];
    return null;
  }

  async function fetchHrkill(seedVersion) {
    const r = await findHighestVersion(seedVersion, versionExists);
    if (!r.ok) return { ok: false, reason: r.reason };
    return {
      ok: true,
      url: hrkillUrl(r.server, r.version),
      filename: hrkillFileName(r.version),
      fallback: false
    };
  }

  /**
   * 把 fwlink 跟到底，拿到 definitionupdates 上的真实地址（带 packageVersion 与 arch）。
   * 为什么不用「直接下载 fwlink」：那一次 302 在部分网络（代理 / 下载器接管）下会「点了没反应」，
   * 浏览器和 IDM 都不动，而 UI 只能看到一条「已开始下载」。这里自己跟一次，UI 拿到的是直链。
   * 只读响应头：拿到 resp.url 立刻 abort，绝不把 200MB 的 exe 读进内存。
   * @param {string} url fwlink 地址
   * @returns {Promise<string>} 直链；不是 definitionupdates 的地址 / 失败时返回空串
   */
  async function resolveFwlink(url) {
    if (!url) return '';
    const ok = function (u) {
      return typeof u === 'string' && /^https:\/\/definitionupdates\.microsoft\.com\//i.test(u) ? u : '';
    };
    /* ① HEAD：最省流量，多数 302 链都支持 */
    try {
      const ctrl = new AbortCtl();
      const t = schedule(function () { ctrl.abort(); }, PROBE_TIMEOUT_MS);
      const resp = await doFetch(url, { method: 'HEAD', redirect: 'follow', signal: ctrl.signal });
      unschedule(t);
      const hit = ok(resp && resp.url);
      if (hit) return hit;
    } catch (e) {}
    /* ② GET + 立刻中止：HEAD 被 CDN 拒（405）时兜底，仍然只读头 */
    try {
      const ctrl2 = new AbortCtl();
      const t2 = schedule(function () { ctrl2.abort(); }, PROBE_TIMEOUT_MS);
      const resp2 = await doFetch(url, { redirect: 'follow', signal: ctrl2.signal });
      const hit2 = ok(resp2 && resp2.url);
      try { ctrl2.abort(); } catch (e3) {}
      unschedule(t2);
      return hit2;
    } catch (e2) { return ''; }
  }

  /** msert 的 32 位地址：同版本换 arch，其余部分逐字照抄 */
  function msertX86(url) {
    return String(url || '').replace('arch=amd64', 'arch=x86');
  }

  /**
   * Microsoft Safety Scanner：抓下载页 → 取「64 位」锚点 → 把 fwlink 跟到 CDN 直链。
   * 拿不到直链时用调用方传来的备用直链（同样是 definitionupdates 上的固定文件地址），
   * 绝不把 fwlink 交给浏览器下载（那是「点了没反应」的根源）。
   */
  async function fetchMsert(fallbackDirect) {
    const html = await fetchHtml(MSERT_PAGE);
    const fwlink = parseMsertUrl(html);
    const direct = await resolveFwlink(fwlink);
    const url = direct || String(fallbackDirect || '');
    if (!url) return { ok: false, reason: 'no_candidate' };
    return { ok: true, url: url, url32: msertX86(url), filename: 'msert.exe', fallback: !direct };
  }

  /** 让下载真的开始；失败时把原因写回返回值（UI 会显示「已开始下载」，所以必须如实） */
  function startDownload(url, filename) {
    return new Promise(function (resolve) {
      try {
        downloads.download({ url: url, filename: filename, conflictAction: 'uniquify' }, function () {
          const err = runtime && runtime.lastError;
          resolve(err ? (err.message || 'download_failed') : null);
        });
      } catch (e) { resolve((e && e.message) || 'download_failed'); }
    });
  }

  /** 备用直链的文件名：hrkill 必须保持版本号命名，360 用 URL 末段 */
  function fallbackName(tool, fallbackUrl) {
    if (tool === 'hrkill') {
      return hrkillFileName(parseHrkillVersion(fallbackUrl) || 172);
    }
    /* MSS 的备用地是 definitionupdates 的直链（末段是 "msert.exe?packageType=…"），文件名固定 */
    if (tool === 'msert') return 'msert.exe';
    return fallbackUrl.split('/').pop() || '360系统急救箱.zip';
  }

  /** 回包补一条 32 位地址（只有 msert 需要；UI 用它显示「32 位直链」那一行） */
  function withAlt(tool, res) {
    if (tool === 'msert' && res && res.url && !res.url32) res.url32 = msertX86(res.url);
    return res;
  }

  /**
   * 消息入口（SF_FETCH_RESCUE）。
   * @returns {Promise<{ok:boolean, url?:string, filename?:string, fallback?:boolean,
   *   reason?:string, error?:string, downloadError?:string}>}
   */
  async function handle(msg) {
    const tool = msg && msg.tool;
    const fallbackUrl = (msg && msg.fallbackUrl) || '';
    try {
      let res;
      if (tool === '360') {
        res = await fetch360();
      } else if (tool === 'hrkill') {
        const seed = parseHrkillVersion(fallbackUrl) || 200;
        res = await fetchHrkill(seed);
      } else if (tool === 'msert') {
        res = await fetchMsert(fallbackUrl);
      } else {
        return { ok: false, error: 'unknown_tool' };
      }
      if (res.ok) {
        const err = await startDownload(res.url, res.filename);
        if (err) res.downloadError = err;
        return withAlt(tool, res);
      }
      if (fallbackUrl) {
        const fname = fallbackName(tool, fallbackUrl);
        try { await startDownload(fallbackUrl, fname); } catch (e) {}
        return withAlt(tool, { ok: true, url: fallbackUrl, filename: fname, fallback: true, reason: res.reason || 'fetch_failed' });
      }
      return { ok: false, error: (res.reason) || 'fetch_failed' };
    } catch (e) {
      if (fallbackUrl) {
        const fname = tool === 'msert' ? 'msert.exe' : (fallbackUrl.split('/').pop() || 'rescue.bin');
        try { await startDownload(fallbackUrl, fname); } catch (e2) {}
        return withAlt(tool, { ok: true, url: fallbackUrl, filename: fname, fallback: true, reason: 'exception' });
      }
      return { ok: false, error: (e && e.message) || 'exception' };
    }
  }

  return {
    handle: handle,
    // 以下四个只给测试用：差分要逐字段比对中间产物，而不是只看最终回包
    _extractCandidates: extractCandidates,
    _fetch360: fetch360,
    _fetchHrkill: fetchHrkill,
    _fetchMsert: fetchMsert,
    _resolveFwlink: resolveFwlink,
    _msertX86: msertX86,
    _versionExists: versionExists
  };
}
