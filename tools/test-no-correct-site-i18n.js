// 说明页（no-correct-site）整页双语回归（2026-11-30，v1.17.12 补）
// 用法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-no-correct-site-i18n.js
//
// 为什么单独一个文件：这一页的文案**几乎全是运行时拼出来的**
//   （标题「「品牌」的官方页面」、站点标签「公司官网 / DeepSeek 网页版」、
//    「相关：<分组名>」、引导句与页脚的变体句式），
//   词典只能整串命中，拼好的句子永远查不到 —— 无头审计此前只跑到「没有收录」的
//   默认分支，于是漏掉了有站点时的整块中文（截图里就是这样漏的）。
//   这里把 SF_ANALYZER.resolveCorrectSite 换成固定返回值，跑真渲染。
'use strict';

const fs = require('fs');
const path = require('path');

let JSDOM;
try {
  JSDOM = require('jsdom').JSDOM;
} catch (e) {
  console.log('SKIP 未安装 jsdom（npm i jsdom 后设置 NODE_PATH 再跑本测试）');
  process.exit(0);
}

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const CN = /[\u4e00-\u9fa5]/;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const SAMPLE = {
  product: 'DeepSeek',
  confidence: 'variant',
  sites: [
    { url: 'https://www.deepseek.com', label: '公司官网' },
    { url: 'https://chat.deepseek.com', label: 'DeepSeek 网页版' },
    { url: 'https://www.deepseek.com/harness/', label: 'Harness 产品页', group: 'DeepSeek Harness' }
  ]
};

function makePage(lang, result) {
  const file = 'ui/no-correct-site.html';
  const html = read(file).replace(/<script\b[\s\S]*?<\/script>/gi, '');
  const dom = new JSDOM(html, {
    url: 'https://silverfoxblocker.test/ui/no-correct-site.html?host=deepseekst.net&brand=DeepSeek',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const win = dom.window;

  /* 5.27：页面脚本改走平台层产物 host.js，宿主能力由它的端口面提供；
     这里按同样的形状给全（少了 tabs.create 会在「访问正确页面」上静默走空分支）。 */
  const opened = [];
  const chromeStub = {
    storage: {
      sync: { get: (k, cb) => setTimeout(() => cb({ uiLang: lang }), 0) },
      local: { get: (def, cb) => setTimeout(() => cb({ sfCloudCorrect: [] }), 0) }
    },
    runtime: { getURL: (p) => 'https://silverfoxblocker.test/' + p, lastError: null, sendMessage: () => {} },
    tabs: { create: (o, cb) => { opened.push(o); if (cb) cb({}); } }
  };
  const fakeLocation = {
    search: '?host=deepseekst.net&brand=DeepSeek',
    reload: () => {},
    href: 'https://silverfoxblocker.test/ui/no-correct-site.html'
  };

  // 5.16：i18n 与页面脚本都改成 ESM。页面脚本自己 import i18n（bundle 会一并打进来），
  //   所以先把 i18n 单独跑一遍是重复的 —— 但保留它，因为本文件前几节要测「只有引擎」的行为。
  const UI = require('./lib/ui-esm.js');
  const runI18n = new Function('window', 'document', 'sessionStorage', 'chrome', 'location',
    'NodeFilter', 'MutationObserver', UI.asFunctionBody('ui/i18n.js'));
  runI18n(win, win.document, win.sessionStorage, chromeStub, fakeLocation, win.NodeFilter, win.MutationObserver);

  win.SF_ANALYZER = { resolveCorrectSite: () => result };
  /* bundle 会把 i18n.js 一起打进来（它用 NodeFilter/MutationObserver 遍历文本），
     所以这两个浏览器全局必须作为形参提供 —— 否则英文路径一进 walkText 就 ReferenceError。 */
  const runPage = new Function('window', 'document', 'chrome', 'location', 'history', 'setTimeout',
    'NodeFilter', 'MutationObserver', UI.asFunctionBody('ui/no-correct-site.js'));
  runPage(win, win.document, chromeStub, fakeLocation, { length: 1, back: () => {} }, win.setTimeout,
    win.NodeFilter, win.MutationObserver);
  return { win, doc: win.document, opened: opened };
}

function textOf(doc) { return doc.body.textContent.replace(/\s+/g, ' '); }

function cnNodes(doc) {
  const out = [];
  const w = doc.createTreeWalker(doc.body, 4, null);
  let n;
  while ((n = w.nextNode())) {
    const s = (n.nodeValue || '').replace(/\s+/g, ' ').trim();
    if (s && CN.test(s)) out.push(s);
  }
  return out;
}

(async function main() {
  // ---------- 1. 英文：有站点时整页不得留中文 ----------
  const en = makePage('en', SAMPLE);
  await wait(420);
  const body = textOf(en.doc);
  const leftovers = cnNodes(en.doc);
  t('有站点时整页没有中文残留', leftovers.length === 0, leftovers.slice(0, 3).join(' | '));
  t('标题译成 “品牌” — official page',
    /official page/.test(en.doc.getElementById('title').textContent) &&
    /DeepSeek/.test(en.doc.getElementById('title').textContent),
    en.doc.getElementById('title').textContent);
  t('<title> 也译了（保留 · SilverFoxBlocker 后缀）',
    !CN.test(en.doc.title) && /SilverFoxBlocker/.test(en.doc.title), en.doc.title);
  t('数据里的站点标签被译（公司官网 → Corporate site）', /Corporate site/.test(body));
  t('「品牌 + 后缀」型标签被译（DeepSeek 网页版 → DeepSeek web app）', /DeepSeek web app/.test(body));
  t('「品牌 + 产品页」被译（Harness 产品页 → Harness product page）', /Harness product page/.test(body));
  t('分组标题被译（相关：X → Related: X）', /Related: DeepSeek Harness/.test(body));
  t('判定依据被译（重排 / 插字变体那句）', /same letters as the brand/.test(body));
  t('引导句被译 + 多入口括注保留',
    /official entry points/.test(body) && /pick the one you need/.test(body), body.slice(0, 160));
  t('页脚被译（含 Related 小节说明）',
    /This list comes from the built-in table/.test(body) && /are official too/.test(body), body.slice(-160));

  // ---------- 2. 中文：不能因为改造而变成英文 ----------
  const zh = makePage('zh', SAMPLE);
  await wait(420);
  const zhBody = textOf(zh.doc);
  t('中文界面仍然是「公司官网」', /公司官网/.test(zhBody));
  t('中文界面仍然是「相关：」', /相关：/.test(zhBody));
  t('中文界面仍然是「DeepSeek 网页版」', /DeepSeek 网页版/.test(zhBody));
  t('中文界面标题仍是「「DeepSeek」的官方页面」', /「DeepSeek」的官方页面/.test(zhBody));

  // ---------- 3. 多站点编号：英文补空格（官网1 → Official site 1） ----------
  const multi = makePage('en', { product: '', sites: [{ url: 'https://a.example' }, { url: 'https://b.example' }] });
  await wait(420);
  const mb = textOf(multi.doc);
  t('多站点编号带空格（Official site 1 / Official site 2）',
    /Official site 1/.test(mb) && /Official site 2/.test(mb), mb.slice(0, 120));
  t('多站点场景同样没有中文残留', cnNodes(multi.doc).length === 0, cnNodes(multi.doc).slice(0, 3).join(' | '));
  t('无关联版本时页脚不出现 Related 小节说明', !/Related.{0,20}section/.test(mb));

  // ---------- 4. 标签翻译器：iocs.js 里全部 label 都能出英文 ----------
  const win2 = { SFI18N: { lang: 'en' } };
  const src = read('ui/no-correct-site.js');
  const start = src.indexOf('var SITE_LANG =');
  const end = src.indexOf('try { window.__sfLabelEn');
  // 5.16：片段里已改用 import 进来的 SFI18N（裸标识符），替身不能只挂在 window 上。
  /* 5.29：片段里的语言判断改成 isEnglish(...)（import 进来的裸标识符），
     替身必须跟着给 —— 否则内部 try 吞掉 ReferenceError，所有标签原样返回中文。 */
  const { isEnglish } = require('./../src/i18n/lang.js');
  const tr = new Function('window', 'localStorage', 'SFI18N', 'isEnglish', src.slice(start, end) + '\nreturn translateLabel;')(
    win2, { getItem: () => null }, win2.SFI18N, isEnglish);
  // P1 第 2 步（1.2 数据下沉）：官网目录已从 rules/iocs.js 搬到 src/data/correct-site-catalog.js。
  //   ① 规则改为读**数据源**（人写的那份），不受打包器的引号规范化影响；
  //   ② 另加一条数量护栏：解析到 0 个标签时这条测试会「空跑通过」，必须拦住。
  const labels = [...new Set([...read('src/data/correct-site-catalog.js').matchAll(/label:\s*(['"])([^'"]*)\1/g)].map((m) => m[2]))];
  t('内置官网表标签解析有效（防止空跑）', labels.length >= 150, '只解析到 ' + labels.length + ' 个');
  const untranslated = labels.filter((l) => CN.test(tr(l)));
  t('内置官网表的 ' + labels.length + ' 个标签全部能出英文', untranslated.length === 0,
    untranslated.slice(0, 6).map((l) => l + ' → ' + tr(l)).join(' | '));
  t('未收录的新标签退化为 Official site（不会漏中文）', tr('某个新品牌官网（未收录）') === 'Official site');

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('测试崩溃：', e); process.exit(1); });
