/*
 * src/ui/kit/icons.js —— 多个组件共用的图标
 *
 * 为什么放在 kit 而不是某个组件里：
 *   盾牌图标被拦截浮层与下载弹窗同时使用。挂在其中一个组件下，
 *   另一个就得跨组件 import —— 那等于让「下载弹窗」依赖「拦截浮层」，
 *   删掉浮层时下载弹窗跟着编译不过。kit 是它们的**共同下游**，谁都不依赖谁。
 *
 * 为什么 kit 与 components 之间要有显式的依赖边（arch-map.dependencyEdges）：
 *   R-10 默认禁止同层目录互相 import。kit 的定位是「共用小件」而不是「并列功能」，
 *   多个消费者单向读取它、它自己不 import 任何组件，所以不可能成环。
 *   这条边是**声明式**的：新增消费者要补一条边，等于强迫作者想一遍方向对不对。
 *
 * 纯 SVG，无文案、无宿主 API：换图标只改这个文件，两个弹窗同时生效。
 */

export const SHIELD_SVG = '<svg class="sf-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z" fill="rgba(255,90,90,.16)" stroke="#ff7a7a" stroke-width="1.4"/>' +
  '<path d="M12 8v5" stroke="#ffd36e" stroke-width="1.8" stroke-linecap="round"/>' +
  '<circle cx="12" cy="16.4" r="1.25" fill="#ffd36e"/></svg>';
