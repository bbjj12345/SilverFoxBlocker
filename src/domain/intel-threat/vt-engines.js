/*
 * src/domain/intel-threat/vt-engines.js —— VirusTotal 逐引擎分级（纯判定）
 *
 * 从 background.js 的 vtNormEngine / vtClassifyEngines 搬来，只保留**判定**：
 *   返回 { level, hits:{top,second,niche,other}, engines }，
 *   不再返回 text —— 三档结论句（「请提高警惕」/「请保持谨慎」/「可能是误报」）
 *   是给人看的句子，按 ADR-1 由 app 层按语言现拼（src/app/intel-threat/vt.js）。
 *
 * 三档判定（口径与旧实现逐字一致）：
 *   顶级 >= 2              → alert   请提高警惕
 *   顶级 == 1 或 二级 >= 3 → caution 请保持谨慎
 *   其余                   → fp      可能是误报
 *
 * 归类优先级：顶级 > 小众 > 二级（二级与小众名单有重叠引擎时按更弱的「小众」计，
 * 这样「三检查出」不会被不可信引擎凑数）。仅统计 category 为 malicious / suspicious 的引擎。
 */
import { VT_TOP_NAMES, VT_SECOND_NAMES, VT_NICHE_NAMES } from '../../data/intel-vt-tiers.js';

/* 名单由用户提供；比对前做归一化（小写，去掉空格/点/下划线/连字符/括号），
   以兼容 VT 引擎名的写法差异（如 "Google Safe Browsing" 与 "Google Safebrowsing"）。 */
export function vtNormEngine(s) {
  return String(s || '').toLowerCase().replace(/[\s._\-()（）]/g, '');
}

const TOP_SET = new Set(VT_TOP_NAMES.map(vtNormEngine));
const SECOND_SET = new Set(VT_SECOND_NAMES.map(vtNormEngine));
const NICHE_SET = new Set(VT_NICHE_NAMES.map(vtNormEngine));

/* 明细排序权重：顶级 → 二级 → 小众 → 未分级，与横幅结论的严重度顺序一致 */
const TIER_RANK = { top: 0, second: 1, niche: 2, other: 3 };

/**
 * @param {object|null} lastResults VT 的 data.attributes.last_analysis_results
 * @returns {null | { level: 'alert'|'caution'|'fp',
 *   hits: { top: string[], second: string[], niche: string[], other: string[] },
 *   engines: Array<{ n: string, t: string, r: string, c: string }> }}
 *   无逐引擎明细时返回 null（旧实现在这个分支不产出 vtLevel / verdictText）。
 */
export function classifyEngines(lastResults) {
  if (!lastResults || typeof lastResults !== 'object') return null;
  const hits = { top: [], second: [], niche: [], other: [] };
  // 逐引擎明细：供内容脚本「详情」按钮展开显示（引擎名 + 等级 + 检出类别）。
  // 用短键 n/t/r/c 压缩体积（一次最多几十条，随消息传给内容脚本）。
  const engines = [];
  const seen = new Set();   // 域名端点与 URL 端点可能返回同一引擎，按归一化名称去重

  Object.keys(lastResults).forEach(function (k) {
    const v = lastResults[k] || {};
    const cat = String(v.category || '').toLowerCase();
    if (cat !== 'malicious' && cat !== 'suspicious') return;
    const name = String(v.engine_name || k || '').trim();
    if (!name) return;
    const n = vtNormEngine(name);
    if (seen.has(n)) return;
    seen.add(n);
    let tier = 'other';
    if (TOP_SET.has(n)) { hits.top.push(name); tier = 'top'; }
    else if (NICHE_SET.has(n)) { hits.niche.push(name); tier = 'niche'; }
    else if (SECOND_SET.has(n)) { hits.second.push(name); tier = 'second'; }
    else hits.other.push(name);
    engines.push({ n: name, t: tier, r: String(v.result || '').trim(), c: cat });
  });

  engines.sort(function (a, b) {
    const d = (TIER_RANK[a.t] || 0) - (TIER_RANK[b.t] || 0);
    return d !== 0 ? d : String(a.n).localeCompare(String(b.n));
  });

  let level = 'fp';
  if (hits.top.length >= 2) level = 'alert';
  else if (hits.top.length === 1 || hits.second.length >= 3) level = 'caution';

  return { level: level, hits: hits, engines: engines };
}
