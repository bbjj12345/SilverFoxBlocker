/*
 * src/platform/collect/icp.js —— 从页面文本里认「备案号」
 *
 * ⚠️ 2026-08-31 加固：原实现只读 document.body.innerText，取不到三类常见写法 ——
 *   ① 备案号写在被 CSS 折叠/隐藏的页脚容器里（innerText 跳过不可见文本）；
 *   ② 备案号只作为 <a title="..."> / alt 属性存在；
 *   ③ 页脚仅放一个指向 beian.miit.gov.cn 的官方备案查询链接。
 *   采集不到就会被「缺备案号」维度扣分，实测 www.52pojie.cn / www.lanzou.com 均因此误报。
 *   现改为 innerText → textContent → innerHTML 三级兜底，并额外识别官方备案查询链接。
 *
 * 输入只有一个 doc，输出是四个布尔/字符串 —— 无状态、无副作用，可在 Node 里裸测。
 */
export function extractIcp(doc) {
  let hasIcpNumber = false, hasGovIcp = false, hasBeianLink = false, icpNumber = null;
  try {
    const body = doc.body;
    const t = (body && (body.innerText || body.textContent)) || '';
    const raw = (body && body.innerHTML) || '';
    const scan = t + '\n' + raw;
    const m = scan.match(/[\u4e00-\u9fa5]?ICP备[\s]*[A-Za-z0-9]+号?-?\d*/i) ||
              scan.match(/ICP备案号[\s]*[：:]?[\s]*[A-Za-z0-9]+号?/i) ||
              scan.match(/[\u4e00-\u9fa5]?ICP证\s*\d+号/i);
    if (m) { hasIcpNumber = true; icpNumber = m[0].trim(); }
    if (/公网安备\s*\d+号?|网安备|联网备案/i.test(scan)) hasGovIcp = true;
    // 官方备案查询入口：工信部 / 全国互联网安全管理服务平台
    if (/beian\.miit\.gov\.cn|beian\.gov\.cn|tsm\.miit\.gov\.cn/i.test(raw)) hasBeianLink = true;
  } catch (e) {}
  return { hasIcpNumber, hasGovIcp, hasBeianLink, icpNumber };
}
