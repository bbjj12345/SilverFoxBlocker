/*
 * src/i18n/legacy-sfdt.js —— 双语取词 SFDT（原 rules/analyzer.js 25-40）
 *
 * 迁移期保留：领域层本该只产事实码（ADR-1），这里是「领域层还在造句子」的唯一出口。
 * 单独成文件是为了让 test-arch 的 R-1（领域层零 CJK）能精确量到「还剩多少句子悬在 domain 里」。
 */
import { isEnglish } from './lang.js';
export function SFDT(zh, en) {
  try {
    var l = '';
    if (typeof window !== 'undefined' && typeof window.__sfLang === 'function') l = window.__sfLang();
    else if (typeof self !== 'undefined' && self.SFBG && self.SFBG.lang) l = self.SFBG.lang;
    // 5.29：语言代号归一（zh/en → zh_CN/en_US）只有一份实现，这里不写 `=== 'en'`
    return isEnglish(l) ? en : zh;
  } catch (e) { return zh; }
}
