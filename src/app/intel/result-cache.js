/*
 * src/app/intel/result-cache.js —— 威胁情报「查询结果」的进程内缓存（5.12）
 *
 * 为什么单独一个工厂：以前它是 background.js 里的 `const _intelCache = {}` 加两行
 *   手写 TTL 判断，跟源管理（app/intel/sources）没关系 —— 缓的是**查询结论**，
 *   不是名单数据。两者混在一处，会让人以为「清名单要顺带清结果」。
 *
 * 取舍（与旧实现逐字一致）：
 *   · 过期**不删除**，只当没有；下一次 put 覆盖。删除多一步，收益只是省几个字节。
 *   · 空 host 不写也不读 —— 旧实现里空 host 那条路径根本不走到缓存。
 *   · 只按 host 记账，不含 URL：同域不同页共用一份结论（与旧 cacheKey 一致）。
 *
 * 本文件零 import、零宿主 API：ttl 与 now 都可注入，可在 Node 直跑。
 */
export const INTEL_RESULT_TTL_MS = 10 * 60 * 1000;

/**
 * @param {{ ttl?: number, now?: () => number }} [p]
 */
export function createResultCache(p) {
  const o = p || {};
  const ttl = Number(o.ttl) > 0 ? Number(o.ttl) : INTEL_RESULT_TTL_MS;
  const now = typeof o.now === 'function' ? o.now : function () { return Date.now(); };
  const map = Object.create(null);

  /** 命中则返回 { t, r, e }；过期或没有返回 null */
  function get(host) {
    if (!host) return null;
    const e = map[host];
    if (!e) return null;
    return (now() - e.t) < ttl ? e : null;
  }

  function put(host, results, errors) {
    if (!host) return;
    map[host] = { t: now(), r: results, e: errors };
  }

  return { get: get, put: put };
}
