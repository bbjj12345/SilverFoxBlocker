/*
 * src/domain/discovery/index.js —— 下载发现层（BFS 资源解析）的唯一对外入口
 *
 * 模块内部的文件（limits / ext-lists / url-tools / patterns / graph / resolvers / bfs）
 * 只服务于本模块；外部一律从本文件 import，不去碰内部实现文件。
 *
 * 原 rules/resource-resolver.js 一分为七之后，这个模块的边界就一句话：
 *   「给页面入口数据 + 一个 fetch 实现，还回一张资源图」—— 不知道 DOM、不知道 chrome.*、
 *   不知道界面语言，所以既能在 Node 里裸跑差分测试，也能被别的前端（P4 的采集层）复用。
 *
 * 领域层不产句子（ADR-1）：下载链接的短标签（「脚本内直链」…）不在这里，
 * 由入口层按 source 码渲染 —— 见 src/entries/resolver.js。
 */
export { LIMITS, RESOURCE_TYPES, SOURCE_TYPES } from './limits.js';
export { archiveExts, classifyLink, execExts, isDownloadLink, jsonExts, txtExts } from './ext-lists.js';
export { execAll, extKind, extractExt, isCrossDomain, normalizeKey, resolveUrl } from './url-tools.js';
export { ResourceGraph } from './graph.js';
export { resolve } from './bfs.js';
