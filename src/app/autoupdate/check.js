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
  const notify = p.notify;          // { fire, fireStore }
  /* 5.37：商店版的原生更新检查（可选端口，缺省 = 没有这个能力）。
     isStore() 由编排者按「这个扩展是怎么装上的」回答，本模块不碰宿主 API；
     check() 返回 Promise<'update_available'|'no_update'|'throttled'|...>。 */
  const storeCheck = p.storeCheck || null;
  /* 5.38：三条通道各有自己的开关。channel() 由编排层回答「这台机器该走哪条」
     （商店版 = 它所属的商店，开发人员模式 = GitHub）；notifyKeys 是通道 → 通知开关键。 */
  const channel = p.channel || function () { return 'github'; };
  const notifyKeys = p.notifyKeys || { github: 'notifyGithub', edge: 'notifyEdge', chrome: 'notifyChrome' };
  const log = p.log || function () {};
  const warn = p.warn || function () {};

  let inFlight = null;

  /* flags.read 的回调形状在 5.38 变成 { autoVer:{github,edge,chrome}, autoCloud }：
     三条通道的开关必须分别读，不能再用一个布尔值代表「要不要自动检查」。 */
  function readFlag() {
    return new Promise(function (r) { flags.read(function (f) { r(f || {}); }); });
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
  function record(latest, local, afterWrite, notifyKey) {
    const tag = normTag(latest);
    let cur = normTag(local);
    if (!cur) { try { cur = normTag(manifestVersion()); } catch (e) { cur = ''; } }
    const newer = !!tag && cmpVersion(tag, cur) > 0;
    try {
      storage.local.set({ [UPDATE_KEY]: { at: p.now ? p.now() : Date.now(), latest: tag, local: cur, newer: newer } });
    } catch (e) {}
    if (typeof afterWrite === 'function') { try { afterWrite(); } catch (e) {} }
    badge.apply(tag, cur);
    // 通知按通道读自己的开关（缺省 = GitHub 那一枚）
    notify.fire(tag, cur, notifyKey || notifyKeys.github);
    return { tag: tag, cur: cur, newer: newer };
  }

  function manifestVersion() {
    try { return (runtime.getManifest() || {}).version || ''; } catch (e) { return ''; }
  }

  /* 商店版：只问浏览器自己的商店。
     拿不到版本号（原生 API 只回答有没有），所以这里不写 latest、不点点徽标 ——
     sfAutoUpdate 里记一条 { channel:'store', newer }，设置页据此知道「商店有新版本」这件事
     已经发生过，但不会去比较版本、也不会弹「检测到 vX」。 */
  async function onceStore(ch, notifyKey) {
    let local = '';
    try { local = String((runtime.getManifest() || {}).version || ''); } catch (e) {}
    let status = '';
    try { status = await storeCheck.check(); } catch (e) { status = 'error'; }

    if (status === 'update_available') {
      try {
        storage.local.set({ [UPDATE_KEY]: { at: p.now ? p.now() : Date.now(), latest: '', local: normTag(local), newer: true, channel: ch } });
      } catch (e) {}
      flags.markRun(LAST_VER_KEY);
      badge.restore();
      if (typeof notify.fireStore === 'function') notify.fireStore(normTag(local), ch, notifyKey);
      log('[SilverFoxBlocker][自动检查更新] ' + ch + ' 商店版：商店已有新版本（当前 v' + local + '）');
      return { ok: true, store: status, newer: true };
    }

    if (status === 'no_update') {
      try {
        storage.local.set({ [UPDATE_KEY]: { at: p.now ? p.now() : Date.now(), latest: '', local: normTag(local), newer: false, channel: ch } });
      } catch (e) {}
      flags.markRun(LAST_VER_KEY);
      badge.restore();
      return { ok: true, store: status, newer: false };
    }

    // throttled / timeout / unsupported：不写「上次成功」，下个周期还会再问一次
    warn('[SilverFoxBlocker][自动检查更新] 商店查询未得到结论：', status || 'unknown');
    return { ok: false, store: status || 'unknown', error: status || 'unknown' };
  }

  async function once() {
    const flagsNow = await readFlag();
    // 5.38：**先看这条通道自己的开关**。三组开关互不影响 ——
    //   只开了 GitHub 那枚、装的是商店版，这一轮就什么都不查（也不该去问商店）。
    const ch = channel();
    const autoVer = (flagsNow.autoVer || {})[ch] === true;
    if (!autoVer) { badge.restore(); return { skipped: 'off', channel: ch }; }
    const notifyKey = notifyKeys[ch] || notifyKeys.github;
    // 装法决定通道 —— 商店版只问它自己的商店，开发人员模式才走下面那四级通道。
    if (ch !== 'github') {
      if (!storeCheck) return { ok: false, channel: ch, error: 'no-store-check' };
      return onceStore(ch, notifyKey);
    }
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
    const rec = record(latest, local, function () { flags.markRun(LAST_VER_KEY); }, notifyKey);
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
