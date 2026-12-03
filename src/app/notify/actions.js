/*
 * src/app/notify/actions.js —— 通知按钮点下去做什么（5.4 通知域）
 *
 * 下沉前这段逻辑长这样（678-694 行）：一个 onButtonClicked 监听器里
 *   nid.indexOf('sf-exe-') → slice → /^\d+$/ → clear → btnIndex 0 就 resume，否则 cancel。
 * 也就是说「id 怎么编」在 653 行（创建）、「id 怎么解」在 681 行（点击），
 * 中间隔着一个函数边界 —— 改 id 格式必须记得改两处，正是 C-0 要杜绝的形态。
 *
 * 现在编解码共用编排层注入的 EXE_PREFIX；本模块只负责「把点击翻译成一次动作」，
 * resume / cancel / clear 全是注入端口，它不知道下载怎么恢复、也不知道名单怎么写。
 */
export function createExeNotificationActions(port) {
  const p = port || {};
  const EXE_PREFIX = p.EXE_PREFIX || 'sf-exe-';
  const clear = p.clear || function () {};
  const resume = p.resume || function () {};
  const cancel = p.cancel || function () {};

  /**
   * 处理一次通知按钮点击。
   * @returns {boolean} 是否由本模块接手（false = 不是这类通知，交回路由器）
   */
  function button(nid, btnIndex) {
    if (typeof nid !== 'string' || nid.indexOf(EXE_PREFIX) !== 0) return false;
    const raw = nid.slice(EXE_PREFIX.length);
    const dlId = /^\d+$/.test(raw) ? Number(raw) : null;
    // ★ 顺序与原实现一致：先清通知，再判断能不能恢复
    clear(nid, true);
    if (dlId == null) return true;
    if (btnIndex === 0) {
      // 继续下载：resume 同一条下载（不新建请求）。resume 不成立说明它已被下载器接管/已完成，
      // 这时什么都不做 —— 用户要的文件已经在别处，不要再凭空下第二次。
      resume(dlId, function () {});
    } else {
      // 保持拦截：取消 + 擦除，语义与页面内确认条的「保持拦截」一致
      cancel(dlId);
    }
    return true;
  }

  return { button: button };
}
