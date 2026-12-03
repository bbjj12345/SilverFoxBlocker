/*
 * src/app/intel/sources/hagezi.js —— HaGeZi's TIF 本地威胁情报名单（第 5.5 步）
 *
 * 这是四个源里最重的一个：原文约 300 行，包含
 *   · 36MB 文本的流式下载 + 进度广播（res.body.getReader）
 *   · 单趟解析 → 直接置位（不排序、不建明文数组）
 *   · 布隆位图存 IndexedDB（ArrayBuffer 直存，不经过 JSON / base64）
 *   · 单飞锁 + 失败后 30 分钟冷却 + full/medium 两个版本
 *
 * 搬迁原则：判定与调度规则一字不改，只把宿主换端口
 *   indexedDB → env.idb（src/platform/idb.js）
 *   fetch / AbortController / 定时器 / TextDecoder / Date.now / getSettings / broadcast / t
 * 纯计算（哈希、置位、查询）已在 src/domain/intel/bloom.js，这里不再自带模块级哈希状态。
 */
import { hashInto, bloomSetAt, bloomTestAt } from '../../../domain/intel/bloom.js';
import { domainHitWith } from '../../../domain/intel/domain-hit.js';

// 名单版本：full = tif.txt（181 万条 / 约 36MB）；medium = tif.medium.txt（31.8 万条 / 约 6.6MB，下载更快、误报更少）
export function hgFeedSources(variant) {
  const file = (variant === 'medium') ? 'tif.medium.txt' : 'tif.txt';
  return [
    'https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/' + file,
    'https://raw.githubusercontent.com/hagezi/dns-blocklists/main/adblock/' + file,
    'https://fastly.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/' + file,
    'https://gcore.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/' + file,
    'https://testingcf.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/' + file,
    'https://gh-proxy.com/https://raw.githubusercontent.com/hagezi/dns-blocklists/main/adblock/' + file
  ];
}

// 名单体积参考值（解压后的字节数）。CDN 通常以 gzip/br 传输，此时 content-length 是
// **压缩后**的大小（36MB 的 tif.txt 压缩后约 8.3MB）。若直接拿它当进度分母，就会出现
// 「20.0MB / 8.3MB（241%）」这种荒谬显示 —— 压缩传输时一律改用这里的参考值估算。
const HG_EXPECTED_BYTES = { full: 37649904, medium: 6934911 };
const HG_META_KEY = 'sfHaGeZiTifMeta';          // 只存「小字段」meta，供设置页展示
const HG_LEGACY_KEYS = ['sfHaGeZiTifHashes'];   // 旧版 18.5MB base64 键，升级时清理
const HG_IDB_KEY = 'hagezi-tif';
const HG_BITS_PER_ENTRY = 22;                   // m/n
const HG_K = 15;                                // 哈希个数 → 误判率 ≈ 2.5e-5

export function createHaGeZi(env) {
  const e = env;
  let bits = null;        // Uint8Array 位图（约 5MB 常驻）
  let m = 0;              // 位图总位数
  let count = 0;          // 名单条数
  let meta = null;        // { updated, count, error, source, lastAttempt }
  let updating = false;   // 单飞锁：同一时刻只跑一个更新任务
  let loadTried = false;  // 本次 SW 生命周期内是否已尝试过读取（没有名单时不必每个页面都重试）
  const H = { h1: 0, h2: 0 };   // 哈希出参（零分配，替代原来的模块级 _hgH1/_hgH2）

  // ---------- 哈希 / 查询 ----------
  function bloomTestRange(s, start, end) {
    if (!bits || !m) return false;
    hashInto(H, s, start, end);
    return bloomTestAt(bits, m, HG_K, H.h1, H.h2);
  }

  // 域名是否命中：精确 + 逐级回溯父域（与 OpenPhish / PhishDestroy 的连坐口径一致）
  function hit(host) {
    if (!bits || !m) return false;
    return domainHitWith(host, function (d) { return bloomTestRange(d, 0, d.length); });
  }

  // ---------- 构建：单趟扫描 AdBlock 规则 → 直接置位（分段让出主线程，避免 SW 被判定无响应） ----------
  async function buildFilter(text) {
    const src = String(text);
    const len = src.length;

    // 规模：优先用头部 "! Number of entries: 1814363"，否则按 200 万估
    let expect = 0;
    const head = src.slice(0, Math.min(len, 4096));
    const mm = head.match(/Number of entries:\s*([\d,]+)/i);
    if (mm) expect = parseInt(mm[1].replace(/,/g, ''), 10) || 0;
    const n = expect > 0 ? expect : 2000000;
    const mBits = Math.ceil(n * HG_BITS_PER_ENTRY / 8) * 8;
    const outBits = new Uint8Array(mBits >>> 3);

    let hitCount = 0;
    let start = 0;
    let lastYield = 0;

    for (let i = 0; i <= len; i++) {
      if (i !== len && src.charCodeAt(i) !== 10) continue;
      const s0 = start; start = i + 1;
      if (i - lastYield > 4000000) {                 // 每约 4MB 让出一次事件循环
        lastYield = i;
        await new Promise(function (r) { e.setTimeout(r, 0); });
      }
      let p = s0;
      // 行首空白
      while (p < i && (src.charCodeAt(p) === 32 || src.charCodeAt(p) === 9 || src.charCodeAt(p) === 13)) p++;
      if (p >= i) continue;
      const c0 = src.charCodeAt(p);
      if (c0 === 33 /* ! */ || c0 === 35 /* # */ || c0 === 91 /* [ */ || c0 === 47 /* / */ || c0 === 64 /* @ */) continue;
      if (c0 !== 124 /* | */ || src.charCodeAt(p + 1) !== 124) continue;   // 只接受 ||domain^ 形态
      p += 2;
      // 扫描到 ^ / $ / / / | 为止，并顺带校验字符集
      let stop = p, dot = -1, bad = false, lastDot = -1;
      for (; stop < i; stop++) {
        const c = src.charCodeAt(stop);
        if (c === 94 /* ^ */ || c === 36 /* $ */ || c === 47 /* / */ || c === 124 /* | */) break;
        if (c === 46 /* . */) { dot = stop; lastDot = stop; }
        else if ((c >= 97 && c <= 122) || (c >= 65 && c <= 90) || (c >= 48 && c <= 57) || c === 45 /* - */) { /* ok */ }
        else { bad = true; break; }                  // * ~ _ 等异常字符直接丢弃
      }
      if (bad || dot < 0) continue;
      let end = stop;
      if (src.charCodeAt(end - 1) === 46) end--;     // 结尾多余的点
      if (end - p < 4) continue;
      // 顶级域至少 2 个字符（lastDot 之后）
      if (end - lastDot - 1 < 2) continue;
      hashInto(H, src, p, end);
      bloomSetAt(outBits, mBits, HG_K, H.h1, H.h2);
      hitCount++;
    }
    return { bits: outBits, m: mBits, count: hitCount };
  }

  // ---------- 读写 ----------
  async function load(force) {
    if (bits && !force) return true;
    if (loadTried && !force) return false;
    loadTried = true;
    try {
      const rec = await e.idb.get(HG_IDB_KEY);
      if (rec && rec.bits && rec.m) {
        bits = new Uint8Array(rec.bits);
        m = rec.m;
        count = rec.count || 0;
        return true;
      }
    } catch (err) {}
    // 没有新格式记录：清掉旧版 18.5MB 的 base64 键（释放配额与磁盘），并把 meta 复位
    if (!bits) {
      try {
        await new Promise(function (r) { e.storage.local.remove(HG_LEGACY_KEYS, r); });
        const cur = await new Promise(function (r) { e.storage.local.get({ [HG_META_KEY]: null }, r); });
        const mt = cur[HG_META_KEY];
        if (mt && mt.updated && !(mt.error && mt.lastAttempt)) {
          await new Promise(function (r) {
            e.storage.local.set({
              [HG_META_KEY]: { updated: 0, count: 0, error: e.t('旧版名单已被移除，请重新更新', 'The legacy list was removed; please update again') }
            }, r);
          });
        }
      } catch (err) {}
    }
    return false;
  }

  function notifyProgress(received, total, expected, stage) {
    e.broadcast({ type: 'sf-hagezi-progress', received: received, total: total, expected: expected || 0, stage: stage || 'download' });
  }

  // 流式读取响应体：边下边回报进度（约 36MB 静态名单，用户需要看到「有在动」）
  async function readBodyWithProgress(res, variant) {
    try {
      if (!res || !res.body || typeof res.body.getReader !== 'function') return await res.text();
      const hdr = function (n) {
        try { return (res.headers && res.headers.get && res.headers.get(n)) || ''; } catch (_) { return ''; }
      };
      const expected = HG_EXPECTED_BYTES[(variant === 'medium') ? 'medium' : 'full'] || 0;
      let total = Number(hdr('content-length') || 0);
      // ★ 压缩传输时 content-length 是压缩后的字节数，与实际收到的解压字节不可比 → 判为未知。
      if (!(total > 0) || /gzip|br|deflate/i.test(hdr('content-encoding'))) total = 0;
      // ★ 兜底：个别 CDN/代理会剥掉 content-encoding 却仍返回压缩尺寸的 content-length
      //   （8.3MB vs 实际 36MB）。凡是明显小于该版本参考体积的，一律视为不可信。
      if (total && expected && total < expected * 0.6) total = 0;
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0, lastNotify = 0;
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        const v = step.value;
        chunks.push(v);
        received += v.length;
        // 兜底：即便 header 声称未压缩，只要实际字节超出（说明 header 不可信），立刻停用百分比
        if (total && received > total * 1.02) total = 0;
        if (received - lastNotify >= 4 * 1024 * 1024) { lastNotify = received; notifyProgress(received, total, expected); }
      }
      notifyProgress(received, total, expected);
      const all = new Uint8Array(received);
      let off = 0;
      for (let i = 0; i < chunks.length; i++) { all.set(chunks[i], off); off += chunks[i].length; }
      return new e.TextDecoder('utf-8').decode(all);
    } catch (err) {
      return await res.text();
    }
  }

  async function fetchFeed(variant) {
    const failures = [];
    const startedAt = e.now();
    const sources = hgFeedSources(variant);
    for (let si = 0; si < sources.length; si++) {
      const src = sources[si];
      if (e.now() - startedAt > 240000) { failures.push(e.t('已超过本次更新总时限（4 分钟）', 'Overall update time limit exceeded (4 minutes)')); break; }
      try {
        const ctrl = new e.AbortController();
        const to = e.setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, 90000);
        let res;
        try {
          res = await e.fetch(src, { method: 'GET', cache: 'no-store', signal: ctrl.signal, redirect: 'follow' });
        } finally {
          e.clearTimeout(to);
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        notifyProgress(0, 0, 0);                          // 「开始下载」信号
        const text = await readBodyWithProgress(res, variant);
        // 下载完后仍有几秒在解析置位：单独报一个阶段，避免用户以为卡在 99%
        notifyProgress(text.length, 0, 0, 'build');
        const built = await buildFilter(text);            // 边解析边置位，无排序、无 BigInt
        if (!built.count) throw new Error(e.t('内容非名单（未解析到 ||domain^ 规则）', 'Not a domain list (no ||domain^ rules found)'));

        await e.idb.put(HG_IDB_KEY, { bits: built.bits.buffer, m: built.m, count: built.count, updated: e.now(), source: src });
        bits = built.bits; m = built.m; count = built.count;

        const mt = { updated: e.now(), count: built.count, bytes: text.length, error: '', source: src, variant: variant || 'full' };
        meta = mt;
        await new Promise(function (r) { e.storage.local.set({ [HG_META_KEY]: mt }, r); });
        // 顺手清理旧版 18.5MB base64
        try { e.storage.local.remove(HG_LEGACY_KEYS); } catch (err) {}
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
      const prev = (meta && meta.updated) || 0;     // 失败保留旧位图，不推进 updated
      meta = { updated: prev, count: count, error: errMsg, lastAttempt: e.now() };
      await new Promise(function (r) { e.storage.local.set({ [HG_META_KEY]: meta }, r); });
    } catch (_) {}
    return { ok: false, error: errMsg, attempts: failures.length };
  }

  async function update(force) {
    if (updating) return { ok: false, skipped: true, busy: true };   // 单飞：避免并发下载大名单
    const manual = force === true;   // 手动「立即更新」：跳过下面所有护栏
    const s = await e.getSettings();
    if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: 'master-off' };
    const hg = (s && s.hagezi) || {};
    if (!manual && !hg.enabled) return { ok: false, skipped: true, reason: 'list-off' };
    let mt = meta;
    if (!mt || (!mt.updated && !mt.lastAttempt)) {
      try {
        mt = await new Promise(function (r) {
          e.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, function (o) { r(o[HG_META_KEY] || { updated: 0 }); });
        });
      } catch (err) { mt = { updated: 0 }; }
      meta = mt;
    }
    const last = (mt && mt.updated) || 0;
    const lastTry = (mt && mt.lastAttempt) || 0;
    if (!manual) {
      if ((e.now() - last) < 24 * 3600 * 1000) return { ok: true, skipped: true, count: count };
      if (lastTry && (e.now() - lastTry) < 30 * 60 * 1000) return { ok: false, skipped: true, reason: 'retry-cooling' };  // 失败后 30 分钟内不再重试
    }
    const variant = (hg.variant === 'medium') ? 'medium' : 'full';
    // 版本切换（full/medium）后旧位图与新版名单不对应，fetchFeed 会按新 variant 重写；
    // ★ 2026-11-26：原先这里写 `if (variantChanged) force = true;`——但护栏在上方已按 manual 判完，
    //   此处再改 force 对本次调用毫无作用（死赋值），删掉以免误读成"换版本能绕过护栏"。
    updating = true;
    try {
      const r = await fetchFeed(variant);
      if (manual && r && typeof r === 'object') r.manual = true;
      return r;
    } finally {
      updating = false;
    }
  }

  async function stat() {
    // 与原实现一致：meta 未载入时现读一次 storage（设置页要显示「上次更新时间」）
    if (!meta) {
      try {
        meta = await new Promise(function (res) {
          e.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, function (o) { res(o[HG_META_KEY] || { updated: 0 }); });
        });
      } catch (err) {}
    }
    return { count: count, updated: (meta && meta.updated) || 0 };
  }

  /** 关掉总开关时立刻释放常驻内存（约 5MB），不必等 SW 被回收 */
  function release() {
    bits = null; meta = null; count = 0; loadTried = false;
  }

  function notify(r) {
    e.broadcast({ type: 'sf-hagezi-updated', result: (r || { ok: true }) });
  }

  return {
    id: 'hagezi',
    kind: 'bloom',
    settingsKey: 'hagezi',
    notifyType: 'sf-hagezi-updated',
    load: load, update: update, hit: hit, stat: stat, release: release, notify: notify
  };
}
