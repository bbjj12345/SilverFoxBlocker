// 设置页「按分区懒加载文案」（D-4 / 5.35）的行为回归
// 用法：node tools/test-i18n-lazy.js   （需 jsdom：NODE_PATH=/tmp/jsd/node_modules）
//
// 背景：设置页所有 <section class="sec"> 一直留在 DOM 里（靠 .active 切显示），
//   原来英文首屏 applyAll() 会把 6 个分区的 799 条文案全查一遍，用户却只看得见一块。
// 现在只翻「常驻区（侧栏 / 页头 / 页脚 / toast）+ 当前 active 分区」，
//   切到别的分区时由 options.js 的 activateSection 调 localizeSection(id) 补翻。
//
// 本文件要盯住的四件事：
//   ① 首屏**不**翻非 active 分区（否则「懒」就是假的）；
//   ② 常驻区（侧栏、页头、<title>）首屏就翻（否则一进页面半边中文）；
//   ③ localizeSection 之后那一块确实变英文，且重复调用不重复扫（幂等 + 有记账）；
//   ④ 中文界面完全不介入（stats.nodes 为 0），localizeSection 也不做事。
'use strict';
const fs = require('fs');
const path = require('path');

let JSDOM;
try { JSDOM = require('jsdom').JSDOM; } catch (e) {
  console.log('SKIP 未安装 jsdom（npm i jsdom 后设置 NODE_PATH 再跑本测试）');
  process.exit(0);
}

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined && extra !== '' ? '  → ' + extra : '')); }
}

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const UI = require('./lib/ui-esm.js');
const CN = /[\u4e00-\u9fa5]/;

// 某个子树里还剩多少条中文文本节点（跳过 data-i18n-skip）
// 侧栏里「中文版本」是语言切换按钮的选项名，按设计永远用自身语言显示，不算残留
function cnList(doc, el) {
  if (!el) return [];
  const out = [];
  const w = doc.createTreeWalker(el, 4 /* SHOW_TEXT */, null);
  let n;
  while ((n = w.nextNode())) {
    const txt = (n.nodeValue || '').trim();
    if (!CN.test(txt)) continue;
    const p = n.parentNode;
    if (p && p.closest && p.closest('[data-i18n-skip]')) continue;
    out.push(txt);
  }
  return out;
}

function cnIn(doc, el) {
  if (!el) return -1;
  const out = [];
  const w = doc.createTreeWalker(el, 4 /* SHOW_TEXT */, null);
  let n;
  while ((n = w.nextNode())) {
    const txt = (n.nodeValue || '').trim();
    if (!CN.test(txt)) continue;
    const p = n.parentNode;
    if (p && p.closest && p.closest('[data-i18n-skip]')) continue;
    out.push(txt);
  }
  return out.length;
}

function makePage(lang) {
  const htmlSrc = read('ui/options.html').replace(/<script\b[\s\S]*?<\/script>/gi, '');
  const store = lang ? { uiLang: lang } : {};
  const dom = new JSDOM(htmlSrc, {
    url: 'https://silverfoxblocker.test/ui/options.html',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const win = dom.window;
  const chromeStub = {
    storage: {
      sync: {
        get: (k, cb) => { const out = {}; [].concat(k).forEach((n) => { if (n in store) out[n] = store[n]; }); setTimeout(() => cb(out), 0); },
        set: (obj, cb) => { Object.assign(store, obj); setTimeout(() => cb && cb(), 0); }
      }
    }
  };
  const fakeLocation = { reload: () => {}, href: 'https://silverfoxblocker.test/ui/options.html' };
  const run = new Function('window', 'document', 'sessionStorage', 'chrome', 'location',
    'NodeFilter', 'MutationObserver', UI.asFunctionBody('ui/i18n.js'));
  const NS = run(win, win.document, win.sessionStorage, chromeStub, fakeLocation,
    win.NodeFilter, win.MutationObserver);
  return { win, doc: win.document, NS };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async function main() {
  /* ---------- 1. 中文：完全不介入 ---------- */
  {
    const { doc, NS } = makePage();
    await wait(40);
    t('[1] 中文界面：不做任何查表（stats.nodes === 0）', NS.SFI18N.stats.nodes === 0, String(NS.SFI18N.stats.nodes));
    t('[1] 中文界面：侧栏仍是中文', /关于/.test(doc.querySelector('.sidebar').textContent));
    t('[1] 中文界面：方案卡 href 保持中文目录',
      /plans\/index\.html$/.test(doc.getElementById('toolsPlansCard').getAttribute('href')));
    const before = NS.SFI18N.stats.nodes;
    NS.SFI18N.localizeSection('behavior');
    t('[1] 中文界面：localizeSection 不做事', NS.SFI18N.stats.nodes === before, String(NS.SFI18N.stats.nodes));
  }

  /* ---------- 2. 英文首屏：常驻区翻、非 active 分区不翻 ---------- */
  const { win, doc, NS } = makePage('en_US');
  await wait(60);

  t('[2] html lang=en', doc.documentElement.lang === 'en');
  const sidebar = doc.querySelector('.sidebar').textContent.replace(/\s+/g, ' ');
  t('[2] 常驻区·侧栏首屏就翻（About / Protection statistics）',
    /About/.test(sidebar) && /Protection statistics/.test(sidebar), sidebar.slice(0, 100));
  t('[2] 常驻区·<title> 首屏就翻', !CN.test(doc.title || ''), doc.title);

  /* 2026-12-05：方案页的英文版是另一份静态 html；入口 href 必须跟着语言走。 */
  const plansCard = doc.getElementById('toolsPlansCard');
  t('[2] 英文界面：方案卡 href 指向 plans/index.en.html',
    plansCard && /plans\/index\.en\.html$/.test(plansCard.getAttribute('href')),
    plansCard ? plansCard.getAttribute('href') : '卡片不存在');

  const detect = doc.getElementById('detect');
  const behavior = doc.getElementById('behavior');
  t('[2] #detect 是首个 active 分区（前提成立）', detect.classList.contains('active'));
  t('[2] 首屏·active 分区已翻（#detect 无中文）', cnIn(doc, detect) === 0, String(cnIn(doc, detect)));

  const behBefore = cnIn(doc, behavior);
  t('[2] 首屏·非 active 分区**保持原样**（#behavior 仍是中文，这就是「懒」）',
    behBefore > 10, String(behBefore));

  /* 度量：首屏查表量必须显著小于「整页候选数」。
     整页候选数用一次全量 refresh 之后的总量近似（refresh 会扫全部已 active 的分区，
     但此时只有 detect active —— 所以改用「把 behavior 也翻掉后的累计」做上界）。 */
  const statsAfterFirstPaint = NS.SFI18N.stats.nodes;
  t('[2] 首屏查表量小于全页文案量（不是一个数量级地全扫）',
    statsAfterFirstPaint > 0 && statsAfterFirstPaint < 600, String(statsAfterFirstPaint));

  /* ---------- 3. 切到 behavior：只补翻这一块 ---------- */
  NS.SFI18N.localizeSection('behavior');
  const behAfter = cnIn(doc, behavior);
  t('[3] localizeSection 之后 #behavior 大部分译出（剩余 < 初始的 20%）',
    behAfter < Math.max(2, behBefore * 0.2), behBefore + ' → ' + behAfter);
  const sbLeft = cnList(doc, doc.querySelector('.sidebar')).filter((x) => x !== '中文版本');
  t('[3] 侧栏没有被重复扫成中文（「中文版本」是语言按钮自身的选项名，按设计保留）',
    sbLeft.length === 0, sbLeft.join(' | '));
  t('[3] 查表量确实增加了（这一块真被扫过）',
    NS.SFI18N.stats.nodes > statsAfterFirstPaint,
    statsAfterFirstPaint + ' → ' + NS.SFI18N.stats.nodes);

  /* ---------- 4. 幂等：再调一次不再扫 ---------- */
  const n1 = NS.SFI18N.stats.nodes;
  NS.SFI18N.localizeSection('behavior');
  t('[4] 重复调用 localizeSection 不再查表（doneSections 记账）',
    NS.SFI18N.stats.nodes === n1, n1 + ' → ' + NS.SFI18N.stats.nodes);

  /* ---------- 5. 子页面也能懒翻（深链直达的场景） ---------- */
  NS.SFI18N.localizeSection('rules-allowlist');
  const allow = doc.getElementById('rules-allowlist');
  t('[5] 子页分页（.sec.subpage）同样能补翻', allow && cnIn(doc, allow) === 0,
    allow ? String(cnIn(doc, allow)) : '元素不存在');

  /* ---------- 6. 未翻的分区仍然是中文（没被连带） ---------- */
  t('[6] 其它未切到的分区仍保持中文（懒加载只作用于被访问的块）',
    cnIn(doc, doc.getElementById('stats')) > 0, String(cnIn(doc, doc.getElementById('stats'))));

  /* ---------- 7. options.js 的接入点（静态） ---------- */
  const shell = read('ui/options.js').replace(/\r/g, '');
  t('[7] 切分区统一走 activateSection（四处）',
    (shell.match(/activateSection\(/g) || []).length >= 5, String((shell.match(/activateSection\(/g) || []).length));
  t('[7] activateSection 里调 localizeSection 且有 try/catch（语言层挂了不许连坐页面）',
    /function activateSection\(sec\)[\s\S]{0,400}SFI18N\.localizeSection\(sec\.id\)/.test(shell) &&
    /function activateSection\(sec\)[\s\S]{0,400}try \{ SFI18N\.localizeSection/.test(shell));
  /* 唯一允许出现 `sec.classList.add('active')` 的地方是 activateSection 自己 */
  const shellWithoutHelper = shell.replace(/function activateSection\(sec\)[\s\S]*?\n\}/, '');
  t('[7] 不再有裸的「给 .sec 加 active」绕过激活入口',
    !/sec\.classList\.add\('active'\)/.test(shellWithoutHelper) &&
    !/sub\.classList\.add\('active'\)/.test(shellWithoutHelper) &&
    !/h\.classList\.add\('active'\)/.test(shellWithoutHelper));

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
