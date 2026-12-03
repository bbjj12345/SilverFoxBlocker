/*
 * src/domain/discovery/graph.js —— BFS 结果容器（只留我们真正消费的数据）
 *
 * 与上游 ResourceResolver 的差别：不保留完整图、不保留解析器状态，只保留
 *   · downloadLinks —— 与 data.links 同形的 {href,text,source,depth,ext,crossDomain}
 *   · redirectChain —— 跳转链（诊断 / 后续情报用）
 *   · allUrls       —— 全部发现的资源（调试用）
 *
 * text 在这里一律是空串：短标签是**界面文案**，由入口层按 sourceType 渲染（ADR-1/2）。
 * 领域层能给出的、与语言无关的事实是 source（来源码），所以文本要在外面补。
 */
import { RESOURCE_TYPES } from './limits.js';
import { isDownloadLink } from './ext-lists.js';
import { extractExt, normalizeKey } from './url-tools.js';

export function ResourceGraph(pageUrl) {
  this.pageUrl = (function () { try { return new URL(pageUrl).href; } catch (e) { return pageUrl; } })();
  try { this.pageDomain = new URL(pageUrl).hostname; } catch (e) { this.pageDomain = ''; }
  this.nodes = {};                 // key(normalized) → node
  this.downloadLinks = [];         // 合并进 data.links 的 {href,text,source,depth,crossDomain}
  this.redirectChain = [];         // [{from,to,statusCode}]
  this.allUrls = [];               // 全部发现的资源（含非下载，调试用）
  this.totalResources = 0;
  this.maxDepth = 0;
  this._downloadSeen = new Set();
}

ResourceGraph.prototype.addNode = function (node) {
  const key = normalizeKey(node.url);
  if (this.nodes[key]) return this.nodes[key];
  this.nodes[key] = node;
  this.totalResources = Object.keys(this.nodes).length;
  this.maxDepth = Math.max(this.maxDepth, node.depth || 0);
  this.allUrls.push(node.url);
  // 下载链接收集（去重）
  const kind = node.type;
  const isDl = (kind === RESOURCE_TYPES.ARCHIVE || kind === RESOURCE_TYPES.EXECUTABLE ||
    isDownloadLink(node.url));
  if (isDl && !this._downloadSeen.has(key)) {
    this._downloadSeen.add(key);
    this.downloadLinks.push({
      href: node.url,
      text: '',                                  // 由入口层按 source 渲染（ADR-2）
      source: node.sourceType,
      depth: node.depth || 0,
      ext: (node.metadata && node.metadata.ext) || extractExt(node.url),
      crossDomain: !!(node.metadata && node.metadata.isCrossDomain)
    });
  }
  return node;
};

ResourceGraph.prototype.addRedirect = function (from, to, statusCode) {
  this.redirectChain.push({ from: from, to: to, statusCode: statusCode });
};

ResourceGraph.prototype.getSummary = function () {
  return {
    pageUrl: this.pageUrl, totalResources: this.totalResources, maxDepth: this.maxDepth,
    downloadLinks: this.downloadLinks.length, redirectCount: this.redirectChain.length,
    archiveUrls: this.downloadLinks.filter(function (d) { return /\.(zip|rar|7z|gz|tar|iso|img|tgz|bz2|xz|cab|apk)(\?|#|$)/i.test(d.href); }).map(function (d) { return d.href; }),
    executableUrls: this.downloadLinks.filter(function (d) { return /\.(exe|msi|scr|bat|cmd|com|pif|vbs|ps1|jar|lnk|cpl|wsf|hta|dll|sys)(\?|#|$)/i.test(d.href); }).map(function (d) { return d.href; })
  };
};
