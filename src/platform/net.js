/*
 * src/platform/net.js —— 网络访问的宿主适配（唯一知道 fetch / AbortController / location 的地方）
 *
 * 从 rules/resource-resolver.js 的 defaultFetch 原样搬来，行为一字未改：
 *   · 只处理 http(s)：javascript:/data:/mailto:/tel:/# 等非导航链接不发请求
 *   · HTTPS 页面下把 http:// 升为 https://，避开 Mixed Content 硬拦
 *   · 单资源超时 + 响应体大小上限（超限抛 size_exceeded，由调用方静默跳过）
 *
 * 为什么搬到 platform：领域层（domain/discovery）必须能在 Node 里裸跑，
 * 它的解析器只接收 ctx.fetchFn，绝不自己拿 fetch。
 */
import { LIMITS } from '../domain/discovery/limits.js';

export async function defaultFetch(url, opts) {
  opts = opts || {};
  // 只处理 http(s) 协议：javascript:/data:/mailto:/tel:/# 等非导航链接不应发起网络请求
  if (!/^https?:\/\//i.test(String(url || ''))) {
    return { ok: false, status: 0, skipped: true, headers: null, text: async function () { return ''; } };
  }
  // 避免 HTTPS 页面下的 Mixed Content 拦截：把 http:// 升级为 https://
  // （现代站点普遍支持 https；升级后请求仍在安全上下文，不再触发浏览器硬拦与控制台红字；
  //  即使目标不支持 https 也仅是 fetch 失败被下方 catch 静默跳过，不影响其它逻辑）
  let finalUrl = String(url);
  try {
    if (typeof location !== 'undefined' && location.protocol === 'https:' &&
        /^http:\/\//i.test(finalUrl)) {
      finalUrl = 'https://' + finalUrl.slice(7);
    }
  } catch (e) {}
  const ctrl = new AbortController();
  const tid = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, LIMITS.PER_RESOURCE_TIMEOUT);
  try {
    const r = await fetch(finalUrl, {
      method: opts.method || 'GET',
      signal: ctrl.signal,
      redirect: opts.followRedirects === false ? 'manual' : 'follow',
      cache: 'no-store'
    });
    return {
      ok: r.ok, status: r.status, headers: r.headers,
      text: async function () {
        const cl = (r.headers && r.headers.get) ? r.headers.get('content-length') : null;
        if (cl && parseInt(cl, 10) > (opts.sizeLimit || LIMITS.MAX_TXT_SIZE)) throw new Error('size_exceeded');
        const t = await r.text();
        if (t.length > (opts.sizeLimit || LIMITS.MAX_TXT_SIZE)) throw new Error('size_exceeded');
        return t;
      }
    };
  } finally { clearTimeout(tid); }
}
