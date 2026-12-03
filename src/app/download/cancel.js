/**
 * 取消一条下载并正确告知用户（原 background.js 的 cancelDownload）
 *
 * 这个函数做两件容易搞混的事，顺序不能换：
 *   ① **自动入库**：把本次被拦下载的「载荷域名」记进下载黑名单，供后续跨站复用识别。
 *      host 参数是「落地页/来源域名」，真正要记的是文件所在域名 —— 银狐换落地页比换载荷
 *      CDN 勤快得多。学到之后回一条 toast（否则用户无法区分「没学到」和「学到了没提示」）。
 *   ② **先确认到底拦没拦住，再决定说什么**：条目若已被 IDM/NDM/FDM/迅雷 cancel+erase 接走，
 *      cancel 会报 Invalid download ID（或条目直接查不到），此时文件其实正在下载器里跑，
 *      那条「已拦截」就是**假消息** —— 用户以为拦住了，不会去下载器里取消。
 *      没拦住时：不发「已拦截」、**不计**拦截下载次数（统计里的「拦截下载」应当是「真的没让
 *      文件落地」，否则后续排查全被污染），改发「已被下载器接管」的告知。
 *
 * 注意 cancel 成功时 state 不一定立刻变成 interrupted，所以**只在报错时**才去复查，
 *   否则会把「刚取消、状态还没落定」误判成「没拦住」。
 *
 * 端口注入（downloads / runtime / storage / notify / learn / log），零 import。
 */

/**
 * @param {{
 *   downloads: { cancel: Function, search: Function },
 *   runtime: { lastError: any },
 *   storage: { local: { get: Function, set: Function } },
 *   notify: { learned: Function, takenOver: Function, blocked: Function },
 *   learn: (url: string, meta: object) => any,
 *   log: Function
 * }} p
 */
export function createCanceller(p) {
  const downloads = p.downloads;
  const runtime = p.runtime;
  const storage = p.storage;
  const notify = p.notify;
  const learn = p.learn;
  const log = p.log || function () {};

  function cancelDownload(id, host, tabIds, url, filename, extBlock) {
    // ① 自动入库（学到就回一条 toast）
    try {
      Promise.resolve(learn(url, { filename: filename, from: host })).then(function (learned) {
        if (!learned) return;
        notify.learned(tabIds, learned, 'goto-decode');
      }).catch(function () {});
    } catch (e) {}

    const afterCancel = function (blocked, why) {
      if (!blocked) {
        // 没拦住：不发「已拦截」、不计拦截次数，改发「已被下载器接管」
        notify.takenOver(tabIds, host, url, filename, why);
        log('[dl] 取消未生效（条目已被下载器接管或已完成），未计拦截：' + (why || '') + ' ' + url);
        return;
      }
      try {
        storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function (r) {
          const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
          stats.blocks += 1;
          storage.local.set({ stats });
        });
      } catch (e) {}
      // 不再使用系统通知（关掉浏览器后仍会在系统通知中心弹出）；改为在网页内「大弹窗」提示，
      // 发到「发起下载的危险页面」对应的所有标签页（解决 item.tabId 为 -1 收不到提示的问题）
      notify.blocked(tabIds, host, url, filename, extBlock);
    };

    try {
      downloads.cancel(id, function () {
        const err = runtime.lastError;
        if (!err) { afterCancel(true); return; }
        try {
          downloads.search({ id: id }, function (items) {
            const it = items && items[0];
            if (!it) { afterCancel(false, 'gone'); return; }                    // 已被下载器 erase
            if (it.state === 'complete') { afterCancel(false, 'complete'); return; } // 已经下完了
            if (it.state === 'interrupted') { afterCancel(true); return; }     // 已是中断态（可能是别的原因取消的）
            afterCancel(false, 'cancel-failed');
          });
        } catch (e) { afterCancel(false, 'search-failed'); }
      });
    } catch (e) { afterCancel(false, 'throw'); }
  }

  return { cancelDownload: cancelDownload };
}
