/*
 * src/domain/rescue/hrkill.js —— 火绒专杀版本探测的二分（纯算法）
 *
 * 上游没有「最新版」接口：版本号是连续整数，只有「这个版本的文件存不存在」这一个信号
 * （HEAD 200 / 404，见 app 层的 versionExists）。所以用**倍增 + 二分**找最大存在版本：
 *   1) 先探 seed（页面给的版本，可能是旧的；拿不到时用 200）；
 *   2) seed 存在 → 上界 seed+2000，从 seed 起二分开区间找最高；
 *   3) seed 不存在 → 说明是旧版本或页面撒谎，回到 [1, seed-1] 找。
 *
 * 为什么上界是 +2000：实测一年约涨 300~500，2000 足够覆盖三四年；
 * 取有限上界而不是无限倍增，是为了**最坏情况可预测**（探测次数封顶 ~11+11 次）。
 *
 * 领域层不碰网络：`exists(v) -> Promise<string|null>`（存在的服务器名 / 不存在）由调用方注入。
 */
export const SEED_FALLBACK = 200;
export const UPPER_SPAN = 2000;

/**
 * @param {number} seed 页面给的版本号（<=0 或非数字时用 SEED_FALLBACK）
 * @param {(v: number) => Promise<string|null>} exists
 * @returns {Promise<{ ok: true, version: number, server: string } | { ok: false, reason: string }>}
 */
export async function findHighestVersion(seed, exists) {
  const start = (seed && seed > 0) ? seed : SEED_FALLBACK;
  let lo, hi;
  if (await exists(start)) {
    lo = start; hi = start + UPPER_SPAN;
  } else {
    lo = 1; hi = start - 1;
    if (hi < lo) return { ok: false, reason: 'seed_missing' };
  }
  let last = null;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (await exists(mid)) { last = mid; lo = mid + 1; }
    else hi = mid - 1;
  }
  if (last == null) return { ok: false, reason: 'none_found' };
  const srv = await exists(last);
  if (!srv) return { ok: false, reason: 'verify_failed' };
  return { ok: true, version: last, server: srv };
}

/** 版本号 → 文件名（与上游一致） */
export function hrkillFileName(v) {
  return 'hrkill_unsign-1.0.0.' + v + '.exe';
}

/** 版本号 + 服务器 → 直链 */
export function hrkillUrl(server, v) {
  return 'https://' + server + '.huorong.cn/hrkill/' + hrkillFileName(v);
}

const VERSION_RE = /hrkill_unsign-1\.0\.0\.(\d+)\.exe$/i;

/** 从任意 URL 里抠版本号（页面给的是旧直链，只借它的版本当 seed） */
export function parseHrkillVersion(url) {
  const m = VERSION_RE.exec(url || '');
  return m ? parseInt(m[1], 10) : null;
}
