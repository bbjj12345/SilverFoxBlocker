/*
 * src/entries/platform.js —— 宿主平台层的装配入口
 *
 * 产物 rules/platform.js 挂 self.SF_PLATFORM，供 background.js 用 importScripts 加载。
 *
 * 为什么 background 需要它：
 *   background.js 是 service worker 入口，只能 importScripts（不能 import ESM），
 *   所以它必须通过一个构建产物拿到平台层 —— 这与 content.js 拿 SF_COLLECT / SF_UI 同构。
 *
 * 兼容壳由 build footer 暴露，本文件不写全局（R-7）。
 */
/*
 * ⚠️ 绑定名不要叫 `browser`：`browser.xxx` 与 WebExtension 的宿主全局 `browser` 长得一模一样，
 *   tools/test-arch.js 的 R-2b 按文本判定「非 platform 层出现宿主调用」，会把这 9 行全算成违规。
 *   那 9 处是误报（R-2b 从 215 降到 206 就是删掉这批误报），但误报会让规则读数失真 ——
 *   以后有人照着「206 也不多」继续加码，就分不清哪些是真债。叫 host 就没有这个歧义。
 */
import * as host from '../platform/browser.js';

export const API = {
  runtime: host.runtime,
  storage: host.storage,
  tabs: host.tabs,
  downloads: host.downloads,
  alarms: host.alarms,
  notifications: host.notifications,
  webNavigation: host.webNavigation,
  scripting: host.scripting,
  has: host.has
};
