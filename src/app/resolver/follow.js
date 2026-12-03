/*
 * src/app/resolver/follow.js —— 解析器跟随：开隐身探测标签、观察跳转、入库（5.20）
 *
 * 背景（2026-11-20 方案 A）：银狐的「下载」按钮往往不是直链，而是同源的解析器端点，
 * 真正的载荷域名藏在 302 / Refresh / JS 跳转里，DOM 上完全看不到。页面判危后禁用下载入口，
 * 用户连 hover 都看不到目标地址 —— 自定义黑名单与自动学习都拿不到它。
 *
 * 做法：开一个**不可见标签页**访问解析器 URL，用 webRequest **只观察不阻塞**地盯这个 tab 的请求；
 * 一旦跳到与落地页不同的注册域，就认定那是隐藏分发域 → 写入下载黑名单 → 立刻关掉探测标签页。
 *   · 用真实标签页而不是 fetch：UA / Referer / Cookie / token 时效全部天然一致；
 *   · 不合成点击，因此不涉及 isTrusted；
 *   · 5s 超时；同一解析器 URL 60s 内只探一次。
 *
 * 四个观察器缺一不可（都是踩过坑补的）：
 *   onBeforeRequest  主文档跳域 = 解析结果；子请求跨域且「像下载物」= XHR 取回的载荷
 *   onBeforeRedirect 302 的下一跳在这里是明文，且 Chromium/Firefox 都实现；
 *                    Firefox 的 DownloadItem 没有 finalUrl，没有这条就会把 goto 端点学成载荷域
 *   tabs.onUpdated   兜底：webRequest 因权限/时机漏掉时也能收网
 *   tabs.onRemoved   用户手动关 / 崩溃 → 清记录，避免泄漏
 *
 * 端口注入：tabs / webRequest / now / setTimeout / clearTimeout / settingsPeek /
 *   parseHost / regDomain / classifyLink / learn / notifyTab / redirectLearnCandidate / log。
 */
import { looksLikePayload, isSameSite } from '../../domain/resolver/index.js';

export const RESOLVER_TIMEOUT_MS = 5000;
export const RESOLVER_DEDUPE_MS = 60 * 1000;

export function createResolverFollow(env) {
  const tabs = env.tabs;
  const webRequest = env.webRequest;
  const now = env.now || function () { return Date.now(); };
  const schedule = env.setTimeout;
  const unschedule = env.clearTimeout;
  const settingsPeek = env.settingsPeek || function () { return null; };
  const parseHost = env.parseHost;
  const regDomain = env.regDomain;
  const classifyLink = env.classifyLink;
  const learn = env.learn;                       // 入库（dlBlacklistAdd）
  const notifyTab = env.notifyTab;               // 通知发起页
  const redirectLearnCandidate = env.redirectLearnCandidate;  // 无 probe 时的 302 提前学习
  const log = env.log || function () {};

  const probes = new Map();   // probeTabId -> { fromHost, fromReg, url, started, srcTabId, timer, seen }
  const recent = new Map();   // 解析器 URL -> 最近一次探测时间

  function regOf(host) {
    try { return regDomain(String(host || '').toLowerCase()); } catch (e) { return ''; }
  }

  /** 结束一次探测：关标签页、必要时入库、通知发起页。返回是否命中。 */
  function end(tabId, hitHost, hitUrl, reason) {
    const p = probes.get(tabId);
    if (!p) return false;
    probes.delete(tabId);
    try { unschedule(p.timer); } catch (e) {}
    try { tabs.remove(tabId); } catch (e) {}

    /* 命中域与探测起点同注册域 → 那不是载荷，是解析器自己（v1.16.12 的真实故障，见 domain） */
    if (hitHost && isSameSite(hitHost, p.fromReg, regOf)) {
      log('[resolver] 同域命中已忽略：' + hitHost + '（起点 ' + p.url + '，' + (reason || '') + '）');
      hitHost = '';
      hitUrl = '';
      reason = (reason ? reason + '+' : '') + 'same-site';
    }
    if (hitHost) {
      // 与页面级拦截同一条学习链路：受保护域名（GitHub/微软/官方/用户白名单）由 learn 内部排除
      try { learn(hitHost, { filename: '', from: p.fromHost, via: 'resolver' }); } catch (e) {}
      if (p.srcTabId != null) {
        try { notifyTab(p.srcTabId, { type: 'sf-resolver-hit', host: hitHost, url: hitUrl || '', from: p.fromHost }); } catch (e) {}
      }
      log('[resolver] 命中 ' + hitHost + '（' + reason + '），来源 ' + p.url);
    } else {
      log('[resolver] 未命中/超时（' + reason + '）：' + p.url);
    }
    return !!hitHost;
  }

  /** 发起一次跟随。返回 {ok, started} / {ok:true, skipped} / {ok:false, reason} */
  function follow(url, srcTabId) {
    /* 设置项 resolverFollow（设置 → 拦截行为 → 运行时取链探测，默认开）。
       内容脚本已在入口判过一次，这里再判一次：万一有其它调用方或旧版内容脚本，
       也不会在用户明确关闭后仍然去开探测标签页。 */
    try {
      const sc = settingsPeek();
      if (sc && sc.resolverFollow === false) return { ok: false, reason: 'disabled' };
    } catch (e) {}

    let abs = '';
    try { abs = new URL(String(url || '')).href; } catch (e) { return { ok: false, reason: 'bad-url' }; }
    if (!/^https?:/i.test(abs)) return { ok: false, reason: 'not-http' };

    const t = now();
    const prev = recent.get(abs);
    if (prev && t - prev < RESOLVER_DEDUPE_MS) return { ok: true, skipped: 'recent' };
    recent.set(abs, t);
    // 顺手清理过期去重记录，避免长期占用内存
    recent.forEach(function (ts, k) {
      if (t - ts > RESOLVER_DEDUPE_MS) recent.delete(k);
    });

    const fromHost = parseHost(abs);
    const fromReg = regOf(fromHost);
    if (!fromHost || !fromReg) return { ok: false, reason: 'bad-host' };

    try {
      /* 先开 about:blank 再 update：保证 webRequest 监听器一定能在导航开始前拿到 probe 记录，
         否则极快的第一跳可能在 tabs.create 回调之前就发出（竞态）。 */
      tabs.create({ url: 'about:blank', active: false }, function (tab) {
        const err = env.runtime && env.runtime.lastError;
        if (err || !tab || tab.id == null) return;
        const tabId = tab.id;
        const probe = {
          fromHost: fromHost, fromReg: fromReg, url: abs,
          started: now(), srcTabId: (srcTabId == null ? null : srcTabId), timer: null, seen: 0
        };
        probe.timer = schedule(function () { end(tabId, '', '', 'timeout'); }, RESOLVER_TIMEOUT_MS);
        probes.set(tabId, probe);
        log('[resolver] 开始探测（tab ' + tabId + '）：' + abs);
        try {
          tabs.update(tabId, { url: abs }, function () { void (env.runtime && env.runtime.lastError); });
        } catch (e) { end(tabId, '', '', 'update-failed'); }
      });
    } catch (e) { return { ok: false, reason: 'create-failed' }; }
    return { ok: true, started: true };
  }

  /** 注册四个观察器。必须在 service worker 第一轮同步执行里调用（MV3 事件注册要求）。 */
  function install() {
    try {
      if (webRequest && webRequest.onBeforeRequest) {
        webRequest.onBeforeRequest.addListener(function (d) {
          const p = probes.get(d.tabId);
          if (!p || !d.url) return;
          // 前 12 条请求打日志，便于判断探测标签到底有没有真正发出去
          p.seen = (p.seen || 0) + 1;
          if (p.seen <= 12) log('[resolver] 观察 #' + p.seen + ' ' + d.type + ' ' + d.url);
          const h = parseHost(d.url);
          if (!h) return;
          const reg = regOf(h);
          if (!reg) return;
          // ① 主文档跳到别的注册域 = 解析结果（302 / meta refresh / location= 最终都会走到这里）
          if (d.type === 'main_frame') {
            if (reg !== p.fromReg) end(d.tabId, h, d.url, 'main_frame');
            return;
          }
          // ② 解析器用 XHR/fetch 取回地址：只认跨注册域且「像下载物」的，避免把统计/广告当载荷
          if (reg !== p.fromReg && looksLikePayload(d.url, classifyLink)) {
            end(d.tabId, h, d.url, 'subresource');
          }
        }, { urls: ['<all_urls>'], types: ['main_frame', 'xmlhttprequest', 'other', 'script'] }, []);
      }
    } catch (e) {}

    try {
      if (webRequest && webRequest.onBeforeRedirect) {
        webRequest.onBeforeRedirect.addListener(function (d) {
          const p = probes.get(d.tabId);
          if (p && d.redirectUrl) {
            const h = parseHost(d.redirectUrl);
            const reg = regOf(h);
            // 同注册域的下一跳（a.example.com → dl.example.com）不是载荷，继续跟
            log('[resolver] 跳转 ' + d.url + ' → ' + d.redirectUrl + '（' + d.statusCode + '）');
            if (!h || !reg) return;
            if (reg !== p.fromReg) end(d.tabId, h, d.redirectUrl, 'before-redirect');
            return;
          }
          /* 没有探测标签页时的兜底学习：它比 downloads.onCreated 早一整轮（下载项还没创建），
             也不依赖 tabId 是否有效。这里只「学习」，不阻断当前这一跳。 */
          if (!redirectLearnCandidate) return;
          const c = redirectLearnCandidate(d);
          if (!c) return;
          log('[dl-learn] 302 提前学习 ' + c.url + ' → ' + c.redirectUrl);
          try { learn(c.url, { from: c.from, via: 'before-redirect' }); } catch (e) {}
        }, { urls: ['<all_urls>'] }, []);   // 不限制 types，避免 object/media 等归类漏掉
      }
    } catch (e) {}

    try {
      if (tabs && tabs.onUpdated) {
        tabs.onUpdated.addListener(function (tabId, info) {
          const p = probes.get(tabId);
          if (!p) return;
          const u = String((info && info.url) || '');
          if (!u) return;
          const h = parseHost(u);
          const reg = regOf(h);
          if (h && reg && reg !== p.fromReg) end(tabId, h, u, 'tab-updated');
        });
      }
    } catch (e) {}

    try {
      if (tabs && tabs.onRemoved) {
        tabs.onRemoved.addListener(function (tabId) {
          const p = probes.get(tabId);
          if (!p) return;
          try { unschedule(p.timer); } catch (e) {}
          probes.delete(tabId);
        });
      }
    } catch (e) {}
  }

  /** 这个标签页是不是我们的探测页（onCreated 用它跳过「探测标签自己的下载」） */
  function isProbe(tabId) { return probes.has(tabId); }

  return {
    follow: follow,
    end: end,
    install: install,
    isProbe: isProbe,
    // 测试用
    _probes: probes,
    _recent: recent
  };
}
