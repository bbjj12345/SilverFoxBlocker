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
// 5.16：词典改成 ESM 模块（不再挂 window.SF_I18N_EN），用 ui-esm 加载器按真实模块图打包执行。
const UI = require('./lib/ui-esm.js');
const sandbox = { window: {} };
sandbox.window = sandbox;
vm.createContext(sandbox);
try {
  UI.loadInto(sandbox, 'ui/i18n-en.js');
} catch (e) {
  t('i18n-en.js 可执行', false, e.message);
}
const EN = sandbox[UI.globalNameOf('ui/i18n-en.js')] || {};
const DICT = EN.SF_I18N_EN || {};
const RULES = EN.SF_I18N_RULES || [];
const keys = Object.keys(DICT);
t('i18n-en.js 可执行且导出 SF_I18N_EN', keys.length > 0, '条数 ' + keys.length);
t('词条数量足够覆盖设置页（≥ 400）', keys.length >= 400, '实际 ' + keys.length);
t('规则表是数组', Array.isArray(RULES) && RULES.length > 0, '长度 ' + RULES.length);

// ---------- 2. 键必须还存在于源码里（防孤儿） ----------
// ★ 2026-11-30：说明页（no-correct-site）也接入了同一本词典，孤儿检查要把它算进来
// ★ 2026-11-30：检测维度的名称/说明与六类名单依据来自 rules/analyzer.js
//   （设置页与网页浮层共用同一份），孤儿检查必须把它算进来，否则会误报 90+ 条。
/* 5.32：设置页按分区拆到 ui/options/ 之后，固定清单会漏扫新文件（一搬就报 99 条孤儿）。
   改成**递归扫整个 ui/ 目录**：只要文案还写在 ui 下的 js/html 里，就一定能被找到。
   未来再拆分区不用再来改这里。 */
function walkUi(dir) {
  const out = [];
  for (const name of fs.readdirSync(path.join(root, dir))) {
    const rel = dir + '/' + name;
    const st = fs.statSync(path.join(root, rel));
    if (st.isDirectory()) out.push(...walkUi(rel));
    else if (/\.(js|html)$/.test(name)) out.push(rel);
  }
  return out;
}
const srcAll = walkUi('ui').concat(['rules/analyzer.js']).sort().map(read).join('\n');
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
/* 5.29：语言代号归一为 zh_CN / en_US（_locales 目录、data-lang、storage.sync.uiLang 三处一致）。
   按钮的 data-lang 是**逻辑值**，必须与存储里的代号同形，否则点击写进去的是旧代号。 */
t('两个选项分别是「中文版本」与「English Version」',
  /data-lang="zh_CN"[^>]*>中文版本</.test(html) && /data-lang="en_US"[^>]*>English Version</.test(html));
t('默认选中中文（aria-pressed=true 在 zh_CN 上）',
  /data-lang="zh_CN"[^>]*aria-pressed="true"/.test(html));

// ---------- 6. 依赖关系：靠 import 图，不再靠 HTML 标签顺序（5.16） ----------
// 为什么这条比原来严格：标签顺序写错不会报错，只会静默拿到 undefined
//   （典型症状是「设置页整页中文」）；import 写错浏览器直接拒绝加载整个模块。
const optSrc = read('ui/options.js');
t('设置页不再用 <script src> 逐个加载 i18n / theme / feedback',
  html.indexOf('src="i18n.js') === -1 && html.indexOf('src="i18n-en.js') === -1 &&
  html.indexOf('src="theme-mode.js') === -1 && html.indexOf('src="feedback-config.js') === -1);
t('options.js 以 type="module" 加载', /<script type="module" src="options\.js/.test(html));
t('options.js 从 i18n.js 具名导入 SFI18N', /import \{ SFI18N \} from '\.\/i18n\.js'/.test(optSrc));
t('options.js 从 theme-mode.js 具名导入 SFThemeMode', /import \{ SFThemeMode \} from '\.\/theme-mode\.js'/.test(optSrc));
t('options.js 从 feedback-config.js 具名导入 SFB_FEEDBACK', /import \{ SFB_FEEDBACK \} from '\.\/feedback-config\.js'/.test(optSrc));
t('i18n.js 从 i18n-en.js 具名导入三张表',
  /import \{ SF_I18N_EN, SF_I18N_RULES, SF_I18N_FRAGS \} from '\.\/i18n-en\.js'/.test(read('ui/i18n.js')));

// ---------- 7. 切换行为：写存储 + 强制刷新 + 弹窗 ----------
const eng = read('ui/i18n.js');
t('语言存 storage.sync 的 uiLang 键', /LANG_KEY = 'uiLang'/.test(eng));
/* 5.29：DEFAULT_LANG 与归一函数只有一份实现（src/i18n/lang.js → 产物 ui/lang.js） */
t('默认语言取自 ./lang.js，不自建常量', /import \{[^}]*DEFAULT_LANG[^}]*\} from '\.\/lang\.js'/.test(eng)
  && !/var DEFAULT_LANG\s*=/.test(eng));
t('语言代号只有两个规范值（zh_CN / en_US）', /LANG_ZH = 'zh_CN'/.test(read('src/i18n/lang.js'))
  && /LANG_EN = 'en_US'/.test(read('src/i18n/lang.js')));
t('切换语言后强制刷新设置页', /location\.reload\(\)/.test(eng));
t('刷新后只用一次提示（sessionStorage 标记）',
  /sfLangJustSwitched/.test(eng) && /removeItem\(SWITCH_FLAG\)/.test(eng));
// ★ 2026-12-01：内容脚本现在会在语言变化后自动重建页面内 UI，提示语随之改为「自动切换」；
//   旧文案（「请刷新已打开的旧页面…」）以注释形式保留在 ui/i18n.js 里备查。
t('弹窗文案（中文）说明会自动切换',
  eng.indexOf('已打开的页面会自动换成新语言') !== -1);
t('弹窗文案（英文）说明会自动切换',
  /switch automatically/.test(eng));
t('旧文案以注释形式保留',
  eng.indexOf('旧文案') !== -1);
t('弹窗按切换后的语言选取文案', /MODAL_TEXT\[which\]/.test(eng));
t('只在英文时才翻译，中文下不介入', /if \(isEnglish\(lang\)\) \{\s*\n\s*applyAll\(\)/.test(eng));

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
t('切换前先校验语言值（规范代号或历史代号才收，垃圾值忽略）',
  /next !== LANG_ZH && next !== LANG_EN && !isLegacyLang\(next\)/.test(eng));
t('没有扩展存储时不刷新（避免刷新死循环）', /if \(!area\) \{/.test(eng) && /showSwitchModal\('fail'\)/.test(eng));
t('刷新只触发一次（storage 回调 + 800ms 兜底不会双跳）', /if \(done\) return; done = true;/.test(eng));
t('弹窗用 textContent 渲染，不注入 HTML', /ok\.textContent = t\.ok/.test(eng));

// ---------- 10. 拼接层（半句只在两侧都能译出时才拼接） ----------
t('词典以 ESM 导出 SF_I18N_FRAGS', /export const SF_I18N_FRAGS = \{/.test(read('ui/i18n-en.js')));
t('引擎有 resolve/compose 递归，且限制深度', /function resolve\(text, depth\)/.test(eng) && /depth >= 4/.test(eng));
t('片段按长度倒序匹配（长的优先）', /sort\(function \(a, b\) \{ return b\.length - a\.length; \}\)/.test(eng));

// ---------- 11. 弹窗也跟随语言（脚本顺序：词典 → 引擎 → popup.js） ----------
const popup = read('ui/popup.html');
const popupJs = read('ui/popup.js');
t('弹窗以 type="module" 加载 popup.js', /<script type="module" src="popup\.js"/.test(popup));
t('popup.js 导入 SFI18N', /import \{ SFI18N \} from '\.\/i18n\.js'/.test(popupJs));
// theme-mode 必须是**显式导入**：弹窗底部四个颜色按钮靠它的 init 接管点击，
//   漏了这行不会报错，只会「点了没反应」—— 所以单独立一条断言。
// 2026-12-02：从纯副作用导入改成具名导入（弹窗改用 SFThemeMode.isLight() 决定明暗，
//   不再按旧字段 settings.theme 自建第二份真源）；两种写法都满足「模块被加载」。
t('popup.js 导入 theme-mode（否则颜色按钮点了没反应）',
  /import\s+\{[^}]*SFThemeMode[^}]*\}\s+from\s+'\.\/theme-mode\.js'/.test(popupJs) ||
  /import\s+'\.\/theme-mode\.js'/.test(popupJs));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
