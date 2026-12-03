/*
 * src/platform/collect/core.js —— 同步主采集（PageFacts 的原料）
 *
 * 必须是同步、快返回：run() 要在页面被 meta refresh 秒跳走之前完成判定，
 * 任何 await 都可能让「页面都跳走了才开始分析」。所以异步补强（.txt 解析 / ICP 核验 /
 * RDAP）一律不在这里，它们由调用方在拿到这份原料之后再并行补。
 *
 * 采集的是「证据」，不是「结论」：这里不认识任何风险等级、不算分、不产文案
 * （唯一的一句 text 是链接列表里的来源标注，属于既有对外形状，保持原样）。
 */
import { isExecutableScript, isDownloadLink } from './classify.js';

const DLINK_URL_RE = /https?:\/\/[^\s"'<>（）()【】\[\]{}|\\^`]+/gi;

export function collectCore(env) {
  const doc = env.doc;
  const loc = env.loc;
  const staleEls = env.staleEls;
  const classifyLink = env.classifyLink;
  const textLinkLabel = env.textLinkLabel || '(页面文本内嵌下载链接)';

  const hostname = loc.hostname;
  const scripts = [];
  try {
    doc.querySelectorAll('script').forEach((s) => {
      if (!isExecutableScript(s)) return; // 排除 JSON-LD / 结构化数据等非 JS 脚本
      const t = s.textContent || s.innerText || '';
      if (t && t.length > 30) scripts.push(t);
    });
  } catch (e) {}
  const links = [];
  try {
    doc.querySelectorAll('a[href]').forEach((a) => {
      links.push({ href: a.getAttribute('href'), text: (a.innerText || a.textContent || '').trim().slice(0, 40) });
    });
  } catch (e) {}
  const iframeSrcs = [];
  try {
    doc.querySelectorAll('iframe,frame,object,embed').forEach((f) => {
      if (staleEls.has(f)) return;   // 上一路由残留的框架不算本页证据（见 frames.js）
      const s = f.getAttribute('src') || f.getAttribute('data-src') || '';
      if (s) iframeSrcs.push(s);
    });
  } catch (e) {}
  // meta refresh 跳转（资源解析器用作种子）：提取 url 与延时
  const metaRefreshUrls = [];
  try {
    doc.querySelectorAll('meta[http-equiv]').forEach((m) => {
      const he = (m.getAttribute('http-equiv') || '').toLowerCase();
      if (he !== 'refresh') return;
      const c = m.getAttribute('content') || '';
      const um = c.match(/url\s*=\s*['"]?\s*([^'"\s]+)/i);
      if (!um || !um[1]) return;
      const dm = c.match(/^\s*(\d+)\s*;/);
      metaRefreshUrls.push({ url: um[1], delay: dm ? parseInt(dm[1], 10) : 0, originalContent: c });
    });
  } catch (e) {}
  let html = '';
  try { html = doc.documentElement.outerHTML || ''; } catch (e) {}

  // 同步增强：扫描正文/HTML 文本中内嵌的下载直链（如 meta refresh 指向的 .zip 真实地址）。
  // 同步执行、不阻塞主判定；保守：只增强「检测」，不主动 block。
  const seen = new Set(links.map((l) => l.href));
  let bodyText = '';
  try { bodyText = (doc.body && doc.body.innerText) || ''; } catch (e) {}
  const textHtml = (html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  const combinedText = bodyText + '\n' + textHtml;
  DLINK_URL_RE.lastIndex = 0;
  let mm;
  while ((mm = DLINK_URL_RE.exec(combinedText)) !== null) {
    const u = mm[0];
    if (isDownloadLink(u, classifyLink) && !seen.has(u)) { seen.add(u); links.push({ href: u, text: textLinkLabel }); }
  }

  return { hostname, title: doc.title || '', html, scripts, links, iframeSrcs, metaRefreshUrls, _seen: seen,
    // ★ 2026-11-24：供「下载链接运行时改写」维度使用（见 href-watch.js）
    hrefRewrites: env.hrefRewrites || 0 };
}
