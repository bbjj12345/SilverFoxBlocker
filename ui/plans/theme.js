/* ui/plans/theme.js —— 「应急处置方案参考」静态页的明暗主题（2026-12-11；2026-12-16 重写跟随逻辑）
 *
 * 三件事：
 *   1. 默认「跟随扩展主页面当前的颜色」。这一页是独立静态页，**不直接碰任何宿主 API**
 *      （架构门禁 R-2b：chrome.* / browser.* 只允许出现在 platform 层），
 *      所以它读 ui/theme-mode.js 每次上色时写下的两个镜像：
 *        · localStorage['sfColorResolved']  —— 页面上**真正生效**的 'light' / 'dark'（首选）
 *        · localStorage['sfColorMode']      —— 扩展设置里的原始模式（兼容旧版镜像）
 *      2026-12-16：旧实现只读 sfColorMode 再自己 resolve；且本页覆盖写进 localStorage 后
 *      永久生效（下次打开时镜像与记忆值相同就不会清覆盖），结果一旦点过「暗黑」，
 *      即使扩展主页面是明亮，方案页也永远停在暗黑。现在改为：
 *        · 首选 sfColorResolved，主页面显示什么颜色这里就什么颜色；
 *        · 本页覆盖只存 sessionStorage['sfPlansTheme']（仅当前标签页、关掉即失效），
 *          不再写入 localStorage；旧版遗留在 localStorage 的 sfPlansTheme 一进来就清掉；
 *        · 主页面改颜色时（storage 事件 / 切回标签页），覆盖作废，立刻重新跟随。
 *   2. 本页唯一的开关：点击只往 sessionStorage['sfPlansTheme'] 写一档覆盖（当前标签页内共享），
 *      **不碰扩展的设置** —— 所以永远不可能反过来改设置页的外观。
 *   3. 扩展设置变了怎么跟上：监听 storage 事件 + 切回标签页时（visibilitychange）重读镜像；
 *      若镜像变了，说明用户在设置页改过明暗，本页的临时覆盖作废，重新跟随。
 *
 * 为什么是外链脚本：扩展页的 CSP 不允许内联脚本，所以生成器只挂 <script src="theme.js">，
 *   且必须放在 <head> 里同步执行 —— 首帧就带对 class，不会先亮一下再变暗。
 *   页面本身仍自包含：样式内嵌、零第三方资源，离线 / file:// 打开也能用。
 */
(function () {
  'use strict';

  var OVER = 'sfPlansTheme';   /* 本页覆盖（仅 sessionStorage，方案页同标签页内共享） */
  var MIRROR = 'sfColorMode';  /* ui/theme-mode.js 落的 colorMode 原值镜像 */
  var RESOLVED = 'sfColorResolved'; /* 2026-12-16 新增：ui/theme-mode.js 落的已解析结果镜像 */
  var MODES = ['dark', 'light', 'system', 'system-invert'];
  var root = document.documentElement;
  var mql = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  var btn = null;
  var extMode = 'dark';
  var extResolved = null;

  function norm(mode) { return MODES.indexOf(mode) >= 0 ? mode : 'dark'; }

  /* 与 theme-mode.js 的 resolve() 完全一致：system 跟随系统，system-invert 反过来 */
  function resolve(mode) {
    mode = norm(mode);
    if (mode === 'light') return 'light';
    if (mode === 'system') return (mql && mql.matches) ? 'dark' : 'light';
    if (mode === 'system-invert') return (mql && mql.matches) ? 'light' : 'dark';
    return 'dark';
  }

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  // 2026-12-16：lsSet 旧实现用于写覆盖，现改为只读镜像 + 清理旧覆盖，不再向 localStorage 写覆盖
  // function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }
  function ssDel(k) { try { sessionStorage.removeItem(k); } catch (e) {} }

  /* 主页面此刻真正生效的明暗：优先已解析镜像，其次用原始模式镜像现算 */
  function mirrorResolved() {
    var r = lsGet(RESOLVED);
    if (r === 'light' || r === 'dark') return r;
    var m = lsGet(MIRROR);
    if (m) return resolve(norm(m));
    return extResolved || resolve(extMode);
  }

  /* 2026-12-16：旧实现从 localStorage['sfPlansTheme'] 读覆盖（会永久粘住）：
     function override() {
       var v = lsGet(OVER);
       return (v === 'light' || v === 'dark') ? v : null;
     }
     新实现只认 sessionStorage 里的覆盖。 */
  function override() {
    var v = ssGet(OVER);
    return (v === 'light' || v === 'dark') ? v : null;
  }

  /* 2026-12-16：旧实现 effective() { return override() || resolve(extMode); }
     新实现优先直接读主页面已解析的颜色。 */
  function effective() { return override() || mirrorResolved(); }

  function paint() {
    var eff = effective();
    var light = eff === 'light';
    root.classList.toggle('theme-light', light);
    root.setAttribute('data-color-resolved', eff);
    if (btn) {
      var label = btn.getAttribute(light ? 'data-label-light' : 'data-label-dark');
      var tip = btn.getAttribute(light ? 'data-title-light' : 'data-title-dark');
      if (label && btn.textContent !== label) btn.textContent = label;
      if (tip) { btn.title = tip; btn.setAttribute('aria-label', tip); }
      btn.setAttribute('aria-pressed', light ? 'true' : 'false');
    }
  }

  /* 扩展改过明暗 → 镜像变了：丢掉本页覆盖，回到「跟随」。
     2026-12-16：旧实现只比较 sfColorMode 且启动时把 extMode 初始化成镜像值，
     于是「镜像已变但在本页打开前就变完了」时永远发现不了覆盖已过期。
     新实现启动时 extResolved 取镜像，运行期间每次镜像与 extResolved 不同就清覆盖。 */
  function syncFromMirror() {
    var next = mirrorResolved();
    if (!next) return;
    if (next !== extResolved) {
      extResolved = next;
      var m = lsGet(MIRROR);
      if (m) extMode = norm(m);
      ssDel(OVER);
      paint();
    }
  }

  function onClick(ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    /* 2026-12-16：旧实现写 localStorage['sfPlansTheme']（跨标签页、跨会话永久生效）：
       lsSet(OVER, effective() === 'light' ? 'dark' : 'light');
       新实现只写当前标签页的 sessionStorage。 */
    ssSet(OVER, effective() === 'light' ? 'dark' : 'light');
    paint();
  }

  /* 首帧：<head> 里同步跑，先按「镜像 → 覆盖」上色，不会闪。
     旧版遗留的 localStorage 覆盖直接清掉（只清方案页自己的键，不碰扩展设置）。 */
  lsDel(OVER);
  var mirror = lsGet(MIRROR);
  if (mirror) extMode = norm(mirror);
  extResolved = mirrorResolved();
  paint();

  function init() {
    btn = document.querySelector('[data-plans-theme]');
    if (btn) btn.addEventListener('click', onClick);
    paint();
    syncFromMirror();
    if (mql && mql.addEventListener) mql.addEventListener('change', function () {
      extResolved = mirrorResolved();
      paint();
    });
    /* 设置页改明暗会立刻写镜像：同源标签页的 storage 事件能马上收到 */
    window.addEventListener('storage', function (ev) {
      if (!ev || ev.key === null || ev.key === RESOLVED || ev.key === MIRROR) syncFromMirror();
    });
    /* 切回本标签页时再补一次（storage 事件在后台标签页上个别浏览器会延迟） */
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) { syncFromMirror(); paint(); }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
