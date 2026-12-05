/*
 * src/kernel/cache-slots.js —— 判定结果缓存的「槽位」（P1 第 1 步新增）
 *
 * 为什么需要这个文件：名单注入（registerCloudX）必须让判定缓存失效，
 * 但缓存由 engine 使用、名单由 lists 拥有。若让 lists 直接调 engine，
 * 就多出一条「下层反向依赖上层」的通路（C-0 明令禁止的回调式联动）。
 * 做法：缓存对象由 kernel 持有，engine 与 lists 都只依赖 kernel ——
 * 一方写、一方清，彼此不知道对方存在。
 *
 * 原实现是 analyzer.js 里的三处 const _xCache = new Map()（1621 / 1934 / 2764），
 * 集中到这里后行为不变（容量仍由各自的 _memoHost/_lruPut 控制）。
 */
export const caches = {
  official: new Map(),   // 官网域名判定（isOfficialDomain）
  brandSelf: new Map(),  // 品牌方自家站点（isBrandSelfSite）
  spoofHost: new Map()   // 仿冒检测 host 级缓存（detectSpoofCached）
};
