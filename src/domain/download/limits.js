/*
 * src/domain/download/limits.js —— 下载判定域的时间窗与容量上限
 *
 * 全部是数字：调参只改这里，判断逻辑（gesture / auth-model / site-first）读这些常量。
 * 单独成文件的原因：这些值有「实测依据」（见各自注释），改动必须能在一处读完整套窗口，
 * 否则调一个忘一个，会出现「手势 10s、授权 2.5s」这类自相矛盾的组合。
 */

/* 强手势与下载「同主机 / 同 URL / 同文件名」的有效期 */
export const STRONG_MATCH_MS = 10000;
/* 任意强手势在 2.5s 内 → 视为本次下载的直接触发者（点「下载」后新开标签再落盘的常见范式） */
export const STRONG_RECENT_MS = 2500;
/* 强手势环形缓冲上限 */
export const STRONG_MAX = 12;
/* 非高危文件：4s 内有过任意手势即放行（沿用旧语义） */
export const GESTURE_FRESH_MS = 4000;
/* 分析窗口：1.5s 内没有强手势就认定是自动下载 */
export const GESTURE_ANALYSIS_MS = 1500;

/* 授权模型：手势有效期（同 origin 直接匹配） */
export const AUTH_GESTURE_TTL_MS = 2500;
/* 跳转携带意图：点了下载链接后经中转/感谢页再下载，10s 内有效 */
export const NAV_INTENT_MS = 10000;
/* 分卷补偿窗口 */
export const GRACE_MS = 500;
/* 分卷最多补偿几个 */
export const GRACE_MAX = 3;

/* 授权条目在 session 里的保留上限（洗手势 10s / 授权 6h / 待确认 10min） */
export const GESTURE_KEEP_MS = 10000;
export const GRANT_KEEP_MS = 6 * 3600 * 1000;
export const PENDING_KEEP_MS = 600000;

/* 「已按用户意图放行」标记的有效期：分析闸门据此不要二次取消 */
export const AUTH_PASS_TTL_MS = 15000;

/* 每站首次确认：最多记 2000 个站点，超了按最近确认时间淘汰；半年没再确认就重新问 */
export const SITE_FIRST_MAX = 2000;
export const SITE_FIRST_TTL = 180 * 24 * 3600 * 1000;
