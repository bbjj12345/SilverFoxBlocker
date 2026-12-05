/*
 * src/kernel/data-source.js —— 内置名单数据的唯一取用点
 *
 * 为什么它不在 src/data/（P1 第 2 步挪出来的）：
 *   src/data/** 的规矩是"只有字面量，没有一行逻辑"（R-12 会检查），而本文件是
 *   「按运行环境挑数据源」的基础设施代码 —— 有函数、有分支、有 require。
 *   放在数据目录里会让"数据层纯洁"这句话变成谎话，所以归到 kernel。
 *
 * 为什么需要这个文件（而不是把数据当参数注入）：
 *   lists 与 engine 里有一批**模块级派生常量**（OFFICIAL_SET / KNOWN_BAD_SET / 品牌词正则 …），
 *   它们在模块求值时就由数据算好了。如果数据是"import 之后再 initData 注入"，
 *   ESM 的求值顺序会让那些常量先用空数据算一遍，之后再也补不回来（实测 isOfficialDomain 全 false）。
 *   因此数据必须在**模块求值之前**就已就位 —— 也就是由本文件在模块图里更早求值。
 *
 * 三种运行上下文：
 *   · 内容脚本：window.SF_IOCS（manifest 的 content_scripts 里 iocs.js 排在 analyzer 之前）
 *   · Service Worker：self.SF_IOCS（importScripts 顺序同上）
 *   · Node 测试：module.require('./iocs')（相对**执行中的 bundle** 解析，即 rules/iocs.js）
 *
 * ── P1 第 2 步（1.2 数据下沉）之后仍然保留本文件，理由如下 ──
 *   数据已经搬到 src/data/**（纯字面量），但 analyzer **不直接 import 它**，而是继续读全局：
 *     ① 直接 import 会让 220 KB 的特征库同时打进 rules/iocs.js 与 rules/analyzer.js 两份，
 *        运行时是两个互不相干的数组对象 —— 内存翻倍，且"改一处生效两处"的错觉会埋雷；
 *     ② 全局拿到的是**同一个对象**，所以 test-exception.js 那种"改 EXCEPTION_DOMAINS 再加载
 *        analyzer"的注入手法照旧有效；
 *     ③ 加载顺序本来就有保证（manifest / importScripts 都把 iocs 排在前面）。
 *   等 P4 把数据收口、SF_IOCS 全局退场时，本文件会变成
 *   `export { API as DATA } from '../entries/iocs.js'` —— 那时两个包合并，重复才消失。
 */
function resolve() {
  if (typeof window !== 'undefined' && window.SF_IOCS) return window.SF_IOCS;
  if (typeof self !== 'undefined' && self.SF_IOCS) return self.SF_IOCS;
  if (typeof module !== 'undefined' && module && typeof module.require === 'function') {
    try { return module.require('./iocs'); } catch (e) { /* 落到空数据 */ }
  }
  return {};
}

export const DATA = resolve();
