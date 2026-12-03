/*
 * src/app/autoupdate/check.js —— 自动检查更新编排（5.3）
 *
 * 从 background.js 的 sfAutoCheckUpdateOnce / sfAutoCheckUpdate 原样下沉。
 * 单轮锁（sfAutoVerInFlight）、90% 闸门、徽标还原、通知触发都在这里编排。
 * 徽标 / 通知 / 闸门 / fetch / 常量全部端口注入 —— 本模块不 import 兄弟模块，
 * 也不碰任何宿主 API（R-10 / R-2b）。
 */

export function createCheck(port) {
  const p = port || {};
  const flags = p.flags;            // { read, due, markRun }
  const fetchJson = p.fetchJson;
  const releaseApi = p.releaseApi;
  const headers = p.headers || { 'Accept': 'application/vnd.github+json' };
  const timeoutMs = p.timeoutMs || 12000;
  const UPDATE_KEY = p.UPDATE_KEY;
  const LAST_VER_KEY = p.LAST_VER_KEY;
  const storage = p.storage;
  const runtime = p.runtime;
  const normTag = p.normTag;
  const cmpVersion = p.cmpVersion;
  const badge = p.badge;            // { apply, restore }
  const notify = p.notify;          // { fire }
  const log = p.log || function () {};
  const warn = p.warn || function () {};

  let inFlight = null;

  function readFlag() {
    return new Promise(function (r) { flags.read(function (ver) { r(ver); }); });
  }

  /**
   * 「记下这次查到的版本 + 更新徽标 + 发通知」的唯一出口。
   *
   * 为什么单独抽出来：设置页手动查到版本时会发 SF_UPDATE_NOTIFY，编排层原本又写了一遍
   * `{[UPDATE_KEY]: {at, latest, local, newer}}` + badge + notify —— 记录结构一改就要改两处
   * （正是「改 A 必须记得改 B」）。现在两处都调这里。
   *
   * afterWrite：自动检查要求「先 markRun(写上次成功时间) 再动徽标/通知」保持原副作用顺序；
   * 手动路径不需要 markRun，传空即可。顺序由调用方决定，本函数不猜。
   */
  function record(latest, local, afterWrite) {
    const tag = normTag(latest);
    let cur = normTag(local);
    if (!cur) { try { cur = normTag(manifestVersion()); } catch (e) { cur = ''; } }
    const newer = !!tag && cmpVersion(tag, cur) > 0;
    try {
      storage.local.set({ [UPDATE_KEY]: { at: p.now ? p.now() : Date.now(), latest: tag, local: cur, newer: newer } });
    } catch (e) {}
    if (typeof afterWrite === 'function') { try { afterWrite(); } catch (e) {} }
    badge.apply(tag, cur);
    notify.fire(tag, cur);
    return { tag: tag, cur: cur, newer: newer };
  }

  function manifestVersion() {
    try { return (runtime.getManifest() || {}).version || ''; } catch (e) { return ''; }
  }

  async function once() {
    const enabled = await readFlag();
    if (!enabled) { badge.restore(); return { skipped: 'off' }; }
    let json = null;
    try {
      json = await fetchJson(releaseApi, { headers: headers }, timeoutMs);
    } catch (e) {
      // 网络失败不改既有状态：上一周期查到的「有新版本」不该被一次超时抹掉
      warn('[SilverFoxBlocker][自动检查更新] 查询失败：', e && e.message ? e.message : e);
      return { ok: false, error: String(e && e.message ? e.message : e) };
    }
    const latest = normTag((json && (json.tag_name || json.name)) || '');
    if (!latest) return { ok: false, error: '响应里没有版本号' };
    let local = '';
    try { local = String((runtime.getManifest() || {}).version || ''); } catch (e) {}
    // 记录 / 徽标 / 通知统一走 record()；markRun 夹在写盘与徽标之间，保持原副作用顺序。
    // 查到合法版本号才算这轮成功（网络失败 / 没版本号都不写，留给下次补）。
    const rec = record(latest, local, function () { flags.markRun(LAST_VER_KEY); });
    log('[SilverFoxBlocker][自动检查更新] 最新 v' + rec.tag + '，当前 v' + rec.cur +
      (rec.newer ? '（有新版本）' : '（已是最新）'));
    return { ok: true, latest: rec.tag, local: rec.cur, newer: rec.newer };
  }

  // 所有调用方（闹钟 / 启动补偿 / 设置页开关）都走这里
  async function run(force) {
    if (inFlight) { badge.restore(); return { skipped: 'busy' }; }
    if (!force && !(await flags.due(LAST_VER_KEY, p.verPeriod))) {
      // 没到点也还原徽标：扩展重载 / 重启会清掉浏览器 UI 状态，但缓存还在
      badge.restore();
      return { skipped: 'not-due' };
    }
    inFlight = once();
    try { return await inFlight; }
    finally { inFlight = null; }
  }

  return { once: once, run: run, record: record, isBusy: function () { return !!inFlight; } };
}
