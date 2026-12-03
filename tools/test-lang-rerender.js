#!/usr/bin/env node
/**
 * tools/test-lang-rerender.js —— 「切语言不重跑分析」的接线回归（5.31）
 *
 * 跑法：node tools/test-lang-rerender.js（不需要 jsdom）
 *
 * 为什么是静态断言：要真跑一遍需要把整个 content.js 启起来（chrome.* 全套桩 + 页面 DOM），
 *   那样测出来的其实是「桩搭得对不对」。而这轮要守的不变量恰好是**结构**的：
 *     · 语言观察的 rebuild 端口必须指向 rerenderForLang（不是 reanalyzeForLang）；
 *     · rerenderForLang 里**不许**出现任何触发分析的调用（run / reanalyzeForRoute / beginAnalyzing）；
 *     · 依据必须从事实树重新叙述（rawReasons + SF.narrateReasons）；
 *     · 情报横幅要能按缓存重画（否则切语言后警告凭空消失）。
 *   这四条一旦被改回去，用户侧的表现是「点语言按钮卡几秒」+「analyze 次数翻倍」，
 *   不会报错、不会崩，只会慢 —— 正是最容易被悄悄改坏的那类。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

/** 从 `function NAME(...) {` 起按花括号配平取出函数体（忽略字符串/注释里的括号 —— 这里够用） */
function bodyOf(src, name) {
  const head = src.indexOf('function ' + name + '(');
  if (head < 0) return null;
  const open = src.indexOf('{', head);
  if (open < 0) return null;
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return src.slice(open + 1, i);
    }
  }
  return null;
}

const MAIN = read('src/content/main.js');

/* ---------------------------------------------------------- 1. rebuild 端口 */
{
  const m = /rebuild:\s*function\s*\(\)\s*\{([^}]*)\}/.exec(MAIN);
  t('[1] 语言观察的 rebuild 端口存在', !!m);
  t('[2] rebuild 指向 rerenderForLang（重画），不是 reanalyzeForLang（重跑）',
    !!m && /rerenderForLang\(\)/.test(m[1]) && !/reanalyzeForLang/.test(m[1]),
    m && m[1].trim());
}

/* ---------------------------------------------------------- 2. 重画里不许触发分析 */
{
  const body = bodyOf(MAIN, 'rerenderForLang');
  t('[3] rerenderForLang 存在', !!body);
  const banned = [
    ['run()', /\brun\s*\(\s*\)/],
    ['reanalyzeForRoute(', /\breanalyzeForRoute\s*\(/],
    ['beginAnalyzing(', /\bbeginAnalyzing\s*\(/],
    ['analyzeAndAct(', /\banalyzeAndAct\s*\(/],
    ['SF.analyze(', /\bSF\s*\.\s*analyze\s*\(/]
  ];
  // 注释里提到 run() 是被允许的（反而说明「这里不重跑」），所以先把注释剥掉再匹配
  const code = String(body || '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  const hit = banned.filter(([, re]) => re.test(code)).map(([n]) => n);
  t('[4] rerenderForLang 里没有任何「重跑分析」的调用（★ 验收：analyze 次数不增加）',
    hit.length === 0, hit.join(', '));

  t('[5] 重画走 VERDICT_RENDER.render（等级 × 用户已做的决定 → 视图）',
    /VERDICT_RENDER\s*\.\s*render\s*\(/.test(body || ''));
  t('[6] 重画前先清 UI（clearPageUi）', /clearPageUi\s*\(/.test(body || ''));
  t('[7] 情报横幅按缓存重画（INTEL_BANNER.rerender）',
    /INTEL_BANNER\s*\.\s*rerender\s*\(/.test(body || ''));
  t('[8] 依据用事实树重新叙述（SF.narrateReasons + rawReasons）',
    /narrateReasons/.test(body || '') && /rawReasons/.test(body || ''));
  t('[9] 没出结论时直接返回（不白忙一场）', /!\s*lastResult\s*\|\|\s*!\s*lastResult\.analyzed/.test(body || ''));
}

/* ---------------------------------------------------------- 3. 旧路径不再被调用 */
{
  t('[10] reanalyzeForLang 已注释留档、全文没有活跃调用',
    /\/\*\s*⚠️ 5\.31 起\*\*不再调用\*\*/.test(MAIN) && !/(^|[^/\w])reanalyzeForLang\s*\(\s*\)/.test(MAIN.replace(/\/\*[\s\S]*?\*\//g, '')),
    '仍有一处未注释的 reanalyzeForLang() 调用');
}

/* ---------------------------------------------------------- 4. 事实树与缓存 */
{
  const ENTRY = read('src/entries/analyzer.js');
  t('[11] analyze 出口保留事实树（out.rawReasons）', /out\.rawReasons\s*=/.test(ENTRY));
  t('[12] analyzer 暴露 narrateReasons / narrateReason / pick',
    /narrateReasons:\s*\(list\)/.test(ENTRY) && /narrateReason:\s*\(r\)/.test(ENTRY) && /pick:\s*\(zh,\s*en\)/.test(ENTRY));

  const NARRATE = read('src/i18n/narrate.js');
  t('[13] narrate 支持 @pick（按语言二选一）', /node\.code\s*===\s*'@pick'/.test(NARRATE));

  const BANNER = read('src/app/content/intel-banner/banner.js');
  t('[14] 情报横幅缓存最近一次结果（lastIntel / lastSimple）',
    /lastIntel/.test(BANNER) && /lastSimple/.test(BANNER));
  t('[15] 情报横幅的 rerender 会先清容器与去重键', /stackApi\.clear\(\)/.test(BANNER));
  t('[16] 缓存跟着容器实例走（换路由不会把旧横幅搬回来）', /stack\s*!==\s*lastStack/.test(BANNER));

  const STACK = read('src/app/content/banner-stack/stack.js');
  t('[17] 堆栈提供 clear() 并清掉 _sfKeys', /function clear\(\)/.test(STACK) && /_sfKeys\s*=\s*null/.test(STACK));
}

/* ---------------------------------------------------------- 5. 内容侧追加的依据也是事实码 */
{
  t('[18] 内容侧追加依据走 pushReason（不再直接 push 中文字符串）',
    /function pushReason\(/.test(MAIN) && !/result\.reasons\.push\(\{\s*label:\s*'/.test(MAIN));
  t('[19] 稳定化护栏只产事实树，不往已叙述的 reasons 里塞对象',
    !/adjusted\.reasons\s*=\s*\(next\.reasons \|\| \[\]\)\.concat\(\[\{\s*label:\s*M\(/.test(read('src/domain/engine/index.js')));
  t('[20] 稳定化之后统一按事实树重述一次（避免 [object Object] 上屏）',
    /stabilizeVerdict\(_prevResult, result\)[\s\S]{0,400}narrateReasons\(result\.rawReasons\)/.test(MAIN));
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail === 0 ? 0 : 1);
