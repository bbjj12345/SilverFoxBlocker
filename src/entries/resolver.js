/*
 * src/entries/resolver.js —— 下载发现层的唯一入口（兼容壳 + 渲染层）
 *
 * 装配两件事，就这两件：
 *   1) 注入网络实现：领域层的 bfs 只认 ctx.fetchFn，这里给 platform/net.js 的 defaultFetch；
 *   2) 渲染短标签：领域层只给 source 码（ADR-1），这里按当前语言渲染成「(脚本内直链)」这类文本。
 *
 * 对外契约一字未变：window.SF_RESOLVER / self.SF_RESOLVER / module.exports，
 * 键与签名照旧（resolve / extractExt / classifyLink / LIMITS / RESOURCE_TYPES /
 * SOURCE_TYPES / isDownloadLink / _internal）。content.js 一行都不用改。
 *
 * 全局挂载在 build/build.mjs 的 footer 里，源码不写 window.*（R-7）。
 */
import {
  LIMITS,
  RESOURCE_TYPES,
  SOURCE_TYPES,
  classifyLink,
  extKind,
  extractExt,
  isDownloadLink,
  normalizeKey,
  resolve as resolveCore,
  resolveUrl
} from '../domain/discovery/index.js';
import { defaultFetch } from '../platform/net.js';
import { M } from '../i18n/message.js';
import { narrate } from '../i18n/narrate.js';
import { SRC_LABELS } from '../i18n/catalog/src-labels.js';

/**
 * 来源码 → 词条。中文文案与原 sourceLabel 逐字一致（差分测试会盯住），
 * 英文是本次补上的 —— 原来这套标签在任何语言下都是中文。
 */
const SRC_LABEL = {
  [SOURCE_TYPES.INLINE_SCRIPT]: M('LBL_SRC_INLINE_SCRIPT'),
  [SOURCE_TYPES.STRING_LITERAL]: M('LBL_SRC_STRING_LITERAL'),
  [SOURCE_TYPES.META_REFRESH]: M('LBL_SRC_META_REFRESH'),
  [SOURCE_TYPES.IFRAME_SRC]: M('LBL_SRC_IFRAME'),
  [SOURCE_TYPES.TXT_CONTENT]: M('LBL_SRC_TXT'),
  [SOURCE_TYPES.REDIRECT]: M('LBL_SRC_REDIRECT'),
  [SOURCE_TYPES.PAGE_TEXT]: M('LBL_SRC_PAGE_TEXT'),
  [SOURCE_TYPES.SCRIPT_PROBE]: M('LBL_SRC_PROBE')
};
const SRC_LABEL_FALLBACK = M('LBL_SRC_DEFAULT');

function labelOf(source) {
  // 第三参指定词条表：只把 9 条 LBL_SRC_* 打进本包，不整份复制 engine 的 facts.js
  return narrate(SRC_LABEL[source] || SRC_LABEL_FALLBACK, undefined, SRC_LABELS);
}

/**
 * 对外 resolve：签名与返回结构照旧（仍是 ResourceGraph 实例），
 * 只是返回前把每条下载链接的 text 按当前语言补上。
 * 补在这里而不是图里，是因为「文案」属于渲染，领域层一旦产文案，
 * 缓存/结果就会被语言污染 —— 这是 ADR-2 立过的规矩。
 */
async function resolve(pageUrl, initialData, options) {
  const opts = Object.assign({}, options);
  if (!opts.fetchFn) opts.fetchFn = defaultFetch;
  const graph = await resolveCore(pageUrl, initialData, opts);
  for (const d of (graph.downloadLinks || [])) d.text = labelOf(d.source);
  return graph;
}

export const API = {
  resolve: resolve,
  extractExt: extractExt,
  classifyLink: classifyLink,
  LIMITS: LIMITS,
  RESOURCE_TYPES: RESOURCE_TYPES,
  SOURCE_TYPES: SOURCE_TYPES,
  isDownloadLink: isDownloadLink,
  _internal: { normalizeKey: normalizeKey, resolveUrl: resolveUrl, extKind: extKind }
};
