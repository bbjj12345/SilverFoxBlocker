/*
 * src/app/autoupdate/cloud.js —— 自动更新云端名单编排（5.3）
 *
 * 从 background.js 的 sfAutoPull / sfAutoCloudSyncOnce / sfAutoCloudSyncOnceInner
 * 原样下沉。名单结构识别与比较是纯函数（已下沉 domain/autoupdate/cloud.js），由端口注入；
 * 清洗仍复用 analyzer / iocs（也由端口注入，本模块不 import 外部数据源）。
 *
 * 单轮锁、90% 闸门、两份并行/任一失败不写盘、内容没变只写 meta —— 全部保持原语义。
 */

export function createCloudSync(port) {
  const p = port || {};
  const flags = p.flags;
  const fetchJson = p.fetchJson;
  const storage = p.storage;
  const runtime = p.runtime;
  const CLOUD_KEYS = p.CLOUD_KEYS;
  const CLOUD_API = p.CLOUD_API;
  const CLOUD_API_KEY = p.CLOUD_API_KEY;
  const LAST_CLOUD_KEY = p.LAST_CLOUD_KEY;
  const cloudPeriod = p.cloudPeriod;
  const extractDomains = p.extractDomains;
  const sameList = p.sameList;
  const sanitize = p.sanitize;        // (arr, listKind) -> {list, dropped, wild, ...}
  const normCorrect = p.normCorrect;  // (arr) -> [{product, brands, domain, sites}]
  /* 2026-12-16：版本（分发日期）纯逻辑由领域层注入；缺省退回「无版本」，
     仅保证旧调用方/测试桩不因少传端口而抛错。 */
  const cloudVersionOf = p.cloudVersionOf || function () { return ''; };
  const cloudStoredVersion = p.cloudStoredVersion || function () { return ''; };
  const cloudVersionOlder = p.cloudVersionOlder || function (a, b) { return !!a && !!b && String(a) < String(b); };
  const log = p.log || function () {};
  const warn = p.warn || function () {};
  const now = p.now || function () { return Date.now(); };

  let inFlight = null;

  /* 读 createFetchJson 附在结果上的响应头（不可枚举 __sfMeta；旧桩没有就返回 null）。 */
  function respHeader(json, name) {
    try {
      const meta = json && json.__sfMeta;
      const h = meta && meta.headers;
      return h && typeof h.get === 'function' ? h.get(name) : null;
    } catch (e) { return null; }
  }

  /* 2026-12-17：多个版本来源（JSON version / X-List-Version / Last-Modified）取更晚的一个。
     打包时自动写入时间戳后，旧 JSON 里的手写 version 可能比响应头旧，不能让它压住新时间戳。 */
  function newerVersion(a, b) {
    if (!a) return b || '';
    if (!b) return a;
    return cloudVersionOlder(a, b) ? b : a;
  }

  /* 2026-12-17（改进2）：内容指纹（与 ui/options/rules/cloud-list.js 同算法）。 */
  function contentSig(parts) {
    const rows = [];
    (parts || []).forEach(function (p) {
      if (!p) return;
      if (Array.isArray(p)) {
        p.map(function (x) { return typeof x === 'string' ? x : JSON.stringify(x); })
          .sort().forEach(function (x) { rows.push(x); });
      } else {
        rows.push(String(p));
      }
    });
    rows.sort();
    const str = rows.join('\n');
    let h1 = 0x811c9dc5 >>> 0, h2 = 0x9e3779b9 >>> 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (Math.imul(h2 ^ c, 0x85ebca6b) + i) >>> 0;
    }
    return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
  }
  function sameVersion(a, b) {
    return !!a && !!b && !cloudVersionOlder(a, b) && !cloudVersionOlder(b, a);
  }

  async function pull(type) {
    const isWhite = type === 'white';
    const name = isWhite ? '白名单' : '黑名单';
    // 自动路径不带 nocache=1：拿服务端 5 分钟内缓存即可，也避免定点敲上游
    const url = CLOUD_API + '?type=' + (isWhite ? 'white' : 'black') + '&_=' + now();
    const json = await fetchJson(url, { headers: { 'X-API-Key': CLOUD_API_KEY } }, 15000);
    /* 2026-12-16：Worker 在上游双源都失败时会发旧缓存副本并标 X-Data-Stale: 1。
       旧实现完全不看响应头，把旧副本当成最新写入；现在直接拒绝本轮写入。 */
    if (String(respHeader(json, 'X-Data-Stale') || '') === '1') {
      throw new Error(name + '：服务端返回旧缓存副本（X-Data-Stale），已拒绝写入');
    }
    /* 2026-12-16：名单分发日期。JSON 顶层 version 优先；Worker 响应头 X-List-Version 兜底；
       再退到 Last-Modified（部分镜像/代理会带）。认不出返回 ''，由写入前护栏决定是否拒绝。 */
    const listVersion = newerVersion(
      newerVersion(cloudVersionOf(json), cloudVersionOf(respHeader(json, 'X-List-Version'))),
      cloudVersionOf(respHeader(json, 'Last-Modified')));
    const raws = extractDomains(json);
    if (!raws) throw new Error(name + '：返回的结构无法识别（找不到域名数组）');
    const r = sanitize(raws, isWhite ? 'cloudWhite' : 'cloudBlack');
    if (raws.length && !r.list.length) {
      throw new Error(name + '：' + r.dropped.length + ' 条全部无效，已中止本轮同步');
    }
    r.correct = isWhite ? normCorrect(json && json.correct_sites) : [];
    const excRes = isWhite
      ? sanitize((json && Array.isArray(json.exceptions)) ? json.exceptions : [], 'cloudException')
      : { list: [], dropped: [], wild: [] };
    r.exceptions = excRes.list || [];
    r.source = '云端接口';
    r.version = listVersion;
    return r;
  }

  /* 写入前的新旧护栏：有上次分发日期时，候选名单必须带日期且不得更早。 */
  function versionReject(label, candVer, prevVer) {
    if (!prevVer) return '';
    if (!candVer) {
      return label + '：名单缺少分发日期，无法确认不早于上次更新的 ' + prevVer + '，已拒绝写入';
    }
    if (cloudVersionOlder(candVer, prevVer)) {
      return label + '：名单分发日期 ' + candVer + ' 早于上次更新的 ' + prevVer + '，已拒绝写入';
    }
    return '';
  }

  function readFlag() {
    // 5.38：flags.read 的回调变成 { autoVer, autoCloud } 对象
    return new Promise(function (r) { flags.read(function (f) { r(!!(f && f.autoCloud)); }); });
  }

  async function syncInner(force) {
    const enabled = await readFlag();
    if (!enabled && !force) return { skipped: 'off' };
    let lists;
    try {
      // 两份并行：任一失败都不写盘，避免「黑名单新、白名单旧」的组合
      lists = await Promise.all([pull('white'), pull('black')]);
    } catch (e) {
      warn('[SilverFoxBlocker][自动更新] 本轮跳过：', e && e.message ? e.message : e);
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
    const white = lists[0], black = lists[1];
    try {
      const cur = await new Promise(function (resolve) {
        storage.local.get({
          [CLOUD_KEYS.white]: [], [CLOUD_KEYS.black]: [],
          [CLOUD_KEYS.correct]: [], [CLOUD_KEYS.exception]: [],
          [CLOUD_KEYS.meta]: {}
        }, resolve);
      });
      /* 2026-12-16：先过版本护栏再算差异/写盘。任一份早于上次更新的分发日期（或缺日期而
         已有基线）都整轮拒绝写入，不更新 meta.updated / 上次成功时间。 */
      const prevMeta = cur[CLOUD_KEYS.meta] || {};
      const prevWhiteVer = cloudStoredVersion(prevMeta.white);
      const prevBlackVer = cloudStoredVersion(prevMeta.black);
      const tooOld = versionReject('白名单', white.version, prevWhiteVer) ||
        versionReject('黑名单', black.version, prevBlackVer);
      if (tooOld) {
        warn('[SilverFoxBlocker][自动更新] ' + tooOld);
        return { ok: false, error: tooOld, rejected: 'older' };
      }
      /* 2026-12-17（改进2）：同时间戳必须同内容；不同则疑似旧快照/冲突，整轮拒绝写入。 */
      const whiteHash = contentSig([white.list, white.exceptions, white.correct]);
      const blackHash = contentSig([black.list]);
      const prevWhiteHash = prevMeta.white && prevMeta.white.hash;
      const prevBlackHash = prevMeta.black && prevMeta.black.hash;
      const conflict = function (label, candHash, prevHash, candVer, prevVer) {
        if (prevHash && candHash !== prevHash && sameVersion(candVer, prevVer)) {
          return label + '：同一时间戳 ' + candVer + ' 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入';
        }
        return '';
      };
      const conflictMsg = conflict('白名单', whiteHash, prevWhiteHash, white.version, prevWhiteVer) ||
        conflict('黑名单', blackHash, prevBlackHash, black.version, prevBlackVer);
      if (conflictMsg) {
        warn('[SilverFoxBlocker][自动更新] ' + conflictMsg);
        return { ok: false, error: conflictMsg, rejected: 'conflict' };
      }
      const diff = function (prev, next) {
        const ps = new Set(prev || []), ns = new Set(next);
        return {
          added: next.filter(function (d) { return !ps.has(d); }).length,
          removed: (prev || []).filter(function (d) { return !ns.has(d); }).length
        };
      };
      const sameW = sameList(cur[CLOUD_KEYS.white], white.list);
      const sameB = sameList(cur[CLOUD_KEYS.black], black.list);
      const sameC = JSON.stringify(cur[CLOUD_KEYS.correct] || []) === JSON.stringify(white.correct || []);
      const sameE = JSON.stringify(cur[CLOUD_KEYS.exception] || []) === JSON.stringify(white.exceptions || []);
      const dw = diff(cur[CLOUD_KEYS.white], white.list);
      const db = diff(cur[CLOUD_KEYS.black], black.list);
      const stamp = now();
      const meta = Object.assign({}, cur[CLOUD_KEYS.meta] || {});
      meta.white = {
        updated: stamp, count: white.list.length, pulled: white.list.length + white.dropped.length,
        added: dw.added, removed: dw.removed, wild: white.wild.length, dropped: white.dropped.length,
        paths: white.paths || 0, drops: white.dropped.slice(0, 40),
        correct: (white.correct || []).length,
        exceptions: (white.exceptions || []).length,
        source: white.source || '云端接口',
        // 2026-12-16：记录本次写入所依据的名单分发日期（YYYY-MM-DD）
        version: white.version || '',
        // 2026-12-17：内容指纹（同时间戳防覆盖）
        hash: whiteHash,
        auto: true
      };
      meta.black = {
        updated: stamp, count: black.list.length, pulled: black.list.length + black.dropped.length,
        added: db.added, removed: db.removed, wild: black.wild.length, dropped: black.dropped.length,
        paths: black.paths || 0, drops: black.dropped.slice(0, 40),
        source: black.source || '云端接口',
        // 2026-12-16：同上
        version: black.version || '',
        // 2026-12-17：同上
        hash: blackHash,
        auto: true
      };
      // 2026-12-16：顶层记「最近一次同步的名单分发日期」（两份取较新者），供展示/排查
      meta.dist = (white.version && black.version)
        ? (white.version > black.version ? white.version : black.version)
        : (white.version || black.version || prevMeta.dist || '');
      // 内容没变就只写 meta：与设置页一致，避免无谓触发 onChanged → 后台重注入
      const payload = { [CLOUD_KEYS.meta]: meta };
      if (!sameW) payload[CLOUD_KEYS.white] = white.list;
      if (!sameC) payload[CLOUD_KEYS.correct] = white.correct || [];
      if (!sameE) payload[CLOUD_KEYS.exception] = white.exceptions || [];
      if (!sameB) payload[CLOUD_KEYS.black] = black.list;
      await new Promise(function (resolve) { storage.local.set(payload, resolve); });
      if (runtime.lastError) throw new Error(runtime.lastError.message || '写入失败');
      flags.markRun(LAST_CLOUD_KEY);   // 只有两份名单都写成功才算这轮完成
      log('[SilverFoxBlocker][自动更新] 已同步：黑 ' + black.list.length + ' 条（新增 ' + db.added +
        ' / 移除 ' + db.removed + '），白 ' + white.list.length + ' 条（新增 ' + dw.added +
        ' / 移除 ' + dw.removed + '），官网映射 ' + (white.correct || []).length + ' 条' +
        (meta.dist ? '，名单日期 ' + meta.dist : ''));
      return { ok: true, white: white.list.length, black: black.list.length, version: meta.dist || '' };
    } catch (e) {
      warn('[SilverFoxBlocker][自动更新] 写入失败：', e && e.message ? e.message : e);
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
  }

  async function run(force) {
    if (inFlight) return { skipped: 'busy' };
    if (!force && !(await flags.due(LAST_CLOUD_KEY, cloudPeriod))) {
      return { skipped: 'not-due' };
    }
    inFlight = syncInner(force);
    try { return await inFlight; }
    finally { inFlight = null; }
  }

  return { pull: pull, run: run, isBusy: function () { return !!inFlight; } };
}
