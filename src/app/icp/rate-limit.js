/*
 * src/app/icp/rate-limit.js —— 令牌桶的「状态容器」（每个源一个滑动窗口）
 *
 * 判定在 domain 的 admit()；这里只保存每个源最近一分钟的时间戳。
 * 为什么要按源分开：uapis 不限流（rateLimitPerMin:0），apihz 只有 10 次/分钟，
 * 共用窗口会让不限流的那一方把另一方的额度吃光。
 *
 * 端口注入：now / admit —— 本文件零 import。
 */

/**
 * @param {{ now: () => number,
 *           admit: (stamps: number[], now: number, limit: number) => { ok: boolean, stamps: number[] } }} p
 */
export function createIcpRateLimiter(p) {
  const now = p.now;
  const admit = p.admit;
  const win = new Map();   // providerName -> number[]

  /** @returns {boolean} 本次是否放行（放行即已占一个额度） */
  function acquire(name, limit) {
    if (!limit) return true;                       // 0 = 不限流，不必记账
    const r = admit(win.get(name) || [], now(), limit);
    win.set(name, r.stamps);
    return r.ok;
  }

  function reset() { win.clear(); }

  return { acquire: acquire, reset: reset };
}
