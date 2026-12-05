/*
 * src/app/content/notices/toast.js —— 页面右下角的一次性轻提示
 *
 * 三件事：① 1.5 秒去抖（判危瞬间常连着两三条，不刷屏）；
 *   ② 复用同一个节点（反复 new 会让页面里堆几十个 div）；
 *   ③ 2.6 秒后隐藏但**不删**（下次复用，省一次建节点）。
 *
 * force 参数是 2026-11-29 加的：「已识别分发域名」这类自动学习的提示必须能穿透去抖 ——
 *   实测判危瞬间往往先弹过别的提示，紧跟的那条被去抖吞掉，表现就是「学是学到了，页面上什么都没看到」。
 *
 * ★ 2026-12-04：挂载点从 <body> 改成 <html>，并且**每次显示都把节点挪到末尾**。
 *   原因：告警浮层 .sf-overlay 挂在 <html> 上（5.30 的改动，避开页面给 body 加 opacity/filter），
 *   它的 z-index 与 toast 同为 2147483647。同层级元素由**文档顺序**决定绘制次序 —— toast 在 body 里、
 *   浮层是 html 的后一个子节点，于是浮层整块盖住 toast（74% 黑底 + blur 9px）。
 *   判危页上「已识别隐藏分发域名」这条恰好发生在浮层之后，用户只看到一个模糊黑框一闪。
 *   挪到 html 末尾后，同等 z-index 下 toast 后绘制，稳定浮在浮层之上。
 *   为什么不调高 z-index：2147483647 已是上限，没有更高的可用值。
 *
 * 文案是运行时拼出来的整句（"已加入黑名单：a、b"），词典查不到，
 * 所以交给内容脚本词典的「整串 + 规则 + 片段」三层解析（translate 端口）。
 */

export function createToast(env) {
  const doc = env.doc;
  const after = env.setTimeout;
  const stop = env.clearTimeout;
  const now = env.now;
  const translate = env.translate || null;

  const debounceMs = env.debounceMs || 1500;
  const holdMs = env.holdMs || 2600;

  let el = null;
  let timer = null;
  let lastAt = 0;

  /* 与告警浮层同一个挂载点（<html>）：只有同一父节点下，文档顺序才决定绘制次序。
     取不到 documentElement 时退回 body（与旧行为一致）。 */
  function host() {
    return doc.documentElement || doc.body || null;
  }

  /** @returns {boolean} 是否真的显示（被去抖吞掉时返回 false） */
  function show(msg, force) {
    const t = now();
    if (!force && t - lastAt < debounceMs) return false;   // 去抖：1.5s 内不重复弹
    lastAt = t;
    const h = host();
    if (!h) return false;
    if (!el) {
      el = doc.createElement('div');
      el.className = 'sf-toast';
    }
    /* ★ 每次显示都把节点挪到 host 末尾（appendChild 作用于已有节点 = 移动）。
       浮层可能「后挂」：判危浮层会随重判原地重绘、被页面摘掉后还会补挂回来。
       只在创建时挂一次，迟早会被后挂的浮层盖住 —— 这就是本 bug 的成因。 */
    // 旧实现（挂 body、只在创建时挂一次）：
    //   if (!el || !doc.body || !doc.body.contains(el)) {
    //     el = doc.createElement('div');
    //     el.className = 'sf-toast';
    //     (doc.body || doc.documentElement).appendChild(el);
    //   }
    if (el.parentNode !== h || h.lastElementChild !== el) h.appendChild(el);
    el.textContent = translate ? translate(msg) : msg;
    el.style.setProperty('color', '#ffd9d9', 'important');
    el.style.display = 'block';
    if (timer) stop(timer);
    timer = after(function () { if (el) el.style.display = 'none'; }, holdMs);
    return true;
  }

  function hide() {
    if (timer) { stop(timer); timer = null; }
    if (el) { try { el.style.display = 'none'; } catch (e) {} }
  }

  return { show: show, hide: hide };
}
