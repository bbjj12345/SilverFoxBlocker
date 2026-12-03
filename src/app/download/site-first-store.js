/*
 * src/app/download/site-first-store.js —— 「每站首次确认」的持久化（5.19）
 *
 * 从 background.js 的 _siteSeen / _siteMark / _siteHydrate 搬来。
 * 注册表本体（哪些站点键见过）在 src/domain/download/site-first.js；
 * 这里只负责「内存 ↔ storage.local」和**键名怎么算**之外的一切。
 *
 * 为什么是 storage.local 而不是 session：这是「这个站我已经确认过可以下可执行文件」，
 * 用户期望它跨浏览器重启仍然有效（每重启一次就重新盘问一遍，比不提醒更烦人）。
 * 与授权（session）的区别就在这里 —— 授权是「本次浏览」，首站确认是「这台机器」。
 *
 * 落盘 300ms 防抖：用户点「继续下载」后同一次事件里可能连记两个键。
 * 端口注入：local / siteFirst / setTimeout。
 */
export function createSiteFirstStore(p) {
  const local = (p && p.local) || null;
  const S = p.siteFirst;
  const schedule = (p && p.setTimeout) || setTimeout;
  const DEBOUNCE_MS = (p && p.debounceMs) || 300;
  const KEY = 'sfSiteFirstSeen';

  let timer = null;

  /** 从 storage.local 恢复；永不 reject（在后台启动路径上） */
  function hydrate() {
    return new Promise(function (res) {
      try {
        if (!local) return res();
        const defaults = {};
        defaults[KEY] = {};
        local.get(defaults, function (r) {
          try { S.hydrate((r && r[KEY]) || {}); } catch (e) {}
          res();
        });
      } catch (e) { res(); }
    });
  }

  function seen(key) { return S.isSeen(key); }

  /** 返回值与旧实现一致：undefined（是否新记下由注册表自己知道，调用方不读） */
  function mark(key) {
    if (!S.mark(key)) return;
    if (timer) return;
    timer = schedule(function () {
      timer = null;
      try {
        if (!local) return;
        const out = {};
        out[KEY] = S.prune();
        local.set(out);
      } catch (e) {}
    }, DEBOUNCE_MS);
  }

  return {
    KEY: KEY,
    hydrate: hydrate,
    seen: seen,
    mark: mark
  };
}
