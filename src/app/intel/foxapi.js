/*
 * src/app/intel/foxapi.js —— 银狐防护云端名单（FoxAPI）的查询编排
 *
 * 它**刻意不是**一个 threat-intel provider：
 *   · 不渲染横幅（用户要求「开启后不显示横幅，只作为评分判据」）；
 *   · 返回的不是「恶意/不恶意」，而是「这个域名在合作者的云端官网/信任名单里吗」，
 *     由内容脚本并入评分（official:false → +45 分），所以走独立消息。
 *
 * 这个模块只做四件事（缓存 / 限流 / 取 Key / 发请求），删掉它 handler 只是少一个端口：
 *   ① 10 分钟单域名缓存（免费额度约 2 次/秒，站内导航会反复问同一个域名）；
 *   ② 串行队列 + 最小间隔 1s（多个 tab 并发过来时摊平，不触发对方限流）；
 *   ③ Key 只从设置里取，密文先解密；请求头携带，绝不进 URL / 日志；
 *   ④ 响应归一交给领域层（src/domain/intel/fox-lookup.js），这里只判 HTTP 与异常类型。
 *
 * 端口全部注入（fetch / now / setTimeout / AbortController / getSettings …）：
 *   于是「限流是否真的生效」「超时会不会挂住」都能在 Node 里用假时钟验证，
 *   不必真打网络、也不必真等 1 秒。
 */

import { normalizeFoxLookup } from '../../domain/intel/fox-lookup.js';

/**
 * @param {object} env
 * @param {Function} env.fetch
 * @param {Function} env.getSettings            返回 Promise<settings>
 * @param {Function} [env.looksEncrypted]       是否为本扩展的密文（另一个 script 提供，可能缺失）
 * @param {Function} [env.decryptKey]           解密（同上）
 * @param {Function} env.now
 * @param {Function} env.setTimeout
 * @param {Function} env.clearTimeout
 * @param {Function} [env.AbortController]
 * @param {string}   env.endpoint
 * @param {number}   env.minInterval            两次实际请求的最小间隔（ms）
 * @param {number}   env.cacheTtl               单域名结果缓存时长（ms）
 * @param {number}   env.timeout                单次请求超时（ms）
 * @param {number}   [env.maxCache]             缓存条目上限（超出按插入顺序淘汰最老的）
 */
export function createFoxApi(env) {
  const cache = new Map();          // host -> { t, data }
  let lastAt = 0;                   // 上次实际发起请求的时间
  let queue = Promise.resolve();    // 串行队列：保证并发页面不会同时打过去
  const maxCache = env.maxCache || 500;

  /**
   * 单次请求（已过缓存与开关）。**必须是纯网络 + 归一**，不碰队列状态 ——
   * 队列只在 lookup() 里排，这样「一次失败」不会污染下一次的等待时间。
   */
  async function request(h, key) {
    const AC = env.AbortController;
    const ctrl = AC ? new AC() : null;
    const timer = env.setTimeout(function () {
      try { if (ctrl) ctrl.abort(); } catch (e) {}
    }, env.timeout);
    try {
      const res = await env.fetch(env.endpoint + '?domain=' + encodeURIComponent(h), {
        method: 'GET',
        headers: { 'Authorization': 'Bearer ' + key },
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      });
      if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, reason: 'auth' };
      if (res.status === 429) return { ok: false, status: 429, reason: 'ratelimit' };
      if (!res.ok) return { ok: false, status: res.status, reason: 'http' };
      let j = null;
      try { j = await res.json(); } catch (e) { return { ok: false, reason: 'json' }; }
      return normalizeFoxLookup(j);
    } catch (e) {
      const aborted = e && (e.name === 'AbortError' || /abort/i.test(String(e.message || '')));
      return { ok: false, reason: aborted ? 'timeout' : 'network' };
    } finally {
      env.clearTimeout(timer);
    }
  }

  async function lookup(host) {
    const h = String(host || '').toLowerCase().trim();
    if (!h) return { ok: false, reason: 'no_host' };

    const cached = cache.get(h);
    if (cached && (env.now() - cached.t) < env.cacheTtl) return cached.data;

    const s = await env.getSettings();
    const ti = (s && s.threatIntel) || {};
    const cfg = (ti.providers && ti.providers.foxapi) || {};
    // 总开关或本项未开启 → 一次请求都不发
    if (!ti.enabled || !cfg.enabled) return { ok: false, reason: 'disabled' };

    let key = cfg.apiKey || '';
    if (key && typeof env.looksEncrypted === 'function' && env.looksEncrypted(key)) {
      try { key = await env.decryptKey(key); } catch (e) { key = ''; }
    }
    if (!key) return { ok: false, reason: 'no_key' };

    // 串行 + 最小间隔：把「并发 tab」摊平到每秒 1 次，避免触发对方限流
    const run = async function () {
      const wait = env.minInterval - (env.now() - lastAt);
      if (wait > 0) await new Promise(function (r) { env.setTimeout(r, wait); });
      lastAt = env.now();

      const data = await request(h, key);
      // 只缓存成功结论：失败（超时/限流/格式错）下次要能重试，否则 10 分钟内一直是错的
      if (data && data.ok) {
        cache.set(h, { t: env.now(), data: data });
        if (cache.size > maxCache) {
          const first = cache.keys().next().value;
          if (first) cache.delete(first);
        }
      }
      return data;
    };

    const task = queue.then(run, run);
    queue = task.then(function () {}, function () {});   // 队列永不因单次失败中断
    return task;
  }

  return {
    lookup: lookup,
    // 测试用：缓存容器与「上次请求时间」需要能从外面看清（限流与 TTL 都要断言）
    _cache: cache,
    _lastAt: function () { return lastAt; }
  };
}
