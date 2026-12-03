/*
 * src/app/content/banner-stack/index.js —— 横幅堆叠容器的唯一出口（R-11）
 *
 * 共用小件：intel-banner 与 cloud-update 都只通过这里拿容器。
 * 删掉它，两个横幅模块都编译不过 —— 这不是耦合，是「它们共用一个基础设施」的事实。
 */
export { createBannerStack } from './stack.js';
