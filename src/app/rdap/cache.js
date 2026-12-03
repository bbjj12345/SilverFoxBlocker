/*
 * src/app/rdap/cache.js —— 域名年龄的进程内缓存（FIFO 淘汰，单级 TTL）
 *
 * 与 src/app/icp/cache.js 形状相同但**刻意不合并**：
 *   · 淘汰语义必须是 FIFO（旧实现满了删最早插入项），kernel 里的 LRU 会在命中时换序 → 淘汰对象不同；
 *   · ICP 是「成功 24h / 失败 5min」两级 TTL，这里是单级 6h；合并后任一方改策略都会牵动另一方；
 *   · 两个缓存服务于完全不同的判定（备案核验 vs 域名年龄加分），没有任何共享状态。
 * 复制 30 行换「删一个模块另一个不用改」，符合 C-0 的判据。
 *
 * 端口注入：now / isFresh 语义内联（单级 TTL 不需要外部策略函数）。
 */

/**
 * @param {{ now: () => number, ttl?: number, max?: number }} p
 */
export function createAgeCache(p) {
  const now = p.now;
  const TTL = p.ttl || (6 * 60 * 60 * 1000);
  const MAX = p.max || 500;
  const map = new Map();   // regDomain -> { days: number|null, ts: number }

  /** @returns {number|null|undefined} undefined = 未缓存；null = 已查但无数据 */
  function get(domain) {
    const e = map.get(domain);
    if (e && (now() - e.ts) < TTL) return e.days;
    return undefined;
  }

  function set(domain, days) {
    map.set(domain, { days: days, ts: now() });
    if (map.size > MAX) {
      const first = map.keys().next().value;
      if (first !== undefined) map.delete(first);
    }
  }

  return { get: get, set: set };
}
