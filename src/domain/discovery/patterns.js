/*
 * src/domain/discovery/patterns.js —— 从脚本 / 文本里挖 URL 的静态规则
 *
 * 这里全是正则与纯函数：不执行页面脚本、不发请求，因此结果可重复、可单测。
 * 「带 g 标志的正则必须重置 lastIndex」这条纪律由 url-tools.execAll 统一保证。
 *
 * 中文范围写成 \u4e00-\u9fff 转义形式：语义相同，但不给「领域层出现人类语言」的
 * 扫描器制造麻烦，也让规则在纯 ASCII 编辑器里不会变成乱码。
 */
import { archiveExts, execExts } from './ext-lists.js';
import { execAll } from './url-tools.js';

export const LOCATION_PATTERNS = [
  /window\.location\s*=\s*["'`]([^"'`]+)["'`]/gi,
  /location\.href\s*=\s*["'`]([^"'`]+)["'`]/gi,
  /location\.assign\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/gi,
  /location\.replace\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/gi,
  /window\.location\.href\s*=\s*["'`]([^"'`]+)["'`]/gi,
  /self\.location\s*=\s*["'`]([^"'`]+)["'`]/gi,
  /top\.location\s*=\s*["'`]([^"'`]+)["'`]/gi,
  /parent\.location\s*=\s*["'`]([^"'`]+)["'`]/gi
];
export const WINDOW_OPEN_PATTERN = /window\.open\s*\(\s*["'`]([^"'`]+)["'`]/gi;
export const FETCH_PATTERNS = [
  /fetch\s*\(\s*["'`]([^"'`]+)["'`]/gi,
  /axios\s*\(\s*["'`]([^"'`]+)["'`]/gi,
  /axios\.get\s*\(\s*["'`]([^"'`]+)["'`]/gi,
  /axios\.post\s*\(\s*["'`]([^"'`]+)["'`]/gi
];
export const DOWNLOAD_ATTR_PATTERN = /download\s*=\s*["'`]([^"'`]*)["'`]/gi;
export const NEW_URL_PATTERN = /new\s+URL\s*\(\s*["'`]([^"'`]+)["'`]/gi;
export const URL_PATTERN = /https?:\/\/[^\s<>"'`{}[\]|\\^\u4e00-\u9fff]+/gi;

/** 归档/可执行扩展名并集（带点，来自同一份特征库，不另立一份） */
export const AE_EXTS = (function () {
  try { return [].concat(archiveExts(), execExts()); } catch (e) { return []; }
})();

const EXT_ALT = AE_EXTS.map(function (e) { return e.replace(/^\./, ''); }).join('|');

/** 字符串字面量里的归档/可执行 URL（后缀边界锚定） */
export const STRING_URL_PATTERN = new RegExp(
  "['\"](https?://[^'\"]*\\.(" + EXT_ALT + ")(?:[\\?&#]|$))['\"]", 'gi'
);

/** 兜底归档 URL 提取（用于 pageText / .txt 正文） */
export const ARCHIVE_URL_PATTERN = new RegExp(
  "https?:\\/\\/[^\\s<>\"]*\\.(" + EXT_ALT + ")(?:[\\?&#>\"'<]|\\s|$)", 'gi'
);

/** 提取 JS 字符串字面量（最短 5 字符，过滤噪音） */
export function extractStringLiterals(code) {
  const lits = [];
  const MIN = 5;
  const patterns = [/'([^'\\]*(?:\\.[^'\\]*)*)'/g, /"([^"\\]*(?:\\.[^"\\]*)*)"/g, /`([^`\\]*(?:\\.[^`\\]*)*)`/g];
  patterns.forEach(function (p) {
    execAll(p, code).forEach(function (m) { if (m[1].length > MIN) lits.push(m[1]); });
  });
  return lits;
}
