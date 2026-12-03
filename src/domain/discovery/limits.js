/*
 * src/domain/discovery/limits.js —— 下载发现层的预算常量与节点枚举
 *
 * 纯常量、零依赖：任何人都能 import 它而不会拖进任何逻辑（也就不会造出耦合通道）。
 * 数值一字未改，全部来自原 rules/resource-resolver.js 的 LIMITS / RESOURCE_TYPES / SOURCE_TYPES。
 */

/** 递归 / 限额预算（保留原注释语义） */
export const LIMITS = {
  MAX_DEPTH: 3,                 // 页面本身 depth=0，最多向下 3 层
  MAX_TOTAL_RESOURCES: 20,      // 整个解析最多处理的资源数（含页面本身）
  MAX_TXT_SIZE: 256 * 1024,     // .txt 最大下载 256KB
  PER_RESOURCE_TIMEOUT: 2000,   // 单资源 fetch 超时
  TOTAL_TIMEOUT: 5000,          // 整个 Resolver 总超时
  MAX_REDIRECTS: 5,             // HTTP 30x 最长跟随
  MAX_TXT_RECURSION: 2,         // .txt → .txt 递归层数
  MAX_REDIRECT_PROBES: 10       // 跳转链探测最大探针数
};

/** BFS 节点类型（决定由哪个解析器处理） */
export const RESOURCE_TYPES = {
  HTML: 'html', SCRIPT_INLINE: 'script_inline', META_REFRESH: 'meta_refresh',
  IFRAME: 'iframe', TXT: 'txt', JSON: 'json',
  ARCHIVE: 'archive', EXECUTABLE: 'executable',
  REDIRECT_PROBE: 'redirect_probe', REDIRECT: 'redirect', UNKNOWN: 'unknown'
};

/**
 * 子资源「来源」码（领域层只产码，不产句子 —— ADR-1）。
 * 界面上显示的中文/英文短标签由入口层按 sourceType 渲染（src/entries/resolver.js），
 * 所以这里改了枚举值，只需要同步那张渲染表，不需要动任何解析逻辑。
 */
export const SOURCE_TYPES = {
  PAGE_ROOT: 'page_root', A_HREF: 'a_href', INLINE_SCRIPT: 'inline_script',
  META_REFRESH: 'meta_refresh', IFRAME_SRC: 'iframe_src', TXT_CONTENT: 'txt_content',
  REDIRECT: 'redirect', STRING_LITERAL: 'string_literal', PAGE_TEXT: 'html_text',
  SCRIPT_PROBE: 'script_probe'
};
