/*
 * background-i18n.js —— 【已停用 · 5.17 / 2026-12-02】
 *
 * 本文件原先是 background.js 用 importScripts 加载的经典脚本，通过 `self.SFBG = ...`
 * 挂一个全局（那是 R-7「禁止全局挂载」唯一剩下的一处存量）。
 *
 * 5.17 起语言层并进了 bundle：
 *   · 实现：src/app/bg-i18n/index.js —— createBgI18n({ storage, onChanged })，零 import，端口注入；
 *   · 出口：src/entries/background.js 导出 createBgI18n → 打包成 bg/background-main.js；
 *   · 装配：background.js 里 `const SFBG = BG.createBgI18n({ storage, onChanged })`
 *     （SFBG 这个名字保留，因为全文有 100+ 处 SFBG.t(...) 调用点）。
 *
 * 因此本文件：
 *   · 已从 background.js 的 importScripts 清单移除；
 *   · 已从 tools/build_release.py 的 FILES 白名单移除（不会进包）；
 *   · 保留在此仅为留档 —— 项目规矩是「旧代码只注释保留、不直接删除」。
 *     它不含任何可执行赋值，所以 R-7 读数为 0；改动它不会影响任何行为。
 *
 * ===== 以下为停用前的原文实现，照录备查 =====
 *
 * // 后台（service worker）的语言层（2026-11-30）
 * // ---------------------------------------------------------------
 * // 两件事：
 * //   1) **系统通知**（Windows 右下角 toast / macOS 通知中心）的文案；
 * //   2) **威胁情报横幅的结论句**（VirusTotal / URLhaus / NetAPI）——这几句是后台按
 * //      引擎分级现拼出来的（「仅 N 个二级引擎检出：…」），只能在这里按语言生成。
 * // 页面里的浮层、横幅、toast 由 content/i18n-content-engine.js 负责；
 * // 设置页由 ui/i18n.js 负责。三处共用同一个 storage.sync.uiLang。
 * //
 * // 为什么不在后台读整本词典：后台只弹寥寥几条通知，内联两条文案比加载 700 条
 * // 便宜得多，也不会把设置页的文案带进 service worker。
 * 'use strict';
 *
 * self.SFBG = (function () {
 *   var lang = 'zh';
 *
 *   function norm(v) { return v === 'en' ? 'en' : 'zh'; }
 *
 *   try {
 *     chrome.storage.sync.get('uiLang', function (r) {
 *       lang = norm(r && r.uiLang);
 *     });
 *     chrome.storage.onChanged.addListener(function (changes, area) {
 *       if (area !== 'sync' || !changes || !changes.uiLang) return;
 *       lang = norm(changes.uiLang.newValue);
 *     });
 *   } catch (e) { // 没有 storage（极少见）时保持中文
 *   }
 *
 *   return {
 *     get lang() { return lang; },
 *     // t('中文', 'English')
 *     t: function (zh, en) { return lang === 'en' ? en : zh; }
 *   };
 * })();
 */
