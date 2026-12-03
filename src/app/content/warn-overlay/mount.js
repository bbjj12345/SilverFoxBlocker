/*
 * src/app/content/warn-overlay/mount.js —— 页面内告警 UI 的「装配层」（5.30）
 *
 * 从 src/content/main.js 原样搬出，只把宿主与文档换成注入的端口。这一层的职责**只有一个**：
 *   把一块扩展自己的 DOM 挂进页面，并保证它任何时刻都有一个真能点到的出口。
 *
 * 为什么它值得单独一个文件（而不是散在 showWarning 里）：
 *   · 这里每一条规则都是踩坑换来的（见下面 installDispatcher / buildFallbackExit / watchdog
 *     的注释），而且**所有**告警 UI（拦截浮层、横幅、提示条、下载弹窗）共用同一套；
 *   · 反过来，页面判定、文案、按钮该做什么，全都不在这里 —— 删掉本文件，页面判定一行不用改。
 *
 * 与页面判定的唯一接触面是三个注入函数：byId / host / 回调。
 */
export function createOverlayMount(env) {
  const doc = env.doc;
  const win = env.win;
  const native = env.native;

  let dispatcherInstalled = false;
  let escInstalled = false;

  /* ================================================================
   *  事件委托 + 保底出口 + 看门狗
   * ================================================================
   * ⚠️ 2026-10-29 修复「显示拦截弹窗时整屏变黑、按钮点不动」
   *
   * 【原缺陷（结构性）】
   *   showWarning() 先把整屏深色遮罩挂进 DOM，再调用 renderWarning() 渲染卡片、
   *   并逐个 `card.querySelector('#sf-leave').addEventListener(...)` 绑定事件。
   *   只要这一步失败：
   *     ① querySelector 返回 null → TypeError；
   *     ② renderWarning 在设置 innerHTML 之前就抛错（result.reasons 不是数组）；
   *     ③ 页面改写了 Element.prototype.querySelector / innerHTML setter（对抗手法）；
   *   异常会被上层 run() 的 try/catch 吞掉（只 reportVerdict('safe')），
   *   结果就是：**整屏深色遮罩常驻 + 按钮要么根本没有、要么点了没反应**。
   *   更糟的是 showWarning 的去重条件是 getElementById('sf-overlay')，
   *   遮罩还在 ⇒ 后续重判不会重建 ⇒ **永久黑屏，只能刷新页面**。
   *
   * 【修复思路：把"能不能操作"从"每个按钮各自绑定"改成"根节点一次性委托 + 三重兜底"】
   *   ① 事件委托：在 **window 捕获阶段**挂一个全局分发器（比页面任何 document 级
   *      监听都早，页面 stopPropagation / stopImmediatePropagation 也拦不住），
   *      按钮用 data-sf-act 标识动作，根节点存一张动作表。
   *      绑定与"按钮节点能否被 querySelector 找到"彻底解耦；
   *      innerHTML 重绘（主卡 ⇄ 二次确认）后依然有效。
   *   ② 保底出口：遮罩挂上后立刻插入一条**不依赖 innerHTML / querySelector** 的
   *      极简横条（createElement + textContent），保证任何时刻都有一个真能点的
   *      「离开此网站」；完整卡片渲染成功后再撤掉。
   *   ③ 看门狗：4 秒后校验遮罩是否仍有可用出口，若没有 ⇒ 强制移除遮罩并降级为
   *      顶部提示，**绝不留下点不动的黑屏**。
   *   ④ Esc 键出口：鼠标完全不可用时也能离开。
   */

  // 在 window 捕获阶段做一次全局动作分发（比页面的 document 级监听更早执行）
  function installDispatcher() {
    if (dispatcherInstalled) return;
    dispatcherInstalled = true;
    const dispatch = function (e) {
      let el = e.target;
      if (!el || el.nodeType !== 1) return;
      // 逐级向上找带 data-sf-act 的元素（兼容按钮内含 <span>/<svg> 的情况）
      let act = null, guard = 0;
      while (el && guard++ < 16) {
        const a = native.attr(el, 'data-sf-act');
        if (a) { act = a; break; }
        el = el.parentElement;
      }
      if (!act) return;
      // 找到承载动作表的根（浮层 / 横幅 / 提示）
      let root = el, g2 = 0;
      while (root && !root.__sfActions && g2++ < 16) root = root.parentElement;
      if (!root || !root.__sfActions) return;
      const fn = root.__sfActions[act];
      if (typeof fn !== 'function') return;
      try { e.preventDefault(); } catch (err) {}
      try { e.stopPropagation(); } catch (err) {}
      try { fn(e, el); } catch (err) {}
    };
    native.on(win, 'click', dispatch, true);
  }

  // Esc 键出口：鼠标完全不可用（页面掐死 pointer-events 等）时也能离开
  function installEscExit() {
    if (escInstalled) return;
    escInstalled = true;
    native.on(win, 'keydown', function (e) {
      if (!e || (e.key !== 'Escape' && e.key !== 'Esc')) return;
      const ov = native.byId('sf-overlay');
      if (!ov) return;
      const fn = ov.__sfActions && ov.__sfActions.__escape;
      if (typeof fn === 'function') {
        try { e.preventDefault(); } catch (err) {}
        try { fn(e); } catch (err) {}
      }
    }, true);
  }

  // 给浮层根节点安装动作表（真正的绑定发生在全局 window 捕获分发器上）
  function bind(root, map) {
    if (!root) return false;
    try { root.__sfActions = map || {}; } catch (e) { return false; }
    installDispatcher();
    installEscExit();
    return true;
  }

  // 保底出口横条：完全用 createElement + textContent 构造，不依赖 innerHTML / querySelector
  function buildFallbackExit(root, label) {
    let bar = null;
    try {
      bar = native.mk('div');
      if (!bar) return null;
      bar.className = 'sf-fallback';
      try { native.setAttribute.call(bar, 'data-sf-fallback', '1'); } catch (e) {}
      const btn = native.mk('button');
      const span = native.mk('span');
      if (!btn || !span) return null;
      try { native.setAttribute.call(btn, 'type', 'button'); } catch (e) {}
      btn.className = 'sf-btn sf-btn-leave';
      btn.textContent = label || '离开此网站';
      try { native.setAttribute.call(btn, 'data-sf-act', 'leave'); } catch (e) {}
      try { native.setAttribute.call(btn, 'data-sf-fb', '1'); } catch (e) {}
      span.className = 'sf-fb-text';
      span.textContent = '🛡 SilverFoxBlocker：检测到高风险站点';
      native.put(bar, span);
      native.put(bar, btn);
      native.put(root, bar);
      // 默认隐藏；仅当主 UI 渲染失败时才亮出来（避免正常路径出现视觉抖动）
      try { bar.style.display = 'none'; } catch (e) {}
      return bar;
    } catch (e) { return null; }
  }

  function revealFallback(bar) {
    if (!bar) return;
    try { bar.style.display = ''; } catch (e) {}
  }

  // 看门狗：浮层若在 N 毫秒后仍找不到任何可用出口 ⇒ 强制移除遮罩（宁可漏弹，不可黑屏）
  function watchdog(root, onFail) {
    setTimeout(function () {
      try {
        if (!root) return;
        if (!root.parentNode) return;               // 已被关闭/移除
        const map = root.__sfActions;
        const acts = native.qsAll(root, '[data-sf-act]');
        let real = 0;
        if (acts) for (let i = 0; i < acts.length; i++) {
          if (!native.attr(acts[i], 'data-sf-fb')) { real++; }   // 保底条不算"主出口"
        }
        // 保底条若已亮出（主 UI 渲染失败），它本身就是可用出口
        const fbBar = native.qs(root, '[data-sf-fallback]');
        let fbVisible = false;
        if (fbBar) { try { fbVisible = fbBar.style.display !== 'none'; } catch (e) {} }
        // 分发器已装 + 动作表非空 + 存在可用出口 ⇒ UI 可用，放行
        if (dispatcherInstalled && map && Object.keys(map).length && (real > 0 || fbVisible)) return;
        try { root.style.pointerEvents = 'none'; } catch (e) {}
        native.rm(root);
        if (typeof onFail === 'function') { try { onFail(); } catch (e) {} }
      } catch (e) {}
    }, 4000);
  }

  /* ★ 5.30：挂载点从 <body> 改成 <html>。
     为什么：浮层是 `position: fixed; inset: 0; z-index: 2147483647`，但只要它挂在 body 里，
     就会被 body 上的 `opacity < 1` / `filter` / `transform` / `display:none` 一起吃掉 ——
     仿冒站和「加载遮罩」类页面非常爱在 body 上做淡入淡出，表现就是
     「扩展确实挂上了浮层，但用户看到的是一片发白、没有卡片」。
     挂到 documentElement 还顺带解决另一种常见对抗：页面整体替换 <body>（innerHTML 重建），
     而浮层作为 <html> 的子节点不受影响。取不到 documentElement 时仍退回 body。 */
  function host() {
    return doc.documentElement || doc.body || null;
  }

  // 统一的浮层装配（顺序很关键）：
  //   建节点 → 装动作表 → 渲染内容 → 装保底出口（隐藏）→ 挂 DOM → 看门狗
  // ⚠️ 两个顺序陷阱：
  //   ① innerHTML 赋值会**清空**子节点 ⇒ 保底条必须在 innerHTML 之后插；
  //   ② 保底条不能在渲染成功前撤掉 —— 渲染若失败，它就是唯一的出口。
  // 返回 { overlay, fb }：调用方在自己内容渲染成功后调 finish(fb) 撤掉保底条。
  function mount(opts) {
    opts = opts || {};
    let overlay = null, fb = null;
    try {
      overlay = native.mk('div');
      if (!overlay) return null;
      overlay.id = opts.id || '';
      overlay.className = opts.className || 'sf-overlay';
      // ① 先装动作表：遮罩一旦出现在屏幕上，动作分发已就绪
      bind(overlay, opts.actions || {});
      // ② 渲染内容
      if (opts.html) overlay.innerHTML = opts.html;
      // ★ 2026-11-30：英文界面下把浮层文案换成英文。只处理扩展自己的节点，
      //   并在其上挂 MutationObserver——后续带确认页 / 二次确认直接替换 card.innerHTML 时也能自动跟上，
      //   不必在每个入口各加一行。
      try { if (env.localize) env.localize(overlay, true); } catch (e) {}
      // ③ 保底出口（默认隐藏，渲染成功后才撤）
      fb = buildFallbackExit(overlay, opts.fallbackLabel);
      // ④ 挂 DOM（见上面 host() 的注释：优先 documentElement）
      native.put(host(), overlay);
      // ⑤ 看门狗
      watchdog(overlay, opts.onFail);
      return { overlay: overlay, fb: fb };
    } catch (e) {
      // 装配失败：绝不留黑屏 —— 退化为"只有保底出口"的极简浮层
      try {
        if (overlay) {
          if (!overlay.parentNode) {
            const fb2 = buildFallbackExit(overlay, opts.fallbackLabel);
            revealFallback(fb2);
            native.put(host(), overlay);
            fb = fb2;
          } else if (fb) {
            revealFallback(fb);
          } else {
            native.rm(overlay);
          }
        }
      } catch (e2) {}
      return overlay ? { overlay: overlay, fb: fb, degraded: true } : null;
    }
  }

  // 主内容渲染成功后撤掉保底条
  function finish(fb) {
    try { if (fb && fb.parentNode) fb.parentNode.removeChild(fb); } catch (e) {}
  }

  // 把整块 UI 的文字强制成白色（页面常用全局 color 规则盖进来）
  function forceWhiteText(root, keepTitleGradient) {
    if (!root) return;
    try {
      const items = root.querySelectorAll('*');
      for (let i = 0; i < items.length; i++) {
        const el = items[i];
        if (el.nodeType !== 1) continue;
        if (keepTitleGradient && el.classList && el.classList.contains('sf-title')) {
          el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
          continue;
        }
        el.style.setProperty('color', '#fff', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#fff', 'important');
      }
      root.style.setProperty('color', '#fff', 'important');
    } catch (e) {}
  }

  // 带动画的关闭助手：加 .sf-closing 触发 CSS 退场动画，动画结束（或兜底超时）后移除
  function close(el) {
    if (!el) return;
    if (!el.parentNode) { try { el.remove(); } catch (e) {} return; }
    el.classList.add('sf-closing');
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      try { el.style.pointerEvents = 'none'; } catch (e) {}
      try { el.style.display = 'none'; } catch (e) {}
      try { el.remove(); } catch (e) {}
    };
    try {
      el.addEventListener('animationend', finish, { once: true });
      el.addEventListener('transitionend', finish, { once: true });
    } catch (e) {}
    setTimeout(finish, 420); // 兜底：动画未触发时也能移除
  }

  return {
    bind: bind,
    mount: mount,
    finish: finish,
    revealFallback: revealFallback,
    forceWhiteText: forceWhiteText,
    close: close,
    host: host,
    dispatcherInstalled: function () { return dispatcherInstalled; }
  };
}
