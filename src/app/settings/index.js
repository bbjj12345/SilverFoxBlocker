/*
 * src/app/settings/index.js —— 设置域的编排出口（R-11）
 *
 * 目前只有一个工厂：storage.sync 读取 + 进程内缓存 + 失效 + 安装时补默认值。
 * 合并规则与失效判据在 src/domain/settings/。
 * 将来若加「按区导出 / 迁移」这类动作，另开工厂并列，不改 store。
 */
export { createSettingsStore } from './store.js';
