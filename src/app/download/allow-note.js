/**
 * 「放行轻提示」（原 background.js 的 _notifyAuthAllow）
 *
 * 判定为「用户意图」而**放行**时，给页面一条只告知、不拦截的提示。
 *   目的：让用户知道「扩展看见了这次下载、认为是你点的」，而不是 silently 放进去了 ——
 *   一旦放行是误判（流氓站骗到一次点击），用户至少有机会发现并去下载器里取消。
 *
 * 不弹的情况：reason 为空 / 'page'（本页已由用户确认过，逐条弹会变成骚扰）。
 *   这条抑制规则属于「动作的业务判断」，所以放在这里而不是纯消息层。
 *
 * 端口注入，零 import。
 */

/**
 * @param {{
 *   notify: { allowNote: Function },
 *   hostOf: (url: string) => string,
 *   fileOfUrl: (url: string) => string,
 *   dlUiTab: (item: object) => number | null
 * }} p
 */
export function createAllowNotifier(p) {
  const notify = p.notify;

  function notifyAuthAllow(item, tabId, reason) {
    try {
      if (!reason || reason === 'page') return;
      const tid = (tabId != null && tabId >= 0) ? tabId : p.dlUiTab(item);
      if (tid == null || tid < 0) return;
      notify.allowNote(
        tid,
        p.hostOf(item.url) || '',
        item.filename || p.fileOfUrl(item.url) || '',
        reason
      );
    } catch (e) {}
  }

  return { notifyAuthAllow: notifyAuthAllow };
}
