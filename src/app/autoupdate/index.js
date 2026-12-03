/*
 * src/app/autoupdate/index.js —— 自动更新 app 层唯一出口（R-11）
 *
 * 五块能力彼此零 import：
 *   config  常量表
 *   ports   宿主端口（flags / fetchJson）
 *   badge   工具栏徽标
 *   notify  系统通知
 *   check   版本检查编排（注入 badge / notify / flags / fetchJson）
 *   cloud   名单同步编排（注入 flags / fetchJson / 清洗回调）
 * 谁持有单轮锁、谁在闸门跳过时还原徽标，都由各自的 createXxx 内部决定；
 * 顶层如何组合它们，由 entries/background.js（编排者）回答。
 * 本目录不 import 上级/平级的其他 app 模块，只依赖 domain/autoupdate 的纯逻辑。
 */
export * from './config.js';
export { createFlags, createFetchJson } from './ports.js';
export { createBadge } from './badge.js';
export { createNotify } from './notify.js';
export { createCheck } from './check.js';
export { createCloudSync } from './cloud.js';
