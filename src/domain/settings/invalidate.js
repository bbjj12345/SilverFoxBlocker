/*
 * src/domain/settings/invalidate.js —— 「这条存储变更要不要丢弃设置缓存」的唯一定据
 *
 * 旧实现把判据写在监听器里，两个区各一条 if，且注释里已经出现过一次险情：
 * 「云端名单 / 统计也写在 local，若不加判断会每次同步都丢掉设置缓存」——
 * 即：膨胀的判据会变成「每写一次统计就重读一遍 sync 设置」。
 *
 * 因此这里把判据写成一张可枚举的表：
 *   · sync 区：任意键 → 失效（sync 里只有设置，没有别的东西）；
 *   · local 区：**只认三份自定义名单**（allowlist / customBadDomains / exceptionDomains），
 *     其余（云端名单镜像 / 统计 / 学习日志 / 下载黑名单）一律不失效。
 *
 * ⚠️ 新增「放在 local 的设置类键」时必须同时加进 LOCAL_SETTING_KEYS，
 *    否则改了设置后台还在用旧值（这类 bug 只在用户改了设置又立刻触发判定时才看得见）。
 */

/** 写在 storage.local 里的设置类键（只有这三份名单以 local 为真源） */
export const LOCAL_SETTING_KEYS = ['allowlist', 'customBadDomains', 'exceptionDomains'];

/**
 * @param {'sync'|'local'|'session'|'managed'} area
 * @param {object} changes storage.onChanged 的 changes
 * @returns {boolean} true = 设置缓存已过期，下次 getSettings 必须重读
 */
export function shouldInvalidate(area, changes) {
  if (area === 'sync') return true;
  if (area !== 'local' || !changes) return false;
  for (let i = 0; i < LOCAL_SETTING_KEYS.length; i++) {
    if (changes[LOCAL_SETTING_KEYS[i]]) return true;
  }
  return false;
}
