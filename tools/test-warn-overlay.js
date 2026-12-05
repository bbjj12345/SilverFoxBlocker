#!/usr/bin/env node
/**
 * tools/test-warn-overlay.js —— 页面内告警 UI 的行为测试（5.30 外移后新增）
 *
 * 跑法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-warn-overlay.js
 *
 * 为什么必须行为级：这一层 900 行的价值**不在文案**，在「一定弹得出来、一定点得动」。
 * 搬迁前它散在 content.js 里，只能靠人肉复验；搬到 src/app/content/warn-overlay/ 之后
 * 可以用 jsdom 真建 DOM、真点按钮。这里盯住四条：
 *   1. 挂载点是 <html>（不是 <body>）—— 页面给 body 加 opacity/filter 时浮层不能被一起吃掉；
 *   2. 主卡渲染成功 ⇒ 保底条撤掉；渲染抛错 ⇒ 卡片降级但保底条亮出（绝不空屏）；
 *   3. 动作表：离开 / 继续 → 二次确认 → 返回主卡 / 仍然继续 → 记 acknowledged + 关浮层 + 出横幅；
 *   4. 浮层被页面从文档里摘掉后，只要没被用户关掉就补挂回来（最多 3 次）。
 */
'use strict';

const path = require('path');
const UI = require('./lib/ui-esm.js');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('SKIP：未安装 jsdom（本地可用 NODE_PATH=/tmp/jsd/node_modules 跑）');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

const dom = new JSDOM('<!doctype html><html><body><div id="page">page</div></body></html>', {
  url: 'https://evil.test/', runScripts: 'outside-only', pretendToBeVisual: true
});
const win = dom.window;
const doc = win.document;

const NS = UI.loadIntoWindow(win, 'src/app/content/warn-overlay/index.js');

/* NATIVE 的最小实现：与 src/content/main.js 里的快照同语义（按宿主类型选原型方法） */
const native = {
  byId: (id) => doc.getElementById(id),
  mk: (tag) => doc.createElement(tag),
  put: (parent, el) => (parent && el ? parent.appendChild(el) : null),
  rm: (el) => { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {} },
  attr: (el, name) => (el && el.getAttribute ? el.getAttribute(name) : null),
  /* 必须用**原型方法**：模块里是按 `native.setAttribute.call(el, ...)` 调用的（生产侧
     也是 Element.prototype.setAttribute 的快照）。写成箭头函数会让 this 变成 undefined，
     data-sf-* 属性全部写错 —— 上一版就是这么假绿的。 */
  setAttribute: win.Element.prototype.setAttribute,
  qs: (root, sel) => (root && root.querySelector ? root.querySelector(sel) : null),
  qsAll: (root, sel) => (root && root.querySelectorAll ? root.querySelectorAll(sel) : []),
  on: (el, type, fn, opts) => el.addEventListener(type, fn, opts)
};

/* 渲染层的替身：真实实现在 src/ui/components/*，这里只要「有 #sf-blocklist 的卡片」，
   用于验证 showDanger 的原地重绘判据与按钮 data-sf-act 的接线。 */
const ui = {
  warningHtml: (o) => '<h2 class="sf-title">检测到高风险站点</h2>' +
    '<p class="sf-sub">' + o.host + ' / ' + o.score + '</p>' +
    '<ul class="sf-reasons">' + (o.reasons || []).map((r) => '<li>' + (r && r.label) + '</li>').join('') + '</ul>' +
    '<button class="sf-btn sf-btn-blocklist" id="sf-blocklist" data-sf-act="add-blacklist" type="button">加入黑名单</button>' +
    '<button class="sf-btn sf-btn-leave" id="sf-leave" data-sf-act="leave" type="button">离开此网站</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-continue" data-sf-act="continue" type="button">继续访问</button>',
  continueHtml: (o) => '<h2 class="sf-title">二次确认</h2><p class="sf-sub">' + o.host + '</p>' +
    '<button class="sf-btn" id="sf-cc-back" data-sf-act="cc-back" type="button">返回</button>' +
    '<button class="sf-btn" id="sf-cc-go" data-sf-act="cc-go" type="button">仍然继续</button>',
  bannerHtml: (o) => '<div class="sf-btext">已禁用 <b id="sf-bcount">' + o.count + '</b> 个入口</div>' +
    '<button id="sf-release" data-sf-act="release" type="button">完全放行</button>' +
    '<button id="sf-bclose" data-sf-act="bclose" type="button">✕</button>',
  releaseConfirmHtml: () => '<div class="sf-btext">确认放行？</div>' +
    '<button id="sf-release-confirm" data-sf-act="release-confirm" type="button">确认放行</button>' +
    '<button id="sf-release-cancel" data-sf-act="release-cancel" type="button">再想想</button>',
  warnHintHtml: (o) => '<span>可疑站点 ' + o.host + ' / ' + o.score + '</span>' +
    '<button id="sf-hclose" data-sf-act="hclose" type="button">✕</button>'
};

function makeOverlay(over) {
  over = over || {};
  const calls = [];
  let acked = false;
  const api = NS.createWarnOverlay({
    doc: doc,
    win: win,
    native: native,
    ui: over.ui === undefined ? ui : over.ui,
    MutationObserver: win.MutationObserver,
    hostname: () => 'evil.test',
    fontMode: () => over.fontMode || 'system',
    t: (zh) => zh,
    toast: (m) => calls.push(['toast', m]),
    localize: () => {},
    acknowledged: () => acked,
    markAcknowledged: () => { acked = true; calls.push(['ack']); },
    onContinue: (result) => { calls.push(['continue']); api.showBanner(result); },
    countBlocked: () => 3,
    syncBlacklistButton: (card) => calls.push(['syncBlacklist']),
    actionsFor: () => ({
      leave: () => calls.push(['leave']),
      'add-blacklist': () => calls.push(['addBlacklist']),
      'open-correct': () => calls.push(['openCorrect']),
      __escape: () => calls.push(['leave'])
    }),
    bannerActions: () => ({
      release: () => { calls.push(['requestRelease']); api.showReleaseConfirm(); },
      bclose: () => { const b = native.byId('sf-banner'); if (b) api.close(b); },
      'release-confirm': () => calls.push(['doRelease']),
      'release-cancel': () => api.rerenderBanner({})
    })
  });
  return { api: api, calls: calls, isAcked: () => acked };
}

function click(el) { el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true })); }
/* 段与段之间必须清干净：close() 是「加动画类 + 420ms 兜底移除」，jsdom 里没有 animationend，
   残留节点会让下一段的 showDanger 走「原地重绘」分支（这张卡没有 #sf-blocklist → 不重绘），
   于是断言会莫名其妙地找不到按钮。 */
function resetDom() {
  ['sf-overlay', 'sf-banner', 'sf-hint'].forEach(function (id) {
    const el = doc.getElementById(id);
    if (el) el.remove();
  });
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async function () {
  /* ---------------------------------------------------------- 1. 挂载点与基本结构 */
  {
    resetDom();
    const o = makeOverlay();
    doc.body.style.opacity = '0.2';                 // 页面常见的淡入写法
    const okShow = o.api.showDanger({ score: 88, threshold: 70, reasons: [{ label: 'R1' }] });
    const ov = doc.getElementById('sf-overlay');
    t('[1] showDanger 返回 true 且浮层已挂', okShow === true && !!ov);
    t('[1] 浮层挂在 <html> 下（body 的 opacity 吃不掉它）', ov && ov.parentNode === doc.documentElement,
      ov && ov.parentNode && ov.parentNode.tagName);
    t('[1] 卡片已渲染进浮层', !!ov && /检测到高风险站点/.test(ov.textContent));
    t('[1] 主卡渲染成功后保底条被撤掉', !!ov && !ov.querySelector('[data-sf-fallback]'));
    t('[1] 主卡按钮状态同步被调用（黑名单）', o.calls.some((c) => c[0] === 'syncBlacklist'));
    t('[1] 重复调用不新建第二个浮层', (function () {
      o.api.showDanger({ score: 90, reasons: [] });
      return doc.querySelectorAll('#sf-overlay').length === 1;
    })());
    t('[1] 重复调用会把新分数原地写回卡片', /90/.test(doc.getElementById('sf-overlay').textContent));
    doc.body.style.opacity = '';
    o.api.close(ov);
  }

  /* ---------------------------------------------------------- 2. 渲染失败 → 保底条 */
  {
    resetDom();
    const brokenUi = Object.assign({}, ui, { warningHtml: () => { throw new Error('boom'); } });
    const o = makeOverlay({ ui: brokenUi });
    const okShow = o.api.showDanger({ score: 70, reasons: [] });
    const ov = doc.getElementById('sf-overlay');
    const fb = ov && ov.querySelector('[data-sf-fallback]');
    t('[2] 渲染抛错仍然留下浮层', okShow === true && !!ov);
    t('[2] 渲染抛错时卡片降级为最小内容（不留纯遮罩）', !!ov && /SF/.test(ov.textContent));
    /* 保底条本身：mount 后默认隐藏、渲染成功才撤。这里直接测装配原语 ——
       因为 renderWarning 内部会把抛错吃掉并降级成最小卡片，走不到「亮保底条」那一步。 */
    const m = o.api.mount({ id: 'sf-probe', fallbackLabel: '离开此网站', actions: { leave: function () {} } });
    const probeFb = m && m.overlay && m.overlay.querySelector('[data-sf-fallback]');
    t('[2] mount 阶段一定先插保底出口（隐藏）', !!probeFb && probeFb.style.display === 'none');
    t('[2] 保底出口带 data-sf-act=leave（不依赖 innerHTML 也能点）',
      !!probeFb && probeFb.querySelector('[data-sf-act="leave"]') !== null);
    o.api.finish(probeFb);
    t('[2] finish 之后保底出口撤掉', !m.overlay.querySelector('[data-sf-fallback]'));
    o.api.close(m.overlay);
    o.api.close(ov);
  }

  /* ---------------------------------------------------------- 3. 动作表 */
  {
    resetDom();
    const o = makeOverlay();
    o.api.showDanger({ score: 88, reasons: [{ label: 'R1' }] });
    click(doc.getElementById('sf-leave'));
    t('[3] 点「离开此网站」→ 编排层的 leave 被调用', o.calls.some((c) => c[0] === 'leave'));

    click(doc.getElementById('sf-continue'));
    t('[3] 点「继续访问」→ 切到二次确认视图', /二次确认/.test(doc.getElementById('sf-overlay').textContent));
    click(doc.getElementById('sf-cc-back'));
    t('[3] 点「返回」→ 回到主卡（按钮表也还原）',
      !!doc.getElementById('sf-blocklist') && !!doc.getElementById('sf-continue'));
    t('[3] 回到主卡后「继续访问」仍可用（不是死按钮）', (function () {
      click(doc.getElementById('sf-continue'));
      return /二次确认/.test(doc.getElementById('sf-overlay').textContent);
    })());
    click(doc.getElementById('sf-cc-go'));
    t('[3] 点「仍然继续」→ 记 acknowledged', o.isAcked());
    await wait(460);   // close() 是「加退场类 + 420ms 兜底移除」
    t('[3] 点「仍然继续」→ 关掉浮层并出横幅',
      !doc.getElementById('sf-overlay') && !!doc.getElementById('sf-banner'));
    t('[3] 横幅上显示被禁用的入口数', /3/.test(doc.getElementById('sf-bcount').textContent));

    click(doc.getElementById('sf-release'));
    t('[3] 点「完全放行」→ 换放行确认视图', !!doc.getElementById('sf-release-confirm'));
    click(doc.getElementById('sf-release-cancel'));
    t('[3] 点「再想想」→ 回到横幅常态', !!doc.getElementById('sf-release'));
    click(doc.getElementById('sf-bclose'));
    await wait(460);
    t('[3] 点 ✕ → 横幅移除', !doc.getElementById('sf-banner'));

    // acknowledged 之后不应再弹
    t('[3] 已确认继续 → 不再弹判危浮层', o.api.showDanger({ score: 95 }) === false);
  }

  /* ---------------------------------------------------------- 4. 被页面摘掉后补挂 */
  {
    resetDom();
    const o = makeOverlay();
    o.api.showDanger({ score: 88, reasons: [] });
    const ov = doc.getElementById('sf-overlay');
    // 模拟「页面整体重建 DOM」：把浮层从文档里摘掉
    ov.parentNode.removeChild(ov);
    await wait(20);
    t('[4] 浮层被摘掉后会自动补挂回 <html>',
      !!doc.getElementById('sf-overlay') && doc.getElementById('sf-overlay').parentNode === doc.documentElement);
    // 用户点了「离开」→ 不再补挂
    o.api.teardownKeepAlive();
    o.api.close(doc.getElementById('sf-overlay'));
    await wait(460);
    t('[4] 主动关闭后不再补挂', !doc.getElementById('sf-overlay'));
  }

  /* ---------------------------------------------------------- 5. 温和提示 / 横幅独立 */
  {
    resetDom();
    const o = makeOverlay();
    o.api.showWarnHint({ score: 55 });
    const hint = doc.getElementById('sf-hint');
    t('[5] 温和提示挂在 <html> 下且内容正确',
      !!hint && hint.parentNode === doc.documentElement && /55/.test(hint.textContent));
    click(doc.getElementById('sf-hclose'));
    await wait(460);
    t('[5] 点 ✕ 关闭提示', !doc.getElementById('sf-hint'));
    t('[5] 提示与横幅互不复用同一节点', !doc.getElementById('sf-banner'));
  }

  /* ------------------------------------------------- 6. toast 必须浮在告警浮层之上 */
  /* 回归（2026-12-04）：判危页上「已识别隐藏分发域名」的 toast 被浮层整块盖住，
     用户只看到一个模糊黑框一闪。根因是挂载点不同（toast 在 body、浮层在 html）且
     z-index 同为 2147483647 —— 同层级由文档顺序决定绘制，body 在前、浮层在后，于是浮层在上。
     这里用 DOM 顺序当绘制顺序的代理：toast 必须是 <html> 的最后一个子节点。 */
  {
    resetDom();
    const T = UI.loadIntoWindow(win, 'src/app/content/notices/toast.js').createToast({
      doc: doc,
      setTimeout: (fn) => win.setTimeout(fn, 0),
      clearTimeout: (id) => win.clearTimeout(id),
      now: () => Date.now(),
      translate: (m) => m,
      holdMs: 100
    });
    t('[6] toast 挂在 <html> 下（与浮层同一父节点）', (() => {
      T.show('已识别隐藏分发域名：cdn.evil.test', true);
      const el = doc.querySelector('.sf-toast');
      return !!el && el.parentNode === doc.documentElement;
    })());

    /* 真正的 bug 形态：toast 先弹过一条（节点已存在），浮层随后挂上 —— 再弹的那条不能又被盖住 */
    const ov = doc.createElement('div');
    ov.className = 'sf-overlay';
    ov.id = 'sf-overlay';
    doc.documentElement.appendChild(ov);
    t('[6] 浮层后挂时，再次 toast 会挪到末尾（不被浮层盖住）', (() => {
      T.show('已识别隐藏分发域名：cdn2.evil.test', true);
      const el = doc.querySelector('.sf-toast');
      /* 绘制次序按文档顺序：toast 必须是 <html> 的最后一个子节点，且排在浮层之后。 */
      const idx = (n) => Array.prototype.indexOf.call(doc.documentElement.children, n);
      return !!el && doc.documentElement.lastElementChild === el && idx(el) > idx(ov);
    })());

    t('[6] 连续两次 show 只复用同一个节点', (() => {
      const all = doc.querySelectorAll('.sf-toast');
      return all.length === 1;
    })());

    /* 样式兜底：toast 的 z-index 必须是上限值，别在后来的改动里被压低 */
    const css = require('fs').readFileSync(path.join(ROOT, 'content', 'content.css'), 'utf8');
    t('[6] .sf-toast 的 z-index 与 .sf-overlay 同为 2147483647', (() => {
      const pick = (cls) => {
        const m = new RegExp('\\.' + cls + '\\s*\\{[^}]*z-index:\\s*(\\d+)', 'i').exec(css);
        return m ? m[1] : '';
      };
      return pick('sf-toast') === '2147483647' && pick('sf-overlay') === '2147483647';
    })());
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.log('异常：' + (e && e.stack || e));
  process.exit(1);
});
