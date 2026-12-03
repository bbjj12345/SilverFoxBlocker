/**
 * 跟随一次跳转拿重定向终点（原 background.js 的 _dlResolveByFetch）
 *
 * 为什么需要：「解析器跟随」（开不可见标签页）要靠内容脚本触发，Firefox 上不一定发得出去；
 *   token 也随时可能换成加密格式。这里用后台 fetch 跟随一次：res.url 就是重定向链的终点，
 *   只取地址、不读内容（拿到响应头就 cancel body + abort），credentials=omit（不带 Cookie）。
 *
 * 受「运行时取链探测（解析器跟随）」开关控制，与开标签页那条路同口径；同一 URL 60s 内只跟随一次。
 *
 * 端口注入（fetch / AbortController / setTimeout / clearTimeout / now），零 import。
 */

/**
 * @param {{
 *   fetch: Function,
 *   createAbortController: () => { signal: any, abort: Function },
 *   setTimeout: Function,
 *   clearTimeout: Function,
 *   now: () => number,
 *   timeoutMs?: number,
 *   dedupeMs?: number
 * }} p
 */
export function createFetchFollower(p) {
  const fetchFn = p.fetch;
  const createAbort = p.createAbortController;
  const setTimeoutFn = p.setTimeout;
  const clearTimeoutFn = p.clearTimeout;
  const now = p.now || function () { return Date.now(); };
  const TIMEOUT = p.timeoutMs || 6000;
  const DEDUPE = p.dedupeMs || 60000;

  const cache = new Map();   // url -> { t, host }

  function resolve(url) {
    const raw = String(url || '');
    if (!/^https?:\/\//i.test(raw)) return Promise.resolve('');
    const t0 = now();
    const prev = cache.get(raw);
    if (prev && t0 - prev.t < DEDUPE) return Promise.resolve(prev.host || '');

    let ctrl = null, timer = null;
    try { ctrl = createAbort(); } catch (e) { return Promise.resolve(''); }
    timer = setTimeoutFn(function () { try { ctrl.abort(); } catch (e) {} }, TIMEOUT);

    const done = function (h) {
      try { clearTimeoutFn(timer); } catch (e) {}
      cache.set(raw, { t: t0, host: h || '' });
      return h || '';
    };

    return fetchFn(raw, {
      method: 'GET', redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: ctrl.signal
    }).then(function (res) {
      const finalUrl = String((res && res.url) || '');
      try { if (res && res.body && res.body.cancel) res.body.cancel(); } catch (e) {}
      try { ctrl.abort(); } catch (e) {}
      let h = '';
      try { h = new URL(finalUrl).hostname.toLowerCase(); } catch (e) {}
      return done(h);
    }).catch(function () { return done(''); });
  }

  return { resolve: resolve };
}
