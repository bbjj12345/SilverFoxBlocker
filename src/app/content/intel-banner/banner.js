/*
 * src/app/content/intel-banner/banner.js —— 威胁情报 / 本地名单横幅
 *
 * 原来这是 content.js 中间约 400 行的一段（queryAndShowThreatIntel / renderIntelBanners /
 * appendIntelBanner / 四份本地名单的入口）。5.22 整块搬到 app 层，逻辑逐行照抄。
 *
 * 它只做两件事：
 *   ① 问后台「这个域名/网址有没有被情报源判恶意」，把结果画成横幅；
 *   ② 本地名单（OpenPhish / PhishDestroy / HaGeZi / 两份 AdBlock 风险表）命中时画一条简单横幅。
 * 横幅的容器与排序不归它管 —— 那是 banner-stack 的职责（cloud-update 也共用同一套）。
 *
 * 端口（零 import）：
 *   doc / loc       document / location
 *   stack           banner-stack 的实例（ensure / position / insertSorted / ORDER / STACK_ID）
 *   ui              渲染层（SF_UI）；为 null 时降级成「不画横幅」而不是崩
 *   send(msg)       发消息，返回 Promise（后台 sf-intel-query）
 *   log(...)        诊断日志
 *   after(fn, ms)   setTimeout
 */
export function createIntelBanner(env) {
  const doc = env.doc;
  const loc = env.loc;
  const stackApi = env.stack;
  const ui = env.ui;
  const send = env.send;
  const log = env.log;
  const after = env.after;

  /* ★ 5.31：最近一次画出来的内容（切语言重画用）。
     切语言不再重跑分析，所以情报查询也不会重发 —— 这里必须自己记住「画过什么」，
     否则重画时横幅会凭空消失（用户看到的是「切了个语言，情报警告没了」）。
     · lastIntel  后台返回的那组结果（原样存，文案在 render 里按当前语言生成）
     · lastSimple 本地名单命中（含 host 与 rank），同理 */
  let lastIntel = null;
  const lastSimple = [];
  /* 缓存跟着「容器实例」走：换路由时容器被清掉重建，实例变了就把缓存一起丢掉，
     否则重画会把上一路由的横幅搬回来。 */
  let lastStack = null;

  /**
   * 问后台要情报，命中就画横幅。
   *
   * 设计要点：
   *  · 只在后台判定为恶意时才画（后台已过滤未检出的源）；
   *  · 把完整 URL 一并传过去：VirusTotal 对「域名」与「网址」分开统计，
   *    钓鱼站常在 URL 端点被标红；
   *  · 容器已存在就跳过（SPA 重跑不重复渲染）。
   */
  function queryAndShow(host) {
    if (doc.getElementById(stackApi.STACK_ID)) return;
    const pageUrl = (loc && loc.href) ? loc.href : '';
    log('[SilverFoxBlocker][情报] 已向后台发起威胁情报查询：' + host + '（URL=' + pageUrl + '）');
    send({ type: 'sf-intel-query', hostname: host, url: pageUrl }).then(function (resp) {
      try {
        if (!resp || !Array.isArray(resp.results)) {
          log('[SilverFoxBlocker][情报] 查询无有效响应（可能后台未启用情报源 / VirusTotal Key 缺失 / 扩展被重载）：', resp);
          return;
        }
        if (resp.results.length > 0) {
          log('[SilverFoxBlocker][情报] 域名 ' + host + ' 命中恶意情报源，渲染横幅：', resp.results);
          render(resp.results);
        } else {
          // 无命中：区分「VT 判安全」与「查询出错 / Key 无效」，给出明确提示
          const errs = Array.isArray(resp.errors) ? resp.errors : [];
          if (errs.length > 0) {
            errs.forEach(function (e) {
              const name = e.name || e.id || '情报源';
              if (e.status === 401 || e.status === 403) {
                log('[SilverFoxBlocker][情报] ⚠ ' + name + ' 查询失败：HTTP ' + e.status + ' —— API Key 无效或权限不足，请到「规则与名单」核对 VirusTotal Key。当前域名判定不可信，未显示横幅。');
              } else if (e.reason === 'no_key') {
                log('[SilverFoxBlocker][情报] ℹ ' + name + ' 未配置 Key，已跳过查询。');
              } else if (e.reason === 'network') {
                log('[SilverFoxBlocker][情报] ⚠ ' + name + ' 网络请求失败：' + (e.detail || '') + '（可能网络受限或 virustotal.com 不可达）。');
              } else {
                log('[SilverFoxBlocker][情报] ⚠ ' + name + ' 查询失败：HTTP ' + (e.status || '?') + '（' + (e.reason || 'unknown') + '）。');
              }
            });
          } else {
            log('[SilverFoxBlocker][情报] 域名 ' + host + ' 未被任何"已启用"情报源判为恶意（情报源总开关启用=' + resp.enabled + '，VirusTotal 域名分析返回 0 检出），按设计不显示横幅');
          }
        }
      } catch (e) {}
    }).catch(function () { log('[SilverFoxBlocker][情报] 查询异常（后台未响应或扩展被重载）'); });
  }

  /** 给横幅挂上「知道了」（淡出 → 移除 → 容器空了就回收） */
  function wireClose(banner, stack) {
    const btn = banner.querySelector('[data-sf-ib-close]');
    if (!btn) return;
    btn.addEventListener('click', function () {
      banner.classList.add('sf-closing');
      after(function () {
        try { banner.remove(); } catch (e) {}
        stackApi.dropIfEmpty(stack);
      }, 280);
    });
  }

  /**
   * 按结果顺序（后台已按 provider order 排序：VT→URLhaus→NetAPI→GSB）渲染一组横幅。
   * 每源一条、自上而下堆叠；未检出的源不渲染，后续源自动上移补位（无空隙）。
   *
   * ★ 不能用「容器已存在」判重：OpenPhish / PhishDestroy / HaGeZi 的黑名单查询走内存，
   *   通常比第三方情报先返回、先建好容器；旧逻辑此时直接 return，会把供应商横幅整批吞掉。
   *   改为按「来源 + 文案」逐条去重。
   */
  function render(results) {
    if (!results || !results.length) return;
    const stack = stackApi.ensure();
    if (!stack) return;
    if (stack !== lastStack) { lastStack = stack; lastIntel = null; lastSimple.length = 0; }
    lastIntel = results;
    if (!stack._sfKeys) stack._sfKeys = new Set();

    results.forEach(function (r, ri) {
      // 配色：低置信度（VT 误报 / URLhaus·NetAPI 历史记录）用琥珀色，
      // VT「请提高警惕」用更深的警示红，其余用默认红粉。
      const extraCls = [];
      if (r.vtLevel === 'fp') extraCls.push('sf-soft');
      if (r.stale) extraCls.push('sf-soft');
      if (r.vtLevel === 'alert') extraCls.push('sf-vt-alert');
      // 去重键用「正文」，而正文由渲染层按当前语言生成 —— 同一语言下语义相同即同一条。
      const textStr = ui ? ui.intelBannerText(r) : String(r.verdictText || r.name || '');
      const key = 'intel|' + (r.name || '') + '|' + textStr + '|' + (r.detail || '');
      if (stack._sfKeys.has(key)) return;   // 已渲染过同一结论 → 跳过
      stack._sfKeys.add(key);

      const banner = doc.createElement('div');
      banner.className = 'sf-intel-banner' + (extraCls.length ? ' ' + extraCls.join(' ') : '');
      // 结构（正文 / 副行 / 详情按钮 / 知道了 / 明细面板 / 提醒语 / GSB 归因）全部由渲染层生成。
      // 注意：内部字段来自第三方 API，渲染层已逐个转义。
      banner.innerHTML = ui ? ui.intelBannerHtml(r) : '';

      // 交互留在编排层：展开/收起要改按钮文案并重排容器位置，关闭要做淡出与容器回收。
      const panel = banner.querySelector('[data-sf-ib-detail-panel]') || banner.querySelector('.sf-ib-detail');
      const toggle = banner.querySelector('[data-sf-ib-detail]');
      if (toggle && panel) {
        toggle.addEventListener('click', function (ev) {
          try { ev.stopPropagation(); } catch (e) {}
          const open = panel.classList.toggle('sf-ib-detail-open');
          toggle.textContent = ui ? ui.detailToggleLabel(open) : toggle.textContent;
          toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
          // 展开后横幅变高，重新对齐容器（避免遮挡顶部提示条）
          stackApi.position(stack);
        });
      }
      wireClose(banner, stack);
      // 第三方情报固定排在最上面（rank 1~4），给并行到达的本地名单横幅让出下方位置
      stackApi.insertSorted(stack, banner, stackApi.ORDER.intel + (ri || 0));
    });

    // 容器本身、以及「跟随 .sf-banner/.sf-hint 下移」的观察器都由 stack.ensure() 负责，
    // 这里只补充一次定位，避免重复建观察器。
    stackApi.position(stack);
  }

  /**
   * 往容器里追加一条简单横幅（正文 + 「知道了」）。
   * 幂等：同一容器内相同 class + 相同文案只保留一条（run 重跑 / SPA 重判 / 多次名单回包
   * 都不会再叠出两条一模一样的横幅）。用户点「知道了」关掉后也不会被再次打扰。
   */
  function appendSimple(cls, textStr, rank) {
    const stack = stackApi.ensure();
    if (!stack) return;
    if (stack !== lastStack) { lastStack = stack; lastIntel = null; lastSimple.length = 0; }
    if (!stack._sfKeys) stack._sfKeys = new Set();
    const key = cls + '|' + textStr;
    if (stack._sfKeys.has(key)) return;
    stack._sfKeys.add(key);
    lastSimple.push({ cls: cls, text: textStr, rank: rank });
    const banner = doc.createElement('div');
    banner.className = 'sf-intel-banner ' + cls;
    // 正文 / 「知道了」/ 末行提醒语 由渲染层生成
    banner.innerHTML = ui ? ui.simpleBannerHtml(textStr) : '';
    wireClose(banner, stack);
    stackApi.insertSorted(stack, banner, rank);
    stackApi.position(stack);
  }

  /* ---------------- 四份本地名单的入口（各一行，文案与旧实现逐字一致） ---------------- */

  function renderOpenPhish(host) {
    appendSimple('sf-openphish', 'OpenPhish 已将其拉黑（' + host + ' 命中本地钓鱼黑名单）', stackApi.ORDER.openphish);
  }

  function renderPhishDestroy(host) {
    appendSimple('sf-phishdestroy', 'PhishDestroy 已将其拉黑（' + host + ' 命中本地钓鱼黑名单）', stackApi.ORDER.phishdestroy);
  }

  // 与上面两条同色，文案里已标明来源
  function renderHaGeZi(host) {
    appendSimple('sf-hagezi', "HaGeZi's TIF 已将其拉黑（" + host + ' 命中本地威胁情报黑名单）', stackApi.ORDER.hagezi);
  }

  /**
   * 两份 AdBlock 风险名单（uBlock Origin Badware risks / Dandelion Sprout Anti-Malware）：
   * 它们的定位是「有据可查的高风险站点」，不是说每个页面都已被确认挂马，所以用「判定为高风险」
   * 而不是「已将其拉黑」；配色与 TIF 完全一致（同一套青蓝），靠文案区分来源。
   */
  const ADLIST_INFO = {
    badware: { cls: 'sf-ublock', order: stackApi.ORDER.badware, name: 'uBlock Origin - Badware risks' },
    dsam: { cls: 'sf-dsam', order: stackApi.ORDER.dsam, name: "Dandelion Sprout's Anti-Malware List" }
  };

  function renderAdList(id, host) {
    const info = ADLIST_INFO[id];
    if (!info) return;
    appendSimple(info.cls, info.name + ' 已将 ' + host + ' 判定为高风险站点', info.order);
  }

  /**
   * 按当前语言重画所有已知横幅（5.31 切语言用）。
   * 先清容器与去重键，再按缓存重放：情报走 render（正文由 ui.intelBannerText 现生成），
   * 本地名单走 appendSimple（正文里的「已将…判定为高风险」由内容语言层翻译）。
   * 没画过任何横幅时直接返回 —— 不要为了重画而建一个空容器。
   */
  function rerender() {
    if (!lastIntel && !lastSimple.length) return;
    if (!stackApi.clear()) return;   // 容器不在了（被页面清掉 / 从没建过）
    if (lastIntel && lastIntel.length) render(lastIntel);
    for (let i = 0; i < lastSimple.length; i++) {
      const s2 = lastSimple[i];
      appendSimple(s2.cls, s2.text, s2.rank);
    }
  }

  return {
    rerender: rerender,
    queryAndShow: queryAndShow,
    render: render,
    appendSimple: appendSimple,
    renderOpenPhish: renderOpenPhish,
    renderPhishDestroy: renderPhishDestroy,
    renderHaGeZi: renderHaGeZi,
    renderAdList: renderAdList,
    ADLIST_INFO: ADLIST_INFO
  };
}
