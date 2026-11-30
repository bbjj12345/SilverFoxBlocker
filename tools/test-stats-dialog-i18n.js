#!/usr/bin/env node
/* test-stats-dialog-i18n.js — 统计图例与「下载暂停卡 / 放行轻提示」必须双语（2026-11-30）
 *
 * 背景（用户截图报的三个漏点）：
 *   ① 设置页「防护统计」的图例仍是「高危 29 / 可疑 1」——它是「词 + 数字」拼出来的，
 *      整串不在词典里，必须生成时按语言取；
 *   ② 网页里的「已暂停一个可执行文件下载」卡片（标题 / 正文 / 脚注 / 两个按钮）整块中文；
 *   ③ 「放行轻提示」条（已按你的点击放行下载 / 秒后自动关闭）同样整块中文。
 *
 * 本文件做两件事：
 *   A. 真加载 ui/i18n-en.js，断言新加的统计规则能吃下「高危 29」这类拼接；
 *   B. 对 content.js / options.js 做静态约束：
 *      · options.js 不得再用「加载时求值」的 LEVEL_LABEL 常量（那时 i18n 还没定语言）；
 *      · 两张卡片里所有 textContent 赋值必须走 SFBI(zh, en)，不允许裸中文字面量。
 */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function ok(cond, name, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const CN = /[\u4e00-\u9fff]/;

// ---------- A. 统计图例规则 ----------
const w = {};
new Function('window', read('ui/i18n-en.js'))(w);
const RULES = w.SF_I18N_RULES || [];
function rule(text) {
  for (const [re, rep] of RULES) if (re.test(text)) return text.replace(re, rep);
  return null;
}
ok(rule('高危 29') === 'High risk 29', '图例：高危 29 → High risk 29', rule('高危 29'));
ok(rule('可疑 1') === 'Suspicious 1', '图例：可疑 1 → Suspicious 1', rule('可疑 1'));
ok(rule('放行 12') === 'Allowed 12', '图例：放行 12 → Allowed 12', rule('放行 12'));
ok(rule('高危：29') === 'High risk: 29', '悬停提示：高危：29 → High risk: 29', rule('高危：29'));
ok(!CN.test(rule('高危 29') || ''), '图例译文里没有残留中文');

// ---------- B1. options.js 的统计标签 ----------
const OPT = read('ui/options.js');
ok(!/const LEVEL_LABEL\s*=/.test(OPT), 'options.js 不再有加载时求值的 LEVEL_LABEL 常量');
ok(/function levelLabel\(k\)/.test(OPT), 'options.js 有渲染时取词的 levelLabel()');
ok(/return sfBi\('高危', 'High risk'\)/.test(OPT), 'levelLabel：高危 走 sfBi');
ok(!/LEVEL_LABEL\[/.test(OPT), 'levelLabel 已替换掉所有 LEVEL_LABEL 读取');
ok(/LEVEL_KEYS\.filter/.test(OPT), '图例顺序改用 LEVEL_KEYS');

// ---------- B2. content.js 的两张卡片 ----------
const CJS = read('content/content.js');

function body(nameEnd, nextName) {
  const a = CJS.indexOf('function ' + nameEnd);
  const b = CJS.indexOf('function ' + nextName, a + 1);
  return CJS.slice(a, b > 0 ? b : a + 9000);
}
const exeCard = body('showExeConfirmBar(info) {', '_removeAllowNote');
const allowCard = body('showAllowNote(info) {', 'scheduleAnalyzingHint');

function bareChineseAssign(block) {
  const bad = [];
  block.split(/\r?\n/).forEach((line) => {
    if (!/textContent\s*=/.test(line)) return;
    if (!CN.test(line)) return;
    if (/SFBI\(/.test(line)) return;
    if (/^\s*\/\//.test(line)) return;
    bad.push(line.trim().slice(0, 110));
  });
  return bad;
}
let bad = bareChineseAssign(exeCard);
ok(bad.length === 0, '下载暂停卡：所有 textContent 都走 SFBI', bad.join(' | '));
bad = bareChineseAssign(allowCard);
ok(bad.length === 0, '放行轻提示：所有 textContent 都走 SFBI', bad.join(' | '));

// 关键句必须有英文版（抽查，防「写了 SFBI 但英文仍是中文」）
ok(/An executable download was paused/.test(exeCard), '暂停卡标题有英文版');
ok(/Keep blocked/.test(exeCard) && /Resume/.test(exeCard), '暂停卡两个按钮有英文版');
ok(/native download managers/.test(exeCard), '暂停卡下载器脚注有英文版');
ok(/Download allowed based on your click/.test(allowCard), '放行轻提示标题有英文版');
ok(/Closes in ' \+ left/.test(allowCard), '放行轻提示倒计时英文版');

// ---------- B3. 情报横幅接语言层 ----------
ok(/__sfLocalize\(banner, true\)[\s\S]{0,40}?\n/.test(CJS) || /__sfLocalize\(banner, true\)/.test(CJS),
   '情报横幅渲染后调用 __sfLocalize');
ok((CJS.match(/__sfLocalize\(banner, true\)/g) || []).length >= 2,
   '第三方情报与本地名单横幅都接了语言层');
ok(/window\.__sfLang = function/.test(read('content/i18n-content-engine.js')),
   '内容语言层暴露 __sfLang()');

// ---------- B4. 设置页 <code> 里的中文可译 ----------
const I18N = read('ui/i18n.js');
ok(!/CODE: 1/.test(I18N), 'i18n.js 不再跳过 <code> 标签');
const DIC = w.SF_I18N_EN || {};
ok(DIC['桶.区域.平台'] === 'bucket.region.platform', '词典已收录「桶.区域.平台」');

// ---------- C. 真跑两张卡片（jsdom + 从 content.js 切出函数体） ----------
(function runCards() {
  let JSDOM;
  try { JSDOM = require('jsdom').JSDOM; } catch (e) {
    console.log('SKIP 卡片运行期检查：未安装 jsdom');
    return;
  }
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://evil.test/' });
  const win = dom.window;
  const doc = win.document;

  function sliceFn(startMarker, endMarker) {
    const a = CJS.indexOf(startMarker);
    const b = CJS.indexOf(endMarker, a + 1);
    return CJS.slice(a, b);
  }
  const exeSrc = sliceFn('  function showExeConfirmBar(info) {', '  // ===== 「放行轻提示」条');
  const allowSrc = sliceFn('  function showAllowNote(info) {', '  function scheduleAnalyzingHint()');

  function makeRunner(src, name) {
    // 只去掉行首两格缩进；保留 function 声明，函数内部才能互相引用
    const body = src.replace(/^  /gm, '');
    // 用 eval 在一个受控作用域里跑：SFBI / NATIVE / 变量都从参数注入
    const fn = new Function('window', 'document', 'NATIVE', 'currentFontMode', 'dlMgrNoticeOn',
      'chrome', 'showToast', '_removeExeBar', '_removeAllowNote', 'setTimeout', 'clearTimeout',
      'setInterval', 'clearInterval', 'ALLOW_NOTE_MS', 'allowNoteEl', 'allowNoteTimer', 'allowNoteTick',
      SFBI_SRC + '\n' + 'var allowNoteEl=null,allowNoteTimer=null,allowNoteTick=null,allowNoteKey="",allowNoteAt=0;' + '\n'
      + body + '\nreturn ' + (name === 'exe' ? 'showExeConfirmBar' : 'showAllowNote') + ';');
    return fn(win, doc, { appendChild: null, rm: null }, 'normal', true,
      { runtime: { sendMessage: function () {} } }, function () {}, function () {},
      function () {}, win.setTimeout, win.clearTimeout, win.setInterval, win.clearInterval, 10000,
      null, null, null);
  }

  // 生产代码里的 SFBI 原文（保证测的是真实现，而不是测试里另写一份）
  const SFBI_SRC = (function () {
    const a = CJS.indexOf('  function SFBI(zh, en) {');
    const b = CJS.indexOf('  }', CJS.indexOf('return zh;', a)) + 4;
    return CJS.slice(a, b).replace(/^  /gm, '');
  })();

  try {
    win.__sfLang = function () { return 'en'; };
    const showExe = makeRunner(exeSrc, 'exe');
    showExe({ host: 'package.avira.com', filename: 'avira_zh-cn_spt1.exe', siteFirst: true, reason: 'analysis' });
    const bar = doc.getElementById('sf-exe-confirm');
    const txt = bar ? bar.textContent.replace(/\s+/g, ' ') : '';
    ok(txt.length > 0, '暂停卡：已渲染进 DOM');
    ok(!CN.test(txt), '暂停卡（英文模式）：整卡零汉字', txt.slice(0, 160));
    ok(/An executable download was paused/.test(txt), '暂停卡：标题英文');
    ok(/Keep blocked/.test(txt) && /Resume/.test(txt), '暂停卡：按钮英文');
    ok(/package\.avira\.com/.test(txt) && /avira_zh-cn_spt1\.exe/.test(txt), '暂停卡：域名与文件名保留');
    ok(/first time you have downloaded/.test(txt), '暂停卡：首次下载说明英文');
    ok(/still being analysed/.test(txt), '暂停卡：分析中提示英文');
    ok(/download manager/.test(txt), '暂停卡：下载器脚注英文');

    // 中文模式回归
    win.__sfLang = function () { return 'zh'; };
    doc.body.innerHTML = '';
    const showExe2 = makeRunner(exeSrc, 'exe');
    showExe2({ host: 'package.avira.com', filename: 'a.exe', siteFirst: true, reason: '' });
    const zhTxt = (doc.getElementById('sf-exe-confirm') || { textContent: '' }).textContent;
    ok(/已暂停一个可执行文件下载/.test(zhTxt) && /保持拦截/.test(zhTxt), '暂停卡（中文模式）：保持原样');

    // 放行轻提示
    win.__sfLang = function () { return 'en'; };
    doc.body.innerHTML = '';
    const showNote = makeRunner(allowSrc, 'allow');
    showNote({ host: 'dl.example.com', filename: 'setup.exe' });
    const note = doc.getElementById('sf-allow-note');
    const nt = note ? note.textContent.replace(/\s+/g, ' ') : '';
    ok(nt.length > 0, '放行轻提示：已渲染进 DOM');
    ok(!CN.test(nt), '放行轻提示（英文模式）：零汉字', nt.slice(0, 160));
    ok(/Download allowed based on your click/.test(nt), '放行轻提示：标题英文');
    ok(/Closes in \d+ s/.test(nt), '放行轻提示：倒计时英文');
  } catch (e) {
    ok(false, '卡片运行期检查抛错：' + (e && e.message));
  }
})();

// ---------- D. 情报横幅必须给顶部横幅让位（2026-11-30 无头审计） ----------
(function stackPos() {
  const src = fs.readFileSync(path.join(__dirname, '..', 'content', 'content.js'), 'utf8');
  const body = src.slice(src.indexOf('  function positionIntelStack(stack) {'), src.indexOf('  function positionIntelStack(stack) {') + 600);
  ok(/setProperty\(\s*'top',\s*top \+ 'px',\s*'important'\s*\)/.test(body),
    '情报横幅用 setProperty(…, important) 设置 top（CSS 里有 !important，普通内联样式盖不住）', body.slice(0, 160));
  ok(/isConnected/.test(src) && /if \(!stack\.isConnected\)/.test(src),
    '情报横幅的跟随定时器在横幅消失后自停（不常驻 1s 定时器）');
})();

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
