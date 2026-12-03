// >>> handler: tabs
/*
 * src/app/handlers/tabs.js —— 四条「开/关标签页」消息（5.12 第四组搬运）
 *
 * 为什么这些必须经后台：内容脚本没有 tabs 权限，且仿冒站常重写 window.open / 弹窗策略，
 *   直接开会被拦成「死按钮」（见 SF_OPEN_TAB 的旧注释）。
 *
 * 本组只认端口，不碰宿主 API：
 *   openTab(opts, cb)        cb(tab, err) —— err 由编排层从 runtime.lastError 读好传入
 *   selfBase()               本扩展的扩展根 URL（用于只放行自身页面）
 *   rememberReturnTab(a, b)  记录「新标签页 → 来源标签页」
 *   closeAndReturn(tabId, cb) 关掉自己并激活来源页
 *   optionsBase()            设置页的扩展内 URL（拼 #sec= 用；分区路由是本模块的知识）
 *   removeTab(tabId, cb)     cb(err)
 *   updateTab(tabId, opts)   改地址（关不掉时的退路）
 *
 * ⚠️ 已知遗留（5.13「标签页返回域」再收）：closeAndReturn 背后仍是一段留在
 *   background.js 的业务（sfCloseTabAndReturn / returnTab 表）。它是「返回上一页」
 *   这一件事的完整实现，适合连同 sfRememberReturnTab / sfForgetReturnTab 一起搬，
 *   本轮只搬消息分支，端口用现成函数。
 */
export function createTabsHandler(p) {
  return function handleTabsMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    // ★ 2026-11-28 的旧实现（保留备查）—— 开标签页时不记来源，说明页无从知道该回到哪。
    //   原样从 background.js 搬来（当时用的是 PF.tabs.create，本文件现在只认端口 openTab）：
    /*
    if (msg.type === 'SF_OPEN_TAB') {
      try {
        const u = String(msg.url || '');
        const selfBase = PF.runtime.getURL('');
        const okUrl = /^https?:[/][/]/i.test(u) || (u.indexOf(selfBase) === 0);
        if (!okUrl) { try { sendResponse({ ok: false, error: 'bad_url' }); } catch (e) {} return true; }
        PF.tabs.create({ url: u, active: msg.active !== false }, function (tab) {
          const err = PF.runtime.lastError;
          try { sendResponse({ ok: !err, tabId: tab && tab.id, error: err ? err.message : '' }); } catch (e) {}
        });
      } catch (e) {
        try { sendResponse({ ok: false, error: (e && e.message) || 'open_failed' }); } catch (e2) {}
      }
      return true;
    }
    */
    // 新实现：多记一条「新标签页 → 来源标签页」，并给新标签页补 openerTabId
    //   （openerTabId 让浏览器自己也知道这层父子关系：手动 Ctrl+W 关闭时也会优先回到来源页）
    if (msg.type === 'SF_OPEN_TAB') {
      try {
        const u = String(msg.url || '');
        const selfBase = p.selfBase();
        // 只放行 http(s) 与本扩展自身的 chrome-extension:// 地址：
        //   javascript: / file: / data: 一律拒绝，防止被页面借此开任意协议
        const okUrl = /^https?:[/][/]/i.test(u) || (u.indexOf(selfBase) === 0);
        if (!okUrl) {
          try { sendResponse({ ok: false, error: 'bad_url' }); } catch (e) {}
          return true;
        }
        const srcTabId = (sender && sender.tab && typeof sender.tab.id === 'number') ? sender.tab.id : null;
        const createOpts = { url: u, active: msg.active !== false };
        // openerTabId 让浏览器自己也知道父子关系：手动 Ctrl+W 关闭时也会优先回到来源页
        if (srcTabId !== null) createOpts.openerTabId = srcTabId;

        const onCreated = function (tab, err) {
          if (!err && tab && typeof tab.id === 'number' && srcTabId !== null) {
            p.rememberReturnTab(tab.id, srcTabId);
          }
          try { sendResponse({ ok: !err, tabId: tab && tab.id, error: err ? err.message : '' }); } catch (e) {}
        };

        p.openTab(createOpts, function (tab, err) {
          // openerTabId 必须与来源页同窗口；来源页刚好被关掉时整体创建会失败，
          // 这时去掉它重开一次 —— 「能不能打开说明页」优先于「能不能回到来源页」
          if (err && createOpts.openerTabId !== undefined) {
            p.openTab({ url: u, active: msg.active !== false }, onCreated);
            return;
          }
          onCreated(tab, err);
        });
      } catch (e) {
        try { sendResponse({ ok: false, error: (e && e.message) || 'open_failed' }); } catch (e2) {}
      }
      return true;
    }

    // 说明页「返回上一页」：先激活来源标签页，再关掉说明页自己
    if (msg.type === 'SF_CLOSE_RETURN') {
      try {
        const cur = (sender && sender.tab && typeof sender.tab.id === 'number') ? sender.tab.id : null;
        if (cur === null) {
          try { sendResponse({ ok: false, returned: false, reason: 'no-sender-tab' }); } catch (e) {}
          return true;
        }
        p.closeAndReturn(cur, function (res) { try { sendResponse(res); } catch (e) {} });
      } catch (e) {
        try { sendResponse({ ok: false, returned: false, error: (e && e.message) || 'close_failed' }); } catch (e2) {}
      }
      return true;
    }

    // AI 浮球请求打开设置子页面（content script 无 tabs 权限时的兜底通道）
    if (msg.type === 'SF_OPEN_OPTIONS_SECTION') {
      try {
        const sec = (msg.section || 'general');
        // ⚠️ 顺序与旧实现一致：先取 URL 再创建（旧代码就是 PF.runtime.getURL(...) 作实参）
        p.openTab({ url: p.optionsBase() + '#sec=' + encodeURIComponent(sec), active: true });
        try { sendResponse({ ok: true }); } catch (e) {}
      } catch (e) {
        try { sendResponse({ ok: false }); } catch (e2) {}
      }
      return true;
    }

    // 直接关闭触发该消息的标签页；关不掉（如最后一个标签）则退到新标签页
    if (msg.type === 'sf-leave') {
      if (sender.tab && sender.tab.id != null) {
        const tid = sender.tab.id;
        p.removeTab(tid, function (err) {
          if (err) {
            try { p.updateTab(tid, { url: 'chrome://newtab/' }); } catch (e) {}
          }
        });
      }
      return;
    }

    return;
  };
}
