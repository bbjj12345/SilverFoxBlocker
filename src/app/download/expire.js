/*
 * src/app/download/expire.js —— 「30 秒没确认」的收尾（2026-12-14）
 *
 * 一条被暂停等着用户决定的下载，超时后必须真的消失，而不是只在页面上收起提示条。
 * 这里只做四步，顺序有意义：
 *   ① 取消，并按 cancel.js 的同一套口径复查（lastError → search → 区分
 *      gone / complete / interrupted）——  没拦住时绝不谎报「已取消」；
 *   ② 真拦住了才走 cancelAndErase（复用 erase.js 的延迟 + 重试，清掉「已中断」残影）；
 *   ③ 计一次「拦截下载」（超时同样计入 —— 文件确实没落地）；
 *   ④ 告诉页面结果（取消成功 / 已被下载器接走 / 已经下完了）。
 *
 * 为什么不 import cancel.js：
 *   同层兄弟模块互不 import（R-10）。而且 cancelDownload 的语义是「用户点了仍要下载
 *   之外的所有拦截」，它会顺带做载荷域学习、弹「下载已被拦截」大弹窗 —— 超时场景
 *   再弹一次询问窗是错的，这里只要一条轻提示。
 *
 * 端口注入（downloads / runtime / cancelAndErase / stat / notify / log），零 import。
 */

/**
 * @param {{
 *   downloads: { cancel: Function, search: Function },
 *   runtime: { lastError: any },
 *   cancelAndErase: (id: any) => void,
 *   stat: { bumpOnce: Function },
 *   notify: { holdExpired: Function },
 *   log?: Function
 * }} p
 */
export function createExpireFlow(p) {
  const downloads = p.downloads;
  const runtime = p.runtime;
  const cancelAndErase = p.cancelAndErase;
  const stat = p.stat;
  const notify = p.notify;
  const log = p.log || function () {};

  /**
   * @param {{ id: any, tabId?: number, host?: string, filename?: string, url?: string }} rec
   * @returns {boolean} 是否发起了取消（false = 没有可取消的 id）
   */
  function expire(rec) {
    if (!rec || rec.id == null) return false;
    const id = rec.id;
    const tid = (rec.tabId == null ? null : rec.tabId);

    function finish(blocked, why) {
      if (!blocked) {
        // 没拦住：不发「已取消」、不计数。'complete' 与 'gone'（被下载器接走）对用户
        //   是两种不同的坏消息，交给前台的同一张提示表分流。
        try {
          if (tid != null && tid >= 0) notify.holdExpired(tid, rec.host || '', rec.filename || '', why || 'cancel-failed');
        } catch (e) {}
        log('[auto-dl] 超时取消未生效（' + (why || '') + '）：' + (rec.url || ''));
        return;
      }
      try { cancelAndErase(id); } catch (e) {}
      try { stat.bumpOnce(); } catch (e) {}
      try {
        if (tid != null && tid >= 0) notify.holdExpired(tid, rec.host || '', rec.filename || '', 'cancelled');
      } catch (e) {}
      log('[auto-dl] 30 秒未确认，已自动取消下载：' + (rec.url || ''));
    }

    try {
      downloads.cancel(id, function () {
        const err = runtime.lastError;
        // 没报错就认为取消成功（与 cancel.js 一致：刚取消时 state 还可能是 in_progress，
        //   所以只在报错时才去复查，免得把「还没落定」误判成「没拦住」）
        if (!err) { finish(true); return; }
        try {
          downloads.search({ id: id }, function (items) {
            const it = items && items[0];
            if (!it) { finish(false, 'gone'); return; }                  // 已被下载器 erase
            if (it.state === 'complete') { finish(false, 'complete'); return; }
            if (it.state === 'interrupted') { finish(true); return; }    // 已经是中断态
            finish(false, 'cancel-failed');
          });
        } catch (e) { finish(false, 'search-failed'); }
      });
    } catch (e) { finish(false, 'throw'); }
    return true;
  }

  return { expire: expire };
}
