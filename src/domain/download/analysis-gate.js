/*
 * src/domain/download/analysis-gate.js —— 分析闸门状态机（补 4.2 手势时序）
 *
 * 来源：background.js 原 440-445（_anyAnalyzingTab）与 5213-5335（闸门 8 函数）。
 * 这是「检测未出结论先默认拒绝该标签全部下载」的状态机：
 *   analyzing = 内容脚本尚未回传判定 → 下载先暂停挂起
 *   safe      = 判定安全 → 恢复同一条下载
 *   danger    = 判定危险 → 取消挂起下载并弹警告
 *
 * 为什么放领域层：这组函数只做状态转移，零 CJK、零宿主 API，能在 Node 里裸跑单测。
 * 状态对象（analysisState / heldDownloads / reissuedUrls / analysisTimers）与
 * lastTopUrl 都是 single source，仍由编排层持有并以引用注入 —— 本模块不拥有它们。
 * 副作用（safeTabMsg / dlLearn / pause / resume / cancelAndErase / download / timer）
 * 全部是注入的回调：删掉本模块，编排层只是少一次 createAnalysisGate 调用，
 * 状态对象与副作用函数原封不动（C-0：删一个模块另一个不用改代码）。
 *
 * 边界：只负责闸门状态机本身。名单判定、跳转链污染、SPA 记账都在别处，互不 import。
 */
'use strict';

export function createAnalysisGate(opts) {
  // ---- 注入的 single-source 状态（对象引用，本模块只改内容不重新赋值）----
  const analysisState = opts.state.analysisState;
  const heldDownloads = opts.state.heldDownloads;
  const reissuedUrls = opts.state.reissuedUrls;
  const analysisTimers = opts.state.analysisTimers;
  const lastTopUrl = opts.lastTopUrl;

  // ---- 注入的纯取值函数与副作用端口 ----
  const parseHost = opts.parseHost;
  const safeTabMsg = opts.safeTabMsg;
  const dlLearn = opts.dlLearn;
  const pauseDownload = opts.pauseDownload;
  const resumeDownload = opts.resumeDownload;
  const cancelAndErase = opts.cancelAndErase;
  const download = opts.download;
  const setTimeoutFn = opts.setTimeout;
  const clearTimeoutFn = opts.clearTimeout;
  const timeoutMs = opts.timeoutMs;

  /** 取任一仍在「分析中」的标签页 id（顺序遍历对象键，命中即返回）。 */
  function anyAnalyzingTab() {
    try {
      for (const id in analysisState) if (analysisState[id] === 'analyzing') return Number(id);
    } catch (e) {}
    return null;
  }

  /** tabId 缺失时（匿名下载 / window.open），用 initiator/referrer 反查正在分析的标签。 */
  function analyzingTabBySource(item) {
    try {
      const src = (item && (item.initiator || item.referrer)) || '';
      if (!src) return null;
      let h = '';
      try { h = new URL(src).hostname.toLowerCase(); } catch (e) { return null; }
      if (!h) return null;
      for (const id in analysisState) {
        if (analysisState[id] !== 'analyzing') continue;
        const top = lastTopUrl[id] ? parseHost(lastTopUrl[id]) : '';
        if (top && top === h) return Number(id);
      }
    } catch (e) {}
    return null;
  }

  /** 挂起该标签的下载：记入表并暂停同一条下载（条目留在下载栏显示「已暂停」）。 */
  function hold(tabId, item) {
    if (!heldDownloads[tabId]) heldDownloads[tabId] = [];
    heldDownloads[tabId].push({ id: item.id, url: item.url, filename: item.filename });
    pauseDownload(item.id);
  }

  /** 判定安全后的重放（现行规则已不调用，保留供回滚）：blob/data 提示手动，其余静默重下。 */
  function flush(tabId) {
    const held = heldDownloads[tabId];
    if (!held || !held.length) return;
    delete heldDownloads[tabId];
    held.forEach(function (h) {
      if (!h.url) return;
      if (/^(blob:|data:)/i.test(h.url)) {
        try { safeTabMsg(tabId, { type: 'sf-download-allow-failed', url: h.url }); } catch (e2) {}
        return;
      }
      reissuedUrls.add(h.url);
      try { download({ url: h.url, filename: h.filename || '', saveAs: false }); } catch (e) {}
    });
  }

  /** 放弃挂起下载并提示「已取消」（现行规则已不调用，保留供回滚）。 */
  function drop(tabId, reason) {
    const held = heldDownloads[tabId];
    if (!held || !held.length) { delete heldDownloads[tabId]; return 0; }
    const n = held.length;
    delete heldDownloads[tabId];
    try { safeTabMsg(tabId, { type: 'sf-held-dropped', count: n, reason: reason || '' }); } catch (e) {}
    return n;
  }

  /** 超时未出结论：保持「已暂停」，只提示用户自己决定恢复还是删掉。 */
  function keepPaused(tabId) {
    const held = heldDownloads[tabId];
    if (!held || !held.length) { delete heldDownloads[tabId]; return 0; }
    const n = held.length;
    delete heldDownloads[tabId];
    try { safeTabMsg(tabId, { type: 'sf-held-timeout', count: n }); } catch (e) {}
    return n;
  }

  /** 内容脚本回传判定：danger 取消挂起 + 入库 + 弹警告；safe 恢复同一条下载。 */
  function resolve(tabId, level) {
    if (analysisTimers[tabId]) { clearTimeoutFn(analysisTimers[tabId]); delete analysisTimers[tabId]; }
    const danger = (level === 'danger');
    analysisState[tabId] = danger ? 'danger' : 'safe';
    if (danger) {
      const held = heldDownloads[tabId];
      if (held && held.length) {
        held.forEach(function (h) {
          try { dlLearn(h.url, { filename: h.filename, from: lastTopUrl[tabId] ? parseHost(lastTopUrl[tabId]) : '' }); } catch (e) {}
          try { safeTabMsg(tabId, { type: 'sf-download-blocked', host: parseHost(h.url), url: h.url, filename: h.filename }); } catch (e) {}
          cancelAndErase(h.id);
        });
      }
      delete heldDownloads[tabId];
    } else {
      const held = heldDownloads[tabId];
      delete heldDownloads[tabId];
      if (held && held.length) {
        held.forEach(function (h) { resumeDownload(h.id, function () {}); });
        try { safeTabMsg(tabId, { type: 'sf-held-resumed', count: held.length }); } catch (e) {}
      }
    }
  }

  /** 页面提交/SPA 换路由时起闸：analysisState='analyzing' + 超时兜底。 */
  function arm(tabId) {
    analysisState[tabId] = 'analyzing';
    if (analysisTimers[tabId]) clearTimeoutFn(analysisTimers[tabId]);
    analysisTimers[tabId] = setTimeoutFn(function () {
      if (analysisState[tabId] === 'analyzing') {
        analysisState[tabId] = 'safe';
        keepPaused(tabId);
      }
      delete analysisTimers[tabId];
    }, timeoutMs);
  }

  return {
    anyAnalyzingTab: anyAnalyzingTab,
    analyzingTabBySource: analyzingTabBySource,
    hold: hold,
    flush: flush,
    drop: drop,
    keepPaused: keepPaused,
    resolve: resolve,
    arm: arm
  };
}
