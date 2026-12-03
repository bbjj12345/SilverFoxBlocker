/*
 * src/domain/discovery/url-tools.js —— URL 规整 / 扩展名判定 / 安全 exec
 *
 * 全部是纯函数（只用标准 URL），可以在 Node 里裸跑单测 —— 这也是它们必须留在
 * domain 而不是 platform 的原因：没有一行宿主 API。
 *
 * 注意：extractExt 返回**带点**的扩展名（'.zip'），而扩展名列表不带点（'zip'），
 * 比较前统一去点，避免大小写/点号不一致导致判定失效（这是原文件里踩过的坑）。
 */
import { archiveExts, execExts, jsonExts, txtExts } from './ext-lists.js';

export function normalizeKey(url) {
  try {
    const u = new URL(url);
    u.hash = '';
    return u.href.toLowerCase();
  } catch (e) {
    return (url || '').replace(/#.*$/, '').toLowerCase();
  }
}

export function extractExt(url) {
  try {
    const p = new URL(url).pathname.toLowerCase();
    if (p.endsWith('.tar.gz')) return '.tar.gz';
    if (p.endsWith('.tar.bz2')) return '.tar.bz2';
    if (p.endsWith('.tar.xz')) return '.tar.xz';
    const m = p.match(/\.([a-z0-9]+)$/i);
    return m ? '.' + m[1].toLowerCase() : '';
  } catch (e) { return ''; }
}

export function isCrossDomain(u1, u2) {
  try { return new URL(u1).hostname !== new URL(u2).hostname; } catch (e) { return true; }
}

/** 跳过 js:/data:/mailto:/# 等非 http 协议；只接受 http/https 绝对化结果 */
export function resolveUrl(rawUrl, baseUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const t = rawUrl.trim();
  if (!t) return null;
  if (/^(javascript|data|mailto|tel|file|vbscript):/i.test(t)) return null;
  if (/^#/.test(t)) return null;
  try {
    const r = new URL(t, baseUrl);
    if (r.protocol !== 'http:' && r.protocol !== 'https:') return null;
    return r.href;
  } catch (e) { return null; }
}

/** 按扩展名给出资源类型（用于 BFS 节点分类与递归决策） */
export function extKind(url) {
  const ext = extractExt(url).replace(/^\./, '');
  const a = archiveExts(), e = execExts(), t = txtExts(), j = jsonExts();
  if (a.indexOf(ext) !== -1) return 'archive';
  if (e.indexOf(ext) !== -1) return 'exec';
  if (t.indexOf(ext) !== -1) return 'txt';
  if (j.indexOf(ext) !== -1) return 'json';
  return 'none';
}

/** 安全 exec：重置 lastIndex 后循环，避免共享正则 lastIndex 串扰 */
export function execAll(re, str) {
  const out = [];
  if (!str) return out;
  re.lastIndex = 0;
  let m;
  while ((m = re.exec(str)) !== null) {
    out.push(m);
    if (m.index === re.lastIndex) re.lastIndex++; // 防零宽死循环
  }
  return out;
}
