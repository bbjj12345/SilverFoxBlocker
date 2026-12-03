/*
 * src/app/tabs/auth-lifecycle.js —— 下载授权的标签生命周期接线（第 5 步 5.4）
 *
 * 来源：background.js 原 414-439。三件与「标签页」绑定、与授权模型有关的事：
 *   onUpdated(status=loading) → 撤销该 tab 授权（刷新即失忆）
 *   onRemoved                → 清空该 tab 的授权/opener 映射并落盘
 *   onCreated                → 记下 openerTabId（子标签继承的来源）
 *
 * 为什么只收三个回调，而不是整个 auth 模型（2026-12-01 修正）：
 *   旧实现里「撤销授权」不是裸调 auth.revoke()，而是走 `_authRevoke` =
 *   `if (auth.revoke(tabId)) _authPersist()` —— **有变更就必须落盘**。
 *   初版让本模块直接拿 auth 模型调 revoke，于是这条规则漏在模块外：
 *   刷新页面时内存里的授权撤销了，storage.session 里的旧授权没删；
 *   MV3 worker 休眠后 _authHydrate 又把它读回来 →「刷新即失忆」失效。
 *   同时编排层的 `_authRevoke` 变成死代码，一处规则变成两处各管一半。
 *   现在只做「事件 → 回调」，规则与副作用全留在编排层，单一归属。
 *
 * 与 state-cleanup.js 是同层兄弟、彼此零 import：一个是授权表生命周期，
 * 一个是闸门/URL 记账表的清理，删掉其一另一个照常工作（C-0）。
 */
'use strict';

export function createAuthLifecycle(opts) {
  const PF = opts.PF;
  const onNavigate = opts.onNavigate;   // (tabId) 页面开始导航 → 撤销授权（含落盘）
  const onClose = opts.onClose;         // (tabId) 标签关闭 → 清空该 tab 授权（含落盘）
  const onOpen = opts.onOpen;           // (tab)   新标签 → 记 opener
  const tab = PF && PF.tabs;

  function install() {
    try {
      if (tab && tab.onUpdated && typeof onNavigate === 'function') {
        tab.onUpdated.addListener(function (tabId, info) {
          if (info && info.status === 'loading') onNavigate(tabId);
        });
      }
    } catch (e) {}
    try {
      if (tab && tab.onRemoved && typeof onClose === 'function') {
        tab.onRemoved.addListener(function (tabId) { onClose(tabId); });
      }
    } catch (e) {}
    try {
      if (tab && tab.onCreated && typeof onOpen === 'function') {
        tab.onCreated.addListener(function (t) { onOpen(t); });
      }
    } catch (e) {}
  }

  return { install: install };
}
