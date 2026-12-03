/*
 * src/domain/dl-learn/index.js —— 「自动学习的下载黑名单」纯计算出口（R-11）
 *
 * 这里只有算：抠 URL / 解 base64 token / 识别跳转端点 / 记账键 / 淘汰判定。
 *   读写存储、发 fetch、打日志全在 src/app/dl-learn/ —— 那层靠注入端口组合。
 *
 * 为什么把 base64 解码器做成参数：本域的核心是「纯本地解码」，而 atob 是宿主能力。
 *   注入之后这套逻辑可以在 Node 里直接单测，不需要浏览器环境。
 */
export { urlsInText, urlsFromB64, b64Urls } from './b64.js';
export { looksRedirectEndpoint, decodeRedirectTarget, redirectLearnCandidate } from './redirect.js';
export { SHARED_STORAGE_DOMAINS, isSharedStorageHost, keyFor } from './key.js';
export { DL_BL_TTL, DL_BL_MAX, pruneBlacklist } from './prune.js';
