/*
 * src/i18n/lang.js —— 界面语言的**唯一真源**（代号定义 + 归一 + 当前语言）
 *
 * 三项内容，缺一不可：
 *   ① 代号常量：zh_CN / en_US（与 _locales 目录名、storage.sync.uiLang 的值三处一致）
 *   ② 归一函数：旧值 zh / en、各种大小写与连字符写法 → 规范代号；未知值 → 默认
 *   ③ 当前语言：按运行上下文取（内容脚本 / 后台 / Node），取不到就默认
 *
 * 为什么「归一」必须只写一份：
 *   这个值会落盘（storage.sync.uiLang），历史版本写过 'zh' / 'en'。
 *   读的地方有六处（后台语言层 / 内容语言引擎 / 设置页 / 弹窗 / 说明页 / 领域层取词），
 *   若各写各的 `=== 'en'`，改代号就要改六处、漏一处就是「英文界面出现半句中文」。
 *   现在判断只有 `isEnglish()` 一个入口，这几种字符串比较不出这个文件。
 *
 * 为什么默认是 zh_CN 而不是「列表第一项」：
 *   归一函数的默认值必须是「坏数据时的安全落点」。中文是原始文案语言，
 *   退回它只会「不翻译」；退回英文会产出「中文原文 + 英文外壳」的半成品。
 */

export const LANG_ZH = 'zh_CN';
export const LANG_EN = 'en_US';
export const DEFAULT_LANG = LANG_ZH;

/**
 * 任意值 → 规范语言代号。**永不抛、永不返回空**。
 * 认得的写法：zh / zh_CN / zh-CN / zh_cn / ZH_CN / en / en_US / en-US / en_us / EN_us
 */
export function normalizeLang(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase().replace(/-/g, '_');
  if (!s) return DEFAULT_LANG;
  // 只认语言主标签，地区标签允许缺省（en → en_US）
  const head = s.split('_')[0];
  if (head === 'en') return LANG_EN;
  if (head === 'zh') return LANG_ZH;
  return DEFAULT_LANG;
}

/** 当前是不是英文。所有「分语言取值」的判断都走这里（别写 === 'en'）。 */
export function isEnglish(v) {
  return normalizeLang(v) === LANG_EN;
}

/**
 * 是不是**历史的**旧代号（zh / en），也就是「需要迁移并写回存储」的值。
 * 注意 en_US / zh_CN 返回 false —— 迁移必须是幂等的，写回一次之后不再触发。
 */
export function isLegacyLang(v) {
  const s = String(v == null ? '' : v).trim();
  return s === 'zh' || s === 'en';
}

/**
 * 当前界面语言。三种上下文各有一个源：
 *   · 内容脚本（独立世界）：window.__sfLang()（由内容语言引擎注册）
 *   · 后台 service worker：self.SFBG.lang（没有 window）
 *   · Node 单测 / 构建期：都没有 → 默认语言
 * 读到的值一律**经过归一**再返回，于是消费方不必再判旧值。
 */
export function currentLang() {
  try {
    if (typeof window !== 'undefined' && typeof window.__sfLang === 'function') {
      const l = window.__sfLang();
      if (l) return normalizeLang(l);
    }
    if (typeof self !== 'undefined' && self.SFBG && self.SFBG.lang) return normalizeLang(self.SFBG.lang);
  } catch (e) { /* 取不到就用默认语言，绝不因为语言判断炸掉分析 */ }
  return DEFAULT_LANG;
}
