/*
 * src/app/dl-learn/index.js —— 「自动学习的下载黑名单」编排出口（R-11）
 *
 * 纯计算在 src/domain/dl-learn/（抠 URL / 解 token / 记账键 / 淘汰判定）。
 * 这里只做「谁调谁」的编排与宿主端口注入，五个工厂彼此零 import：
 *   log        判定日志（console + storage 双写，最近 40 条）
 *   store      黑名单的唯一状态出口（load / prune / upsert / has / entries / remove / clear）
 *   fetchFollow 跟随一次跳转拿终点（只读 res.url，立刻丢弃 body）
 *   learn      统一入库入口 + 单条记账（add，resolver 那条路也用）
 *   sniff      页面嗅探落库（不做 fetch 跟随、不覆盖 from）
 *
 * 删掉任意一个，其余代码一行不用改 —— 这是 MoFI 的判据。
 * 本文件不读 self / window / chrome，宿主能力全部由调用方注入。
 */
export { createLearnLog } from './log.js';
export { createDlBlacklist } from './store.js';
export { createFetchFollower } from './fetch-follow.js';
export { createLearner } from './learn.js';
export { createSniffer } from './sniff.js';
