/*
 * src/domain/intel/index.js —— 情报源领域层唯一出口（R-11）
 *
 * 三个文件都是纯计算，零宿主、零 CJK 文案（R-1 / R-2a）：
 *   domain-hit   —— 域名 + 父域回溯（明文集合与位图共用）
 *   bloom        —— 布隆哈希 / 置位 / 查询
 *   feed-parse   —— 名单文本 → 域名数组
 * 名单的抓取、存储、并发锁、进度广播全在 src/app/intel/ 的各个源里，不在这里。
 */
export { domainHit, domainHitWith } from './domain-hit.js';
export { hashInto, bloomSetAt, bloomTestAt } from './bloom.js';
export { parseDomainLines } from './feed-parse.js';
/* 5.28：FoxAPI 响应字段归一（`official` 必须是 boolean）。协议约定，不是编排。 */
export { normalizeFoxLookup } from './fox-lookup.js';
