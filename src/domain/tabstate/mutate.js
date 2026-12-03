/*
 * src/domain/tabstate/mutate.js —— 会话状态的六种状态转移（纯函数，收旧状态返新状态）
 *
 * 为什么统一返回 { state, changed }：
 *   旧实现里「要不要写盘」是散落在各调用点的 if 语句 —— 有的无条件 save，
 *   有的先判 `!prev || !prev.released`，有的只在 host 变化时才清。
 *   搬到这里以后判据只有一处，调用方统一「changed 才落盘」，
 *   既不会漏写，也不会因为忘了判而多写一次（storage.session 写入会触发 onChanged 广播）。
 *
 * 不改入参：dangerTabs 浅拷贝一层，写 tab 时整块替换。旧实现是原地改，
 *   落盘内容与之逐字节相同；区别只在于旧对象不会被我们的修改带脏。
 */

const EMPTY = function () { return { dangerTabs: {}, releasedHosts: {} }; };

function clone(state) {
  const s = state || EMPTY();
  return {
    dangerTabs: Object.assign({}, s.dangerTabs || {}),
    releasedHosts: Object.assign({}, s.releasedHosts || {})
  };
}

/**
 * 内容脚本上报「本页危险」→ 记为危险标签页。
 * chained 从旧记录继承：同一标签第二次上报不能把「跳转链污染」洗掉。
 */
export function setDanger(state, input) {
  const s = clone(state);
  const prev = s.dangerTabs[input.tabId];
  s.dangerTabs[input.tabId] = {
    hostname: String(input.hostname || '').toLowerCase(),
    released: false,
    chained: !!(prev && prev.chained)
  };
  return { state: s, changed: true };
}

/**
 * 标记跳转链污染。已放行的标签不再标记 —— 用户明确放行过的页面，
 * 不应因为一次跳转又变回「危险」。
 */
export function markTainted(state, input) {
  // 与旧实现一致：拿不到有效标签 id 时什么都不做（网页 JS 触发的下载常为 -1）
  if (input.tabId == null || input.tabId < 0) return { state: state, changed: false };
  const s = clone(state);
  const prev = s.dangerTabs[input.tabId];
  if (prev && prev.released) return { state: state, changed: false };
  const host = String(input.host || '').toLowerCase() || (prev && prev.hostname) || '';
  s.dangerTabs[input.tabId] = { hostname: host, released: false, chained: true };
  return { state: s, changed: true };
}

/** 用户点「完全放行」：标签本身置 released，同时把站点记进 releasedHosts */
export function release(state, input) {
  const s = clone(state);
  if (input.tabId != null && s.dangerTabs[input.tabId]) {
    s.dangerTabs[input.tabId] = Object.assign({}, s.dangerTabs[input.tabId], { released: true });
  }
  const host = String(input.host || '').toLowerCase();
  if (host) s.releasedHosts[host] = true;
  return { state: s, changed: true };
}

/**
 * 内容脚本判定「本页完全无辜」→ 清除跳转链污染。
 * 只清「污染且未放行」的记录：真正的危险判定与放行记录都不动。
 */
export function clearChain(state, tabId) {
  const s = clone(state);
  const t = s.dangerTabs[tabId];
  if (!t || !t.chained || t.released) return { state: state, changed: false };
  delete s.dangerTabs[tabId];
  return { state: s, changed: true };
}

/** 标签关闭 / 状态清理：删掉该标签的记录 */
export function dropTab(state, tabId) {
  const s = clone(state);
  if (!s.dangerTabs[tabId]) return { state: state, changed: false };
  delete s.dangerTabs[tabId];
  return { state: s, changed: true };
}

/**
 * 整页导航：A（危险）→ B（新域名）时把 B 标记为污染。
 * 判据要求 tab.hostname === prevHost —— 只有「上一页确实是被判危的那个域」才算链污染，
 * 否则任何一次跳转都会污染新页面。
 */
export function chainTo(state, input) {
  const s = clone(state);
  const tab = s.dangerTabs[input.tabId];
  const prevWasDanger = !!(tab && !tab.released && tab.hostname && tab.hostname === input.prevHost);
  if (!(prevWasDanger && input.host && input.host !== input.prevHost)) {
    return { state: state, changed: false };
  }
  s.dangerTabs[input.tabId] = { hostname: input.host, released: false, chained: true };
  return { state: s, changed: true };
}

/**
 * SPA 路由换到同标签的另一个域：上一页的判危 / 放行状态作废。
 * 不清的话，「仍要下载」的临时放行窗口会把新域一并放开。
 */
export function dropIfHostChanged(state, input) {
  const s = clone(state);
  const t = s.dangerTabs[input.tabId];
  if (!t) return { state: state, changed: false };
  const tabHost = String(t.hostname || '').toLowerCase();
  if (!(tabHost && input.host && tabHost !== input.host)) return { state: state, changed: false };
  delete s.dangerTabs[input.tabId];
  return { state: s, changed: true };
}
