/*
 * src/entries/collect.js —— 采集层的浏览器入口（兼容壳）
 *
 * 只做三件事：拿到宿主对象、把名单层的分类能力注入进去、把 API 交出去。
 * 全局挂载在 build/build.mjs 的 footer 里（源码不写 window.*，R-7）。
 *
 * 为什么 classifyLink 要注入而不是 import：
 *   它是 SF_IOCS / SF_ANALYZER 的能力，背后是 60 KB 名单数据。采集包里只有 3 处用到
 *   它的返回值（判下载直链），为这一点把整份名单复制进采集包并不划算，
 *   也让「名单数据换来源」变成采集层的改动 —— 注入之后换来源只改本文件一行。
 */
import { createCollector } from '../platform/collect/index.js';

const W = typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : {});

export const API = createCollector({
  doc: W.document,
  win: W,
  loc: W.location,
  classifyLink: function (u) {
    const A = W.SF_ANALYZER;
    return A && typeof A.classifyLink === 'function' ? A.classifyLink(u) : '';
  }
});
