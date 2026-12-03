/*
 * src/domain/icp/ratelimit.js —— 令牌桶的「放行判定」（纯函数）
 *
 * 为什么要限流：apihz 的公开 demo key 只有 10 次/分钟，被无谓消耗后整条核验路径都会失效。
 * 这里只回答「这次能不能发」，并把新的时间窗返回给调用方 —— 不持有状态、不读时钟，
 * 因此可以对着任意时间点做单测（状态在 src/app/icp/rate-limit.js）。
 */

export const RATE_WINDOW_MS = 60 * 1000;

/**
 * @param {number[]} stamps 该源最近的时间戳（可能含窗口外的旧值）
 * @param {number} now
 * @param {number} limit 每分钟上限；0 表示不限流
 * @param {number} [windowMs]
 * @returns {{ ok: boolean, stamps: number[] }} stamps 为窗口内的新数组（放行时已含本次）
 */
export function admit(stamps, now, limit, windowMs) {
  const win = windowMs == null ? RATE_WINDOW_MS : windowMs;
  const src = stamps || [];
  if (!limit) return { ok: true, stamps: src };
  const recent = [];
  for (let i = 0; i < src.length; i++) {
    if (now - src[i] < win) recent.push(src[i]);
  }
  if (recent.length >= limit) return { ok: false, stamps: recent };
  recent.push(now);
  return { ok: true, stamps: recent };
}
