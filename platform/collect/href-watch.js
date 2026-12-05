/*
 * src/platform/collect/href-watch.js —— 「下载链接运行时改写」观测
 *
 * ★ 2026-11-24：吸收自同类扩展的 href 变化统计。按钮 href 先是 javascript:void(0)/#，
 *   页面加载后由脚本改成真实下载地址 —— 诱导下载站的标准做法，静态 HTML 看不到投递目标。
 *
 * 成本控制：只观察 href 属性、只认「占位 → 真实地址」且文案含「下载」的改写、
 *   同一元素只计一次、上限 20（评分维度只判断 ≥2，更多次数没有额外信息价值）。
 *
 * 对外只有两个东西：install()（装一次）与 count()（读当前计数，纯数据）。
 * 采集层要的只是这个数字，不需要知道是谁在数、怎么数。
 */
const MAX_REWRITES = 20;

function isPlaceholderHref(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase().replace(/;$/, '');
  return s === '' || s === '#' || s === 'javascript:;' || s === 'javascript:void(0)';
}

export function createHrefWatch(doc, win) {
  let rewrites = 0;
  const seenEls = new Set();
  let installed = false;

  function install() {
    if (installed) return;
    installed = true;
    try {
      const MO = (win && win.MutationObserver) || null;
      if (!MO) return;
      const mo = new MO(function (records) {
        for (const r of records) {
          if (rewrites >= MAX_REWRITES) return;
          if (r.type !== 'attributes' || r.attributeName !== 'href') continue;
          const el = r.target;
          if (!el || el.nodeType !== 1 || seenEls.has(el)) continue;
          const nowHref = el.getAttribute('href') || '';
          if (isPlaceholderHref(nowHref)) continue;          // 仍是占位 → 不是改写
          if (!isPlaceholderHref(r.oldValue)) continue;      // 原值不是占位 → 不是「隐藏投递目标」
          if (!/^https?:\/\//i.test(nowHref) && nowHref.charAt(0) !== '/') continue;
          const t = String(el.innerText || el.textContent || '');
          if (!/下载|download|安装|获取/i.test(t)) continue;
          seenEls.add(el);
          rewrites++;
        }
      });
      mo.observe((doc && doc.documentElement) || doc, {
        subtree: true, attributes: true, attributeFilter: ['href'], attributeOldValue: true
      });
    } catch (e) {}
  }

  return { install, count: function () { return rewrites; } };
}
