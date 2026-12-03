/*
 * src/domain/lists/link-classify.js —— 链接分类（原 rules/iocs.js 2962-3021）
 *
 * 职责（单一）：把一条 href 归类为 exec / archive / cloud / other。
 * 为什么单独成文件：它是纯函数、被拦截逻辑与解析器同时调用，
 * 且历史上出过「把 .com 当可执行文件」的通杀级误报 —— 单独放便于单测盯住。
 */
import { EXEC_EXTENSIONS, ARCHIVE_EXTENSIONS } from '../../data/download-signatures.js';
import { CLOUD_DISK_HOSTS } from '../../data/network.js';

// ============ 链接分类（供拦截逻辑使用）============
// ⚠️ 2026-08-31 修复一处通杀级误报：原实现对整条 href 做 `endsWith('.' + ext)` 判断，
// 而 EXEC_EXTENSIONS 含 'com'、ARCHIVE_EXTENSIONS 含 'zip' / 'cab' / 'img' —— 这些同时
// 是真实顶级域名。于是任何指向域名根、末尾不带斜杠的普通链接都会被判成「可执行文件直链」：
//     <a href="http://www.woozooo.com">  →  endsWith('.com') → exec
//     <a href="https://example.com">     →  exec
// 页脚友链、合作方、备案查询链接普遍是这种写法，导致几乎所有中文站都凭空产出若干
// 「.exe 直链」，直接触发 execDownload 维度加分（实测 www.lanzou.com 因此 +12）。
//
// 修复：扩展名只在【URL 路径的最后一段】上判断，host 不参与。
//   http://www.woozooo.com        → path='/'          → 末段为空 → other  ✅
//   https://x.com/setup.exe       → 末段='setup.exe'  → exec            ✅
//   /dl/wechat.com                → 末段='wechat.com' → exec（真 DOS 可执行）✅
function _lastPathSegment(href) {
  let s = String(href).split('#')[0].split('?')[0];
  // 剥离 scheme + host（含协议相对写法 //host/path）
  const m = s.match(/^[a-z][a-z0-9+.\-]*:\/\/[^/]*(\/.*)?$/i);
  if (m) s = m[1] || '/';
  else if (/^\/\/[^/]+/.test(s)) s = s.replace(/^\/\/[^/]+/, '') || '/';
  const seg = s.split('/').pop() || '';
  return seg.toLowerCase();
}
// 网盘域名是否出现在 URL 的 hostname（且位于标签边界）。
// 含点的条目（pan.baidu.com / mediafire.com…）按 host 子串匹配；
// 裸 token（lanzou / lanzoux / lanzous / cowtransfer / airportal）要求位于标签边界、
// 且后接顶级域（避免命中博客路径 / 文章 slug 等无关 URL，如 …/post/lanzou-guide）。
function _cloudHostInHref(href) {
  if (!href) return false;
  const m = String(href).match(/^[a-z][a-z0-9+.\-]*:\/\/([^\/]+)/i) || String(href).match(/^\/\/([^\/]+)/i);
  const host = (m ? m[1] : '').toLowerCase();
  if (!host) return false;
  for (const c of (CLOUD_DISK_HOSTS || [])) {
    if (c.indexOf('.') !== -1) {
      if (host.indexOf(c.toLowerCase()) !== -1) return true;
    } else {
      const tok = c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp('(?:^|\\.)' + tok + '[a-z0-9]*\\.').test(host)) return true;
    }
  }
  return false;
}

function classifyLink(href) {
  if (!href) return 'other';
  const h = href.toLowerCase();
  if (/^(javascript:|#|mailto:|tel:)/i.test(href)) return 'other';
  const seg = _lastPathSegment(href);
  if (seg && seg.indexOf('.') !== -1) {
    for (const e of EXEC_EXTENSIONS) if (seg.endsWith('.' + e)) return 'exec';
    for (const e of ARCHIVE_EXTENSIONS) if (seg.endsWith('.' + e)) return 'archive';
  }
  // ⚠️ 2026-10-27 误报治理：网盘判定改为只看 hostname 标签边界，不再对整条 href 裸子串匹配。
  // 否则博文路径 / 文章 slug 里出现 lanzou / 123pan 等字眼会被误判为「网盘分发」，
  // 连带触发 detCloudDisk(+30) 与 detLinkAnalysis(+10)。蓝奏云变体（lanzouw.com /
  // lanzoux.com）靠「标签边界 + 后接顶级域」仍可被正确识别。
  if (_cloudHostInHref(href)) return 'cloud';
  if (/download|\.exe|安装包|客户端|完整版|破解|激活|注册机|绿色版|免费版/i.test(href)) return 'download';
  return 'other';
}

export {
  _lastPathSegment,
  _cloudHostInHref,
  classifyLink
};
