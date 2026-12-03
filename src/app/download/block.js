/**
 * 静默拦截一次自动下载（原 background.js 的 blockAutoDownload）
 *
 * 「取消 + 擦除（不留已取消残影）→ 告知页面 → 计一次拦截下载」。
 * 与 confirm 的区别：不是一刀切拦死，而是暂停 + 询问 —— 所以这里没有暂停。
 *
 * 端口注入（cancelAndErase / notify / stat / hostOf / log），零 import。
 */

/**
 * @param {{
 *   cancelAndErase: (id: any) => void,
 *   notify: { blockHint: Function },
 *   stat: { bumpOnce: Function },
 *   hostOf: (url: string) => string,
 *   log: Function
 * }} p
 */
export function createAutoBlocker(p) {
  const cancelAndErase = p.cancelAndErase;
  const notify = p.notify;
  const stat = p.stat;
  const hostOf = p.hostOf;
  const log = p.log || function () {};

  function block(item, tabId, reason) {
    // 延迟擦除，避免「已中断」残影（见 erase.js 注释）
    cancelAndErase(item.id);
    try {
      // 分析期间的暂停改报 sf-dl-checking —— 前台会显示「正在安全检查」，
      // 而不是笼统的「已拦截自动下载」，避免用户以为「点了下载，扩展毫无反应」。
      if (tabId != null && tabId >= 0) {
        notify.blockHint(tabId, hostOf(item.url), item.filename, reason || 'auto');
      }
    } catch (e) {}
    stat.bumpOnce();
    log('[auto-dl] 已拦截自动下载（' + reason + '）：' + item.url);
  }

  return { block: block };
}
