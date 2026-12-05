#!/usr/bin/env node
'use strict';
/**
 * tools/check-imports.js —— 拆分期的「漏 import」静态检查（迁移期工具，P4 后可删）
 *
 * 为什么需要它：把一张 4600 行的 IIFE 拆成多个 ESM 模块时，漏掉一个 import
 * 只会在**那条代码路径被执行到**时才 ReferenceError —— 测试覆盖不到的分支会静默带病上线。
 * 这个脚本把「用到但没声明、也没 import 的顶层符号」一次性列出来。
 *
 * 做法（故意用最笨但可靠的办法）：
 *   1) 从 git 历史/备份里的原始单文件里收集**全库顶层符号表**（只看顶格的 function/const/let/var）；
 *   2) 逐个模块扫：该符号被使用、但本模块既没声明、也没 import → 报告缺失；
 *   3) 本地变量/参数不在符号表里，因此不会误报。
 *
 * 用法：node tools/check-imports.js [--baseline <原始analyzer路径>]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const bi = args.indexOf('--baseline');
const BASELINE = bi >= 0 ? args[bi + 1] : '.bak/20261201_1110_step0_baseline/rules/analyzer.js';

const src = fs.readFileSync(path.join(ROOT, BASELINE), 'utf8').split('\n');
const symbols = new Set();
for (const line of src) {
  const m = /^\s{0,2}(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*))/.exec(line);
  if (m) symbols.add(m[1] || m[2]);
}
// 原始文件顶格的 IOCS / API 也算符号（拆走后由 entry 提供）
symbols.add('IOCS');

/**
 * 这个 `/` 是正则字面量的开头吗？
 * 依据上一个**非空白**字符判断（JS 里正则只能出现在「表达式开头」的位置）。
 * 不做完整词法分析：这里只需要不把 `/['"]/` 里的引号误当成字符串开头。
 */
function regexAllowed(out) {
  const s = out.replace(/\s+$/, '');
  if (!s) return true;
  const c = s[s.length - 1];
  if ('=(:,![&|?{};+-*%<>~^'.indexOf(c) >= 0) return true;
  return /(?:^|[^\w$])(?:return|typeof|instanceof|in|of|new|delete|void|case|do|else|yield|await)$/.test(s);
}

function strip(code) {
  let out = ''; let i = 0; const n = code.length;
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (c === '/' && d === '/') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') {
      i += 2;
      // ★ 5.21 修：注释内容不写回，但**换行必须保留**。
      //   原实现把注释里的一切（含 \n）一起跳过，于是「紧跟多行注释的函数声明」会被
      //   拼到上一行的行尾，`^\s{0,2}(function|...)` 再也匹配不到它 ——
      //   content/main.js 里 resolveListTier 前面正好有一段 /* 旧实现 */ 注释，
      //   就被误报成「用到但没声明」。行数守恒也让报错行号仍然可读。
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) {
        if (code[i] === '\n') out += '\n';
        i++;
      }
      i += 2; continue;
    }
    if (c === '/' && regexAllowed(out)) {
      // ★ 5.21 修：正则字面量必须整体跳过。
      //   原实现不认识正则，于是 `/[^\s"'<>（）]/` 里的引号被当成字符串起点，
      //   一路吃到下一个引号，把中间几百行真实代码变成空白 —— 那些函数就成了
      //   「用到但没声明」。content/main.js 里有多处这种正则，一搬进 src/ 立刻暴雷。
      i++;
      let inClass = false;
      while (i < n) {
        const ch = code[i];
        if (ch === '\\') { i += 2; continue; }
        if (ch === '[') inClass = true;
        else if (ch === ']') inClass = false;
        else if (ch === '/' && !inClass) { i++; break; }
        else if (ch === '\n') break;          // 正则不跨行：说明判断错了，就地收手
        i++;
      }
      while (i < n && /[a-z]/.test(code[i])) i++;   // flags
      out += ' ';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const q = c; i++;
      while (i < n) { if (code[i] === '\\') { i += 2; continue; } if (code[i] === q) { i++; break; } i++; }
      out += ' ';
      continue;
    }
    out += c; i++;
  }
  return out;
}

function walk(dir, acc) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const st = fs.statSync(abs);
    if (st.isDirectory()) walk(abs, acc);
    else if (/\.js$/.test(name)) acc.push(abs);
  }
  return acc;
}

/**
 * 不参与本检查的文件。
 *
 * src/content/main.js 是**尚未拆分的整块**（5000 行 IIFE 从手写 content.js 原样搬来，
 * 见 5.21）。它自包含：唯一的外部依赖是 `import * as HOST`，内部符号一个都不外泄。
 * 拿「analyzer 的符号表」去撞它只会有两类噪声，且都不是真缺陷：
 *   · 同名不同物：analyzer 的 `mk(hit,weight,...)` vs 这里的 `NATIVE.mk` / `mk:` 对象键；
 *   · 同名同物但已声明在函数作用域深处（`const entry` 那种）。
 * 等它按块拆成 src/content/<块>/*.js 之后，那些文件**会**自动回到检查范围 ——
 * 那才是这个工具真正要保护的时刻（跨模块引用靠漏掉的 import 才能被发现）。
 */
const SKIP = new Set(['src/content/main.js']);

const files = walk(path.join(ROOT, 'src'), []).filter((f) => {
  const rel = path.relative(ROOT, f).split(path.sep).join('/');
  return !SKIP.has(rel);
});
let bad = 0;

for (const file of files) {
  const raw = fs.readFileSync(file, 'utf8');
  const code = strip(raw);
  const rel = path.relative(ROOT, file).split(path.sep).join('/');

  // 本模块声明
  const declared = new Set();
  for (const line of code.split('\n')) {
    const m = /^\s*(?:export\s+)?(?:function\s+([A-Za-z_$][\w$]*)|(?:const|let|var)\s+([A-Za-z_$][\w$]*))/.exec(line);
    if (m) declared.add(m[1] || m[2]);
  }
  const reExport = /export\s*\{([^}]*)\}/g;
  let m2;
  while ((m2 = reExport.exec(code))) m2[1].split(',').forEach((x) => { const n = x.trim(); if (n) declared.add(n.split(/\s+as\s+/).pop()); });

  // 本模块 import
  const imported = new Set();
  const reImp = /import\s*\{([^}]*)\}\s*from\s*['"][^'"]+['"]/g;
  let m3;
  while ((m3 = reImp.exec(raw))) {
    m3[1].split(',').forEach((x) => {
      const n = x.trim();
      // `import { DATA as IOCS }` 的本地名是 IOCS（as 之后的部分）
      const local = n.includes(' as ') ? n.split(/\s+as\s+/)[1] : n;
      if (local && /^[A-Za-z_$][\w$]*$/.test(local)) imported.add(local);
    });
  }

  const missing = [];
  for (const sym of symbols) {
    if (declared.has(sym) || imported.has(sym)) continue;
    const re = new RegExp('(^|[^.\\w$])' + sym.replace(/\$/g, '\\$') + '\\b');
    if (re.test(code)) missing.push(sym);
  }
  if (missing.length) {
    bad += missing.length;
    console.log(`[MISSING] ${rel}`);
    for (const s of missing) console.log(`    ${s}`);
  }
}

console.log(bad ? `\n缺失 ${bad} 个符号引用（会在运行期 ReferenceError）` : `\nOK：${files.length} 个 src 模块无漏 import`);
process.exit(bad ? 1 : 0);
