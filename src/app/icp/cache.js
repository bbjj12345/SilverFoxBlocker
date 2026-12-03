/*
 * src/app/icp/cache.js —— 备案查询结果的进程内缓存（唯一的缓存容器）
 *
 * 只在后台 service worker 的存活期内有效（与旧实现相同，没有落盘）：
 * 备案信息以天计，24h 的进程内缓存已经足够，写 storage 反而多一条要迁移的持久化状态。
 * 「还新不新鲜」由 domain 的 isFresh 判定；这里只负责存取与淘汰最早的键。
 *
 * 端口注入：now / isFresh / overflowKey —— 本文件零 import。
 */

/**
 * @param {{ now: () => number,
 *           isFresh: (entry: object, now: number, okTtl?: number, failTtl?: number) => boolean,
 *           evictionKey: (count: number, firstKey: string|undefined, max?: number) => string|null,
 *           okTtl?: number, failTtl?: number, max?: number }} p
 */
export function createIcpCache(p) {
  const now = p.now;
  const isFresh = p.isFresh;
  const evictionKey = p.evictionKey;
  const okTtl = p.okTtl;
  const failTtl = p.failTtl;
  const max = p.max;
  const map = new Map();   // regDomain -> { r:{...}, ts:number }

  /** @returns {object|undefined} undefined = 没有可用结论（未缓存或已过期） */
  function get(domain) {
    const e = map.get(domain);
    if (!e) return undefined;
    if (isFresh(e, now(), okTtl, failTtl)) return e.r;
    return undefined;
  }

  function set(domain, r) {
    map.set(domain, { r: r, ts: now() });
    // 防止无界增长：与旧实现一致 —— 满了就淘汰最早插入的那一条
    const stale = evictionKey(map.size, map.keys().next().value, max);
    if (stale !== null) map.delete(stale);
  }

  return { get: get, set: set };
}
