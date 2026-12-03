/*
 * src/domain/discovery/resolvers.js —— 六种「往下挖」的解析器实现
 *
 * 每个解析器：can(node) + run(node, ctx) → 子节点数组。彼此不知道对方存在：
 *   · 只依赖 patterns / url-tools / limits（纯工具）；
 *   · 需要的网络能力由 ctx.fetchFn 注入（不自己 get fetch，也不碰任何宿主 API）；
 *   · 失败一律吞掉返回空数组 —— 发现层永不影响主判定。
 *
 * 想加一种新入口（如 <video src>）：在这里加一个 run，再把 can 条件挂进 RESOLVERS。
 * 不需要改 BFS 主循环、不需要改入口层 —— 这就是「按最小功能隔离」的落点。
 */
import { LIMITS, RESOURCE_TYPES, SOURCE_TYPES } from './limits.js';
import { classifyLink } from './ext-lists.js';
import { execAll, extKind, extractExt, isCrossDomain, resolveUrl } from './url-tools.js';
import {
  ARCHIVE_URL_PATTERN,
  DOWNLOAD_ATTR_PATTERN,
  FETCH_PATTERNS,
  LOCATION_PATTERNS,
  NEW_URL_PATTERN,
  STRING_URL_PATTERN,
  URL_PATTERN,
  WINDOW_OPEN_PATTERN,
  extractStringLiterals
} from './patterns.js';

/* ==================== 子节点工厂 ==================== */

export function makeChild(url, forcedType, sourceType, parent, ctx) {
  let kind = forcedType || RESOURCE_TYPES.UNKNOWN;
  const ext = extractExt(url);
  const xdom = isCrossDomain(url, ctx.pageUrl);
  // 未强制类型时按扩展名自动归类，确保 .txt/.json 走对应解析器（被 fetch 解析）
  if (kind === RESOURCE_TYPES.UNKNOWN) {
    const k = extKind(url);
    if (k === 'txt') kind = RESOURCE_TYPES.TXT;
    else if (k === 'json') kind = RESOURCE_TYPES.JSON;
    else if (k === 'archive') kind = RESOURCE_TYPES.ARCHIVE;
    else if (k === 'exec') kind = RESOURCE_TYPES.EXECUTABLE;
  }
  return {
    url: url,
    parentUrl: parent.url,
    depth: (parent.depth || 0) + 1,
    type: kind,
    sourceType: sourceType,
    metadata: { ext: ext, isCrossDomain: xdom }
  };
}

/* ==================== 内联脚本：静态分析（不执行），提取各类 URL ==================== */
export function resolveScript(node, ctx) {
  const out = [];
  const scriptText = node.metadata && node.metadata.scriptText || '';
  if (!scriptText || scriptText.length < 3) return out;
  const pageUrl = node.parentUrl || ctx.pageUrl;
  const found = new Set();

  function add(u) { const a = resolveUrl(u, pageUrl); if (a) found.add(a); }

  LOCATION_PATTERNS.forEach(function (p) { execAll(p, scriptText).forEach(function (m) { add(m[1]); }); });
  execAll(WINDOW_OPEN_PATTERN, scriptText).forEach(function (m) { add(m[1]); });
  FETCH_PATTERNS.forEach(function (p) { execAll(p, scriptText).forEach(function (m) { add(m[1]); }); });
  execAll(DOWNLOAD_ATTR_PATTERN, scriptText).forEach(function (m) {
    if (m[1] && m[1].indexOf('/') !== -1) add(m[1]);
  });
  execAll(NEW_URL_PATTERN, scriptText).forEach(function (m) { add(m[1]); });
  execAll(STRING_URL_PATTERN, scriptText).forEach(function (m) { add(m[1]); });
  // 通用字符串字面量（提取其中的 URL）
  extractStringLiterals(scriptText).forEach(function (lit) {
    execAll(URL_PATTERN, lit).forEach(function (m) { add(m[0]); });
  });

  found.forEach(function (url) { out.push(makeChild(url, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.INLINE_SCRIPT, node, ctx)); });
  return out;
}

/* ==================== .txt：fetch 内容再提 URL（含 .txt → .txt 递归）==================== */
export async function resolveTxt(node, ctx) {
  const out = [];
  // 用 txtHop（递归跳数）而非绝对 depth 限制，避免被页面深度计数提前截断
  if ((node.metadata && node.metadata.txtHop || 0) >= ctx.cfg.maxTxtRecursion) return out;
  let content;
  try {
    const r = await ctx.fetchFn(node.url, { sizeLimit: LIMITS.MAX_TXT_SIZE, method: 'GET' });
    content = await r.text();
  } catch (e) { return out; }
  if (!content) return out;
  const pageUrl = node.parentUrl || ctx.pageUrl;
  const found = new Set();
  execAll(ARCHIVE_URL_PATTERN, content).forEach(function (m) { const a = resolveUrl(m[0], pageUrl); if (a) found.add(a); });
  execAll(URL_PATTERN, content).forEach(function (m) { const a = resolveUrl(m[0], pageUrl); if (a) found.add(a); });
  found.forEach(function (url) {
    const ch = makeChild(url, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.TXT_CONTENT, node, ctx);
    if (extKind(url) === 'txt') ch.metadata.txtHop = (node.metadata && node.metadata.txtHop || 0) + 1; // 下一级 .txt 累加跳数
    out.push(ch);
  });
  return out;
}

/* ==================== meta refresh：把跳转目标作为子节点 ==================== */
export function resolveMeta(node, ctx) {
  const out = [];
  const metas = (node.metadata && node.metadata.metaUrls) || [];
  metas.forEach(function (m) {
    const a = resolveUrl(m.url, node.parentUrl || ctx.pageUrl);
    if (!a) return;
    out.push(makeChild(a, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.META_REFRESH, node, ctx));
  });
  return out;
}

/* ==================== iframe：直链直接收；同域则 fetch 内容扫描；跨域尽力 ==================== */
export async function resolveIframe(node, ctx) {
  const out = [];
  const url = node.url;
  const kind = extKind(url);
  if (kind === 'archive' || kind === 'exec' || kind === 'txt' || kind === 'json') {
    // 直链型：直接作为子节点产出（makeChild 已收下载链接）
    out.push(makeChild(url, kind === 'txt' ? RESOURCE_TYPES.TXT : (kind === 'json' ? RESOURCE_TYPES.JSON : RESOURCE_TYPES.UNKNOWN), SOURCE_TYPES.IFRAME_SRC, node, ctx));
    return out;
  }
  // 同域 iframe → fetch 内容扫描其中 URL（跨域会被 CORS 拦，静默失败）
  if (!isCrossDomain(url, ctx.pageUrl)) {
    try {
      const r = await ctx.fetchFn(url, { sizeLimit: LIMITS.MAX_TXT_SIZE, method: 'GET' });
      const html = await r.text();
      const found = new Set();
      execAll(ARCHIVE_URL_PATTERN, html).forEach(function (m) { const a = resolveUrl(m[0], url); if (a) found.add(a); });
      execAll(URL_PATTERN, html).forEach(function (m) { const a = resolveUrl(m[0], url); if (a) found.add(a); });
      found.forEach(function (u) { out.push(makeChild(u, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.IFRAME_SRC, node, ctx)); });
    } catch (e) { /* 跨域 / 失败 → 跳过 */ }
  }
  return out;
}

/* ==================== 跳转链探测：HEAD 跟随 3xx ====================
 * 浏览器中跨域 3xx 的 Location 头因 CORS 不可读（opaqueredirect），故用 redirect:'follow'
 * 跟随到终点后比较 response.url 是否变化 —— response.url 跨域也始终可读（CORS 安全），
 * 从而「跳转到的归档包」在跨域场景也能被发现；同域则仍逐跳读 Location 记录完整链路。
 */
export async function resolveRedirect(node, ctx) {
  const out = [];
  if (node.depth >= ctx.cfg.maxDepth) return out;
  let current = node.url;
  const chainSeen = new Set();
  for (let i = 0; i < ctx.cfg.maxRedirects; i++) {
    if (chainSeen.has(current)) break;
    chainSeen.add(current);
    try {
      const r = await ctx.fetchFn(current, { method: 'HEAD', followRedirects: true });
      const status = r.status || 0;
      const finalUrl = (r.url && r.url !== current) ? r.url : null;
      // 情况 A：明确 3xx + 可读 Location（同域）→ 逐跳记录
      if (status >= 300 && status < 400 && r.headers) {
        const loc = getHeader(r, 'location');
        if (loc) {
          const next = resolveUrl(loc, current);
          if (next && next !== current) {
            ctx.graph.addRedirect(current, next, status);
            const kind = extKind(next);
            current = next;
            if (i === ctx.cfg.maxRedirects - 1 || kind === 'archive' || kind === 'exec' || kind === 'txt' || kind === 'json') {
              out.push(makeChild(next, kind === 'txt' ? RESOURCE_TYPES.TXT : (kind === 'json' ? RESOURCE_TYPES.JSON : RESOURCE_TYPES.UNKNOWN), SOURCE_TYPES.REDIRECT, node, ctx));
            }
            continue;
          }
        }
      }
      // 情况 B（浏览器跨域）：跟随到终点，response.url 与请求不同 → 发生了跳转
      if (finalUrl) {
        ctx.graph.addRedirect(current, finalUrl, status);
        const kind = extKind(finalUrl);
        out.push(makeChild(finalUrl, kind === 'txt' ? RESOURCE_TYPES.TXT : (kind === 'json' ? RESOURCE_TYPES.JSON : RESOURCE_TYPES.UNKNOWN), SOURCE_TYPES.REDIRECT, node, ctx));
      }
      break;
    } catch (e) { break; }
  }
  return out;
}

export function getHeader(r, name) {
  if (!r || !r.headers) return null;
  if (typeof r.headers.get === 'function') return r.headers.get(name) || r.headers.get(name.toLowerCase());
  return (r.headers[name] || r.headers[name.toLowerCase()] || null);
}

/* ==================== JSON：fetch 后扫描字符串值中的 URL ==================== */
export async function resolveJson(node, ctx) {
  const out = [];
  let content;
  try {
    const r = await ctx.fetchFn(node.url, { sizeLimit: LIMITS.MAX_TXT_SIZE, method: 'GET' });
    content = await r.text();
  } catch (e) { return out; }
  if (!content) return out;
  const found = new Set();
  execAll(URL_PATTERN, content).forEach(function (m) { const a = resolveUrl(m[0], node.parentUrl || ctx.pageUrl); if (a) found.add(a); });
  found.forEach(function (url) { out.push(makeChild(url, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.TXT_CONTENT, node, ctx)); });
  return out;
}

/* ==================== 分发 ==================== */

export const RESOLVERS = [
  { can: function (n) { return n.type === RESOURCE_TYPES.SCRIPT_INLINE; }, run: resolveScript },
  { can: function (n) { return n.type === RESOURCE_TYPES.META_REFRESH; }, run: resolveMeta },
  { can: function (n) { return n.type === RESOURCE_TYPES.TXT; }, run: resolveTxt },
  { can: function (n) { return n.type === RESOURCE_TYPES.IFRAME; }, run: resolveIframe },
  { can: function (n) { return n.type === RESOURCE_TYPES.JSON; }, run: resolveJson },
  { can: function (n) { return n.type === RESOURCE_TYPES.REDIRECT_PROBE || (n.type || '').indexOf(SOURCE_TYPES.REDIRECT) === 0; }, run: resolveRedirect }
];

export async function resolveNode(node, ctx) {
  for (const r of RESOLVERS) {
    if (r.can(node)) {
      try {
        const res = await Promise.race([
          r.run(node, ctx),
          new Promise(function (_, rej) { setTimeout(function () { rej(new Error('per_resource_timeout')); }, ctx.cfg.perResourceTimeout); })
        ]);
        return res || [];
      } catch (e) { return []; }
    }
  }
  return [];
}
