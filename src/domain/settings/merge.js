/*
 * src/domain/settings/merge.js —— 设置合并与名单覆盖（纯函数）
 *
 * 两条规则，都必须与旧实现逐字一致：
 *   ① 默认值 ← 存储值：**顶层浅合并**（Object.assign）。嵌套对象（enabled / threatIntel /
 *      communityLists / 各名单）整体覆盖，不做深合并 —— 深合并会让「用户关掉某一个子开关」
 *      在升级后又被默认值打开，是很容易踩的坑，这里显式保持浅合并。
 *   ② 自定义名单以 storage.local 为准（列表可能超过 sync 单键 8KB 上限，SFListStore 已迁到 local）：
 *      只覆盖 SFListStore 真正返回的键，其余设置不动。
 */

/** 默认值与存储值的顶层合并（存储值为空时不报错） */
export function mergeSettings(defaults, stored) {
  return Object.assign({}, defaults, stored || {});
}

/** 把 storage.local 里的自定义名单覆盖进设置（返回新对象，不改入参） */
export function applyLists(settings, lists) {
  const src = lists || {};
  const out = Object.assign({}, settings || {});
  const keys = Object.keys(src);
  for (let i = 0; i < keys.length; i++) out[keys[i]] = src[keys[i]];
  return out;
}
