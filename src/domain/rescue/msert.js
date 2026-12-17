/*
 * src/domain/rescue/msert.js —— Microsoft Safety Scanner 下载页 → 64 位直链（纯解析）
 *
 * 微软没有「最新版」接口：msert.exe 的文件名带版本号（如 msert_setup_...），
 * 唯一稳定的入口是 learn.microsoft.com 的下载页，页面上两条锚点分别指向 32 / 64 位：
 *   <a href="https://go.microsoft.com/fwlink/?LinkId=212733" …>Download Microsoft Safety Scanner (32-bit)</a>
 *   <a href="https://go.microsoft.com/fwlink/?LinkId=212732" …>Download Microsoft Safety Scanner (64-bit)</a>
 * 桌面脚本（update_msert.py）用 BeautifulSoup 找「文字为 64 位的那条 a」，这里做同一件事：
 *   ① 先定位锚点文字（这是页面里唯一稳定的东西，LinkId 与属性顺序都可能变）；
 *   ② 再回退到最近的 href="…"，并确认中间没有越过一个新的 <a；
 *   ③ 相对地址补全成绝对地址，非 http(s) 一律当没找到。
 *
 * 只认 64 位：与 360 急救箱一致（扩展只提供 64 位下载入口）。
 */
export const MSERT_PAGE = 'https://learn.microsoft.com/en-us/defender-endpoint/safety-scanner-download';
export const MSERT_TEXT_64 = 'Download Microsoft Safety Scanner (64-bit)';

/**
 * @param {string} html 下载页源码（解码后的字符串）
 * @returns {string} 直链；找不到时返回空串
 */
export function parseMsertUrl(html) {
  if (!html || typeof html !== 'string') return '';
  const at = html.indexOf(MSERT_TEXT_64);
  if (at < 0) return '';
  /* 从锚点文字往前找「离它最近的那个 <a …>」——只认这一条的 href，
     免得页面改成「链接在文字前面另起一行」时串到上一条（32 位那条）。 */
  const head = html.slice(Math.max(0, at - 2000), at);
  const reTag = /<a\b([^>]*)>/g;
  let tag = null, m;
  while ((m = reTag.exec(head))) tag = m[1];
  if (!tag) return '';
  const h = /\bhref\s*=\s*"([^"]*)"/i.exec(tag) || /\bhref\s*=\s*'([^']*)'/i.exec(tag);
  if (!h) return '';
  let url = h[1].trim();
  if (url.charAt(0) === '/') url = 'https://learn.microsoft.com' + url;
  if (url.indexOf('http://') === 0 || url.indexOf('https://') === 0) return url;
  return '';
}
