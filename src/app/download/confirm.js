/**
 * 高危文件「暂停 + 询问」（原 background.js 的 confirmHighRiskDownload）
 *
 * 与 block 的区别：不是一刀切拦死，而是「暂停本次下载 + 在页面上挂一条**非阻塞**确认条」
 *   （来自[域名]的[文件]已暂停，继续下载 / 保持拦截）。
 *
 * 两条不能动的规则：
 *   ① 只有「确实暂停住了」才挂确认条。若条目已被别的下载器 cancel+erase 接走
 *      （NDM/FDM/迅雷/BitComet/Ghost/ABDM 都是这种打法），再挂确认条就是坑：
 *      用户点「继续下载」→ resume 失败 → 按 URL 重放 → 和下载器里那份撞成双下载。
 *      这种情况只发一条「已被下载器接管」的告知，不提供「继续」入口。
 *   ② 暂停待确认的条目要写进「待确认队列」并落 session —— 后台休眠 30s 后（MV3 常态）
 *      点了按钮仍能取到它。siteKey 也一并存：用户点「继续下载」时靠它把该站记入已确认名单。
 *
 * 端口注入，零 import。
 */

/**
 * @param {{
 *   pauseDownload: (id: any, cb: (ok: boolean) => void) => void,
 *   notify: { takenOverSimple: Function, exeConfirm: Function },
 *   auth: { setPending: Function },
 *   authPersist: Function,
 *   stat: { bumpOnce: Function },
 *   hold?: { arm: Function },
 *   hostOf: (url: string) => string,
 *   fileOfUrl: (url: string) => string,
 *   originOfUrl: (url: string) => string,
 *   siteKeyOfItem: (item: object) => string,
 *   dlUiTab: (item: object) => number | null,
 *   lastTopUrl: object,
 *   desktopPaused: (payload: object) => void,
 *   now: () => number,
 *   log: Function
 * }} p
 */
export function createConfirmFlow(p) {
  const notify = p.notify;
  const auth = p.auth;
  const stat = p.stat;
  const log = p.log || function () {};
  const now = p.now || function () { return Date.now(); };

  function confirm(item, tabId, reason, siteKey) {
    const host = p.hostOf(item.url) || '';
    const filename = item.filename || p.fileOfUrl(item.url) || '';

    p.pauseDownload(item.id, function (pausedOk) {
      const tid = (tabId != null && tabId >= 0) ? tabId : p.dlUiTab(item);

      if (!pausedOk) {
        try {
          if (tid != null && tid >= 0) {
            notify.takenOverSimple(tid, host, filename);
          }
        } catch (e) {}
        log('[auto-dl] 下载已被下载器接管，未弹确认条：' + item.url);
        return;
      }

      if (tid != null && tid >= 0) {
        try {
          auth.setPending(tid, {
            // 记住这条被暂停的下载 id —— 「继续下载」时直接 resume 它，而不是用 URL 重发一次请求
            id: (typeof item.id === 'number') ? item.id : null,
            url: item.url || '',
            filename: filename,
            host: host,
            origin: p.originOfUrl(p.lastTopUrl[tid] || ''),
            siteKey: siteKey || p.siteKeyOfItem(item),
            at: now()
          });
          p.authPersist();
        } catch (e) {}
      }

      /* 2026-12-14：把「这条暂停只等到什么时候」记一处。
         页面上的 30 秒计时器负责准时（到点发消息让后台取消），这里写进 storage.session
         的期限负责「页面关了 / 消息没送到」时的兜底（alarm 到点收尾，见 expire.js）。
         只在能归到标签页时记：桌面通知那条路没有页面条，用户可能过一阵才点按钮，
         自动取消会误伤。 */
      if (tid != null && tid >= 0 && p.hold && item.id != null) {
        try {
          p.hold.arm({
            id: item.id, tabId: tid, host: host, filename: filename,
            url: item.url || '', siteKey: siteKey || ''
          }, 30000);
        } catch (e) {}
      }

      if (tid != null && tid >= 0) {
        try {
          notify.exeConfirm(tid, {
            url: item.url || '', host: host, filename: filename,
            reason: reason || 'guard',
            // 前台据此加一句「这是该站第一次下载可执行文件」的说明
            siteFirst: !!siteKey
          });
        } catch (e) {}
      } else {
        // 实在归不到任何标签页（极端：无 referrer 的后台下载）→ 退回系统通知，别让用户一头雾水
        p.desktopPaused({ downloadId: item.id, host: host, filename: filename });
      }

      stat.bumpOnce();
      log('[auto-dl] 已暂停高危下载待确认（' + (reason || 'guard') + '）：' + item.url);
    });
  }

  return { confirm: confirm };
}
