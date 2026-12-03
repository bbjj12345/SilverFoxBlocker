/*
 * src/domain/icp/cache-policy.js —— 备案查询结果的缓存时长判定（纯函数）
 *
 * 两级 TTL 的理由：
 *   · 有结论（queried:true，无论有备案还是明确无记录）缓存 24h —— 备案信息变化以天计；
 *   · 没问到答案（queried:false）只缓存 5 分钟 —— 否则接口抖一下，
 *     「盗用他人备案号」这条 55 分规则会连续 5 分钟不判。
 * 缓存容器在 src/app/icp/cache.js，这里只回答「这条还新鲜吗」。
 */

export const ICP_TTL_OK = 24 * 60 * 60 * 1000;   // 有结论
export const ICP_TTL_FAIL = 5 * 60 * 1000;       // 没答案
export const ICP_CACHE_MAX = 500;                // 防止无界增长

/** @param {{r:object, ts:number}} entry  @returns {boolean} 仍然新鲜 */
export function isFresh(entry, now, okTtl, failTtl) {
  if (!entry) return false;
  const ok = okTtl == null ? ICP_TTL_OK : okTtl;
  const fail = failTtl == null ? ICP_TTL_FAIL : failTtl;
  const ttl = (entry.r && entry.r.queried) ? ok : fail;
  return (now - entry.ts) < ttl;
}

/**
 * 缓存写满时该淘汰哪个键 —— 最早的插入项（Map 迭代顺序即插入顺序）。
 * 只收「条数 + 最早的键」，不收整个 keys 数组：每次写入都摊平 500 个键不值得。
 * @returns {string|null} null = 不用淘汰
 */
export function evictionKey(count, firstKey, max) {
  const cap = max == null ? ICP_CACHE_MAX : max;
  if (count <= cap) return null;
  return (firstKey === undefined) ? null : firstKey;
}
