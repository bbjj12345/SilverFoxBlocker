/**
 * 页内提示（原 background.js 的 safeTabMsg + 各处散装消息体）
 *
 * 把「拦截下载相关的消息形状」收到一处：type + 字段只在这里写一次。
 *   以前同一条 sf-dl-taken-over 在 confirm 和 cancel 里各拼一次（字段还不一样），
 *   改契约要同时改两处，漏一处就是「页面收不到提示」。
 *
 * 为什么仍保留 tabMsg 这个原语：拦截动作里还有几处直接发自定义消息，
 *   它们要的是「把 lastError 吃掉」这个能力，不是某条具体消息。
 *
 * 端口注入（tabs / runtime），零 import。所有方法对 null tabId、空数组、
 *   异常宿主都静默容忍 —— 原实现的 try/catch 是行为的一部分，不是防御性冗余。
 */

/**
 * @param {{ tabs: { sendMessage: Function }, runtime: { lastError: any } }} p
 */
export function createDlNotifier(p) {
  const tabs = p.tabs;
  const runtime = p.runtime;

  /** 安全地向内容脚本发消息：显式消费 lastError，避免控制台刷屏（try/catch 抓不到异步 lastError） */
  function tabMsg(tabId, msg) {
    if (tabId == null) return;
    try { tabs.sendMessage(tabId, msg, function () { void runtime.lastError; }); } catch (e) {}
  }

  function each(tabIds, fn) {
    (tabIds || []).filter(function (t) { return t != null && t >= 0; }).forEach(fn);
  }

  /** 静默拦截的页内提示：分析期报「正在检查」，其余报「已拦截」 */
  function blockHint(tabId, host, filename, reason) {
    tabMsg(tabId, {
      type: (reason === 'analysis') ? 'sf-dl-checking' : 'sf-auto-dl-blocked',
      host: host,
      filename: filename || '',
      reason: reason || 'auto'
    });
  }

  /** 「已被下载器接管」：只有 confirm 那条路径用（字段比 cancel 的少 url / stage） */
  function takenOverSimple(tabId, host, filename) {
    tabMsg(tabId, { type: 'sf-dl-taken-over', host: host, filename: filename });
  }

  /** 「已被下载器接管」：cancel 那条路径用，带 url 与阶段 */
  function takenOver(tabIds, host, url, filename, stage) {
    each(tabIds, function (tid) {
      tabMsg(tid, {
        type: 'sf-dl-taken-over', host: host, url: url, filename: filename,
        stage: (stage || 'cancel-failed')
      });
    });
  }

  /** 高危文件已暂停，等用户点「继续下载 / 保持拦截」 */
  function exeConfirm(tabId, payload) {
    tabMsg(tabId, {
      type: 'sf-exe-confirm',
      url: payload.url || '',
      host: payload.host || '',
      filename: payload.filename || '',
      reason: payload.reason || 'guard',
      // 前台据此加一句「这是该站第一次下载可执行文件」的说明
      siteFirst: !!payload.siteFirst
    });
  }

  /** 判定为「用户意图」而放行时的轻提示（只告知、不拦截） */
  function allowNote(tabId, host, filename, reason) {
    tabMsg(tabId, { type: 'sf-allow-note', host: host, filename: filename, reason: reason });
  }

  /**
   * 2026-12-14：暂停后的 30 秒期限到点，结果回推页面。
   * stage: 'cancelled'（已取消）/ 'complete'（已经下完了）/ 'gone'（被下载器接走）/ 其它失败原因。
   * 三种结果对用户的含义完全不同，所以都走同一条消息、由前台按 stage 选文案。
   */
  function holdExpired(tabId, host, filename, stage) {
    tabMsg(tabId, {
      type: 'sf-dl-timeout-cancelled',
      host: host, filename: filename || '',
      stage: stage || 'cancelled'
    });
  }

  /** 学到新的载荷域名（回一条 toast，让用户能区分「没学到」和「学到了没提示」） */
  function learned(tabIds, host, via) {
    each(tabIds, function (tid) {
      try { tabMsg(tid, { type: 'sf-dl-learned', host: host, via: via }); } catch (e) {}
    });
  }

  /** 真的拦住了：在发起下载的页面里弹「已拦截」 */
  function blocked(tabIds, host, url, filename, extBlock) {
    each(tabIds, function (tid) {
      try {
        tabMsg(tid, {
          type: extBlock ? 'sf-dl-ext-blocked' : 'sf-download-blocked',
          host: host, url: url, filename: filename
        });
      } catch (e) {}
    });
  }

  return {
    tabMsg: tabMsg,
    blockHint: blockHint,
    takenOverSimple: takenOverSimple,
    takenOver: takenOver,
    exeConfirm: exeConfirm,
    allowNote: allowNote,
    holdExpired: holdExpired,
    learned: learned,
    blocked: blocked
  };
}
