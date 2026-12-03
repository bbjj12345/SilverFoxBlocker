/*
 * src/domain/intel/feed-parse.js —— 名单文本 → 域名数组
 *
 * 从 background.js 的 extractOpenPhishDomains 原样下沉。OpenPhish 与 PhishDestroy
 * 共用它（后者虽然文件叫 domains.txt，格式与 feed.txt 一致），所以它必须只有一份。
 *
 * 关键点（原文注释保留）：必须跳过 # 开头的注释行 —— PhishDestroy 的头部有
 *   "# Destroylist ... | 142,347 domains ..." 与 "# https://github.com/..."
 * 不过滤的话后者会被解析成 github.com 混进名单。
 */
export function parseDomainLines(text) {
  const lines = String(text).split(/\r?\n/).map(function (l) { return l.trim(); })
    .filter(function (l) { return l && l.charAt(0) !== '#'; });
  const domains = new Set();
  for (const u of lines) {
    try {
      let host = u;
      if (/^https?:\/\//i.test(host)) {
        host = new URL(host).hostname;
      } else if (host.indexOf('://') >= 0) {
        host = host.split('://')[1].split('/')[0].split('?')[0];
      } else {
        host = host.split('/')[0].split('?')[0];
      }
      if (host && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) domains.add(host.toLowerCase());
    } catch (e) {}
  }
  return Array.from(domains);
}
