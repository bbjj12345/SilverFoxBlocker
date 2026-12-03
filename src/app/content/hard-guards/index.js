/*
 * src/app/content/hard-guards/index.js —— 抢在站点脚本之前的硬拦截钩子
 *
 * 装的是四层原型级拦截：
 *   ① window.open 覆盖
 *   ② HTMLAnchorElement.prototype.click 改写
 *   ③ location.href / replace / assign 守卫
 *   ④ document 上的 click / mousedown / pointerdown 捕获
 *
 * 为什么必须在 document_start 装：这些是**页面脚本**会用的通道，
 *   等 DOMContentLoaded 再装就已经晚了（站点的自动跳转、自动点击早跑完了）。
 *
 * 为什么 mousedown / pointerdown 也要拦：IDM 等第三方下载器常在 mousedown 阶段
 *   就把链接 URL 抢走（早于 click），只拦 click 它们照接不误。
 *
 * 本模块不判定「这页危不危险」——它只问注入进来的判定函数。
 * 删掉它：早期钩子全部消失，下载仍由后台闸门兜住，判定与 UI 一行不用改。
 */

export function createHardGuards(env) {
  const win = env.win;
  const doc = env.doc;
  const byId = env.byId;
  const hostname = env.hostname;

  let installed = false;

  /** 这个导航该不该拦：
   *   ② 任意 danger 页若出现「明确下载 URL」导航（?la_download=1 / .exe / 网盘直链）→ 拦。
   *   普通页面跳转（/dashboard 等）不含下载特征 → 不误伤良性页；
   *   用户主动点「完全放行」(unblocked) 或短时窗口(isNextAllowed) 时放行。 */
  function dangerNavBlocked(url) {
    if (env.isUnblocked() || env.isNextAllowed()) return false;
    // 高置信木马信号(navBlock)命中 → 拦截本页一切程序化导航；
    // 任意 danger 页若出现「明确下载 URL」的导航也拦截，堵死直接甩二进制附件的手法。
    if (!env.isNavBlock() && !(url && env.isDownloadUrl(url))) return false;
    // 主警告浮层已显示时不再叠加「下载被拦截」浮层，仅静默阻断导航
    if (!byId('sf-overlay')) env.showDownloadBlocked(hostname(), { url: url || '' });
    return true;
  }

  function installLocationGuard() {
    if (win.location && win.location._sfGuarded) return;
    win.location._sfGuarded = true;
    try {
      const hrefDesc = Object.getOwnPropertyDescriptor(win.location, 'href');
      if (hrefDesc && hrefDesc.set) {
        const origSet = hrefDesc.set;
        Object.defineProperty(win.location, 'href', {
          configurable: true,
          get: function () { return hrefDesc.get.call(win.location); },
          set: function (url) {
            if (!dangerNavBlocked(url)) return origSet.call(win.location, url);
          }
        });
      }
    } catch (e) {}
    try {
      const origReplace = win.location.replace;
      win.location.replace = function (url) {
        if (!dangerNavBlocked(url)) return origReplace.apply(win.location, arguments);
      };
    } catch (e) {}
    try {
      const origAssign = win.location.assign;
      win.location.assign = function (url) {
        if (!dangerNavBlocked(url)) return origAssign.apply(win.location, arguments);
      };
    } catch (e) {}
  }

  function globalClickGuard(e) {
    if (env.isUnblocked() || env.isNextAllowed()) return;
    // 已判 safe/warn（非 danger）且分析已结束 → 完全不干预，正常下载
    if (!env.isDangerActive() && !env.isAnalyzing()) return;
    const target = e.target;
    if (!target || target.nodeType !== 1) return;
    // 扩展自身 UI 点击放行（双保险，避免误吞弹窗按钮）
    if (env.isSfUiElement(target)) return;
    // ★ 5.21 修：原为 `const entry = ...`，但下面「祖先带 data-sf-blocked」的兜底分支
    //   要给它重新赋值。严格模式下 `entry = p` 抛 TypeError，而且抛在 e.preventDefault()
    //   之前 —— 表现为「兜底完全失效：点击照常放行，控制台一条 TypeError」。
    let entry = env.isDownloadEntry(target) ? target : env.findDownloadAncestor(target);
    if (!entry) {
      // 兜底：点击落点或其祖先若曾被 neutralize（带 data-sf-blocked），同样视为下载入口拦截。
      // 即便某些元素仍带 pointer-events:none 导致点击穿透到父节点，也能在此兜住。
      let p = target;
      const root = doc.documentElement;
      while (p && p !== root) {
        if (p.dataset && p.dataset.sfBlocked) { entry = p; break; }
        p = p.parentElement;
      }
    }
    if (!entry) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (env.isDangerActive()) {
      // 已判危：沿用原「下载已被拦截」大弹窗（含「仍要下载」出口）
      env.showDownloadBlocked(hostname(), { target: entry, url: env.getEntryDownloadUrl(entry) });
    } else {
      // 分析中：尚无结论，不能断言站点有风险 —— 只做非阻塞提示，不弹「已被拦截」
      env.showAnalyzingHint();
    }
    return false;
  }

  function install() {
    if (installed) return;
    installed = true;

    // 1) window.open（站点脚本之前覆盖）
    try {
      const _open = win.open;
      win.open = function (url) {
        if (!dangerNavBlocked(url)) return _open.apply(win, arguments);
        return null;
      };
    } catch (e) {}

    // 2) HTMLAnchorElement.prototype.click
    try {
      const proto = win.HTMLAnchorElement && win.HTMLAnchorElement.prototype;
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
          if (navHref && (env.isNavBlock() || env.isDownloadUrl(navHref) ||
              (a.dataset && a.dataset.sfBlocked) || env.isDownloadEntry(a))) {
            if (env.isDangerActive()) {
              // 已判危：沿用原「下载已被拦截」大弹窗
              if (!byId('sf-overlay')) env.showDownloadBlocked(hostname(), { url: navHref });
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

    // 3) location.href / replace / assign 守卫
    installLocationGuard();

    // 4) 全局点击捕获（拦截 div/button/img 等下载卡片）
    if (!doc._sfClickGuard) {
      doc._sfClickGuard = true;
      doc.addEventListener('click', globalClickGuard, true);
      // 早期拦截：IDM 等第三方下载器常在 mousedown 阶段就把链接 URL 抢走（早于 click），
      // 故在 mousedown / pointerdown 捕获阶段即拦截，阻断其接管下载。
      doc.addEventListener('mousedown', globalClickGuard, true);
      doc.addEventListener('pointerdown', globalClickGuard, true);
    }
  }

  return {
    install: install,
    dangerNavBlocked: dangerNavBlocked,
    installLocationGuard: installLocationGuard,
    globalClickGuard: globalClickGuard,
    installed: function () { return installed; }
  };
}
