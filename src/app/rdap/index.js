/*
 * src/app/rdap/index.js —— 域名年龄查询的编排出口（R-11）
 *
 * 两个工厂彼此零 import：
 *   cache  进程内结果缓存（FIFO，单级 6h TTL）
 *   query  rdap.org 引导 + 4s 超时 + 落缓存
 * 删掉任意一个，另一个不用改。
 */
export { createAgeCache } from './cache.js';
export { createDomainAgeQuery } from './query.js';
