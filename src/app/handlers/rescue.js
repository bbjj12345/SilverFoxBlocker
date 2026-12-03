// >>> handler: rescue
/*
 * src/app/handlers/rescue.js —— 「银狐急救」抓取急救箱直链（5.12 第三组搬运）
 *
 * 为什么要经后台：内容脚本受 CORS 限制（360 / 火绒的下载站都不带允许跨域的响应头），
 *   后台有 host_permissions 才能读页面并拿到真实直链。
 *
 * 端口的形状刻意做成「失败也用 resolve」：sfHandleFetchRescue 内部自己把
 *   「找不到直链 / 页面改版」转成 {ok:false, error}，这里只兜「它自己抛异常」。
 *
 * 端口注入：handleFetchRescue(msg) -> Promise<res> —— 本文件零 import。
 */
export function createRescueHandler(p) {
  const handleFetchRescue = p.handleFetchRescue;

  return function handleRescueMsg(msg, sender, sendResponse) {
    if (!msg) return;
    if (msg.type === 'SF_FETCH_RESCUE') {
      handleFetchRescue(msg).then(function (res) {
        try { sendResponse(res); } catch (e) {}
      }).catch(function (err) {
        try { sendResponse({ ok: false, error: (err && err.message) || 'fetch_failed' }); } catch (e2) {}
      });
      return true;   // 异步回执
    }
  };
}
