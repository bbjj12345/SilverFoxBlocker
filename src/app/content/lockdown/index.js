/*
 * src/app/content/lockdown/index.js —— 判定危险后的「页面总闸」（唯一入口 engage）
 *
 * 这一块在 content/main.js 里原先是 113 行，干的是一件事：
 *   一旦本页被判危险且用户没放行，就把**所有可能触发下载的通道**一次性堵上。
 * 通道有七条，其中五条是劫持原生 API、两条是事件监听：
 *
 *   ① 灰化所有已存在的入口        —— dl-entry 的 neutralize（纯 UI 标记 + 记账）
 *   ② 劫持 window.open            —— 弹窗式投放
 *   ③ 劫持 HTMLAnchorElement.prototype.click —— fetch→blob→a.click()
 *   ④ 劫持 location 赋值 / assign —— hard-guards（站内脚本改地址栏也算）
 *   ⑤ click / mousedown / pointerdown 捕获 —— 非 a/button 卡片的点击 + 下载器抢跑
 *   ⑥ 表单 submit 到下载地址      —— 隐藏 iframe 表单投放
 *   ⑦ MutationObserver           —— 动态注入的按钮/懒加载卡片
 *
 * 为什么值得单独一个目录：
 *   这七条通道**各自独立**（删掉其中一条，其余六条照常工作），但它们共享同一组判定：
 *   「现在还算不算危险、用户是不是刚点过、是不是已经放行」。把这些判定留在编排层、
 *   通过端口注入，本模块就只剩「怎么堵」——于是「堵哪些通道」可以单独讨论、单独回滚。
 *
 * 它不读主流程的任何标志位（全部通过注入的函数在**调用时**求值）：
 *   unblocked / dangerActive / analyzing / navBlock 都是 let，会被反复改写，
 *   在装配时取一次值就等于把它们冻住（旧实现踩过：放行后仍然拦）。
 */

export function createLockdown(env) {
  let observer = null;

  /** 劫持一键三连的后半段：灰化 + 弹窗 + a.click（前两条通道） */
  function neutralizeAll() {
    try {
      env.doc.querySelectorAll('a[href]').forEach(env.neutralize);
      // 额外扫描常见下载入口标签
      env.doc.querySelectorAll('button, div, span, img, section, article, li').forEach(env.neutralize);
    } catch (e) {}
  }

  function hijackWindowOpen() {
    try {
      const _open = env.win.open;
      env.win.open = function (url) {
        if (!env.dangerNavBlocked(url)) return _open.apply(env.win, arguments);
        return null;
      };
    } catch (e) {}
  }

  function hijackAnchorClick() {
    try {
      const proto = env.win.HTMLAnchorElement && env.win.HTMLAnchorElement.prototype;
      if (proto && proto.click && !proto._sfClick) {
        const _click = proto.click;
        proto._sfClick = _click;
        proto.click = function () {
          const a = this;
          if (env.isUnblocked() || env.isNextAllowed()) return _click.call(a);
          const href = a.getAttribute('href') || a.href || '';
          // 仅拦截真实导航（排除 javascript:/#/mailto:/tel:/about: 等非导航）
          const navHref = (href && !/^(javascript:|#|mailto:|tel:|about:)/i.test(href)) ? href : null;
          // 高置信信号(navBlock) 或 明确下载 URL 或 已被禁用(带 data-sf-blocked) 或 命中下载入口 → 拦截，
          // 堵死运行时中继取链 / 直接甩文件 / fetch→blob→a.click() 等手法
          if (navHref && (env.isNavBlock() || env.isDownloadUrl(navHref) || (a.dataset && a.dataset.sfBlocked) || env.isDownloadEntry(a))) {
            if (env.isDangerActive()) {
              // 已判危：沿用原「下载已被拦截」大弹窗
              if (!env.byId('sf-overlay')) env.showDownloadBlocked(env.hostname(), { url: navHref });
              return;
            }
            if (env.isAnalyzing()) {
              // 分析中：先拦下这次程序化下载，只给非阻塞提示
              env.showAnalyzingHint();
              return;
            }
            // ★ 2026-11-11 修复既有误报：原实现只按 URL 特征拦、不看判定结果，
            //   会把「已判安全页面」的 fetch→a.click() 下载也弹成「该站点被判定为高风险站点」。
            //   现在 safe/warn 且非 danger 时放行，交给浏览器与后台闸门正常处理。
          }
          return _click.call(a);
        };
      }
    } catch (e) {}
  }

  function hookChannelEvents() {
    // 拦截 location 跳转下载
    env.installLocationGuard();
    // 全局点击捕获：拦截非 a/button/div 卡片的点击
    env.doc.addEventListener('click', env.globalClickGuard, true);
    // 早期拦截：IDM 等第三方下载器常在 mousedown 阶段就把链接 URL 抢走（早于 click），
    // 故在 mousedown / pointerdown 捕获阶段即拦截，阻断其接管下载。
    env.doc.addEventListener('mousedown', env.globalClickGuard, true);
    env.doc.addEventListener('pointerdown', env.globalClickGuard, true);
    // 拦截表单提交到外部下载
    env.doc.addEventListener('submit', function (e) {
      if (env.isUnblocked() || !env.isDangerActive() || env.isNextAllowed()) return;
      const f = e.target;
      const action = (f && f.getAttribute && f.getAttribute('action')) || '';
      if (env.isDownloadUrl(action)) {
        e.preventDefault();
        env.showDownloadBlocked(env.hostname(), { url: action });
      }
    }, true);
  }

  function watchInjectedNodes() {
    if (observer) return;
    observer = new env.MutationObserver(function (muts) {
      if (env.isUnblocked()) return;
      let touched = false;
      muts.forEach(function (m) {
        if (!m.addedNodes) return;
        m.addedNodes.forEach(function (n) {
          if (n.nodeType === 1) {
            touched = true;
            env.neutralize(n);
            try {
              if (n.querySelectorAll) n.querySelectorAll('a[href],button,div,span,img,section,article,li').forEach(env.neutralize);
            } catch (e) {}
          }
        });
      });
      // ★ 2026-11-24：新节点里可能就藏着「下载」按钮（版本过低弹窗、懒加载卡片），
      //   去抖后重扫一次载荷地址；harvest 自身有节流与「已放行则跳过」保护。
      if (touched) env.scheduleHarvestPayloads(500, false);   // 非强制：受 1.2s 节流保护，避免危险页狂扫
    });
    observer.observe(env.doc.documentElement, { childList: true, subtree: true });
  }

  /**
   * 两个「找隐藏分发域」的观察器。它们**不是**总闸的一部分（不做拦截），
   * 但都由判危这一个时刻启动，所以编排放这里 —— 删掉任一 call，另一个照常。
   */
  function startDiscovery() {
    // ★ 2026-11-20：解析器跟随（方案 A）—— 危险页的下载入口若是「同源跳转端点」，
    //   真正载荷域藏在 302/Refresh 里，DOM 上看不到、hover 也看不到。这里交给后台用
    //   不可见标签页跑一次跳转链，命中后写入「自动学习的下载黑名单」。
    env.probeHiddenDownloadResolvers();
    // ★ 2026-11-24：静态嗅探「按钮背后的载荷地址」（跨域直链 / 分发页）。
    //   首轮扫描放在这里；此时 DOM 常还没解析完（快速通道 8ms 就判危了），所以再补三次：
    //   DOMContentLoaded / load / 2.5s 定时 —— 覆盖「按钮和内联脚本 later 才出现」的页面。
    env.harvestPayloadTargets(true);
    try {
      if (env.doc.readyState === 'loading') {
        env.doc.addEventListener('DOMContentLoaded', function () {
          env.scheduleHarvestPayloads(200, true);
          env.probeHiddenDownloadResolvers();       // ★ v1.16.17：DOM 就绪后再试一次（首次可能账本还空）
        }, { once: true });
      }
      env.win.addEventListener('load', function () {
        env.scheduleHarvestPayloads(200, true);
        env.probeHiddenDownloadResolvers();         // ★ v1.16.17
      }, { once: true });
    } catch (e) {}
    // ★ 2026-11-29（v1.16.17）：懒加载按钮 / 延迟注入脚本的补扫——静态嗅探与探测器各再来一次。
    env.setTimeout(function () { env.harvestPayloadTargets(true); env.probeHiddenDownloadResolvers(); }, 2500);
    // 兜底：延迟注入的按钮 / 懒加载脚本（6s 后再强制扫一次）。
    // 这里用独立 setTimeout 而不是上面的共用定时器 —— 共用定时器会被后续的观察器回调顶掉，
    // 导致「必须补扫一次」的承诺落空（实测内联脚本里的地址就是这样漏掉的）。
    env.setTimeout(function () { env.harvestPayloadTargets(true); }, 6000);
  }

  return {
    engage: function () {
      if (env.isUnblocked()) return;
      neutralizeAll();
      hijackWindowOpen();
      hijackAnchorClick();
      hookChannelEvents();
      watchInjectedNodes();
      startDiscovery();
    },
    // 测试用：观察器句柄（重复 engage 不得装第二个）
    _observer: function () { return observer; }
  };
}
