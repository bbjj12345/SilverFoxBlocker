/* theme-mode.js — SilverFoxBlocker 明暗模式控制器（2026-11-23）
 *
 * 四种模式（设置页侧边栏底部「防护中」上方 / 弹窗底部四个文字按钮）：
 *   dark           黑暗 —— 现有默认外观（不改动任何既有样式）
 *   light          明亮 —— 把设置页与弹窗的底色 / 文字做反色（复用 CSS 里已有的 html.theme-light 配色）
 *   system         跟随系统 —— 系统深色→深色，系统浅色→浅色
 *   system-invert  反转系统 —— 系统深色→浅色，系统浅色→深色
 *
 * 为什么不用 filter: invert()
 *   反色滤镜会连「防护中」（绿）、「高危」（红）、「可疑」（黄）、威胁情报横幅与 toast 一起反掉，
 *   而这些是语义色、反了会误读。这里只切换 html 上的 theme-light 类，状态色一条规则都不覆盖，
 *   因此它们在任何模式下都保持原色。
 *
 * 对外接口：export const SFThemeMode = { MODES, LABELS, init, set, get, isLight, resolve }
 *   （5.16 起是 ESM 模块；旧写法 window.SFThemeMode 见 .bak/20261202_1655_step5_16_ui_esm/）
 *   isLight() 同步读取 html[data-color-resolved]，供 options.js 的 applyAppearance() 复用，
 *   避免两套逻辑互相覆盖 theme-light 类。
 */
/* 5.27：宿主调用统一经平台层产物 ui/host.js（R-2b）。 */
import * as PF from './host.js';

const SFThemeMode = (function () {
  'use strict';

  var KEY = 'colorMode';
  var MODES = ['dark', 'light', 'system', 'system-invert'];
  var LABELS = { dark: '黑暗', light: '明亮', system: '跟随系统', 'system-invert': '反转系统' };
  var root = document.documentElement;
  var mql = (window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null);
  var current = 'dark';

  function norm(mode) { return MODES.indexOf(mode) >= 0 ? mode : 'dark'; }

  /* 规则 → 实际渲染的明暗。system / system-invert 只在设置变化或系统切换时求值一次。 */
  function resolve(mode) {
    mode = norm(mode);
    if (mode === 'light') return 'light';
    if (mode === 'system') return (mql && mql.matches) ? 'dark' : 'light';
    if (mode === 'system-invert') return (mql && mql.matches) ? 'light' : 'dark';
    return 'dark';
  }

  function paint(mode) {
    current = norm(mode);
    var real = resolve(current);
    root.setAttribute('data-color-mode', current);
    root.setAttribute('data-color-resolved', real);
    root.classList.toggle('theme-light', real === 'light');
    /* ★ 2026-11-30 修复：这里必须限定 [data-mode]。
       语言按钮（「中文版本 / English Version」）复用了 .mode-btn 的样式，但没有 data-mode；
       原选择器把它们也当成颜色按钮，paint() 会把它们的 aria-pressed 全部改成 false。 */
    var btns = document.querySelectorAll('.mode-btn[data-mode]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-mode') === current;
      btns[i].classList.toggle('active', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    /* 本地镜像：下次打开设置页 / 弹窗时先同步落一次，避免首帧闪一下深色 */
    // 2026-12-16：旧行只落「模式」（light / system / system-invert），方案页还得自己再解析一遍，
    // 而且一旦与另一页的镜像不同步就会退回深色。现在再加一个「已解析结果」镜像 sfColorResolved
    // （就是此刻页面上真正生效的 light / dark），方案页直接读它，与扩展主页面所见完全一致。
    // 旧行保留备查：
    // try { localStorage.setItem('sfColorMode', current); } catch (e) {}
    try {
      localStorage.setItem('sfColorMode', current);
      localStorage.setItem('sfColorResolved', real);
    } catch (e) {}
  }

  function save(mode) {
    paint(mode);
    try { PF.storage.sync.set({ colorMode: current }); } catch (e) {}
  }

  function onClick(ev) {
    var t = ev.target;
    /* ★ 2026-11-30 修复「切语言把颜色切回黑暗」：
       语言按钮与颜色按钮共用 .mode-btn 这个类名（只为复用样式），但它没有 data-mode。
       原代码 `closest('.mode-btn')` 会命中语言按钮，`btn.getAttribute('data-mode')`
       取到 null，`save(null)` → `norm(null)` = 'dark' → 既把界面刷成黑暗，又把
       storage.sync.colorMode 写成 'dark'（于是刷新后也回不去）。
       现在只认带合法 data-mode 的按钮，语言按钮的点击完全交给 ui/i18n.js。 */
    var btn = (t && t.closest) ? t.closest('.mode-btn[data-mode]') : null;
    if (!btn) return;
    /* ★ 2026-11-30（与 Firefox 线同步）：preventDefault 必须先于任何 return。
       这些按钮是 <button>，默认动作无害，但只要有一处提前 return 就漏掉了「已接管本次点击」
       的声明；把 preventDefault 提到取值/校验之前，行为与原来的正常路径完全一致。
       原顺序（v1.17.11）保留在下面这行注释里：
       var mode = btn.getAttribute('data-mode'); if (MODES.indexOf(mode) < 0) return; ev.preventDefault(); */
    ev.preventDefault();
    var mode = btn.getAttribute('data-mode');
    if (MODES.indexOf(mode) < 0) return;
    save(mode);
  }

  function watchSystem() {
    if (!mql) return;
    var fn = function () {
      if (current === 'system' || current === 'system-invert') paint(current);
    };
    if (mql.addEventListener) mql.addEventListener('change', fn);
    else if (mql.addListener) mql.addListener(fn);
  }

  function init() {
    try {
      var cached = localStorage.getItem('sfColorMode');
      if (cached) paint(cached);
    } catch (e) {}
    try {
      PF.storage.sync.get({ colorMode: 'dark' }, function (s) {
        paint((s && s.colorMode) || 'dark');
      });
    } catch (e) { /* 非扩展环境（本地直接打开 HTML）：沿用本地镜像 / 默认深色 */ }
    watchSystem();
    document.addEventListener('click', onClick, false);
    try {
      PF.storage.onChanged.addListener(function (ch, area) {
        if (area === 'sync' && ch && ch[KEY]) paint(ch[KEY].newValue);
      });
    } catch (e) {}
  }

  /* ★ 2026-12-02 修复「颜色按钮全不亮、点了没反应」：
     5.16 迁移到 ESM 时，把原来的赋值语句 `window.SFThemeMode = {...}` 改写成了 `return {...}`，
     而下面那两行自启动调用（DOMContentLoaded / init）仍然留在 return 之后 ——
     同一函数体内 return 之后的语句是不可达的死代码，于是 init() 从未执行过：
     四个颜色按钮没有 active 类、document 上也没有 click 监听器。
     现在导出对象先存进 api，自启动在前、return 收尾。
     旧写法备查（.bak/20261202_1655_step5_16_ui_esm/ui/theme-mode.js）：
       return { MODES, LABELS, init, set, get, resolve, isLight };
       if (document.readyState === 'loading') ... else init();   // ← 永远不执行 */
  var api = {
    MODES: MODES,
    LABELS: LABELS,
    init: init,
    set: save,
    get: function () { return current; },
    resolve: resolve,
    isLight: function () { return root.getAttribute('data-color-resolved') === 'light'; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  return api;
})();

export { SFThemeMode };
