/*
 * src/domain/rescue/index.js —— 「急救工具直链」域的唯一出口（R-11）
 *
 * 只放纯解析：
 *   name-360.js  文件名 → { bits, build }（bits 是数值，显示用词由 app 翻译）
 *   budata.js    bu-data 属性 → 直链
 *   hrkill.js    版本号 ↔ 直链 + 「最大存在版本」的二分
 * 网络请求、页面抓取、下载动作与中文文案全在 src/app/rescue/。
 */
export { normalize360Url, parse360Name, pathRe } from './name-360.js';
export { decode360Budata, budataRe } from './budata.js';
export {
  findHighestVersion, hrkillFileName, hrkillUrl, parseHrkillVersion,
  SEED_FALLBACK, UPPER_SPAN
} from './hrkill.js';
export { parseMsertUrl, MSERT_PAGE, MSERT_TEXT_64 } from './msert.js';
