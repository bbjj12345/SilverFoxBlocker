/*
 * src/domain/icp/index.js —— 备案核验的纯逻辑出口（R-11）
 *
 * 这里只有算：供应商协议适配（怎么拼 URL、怎么三态判定）、缓存新鲜度、令牌桶放行。
 *   发请求 / 记时 / 中止 / 持有缓存与计数窗口全在 src/app/icp/ —— 那层靠注入端口组合。
 *
 * 上游的中文应答文案不在本层（R-1：领域层零 CJK），以数据形式放在
 *   src/data/icp-providers.js，本层只引用其中的标记做比较。
 */
export { ICP_PROVIDERS } from './providers.js';
export { ICP_TTL_OK, ICP_TTL_FAIL, ICP_CACHE_MAX, isFresh, evictionKey } from './cache-policy.js';
export { admit } from './ratelimit.js';
