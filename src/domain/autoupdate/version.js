/*
 * src/domain/autoupdate/version.js —— 版本号比较（纯逻辑，第 5 步 5.3）
 *
 * 从 background.js 的 sfAutoNormTag / sfAutoCmpVersion 原样下沉。
 * 与 ui/options.js 的 sfCmpVersion 同语义：逐字节相同即同版本；
 * 否则按 . - + 分段，逐段数值比较，缺位按 0，非数字段退化为字符串比较。
 *
 * 零宿主、零 CJK（R-1 / R-2a）：这里只产比较结果，不产句子、不碰 storage。
 */

/** 去掉前导 v / V 与首尾空白。 */
export function normTag(t) {
  return String(t || '').trim().replace(/^v/i, '');
}

/**
 * 比较两个版本：remote > local 返回 1，相等 0，小于 -1。
 * 空值按 0 处理（不抛错）—— 与旧实现完全一致。
 */
export function cmpVersion(remote, local) {
  const a = normTag(remote), b = normTag(local);
  if (!a || !b) return 0;
  if (a === b) return 0;
  const pa = a.split(/[.\-+]/), pb = b.split(/[.\-+]/);
  const n = Math.max(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const x = pa[i] === undefined ? '0' : pa[i];
    const y = pb[i] === undefined ? '0' : pb[i];
    const nx = /^\d+$/.test(x) ? parseInt(x, 10) : NaN;
    const ny = /^\d+$/.test(y) ? parseInt(y, 10) : NaN;
    if (!isNaN(nx) && !isNaN(ny)) {
      if (nx !== ny) return nx > ny ? 1 : -1;
      continue;
    }
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
