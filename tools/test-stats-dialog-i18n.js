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
// 5.16：词典改成 ESM（不再挂 window.SF_I18N_*），用 ui-esm 打包后取具名导出。
const UI = require('./lib/ui-esm.js');
const w = {};
const EN_NS = new Function('window', UI.asFunctionBody('ui/i18n-en.js'))(w);
const RULES = EN_NS.SF_I18N_RULES || [];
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
/* 5.33：统计渲染（levelLabel / LEVEL_KEYS / 图例）整块搬到 ui/options/stats/index.js。
   这几条断言问的是「统计标签是不是渲染时取词」，跟着实现走；外壳只保留
   「不再有加载时求值的 LEVEL_LABEL 常量」这条，防止有人把它加回去。 */
const STATS_SRC = read('ui/options/stats/index.js');
ok(!/const LEVEL_LABEL\s*=/.test(OPT) && !/const LEVEL_LABEL\s*=/.test(STATS_SRC),
  '不再有加载时求值的 LEVEL_LABEL 常量（外壳与统计模块都没有）');
ok(/function levelLabel\(k\)/.test(STATS_SRC), '统计模块有渲染时取词的 levelLabel()');
ok(/return sfBi\('高危', 'High risk'\)/.test(STATS_SRC), 'levelLabel：高危 走 sfBi');
ok(!/LEVEL_LABEL\[/.test(STATS_SRC), 'levelLabel 已替换掉所有 LEVEL_LABEL 读取');
ok(/LEVEL_KEYS\.filter/.test(STATS_SRC), '图例顺序改用 LEVEL_KEYS');

// ---------- B2. content.js 的两张卡片 ----------
// 5.21：content.js 已是构建产物（esbuild 统一双引号 / 去空格 / 删注释），
//   源码不变量必须断言**源码** —— 断言产物等于让打包器决定断言的措辞。
const CJS = read('src/content/main.js');

function body(nameEnd, nextName) {
  const a = CJS.indexOf('function ' + nameEnd);
  const b = CJS.indexOf('function ' + nextName, a + 1);
  return CJS.slice(a, b > 0 ? b : a + 9000);
}
// 5.26：两张卡已搬到 src/app/content/notices/ —— 断言跟着实现走，不跟着文件名走。
//   这里直接读模块全文：两张卡各自是一个文件，不会串味。
const exeCard = read('src/app/content/notices/exe-confirm.js');
const allowCard = read('src/app/content/notices/allow-note.js');

function bareChineseAssign(block) {
  const bad = [];
  block.split(/\r?\n/).forEach((line) => {
    if (!/textContent\s*=/.test(line)) return;
    if (!CN.test(line)) return;
    // 模块里注入的翻译函数叫 t（= SFBI），两者都算「已走双语」
    if (/SFBI\(/.test(line) || /\bt\(/.test(line)) return;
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
/* 5.30：横幅/提示条的装配已搬到 src/app/content/warn-overlay/ —— 「接没接语言层」要看
   **实现所在文件**，而不是在产物里数 `__sfLocalize` 的出现次数（数产物等于让打包器的
   改名决定断言的措辞；之前那两条还在把注释里的旧代码算进去）。 */
const WARN_SRC = read('src/app/content/warn-overlay/index.js');
ok(/localize\(banner, true\)/.test(WARN_SRC), '放行横幅渲染后接语言层');
ok(/localize\(hint, true\)/.test(WARN_SRC), '温和提示条渲染后接语言层');
ok(/intelBannerText/.test(read('src/app/content/intel-banner/banner.js')),
   '情报横幅文案由渲染层按语言生成（intelBannerText）');
ok(/window\.__sfLang = function/.test(read('content/i18n-content-engine.js')),
   '内容语言层暴露 __sfLang()');

// ---------- B4. 设置页 <code> 里的中文可译 ----------
const I18N = read('ui/i18n.js');
ok(!/CODE: 1/.test(I18N), 'i18n.js 不再跳过 <code> 标签');
const DIC = EN_NS.SF_I18N_EN || {};   // 5.16：从模块导出取，不再从 window 取
ok(DIC['桶.区域.平台'] === 'bucket.region.platform', '词典已收录「桶.区域.平台」');

// ---------- C. 真跑两张卡片（jsdom + 真实模块） ----------
/*
 * 5.27：这两张卡的实现已搬到 src/app/content/notices/。
 *   旧做法是从 content.js 切片再用 new Function 跑 —— 搬迁后切片区间会跨进无关代码，
 *   本轮实测直接抛 "Illegal return statement"。所以改成用 ui-esm 加载器把**真实模块**
 *   打包注入 window（与 ui/ 页面脚本同一套加载方式），端口逐个注入。
 *   好处：测的是源头代码，模块再搬一次这里只用改路径。
 */
(function runCards() {
  let JSDOM;
  try { JSDOM = require('jsdom').JSDOM; } catch (e) {
    console.log('SKIP 卡片运行期检查：未安装 jsdom');
    return;
  }
  // runScripts: outside-only —— loadIntoWindow 要 win.eval 执行打包结果（与 test-theme-lang 同一做法）
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://evil.test/', runScripts: 'outside-only' });
  const win = dom.window;
  const doc = win.document;

  const NOTES = UI.loadIntoWindow(win, 'src/app/content/notices/index.js');

  function makeNotices(lang) {
    win.__sfLang = function () { return lang; };
    return NOTES.createNotices({
      doc: doc,
      native: {},
      // 与 content/main.js 注入的 SFBI 同义：生成时按语言二选一
      t: function (zh, en) { return lang === 'en' ? en : zh; },
      fontMode: function () { return 'normal'; },
      setTimeout: win.setTimeout.bind(win),
      clearTimeout: win.clearTimeout.bind(win),
      setInterval: win.setInterval.bind(win),
      clearInterval: win.clearInterval.bind(win),
      now: function () { return Date.now(); },
      translate: function (m) { return m; },
      send: function () {},
      origin: function () { return 'https://evil.test'; },
      allowNextAction: function () {},
      noticeOn: function () { return true; }
    });
  }

  try {
    const en = makeNotices('en');
    en.exeConfirm({ host: 'package.avira.com', filename: 'avira_zh-cn_spt1.exe', siteFirst: true, reason: 'analysis' });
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
    const zh = makeNotices('zh');
    zh.exeConfirm({ host: 'package.avira.com', filename: 'a.exe', siteFirst: true, reason: '' });
    const zhTxt = (doc.getElementById('sf-exe-confirm') || { textContent: '' }).textContent;
    ok(/已暂停一个可执行文件下载/.test(zhTxt) && /保持拦截/.test(zhTxt), '暂停卡（中文模式）：保持原样');

    // 放行轻提示
    win.__sfLang = function () { return 'en'; };
    doc.body.innerHTML = '';
    const en2 = makeNotices('en');
    en2.allowNote({ host: 'dl.example.com', filename: 'setup.exe' });
    const note = doc.getElementById('sf-allow-note');
    const nt = note ? note.textContent.replace(/\s+/g, ' ') : '';
    ok(nt.length > 0, '放行轻提示：已渲染进 DOM');
    ok(!CN.test(nt), '放行轻提示（英文模式）：零汉字', nt.slice(0, 160));
    ok(/Download allowed based on your click/.test(nt), '放行轻提示：标题英文');
    ok(/Closes in \d+ s/.test(nt), '放行轻提示：倒计时英文');
  } catch (e) {
    ok(false, '卡片运行期检查抛错：' + (e && e.stack ? String(e.stack).split('\n')[0] + ' @ ' + (String(e.stack).split('\n')[1] || '') : e && e.message));
  }
})();

// ---------- D. 情报横幅必须给顶部横幅让位（2026-11-30 无头审计） ----------
// 5.22：容器与定位已搬到 src/app/content/banner-stack/stack.js，断言随之指向新家。
//   这两个约束是「CSS !important 压过内联样式」与「横幅消失后定时器要自停」的踩坑记录，
//   跟着实现走、不跟着文件名走 —— 实现再搬一次，改这里一行即可。
(function stackPos() {
  const body = fs.readFileSync(
    path.join(__dirname, '..', 'src', 'app', 'content', 'banner-stack', 'stack.js'), 'utf8');
  ok(/setProperty\(\s*'top',\s*top \+ 'px',\s*'important'\s*\)/.test(body),
    '情报横幅用 setProperty(…, important) 设置 top（CSS 里有 !important，普通内联样式盖不住）', body.slice(0, 160));
  ok(/isConnected/.test(body) && /if \(!stack\.isConnected\)/.test(body),
    '情报横幅的跟随定时器在横幅消失后自停（不常驻 1s 定时器）');
})();

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
