/*
 * src/domain/intel/domain-hit.js —— 域名命中（精确 + 逐级回溯父域）
 *
 * 四个名单源（OpenPhish / PhishDestroy / HaGeZi / AdBlock）此前各写一遍同样的回溯循环，
 * 口径必须完全一致：www.a.evil.com → a.evil.com → evil.com。这里收成一处，
 * 让「连坐口径」只有一个答案。
 *
 * 两种存储形态共用同一个回溯骨架：
 *   · 明文集合 → predicate 是 set.has
 *   · 布隆位图 → predicate 是位图测试
 * 差别只在 predicate，回溯逻辑一行都不用抄第二遍。
 */

/** 末尾的点去掉（FQDN 写法 www.a.com. 与 www.a.com 视为同一域名）。 */
function normalize(host) {
  let d = String(host || '').toLowerCase();
  if (d.charAt(d.length - 1) === '.') d = d.slice(0, -1);
  return d;
}

/**
 * @param {string} host
 * @param {(domain:string)=>boolean} test
 */
export function domainHitWith(host, test) {
  let d = normalize(host);
  while (d) {
    if (test(d)) return true;
    const i = d.indexOf('.');
    if (i < 0) return false;
    d = d.slice(i + 1);
  }
  return false;
}

/** 明文域名集合的命中判定（空集合直接 false，省掉回溯）。 */
export function domainHit(set, host) {
  if (!set || !set.size) return false;
  return domainHitWith(host, function (d) { return set.has(d); });
}
