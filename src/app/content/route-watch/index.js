/*
 * src/app/content/route-watch/index.js —— SPA 换路由的「发现」与「等 DOM 稳定」
 *
 * 本模块只回答两个问题：**路由变了吗**、**新路由的 DOM 稳定了吗**。
 *   「变完之后要重置哪些状态、怎么重跑」是编排层的事（onSettled 由调用方注入），
 *   因为那要碰 12 个主流程标志位 —— 搬进来只会把装配层和实现层搅在一起。
 *
 * 为什么用「轮询 + popstate」而不是包 history.pushState：
 *   内容脚本运行在隔离世界（isolated world），在这里改写 history.pushState 只影响隔离世界，
 *   改不到页面世界的同名方法 —— 页面自己调 pushState 时我们的包装根本不会执行。
 *   要真正拦住只能用 chrome.scripting 注入 MAIN world 脚本，成本和风险都高得多；
 *   而 URL 轮询只做字符串比较，700ms 一次几乎无开销。
 *   后台侧另有 webNavigation.onHistoryStateUpdated 立即 armAnalysis（零延迟起闸），
 *   所以这里的 ~1s 延迟只影响「多久出结论」，不影响「判定前下载已被拦住」。
 *
 * 为什么不是「换路由后 400ms 就判」而是「等 DOM 静默 220ms，上限 900ms」：
 *   React/Vue 换路由是异步渲染，400ms 时常常只渲染了一半 —— 链接数、下载入口数、
 *   iframe 数都还在变，于是同一个 URL 两次访问拿到不同分数（实测 Evernote /download：
 *   站内点进 61 分、直接访问 36 分）。等 DOM 静默能显著降低这种「取决于时机的判定」。
 *   安全性不受影响：后台闸门在 URL 变化瞬间就已 arm，这段时间里的下载依然被拦。
 */

function stripHash(u) {
  const s = String(u);
  const i = s.indexOf('#');
  return i === -1 ? s : s.slice(0, i);
}

export function createRouteWatch(env) {
  const loc = env.loc;
  const win = env.win;
  const doc = env.doc;
  const MutationObserverImpl = env.MutationObserver;
  const after = env.setTimeout;
  const stopTimer = env.clearTimeout;
  const every = env.setInterval;

  const quietMs = env.quietMs || 220;
  const hardMs = env.hardMs || 900;
  const pollMs = env.pollMs || 700;

  let lastUrl = (loc && loc.href) ? loc.href : '';
  let cancelSettle = null;
  let hooked = false;

  function schedule() {
    if (cancelSettle) { try { cancelSettle(); } catch (e) {} cancelSettle = null; }
    let done = false, quiet = null, hard = null, mo = null;
    const fire = function () {
      if (done) return;
      done = true;
      cancelSettle = null;
      if (quiet) stopTimer(quiet);
      if (hard) stopTimer(hard);
      try { if (mo) mo.disconnect(); } catch (e) {}
      env.onSettled();
    };
    const bump = function () {
      if (done) return;
      if (quiet) stopTimer(quiet);
      quiet = after(fire, quietMs);
    };
    hard = after(fire, hardMs);
    bump();
    try {
      mo = new MutationObserverImpl(bump);
      mo.observe(doc.documentElement || doc, { childList: true, subtree: true });
    } catch (e) {}
    cancelSettle = function () {
      done = true;
      if (quiet) stopTimer(quiet);
      if (hard) stopTimer(hard);
      try { if (mo) mo.disconnect(); } catch (e) {}
    };
  }

  /** 比较当前 URL 与上次记录的 URL。变了就先拍框架快照（同步，必须赶在重渲染之前），
   *  再等 DOM 稳定后回调 onSettled。 */
  function check() {
    try {
      const now = (loc && loc.href) ? loc.href : '';
      if (!now || now === lastUrl) return false;
      const prev = lastUrl;
      lastUrl = now;
      // 纯锚点变化（同文档内 #section 跳转）不重判：页内下载入口没变
      if (stripHash(prev) === stripHash(now)) return false;
      // ★ 先给「上一路由的框架」拍快照 —— 必须赶在框架重渲染/替换之前（同步执行）
      try { env.snapshotFrames(); } catch (e) {}
      schedule();
      return true;
    } catch (e) { return false; }
  }

  function install() {
    if (hooked) return;
    hooked = true;
    // popstate / hashchange 是 DOM 事件，隔离世界能收到（pushState 不行，见上方说明）
    try { win.addEventListener('popstate', check, true); } catch (e) {}
    try { win.addEventListener('hashchange', check, true); } catch (e) {}
    try {
      every(function () {
        if (doc.hidden) return;   // 后台标签页不检测，省电
        check();
      }, pollMs);
    } catch (e) {}
  }

  return {
    check: check,
    install: install,
    cancel: function () { if (cancelSettle) { try { cancelSettle(); } catch (e) {} cancelSettle = null; } },
    lastUrl: function () { return lastUrl; },
    _pending: function () { return !!cancelSettle; }
  };
}
