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
  const log = p.log || function () {};
  const warn = p.warn || function () {};
  const now = p.now || function () { return Date.now(); };

  let inFlight = null;

  async function pull(type) {
    const isWhite = type === 'white';
    const name = isWhite ? '白名单' : '黑名单';
    // 自动路径不带 nocache=1：拿服务端 5 分钟内缓存即可，也避免定点敲上游
    const url = CLOUD_API + '?type=' + (isWhite ? 'white' : 'black') + '&_=' + now();
    const json = await fetchJson(url, { headers: { 'X-API-Key': CLOUD_API_KEY } }, 15000);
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
    return r;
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
        auto: true
      };
      meta.black = {
        updated: stamp, count: black.list.length, pulled: black.list.length + black.dropped.length,
        added: db.added, removed: db.removed, wild: black.wild.length, dropped: black.dropped.length,
        paths: black.paths || 0, drops: black.dropped.slice(0, 40),
        source: black.source || '云端接口',
        auto: true
      };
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
        ' / 移除 ' + dw.removed + '），官网映射 ' + (white.correct || []).length + ' 条');
      return { ok: true, white: white.list.length, black: black.list.length };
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
