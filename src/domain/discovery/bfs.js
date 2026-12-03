/*
 * src/domain/discovery/bfs.js —— 广度优先遍历：把页面当成一棵树往下挖
 *
 * 职责边界（这一层只做编排，不做解析）：
 *   · 决定「先处理谁、什么时候停」（预算 / 超时 / 去重）
 *   · 具体的挖掘手段在 resolvers.js，URL 规则在 patterns.js，都不在这里
 *
 * 网络能力由调用方注入 ctx.fetchFn：
 *   内容脚本里取 src/platform/net.js 的 defaultFetch；Node 单测里传 mock。
 *   这样本文件在 Node 里零依赖可跑，也不会偷偷把宿主 API 带进领域层。
 */
import { LIMITS, RESOURCE_TYPES, SOURCE_TYPES } from './limits.js';
import { classifyLink } from './ext-lists.js';
import { ResourceGraph } from './graph.js';
import { ARCHIVE_URL_PATTERN } from './patterns.js';
import { resolveNode } from './resolvers.js';
import { execAll, extKind, extractExt, isCrossDomain, normalizeKey, resolveUrl } from './url-tools.js';

/** 没有注入 fetchFn 时的空实现：不联网、不抛错，只让流程跑完（确保"最坏情况"可预测） */
const NO_NETWORK = {
  ok: false, status: 0, skipped: true, headers: null,
  text: async function () { return ''; }
};
async function noFetch() { return NO_NETWORK; }

/* ==================== 初始种子入队 ==================== */
function enqueueInitial(queue, initialData, pageUrl) {
  initialData = initialData || {};
  // 1) 内联脚本
  (initialData.inlineScripts || []).forEach(function (s, i) {
    const text = (s && s.text) || '';
    if (!text || text.length < 3) return;
    // 用 ? 而非 # 作虚拟节点后缀：normalizeKey 去的是 hash，会保留 query，
    // 这样虚拟节点 key 不会和页面根节点（pageUrl 本身）撞车被误判「已访问」。
    queue.push({ url: pageUrl + '?__inline_script_' + i, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.SCRIPT_INLINE, sourceType: SOURCE_TYPES.INLINE_SCRIPT, metadata: { scriptText: text, isExternal: false } });
  });
  // 2) meta refresh
  (initialData.metaRefreshUrls || []).forEach(function (m, i) {
    const u = m && m.url;
    if (!u) return;
    queue.push({ url: pageUrl + '?__meta_refresh_' + i, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.META_REFRESH, sourceType: SOURCE_TYPES.META_REFRESH, metadata: { metaUrls: [{ url: u, delay: m.delay || 0, originalContent: m.originalContent || '' }] } });
  });
  // 3) iframe
  (initialData.iframeSrcs || []).forEach(function (src) {
    if (!src) return;
    const a = resolveUrl(src, pageUrl);
    if (!a) return;
    queue.push({ url: a, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.IFRAME, sourceType: SOURCE_TYPES.IFRAME_SRC, metadata: { ext: extractExt(a), isCrossDomain: isCrossDomain(a, pageUrl) } });
  });
  // 4) 跳转链探针：从现有页面链接中挑「处理器端点 / 跨域非下载」候选（限量）
  let probes = 0;
  (initialData.links || []).forEach(function (l) {
    if (probes >= LIMITS.MAX_REDIRECT_PROBES) return;
    const href = (l && l.href) || '';
    if (!href) return;
    if (!/^https?:\/\//i.test(href)) return; // 跳过 javascript:/#/mailto:/tel: 等非导航链接，避免对其发起 fetch
    const cl = classifyLink(href);
    if (cl === 'cloud' || cl === 'archive' || cl === 'exec') return;
    const ek = extKind(href);
    if (ek === 'txt' || ek === 'json') return;
    const cross = isCrossDomain(href, pageUrl);
    const handler = /\.(php|asp|aspx|jsp|do|action|cgi|html?)(?:[?#]|$)/i.test(href) || /\?/.test(href);
    if (!cross && !handler) return;
    probes++;
    queue.push({ url: href, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.REDIRECT_PROBE, sourceType: SOURCE_TYPES.SCRIPT_PROBE, metadata: { ext: extractExt(href), isCrossDomain: cross } });
  });
}

/* ==================== pageText 兜底 ==================== */
// 提取归档 URL（与 DLINK_URL_RE 互补，覆盖脚本被挖掉后遗漏的直链）
function extractFromPageText(graph, pageText, pageUrl, visited, cfg) {
  const found = new Set();
  execAll(ARCHIVE_URL_PATTERN, pageText).forEach(function (m) {
    try {
      const a = new URL(m[0], pageUrl).href;
      if (!visited.has(normalizeKey(a))) found.add(a);
    } catch (e) {}
  });
  found.forEach(function (url) {
    if (graph.totalResources >= cfg.maxTotalResources) return;
    graph.addNode({ url: url, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.ARCHIVE, sourceType: SOURCE_TYPES.PAGE_TEXT, metadata: { ext: extractExt(url), isCrossDomain: isCrossDomain(url, pageUrl) } });
  });
}

/* ==================== 主入口 ==================== */
export async function resolve(pageUrl, initialData, options) {
  options = options || {};
  const cfg = {
    maxDepth: options.maxDepth || LIMITS.MAX_DEPTH,
    maxTotalResources: options.maxTotalResources || LIMITS.MAX_TOTAL_RESOURCES,
    maxTxtSize: options.maxTxtSize || LIMITS.MAX_TXT_SIZE,
    perResourceTimeout: options.perResourceTimeout || LIMITS.PER_RESOURCE_TIMEOUT,
    totalTimeout: options.totalTimeout || LIMITS.TOTAL_TIMEOUT,
    maxRedirects: options.maxRedirects || LIMITS.MAX_REDIRECTS,
    maxTxtRecursion: options.maxTxtRecursion || LIMITS.MAX_TXT_RECURSION
  };
  const fetchFn = options.fetchFn || noFetch;
  const graph = new ResourceGraph(pageUrl);
  const visited = new Set();
  visited.add(normalizeKey(pageUrl));
  const ctx = { graph: graph, cfg: cfg, pageUrl: pageUrl, fetchFn: fetchFn, startTime: Date.now() };
  const queue = [];
  enqueueInitial(queue, initialData, pageUrl);

  while (queue.length > 0 && graph.totalResources < cfg.maxTotalResources) {
    if (Date.now() - ctx.startTime > cfg.totalTimeout) break;
    const cur = queue.shift();
    const key = normalizeKey(cur.url);
    if (visited.has(key)) continue;
    visited.add(key);
    // 先记录该节点（即便超过 maxDepth 也要收集其下载链接，如深层 .txt 递归出的归档包）
    graph.addNode(cur);
    if ((cur.depth || 0) > cfg.maxDepth) continue; // 超深：仅记录，不再继续下挖子资源
    const children = await resolveNode(cur, ctx);
    for (const ch of children) {
      if (!visited.has(normalizeKey(ch.url))) queue.push(ch);
      if (graph.totalResources >= cfg.maxTotalResources) break;
    }
  }

  if (initialData && initialData.pageText && graph.totalResources < cfg.maxTotalResources) {
    extractFromPageText(graph, initialData.pageText, pageUrl, visited, cfg);
  }
  return graph;
}
