/*
 * src/domain/settings/index.js —— 设置域的纯逻辑出口（R-11）
 *
 * 只有算：默认值与存储值的合并规则（merge）、名单覆盖、缓存失效判据（invalidate）。
 * 默认值本身是数据，在 src/data/settings-defaults.js（允许中文注释，纯字面量）。
 * 读缓存 / 读写 storage.sync 在 src/app/settings/store.js。
 */
export { mergeSettings, applyLists } from './merge.js';
export { LOCAL_SETTING_KEYS, shouldInvalidate } from './invalidate.js';
