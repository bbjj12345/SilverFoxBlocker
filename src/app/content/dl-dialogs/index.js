/*
 * src/app/content/dl-dialogs/index.js —— 两个「下载被拦」弹窗（5.31）
 *
 * 从 src/content/main.js 原样搬出：
 *   showBlocked  —— 页面级拦截（点击/入口/表单被拦下）后的大弹窗：保持拦截 / 仍要下载
 *   showExt      —— 下载器扩展绕过浏览器直接抓链，被后台拦下后的询问窗
 *
 * 职责边界（DEVELOP 4.8）：
 *   · 「什么时候弹、放行后怎么把下载重新发起来、拦一次要不要计数」= 编排，端口注入；
 *   · 「弹成什么样、两个按钮各叫什么、按哪个顺序收尾」= 本文件。
 *   删掉本目录：main.js 只是少了两次弹窗调用，判定、总闸、黑名单一行不用改。
 *
 * 渲染结构不在这里：卡片 HTML 由 src/ui/components/overlay-download/render.js 生成（env.ui）。
 * 浮层的挂载/看门狗/保底出口也不在这里：装配原语由编排层注入（同一个实现，下载弹窗因此
 * 不需要第二份看门狗 —— 历史上有过两份，症状是「一个弹窗的保底条永远不撤」）。
 */

export function createDownloadDialogs(env) {
  const doc = env.doc;
  const ui = env.ui || null;
  const after = env.setTimeout;   // 端口注入的包装函数；取成局部名后调用不会改 this

  /* ---------------------------------------------------------------- 页面级拦截 */
  function showBlocked(host, opts) {
    opts = opts || {};
    if (env.byId('sf-dl-blocked')) return false;
    // 下载被拦弹窗：结构由渲染层生成。
    // 这里只决定「要不要带上『下载器接管』那条提示」—— 那是编排层的开关，不是渲染层的判断。
    const html = ui ? ui.downloadBlockedHtml({ host: host, dlMgrNoticeOn: env.dlMgrNoticeOn() }) : '';

    let overlayRef = null;
    const mounted = env.mount({
      id: 'sf-dl-blocked',
      className: 'sf-overlay' + (env.fontMode() === 'smiley' ? ' sf-font-smiley' : ''),
      html: html,
      fallbackLabel: '保持拦截',
      actions: {
        'dl-keep': function () { env.close(overlayRef); },
        'dl-allow': function () { allowAndReplay(host, opts, overlayRef); },
        __escape: function () { env.close(overlayRef); }
      },
      onFail: function () {
        try { env.toast('⚠️ 下载拦截弹窗异常，已自动移除遮罩'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return false;
    overlayRef = mounted.overlay;
    // 页面级拦截即构成一次「下载被拦截」事件：后台未走 chrome.downloads 取消流程，
    // 故在此主动补计「拦截下载次数」并把载荷域名写入自动学习的下载黑名单。
    // 后台 sf-download-blocked 消息路径（fromBackground）已由 cancelDownload 计过数，跳过避免重复。
    if (!opts.fromBackground) {
      try { env.recordBlocked(host, env.extractBlockUrl(opts)); } catch (e) {}
    }
    env.forceWhiteText(overlayRef, true);
    env.finish(mounted.fb);
    return true;
  }

  /* 「仍要下载」：先把 URL 交给后台写进放行名单，拿到回执后再重放点击 / 打开直链。
     顺序不能反 —— 后台 onCreated 比消息先到的话，这次下载会立刻被再次取消。 */
  function allowAndReplay(host, opts, overlayRef) {
    env.close(overlayRef);
    // URL 要在「恢复入口」之前取：被禁用的 <a> 其 href 已被摘到 data-sf-original-href，
    // getEntryDownloadUrl 两处都认（见 2026-11-19 的兜底分支）。
    const url = (env.absolutizeUrl(opts.url) || env.getEntryDownloadUrl(opts.target) || '').trim();

    const trigger = function () {
      // ★ 2026-11-19：放行窗口必须在这里才打开 —— sendMessage 回执是异步的，
      //   若在点击瞬间就 allowNextAction(700)，后台稍慢一点窗口就过期，重放又被拦。
      env.allowNextAction(1500);
      const t = opts.target;
      if (t) {
        // 把 href / disabled / click / onclick 一次性还回去，否则「重放」只是空转
        try { env.restoreEntryHandlers(t); } catch (e) {}
        const fn = (typeof t.click === 'function') ? t.click : null;
        if (fn) {
          try { fn.call(t); return; } catch (e) {}
        }
      }
      if (url) {
        const a = doc.createElement('a');
        a.href = url; a.download = ''; a.target = '_blank'; a.style.display = 'none';
        doc.body.appendChild(a); a.click();
        after(function () { try { a.remove(); } catch (e) {} }, 100);
        return;
      }
      // 既没有可重放的入口、也拿不到 URL（纯 JS 动态取链）：如实告诉用户，别假装已放行
      try { env.toast('无法获取该下载地址，请在页面内手动重新点击下载'); } catch (e) {}
    };

    // 等后台回执（已把 URL 写入放行名单）后再触发下载，规避「消息未达、onCreated 先取消」的竞态，
    // 否则会出现点了「仍要下载」仍被静默拦截。无法提取 URL 时后台会临时放行本标签兜底。
    const sent = env.msg(
      { type: 'sf-allow-download', url: url, hostname: host, fromPage: true },
      function (resp) {
        // ★ 2026-11-26：后台若已 resume 那条被暂停的下载，就不要再重放（会变成双下载）。
        if (resp && resp.resumed) { try { env.toast('已继续下载'); } catch (e) {} return; }
        trigger();
      }
    );
    if (!sent) trigger();
  }

  /* ---------------------------------------------------------------- 下载器扩展绕过后 */
  function showExt(host, opts) {
    opts = opts || {};
    if (env.byId('sf-dl-ext')) return false;
    // 下载器扩展弹窗：结构由渲染层生成。
    // 注意 filename 可能为空（后台只给了 host），"一个可执行/压缩文件"这类占位语序中英不同，
    // 所以整句必须由词条模板拼 —— 先拼中文再翻译必然留下「from host 的 setup.exe」。
    const html = ui ? ui.extDownloadHtml({ host: host, filename: opts.filename || '' }) : '';

    let overlayRef = null;
    const mounted = env.mount({
      id: 'sf-dl-ext',
      className: 'sf-overlay' + (env.fontMode() === 'smiley' ? ' sf-font-smiley' : ''),
      html: html,
      fallbackLabel: '保持拦截',
      actions: {
        'dl-ext-keep': function () { env.close(overlayRef); },
        'dl-ext-allow': function () {
          env.close(overlayRef);
          env.msg({ type: 'sf-allow-download', url: opts.url || '', hostname: host });
          try { env.toast('已放行，正在重新下载该文件'); } catch (e) {}
        },
        __escape: function () { env.close(overlayRef); }
      },
      onFail: function () {
        try { env.toast('⚠️ 下载拦截弹窗异常，已自动移除遮罩'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return false;
    overlayRef = mounted.overlay;
    env.forceWhiteText(overlayRef, true);
    env.finish(mounted.fb);
    return true;
  }

  return { showBlocked: showBlocked, showExt: showExt };
}


/* ================================================================
 *  历史留档：搬迁前在 main.js 里的旧实现（**不是**当前实现）
 *  保留原因：这段里每一步的顺序都是踩出来的 —— 「先关弹窗再放行」、
 *  「URL 要在恢复入口之前取」、「放行窗口在回放时才打开（不是点击瞬间）」、
 *  「后台回执说已 resume 就别再重放」。改这段之前先读它。
 * ================================================================ */
/*
  // ===== 被拦下载的大弹窗（两个选项） =====
  function showDownloadBlocked(host, opts) {
    opts = opts || {};
    if (NATIVE.byId('sf-dl-blocked')) return;
    // 下载被拦弹窗：结构由 src/ui/components/overlay-download/render.js 生成。
    // 这里只决定「要不要带上『下载器接管』那条提示」—— 那是编排层的开关，不是渲染层的判断。
    const html = _UI ? _UI.downloadBlockedHtml({ host: host, dlMgrNoticeOn: dlMgrNoticeOn }) : '';

  //   const html =
  //     '<div class="sf-card">' + SHIELD_SVG +
  //     '<h2 class="sf-title">下载已被拦截</h2>' +
  //     // ★ 2026-11-30（无头审计）：逐节点替换时，`<b>host</b>` 后面的「的可疑下载文件。」被译成
  //     //   「 suspicious download.」，整句读成「blocked a download from X suspicious download.」。
  //     //   改为按语言整段生成。
  //     '<p class="sf-sub">' + SFBI(
  //       'SilverFoxBlocker 已阻止来自 <b>' + escapeHtml(host) + '</b> 的可疑下载文件。该站点被判定为高风险站点，下载此文件可能使您的设备暴露在风险中。',
  //       'SilverFoxBlocker blocked a suspicious download from <b>' + escapeHtml(host) + '</b>. This site is rated high-risk; downloading this file may expose your device to risk.'
  //     ) + '</p>' +
  //     '<div class="sf-actions">' +
  //     '<button class="sf-btn sf-btn-leave" id="sf-dl-keep" data-sf-act="dl-keep" type="button">保持拦截</button>' +
  //     '<button class="sf-btn sf-btn-continue" id="sf-dl-allow" data-sf-act="dl-allow" type="button">仍要下载</button>' +
  //     '</div>' +
  //     '<p class="sf-foot">仅当您明确信任该文件来源时才选择「仍要下载」。</p>' +
  //     // ★★ 2026-11-27（一·B）：这条**始终显示**，不受「下载器接管提示」开关控制。
  //     //   它描述的是点按钮的后果（浏览器会再下一份），属于操作告知，不是「检测到下载器」的情报。
  //     //   旧实现（仅开关打开时显示一句「可能已接管」，且不提双份）保留在下面：
  //     // (dlMgrNoticeOn ? '<p class="sf-foot">若已安装 IDM、迅雷等下载器，它可能在点击瞬间就绕过扩展拦截…</p>' : '') +
  //     '<p class="sf-foot sf-foot-warn">若已安装第三方下载器，请优先在下载器中取消该任务；若点击「仍要下载（继续下载）」，则浏览器接管下载任务，会导致本次下载两个相同文件。</p>' +
  //     (dlMgrNoticeOn ? '<p class="sf-foot">IDM / 迅雷 / NDM / FDM 等会在点击瞬间就抓取链接并由原生进程下载，本扩展拦不住它们；「保持拦截」只阻止浏览器这一路。</p>' : '') +
  //     '</div>';
    let overlayRef = null;
    const mounted = sfMountOverlay({
      id: 'sf-dl-blocked',
      className: 'sf-overlay' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : ''),
      html: html,
      fallbackLabel: '保持拦截',
      actions: {
        'dl-keep': function () { closeEl(overlayRef); },
        'dl-allow': function () {
          closeEl(overlayRef);
          // URL 要在「恢复入口」之前取：被禁用的 <a> 其 href 已被摘到 data-sf-original-href，
          // getEntryDownloadUrl 现在两处都认（见 2026-11-19 的兜底分支）。
          const url = (absolutizeUrl(opts.url) || getEntryDownloadUrl(opts.target) || '').trim();
          // 触发本页实际下载：优先恢复入口后重放它的原始点击（保留站内 JS 行为 / 鉴权上下文），
          // 其次用 <a> 兜底打开真实 URL。
          const trigger = function () {
            // ★ 2026-11-19：放行窗口必须在这里才打开 —— sendMessage 回执是异步的，
            //   若在点击瞬间就 allowNextAction(700)，后台稍慢一点窗口就过期，重放又被拦。
            allowNextAction(1500);
            const t = opts.target;
            if (t) {
              // 把 href / disabled / click / onclick 一次性还回去，否则「重放」只是空转
              try { restoreEntryHandlers(t); } catch (e) {}
              const fn = (typeof t.click === 'function') ? t.click : null;
              if (fn) {
                try { fn.call(t); return; } catch (e) {}
              }
            }
            if (url) {
              const a = document.createElement('a');
              a.href = url; a.download = ''; a.target = '_blank'; a.style.display = 'none';
              document.body.appendChild(a); a.click();
              setTimeout(function () { try { a.remove(); } catch (e) {} }, 100);
              return;
            }
            // 既没有可重放的入口、也拿不到 URL（纯 JS 动态取链）：如实告诉用户，别假装已放行
            try { showToast('无法获取该下载地址，请在页面内手动重新点击下载'); } catch (e) {}
          };
          if (HOST.runtime && HOST.runtime.sendMessage) {
            try {
              // 等后台回执（已把 URL 写入放行名单）后再触发下载，规避「消息未达、onCreated 先取消」的竞态，
              // 否则会出现点了「仍要下载」仍被静默拦截。无法提取 URL 时后台会临时放行本标签兜底。
              HOST.runtime.sendMessage(
                { type: 'sf-allow-download', url: url, hostname: host, fromPage: true },
                function (resp) {
                  try { void HOST.runtime.lastError; } catch (e) {}
                  // ★ 2026-11-26：后台若已 resume 那条被暂停的下载，就不要再重放（会变成双下载）。
                  if (resp && resp.resumed) { showToast('已继续下载'); return; }
                  trigger();
                }
              );
              return;
            } catch (e) {}
          }
          trigger();
        },
        __escape: function () { closeEl(overlayRef); }
      },
      onFail: function () {
        try { showToast('⚠️ 下载拦截弹窗异常，已自动移除遮罩'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return;
    overlayRef = mounted.overlay;
    // 页面级拦截即构成一次「下载被拦截」事件：后台未走 chrome.downloads 取消流程，
    // 故在此主动补计「拦截下载次数」并把载荷域名写入自动学习的下载黑名单。
    // 后台 sf-download-blocked 消息路径（fromBackground）已由 cancelDownload 计过数，跳过避免重复。
    if (!opts.fromBackground) recordBlockedDownload(host, extractBlockUrl(opts));
    forceWhiteText(overlayRef, true);
    sfFinishOverlay(mounted.fb);
  }


  // ===== 下载器扩展「绕过下载」拦截 → 询问放行 =====
  // 迅雷/IDM 等下载器扩展发起的高危下载被后台拦下后，弹此窗询问用户是否放行。
  // 「放行」复用 sf-allow-download 链路：加入会话放行名单并由后台重新触发下载。
  function showExtDlConfirm(host, opts) {
    opts = opts || {};
    if (NATIVE.byId('sf-dl-ext')) return;
    // ★ 2026-11-30（无头审计）：这段原来是「…来自 <b>host</b> 的 <b>文件</b>。」，
    //   ` 的 ` 和 `。` 各自是纯文本节点，词典里没有单字「的」，于是英文界面里
    //   留下「…from host 的 setup.exe。」。改为按语言整段生成，<b> 只用于强调。
    // 下载器扩展弹窗：结构由渲染层生成。
    // 注意 fn 可能为空（后台只给了 host），"一个可执行/压缩文件"这类占位语序中英不同，
    // 所以整句必须由词条模板拼 —— 先拼中文再翻译必然留下「from host 的 setup.exe」。
    const html = _UI ? _UI.extDownloadHtml({ host: host, filename: opts.filename || '' }) : '';

  //   const fnRaw = opts.filename ? escapeHtml(String(opts.filename).slice(0, 120)) : '';
  //   const hostRaw = escapeHtml(String(host || '未知站点'));
  //   const subHtml = SFBI(
  //     '检测到已安装的下载器扩展（如迅雷 / IDM 等）试图绕过浏览器，直接抓取来自 <b>' + hostRaw + '</b> 的 '
  //       + (fnRaw ? '<b>' + fnRaw + '</b>' : '一个可执行/压缩文件')
  //       + '。<br>此类“绕过浏览器”的下载不受浏览器安全机制约束，SilverFoxBlocker 已将其拦截。',
  //     'A downloader extension (Xunlei / IDM etc.) tried to bypass the browser and grab '
  //       + (fnRaw ? '<b>' + fnRaw + '</b>' : 'an executable or archive file')
  //       + ' from <b>' + hostRaw + '</b>.<br>Downloads that bypass the browser are not covered by the browser\'s safety checks, so SilverFoxBlocker blocked it.'
  //   );
  //   const html =
  //     '<div class="sf-card">' + SHIELD_SVG +
  //     '<h2 class="sf-title">已拦截可疑下载（下载器扩展）</h2>' +
  //     '<p class="sf-sub">' + subHtml + '</p>' +
  //     '<div class="sf-actions">' +
  //     '<button class="sf-btn sf-btn-leave" id="sf-dl-ext-keep" data-sf-act="dl-ext-keep" type="button">保持拦截</button>' +
  //     '<button class="sf-btn sf-btn-continue" id="sf-dl-ext-allow" data-sf-act="dl-ext-allow" type="button">我信任此文件，放行</button>' +
  //     '</div>' +
  //     '<p class="sf-foot">仅当您明确信任该文件来源时才放行；放行后本次下载将重新发起。</p>' +
  //     '</div>';
    let overlayRef = null;
    const mounted = sfMountOverlay({
      id: 'sf-dl-ext',
      className: 'sf-overlay' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : ''),
      html: html,
      fallbackLabel: '保持拦截',
      actions: {
        'dl-ext-keep': function () { closeEl(overlayRef); },
        'dl-ext-allow': function () {
          closeEl(overlayRef);
          try {
            if (HOST.runtime && HOST.runtime.sendMessage)
              HOST.runtime.sendMessage({ type: 'sf-allow-download', url: opts.url || '', hostname: host });
          } catch (e) {}
          showToast('已放行，正在重新下载该文件');
        },
        __escape: function () { closeEl(overlayRef); }
      },
      onFail: function () {
        try { showToast('⚠️ 下载拦截弹窗异常，已自动移除遮罩'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return;
    overlayRef = mounted.overlay;
    forceWhiteText(overlayRef, true);
    sfFinishOverlay(mounted.fb);
  }



*/
