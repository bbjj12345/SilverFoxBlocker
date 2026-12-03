/*
 * src/app/intel/sources/adblock.js —— 社区 AdBlock 风险名单（第 5.5 步）
 *
 * 一个工厂、两个实例（badware / dsam）。它们共用同一套解析与布隆参数，
 * 差异只是「抓哪个文件、存哪个键」——这才是参数，不是逻辑，所以用工厂是对的。
 * （对比 OpenPhish / PhishDestroy：那两者连落盘形态和超时都不同，刻意没有合并。）
 *
 * 数据源都是 AdBlock Plus 语法（.txt），文件里混着四类东西：
 *   ① 整站域名规则  ||example.com^          ← 只有这类能用
 *   ② 路径规则      ||example.com/xxx/$doc  ← 只对某个路径生效，整站收录会误报（如 apps.apple.com）
 *   ③ 正则 / 元素隐藏 / 例外(@@) / TLD 规则（||top^，等于封整个顶级域）
 *   ④ 头部注释、IP、端口等
 * 我们只做「命中即提示」，既不隐藏元素也不按路径拦截，所以**只提取 ①**。
 *
 * 注意（与 HaGeZi 的真实差异，迁移时特意没有合并）：本源的扫描器遇到 `/` 直接
 * 丢弃整行（路径规则），而 HaGeZi 的扫描器在 `/` 处截断取主机名。两者行为不同，
 * 各自保留，避免「统一」变成静默改判。
 */
import { hashInto, bloomSetAt, bloomTestAt } from '../../../domain/intel/bloom.js';
import { domainHitWith } from '../../../domain/intel/domain-hit.js';

export const ADBLOCK_LISTS = {
  badware: {
    id: 'badware',
    name: 'uBlock Origin - Badware risks',
    idbKey: 'adlist-ubadware',
    metaKey: 'sfUBlockBadwareMeta',
    expectBytes: 273771,
    // 直链优先，镜像兜底（raw 被墙时走 jsDelivr，再不行走文件反代）
    sources: [
      'https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt',
      'https://cdn.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main/filters/badware.txt',
      'https://fastly.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main/filters/badware.txt',
      'https://gh-proxy.com/https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt'
    ]
  },
  dsam: {
    id: 'dsam',
    name: "Dandelion Sprout's Anti-Malware List",
    idbKey: 'adlist-dsam',
    metaKey: 'sfDandelionAntiMalwareMeta',
    expectBytes: 445662,
    sources: [
      "https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
      // 用户给的「镜像」是 github.com/.../blob/... 网页地址，返回的是 HTML 而不是名单，
      // 直接解析会把整页 HTML 当名单 → 这里改用等价的可直接读取镜像（jsDelivr CDN）。
      "https://cdn.jsdelivr.net/gh/DandelionSprout/adfilt@master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
      "https://fastly.jsdelivr.net/gh/DandelionSprout/adfilt@master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
      "https://gh-proxy.com/https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Dandelion%20Sprout's%20Anti-Malware%20List.txt"
    ]
  }
};

const ADL_BITS_PER_ENTRY = 16;
const ADL_K = 11;

/**
 * 单趟扫描：只挑出「整站域名规则」的主机名区间，命中时回调 sink(start,end)
 * 返回收录条数；sink 为空时即「只统计不置位」（用于先数出 n 再分配位图）
 */
function scanSiteHosts(src, sink) {
  const len = src.length;
  let scanCount = 0, start = 0;
  for (let i = 0; i <= len; i++) {
    if (i !== len && src.charCodeAt(i) !== 10) continue;
    const s0 = start; start = i + 1;
    let p = s0;
    while (p < i && (src.charCodeAt(p) === 32 || src.charCodeAt(p) === 9 || src.charCodeAt(p) === 13)) p++;
    if (p >= i) continue;
    if (src.charCodeAt(p) !== 124 || src.charCodeAt(p + 1) !== 124) continue;   // 必须 '||'
    p += 2;
    let e = p, lastDot = -1, bad = false, stop = 0;
    for (; e < i; e++) {
      const c = src.charCodeAt(e);
      if (c === 94 /* ^ */ || c === 36 /* $ */ || c === 47 /* / */ || c === 124 /* | */) { stop = c; break; }
      if (c === 46 /* . */) lastDot = e;
      else if ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 45) { /* ok */ }
      else { bad = true; break; }                 // * ~ _ : ? 等一律丢弃
    }
    if (bad || lastDot < 0) continue;             // 无点 → TLD 级规则（||top^），丢弃
    if (stop === 47) continue;                    // 路径规则 → 丢弃（避免整站误报）
    let end = e;
    if (src.charCodeAt(end - 1) === 46) end--;    // 结尾多余的点
    if (end - p < 4) continue;
    if (end - lastDot - 1 < 2) continue;          // TLD 至少两位
    if (sink) sink(p, end);
    scanCount++;
  }
  return scanCount;
}

export function createAdBlockList(env, cfg) {
  const e = env;
  // 每份名单一份运行状态（位图 + meta + 单飞锁）
  let bits = null, m = 0, count = 0, meta = null, updating = false, loadTried = false;
  const H = { h1: 0, h2: 0 };

  function bloomTestRange(s, start, end) {
    if (!bits || !m) return false;
    hashInto(H, s, start, end);
    return bloomTestAt(bits, m, ADL_K, H.h1, H.h2);
  }

  // 域名是否命中：精确 + 逐级回溯父域（与 TIF / OpenPhish 的连坐口径一致）
  function hit(host) {
    if (!bits || !m) return false;
    return domainHitWith(host, function (d) { return bloomTestRange(d, 0, d.length); });
  }

  // 构建：先数条数分配位图，再扫一遍置位（两份名单都只有几百 KB，无需分段让出主线程）
  async function buildBloom(text) {
    const src = String(text);
    const n = scanSiteHosts(src, null) || 1;
    const mBits = Math.max(64, Math.ceil(n * ADL_BITS_PER_ENTRY / 8) * 8);
    const outBits = new Uint8Array(mBits >>> 3);
    let hitCount = 0;
    scanSiteHosts(src, function (p, end) {
      hashInto(H, src, p, end);
      bloomSetAt(outBits, mBits, ADL_K, H.h1, H.h2);
      hitCount++;
    });
    await new Promise(function (r) { e.setTimeout(r, 0); });   // 让出一次事件循环，SW 保持响应
    return { bits: outBits, m: mBits, count: hitCount };
  }

  async function load(force) {
    if (bits && !force) return true;
    if (loadTried && !force) return false;
    loadTried = true;
    try {
      const rec = await e.idb.get(cfg.idbKey);
      if (rec && rec.bits && rec.m) {
        bits = new Uint8Array(rec.bits);
        m = rec.m;
        count = rec.count || 0;
        return true;
      }
    } catch (err) {}
    return false;
  }

  function notifyProgress(received, total, stage) {
    e.broadcast({ type: 'sf-adlist-progress', id: cfg.id, received: received, total: total, stage: stage || 'download' });
  }

  async function fetchFeed() {
    const failures = [];
    const startedAt = e.now();
    for (let si = 0; si < cfg.sources.length; si++) {
      const src = cfg.sources[si];
      if (e.now() - startedAt > 180000) { failures.push(e.t('已超过本次更新时限（3 分钟）', 'Update time limit exceeded (3 minutes)')); break; }
      try {
        const ctrl = new e.AbortController();
        const to = e.setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, 60000);
        let res;
        try {
          res = await e.fetch(src, { method: 'GET', cache: 'no-store', signal: ctrl.signal, redirect: 'follow' });
        } finally { e.clearTimeout(to); }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        notifyProgress(0, 0);
        const text = await res.text();
        // 兜底：镜像若返回网页（HTML）而不是名单，这里会一个字都解析不出来
        const built = await buildBloom(text);
        if (!built.count) throw new Error(e.t('内容非名单（未解析到 ||domain^ 规则）', 'Not a domain list (no ||domain^ rules found)'));
        await e.idb.put(cfg.idbKey, { bits: built.bits.buffer, m: built.m, count: built.count, updated: e.now(), source: src });
        bits = built.bits; m = built.m; count = built.count;
        const mt = { updated: e.now(), count: built.count, bytes: text.length, error: '', source: src };
        meta = mt;
        await new Promise(function (r) { e.storage.local.set({ [cfg.metaKey]: mt }, r); });
        notifyProgress(text.length, text.length, 'done');
        return { ok: true, count: built.count, source: src, bytes: text.length, ms: e.now() - startedAt };
      } catch (err) {
        const h = (function () { try { return new URL(src).host; } catch (_) { return src; } })();
        failures.push(h + ': ' + ((err && err.message) || String(err)));
      }
    }
    const brief = failures.map(function (s) {
      return s.replace('Failed to fetch', e.t('网络不可达', 'Network unreachable'));
    }).join(e.t('；', '; '));
    const errMsg = brief || e.t('所有更新源均失败', 'All update sources failed');
    try {
      const prev = (meta && meta.updated) || 0;      // 失败保留旧位图，不推进 updated
      meta = { updated: prev, count: count, error: errMsg, lastAttempt: e.now() };
      await new Promise(function (r) { e.storage.local.set({ [cfg.metaKey]: meta }, r); });
    } catch (_) {}
    return { ok: false, error: errMsg, attempts: failures.length };
  }

  async function update(force) {
    if (updating) return { ok: false, skipped: true, busy: true };
    const manual = force === true;   // 手动「立即更新」：跳过下面所有护栏
    const s = await e.getSettings();
    if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: 'master-off' };
    const cfgUser = (s && s[cfg.id]) || {};
    if (!manual && !cfgUser.enabled) return { ok: false, skipped: true, reason: 'list-off' };
    if (!meta) {
      try {
        meta = await new Promise(function (r) {
          e.storage.local.get({ [cfg.metaKey]: { updated: 0 } }, function (o) { r(o[cfg.metaKey] || { updated: 0 }); });
        });
      } catch (err) { meta = { updated: 0 }; }
    }
    const last = (meta && meta.updated) || 0;
    const lastTry = (meta && meta.lastAttempt) || 0;
    if (!manual) {
      if ((e.now() - last) < 24 * 3600 * 1000) return { ok: true, skipped: true, count: count };
      if (lastTry && (e.now() - lastTry) < 30 * 60 * 1000) return { ok: false, skipped: true, reason: 'retry-cooling' };
    }
    updating = true;
    try {
      const r = await fetchFeed();
      if (manual && r && typeof r === 'object') r.manual = true;
      return r;
    } finally {
      updating = false;
    }
  }

  async function stat() {
    if (!meta) {
      try {
        meta = await new Promise(function (res) {
          e.storage.local.get({ [cfg.metaKey]: { updated: 0 } }, function (o) { res(o[cfg.metaKey] || { updated: 0 }); });
        });
      } catch (err) {}
    }
    return { count: count, updated: (meta && meta.updated) || 0 };
  }

  function release() {
    bits = null; m = 0; count = 0; meta = null; loadTried = false;
  }

  function notify(r) {
    e.broadcast({ type: 'sf-adlist-updated', id: cfg.id, result: (r || { ok: true }) });
  }

  return {
    id: cfg.id,
    kind: 'adblock',
    settingsKey: cfg.id,
    notifyType: 'sf-adlist-updated',
    load: load, update: update, hit: hit, stat: stat, release: release, notify: notify
  };
}
