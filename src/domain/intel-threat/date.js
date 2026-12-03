/*
 * src/domain/intel-threat/date.js —— 情报源时间串规整（纯函数）
 *
 * 上游（URLhaus / NetAPI）返回的格式不统一："YYYY-MM-DD HH:MM:SS"、ISO 8601、
 * 偶尔还有完全无法解析的串。统一成 YYYY-MM-DD：横幅一行放不下长串，
 * 而日期精度对这些情报足够。
 *
 * 识别不出日期时截断原值（最多 20 字符），而不是丢弃 —— 宁可显示一个怪串，
 * 也不要让用户以为「没有时间信息」。
 */
export function fmtIntelDate(v) {
  const s = String(v || '').trim();
  if (!s) return '';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const t = Date.parse(s);
  if (isFinite(t)) {
    try { return new Date(t).toISOString().slice(0, 10); } catch (e) {}
  }
  return s.slice(0, 20);
}
