/*
 * src/platform/collect/classify.js —— 采集层的两个"看东西"谓词
 *
 * 为什么单独成文件：采集的三个功能（core / metrics / icp）里有两个都要判
 *   「这个 <script> 是不是真正的 JS」与「这个 URL 算不算下载直链」。
 *   把它们抽出来是因为**判据会变、消费者不变**：
 *   2026-10-27 新增 JSON-LD 排除时，改的是判据本身，core 一行没动。
 *   如果内联在 core 里，metrics 那份就得跟着抄一遍（原来的 content.js 就是这样）。
 *
 * 两个函数都是纯函数：不读 DOM 全局、不摸任何状态，传什么判什么。
 */

/**
 * 只把「真正的 JS 脚本」当作代码扫描对象。
 *
 * ⚠️ 2026-10-27 误报治理：此前 <script type="application/ld+json"> /
 *   <script type="application/json"> 等结构化数据块也被当成内联脚本文本交给
 *   混淆检测，导致深信服博客这类技术文章正文里提到「VMware / 沙箱 / 虚拟机」时
 *   （出现在 JSON-LD 或 __NEXT_DATA__ 里）被误判为「沙箱探测 +35」。
 */
export function isExecutableScript(el) {
  const t = (el && el.getAttribute && (el.getAttribute('type') || '')) || '';
  const lt = t.toLowerCase().trim();
  if (!lt) return true; // 无 type 默认 text/javascript
  return /^(text\/javascript|application\/javascript|module)$/.test(lt);
}

/**
 * 这个 URL 是不是「下载直链」（判据完全交给 classifyLink，本函数只做集合判断）。
 *
 * classifyLink 由调用方传入：它是 SF_IOCS 的能力，属于数据/名单层，
 *   采集层不该为了一个谓词去 import 整份名单模块（那会把 60 KB 数据拖进采集包）。
 */
export function isDownloadLink(url, classifyLink) {
  if (!url || typeof url !== 'string') return false;
  if (typeof classifyLink !== 'function') return false;
  const t = classifyLink(url);
  return t === 'exec' || t === 'archive' || t === 'cloud' || t === 'download';
}
