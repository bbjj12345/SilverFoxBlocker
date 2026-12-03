/*
 * src/app/content/dl-entry/guard.js —— 把下载入口「灰化 + 断了触发能力」，以及原样还回去
 *
 * 从 content/main.js 搬出来的副作用族：neutralize / restoreEntryHandlers /
 * restoreBlockedEntries / blockHandler。
 *
 * 为什么识别（identify.js）与灰化（本文件）要分开：
 *   识别是**纯判定**，谁都可能要用（手势信标就在用）；灰化会改页面 ——
 *   改坏了就是「整页发白、点不动」，所以它必须只有一份，且账本要在这里闭合。
 *
 * 端口（零 import 除同模块的 identify）：
 *   doc / loc
 *   classifyLink(u)
 *   isUnblocked()     用户已「完全放行」→ 一切放行
 *   isDangerActive()  本页已判危 → 点击要弹「下载已被拦截」
 *   isFullLockdown()  高置信木马信号 → 所有交互型入口都算投递点
 *   isNextAllowed()   「放行下一条」的时间窗
 *   showDownloadBlocked(host, opts)  弹「下载已被拦截」（编排层提供）
 */
import { createIdentify } from './identify.js';

export function createDlEntryGuard(env) {
  const doc = env.doc;
  const loc = env.loc;
  const isUnblocked = env.isUnblocked || function () { return false; };
  const isDangerActive = env.isDangerActive || function () { return false; };
  const isNextAllowed = env.isNextAllowed || function () { return false; };
  const showDownloadBlocked = env.showDownloadBlocked || function () {};

  const id = createIdentify({
    loc: loc,
    classifyLink: env.classifyLink,
    isFullLockdown: env.isFullLockdown
  });

  const isDownloadUrl = id.isDownloadUrl;
  const isSfUiElement = id.isSfUiElement;
  const isDownloadEntry = id.isDownloadEntry;
  const findDownloadAncestor = id.findDownloadAncestor;

  /*
   * 被禁用元素的**权威账本**：放行/撤销时用这份列表直接恢复，
   * 不再依赖 querySelectorAll('[data-sf-blocked]') 重新查找 —— 查找一旦失败
   * （见 NATIVE.qsAll 的 Illegal invocation 注释），整页就会永久停在"发白且点不动"的状态。
   */
  const blockedEls = [];
  let count = 0;   // 与旧实现的 blockedCount 等价（横幅上的「已禁用 N 个入口」）

  /**
   * 大容器不灰化：整页/大区块被设成 pointer-events:none 会让页面"变白且点不动"
   * （AdGuard 知识库这类文档站的内容容器很容易命中 card/item 类名）。
   * 点击拦截由 globalClickGuard 在捕获阶段负责，**不依赖灰化**，所以跳过容器不影响防护。
   */
  function isHugeContainer(el) {
    try {
      if (!el || !el.getElementsByTagName) return false;
      return el.getElementsByTagName('*').length > 40;
    } catch (e) { return false; }
  }

  function neutralize(el) {
    if (!el || (el.dataset && el.dataset.sfBlocked) || isUnblocked()) return;
    // 扩展自建 UI（情报横幅、本地名单横幅、云端更新横幅、浮层）一律不参与灰化/禁用。
    // 危险页 fullLockdown 下 isDownloadEntry 对任何 <button> 都返回 true，横幅里的
    // 「确认（重判）」「知道了」「详情」会被当成下载入口 → disabled + data-sf-blocked，
    // 点击被 globalClickGuard 拦成「下载已被拦截」弹窗。这里先早退，从源头不碰自己的 UI。
    if (isSfUiElement(el)) return;
    if (el.tagName === 'A') {
      const href = el.getAttribute('href');
      // mailto:/tel: 等非下载外链直接跳过
      if (!href || /^(mailto:|tel:)/i.test(href)) return;
      if (/^(javascript:|#)/i.test(href)) {
        // 非导航锚点（JS 触发下载，如深狐 NOAH 的 <a href="javascript:void(0)" data-download>）：
        // 仅当它本身被识别为下载入口（下载词/类/属性）时才禁用
        if (!isDownloadEntry(el)) return;
      } else if (!isDownloadUrl(href)) {
        return;
      }
    } else {
      if (!isDownloadEntry(el) && !findDownloadAncestor(el)) return;
      if (isHugeContainer(el)) return;   // 不灰化整页级容器
    }
    el.dataset.sfBlocked = '1';
    blockedEls.push(el);                 // 记账，供后续无条件恢复
    // 激进兜底：物理层面让元素彻底失去触发能力，堵死任何绕过点击拦截的下载手法
    //   （如 onclick / addEventListener / 程序化 .click() / 事件委托）。
    // 拆掉之前先把「原始触发能力」记下来 —— 否则「仍要下载」永远重放不了。
    try {
      if (el.tagName === 'BUTTON') { el._sfWasDisabled = true; el.disabled = true; }
    } catch (e) {}
    try {
      if (typeof el.onclick === 'function') { el._sfOnclick = el.onclick; el.onclick = null; }
      if (el.getAttribute && el.removeAttribute) {
        const oc = el.getAttribute('onclick');
        if (oc) { el._sfOnclickAttr = oc; el.removeAttribute('onclick'); }
      }
    } catch (e) {}
    // 修复「仍要下载」死按钮：
    //   原实现把元素自带的 click 覆盖成 `return false` 的桩函数，且 restoreBlockedEntries()
    //   只还原 style/href/dataset、从不还原 click —— 于是「仍要下载」里的 target.click()
    //   调到的永远是那个桩，点了毫无反应（用户只能被迫去点「完全放行」）。
    //   现在保留原函数引用，并让它在「放行窗口 / 完全放行」内把调用交还回去。
    try {
      if (el.click && typeof el.click === 'function' && !el._sfClick) {
        const _wrapClick = el.click;
        el._sfClick = _wrapClick;
        el.click = function () {
          if (isUnblocked() || isNextAllowed()) {
            try { return _wrapClick.call(this); } catch (e) { return false; }
          }
          return false;
        };
      }
    } catch (e) {}
    el.addEventListener('click', blockHandler, true);
    el.addEventListener('contextmenu', blockHandler, true);
    // 注意：不再设置 pointer-events:none。一旦置 none，点击会「穿透」到父节点（事件委托），
    // 父节点并非下载入口 → 全局守卫放行 → CDN 下载照常触发（即「变暗却仍可点击」的根因）。
    // 改为保留元素可点击，由 blockHandler（捕获阶段）与 globalClickGuard 拦截点击，
    // 视觉上仍用 opacity / grayscale 表达「已禁用」。
    el.style.opacity = '0.5';
    el.style.filter = 'grayscale(0.85)';
    if (el.tagName === 'A') {
      el.dataset.sfOriginalHref = el.getAttribute('href');
      el.removeAttribute('href');
    }
    count++;
  }

  /**
   * 把单个入口恢复到「被禁用之前」的触发能力。
   * 只被「仍要下载」和整体恢复（放行/判定被推翻）调用，不用于常规放行判断。
   * 注意顺序：href 先回来，再恢复 click / onclick，最后解除 disabled —— 少一步都点不动。
   */
  function restoreEntryHandlers(el) {
    if (!el) return;
    try {
      if (el.dataset && el.dataset.sfOriginalHref) {
        try { el.setAttribute('href', el.dataset.sfOriginalHref); } catch (e) {}
      }
      if (el._sfWasDisabled) { try { el.disabled = false; } catch (e) {} }
      if (typeof el._sfOnclick === 'function' && !el.onclick) { try { el.onclick = el._sfOnclick; } catch (e) {} }
      if (el._sfOnclickAttr && el.getAttribute && !el.getAttribute('onclick')) {
        try { el.setAttribute('onclick', el._sfOnclickAttr); } catch (e) {}
      }
      // 还原原生 click（neutralize 期间被换成了「放行窗口内才转发」的包装）
      if (typeof el._sfClick === 'function') { try { el.click = el._sfClick; } catch (e) {} }
    } catch (e) {}
  }

  /**
   * 恢复所有被禁用的入口（放行 / 判定被推翻时调用）。
   * 逐元素 try/catch：单个元素恢复失败绝不影响其余元素。
   */
  function restoreBlockedEntries() {
    for (let i = blockedEls.length - 1; i >= 0; i--) {
      const el = blockedEls[i];
      try {
        if (!el || !el.dataset) continue;
        el.style.pointerEvents = '';
        el.style.opacity = '';
        el.style.filter = '';
        // 连触发能力一起还回去（disabled / click / onclick / href）。
        // 旧实现只还原样式与 href，按钮仍是 disabled、click 仍是桩 —— 「完全放行」后
        // 程序化点击依旧点不动，用户只能刷新页面。
        restoreEntryHandlers(el);
        if (el.dataset.sfOriginalHref) {
          try { el.setAttribute('href', el.dataset.sfOriginalHref); } catch (e) {}
          delete el.dataset.sfOriginalHref;
        }
        delete el.dataset.sfBlocked;
      } catch (e) {
        // 极端情况：dataset 不可写 —— 至少把可点击性还回去
        try { el.style.pointerEvents = ''; el.style.opacity = ''; el.style.filter = ''; } catch (e2) {}
      }
    }
    blockedEls.length = 0;
    count = 0;
  }

  /** 点击被禁入口：弹大弹窗，由用户选择放行/保持拦截 */
  function blockHandler(e) {
    if (isUnblocked() || !isDangerActive() || isNextAllowed()) return;
    const t = e.target;
    if (isSfUiElement(t)) return;
    const entry = (e.target && (isDownloadEntry(e.target) || findDownloadAncestor(e.target))) || e.target;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    showDownloadBlocked(loc.hostname, { target: entry });
    return false;
  }

  return {
    // 识别（转发出去，调用点不必再单独持有一份）
    isDownloadUrl: isDownloadUrl,
    elementText: id.elementText,
    isSfUiElement: isSfUiElement,
    isDownloadEntry: isDownloadEntry,
    findDownloadAncestor: findDownloadAncestor,
    getEntryDownloadUrl: id.getEntryDownloadUrl,
    SF_UI_CLASSES: id.SF_UI_CLASSES,
    DOWNLOAD_TEXT: id.DOWNLOAD_TEXT,
    DOWNLOAD_ATTRS: id.DOWNLOAD_ATTRS,
    // 灰化与恢复
    neutralize: neutralize,
    restoreEntryHandlers: restoreEntryHandlers,
    restoreBlockedEntries: restoreBlockedEntries,
    blockHandler: blockHandler,
    // 账本只读出口：探测/嗅探要遍历「已经灰掉哪些入口」，横幅要显示计数
    els: function () { return blockedEls; },
    count: function () { return count; }
  };
}
