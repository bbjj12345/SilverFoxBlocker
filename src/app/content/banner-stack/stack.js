/*
 * src/app/content/banner-stack/stack.js —— 页面顶部横幅的堆叠容器（**共用小件**）
 *
 * 它是「一个会跟随顶部横幅下移、按固定顺序插入子项、自己被移除后停止跟随」的容器。
 * 三类消费者共用它，所以它单独成模块（不是谁的子目录）：
 *   · intel-banner      —— 第三方情报 / 本地名单的威胁结论
 *   · cloud-update      —— 云端名单已更新、建议重判的**待办**提示
 * 三者是并列功能，不是父子：删掉其中任何一个，另外两个一行都不用改，
 * 因为它们只依赖本模块的四个出口（ensure / position / insertSorted / ORDER）。
 *
 * 端口（零 import）：
 *   doc             document
 *   fontMode()      当前字体模式（'smiley' 时容器要带 sf-font-smiley）
 *   MO              MutationObserver 构造函数
 *   every(fn, ms)   setInterval（返回句柄）
 *   stop(h)         clearInterval
 */
export function createBannerStack(env) {
  const doc = env.doc;
  const fontMode = env.fontMode;
  const MO = env.MO;
  const every = env.every;
  const stop = env.stop;

  const STACK_ID = 'sfIntelStack';

  /**
   * 横幅显示顺序（数值小的在上）。
   *
   * 五份本地名单的判断是**并行**发出的，谁先回包谁先插入容器 —— 不排序的话，
   * 用户刷新几次就会看到「TIF 有时在 OpenPhish 上面、有时在下面」。这里给每条横幅
   * 盖一个固定 rank，插入时按 rank 归位，保证永远是：
   *   VT → URLhaus → NetAPI → GSB → OpenPhish → PhishDestroy → TIF → uBlock → Dandelion。
   * cloudUpdated = 0：它是**待用户操作**的提示，排最上面（先决定要不要重判，
   *   再谈页面上已有的情报结论）。
   */
  const ORDER = { cloudUpdated: 0, intel: 1, openphish: 10, phishdestroy: 20, hagezi: 30, badware: 40, dsam: 50 };

  /**
   * 把容器挪到「顶部横幅之下」。
   *
   * ★ CSS 里 `.sf-intel-stack { top: 8px !important }`，所以这里必须用
   *   setProperty(..., 'important') —— 不带 important 的内联样式优先级比不过，
   *   「让位给顶部横幅」会从来没生效过：危险横幅一出现，情报横幅就压在它上面。
   */
  function position(stack) {
    if (!stack) return;
    let top = 8;
    let topBar = null;
    try { topBar = doc.querySelector('.sf-banner') || doc.querySelector('.sf-hint'); } catch (e) {}
    if (topBar) { try { top = topBar.getBoundingClientRect().bottom + 8; } catch (e) {} }
    try { stack.style.setProperty('top', top + 'px', 'important'); } catch (e) { stack.style.top = top + 'px'; }
  }

  /**
   * 拿到（必要时建出）容器。
   *
   * 跟随策略：栈还在就一直跟（每 1s 重新对齐）；栈被移除时自己停表。
   * 原来只跟随 6 秒就撒手，可危险横幅往往在分析结束、用户点下载之后才出现 ——
   * 那时情报横幅已经不再让位，直接压在红色横幅上。
   */
  function ensure() {
    let stack = doc.getElementById(STACK_ID);
    if (stack) {
      // 兼容「标记上线前就已建好」的容器（扩展热重载后旧 DOM 还在）
      try { if (stack.getAttribute('data-sf-ui') !== '1') stack.setAttribute('data-sf-ui', '1'); } catch (e) {}
      return stack;
    }
    stack = doc.createElement('div');
    stack.id = STACK_ID;
    stack.className = 'sf-intel-stack' + (fontMode() === 'smiley' ? ' sf-font-smiley' : '');
    // 打上扩展 UI 标记，供 isSfUiElement / neutralize / globalClickGuard 识别，
    // 避免危险页把横幅里的按钮当下载入口灰化并拦成「下载已被拦截」弹窗。
    try { stack.setAttribute('data-sf-ui', '1'); } catch (e) {}
    const root = doc.body || doc.documentElement;
    if (!root) return null;
    root.appendChild(stack);
    position(stack);
    try {
      const mo = new MO(function () { position(stack); });
      mo.observe(doc.body, { childList: true });
      const rechk = every(function () {
        try { if (!stack.isConnected) { stop(rechk); mo.disconnect(); return; } } catch (e) { stop(rechk); return; }
        position(stack);
      }, 1000);
    } catch (e) {}
    return stack;
  }

  /**
   * 按 rank 插入（同 rank 追加到尾）。
   * 每条横幅也独立打 data-sf-ui 与 data-sf-order —— 万一将来有代码把横幅搬去别处
   * 或单独克隆，isSfUiElement 依然认得出是扩展 UI。
   */
  function insertSorted(stack, banner, rank) {
    if (!stack || !banner) return;
    const r = (typeof rank === 'number') ? rank : 100;
    try { banner.setAttribute('data-sf-order', String(r)); } catch (e) {}
    try { banner.setAttribute('data-sf-ui', '1'); } catch (e) {}
    const kids = stack.children;
    for (let i = 0; i < kids.length; i++) {
      const o = parseInt(kids[i].getAttribute('data-sf-order'), 10);
      if (!isNaN(o) && o > r) { stack.insertBefore(banner, kids[i]); return; }
    }
    stack.appendChild(banner);
  }

  /**
   * 容器空了就回收；否则留着一个空壳，下次 position() 仍会去挪它。
   * 三条横幅的关闭逻辑共用这一句（原来各自抄了一遍）。
   */
  function dropIfEmpty(stack) {
    try {
      if (stack && stack.children.length === 0) stack.remove();
    } catch (e) {}
  }

  /**
   * 清空容器与去重键（5.31：切语言重画用）。
   * 容器本身保留 —— 留着它才能让重画后的 position() 沿用原来的位置，不会闪一下再归位。
   * 去重键存在容器节点上（_sfKeys），必须一起清，否则「同一语言下的同一条」会挡住重画，
   * 于是界面上看到的还是上一种语言的文案。
   */
  function clear() {
    const stack = doc.getElementById(STACK_ID);
    if (!stack) return null;
    try { stack.innerHTML = ''; } catch (e) {}
    try { stack._sfKeys = null; } catch (e) {}
    return stack;
  }

  return {
    STACK_ID: STACK_ID,
    ORDER: ORDER,
    ensure: ensure,
    position: position,
    insertSorted: insertSorted,
    dropIfEmpty: dropIfEmpty,
    clear: clear
  };
}
