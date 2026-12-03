'use strict';
/**
 * tools/lib/js-scan.js —— 极简 JS 词法扫描（供 test-arch / check-imports 共用）
 *
 * 为什么自己写而不引 AST 库：护栏必须"零依赖、随时能跑"（P-1 只允许一个构建依赖）。
 * 需求也很窄——去掉注释、区分"字符串内容"与"代码"，足够支撑
 * "某类文本只允许出现在某层"这种检查。
 *
 * 除了行注释/块注释/字符串，这里还**识别正则字面量**：
 * `/[`"']/` 这种字符类里带引号的写法，会让"把每个 / 都当除号"的扫描器直接跑偏，
 * 把后面整段代码当字符串吞掉（实测：注释里的 chrome.com 被误判成宿主 API 调用）。
 */

// 这些 token 之后出现的 `/` 一定是正则开头，而不是除号
const RE_BEFORE = new Set([
  '', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '<', '>', '~', '^',
  'return', 'typeof', 'case', 'in', 'of', 'new', 'delete', 'void', 'instanceof', 'do', 'else'
]);

/**
 * @param {string} src 源码
 * @param {{keepStrings?: boolean}} [opts] keepStrings=false 时把字符串内容抹成空格
 * @returns {string} 与原文**等长**的文本（换行保留，便于算行号）
 */
function scan(src, opts) {
  const keepStrings = !opts || opts.keepStrings !== false;
  const arr = src.split('');
  const n = src.length;
  let i = 0;
  let last = '';   // 上一个有意义的 token（单字符或关键字）

  const blank = (from, to) => {
    for (let k = from; k < to; k++) if (arr[k] !== '\n') arr[k] = ' ';
  };

  while (i < n) {
    const c = src[i];
    const d = src[i + 1];

    if (c === '/' && d === '/') {
      const s = i;
      while (i < n && src[i] !== '\n') i++;
      blank(s, i);
      continue;
    }
    if (c === '/' && d === '*') {
      const s = i;
      i += 2;
      while (i < n && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i = Math.min(n, i + 2);
      blank(s, i);
      continue;
    }
    if (c === '/' && RE_BEFORE.has(last)) {
      const s = i;
      i++;
      let inClass = false;
      while (i < n) {
        const ch = src[i];
        if (ch === '\\') { i += 2; continue; }
        if (ch === '\n') break;
        if (ch === '[') inClass = true;
        else if (ch === ']') inClass = false;
        else if (ch === '/' && !inClass) { i++; break; }
        i++;
      }
      blank(s, i);   // 正则内容也抹掉：它既不是注释也不是"人类可读文案"
      last = 'x';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c;
      const bodyStart = i + 1;
      i++;
      while (i < n) {
        if (src[i] === '\\') { i += 2; continue; }
        if (src[i] === q) break;
        if (q !== '`' && src[i] === '\n') break;   // 未闭合：就地断开，别吞掉后面整段
        i++;
      }
      if (!keepStrings) blank(bodyStart, Math.min(i, n));
      i++;                                        // 跳过收尾引号
      last = 'x';
      continue;
    }
    if (!/\s/.test(c)) {
      if (/[A-Za-z_$]/.test(c)) {
        // 收集一个完整单词，供 RE_BEFORE 判断 return/typeof 这类关键字
        const s = i;
        while (i < n && /[A-Za-z0-9_$]/.test(src[i])) i++;
        last = RE_BEFORE.has(src.slice(s, i)) ? src.slice(s, i) : 'x';
        continue;
      }
      last = c;
    }
    i++;
  }
  return arr.join('');
}

/** 取出所有字符串字面量（在已去注释的文本上调用；跳过跨行误判） */
function stringLiterals(code) {
  const out = [];
  const re = /(['"`])((?:\\.|(?!\1)[^\\])*)\1/g;
  let m;
  while ((m = re.exec(code))) {
    if (m[2].includes('\n')) continue;
    out.push({ quote: m[1], body: m[2], index: m.index });
  }
  return out;
}

module.exports = { scan, stringLiterals };
