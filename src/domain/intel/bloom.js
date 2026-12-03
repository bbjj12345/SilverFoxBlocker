/*
 * src/domain/intel/bloom.js —— 布隆过滤器的哈希与置位/查询（纯计算）
 *
 * HaGeZi 与 AdBlock 两份名单用的是同一套哈希与位运算（只有 k / bitsPerEntry 不同），
 * 此前在 background.js 里各写一遍（hgHashRange / adlHashRange 逐字相同），
 * 于是「连坐口径」「误判率」这种参数一旦调整就得改两处。
 *
 * 这里只保留**纯计算**，不持有任何位图状态：
 *   · 原实现的哈希结果写在模块级 _hgH1/_hgH2 全局上，是为了避免每次分配对象；
 *     这里改成调用方传一个 out 对象（同样零分配，但没有跨模块的隐式共享状态）。
 * 位图本身、参数 k/m、单飞锁、IDB 读写，全归各自名单源自己管。
 */

/**
 * 单趟扫描字符区间做哈希，顺便把 A-Z 折叠成 a-z（不产生任何子串）。
 * 结果写进 out.h1 / out.h2（都是 >>> 0 的无符号 32 位）。
 */
export function hashInto(out, s, start, end) {
  let h1 = 0x811c9dc5, h2 = 0x27d4eb2d;
  for (let i = start; i < end; i++) {
    let c = s.charCodeAt(i);
    if (c >= 65 && c <= 90) c += 32;
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (h2 + c) >>> 0;
    h2 = Math.imul(h2, 2246822519) >>> 0;
    h2 = (h2 ^ (h2 >>> 13)) >>> 0;
  }
  out.h1 = h1 >>> 0;
  out.h2 = h2 >>> 0;
}

/**
 * k 个位置由 (h1 + i*h2) 派生（Kirsch–Mitzenmacher 双哈希构造）。
 * h2 强制置奇位，避免 h2 === 0 时 k 次都落到同一个位置。
 */
export function bloomSetAt(bits, m, k, h1, h2) {
  const a = h1 >>> 0;
  const b = (h2 | 1) >>> 0;
  for (let i = 0; i < k; i++) {
    const idx = ((a + Math.imul(i, b)) >>> 0) % m;
    bits[idx >>> 3] |= (1 << (idx & 7));
  }
}

export function bloomTestAt(bits, m, k, h1, h2) {
  const a = h1 >>> 0;
  const b = (h2 | 1) >>> 0;
  for (let i = 0; i < k; i++) {
    const idx = ((a + Math.imul(i, b)) >>> 0) % m;
    if ((bits[idx >>> 3] & (1 << (idx & 7))) === 0) return false;
  }
  return true;
}
