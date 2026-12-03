/*
 * src/app/stats/index.js —— 统计域的编排出口（R-11）
 *
 * 目前只有一个工厂：统计对象的读写出口。纯计算（去重 / 计数 / 列表维护）在
 *   src/domain/stats/，本层只负责 storage 的读改写。
 * 将来若加「每日清零」或「导出」等动作，另开一个工厂并列存在，不改 store。
 */
export { createStatsStore } from './store.js';
