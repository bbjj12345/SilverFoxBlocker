/*
 * src/domain/tabstate/source.js —— 「本次下载由哪张危险页发起」的纯判定
 *
 * 判定顺序（与旧实现一致，改动会直接改变拦截结果）：
 *   ① 下载所在标签自己就是危险页 → 它的 hostname 就是来源
 *   ② 否则看 initiator / referrer：网页 JS 触发的下载 item.tabId 常为 -1，
 *      只能靠这两个字段定位来源页；若该来源已被「完全放行」→ 直接判无来源
 *   ③ 再按来源主机名反查「哪些危险标签属于这个域」
 *
 * hostOf 由调用方注入（domain 层不碰 URL 解析这类宿主相关的细节，
 * 也避免为了一个函数去 import 同层的 download 模块 —— R-10）。
 */

/**
 * @param {{ tabId?: number, initiator?: string, referrer?: string }} item
 * @param {{ dangerTabs: object, releasedHosts: object }} state
 * @param {(url: string) => string} hostOf
 * @returns {{ host: string, tabIds: number[] }}
 */
export function sourceHostOf(item, state, hostOf) {
  const s = state || {};
  const dt = s.dangerTabs || {};
  const it = item || {};

  // ① 直接由该标签页发起
  if (it.tabId && it.tabId >= 0 && dt[it.tabId] && !dt[it.tabId].released) {
    return { host: dt[it.tabId].hostname, tabIds: [it.tabId] };
  }

  // ② 由 referrer / initiator 页面发起
  const src = it.initiator || it.referrer || '';
  let h = '';
  try { h = hostOf(src) || ''; } catch (e) { h = ''; }
  if (!h) return { host: '', tabIds: [] };

  if (s.releasedHosts && s.releasedHosts[h]) return { host: '', tabIds: [] };  // 用户已完全放行

  const tabIds = [];
  for (const id in dt) {
    if (dt[id] && !dt[id].released && dt[id].hostname === h) tabIds.push(Number(id));
  }
  if (tabIds.length) return { host: h, tabIds: tabIds };
  return { host: '', tabIds: [] };
}
