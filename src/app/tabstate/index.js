/*
 * src/app/tabstate/index.js —— 会话状态域的编排出口（R-11）
 *
 * 目前只有一个工厂：storage.session 的读写 + 「完全放行」的同步内存镜像。
 * 纯判定与状态转移在 src/domain/tabstate/。
 * 将来若加「按标签批量清理」这类动作，另开工厂并列，不改 store。
 */
export { createTabStateStore } from './store.js';
