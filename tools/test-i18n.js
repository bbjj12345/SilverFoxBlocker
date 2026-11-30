// 界面语言层回归（2026-11-30，中英双语第一期）
// 用法：node tools/test-i18n.js
//
// 只做「能自动证明」的那部分：
//   1) 词典里的每个键都能在源码里找到原文（防止改了中文、词典变孤儿）；
//   2) 词典没有把键译成它自己、没有空值；
//   3) 设置页确实有语言开关，且位于明暗模式（颜色）控件之上；
//   4) 脚本加载顺序正确（词典 → 引擎 → options.js）；
//   5) 切换后会强制刷新，并用新语言弹出「请刷新已打开的旧页面……」提示；
//   6) 引擎只写文本节点/属性，不把词典值当 HTML 注入。
const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

// ---------- 1. 载入词典（沙箱里跑一遍，确保语法正确） ----------
const sandbox = { window: {} };
vm.createContext(sandbox);
try {
  vm.runInContext(read('ui/i18n-en.js'), sandbox, { filename: 'i18n-en.js' });
} catch (e) {
  t('i18n-en.js 可执行', false, e.message);
}
const DICT = sandbox.window.SF_I18N_EN || {};
const RULES = sandbox.window.SF_I18N_RULES || [];
const keys = Object.keys(DICT);
t('i18n-en.js 可执行且导出 SF_I18N_EN', keys.length > 0, '条数 ' + keys.length);
t('词条数量足够覆盖设置页（≥ 400）', keys.length >= 400, '实际 ' + keys.length);
t('规则表是数组', Array.isArray(RULES) && RULES.length > 0, '长度 ' + RULES.length);

// ---------- 2. 键必须还存在于源码里（防孤儿） ----------
// ★ 2026-11-30：说明页（no-correct-site）也接入了同一本词典，孤儿检查要把它算进来
// ★ 2026-11-30：检测维度的名称/说明与六类名单依据来自 rules/analyzer.js
//   （设置页与网页浮层共用同一份），孤儿检查必须把它算进来，否则会误报 90+ 条。
const srcAll = ['ui/options.html', 'ui/options.js', 'ui/popup.html', 'ui/popup.js',
  'ui/theme-mode.js', 'ui/no-correct-site.html', 'ui/no-correct-site.js',
  'rules/analyzer.js']
  .map(read).join('\n');
const norm = (x) => String(x).replace(/\s+/g, ' ').trim();
// ★ 2026-11-30：词典键现在存「DOM 里的真实字符」（HTML 实体已解码、'\n' 转义已还原），
//   所以比较前要把源码侧也做同样处理，否则含 &gt; 或换行的键会被误判成孤儿。
const decodeForCompare = (x) => norm(String(x)
  .replace(/\\n/g, '\n').replace(/\\t/g, '\t')
  .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#10;/g, '\n').replace(/&amp;/g, '&'));
const srcNorm = decodeForCompare(srcAll);
const orphans = keys.filter((k) => srcNorm.indexOf(decodeForCompare(k)) === -1);
t('词典键全部仍能在源码中找到原文', orphans.length === 0,
  '孤儿 ' + orphans.length + ' 条，例：' + orphans.slice(0, 3).join(' / '));

// ---------- 3. 值必须非空且不等于键 ----------
const badVals = keys.filter((k) => !DICT[k] || !String(DICT[k]).trim() || DICT[k] === k);
t('词典没有空值或「原样返回」的条目', badVals.length === 0, badVals.slice(0, 3).join(' / '));

// ---------- 4. 词典键里不应残留控制台日志前缀 ----------
const logKeys = keys.filter((k) => /^\[SilverFoxBlocker\]|^\[dl|^\[resolver/.test(k));
t('词典不含控制台日志文案', logKeys.length === 0, logKeys.slice(0, 3).join(' / '));

// ---------- 5. 设置页：开关存在且位于「颜色」控件之上 ----------
const html = read('ui/options.html');
const iLang = html.indexOf('id="langSwitch"');
const iMode = html.indexOf('id="modeSwitch"');
t('设置页有语言开关 #langSwitch', iLang !== -1);
t('语言开关位于明暗模式（颜色）控件之上', iLang !== -1 && iMode !== -1 && iLang < iMode,
  'langSwitch=' + iLang + ' / modeSwitch=' + iMode);
t('两个选项分别是「中文版本」与「English Version」',
  /data-lang="zh"[^>]*>中文版本</.test(html) && /data-lang="en"[^>]*>English Version</.test(html));
t('默认选中中文（aria-pressed=true 在 zh 上）',
  /data-lang="zh"[^>]*aria-pressed="true"/.test(html));

// ---------- 6. 脚本顺序：词典 → 引擎 → options.js ----------
const iDict = html.indexOf('i18n-en.js');
const iEng = html.indexOf('src="i18n.js');
const iOpt = html.indexOf('src="options.js');
t('i18n-en.js 先于 i18n.js 加载', iDict !== -1 && iEng !== -1 && iDict < iEng);
t('i18n.js 先于 options.js 加载', iEng !== -1 && iOpt !== -1 && iEng < iOpt);

// ---------- 7. 切换行为：写存储 + 强制刷新 + 弹窗 ----------
const eng = read('ui/i18n.js');
t('语言存 storage.sync 的 uiLang 键', /LANG_KEY = 'uiLang'/.test(eng));
t('默认语言是 zh', /DEFAULT_LANG = 'zh'/.test(eng));
t('切换语言后强制刷新设置页', /location\.reload\(\)/.test(eng));
t('刷新后只用一次提示（sessionStorage 标记）',
  /sfLangJustSwitched/.test(eng) && /removeItem\(SWITCH_FLAG\)/.test(eng));
t('弹窗文案（中文）与要求一致',
  eng.indexOf('请刷新已打开的旧页面，以在旧页面上切换语言。') !== -1);
t('弹窗文案（英文）存在',
  /Please refresh any pages you already have open/.test(eng));
t('弹窗按切换后的语言选取文案', /MODAL_TEXT\[which\]/.test(eng));
t('只在 en 时才翻译，zh 下不介入', /if \(lang === 'en'\) \{\s*\n\s*applyAll\(\)/.test(eng));

// ---------- 8. 安全：不把词典值当 HTML 注入 ----------
t('引擎未使用 innerHTML 写入词典值',
  !/\.innerHTML\s*=\s*[^;]*(DICT|lookup\()/.test(eng));
t('引擎只改 nodeValue / setAttribute', /node\.nodeValue = lead \+ en \+ tail/.test(eng) &&
  /el\.setAttribute\(a, en\)/.test(eng));
// ★ 2026-11-30：多了 data-title / data-desc —— 侧栏菜单名与副标题就放在这两个属性里，
//   options.js 会把它们原样写进页头。它们只用于展示，不参与任何判定。
t('只翻译 title/placeholder/aria-label/alt（+ data-title/data-desc）六个展示属性',
  /var ATTRS = \['title', 'placeholder', 'aria-label', 'alt', 'data-title', 'data-desc'\]/.test(eng));
t('不改写 input 的 value（避免改坏表单值与判定输入）',
  !/setAttribute\(\s*['"]value['"]/.test(eng));

// ---------- 9. 运行期健壮性（这些是「按钮点了没反应」的根因，静态断言先兜一层） ----------
t('引擎声明了 lang 变量（漏声明会在 strict 下抛 ReferenceError，整页不翻译）',
  /var lang = DEFAULT_LANG;/.test(eng));
t('切换前先校验语言值', /next !== 'en' && next !== 'zh'/.test(eng));
t('没有扩展存储时不刷新（避免刷新死循环）', /if \(!area\) \{/.test(eng) && /showSwitchModal\('fail'\)/.test(eng));
t('刷新只触发一次（storage 回调 + 800ms 兜底不会双跳）', /if \(done\) return; done = true;/.test(eng));
t('弹窗用 textContent 渲染，不注入 HTML', /ok\.textContent = t\.ok/.test(eng));

// ---------- 10. 拼接层（半句只在两侧都能译出时才拼接） ----------
t('词典导出 SF_I18N_FRAGS', /window\.SF_I18N_FRAGS = \{/.test(read('ui/i18n-en.js')));
t('引擎有 resolve/compose 递归，且限制深度', /function resolve\(text, depth\)/.test(eng) && /depth >= 4/.test(eng));
t('片段按长度倒序匹配（长的优先）', /sort\(function \(a, b\) \{ return b\.length - a\.length; \}\)/.test(eng));

// ---------- 11. 弹窗也跟随语言（脚本顺序：词典 → 引擎 → popup.js） ----------
const popup = read('ui/popup.html');
const pDict = popup.indexOf('i18n-en.js');
const pEng = popup.indexOf('src="i18n.js');
const pPop = popup.indexOf('src="popup.js');
t('弹窗加载了词典与引擎，且早于 popup.js',
  pDict !== -1 && pEng !== -1 && pPop !== -1 && pDict < pEng && pEng < pPop,
  pDict + '/' + pEng + '/' + pPop);

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
