/*
 * src/app/content/dl-entry/index.js —— 下载入口识别与禁用的唯一出口（R-11）
 *
 * 两个出口，两个用途：
 *   createIdentify(env)       纯判定（不改 DOM）—— 谁要判「这像不像下载入口」都可以用，
 *                             手势信标就是这么拿的，保证两边判据一致。
 *   createDlEntryGuard(env)   判定 + 灰化 + 账本 + 恢复。有副作用，全局只应有一个实例。
 *
 * 删掉这个目录，content/main.js 只是不再灰化入口 —— 拦截主流程（点击守卫、下载暂停条、
 * 后台放行）都还在。反过来说，主流程删掉时这个目录一行也不用改。
 */
export { createIdentify } from './identify.js';
export { createDlEntryGuard } from './guard.js';
