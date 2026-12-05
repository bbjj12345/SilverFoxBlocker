/*
 * src/i18n/catalog/src-labels.js —— 下载发现层的「来源」短标签（LBL_SRC_*）
 *
 * 为什么与 facts.js 分开：facts.js 是判定引擎的词条表（46 KB），只有 analyzer 需要；
 *   发现层只用这 9 条。合在一起会把整张表打进 rules/resource-resolver.js，
 *   内容脚本每个页面多解析 44 KB —— 为了 9 条文案复制 240 条，是纯浪费。
 *   两张表各自只有一个使用者，不存在"改 A 必须改 B"。
 *
 * 契约不变：码名仍受 D-5 前缀约束（LBL_），仍要用 locales.json 的每种语言各一条，
 * tools/test-factcodes.js 会把两张表合并起来做「有词条 / 无死词条 / 无汉字英文」检查。
 */

export const SRC_LABELS = {
  LBL_SRC_INLINE_SCRIPT: { zh_CN: '(脚本内直链)', en_US: '(direct link in inline script)' },
  LBL_SRC_STRING_LITERAL: { zh_CN: '(脚本字符串直链)', en_US: '(direct link in script string)' },
  LBL_SRC_META_REFRESH: { zh_CN: '(meta刷新跳转)', en_US: '(meta-refresh redirect)' },
  LBL_SRC_IFRAME: { zh_CN: '(iframe嵌套)', en_US: '(nested iframe)' },
  LBL_SRC_TXT: { zh_CN: '(.txt内嵌)', en_US: '(embedded in .txt)' },
  LBL_SRC_REDIRECT: { zh_CN: '(重定向终点)', en_US: '(redirect destination)' },
  LBL_SRC_PAGE_TEXT: { zh_CN: '(页面文本)', en_US: '(page text)' },
  LBL_SRC_PROBE: { zh_CN: '(跳转探测)', en_US: '(redirect probe)' },
  LBL_SRC_DEFAULT: { zh_CN: '(页面发现)', en_US: '(found on page)' },
};
