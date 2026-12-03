/*
 * src/app/rdap/query.js —— 域名年龄查询的编排：rdap.org 引导 + 4s 超时 + 缓存
 *
 * 用 rdap.org 而不是各后缀的权威服务器：它会 302 到对应 RDAP 服务器且带 CORS，
 * 不需要维护一张「哪个后缀去哪个服务器」的表，也不会引入第三方代理。
 *
 * 4s 超时（原 6s）的取舍：域名年龄只是加分项，查不到引擎会优雅跳过，
 * 不值得让它把首屏判定拖到 6s 之外。
 *
 * 端口注入：cache / fetch / setTimeout / clearTimeout / createAbort / now —— 本文件零 import。
 */

const RDAP_BASE = 'https://rdap.org/domain/';
const TIMEOUT_MS = 4000;

/**
 * @param {{
 *   cache: { get: (d: string) => number|null|undefined, set: (d: string, days: number|null) => void },
 *   fetch: (url: string, opt?: object) => Promise<any>,
 *   setTimeout: Function, clearTimeout: Function,
 *   createAbort: () => { signal: any, abort: Function },
 *   now: () => number,
 *   daysFromRdap: (json: any, now: number) => number|null,
 *   base?: string, timeoutMs?: number
 * }} p
 */
export function createDomainAgeQuery(p) {
  const cache = p.cache;
  const fetchImpl = p.fetch;
  const setTimeoutImpl = p.setTimeout;
  const clearTimeoutImpl = p.clearTimeout;
  const createAbort = p.createAbort;
  const now = p.now;
  const daysFromRdap = p.daysFromRdap;
  const base = p.base || RDAP_BASE;
  const TIMEOUT = p.timeoutMs || TIMEOUT_MS;

  /**
   * @returns {Promise<number|null>} 天数；null = 查不到（网络 / CORS / 后缀不支持 / 无注册事件）
   */
  function query(domain) {
    if (!domain) return Promise.resolve(null);
    const cached = cache.get(domain);
    if (cached !== undefined) return Promise.resolve(cached);

    let days = null;
    let timer = null;
    try {
      const ctrl = createAbort();
      timer = setTimeoutImpl(function () { try { ctrl.abort(); } catch (e) {} }, TIMEOUT);
      return fetchImpl(base + encodeURIComponent(domain), {
        redirect: 'follow', signal: ctrl.signal, cache: 'no-store'
      })
        .then(function (resp) {
          // 与旧实现一致：只要拿到响应就清定时器（后面 json 解析炸了也不该再 abort）
          clearTimeoutImpl(timer);
          if (!resp.ok) return null;
          return resp.json();
        })
        .then(function (json) {
          if (json) days = daysFromRdap(json, now());
        })
        .catch(function () {
          // RDAP 不可用 / 被中止 / 非 JSON → 保持 null，优雅跳过
        })
        .then(function () {
          cache.set(domain, days);
          return days;
        });
    } catch (e) {
      cache.set(domain, null);
      return Promise.resolve(null);
    }
  }

  return { query: query };
}
