// >>> handler: dl-blacklist
/*
 * src/app/handlers/dl-blacklist.js —— 「自动学习的下载黑名单」四条消息（5.12 第一组搬运）
 *
 * 为什么先搬这一组：四条消息只依赖 DL_BL.store 一个端口，没有任何闭包共享
 *   （不需要 lastTopUrl / _gate / sendResponse 包装），是验证「按 handler 整段搬运」
 *   机制的最小样本。其余六组都要先抽共享状态，留到后面逐组做。
 *
 * 状态读写本来就已经收口到 DL_BL.store（5.8）：以前这四条消息直接摸 _dlBl / _dlBlSave，
 *   等于让设置页也成为「一半状态的所有者」。现在列 / 删 / 清只有一个出口。
 *
 * 端口注入：store —— 本文件零 import，也不认识 msg-schema（types 由编排层从 BY_HANDLER 取）。
 */

/**
 * @param {{ store: { domains: Function, entries: Function, remove: Function, clear: Function } }} p
 * @returns {(msg: any, sender: any, sendResponse: Function) => boolean|undefined}
 */
export function createDlBlacklistHandler(p) {
  const store = p.store;

  return function handleDlBlacklistMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    if (msg.type === 'sf-dl-blacklist') {
      // 内容脚本取全量载荷域名列表（纯本地读取，无外部请求），用于给页面下载链接加分
      store.domains().then(function (domains) {
        try { sendResponse({ domains: domains || [] }); } catch (e) {}
      }).catch(function () { try { sendResponse({ domains: [] }); } catch (e) {} });
      return true;
    }

    if (msg.type === 'sf-dl-bl-list') {
      // 设置页取带元数据的完整列表（便于用户核查与逐条删除）。排序在 store 里做，
      //   避免「同一份数据两处各排一次、哪天排序规则改了只改一处」。
      store.entries().then(function (items) {
        try { sendResponse({ items: items || [] }); } catch (e) {}
      }).catch(function () { try { sendResponse({ items: [] }); } catch (e) {} });
      return true;
    }

    if (msg.type === 'sf-dl-bl-remove') {
      store.remove(String(msg.domain || '').toLowerCase()).then(function () {
        try { sendResponse({ ok: true }); } catch (e) {}
      }).catch(function () { try { sendResponse({ ok: false }); } catch (e) {} });
      return true;
    }

    if (msg.type === 'sf-dl-bl-clear') {
      store.clear().then(function () {
        try { sendResponse({ ok: true }); } catch (e) {}
      }).catch(function () { try { sendResponse({ ok: false }); } catch (e) {} });
      return true;
    }

    // 不是本组的消息：不认领（router 会继续问下一批 handler）
    return;
  };
}
