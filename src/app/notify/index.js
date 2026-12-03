/*
 * src/app/notify/index.js —— 通知域的唯一对外出口（R-11）
 *
 * desktop / actions / router 三者彼此零 import：
 *   desktop —— 造通知（文案与 id 编码）
 *   actions —— 点击翻译成 resume/cancel
 *   router  —— 事件按前缀分发给处理器
 * 删掉任意一个，另外两个一行不改；唯一接线点是 background.js。
 */
export { createDesktopNotifier } from './desktop.js';
export { createExeNotificationActions } from './actions.js';
export { createNotificationRouter } from './router.js';
