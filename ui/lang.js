/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/i18n/lang.js
 *    构建：node build/build.mjs
 *    版本：2.18.12
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */

// src/i18n/lang.js
var LANG_ZH = "zh_CN";
var LANG_EN = "en_US";
var DEFAULT_LANG = LANG_ZH;
function normalizeLang(v) {
  const s = String(v == null ? "" : v).trim().toLowerCase().replace(/-/g, "_");
  if (!s) return DEFAULT_LANG;
  const head = s.split("_")[0];
  if (head === "en") return LANG_EN;
  if (head === "zh") return LANG_ZH;
  return DEFAULT_LANG;
}
function isEnglish(v) {
  return normalizeLang(v) === LANG_EN;
}
function isLegacyLang(v) {
  const s = String(v == null ? "" : v).trim();
  return s === "zh" || s === "en";
}
function currentLang() {
  try {
    if (typeof window !== "undefined" && typeof window.__sfLang === "function") {
      const l = window.__sfLang();
      if (l) return normalizeLang(l);
    }
    if (typeof self !== "undefined" && self.SFBG && self.SFBG.lang) return normalizeLang(self.SFBG.lang);
  } catch (e) {
  }
  return DEFAULT_LANG;
}
export {
  DEFAULT_LANG,
  LANG_EN,
  LANG_ZH,
  currentLang,
  isEnglish,
  isLegacyLang,
  normalizeLang
};
