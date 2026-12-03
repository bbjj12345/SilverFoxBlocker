/*
 * src/domain/stats/record.js —— 检测结果记账的纯计算
 *
 * 每个函数都「收旧值、返新值」，不改入参：这样并发上报不会互相看见半截状态，
 * 单测也不需要构造浏览器环境（存储读写全在 src/app/stats/store.js）。
 *
 * 三条规则来自两次真实故障（原文见 background.js 的 updateStats 注释）：
 *   ① 时间一律由调用方盖章 —— 上报方给的 time 不可信（analyzer 结果里根本没有这个字段，
 *      曾渲染出 NaN/NaN NaN:NaN）；
 *   ② 同一标签 15 秒内的重复上报只保留一条（首屏快判 + 异步补强重判会各报一次），
 *      否则同一页面被记成「拦截 2 次」；
 *   ③ 只有 danger 计入「拦截风险网站」并写拦截记录；warn 只进「可疑域名」列表。
 */

/** 同一标签的去重窗口（毫秒） */
export const DEDUPE_MS = 15000;
/** 拦截记录条数上限 */
export const RECENT_MAX = 30;
/** 可疑域名条数上限 */
export const SUSPICIOUS_MAX = 50;
/** blockedTabs 里「本标签已计过数」标记的保留时长 */
export const BLOCKED_TAB_TTL = 24 * 60 * 60 * 1000;

/** 浅拷贝 + 补齐已知字段，未知字段原样保留（未来加字段时不必改这里） */
function normalize(prev) {
  const s = Object.assign({}, prev || {});
  s.warnings = typeof s.warnings === 'number' ? s.warnings : 0;
  s.blocks = typeof s.blocks === 'number' ? s.blocks : 0;
  s.recent = Array.isArray(s.recent) ? s.recent.slice() : [];
  s.suspicious = Array.isArray(s.suspicious) ? s.suspicious.slice() : [];
  s.blockedTabs = (s.blockedTabs && typeof s.blockedTabs === 'object') ? Object.assign({}, s.blockedTabs) : {};
  return s;
}

/** 在列表里找「同标签且仍在去重窗口内」的最后一条，找不到返回 -1 */
function sameTabIndex(list, tabId, now) {
  if (tabId == null) return -1;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i] && list[i].tabId === tabId && (now - list[i].time) < DEDUPE_MS) return i;
  }
  return -1;
}

function entryOf(host, score, level, now, tabId) {
  return {
    hostname: host,
    score: (typeof score === 'number') ? score : null,
    level: level,
    time: now,
    tabId: (tabId != null) ? tabId : undefined
  };
}

/**
 * 记一条检测结果。
 * @param {object|undefined} prev 现有 stats
 * @param {{ host:string, level:string, score:any, tabId:number|null, now:number }} input
 * @returns {object} 新的 stats
 */
export function applyDetected(prev, input) {
  const s = normalize(prev);
  const level = input.level || 'safe';
  const tabId = (input.tabId == null) ? null : input.tabId;
  const now = input.now;
  const host = input.host;

  // ── 记进「拦截记录」（recent）：同标签近期记录覆盖，不重复计数 ──
  const idx = sameTabIndex(s.recent, tabId, now);
  const entry = entryOf(host, input.score, level, now, tabId);
  if (idx >= 0) s.recent[idx] = entry;
  else s.recent.unshift(entry);
  s.recent = s.recent.slice(0, RECENT_MAX);

  if (level === 'danger') {
    // ── 计数：同一标签只 +1；顺手清理 24h 前的陈旧标记，避免无限增长 ──
    const blockedTabs = s.blockedTabs;
    for (const k in blockedTabs) {
      if ((now - (blockedTabs[k] || 0)) > BLOCKED_TAB_TTL) delete blockedTabs[k];
    }
    if (tabId != null) {
      if (!blockedTabs[tabId]) { s.warnings += 1; blockedTabs[tabId] = now; }
    } else if (idx < 0) {
      s.warnings += 1;   // 无 tabId 时退化为「无旧记录才 +1」
    }
    // 同一域名已记进「危害记录」（recent 有 danger 条目）→ 从「可疑」列表剔除，
    // 避免同一域名同时出现在两处（如根页判危、子页曾判可疑）。
    if (host && s.suspicious.length) {
      s.suspicious = s.suspicious.filter(function (x) { return (x.hostname || '').toLowerCase() !== host; });
    }
  } else if (level === 'warn') {
    // 可疑域名：只进「近期可疑」，不计拦截数、不触发下载拦截。同标签 15s 内不重复写。
    const sIdx = sameTabIndex(s.suspicious, tabId, now);
    const sEntry = entryOf(host, input.score, 'warn', now, tabId);
    if (sIdx >= 0) s.suspicious[sIdx] = sEntry;
    else s.suspicious.unshift(sEntry);
    s.suspicious = s.suspicious.slice(0, SUSPICIOUS_MAX);
  }
  // 其它 level（safe / official / unknown）只留一条 recent 记录，不参与任何计数。
  return s;
}

/** 「拦截下载次数」+1（页面级拦截用：后台没有走 downloads.cancel 流程） */
export function bumpBlocks(prev) {
  const s = Object.assign({}, prev || {});
  s.blocks = (s.blocks || 0) + 1;
  return s;
}
