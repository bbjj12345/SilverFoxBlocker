/*
 * src/kernel/html.js —— HTML 转义（内联字符串拼 HTML 时唯一的转义口）
 *
 * 为什么放 kernel 而不是 ui：
 *   转义规则与「界面长什么样」无关，它是字符串安全，任何层都可能需要
 *   （写 innerHTML 的地方都要过它）。放进 ui 会让 platform/entries 想用就得反向依赖上层。
 *
 * 为什么必须存在：
 *   内容脚本里大量 HTML 是字符串拼出来的（<b> 与 <br> 混排），
 *   一旦把 location.hostname、页面标题、名单域名这类**外部可控**的值直接插进去，
 *   就等于让页面自己决定扩展 UI 的 DOM 结构。所有变量都必须先过这里。
 */

const MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => MAP[c]);
}
