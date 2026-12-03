/*
 * src/entries/host.js —— ui/ 页面脚本的宿主门面（装配入口）
 *
 * 产物 ui/host.js，是**唯一的 ESM 产物**（页面用 <script type="module"> 直接加载）。
 *
 * 依赖方向：ui/options.js 等 → ui/host.js（产物）→ src/app/ui-host（端口面）→ src/platform（宿主）
 *   为什么不让页面直接 import platform：见 src/app/ui-host/index.js 的注释（R-8）。
 *   入口在这里做唯一的装配动作，页面与端口面都不 import platform。
 *
 * 为什么用一堆具名 export 而不是 `export * from ...`：
 *   ESM 的导出面是**静态**的，`export *` 会把平台层全量能力（alarms / scripting / …）
 *   一并交给页面，等于把 R-8 的清单作废。这里逐个列出的正是「页面能看到什么」。
 *   加一块能力必须改这个文件 —— 这就是让「要不要给页面」变成一次显式决定。
 *
 * 产物与源码必须分离（P-3）：发布包里是 ui/host.js，不带 src/。
 */
import * as platform from '../platform/browser.js';
import { createUiHost } from '../app/ui-host/index.js';

const uiHost = createUiHost(platform);

export const runtime = uiHost.runtime;
export const storage = uiHost.storage;
export const tabs = uiHost.tabs;
export const downloads = uiHost.downloads;
export const hasStorage = uiHost.hasStorage;
