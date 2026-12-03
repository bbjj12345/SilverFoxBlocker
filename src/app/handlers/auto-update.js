// >>> handler: auto-update
/*
 * src/app/handlers/auto-update.js —— 四条「自动更新」消息（5.12 第九组搬运）
 *
 * 这一组本来就是独立注册的（不在那条 if/else 长链里），搬出来只是为了统一：
 *   九组都以 create*Handler(ports) 的形状装配，消息表里只有一处 types 来源。
 *
 * 五个动作本体早就在 src/app/autoupdate/（5.3 拆成六个零 import 的工厂），
 *   这里只是消息到动作的接线，判定与副作用一概不碰。
 *
 * 端口注入 —— 本文件零 import：
 *   checkUpdate(force) -> Promise<res>     检查一次（true=用户点「立即检查」，false=定时问一句）
 *   cloudSync(force)   -> Promise<res>     云端名单同步一次（true = 用户手动触发）
 *   normTag(s) -> string                   版本号归一（比较用的键）
 *   record(tag, current)                   记录最新版本（徽标 / 通知的单一出口）
 */
export function createAutoUpdateHandler(p) {
  return function handleAutoUpdateMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    if (msg.type === 'SF_AUTO_CHECK_NOW') {
      p.checkUpdate(true).then(function (r) { try { sendResponse(r); } catch (e) {} });
      return true;
    }

    if (msg.type === 'SF_AUTO_CHECK_IF_DUE') {
      p.checkUpdate(false).then(function (r) { try { sendResponse(r || { ok: true }); } catch (e) {} });
      return true;
    }

    if (msg.type === 'SF_AUTO_CLOUD_NOW') {
      p.cloudSync(true).then(function (r) { try { sendResponse(r); } catch (e) {} });
      return true;
    }

    if (msg.type === 'SF_UPDATE_NOTIFY') {
      // 设置页手动查到版本：记录 / 徽标 / 通知与自动检查共用 record（单一出口）。
      // 手动路径不写「上次成功时间」，所以不传 afterWrite。
      const tag = p.normTag(msg.latest || '');
      if (tag) {
        p.record(tag, msg.current || '');
        try { sendResponse({ ok: true }); } catch (e) {}
      } else {
        try { sendResponse({ ok: false }); } catch (e) {}
      }
      return true;
    }

    return;
  };
}
