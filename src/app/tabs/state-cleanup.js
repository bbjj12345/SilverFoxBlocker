/*
 * src/app/tabs/state-cleanup.js —— 标签关闭时的会话状态清理（第 5 步 5.4）
 *
 * 来源：background.js 原 5768-5782。标签关闭时清掉它的 URL/时间/闸门/判定表，
 * 并把 dangerTabs 里的对应项从 storage.session 删除。
 *
 * 为什么用回调而不是直接读全局对象：要清的 7 张表全是编排层的 single source，
 * 且与闸门状态机共用。让本模块直接 import/引用它们 = 「改 A 必须记得改 B」。
 * 改为注入 clearTab(tabId) 一个回调 —— 清哪些表、怎么清，仍归编排层，
 * 本模块只负责「onRemoved 事件到来时调一次」。删掉本模块，编排层自己注册
 * 监听器即可，无需改任何状态代码（C-0）。
 *
 * 与 auth-lifecycle.js 是同层兄弟、彼此零 import：两者都监听 onRemoved，
 * 但清的是不同的表（授权表 vs URL/闸门表），互不依赖、顺序无关。
 */
'use strict';

export function createStateCleanup(opts) {
  const PF = opts.PF;
  const clearTab = opts.clearTab;    // (tabId) => void，编排层提供，负责清所有会话表与 dangerTabs
  const tab = PF && PF.tabs;

  function install() {
    try {
      if (tab && tab.onRemoved) {
        tab.onRemoved.addListener(function (tabId) { clearTab(tabId); });
      }
    } catch (e) {}
  }

  return { install: install };
}
