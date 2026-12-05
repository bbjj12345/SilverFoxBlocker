/*
 * src/platform/collect/frames.js —— 「上一路由残留的嵌入框架」识别（SPA 一致性）
 *
 * 为什么需要它：SPA 换路由不换文档 → 首页注入的第三方 iframe（同意管理 / 视频 / 客服）
 *   可能仍留在 DOM 里。它对新路由毫无证据价值，却会被 detRedirectIframe 当成
 *   「跨域 iframe 嵌套」记 25 分并参与组合升级，结果同一个 URL 因「从哪条路径进来」得到不同分数。
 *
 * 做法两步（避免把新路由刚挂载的框架误判成残留）：
 *   ① 上一轮判定结束时 remember()：记下当时的框架元素与 src；
 *   ② 换路由的瞬间 snapshot()：只把「记过 且 src 没变」的框架标为残留。
 *   新路由自己挂载的新元素、或 src 被改写的旧元素，都不在标记之列 → 照常计入证据。
 *
 * ★ 为什么对外给的是 Set 而不是 isStale(el) 判断函数：
 *   采集层（core / metrics）需要「哪些框架是残留」这个**事实**，不需要「怎么判」这个**逻辑**。
 *   给函数就是回调式耦合（两个采集功能必须具备同一套调用约定），给集合就是纯数据 ——
 *   删掉本文件，core 只是拿不到集合（全部按非残留处理），一行不用改。
 *
 * ★ 为什么用 Map 而不是原来的 WeakMap：WeakMap 不可遍历，无法在读取时做「实时复核」。
 *   现在 staleEls() 每次调用先 prune：元素已脱离文档、或 src 已被改写 → 当场剔除。
 *   语义与原来「读取时实时比 src」完全一致，且顺带解决了 Map 的持有泄漏
 *   （原 WeakMap 靠 GC 回收，这里靠 isConnected + src 复核）。
 */
export function createFrameTracker(doc) {
  let prevSrc = new WeakMap();          // 上一轮判定时见过的框架 → src
  const stale = new Map();              // 已确认属于上一路由的框架 → src

  function srcOf(f) {
    try { return f.getAttribute('src') || f.getAttribute('data-src') || ''; } catch (e) { return ''; }
  }

  // 判定结束时记住当前框架集合，作为「下一路由的上一路由基线」
  function remember() {
    const m = new WeakMap();
    try {
      doc.querySelectorAll('iframe,frame,object,embed').forEach(function (f) {
        if (f && f.nodeType === 1) m.set(f, srcOf(f));
      });
    } catch (e) {}
    prevSrc = m;
  }

  // 换路由瞬间：把「上一轮见过、且此刻 src 未变、且仍挂在文档里」的框架标为残留
  function snapshot() {
    try {
      doc.querySelectorAll('iframe,frame,object,embed').forEach(function (f) {
        if (!f || f.nodeType !== 1 || stale.has(f)) return;
        if (!prevSrc.has(f)) return;                  // 本路由新挂载的框架 → 不算残留
        const src = srcOf(f);
        if (prevSrc.get(f) !== src) return;           // src 换过 → 属于新路由
        stale.set(f, src);
      });
    } catch (e) {}
  }

  /**
   * 当前仍算「上一路由残留」的框架集合（Map<Element, src>，用 has() 判断）。
   * 每次调用都先复核一遍：脱离文档 / src 被改写 → 该框架已是本路由内容，重新计入。
   */
  function staleEls() {
    for (const [el, src] of stale) {
      if (!el.isConnected || srcOf(el) !== src) stale.delete(el);
    }
    return stale;
  }

  return { remember, snapshot, staleEls };
}
