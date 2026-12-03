/*
 * src/app/content/warn-overlay/index.js —— 页面内告警 UI（拦截浮层 / 二次确认 / 放行横幅 / 温和提示）（5.30）
 *
 * 从 src/content/main.js 原样搬出。搬的判据是 C-0（功能分离）：
 *   「页面怎么判危、判完要不要弹、按钮点下去做什么」属于编排（main.js）；
 *   「弹成什么样、怎么挂上去、怎么保证一定点得动」属于这一层。
 *   删掉本目录：main.js 只是少几次调用，判定、下载拦截、黑名单写入一行都不用改。
 *
 * 渲染结构不在这里：文案与 DOM 骨架由 src/ui/components/{overlay-warning,overlay-download,banner,hint-bar}
 *   的 render.js 生成（`env.ui`），本文件只负责装配、动作表、生命周期与降级。
 *
 * 语言：所有文案都是**生成时**按语言取的（env.t），不做 DOM 事后翻译；
 *   浮层根节点上仍会挂一次 localize 观察器，用来兜住「页面自己的文字混进节点」这类边角。
 */
import { createOverlayMount } from './mount.js';

export function createWarnOverlay(env) {
  const ui = env.ui || null;
  const mount = createOverlayMount(env);

  // 主拦截浮层当前所在的根节点（供二次确认等子视图更新动作表）
  let warningOverlay = null;
  // 页面替换 DOM 时把浮层补回来的观察器（同一时刻最多一个）
  let keepAliveObserver = null;

  function byId(id) { return env.native.byId(id); }

  /* 主卡动作表 = 编排层注入的那份 + 「继续访问」。
     「继续」必须留在这里：它要换的是一屏卡片（二次确认），属于视图切换，
     而 leave / 拉黑 / 访问官网 都要碰判定与存储，属于编排。 */
  function mainActions(card, result) {
    const base = env.actionsFor(card, result) || {};
    base.continue = function () { try { showContinue(result); } catch (e) {} };
    return base;
  }

  // 重绘主卡 + 重新上色 + 重新绑定主卡动作表（返回主卡、原地刷新分数都走这里）
  function rerenderDanger(result) {
    const root = byId('sf-overlay');
    if (!root) return false;
    const card = env.native.qs(root, '.sf-card');
    if (!card) return false;
    renderDangerCard(card, result);
    try { mount.forceWhiteText(card, true); } catch (e) {}
    mount.bind(root, mainActions(card, result));
    return true;
  }

  // 主拦截卡：结构由 src/ui/components/overlay-warning/render.js 生成，本处只负责落盘与按钮状态同步。
  // 降级：渲染包缺失时保留一张最小可用的卡片，绝不让整屏只剩遮罩（那正是历史上"黑屏死按钮"的形态）。
  function renderDangerCard(card, result) {
    if (ui) {
      try {
        card.innerHTML = ui.warningHtml({
          host: env.hostname(),
          reasons: (result && result.reasons) || [],
          score: (result && result.score) || 0,
          threshold: (result && result.threshold) || 0
        });
      } catch (e) { card.innerHTML = '<h2 class="sf-title">SF</h2>'; }
    } else {
      card.innerHTML = '<h2 class="sf-title">SF</h2>';
    }
    // 若该域名已在自定义恶意域名黑名单中，按钮直接显示「已在…」并禁用（属判定，不在渲染层）
    try { env.syncBlacklistButton(card); } catch (e) {}
  }

  /* ★ 5.30：浮层被页面「拿走」时补回来。
     仿冒站常见两种做法：整块替换 <body>、或把自己的加载遮罩提到最上层再清空 DOM。
     5.30 起浮层挂在 <html> 下（见 mount.js 的 host()），body 重建已经动不到它；
     这里再兜一层：只要用户没关、页面仍是判危状态，节点从文档里掉出去就重新挂一次（最多 3 次，
     避免和页面打乒乓）。 */
  function keepAlive(el, shouldKeep) {
    if (!el || keepAliveObserver) return;
    try {
      const hostNode = mount.host();
      if (!hostNode) return;
      let tries = 0;
      const MO = env.MutationObserver;
      if (typeof MO !== 'function') return;
      keepAliveObserver = new MO(function () {
        try {
          if (tries >= 3) { teardownKeepAlive(); return; }
          if (!el.isConnected && shouldKeep()) {
            tries++;
            env.native.put(mount.host(), el);
          }
        } catch (e) {}
      });
      keepAliveObserver.observe(hostNode, { childList: true });
    } catch (e) { keepAliveObserver = null; }
  }

  function teardownKeepAlive() {
    try { if (keepAliveObserver) keepAliveObserver.disconnect(); } catch (e) {}
    keepAliveObserver = null;
  }

  function showDanger(result) {
    // 用户已确认「仍然继续」→ 本页不再重复弹 danger 浮层（下载拦截仍生效）。
    if (env.acknowledged()) return false;
    // ★ 2026-11-04 修复「浮层评分与下拉菜单不一致」：
    //   原实现只要浮层已存在就 return（防重复弹窗），于是异步补强/SPA 重判产生的新分数
    //   从不回写到卡片 —— 卡片冻结在首次渲染的分数，而 lastResult 已被更新，下拉菜单读到新值。
    //   现改为「原地重绘」：复用同一浮层，仅重写卡片内容（不重播动画、不新增节点），
    //   并避开「二次确认」视图（那里没有 #sf-blocklist，用户正在做选择，不能被抢画）。
    const existing = byId('sf-overlay');
    if (existing) {
      try {
        const card = env.native.qs(existing, '.sf-card');
        if (card && env.native.qs(card, '#sf-blocklist')) rerenderDanger(result);
      } catch (e) {}
      return true;
    }
    let card = null;
    try {
      card = env.native.mk('div');
      if (!card) throw new Error('createElement failed');
      card.className = 'sf-card';
    } catch (e) {
      try { env.toast('⚠️ SilverFoxBlocker：检测到高风险站点（弹窗渲染异常，请离开该网站）'); } catch (e2) {}
      return false;
    }
    const mounted = mount.mount({
      id: 'sf-overlay',
      className: 'sf-overlay' + (env.fontMode() === 'smiley' ? ' sf-font-smiley' : ''),
      html: '',
      fallbackLabel: '离开此网站',
      actions: mainActions(card, result),
      onFail: function () {
        try { env.toast('⚠️ 拦截弹窗异常，已自动移除遮罩，请离开该网站'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return false;
    const overlay = mounted.overlay;
    warningOverlay = overlay;
    // 内容渲染放进 mount 之后的独立步骤：失败时保底条仍在，屏幕上永远有可点的出口
    try {
      env.native.put(overlay, card);
      renderDangerCard(card, result);
      mount.forceWhiteText(card, true);
      mount.finish(mounted.fb);
    } catch (e) {
      try { mount.revealFallback(mounted.fb); } catch (e2) {}
      try { env.toast('⚠️ 拦截弹窗渲染异常，已切换为简易提示，请离开该网站'); } catch (e2) {}
    }
    /* 页面把 DOM 换掉后补挂回来。判据只能是「用户还没做决定」：
       不能用 `byId('sf-overlay')` 当条件 —— 浮层正是**因为**被摘掉才需要补挂，
       那一刻 getElementById 已经是 null，用它当条件等于永远不补。
       正在退场（.sf-closing）的节点也不补，否则会出现「关不掉的浮层」。 */
    keepAlive(overlay, function () {
      if (env.acknowledged()) return false;
      try { if (overlay.classList.contains('sf-closing')) return false; } catch (e) {}
      return true;
    });
    return true;
  }

  // 二次确认：用户点击「继续访问」后，再次确认是否进入被判定为银狐木马的风险站点
  function showContinue(result) {
    const overlay = warningOverlay || byId('sf-overlay');
    const card = overlay ? env.native.qs(overlay, '.sf-card') : null;
    if (!card) return;
    // 二次确认卡：结构由渲染层生成；动作表仍在本处组装（主卡动作为基底 + cc-back / cc-go），
    // 因为「返回」之后主卡按钮必须还能用 —— 动作表属于编排，不属于渲染。
    card.innerHTML = ui ? ui.continueHtml({ host: env.hostname() }) : '<h2 class="sf-title">SF</h2>';
    // 切换视图时更新浮层根节点上的动作表（事件委托在根上，重绘后依然有效）。
    // ★ 2026-11-12：以主卡动作表为**基底**再叠加 cc-back / cc-go —— 主卡上的 leave / continue /
    //   add-blacklist / open-correct 全部保留。早先这里是一张独立的小表，漏了 continue，
    //   导致「返回」之后主卡的「继续访问」变成死按钮（第二次点无响应）。
    const ccActions = mainActions(card, result);
    ccActions['cc-back'] = function () {
      // 返回主卡：重绘内容 **并且** 把动作表还原成主卡那一份
      try { rerenderDanger(result); } catch (e) {}
    };
    ccActions['cc-go'] = function () {
      try { env.markAcknowledged(); } catch (e) {}
      teardownKeepAlive();
      try { mount.close(overlay); } catch (e) {}
      try { env.onContinue(result); } catch (e) {}
    };
    mount.bind(overlay, ccActions);
  }

  /* 判危后的常驻横幅（用户点「继续访问」后剩下来的那一条） */
  function showBanner(result) {
    if (byId('sf-banner')) return false;
    let banner = null;
    try {
      banner = env.native.mk('div');
      if (!banner) return false;
      banner.id = 'sf-banner';
      banner.className = 'sf-banner' + (env.fontMode() === 'smiley' ? ' sf-font-smiley' : '');
      mount.bind(banner, env.bannerActions());
      env.native.put(mount.host(), banner);
      renderBanner(banner, result);
      return true;
    } catch (e) {
      try { if (banner) env.native.rm(banner); } catch (e2) {}
      return false;
    }
  }

  function renderBanner(banner, result) {
    banner.innerHTML = ui ? ui.bannerHtml({ count: env.countBlocked() }) : '';
    mount.forceWhiteText(banner, false);
    try { if (env.localize) env.localize(banner, true); } catch (e) {}
  }

  function rerenderBanner(result) {
    const b = byId('sf-banner');
    if (b) renderBanner(b, result);
  }

  function updateBannerCount() {
    const b = byId('sf-bcount');
    if (b) b.textContent = env.countBlocked();
  }

  // 放行确认：结构由渲染层生成（与横幅同组件，生命周期相同）
  function showReleaseConfirm() {
    const banner = byId('sf-banner');
    if (!banner) return;
    banner.innerHTML = ui ? ui.releaseConfirmHtml() : '';
    try { if (env.localize) env.localize(banner, true); } catch (e) {}
  }

  // ===== 温和提示（warn 层）=====
  function showWarnHint(result) {
    if (byId('sf-hint')) return false;
    let hint = null;
    try {
      hint = env.native.mk('div');
      if (!hint) return false;
      hint.id = 'sf-hint';
      hint.className = 'sf-hint' + (env.fontMode() === 'smiley' ? ' sf-font-smiley' : '');
      mount.bind(hint, { hclose: function () { mount.close(hint); } });
      env.native.put(mount.host(), hint);
      // 结构由 src/ui/components/hint-bar/render.js 生成（按钮仍带 data-sf-act="hclose"，
      // 事件委托挂在 hint 根节点上，与改造前一致）。
      hint.innerHTML = ui ? ui.warnHintHtml({ host: env.hostname(), score: (result && result.score) || 0 }) : '';
      mount.forceWhiteText(hint, false);
      try { if (env.localize) env.localize(hint, true); } catch (e) {}
      return true;
    } catch (e) {
      try { if (hint) env.native.rm(hint); } catch (e2) {}
      return false;
    }
  }

  return {
    // 视图
    showDanger: showDanger,
    rerenderDanger: rerenderDanger,
    showContinue: showContinue,
    showBanner: showBanner,
    rerenderBanner: rerenderBanner,
    showReleaseConfirm: showReleaseConfirm,
    showWarnHint: showWarnHint,
    updateBannerCount: updateBannerCount,
    // 动作表（黑色单里的「返回主卡」也要用它，保证两处永远同一份）
    mainActions: mainActions,
    // 装配原语：下载弹窗等**不属于本模块**的视图直接复用，避免第二份看门狗
    mount: mount.mount,
    bind: mount.bind,
    finish: mount.finish,
    revealFallback: mount.revealFallback,
    forceWhiteText: mount.forceWhiteText,
    close: mount.close,
    root: function () { return warningOverlay; },
    teardownKeepAlive: teardownKeepAlive
  };
}


/* ================================================================
 *  历史留档：搬迁前在 main.js 里的两段旧实现（**不是**当前实现）
 *  保留原因：它们是「卡片为什么从逐节点绑定改成 innerHTML + 动作表」的证据链，
 *  以及「英文标点为什么要按语言整段生成」的原始观察。当前实现见上面的 renderDangerCard /
 *  showContinue 与 src/ui/components/ 下各 render.js。
 * ================================================================ */
/*
// function renderWarning(card, result) {
// // ⚠️ reasons 未必是数组（异常判定路径），必须兜底，否则 map 直接抛错 → 整屏只剩遮罩
//   const reasons = Array.isArray(result && result.reasons) ? result.reasons : [];
//   const reasonsHtml = reasons.map((r) =>
//     '<li><span class="sf-dot"></span><span><b>' + escapeHtml(r && r.label) + '</b><br>' + escapeHtml((r && r.detail) || '') + '</span></li>'
//   ).join('');
// 
//   const subText =
//     '当前站点 <b>' + escapeHtml(location.hostname) + '</b> 命中 ' + reasons.length +
//     ' 项风险特征（风险分 ' + (result.score || 0) + ' / 阈值 ' + (result.threshold || 0) + '）。<br>为了保障您的安全，已自动禁用本页所有下载入口。';
// 
//   card.innerHTML =
//     SHIELD_SVG +
//     '<h2 class="sf-title">检测到高风险站点</h2>' +
//     '<p class="sf-sub">' + subText + '</p>' +
//     '<ul class="sf-reasons">' + reasonsHtml + '</ul>' +
//     '<div class="sf-actions sf-actions-stack">' +
//     '<button class="sf-btn sf-btn-blocklist" id="sf-blocklist" data-sf-act="add-blacklist" type="button">添加到自定义恶意域名黑名单</button>' +
//     '</div>' +
//     '<div class="sf-actions">' +
//   // ★ 动作改用 data-sf-act 标识，由 window 捕获阶段的事件委托统一分发
//   //   （不再逐个 querySelector('#id').addEventListener —— 那正是黑屏死按钮的根源）
//     '<button class="sf-btn sf-btn-leave" id="sf-leave" data-sf-act="leave" type="button">离开此网站</button>' +
//   // ★ 2026-11-12：文案改成两行——第一行单独标「（不推荐）」，第二行才是动作本身。
//   //   用 <br> 而不是让它自然折行：卡片宽度随视口变化，自然折行可能把「不推荐」和
//   //   「继续」挤在同一行，首行的「不推荐」提示就失效了。样式侧配了 white-space:normal。
//     '<button class="sf-btn sf-btn-continue" id="sf-continue" data-sf-act="continue" type="button">（不推荐）<br>继续访问，仍拦截下载</button>' +
//     '</div>' +
//   // ★ 2026-11-12：第三个出口——「访问正确的页面」。尺寸与「添加到自定义恶意域名黑名单」一致（独占一行）。
//   //   为什么放在主按钮下方而不是并排：它是「修正入口」而不是「对本页做决定」，与离开/继续不是同级选择；
//   //   并排会让三按钮挤成一行，在 460px 卡片里字会被压到换行。
//     '<div class="sf-actions sf-actions-correct">' +
//     '<button class="sf-btn sf-btn-correct" id="sf-correct-site" data-sf-act="open-correct" type="button">访问正确的页面</button>' +
//     '</div>' +
//     '<p class="sf-foot">银狐木马及流氓软件常通过仿冒官网分发加载器，请勿轻易放行下载。<br>若已安装 IDM、迅雷等第三方下载器，请临时关闭其对浏览器下载功能的接管，以免其绕过扩展拦截，直接抓取链接并开始下载。</p>';
// 
// // 若该域名已在自定义恶意域名黑名单中，按钮直接显示「✓ 已在自定义恶意域名黑名单」并禁用
//   syncBlacklistButton(card);



// 二次确认：用户点击「继续访问」后，再次确认是否进入被判定为银狐木马的风险站点

// function renderBanner(banner, result) {
//   banner.innerHTML =
//     '<div class="sf-btext">🛡 SilverFoxBlocker：已禁用本页 <b id="sf-bcount">' + blockedCount + '</b> 个下载/跳转入口</div>' +
//     '<div class="sf-bbtns">' +
//     '<button id="sf-release" data-sf-act="release" type="button">我已知晓风险，完全放行</button>' +
//     '<button id="sf-bclose" data-sf-act="bclose" type="button">✕</button>' +
//     '</div>';
//     forceWhiteText(banner, false);
//     try { if (window.__sfLocalize) window.__sfLocalize(banner, true); } catch (e) {}


*/
