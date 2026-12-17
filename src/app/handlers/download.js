// >>> handler: download
/*
 * src/app/handlers/download.js —— 「下载过程中的动作」消息（5.12 第六组搬运）
 *
 * 这一组是「拦截之后人来决定」的那半：手势上报、保持拦截、仍要下载、
 *   页面级拦截回执、载荷地址学习、解析器跟随。判「该不该拦」在 domain/download，
 *   动手取消/擦除在 app/download（5.6 / 5.7 已拆），这里只做消息到端口的分派。
 *   2026-12-14 补了一条 sf-exe-timeout：30 秒提示条到点、用户什么都没点（不是人做的动作，
 *   但走的仍是这条「暂停之后怎么收尾」的链路）。
 *
 * 本组最重的是 sf-allow-download（约 90 行）：它的每一个分支都是有来历的，
 *   搬动时逐行保留，注释连同「哪一版为什么改」一起带走，不做任何「顺手整理」。
 *
 * 端口注入 —— 本文件零 import：
 *   授权/待确认： getPending(tabId) / clearPending(tabId) / cancelAndErase(dlId)
 *                authGrant(tabId, origin) / authPersist()
 *                siteMark(key) / siteKeyOfHost(host) / parseHost(url)
 *   放行账本：   addAllowed(url, tabId) / allowTabTemp(tabId, ms)
 *   下载动作：   canDownload() / downloadUrl(url, cb) / searchByUrl(url, cb) / resumeDownload(dlId, cb)
 *   通讯：       tabMsg(tabId, msg) / originOf(url)
 *   学习：       dlLearn(url, opts) / learnPayloadHosts(msg) / followResolver(url, tabId)
 *   统计：       bumpBlocks()
 *   期限：       hold.disarm(dlId) / expireHeld(pending, tabId)   （2026-12-14）
 */
export function createDownloadHandler(p) {
  return function handleDownloadMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    if (msg.type === 'sf-gesture') {
      // ★ 2026-11-23：内容脚本在真实点击/按键时发来的「用户手势」时间戳（节流 300ms）。
      //   只记时间，不区分标签页 —— 点「下载」后新开标签再下载是常见合规范式。
      // ★ 2026-11-24：改为带强度。strong 附带「点到的链接」的绝对 URL / 主机名 / 文件名，
      //   后台据此判断这次点击是否真的指向要下载的那个文件（见 _strongEvidence）。
      //   weak（点空白处、普通按键、滚动）只刷新时间戳，不能给高危下载背书。
      // ★ 2026-11-23（授权模型）：强手势要带「所在页面的 origin」，供 _authDecide 与
      //   item.initiator 做精确匹配（跨站引用不会被误判成同一次点击）。
      p.noteGesture(
        (msg && msg.strength === 'strong') ? 'strong' : 'weak',
        {
          url: (msg && msg.url) || '',
          host: (msg && msg.host) || '',
          file: (msg && msg.file) || '',
          origin: (msg && msg.origin) || p.originOf(sender.tab && sender.tab.url),
          dl: !!(msg && msg.dl)
        },
        (sender.tab && sender.tab.id != null) ? sender.tab.id : -1
      );
      try { sendResponse({ ok: true }); } catch (e) {}
      return;
    }

    if (msg.type === 'sf-exe-deny') {
      // ★ 2026-11-23：用户在确认条上选「保持拦截」→ 清掉待确认队列，避免下次误用旧 URL。
      const tid = sender.tab ? sender.tab.id : null;
      if (tid != null) {
        // ★ 2026-11-26：现在那条下载是**暂停**着的，光删记录它会一直躺在下载栏里。
        //   「保持拦截」的语义是「不要这个文件」→ 显式取消 + 擦除。
        try {
          const pd = p.getPending(tid);
          // ★ 2026-12-14：已经有结论了，先把「30 秒到期自动取消」的期限撤掉，
          //   否则到点会再取消一次（无害但会多计一次拦截/多弹一条提示）。
          try { if (pd && pd.id != null && p.hold) p.hold.disarm(pd.id); } catch (e0) {}
          if (pd && pd.id != null) p.cancelAndErase(pd.id);
        } catch (e) {}
        try { p.clearPending(tid); } catch (e) {}
        p.authPersist();
      }
      try { sendResponse({ ok: true }); } catch (e) {}
      return;
    }

    if (msg.type === 'sf-exe-timeout') {
      /* ★ 2026-12-14：页面上的 30 秒提示条到点，用户一个按钮都没点。
         语义是「没确认 = 不要这个文件」→ 真的取消，而不是只收起提示条（旧行为会留下
         一条永远暂停的下载，用户没有入口、浏览器却还能续传）。
         后台不轻信页面：只处理**本标签页确实登记过的**那条 pending，取消/复查/计数
         全在编排层（app/download/expire.js），这里只做消息到动作的翻译。 */
      const tid = sender.tab ? sender.tab.id : null;
      let r = { ok: false, reason: 'no_pending' };
      if (tid != null) {
        try {
          const pd = p.getPending(tid);
          if (pd && pd.id != null) {
            try { if (p.hold) p.hold.disarm(pd.id); } catch (e0) {}
            try { p.clearPending(tid); } catch (e1) {}
            r = p.expireHeld(pd, tid) || { ok: true };
          }
        } catch (e) { r = { ok: false, reason: 'error' }; }
      }
      try { sendResponse(r); } catch (e) {}
      return;
    }

    if (msg.type === 'sf-allow-download') {
      // 用户选择「仍要下载」：将该 URL 加入本次会话放行名单（避免重复拦截）。
      // 来自「页面内钩子」(fromPage) 时由页面自身执行下载（已在收到回执后触发），
      // 后台不必重下，避免双下载；来自「后台大弹窗」(下载已被取消) 时则由后台重新触发下载。
      const url = (msg && msg.url) ? String(msg.url).trim() : '';

      // ★★ 2026-11-26：优先走 resume —— 把被暂停的**同一条**下载继续跑。
      //   取值顺序：pending 里登记的下载 id（confirmHighRiskDownload 存的）→ 消息里显式带的 dlId。
      //   resume 成功就不需要任何重放/重下（既不新建请求，也不会和 IDM 抢）。
      //   resume 失败（条目已被 IDM 接管取消 / 已完成 / 从未暂停）才回落：
      //     ① fromPage → 页面侧按正常链路重放点击（IDM 能看到的“点击链”）；
      //     ② 非 fromPage → 后台 downloads.download() 兜底（旧行为）。
      let pendingId = null;
      try {
        const p0 = (sender.tab && sender.tab.id != null) ? p.getPending(sender.tab.id) : null;
        if (p0 && p0.id != null) pendingId = p0.id;
      } catch (e) {}
      if (pendingId == null && msg && msg.dlId != null) {
        pendingId = (typeof msg.dlId === 'number') ? msg.dlId : null;
      }

      // ★ 2026-12-14：用户明确要这条文件 → 撤掉「30 秒到期自动取消」的期限。
      //   必须在 resume 之前撤：resume 是异步的，晚一步就可能被超时判定抢先取消。
      try { if (pendingId != null && p.hold) p.hold.disarm(pendingId); } catch (e0) {}

      // ★ 2026-11-23（授权模型）：用户点「继续下载」= 明确授权本页。
      //   授权后本页后续的同站下载不再重复询问（直到用户刷新/导航，见 tabs.onUpdated）。
      if (msg && msg.grantPage && sender.tab && sender.tab.id != null) {
        p.authGrant(sender.tab.id, (msg.origin || '').toLowerCase() || p.originOf(sender.tab.url));
        // ★ 2026-11-23（每站首次确认）：用户点了「继续下载」＝ 明确同意该站下载可执行文件，
        //   把它写进「已确认」名单，否则该站下一次下载又会被问一遍（等于每次都问）。
        //   取 pending 里登记好的 siteKey（那是「来源站」的注册域）；拿不到才退回页面 host。
        try {
          const pd = p.getPending(sender.tab.id);
          // ★ 2026-11-27：pending 存在但 siteKey 为空 = 来源归因不到 →
          //   不记账（否则又把 CDN 桶当成"站点"记下来，等于绕开 _siteKeyOfItem 的修改）。
          const sk = pd ? (pd.siteKey || '') : p.siteKeyOfHost(p.parseHost(sender.tab.url));
          if (sk) p.siteMark(sk);
        } catch (e) {}
        try { p.clearPending(sender.tab.id); } catch (e) {}
        p.authPersist();
      }

      // 放行名单 / 临时窗口 / 兜底重下：统一在 resume 结果出来后执行（resume 是异步的）
      const finishAllow = function (resumed) {
        if (url) {
          // ★ 2026-11-27（四·A）：记账时带上来源标签页 —— 本条放行只对「这个标签页」有效（10 分钟内）。
          p.addAllowed(url, sender.tab ? sender.tab.id : null);
          // ★ 2026-11-26：resumed=true 表示同一条下载已经在跑 → 绝不能再 download() 一次，
          //   否则就是双下载（旧实现每次点「继续下载」都重新发一次请求，正是 IDM 抓不到的主因之一）。
          //   fromPage=true 时正常由页面侧重放；只有页面侧明确回报「重放失败」(forceBgDownload)
          //   才在这里用 downloads.download() 兜底。
          if (!resumed && (!msg.fromPage || msg.forceBgDownload) && p.canDownload()) {
            p.downloadUrl(url, function (err) {
              if (err) {
                // 无法直接重下（如 blob / 需站内鉴权），提示前台让用户手动在站内下载
                try {
                  if (sender.tab && sender.tab.id != null) p.tabMsg(sender.tab.id, { type: 'sf-download-allow-failed', url: url });
                } catch (e2) {}
              }
            });
          }
        }
        // 页面内「仍要下载」(fromPage)：用户已明确放行本页下载，额外给来源标签一个短暂放行窗口，
        // 兜底「链接 href 与最终下载 URL 经重定向不一致」等精确匹配失败的情况，确保浏览器能真正下到文件。
        // ★ 2026-11-19：4s → 6s。内容脚本现在会在回执之后才重放点击，
        //   站点自身的取链/鉴权可能再花一两秒，窗口太短会让重放再次落进闸门。
        if (msg && msg.fromPage) {
          const tid = sender.tab ? sender.tab.id : null;
          if (tid != null) p.allowTabTemp(tid, (msg && msg.tempMs ? msg.tempMs : 6000));
        }
        if (!url) {
          // 无具体 URL（如 JS 触发 / 表单提交下载）：仅靠上面的临时放行窗口覆盖后续下载
          const tid = sender.tab ? sender.tab.id : null;
          if (tid != null) p.allowTabTemp(tid, (msg && msg.tempMs ? msg.tempMs : 8000));
        }
        // 回执确认：内容脚本在收到回执后才真正触发本页下载，确保本 URL 已登记进放行名单，
        // 避免「消息异步未达、onCreated 先取消」的竞态（导致「仍要下载」后仍被拦截）。
        // ★ 2026-11-26：多带 resumed —— 内容脚本据此决定「还要不要重放点击」（true 则不要，避免双下载）。
        try { sendResponse({ ok: true, url: url, resumed: !!resumed }); } catch (e) {}
      };

      p.resumeDownload(pendingId, function (ok) {
        if (ok) { finishAllow(true); return; }
        // ★ 2026-11-26（二）：resume 失败 ≠ 用户不能继续。两种常见情形要先排除：
        //   ① 下载器已经 pause 住同一条、但还没 cancel+erase（条目还在，只是不在我们手里）；
        //   ② 下载器用同一个 URL 另起了一条（原生接管前的浏览器残留）。
        //   这时如果再按 URL 重放，就会和它撞成重复下载 —— 先查一眼，有在跑的直接当「已继续」。
        //   只认 in_progress（含 paused）：已 completed 的历史下载不能算，否则用户重下同一文件会被误吞。
        if (!url) { finishAllow(false); return; }
        try {
          p.searchByUrl(url, function (items) {
            const live = (items || []).some(function (x) { return x && x.state === 'in_progress'; });
            finishAllow(live);
          });
        } catch (e) { finishAllow(false); }
      });
      return true;   // ★ 2026-11-26：resume 是异步的，回执必须延后（否则 sendResponse 通道已关闭）
    }

    if (msg.type === 'sf-record-blocked-download') {
      // 内容脚本在页面级（点击/入口/表单）拦截了一次下载——后台并未走 chrome.downloads 取消流程，
      // 故在此补计「拦截下载次数」并把载荷域名写入自动学习的下载黑名单（与 cancelDownload 同源逻辑）。
      // 受保护域名（可信下载源/官方/用户白名单）由 dlBlacklistAdd 内部 _dlBlProtected 自动排除，不会误入库。
      // ★ 2026-11-29（v1.16.13）：同样改走 _dlLearn（见 _dlLearn 注释）。
      try {
        p.dlLearn((msg.url || '').trim(), { filename: '', from: (msg.host || '') });
      } catch (e) {}
      try { p.bumpBlocks(); } catch (e) {}
      return;
    }

    if (msg.type === 'sf-learn-payload') {
      // ★ 2026-11-24：危险页的「按钮背后的下载地址」静态嗅探结果（内容脚本只扫 DOM，不发请求）。
      //   异步落库后把真正新增的域名回推给页面，由页面弹一条 toast 告知用户（与解析器跟随同一套口径）。
      const tabId = sender.tab ? sender.tab.id : null;
      p.learnPayloadHosts(msg).then(function (learned) {
        try {
          if (learned && learned.length && tabId != null) {
            p.tabMsg(tabId, { type: 'sf-payload-learned', hosts: learned });
          }
        } catch (e) {}
        try { sendResponse({ ok: true, learned: learned || [] }); } catch (e) {}
      });
      return true;   // 异步回执
    }

    if (msg.type === 'sf-probe-resolver') {
      // ★ 2026-11-20：解析器跟随（方案 A）。内容脚本在危险页发现「同源跳转端点」时调用，
      //   后台开不可见标签页跑一次跳转链，命中跨域载荷域就写进自动学习黑名单并立刻关标签页。
      //   立刻回执（started），真正结果通过 sf-resolver-hit 推回发起页，不阻塞内容脚本。
      let r = { ok: false, reason: 'error' };
      try { r = p.followResolver(msg.url || '', sender.tab ? sender.tab.id : null); } catch (e) {}
      try { sendResponse(r); } catch (e) {}
      return;
    }

    return;
  };
}
