/*
 * src/app/tabs/index.js —— 标签页域的唯一对外出口（R-11）
 *
 * 两个工厂彼此零 import、各自监听 onRemoved 但清的是不同的表：
 *   auth-lifecycle —— 授权表（撤销 / 清空 / opener）
 *   state-cleanup  —— URL / 时间 / 闸门 / 判定表（经 clearTab 回调）
 * 删掉任意一个，另一个一行不改（C-0）。装配与接线全在 background.js。
 */
export { createAuthLifecycle } from './auth-lifecycle.js';
export { createStateCleanup } from './state-cleanup.js';
