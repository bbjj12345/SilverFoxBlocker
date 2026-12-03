/*
 * src/app/content/intel-banner/index.js —— 威胁情报横幅的唯一出口（R-11）
 *
 * 一个工厂：createIntelBanner(env) → { queryAndShow, render, appendSimple, renderOpenPhish, ... }。
 * 删掉这个目录，content/main.js 只是少几条横幅 —— 判定、拦截、UI 浮层一行不用改。
 */
export { createIntelBanner } from './banner.js';
