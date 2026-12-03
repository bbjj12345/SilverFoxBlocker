/*
 * src/domain/model/facts.js —— PageFacts 显式契约（P1 第 1 步 1.3）
 *
 * 目的：把"采集层交给引擎什么、引擎还回什么"从**隐含约定**变成**可读、可校验的表**。
 * 拆分前这个契约只存在于 content.js 的若干处 `data.xxx` 与 analyzer 内部的隐式字段里，
 * 改一个字段名要靠通读两个 4000 行文件才能确认影响面。
 *
 * 三点约定（ADR-1 的落地）：
 *   1) 引擎只读 PageFacts，不读 DOM、不读 storage、不发网络；
 *   2) 引擎只返回 { score, level, reasons[], features[], threshold }，
 *      reasons[].detail 目前还是**句子**（迁移遗留），下一增量改成 { code, params }；
 *   3) PageFacts 允许携带下划线开头的**派生字段**（如 `_lowerHtml`），
 *      它们是引擎内部 memo，采集层不需要也不应该提供 —— createPageFacts 会原样保留。
 *
 * 本文件当前只被工具与测试使用（不改变运行期行为）：
 *   tools/diff-analyzer.js 用它证明 `analyze(createPageFacts(x)) === analyze(x)`，
 *   即"契约归一化不改变判定"。等到 P1 的下一增量把采集层切到 createPageFacts 时，
 *   这份契约才会进入运行期。
 */

/** 采集层必须提供 / 可选提供的字段（引擎会读的全部字段） */
export const PAGE_FACT_FIELDS = {
  // —— 必需（缺了就判不了）——
  hostname: { type: 'string', required: true, from: 'location.hostname', note: '小写、不含端口；空串代表无主机名' },
  url: { type: 'string', required: false, from: 'location.href', note: '用于路径级名单、跳转链追踪' },
  protocol: { type: 'string', required: false, from: 'location.protocol', note: '非 http(s) 视为不可信入口' },
  title: { type: 'string', required: false, from: 'document.title' },
  html: { type: 'string', required: false, from: 'documentElement.outerHTML（有上限）', note: '引擎只做正则/子串匹配，不解析 DOM' },
  links: { type: 'array', required: false, from: '页面内 a[href] 收集', item: '{ href, text, download }', note: '链接自身的 text 由引擎读，页面级 text 不读（话术从 html 里取）' },
  scripts: { type: 'array', required: false, from: 'script[src] + 内联脚本片段', item: 'string' },
  iframeSrcs: { type: 'array', required: false, from: 'iframe[src]', item: 'string' },
  metaRefreshUrls: { type: 'array', required: false, from: 'meta[http-equiv=refresh]', item: 'string' },
  hrefRewrites: { type: 'array', required: false, from: '被 JS 改写的下载链接', item: 'string' },
  metrics: { type: 'object', required: false, from: '采集层统计（节点数/外链数/框架数…）' },
  // —— 后台补强（异步注入，可能缺席）——
  icp: { type: 'string|object', required: false, from: '页面备案号提取', note: 'extractIcp 的结果' },
  icpAuth: { type: 'object', required: false, from: '后台 sf-icp-verify 查询结果', note: '缺席时引擎走"无备案上下文"分支' },
  domainAgeDays: { type: 'number', required: false, from: 'RDAP（可选，后台异步）' },
  dlBlacklist: { type: 'array', required: false, from: '自动学习的投递域名名单', item: 'string' }
};

/** 引擎返回值 */
export const ANALYSIS_RESULT_FIELDS = {
  score: { type: 'number', note: '加权总分' },
  level: { type: "'safe' | 'warn' | 'danger'", note: '阈值分层结果' },
  detected: { type: 'boolean', note: '等价于 level === danger' },
  official: { type: 'boolean', note: '早期退出：命中官方域' },
  spoof: { type: 'object|null', note: '域名仿冒判定明细' },
  trustedPlatform: { type: 'boolean' },
  reasons: { type: 'array', item: '{ label, detail, weight }', note: 'detail 仍是句子（事实码化后改为 { code, params }）' },
  features: { type: 'array', note: '命中的特征名（STRONG/MEDIUM/WEAK）' },
  threshold: { type: 'number' }
};

const ARRAY_FIELDS = ['links', 'scripts', 'iframeSrcs', 'metaRefreshUrls', 'hrefRewrites', 'dlBlacklist'];

/**
 * 把任意输入归一化成 PageFacts。
 * **只做无损归一化**：缺数组给空数组、缺字符串给空串，其余字段（含下划线派生字段）原样保留。
 * 不做任何判定、不读全局、不抛异常 —— 这样它可以在采集层、测试、离线回放里通用。
 */
export function createPageFacts(input) {
  const src = (input && typeof input === 'object') ? input : {};
  const out = Object.assign({}, src);
  out.hostname = typeof src.hostname === 'string' ? src.hostname.toLowerCase() : '';
  for (const f of ARRAY_FIELDS) {
    if (!Array.isArray(out[f])) out[f] = [];
  }
  if (typeof out.html !== 'string') out.html = '';
  if (typeof out.title !== 'string') out.title = '';
  return out;
}

/** 契约自检：返回缺失的必需字段（用于采集层接线时的断言，不在热路径上） */
export function missingRequired(facts) {
  return Object.keys(PAGE_FACT_FIELDS).filter((k) => PAGE_FACT_FIELDS[k].required && !(k in (facts || {})));
}

