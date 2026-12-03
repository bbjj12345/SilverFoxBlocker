/*
 * src/domain/tabstate/shape.js —— 会话状态的形状与只读查询
 *
 * 会话状态只有两张表（storage.session，service worker 重启不丢、关浏览器即清）：
 *   dangerTabs    { tabId: { hostname, released, chained } }  该标签被判危险 / 被跳转链污染
 *   releasedHosts { host: true }                              用户点过「完全放行」的站点
 *
 * 这里只回答「它是什么状态」，不做任何修改 —— 修改在 mutate.js，
 * 落盘在 src/app/tabstate/store.js。只保留真正被调用的查询：
 * 「已放行」的高频同步判定走 store 的内存镜像（releasedHost），不在这里重复一份。
 */

/** 补齐两张表；外部写入可能缺字段（老版本 / 手动清空），缺就补空表而不是抛错 */
export function normalizeState(raw) {
  const s = raw || {};
  return {
    dangerTabs: (s.dangerTabs && typeof s.dangerTabs === 'object') ? s.dangerTabs : {},
    releasedHosts: (s.releasedHosts && typeof s.releasedHosts === 'object') ? s.releasedHosts : {}
  };
}

/**
 * 该标签是否处于「跳转链污染」：曾由已判定危险站跳转而来，且用户未放行。
 * 三者缺一不可 —— released 的标签即使 chained 也不再算污染（否则放行后又会被拦）。
 */
export function isTainted(state, tabId) {
  const s = state || {};
  const t = s.dangerTabs && s.dangerTabs[tabId];
  return !!(t && !t.released && t.chained);
}

