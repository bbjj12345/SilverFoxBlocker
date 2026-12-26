/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/collect.js（+ src/platform/collect/**）
 *    构建：node build/build.mjs
 *    版本：3.25.15
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleCollect = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/entries/collect.js
  var collect_exports = {};
  __export(collect_exports, {
    API: () => API
  });

  // src/platform/collect/classify.js
  function isExecutableScript(el) {
    const t = el && el.getAttribute && (el.getAttribute("type") || "") || "";
    const lt = t.toLowerCase().trim();
    if (!lt) return true;
    return /^(text\/javascript|application\/javascript|module)$/.test(lt);
  }
  function isDownloadLink(url, classifyLink) {
    if (!url || typeof url !== "string") return false;
    if (typeof classifyLink !== "function") return false;
    const t = classifyLink(url);
    return t === "exec" || t === "archive" || t === "cloud" || t === "download";
  }

  // src/platform/collect/core.js
  var DLINK_URL_RE = /https?:\/\/[^\s"'<>（）()【】\[\]{}|\\^`]+/gi;
  function collectCore(env) {
    const doc = env.doc;
    const loc = env.loc;
    const staleEls = env.staleEls;
    const classifyLink = env.classifyLink;
    const textLinkLabel = env.textLinkLabel || "(页面文本内嵌下载链接)";
    const hostname = loc.hostname;
    const scripts = [];
    try {
      doc.querySelectorAll("script").forEach((s) => {
        if (!isExecutableScript(s)) return;
        const t = s.textContent || s.innerText || "";
        if (t && t.length > 30) scripts.push(t);
      });
    } catch (e) {
    }
    const links = [];
    try {
      doc.querySelectorAll("a[href]").forEach((a) => {
        links.push({ href: a.getAttribute("href"), text: (a.innerText || a.textContent || "").trim().slice(0, 40) });
      });
    } catch (e) {
    }
    const scriptSrcs = [];
    try {
      doc.querySelectorAll("script[src]").forEach((s) => {
        if (!isExecutableScript(s)) return;
        const raw = s.getAttribute("src") || "";
        if (!raw || scriptSrcs.length >= 8) return;
        try {
          const u = new URL(raw, loc.href);
          if (!/^https?:$/.test(u.protocol)) return;
          if (scriptSrcs.indexOf(u.href) === -1) scriptSrcs.push(u.href);
        } catch (e) {
        }
      });
    } catch (e) {
    }
    const iframeSrcs = [];
    try {
      doc.querySelectorAll("iframe,frame,object,embed").forEach((f) => {
        if (staleEls.has(f)) return;
        const s = f.getAttribute("src") || f.getAttribute("data-src") || "";
        if (s) iframeSrcs.push(s);
      });
    } catch (e) {
    }
    const metaRefreshUrls = [];
    try {
      doc.querySelectorAll("meta[http-equiv]").forEach((m) => {
        const he = (m.getAttribute("http-equiv") || "").toLowerCase();
        if (he !== "refresh") return;
        const c = m.getAttribute("content") || "";
        const um = c.match(/url\s*=\s*['"]?\s*([^'"\s]+)/i);
        if (!um || !um[1]) return;
        const dm = c.match(/^\s*(\d+)\s*;/);
        metaRefreshUrls.push({ url: um[1], delay: dm ? parseInt(dm[1], 10) : 0, originalContent: c });
      });
    } catch (e) {
    }
    let html = "";
    try {
      html = doc.documentElement.outerHTML || "";
    } catch (e) {
    }
    const seen = new Set(links.map((l) => l.href));
    let bodyText = "";
    try {
      bodyText = doc.body && doc.body.innerText || "";
    } catch (e) {
    }
    const textHtml = (html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
    const combinedText = bodyText + "\n" + textHtml;
    DLINK_URL_RE.lastIndex = 0;
    let mm;
    while ((mm = DLINK_URL_RE.exec(combinedText)) !== null) {
      const u = mm[0];
      if (isDownloadLink(u, classifyLink) && !seen.has(u)) {
        seen.add(u);
        links.push({ href: u, text: textLinkLabel });
      }
    }
    return {
      hostname,
      title: doc.title || "",
      html,
      scripts,
      links,
      iframeSrcs,
      metaRefreshUrls,
      scriptSrcs,
      _seen: seen,
      // ★ 2026-11-24：供「下载链接运行时改写」维度使用（见 href-watch.js）
      hrefRewrites: env.hrefRewrites || 0
    };
  }

  // src/platform/collect/metrics.js
  var ABS_URL_RE = /^(https?:)?\/\//i;
  function collectMetrics(env) {
    const doc = env.doc;
    const win = env.win;
    const loc = env.loc;
    const staleEls = env.staleEls;
    let domElementCount = 0;
    try {
      domElementCount = doc.getElementsByTagName("*").length;
    } catch (e) {
    }
    let extRes = 0, resourceCount = 0;
    let scriptCount = 0, inlineScriptCount = 0, externalScriptCount = 0, iframeCount = 0;
    try {
      doc.querySelectorAll("script").forEach((s) => {
        scriptCount++;
        const src = s.getAttribute("src") || "";
        if (src) {
          externalScriptCount++;
          resourceCount++;
          if (ABS_URL_RE.test(src) && src.indexOf(loc.hostname) === -1) extRes++;
        } else if (isExecutableScript(s)) {
          inlineScriptCount++;
        }
      });
    } catch (e) {
    }
    try {
      doc.querySelectorAll("img[src],img[data-src],link[href],iframe[src],source[src],video[src],audio[src],object[data],embed[src]").forEach((el) => {
        const a = el.getAttribute("src") || el.getAttribute("href") || el.getAttribute("data-src") || el.getAttribute("data") || "";
        if (!a || /^(?:data:|javascript:|#)/i.test(a)) return;
        resourceCount++;
        if (ABS_URL_RE.test(a) && a.indexOf(loc.hostname) === -1) extRes++;
      });
    } catch (e) {
    }
    try {
      let _n = 0;
      doc.querySelectorAll("iframe").forEach((f) => {
        if (!staleEls.has(f)) _n++;
      });
      iframeCount = _n;
    } catch (e) {
    }
    let framework = null;
    try {
      if (win.React || win.__REACT_DEVTOOLS_GLOBAL_HOOK) framework = "react";
      else if (win.Vue || win.__VUE__) framework = "vue";
      else if (win.angular) framework = "angular";
      else if (win.jQuery || win.$ && win.$.fn) framework = "jquery";
      else if (doc.querySelector("next-route-announcer,[data-nextjs]")) framework = "next";
    } catch (e) {
    }
    let bodyText = "";
    try {
      bodyText = doc.body ? doc.body.innerText || "" : "";
    } catch (e) {
    }
    const textLength = bodyText.length;
    const _sampleLen = Math.min(bodyText.length, 4e3);
    let cjk = 0;
    for (let i = 0; i < _sampleLen; i++) {
      const cp = bodyText.codePointAt(i);
      if (cp >= 19968 && cp <= 40959 || cp >= 13312 && cp <= 19903) cjk++;
      if (cp > 65535) i++;
    }
    const _sampleText = bodyText.slice(0, _sampleLen);
    const hasCJK = _sampleLen > 0 && cjk / _sampleLen >= 0.08 || cjk >= 500;
    let emojiCount = 0;
    try {
      emojiCount = (_sampleText.match(/\p{Emoji_Presentation}|\p{Emoji}/gu) || []).length;
    } catch (e) {
    }
    const emojiDensity = _sampleLen > 0 ? emojiCount / _sampleLen * 1e3 : 0;
    return {
      domElementCount,
      externalResourceCount: extRes,
      resourceCount,
      framework,
      textLength,
      cjkCount: cjk,
      cjkRatio: textLength ? cjk / textLength : 0,
      hasCJK,
      emojiCount,
      emojiDensity: Math.round(emojiDensity * 100) / 100,
      scriptCount,
      inlineScriptCount,
      externalScriptCount,
      iframeCount
    };
  }

  // src/platform/collect/icp.js
  function extractIcp(doc) {
    let hasIcpNumber = false, hasGovIcp = false, hasBeianLink = false, icpNumber = null;
    try {
      const body = doc.body;
      const t = body && (body.innerText || body.textContent) || "";
      const raw = body && body.innerHTML || "";
      const scan = t + "\n" + raw;
      const m = scan.match(/[\u4e00-\u9fa5]?ICP备[\s]*[A-Za-z0-9]+号?-?\d*/i) || scan.match(/ICP备案号[\s]*[：:]?[\s]*[A-Za-z0-9]+号?/i) || scan.match(/[\u4e00-\u9fa5]?ICP证\s*\d+号/i);
      if (m) {
        hasIcpNumber = true;
        icpNumber = m[0].trim();
      }
      if (/公网安备\s*\d+号?|网安备|联网备案/i.test(scan)) hasGovIcp = true;
      if (/beian\.miit\.gov\.cn|beian\.gov\.cn|tsm\.miit\.gov\.cn/i.test(raw)) hasBeianLink = true;
    } catch (e) {
    }
    return { hasIcpNumber, hasGovIcp, hasBeianLink, icpNumber };
  }

  // src/platform/collect/frames.js
  function createFrameTracker(doc) {
    let prevSrc = /* @__PURE__ */ new WeakMap();
    const stale = /* @__PURE__ */ new Map();
    function srcOf(f) {
      try {
        return f.getAttribute("src") || f.getAttribute("data-src") || "";
      } catch (e) {
        return "";
      }
    }
    function remember() {
      const m = /* @__PURE__ */ new WeakMap();
      try {
        doc.querySelectorAll("iframe,frame,object,embed").forEach(function(f) {
          if (f && f.nodeType === 1) m.set(f, srcOf(f));
        });
      } catch (e) {
      }
      prevSrc = m;
    }
    function snapshot() {
      try {
        doc.querySelectorAll("iframe,frame,object,embed").forEach(function(f) {
          if (!f || f.nodeType !== 1 || stale.has(f)) return;
          if (!prevSrc.has(f)) return;
          const src = srcOf(f);
          if (prevSrc.get(f) !== src) return;
          stale.set(f, src);
        });
      } catch (e) {
      }
    }
    function staleEls() {
      for (const [el, src] of stale) {
        if (!el.isConnected || srcOf(el) !== src) stale.delete(el);
      }
      return stale;
    }
    return { remember, snapshot, staleEls };
  }

  // src/platform/collect/href-watch.js
  var MAX_REWRITES = 20;
  function isPlaceholderHref(v) {
    const s = String(v == null ? "" : v).trim().toLowerCase().replace(/;$/, "");
    return s === "" || s === "#" || s === "javascript:;" || s === "javascript:void(0)";
  }
  function createHrefWatch(doc, win) {
    let rewrites = 0;
    const seenEls = /* @__PURE__ */ new Set();
    let installed = false;
    function install() {
      if (installed) return;
      installed = true;
      try {
        const MO = win && win.MutationObserver || null;
        if (!MO) return;
        const mo = new MO(function(records) {
          for (const r of records) {
            if (rewrites >= MAX_REWRITES) return;
            if (r.type !== "attributes" || r.attributeName !== "href") continue;
            const el = r.target;
            if (!el || el.nodeType !== 1 || seenEls.has(el)) continue;
            const nowHref = el.getAttribute("href") || "";
            if (isPlaceholderHref(nowHref)) continue;
            if (!isPlaceholderHref(r.oldValue)) continue;
            if (!/^https?:\/\//i.test(nowHref) && nowHref.charAt(0) !== "/") continue;
            const t = String(el.innerText || el.textContent || "");
            if (!/下载|download|安装|获取/i.test(t)) continue;
            seenEls.add(el);
            rewrites++;
          }
        });
        mo.observe(doc && doc.documentElement || doc, {
          subtree: true,
          attributes: true,
          attributeFilter: ["href"],
          attributeOldValue: true
        });
      } catch (e) {
      }
    }
    return { install, count: function() {
      return rewrites;
    } };
  }

  // src/platform/collect/index.js
  function createCollector(env) {
    const doc = env.doc;
    const win = env.win;
    const loc = env.loc;
    const frames = createFrameTracker(doc);
    const hrefWatch = createHrefWatch(doc, win);
    return {
      // —— 采集 ——
      collectCore: function() {
        return collectCore({
          doc,
          loc,
          classifyLink: env.classifyLink,
          staleEls: frames.staleEls(),
          hrefRewrites: hrefWatch.count()
        });
      },
      collectMetrics: function() {
        return collectMetrics({ doc, win, loc, staleEls: frames.staleEls() });
      },
      extractIcp: function() {
        return extractIcp(doc);
      },
      // —— SPA 残留框架：调用方在「判定结束 / 换路由」两个时机各喊一声 ——
      rememberRouteFrames: frames.remember,
      snapshotFramesBeforeRoute: frames.snapshot,
      isStaleFrame: function(el) {
        return frames.staleEls().has(el);
      },
      // —— 观测 ——
      installHrefWatch: hrefWatch.install,
      // —— 纯谓词（content.js 里另有两处在用，故一并转出，避免实现出现第二份）——
      isExecutableScript,
      isDownloadLink: function(u) {
        return isDownloadLink(u, env.classifyLink);
      }
    };
  }

  // src/entries/collect.js
  var W = typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : {};
  var API = createCollector({
    doc: W.document,
    win: W,
    loc: W.location,
    classifyLink: function(u) {
      const A = W.SF_ANALYZER;
      return A && typeof A.classifyLink === "function" ? A.classifyLink(u) : "";
    }
  });
  return __toCommonJS(collect_exports);
})();
var SF_COLLECT = SFBundleCollect.API;
if (typeof self !== 'undefined') self.SF_COLLECT = SF_COLLECT;
if (typeof window !== 'undefined') window.SF_COLLECT = SF_COLLECT;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_COLLECT;
