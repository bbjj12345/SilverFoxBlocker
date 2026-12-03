#!/usr/bin/env node
'use strict';
/**
 * tools/shell-map.js —— 「薄壳 → 实现」对照表 + 薄壳不得长出逻辑（5.19）
 *
 * 背景：background.js 作为装配点，保留了一批同名的转发函数（壳）。它们存在的理由有三个：
 *   ① **测试锚点**：三十多个测试按名字注入这些函数，改名要改一大片；
 *   ② **保证延迟求值**：`_dlActions` / `_gate` 在本文件后半段才装配，
 *      写成 `const x = _dlActions.y` 会在顶层撞 TDZ，只能留 `function x(){ return _dlActions.y(); }`；
 *   ③ **调用点可读性**：`_hasStrongGesture(2500)` 比 `_G.hasStrong(2500)` 更容易看出是哪个域。
 *
 * 风险：壳是「看起来什么都没做」的地方，最容易被人顺手塞进一条 if —— 那时它就变成第二份真源。
 * 所以本工具做两件事：
 *   1) 把每个壳与它转发到哪一行打印成表（--write 写 docs/shell-map.md）；
 *   2) **门禁**：壳的函数体必须只有一条 return（可以换行），不得有 if / 变量声明 / 赋值。
 *
 * 判据（能否退化成别名）：被转发对象在本文件里**装配在壳之前**才能直接取引用；
 *   `_dlActions` / `_gate` 在后半段装配 → 必须保持函数包装。
 *
 * 用法：
 *   node tools/shell-map.js            # 打印表格 + 断言
 *   node tools/shell-map.js --write    # 同时写 docs/shell-map.md
 */
const fs = require('fs');
const path = require('path');
const { scan } = require('./lib/js-scan.js');

const ROOT = path.join(__dirname, '..');
const SRC_PATH = path.join(ROOT, 'background.js');
const RAW = fs.readFileSync(SRC_PATH, 'utf8').replace(/\r\n/g, '\n');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 解析 */

/** 该符号是不是「后装配」：定义在壳之后，直接取引用会撞 TDZ */
const LATE_BOUND = ['_dlActions', '_gate', '_settings', '_stats', '_icp', '_age', '_tabState'];

/**
 * 从 src 中找出所有「函数体只有一条 return」的函数。
 * @returns {Array<{name,args,expr,line,lines,late}>}
 */
function findShells(src) {
  const lines = src.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/);
    if (!m) continue;
    const name = m[1], args = m[2];
    // 收集到花括号配平为止
    let depth = 0, end = -1;
    for (let k = i; k < lines.length; k++) {
      const line = lines[k];
      for (let c = 0; c < line.length; c++) {
        if (line[c] === '{') depth++;
        else if (line[c] === '}') {
          depth--;
          if (depth === 0) { end = k; break; }
        }
      }
      if (end >= 0) break;
    }
    if (end < 0) continue;
    const body = lines.slice(i, end + 1).join('\n');
    // 去掉外层 function 头与收尾花括号，留体内文本
    const inner = body.replace(/^[^{]*\{/, '').replace(/\}\s*$/, '').trim();
    const onlyReturn = /^return\s+[\s\S]+?;?$/.test(inner) && (inner.match(/;/g) || []).length <= 1;
    if (!onlyReturn) continue;
    const expr = inner.replace(/^return\s+/, '').replace(/;\s*$/, '').trim();
    if (!expr || /^[{}]/.test(expr)) continue;
    out.push({
      name: name,
      args: args.trim(),
      expr: expr,
      line: i + 1,
      lines: end - i + 1,
      late: LATE_BOUND.some(function (p) { return expr.indexOf(p + '.') === 0; })
    });
  }
  return out;
}

const shells = findShells(RAW);

/* ---------------------------------------------------------------- 门禁 */

/* 1) 壳体里不许出现控制流 / 声明 —— 一条 return 之外的东西都不行 */
const dirty = shells.filter(function (s) {
  return /(^|[^\w$])(if|for|while|switch|try|const|let|var|throw)\b/.test(s.expr);
});
t('所有薄壳的函数体都只有一条 return（没有 if / 声明 / 赋值）', dirty.length === 0,
  dirty.map(function (s) { return s.name + ': ' + s.expr; }).join(' | '));

/* 2) 后装配的壳必须保持函数包装 —— 不许出现 `const x = _dlActions.y` 这种顶层取值 */
const lateAlias = LATE_BOUND.filter(function (p) {
  /* 只认**顶层**声明（行首无缩进）—— 函数体里的 `const _sc = _settings.peek()` 不算别名 */
  const re = new RegExp('^const\\s+[A-Za-z_$][\\w$]*\\s*=\\s*' + p + '\\.', 'm');
  return re.test(RAW);
});
t('后装配对象（_dlActions / _gate / …）没有被提成顶层别名（那会撞 TDZ）', lateAlias.length === 0,
  lateAlias.join(' / '));

/* 3) 壳数量与「可别名 / 必须包装」的分布 —— 打印出来就是对照表 */
const aliasable = shells.filter(function (s) { return !s.late; });
const mustWrap = shells.filter(function (s) { return s.late; });

console.log('\n=== 薄壳对照表（共 ' + shells.length + ' 个：可别名 ' + aliasable.length +
  ' / 必须函数包装 ' + mustWrap.length + '）===\n');
shells.sort(function (a, b) { return a.line - b.line; });
shells.forEach(function (s) {
  console.log(
    String(s.line).padStart(5) + '  ' +
    s.name.padEnd(26) + ' → ' + s.expr.padEnd(48) +
    (s.late ? '[必须包装·TDZ]' : '[可退化为别名]')
  );
});

/* 4) 反向护栏：background.js 里不该再出现「壳的壳」（`return _hasGesture(...)` 这种） */
const chain = shells.filter(function (s) {
  return shells.some(function (o) { return o.name !== s.name && s.expr.indexOf(o.name + '(') === 0; });
});
t('没有「壳转发壳」的二层转发', chain.length === 0,
  chain.map(function (s) { return s.name + ' → ' + s.expr; }).join(' | '));

/* ---------------------------------------------------------------- 写文档 */

function buildDoc() {
  const out = [
    '# 薄壳对照表（background.js）',
    '',
    '> 由 `node tools/shell-map.js --write` 生成，请勿手改。',
    '> 「薄壳」= 函数体只有一条 `return` 的转发函数。它们存在的理由是测试锚点、',
    '> 延迟求值（TDZ）与调用点可读性；`shell-map` 会拦住「往壳里塞逻辑」与「壳转发壳」。',
    '',
    '共 ' + shells.length + ' 个：可退化为别名 ' + aliasable.length + ' 个，必须保持函数包装 ' + mustWrap.length + ' 个。',
    '',
    '| 行 | 壳 | 转发到 | 形态 |',
    '|---|---|---|---|'
  ];
  shells.forEach(function (s) {
    out.push('| ' + s.line + ' | `' + s.name + '(' + s.args + ')` | `' + s.expr + '` | ' +
      (s.late ? '必须包装（TDZ）' : '可别名') + ' |');
  });
  out.push('');
  out.push('## 判据');
  out.push('');
  out.push('* **可别名** —— 被转发对象在壳之前就已装配（`const _A = ...` / 导入的命名空间）。');
  out.push('* **必须包装** —— `_dlActions` / `_gate` / `_settings` 等在文件后半段装配；');
  out.push('  `const x = _dlActions.y` 会在模块顶层立即求值并撞 TDZ，只能留函数体（调用时才求值）。');
  out.push('* 函数体只允许一条 `return`；出现 `if` / `const` / 赋值即视为「壳长出了逻辑」，本工具会失败。');
  out.push('');
  return out.join('\n');
}

const DOC_PATH = path.join(ROOT, 'docs', 'shell-map.md');
const WANT = buildDoc();

if (process.argv.indexOf('--write') >= 0) {
  fs.mkdirSync(path.dirname(DOC_PATH), { recursive: true });
  fs.writeFileSync(DOC_PATH, WANT, 'utf8');
  console.log('\n已写入 docs/shell-map.md');
} else if (process.argv.indexOf('--check') >= 0) {
  /* 门禁模式：文档必须与当前代码同步 —— 壳变了却不重新生成，表格就会撒谎 */
  let have = '';
  try { have = fs.readFileSync(DOC_PATH, 'utf8'); } catch (e) {}
  t('docs/shell-map.md 与当前 background.js 同步', have === WANT,
    have ? '文档过期：请运行 node tools/shell-map.js --write' : '文档缺失：请运行 node tools/shell-map.js --write');
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
