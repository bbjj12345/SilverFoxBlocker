/*
 * src/app/content/observers/index.js —— 观察器族的唯一出口（R-11）
 *
 * 两个「扫页面、往后台送一条消息」的观察器，都不改页面、不碰主流程标志：
 *   createResolverProbe   跳转端点探测（判危后跟两个同源端点，找出隐藏的分发域）
 *   createPayloadHarvest  载荷链接静态嗅探（判危后静态扫 DOM，把写死在 href / 内联脚本里的载荷域记下来）
 *
 * 两者互不 import，各自按注入的端口工作。删掉任一，判定、拦截、UI 一行不用改。
 */

export { createResolverProbe } from './probe.js';
export { createPayloadHarvest } from './payload.js';
