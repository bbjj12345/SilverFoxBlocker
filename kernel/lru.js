/*
 * src/kernel/lru.js —— 有界缓存的淘汰策略（原 rules/analyzer.js 314-347）
 *
 * 原样搬出：纯函数，不持有状态，任何层都能用。
 * 规则：命中即移到队尾；满了只淘汰最旧的一条（不再整表 clear）。
 */


let DATA = {};
/** 由 entries 层注入内置名单数据（P1 的 1.2 步会改为直接 import data/） */
export function initData(d) { DATA = d || {}; }

  // ============ 有界缓存的淘汰策略（2026-11-24）============
  // 旧写法：缓存条数超过上限时直接 `cache.clear()` —— 一次性丢掉**全部**条目。两个实际影响：
  //   ① 抖动：清空后紧接的几页全部落到冷路径（仿冒检测的品牌词矩阵 + 编辑距离、官网表扫描、
  //      通配正则编译），表现为「偶发卡顿」；而重判 / 多标签页往往集中在同一时刻发生；
  //   ② 命中率塌陷：被清掉的常常正是刚用过、马上还要用的热条目（同源主机在页面上反复出现），
  //      清完立刻又算一遍，等于白算。
  // 现改为 LRU：命中即把该条移到队尾（Map 保留插入顺序），满了只淘汰**最旧的一条**。
  //   容量仍然有界（不会无界增长），单次淘汰 O(1)，不再出现「整表归零」的瞬间。
  const _CACHE_MISS = Symbol('cache-miss');
  function _lruGet(cache, key) {
    if (!cache.has(key)) return _CACHE_MISS;
    const v = cache.get(key);
    cache.delete(key);          // 重新插入 → 排到队尾（最近使用）
    cache.set(key, v);
    return v;
  }
  function _lruPut(cache, key, val, max) {
    if (cache.has(key)) cache.delete(key);
    else if (cache.size >= max) cache.delete(cache.keys().next().value);   // 只淘汰最旧的一条
    cache.set(key, val);
  }

  // 域名判定结果缓存：名单是静态数据，同一域名的判定结果恒定不变。
  // 页面内链接高度同源（同一 host 反复出现），缓存把重复查询摊平为一次 Map 读取。
  // 限容 4096 防极端页面（数千个不同外链域名）无界增长。
  function _memoHost(cache, hostname, calc) {
    const k = hostname || '';
    const hit = _lruGet(cache, k);
    if (hit !== _CACHE_MISS) return hit;
    const r = calc(k);
    _lruPut(cache, k, r, 4096);
    return r;
  }


export {
  _CACHE_MISS,
  _lruGet,
  _lruPut,
  _memoHost
};
