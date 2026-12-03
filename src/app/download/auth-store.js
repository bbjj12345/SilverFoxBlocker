/*
 * src/app/download/auth-store.js —— 授权 + 手势的会话持久化（5.19）
 *
 * 从 background.js 的 _authHydrate / _authPersist / _authGrant / _authRevoke 搬来。
 * 这一层的职责只有一个：**内存里的授权与手势模型 ↔ storage.session**。
 * 判定（谁该被授权）在 src/domain/download/auth-model.js；谁该被撤销在
 * src/app/tabs/auth-lifecycle.js；这里不写任何规则。
 *
 * 三个必须原样保留的实现细节（都是踩过坑的）：
 *   ① **权威副本在 storage.session，内存只是镜像**。downloads.onCreated 要同步判断，
 *      不能等异步回读；同时浏览器重启 / 后台休眠后内存清空，必须能恢复。
 *   ② **落盘是 120ms 防抖，且只保留一个 timer**。一次点击会连着改手势、授权、pending
 *      三处状态，逐个写盘会在 MV3 里触发多次唤醒；防抖窗口内的多次 persist 合并成一次。
 *   ③ **hydrate 永不 reject**。它在 service worker 启动路径上，抛错会让整个后台起不来；
 *      因此存储缺失、读回内容损坏都吞掉，退化成「内存里空表」。
 *
 * 端口注入：session（storage.session，可为 null）/ auth / gesture / limits / setTimeout。
 */
export function createAuthStore(p) {
  const session = (p && p.session) || null;
  const A = p.auth;
  const G = p.gesture;
  const lim = p.limits || {};
  const schedule = (p && p.setTimeout) || setTimeout;
  const DEBOUNCE_MS = (p && p.debounceMs) || 120;

  // 存储键名集中在这里：三处（读、写、测试）不再各写一遍字符串
  const K = { grants: 'sfAuthGrants', pending: 'sfAuthPending', gestures: 'sfGestures' };

  let timer = null;

  /** 从 storage.session 恢复内存镜像；永不 reject */
  function hydrate() {
    return new Promise(function (res) {
      try {
        if (!session) return res();
        const defaults = {};
        defaults[K.grants] = {};
        defaults[K.pending] = {};
        defaults[K.gestures] = [];
        session.get(defaults, function (r) {
          try {
            A.hydrate({
              grants: (r && r[K.grants]) || {},
              pending: (r && r[K.pending]) || {}
            });
            G.hydrate((r && r[K.gestures]) || [], lim.GESTURE_KEEP_MS);
          } catch (e) {}
          res();
        });
      } catch (e) { res(); }
    });
  }

  /** 防抖落盘：窗口内多次调用只写一次 */
  function persist() {
    if (timer) return;
    timer = schedule(function () {
      timer = null;
      try {
        if (!session) return;
        const snap = A.snapshot();
        const out = {};
        out[K.gestures] = G.snapshot(lim.GESTURE_KEEP_MS);
        out[K.grants] = snap.grants;
        out[K.pending] = snap.pending;
        session.set(out);
      } catch (e) {}
    }, DEBOUNCE_MS);
  }

  /** 只有真的授权了才落盘（旧实现同样以 grant() 的返回值为准，避免无变更也写盘） */
  function grant(tabId, origin) {
    if (A.grant(tabId, origin)) persist();
  }

  function revoke(tabId) {
    if (A.revoke(tabId)) persist();
  }

  /** 每页首次确认：放行记录按下载 id 记，内存表有 TTL，不必急着落盘 */
  function markPass(id) { A.markPass(id); }

  /** 关标签：清该标签的授权/pending 后落盘（旧实现是 onClose 里两步） */
  function forgetTab(tabId) {
    try { A.forgetTab(tabId); } catch (e) {}
    persist();
  }

  /** 新标签继承：只改内存，由后续的 grant/revoke 决定要不要落盘 */
  function setOpener(tabId, openerTabId) {
    try { A.setOpener(tabId, openerTabId); } catch (e) {}
  }

  /** 测试用：立刻把待写的状态刷盘（不等防抖），生产代码不调用 */
  function flush() {
    if (!timer) return;
    try { (typeof clearTimeout === 'function') && clearTimeout(timer); } catch (e) {}
    timer = null;
    persist();
  }

  return {
    KEYS: K,
    hydrate: hydrate,
    persist: persist,
    grant: grant,
    revoke: revoke,
    markPass: markPass,
    forgetTab: forgetTab,
    setOpener: setOpener,
    flush: flush
  };
}
