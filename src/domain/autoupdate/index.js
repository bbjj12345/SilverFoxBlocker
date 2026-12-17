/*
 * src/domain/autoupdate/index.js —— 自动更新领域出口（R-11：模块目录只暴露 index.js）
 *
 * 只有纯逻辑：版本比较与云端名单结构判定。所有宿主交互（fetch / storage / 通知 /
 * 闹钟）都在 src/app/autoupdate/** 里，由 background.js 注入端口编排。
 */
export { normTag, cmpVersion } from './version.js';
// 旧：export { extractDomains, sameList } from './cloud.js';
export {
  extractDomains, sameList,
  cloudDateOf, cloudVersionOf, cloudVersionOlder, cloudStoredVersion
} from './cloud.js';
export { normalizeCorrectSites } from './correct.js';
