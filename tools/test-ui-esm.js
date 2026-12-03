/**
 * tools/test-ui-esm.js —— UI 层 ESM 迁移的结构守护（5.16）
 *
 * 为什么要单独一条：
 *   ui/ 的四个模块（i18n-en / i18n / theme-mode / feedback-config）与三个页面脚本
 *   （options / popup / no-correct-site）从「经典脚本 + window.SF*」改成了 ESM。
 *   这个改造的失败方式**全都是静默的**：
 *     · import 的导出名拼错 → 浏览器整页白屏，但只有打开设置页才发现；
 *     · 少 import 一个副作用模块（theme-mode）→ 颜色按钮点了没反应，不报错；
 *     · 词典生成器忘了改 → 下次重新生成又退回 window.SF_I18N_EN，R-7 悄悄变红。
 *   本环境没有 jsdom，那三个 DOM 级测试会 SKIP，所以这里用 esbuild 做**结构验证**：
 *   真实打包一遍整张图，导入名/导出名/路径任何一处不对都会在这里失败。
 *
 * 它不替代浏览器人工确认，只保证「模块图是通的、没有一个 window.SF* 回来」。
 *
 * 用法：node tools/test-ui-esm.js
 */

const fs = require('fs');
const path = require('path');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 1. 打包 */

// 三个页面脚本逐个打包：这一个动作同时验证了
//   ① 每个文件是合法 ESM（语法）；② 所有 import 路径存在；③ 所有具名导入确实被导出。
const PAGES = ['ui/options.js', 'ui/popup.js', 'ui/no-correct-site.js'];
const bundles = {};
for (const p of PAGES) {
  try {
    const r = esbuild.buildSync({
      entryPoints: [path.join(ROOT, p)],
      bundle: true, write: false, format: 'iife', platform: 'browser', target: 'es2019',
      logLevel: 'silent'
    });
    bundles[p] = r.outputFiles[0].text;
    t(p + ' 可打包（import 图完整、导出名都对得上）', true);
  } catch (e) {
    t(p + ' 可打包（import 图完整、导出名都对得上）', false, (e && e.message || '').split('\n')[0]);
  }
}

// 打包出来的产物里必须真的含有依赖模块的代码 —— 否则「import 写成了类型导入/空文件」也会绿。
t('options.js 产物含 i18n 引擎与主题控制器',
  !!bundles['ui/options.js'] && /function resolve\(text, depth\)/.test(bundles['ui/options.js'])
  && /data-color-resolved/.test(bundles['ui/options.js']));
t('popup.js 产物含主题控制器（副作用导入没被摇掉）',
  !!bundles['ui/popup.js'] && /data-color-resolved/.test(bundles['ui/popup.js']));
t('no-correct-site.js 产物含 i18n 引擎',
  !!bundles['ui/no-correct-site.js'] && /function resolve\(text, depth\)/.test(bundles['ui/no-correct-site.js']));

/* ---------------------------------------------------------------- 2. 不再挂全局 */

const UI_FILES = ['ui/i18n-en.js', 'ui/i18n.js', 'ui/theme-mode.js', 'ui/feedback-config.js',
  'ui/options.js', 'ui/popup.js', 'ui/no-correct-site.js'];

// 只看赋值（R-7 的口径），并且必须去注释后再判 —— 这些文件的注释里大量提到旧写法。
const { scan } = require('./lib/js-scan.js');
const assignRe = /\b(window|self|globalThis)\s*\.\s*SF[A-Za-z0-9_]*\s*=(?!=)/;
const readRe = /\bwindow\s*\.\s*(SFI18N|SFThemeMode|SFB_FEEDBACK|SFB_makeCodes|SF_I18N_[A-Z]+)\b/;

for (const f of UI_FILES) {
  const code = scan(read(f), { keepStrings: false });
  t(f + ' 不再挂载 window.SF*', !assignRe.test(code));
  // 读取也要查：改成 import 之后，残留的 window.SFxxx 读取恒为 undefined，
  //   但它不会报错 —— 典型症状是「某一处文案永远不翻译」。
  t(f + ' 不再读取 window.SF*', !readRe.test(code));
}

/* ---------------------------------------------------------------- 3. 页面脚本标签 */

const PAGES_HTML = [
  ['ui/options.html', 'options.js'],
  ['ui/popup.html', 'popup.js'],
  ['ui/no-correct-site.html', 'no-correct-site.js']
];
for (const [html, entry] of PAGES_HTML) {
  const s = read(html);
  const modTags = (s.match(/<script type="module"[^>]*>/g) || []);
  t(html + ' 只有一个 module 脚本（入口 ' + entry + '）',
    modTags.length === 1 && modTags[0].indexOf(entry) !== -1, modTags.join(' | '));
  // 四个模块不能再出现在 HTML 里：出现了就是「模块被当经典脚本加载」，浏览器会拒绝执行。
  const leaked = ['i18n-en.js', 'i18n.js', 'theme-mode.js', 'feedback-config.js']
    .filter((m) => s.indexOf('src="' + m) !== -1 || s.indexOf('src="' + m) !== -1);
  t(html + ' 不再用 <script src> 加载四个 ESM 模块', leaked.length === 0, leaked.join(','));
}

/* ---------------------------------------------------------------- 4. 生成器同源 */

// ui/i18n-en.js 是 tools/i18n_build.py 生成的。生成器没改成 export 的话，
//   下一次重新生成就会把 window.SF_I18N_EN 写回来 —— R-7 变红，而且没人会想到是「重新生成」导致的。
const gen = read('tools/i18n_build.py');
t('词典生成器输出 ESM 导出（不是 window 赋值）',
  gen.indexOf("'export const SF_I18N_EN = {'") !== -1 &&
  gen.indexOf("'export const SF_I18N_RULES = ['") !== -1 &&
  gen.indexOf("'export const SF_I18N_FRAGS = {'") !== -1 &&
  gen.indexOf('window.SF_I18N_EN = {') === -1);
const dict = read('ui/i18n-en.js');
t('当前词典确实是 ESM 导出', /^export const SF_I18N_EN = \{/m.test(dict) &&
  /^export const SF_I18N_RULES = \[/m.test(dict) && /^export const SF_I18N_FRAGS = \{/m.test(dict));

/* ---------------------------------------------------------------- 5. 语义护栏 */

// 三个消费者各自必须导入自己用到的东西 —— 少一个就是运行期 undefined，
// 而 esbuild 不会报（未定义的自由变量在 iife 里就是全局查找，打包期不报错）。
const opt = read('ui/options.js');
t('options.js 导入了它实际用到的三个模块',
  /import \{ SFI18N \} from '\.\/i18n\.js'/.test(opt) &&
  /import \{ SFThemeMode \} from '\.\/theme-mode\.js'/.test(opt) &&
  /import \{ SFB_FEEDBACK \} from '\.\/feedback-config\.js'/.test(opt));
// 2026-12-02：popup.js 从「纯副作用导入」改成具名导入 —— 明暗必须问主题控制器
//   （以前它按旧字段 settings.theme 自己 toggle theme-light，会把用户选的明亮抹回深色）。
//   两种写法都算通过，但必须真的导入了这个模块，否则颜色按钮点了没反应。
const popupSrc = read('ui/popup.js');
t('popup.js 导入了 theme-mode（否则颜色按钮无反应）',
  /import\s+\{[^}]*SFThemeMode[^}]*\}\s+from\s+'\.\/theme-mode\.js'/.test(popupSrc) ||
  /import\s+'\.\/theme-mode\.js'/.test(popupSrc));
t('popup.js 的明暗取 isLight()，不再用旧字段 settings.theme 自建真源',
  // 用去注释后的代码判断：旧行被保留成注释（「只能注释保留」的规矩），不能算违规。
  /SFThemeMode\.isLight\(\)/.test(popupSrc) &&
  !/classList\.toggle\('theme-light',\s*settings\.theme\s*===\s*'light'\)/.test(scan(popupSrc)));
t('no-correct-site.js 导入了 SFI18N', /import \{ SFI18N \} from '\.\/i18n\.js'/.test(read('ui/no-correct-site.js')));

// 旧接口 SFB_makeCodes 只服务于「控制台手动生成字符码」，改成一行式后应彻底消失。
//   如果它还在，说明有人又把它当运行时 API 用起来了。
// 只查代码（去注释）：feedback-config.js 的说明里会提到这个已被删除的旧名字。
t('SFB_makeCodes 已移除（改为文档里的一行式）',
  ['ui/feedback-config.js', 'ui/options.js'].every(
    (f) => scan(read(f), { keepStrings: false }).indexOf('SFB_makeCodes') === -1));

/* ---------------------------------------------------------------- 6. 加载期冒烟 */

/*
 * 打包通过只说明「语法和 import 对」，不说明「模块体执行时不抛」。
 * 模块体一抛，浏览器整页白屏（而且 console 之外没有任何提示）。
 * 这里用最小假 document 把两个自启动模块跑一遍：readyState 设成 'loading'，
 *   boot/init 会被推迟到 DOMContentLoaded，所以只需要 document.readyState 与 addEventListener。
 */
{
  const vm = require('vm');
  const fakeDoc = {
    readyState: 'loading',
    addEventListener: function () {},
    documentElement: { setAttribute: function () {}, classList: { add: function () {}, toggle: function () {}, contains: function () { return false; } } },
    querySelectorAll: function () { return []; }
  };
  const sb = { document: fakeDoc, console: console };
  sb.window = sb;
  vm.createContext(sb);

  try {
    const ns = require('./lib/ui-esm.js').loadInto(sb, 'ui/i18n.js');
    const api = ns.SFI18N || {};
    t('i18n.js 模块体可执行，且导出完整接口',
      typeof api.t === 'function' && typeof api.refresh === 'function' &&
      // 5.29：语言代号归一为 zh_CN / en_US（旧值 zh / en 不再出现）
      typeof api.setLang === 'function' && (api.lang === 'zh_CN' || api.lang === 'en_US'),
      Object.keys(api).join(','));
  } catch (e) {
    t('i18n.js 模块体可执行，且导出完整接口', false, (e && e.message) || String(e));
  }

  try {
    const ns = require('./lib/ui-esm.js').loadInto(sb, 'ui/theme-mode.js');
    const tm = ns.SFThemeMode || {};
    t('theme-mode.js 模块体可执行，且导出完整接口',
      Array.isArray(tm.MODES) && tm.MODES.length === 4 &&
      typeof tm.init === 'function' && typeof tm.isLight === 'function',
      Object.keys(tm).join(','));
  } catch (e) {
    t('theme-mode.js 模块体可执行，且导出完整接口', false, (e && e.message) || String(e));
  }

  try {
    const ns = require('./lib/ui-esm.js').loadInto(sb, 'ui/feedback-config.js');
    const cfg = ns.SFB_FEEDBACK || {};
    t('feedback-config.js 模块体可执行，密钥可解出',
      typeof cfg.decode === 'function' &&
      String(cfg.decode(cfg.endpointCodes) || '').indexOf('https://') === 0,
      String((cfg.decode && cfg.decode(cfg.secretCodes) || '').length));
  } catch (e) {
    t('feedback-config.js 模块体可执行，密钥可解出', false, (e && e.message) || String(e));
  }
}

/* ------------------------------------------- 7. 自启动行为（2026-12-02 增补） */

/*
 * 为什么非补不可：第 6 节只证明「模块体能执行不抛」，第 1 节只证明「产物里有这串字符」。
 *   theme-mode 曾经把 `return {...}` 写在自启动调用之前，init() 成了不可达死代码 ——
 *   打包通过、冒烟通过、产物里 data-color-resolved 也在，但颜色按钮全哑、默认项也不亮。
 *   这类「结构对、行为死」的错只能靠跑一遍行为来卡住，所以这里用最小假 DOM 真的加载一次。
 */
function makeFakePage() {
  function el(tag, attrs) {
    const node = {
      tagName: tag,
      _attrs: Object.assign({}, attrs || {}),
      _cls: new Set(String((attrs && attrs.class) || '').split(/\s+/).filter(Boolean)),
      getAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this._attrs, k) ? this._attrs[k] : null; },
      setAttribute: function (k, v) { this._attrs[k] = String(v); },
      hasAttribute: function (k) { return Object.prototype.hasOwnProperty.call(this._attrs, k); }
    };
    Object.defineProperty(node, 'classList', {
      get: function () {
        const self = this;
        return {
          toggle: function (c, force) {
            const on = (force === undefined) ? !self._cls.has(c) : !!force;
            if (on) self._cls.add(c); else self._cls.delete(c);
            return on;
          },
          add: function (c) { self._cls.add(c); },
          remove: function (c) { self._cls.delete(c); },
          contains: function (c) { return self._cls.has(c); }
        };
      }
    });
    node.closest = function (sel) {
      if (sel === '.mode-btn[data-mode]') {
        return (node._cls.has('mode-btn') && node.hasAttribute('data-mode')) ? node : null;
      }
      return null;
    };
    return node;
  }

  const html = el('html');
  const colorBtns = ['dark', 'light', 'system', 'system-invert'].map(function (m) {
    return el('button', { class: 'mode-btn', 'data-mode': m, 'aria-pressed': m === 'dark' ? 'true' : 'false' });
  });
  const langBtns = ['zh', 'en'].map(function (l) {
    return el('button', { class: 'mode-btn lang-btn', 'data-lang': l, 'aria-pressed': l === 'zh' ? 'true' : 'false' });
  });

  const listeners = {};
  const stored = { colorMode: 'dark' };
  const doc = {
    /* readyState 用 'complete'：模块会立即走 init 分支 —— 这正是要验的那条路。
       走 'loading' 只会注册监听、把行为推迟给 DOMContentLoaded，反而验不到。 */
    readyState: 'complete',
    documentElement: html,
    addEventListener: function (type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
    querySelectorAll: function (sel) {
      return sel === '.mode-btn[data-mode]' ? colorBtns.slice() : [];
    }
  };

  return {
    html: html, colorBtns: colorBtns, langBtns: langBtns, stored: stored,
    sandbox: {
      document: doc,
      console: console,
      localStorage: { getItem: function () { return null; }, setItem: function () {} },
      chrome: {
        storage: {
          sync: {
            get: function (def, cb) { cb(Object.assign({}, def, { colorMode: stored.colorMode })); },
            set: function (o) { Object.assign(stored, o); }
          },
          onChanged: { addListener: function () {} }
        }
      }
    },
    click: function (node) {
      (listeners.click || []).forEach(function (fn) {
        fn({ target: node, preventDefault: function () {}, closest: node.closest });
      });
    }
  };
}

{
  const vm = require('vm');
  const page = makeFakePage();
  page.sandbox.window = page.sandbox;
  vm.createContext(page.sandbox);

  let tm = null;
  try {
    tm = require('./lib/ui-esm.js').loadInto(page.sandbox, 'ui/theme-mode.js').SFThemeMode;
  } catch (e) {
    t('theme-mode 加载后自启动（init 真的执行了）', false, (e && e.message) || String(e));
  }

  if (tm) {
    const active = page.colorBtns.filter(function (b) { return b.classList.contains('active'); })
      .map(function (b) { return b.getAttribute('data-mode'); });

    t('theme-mode 加载后自启动：默认项被点亮（且只有一项）',
      active.length === 1 && active[0] === 'dark'
      && page.colorBtns[0].getAttribute('aria-pressed') === 'true',
      'active=' + active.join('|'));
    t('theme-mode 加载后自启动：<html> 写入 data-color-mode / data-color-resolved',
      page.html.getAttribute('data-color-mode') === 'dark'
      && page.html.getAttribute('data-color-resolved') === 'dark',
      page.html.getAttribute('data-color-mode') + '/' + page.html.getAttribute('data-color-resolved'));

    page.click(page.colorBtns[1]);   // 点「明亮」
    const lit = page.colorBtns[1].classList.contains('active')
      && page.html.classList.contains('theme-light')
      && page.html.getAttribute('data-color-resolved') === 'light';
    t('点击「明亮」：按钮点亮 + html.theme-light + 落盘 colorMode',
      lit && page.stored.colorMode === 'light',
      'light=' + page.html.classList.contains('theme-light') + ' stored=' + page.stored.colorMode);

    /* 语言按钮复用 .mode-btn 但没有 data-mode，绝不能把颜色改回黑暗（2026-11-30 的旧坑） */
    page.click(page.langBtns[1]);
    t('点击语言按钮不影响明暗（复用 .mode-btn 但无 data-mode）',
      page.html.classList.contains('theme-light') && page.stored.colorMode === 'light'
      && page.colorBtns[1].classList.contains('active'),
      'stored=' + page.stored.colorMode);

    page.click(page.colorBtns[0]);   // 再点回「黑暗」
    t('点回「黑暗」：theme-light 被移除、只有黑暗被点亮',
      !page.html.classList.contains('theme-light') && page.stored.colorMode === 'dark'
      && page.colorBtns[0].classList.contains('active')
      && !page.colorBtns[1].classList.contains('active'),
      'stored=' + page.stored.colorMode);
  }
}

/* ---------------------------------------------------------------- 9. 平台门面（5.27） */
/*
 * 页面脚本改成 `import * as PF from './host.js'` 之后，`PF.xxx` 是**运行期属性访问**：
 *   PF.downloads 拼成 PF.download 也照样能打包成功，只是运行时 undefined，
 *   表现为「某个功能点了没反应」——正是本项目最怕的静默失效。
 * 所以这里把「页面实际用到的每一个 PF.*」与 src/platform/browser.js 的导出清单对一遍。
 */
{
  const FILES = ['ui/options.js', 'ui/popup.js', 'ui/no-correct-site.js', 'ui/i18n.js', 'ui/theme-mode.js'];
  const used = new Map();   // name → [文件]
  for (const p of FILES) {
    const src = read(p);
    for (const m of src.matchAll(/\bPF\.([A-Za-z_$][\w$]*)/g)) {
      if (!used.has(m[1])) used.set(m[1], []);
      if (used.get(m[1]).indexOf(p) < 0) used.get(m[1]).push(p);
    }
  }
  /* 依赖方向（DEVELOP.md R-8）：ui → app/ui-host（端口面）→ platform。
     所以「页面能看到什么」的清单在 src/entries/host.js 的具名导出里；
     平台层的全量能力（alarms / notifications / scripting …）不得出现在这里。 */
  const entry = read('src/entries/host.js');
  const exported = new Set();
  for (const m of entry.matchAll(/^export\s+const\s+([A-Za-z_$][\w$]*)/gm)) exported.add(m[1]);
  const missing = [...used.keys()].filter((k) => !exported.has(k));
  t('页面用到的 PF.* 全部由端口面导出（拼错会导致运行期 undefined）',
    missing.length === 0,
    missing.map((k) => 'PF.' + k + '（' + used.get(k).join(',') + '）').join(' | '));

  const LEAK = ['alarms', 'notifications', 'webNavigation', 'scripting', 'has'];
  t('端口面只暴露页面要用的四块能力 + hasStorage（平台全量能力不外泄）',
    exported.size === 5 && LEAK.every((k) => !exported.has(k)),
    [...exported].join(',') + ' / 泄漏=' + LEAK.filter((k) => exported.has(k)).join(','));

  t('端口面本身不 import platform（装配只在 src/entries/host.js 做）',
    !/^\s*import[^\n]*platform\/browser\.js/m.test(read('src/app/ui-host/index.js')));

  t('ui 页面脚本不 import platform（R-8：只能经 ./host.js）',
    FILES.every((p) => !/^\s*import[^\n]*platform\/browser\.js/m.test(read(p))));

  // 反向：页面确实走了门面 —— 五个文件里一个裸 chrome./browser. 都不该有
  const naked = FILES.filter((p) => /\b(chrome|browser)\s*\.(?!js\b)/.test(
    read(p).replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1')));
  t('五个页面脚本里没有裸 chrome./browser.（R-2b 由 test-arch 复核，这里防注释误伤）',
    naked.length === 0, naked.join(','));

  // host.js 必须是产物，且已包含这些能力（防止有人把产物删了 / 构建漏了这一条）
  const out = read('ui/host.js');
  t('ui/host.js 已构建，且导出了页面用到的每一块能力',
    /^export\s*\{/m.test(out) && [...used.keys()].every((k) => new RegExp('(^|[\\s,{])' + k + '([\\s,}]|$)', 'm').test(out)),
    [...used.keys()].filter((k) => !new RegExp('(^|[\\s,{])' + k + '([\\s,}]|$)', 'm').test(out)).join(','));
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
