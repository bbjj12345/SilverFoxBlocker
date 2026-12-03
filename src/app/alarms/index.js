/*
 * src/app/alarms/index.js —— 闹钟域的唯一对外出口（R-11）
 *
 * registry（名字 → 处理器）与 schedule（幂等建/删）彼此零 import：
 * 删掉 registry，调度照旧能把闹钟建起来；删掉 schedule，查表照旧能分派。
 * 唯一的接线点（谁把谁接上）在 background.js。
 */
export { createAlarmRegistry } from './registry.js';
export { createAlarmScheduler } from './schedule.js';
