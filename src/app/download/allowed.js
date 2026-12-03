/*
 * src/app/download/allowed.js —— 「刚才这条下载被放行过」的短时记账（5.19）
 *
 * 从 background.js 的 allowedDownloads（Map + 三个函数）搬来。它是一个**独立状态机**：
 * 只回答「这个 URL 在 N 分钟内、被这个标签页放行过吗」，不认识授权模型、不认识手势、
 * 不碰存储。删掉它，拦截链只是每次都重新询问，其它模块一行不改。
 *
 * 为什么键是 `host + path`（丢查询串）：旧实现用完整 URL，同一个文件带不同 `?t=`
 * 时间戳就认不出是同一条，用户连点两次要确认两次；丢了查询串又会误合并不同文件 ——
 * 所以只在**同一站点同一路径**上合并，这是三版实测后的折中。
 *
 * 为什么不落盘：这些条目只活 10 分钟，且与「用户此刻的操作」绑定；写盘会让浏览器重启后
 * 仍然记得一次几小时前的放行，正好是旧实现被诟病的问题（「放过一次就永久免检」）。
 *
 * 端口：now / ttlMs / maxEntries（全部可注入，测试里钉死时钟）。
 */
export function createAllowedBook(p) {
  const now = (p && p.now) || function () { return Date.now(); };
  const ttlMs = (p && p.ttlMs) || 10 * 60 * 1000;
  const maxEntries = (p && p.maxEntries) || 200;
  const book = new Map();   // key -> { exp, tab }

  /** 归一成 host + path；非 http(s) 或解析失败返回 ''（调用方据此跳过） */
  function keyOf(url) {
    try {
      const u = new URL(String(url));
      return (u.hostname || '').toLowerCase() + (u.pathname || '/');
    } catch (e) { return ''; }
  }

  function prune() {
    const t = now();
    book.forEach(function (v, k) { if (!v || v.exp <= t) book.delete(k); });
  }

  /** tabId 可以是 -1 / null（归不到标签页）—— 那种条目不做标签页比对。
      返回值与旧实现一致：undefined（调用方从不读它，改成像 boolean 的 API 反而会被误用）。 */
  function add(url, tabId) {
    const k = keyOf(url);
    if (!k) return;
    prune();
    if (book.size > maxEntries) book.clear();   // 长会话上限兜底
    book.set(k, {
      exp: now() + ttlMs,
      tab: (tabId != null && tabId >= 0) ? tabId : null
    });
  }

  /**
   * @param {string} url
   * @param {number|null} tabId 本次下载归属的标签页
   * @returns {boolean}
   * 绑定过标签页的条目只对同一标签页生效；归不到标签页时（item.tabId = -1，如服务端
   * Content-Disposition 强制的下载）不做标签页比对，否则会把用户刚放行的那条合法下载也挡回去。
   */
  function has(url, tabId) {
    const k = keyOf(url);
    if (!k) return false;
    const e = book.get(k);
    if (!e) return false;
    if (e.exp <= now()) { book.delete(k); return false; }
    if (e.tab != null && tabId != null && tabId >= 0 && e.tab !== tabId) return false;
    return true;
  }

  return {
    keyOf: keyOf,
    add: add,
    has: has,
    prune: prune,
    size: function () { return book.size; },
    clear: function () { book.clear(); }
  };
}
