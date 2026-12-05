// 检测维度 / 拦截行为两个分区模块（5.35）—— 渲染、步进器、默认值语义、保存收集
// 用法：node tools/test-detect-behavior.js   （需 jsdom：NODE_PATH=/tmp/jsd/node_modules）
//
// 这一轮把最后两块「与 bindControls / collectSettings 绑死」的分区搬出来：
//   ui/options/detect/index.js    12 行动态生成（开关 + 权重步进器 + 恢复默认）
//   ui/options/behavior/index.js  7 枚静态开关（回填 + 收集）
// 盯住三件事：
//   ① 渲染结果与原实现逐字段一致（data-weight / data-default / checked / 权重标签）；
//   ② 步进器行为：±1、输入联动、0~200 夹取、恢复默认回到加载值；
//   ③ 保存收集：weights 只存「与默认不同」的覆盖值（否则日后改默认权重会钉死老用户），
//      拦截行为的「缺键默认开/关」语义按表走，元素缺失时不写错值。
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined && extra !== '' ? '  → ' + extra : '')); }
}
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');

/* ------------------------------------------------------------------ 0. 静态边界 */
const DET = read('ui/options/detect/index.js');
const BEH = read('ui/options/behavior/index.js');
const DET_C = strip(DET), BEH_C = strip(BEH);

t('[0] detect 导出工厂 createDetect', /export function createDetect\s*\(/.test(DET));
t('[0] behavior 导出工厂 createBehavior', /export function createBehavior\s*\(/.test(BEH));
t('[0] 两个模块都零 import（不摸宿主、不 import 兄弟分区）',
  !/^\s*import\s/m.test(DET_C) && !/^\s*import\s/m.test(BEH_C));
t('[0] 两个模块都不直接摸 document/window/chrome（只经注入的 $ 与 categories）',
  !/\b(document|window|chrome|browser|localStorage)\s*[.(]/.test(DET_C) &&
  !/\b(document|window|chrome|browser|localStorage)\s*[.(]/.test(BEH_C),
  (DET_C + BEH_C).match(/\b(document|window|chrome|localStorage)\s*[.(]/));

/* 外壳只留薄壳与装配 */
const SHELL = read('ui/options.js');
const SHELL_C = strip(SHELL);
t('[0] 外壳的 renderCategories 只剩一行薄壳（原实现已搬走）',
  /renderCategories\(settings\) \{ return DETECT\.render\(settings\); \}/.test(SHELL.replace(/\r/g, '')) &&
  !/list\.innerHTML = cats\.map/.test(SHELL));
t('[0] 外壳不再自己收集 enabled / weights',
  !/querySelectorAll\('input\[data-cat\]'\)/.test(SHELL_C) &&
  !/querySelectorAll\('input\[data-weight\]'\)/.test(SHELL_C));
t('[0] 外壳不再逐枚回填拦截行为开关',
  !/\$\('showWarning'\)\.checked = /.test(SHELL_C) &&
  !/\$\('resolverFollow'\)\)\.checked/.test(SHELL_C));
t('[0] collectSettings 经两个模块写入',
  /DETECT\.read\(out\)/.test(SHELL) && /BEHAVIOR\.read\(out\)/.test(SHELL));

/* ------------------------------------------------------------------ 1. 行为（jsdom） */
let JSDOM = null;
try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (!JSDOM) {
  console.log('SKIP 行为段：未安装 jsdom（NODE_PATH=/tmp/jsd/node_modules）');
  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
}

const BEH_IDS = ['showWarning', 'autoBlockDownloads', 'autoDownloadGuard',
  'dlManagerNotice', 'resolverFollow', 'notify', 'icpApiVerify'];

const html = '<!doctype html><html><body>' +
  '<section class="sec active" id="detect"><div id="catList"></div></section>' +
  '<section class="sec" id="behavior">' +
  BEH_IDS.map((id) => '<input type="checkbox" id="' + id + '">').join('') +
  '</section></body></html>';

const dom = new JSDOM(html, { url: 'chrome-extension://test/ui/options.html', runScripts: 'outside-only', pretendToBeVisual: true });
const win = dom.window;
const doc = win.document;
const $ = (id) => doc.getElementById(id);

const CATS = [
  { id: 'domainImpersonation', label: '域名仿冒官方品牌', desc: '页面域名与官方品牌高度相似', weight: 20 },
  { id: 'icpMissing', label: 'ICP 备案缺失', desc: '未展示备案号', weight: 15 }
];

const UI = require('./lib/ui-esm.js');
const ns = UI.loadIntoWindow(win, 'ui/options/detect/index.js');
const DETECT = ns.createDetect({ $: $, categories: () => CATS });

const nsB = (() => {
  const w = {};
  return new Function('window', UI.asFunctionBody('ui/options/behavior/index.js'))(w);
})();
const BEHAVIOR = nsB.createBehavior({ $: $ });

/* ---- 1.1 渲染 ---- */
DETECT.render({ enabled: { icpMissing: false }, weights: { icpMissing: 30 } });
const rows = doc.querySelectorAll('#catList .cat-row');
t('[1] 按分类表生成对应行数', rows.length === 2, String(rows.length));
t('[1] 第一行没有权重覆盖 → 用内置默认 20',
  rows[0] && rows[0].querySelector('.winput').value === '20' &&
  rows[0].querySelector('.winput').getAttribute('data-weight') === 'domainImpersonation',
  rows[0] ? rows[0].querySelector('.winput').value : '');
t('[1] 第一行开关默认开（enabled 缺键视为开）',
  rows[0] && rows[0].querySelector('input[data-cat]').checked === true);
t('[1] 第二行有权重覆盖 → 显示 30 且 data-default 也是 30（恢复默认回到加载值）',
  rows[1] && rows[1].querySelector('.winput').value === '30' &&
  rows[1].querySelector('.winput').getAttribute('data-default') === '30');
t('[1] 第二行开关照 enabled 关掉', rows[1] && rows[1].querySelector('input[data-cat]').checked === false);
t('[1] 「权重 XX」标签与输入框一致',
  rows[0] && rows[0].querySelector('.weight').textContent === '权重 20',
  rows[0] ? rows[0].querySelector('.weight').textContent : '');

/* ---- 1.2 步进器 ---- */
const row0 = rows[0];
const inp = row0.querySelector('.winput');
const pill = row0.querySelector('.weight');
const plus = row0.querySelector('.wstep[data-d="1"]');
const minus = row0.querySelector('.wstep[data-d="-1"]');
plus.dispatchEvent(new win.Event('click'));
t('[1] 点 + → 权重 21，标签同步', inp.value === '21' && pill.textContent === '权重 21', inp.value + ' / ' + pill.textContent);
minus.dispatchEvent(new win.Event('click'));
minus.dispatchEvent(new win.Event('click'));
t('[1] 连点两次 − → 19', inp.value === '19', inp.value);

inp.value = '999';
inp.dispatchEvent(new win.Event('input'));
t('[1] 输入 999 被夹到 200（标签也夹）', pill.textContent === '权重 200', pill.textContent);
inp.value = '200';
plus.dispatchEvent(new win.Event('click'));
t('[1] 200 再点 + 仍是 200（上限不越界）', inp.value === '200', inp.value);
inp.value = '0';
minus.dispatchEvent(new win.Event('click'));
t('[1] 0 再点 − 仍是 0（下限不越界）', inp.value === '0', inp.value);
inp.value = 'abc';
inp.dispatchEvent(new win.Event('input'));
t('[1] 非数字输入按 0 显示', pill.textContent === '权重 0', pill.textContent);

row0.querySelector('.wreset').dispatchEvent(new win.Event('click'));
t('[1] 恢复默认 → 回到加载值 20', inp.value === '20' && pill.textContent === '权重 20', inp.value);

/* ---- 1.3 保存收集 ---- */
inp.value = '25';                                   // 与默认不同 → 应写进 weights
rows[1].querySelector('input[data-cat]').checked = true;
const patch = DETECT.read({});
t('[1] enabled 收集全部维度（含刚打开的）',
  patch.enabled.domainImpersonation === true && patch.enabled.icpMissing === true,
  JSON.stringify(patch.enabled));
/* 注意：判据是「与**内置默认**（CATEGORIES[].weight）不同」，不是与渲染时的 data-default 比。
   icpMissing 的内置默认是 15，用户设成 30 → 必须保留，否则他的调整在下次保存时被悄悄抹掉。 */
t('[1] weights 只存与内置默认不同的覆盖值',
  patch.weights.domainImpersonation === 25 && patch.weights.icpMissing === 30,
  JSON.stringify(patch.weights));

inp.value = '20';                                              // 改回内置默认
rows[1].querySelector('.winput').value = '15';
const patch2 = DETECT.read({});
t('[1] 两个维度都改回内置默认 → 不再写 key（日后调默认权重不被钉死）',
  Object.keys(patch2.weights).length === 0, JSON.stringify(patch2.weights));

inp.value = '-30';
const patch3 = DETECT.read({});
t('[1] 收集时同样夹取 0~200', patch3.weights.domainImpersonation === 0, JSON.stringify(patch3.weights));

t('[1] read 不破坏 into 的其它字段',
  (() => { const o = { keep: 1 }; DETECT.read(o); return o.keep === 1; })());

/* ---- 1.4 拦截行为默认值语义 ---- */
BEHAVIOR.bind({});    // 全缺键
t('[1] 缺键回填：保护类默认开（autoDownloadGuard / dlManagerNotice / resolverFollow / icpApiVerify）',
  $('autoDownloadGuard').checked === true && $('dlManagerNotice').checked === true &&
  $('resolverFollow').checked === true && $('icpApiVerify').checked === true);
t('[1] 缺键回填：notify 默认关；showWarning / autoBlockDownloads 按 !!（缺键 = 关）',
  $('notify').checked === false && $('showWarning').checked === false && $('autoBlockDownloads').checked === false);

BEHAVIOR.bind({ notify: true, showWarning: true, autoDownloadGuard: false, icpApiVerify: false });
t('[1] 显式值覆盖默认（notify 开 / autoDownloadGuard 关）',
  $('notify').checked === true && $('autoDownloadGuard').checked === false &&
  $('showWarning').checked === true && $('icpApiVerify').checked === false);
t('[1] 未给的键仍按默认（dlManagerNotice 仍开）', $('dlManagerNotice').checked === true);

/* ---- 1.5 拦截行为收集 ---- */
$('showWarning').checked = false;
$('autoBlockDownloads').checked = true;
$('autoDownloadGuard').checked = true;
$('dlManagerNotice').checked = false;
$('resolverFollow').checked = true;
$('notify').checked = true;
$('icpApiVerify').checked = false;
const bp = BEHAVIOR.read({});
t('[1] 七个键全部收集且取自当前 DOM',
  Object.keys(bp).length === 7 &&
  bp.showWarning === false && bp.autoBlockDownloads === true && bp.autoDownloadGuard === true &&
  bp.dlManagerNotice === false && bp.resolverFollow === true && bp.notify === true && bp.icpApiVerify === false,
  JSON.stringify(bp));

// 元素缺失：按 onMissing 兜底（不写错值、也不抛）
const emptyNs = (() => { const w = {}; return new Function('window', UI.asFunctionBody('ui/options/behavior/index.js'))(w); })();
const B2 = emptyNs.createBehavior({ $: () => null });
const bp2 = B2.read({});
t('[1] 元素缺失时按 onMissing 兜底（保护类 true、notify false）',
  bp2.autoDownloadGuard === true && bp2.icpApiVerify === true && bp2.notify === false,
  JSON.stringify(bp2));
let bindErr = null;
try { B2.bind({}); } catch (e) { bindErr = e; }
t('[1] 元素缺失时 bind 不抛错（分区降级不许连坐整页）', !bindErr, bindErr && bindErr.message);

// 空表 / 空 DOM 的 detect
const D2 = ns.createDetect({ $: () => null, categories: () => CATS });
let err2 = null;
try { D2.render({}); } catch (e) { err2 = e; }
t('[1] #catList 不存在时 render 不抛错', !err2, err2 && err2.message);
const p4 = D2.read({});
t('[1] #catList 不存在时 read 给出空 enabled / weights（与旧实现一致）',
  p4.enabled && Object.keys(p4.enabled).length === 0 && Object.keys(p4.weights).length === 0,
  JSON.stringify(p4));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
