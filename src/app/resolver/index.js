/*
 * src/app/resolver/index.js —— 「解析器跟随」的唯一对外出口（R-11）
 *
 * 一个工厂：createResolverFollow(env) → { follow, end, install }。
 * 纯判定（子请求像不像下载物 / 是否同站）在 src/domain/resolver/。
 * 删掉这个模块，拦截链只是少一条「探测隐藏载荷域」的旁路，主判定与下载拦截一行不改。
 */
export { createResolverFollow, RESOLVER_TIMEOUT_MS, RESOLVER_DEDUPE_MS } from './follow.js';
