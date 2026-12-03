/*
 * src/app/tabreturn/index.js —— 「返回来源页」域的编排出口（R-11）
 *
 * 两个工厂，彼此零 import：
 *   store         对照表（内存 + storage.session + 最多 20 条）
 *   closeReturn   「关自己并把焦点交回来源页」的编排，只认 store 与 tabs/windows 端口
 *
 * 删掉 closeReturn，store 原样可用（tabs handler 的 rememberReturnTab 仍生效，
 *   只是「返回上一页」退回浏览器的默认行为）；删掉 store，closeReturn 连编译都过不了，
 *   因为它唯一的输入就是对照表 —— 这是**真实依赖**，不算耦合，故不做成两个可独立存在的域。
 */
export { createReturnTabsStore } from './store.js';
export { createCloseReturn } from './close-return.js';
