/*
 * src/app/handlers/index.js —— 消息处理组的编排出口（R-11）
 *
 * 一组消息一个文件，彼此零 import：每组只认注入给它的端口，不认识别的组，
 *   也不认识 msg-schema（types 由编排层从 BY_HANDLER 取后传进 register）。
 * 删掉任意一个文件 = 删本文件一行导出 + 编排层一行注册，其余组一行不用改。
 *
 * 5.12 起逐组从 background.js 的 if/else 长链里搬出；每搬一组，
 *   tools/test-msg-schema.js 的「handler 双向锁定」会自动跟上（源码标记 → 表）。
 */
export { createDlBlacklistHandler } from './dl-blacklist.js';
export { createNotifyHandler } from './notify.js';
export { createRescueHandler } from './rescue.js';
export { createTabsHandler } from './tabs.js';
export { createVerdictHandler } from './verdict.js';
export { createDownloadHandler } from './download.js';
export { createIntelHandler } from './intel.js';
export { createCommunityHandler } from './community.js';
export { createAutoUpdateHandler } from './auto-update.js';
