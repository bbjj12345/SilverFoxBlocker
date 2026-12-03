/*
 * src/app/icp/index.js —— 备案核验的编排出口（R-11）
 *
 * 三个工厂彼此零 import，组合关系由装配者（background.js）显式接线：
 *   cache     结果缓存容器（TTL 判定在 domain）
 *   rateLimit 每源令牌桶状态（放行判定在 domain）
 *   query     对冲查询编排（把上面两个 + 供应商表 + fetch 组合起来）
 *
 * 删掉任意一个，其余两个一行不用改 —— 这是 MoFI 的判据。
 * 本文件不读 self / window / chrome，宿主能力全部由调用方注入。
 */
export { createIcpCache } from './cache.js';
export { createIcpRateLimiter } from './rate-limit.js';
export { createIcpQuery } from './query.js';
