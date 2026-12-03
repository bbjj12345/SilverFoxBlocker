/**
 * 黑名单淘汰（原 background.js 的 _dlBlPrune 的判定部分）
 *
 * 两条规则：
 *   ① 90 天未再命中即过期（`last` 太旧）；
 *   ② 上限 500 条，按最近命中时间保留 —— 超了就淘汰最久没动的。
 * 另加一条历史包袱的清理：旧版本会把共享存储的注册域（volces.com / aliyuncs.com）
 *   整段记进来，启动时直接剔除这类过宽的条目（3 级以下）。
 *
 * 只做「删哪些」这个判断，不动存储：原地修改传入的 map，返回是否发生了改动。
 *   要不要落盘由调用方决定（原实现是 changed 才 _dlBlSave）。
 */

export const DL_BL_TTL = 90 * 24 * 60 * 60 * 1000; // 90 天未再命中即过期移除
export const DL_BL_MAX = 500;

/**
 * @param {Record<string, {first?: number, last?: number, hits?: number}>} map
 * @param {number} now
 * @param {(host: string) => boolean} isSharedStorageHost
 * @returns {boolean} 是否发生了改动
 */
export function pruneBlacklist(map, now, isSharedStorageHost) {
  if (!map) return false;
  let changed = false;

  for (const d in map) {
    const e = map[d];
    if (!e || !e.last || (now - e.last) > DL_BL_TTL) { delete map[d]; changed = true; continue; }
    // 旧版本留下的过宽键（共享平台的注册域）会把整个平台一起拦掉
    if (isSharedStorageHost(d) && String(d).split('.').length < 3) { delete map[d]; changed = true; }
  }

  const keys = Object.keys(map);
  if (keys.length > DL_BL_MAX) {
    keys.sort(function (a, b) { return (map[b].last || 0) - (map[a].last || 0); });
    keys.slice(DL_BL_MAX).forEach(function (k) { delete map[k]; });
    changed = true;
  }
  return changed;
}
