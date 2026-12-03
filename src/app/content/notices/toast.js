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

  /** @returns {boolean} 是否真的显示（被去抖吞掉时返回 false） */
  function show(msg, force) {
    const t = now();
    if (!force && t - lastAt < debounceMs) return false;   // 去抖：1.5s 内不重复弹
    lastAt = t;
    if (!el || !doc.body || !doc.body.contains(el)) {
      el = doc.createElement('div');
      el.className = 'sf-toast';
      (doc.body || doc.documentElement).appendChild(el);
    }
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
