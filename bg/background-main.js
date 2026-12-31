/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/background.js（+ src/domain/download/**、src/app/background/**）
 *    构建：node build/build.mjs
 *    版本：4.30.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleBackground = (() => {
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

  // src/entries/background.js
  var background_exports = {};
  __export(background_exports, {
    API: () => API
  });

  // src/domain/download/limits.js
  var STRONG_MATCH_MS = 1e4;
  var STRONG_RECENT_MS = 2500;
  var STRONG_MAX = 12;
  var GESTURE_FRESH_MS = 4e3;
  var GESTURE_ANALYSIS_MS = 1500;
  var AUTH_GESTURE_TTL_MS = 2500;
  var NAV_INTENT_MS = 1e4;
  var GRACE_MS = 500;
  var GRACE_MAX = 3;
  var GESTURE_KEEP_MS = 1e4;
  var GRANT_KEEP_MS = 6 * 3600 * 1e3;
  var PENDING_KEEP_MS = 6e5;
  var AUTH_PASS_TTL_MS = 15e3;
  var SITE_FIRST_MAX = 2e3;
  var SITE_FIRST_TTL = 180 * 24 * 3600 * 1e3;

  // src/domain/net/host.js
  function hostOf(url) {
    try {
      return new URL(String(url)).hostname.toLowerCase();
    } catch (e) {
      return "";
    }
  }
  function stripWww(host) {
    return String(host || "").replace(/^www\./, "");
  }
  var SECOND_LEVEL_SUFFIXES = [
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "co.uk",
    "com.au",
    "com.tw",
    "co.jp"
  ];
  function registrableDomain(host) {
    if (!host) return "";
    const h = stripWww(String(host).toLowerCase());
    const parts = h.split(".");
    if (parts.length <= 2) return h;
    if (parts.length >= 3 && SECOND_LEVEL_SUFFIXES.indexOf(parts.slice(-2).join(".")) !== -1) {
      return parts.slice(-3).join(".");
    }
    return parts.slice(-2).join(".");
  }

  // src/domain/download/url.js
  function originOfUrl(url) {
    try {
      const u = new URL(String(url || ""));
      return u.origin === "null" ? "" : u.origin.toLowerCase();
    } catch (e) {
      return "";
    }
  }
  function fileOfUrl(url) {
    try {
      const u = new URL(String(url));
      const arr = u.pathname.split("/");
      return (arr[arr.length - 1] || "").toLowerCase();
    } catch (e) {
      return "";
    }
  }
  var ASSET_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|heic|heif|tiff?|psd|raw|cr2|nef|mp4|m4v|webm|mkv|mov|avi|mp3|m4a|aac|flac|wav|ogg|oga|opus|woff2?|ttf|otf|eot)$/;
  var ASSET_MIME_RE = /^(image|audio|video|font)\//;
  var HAS_EXT_RE = /\.[a-z0-9]{1,8}$/;
  function isLowRiskAsset(item) {
    if (!item) return false;
    const name = String(item.filename || "").toLowerCase();
    if (name) {
      const base = name.replace(/^.*[\\/]/, "");
      if (ASSET_EXT_RE.test(base)) return true;
      if (HAS_EXT_RE.test(base)) return false;
    }
    const mime = String(item.mime || "").toLowerCase().split(";")[0].trim();
    if (mime && ASSET_MIME_RE.test(mime)) return true;
    const f = fileOfUrl(item.url);
    return !!f && ASSET_EXT_RE.test(f);
  }

  // src/domain/download/gesture.js
  function createGestureModel(opts) {
    const o = opts || {};
    const now = typeof o.now === "function" ? o.now : Date.now;
    const max = Number(o.max) > 0 ? Number(o.max) : STRONG_MAX;
    let lastWeakAt = 0;
    let lastStrongAt = 0;
    const strong = [];
    function note(strength, info, tabId) {
      const t = now();
      lastWeakAt = t;
      if (strength !== "strong") return false;
      lastStrongAt = t;
      const rawFile = String(info && info.file || "").toLowerCase();
      strong.push({
        at: t,
        tabId: tabId != null && tabId >= 0 ? tabId : -1,
        host: String(info && info.host || "").toLowerCase(),
        url: String(info && info.url || ""),
        file: rawFile || fileOfUrl(info && info.url),
        origin: String(info && info.origin || "").toLowerCase(),
        dl: !!(info && info.dl),
        consumed: false
      });
      if (strong.length > max) strong.shift();
      return true;
    }
    function hasWeak(winMs) {
      return lastWeakAt > 0 && now() - lastWeakAt <= winMs;
    }
    function hasStrong(winMs) {
      return lastStrongAt > 0 && now() - lastStrongAt <= winMs;
    }
    function evidence(downloadUrl) {
      const t = now();
      const dHost = hostOf(downloadUrl);
      const dUrl = String(downloadUrl || "");
      const dFile = fileOfUrl(dUrl);
      for (let i = strong.length - 1; i >= 0; i--) {
        const g = strong[i];
        if (t - g.at > STRONG_MATCH_MS) break;
        if (g.host && dHost && g.host === dHost) return "host";
        if (g.url && dUrl && g.url === dUrl) return "url";
        if (g.file && dFile && g.file === dFile) return "file";
      }
      if (hasStrong(STRONG_RECENT_MS)) return "recent";
      return "";
    }
    function list() {
      return strong;
    }
    function consume(index) {
      const g = strong[index];
      if (!g || g.consumed) return false;
      g.consumed = true;
      return true;
    }
    function snapshot(windowMs) {
      const win = Number(windowMs) > 0 ? Number(windowMs) : GESTURE_KEEP_MS;
      const t = now();
      return strong.filter(function(g) {
        return g && t - g.at < win;
      }).slice(-max);
    }
    function hydrate(saved, windowMs) {
      const win = Number(windowMs) > 0 ? Number(windowMs) : GESTURE_KEEP_MS;
      if (!Array.isArray(saved) || !saved.length) return 0;
      const t = now();
      let added = 0;
      saved.forEach(function(g) {
        if (!g || !g.at || t - g.at >= win) return;
        const dup = strong.some(function(x) {
          return x.at === g.at && x.tabId === g.tabId;
        });
        if (!dup) {
          strong.push(g);
          added++;
        }
      });
      strong.sort(function(a, b) {
        return a.at - b.at;
      });
      while (strong.length > max) strong.shift();
      const last = strong[strong.length - 1];
      if (last && last.at > lastStrongAt) lastStrongAt = last.at;
      return added;
    }
    return {
      note,
      hasWeak,
      hasStrong,
      evidence,
      list,
      consume,
      snapshot,
      hydrate
    };
  }

  // src/domain/download/auth-model.js
  function createAuthModel(opts) {
    const o = opts || {};
    const now = typeof o.now === "function" ? o.now : Date.now;
    const grants = {};
    const openers = {};
    const navIntent = {};
    const pending = {};
    const passIds = /* @__PURE__ */ new Map();
    let graceOrigin = "";
    let graceUntil = 0;
    let graceLeft = 0;
    function grant(tabId, origin) {
      if (tabId == null || tabId < 0) return false;
      grants[tabId] = { origin: String(origin || ""), at: now() };
      return true;
    }
    function hasGrant(tabId) {
      return !!(tabId != null && tabId >= 0 && grants[tabId]);
    }
    function revoke(tabId) {
      if (tabId == null) return false;
      let dirty = false;
      if (grants[tabId]) {
        delete grants[tabId];
        dirty = true;
      }
      if (pending[tabId]) {
        delete pending[tabId];
        dirty = true;
      }
      return dirty;
    }
    function setOpener(tabId, openerTabId) {
      if (tabId == null || openerTabId == null) return;
      openers[tabId] = openerTabId;
    }
    function forgetTab(tabId) {
      if (tabId == null) return;
      delete grants[tabId];
      delete pending[tabId];
      delete openers[tabId];
    }
    function setNavIntent(tabId, left, at) {
      if (tabId == null || tabId < 0) return;
      navIntent[tabId] = { at: at != null ? at : now(), left: left != null ? left : 2 };
    }
    function setPending(tabId, item) {
      if (tabId == null || tabId < 0) return false;
      pending[tabId] = item;
      return true;
    }
    function getPending(tabId) {
      return tabId != null ? pending[tabId] || null : null;
    }
    function clearPending(tabId) {
      if (tabId == null || !pending[tabId]) return false;
      delete pending[tabId];
      return true;
    }
    function markPass(id) {
      if (id == null) return;
      const t = now();
      passIds.set(id, t);
      passIds.forEach(function(v, k) {
        if (t - v > AUTH_PASS_TTL_MS) passIds.delete(k);
      });
    }
    function hasPass(id) {
      if (id == null) return false;
      return passIds.has(id);
    }
    function clearPass(id) {
      if (id == null) return false;
      return passIds.delete(id);
    }
    function decide(input) {
      const inp = input || {};
      const t = now();
      const tid = inp.tid != null && inp.tid >= 0 ? inp.tid : -1;
      const gestures = Array.isArray(inp.gestures) ? inp.gestures : [];
      if (tid >= 0 && grants[tid]) return { verdict: "allow", reason: "page", consumeIndex: -1 };
      const iOrigin = originOfUrl(inp.initiator) || originOfUrl(inp.referrer);
      for (let i = gestures.length - 1; i >= 0; i--) {
        const g = gestures[i];
        if (g.consumed) continue;
        if (t - g.at > AUTH_GESTURE_TTL_MS) continue;
        const sameOrigin = !!(iOrigin && g.origin && iOrigin === g.origin);
        const sameTab = !iOrigin && tid >= 0 && g.tabId === tid;
        if (sameOrigin || sameTab) {
          graceOrigin = iOrigin || g.origin || "";
          graceUntil = t + GRACE_MS;
          graceLeft = GRACE_MAX;
          return { verdict: "allow", reason: "gesture", consumeIndex: i };
        }
      }
      if (graceLeft > 0 && t <= graceUntil) {
        if (!graceOrigin || !iOrigin || iOrigin === graceOrigin) {
          graceLeft--;
          return { verdict: "allow", reason: "gesture", consumeIndex: -1 };
        }
      }
      {
        const dHost = (function() {
          try {
            return new URL(String(inp.url || "")).hostname.toLowerCase();
          } catch (e) {
            return "";
          }
        })();
        const dUrl = String(inp.url || "");
        const dFile = (function() {
          try {
            const a = new URL(String(inp.url || "")).pathname.split("/");
            return (a[a.length - 1] || "").toLowerCase();
          } catch (e) {
            return "";
          }
        })();
        for (let i = gestures.length - 1; i >= 0; i--) {
          const g = gestures[i];
          if (g.consumed) continue;
          if (t - g.at > NAV_INTENT_MS) break;
          const hitHost = !!(g.host && dHost && g.host === dHost);
          const hitUrl = !!(g.url && dUrl && g.url === dUrl);
          const hitFile = !!(g.file && dFile && g.file === dFile);
          if (hitHost || hitUrl) {
            graceOrigin = iOrigin || g.origin || "";
            graceUntil = t + GRACE_MS;
            graceLeft = GRACE_MAX;
            return { verdict: "allow", reason: "navlink", consumeIndex: i, evidence: hitHost ? "host" : "url" };
          }
          if (hitFile) markFileOnlyHit(dFile);
        }
      }
      {
        const ni = navIntent[tid];
        if (ni && ni.left > 0 && t - ni.at < NAV_INTENT_MS + 5e3) {
          ni.left--;
          graceOrigin = iOrigin || "";
          graceUntil = t + GRACE_MS;
          graceLeft = GRACE_MAX;
          return { verdict: "allow", reason: "navintent", consumeIndex: -1 };
        }
      }
      if (tid >= 0) {
        const pid = openers[tid];
        const pg = pid != null ? grants[pid] : null;
        if (pg) {
          const pageUrl = String(inp.pageUrl || "");
          const pageOrigin = originOfUrl(pageUrl);
          if (!pageUrl || !pageOrigin || !pg.origin || pageOrigin === pg.origin) {
            grant(tid, pageOrigin || pg.origin);
            return { verdict: "allow", reason: "opener", consumeIndex: -1 };
          }
        }
      }
      return { verdict: "confirm", reason: "", consumeIndex: -1 };
    }
    let fileOnlyHits = 0;
    let lastFileOnlyHit = "";
    function markFileOnlyHit(file) {
      fileOnlyHits++;
      lastFileOnlyHit = String(file || "");
    }
    function takeFileOnlyHits() {
      const r = { count: fileOnlyHits, file: lastFileOnlyHit };
      fileOnlyHits = 0;
      lastFileOnlyHit = "";
      return r;
    }
    function snapshot() {
      const t = now();
      const g = {};
      Object.keys(grants).forEach(function(k) {
        if (t - (grants[k].at || 0) < GRANT_KEEP_MS) g[k] = grants[k];
      });
      const p = {};
      Object.keys(pending).forEach(function(k) {
        if (t - (pending[k].at || 0) < PENDING_KEEP_MS) p[k] = pending[k];
      });
      return { grants: g, pending: p };
    }
    function hydrate(saved) {
      const s = saved || {};
      const hg = s.grants || {};
      Object.keys(hg).forEach(function(k) {
        if (!grants[k]) grants[k] = hg[k];
      });
      const hp = s.pending || {};
      Object.keys(hp).forEach(function(k) {
        if (!pending[k]) pending[k] = hp[k];
      });
    }
    return {
      decide,
      grant,
      hasGrant,
      revoke,
      setOpener,
      forgetTab,
      setNavIntent,
      setPending,
      getPending,
      clearPending,
      markPass,
      hasPass,
      clearPass,
      takeFileOnlyHits,
      snapshot,
      hydrate
    };
  }

  // src/domain/download/site-first.js
  function createSiteRegistry(opts) {
    const o = opts || {};
    const now = typeof o.now === "function" ? o.now : Date.now;
    const max = Number(o.max) > 0 ? Number(o.max) : SITE_FIRST_MAX;
    const ttl = Number(o.ttl) > 0 ? Number(o.ttl) : SITE_FIRST_TTL;
    const seen = {};
    function isSeen(key) {
      if (!key) return true;
      const t = seen[key];
      if (!t) return false;
      if (now() - t > ttl) {
        delete seen[key];
        return false;
      }
      return true;
    }
    function mark(key) {
      if (!key) return false;
      seen[key] = now();
      return true;
    }
    function prune() {
      const t = now();
      const keys = Object.keys(seen);
      if (keys.length > max) {
        keys.sort(function(a, b) {
          return (seen[a] || 0) - (seen[b] || 0);
        });
        keys.slice(0, keys.length - max).forEach(function(k) {
          delete seen[k];
        });
      }
      Object.keys(seen).forEach(function(k) {
        if (t - seen[k] > ttl) delete seen[k];
      });
      return snapshot();
    }
    function snapshot() {
      const out = {};
      Object.keys(seen).forEach(function(k) {
        out[k] = seen[k];
      });
      return out;
    }
    function hydrate(saved) {
      const s = saved || {};
      Object.keys(s).forEach(function(k) {
        if (!seen[k]) seen[k] = s[k];
      });
    }
    return {
      isSeen,
      mark,
      prune,
      snapshot,
      hydrate
    };
  }

  // src/domain/download/analysis-gate.js
  function createAnalysisGate(opts) {
    const analysisState = opts.state.analysisState;
    const heldDownloads = opts.state.heldDownloads;
    const reissuedUrls = opts.state.reissuedUrls;
    const analysisTimers = opts.state.analysisTimers;
    const lastTopUrl = opts.lastTopUrl;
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
    function anyAnalyzingTab() {
      try {
        for (const id in analysisState) if (analysisState[id] === "analyzing") return Number(id);
      } catch (e) {
      }
      return null;
    }
    function analyzingTabBySource(item) {
      try {
        const src = item && (item.initiator || item.referrer) || "";
        if (!src) return null;
        let h = "";
        try {
          h = new URL(src).hostname.toLowerCase();
        } catch (e) {
          return null;
        }
        if (!h) return null;
        for (const id in analysisState) {
          if (analysisState[id] !== "analyzing") continue;
          const top = lastTopUrl[id] ? parseHost(lastTopUrl[id]) : "";
          if (top && top === h) return Number(id);
        }
      } catch (e) {
      }
      return null;
    }
    function hold(tabId, item) {
      if (!heldDownloads[tabId]) heldDownloads[tabId] = [];
      heldDownloads[tabId].push({ id: item.id, url: item.url, filename: item.filename });
      pauseDownload(item.id);
    }
    function flush(tabId) {
      const held = heldDownloads[tabId];
      if (!held || !held.length) return;
      delete heldDownloads[tabId];
      held.forEach(function(h) {
        if (!h.url) return;
        if (/^(blob:|data:)/i.test(h.url)) {
          try {
            safeTabMsg(tabId, { type: "sf-download-allow-failed", url: h.url });
          } catch (e2) {
          }
          return;
        }
        reissuedUrls.add(h.url);
        try {
          download({ url: h.url, filename: h.filename || "", saveAs: false });
        } catch (e) {
        }
      });
    }
    function drop(tabId, reason) {
      const held = heldDownloads[tabId];
      if (!held || !held.length) {
        delete heldDownloads[tabId];
        return 0;
      }
      const n = held.length;
      delete heldDownloads[tabId];
      try {
        safeTabMsg(tabId, { type: "sf-held-dropped", count: n, reason: reason || "" });
      } catch (e) {
      }
      return n;
    }
    function keepPaused(tabId) {
      const held = heldDownloads[tabId];
      if (!held || !held.length) {
        delete heldDownloads[tabId];
        return 0;
      }
      const n = held.length;
      delete heldDownloads[tabId];
      try {
        safeTabMsg(tabId, { type: "sf-held-timeout", count: n });
      } catch (e) {
      }
      return n;
    }
    function resolve(tabId, level) {
      if (analysisTimers[tabId]) {
        clearTimeoutFn(analysisTimers[tabId]);
        delete analysisTimers[tabId];
      }
      const danger = level === "danger";
      analysisState[tabId] = danger ? "danger" : "safe";
      if (danger) {
        const held = heldDownloads[tabId];
        if (held && held.length) {
          held.forEach(function(h) {
            try {
              const info = { filename: h.filename, from: lastTopUrl[tabId] ? parseHost(lastTopUrl[tabId]) : "" };
              if (lastTopUrl[tabId]) info.fromPage = lastTopUrl[tabId];
              dlLearn(h.url, info);
            } catch (e) {
            }
            try {
              safeTabMsg(tabId, { type: "sf-download-blocked", host: parseHost(h.url), url: h.url, filename: h.filename });
            } catch (e) {
            }
            cancelAndErase(h.id);
          });
        }
        delete heldDownloads[tabId];
      } else {
        const held = heldDownloads[tabId];
        delete heldDownloads[tabId];
        if (held && held.length) {
          held.forEach(function(h) {
            resumeDownload(h.id, function() {
            });
          });
          try {
            safeTabMsg(tabId, { type: "sf-held-resumed", count: held.length });
          } catch (e) {
          }
        }
      }
    }
    function arm(tabId) {
      analysisState[tabId] = "analyzing";
      if (analysisTimers[tabId]) clearTimeoutFn(analysisTimers[tabId]);
      analysisTimers[tabId] = setTimeoutFn(function() {
        if (analysisState[tabId] === "analyzing") {
          analysisState[tabId] = "safe";
          keepPaused(tabId);
        }
        delete analysisTimers[tabId];
      }, timeoutMs);
    }
    return {
      anyAnalyzingTab,
      analyzingTabBySource,
      hold,
      flush,
      drop,
      keepPaused,
      resolve,
      arm
    };
  }

  // src/domain/download/name-signals.js
  var BIDI_CONTROL_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
  var HIGH_RISK_NAME_EXT_RE = /\.(?:exe|msi|msix|msixbundle|msp|scr|com|pif|bat|cmd|vbs|vbe|js|jse|wsf|wsh|ps1|hta|lnk|msc|cpl|reg|jar|zip|rar|7z|tgz|gz|tar|bz2|xz|iso|img|dmg|pkg|apk|xapk|app)(?:[?#\s]|$)/i;
  function _text(name) {
    if (name == null) return "";
    let s = String(name);
    try {
      s = decodeURIComponent(s);
    } catch (e) {
    }
    return s.replace(/^.*[\\/]/, "");
  }
  function hasBidiControl(name) {
    const raw = String(name == null ? "" : name);
    if (!raw) return false;
    if (BIDI_CONTROL_RE.test(raw)) return true;
    return BIDI_CONTROL_RE.test(_text(raw));
  }
  function isLureFilename(name, themes) {
    const s = _text(name).toLowerCase();
    if (!s || !HIGH_RISK_NAME_EXT_RE.test(s)) return false;
    const arr = Array.isArray(themes) ? themes : [];
    for (let i = 0; i < arr.length; i++) {
      const kw = String(arr[i] || "").toLowerCase();
      if (kw && s.indexOf(kw) !== -1) return true;
    }
    return false;
  }

  // src/domain/download/auto-guard.js
  var AUTO_ACTION = {
    /** 不干预，交给后续链路 */
    SKIP: "skip",
    /** 静默拦截：取消 + 擦除 + 告知页面 */
    BLOCK: "block",
    /** 暂停 + 人工确认 */
    CONFIRM: "confirm",
    /** 授权模型已放行：还要 markPass + 轻提示，但不是拦截 */
    AUTH_ALLOW: "authAllow",
    /** 走到「要问授权模型」这一步了。授权判定有副作用（消费手势 / 落盘），
     *  必须由编排层真到这一步才调，所以这里先回报「需要」，由它算完再进来一次。 */
    NEED_AUTH: "needAuth"
  };
  function judgeAutoDownload(f) {
    const siteKey = f.siteKey || "";
    if (f.byExtensionOther) return { action: AUTO_ACTION.SKIP, reason: "ext-other", siteKey };
    if (!f.highRisk) {
      if (f.assetSave) return { action: AUTO_ACTION.SKIP, reason: "asset", siteKey };
      if (f.enabledGlobal && f.analyzing && !f.strongGesture) {
        return { action: AUTO_ACTION.BLOCK, reason: "analysis", siteKey };
      }
      if (!f.enabledGlobal || !f.autoDownloadGuard) {
        return { action: AUTO_ACTION.SKIP, reason: "guard-off", siteKey };
      }
      if (!f.gesture && !f.blProtected) {
        return { action: AUTO_ACTION.BLOCK, reason: "auto", siteKey };
      }
      return { action: AUTO_ACTION.SKIP, reason: "gesture", siteKey };
    }
    if (f.hardBad) return { action: AUTO_ACTION.SKIP, reason: "hard-bad", siteKey };
    if (!f.enabledGlobal) return { action: AUTO_ACTION.SKIP, reason: "disabled", siteKey };
    if (!f.autoDownloadGuard && !f.analyzing) {
      return { action: AUTO_ACTION.SKIP, reason: "guard-off", siteKey };
    }
    if (f.bidiName) {
      return { action: AUTO_ACTION.CONFIRM, reason: "bidi-name", siteKey };
    }
    if (siteKey && !f.siteSeen) {
      return {
        action: AUTO_ACTION.CONFIRM,
        reason: f.analyzing ? "analysis" : "siteFirst",
        siteKey,
        // 首站确认在编排层要多打一条日志（reason 可能是 'analysis'，光看 reason 分不出来）
        siteFirst: true
      };
    }
    if (f.authVerdict === void 0) {
      return { action: AUTO_ACTION.NEED_AUTH, reason: "need-auth", siteKey };
    }
    if (f.authVerdict === "allow") {
      return { action: AUTO_ACTION.AUTH_ALLOW, reason: "auth-allow", siteKey };
    }
    return {
      action: AUTO_ACTION.CONFIRM,
      reason: f.analyzing ? "analysis" : "first",
      siteKey
    };
  }

  // src/domain/download/main-guard.js
  var MAIN_ACTION = {
    /** 放行，什么都不做 */
    SKIP: "skip",
    /** 取消下载 */
    BLOCK: "block",
    /** 取消下载 + 弹「询问放行」窗（对其它扩展的分发做兜底） */
    BLOCK_ASK: "blockAsk",
    /** 需要 state 才能判，交给 judgeSourceStage */
    DEFER: "defer"
  };
  function tabIdsOf(tabId) {
    return tabId != null && tabId >= 0 ? [tabId] : [];
  }
  function judgeMainDownload(f) {
    const host = f.host || "";
    const srcHost = f.srcHost || "";
    const none = { host: "", tabIds: [], ask: false };
    if (!f.enabledGlobal || !f.autoBlockDownloads) {
      return { action: MAIN_ACTION.SKIP, reason: "guard-off", ...none };
    }
    if (f.dangerMalicious) {
      return { action: MAIN_ACTION.BLOCK, reason: "safebrowsing", host, tabIds: tabIdsOf(f.tabId), ask: false };
    }
    if (f.tierMain === "bad" || f.tierSrc === "bad") {
      return {
        action: MAIN_ACTION.BLOCK,
        reason: "list",
        ask: false,
        tabIds: tabIdsOf(f.tabId),
        host: f.tierMain === "bad" ? host : srcHost
      };
    }
    if (f.knownBadFilename) {
      return { action: MAIN_ACTION.BLOCK, reason: "filename", host: host || srcHost, tabIds: tabIdsOf(f.tabId), ask: false };
    }
    if (f.trustedDownloadHost) return { action: MAIN_ACTION.SKIP, reason: "trusted", ...none };
    if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: "white-url", ...none };
    if (f.dlBlacklisted) {
      return { action: MAIN_ACTION.BLOCK, reason: "learned", host, tabIds: tabIdsOf(f.tabId), ask: false };
    }
    if (f.extOther) {
      if (f.customWhiteHost) return { action: MAIN_ACTION.SKIP, reason: "ext-white", ...none };
      if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: "ext-white-url", ...none };
      if (f.srcOfficialOrWhite) return { action: MAIN_ACTION.SKIP, reason: "ext-src-trusted", ...none };
      if (f.blProtected) return { action: MAIN_ACTION.SKIP, reason: "ext-protected", ...none };
      if (f.highRisk) {
        return { action: MAIN_ACTION.BLOCK_ASK, reason: "ext-highrisk", host: host || srcHost, tabIds: tabIdsOf(f.tabId), ask: true };
      }
      return { action: MAIN_ACTION.SKIP, reason: "ext-benign", ...none };
    }
    return { action: MAIN_ACTION.DEFER, reason: "need-state", ...none };
  }
  function judgeSourceStage(f) {
    const host = f.host || "";
    const srcHost = f.srcHost || "";
    const tabIds = [f.tabId];
    if (f.dangerSrcHost) {
      return { action: MAIN_ACTION.BLOCK, reason: "source-danger", host: f.dangerSrcHost, tabIds: f.dangerSrcTabIds || [], taint: false };
    }
    if (f.tainted) {
      const t = f.taintedLinkType;
      if (t === "exec" || t === "cloud" || t === "archive" || t === "download") {
        return { action: MAIN_ACTION.BLOCK, reason: "tainted", host, tabIds, taint: false };
      }
    }
    if (f.customWhiteHost) return { action: MAIN_ACTION.SKIP, reason: "custom-white", host: "", tabIds: [], taint: false };
    if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: "white-url", host: "", tabIds: [], taint: false };
    if (f.srcOfficialOrWhite) return { action: MAIN_ACTION.SKIP, reason: "src-trusted", host: "", tabIds: [], taint: false };
    if (f.highRisk) {
      if (f.srcSpoof) {
        return { action: MAIN_ACTION.BLOCK, reason: "spoof", host: srcHost, tabIds, taint: true };
      }
      if (f.sinceNavMs && f.sinceNavMs <= f.autoWindowMs) {
        return { action: MAIN_ACTION.BLOCK, reason: "auto-window", host: srcHost || host, tabIds, taint: true };
      }
    }
    return { action: MAIN_ACTION.SKIP, reason: "unattributed", host: "", tabIds: [], taint: false };
  }

  // src/domain/download/index.js
  function createDownloadPolicy(opts) {
    const o = opts || {};
    return {
      gesture: createGestureModel(o),
      auth: createAuthModel(o),
      site: createSiteRegistry(o)
    };
  }

  // src/app/tabs/index.js
  var tabs_exports = {};
  __export(tabs_exports, {
    createAuthLifecycle: () => createAuthLifecycle,
    createStateCleanup: () => createStateCleanup
  });

  // src/app/tabs/auth-lifecycle.js
  function createAuthLifecycle(opts) {
    const PF = opts.PF;
    const onNavigate = opts.onNavigate;
    const onClose = opts.onClose;
    const onOpen = opts.onOpen;
    const tab = PF && PF.tabs;
    function install() {
      try {
        if (tab && tab.onUpdated && typeof onNavigate === "function") {
          tab.onUpdated.addListener(function(tabId, info) {
            if (info && info.status === "loading") onNavigate(tabId);
          });
        }
      } catch (e) {
      }
      try {
        if (tab && tab.onRemoved && typeof onClose === "function") {
          tab.onRemoved.addListener(function(tabId) {
            onClose(tabId);
          });
        }
      } catch (e) {
      }
      try {
        if (tab && tab.onCreated && typeof onOpen === "function") {
          tab.onCreated.addListener(function(t) {
            onOpen(t);
          });
        }
      } catch (e) {
      }
    }
    return { install };
  }

  // src/app/tabs/state-cleanup.js
  function createStateCleanup(opts) {
    const PF = opts.PF;
    const clearTab = opts.clearTab;
    const tab = PF && PF.tabs;
    function install() {
      try {
        if (tab && tab.onRemoved) {
          tab.onRemoved.addListener(function(tabId) {
            clearTab(tabId);
          });
        }
      } catch (e) {
      }
    }
    return { install };
  }

  // src/app/background/msg-schema.js
  var INBOUND = [
    { type: "SF_OPEN_TAB", dir: "in", async: true, domain: "tabs", handler: "tabs" },
    { type: "SF_CLOSE_RETURN", dir: "in", async: true, domain: "tabs", handler: "tabs" },
    { type: "SF_OPEN_OPTIONS_SECTION", dir: "in", async: true, domain: "tabs", handler: "tabs" },
    { type: "SF_FETCH_RESCUE", dir: "in", async: true, domain: "rescue", handler: "rescue" },
    { type: "sf-icp-verify", dir: "in", async: true, domain: "intel", handler: "intel" },
    { type: "sf-dl-blacklist", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-dl-bl-list", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-dl-bl-remove", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-dl-bl-clear", dir: "in", async: true, domain: "dl-blacklist", handler: "dl-blacklist" },
    { type: "sf-domain-age", dir: "in", async: true, domain: "intel", handler: "intel" },
    { type: "sf-detected", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    { type: "sf-verdict", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    { type: "sf-check-chain", dir: "in", async: true, domain: "verdict", handler: "verdict" },
    { type: "sf-clear-chain", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    { type: "sf-release", dir: "in", async: false, domain: "verdict", handler: "verdict" },
    /* 2026-12-25：模板站 / 流量池灰名单（同域多品牌聚类；只记本机、仅 warn） */
    { type: "sf-brand-pool", dir: "in", async: true, domain: "verdict", handler: "verdict" },
    { type: "sf-leave", dir: "in", async: false, domain: "tabs", handler: "tabs" },
    { type: "sf-gesture", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-exe-deny", dir: "in", async: false, domain: "download", handler: "download" },
    /* 2026-12-14：暂停确认条 30 秒到点（用户没点任何按钮）→ 后台真的取消这条下载 */
    { type: "sf-exe-timeout", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-allow-download", dir: "in", async: true, domain: "download", handler: "download" },
    { type: "sf-record-blocked-download", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-learn-payload", dir: "in", async: true, domain: "download", handler: "download" },
    { type: "sf-probe-resolver", dir: "in", async: false, domain: "download", handler: "download" },
    { type: "sf-notify", dir: "in", async: false, domain: "notify", handler: "notify" },
    { type: "sf-intel-query", dir: "in", async: true, domain: "intel", handler: "intel" },
    { type: "sf-openphish-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-openphish-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-phishdestroy-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-phishdestroy-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-hagezi-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-hagezi-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-adlist-update", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-adlist-check", dir: "in", async: true, domain: "community", handler: "community" },
    { type: "sf-foxapi-lookup", dir: "in", async: true, domain: "intel", handler: "intel" },
    /* 2026-12-25：合作者官网名单手动强制更新（设置页「立即更新」；后台 200ms 后 alarm 执行） */
    { type: "sf-partner-update", dir: "in", async: true, domain: "intel", handler: "intel" },
    /* 2026-12-24：直接下载压缩包头部探测（后台 Range 读前 512 字节，回传原始字节给内容脚本） */
    { type: "sf-archive-probe", dir: "in", async: true, domain: "download", handler: "download" },
    { type: "SF_AUTO_CHECK_NOW", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    { type: "SF_AUTO_CHECK_IF_DUE", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    { type: "SF_AUTO_CLOUD_NOW", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    { type: "SF_UPDATE_NOTIFY", dir: "in", async: true, domain: "auto-update", handler: "auto-update" },
    /* 2026-12-29：自动上报候选页入队（内容脚本 → 后台合并本地记录；不发送网络请求） */
    { type: "sf-auto-record", dir: "in", async: true, domain: "auto-report", handler: "auto-report" },
    /* 2026-12-29：设置页「自动上报（本地记录）」卡片：读统计 / 立即上报一次 / 清空本地记录 */
    { type: "sf-auto-stats", dir: "in", async: true, domain: "auto-report", handler: "auto-report" },
    { type: "sf-auto-run", dir: "in", async: true, domain: "auto-report", handler: "auto-report" },
    { type: "sf-auto-clear", dir: "in", async: true, domain: "auto-report", handler: "auto-report" }
  ];
  var OUTBOUND = [
    { type: "sf-cloud-lists-updated", dir: "out", domain: "cloud-lists" },
    { type: "sf-auto-dl-blocked", dir: "out", domain: "download" },
    { type: "sf-dl-checking", dir: "out", domain: "download" },
    { type: "sf-dl-taken-over", dir: "out", domain: "download" },
    { type: "sf-exe-confirm", dir: "out", domain: "download" },
    { type: "sf-dl-timeout-cancelled", dir: "out", domain: "download" },
    { type: "sf-allow-note", dir: "out", domain: "download" },
    { type: "sf-download-blocked", dir: "out", domain: "download" },
    { type: "sf-dl-ext-blocked", dir: "out", domain: "download" },
    { type: "sf-download-allow-failed", dir: "out", domain: "download" },
    { type: "sf-payload-learned", dir: "out", domain: "download" },
    { type: "sf-dl-learned", dir: "out", domain: "download" },
    { type: "sf-resolver-hit", dir: "out", domain: "download" },
    { type: "sf-held-resumed", dir: "out", domain: "download" },
    { type: "sf-held-dropped", dir: "out", domain: "download" },
    { type: "sf-held-timeout", dir: "out", domain: "download" },
    { type: "sf-openphish-updated", dir: "out", domain: "community" },
    { type: "sf-phishdestroy-updated", dir: "out", domain: "community" },
    { type: "sf-hagezi-updated", dir: "out", domain: "community" },
    { type: "sf-hagezi-progress", dir: "out", domain: "community" },
    { type: "sf-adlist-updated", dir: "out", domain: "community" },
    { type: "sf-adlist-progress", dir: "out", domain: "community" },
    /* 2026-12-25：合作者官网名单更新结果（成功 / 失败 / 跳过；手动强制结果必推） */
    { type: "sf-partner-updated", dir: "out", domain: "intel" }
  ];
  var ALL = INBOUND.concat(OUTBOUND);
  var BY_TYPE = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    ALL.forEach(function(e) {
      if (m[e.type]) throw new Error("duplicate message type: " + e.type);
      m[e.type] = e;
    });
    return m;
  })();
  var HANDLERS = ["tabs", "rescue", "intel", "dl-blacklist", "verdict", "download", "notify", "community", "auto-update", "auto-report"];
  var BY_HANDLER = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    HANDLERS.forEach(function(h) {
      m[h] = [];
    });
    INBOUND.forEach(function(e) {
      if (!m[e.handler]) throw new Error("unknown handler: " + e.handler);
      m[e.handler].push(e.type);
    });
    return m;
  })();
  var INBOUND_TYPES = INBOUND.map(function(e) {
    return e.type;
  });
  var OUTBOUND_TYPES = OUTBOUND.map(function(e) {
    return e.type;
  });

  // src/app/background/router.js
  function createMessageRouter(opts) {
    const o = opts || {};
    const routes = /* @__PURE__ */ new Map();
    function register(types, handler) {
      if (typeof handler !== "function") throw new Error("message handler must be a function");
      const list = Array.isArray(types) ? types : [types];
      list.forEach(function(t) {
        if (!BY_TYPE[t]) throw new Error("message type not in schema: " + t);
        if (!routes.has(t)) routes.set(t, []);
        routes.get(t).push(handler);
      });
    }
    function dispatch(msg, sender, sendResponse) {
      if (!msg || !msg.type) return false;
      const list = routes.get(msg.type);
      if (!list || !list.length) {
        if (typeof o.onUnknown === "function") o.onUnknown(String(msg.type));
        return false;
      }
      let keepOpen = false;
      for (let i = 0; i < list.length; i++) {
        try {
          if (list[i](msg, sender, sendResponse) === true) keepOpen = true;
        } catch (e) {
          try {
            console.error("[SilverFoxBlocker] message handler failed:", msg.type, e);
          } catch (_) {
          }
        }
      }
      return keepOpen;
    }
    function registeredTypes() {
      return Array.from(routes.keys()).sort();
    }
    return { register, dispatch, registeredTypes };
  }
  function createDebouncedBroadcast(send, waitMs, timer) {
    const t = timer || { id: null };
    let pending = null;
    const delay = Number(waitMs) > 0 ? Number(waitMs) : 300;
    return function(msg) {
      pending = msg;
      if (t.id) clearTimeout(t.id);
      t.id = setTimeout(function() {
        t.id = null;
        const m = pending;
        pending = null;
        if (m) {
          try {
            send(m);
          } catch (e) {
          }
        }
      }, delay);
    };
  }

  // src/domain/autoupdate/version.js
  function normTag(t) {
    return String(t || "").trim().replace(/^v/i, "");
  }
  function cmpVersion(remote, local) {
    const a = normTag(remote), b = normTag(local);
    if (!a || !b) return 0;
    if (a === b) return 0;
    const pa = a.split(/[.\-+]/), pb = b.split(/[.\-+]/);
    const n = Math.max(pa.length, pb.length);
    for (let i = 0; i < n; i++) {
      const x = pa[i] === void 0 ? "0" : pa[i];
      const y = pb[i] === void 0 ? "0" : pb[i];
      const nx = /^\d+$/.test(x) ? parseInt(x, 10) : NaN;
      const ny = /^\d+$/.test(y) ? parseInt(y, 10) : NaN;
      if (!isNaN(nx) && !isNaN(ny)) {
        if (nx !== ny) return nx > ny ? 1 : -1;
        continue;
      }
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  // src/domain/autoupdate/cloud.js
  var DOMAIN_KEYS = ["domains", "list", "data", "items", "all", "white", "black"];
  function extractDomains(json) {
    if (Array.isArray(json)) return json;
    if (json && typeof json === "object") {
      for (let i = 0; i < DOMAIN_KEYS.length; i++) {
        if (Array.isArray(json[DOMAIN_KEYS[i]])) return json[DOMAIN_KEYS[i]];
      }
      if (json.data && Array.isArray(json.data.domains)) return json.data.domains;
      return null;
    }
    if (typeof json === "string") return json.split(/[\r\n,]+/);
    return null;
  }
  function sameList(a, b) {
    const x = a || [], y = b || [];
    if (x.length !== y.length) return false;
    for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  var CLOUD_VERSION_KEYS = ["version", "updatedAt", "updated_at", "publishedAt", "published_at", "distDate", "date", "at"];
  function _validYmd(y, m, d) {
    if (y < 2e3 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return "";
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return "";
    return String(y) + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
  }
  function cloudDateOf(value) {
    if (value == null) return "";
    if (typeof value === "number") {
      if (!isFinite(value) || value <= 0) return "";
      const dt2 = new Date(value > 1e12 ? value : value * 1e3);
      if (isNaN(dt2.getTime())) return "";
      return _validYmd(dt2.getFullYear(), dt2.getMonth() + 1, dt2.getDate());
    }
    const s = String(value).trim();
    if (!s) return "";
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    const t = Date.parse(s);
    if (isNaN(t)) return "";
    const dt = new Date(t);
    return _validYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  function cloudVersionOf(obj) {
    if (obj == null) return "";
    if (typeof obj === "number") {
      if (!isFinite(obj) || obj <= 0) return "";
      const dt = new Date(obj > 1e12 ? obj : obj * 1e3);
      return isNaN(dt.getTime()) ? "" : dt.toISOString();
    }
    if (typeof obj !== "object") {
      const s = String(obj).trim();
      if (!s) return "";
      let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
      m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
      if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
      const _t = Date.parse(s);
      if (!isNaN(_t)) return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : new Date(_t).toISOString();
      m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
      return m ? _validYmd(Number(m[1]), Number(m[2]), Number(m[3])) : "";
    }
    for (let i = 0; i < CLOUD_VERSION_KEYS.length; i++) {
      const k = CLOUD_VERSION_KEYS[i];
      if (obj[k] == null || obj[k] === "") continue;
      const d = cloudVersionOf(obj[k]);
      if (d) return d;
    }
    return "";
  }
  function cloudVersionTime(v) {
    if (v == null) return NaN;
    const s = String(v).trim();
    if (!s) return NaN;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s + "T00:00:00Z");
    const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return Date.parse(m[1] + "-" + m[2] + "-" + m[3] + "T00:00:00Z");
    return Date.parse(s);
  }
  function cloudVersionOlder(a, b) {
    const ta = cloudVersionTime(a), tb = cloudVersionTime(b);
    return isFinite(ta) && isFinite(tb) && ta < tb;
  }
  function cloudStoredVersion(entry) {
    if (!entry || typeof entry !== "object") return "";
    const v = cloudVersionOf(entry.version);
    if (v) return v;
    return cloudDateOf(Number(entry.updated) || 0);
  }

  // src/domain/autoupdate/correct.js
  function normalizeCorrectSites(arr, normalizeSites) {
    const out = [];
    if (typeof normalizeSites !== "function") return out;
    if (!Array.isArray(arr)) return out;
    const seen = /* @__PURE__ */ Object.create(null);
    arr.forEach(function(x) {
      let domain = "", brands = [], product = "", sitesRaw = null;
      if (typeof x === "string") {
        const parts = x.split("|");
        domain = parts[0] || "";
        brands = String(parts[1] || "").split(/[\s,]+/);
      } else if (x && typeof x === "object") {
        domain = x.domain || x.d || "";
        product = x.product || x.p || "";
        const b = x.brands != null ? x.brands : x.b;
        brands = Array.isArray(b) ? b : String(b || "").split(/[\s,]+/);
        if (Array.isArray(x.sites) && x.sites.length) sitesRaw = x.sites;
      } else {
        return;
      }
      const sites = normalizeSites(sitesRaw || String(domain || "").trim());
      if (!sites || !sites.length) return;
      let primary = "";
      for (let i = 0; i < sites.length; i++) if (sites[i].kind === "host") {
        primary = sites[i].host;
        break;
      }
      if (!primary) primary = sites[0].host;
      const clean = brands.map(function(b) {
        return String(b == null ? "" : b).trim().toLowerCase();
      }).filter(function(b) {
        return b && b.length >= 2 && !/[*?\s]/.test(b);
      });
      if (!clean.length) return;
      const key = primary + "|" + clean.join(" ");
      if (seen[key]) return;
      seen[key] = 1;
      out.push({ product: String(product).slice(0, 60), brands: clean, domain: primary, sites });
    });
    return out;
  }

  // src/app/autoupdate/index.js
  var autoupdate_exports = {};
  __export(autoupdate_exports, {
    CLOUD_ALARM: () => CLOUD_ALARM,
    CLOUD_API: () => CLOUD_API,
    CLOUD_API_KEY: () => CLOUD_API_KEY,
    CLOUD_CLUSTER_API_TIMEOUT: () => CLOUD_CLUSTER_API_TIMEOUT,
    CLOUD_CLUSTER_KEY: () => CLOUD_CLUSTER_KEY,
    CLOUD_CLUSTER_MIRROR: () => CLOUD_CLUSTER_MIRROR,
    CLOUD_CLUSTER_MIRROR_TIMEOUT: () => CLOUD_CLUSTER_MIRROR_TIMEOUT,
    CLOUD_GRAY_API_TIMEOUT: () => CLOUD_GRAY_API_TIMEOUT,
    CLOUD_GRAY_KEY: () => CLOUD_GRAY_KEY,
    CLOUD_GRAY_MIRROR_TIMEOUT: () => CLOUD_GRAY_MIRROR_TIMEOUT,
    CLOUD_KEYS: () => CLOUD_KEYS,
    CLOUD_MIRROR: () => CLOUD_MIRROR,
    CLOUD_PERIOD: () => CLOUD_PERIOD,
    CLUSTER_PERIOD: () => CLUSTER_PERIOD,
    DUE_RATIO: () => DUE_RATIO,
    GRAY_PERIOD: () => GRAY_PERIOD,
    LAST_CLOUD_KEY: () => LAST_CLOUD_KEY,
    LAST_CLUSTER_KEY: () => LAST_CLUSTER_KEY,
    LAST_GRAY_KEY: () => LAST_GRAY_KEY,
    LAST_VER_KEY: () => LAST_VER_KEY,
    NOTIFIED_VER_KEY: () => NOTIFIED_VER_KEY,
    NOTIFY_UPDATE_KEY: () => NOTIFY_UPDATE_KEY,
    RELEASE_API: () => RELEASE_API,
    UPDATE_KEY: () => UPDATE_KEY,
    VER_ALARM: () => VER_ALARM,
    VER_AUTO_KEYS: () => VER_AUTO_KEYS,
    VER_NOTIFY_KEYS: () => VER_NOTIFY_KEYS,
    VER_PERIOD: () => VER_PERIOD,
    createBadge: () => createBadge,
    createCheck: () => createCheck,
    createCloudSync: () => createCloudSync,
    createClusterSync: () => createClusterSync,
    createFetchJson: () => createFetchJson,
    createFlags: () => createFlags,
    createGraySync: () => createGraySync,
    createNotify: () => createNotify
  });

  // src/app/autoupdate/config.js
  var VER_ALARM = "sfAutoCheckUpdateAlarm";
  var CLOUD_ALARM = "sfAutoCloudSyncAlarm";
  var VER_PERIOD = 360;
  var CLOUD_PERIOD = 1440;
  var UPDATE_KEY = "sfAutoUpdate";
  var LAST_VER_KEY = "sfAutoLastRunVer";
  var LAST_CLOUD_KEY = "sfAutoLastRunCloud";
  var DUE_RATIO = 0.9;
  var RELEASE_API = "https://api.github.com/repos/bbjj12345/SilverFoxBlocker/releases/latest";
  var CLOUD_API = "https://api.silverfoxblocker.dpdns.org/list";
  var CLOUD_API_KEY = "R6fNcSm^$Z5d6s";
  var CLOUD_KEYS = {
    white: "sfCloudWhite",
    black: "sfCloudBlack",
    correct: "sfCloudCorrect",
    exception: "sfCloudException",
    meta: "sfCloudListMeta"
  };
  var CLOUD_GRAY_KEY = "sfCloudGray";
  var LAST_GRAY_KEY = "sfAutoLastRunGray";
  var GRAY_PERIOD = 1440;
  var CLOUD_GRAY_API_TIMEOUT = 8e3;
  var CLOUD_GRAY_MIRROR_TIMEOUT = 6e3;
  var CLOUD_CLUSTER_KEY = "sfCloudCluster";
  var LAST_CLUSTER_KEY = "sfAutoLastRunCluster";
  var CLUSTER_PERIOD = 1440;
  var CLOUD_CLUSTER_API_TIMEOUT = 8e3;
  var CLOUD_CLUSTER_MIRROR_TIMEOUT = 6e3;
  var CLOUD_CLUSTER_MIRROR = {
    repo: "bbjj12345/SilverFoxBlocker",
    branch: "main",
    dir: "Cloud",
    file: "cluster-snapshot.json.enc",
    giteeBase: "https://gitee.com/bbjj12345/SilverFoxBlocker/raw/main/Cloud/",
    proxies: [
      { name: "gh-proxy.com", prefix: "https://gh-proxy.com/" },
      { name: "ghfast.top", prefix: "https://ghfast.top/" },
      { name: "ghproxy.net", prefix: "https://ghproxy.net/" },
      { name: "ghfile.geekertao.top", prefix: "https://ghfile.geekertao.top/" },
      { name: "gh.geekertao.top", prefix: "https://gh.geekertao.top/" },
      { name: "ghproxy.cc", prefix: "https://ghproxy.cc/" }
    ],
    encryptPass: "aYGJ_rskoMvjXBjKCqQDqTjKMjMRNyH-",
    encryptTag: "sfenc1"
  };
  var CLOUD_MIRROR = {
    repo: "bbjj12345/SilverFoxBlocker",
    branch: "main",
    dir: "Cloud",
    file: "graylist.json.enc",
    giteeBase: "https://gitee.com/bbjj12345/SilverFoxBlocker/raw/main/Cloud/",
    proxies: [
      { name: "gh-proxy.com", prefix: "https://gh-proxy.com/" },
      { name: "ghfast.top", prefix: "https://ghfast.top/" },
      { name: "ghproxy.net", prefix: "https://ghproxy.net/" },
      { name: "ghfile.geekertao.top", prefix: "https://ghfile.geekertao.top/" },
      { name: "gh.geekertao.top", prefix: "https://gh.geekertao.top/" },
      { name: "ghproxy.cc", prefix: "https://ghproxy.cc/" }
    ],
    encryptPass: "aYGJ_rskoMvjXBjKCqQDqTjKMjMRNyH-",
    encryptTag: "sfenc1"
  };
  var VER_AUTO_KEYS = { github: "autoCheckGithub", edge: "autoCheckEdge", chrome: "autoCheckChrome" };
  var VER_NOTIFY_KEYS = { github: "notifyGithub", edge: "notifyEdge", chrome: "notifyChrome" };
  var NOTIFY_UPDATE_KEY = "notifyOnUpdate";
  var NOTIFIED_VER_KEY = "sfNotifiedVersion";

  // src/app/autoupdate/ports.js
  function createFlags(storage, opts) {
    const o = opts || {};
    const now = o.now || function() {
      return Date.now();
    };
    const ratio = o.ratio == null ? 0.9 : Number(o.ratio);
    function read(cb) {
      try {
        storage.sync.get({
          autoCheckGithub: false,
          autoCheckEdge: false,
          autoCheckChrome: false,
          autoCloudUpdate: true
        }, function(s) {
          s = s || {};
          cb({
            autoVer: {
              github: s.autoCheckGithub === true,
              edge: s.autoCheckEdge === true,
              chrome: s.autoCheckChrome === true
            },
            autoCloud: s.autoCloudUpdate !== false
          });
        });
      } catch (e) {
        cb({ autoVer: { github: false, edge: false, chrome: false }, autoCloud: true });
      }
    }
    function lastRun(key) {
      return new Promise(function(resolve) {
        try {
          storage.local.get({ [key]: 0 }, function(s) {
            resolve(Number(s && s[key]) || 0);
          });
        } catch (e) {
          resolve(0);
        }
      });
    }
    function markRun(key) {
      try {
        storage.local.set({ [key]: now() });
      } catch (e) {
      }
    }
    async function due(key, periodMin) {
      const last = await lastRun(key);
      if (!last) return true;
      return now() - last >= periodMin * 6e4 * ratio;
    }
    return { read, lastRun, markRun, due };
  }
  function createFetchJson(deps) {
    const d = deps || {};
    const doFetch = d.fetch;
    const AC = d.AbortController;
    const setTimer = d.setTimeout;
    const clearTimer = d.clearTimeout;
    return async function fetchJson(url, opts, ms) {
      const ctrl = new AC();
      const timer = setTimer(function() {
        try {
          ctrl.abort();
        } catch (e) {
        }
      }, ms || 12e3);
      try {
        const res = await doFetch(url, Object.assign({ cache: "no-store", signal: ctrl.signal }, opts || {}));
        if (!res.ok) throw new Error("HTTP " + res.status);
        const text = await res.text();
        let out;
        try {
          out = JSON.parse(text);
        } catch (e) {
          throw new Error("返回的不是合法 JSON");
        }
        if (out && (typeof out === "object" || typeof out === "function")) {
          try {
            Object.defineProperty(out, "__sfMeta", {
              value: { status: res.status, headers: res.headers || null },
              enumerable: false,
              configurable: true
            });
          } catch (e) {
          }
        }
        return out;
      } finally {
        clearTimer(timer);
      }
    };
  }

  // src/app/autoupdate/badge.js
  function createBadge(port) {
    const p = port || {};
    const action = p.action;
    const runtime = p.runtime;
    const storage = p.storage;
    const t = p.t || function(zh) {
      return zh;
    };
    const normTag2 = p.normTag;
    const cmpVersion2 = p.cmpVersion;
    const UPDATE_KEY2 = p.UPDATE_KEY;
    function manifestVersion() {
      try {
        return (runtime.getManifest() || {}).version || "";
      } catch (e) {
        return "";
      }
    }
    function apply(latest, local) {
      try {
        if (!action) return false;
        const tag = normTag2(latest);
        let cur = normTag2(local);
        if (!cur) {
          try {
            cur = normTag2(manifestVersion());
          } catch (e) {
            cur = "";
          }
        }
        const newer = !!tag && cmpVersion2(tag, cur) > 0;
        action.setBadgeText({ text: newer ? t("新", "NEW") : "" });
        if (newer) action.setBadgeBackgroundColor({ color: "#e5484d" });
        action.setTitle({ title: newer ? t(
          "SilverFoxBlocker：发现新版本 v" + tag + "（当前 v" + cur + "）",
          "SilverFoxBlocker: v" + tag + " is available (you have v" + cur + ")"
        ) : "SilverFoxBlocker" });
        return newer;
      } catch (e) {
        return false;
      }
    }
    function restore() {
      try {
        const cur = manifestVersion();
        storage.local.get({ [UPDATE_KEY2]: null }, function(o) {
          const info = o && o[UPDATE_KEY2];
          apply(info && info.latest ? info.latest : "", cur);
        });
      } catch (e) {
      }
    }
    return { apply, restore };
  }

  // src/app/autoupdate/notify.js
  function createNotify(port) {
    const p = port || {};
    const notifications = p.notifications;
    const storage = p.storage;
    const runtime = p.runtime;
    const tabs = p.tabs;
    const t = p.t || function(zh) {
      return zh;
    };
    const normTag2 = p.normTag;
    const cmpVersion2 = p.cmpVersion;
    const UPDATE_KEY2 = p.NOTIFY_UPDATE_KEY;
    const NOTIFIED_KEY = p.NOTIFIED_VER_KEY;
    const NID_PREFIX = p.NID_PREFIX || "sf-upd-";
    const log = p.log || function() {
    };
    function manifestVersion() {
      try {
        return (runtime.getManifest() || {}).version || "";
      } catch (e) {
        return "";
      }
    }
    function fire(latest, local, notifyKey) {
      try {
        const tag = normTag2(latest);
        let cur = normTag2(local);
        if (!cur) {
          try {
            cur = normTag2(manifestVersion());
          } catch (e) {
            cur = "";
          }
        }
        if (!tag || cmpVersion2(tag, cur) <= 0) return;
        const switchKey = notifyKey || UPDATE_KEY2;
        storage.sync.get({ [switchKey]: false }, function(s) {
          if (!s || s[UPDATE_KEY2] !== true) return;
          storage.local.get({ [NOTIFIED_KEY]: "" }, function(o) {
            if (o && normTag2(o[NOTIFIED_KEY]) === tag) return;
            try {
              if (!(notifications && notifications.create)) return;
              notifications.create(NID_PREFIX + tag, {
                type: "basic",
                iconUrl: runtime.getURL("icons/icon128.png"),
                title: t("SilverFoxBlocker 有新版本 v" + tag, "SilverFoxBlocker v" + tag + " is available"),
                message: t(
                  "当前 v" + cur + "，点此打开「关于」页的更新入口（GitHub / Gitee / 蓝奏云）。",
                  "You have v" + cur + ". Click to open the update links on the About page (GitHub / Gitee / Lanzou)."
                ),
                priority: 1,
                requireInteraction: false,
                buttons: [{ title: t("查看更新", "View update") }]
              }, function() {
                void runtime.lastError;
              });
              storage.local.set({ [NOTIFIED_KEY]: tag });
              log("[SilverFoxBlocker][更新通知] 已弹出系统通知：v" + tag);
            } catch (e) {
            }
          });
        });
      } catch (e) {
      }
    }
    function fireStore(local, channel, notifyKey) {
      try {
        let cur = normTag2(local);
        if (!cur) {
          try {
            cur = normTag2(manifestVersion());
          } catch (e) {
            cur = "";
          }
        }
        if (!cur) return;
        const switchKey = notifyKey || UPDATE_KEY2;
        const ch = channel || "store";
        storage.sync.get({ [switchKey]: false }, function(s) {
          if (!s || s[switchKey] !== true) return;
          storage.local.get({ [NOTIFIED_KEY]: "" }, function(o) {
            const key = "store-" + ch + "-" + cur;
            if (o && String(o[NOTIFIED_KEY] || "") === key) return;
            try {
              if (!(notifications && notifications.create)) return;
              notifications.create(NID_PREFIX + key, {
                type: "basic",
                iconUrl: runtime.getURL("icons/icon128.png"),
                title: t("SilverFoxBlocker：商店里已有新版本", "SilverFoxBlocker: a newer version is on the store"),
                message: t(
                  "当前 v" + cur + "。浏览器的扩展商店会自行下载并安装更新，无需手动操作；也可以点此打开「关于」页查看。",
                  "You have v" + cur + ". The browser store downloads and installs the update by itself — no action needed. Click to open the About page."
                ),
                priority: 1,
                requireInteraction: false,
                buttons: [{ title: t("查看更新", "View update") }]
              }, function() {
                void runtime.lastError;
              });
              storage.local.set({ [NOTIFIED_KEY]: key });
              log("[SilverFoxBlocker][更新通知] 已弹出商店更新通知：v" + cur);
            } catch (e) {
            }
          });
        });
      } catch (e) {
      }
    }
    function open(nid) {
      if (!nid || nid.indexOf(NID_PREFIX) !== 0) return;
      try {
        notifications.clear(nid, function() {
          void runtime.lastError;
        });
      } catch (e) {
      }
      try {
        tabs.create({ url: runtime.getURL("ui/options.html#sec=about&hl=ver"), active: true });
      } catch (e) {
        try {
          runtime.openOptionsPage();
        } catch (e2) {
        }
      }
    }
    return { fire, fireStore, open };
  }

  // src/app/autoupdate/check.js
  function createCheck(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const releaseApi = p.releaseApi;
    const headers = p.headers || { "Accept": "application/vnd.github+json" };
    const timeoutMs = p.timeoutMs || 12e3;
    const UPDATE_KEY2 = p.UPDATE_KEY;
    const LAST_VER_KEY2 = p.LAST_VER_KEY;
    const storage = p.storage;
    const runtime = p.runtime;
    const normTag2 = p.normTag;
    const cmpVersion2 = p.cmpVersion;
    const badge = p.badge;
    const notify = p.notify;
    const storeCheck = p.storeCheck || null;
    const channel = p.channel || function() {
      return "github";
    };
    const notifyKeys = p.notifyKeys || { github: "notifyGithub", edge: "notifyEdge", chrome: "notifyChrome" };
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    let inFlight = null;
    function readFlag() {
      return new Promise(function(r) {
        flags.read(function(f) {
          r(f || {});
        });
      });
    }
    function record(latest, local, afterWrite, notifyKey) {
      const tag = normTag2(latest);
      let cur = normTag2(local);
      if (!cur) {
        try {
          cur = normTag2(manifestVersion());
        } catch (e) {
          cur = "";
        }
      }
      const newer = !!tag && cmpVersion2(tag, cur) > 0;
      try {
        storage.local.set({ [UPDATE_KEY2]: { at: p.now ? p.now() : Date.now(), latest: tag, local: cur, newer } });
      } catch (e) {
      }
      if (typeof afterWrite === "function") {
        try {
          afterWrite();
        } catch (e) {
        }
      }
      badge.apply(tag, cur);
      notify.fire(tag, cur, notifyKey || notifyKeys.github);
      return { tag, cur, newer };
    }
    function manifestVersion() {
      try {
        return (runtime.getManifest() || {}).version || "";
      } catch (e) {
        return "";
      }
    }
    async function onceStore(ch, notifyKey) {
      let local = "";
      try {
        local = String((runtime.getManifest() || {}).version || "");
      } catch (e) {
      }
      let status = "";
      try {
        status = await storeCheck.check();
      } catch (e) {
        status = "error";
      }
      if (status === "update_available") {
        try {
          storage.local.set({ [UPDATE_KEY2]: { at: p.now ? p.now() : Date.now(), latest: "", local: normTag2(local), newer: true, channel: ch } });
        } catch (e) {
        }
        flags.markRun(LAST_VER_KEY2);
        badge.restore();
        if (typeof notify.fireStore === "function") notify.fireStore(normTag2(local), ch, notifyKey);
        log("[SilverFoxBlocker][自动检查更新] " + ch + " 商店版：商店已有新版本（当前 v" + local + "）");
        return { ok: true, store: status, newer: true };
      }
      if (status === "no_update") {
        try {
          storage.local.set({ [UPDATE_KEY2]: { at: p.now ? p.now() : Date.now(), latest: "", local: normTag2(local), newer: false, channel: ch } });
        } catch (e) {
        }
        flags.markRun(LAST_VER_KEY2);
        badge.restore();
        return { ok: true, store: status, newer: false };
      }
      warn("[SilverFoxBlocker][自动检查更新] 商店查询未得到结论：", status || "unknown");
      return { ok: false, store: status || "unknown", error: status || "unknown" };
    }
    async function once() {
      const flagsNow = await readFlag();
      const ch = channel();
      const autoVer = (flagsNow.autoVer || {})[ch] === true;
      if (!autoVer) {
        badge.restore();
        return { skipped: "off", channel: ch };
      }
      const notifyKey = notifyKeys[ch] || notifyKeys.github;
      if (ch !== "github") {
        if (!storeCheck) return { ok: false, channel: ch, error: "no-store-check" };
        return onceStore(ch, notifyKey);
      }
      let json = null;
      try {
        json = await fetchJson(releaseApi, { headers }, timeoutMs);
      } catch (e) {
        warn("[SilverFoxBlocker][自动检查更新] 查询失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      const latest = normTag2(json && (json.tag_name || json.name) || "");
      if (!latest) return { ok: false, error: "响应里没有版本号" };
      let local = "";
      try {
        local = String((runtime.getManifest() || {}).version || "");
      } catch (e) {
      }
      const rec = record(latest, local, function() {
        flags.markRun(LAST_VER_KEY2);
      }, notifyKey);
      log("[SilverFoxBlocker][自动检查更新] 最新 v" + rec.tag + "，当前 v" + rec.cur + (rec.newer ? "（有新版本）" : "（已是最新）"));
      return { ok: true, latest: rec.tag, local: rec.cur, newer: rec.newer };
    }
    async function run(force) {
      if (inFlight) {
        badge.restore();
        return { skipped: "busy" };
      }
      if (!force && !await flags.due(LAST_VER_KEY2, p.verPeriod)) {
        badge.restore();
        return { skipped: "not-due" };
      }
      inFlight = once();
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { once, run, record, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/app/autoupdate/cloud.js
  function createCloudSync(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const storage = p.storage;
    const runtime = p.runtime;
    const CLOUD_KEYS2 = p.CLOUD_KEYS;
    const CLOUD_API2 = p.CLOUD_API;
    const CLOUD_API_KEY2 = p.CLOUD_API_KEY;
    const LAST_CLOUD_KEY2 = p.LAST_CLOUD_KEY;
    const cloudPeriod = p.cloudPeriod;
    const extractDomains2 = p.extractDomains;
    const sameList2 = p.sameList;
    const sanitize = p.sanitize;
    const normCorrect = p.normCorrect;
    const cloudVersionOf2 = p.cloudVersionOf || function() {
      return "";
    };
    const cloudStoredVersion2 = p.cloudStoredVersion || function() {
      return "";
    };
    const cloudVersionOlder2 = p.cloudVersionOlder || function(a, b) {
      return !!a && !!b && String(a) < String(b);
    };
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    let inFlight = null;
    function respHeader(json, name) {
      try {
        const meta = json && json.__sfMeta;
        const h = meta && meta.headers;
        return h && typeof h.get === "function" ? h.get(name) : null;
      } catch (e) {
        return null;
      }
    }
    function newerVersion(a, b) {
      if (!a) return b || "";
      if (!b) return a;
      return cloudVersionOlder2(a, b) ? b : a;
    }
    function contentSig(parts) {
      const rows = [];
      (parts || []).forEach(function(p2) {
        if (!p2) return;
        if (Array.isArray(p2)) {
          p2.map(function(x) {
            return typeof x === "string" ? x : JSON.stringify(x);
          }).sort().forEach(function(x) {
            rows.push(x);
          });
        } else {
          rows.push(String(p2));
        }
      });
      rows.sort();
      const str = rows.join("\n");
      let h1 = 2166136261 >>> 0, h2 = 2654435769 >>> 0;
      for (let i = 0; i < str.length; i++) {
        const c = str.charCodeAt(i);
        h1 ^= c;
        h1 = Math.imul(h1, 16777619) >>> 0;
        h2 = Math.imul(h2 ^ c, 2246822507) + i >>> 0;
      }
      return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
    }
    function sameVersion(a, b) {
      return !!a && !!b && !cloudVersionOlder2(a, b) && !cloudVersionOlder2(b, a);
    }
    function excOldNormList(list) {
      const out = [];
      const seen = /* @__PURE__ */ new Set();
      const src = Array.isArray(list) ? list : [];
      for (let i = 0; i < src.length; i++) {
        const v = String(src[i] == null ? "" : src[i]).replace(/^www\./i, "");
        if (!seen.has(v)) {
          seen.add(v);
          out.push(v);
        }
      }
      return out;
    }
    function excOldHashOf(white) {
      return contentSig([white.list, excOldNormList(white.exceptions), white.correct]);
    }
    function hasWwwException(white) {
      const list = white && white.exceptions || [];
      for (let i = 0; i < list.length; i++) if (/^www\./i.test(String(list[i]))) return true;
      return false;
    }
    function resyncNeeded() {
      return new Promise(function(resolve) {
        try {
          storage.local.get({ [CLOUD_KEYS2.meta]: {} }, function(cur) {
            const m = cur && cur[CLOUD_KEYS2.meta] || {};
            resolve(m.excNorm !== 2);
          });
        } catch (e) {
          resolve(false);
        }
      });
    }
    async function pull(type) {
      const isWhite = type === "white";
      const name = isWhite ? "白名单" : "黑名单";
      const url = CLOUD_API2 + "?type=" + (isWhite ? "white" : "black") + "&_=" + now();
      const json = await fetchJson(url, { headers: { "X-API-Key": CLOUD_API_KEY2 } }, 15e3);
      if (String(respHeader(json, "X-Data-Stale") || "") === "1") {
        throw new Error(name + "：服务端返回旧缓存副本（X-Data-Stale），已拒绝写入");
      }
      const listVersion = newerVersion(
        newerVersion(cloudVersionOf2(json), cloudVersionOf2(respHeader(json, "X-List-Version"))),
        cloudVersionOf2(respHeader(json, "Last-Modified"))
      );
      const raws = extractDomains2(json);
      if (!raws) throw new Error(name + "：返回的结构无法识别（找不到域名数组）");
      const r = sanitize(raws, isWhite ? "cloudWhite" : "cloudBlack");
      if (raws.length && !r.list.length) {
        throw new Error(name + "：" + r.dropped.length + " 条全部无效，已中止本轮同步");
      }
      r.correct = isWhite ? normCorrect(json && json.correct_sites) : [];
      const excRes = isWhite ? sanitize(json && Array.isArray(json.exceptions) ? json.exceptions : [], "cloudException") : { list: [], dropped: [], wild: [] };
      r.exceptions = excRes.list || [];
      r.source = "云端接口";
      r.version = listVersion;
      return r;
    }
    function versionReject(label, candVer, prevVer) {
      if (!prevVer) return "";
      if (!candVer) {
        return label + "：名单缺少分发日期，无法确认不早于上次更新的 " + prevVer + "，已拒绝写入";
      }
      if (cloudVersionOlder2(candVer, prevVer)) {
        return label + "：名单分发日期 " + candVer + " 早于上次更新的 " + prevVer + "，已拒绝写入";
      }
      return "";
    }
    function readFlag() {
      return new Promise(function(r) {
        flags.read(function(f) {
          r(!!(f && f.autoCloud));
        });
      });
    }
    async function syncInner(force) {
      const enabled = await readFlag();
      if (!enabled && !force) return { skipped: "off" };
      let lists;
      try {
        lists = await Promise.all([pull("white"), pull("black")]);
      } catch (e) {
        warn("[SilverFoxBlocker][自动更新] 本轮跳过：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      const white = lists[0], black = lists[1];
      try {
        const cur = await new Promise(function(resolve) {
          storage.local.get({
            [CLOUD_KEYS2.white]: [],
            [CLOUD_KEYS2.black]: [],
            [CLOUD_KEYS2.correct]: [],
            [CLOUD_KEYS2.exception]: [],
            [CLOUD_KEYS2.meta]: {}
          }, resolve);
        });
        const prevMeta = cur[CLOUD_KEYS2.meta] || {};
        const prevWhiteVer = cloudStoredVersion2(prevMeta.white);
        const prevBlackVer = cloudStoredVersion2(prevMeta.black);
        const tooOld = versionReject("白名单", white.version, prevWhiteVer) || versionReject("黑名单", black.version, prevBlackVer);
        if (tooOld) {
          warn("[SilverFoxBlocker][自动更新] " + tooOld);
          return { ok: false, error: tooOld, rejected: "older" };
        }
        const whiteHash = contentSig([white.list, white.exceptions, white.correct]);
        const blackHash = contentSig([black.list]);
        const prevWhiteHash = prevMeta.white && prevMeta.white.hash;
        const prevBlackHash = prevMeta.black && prevMeta.black.hash;
        const conflict = function(label, candHash, prevHash, candVer, prevVer) {
          if (prevHash && candHash !== prevHash && sameVersion(candVer, prevVer)) {
            return label + "：同一时间戳 " + candVer + " 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入";
          }
          return "";
        };
        const excRepairW = hasWwwException(white) && !!prevWhiteHash && excOldHashOf(white) === prevWhiteHash;
        const conflictMsg = (excRepairW ? "" : conflict("白名单", whiteHash, prevWhiteHash, white.version, prevWhiteVer)) || conflict("黑名单", blackHash, prevBlackHash, black.version, prevBlackVer);
        if (conflictMsg) {
          warn("[SilverFoxBlocker][自动更新] " + conflictMsg);
          return { ok: false, error: conflictMsg, rejected: "conflict" };
        }
        const diff = function(prev, next) {
          const ps = new Set(prev || []), ns = new Set(next);
          return {
            added: next.filter(function(d) {
              return !ps.has(d);
            }).length,
            removed: (prev || []).filter(function(d) {
              return !ns.has(d);
            }).length
          };
        };
        const sameW = sameList2(cur[CLOUD_KEYS2.white], white.list);
        const sameB = sameList2(cur[CLOUD_KEYS2.black], black.list);
        const sameC = JSON.stringify(cur[CLOUD_KEYS2.correct] || []) === JSON.stringify(white.correct || []);
        const sameE = JSON.stringify(cur[CLOUD_KEYS2.exception] || []) === JSON.stringify(white.exceptions || []);
        const dw = diff(cur[CLOUD_KEYS2.white], white.list);
        const db = diff(cur[CLOUD_KEYS2.black], black.list);
        const stamp = now();
        const meta = Object.assign({}, cur[CLOUD_KEYS2.meta] || {});
        meta.white = {
          updated: stamp,
          count: white.list.length,
          pulled: white.list.length + white.dropped.length,
          added: dw.added,
          removed: dw.removed,
          wild: white.wild.length,
          dropped: white.dropped.length,
          paths: white.paths || 0,
          drops: white.dropped.slice(0, 40),
          correct: (white.correct || []).length,
          exceptions: (white.exceptions || []).length,
          source: white.source || "云端接口",
          // 2026-12-16：记录本次写入所依据的名单分发日期（YYYY-MM-DD）
          version: white.version || "",
          // 2026-12-17：内容指纹（同时间戳防覆盖）
          hash: whiteHash,
          auto: true
        };
        meta.black = {
          updated: stamp,
          count: black.list.length,
          pulled: black.list.length + black.dropped.length,
          added: db.added,
          removed: db.removed,
          wild: black.wild.length,
          dropped: black.dropped.length,
          paths: black.paths || 0,
          drops: black.dropped.slice(0, 40),
          source: black.source || "云端接口",
          // 2026-12-16：同上
          version: black.version || "",
          // 2026-12-17：同上
          hash: blackHash,
          auto: true
        };
        meta.excNorm = 2;
        meta.dist = white.version && black.version ? white.version > black.version ? white.version : black.version : white.version || black.version || prevMeta.dist || "";
        const payload = { [CLOUD_KEYS2.meta]: meta };
        if (!sameW) payload[CLOUD_KEYS2.white] = white.list;
        if (!sameC) payload[CLOUD_KEYS2.correct] = white.correct || [];
        if (!sameE) payload[CLOUD_KEYS2.exception] = white.exceptions || [];
        if (!sameB) payload[CLOUD_KEYS2.black] = black.list;
        await new Promise(function(resolve) {
          storage.local.set(payload, resolve);
        });
        if (runtime.lastError) throw new Error(runtime.lastError.message || "写入失败");
        flags.markRun(LAST_CLOUD_KEY2);
        log("[SilverFoxBlocker][自动更新] 已同步：黑 " + black.list.length + " 条（新增 " + db.added + " / 移除 " + db.removed + "），白 " + white.list.length + " 条（新增 " + dw.added + " / 移除 " + dw.removed + "），官网映射 " + (white.correct || []).length + " 条" + (meta.dist ? "，名单日期 " + meta.dist : ""));
        return { ok: true, white: white.list.length, black: black.list.length, version: meta.dist || "" };
      } catch (e) {
        warn("[SilverFoxBlocker][自动更新] 写入失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    async function run(force) {
      if (inFlight) return { skipped: "busy" };
      if (!force && !await flags.due(LAST_CLOUD_KEY2, cloudPeriod) && !await resyncNeeded()) {
        return { skipped: "not-due" };
      }
      inFlight = syncInner(force);
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { pull, run, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/app/autoupdate/gray.js
  function cleanDomains(arr) {
    const out = [];
    const seen = /* @__PURE__ */ Object.create(null);
    const list = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < list.length; i++) {
      let d = String(list[i] == null ? "" : list[i]).trim().toLowerCase();
      if (!d) continue;
      d = d.replace(/^https?:\/\//, "").split("/")[0].split("?")[0].split("#")[0].replace(/:\d+$/, "");
      d = d.replace(/^\.+/, "").replace(/\.+$/, "");
      if (!d || d.indexOf(" ") !== -1 || d.length > 253) continue;
      if (!/^[a-z0-9.-]+$/.test(d) || d.indexOf("..") !== -1) continue;
      if (seen[d]) continue;
      seen[d] = 1;
      out.push(d);
    }
    return out;
  }
  function createGraySync(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const storage = p.storage;
    const runtime = p.runtime;
    const decryptSnapshot = p.decryptSnapshot;
    const CLOUD_API2 = p.CLOUD_API;
    const CLOUD_API_KEY2 = p.CLOUD_API_KEY;
    const CLOUD_KEY = p.CLOUD_KEY;
    const LAST_KEY = p.LAST_KEY;
    const period = p.grayPeriod;
    const mirror = p.mirror || {};
    const apiTimeout = p.apiTimeout || 8e3;
    const mirrorTimeout = p.mirrorTimeout || 6e3;
    const cloudVersionOfFn = p.cloudVersionOf || cloudVersionOf;
    const cloudStoredVersionFn = p.cloudStoredVersion || cloudStoredVersion;
    const cloudVersionOlderFn = p.cloudVersionOlder || cloudVersionOlder;
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    let inFlight = null;
    function respHeader(json, name) {
      try {
        const meta = json && json.__sfMeta;
        const h = meta && meta.headers;
        return h && typeof h.get === "function" ? h.get(name) : null;
      } catch (e) {
        return null;
      }
    }
    function newer(a, b) {
      if (!a) return b || "";
      if (!b) return a;
      return cloudVersionOlderFn(a, b) ? b : a;
    }
    function mirrorCandidates() {
      const repo = mirror.repo || "";
      const branch = mirror.branch || "main";
      const dir = mirror.dir || "Cloud";
      const file = mirror.file || "graylist.json.enc";
      const raw = "https://raw.githubusercontent.com/" + repo + "/" + branch + "/" + dir + "/" + file;
      const out = [{ name: "GitHub 镜像", url: raw + "?_=" + now() }];
      const proxies = Array.isArray(mirror.proxies) ? mirror.proxies : [];
      for (let i = 0; i < proxies.length; i++) {
        out.push({ name: proxies[i].name + " 代理", url: proxies[i].prefix + raw });
      }
      if (mirror.giteeBase) {
        out.push({ name: "Gitee 镜像", url: mirror.giteeBase + file + "?_=" + now() });
      }
      return out;
    }
    async function pullApi() {
      const url = CLOUD_API2 + "?type=gray&_=" + now();
      const json = await fetchJson(url, { headers: { "X-API-Key": CLOUD_API_KEY2 } }, apiTimeout);
      if (String(respHeader(json, "X-Data-Stale") || "") === "1") {
        throw new Error("服务端返回旧缓存副本（X-Data-Stale），已拒绝写入");
      }
      const ver = newer(
        newer(cloudVersionOfFn(json), cloudVersionOfFn(respHeader(json, "X-List-Version"))),
        cloudVersionOfFn(respHeader(json, "Last-Modified"))
      );
      const raws = extractDomains(json);
      if (!raws) throw new Error("返回的结构无法识别（找不到域名数组）");
      return { domains: cleanDomains(raws), version: ver, source: "云端接口" };
    }
    async function pullMirror(apiErr) {
      const cands = mirrorCandidates();
      const errs = [];
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        try {
          const body = await fetchJson(c.url, {}, mirrorTimeout);
          const envVersion = body && typeof body === "object" ? cloudVersionOfFn(body.version) : "";
          const envAt = body && typeof body === "object" ? cloudVersionOfFn(body.at) : "";
          let json = body;
          if (json && typeof json === "object" && json._enc) {
            if (typeof decryptSnapshot !== "function") throw new Error("缺少解密端口");
            json = await decryptSnapshot(json);
          }
          const raws = extractDomains(json);
          if (!raws) throw new Error("返回的结构无法识别（找不到域名数组）");
          const ver = newer(newer(cloudVersionOfFn(json), envVersion), envAt);
          return { domains: cleanDomains(raws), version: ver, source: c.name };
        } catch (e) {
          const msg = e && e.message ? e.message : "网络错误";
          errs.push(c.name + "：" + (/abort/i.test(msg) ? "超时" : msg));
        }
      }
      const head = errs.slice(0, 3).join("；");
      throw new Error("云端接口失败（" + (apiErr && apiErr.message ? apiErr.message : apiErr) + "），加密镜像亦不可用（" + head + (errs.length > 3 ? " 等" : "") + "）");
    }
    async function pull() {
      try {
        return await pullApi();
      } catch (e) {
        warn("[SilverFoxBlocker][灰名单] 云端接口失败，回退加密镜像：", e && e.message ? e.message : e);
        return await pullMirror(e);
      }
    }
    async function syncInner(force) {
      const enabled = await readFlag();
      if (!enabled && !force) return { skipped: "off" };
      let cand;
      try {
        cand = await pull();
      } catch (e) {
        warn("[SilverFoxBlocker][灰名单] 本轮跳过：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      try {
        const cur = await new Promise(function(resolve) {
          storage.local.get({ [CLOUD_KEY]: null }, resolve);
        });
        const prev = cur && cur[CLOUD_KEY] && typeof cur[CLOUD_KEY] === "object" ? cur[CLOUD_KEY] : null;
        const prevVer = prev ? cloudStoredVersionFn(prev) || cloudVersionOfFn(prev.version) : "";
        if (prevVer) {
          if (!cand.version) {
            const msg = "灰名单缺少分发日期，无法确认不早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][灰名单] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          if (cloudVersionOlderFn(cand.version, prevVer)) {
            const msg = "灰名单分发日期 " + cand.version + " 早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][灰名单] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          const eq = !cloudVersionOlderFn(cand.version, prevVer) && !cloudVersionOlderFn(prevVer, cand.version);
          if (eq && !sameList(prev.domains || [], cand.domains)) {
            const msg = "灰名单同一时间戳 " + cand.version + " 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入";
            warn("[SilverFoxBlocker][灰名单] " + msg);
            return { ok: false, error: msg, rejected: "conflict" };
          }
        }
        const prevDomains = prev && Array.isArray(prev.domains) ? prev.domains : [];
        if (prev && sameList(prevDomains, cand.domains) && (!cand.version || cand.version === prevVer)) {
          flags.markRun(LAST_KEY);
          log("[SilverFoxBlocker][灰名单] 无变化（" + cand.domains.length + " 条）");
          return { ok: true, gray: cand.domains.length, version: cand.version || "", unchanged: true, source: cand.source };
        }
        const payload = {
          version: cand.version || "",
          domains: cand.domains,
          source: cand.source || "云端接口",
          updated: now()
        };
        await new Promise(function(resolve) {
          storage.local.set({ [CLOUD_KEY]: payload }, resolve);
        });
        if (runtime && runtime.lastError) throw new Error(runtime.lastError.message || "写入失败");
        flags.markRun(LAST_KEY);
        log("[SilverFoxBlocker][灰名单] 已同步 " + cand.domains.length + " 条（来源：" + payload.source + (payload.version ? "，版本 " + payload.version : "") + "）");
        return { ok: true, gray: cand.domains.length, version: payload.version, source: payload.source };
      } catch (e) {
        warn("[SilverFoxBlocker][灰名单] 写入失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    function readFlag() {
      return new Promise(function(r) {
        try {
          flags.read(function(f) {
            r(!!(f && f.autoCloud));
          });
        } catch (e) {
          r(true);
        }
      });
    }
    async function run(force) {
      if (inFlight) return { skipped: "busy" };
      if (!force && !await flags.due(LAST_KEY, period)) return { skipped: "not-due" };
      inFlight = syncInner(force);
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { pull, run, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/domain/cluster-snapshot/index.js
  var CLUSTER_SCHEMA = "sf-cluster-2";
  var MAX_CLUSTERS = 200;
  var MAX_TOKENS = 96;
  var MAX_HASH_LIST = 16;
  var MAX_BOILERPLATE = 64;
  var MAX_REVOKED = 200;
  var MIN_OVERLAP = 2;
  var HEX_RE = /^[0-9a-f]{8,32}$/;
  var ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/;
  function hexList(v, max) {
    const out = [];
    const seen = /* @__PURE__ */ Object.create(null);
    const list = Array.isArray(v) ? v : [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const h = String(list[i] == null ? "" : list[i]).trim().toLowerCase();
      if (!HEX_RE.test(h) || seen[h]) continue;
      seen[h] = 1;
      out.push(h);
    }
    return out;
  }
  function strList(v, max) {
    const list = Array.isArray(v) ? v : [];
    const out = [];
    for (let i = 0; i < list.length && out.length < max; i++) {
      const s = String(list[i] == null ? "" : list[i]).trim();
      if (!s) continue;
      const x = s.slice(0, 80);
      if (out.indexOf(x) === -1) out.push(x);
    }
    return out;
  }
  function parseIsoMs(v) {
    if (typeof v !== "string") return 0;
    const s = v.trim();
    if (!ISO_RE.test(s)) return 0;
    const ms = Date.parse(s);
    return isFinite(ms) ? ms : 0;
  }
  function parseSnapshot(raw, now) {
    let j = raw;
    if (typeof j === "string") {
      try {
        j = JSON.parse(j);
      } catch (e) {
        return null;
      }
    }
    if (!j || typeof j !== "object" || Array.isArray(j) || !Array.isArray(j.clusters)) return null;
    if (String(j.schema || "").trim() !== CLUSTER_SCHEMA) return null;
    const reviewedAt = String(j.reviewedAt == null ? "" : j.reviewedAt).trim().slice(0, 40);
    const expiresAt = String(j.expiresAt == null ? "" : j.expiresAt).trim().slice(0, 40);
    const revMs = parseIsoMs(reviewedAt);
    const expMs = parseIsoMs(expiresAt);
    if (!revMs || !expMs || expMs <= revMs) return null;
    const t = typeof now === "number" && isFinite(now) ? now : Date.now();
    if (expMs <= t) return null;
    const revoked = strList(j.revoked, MAX_REVOKED);
    const revokedSet = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < revoked.length; i++) revokedSet[revoked[i].toLowerCase()] = 1;
    const boilerplate = hexList(j.boilerplate, MAX_BOILERPLATE);
    const clusters = [];
    for (let i = 0; i < j.clusters.length && clusters.length < MAX_CLUSTERS; i++) {
      const c = j.clusters[i];
      if (!c || typeof c !== "object") continue;
      const skeletons = hexList(c.skeletons || (c.skeleton ? [c.skeleton] : []), MAX_HASH_LIST);
      const doms = hexList(c.doms || (c.dom ? [c.dom] : []), MAX_HASH_LIST);
      const classes = hexList(c.classes || (c.cls ? [c.cls] : []), MAX_HASH_LIST);
      const tokens = hexList(c.tokens || c.tokenHashes, MAX_TOKENS);
      if (!skeletons.length) continue;
      if (!doms.length && !classes.length && tokens.length < MIN_OVERLAP) continue;
      const id = String(c.id || "c" + (clusters.length + 1)).slice(0, 32);
      if (revokedSet[id.toLowerCase()]) continue;
      let isRevoked = false;
      for (let k = 0; k < skeletons.length; k++) {
        if (revokedSet[skeletons[k].toLowerCase()]) {
          isRevoked = true;
          break;
        }
      }
      if (isRevoked) continue;
      const cRev = c.reviewedAt !== void 0 ? parseIsoMs(c.reviewedAt) : revMs;
      const cExp = c.expiresAt !== void 0 ? parseIsoMs(c.expiresAt) : expMs;
      if (!cRev || !cExp || cExp <= cRev) continue;
      if (cExp <= t) continue;
      clusters.push({
        id,
        size: Math.max(1, Math.min(9999, Math.floor(Number(c.size) || 1))),
        confidence: String(c.confidence || "").slice(0, 16),
        mode: String(c.mode || "") === "shadow" ? "shadow" : "warn",
        skeletons,
        doms,
        classes,
        tokens,
        reviewedAt: c.reviewedAt !== void 0 ? String(c.reviewedAt).trim().slice(0, 40) : reviewedAt,
        expiresAt: c.expiresAt !== void 0 ? String(c.expiresAt).trim().slice(0, 40) : expiresAt
      });
    }
    if (!clusters.length) return null;
    return {
      schema: CLUSTER_SCHEMA,
      version: String(j.version || j.updated || "").slice(0, 64),
      reviewedAt,
      expiresAt,
      revoked,
      boilerplate,
      clusters
    };
  }

  // src/app/autoupdate/cluster.js
  function snapshotSig(snap) {
    const s = snap || {};
    const clusters = (Array.isArray(s.clusters) ? s.clusters : []).map(function(c) {
      const o = c && typeof c === "object" ? c : {};
      function arr(v) {
        return Array.isArray(v) ? v : [];
      }
      return {
        id: String(o.id || ""),
        size: Number(o.size) || 0,
        confidence: String(o.confidence || ""),
        mode: String(o.mode || "warn"),
        skeletons: arr(o.skeletons),
        doms: arr(o.doms),
        classes: arr(o.classes),
        tokens: arr(o.tokens),
        reviewedAt: String(o.reviewedAt || ""),
        expiresAt: String(o.expiresAt || "")
      };
    });
    return JSON.stringify({
      schema: String(s.schema || ""),
      version: String(s.version || ""),
      reviewedAt: String(s.reviewedAt || ""),
      expiresAt: String(s.expiresAt || ""),
      revoked: Array.isArray(s.revoked) ? s.revoked : [],
      boilerplate: Array.isArray(s.boilerplate) ? s.boilerplate : [],
      clusters
    });
  }
  function createClusterSync(port) {
    const p = port || {};
    const flags = p.flags;
    const fetchJson = p.fetchJson;
    const storage = p.storage;
    const runtime = p.runtime;
    const decryptSnapshot = p.decryptSnapshot;
    const CLOUD_API2 = p.CLOUD_API;
    const CLOUD_API_KEY2 = p.CLOUD_API_KEY;
    const CLOUD_KEY = p.CLOUD_KEY;
    const LAST_KEY = p.LAST_KEY;
    const period = p.clusterPeriod;
    const mirror = p.mirror || {};
    const apiTimeout = p.apiTimeout || 8e3;
    const mirrorTimeout = p.mirrorTimeout || 6e3;
    const cloudVersionOfFn = p.cloudVersionOf || cloudVersionOf;
    const cloudStoredVersionFn = p.cloudStoredVersion || cloudStoredVersion;
    const cloudVersionOlderFn = p.cloudVersionOlder || cloudVersionOlder;
    const log = p.log || function() {
    };
    const warn = p.warn || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    let inFlight = null;
    function respHeader(json, name) {
      try {
        const meta = json && json.__sfMeta;
        const h = meta && meta.headers;
        return h && typeof h.get === "function" ? h.get(name) : null;
      } catch (e) {
        return null;
      }
    }
    function newer(a, b) {
      if (!a) return b || "";
      if (!b) return a;
      return cloudVersionOlderFn(a, b) ? b : a;
    }
    function mirrorCandidates() {
      const repo = mirror.repo || "";
      const branch = mirror.branch || "main";
      const dir = mirror.dir || "Cloud";
      const file = mirror.file || "cluster-snapshot.json.enc";
      const raw = "https://raw.githubusercontent.com/" + repo + "/" + branch + "/" + dir + "/" + file;
      const out = [{ name: "GitHub 镜像", url: raw + "?_=" + now() }];
      const proxies = Array.isArray(mirror.proxies) ? mirror.proxies : [];
      for (let i = 0; i < proxies.length; i++) {
        out.push({ name: proxies[i].name + " 代理", url: proxies[i].prefix + raw });
      }
      if (mirror.giteeBase) {
        out.push({ name: "Gitee 镜像", url: mirror.giteeBase + file + "?_=" + now() });
      }
      return out;
    }
    async function pullApi() {
      const url = CLOUD_API2 + "?type=cluster&_=" + now();
      const json = await fetchJson(url, { headers: { "X-API-Key": CLOUD_API_KEY2 } }, apiTimeout);
      if (String(respHeader(json, "X-Data-Stale") || "") === "1") {
        throw new Error("服务端返回旧缓存副本（X-Data-Stale），已拒绝写入");
      }
      const snap = parseSnapshot(json, now());
      if (!snap) throw new Error("聚类快照无效（需 sf-cluster-2、带 reviewedAt/expiresAt 且未过期）");
      const ver = newer(
        newer(cloudVersionOfFn(json), cloudVersionOfFn(respHeader(json, "X-List-Version"))),
        cloudVersionOfFn(respHeader(json, "Last-Modified"))
      );
      return { snap, version: ver || snap.version || "", source: "云端接口" };
    }
    async function pullMirror(apiErr) {
      const cands = mirrorCandidates();
      const errs = [];
      for (let i = 0; i < cands.length; i++) {
        const c = cands[i];
        try {
          const body = await fetchJson(c.url, {}, mirrorTimeout);
          const envVersion = body && typeof body === "object" ? cloudVersionOfFn(body.version) : "";
          const envAt = body && typeof body === "object" ? cloudVersionOfFn(body.at) : "";
          let json = body;
          if (json && typeof json === "object" && json._enc) {
            if (typeof decryptSnapshot !== "function") throw new Error("缺少解密端口");
            json = await decryptSnapshot(json);
          }
          const snap = parseSnapshot(json, now());
          if (!snap) throw new Error("聚类快照无效（需 sf-cluster-2、带 reviewedAt/expiresAt 且未过期）");
          const ver = newer(newer(cloudVersionOfFn(json), envVersion), envAt) || snap.version || "";
          return { snap, version: ver, source: c.name };
        } catch (e) {
          const msg = e && e.message ? e.message : "网络错误";
          errs.push(c.name + "：" + (/abort/i.test(msg) ? "超时" : msg));
        }
      }
      const head = errs.slice(0, 3).join("；");
      throw new Error("云端接口失败（" + (apiErr && apiErr.message ? apiErr.message : apiErr) + "），加密镜像亦不可用（" + head + (errs.length > 3 ? " 等" : "") + "）");
    }
    async function pull() {
      try {
        return await pullApi();
      } catch (e) {
        warn("[SilverFoxBlocker][聚类快照] 云端接口失败，回退加密镜像：", e && e.message ? e.message : e);
        return await pullMirror(e);
      }
    }
    async function syncInner(force) {
      const enabled = await readFlag();
      if (!enabled && !force) return { skipped: "off" };
      let cand;
      try {
        cand = await pull();
      } catch (e) {
        warn("[SilverFoxBlocker][聚类快照] 本轮跳过：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
      try {
        const cur = await new Promise(function(resolve) {
          storage.local.get({ [CLOUD_KEY]: null }, resolve);
        });
        const prev = cur && cur[CLOUD_KEY] && typeof cur[CLOUD_KEY] === "object" ? cur[CLOUD_KEY] : null;
        const prevVer = prev ? cloudStoredVersionFn(prev) || cloudVersionOfFn(prev.version) : "";
        if (prevVer) {
          if (!cand.version) {
            const msg = "聚类快照缺少分发日期，无法确认不早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][聚类快照] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          if (cloudVersionOlderFn(cand.version, prevVer)) {
            const msg = "聚类快照分发日期 " + cand.version + " 早于上次更新的 " + prevVer + "，已拒绝写入";
            warn("[SilverFoxBlocker][聚类快照] " + msg);
            return { ok: false, error: msg, rejected: "older" };
          }
          const eq = !cloudVersionOlderFn(cand.version, prevVer) && !cloudVersionOlderFn(prevVer, cand.version);
          if (eq && snapshotSig(prev) !== snapshotSig(cand.snap)) {
            const msg = "聚类快照同一时间戳 " + cand.version + " 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入";
            warn("[SilverFoxBlocker][聚类快照] " + msg);
            return { ok: false, error: msg, rejected: "conflict" };
          }
        }
        if (prev && snapshotSig(prev) === snapshotSig(cand.snap) && (!cand.version || cand.version === prevVer)) {
          flags.markRun(LAST_KEY);
          log("[SilverFoxBlocker][聚类快照] 无变化（" + cand.snap.clusters.length + " 簇）");
          return { ok: true, clusters: cand.snap.clusters.length, version: cand.version || "", unchanged: true, source: cand.source };
        }
        const payload = {
          version: cand.version || cand.snap.version || "",
          schema: cand.snap.schema || "",
          reviewedAt: cand.snap.reviewedAt || "",
          expiresAt: cand.snap.expiresAt || "",
          revoked: cand.snap.revoked || [],
          boilerplate: cand.snap.boilerplate || [],
          clusters: cand.snap.clusters || [],
          source: cand.source || "云端接口",
          updated: now()
        };
        await new Promise(function(resolve) {
          storage.local.set({ [CLOUD_KEY]: payload }, resolve);
        });
        if (runtime && runtime.lastError) throw new Error(runtime.lastError.message || "写入失败");
        flags.markRun(LAST_KEY);
        log("[SilverFoxBlocker][聚类快照] 已同步 " + payload.clusters.length + " 簇（来源：" + payload.source + (payload.version ? "，版本 " + payload.version : "") + "）");
        return { ok: true, clusters: payload.clusters.length, version: payload.version, source: payload.source };
      } catch (e) {
        warn("[SilverFoxBlocker][聚类快照] 写入失败：", e && e.message ? e.message : e);
        return { ok: false, error: String(e && e.message ? e.message : e) };
      }
    }
    function readFlag() {
      return new Promise(function(r) {
        try {
          flags.read(function(f) {
            r(!!(f && f.autoCloud));
          });
        } catch (e) {
          r(true);
        }
      });
    }
    async function run(force) {
      if (inFlight) return { skipped: "busy" };
      if (!force && !await flags.due(LAST_KEY, period)) return { skipped: "not-due" };
      inFlight = syncInner(force);
      try {
        return await inFlight;
      } finally {
        inFlight = null;
      }
    }
    return { pull, run, isBusy: function() {
      return !!inFlight;
    } };
  }

  // src/app/alarms/index.js
  var alarms_exports = {};
  __export(alarms_exports, {
    createAlarmRegistry: () => createAlarmRegistry,
    createAlarmScheduler: () => createAlarmScheduler
  });

  // src/app/alarms/registry.js
  function createAlarmRegistry() {
    const exact = /* @__PURE__ */ new Map();
    const prefixes = [];
    function define(name, handler) {
      if (!name || typeof name !== "string") throw new Error("alarm name must be a non-empty string");
      if (typeof handler !== "function") throw new Error("alarm handler must be a function: " + name);
      if (exact.has(name)) throw new Error("alarm already defined: " + name);
      exact.set(name, handler);
    }
    function definePrefix(prefix, handler) {
      if (!prefix || typeof prefix !== "string") throw new Error("alarm prefix must be a non-empty string");
      if (typeof handler !== "function") throw new Error("alarm handler must be a function: " + prefix);
      for (let i = 0; i < prefixes.length; i++) {
        if (prefixes[i].prefix === prefix) throw new Error("alarm prefix already defined: " + prefix);
      }
      prefixes.push({ prefix, handler });
    }
    function dispatch(alarm) {
      if (!alarm || !alarm.name) return false;
      const name = String(alarm.name);
      const hit = exact.get(name);
      if (hit) {
        hit(alarm);
        return true;
      }
      for (let i = 0; i < prefixes.length; i++) {
        if (name.indexOf(prefixes[i].prefix) === 0) {
          prefixes[i].handler(alarm);
          return true;
        }
      }
      return false;
    }
    function names() {
      return Array.from(exact.keys());
    }
    function prefixes_() {
      return prefixes.map(function(p) {
        return p.prefix;
      });
    }
    return { define, definePrefix, dispatch, names, prefixes: prefixes_ };
  }

  // src/app/alarms/schedule.js
  function createAlarmScheduler(port) {
    const p = port || {};
    const alarms = p.alarms;
    const now = p.now || function() {
      return Date.now();
    };
    function ensurePeriodic(name, periodMinutes, firstDelayMinutes) {
      if (!alarms || !alarms.get) return;
      try {
        alarms.get(name, function(a) {
          if (a) return;
          try {
            const opt = { periodInMinutes: periodMinutes };
            if (typeof firstDelayMinutes === "number") opt.delayInMinutes = firstDelayMinutes;
            alarms.create(name, opt);
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    function fireOnce(name, delayMs) {
      if (!alarms || !alarms.create) return;
      try {
        alarms.create(name, { when: now() + delayMs });
      } catch (e) {
      }
    }
    function cancel(name) {
      if (!alarms || !alarms.clear) return;
      try {
        alarms.clear(name, function() {
        });
      } catch (e) {
      }
    }
    return { ensurePeriodic, fireOnce, cancel };
  }

  // src/app/notify/index.js
  var notify_exports = {};
  __export(notify_exports, {
    createDesktopNotifier: () => createDesktopNotifier,
    createExeNotificationActions: () => createExeNotificationActions,
    createNotificationRouter: () => createNotificationRouter
  });

  // src/app/notify/desktop.js
  function createDesktopNotifier(port) {
    const p = port || {};
    const notifications = p.notifications;
    const runtime = p.runtime;
    const t = p.t || function(zh) {
      return zh;
    };
    const now = p.now || function() {
      return Date.now();
    };
    const setTimer = p.setTimeout || (typeof setTimeout === "function" ? setTimeout : null);
    const EXE_PREFIX = p.EXE_PREFIX || "sf-exe-";
    const DANGER_PREFIX = p.DANGER_PREFIX || "sf-";
    const DANGER_TTL_MS = typeof p.DANGER_TTL_MS === "number" ? p.DANGER_TTL_MS : 1e4;
    function iconUrl() {
      try {
        return runtime.getURL("icons/icon128.png");
      } catch (e) {
        return "";
      }
    }
    function clear(nid, readLastError) {
      try {
        if (!nid || !notifications || !notifications.clear) return;
        notifications.clear(nid, function() {
          if (readLastError) void runtime.lastError;
        });
      } catch (e) {
      }
    }
    function exePaused(o) {
      const oo = o || {};
      try {
        if (!notifications || !notifications.create) return null;
        const dlId = oo.downloadId;
        const nid = EXE_PREFIX + (dlId != null ? String(dlId) : "x" + now());
        const host = oo.host || "";
        const filename = oo.filename || "";
        notifications.create(nid, {
          type: "basic",
          iconUrl: iconUrl(),
          title: t("已暂停一个可执行文件下载", "An executable download was paused"),
          message: t(
            "来自 " + (host || "未知站点") + " 的 " + (filename || "文件") + " 可能不是由你的点击触发的，已暂停。点「继续下载」放行，或到下载栏里恢复 / 删除。",
            "The " + (filename || "file") + " from " + (host || "an unknown site") + " may not have been triggered by your click, so it was paused. Choose Resume to allow it, or resume / delete it from the download bar."
          ),
          priority: 1,
          // 没有页面内确认条可挂时的唯一出口，必须给「继续」和「保持拦截」两条路
          buttons: [{ title: t("继续下载", "Resume") }, { title: t("保持拦截", "Keep blocked") }],
          requireInteraction: false
        }, function() {
          void runtime.lastError;
        });
        return nid;
      } catch (e) {
        return null;
      }
    }
    function danger(o) {
      const oo = o || {};
      try {
        if (!notifications || !notifications.create) return null;
        const nid = DANGER_PREFIX + now();
        notifications.create(nid, {
          type: "basic",
          iconUrl: iconUrl(),
          title: oo.title || t("⚠️ SilverFoxBlocker 提醒", "⚠️ SilverFoxBlocker alert"),
          message: oo.message || t("发现高风险站点", "High-risk site found"),
          priority: 1,
          requireInteraction: false
        }, function() {
        });
        if (setTimer) {
          setTimer(function() {
            clear(nid, false);
          }, DANGER_TTL_MS);
        }
        return nid;
      } catch (e) {
        return null;
      }
    }
    return {
      exePaused,
      danger,
      clear,
      EXE_PREFIX
    };
  }

  // src/app/notify/actions.js
  function createExeNotificationActions(port) {
    const p = port || {};
    const EXE_PREFIX = p.EXE_PREFIX || "sf-exe-";
    const clear = p.clear || function() {
    };
    const resume = p.resume || function() {
    };
    const cancel = p.cancel || function() {
    };
    function button(nid, btnIndex) {
      if (typeof nid !== "string" || nid.indexOf(EXE_PREFIX) !== 0) return false;
      const raw = nid.slice(EXE_PREFIX.length);
      const dlId = /^\d+$/.test(raw) ? Number(raw) : null;
      clear(nid, true);
      if (dlId == null) return true;
      if (btnIndex === 0) {
        resume(dlId, function() {
        });
      } else {
        cancel(dlId);
      }
      return true;
    }
    return { button };
  }

  // src/app/notify/router.js
  function createNotificationRouter() {
    const clickedRules = [];
    const buttonRules = [];
    function add(rules, prefix, handler, evName) {
      if (!prefix || typeof prefix !== "string") throw new Error("notification prefix must be a non-empty string");
      if (typeof handler !== "function") throw new Error("notification handler must be a function: " + prefix);
      for (let i = 0; i < rules.length; i++) {
        if (rules[i].prefix === prefix) throw new Error(evName + " prefix already routed: " + prefix);
      }
      rules.push({ prefix, handler });
    }
    function onClicked(prefix, handler) {
      add(clickedRules, prefix, handler, "onClicked");
    }
    function onButton(prefix, handler) {
      add(buttonRules, prefix, handler, "onButtonClicked");
    }
    function route(rules, nid, btnIndex) {
      if (typeof nid !== "string" || !nid) return false;
      for (let i = 0; i < rules.length; i++) {
        if (nid.indexOf(rules[i].prefix) === 0) {
          rules[i].handler(nid, btnIndex);
          return true;
        }
      }
      return false;
    }
    function clicked(nid) {
      return route(clickedRules, nid, void 0);
    }
    function button(nid, btnIndex) {
      return route(buttonRules, nid, btnIndex);
    }
    function routes() {
      return {
        clicked: clickedRules.map(function(r) {
          return r.prefix;
        }),
        button: buttonRules.map(function(r) {
          return r.prefix;
        })
      };
    }
    return { onClicked, onButton, clicked, button, routes };
  }

  // src/app/intel/index.js
  var intel_exports = {};
  __export(intel_exports, {
    ADBLOCK_LISTS: () => ADBLOCK_LISTS,
    INTEL_RESULT_TTL_MS: () => INTEL_RESULT_TTL_MS,
    OPENPHISH_FEED_SOURCES: () => OPENPHISH_FEED_SOURCES,
    PARTNER_UPDATE: () => PARTNER_UPDATE,
    PD_FEED_SOURCES: () => PD_FEED_SOURCES,
    createAdBlockList: () => createAdBlockList,
    createFoxApi: () => createFoxApi,
    createHaGeZi: () => createHaGeZi,
    createIntelRegistry: () => createIntelRegistry,
    createOpenPhish: () => createOpenPhish,
    createPartnerOfficial: () => createPartnerOfficial,
    createPhishDestroy: () => createPhishDestroy,
    createResultCache: () => createResultCache,
    hgFeedSources: () => hgFeedSources
  });

  // src/app/intel/registry.js
  var REQUIRED_FIELDS = ["id", "kind", "settingsKey", "notifyType"];
  var REQUIRED_METHODS = ["load", "update", "hit", "stat", "release", "notify"];
  function assertSource(s) {
    if (!s || typeof s !== "object") throw new Error("intel source must be an object");
    REQUIRED_FIELDS.forEach(function(f) {
      if (!s[f] || typeof s[f] !== "string") throw new Error("intel source missing field: " + f);
    });
    REQUIRED_METHODS.forEach(function(m) {
      if (typeof s[m] !== "function") throw new Error("intel source " + s.id + " missing method: " + m);
    });
  }
  function createIntelRegistry(sources) {
    const map = /* @__PURE__ */ new Map();
    (sources || []).forEach(function(s) {
      assertSource(s);
      if (map.has(s.id)) throw new Error("intel source id duplicated: " + s.id);
      map.set(s.id, s);
    });
    function get(id) {
      return map.get(id) || null;
    }
    function has(id) {
      return map.has(id);
    }
    function all() {
      return Array.from(map.values());
    }
    function ids() {
      return Array.from(map.keys());
    }
    function group(kind) {
      return all().filter(function(s) {
        return s.kind === kind;
      }).map(function(s) {
        return s.id;
      });
    }
    function releaseAll() {
      all().forEach(function(s) {
        try {
          s.release();
        } catch (e) {
        }
      });
    }
    return { get, has, all, ids, group, releaseAll };
  }

  // src/app/intel/result-cache.js
  var INTEL_RESULT_TTL_MS = 10 * 60 * 1e3;
  function createResultCache(p) {
    const o = p || {};
    const ttl = Number(o.ttl) > 0 ? Number(o.ttl) : INTEL_RESULT_TTL_MS;
    const now = typeof o.now === "function" ? o.now : function() {
      return Date.now();
    };
    const map = /* @__PURE__ */ Object.create(null);
    function get(host) {
      if (!host) return null;
      const e = map[host];
      if (!e) return null;
      return now() - e.t < ttl ? e : null;
    }
    function put(host, results, errors) {
      if (!host) return;
      map[host] = { t: now(), r: results, e: errors };
    }
    return { get, put };
  }

  // src/domain/intel/fox-lookup.js
  function normalizeFoxLookup(json) {
    if (!json || typeof json !== "object" || typeof json.official !== "boolean") {
      return { ok: false, reason: "format" };
    }
    return {
      ok: true,
      official: json.official,
      // matched / source 只用于日志与调试展示，非字符串一律当空串（不当成「未命中」的依据）
      matched: String(json.matched == null ? "" : json.matched),
      source: String(json.source == null ? "" : json.source)
    };
  }

  // src/app/intel/foxapi.js
  function createFoxApi(env) {
    const cache = /* @__PURE__ */ new Map();
    let lastAt = 0;
    let queue = Promise.resolve();
    const maxCache = env.maxCache || 500;
    async function request(h, key) {
      const AC = env.AbortController;
      const ctrl = AC ? new AC() : null;
      const timer = env.setTimeout(function() {
        try {
          if (ctrl) ctrl.abort();
        } catch (e) {
        }
      }, env.timeout);
      try {
        const res = await env.fetch(env.endpoint + "?domain=" + encodeURIComponent(h), {
          method: "GET",
          headers: { "Authorization": "Bearer " + key },
          cache: "no-store",
          signal: ctrl ? ctrl.signal : void 0
        });
        if (res.status === 401 || res.status === 403) return { ok: false, status: res.status, reason: "auth" };
        if (res.status === 429) return { ok: false, status: 429, reason: "ratelimit" };
        if (!res.ok) return { ok: false, status: res.status, reason: "http" };
        let j = null;
        try {
          j = await res.json();
        } catch (e) {
          return { ok: false, reason: "json" };
        }
        return normalizeFoxLookup(j);
      } catch (e) {
        const aborted = e && (e.name === "AbortError" || /abort/i.test(String(e.message || "")));
        return { ok: false, reason: aborted ? "timeout" : "network" };
      } finally {
        env.clearTimeout(timer);
      }
    }
    async function lookup(host) {
      const h = String(host || "").toLowerCase().trim();
      if (!h) return { ok: false, reason: "no_host" };
      const cached = cache.get(h);
      if (cached && env.now() - cached.t < env.cacheTtl) return cached.data;
      const s = await env.getSettings();
      const ti = s && s.threatIntel || {};
      const cfg = ti.providers && ti.providers.foxapi || {};
      if (!ti.enabled || !cfg.enabled) return { ok: false, reason: "disabled" };
      let key = cfg.apiKey || "";
      if (key && typeof env.looksEncrypted === "function" && env.looksEncrypted(key)) {
        try {
          key = await env.decryptKey(key);
        } catch (e) {
          key = "";
        }
      }
      if (!key) return { ok: false, reason: "no_key" };
      const run = async function() {
        const wait = env.minInterval - (env.now() - lastAt);
        if (wait > 0) await new Promise(function(r) {
          env.setTimeout(r, wait);
        });
        lastAt = env.now();
        const data = await request(h, key);
        if (data && data.ok) {
          cache.set(h, { t: env.now(), data });
          if (cache.size > maxCache) {
            const first = cache.keys().next().value;
            if (first) cache.delete(first);
          }
        }
        return data;
      };
      const task = queue.then(run, run);
      queue = task.then(function() {
      }, function() {
      });
      return task;
    }
    return {
      lookup,
      // 测试用：缓存容器与「上次请求时间」需要能从外面看清（限流与 TTL 都要断言）
      _cache: cache,
      _lastAt: function() {
        return lastAt;
      }
    };
  }

  // src/domain/intel/domain-hit.js
  function normalize(host) {
    let d = String(host || "").toLowerCase();
    if (d.charAt(d.length - 1) === ".") d = d.slice(0, -1);
    return d;
  }
  function domainHitWith(host, test) {
    let d = normalize(host);
    while (d) {
      if (test(d)) return true;
      const i = d.indexOf(".");
      if (i < 0) return false;
      d = d.slice(i + 1);
    }
    return false;
  }
  function domainHit(set, host) {
    if (!set || !set.size) return false;
    return domainHitWith(host, function(d) {
      return set.has(d);
    });
  }

  // src/domain/intel/bloom.js
  function hashInto(out, s, start, end) {
    let h1 = 2166136261, h2 = 668265261;
    for (let i = start; i < end; i++) {
      let c = s.charCodeAt(i);
      if (c >= 65 && c <= 90) c += 32;
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = h2 + c >>> 0;
      h2 = Math.imul(h2, 2246822519) >>> 0;
      h2 = (h2 ^ h2 >>> 13) >>> 0;
    }
    out.h1 = h1 >>> 0;
    out.h2 = h2 >>> 0;
  }
  function bloomSetAt(bits, m, k, h1, h2) {
    const a = h1 >>> 0;
    const b = (h2 | 1) >>> 0;
    for (let i = 0; i < k; i++) {
      const idx = (a + Math.imul(i, b) >>> 0) % m;
      bits[idx >>> 3] |= 1 << (idx & 7);
    }
  }
  function bloomTestAt(bits, m, k, h1, h2) {
    const a = h1 >>> 0;
    const b = (h2 | 1) >>> 0;
    for (let i = 0; i < k; i++) {
      const idx = (a + Math.imul(i, b) >>> 0) % m;
      if ((bits[idx >>> 3] & 1 << (idx & 7)) === 0) return false;
    }
    return true;
  }

  // src/domain/intel/feed-parse.js
  function parseDomainLines(text) {
    const lines = String(text).split(/\r?\n/).map(function(l) {
      return l.trim();
    }).filter(function(l) {
      return l && l.charAt(0) !== "#";
    });
    const domains = /* @__PURE__ */ new Set();
    for (const u of lines) {
      try {
        let host = u;
        if (/^https?:\/\//i.test(host)) {
          host = new URL(host).hostname;
        } else if (host.indexOf("://") >= 0) {
          host = host.split("://")[1].split("/")[0].split("?")[0];
        } else {
          host = host.split("/")[0].split("?")[0];
        }
        if (host && /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(host)) domains.add(host.toLowerCase());
      } catch (e) {
      }
    }
    return Array.from(domains);
  }

  // src/data/partner-scope.js
  var PARTNER_LIMITS = {
    penalty: 45,
    // 未收录 → 风险分 +45（仅在仿冒语境下、且无足够正向证据时）
    trustReduce: 12,
    // 白名单可信降分上限（仅 fresh + 非 danger + 双源正证）
    freshDays: 30,
    // 名单更新日距今 ≤30 天：可用于「可信降分」
    maxAgeDays: 180,
    // 超过：整份名单不再参与任何判定（避免过期白名单变成漏报源）
    minPositiveSources: 2
    // 双源正证：至少两项彼此独立的本地正向证据
  };
  var PARTNER_UPDATE = {
    url: "https://site-directory-cache.pages.dev/official-domains.json",
    periodMs: 1296e6,
    // 15 天（15 * 24 * 3600 * 1000）
    retryMs: 18e5,
    // 自动更新失败后 30 分钟内不重试（手动不受限）
    timeoutMs: 3e4,
    // 3.9 MB 名单，给足超时
    maxBytes: 12582912
    // 响应体积上限 12 MB，防止异常大包占内存
  };
  var PARTNER_DENY_APEXES = [
    // 共享托管 / 用户内容平台
    "github.io",
    "githubusercontent.com",
    "gitlab.io",
    "gitee.io",
    "bitbucket.io",
    "vercel.app",
    "now.sh",
    "netlify.app",
    "netlify.com",
    "pages.dev",
    "workers.dev",
    "herokuapp.com",
    "herokussl.com",
    "appspot.com",
    "web.app",
    "firebaseapp.com",
    "glitch.me",
    "surge.sh",
    "fly.dev",
    "onrender.com",
    "render.com",
    "railway.app",
    "replit.dev",
    "replit.app",
    "repl.co",
    "deno.dev",
    "neocities.org",
    "blogspot.com",
    "blogger.com",
    "wordpress.com",
    "tumblr.com",
    "wixsite.com",
    "wix.com",
    "weebly.com",
    "squarespace.com",
    "medium.com",
    "substack.com",
    "notion.site",
    "notion.so",
    "telegraph.ph",
    // 云存储 / CDN / 基础设施根域
    "cloudfront.net",
    "amazonaws.com",
    "azurewebsites.net",
    "azureedge.net",
    "cloudapp.net",
    "aliyuncs.com",
    "myqcloud.com",
    "qcloud.com",
    "qiniudn.com",
    "bcebos.com",
    "upyun.com",
    "upaiyun.com",
    "cdn77.org",
    "fastly.net",
    "akamaized.net",
    "akamai.net",
    "cloudflare.com",
    "cloudflare.net",
    "cloudflare-dns.com",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "fbcdn.net",
    "googlevideo.com",
    "googletagmanager.com",
    "domaincontrol.com",
    // 短链
    "bit.ly",
    "bitly.com",
    "t.co",
    "tinyurl.com",
    "tiny.cc",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "v.gd",
    "rebrand.ly",
    "cutt.ly",
    "shorturl.at",
    "s.id",
    "t.cn",
    "url.cn",
    "dwz.cn",
    "suo.im",
    "mrw.so",
    "sourl.cn",
    "b23.tv",
    // 免费动态域名 / 隧道
    "ddns.net",
    "duckdns.org",
    "no-ip.org",
    "no-ip.com",
    "dynu.net",
    "hopto.org",
    "zapto.org",
    "dyndns.org",
    "freeddns.org",
    "ngrok.io",
    "ngrok-free.app",
    "trycloudflare.com",
    "localhost.run",
    "loca.lt",
    "serveo.net"
  ];

  // src/domain/intel/partner-list.js
  var _BARE_PUBLIC_SUFFIXES = [
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "ac.cn",
    "co.uk",
    "com.au",
    "com.tw",
    "co.jp",
    "co.kr",
    "com.hk"
  ];
  function partnerHostKey(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase();
    if (!h || h.length > 253) return "";
    if (h.indexOf("://") !== -1 || h.indexOf("/") !== -1 || h.indexOf("*") !== -1) return "";
    h = stripWww(h);
    if (h.endsWith(".")) h = h.slice(0, -1);
    if (!h || h.indexOf("..") !== -1 || h.endsWith("-") || h.startsWith("-")) return "";
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(h)) return "";
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return "";
    return h;
  }
  function partnerScopeAllows(raw) {
    const h = partnerHostKey(raw);
    if (!h) return false;
    for (let i = 0; i < PARTNER_DENY_APEXES.length; i++) {
      const d = PARTNER_DENY_APEXES[i];
      if (h === d || h.endsWith("." + d)) return false;
    }
    const reg = registrableDomain(h);
    if (!reg || reg.indexOf(".") === -1) return false;
    if (_BARE_PUBLIC_SUFFIXES.indexOf(h) !== -1 || _BARE_PUBLIC_SUFFIXES.indexOf(reg) !== -1) return false;
    return true;
  }
  function preparePartnerEntries(entries) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    const dropped = { invalid: 0, scope: 0, duplicate: 0, nonstring: 0 };
    if (!Array.isArray(entries)) return { domains: out, dropped };
    for (let i = 0; i < entries.length; i++) {
      const raw = entries[i];
      if (typeof raw !== "string") {
        dropped.nonstring++;
        continue;
      }
      const k = partnerHostKey(raw);
      if (!k) {
        dropped.invalid++;
        continue;
      }
      if (!partnerScopeAllows(k)) {
        dropped.scope++;
        continue;
      }
      const reg = registrableDomain(k);
      if (!reg || reg.indexOf(".") === -1) {
        dropped.invalid++;
        continue;
      }
      if (seen.has(reg)) {
        dropped.duplicate++;
        continue;
      }
      seen.add(reg);
      out.push(reg);
    }
    return { domains: out, dropped };
  }
  function partnerAgeDays(meta, nowMs) {
    const m = meta || {};
    const v = String(m.updated || m.version || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const t = Date.parse(v + "T00:00:00Z");
    if (!isFinite(t)) return null;
    const now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
    return Math.max(0, Math.floor((now - t) / 864e5));
  }
  function partnerFreshness(ageDays) {
    if (typeof ageDays !== "number" || !isFinite(ageDays) || ageDays < 0) return "expired";
    if (ageDays <= PARTNER_LIMITS.freshDays) return "fresh";
    if (ageDays <= PARTNER_LIMITS.maxAgeDays) return "stale";
    return "expired";
  }

  // src/app/intel/partner-official.js
  var BUNDLED_PATH = "partner/official-domains.json";
  function createPartnerOfficial(env) {
    let state = null;
    let loading = null;
    let meta = null;
    let updating = false;
    function tt(zh, en) {
      try {
        return typeof env.t === "function" ? env.t(zh, en) : en || zh;
      } catch (e) {
        return en || zh;
      }
    }
    function normMeta(raw) {
      const m = raw && typeof raw === "object" ? raw : {};
      return {
        updated: typeof m.updated === "number" && isFinite(m.updated) ? m.updated : 0,
        version: String(m.version || "").slice(0, 10),
        count: typeof m.count === "number" && isFinite(m.count) ? m.count : 0,
        error: String(m.error || ""),
        lastAttempt: typeof m.lastAttempt === "number" && isFinite(m.lastAttempt) ? m.lastAttempt : 0
      };
    }
    async function readMetaSafe() {
      if (meta) return meta;
      let raw = null;
      try {
        if (typeof env.readMeta === "function") raw = await env.readMeta();
      } catch (e) {
      }
      meta = normMeta(raw);
      return meta;
    }
    async function saveMeta(next) {
      meta = normMeta(next);
      try {
        if (typeof env.writeMeta === "function") await env.writeMeta(meta);
      } catch (e) {
      }
    }
    function parsePayload(text) {
      let j = null;
      try {
        j = typeof text === "string" ? JSON.parse(text) : text;
      } catch (e) {
        return null;
      }
      if (!j || typeof j !== "object" || !Array.isArray(j.domains)) return null;
      const updated = String(j.updated || j.version || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) return null;
      const prep = preparePartnerEntries(j.domains);
      if (!prep.domains.length) return null;
      return {
        updated,
        source: String(j.source || ""),
        domains: prep.domains,
        set: new Set(prep.domains),
        dropped: prep.dropped,
        rawCount: j.domains.length
      };
    }
    async function load() {
      try {
        if (typeof env.readCache === "function") {
          const cached = await env.readCache();
          const p = parsePayload(cached);
          if (p) return Object.assign(p, { origin: "cache" });
        }
      } catch (e) {
      }
      try {
        const text = await env.loadText(env.getUrl(BUNDLED_PATH));
        const p = parsePayload(text);
        if (p) return Object.assign(p, { origin: "bundled" });
      } catch (e) {
      }
      return null;
    }
    function ensure() {
      if (state) return Promise.resolve(state);
      if (loading) return loading;
      loading = load().then(function(st) {
        loading = null;
        if (st) state = st;
        return state;
      }, function() {
        loading = null;
        return null;
      });
      return loading;
    }
    async function lookup(host) {
      const st = await ensure();
      if (!st) return { ok: false, reason: "load" };
      const key = partnerHostKey(host);
      if (!key) return { ok: false, reason: "invalid" };
      const ageDays = partnerAgeDays({ updated: st.updated }, env.now());
      const freshness = partnerFreshness(ageDays);
      if (!partnerScopeAllows(key)) {
        return { ok: false, reason: "scope", source: "local", via: "local", version: st.updated, ageDays, freshness, scopeOk: false };
      }
      const reg = registrableDomain(key);
      return {
        ok: true,
        official: st.set.has(reg),
        source: "local",
        via: "local",
        version: st.updated,
        ageDays,
        freshness,
        scopeOk: true
      };
    }
    async function refresh() {
      const urls = Array.isArray(env.remoteUrls) ? env.remoteUrls : [];
      if (!urls.length) return { ok: false, reason: "no_source" };
      const cur = await ensure();
      const failures = [];
      for (let i = 0; i < urls.length; i++) {
        const url = urls[i];
        try {
          const text = await env.fetchText(url, { timeout: env.timeout || PARTNER_UPDATE.timeoutMs });
          if (typeof text !== "string" || !text) throw new Error(tt("响应为空", "Empty response"));
          if (PARTNER_UPDATE.maxBytes && text.length > PARTNER_UPDATE.maxBytes) {
            throw new Error(tt("响应体积异常", "Response too large"));
          }
          const p = parsePayload(text);
          if (!p) throw new Error(tt("内容不是有效的合作者名单", "Not a valid partner list"));
          if (cur && p.updated < cur.updated) throw new Error(tt("远端版本较旧", "Remote version is older") + ": " + p.updated);
          state = Object.assign(p, { origin: "remote" });
          try {
            if (typeof env.writeCache === "function") {
              await env.writeCache({ updated: p.updated, source: p.source, domains: p.domains });
            }
          } catch (e) {
          }
          return { ok: true, version: p.updated, count: p.domains.length, source: url };
        } catch (e) {
          let host = url;
          try {
            host = new URL(url).host;
          } catch (e2) {
          }
          failures.push(host + ": " + (e && e.message || String(e)));
        }
      }
      return {
        ok: false,
        reason: "refresh",
        error: failures.join(tt("；", "; ")) || tt("全部下载源均不可达", "All sources unreachable")
      };
    }
    async function update(force) {
      const manual = force === true;
      if (updating) return { ok: false, skipped: true, busy: true, manual };
      updating = true;
      try {
        let s = null;
        try {
          if (typeof env.getSettings === "function") s = await env.getSettings();
        } catch (e) {
        }
        const enabled = !!(s && s.partnerSnapshot && s.partnerSnapshot.enabled !== false);
        if (!manual && !enabled) return { ok: false, skipped: true, reason: "list-off", manual: false };
        const m = await readMetaSafe();
        const now = env.now();
        if (!manual) {
          if (m.updated && now - m.updated < PARTNER_UPDATE.periodMs) {
            return { ok: true, skipped: true, reason: "up-to-date", count: m.count || 0, version: m.version || "", manual: false };
          }
          if (m.lastAttempt && now - m.lastAttempt < PARTNER_UPDATE.retryMs) {
            return { ok: false, skipped: true, reason: "retry-cooling", count: m.count || 0, manual: false };
          }
        }
        const r = await refresh();
        if (r && r.ok) {
          await saveMeta({
            updated: now,
            version: r.version || "",
            count: r.count || 0,
            error: "",
            lastAttempt: now
          });
          return {
            ok: true,
            skipped: false,
            count: r.count || 0,
            version: r.version || "",
            source: r.source || "",
            manual
          };
        }
        const err = r && r.error ? r.error : r && r.reason === "no_source" ? tt("未配置更新源", "No update source configured") : r && r.reason || tt("全部下载源均不可达", "All sources unreachable");
        await saveMeta(Object.assign({}, m, { error: err, lastAttempt: now }));
        return { ok: false, error: err, manual, skipped: false };
      } finally {
        updating = false;
      }
    }
    function info() {
      if (!state) return null;
      return {
        updated: state.updated,
        origin: state.origin,
        count: state.set.size,
        rawCount: state.rawCount,
        dropped: state.dropped,
        ageDays: partnerAgeDays({ updated: state.updated }, env.now()),
        freshness: partnerFreshness(partnerAgeDays({ updated: state.updated }, env.now()))
      };
    }
    return { lookup, refresh, update, info };
  }

  // src/app/intel/sources/openphish.js
  var OPENPHISH_FEED_SOURCES = [
    "https://fastly.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://gcore.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://testingcf.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://gh-proxy.com/https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    "https://cdn.jsdelivr.net/gh/openphish/public_feed@main/feed.txt",
    "https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt",
    "https://openphish.com/feed.txt"
  ];
  var LIST_KEY = "sfOpenPhishDomains";
  var META_KEY = "sfOpenPhishMeta";
  var TIMEOUT_MS = 15e3;
  function createOpenPhish(env) {
    const e = env;
    let domains = null;
    let meta = null;
    async function load() {
      try {
        const r = await new Promise(function(res) {
          e.storage.local.get({ [LIST_KEY]: [], [META_KEY]: null }, res);
        });
        domains = new Set((r[LIST_KEY] || []).map(function(d) {
          return String(d).toLowerCase();
        }));
        meta = r[META_KEY] || { updated: 0, count: domains.size, error: "" };
      } catch (err) {
        domains = /* @__PURE__ */ new Set();
        meta = { updated: 0, count: 0, error: "" };
      }
      return domains;
    }
    async function fetchFeed() {
      const failures = [];
      for (const src of OPENPHISH_FEED_SOURCES) {
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, TIMEOUT_MS);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          const text = await res.text();
          const arr = parseDomainLines(text);
          if (arr.length === 0) throw new Error(e.t("内容非 feed（无可解析域名）", "Not a feed (no domains could be parsed)"));
          const m = { updated: e.now(), count: arr.length, error: "", source: src };
          await new Promise(function(res2) {
            e.storage.local.set({ [LIST_KEY]: arr, [META_KEY]: m }, res2);
          });
          domains = new Set(arr);
          meta = m;
          return { ok: true, count: arr.length, source: src };
        } catch (err) {
          const host = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(host + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        meta = { updated: e.now(), count: domains ? domains.size : 0, error: errMsg };
        await new Promise(function(res) {
          e.storage.local.set({ [META_KEY]: meta }, res);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const op = s && s.openphish || {};
      if (!manual && !op.enabled) return { ok: false, skipped: true, reason: "list-off" };
      let last = meta && meta.updated || 0;
      if (!last) {
        const m = await new Promise(function(res) {
          e.storage.local.get({ [META_KEY]: { updated: 0 } }, res);
        });
        last = m[META_KEY] && m[META_KEY].updated || 0;
        if (!meta && m[META_KEY]) meta = m[META_KEY];
      }
      if (!manual && e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count: domains ? domains.size : 0 };
      const r = await fetchFeed();
      if (manual && r && typeof r === "object") r.manual = true;
      return r;
    }
    function hit(host) {
      return domainHit(domains, host);
    }
    async function stat() {
      return { count: domains ? domains.size : 0, updated: meta && meta.updated || 0 };
    }
    function release2() {
      domains = null;
      meta = null;
    }
    function notify(r) {
      e.broadcast({ type: "sf-openphish-updated", result: r || { ok: true } });
    }
    return {
      id: "openphish",
      kind: "domain",
      settingsKey: "openphish",
      notifyType: "sf-openphish-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/intel/sources/phishdestroy.js
  var PD_FEED_SOURCES = [
    "https://cdn.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt",
    "https://raw.githubusercontent.com/phishdestroy/destroylist/main/list.txt",
    "https://fastly.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://gcore.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://testingcf.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt",
    "https://gh-proxy.com/https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt"
  ];
  var LIST_KEY2 = "sfPhishDestroyDomains";
  var META_KEY2 = "sfPhishDestroyMeta";
  var TIMEOUT_MS2 = 4e4;
  function createPhishDestroy(env) {
    const e = env;
    let domains = null;
    let meta = null;
    async function load() {
      try {
        const r = await new Promise(function(res) {
          e.storage.local.get({ [LIST_KEY2]: "", [META_KEY2]: null }, res);
        });
        const raw = typeof r[LIST_KEY2] === "string" ? r[LIST_KEY2] : "";
        domains = new Set(raw ? raw.split("\n") : []);
        meta = r[META_KEY2] || { updated: 0, count: domains.size, error: "" };
      } catch (err) {
        domains = /* @__PURE__ */ new Set();
        meta = { updated: 0, count: 0, error: "" };
      }
      return domains;
    }
    async function fetchFeed() {
      const failures = [];
      for (const src of PD_FEED_SOURCES) {
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, TIMEOUT_MS2);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          const text = await res.text();
          const arr = parseDomainLines(text);
          if (arr.length === 0) throw new Error(e.t("内容非名单（无可解析域名）", "Not a domain list (no domains could be parsed)"));
          const m = { updated: e.now(), count: arr.length, error: "", source: src };
          await new Promise(function(res2) {
            e.storage.local.set({
              [LIST_KEY2]: arr.join("\n"),
              // 压成字符串落盘，省配额
              [META_KEY2]: m
            }, res2);
          });
          domains = new Set(arr);
          meta = m;
          return { ok: true, count: arr.length, source: src };
        } catch (err) {
          const host = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(host + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        meta = { updated: e.now(), count: domains ? domains.size : 0, error: errMsg };
        await new Promise(function(res) {
          e.storage.local.set({ [META_KEY2]: meta }, res);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const pd = s && s.phishdestroy || {};
      if (!manual && !pd.enabled) return { ok: false, skipped: true, reason: "list-off" };
      let last = meta && meta.updated || 0;
      if (!last) {
        const m = await new Promise(function(res) {
          e.storage.local.get({ [META_KEY2]: { updated: 0 } }, res);
        });
        last = m[META_KEY2] && m[META_KEY2].updated || 0;
        if (!meta && m[META_KEY2]) meta = m[META_KEY2];
      }
      if (!manual && e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count: domains ? domains.size : 0 };
      const r = await fetchFeed();
      if (manual && r && typeof r === "object") r.manual = true;
      return r;
    }
    function hit(host) {
      return domainHit(domains, host);
    }
    async function stat() {
      return { count: domains ? domains.size : 0, updated: meta && meta.updated || 0 };
    }
    function release2() {
      domains = null;
      meta = null;
    }
    function notify(r) {
      e.broadcast({ type: "sf-phishdestroy-updated", result: r || { ok: true } });
    }
    return {
      id: "phishdestroy",
      kind: "domain",
      settingsKey: "phishdestroy",
      notifyType: "sf-phishdestroy-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/intel/sources/hagezi.js
  function hgFeedSources(variant) {
    const file = variant === "medium" ? "tif.medium.txt" : "tif.txt";
    return [
      "https://cdn.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://raw.githubusercontent.com/hagezi/dns-blocklists/main/adblock/" + file,
      "https://fastly.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://gcore.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://testingcf.jsdelivr.net/gh/hagezi/dns-blocklists@latest/adblock/" + file,
      "https://gh-proxy.com/https://raw.githubusercontent.com/hagezi/dns-blocklists/main/adblock/" + file
    ];
  }
  var HG_EXPECTED_BYTES = { full: 37649904, medium: 6934911 };
  var HG_META_KEY = "sfHaGeZiTifMeta";
  var HG_LEGACY_KEYS = ["sfHaGeZiTifHashes"];
  var HG_IDB_KEY = "hagezi-tif";
  var HG_BITS_PER_ENTRY = 22;
  var HG_K = 15;
  function createHaGeZi(env) {
    const e = env;
    let bits = null;
    let m = 0;
    let count = 0;
    let meta = null;
    let updating = false;
    let loadTried = false;
    const H = { h1: 0, h2: 0 };
    function bloomTestRange(s, start, end) {
      if (!bits || !m) return false;
      hashInto(H, s, start, end);
      return bloomTestAt(bits, m, HG_K, H.h1, H.h2);
    }
    function hit(host) {
      if (!bits || !m) return false;
      return domainHitWith(host, function(d) {
        return bloomTestRange(d, 0, d.length);
      });
    }
    async function buildFilter(text) {
      const src = String(text);
      const len = src.length;
      let expect = 0;
      const head = src.slice(0, Math.min(len, 4096));
      const mm = head.match(/Number of entries:\s*([\d,]+)/i);
      if (mm) expect = parseInt(mm[1].replace(/,/g, ""), 10) || 0;
      const n = expect > 0 ? expect : 2e6;
      const mBits = Math.ceil(n * HG_BITS_PER_ENTRY / 8) * 8;
      const outBits = new Uint8Array(mBits >>> 3);
      let hitCount = 0;
      let start = 0;
      let lastYield = 0;
      for (let i = 0; i <= len; i++) {
        if (i !== len && src.charCodeAt(i) !== 10) continue;
        const s0 = start;
        start = i + 1;
        if (i - lastYield > 4e6) {
          lastYield = i;
          await new Promise(function(r) {
            e.setTimeout(r, 0);
          });
        }
        let p = s0;
        while (p < i && (src.charCodeAt(p) === 32 || src.charCodeAt(p) === 9 || src.charCodeAt(p) === 13)) p++;
        if (p >= i) continue;
        const c0 = src.charCodeAt(p);
        if (c0 === 33 || c0 === 35 || c0 === 91 || c0 === 47 || c0 === 64) continue;
        if (c0 !== 124 || src.charCodeAt(p + 1) !== 124) continue;
        p += 2;
        let stop = p, dot = -1, bad = false, lastDot = -1;
        for (; stop < i; stop++) {
          const c = src.charCodeAt(stop);
          if (c === 94 || c === 36 || c === 47 || c === 124) break;
          if (c === 46) {
            dot = stop;
            lastDot = stop;
          } else if (c >= 97 && c <= 122 || c >= 65 && c <= 90 || c >= 48 && c <= 57 || c === 45) {
          } else {
            bad = true;
            break;
          }
        }
        if (bad || dot < 0) continue;
        let end = stop;
        if (src.charCodeAt(end - 1) === 46) end--;
        if (end - p < 4) continue;
        if (end - lastDot - 1 < 2) continue;
        hashInto(H, src, p, end);
        bloomSetAt(outBits, mBits, HG_K, H.h1, H.h2);
        hitCount++;
      }
      return { bits: outBits, m: mBits, count: hitCount };
    }
    async function load(force) {
      if (bits && !force) return true;
      if (loadTried && !force) return false;
      loadTried = true;
      try {
        const rec = await e.idb.get(HG_IDB_KEY);
        if (rec && rec.bits && rec.m) {
          bits = new Uint8Array(rec.bits);
          m = rec.m;
          count = rec.count || 0;
          return true;
        }
      } catch (err) {
      }
      if (!bits) {
        try {
          await new Promise(function(r) {
            e.storage.local.remove(HG_LEGACY_KEYS, r);
          });
          const cur = await new Promise(function(r) {
            e.storage.local.get({ [HG_META_KEY]: null }, r);
          });
          const mt = cur[HG_META_KEY];
          if (mt && mt.updated && !(mt.error && mt.lastAttempt)) {
            await new Promise(function(r) {
              e.storage.local.set({
                [HG_META_KEY]: { updated: 0, count: 0, error: e.t("旧版名单已被移除，请重新更新", "The legacy list was removed; please update again") }
              }, r);
            });
          }
        } catch (err) {
        }
      }
      return false;
    }
    function notifyProgress(received, total, expected, stage) {
      e.broadcast({ type: "sf-hagezi-progress", received, total, expected: expected || 0, stage: stage || "download" });
    }
    async function readBodyWithProgress(res, variant) {
      try {
        if (!res || !res.body || typeof res.body.getReader !== "function") return await res.text();
        const hdr = function(n) {
          try {
            return res.headers && res.headers.get && res.headers.get(n) || "";
          } catch (_) {
            return "";
          }
        };
        const expected = HG_EXPECTED_BYTES[variant === "medium" ? "medium" : "full"] || 0;
        let total = Number(hdr("content-length") || 0);
        if (!(total > 0) || /gzip|br|deflate/i.test(hdr("content-encoding"))) total = 0;
        if (total && expected && total < expected * 0.6) total = 0;
        const reader = res.body.getReader();
        const chunks = [];
        let received = 0, lastNotify = 0;
        for (; ; ) {
          const step = await reader.read();
          if (step.done) break;
          const v = step.value;
          chunks.push(v);
          received += v.length;
          if (total && received > total * 1.02) total = 0;
          if (received - lastNotify >= 4 * 1024 * 1024) {
            lastNotify = received;
            notifyProgress(received, total, expected);
          }
        }
        notifyProgress(received, total, expected);
        const all = new Uint8Array(received);
        let off = 0;
        for (let i = 0; i < chunks.length; i++) {
          all.set(chunks[i], off);
          off += chunks[i].length;
        }
        return new e.TextDecoder("utf-8").decode(all);
      } catch (err) {
        return await res.text();
      }
    }
    async function fetchFeed(variant) {
      const failures = [];
      const startedAt = e.now();
      const sources = hgFeedSources(variant);
      for (let si = 0; si < sources.length; si++) {
        const src = sources[si];
        if (e.now() - startedAt > 24e4) {
          failures.push(e.t("已超过本次更新总时限（4 分钟）", "Overall update time limit exceeded (4 minutes)"));
          break;
        }
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, 9e4);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          notifyProgress(0, 0, 0);
          const text = await readBodyWithProgress(res, variant);
          notifyProgress(text.length, 0, 0, "build");
          const built = await buildFilter(text);
          if (!built.count) throw new Error(e.t("内容非名单（未解析到 ||domain^ 规则）", "Not a domain list (no ||domain^ rules found)"));
          await e.idb.put(HG_IDB_KEY, { bits: built.bits.buffer, m: built.m, count: built.count, updated: e.now(), source: src });
          bits = built.bits;
          m = built.m;
          count = built.count;
          const mt = { updated: e.now(), count: built.count, bytes: text.length, error: "", source: src, variant: variant || "full" };
          meta = mt;
          await new Promise(function(r) {
            e.storage.local.set({ [HG_META_KEY]: mt }, r);
          });
          try {
            e.storage.local.remove(HG_LEGACY_KEYS);
          } catch (err) {
          }
          return { ok: true, count: built.count, source: src, bytes: text.length, ms: e.now() - startedAt };
        } catch (err) {
          const h = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(h + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        const prev = meta && meta.updated || 0;
        meta = { updated: prev, count, error: errMsg, lastAttempt: e.now() };
        await new Promise(function(r) {
          e.storage.local.set({ [HG_META_KEY]: meta }, r);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      if (updating) return { ok: false, skipped: true, busy: true };
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const hg = s && s.hagezi || {};
      if (!manual && !hg.enabled) return { ok: false, skipped: true, reason: "list-off" };
      let mt = meta;
      if (!mt || !mt.updated && !mt.lastAttempt) {
        try {
          mt = await new Promise(function(r) {
            e.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, function(o) {
              r(o[HG_META_KEY] || { updated: 0 });
            });
          });
        } catch (err) {
          mt = { updated: 0 };
        }
        meta = mt;
      }
      const last = mt && mt.updated || 0;
      const lastTry = mt && mt.lastAttempt || 0;
      if (!manual) {
        if (e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count };
        if (lastTry && e.now() - lastTry < 30 * 60 * 1e3) return { ok: false, skipped: true, reason: "retry-cooling" };
      }
      const variant = hg.variant === "medium" ? "medium" : "full";
      updating = true;
      try {
        const r = await fetchFeed(variant);
        if (manual && r && typeof r === "object") r.manual = true;
        return r;
      } finally {
        updating = false;
      }
    }
    async function stat() {
      if (!meta) {
        try {
          meta = await new Promise(function(res) {
            e.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, function(o) {
              res(o[HG_META_KEY] || { updated: 0 });
            });
          });
        } catch (err) {
        }
      }
      return { count, updated: meta && meta.updated || 0 };
    }
    function release2() {
      bits = null;
      meta = null;
      count = 0;
      loadTried = false;
    }
    function notify(r) {
      e.broadcast({ type: "sf-hagezi-updated", result: r || { ok: true } });
    }
    return {
      id: "hagezi",
      kind: "bloom",
      settingsKey: "hagezi",
      notifyType: "sf-hagezi-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/intel/sources/adblock.js
  var ADBLOCK_LISTS = {
    badware: {
      id: "badware",
      name: "uBlock Origin - Badware risks",
      idbKey: "adlist-ubadware",
      metaKey: "sfUBlockBadwareMeta",
      expectBytes: 273771,
      // 直链优先，镜像兜底（raw 被墙时走 jsDelivr，再不行走文件反代）
      sources: [
        "https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt",
        "https://cdn.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main/filters/badware.txt",
        "https://fastly.jsdelivr.net/gh/uBlockOrigin/uAssetsCDN@main/filters/badware.txt",
        "https://gh-proxy.com/https://raw.githubusercontent.com/uBlockOrigin/uAssets/master/filters/badware.txt"
      ]
    },
    dsam: {
      id: "dsam",
      name: "Dandelion Sprout's Anti-Malware List",
      idbKey: "adlist-dsam",
      metaKey: "sfDandelionAntiMalwareMeta",
      expectBytes: 445662,
      sources: [
        "https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
        // 用户给的「镜像」是 github.com/.../blob/... 网页地址，返回的是 HTML 而不是名单，
        // 直接解析会把整页 HTML 当名单 → 这里改用等价的可直接读取镜像（jsDelivr CDN）。
        "https://cdn.jsdelivr.net/gh/DandelionSprout/adfilt@master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
        "https://fastly.jsdelivr.net/gh/DandelionSprout/adfilt@master/Dandelion%20Sprout's%20Anti-Malware%20List.txt",
        "https://gh-proxy.com/https://raw.githubusercontent.com/DandelionSprout/adfilt/master/Dandelion%20Sprout's%20Anti-Malware%20List.txt"
      ]
    }
  };
  var ADL_BITS_PER_ENTRY = 16;
  var ADL_K = 11;
  function scanSiteHosts(src, sink) {
    const len = src.length;
    let scanCount = 0, start = 0;
    for (let i = 0; i <= len; i++) {
      if (i !== len && src.charCodeAt(i) !== 10) continue;
      const s0 = start;
      start = i + 1;
      let p = s0;
      while (p < i && (src.charCodeAt(p) === 32 || src.charCodeAt(p) === 9 || src.charCodeAt(p) === 13)) p++;
      if (p >= i) continue;
      if (src.charCodeAt(p) !== 124 || src.charCodeAt(p + 1) !== 124) continue;
      p += 2;
      let e = p, lastDot = -1, bad = false, stop = 0;
      for (; e < i; e++) {
        const c = src.charCodeAt(e);
        if (c === 94 || c === 36 || c === 47 || c === 124) {
          stop = c;
          break;
        }
        if (c === 46) lastDot = e;
        else if (c >= 97 && c <= 122 || c >= 65 && c <= 90 || c >= 48 && c <= 57 || c === 45) {
        } else {
          bad = true;
          break;
        }
      }
      if (bad || lastDot < 0) continue;
      if (stop === 47) continue;
      let end = e;
      if (src.charCodeAt(end - 1) === 46) end--;
      if (end - p < 4) continue;
      if (end - lastDot - 1 < 2) continue;
      if (sink) sink(p, end);
      scanCount++;
    }
    return scanCount;
  }
  function createAdBlockList(env, cfg) {
    const e = env;
    let bits = null, m = 0, count = 0, meta = null, updating = false, loadTried = false;
    const H = { h1: 0, h2: 0 };
    function bloomTestRange(s, start, end) {
      if (!bits || !m) return false;
      hashInto(H, s, start, end);
      return bloomTestAt(bits, m, ADL_K, H.h1, H.h2);
    }
    function hit(host) {
      if (!bits || !m) return false;
      return domainHitWith(host, function(d) {
        return bloomTestRange(d, 0, d.length);
      });
    }
    async function buildBloom(text) {
      const src = String(text);
      const n = scanSiteHosts(src, null) || 1;
      const mBits = Math.max(64, Math.ceil(n * ADL_BITS_PER_ENTRY / 8) * 8);
      const outBits = new Uint8Array(mBits >>> 3);
      let hitCount = 0;
      scanSiteHosts(src, function(p, end) {
        hashInto(H, src, p, end);
        bloomSetAt(outBits, mBits, ADL_K, H.h1, H.h2);
        hitCount++;
      });
      await new Promise(function(r) {
        e.setTimeout(r, 0);
      });
      return { bits: outBits, m: mBits, count: hitCount };
    }
    async function load(force) {
      if (bits && !force) return true;
      if (loadTried && !force) return false;
      loadTried = true;
      try {
        const rec = await e.idb.get(cfg.idbKey);
        if (rec && rec.bits && rec.m) {
          bits = new Uint8Array(rec.bits);
          m = rec.m;
          count = rec.count || 0;
          return true;
        }
      } catch (err) {
      }
      return false;
    }
    function notifyProgress(received, total, stage) {
      e.broadcast({ type: "sf-adlist-progress", id: cfg.id, received, total, stage: stage || "download" });
    }
    async function fetchFeed() {
      const failures = [];
      const startedAt = e.now();
      for (let si = 0; si < cfg.sources.length; si++) {
        const src = cfg.sources[si];
        if (e.now() - startedAt > 18e4) {
          failures.push(e.t("已超过本次更新时限（3 分钟）", "Update time limit exceeded (3 minutes)"));
          break;
        }
        try {
          const ctrl = new e.AbortController();
          const to = e.setTimeout(function() {
            try {
              ctrl.abort();
            } catch (_) {
            }
          }, 6e4);
          let res;
          try {
            res = await e.fetch(src, { method: "GET", cache: "no-store", signal: ctrl.signal, redirect: "follow" });
          } finally {
            e.clearTimeout(to);
          }
          if (!res.ok) throw new Error("HTTP " + res.status);
          notifyProgress(0, 0);
          const text = await res.text();
          const built = await buildBloom(text);
          if (!built.count) throw new Error(e.t("内容非名单（未解析到 ||domain^ 规则）", "Not a domain list (no ||domain^ rules found)"));
          await e.idb.put(cfg.idbKey, { bits: built.bits.buffer, m: built.m, count: built.count, updated: e.now(), source: src });
          bits = built.bits;
          m = built.m;
          count = built.count;
          const mt = { updated: e.now(), count: built.count, bytes: text.length, error: "", source: src };
          meta = mt;
          await new Promise(function(r) {
            e.storage.local.set({ [cfg.metaKey]: mt }, r);
          });
          notifyProgress(text.length, text.length, "done");
          return { ok: true, count: built.count, source: src, bytes: text.length, ms: e.now() - startedAt };
        } catch (err) {
          const h = (function() {
            try {
              return new URL(src).host;
            } catch (_) {
              return src;
            }
          })();
          failures.push(h + ": " + (err && err.message || String(err)));
        }
      }
      const brief = failures.map(function(s) {
        return s.replace("Failed to fetch", e.t("网络不可达", "Network unreachable"));
      }).join(e.t("；", "; "));
      const errMsg = brief || e.t("所有更新源均失败", "All update sources failed");
      try {
        const prev = meta && meta.updated || 0;
        meta = { updated: prev, count, error: errMsg, lastAttempt: e.now() };
        await new Promise(function(r) {
          e.storage.local.set({ [cfg.metaKey]: meta }, r);
        });
      } catch (_) {
      }
      return { ok: false, error: errMsg, attempts: failures.length };
    }
    async function update(force) {
      if (updating) return { ok: false, skipped: true, busy: true };
      const manual = force === true;
      const s = await e.getSettings();
      if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: "master-off" };
      const cfgUser = s && s[cfg.id] || {};
      if (!manual && !cfgUser.enabled) return { ok: false, skipped: true, reason: "list-off" };
      if (!meta) {
        try {
          meta = await new Promise(function(r) {
            e.storage.local.get({ [cfg.metaKey]: { updated: 0 } }, function(o) {
              r(o[cfg.metaKey] || { updated: 0 });
            });
          });
        } catch (err) {
          meta = { updated: 0 };
        }
      }
      const last = meta && meta.updated || 0;
      const lastTry = meta && meta.lastAttempt || 0;
      if (!manual) {
        if (e.now() - last < 24 * 3600 * 1e3) return { ok: true, skipped: true, count };
        if (lastTry && e.now() - lastTry < 30 * 60 * 1e3) return { ok: false, skipped: true, reason: "retry-cooling" };
      }
      updating = true;
      try {
        const r = await fetchFeed();
        if (manual && r && typeof r === "object") r.manual = true;
        return r;
      } finally {
        updating = false;
      }
    }
    async function stat() {
      if (!meta) {
        try {
          meta = await new Promise(function(res) {
            e.storage.local.get({ [cfg.metaKey]: { updated: 0 } }, function(o) {
              res(o[cfg.metaKey] || { updated: 0 });
            });
          });
        } catch (err) {
        }
      }
      return { count, updated: meta && meta.updated || 0 };
    }
    function release2() {
      bits = null;
      m = 0;
      count = 0;
      meta = null;
      loadTried = false;
    }
    function notify(r) {
      e.broadcast({ type: "sf-adlist-updated", id: cfg.id, result: r || { ok: true } });
    }
    return {
      id: cfg.id,
      kind: "adblock",
      settingsKey: cfg.id,
      notifyType: "sf-adlist-updated",
      load,
      update,
      hit,
      stat,
      release: release2,
      notify
    };
  }

  // src/app/download/index.js
  var download_exports = {};
  __export(download_exports, {
    MAIN_FACTS: () => MAIN_FACTS,
    SOURCE_FACTS: () => SOURCE_FACTS,
    createAllowNotifier: () => createAllowNotifier,
    createAllowedBook: () => createAllowedBook,
    createArchiveRangeProbe: () => createArchiveRangeProbe,
    createAuthStore: () => createAuthStore,
    createAutoBlocker: () => createAutoBlocker,
    createBlockStat: () => createBlockStat,
    createCanceller: () => createCanceller,
    createConfirmFlow: () => createConfirmFlow,
    createDlNotifier: () => createDlNotifier,
    createEraser: () => createEraser,
    createExpireFlow: () => createExpireFlow,
    createHoldDeadlines: () => createHoldDeadlines,
    createIntake: () => createIntake,
    createOnCreatedHandler: () => createOnCreatedHandler,
    createPauser: () => createPauser,
    createSaveProbe: () => createSaveProbe,
    createSiteFirstStore: () => createSiteFirstStore,
    factKeys: () => factKeys
  });

  // src/app/download/stat.js
  function createBlockStat(p) {
    const storage = p.storage;
    function bumpOnce() {
      try {
        storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function(r) {
          const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
          stats.blocks = (stats.blocks || 0) + 1;
          storage.local.set({ stats });
        });
      } catch (e) {
      }
    }
    return { bumpOnce };
  }

  // src/app/download/notify.js
  function createDlNotifier(p) {
    const tabs = p.tabs;
    const runtime = p.runtime;
    function tabMsg(tabId, msg) {
      if (tabId == null) return;
      try {
        tabs.sendMessage(tabId, msg, function() {
          void runtime.lastError;
        });
      } catch (e) {
      }
    }
    function each(tabIds, fn) {
      (tabIds || []).filter(function(t) {
        return t != null && t >= 0;
      }).forEach(fn);
    }
    function blockHint(tabId, host, filename, reason) {
      tabMsg(tabId, {
        type: reason === "analysis" ? "sf-dl-checking" : "sf-auto-dl-blocked",
        host,
        filename: filename || "",
        reason: reason || "auto"
      });
    }
    function takenOverSimple(tabId, host, filename, stage) {
      const msg = { type: "sf-dl-taken-over", host, filename };
      if (stage) msg.stage = stage;
      tabMsg(tabId, msg);
    }
    function takenOver(tabIds, host, url, filename, stage) {
      each(tabIds, function(tid) {
        tabMsg(tid, {
          type: "sf-dl-taken-over",
          host,
          url,
          filename,
          stage: stage || "cancel-failed"
        });
      });
    }
    function exeConfirm(tabId, payload) {
      tabMsg(tabId, {
        type: "sf-exe-confirm",
        url: payload.url || "",
        host: payload.host || "",
        filename: payload.filename || "",
        reason: payload.reason || "guard",
        // 前台据此加一句「这是该站第一次下载可执行文件」的说明
        siteFirst: !!payload.siteFirst
      });
    }
    function allowNote(tabId, host, filename, reason) {
      tabMsg(tabId, { type: "sf-allow-note", host, filename, reason });
    }
    function holdExpired(tabId, host, filename, stage) {
      tabMsg(tabId, {
        type: "sf-dl-timeout-cancelled",
        host,
        filename: filename || "",
        stage: stage || "cancelled"
      });
    }
    function learned(tabIds, host, via) {
      each(tabIds, function(tid) {
        try {
          tabMsg(tid, { type: "sf-dl-learned", host, via });
        } catch (e) {
        }
      });
    }
    function blocked(tabIds, host, url, filename, extBlock) {
      each(tabIds, function(tid) {
        try {
          tabMsg(tid, {
            type: extBlock ? "sf-dl-ext-blocked" : "sf-download-blocked",
            host,
            url,
            filename
          });
        } catch (e) {
        }
      });
    }
    return {
      tabMsg,
      blockHint,
      takenOverSimple,
      takenOver,
      exeConfirm,
      allowNote,
      holdExpired,
      learned,
      blocked
    };
  }

  // src/app/download/erase.js
  function createEraser(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const setTimeout2 = p.setTimeout;
    function eraseOnly(id) {
      let tries = 0;
      const wipe = function() {
        tries++;
        try {
          downloads.erase({ id }, function() {
            const err = runtime.lastError;
            if (err && tries < 5) setTimeout2(wipe, 350);
          });
        } catch (e) {
        }
      };
      setTimeout2(wipe, 300);
    }
    function cancelAndErase(id) {
      try {
        downloads.cancel(id);
      } catch (e) {
      }
      eraseOnly(id);
    }
    return { cancelAndErase, eraseOnly };
  }

  // src/app/download/pause.js
  function createPauser(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const cancelAndErase = p.cancelAndErase;
    function pause(id, cb) {
      cb = cb || function() {
      };
      if (id == null) {
        cb(false, null);
        return;
      }
      let done = false;
      const finish = function(ok, it) {
        if (!done) {
          done = true;
          cb(ok, it || null);
        }
      };
      const check = function() {
        try {
          downloads.search({ id }, function(items) {
            const it = items && items[0];
            if (!it) {
              finish(false, null);
              return;
            }
            if (it.state !== "in_progress") {
              finish(false, it);
              return;
            }
            if (it.paused) {
              finish(true, it);
              return;
            }
            cancelAndErase(id);
            finish(false, it);
          });
        } catch (e) {
          finish(false, null);
        }
      };
      try {
        downloads.pause(id, function() {
          if (runtime.lastError) {
            check();
            return;
          }
          finish(true, null);
        });
      } catch (e) {
        check();
      }
    }
    function resume(id, cb) {
      cb = cb || function() {
      };
      if (id == null) {
        cb(false, null);
        return;
      }
      try {
        downloads.search({ id }, function(items) {
          const it = items && items[0];
          if (!it || it.state !== "in_progress") {
            cb(false, it || null);
            return;
          }
          if (!it.paused) {
            cb(true, it);
            return;
          }
          try {
            downloads.resume(id, function() {
              const err = runtime.lastError;
              cb(!err, it);
            });
          } catch (e) {
            cb(false, it);
          }
        });
      } catch (e) {
        cb(false, null);
      }
    }
    return { pause, resume };
  }

  // src/app/download/block.js
  function createAutoBlocker(p) {
    const cancelAndErase = p.cancelAndErase;
    const notify = p.notify;
    const stat = p.stat;
    const hostOf2 = p.hostOf;
    const log = p.log || function() {
    };
    function block(item, tabId, reason) {
      const host = hostOf2(item.url);
      const why = reason || "auto";
      const announceBlocked = function() {
        try {
          if (tabId != null && tabId >= 0) {
            notify.blockHint(tabId, host, item.filename, why);
          }
        } catch (e) {
        }
        stat.bumpOnce();
        log("[auto-dl] 已拦截自动下载（" + why + "）：" + item.url);
      };
      const announceTakenOver = function(stage) {
        try {
          const fn = notify.takenOver;
          if (typeof fn === "function") {
            fn([tabId], host, item.url, item.filename || "", stage);
          }
        } catch (e) {
        }
        log("[auto-dl] 取消未生效（条目已被下载器接管或已完成），未计拦截：" + (stage || "") + " " + item.url);
      };
      const downloads = p.downloads;
      const runtime = p.runtime;
      const eraseOnly = p.eraseOnly;
      if (!downloads || !runtime || typeof downloads.cancel !== "function" || typeof eraseOnly !== "function") {
        cancelAndErase(item.id);
        announceBlocked();
        return;
      }
      try {
        downloads.cancel(item.id, function() {
          const err = runtime.lastError;
          if (!err) {
            try {
              eraseOnly(item.id);
            } catch (e) {
            }
            announceBlocked();
            return;
          }
          try {
            downloads.search({ id: item.id }, function(items) {
              try {
                const it = items && items[0];
                if (!it) {
                  announceTakenOver("gone");
                  return;
                }
                if (it.state === "complete") {
                  announceTakenOver("complete");
                  return;
                }
                if (it.state === "interrupted") {
                  try {
                    eraseOnly(item.id);
                  } catch (e) {
                  }
                  announceBlocked();
                  return;
                }
                announceTakenOver("cancel-failed");
              } catch (e) {
                announceTakenOver("cancel-failed");
              }
            });
          } catch (e) {
            announceTakenOver("cancel-failed");
          }
        });
      } catch (e) {
        announceTakenOver("throw");
      }
    }
    return { block };
  }

  // src/app/download/confirm.js
  function createConfirmFlow(p) {
    const notify = p.notify;
    const auth = p.auth;
    const stat = p.stat;
    const log = p.log || function() {
    };
    const now = p.now || function() {
      return Date.now();
    };
    function confirm(item, tabId, reason, siteKey) {
      const host = p.hostOf(item.url) || "";
      const filename = item.filename || p.fileOfUrl(item.url) || "";
      p.pauseDownload(item.id, function(pausedOk, pausedItem) {
        const tid = tabId != null && tabId >= 0 ? tabId : p.dlUiTab(item);
        if (!pausedOk) {
          const st = pausedItem && pausedItem.state;
          const stage = st === "complete" ? "complete" : st === "interrupted" ? "interrupted" : st === "in_progress" ? "unpaused" : "";
          try {
            if (tid != null && tid >= 0) {
              notify.takenOverSimple(tid, host, filename, stage);
            }
          } catch (e) {
          }
          log("[auto-dl] 下载未能暂停（" + (stage || "taken-over") + "），未弹确认条：" + item.url);
          return;
        }
        if (tid != null && tid >= 0) {
          try {
            auth.setPending(tid, {
              // 记住这条被暂停的下载 id —— 「继续下载」时直接 resume 它，而不是用 URL 重发一次请求
              id: typeof item.id === "number" ? item.id : null,
              url: item.url || "",
              filename,
              host,
              origin: p.originOfUrl(p.lastTopUrl[tid] || ""),
              siteKey: siteKey || p.siteKeyOfItem(item),
              at: now()
            });
            p.authPersist();
          } catch (e) {
          }
        }
        if (tid != null && tid >= 0 && p.hold && item.id != null) {
          try {
            p.hold.arm({
              id: item.id,
              tabId: tid,
              host,
              filename,
              url: item.url || "",
              siteKey: siteKey || ""
            }, 3e4);
          } catch (e) {
          }
        }
        if (tid != null && tid >= 0) {
          try {
            notify.exeConfirm(tid, {
              url: item.url || "",
              host,
              filename,
              reason: reason || "guard",
              // 前台据此加一句「这是该站第一次下载可执行文件」的说明
              siteFirst: !!siteKey
            });
          } catch (e) {
          }
        } else {
          p.desktopPaused({ downloadId: item.id, host, filename });
        }
        stat.bumpOnce();
        log("[auto-dl] 已暂停高危下载待确认（" + (reason || "guard") + "）：" + item.url);
      });
    }
    return { confirm };
  }

  // src/app/download/cancel.js
  function createCanceller(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const storage = p.storage;
    const notify = p.notify;
    const learn = p.learn;
    const log = p.log || function() {
    };
    function cancelDownload(id, host, tabIds, url, filename, extBlock) {
      try {
        Promise.resolve(learn(url, { filename, from: host })).then(function(learned) {
          if (!learned) return;
          notify.learned(tabIds, learned, "goto-decode");
        }).catch(function() {
        });
      } catch (e) {
      }
      const afterCancel = function(blocked, why) {
        if (!blocked) {
          notify.takenOver(tabIds, host, url, filename, why);
          log("[dl] 取消未生效（条目已被下载器接管或已完成），未计拦截：" + (why || "") + " " + url);
          return;
        }
        try {
          storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function(r) {
            const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
            stats.blocks += 1;
            storage.local.set({ stats });
          });
        } catch (e) {
        }
        notify.blocked(tabIds, host, url, filename, extBlock);
      };
      try {
        downloads.cancel(id, function() {
          const err = runtime.lastError;
          if (!err) {
            afterCancel(true);
            return;
          }
          try {
            downloads.search({ id }, function(items) {
              const it = items && items[0];
              if (!it) {
                afterCancel(false, "gone");
                return;
              }
              if (it.state === "complete") {
                afterCancel(false, "complete");
                return;
              }
              if (it.state === "interrupted") {
                afterCancel(true);
                return;
              }
              afterCancel(false, "cancel-failed");
            });
          } catch (e) {
            afterCancel(false, "search-failed");
          }
        });
      } catch (e) {
        afterCancel(false, "throw");
      }
    }
    return { cancelDownload };
  }

  // src/app/download/allow-note.js
  function createAllowNotifier(p) {
    const notify = p.notify;
    function notifyAuthAllow(item, tabId, reason) {
      try {
        if (!reason || reason === "page") return;
        const tid = tabId != null && tabId >= 0 ? tabId : p.dlUiTab(item);
        if (tid == null || tid < 0) return;
        notify.allowNote(
          tid,
          p.hostOf(item.url) || "",
          item.filename || p.fileOfUrl(item.url) || "",
          reason
        );
      } catch (e) {
      }
    }
    return { notifyAuthAllow };
  }

  // src/app/download/intake.js
  var MAIN_FACTS = {
    enabledGlobal: "设置 · 总开关（storage.sync）。关掉则整条判定立刻 SKIP",
    autoBlockDownloads: "设置 · 「拦截危险下载」。关掉同样 SKIP（分析闸门不受它影响）",
    dangerMalicious: "Chrome Safe Browsing 的 item.danger（content / url / host 三类任一）",
    host: "下载 URL 的主机名（hostOf）",
    srcHost: "发起下载的页面主机（referer → initiator → 标签页 URL，见 downloadSourceHost）",
    tabId: "item.tabId。网页 JS 匿名触发 / window.open 时常为 -1",
    tierMain: "下载域在「例外优先矩阵」里的档位：bad / exc / 空（六层名单合成）",
    tierSrc: "来源域在同一矩阵里的档位；没有来源时为空串",
    knownBadFilename: "文件名或 URL 命中已知木马化投递物（IOC）",
    trustedDownloadHost: "下载域是可信下载源（官方 / 内置可信 / 用户白名单）",
    cloudWhiteUrl: "下载 URL 或来源 URL 命中云端路径白名单",
    dlBlacklisted: "自动学习的下载黑名单命中下载域",
    extOther: "由其它扩展发起（byExtensionId 存在且不是本扩展）",
    customWhiteHost: "下载域命中用户白名单（customWhite 通配语义）",
    srcOfficialOrWhite: "来源域是官方域名，或在用户白名单里",
    blProtected: "下载域受保护：可信源 / 官方 / 用户白名单，不允许写进学习黑名单",
    highRisk: "高危后缀（exe / msi / scr …，见 isHighRiskFile）。两段共用，不重算"
  };
  var SOURCE_FACTS = {
    host: "下载域（原样复用 mf.host）",
    srcHost: "来源域（原样复用 mf.srcHost）",
    tabId: "item.tabId（原样）",
    highRisk: "高危后缀（原样复用 mf.highRisk）",
    dangerSrcHost: "「发起下载的页面」被判危险时的那个主机（sourceHostOf，含标签页与跳转链两种来源）",
    dangerSrcTabIds: "与 dangerSrcHost 对应的标签页 id 列表（用于取消/提示定位）",
    tainted: "该标签页是否处于跳转链污染态（isTainted）",
    taintedLinkType: "下载 URL 的链接类型（classifyLink）；只对污染态有意义，但纯函数，直接算",
    customWhiteHost: "复用 mf.customWhiteHost",
    cloudWhiteUrl: "复用 mf.cloudWhiteUrl",
    srcOfficialOrWhite: "复用 mf.srcOfficialOrWhite",
    srcSpoof: "来源域是不是仿冒（先排除官方域名，否则 qq.com / www.moonshot.cn 会被误判）",
    sinceNavMs: "距该标签页本次导航提交过了多久（0 表示拿不到导航时间）",
    autoWindowMs: "「抢跑自动下载」的时间窗（AUTO_WINDOW_MS）"
  };
  function factKeys(table) {
    return Object.keys(table || {});
  }
  function createIntake(p) {
    function collectMain(item, settings, host) {
      const srcHost = p.downloadSourceHost(item);
      const srcUrl = p.downloadSourceUrl(item);
      return {
        enabledGlobal: !!settings.enabledGlobal,
        autoBlockDownloads: !!settings.autoBlockDownloads,
        // 免费加成：Chrome 自带 Safe Browsing 已将该下载标记为恶意
        //   （content=文件已知恶意 / url=网址已知恶意 / host=来源主机已知分发恶意二进制）
        //   此判定常在 onCreated 时仍为 safe，云查完成后经 onChanged 返回，见 onChanged 兜底。
        dangerMalicious: p.isMaliciousDanger(item.danger),
        host,
        srcHost,
        tabId: item.tabId,
        // 「例外优先矩阵」逐主机判定（云端例外 > 云端黑名单 > 内置例外 > 内置黑名单 >
        //   用户例外 > 用户黑名单）；例外只豁免它自己那一侧，另一侧仍独立判定。
        tierMain: p.dlListTier(host, item.url, settings),
        tierSrc: srcHost ? p.dlListTier(srcHost, srcUrl, settings) : "",
        knownBadFilename: p.isKnownBadFilename(item.filename) || p.isKnownBadFilename(item.url),
        trustedDownloadHost: p.isTrustedDownloadHost(host, settings),
        cloudWhiteUrl: p.isCloudWhiteUrl(item.url) || !!srcHost && p.isCloudWhiteUrl(srcUrl),
        dlBlacklisted: p.dlBlacklistHas(host),
        extOther: !!item.byExtensionId,
        customWhiteHost: p.hostMatch(host, settings.allowlist, "customWhite"),
        srcOfficialOrWhite: !!srcHost && (p.isOfficialDomain(srcHost) || p.hostMatch(srcHost, settings.allowlist, "customWhite")),
        blProtected: p.dlBlProtected(host, settings),
        highRisk: p.isHighRiskFile(item.url, item)
      };
    }
    function collectSource(item, state, mf) {
      const src = p.sourceHostOf(item, state);
      const t0 = item.tabId && item.tabId >= 0 ? p.navTimeOf(item.tabId) : 0;
      const srcHost = mf.srcHost;
      return {
        host: mf.host,
        srcHost,
        tabId: item.tabId,
        highRisk: mf.highRisk,
        dangerSrcHost: src.host,
        dangerSrcTabIds: src.tabIds,
        tainted: p.isTainted(state, item.tabId),
        // 跳转链兜底只在污染态才用得到，但 classifyLink 无副作用，直接算
        taintedLinkType: p.classifyLink(item.url),
        customWhiteHost: mf.customWhiteHost,
        cloudWhiteUrl: mf.cloudWhiteUrl,
        srcOfficialOrWhite: mf.srcOfficialOrWhite,
        // 先排除官方域名，否则 qq.com / www.moonshot.cn 等含品牌词的官网会被误判仿冒而误拦下载
        srcSpoof: !!srcHost && !p.isOfficialDomain(srcHost) && p.detectSpoof(srcHost),
        sinceNavMs: t0 ? p.now() - t0 : 0,
        autoWindowMs: p.autoWindowMs
      };
    }
    return { collectMain, collectSource };
  }

  // src/app/download/on-created.js
  function createOnCreatedHandler(p) {
    const gate = p.gate;
    const intake = p.intake;
    const guard = p.guard;
    const log = typeof p.log === "function" ? p.log : function() {
    };
    return function onDownloadCreated(item) {
      if (!item || !item.url) return;
      try {
        if (item.tabId != null && item.tabId >= 0 && p.resolverProbe.has(item.tabId)) {
          const probeHitUrl = item.finalUrl && /^https?:/i.test(item.finalUrl) ? item.finalUrl : item.url;
          p.resolverProbe.end(item.tabId, p.parseHost(probeHitUrl), probeHitUrl, "download-blocked");
          p.resolverProbe.cancelAndErase(item.id);
          return;
        }
      } catch (e) {
      }
      if (p.reissued.has(item.url)) {
        p.reissued.clear(item.url);
        return;
      }
      if (p.allowed.isAllowed(item.url, item.tabId)) return;
      if (item.byExtensionId && p.isSelfExtension(item.byExtensionId)) return;
      if (p.allowed.isTempTab(item.tabId)) return;
      if (p.allowed.isSourceReleased(item)) return;
      const host = p.parseHost(item.url);
      p.ready().then(function(r) {
        const settings = r[0];
        if (p.checkAutoDownload(item, settings, item.tabId)) return;
        const warnShared = p.warnSharedPayload(item, settings);
        if (warnShared) {
          log("[dl] warn 页的对象存储高危载荷，补一次确认：" + item.url);
          p.confirmHighRisk(item, warnShared.tabId, "warn-shared", p.siteKeyOfItem(item));
          return;
        }
        const holdTabId = item.tabId != null && item.tabId >= 0 ? item.tabId : gate.analyzingTabOf(item);
        if (settings.enabledGlobal && holdTabId != null && holdTabId >= 0 && gate.isAnalyzing(holdTabId) && !gate.hasPass(item.id)) {
          gate.hold(holdTabId, item);
          return;
        }
        if (gate.hasPass(item.id)) gate.clearPass(item.id);
        if (!settings.enabledGlobal || !settings.autoBlockDownloads) return;
        const mf = intake.collectMain(item, settings, host);
        const mv = guard.judgeMain(mf);
        if (mv.action === guard.BLOCK || mv.action === guard.BLOCK_ASK) {
          p.cancelDownload(item.id, mv.host, mv.tabIds, item.url, item.filename, mv.ask);
          return;
        }
        if (mv.action === guard.SKIP) return;
        p.loadState().then(function(state) {
          const sf = intake.collectSource(item, state, mf);
          const sv = guard.judgeSource(sf);
          if (sv.action === guard.BLOCK) {
            if (sv.taint) p.markTainted(item, sv.host, state);
            p.cancelDownload(item.id, sv.host, sv.tabIds, item.url, item.filename);
            return;
          }
          if (sv.reason === "unattributed") p.noteUnattributed(item);
        });
      });
    };
  }

  // src/app/download/allowed.js
  function createAllowedBook(p) {
    const now = p && p.now || function() {
      return Date.now();
    };
    const ttlMs = p && p.ttlMs || 10 * 60 * 1e3;
    const maxEntries = p && p.maxEntries || 200;
    const book = /* @__PURE__ */ new Map();
    function keyOf(url) {
      try {
        const u = new URL(String(url));
        return (u.hostname || "").toLowerCase() + (u.pathname || "/");
      } catch (e) {
        return "";
      }
    }
    function prune() {
      const t = now();
      book.forEach(function(v, k) {
        if (!v || v.exp <= t) book.delete(k);
      });
    }
    function add(url, tabId) {
      const k = keyOf(url);
      if (!k) return;
      prune();
      if (book.size > maxEntries) book.clear();
      book.set(k, {
        exp: now() + ttlMs,
        tab: tabId != null && tabId >= 0 ? tabId : null
      });
    }
    function has(url, tabId) {
      const k = keyOf(url);
      if (!k) return false;
      const e = book.get(k);
      if (!e) return false;
      if (e.exp <= now()) {
        book.delete(k);
        return false;
      }
      if (e.tab != null && tabId != null && tabId >= 0 && e.tab !== tabId) return false;
      return true;
    }
    return {
      keyOf,
      add,
      has,
      prune,
      size: function() {
        return book.size;
      },
      clear: function() {
        book.clear();
      }
    };
  }

  // src/app/download/auth-store.js
  function createAuthStore(p) {
    const session = p && p.session || null;
    const A = p.auth;
    const G = p.gesture;
    const lim = p.limits || {};
    const schedule = p && p.setTimeout || setTimeout;
    const DEBOUNCE_MS = p && p.debounceMs || 120;
    const K = { grants: "sfAuthGrants", pending: "sfAuthPending", gestures: "sfGestures" };
    let timer = null;
    function hydrate() {
      return new Promise(function(res) {
        try {
          if (!session) return res();
          const defaults = {};
          defaults[K.grants] = {};
          defaults[K.pending] = {};
          defaults[K.gestures] = [];
          session.get(defaults, function(r) {
            try {
              A.hydrate({
                grants: r && r[K.grants] || {},
                pending: r && r[K.pending] || {}
              });
              G.hydrate(r && r[K.gestures] || [], lim.GESTURE_KEEP_MS);
            } catch (e) {
            }
            res();
          });
        } catch (e) {
          res();
        }
      });
    }
    function persist() {
      if (timer) return;
      timer = schedule(function() {
        timer = null;
        try {
          if (!session) return;
          const snap = A.snapshot();
          const out = {};
          out[K.gestures] = G.snapshot(lim.GESTURE_KEEP_MS);
          out[K.grants] = snap.grants;
          out[K.pending] = snap.pending;
          session.set(out);
        } catch (e) {
        }
      }, DEBOUNCE_MS);
    }
    function grant(tabId, origin) {
      if (A.grant(tabId, origin)) persist();
    }
    function revoke(tabId) {
      if (A.revoke(tabId)) persist();
    }
    function markPass(id) {
      A.markPass(id);
    }
    function forgetTab(tabId) {
      try {
        A.forgetTab(tabId);
      } catch (e) {
      }
      persist();
    }
    function setOpener(tabId, openerTabId) {
      try {
        A.setOpener(tabId, openerTabId);
      } catch (e) {
      }
    }
    function flush() {
      if (!timer) return;
      try {
        typeof clearTimeout === "function" && clearTimeout(timer);
      } catch (e) {
      }
      timer = null;
      persist();
    }
    return {
      KEYS: K,
      hydrate,
      persist,
      grant,
      revoke,
      markPass,
      forgetTab,
      setOpener,
      flush
    };
  }

  // src/app/download/site-first-store.js
  function createSiteFirstStore(p) {
    const local = p && p.local || null;
    const S = p.siteFirst;
    const schedule = p && p.setTimeout || setTimeout;
    const DEBOUNCE_MS = p && p.debounceMs || 300;
    const KEY3 = "sfSiteFirstSeen";
    let timer = null;
    function hydrate() {
      return new Promise(function(res) {
        try {
          if (!local) return res();
          const defaults = {};
          defaults[KEY3] = {};
          local.get(defaults, function(r) {
            try {
              S.hydrate(r && r[KEY3] || {});
            } catch (e) {
            }
            res();
          });
        } catch (e) {
          res();
        }
      });
    }
    function seen(key) {
      return S.isSeen(key);
    }
    function mark(key) {
      if (!S.mark(key)) return;
      if (timer) return;
      timer = schedule(function() {
        timer = null;
        try {
          if (!local) return;
          const out = {};
          out[KEY3] = S.prune();
          local.set(out);
        } catch (e) {
        }
      }, DEBOUNCE_MS);
    }
    return {
      KEY: KEY3,
      hydrate,
      seen,
      mark
    };
  }

  // src/app/download/hold-deadline.js
  function createHoldDeadlines(p) {
    const session = p && p.session || null;
    const alarms = p && p.alarms || null;
    const now = p && p.now || function() {
      return Date.now();
    };
    const ALARM = p && p.alarmName || "sfDlHoldExpire";
    const K = p && p.key || "sfDlHolds";
    const MAX2 = p && p.max || 24;
    const mem = /* @__PURE__ */ Object.create(null);
    function list() {
      return Object.keys(mem).map(function(k) {
        return mem[k];
      });
    }
    function count() {
      return Object.keys(mem).length;
    }
    function flush() {
      if (!session || !session.set) return;
      try {
        const out = {};
        out[K] = mem;
        session.set(out);
      } catch (e) {
      }
    }
    function syncAlarm() {
      if (!alarms) return;
      try {
        const all = list();
        if (!all.length) {
          if (alarms.clear) alarms.clear(ALARM, function() {
          });
          return;
        }
        let earliest = all[0].at;
        for (let i = 1; i < all.length; i++) if (all[i].at < earliest) earliest = all[i].at;
        if (!alarms.create) return;
        alarms.create(ALARM, { when: Math.max(now() + 1e3, earliest + 1e3) });
      } catch (e) {
      }
    }
    function arm(rec, ms) {
      if (!rec || rec.id == null) return 0;
      const at = now() + (typeof ms === "number" && ms > 0 ? ms : 3e4);
      mem[rec.id] = {
        id: rec.id,
        tabId: rec.tabId == null ? null : rec.tabId,
        host: rec.host || "",
        filename: rec.filename || "",
        url: rec.url || "",
        siteKey: rec.siteKey || "",
        at
      };
      const keys = Object.keys(mem);
      if (keys.length > MAX2) {
        keys.sort(function(a, b) {
          return mem[a].at - mem[b].at;
        });
        while (keys.length > MAX2) delete mem[keys.shift()];
      }
      flush();
      syncAlarm();
      return at;
    }
    function disarm(id) {
      if (id == null || !mem[id]) return false;
      delete mem[id];
      flush();
      syncAlarm();
      return true;
    }
    function due(t) {
      const ts = typeof t === "number" ? t : now();
      return list().filter(function(r) {
        return r.at <= ts;
      }).sort(function(a, b) {
        return a.at - b.at;
      });
    }
    function prune(ids) {
      if (!ids || !ids.length) return;
      let changed = false;
      for (let i = 0; i < ids.length; i++) {
        if (mem[ids[i]]) {
          delete mem[ids[i]];
          changed = true;
        }
      }
      if (!changed) return;
      flush();
      syncAlarm();
    }
    function clear() {
      Object.keys(mem).forEach(function(k) {
        delete mem[k];
      });
      flush();
      syncAlarm();
    }
    function hydrate() {
      return new Promise(function(res) {
        try {
          if (!session || !session.get) return res();
          const defs = {};
          defs[K] = {};
          session.get(defs, function(r) {
            try {
              const saved = r && r[K] || {};
              Object.keys(saved).forEach(function(k) {
                if (!mem[k] && saved[k] && typeof saved[k].at === "number") mem[k] = saved[k];
              });
              syncAlarm();
            } catch (e) {
            }
            res();
          });
        } catch (e) {
          res();
        }
      });
    }
    return {
      KEYS: { holds: K },
      arm,
      disarm,
      due,
      prune,
      clear,
      list,
      count,
      hydrate,
      syncAlarm
    };
  }

  // src/app/download/expire.js
  function createExpireFlow(p) {
    const downloads = p.downloads;
    const runtime = p.runtime;
    const cancelAndErase = p.cancelAndErase;
    const stat = p.stat;
    const notify = p.notify;
    const log = p.log || function() {
    };
    function expire(rec) {
      if (!rec || rec.id == null) return false;
      const id = rec.id;
      const tid = rec.tabId == null ? null : rec.tabId;
      function finish(blocked, why) {
        if (!blocked) {
          try {
            if (tid != null && tid >= 0) notify.holdExpired(tid, rec.host || "", rec.filename || "", why || "cancel-failed");
          } catch (e) {
          }
          log("[auto-dl] 超时取消未生效（" + (why || "") + "）：" + (rec.url || ""));
          return;
        }
        try {
          cancelAndErase(id);
        } catch (e) {
        }
        try {
          stat.bumpOnce();
        } catch (e) {
        }
        try {
          if (tid != null && tid >= 0) notify.holdExpired(tid, rec.host || "", rec.filename || "", "cancelled");
        } catch (e) {
        }
        log("[auto-dl] 30 秒未确认，已自动取消下载：" + (rec.url || ""));
      }
      try {
        downloads.cancel(id, function() {
          const err = runtime.lastError;
          if (!err) {
            finish(true);
            return;
          }
          try {
            downloads.search({ id }, function(items) {
              const it = items && items[0];
              if (!it) {
                finish(false, "gone");
                return;
              }
              if (it.state === "complete") {
                finish(false, "complete");
                return;
              }
              if (it.state === "interrupted") {
                finish(true);
                return;
              }
              finish(false, "cancel-failed");
            });
          } catch (e) {
            finish(false, "search-failed");
          }
        });
      } catch (e) {
        finish(false, "throw");
      }
      return true;
    }
    return { expire };
  }

  // src/app/download/save-probe.js
  var KEY = "sfDlSaveProbe";
  var MAX = 20;
  var THROTTLE_MS = 6e4;
  function createSaveProbe(p) {
    const storage = p.storage;
    const now = typeof p.now === "function" ? p.now : function() {
      return Date.now();
    };
    const log = typeof p.log === "function" ? p.log : function() {
    };
    const lastAt = /* @__PURE__ */ new Map();
    function note(rec) {
      try {
        if (!rec || !rec.url) return;
        if (rec.highRisk && !rec.nameSignal) return;
        const t = now();
        const url = String(rec.url);
        const prev = lastAt.get(url);
        if (prev && t - prev < THROTTLE_MS) return;
        lastAt.set(url, t);
        if (lastAt.size > 200) lastAt.clear();
        storage.local.get({ [KEY]: [] }, function(r) {
          try {
            const arr = r && Array.isArray(r[KEY]) ? r[KEY] : [];
            arr.unshift(Object.assign({ at: t }, rec));
            storage.local.set({ [KEY]: arr.slice(0, MAX) });
          } catch (e) {
          }
        });
      } catch (e) {
        log("[dl-probe] 记录失败：" + (e && e.message ? e.message : e));
      }
    }
    return { note, KEY };
  }

  // src/app/download/archive-range.js
  var MAX_PROBE_BYTES = 512;
  var PROBE_TIMEOUT_MS = 1200;
  function createArchiveRangeProbe(env) {
    const e = env || {};
    const fetchFn = typeof e.fetchFn === "function" ? e.fetchFn : null;
    const AbortCtl = typeof e.AbortControllerCtor === "function" ? e.AbortControllerCtor : null;
    const setT = typeof e.setTimeoutFn === "function" ? e.setTimeoutFn : null;
    const clearT = typeof e.clearTimeoutFn === "function" ? e.clearTimeoutFn : null;
    function readCapped(resp, max) {
      return Promise.resolve().then(function() {
        const body = resp && resp.body;
        if (body && typeof body.getReader === "function") {
          let pump = function() {
            if (out.length >= max) {
              try {
                if (typeof reader.cancel === "function") reader.cancel();
              } catch (err) {
              }
              return Promise.resolve(out);
            }
            return reader.read().then(function(step) {
              if (!step || step.done) return out;
              const v = step.value;
              if (v && v.length) {
                const take = Math.min(v.length, max - out.length);
                for (let i = 0; i < take; i++) out.push(v[i] & 255);
              }
              return pump();
            });
          };
          const reader = body.getReader();
          const out = [];
          return pump();
        }
        if (resp && typeof resp.arrayBuffer === "function") {
          return resp.arrayBuffer().then(function(ab) {
            const u8 = new Uint8Array(ab);
            const out = [];
            for (let i = 0; i < u8.length && i < max; i++) out.push(u8[i]);
            return out;
          });
        }
        return [];
      });
    }
    return async function probeRange(url) {
      if (!fetchFn || !/^https?:\/\//i.test(String(url || ""))) return { ok: false, reason: "bad_url" };
      let ctrl = null;
      let timer = null;
      try {
        if (AbortCtl) ctrl = new AbortCtl();
        if (setT) timer = setT(function() {
          try {
            if (ctrl) ctrl.abort();
          } catch (err) {
          }
        }, PROBE_TIMEOUT_MS);
        const resp = await fetchFn(String(url), {
          method: "GET",
          headers: { Range: "bytes=0-" + (MAX_PROBE_BYTES - 1) },
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
          redirect: "follow",
          signal: ctrl ? ctrl.signal : void 0
        });
        if (!resp || !resp.ok) return { ok: false, status: resp ? resp.status : 0, reason: "http_error" };
        const status = resp.status || 0;
        if (status !== 206 && status !== 200) {
          try {
            if (resp.body && typeof resp.body.cancel === "function") resp.body.cancel();
          } catch (err) {
          }
          return { ok: false, status, reason: "bad_status" };
        }
        const bytes = await readCapped(resp, MAX_PROBE_BYTES);
        if (!Array.isArray(bytes) || !bytes.length) return { ok: false, status, reason: "empty" };
        return { ok: true, status, bytes };
      } catch (err) {
        return { ok: false, reason: "fetch_failed" };
      } finally {
        if (timer && clearT) {
          try {
            clearT(timer);
          } catch (err) {
          }
        }
      }
    };
  }

  // src/app/dl-learn/index.js
  var dl_learn_exports = {};
  __export(dl_learn_exports, {
    createDlBlacklist: () => createDlBlacklist,
    createFetchFollower: () => createFetchFollower,
    createLearnLog: () => createLearnLog,
    createLearner: () => createLearner,
    createSniffer: () => createSniffer
  });

  // src/app/dl-learn/log.js
  function createLearnLog(p) {
    const storage = p.storage;
    const now = p.now || function() {
      return Date.now();
    };
    const log = p.log || function() {
    };
    const ring = [];
    function learnLog(kind, url, host, note) {
      try {
        log("[dl-learn] " + kind + " | " + (host || "-") + " | " + (note || "") + " | " + String(url || "").slice(0, 200));
      } catch (e) {
      }
      try {
        const rec = { t: now(), kind, host: host || "", note: note || "", url: String(url || "").slice(0, 300) };
        ring.push(rec);
        if (ring.length > 40) ring.shift();
        storage.local.get({ sf_dl_learn_log: [] }, function(r) {
          const arr = Array.isArray(r.sf_dl_learn_log) ? r.sf_dl_learn_log : [];
          arr.push(rec);
          while (arr.length > 40) arr.shift();
          try {
            storage.local.set({ sf_dl_learn_log: arr });
          } catch (e) {
          }
        });
      } catch (e) {
      }
    }
    return { learnLog };
  }

  // src/domain/dl-learn/b64.js
  function urlsInText(txt) {
    const out = [];
    const s = String(txt || "");
    const re = /https?:\/\/[^\s"'<>\\)\]}]+/ig;
    let m;
    while ((m = re.exec(s)) && out.length < 8) {
      const u = m[0].replace(/[.,;]+$/, "");
      if (out.indexOf(u) === -1) out.push(u);
    }
    return out;
  }
  function urlsFromB64(s, decode) {
    const out = [];
    let t = String(s || "");
    if (t.length < 16 || !/^[A-Za-z0-9_\-+/=]+$/.test(t)) return out;
    t = t.replace(/-/g, "+").replace(/_/g, "/");
    while (t.length % 4) t += "=";
    let txt = "";
    try {
      txt = decode(t);
    } catch (e) {
      return out;
    }
    if (!txt) return out;
    const naked = txt.replace(/[\u0000-\u001f]+/g, "").trim();
    if (/^https?:\/\/\S+$/i.test(naked)) {
      out.push(naked);
      return out;
    }
    try {
      const obj = JSON.parse(naked);
      (function walk(x, d) {
        if (!x || d > 4 || out.length > 8) return;
        if (typeof x === "string") {
          if (/^https?:\/\/\S+$/i.test(x)) out.push(x);
          return;
        }
        if (Array.isArray(x)) {
          for (let i = 0; i < x.length; i++) walk(x[i], d + 1);
          return;
        }
        if (typeof x === "object") {
          const ks = Object.keys(x);
          for (let i = 0; i < ks.length; i++) walk(x[ks[i]], d + 1);
        }
      })(obj, 0);
      if (out.length) return out;
    } catch (e) {
    }
    return urlsInText(naked);
  }
  function b64Urls(v, decode) {
    const out = [];
    let s = String(v || "").trim();
    if (!s) return out;
    try {
      s = decodeURIComponent(s);
    } catch (e) {
    }
    const push = function(list) {
      for (let i = 0; i < list.length && out.length < 8; i++) {
        if (out.indexOf(list[i]) === -1) out.push(list[i]);
      }
    };
    const parts = s.split(".").filter(function(x) {
      return x.length >= 16;
    });
    const cands = parts.length ? parts : [s];
    for (let i = 0; i < cands.length && out.length < 8; i++) push(urlsFromB64(cands[i], decode));
    if (!out.length) push(urlsInText(s));
    return out;
  }

  // src/domain/dl-learn/redirect.js
  function looksRedirectEndpoint(url) {
    let u = null;
    try {
      u = new URL(String(url || ""));
    } catch (e) {
      return false;
    }
    if (/\/(go|goto|jump|redirect|redir|out|link|click|event|transfer)(\/|$)/i.test(u.pathname || "")) return true;
    if (/[?&](url|u|target|to|redirect|redir|jump|link)=(https?%3a|https?:|\/)/i.test(u.search || "")) return true;
    return false;
  }
  function decodeRedirectTarget(url, fromReg, decode, regDomain) {
    let u = null;
    try {
      u = new URL(String(url || ""));
    } catch (e) {
      return "";
    }
    const cands = [];
    const add = function(x) {
      const v = String(x || "").trim();
      if (v && /^https?:\/\//i.test(v) && cands.length < 24) cands.push(v);
    };
    const scan = function(v) {
      let dv = v;
      try {
        dv = decodeURIComponent(v);
      } catch (e) {
      }
      add(dv);
      b64Urls(v, decode).forEach(add);
    };
    try {
      u.searchParams.forEach(scan);
    } catch (e) {
    }
    if (u.hash && u.hash.length > 1) {
      try {
        new URLSearchParams(u.hash.replace(/^#\/?[^?]*\??/, "")).forEach(scan);
      } catch (e) {
      }
    }
    for (let i = 0; i < cands.length; i++) {
      let h = "";
      try {
        h = new URL(cands[i]).hostname.toLowerCase();
      } catch (e) {
        continue;
      }
      const r = regDomain(h);
      if (!h || !r) continue;
      if (fromReg && r === fromReg) continue;
      return { host: h, url: cands[i] };
    }
    return "";
  }
  function redirectLearnCandidate(d, regDomain, isRedirectEndpoint) {
    if (!d || !d.redirectUrl) return null;
    const looks = isRedirectEndpoint || looksRedirectEndpoint;
    const tgt = String(d.redirectUrl);
    if (!/^https?:/i.test(tgt)) return null;
    const srcUrl = String(d.url || "");
    if (!looks(srcUrl)) return null;
    const hostOf2 = function(u) {
      try {
        return new URL(String(u || "")).hostname.toLowerCase();
      } catch (e) {
        return "";
      }
    };
    const th = hostOf2(tgt);
    const tr = th ? regDomain(th) : "";
    if (!th || !tr) return null;
    const fromHost = hostOf2(d.initiator) || hostOf2(d.documentUrl) || hostOf2(srcUrl);
    const fr = fromHost ? regDomain(fromHost) : "";
    if (fr && tr === fr) return null;
    return { url: srcUrl, from: fromHost || hostOf2(srcUrl), redirectUrl: tgt };
  }

  // src/domain/dl-learn/key.js
  var SHARED_STORAGE_DOMAINS = [
    "volces.com",
    // 火山引擎 TOS（tos-cn-beijing.volces.com）
    "volcengine.com",
    "aliyuncs.com",
    // 阿里云 OSS（oss-cn-hangzhou.aliyuncs.com）
    "myqcloud.com",
    // 腾讯云 COS（bucket.cos.ap-x.myqcloud.com）
    "qcloud.com",
    "bcebos.com",
    // 百度 BOS
    "bcevod.com",
    "upyun.com",
    "qiniu.com",
    "qiniucdn.com",
    "qbox.me",
    "jdcloud-oss.com",
    "ctyunxs.cn",
    // 天翼云
    "hicloud.com"
  ];
  function isSharedStorageHost(host) {
    const h = String(host || "").toLowerCase();
    if (!h) return false;
    for (let i = 0; i < SHARED_STORAGE_DOMAINS.length; i++) {
      const d = SHARED_STORAGE_DOMAINS[i];
      if (h === d || h.endsWith("." + d)) return true;
    }
    return false;
  }
  var SERVICE_SEGMENT_RE = /^(tos|cos|oss|s3|obs|bce|bcebos|kodo|vod|img|cdn|static|dl|file|files)(-[a-z0-9-]+)*$/i;
  function keyFor(host, regDomain) {
    const h = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!h) return "";
    if (isSharedStorageHost(h)) {
      const parts = h.split(".");
      if (parts.length < 4) return "";
      if (SERVICE_SEGMENT_RE.test(parts[0])) return "";
      return h;
    }
    return regDomain(h) || h;
  }

  // src/domain/dl-learn/prune.js
  var DL_BL_TTL = 90 * 24 * 60 * 60 * 1e3;
  var DL_BL_MAX = 500;
  var DL_BL_TTL_SHARED = 14 * 24 * 60 * 60 * 1e3;
  var DL_BL_SNIFF_PROMOTE_HITS = 2;
  function isHardBlockableEntry(e) {
    if (!e) return false;
    if (String(e.via || "") !== "sniff") return true;
    return (Number(e.hits) || 1) >= DL_BL_SNIFF_PROMOTE_HITS;
  }
  function pruneBlacklist(map, now, isSharedStorageHost2) {
    if (!map) return false;
    let changed = false;
    for (const d in map) {
      const e = map[d];
      const _ttl = isSharedStorageHost2(d) ? DL_BL_TTL_SHARED : DL_BL_TTL;
      if (!e || !e.last || now - e.last > _ttl) {
        delete map[d];
        changed = true;
        continue;
      }
      if (isSharedStorageHost2(d) && String(d).split(".").length < 3) {
        delete map[d];
        changed = true;
      }
    }
    const keys = Object.keys(map);
    if (keys.length > DL_BL_MAX) {
      keys.sort(function(a, b) {
        return (map[b].last || 0) - (map[a].last || 0);
      });
      keys.slice(DL_BL_MAX).forEach(function(k) {
        delete map[k];
      });
      changed = true;
    }
    return changed;
  }

  // src/domain/dl-learn/sample.js
  var DL_BL_SAMPLE_MAX = 80;
  function baseName(s) {
    const i = Math.max(s.lastIndexOf("/"), s.lastIndexOf("\\"));
    return i === -1 ? s : s.slice(i + 1);
  }
  function stripControl(s) {
    return s.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  }
  function decodeLoose(s) {
    if (s.indexOf("%") === -1) return s;
    try {
      return decodeURIComponent(s);
    } catch (e) {
    }
    try {
      return s.replace(/(?:%[0-9A-Fa-f]{2})+/g, function(m) {
        try {
          return decodeURIComponent(m);
        } catch (e2) {
          return m;
        }
      });
    } catch (e3) {
      return s;
    }
  }
  function extOf(s) {
    const m = /\.[A-Za-z0-9]{1,8}$/.exec(s);
    return m && m.index > 0 ? m[0] : "";
  }
  function clampSample(raw, max) {
    const maxLen = typeof max === "number" && max > 0 ? Math.floor(max) : DL_BL_SAMPLE_MAX;
    let s = baseName(stripControl(String(raw == null ? "" : raw)));
    if (!s) return "";
    s = decodeLoose(s);
    s = baseName(stripControl(s));
    if (!s) return "";
    if (s.length <= maxLen) return s;
    const ext = extOf(s);
    const room = maxLen - ext.length - 1;
    if (room < 1) return s.slice(0, maxLen);
    return s.slice(0, room) + "…" + ext;
  }

  // src/domain/dl-learn/page.js
  var DL_BL_PAGE_MAX = 120;
  function normalizePageUrl(raw, max) {
    const maxLen = typeof max === "number" && max > 0 ? Math.floor(max) : DL_BL_PAGE_MAX;
    let u;
    try {
      u = new URL(String(raw == null ? "" : raw));
    } catch (e) {
      return "";
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    const host = String(u.host || "").toLowerCase();
    if (!host) return "";
    const path = u.pathname && u.pathname !== "/" ? u.pathname : "";
    let s = host + path;
    if (s.length > maxLen) s = s.slice(0, maxLen - 1) + "…";
    return s;
  }

  // src/app/dl-learn/store.js
  function createDlBlacklist(p) {
    const storage = p.storage;
    const now = p.now || function() {
      return Date.now();
    };
    const KEY3 = p.key || "dlBlacklist";
    const isShared = p.isSharedStorageHost;
    const pruneBlacklist2 = p.pruneBlacklist;
    let map = null;
    let loading = null;
    function save() {
      try {
        storage.local.set({ [KEY3]: map || {} });
      } catch (e) {
      }
    }
    function prune() {
      if (!map) return false;
      const changed = pruneBlacklist2(map, now(), isShared);
      if (changed) save();
      return changed;
    }
    function load() {
      if (map) return Promise.resolve(map);
      if (loading) return loading;
      loading = new Promise(function(resolve) {
        try {
          storage.local.get({ [KEY3]: {} }, function(r) {
            map = r && r[KEY3] || {};
            prune();
            resolve(map);
          });
        } catch (e) {
          map = {};
          resolve(map);
        }
      });
      return loading;
    }
    function upsert(key, meta, opts) {
      if (!map || !key) return false;
      const o = opts || {};
      const t = now();
      const cur = map[key];
      if (cur) {
        cur.last = t;
        cur.hits = (cur.hits || 1) + 1;
        if (o.updateFrom && meta && meta.from && cur.from !== meta.from) cur.from = meta.from;
        if (o.updateFrom && meta && meta.fromPage) {
          const fp2 = normalizePageUrl(meta.fromPage, DL_BL_PAGE_MAX);
          if (fp2 && cur.fromPage !== fp2) cur.fromPage = fp2;
        }
        if (o.updateFrom && meta && meta.sample) {
          const s = clampSample(meta.sample, DL_BL_SAMPLE_MAX);
          if (s && cur.sample !== s) cur.sample = s;
        }
        return false;
      }
      const fp = meta && meta.fromPage ? normalizePageUrl(meta.fromPage, DL_BL_PAGE_MAX) : "";
      const rec = {
        first: t,
        last: t,
        hits: 1,
        sample: meta && meta.sample ? clampSample(meta.sample, DL_BL_SAMPLE_MAX) : "",
        from: meta && meta.from ? String(meta.from).slice(0, 120) : "",
        via: meta && meta.via ? String(meta.via).slice(0, 16) : ""
      };
      if (fp) rec.fromPage = fp;
      map[key] = rec;
      return true;
    }
    function has(host, keyFor2, regDomain, accept) {
      if (!map) return false;
      const h = (host || "").toLowerCase();
      if (!h) return false;
      const ok = function(k) {
        if (!map[k]) return false;
        if (typeof accept !== "function") return true;
        return !!accept(map[k], k);
      };
      const key = keyFor2(h);
      if (key && ok(key)) return true;
      const dom = regDomain(h);
      if (dom && ok(dom)) return true;
      if (isShared(h)) {
        let rest = h;
        while (rest.indexOf(".") > 0 && rest.split(".").length >= 3) {
          rest = rest.slice(rest.indexOf(".") + 1);
          if (ok(rest)) return true;
        }
      }
      return false;
    }
    function domains() {
      return load().then(function() {
        return Object.keys(map || {});
      });
    }
    function entries() {
      return load().then(function() {
        return Object.keys(map || {}).map(function(d) {
          return Object.assign({ domain: d }, map[d]);
        }).sort(function(a, b) {
          return (b.last || 0) - (a.last || 0);
        });
      });
    }
    function remove(domain) {
      return load().then(function() {
        if (domain && map[domain]) {
          delete map[domain];
          save();
        }
        return Object.keys(map || {});
      });
    }
    function clear() {
      return load().then(function() {
        map = {};
        save();
        return [];
      });
    }
    return {
      load,
      save,
      prune,
      upsert,
      has,
      domains,
      entries,
      remove,
      clear
    };
  }

  // src/app/dl-learn/fetch-follow.js
  function createFetchFollower(p) {
    const fetchFn = p.fetch;
    const createAbort = p.createAbortController;
    const setTimeoutFn = p.setTimeout;
    const clearTimeoutFn = p.clearTimeout;
    const now = p.now || function() {
      return Date.now();
    };
    const TIMEOUT = p.timeoutMs || 6e3;
    const DEDUPE = p.dedupeMs || 6e4;
    const cache = /* @__PURE__ */ new Map();
    function resolve(url) {
      const raw = String(url || "");
      if (!/^https?:\/\//i.test(raw)) return Promise.resolve("");
      const t0 = now();
      const prev = cache.get(raw);
      if (prev && t0 - prev.t < DEDUPE) return Promise.resolve(prev.host || "");
      let ctrl = null, timer = null;
      try {
        ctrl = createAbort();
      } catch (e) {
        return Promise.resolve("");
      }
      timer = setTimeoutFn(function() {
        try {
          ctrl.abort();
        } catch (e) {
        }
      }, TIMEOUT);
      const done = function(h) {
        try {
          clearTimeoutFn(timer);
        } catch (e) {
        }
        cache.set(raw, { t: t0, host: h || "" });
        return h || "";
      };
      return fetchFn(raw, {
        method: "GET",
        redirect: "follow",
        credentials: "omit",
        cache: "no-store",
        signal: ctrl.signal
      }).then(function(res) {
        const finalUrl = String(res && res.url || "");
        try {
          if (res && res.body && res.body.cancel) res.body.cancel();
        } catch (e) {
        }
        try {
          ctrl.abort();
        } catch (e) {
        }
        let h = "";
        try {
          h = new URL(finalUrl).hostname.toLowerCase();
        } catch (e) {
        }
        return done(h);
      }).catch(function() {
        return done("");
      });
    }
    return { resolve };
  }

  // src/app/dl-learn/learn.js
  function createLearner(p) {
    const store = p.store;
    const learnLog = p.learnLog || function() {
    };
    const regDomain = p.regDomain;
    const isFollowEnabled = p.isFollowEnabled || function() {
      return true;
    };
    function add(downloadHost, meta) {
      const h = (downloadHost || "").toLowerCase();
      if (!h) return;
      return Promise.all([store.load(), p.getSettings()]).then(function(arr) {
        const settings = arr[1];
        if (p.isProtected(h, settings)) return;
        const dom = p.keyFor(h);
        if (!dom) return;
        store.upsert(dom, {
          sample: meta && meta.filename ? String(meta.filename) : "",
          from: meta && meta.from ? String(meta.from) : "",
          fromPage: meta && meta.fromPage ? String(meta.fromPage) : "",
          via: meta && meta.via ? String(meta.via) : ""
        }, { updateFrom: true });
        store.prune();
        store.save();
      }).catch(function() {
      });
    }
    function core(url, meta) {
      const m = meta || {};
      const raw = String(url || "").trim();
      const fromHost = String(m.from || "").toLowerCase().replace(/:\d+$/, "");
      const fromReg = fromHost ? regDomain(fromHost) : "";
      if (!/^https?:/i.test(raw)) {
        learnLog("skip", raw, "", "非 http");
        return Promise.resolve("");
      }
      let host = "";
      try {
        host = new URL(raw).hostname.toLowerCase();
      } catch (e) {
        return Promise.resolve("");
      }
      const dec = p.decodeTarget(raw, fromReg);
      if (dec) {
        learnLog("decode", raw, dec.host, "从跳转端点解出真实分发域");
        return Promise.resolve(add(dec.host, { filename: m.filename || "", from: fromHost, fromPage: m.fromPage || "", via: "goto-decode" })).then(function() {
          return dec.host;
        });
      }
      if (p.looksRedirect(raw)) {
        if (!isFollowEnabled()) {
          learnLog("skip", raw, host, "跳转端点，且解析器跟随已关闭");
          return Promise.resolve("");
        }
        return p.resolveByFetch(raw).then(function(fh) {
          const fhReg = fh ? regDomain(fh) : "";
          if (!fh || !fhReg) {
            learnLog("skip", raw, "", "跟随跳转未取到地址");
            return "";
          }
          if (fromReg && fhReg === fromReg) {
            learnLog("skip", raw, fh, "跟随跳转仍落在同注册域");
            return "";
          }
          learnLog("fetch", raw, fh, "跟随跳转取到真实分发域");
          return Promise.resolve(add(fh, { filename: m.filename || "", from: fromHost, fromPage: m.fromPage || "", via: "fetch-resolve" })).then(function() {
            return fh;
          });
        });
      }
      const reg = regDomain(host);
      if (fromReg && reg === fromReg) {
        learnLog("skip", raw, host, "同注册域，非载荷");
        return Promise.resolve("");
      }
      learnLog("add", raw, host, m.filename ? "文件名 " + String(m.filename).slice(0, 60) : "");
      return Promise.resolve(add(host, { filename: m.filename || "", from: fromHost, fromPage: m.fromPage || "", via: m.via || "" })).then(function() {
        return host;
      });
    }
    function learn(url, meta) {
      try {
        return core(url, meta);
      } catch (e) {
        learnLog("error", url, "", "内部异常 " + String(e && e.message || e));
        return Promise.resolve("");
      }
    }
    return { learn, add };
  }

  // src/app/dl-learn/sniff.js
  function createSniffer(p) {
    const store = p.store;
    const learnLog = p.learnLog || function() {
    };
    const regDomain = p.regDomain;
    const keyFor2 = p.keyFor;
    function learnPayloadHosts(msg) {
      return Promise.all([store.load(), p.getSettings()]).then(function(arr) {
        const settings = arr[1];
        const pageHost = String(msg && msg.pageHost || "").toLowerCase().replace(/:\d+$/, "");
        const pageReg = regDomain(pageHost);
        const learned = [];
        const items = msg && msg.items || [];
        for (let i = 0; i < items.length && i < 16; i++) {
          const it = items[i] || {};
          const url = String(it.url || "");
          if (!/^https?:/i.test(url)) continue;
          let urlEff = url;
          if (p.looksRedirect(url)) {
            const d = p.decodeTarget(url, pageReg);
            if (d) urlEff = d.url;
          }
          let host = "";
          try {
            host = new URL(urlEff).hostname.toLowerCase();
          } catch (e) {
            continue;
          }
          if (!host) continue;
          if (p.isProtected(host, settings)) {
            learnLog("skip", url, host, "嗅探：受保护域名");
            continue;
          }
          const reg = regDomain(host);
          if (!reg) continue;
          if (pageReg && reg === pageReg) {
            learnLog("skip", url, host, "嗅探：同注册域，非载荷");
            continue;
          }
          const key = keyFor2(host);
          if (!key) {
            learnLog("skip", url, host, "嗅探：记账键过宽");
            continue;
          }
          const isNew = store.upsert(key, {
            sample: p.fileOfUrl(urlEff) || "",
            from: pageHost,
            fromPage: msg && msg.pageUrl ? String(msg.pageUrl) : "",
            via: "sniff"
          }, { updateFrom: false });
          if (isNew) {
            learned.push(key);
            learnLog("add", urlEff, host, urlEff === url ? "嗅探：新增" : "嗅探：从 token 解出后新增");
          } else {
            learnLog("add", urlEff, host, "嗅探：已存在，计数 +1");
          }
        }
        if (learned.length) {
          store.prune();
          store.save();
        }
        return learned;
      }).catch(function() {
        return [];
      });
    }
    return { learnPayloadHosts };
  }

  // src/app/brand-pool/index.js
  var brand_pool_exports = {};
  __export(brand_pool_exports, {
    createBrandPoolStore: () => createBrandPoolStore
  });

  // src/data/brand-pool.js
  var BRAND_POOL_LIMITS = {
    ttlDays: 30,
    // 最近 N 天内声称过的品牌才参与聚类
    maxHosts: 300,
    // 灰名单最多保留的主机数（按最近出现淘汰）
    maxVendorsPerHost: 16,
    // 单个主机最多保留的 vendor 数
    minVendors: 2,
    // 至少 2 个**不同厂商**才判为模板站 / 流量池
    warnScore: 44
    // 旧口径参考值；实际按当前灵敏度的 warn 线抬升（见 content/main.js）
  };
  var BRAND_POOL_DENY_APEXES = [
    "github.io",
    "githubusercontent.com",
    "gitlab.io",
    "gitee.io",
    "bitbucket.io",
    "vercel.app",
    "now.sh",
    "netlify.app",
    "pages.dev",
    "workers.dev",
    "herokuapp.com",
    "appspot.com",
    "web.app",
    "firebaseapp.com",
    "glitch.me",
    "surge.sh",
    "fly.dev",
    "onrender.com",
    "railway.app",
    "replit.dev",
    "repl.co",
    "deno.dev",
    "neocities.org",
    "blogspot.com",
    "blogger.com",
    "wordpress.com",
    "tumblr.com",
    "wixsite.com",
    "wix.com",
    "weebly.com",
    "squarespace.com",
    "medium.com",
    "substack.com",
    "notion.site",
    "telegraph.ph",
    "cloudfront.net",
    "amazonaws.com",
    "azurewebsites.net",
    "azureedge.net",
    "aliyuncs.com",
    "myqcloud.com",
    "qcloud.com",
    "qiniudn.com",
    "bcebos.com",
    "upyun.com",
    "upaiyun.com",
    "cdn77.org",
    "fastly.net",
    "akamaized.net",
    "cloudflare.com",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "bit.ly",
    "bitly.com",
    "t.co",
    "tinyurl.com",
    "goo.gl",
    "rebrand.ly",
    "cutt.ly",
    "t.cn",
    "url.cn",
    "dwz.cn",
    "suo.im",
    "mrw.so",
    "sourl.cn",
    "b23.tv",
    "ddns.net",
    "duckdns.org",
    "no-ip.org",
    "no-ip.com",
    "dynu.net",
    "hopto.org",
    "zapto.org",
    "dyndns.org",
    "freeddns.org",
    "ngrok.io",
    "ngrok-free.app",
    "trycloudflare.com",
    "loca.lt",
    "serveo.net"
  ];
  var BRAND_POOL_INSTALLER_EXT = [
    "exe",
    "msi",
    "msix",
    "apk",
    "dmg",
    "pkg",
    "zip",
    "rar",
    "7z",
    "tar",
    "gz"
  ];
  var BRAND_POOL_DOWNLOAD_TEXT_SRC = "下载|安装包|安装程序|客户端|电脑版|pc版|安装器|download|installer|setup";

  // src/domain/brand-pool/index.js
  var BRAND_POOL_KEY = "sfBrandPool";
  var INSTALLER_RE = new RegExp("\\.(?:" + BRAND_POOL_INSTALLER_EXT.join("|") + ")(?:[?#]|$)", "i");
  var DOWNLOAD_TEXT_RE = new RegExp(BRAND_POOL_DOWNLOAD_TEXT_SRC, "i");
  var IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
  var DAY_MS = 864e5;
  function isPoolScopeHost(host) {
    const h = String(host || "").toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
    if (!h || h.indexOf(".") === -1) return false;
    if (IPV4_RE.test(h) || h.indexOf(":") !== -1) return false;
    for (let i = 0; i < BRAND_POOL_DENY_APEXES.length; i++) {
      const apex = BRAND_POOL_DENY_APEXES[i];
      if (h === apex || h.endsWith("." + apex)) return false;
    }
    return true;
  }
  function observeClaim(map, key, claim, now, limits) {
    const L = limits || BRAND_POOL_LIMITS;
    const empty = { changed: false, pool: false, vendors: [], brands: [] };
    if (!map || typeof map !== "object" || !key || !claim || !claim.vendor || !claim.brand) return empty;
    const t = typeof now === "number" && isFinite(now) ? now : 0;
    const ttlMs = (Number(L.ttlDays) || 30) * DAY_MS;
    const maxVendors = Math.max(1, Number(L.maxVendorsPerHost) || 16);
    let changed = false;
    let rec = map[key];
    if (!rec || typeof rec !== "object") {
      rec = { first: t, last: t, vendors: {} };
      map[key] = rec;
      changed = true;
    }
    if (!rec.vendors || typeof rec.vendors !== "object") {
      rec.vendors = {};
      changed = true;
    }
    Object.keys(rec.vendors).forEach(function(v) {
      const e = rec.vendors[v];
      const last = e && typeof e.last === "number" ? e.last : 0;
      if (!e || t - last > ttlMs) {
        delete rec.vendors[v];
        changed = true;
      }
    });
    const vendor = String(claim.vendor);
    const brand = String(claim.brand);
    const cur = rec.vendors[vendor];
    if (!cur) {
      rec.vendors[vendor] = { brand, first: t, last: t, hits: 1 };
      changed = true;
      const vs = Object.keys(rec.vendors);
      if (vs.length > maxVendors) {
        vs.sort(function(a, b) {
          return (rec.vendors[a].last || 0) - (rec.vendors[b].last || 0);
        });
        while (Object.keys(rec.vendors).length > maxVendors) {
          delete rec.vendors[vs.shift()];
          changed = true;
        }
      }
    } else {
      cur.brand = brand;
      cur.last = t;
      cur.hits = (cur.hits || 1) + 1;
      changed = true;
    }
    if (!rec.first) rec.first = t;
    rec.last = t;
    const active = Object.keys(rec.vendors).sort(function(a, b) {
      return (rec.vendors[b].last || 0) - (rec.vendors[a].last || 0);
    });
    const brands = active.map(function(v) {
      return rec.vendors[v].brand;
    });
    const pool = active.length >= Math.max(2, Number(L.minVendors) || 2);
    changed = pruneBrandPool(map, t, L) || changed;
    return { changed, pool, vendors: active, brands };
  }
  function pruneBrandPool(map, now, limits) {
    if (!map || typeof map !== "object") return false;
    const L = limits || BRAND_POOL_LIMITS;
    const t = typeof now === "number" && isFinite(now) ? now : 0;
    const ttlMs = (Number(L.ttlDays) || 30) * DAY_MS;
    const maxHosts = Math.max(1, Number(L.maxHosts) || 300);
    let changed = false;
    const keys = Object.keys(map);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const rec = map[k];
      if (!rec || typeof rec !== "object") {
        delete map[k];
        changed = true;
        continue;
      }
      const last = typeof rec.last === "number" ? rec.last : 0;
      if (t - last > ttlMs) {
        delete map[k];
        changed = true;
        continue;
      }
      if (rec.vendors && typeof rec.vendors === "object") {
        const vs = Object.keys(rec.vendors);
        for (let j = 0; j < vs.length; j++) {
          const e = rec.vendors[vs[j]];
          const vl = e && typeof e.last === "number" ? e.last : 0;
          if (!e || t - vl > ttlMs) {
            delete rec.vendors[vs[j]];
            changed = true;
          }
        }
      }
    }
    const rest = Object.keys(map);
    if (rest.length > maxHosts) {
      rest.sort(function(a, b) {
        return (map[a].last || 0) - (map[b].last || 0);
      });
      while (Object.keys(map).length > maxHosts) {
        delete map[rest.shift()];
        changed = true;
      }
    }
    return changed;
  }

  // src/app/brand-pool/index.js
  var SNAPSHOT_PATH = "gray/template-sites.json";
  var CLOUD_GRAY_KEY2 = "sfCloudGray";
  function createBrandPoolStore(p) {
    const storage = p.storage;
    const now = p.now || function() {
      return 0;
    };
    const regDomain = p.regDomain;
    const KEY3 = p.key || BRAND_POOL_KEY;
    let map = null;
    let loading = null;
    let snapshot = null;
    let snapshotLoading = null;
    function save() {
      try {
        storage.local.set({ [KEY3]: map || {} });
      } catch (e) {
      }
    }
    function load() {
      if (map) return Promise.resolve(map);
      if (loading) return loading;
      loading = new Promise(function(resolve) {
        try {
          storage.local.get({ [KEY3]: {} }, function(r) {
            map = r && r[KEY3] || {};
            pruneBrandPool(map, now(), BRAND_POOL_LIMITS);
            resolve(map);
          });
        } catch (e) {
          map = {};
          resolve(map);
        }
      });
      return loading;
    }
    function parseSnapshot2(text) {
      let j = null;
      try {
        j = typeof text === "string" ? JSON.parse(text) : text;
      } catch (e) {
        return null;
      }
      if (!j || typeof j !== "object" || !Array.isArray(j.domains)) return null;
      const version = String(j.version || "").slice(0, 32);
      const set = /* @__PURE__ */ new Set();
      for (let i = 0; i < j.domains.length; i++) {
        const d = String(j.domains[i] || "").trim().toLowerCase().replace(/^\.+/, "").replace(/\.+$/, "");
        if (!d || d.indexOf("/") !== -1 || d.indexOf(" ") !== -1) continue;
        set.add(d);
      }
      return { version, set };
    }
    function loadSnapshot() {
      if (snapshot) return Promise.resolve(snapshot);
      if (snapshotLoading) return snapshotLoading;
      if (typeof p.loadSnapshotText !== "function") return Promise.resolve(null);
      let url = "";
      try {
        url = typeof p.getUrl === "function" ? String(p.getUrl(SNAPSHOT_PATH) || "") : "";
      } catch (e) {
        url = "";
      }
      if (!url) return Promise.resolve(null);
      snapshotLoading = Promise.resolve().then(function() {
        return p.loadSnapshotText(url);
      }).then(function(text) {
        return parseSnapshot2(text);
      }, function() {
        return null;
      }).then(function(snap) {
        snapshotLoading = null;
        if (snap) snapshot = snap;
        return snap;
      });
      return snapshotLoading;
    }
    function loadCloudSnapshot() {
      return new Promise(function(resolve) {
        try {
          storage.local.get({ [CLOUD_GRAY_KEY2]: null }, function(r) {
            const raw = r && r[CLOUD_GRAY_KEY2];
            resolve(raw ? parseSnapshot2(raw) : null);
          });
        } catch (e) {
          resolve(null);
        }
      });
    }
    function matchSnapshot(snap, host) {
      if (!snap || !snap.set || !snap.set.size) return { hit: false, version: snap ? snap.version : "" };
      const h = String(host || "").toLowerCase().replace(/:\d+$/, "").replace(/\.+$/, "");
      if (!h) return { hit: false, version: snap.version };
      const hNoWww = h.replace(/^www\./, "");
      const hit = snap.set.has(h) || snap.set.has(hNoWww);
      if (hit) return { hit: true, version: snap.version };
      const parts = hNoWww.split(".");
      for (let i = 1; i < parts.length - 1; i++) {
        if (snap.set.has(parts.slice(i).join("."))) return { hit: true, version: snap.version };
      }
      return { hit: false, version: snap.version };
    }
    function observe(host, claim) {
      const jobs = [load(), loadSnapshot(), loadCloudSnapshot()];
      if (typeof p.getSettings === "function") {
        try {
          jobs.push(Promise.resolve(p.getSettings()));
        } catch (e) {
          jobs.push(Promise.resolve(null));
        }
      } else {
        jobs.push(Promise.resolve(null));
      }
      return Promise.all(jobs).then(function(arr) {
        const m = arr[0];
        const snap = arr[1];
        const cloudSnap = arr[2];
        const settings = arr[3];
        const h = String(host || "").toLowerCase().replace(/:\d+$/, "");
        if (!h) return { ok: false, error: "no_host" };
        const cg = matchSnapshot(cloudSnap, h);
        const bg = matchSnapshot(snap, h);
        const gh = {
          hit: cg.hit || bg.hit,
          version: cg.hit ? cg.version : bg.hit ? bg.version : cg.version || bg.version
        };
        const grayBase = { cloudGray: gh.hit, grayVersion: gh.version || "" };
        const hasClaim = !!(claim && claim.brand && claim.vendor);
        if (!hasClaim) {
          return Object.assign({ ok: true, pool: false, vendors: [], brands: [] }, grayBase);
        }
        if (typeof p.isProtected === "function") {
          let prot = false;
          try {
            prot = !!p.isProtected(h, settings);
          } catch (e) {
            prot = false;
          }
          if (prot) return Object.assign({ ok: false, error: "protected", pool: false, vendors: [], brands: [] }, grayBase);
        }
        if (!isPoolScopeHost(h)) return Object.assign({ ok: false, error: "scope", pool: false, vendors: [], brands: [] }, grayBase);
        const key = regDomain ? String(regDomain(h) || "") : h;
        if (!key) return Object.assign({ ok: false, error: "scope", pool: false, vendors: [], brands: [] }, grayBase);
        const r = observeClaim(m, key, { brand: String(claim.brand), vendor: String(claim.vendor) }, now(), BRAND_POOL_LIMITS);
        if (r.changed) save();
        return Object.assign({ ok: true, key, pool: !!r.pool, vendors: r.vendors || [], brands: r.brands || [] }, grayBase);
      }).catch(function() {
        return { ok: false, error: "exception" };
      });
    }
    function prune() {
      if (!map) return false;
      const changed = pruneBrandPool(map, now(), BRAND_POOL_LIMITS);
      if (changed) save();
      return changed;
    }
    function entries() {
      return load().then(function(m) {
        return Object.keys(m || {}).map(function(k) {
          const rec = m[k] || {};
          return { host: k, first: rec.first, last: rec.last, vendors: Object.keys(rec.vendors || {}) };
        }).sort(function(a, b) {
          return (b.last || 0) - (a.last || 0);
        });
      }).catch(function() {
        return [];
      });
    }
    function remove(key) {
      return load().then(function(m) {
        const k = String(key || "").toLowerCase();
        if (!k || !m[k]) return false;
        delete m[k];
        save();
        return true;
      }).catch(function() {
        return false;
      });
    }
    function clear() {
      return load().then(function() {
        map = {};
        save();
        return true;
      }).catch(function() {
        return false;
      });
    }
    return {
      load,
      save,
      prune,
      observe,
      entries,
      remove,
      clear,
      loadSnapshot
    };
  }

  // src/app/background/behavior-chain/index.js
  var behavior_chain_exports = {};
  __export(behavior_chain_exports, {
    createBehaviorChain: () => createBehaviorChain
  });
  var DEFAULT_TTL_MS = 6e4;
  var DEFAULT_MAX_HOPS = 5;
  var MAX_TABS = 128;
  var MAX_HOST = 80;
  var MAX_DT = 6e4;
  function createBehaviorChain(env) {
    const e = env || {};
    const now = typeof e.now === "function" ? e.now : function() {
      return Date.now();
    };
    const ttl = typeof e.ttlMs === "number" && e.ttlMs > 0 ? e.ttlMs : DEFAULT_TTL_MS;
    const maxHops = typeof e.maxHops === "number" && e.maxHops > 0 ? e.maxHops : DEFAULT_MAX_HOPS;
    const map = /* @__PURE__ */ new Map();
    function prune(tabId, t) {
      const list = map.get(tabId);
      if (!list) return null;
      const kept = [];
      for (let i = 0; i < list.length; i++) {
        const it = list[i];
        if (it && typeof it.at === "number" && t - it.at <= ttl) kept.push(it);
      }
      if (!kept.length) {
        map.delete(tabId);
        return null;
      }
      if (kept.length !== list.length) map.set(tabId, kept);
      return kept;
    }
    function evictOldest(keepTabId) {
      if (map.size <= MAX_TABS) return;
      let oldestKey = null;
      let oldestAt = Infinity;
      map.forEach(function(arr, key) {
        if (key === keepTabId || !arr || !arr.length) return;
        const last = arr[arr.length - 1];
        if (last && last.at < oldestAt) {
          oldestAt = last.at;
          oldestKey = key;
        }
      });
      if (oldestKey !== null) map.delete(oldestKey);
    }
    function push(tabId, host) {
      if (tabId == null || tabId < 0) return;
      const h = String(host || "").toLowerCase().replace(/^www\./, "").slice(0, MAX_HOST);
      if (!h) return;
      const t = now();
      let list = prune(tabId, t) || [];
      if (list.length && list[list.length - 1].host === h) {
        list[list.length - 1].at = t;
        map.set(tabId, list);
        return;
      }
      list.push({ host: h, at: t });
      if (list.length > maxHops) list = list.slice(list.length - maxHops);
      map.set(tabId, list);
      evictOldest(tabId);
    }
    function get(tabId) {
      if (tabId == null || tabId < 0) return [];
      const list = prune(tabId, now());
      if (!list || list.length < 2) return [];
      const base = list[0].at;
      const out = [];
      for (let i = 0; i < list.length; i++) {
        const dt = Math.round(list[i].at - base);
        out.push({ dt: Math.max(0, Math.min(MAX_DT, dt)), host: list[i].host });
      }
      return out;
    }
    function clear(tabId) {
      if (tabId == null) return;
      map.delete(tabId);
    }
    function size() {
      return map.size;
    }
    return { push, get, clear, size };
  }

  // src/platform/idb.js
  function createIdbStore(opts) {
    const o = opts || {};
    const dbName = o.dbName;
    const storeName = o.storeName;
    let dbPromise = null;
    function openDB() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise(function(resolve, reject) {
        try {
          if (typeof indexedDB === "undefined") {
            reject(new Error("当前环境不支持 IndexedDB"));
            return;
          }
          const req = indexedDB.open(dbName, 1);
          req.onupgradeneeded = function() {
            const db = req.result;
            if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
          };
          req.onsuccess = function() {
            resolve(req.result);
          };
          req.onerror = function() {
            dbPromise = null;
            reject(req.error || new Error("打开 IndexedDB 失败"));
          };
          req.onblocked = function() {
            dbPromise = null;
            reject(new Error("IndexedDB 被占用"));
          };
        } catch (e) {
          dbPromise = null;
          reject(e);
        }
      });
      return dbPromise;
    }
    function get(key) {
      return openDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(storeName, "readonly");
          const req = tx.objectStore(storeName).get(key);
          req.onsuccess = function() {
            resolve(req.result || null);
          };
          req.onerror = function() {
            reject(req.error || new Error("读取失败"));
          };
        });
      });
    }
    function put(key, value) {
      return openDB().then(function(db) {
        return new Promise(function(resolve, reject) {
          const tx = db.transaction(storeName, "readwrite");
          tx.objectStore(storeName).put(value, key);
          tx.oncomplete = function() {
            resolve(true);
          };
          tx.onerror = function() {
            reject(tx.error || new Error("写入失败"));
          };
          tx.onabort = function() {
            reject(tx.error || new Error("写入被中止"));
          };
        });
      });
    }
    return { get, put };
  }

  // src/platform/crypto.js
  function b64ToBytes(b64) {
    const s = atob(String(b64 || "").replace(/-/g, "+").replace(/_/g, "/"));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }
  async function decryptCloudEnvelope(env, pass, tag) {
    if (!env || env._enc !== tag) throw new Error("不是加密快照（缺少 " + tag + " 标记）");
    const c = typeof globalThis !== "undefined" && globalThis.crypto || null;
    if (!c || !c.subtle) throw new Error("当前环境不支持 WebCrypto，无法解密快照");
    const enc = new TextEncoder();
    const baseKey = await c.subtle.importKey("raw", enc.encode(String(pass || "")), "PBKDF2", false, ["deriveKey"]);
    const key = await c.subtle.deriveKey(
      { name: "PBKDF2", salt: b64ToBytes(env.salt), iterations: env.iter || 12e4, hash: "SHA-256" },
      baseKey,
      { name: "AES-GCM", length: 256 },
      false,
      ["decrypt"]
    );
    let plain;
    try {
      plain = await c.subtle.decrypt({ name: "AES-GCM", iv: b64ToBytes(env.iv) }, key, b64ToBytes(env.data));
    } catch (e) {
      throw new Error("快照解密失败（口令不匹配或文件被改动），已拒绝写入本地名单");
    }
    return JSON.parse(new TextDecoder().decode(plain));
  }

  // src/app/icp/index.js
  var icp_exports = {};
  __export(icp_exports, {
    createIcpCache: () => createIcpCache,
    createIcpQuery: () => createIcpQuery,
    createIcpRateLimiter: () => createIcpRateLimiter
  });

  // src/app/icp/cache.js
  function createIcpCache(p) {
    const now = p.now;
    const isFresh2 = p.isFresh;
    const evictionKey2 = p.evictionKey;
    const okTtl = p.okTtl;
    const failTtl = p.failTtl;
    const max = p.max;
    const map = /* @__PURE__ */ new Map();
    function get(domain) {
      const e = map.get(domain);
      if (!e) return void 0;
      if (isFresh2(e, now(), okTtl, failTtl)) return e.r;
      return void 0;
    }
    function set(domain, r) {
      map.set(domain, { r, ts: now() });
      const stale = evictionKey2(map.size, map.keys().next().value, max);
      if (stale !== null) map.delete(stale);
    }
    return { get, set };
  }

  // src/app/icp/rate-limit.js
  function createIcpRateLimiter(p) {
    const now = p.now;
    const admit2 = p.admit;
    const win = /* @__PURE__ */ new Map();
    function acquire(name, limit) {
      if (!limit) return true;
      const r = admit2(win.get(name) || [], now(), limit);
      win.set(name, r.stamps);
      return r.ok;
    }
    function reset() {
      win.clear();
    }
    return { acquire, reset };
  }

  // src/app/icp/query.js
  var TOTAL_BUDGET_MS = 1e4;
  var SOURCE_TIMEOUT_MS = 9e3;
  function createIcpQuery(p) {
    const providers = p.providers || [];
    const cache = p.cache;
    const limiter = p.limiter;
    const fetchImpl = p.fetch;
    const setTimeoutImpl = p.setTimeout;
    const clearTimeoutImpl = p.clearTimeout;
    const createAbort = p.createAbort;
    const TOTAL = p.totalBudgetMs || TOTAL_BUDGET_MS;
    const PER_SOURCE = p.sourceTimeoutMs || SOURCE_TIMEOUT_MS;
    function attempt(domain, pv, state) {
      return new Promise(function(resolve) {
        function kick() {
          if (state.winner) return resolve(null);
          if (!limiter.acquire(pv.name, pv.rateLimitPerMin || 0)) return resolve(null);
          const ctrl = createAbort();
          state.ctrls.push(ctrl);
          const timer = setTimeoutImpl(function() {
            try {
              ctrl.abort();
            } catch (e) {
            }
          }, PER_SOURCE);
          fetchImpl(pv.buildUrl(domain, pv), { signal: ctrl.signal, cache: "no-store" }).then(function(resp) {
            return resp.text().then(function(text) {
              return { resp, text };
            });
          }).then(function(o) {
            clearTimeoutImpl(timer);
            if (!o.text) return null;
            let data;
            try {
              data = JSON.parse(o.text);
            } catch (e) {
              return null;
            }
            if (!o.resp.ok) {
              const accepted = (pv.acceptStatus || []).indexOf(o.resp.status) !== -1 && typeof pv.noRecord === "function" && pv.noRecord(data);
              if (!accepted) return null;
              return { queried: true, hasIcp: false, icpNumber: null, unitName: null, service: pv.name };
            }
            const parsed = pv.parse(data);
            if (!parsed) return null;
            return {
              queried: true,
              hasIcp: !!parsed.hasIcp,
              icpNumber: parsed.icpNumber || null,
              unitName: parsed.unitName || null,
              service: pv.name
            };
          }).then(function(res) {
            resolve(res || null);
          }).catch(function() {
            clearTimeoutImpl(timer);
            resolve(null);
          });
        }
        if (pv.hedgeDelay) setTimeoutImpl(kick, pv.hedgeDelay);
        else kick();
      });
    }
    function query(domain) {
      if (!domain) return Promise.resolve({ queried: false, hasIcp: false });
      const cached = cache.get(domain);
      if (cached !== void 0) return Promise.resolve(cached);
      const state = { winner: null, ctrls: [] };
      const tasks = providers.map(function(pv) {
        return attempt(domain, pv, state);
      });
      return new Promise(function(resolve) {
        let left = tasks.length;
        let done = false;
        const budgetTimer = setTimeoutImpl(function() {
          if (done) return;
          done = true;
          resolve(null);
        }, TOTAL);
        tasks.forEach(function(pr) {
          pr.then(function(r) {
            if (done) return;
            if (r) {
              done = true;
              state.winner = r;
              clearTimeoutImpl(budgetTimer);
              resolve(r);
              return;
            }
            if (--left === 0) {
              done = true;
              clearTimeoutImpl(budgetTimer);
              resolve(null);
            }
          });
        });
      }).then(function(result) {
        state.ctrls.forEach(function(c) {
          try {
            c.abort();
          } catch (e) {
          }
        });
        if (result) {
          cache.set(domain, result);
          return result;
        }
        const failed = { queried: false, hasIcp: false };
        cache.set(domain, failed);
        return failed;
      });
    }
    return { query };
  }

  // src/data/icp-providers.js
  var ICP_LICENCE_PREFIXES = ["ICP备", "ICP证"];
  var UAPIS_NO_RECORD_CODE = "NOT_FOUND";
  var UAPIS_NO_RECORD_LICENCE = "查询失败";
  var APIHZ_NO_RECORD_WORDS = ["查询失败", "没有备案"];
  var APIHZ_RATE_LIMIT_WORDS = ["频次", "稍后", "会员"];
  var APIHZ_NO_RECORD_FIELD = "查询失败";

  // src/domain/icp/providers.js
  var NO_RECORD_MESSAGE_RE = /no\s+icp\s+record/i;
  function hasLicence(text) {
    for (let i = 0; i < ICP_LICENCE_PREFIXES.length; i++) {
      if (text.indexOf(ICP_LICENCE_PREFIXES[i]) !== -1) return true;
    }
    return false;
  }
  function hasAnyWord(text, words) {
    for (let i = 0; i < words.length; i++) {
      if (text.indexOf(words[i]) !== -1) return true;
    }
    return false;
  }
  function codeOf(d) {
    if (!d) return "";
    return String(d.code == null ? "" : d.code);
  }
  var ICP_PROVIDERS = [
    {
      name: "uapis",
      rateLimitPerMin: 0,
      // 「无备案」是 HTTP 404（见 uapis 的 parse 注释）：非 2xx 也要读正文，
      // 只有状态码在白名单里 + 正文明确「没有记录」才算已查询且无记录。
      acceptStatus: [404],
      buildUrl: function(d) {
        return "https://uapis.cn/api/v1/network/icp?domain=" + encodeURIComponent(d);
      },
      // 有备案：{"code":200,"serviceLicence":"京ICP备xxxxxxx号","unitName":"..."}
      // 无备案：{"code":200,"serviceLicence":"查询失败"} 或 HTTP 404 + {"code":"NOT_FOUND"}
      // 查不到时它仍可能回 code:200，必须靠「是否含 ICP备/ICP证」区分真实备案号与失败文案，
      // 否则会把无备案的外国站误判成 hasIcp:true，直接放行造成漏检。
      parse: function(d) {
        const lic = d && typeof d.serviceLicence === "string" ? d.serviceLicence.trim() : "";
        const ok = codeOf(d) === "200";
        if (ok && hasLicence(lic)) {
          return { hasIcp: true, icpNumber: lic, unitName: d.unitName && d.unitName !== UAPIS_NO_RECORD_LICENCE ? d.unitName : "" };
        }
        if (ok && lic === UAPIS_NO_RECORD_LICENCE) return { hasIcp: false };
        return null;
      },
      // 非 2xx 时「这条 404 是不是无记录」的判定。参数错误（INVALID_PARAM）、
      // 接口改版返回 HTML、网关 5xx 一律不算 ——「查不到原因」绝不能当成「权威确认无备案」。
      noRecord: function(d) {
        const code = codeOf(d).toUpperCase();
        const msg = String(d && d.message || "");
        return code === UAPIS_NO_RECORD_CODE || NO_RECORD_MESSAGE_RE.test(msg);
      }
    },
    {
      // 公开 demo 凭据，上游可能随时撤销；撤销后本源静默失败并回退首源/页面扫描，不影响判定安全性
      name: "apihz",
      rateLimitPerMin: 10,
      id: "88888888",
      key: "88888888",
      // 对冲延迟：uapis 有备案时 70~200ms 就答完，这 400ms 的推迟让「有备案的正常站」
      // 根本不会向第二个接口披露域名；只有 uapis 迟迟不答（无备案要 8~10s）时才真正发出请求。
      hedgeDelay: 400,
      buildUrl: function(d, c) {
        return "https://cn.apihz.cn/api/wangzhan/icp.php?id=" + encodeURIComponent(c.id) + "&key=" + encodeURIComponent(c.key) + "&domain=" + encodeURIComponent(d);
      },
      // 有备案：{"code":200,"icp":"蜀ICP备xxx号"} / 无备案：{"code":400,"msg":"查询失败或没有备案。"}
      // 这个公开 demo key 经常被限流（HTTP 仍是 200 + code:400 + "调用频次过快…"），
      // 旧实现把所有 code≠200 都当 hasIcp:false，等于把「我刚被限流」当成「权威确认无备案」。
      // 现在只有 msg 明确是「查询失败 / 没有备案」且不含限流词才算无记录。
      parse: function(d) {
        const lic = d && typeof d.icp === "string" ? d.icp.trim() : "";
        const msg = String(d && d.msg || "");
        const code = codeOf(d);
        if (code === "200" && hasLicence(lic)) {
          return { hasIcp: true, icpNumber: lic, unitName: d.unit && d.unit !== APIHZ_NO_RECORD_FIELD ? d.unit : "" };
        }
        if (code === "400" && hasAnyWord(msg, APIHZ_NO_RECORD_WORDS) && !hasAnyWord(msg, APIHZ_RATE_LIMIT_WORDS)) {
          return { hasIcp: false };
        }
        if (code === "200" && lic === APIHZ_NO_RECORD_FIELD && String(d && d.type || "").trim() === APIHZ_NO_RECORD_FIELD) {
          return { hasIcp: false };
        }
        return null;
      }
    }
  ];

  // src/domain/icp/cache-policy.js
  var ICP_TTL_OK = 24 * 60 * 60 * 1e3;
  var ICP_TTL_FAIL = 5 * 60 * 1e3;
  var ICP_CACHE_MAX = 500;
  function isFresh(entry, now, okTtl, failTtl) {
    if (!entry) return false;
    const ok = okTtl == null ? ICP_TTL_OK : okTtl;
    const fail = failTtl == null ? ICP_TTL_FAIL : failTtl;
    const ttl = entry.r && entry.r.queried ? ok : fail;
    return now - entry.ts < ttl;
  }
  function evictionKey(count, firstKey, max) {
    const cap = max == null ? ICP_CACHE_MAX : max;
    if (count <= cap) return null;
    return firstKey === void 0 ? null : firstKey;
  }

  // src/domain/icp/ratelimit.js
  var RATE_WINDOW_MS = 60 * 1e3;
  function admit(stamps, now, limit, windowMs) {
    const win = windowMs == null ? RATE_WINDOW_MS : windowMs;
    const src = stamps || [];
    if (!limit) return { ok: true, stamps: src };
    const recent = [];
    for (let i = 0; i < src.length; i++) {
      if (now - src[i] < win) recent.push(src[i]);
    }
    if (recent.length >= limit) return { ok: false, stamps: recent };
    recent.push(now);
    return { ok: true, stamps: recent };
  }

  // src/app/stats/index.js
  var stats_exports = {};
  __export(stats_exports, {
    createStatsStore: () => createStatsStore
  });

  // src/app/stats/store.js
  function createStatsStore(p) {
    const storage = p.storage;
    const now = p.now;
    const applyDetected2 = p.applyDetected;
    const bumpBlocksPure = p.bumpBlocks;
    const KEY3 = p.key || "stats";
    const DEFAULTS2 = p.defaults || { warnings: 0, blocks: 0, recent: [] };
    function read(cb) {
      storage.local.get({ [KEY3]: DEFAULTS2 }, function(r) {
        cb(r && r[KEY3] || DEFAULTS2);
      });
    }
    function record(data, hostnameFromMsg, sender) {
      const d = data || {};
      const host = String(d.hostname || d.host || hostnameFromMsg || "").toLowerCase();
      const tabId = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;
      read(function(prev) {
        const next = applyDetected2(prev, {
          host,
          level: d.level || "safe",
          score: d.score,
          tabId,
          now: now()
        });
        storage.local.set({ [KEY3]: next });
      });
    }
    function bumpBlocks2() {
      read(function(prev) {
        storage.local.set({ [KEY3]: bumpBlocksPure(prev) });
      });
    }
    function ensure() {
      storage.local.get({ [KEY3]: DEFAULTS2 }, function(r) {
        if (!r[KEY3]) storage.local.set({ [KEY3]: DEFAULTS2 });
      });
    }
    return { record, bumpBlocks: bumpBlocks2, ensure };
  }

  // src/domain/stats/record.js
  var DEDUPE_MS = 15e3;
  var UPGRADE_DEDUPE_MS = 6e4;
  var LEVEL_RANK = { safe: 0, unknown: 0, official: 0, warn: 1, danger: 2 };
  var RECENT_MAX = 30;
  var SUSPICIOUS_MAX = 50;
  var BLOCKED_TAB_TTL = 24 * 60 * 60 * 1e3;
  function normalize2(prev) {
    const s = Object.assign({}, prev || {});
    s.warnings = typeof s.warnings === "number" ? s.warnings : 0;
    s.blocks = typeof s.blocks === "number" ? s.blocks : 0;
    s.recent = Array.isArray(s.recent) ? s.recent.slice() : [];
    s.suspicious = Array.isArray(s.suspicious) ? s.suspicious.slice() : [];
    s.blockedTabs = s.blockedTabs && typeof s.blockedTabs === "object" ? Object.assign({}, s.blockedTabs) : {};
    return s;
  }
  function sameTabIndex(list, tabId, now) {
    if (tabId == null) return -1;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i] && list[i].tabId === tabId && now - list[i].time < DEDUPE_MS) return i;
    }
    return -1;
  }
  function upgradeIndex(list, host, tabId, newRank, now) {
    if (tabId == null || !host) return -1;
    const h = String(host).toLowerCase();
    for (let i = list.length - 1; i >= 0; i--) {
      const x = list[i];
      if (!x || x.tabId !== tabId) continue;
      if (String(x.hostname || "").toLowerCase() !== h) continue;
      if (now - x.time >= UPGRADE_DEDUPE_MS) continue;
      if ((LEVEL_RANK[x.level] || 0) < newRank) return i;
    }
    return -1;
  }
  function entryOf(host, score, level, now, tabId) {
    return {
      hostname: host,
      score: typeof score === "number" ? score : null,
      level,
      time: now,
      tabId: tabId != null ? tabId : void 0
    };
  }
  function applyDetected(prev, input) {
    const s = normalize2(prev);
    const level = input.level || "safe";
    const tabId = input.tabId == null ? null : input.tabId;
    const now = input.now;
    const host = input.host;
    const idx = sameTabIndex(s.recent, tabId, now);
    const entry = entryOf(host, input.score, level, now, tabId);
    const upIdx = idx < 0 ? upgradeIndex(s.recent, host, tabId, LEVEL_RANK[level] || 0, now) : -1;
    if (idx >= 0) s.recent[idx] = entry;
    else if (upIdx >= 0) {
      s.recent.splice(upIdx, 1);
      s.recent.unshift(entry);
    } else s.recent.unshift(entry);
    s.recent = s.recent.slice(0, RECENT_MAX);
    if (level === "danger") {
      const blockedTabs = s.blockedTabs;
      for (const k in blockedTabs) {
        if (now - (blockedTabs[k] || 0) > BLOCKED_TAB_TTL) delete blockedTabs[k];
      }
      if (tabId != null) {
        if (!blockedTabs[tabId]) {
          s.warnings += 1;
          blockedTabs[tabId] = now;
        }
      } else if (idx < 0) {
        s.warnings += 1;
      }
      if (host && s.suspicious.length) {
        s.suspicious = s.suspicious.filter(function(x) {
          return (x.hostname || "").toLowerCase() !== host;
        });
      }
    } else if (level === "warn") {
      const sIdx = sameTabIndex(s.suspicious, tabId, now);
      const sEntry = entryOf(host, input.score, "warn", now, tabId);
      if (sIdx >= 0) s.suspicious[sIdx] = sEntry;
      else s.suspicious.unshift(sEntry);
      s.suspicious = s.suspicious.slice(0, SUSPICIOUS_MAX);
    }
    return s;
  }
  function bumpBlocks(prev) {
    const s = Object.assign({}, prev || {});
    s.blocks = (s.blocks || 0) + 1;
    return s;
  }

  // src/app/tabreturn/index.js
  var tabreturn_exports = {};
  __export(tabreturn_exports, {
    createCloseReturn: () => createCloseReturn,
    createReturnTabsStore: () => createReturnTabsStore
  });

  // src/domain/tabreturn/map.js
  var MAX_RETURN_ENTRIES = 20;
  function shouldRemember(newTabId, srcTabId) {
    return typeof newTabId === "number" && typeof srcTabId === "number" && newTabId !== srcTabId;
  }
  function overflowKeys(keys, max) {
    const cap = typeof max === "number" && max >= 0 ? max : MAX_RETURN_ENTRIES;
    const excess = (keys ? keys.length : 0) - cap;
    return excess > 0 ? keys.slice(0, excess) : [];
  }
  function sourceOf(map, tabId) {
    if (!map) return null;
    const v = map[String(tabId)];
    return typeof v === "number" ? v : null;
  }

  // src/app/tabreturn/store.js
  var KEY2 = "sfReturnTabs";
  function createReturnTabsStore(p) {
    const o = p || {};
    const storage = o.storage || null;
    const runtime = o.runtime || null;
    let map = /* @__PURE__ */ Object.create(null);
    function persist() {
      try {
        if (!storage) return;
        const payload = {};
        payload[KEY2] = map;
        storage.set(payload, function() {
          if (runtime) void runtime.lastError;
        });
      } catch (e) {
      }
    }
    function remember(newTabId, srcTabId) {
      if (!shouldRemember(newTabId, srcTabId)) return;
      try {
        map[String(newTabId)] = srcTabId;
        overflowKeys(Object.keys(map)).forEach(function(k) {
          delete map[k];
        });
        persist();
      } catch (e) {
      }
    }
    function forget(tabId) {
      try {
        if (map[String(tabId)] === void 0) return;
        delete map[String(tabId)];
        persist();
      } catch (e) {
      }
    }
    function read(cb) {
      const useMemory = function() {
        try {
          cb(map);
        } catch (e) {
        }
      };
      try {
        if (storage) {
          const q = {};
          q[KEY2] = {};
          storage.get(q, function(r) {
            if (runtime) void runtime.lastError;
            const m = r && r[KEY2];
            if (m && typeof m === "object") map = m;
            useMemory();
          });
          return;
        }
      } catch (e) {
      }
      useMemory();
    }
    function snapshot() {
      return Object.assign(/* @__PURE__ */ Object.create(null), map);
    }
    return { remember, forget, read, snapshot };
  }

  // src/app/tabreturn/close-return.js
  function createCloseReturn(p) {
    const store = p.store;
    const tabs = p.tabs;
    const windows = p.windows || null;
    function run(curTabId, cb) {
      const respond = function(res) {
        try {
          cb(res);
        } catch (e) {
        }
      };
      const closeSelf = function() {
        try {
          tabs.remove(curTabId, function() {
          });
        } catch (e) {
        }
      };
      if (typeof curTabId !== "number") {
        respond({ ok: false, returned: false, reason: "no-tab" });
        return;
      }
      store.read(function(map) {
        const src = sourceOf(map, curTabId);
        if (src === null) {
          store.forget(curTabId);
          respond({ ok: true, returned: false, reason: "no-origin" });
          closeSelf();
          return;
        }
        tabs.get(src, function(err, t) {
          if (err || !t) {
            store.forget(curTabId);
            respond({ ok: true, returned: false, reason: "origin-gone" });
            closeSelf();
            return;
          }
          tabs.activate(src, function() {
            try {
              if (windows && typeof t.windowId === "number") windows.focus(t.windowId, function() {
              });
            } catch (e) {
            }
            store.forget(curTabId);
            respond({ ok: true, returned: true });
            closeSelf();
          });
        });
      });
    }
    return { run };
  }

  // src/app/tabstate/index.js
  var tabstate_exports = {};
  __export(tabstate_exports, {
    createTabStateStore: () => createTabStateStore
  });

  // src/app/tabstate/store.js
  function createTabStateStore(p) {
    const storage = p.storage;
    const normalizeState2 = p.normalizeState;
    const DEFAULTS2 = { dangerTabs: {}, releasedHosts: {} };
    let released = null;
    function load() {
      return new Promise(function(resolve) {
        try {
          storage.get(DEFAULTS2, function(s) {
            resolve(normalizeState2(s));
          });
        } catch (e) {
          resolve(normalizeState2(null));
        }
      });
    }
    function save(state) {
      const s = normalizeState2(state);
      try {
        storage.set({ dangerTabs: s.dangerTabs, releasedHosts: s.releasedHosts });
      } catch (e) {
      }
    }
    function noteReleased(host) {
      const h = String(host || "").toLowerCase();
      if (!h) return;
      if (!released) released = {};
      released[h] = true;
    }
    function releasedHost(host) {
      if (!released) return false;
      const h = String(host || "").toLowerCase();
      return !!(h && released[h]);
    }
    function refresh() {
      return load().then(function(s) {
        released = Object.assign({}, s.releasedHosts || {});
        return s;
      });
    }
    return { load, save, noteReleased, releasedHost, refresh };
  }

  // src/domain/tabstate/shape.js
  function normalizeState(raw) {
    const s = raw || {};
    return {
      dangerTabs: s.dangerTabs && typeof s.dangerTabs === "object" ? s.dangerTabs : {},
      releasedHosts: s.releasedHosts && typeof s.releasedHosts === "object" ? s.releasedHosts : {}
    };
  }
  function isTainted(state, tabId) {
    const s = state || {};
    const t = s.dangerTabs && s.dangerTabs[tabId];
    return !!(t && !t.released && t.chained);
  }

  // src/domain/tabstate/mutate.js
  var EMPTY = function() {
    return { dangerTabs: {}, releasedHosts: {} };
  };
  function clone(state) {
    const s = state || EMPTY();
    return {
      dangerTabs: Object.assign({}, s.dangerTabs || {}),
      releasedHosts: Object.assign({}, s.releasedHosts || {})
    };
  }
  function setDanger(state, input) {
    const s = clone(state);
    const prev = s.dangerTabs[input.tabId];
    s.dangerTabs[input.tabId] = {
      hostname: String(input.hostname || "").toLowerCase(),
      released: false,
      chained: !!(prev && prev.chained)
    };
    return { state: s, changed: true };
  }
  function markTainted(state, input) {
    if (input.tabId == null || input.tabId < 0) return { state, changed: false };
    const s = clone(state);
    const prev = s.dangerTabs[input.tabId];
    if (prev && prev.released) return { state, changed: false };
    const host = String(input.host || "").toLowerCase() || prev && prev.hostname || "";
    s.dangerTabs[input.tabId] = { hostname: host, released: false, chained: true };
    return { state: s, changed: true };
  }
  function release(state, input) {
    const s = clone(state);
    if (input.tabId != null && s.dangerTabs[input.tabId]) {
      s.dangerTabs[input.tabId] = Object.assign({}, s.dangerTabs[input.tabId], { released: true });
    }
    const host = String(input.host || "").toLowerCase();
    if (host) s.releasedHosts[host] = true;
    return { state: s, changed: true };
  }
  function clearChain(state, tabId) {
    const s = clone(state);
    const t = s.dangerTabs[tabId];
    if (!t || !t.chained || t.released) return { state, changed: false };
    delete s.dangerTabs[tabId];
    return { state: s, changed: true };
  }
  function dropTab(state, tabId) {
    const s = clone(state);
    if (!s.dangerTabs[tabId]) return { state, changed: false };
    delete s.dangerTabs[tabId];
    return { state: s, changed: true };
  }
  function chainTo(state, input) {
    const s = clone(state);
    const tab = s.dangerTabs[input.tabId];
    const prevWasDanger = !!(tab && !tab.released && tab.hostname && tab.hostname === input.prevHost);
    if (!(prevWasDanger && input.host && input.host !== input.prevHost)) {
      return { state, changed: false };
    }
    s.dangerTabs[input.tabId] = { hostname: input.host, released: false, chained: true };
    return { state: s, changed: true };
  }
  function dropIfHostChanged(state, input) {
    const s = clone(state);
    const t = s.dangerTabs[input.tabId];
    if (!t) return { state, changed: false };
    const tabHost = String(t.hostname || "").toLowerCase();
    if (!(tabHost && input.host && tabHost !== input.host)) return { state, changed: false };
    delete s.dangerTabs[input.tabId];
    return { state: s, changed: true };
  }

  // src/domain/tabstate/source.js
  function sourceHostOf(item, state, hostOf2) {
    const s = state || {};
    const dt = s.dangerTabs || {};
    const it = item || {};
    if (it.tabId && it.tabId >= 0 && dt[it.tabId] && !dt[it.tabId].released) {
      return { host: dt[it.tabId].hostname, tabIds: [it.tabId] };
    }
    const src = it.initiator || it.referrer || "";
    let h = "";
    try {
      h = hostOf2(src) || "";
    } catch (e) {
      h = "";
    }
    if (!h) return { host: "", tabIds: [] };
    if (s.releasedHosts && s.releasedHosts[h]) return { host: "", tabIds: [] };
    const tabIds = [];
    for (const id in dt) {
      if (dt[id] && !dt[id].released && dt[id].hostname === h) tabIds.push(Number(id));
    }
    if (tabIds.length) return { host: h, tabIds };
    return { host: "", tabIds: [] };
  }

  // src/app/rdap/index.js
  var rdap_exports = {};
  __export(rdap_exports, {
    createAgeCache: () => createAgeCache,
    createDomainAgeQuery: () => createDomainAgeQuery
  });

  // src/app/rdap/cache.js
  function createAgeCache(p) {
    const now = p.now;
    const TTL = p.ttl || 6 * 60 * 60 * 1e3;
    const MAX2 = p.max || 500;
    const map = /* @__PURE__ */ new Map();
    function get(domain) {
      const e = map.get(domain);
      if (e && now() - e.ts < TTL) return { days: e.days, reason: e.reason || "" };
      return void 0;
    }
    function set(domain, days, reason) {
      map.set(domain, { days, reason: reason || "", ts: now() });
      if (map.size > MAX2) {
        const first = map.keys().next().value;
        if (first !== void 0) map.delete(first);
      }
    }
    return { get, set };
  }

  // src/app/rdap/query.js
  var RDAP_BASE = "https://rdap.org/domain/";
  var TIMEOUT_MS3 = 4e3;
  function createDomainAgeQuery(p) {
    const cache = p.cache;
    const fetchImpl = p.fetch;
    const setTimeoutImpl = p.setTimeout;
    const clearTimeoutImpl = p.clearTimeout;
    const createAbort = p.createAbort;
    const now = p.now;
    const daysFromRdap2 = p.daysFromRdap;
    const base = p.base || RDAP_BASE;
    const TIMEOUT = p.timeoutMs || TIMEOUT_MS3;
    function lookup(domain) {
      if (!domain) return Promise.resolve({ days: null, reason: "invalid" });
      const cached = cache.get(domain);
      if (cached !== void 0) {
        if (cached && typeof cached === "object") {
          return Promise.resolve({ days: cached.days, reason: cached.reason || "" });
        }
        return Promise.resolve({ days: cached, reason: "" });
      }
      let days = null;
      let reason = "";
      let timer = null;
      let timedOut = false;
      try {
        const ctrl = createAbort();
        timer = setTimeoutImpl(function() {
          timedOut = true;
          try {
            ctrl.abort();
          } catch (e) {
          }
        }, TIMEOUT);
        return fetchImpl(base + encodeURIComponent(domain), {
          redirect: "follow",
          signal: ctrl.signal,
          cache: "no-store"
        }).then(function(resp) {
          clearTimeoutImpl(timer);
          if (!resp.ok) {
            reason = resp.status === 404 ? "no_record" : "unavailable";
            return null;
          }
          return resp.json().catch(function() {
            reason = "bad_response";
            return null;
          });
        }).then(function(json) {
          if (reason) return null;
          if (!json || typeof json !== "object") {
            reason = "bad_response";
            return null;
          }
          const d = daysFromRdap2(json, now());
          if (typeof d === "number" && isFinite(d)) {
            days = d;
            reason = "";
            return d;
          }
          reason = "no_registration";
          return null;
        }).catch(function() {
          days = null;
          reason = timedOut ? "timeout" : "network";
          return null;
        }).then(function() {
          cache.set(domain, days, reason);
          return { days, reason };
        });
      } catch (e) {
        cache.set(domain, null, "error");
        return Promise.resolve({ days: null, reason: "error" });
      }
    }
    function query(domain) {
      return lookup(domain).then(function(r) {
        return r.days;
      });
    }
    function queryDetailed(domain) {
      return lookup(domain).then(function(r) {
        return { days: r.days, reason: r.reason };
      });
    }
    return { query, queryDetailed };
  }

  // src/domain/rdap/days.js
  var MS_PER_DAY = 864e5;
  function registrationDate(events) {
    const list = events || [];
    for (let i = 0; i < list.length; i++) {
      const ev = list[i];
      if (ev && ev.eventAction === "registration" && ev.eventDate) return ev.eventDate;
    }
    return null;
  }
  function ageInDays(iso, now) {
    if (!iso) return null;
    const t = new Date(iso).getTime();
    if (isNaN(t)) return null;
    const ms = now - t;
    return ms < 0 ? 0 : Math.floor(ms / MS_PER_DAY);
  }
  function daysFromRdap(json, now) {
    const j = json || {};
    return ageInDays(registrationDate(j.events), now);
  }

  // src/app/settings/index.js
  var settings_exports = {};
  __export(settings_exports, {
    createSettingsStore: () => createSettingsStore
  });

  // src/app/settings/store.js
  function createSettingsStore(p) {
    const sync = p.sync;
    const defaults = p.defaults;
    const mergeSettings2 = p.mergeSettings;
    const applyLists2 = p.applyLists;
    const readLists = p.readLists;
    let cache = null;
    function get() {
      if (cache) return Promise.resolve(cache);
      return new Promise(function(resolve) {
        sync.get(defaults, function(s) {
          const merged = mergeSettings2(defaults, s);
          const finish = function(lists) {
            cache = lists ? applyLists2(merged, lists) : merged;
            resolve(cache);
          };
          try {
            if (readLists && readLists(finish)) return;
          } catch (e) {
          }
          finish(null);
        });
      });
    }
    function peek() {
      return cache;
    }
    function invalidate() {
      cache = null;
    }
    function ensureDefaults() {
      sync.get(defaults, function(s) {
        sync.set(Object.assign({}, defaults, s || {}));
      });
    }
    return { get, peek, invalidate, ensureDefaults };
  }

  // src/data/settings-defaults.js
  var DEFAULTS = {
    enabledGlobal: true,
    showWarning: true,
    autoBlockDownloads: true,
    notify: true,
    // ★ 2026-12-26：搜索结果页 L1 已知风险结果折叠（默认开；关闭后只显示徽章、不折叠）
    serpFoldRisky: true,
    // ★ 2026-12-29：自动上报（候选页本地聚合 + 每天最多一次批量发送）。默认关闭（opt-in）：
    //   没有 UI 开关之前不会启用；开启后也只发 sf-rp-1 的 1/2 态字段（0 态隐私字段永不上传）。
    // ★ 2026-12-31：自动上报时是否附带完整页面地址（含查询串）与完整主机名。
    //   v4.30.16 起默认开启（父开关 autoReport.enabled 仍默认关闭；父开关打开后子开关默认勾选）：
    //   开启时批次附带 reviewUrl（完整 URL + 查询串）与 siteHost（完整主机名）；
    //   关闭后只带明文注册域 siteDomain 与每批轮换盐的主机哈希 siteHostHash。
    autoReport: { enabled: false },
    autoReportFullUrl: true,
    autoReportHost: true,
    // ★ 2026-12-30：危险页「网络级硬拦截」（declarativeNetRequest 动态规则）开关。默认关闭（opt-in）；
    //   开启后只对已判危（danger）主机阻断其发起的下载型请求（导航/框架/XHR/other 等），请求不发出。
    netBlockDownloads: false,
    // ★ 2026-11-23：增强版「自动下载拦截」——没有用户手势却自己开始的下载，永久拦截（不限分析期）。
    //   默认开启；只在「高危文件类型 + 无近期手势 + 非可信/官方/白名单主机」时才拦，避免误伤。
    autoDownloadGuard: true,
    // ★ 2026-11-23：拦截/询问下载时是否附一行「IDM/迅雷 可能已接管」的静态提示（内容脚本读取）。
    dlManagerNotice: true,
    // ★ 2026-11-23：运行时取链探测（解析器跟随）。已判危页面上，后台只读 fetch 跟随（2026-12-23 起不再开后台标签页）
    //   重跑该页自己的同源跳转端点，看载荷最终落在哪个域名。这是唯一会主动开标签页的行为，
    //   因此给一个显式开关（默认开，内容脚本与后台各判一次）。
    resolverFollow: true,
    // ★ 2026-12-23：自动学习的下载黑名单——低置信「页面嗅探」条目是否直接硬拦。
    //   默认 false：sniff 条目只参与评分，不硬拦（真实被拦/解析确认/多次独立命中的条目仍硬拦）；
    //   true：恢复旧行为，所有学习条目一律硬拦。
    dlLearnHardBlock: false,
    // 敏感度：设置页已无对应控件（2026-11-11），恒为 'medium'；引擎侧依赖此值给阈值与组合升级分档
    sensitivity: "medium",
    aiPersona: "balanced",
    // AI 助手性格档：'balanced' 均衡 | 'efficient' 高效 | 'gentle' 温柔 | 'pro' 严谨 | 'humorous' 幽默
    remindMode: "normal",
    // 扩展整体报毒识别/提醒偏好：'normal' 正常（危险告警 + 适度主动提示）| 'quiet' 安静（仅危险告警，不弹软提示/主动建议）
    // ICP 备案权威核验总开关：关闭后完全不向第三方备案接口发起任何请求，
    // 备案判定退回「仅扫描页面文本」的旧行为（判定更保守，但零外部请求）。
    icpApiVerify: true,
    enabled: {
      knownIoc: true,
      vmDetection: true,
      domainImpersonation: true,
      execDownload: true,
      cloudDiskDist: true,
      obfuscatedJs: true,
      fakeOfficial: true,
      socialEngineering: true,
      domainStructure: true,
      redirectIframe: true
    },
    allowlist: [],
    customKeywords: [],
    customBadDomains: [],
    // ★ 2026-11-23：用户自定义「黑名单例外」（可推翻自定义黑名单，不能推翻云端/内置黑名单）
    exceptionDomains: [],
    // 威胁情报 API（可选）：默认关闭；启用后扩展用用户自有 Key 实时查询当前域名在第三方情报库的判定。
    // 框架化设计：providers 下可动态增加更多情报源；VT / GSB 两个需 Key 的源均以密文存储。
    threatIntel: {
      enabled: false,
      providers: {
        // 两个 Key 都只以 AES-GCM 密文落盘（crypto-helper 加解密），明文仅在后台 SW 内短暂存在。
        // 兼容：旧版明文 VT Key 由 handler 直接使用，设置页打开时自动迁移为密文。
        virustotal: { enabled: false, apiKey: "" },
        googlesafebrowsing: { enabled: false, apiKey: "" },
        // 银狐防护云端名单（FoxAPI）：合作者维护的云端官网/信任名单。
        // 与其它情报源不同，它**不渲染横幅**，只作为本地评分的一个补充判据（见 content.js）。
        // Key 同样以 AES-GCM 密文落盘，且仅在后台 SW 内解密使用。
        foxapi: { enabled: false, apiKey: "" }
      }
    },
    // 2026-12-24：合作者官网名单的本地快照（随扩展分发）——与威胁情报 API / FoxAPI 独立：
    //   默认开启；不联网、不显示横幅；只作为本地评分佐证（三闸见 domain/intel/partner-list.js）。
    //   FoxAPI 未配 Key / 关闭 / 失败时，只要本项开启就由后台回退到本地快照；两者都不依赖对方开关。
    partnerSnapshot: { enabled: true },
    // 社区维护的本地黑名单总开关（默认关闭）：关闭时三个名单既不加载、不自动更新，也不参与比对。
    // 开启后各名单再按自己的 enabled 开关决定是否参与。后续新增名单沿用同一结构即可。
    communityLists: { enabled: false },
    // OpenPhish 本地钓鱼黑名单：免费 feed.txt（无需 API Key），默认每天自动更新一次，
    // 名单保存在 chrome.storage.local；访问网站时与本地静态名单（域名集合）比对，命中即渲染横幅。
    openphish: { enabled: false, lastUpdated: 0 },
    // PhishDestroy 本地钓鱼黑名单：与 OpenPhish 并列的第二个静态名单源（约 14 万条裸域名），
    // 同样是「每日自动更新 + 手动更新 → 落盘 storage.local → 启动即载入内存常驻」。
    phishdestroy: { enabled: false, lastUpdated: 0 },
    // HaGeZi's Threat Intelligence Feeds（TIF）：AdBlock 语法，量级最大，机制同上但改用布隆位图
    hagezi: { enabled: false, lastUpdated: 0, variant: "full" },
    // 2026-11-11 新增：两份「社区 AdBlock 风险名单」，结构同 TIF（布隆位图 + IndexedDB），
    // 但从 AdBlock 语法里**只提取整站域名规则** ||host^，IP / 路径 / 正则 / 例外 / TLD 规则全部丢弃。
    // badware = uBlock Origin - Badware risks；dsam = Dandelion Sprout's Anti-Malware List
    badware: { enabled: false, lastUpdated: 0 },
    dsam: { enabled: false, lastUpdated: 0 }
  };

  // src/domain/settings/merge.js
  function mergeSettings(defaults, stored) {
    return Object.assign({}, defaults, stored || {});
  }
  function applyLists(settings, lists) {
    const src = lists || {};
    const out = Object.assign({}, settings || {});
    const keys = Object.keys(src);
    for (let i = 0; i < keys.length; i++) out[keys[i]] = src[keys[i]];
    return out;
  }

  // src/domain/settings/invalidate.js
  var LOCAL_SETTING_KEYS = ["allowlist", "customBadDomains", "exceptionDomains"];
  function shouldInvalidate(area, changes) {
    if (area === "sync") return true;
    if (area !== "local" || !changes) return false;
    for (let i = 0; i < LOCAL_SETTING_KEYS.length; i++) {
      if (changes[LOCAL_SETTING_KEYS[i]]) return true;
    }
    return false;
  }

  // src/app/handlers/index.js
  var handlers_exports = {};
  __export(handlers_exports, {
    createAutoReportHandler: () => createAutoReportHandler,
    createAutoUpdateHandler: () => createAutoUpdateHandler,
    createCommunityHandler: () => createCommunityHandler,
    createDlBlacklistHandler: () => createDlBlacklistHandler,
    createDownloadHandler: () => createDownloadHandler,
    createIntelHandler: () => createIntelHandler,
    createNotifyHandler: () => createNotifyHandler,
    createRescueHandler: () => createRescueHandler,
    createTabsHandler: () => createTabsHandler,
    createVerdictHandler: () => createVerdictHandler
  });

  // src/app/handlers/dl-blacklist.js
  function createDlBlacklistHandler(p) {
    const store = p.store;
    return function handleDlBlacklistMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-dl-blacklist") {
        store.domains().then(function(domains) {
          try {
            sendResponse({ domains: domains || [] });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ domains: [] });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-dl-bl-list") {
        store.entries().then(function(items) {
          try {
            sendResponse({ items: items || [] });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ items: [] });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-dl-bl-remove") {
        store.remove(String(msg.domain || "").toLowerCase()).then(function() {
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-dl-bl-clear") {
        store.clear().then(function() {
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      return;
    };
  }

  // src/app/handlers/notify.js
  function createNotifyHandler(p) {
    const danger = p.danger;
    return function handleNotifyMsg(msg) {
      if (!msg) return;
      if (msg.type === "sf-notify") {
        danger({ title: msg.title, message: msg.message });
      }
    };
  }

  // src/app/handlers/rescue.js
  function createRescueHandler(p) {
    const handleFetchRescue = p.handleFetchRescue;
    return function handleRescueMsg(msg, sender, sendResponse) {
      if (!msg) return;
      if (msg.type === "SF_FETCH_RESCUE") {
        handleFetchRescue(msg).then(function(res) {
          try {
            sendResponse(res);
          } catch (e) {
          }
        }).catch(function(err) {
          try {
            sendResponse({ ok: false, error: err && err.message || "fetch_failed" });
          } catch (e2) {
          }
        });
        return true;
      }
    };
  }

  // src/app/handlers/tabs.js
  function createTabsHandler(p) {
    return function handleTabsMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "SF_OPEN_TAB") {
        try {
          const u = String(msg.url || "");
          const selfBase = p.selfBase();
          const okUrl = /^https?:[/][/]/i.test(u) || u.indexOf(selfBase) === 0;
          if (!okUrl) {
            try {
              sendResponse({ ok: false, error: "bad_url" });
            } catch (e) {
            }
            return true;
          }
          const srcTabId = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;
          const createOpts = { url: u, active: msg.active !== false };
          if (srcTabId !== null) createOpts.openerTabId = srcTabId;
          const onCreated = function(tab, err) {
            if (!err && tab && typeof tab.id === "number" && srcTabId !== null) {
              p.rememberReturnTab(tab.id, srcTabId);
            }
            try {
              sendResponse({ ok: !err, tabId: tab && tab.id, error: err ? err.message : "" });
            } catch (e) {
            }
          };
          p.openTab(createOpts, function(tab, err) {
            if (err && createOpts.openerTabId !== void 0) {
              p.openTab({ url: u, active: msg.active !== false }, onCreated);
              return;
            }
            onCreated(tab, err);
          });
        } catch (e) {
          try {
            sendResponse({ ok: false, error: e && e.message || "open_failed" });
          } catch (e2) {
          }
        }
        return true;
      }
      if (msg.type === "SF_CLOSE_RETURN") {
        try {
          const cur = sender && sender.tab && typeof sender.tab.id === "number" ? sender.tab.id : null;
          if (cur === null) {
            try {
              sendResponse({ ok: false, returned: false, reason: "no-sender-tab" });
            } catch (e) {
            }
            return true;
          }
          p.closeAndReturn(cur, function(res) {
            try {
              sendResponse(res);
            } catch (e) {
            }
          });
        } catch (e) {
          try {
            sendResponse({ ok: false, returned: false, error: e && e.message || "close_failed" });
          } catch (e2) {
          }
        }
        return true;
      }
      if (msg.type === "SF_OPEN_OPTIONS_SECTION") {
        try {
          const sec = msg.section || "general";
          p.openTab({ url: p.optionsBase() + "#sec=" + encodeURIComponent(sec), active: true });
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        } catch (e) {
          try {
            sendResponse({ ok: false });
          } catch (e2) {
          }
        }
        return true;
      }
      if (msg.type === "sf-leave") {
        if (sender.tab && sender.tab.id != null) {
          const tid = sender.tab.id;
          p.removeTab(tid, function(err) {
            if (err) {
              try {
                p.updateTab(tid, { url: "chrome://newtab/" });
              } catch (e) {
              }
            }
          });
        }
        return;
      }
      return;
    };
  }

  // src/app/handlers/verdict.js
  function createVerdictHandler(p) {
    return function handleVerdictMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      const tabId = sender && sender.tab ? sender.tab.id : null;
      if (msg.type === "sf-detected") {
        p.recordDetected(msg.data, msg.hostname, sender);
        if (msg.data && msg.data.level === "danger" && msg.hostname && typeof p.noteDangerHost === "function") {
          try {
            p.noteDangerHost(String(msg.hostname).toLowerCase());
          } catch (e) {
          }
        }
        if (msg.data && msg.data.level === "danger" && tabId != null) {
          p.loadState().then(function(state) {
            const r = p.setDanger(state, {
              tabId,
              hostname: String(msg.hostname || msg.data && msg.data.hostname || "").toLowerCase()
            });
            p.saveState(r.state);
          });
        }
        return;
      }
      if (msg.type === "sf-verdict") {
        if (tabId != null) {
          p.setLastVerdict(tabId, String(msg && msg.level || "safe"));
          p.resolveAnalysis(tabId, msg.level);
        }
        if (msg && msg.level === "danger" && msg.hostname && typeof p.noteDangerHost === "function") {
          try {
            p.noteDangerHost(String(msg.hostname).toLowerCase());
          } catch (e) {
          }
        }
        return;
      }
      if (msg.type === "sf-check-chain") {
        p.loadState().then(function(state) {
          return new Promise(function(res) {
            setTimeout(res, 40);
          }).then(function() {
            const resp = { chained: p.isTainted(state, tabId) };
            try {
              if (typeof p.navChain === "function") {
                const chain = p.navChain(tabId);
                if (Array.isArray(chain) && chain.length >= 2) resp.chain = chain;
              }
            } catch (e) {
            }
            sendResponse(resp);
          });
        });
        return true;
      }
      if (msg.type === "sf-clear-chain") {
        if (tabId != null) {
          p.loadState().then(function(state) {
            const r = p.clearChain(state, tabId);
            if (r.changed) p.saveState(r.state);
          });
        }
        return;
      }
      if (msg.type === "sf-release") {
        const host = (msg.hostname || "").toLowerCase();
        p.loadState().then(function(state) {
          const r = p.release(state, { tabId, host });
          p.saveState(r.state);
          if (host) p.noteReleased(host);
          if (host && typeof p.releaseHost === "function") {
            try {
              p.releaseHost(host);
            } catch (e) {
            }
          }
          if (tabId != null && r.state.dangerTabs[tabId]) {
            const hh = (r.state.dangerTabs[tabId].hostname || "").toLowerCase();
            if (hh) p.noteReleased(hh);
            if (hh && typeof p.releaseHost === "function") {
              try {
                p.releaseHost(hh);
              } catch (e) {
              }
            }
          }
        });
        return;
      }
      if (msg.type === "sf-brand-pool") {
        if (p.brandPool && typeof p.brandPool.observe === "function") {
          p.brandPool.observe(msg.hostname, { brand: String(msg.brand || ""), vendor: String(msg.vendor || "") }).then(function(r) {
            try {
              sendResponse(r || { ok: false });
            } catch (e) {
            }
          }).catch(function() {
            try {
              sendResponse({ ok: false });
            } catch (e) {
            }
          });
        } else {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        }
        return true;
      }
      return;
    };
  }

  // src/app/handlers/download.js
  function createDownloadHandler(p) {
    return function handleDownloadMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-gesture") {
        p.noteGesture(
          msg && msg.strength === "strong" ? "strong" : "weak",
          {
            url: msg && msg.url || "",
            host: msg && msg.host || "",
            file: msg && msg.file || "",
            origin: msg && msg.origin || p.originOf(sender.tab && sender.tab.url),
            dl: !!(msg && msg.dl)
          },
          sender.tab && sender.tab.id != null ? sender.tab.id : -1
        );
        try {
          sendResponse({ ok: true });
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-exe-deny") {
        const tid = sender.tab ? sender.tab.id : null;
        if (tid != null) {
          try {
            const pd = p.getPending(tid);
            try {
              if (pd && pd.id != null && p.hold) p.hold.disarm(pd.id);
            } catch (e0) {
            }
            if (pd && pd.id != null) p.cancelAndErase(pd.id);
          } catch (e) {
          }
          try {
            p.clearPending(tid);
          } catch (e) {
          }
          p.authPersist();
        }
        try {
          sendResponse({ ok: true });
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-exe-timeout") {
        const tid = sender.tab ? sender.tab.id : null;
        let r = { ok: false, reason: "no_pending" };
        if (tid != null) {
          try {
            const pd = p.getPending(tid);
            if (pd && pd.id != null) {
              try {
                if (p.hold) p.hold.disarm(pd.id);
              } catch (e0) {
              }
              try {
                p.clearPending(tid);
              } catch (e1) {
              }
              r = p.expireHeld(pd, tid) || { ok: true };
            }
          } catch (e) {
            r = { ok: false, reason: "error" };
          }
        }
        try {
          sendResponse(r);
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-allow-download") {
        const url = msg && msg.url ? String(msg.url).trim() : "";
        let pendingId = null;
        try {
          const p0 = sender.tab && sender.tab.id != null ? p.getPending(sender.tab.id) : null;
          if (p0 && p0.id != null) pendingId = p0.id;
        } catch (e) {
        }
        if (pendingId == null && msg && msg.dlId != null) {
          pendingId = typeof msg.dlId === "number" ? msg.dlId : null;
        }
        try {
          if (pendingId != null && p.hold) p.hold.disarm(pendingId);
        } catch (e0) {
        }
        if (msg && msg.grantPage && sender.tab && sender.tab.id != null) {
          p.authGrant(sender.tab.id, (msg.origin || "").toLowerCase() || p.originOf(sender.tab.url));
          try {
            const pd = p.getPending(sender.tab.id);
            const sk = pd ? pd.siteKey || "" : p.siteKeyOfHost(p.parseHost(sender.tab.url));
            if (sk) p.siteMark(sk);
          } catch (e) {
          }
          try {
            p.clearPending(sender.tab.id);
          } catch (e) {
          }
          p.authPersist();
        }
        const finishAllow = function(resumed) {
          if (url) {
            p.addAllowed(url, sender.tab ? sender.tab.id : null);
            if (!resumed && (!msg.fromPage || msg.forceBgDownload) && p.canDownload()) {
              p.downloadUrl(url, function(err) {
                if (err) {
                  try {
                    if (sender.tab && sender.tab.id != null) p.tabMsg(sender.tab.id, { type: "sf-download-allow-failed", url });
                  } catch (e2) {
                  }
                }
              });
            }
          }
          if (msg && msg.fromPage) {
            const tid = sender.tab ? sender.tab.id : null;
            if (tid != null) p.allowTabTemp(tid, msg && msg.tempMs ? msg.tempMs : 6e3);
          }
          if (!url) {
            const tid = sender.tab ? sender.tab.id : null;
            if (tid != null) p.allowTabTemp(tid, msg && msg.tempMs ? msg.tempMs : 8e3);
          }
          try {
            sendResponse({ ok: true, url, resumed: !!resumed });
          } catch (e) {
          }
        };
        p.resumeDownload(pendingId, function(ok) {
          if (ok) {
            finishAllow(true);
            return;
          }
          if (!url) {
            finishAllow(false);
            return;
          }
          try {
            p.searchByUrl(url, function(items) {
              const live = (items || []).some(function(x) {
                return x && x.state === "in_progress";
              });
              finishAllow(live);
            });
          } catch (e) {
            finishAllow(false);
          }
        });
        return true;
      }
      if (msg.type === "sf-record-blocked-download") {
        try {
          const info = { filename: "", from: msg.host || "" };
          if (msg.pageUrl) info.fromPage = msg.pageUrl;
          p.dlLearn((msg.url || "").trim(), info);
        } catch (e) {
        }
        try {
          p.bumpBlocks();
        } catch (e) {
        }
        return;
      }
      if (msg.type === "sf-learn-payload") {
        const tabId = sender.tab ? sender.tab.id : null;
        p.learnPayloadHosts(msg).then(function(learned) {
          try {
            if (learned && learned.length && tabId != null) {
              p.tabMsg(tabId, { type: "sf-payload-learned", hosts: learned });
            }
          } catch (e) {
          }
          try {
            sendResponse({ ok: true, learned: learned || [] });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-archive-probe") {
        const url = msg && typeof msg.url === "string" ? msg.url : "";
        Promise.resolve().then(function() {
          return typeof p.probeArchiveRange === "function" ? p.probeArchiveRange(url) : { ok: false, reason: "unavailable" };
        }).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ ok: false, reason: "probe_failed" });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-probe-resolver") {
        let r = { ok: false, reason: "error" };
        try {
          r = p.followResolver(msg.url || "", sender.tab ? sender.tab.id : null);
        } catch (e) {
        }
        try {
          sendResponse(r);
        } catch (e) {
        }
        return;
      }
      return;
    };
  }

  // src/app/handlers/intel.js
  function createIntelHandler(p) {
    return function handleIntelMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-icp-verify") {
        if (!msg.hostname) {
          try {
            sendResponse({ queried: false, hasIcp: false });
          } catch (e) {
          }
          return true;
        }
        const dom = p.regDomain(p.stripWww((msg.hostname || "").toLowerCase()));
        p.getSettings().then(function(settings) {
          if (settings.icpApiVerify === false) return { queried: false, hasIcp: false };
          return p.queryIcp(dom);
        }).then(function(r) {
          try {
            sendResponse(r || { queried: false, hasIcp: false });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ queried: false, hasIcp: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-domain-age") {
        const dom = p.regDomain(p.stripWww((msg.hostname || "").toLowerCase()));
        let ageP;
        try {
          ageP = Promise.resolve(p.queryDomainAge(dom));
        } catch (e) {
          ageP = Promise.reject(e);
        }
        ageP.then(function(r) {
          let days = null;
          let reason = "";
          if (typeof r === "number") {
            days = r;
          } else if (r && typeof r === "object") {
            if (typeof r.days === "number") days = r.days;
            if (typeof r.reason === "string") reason = r.reason;
          }
          try {
            sendResponse({ days, reason });
          } catch (e) {
          }
        }).catch(function() {
          try {
            sendResponse({ days: null, reason: "error" });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-intel-query") {
        (async function() {
          try {
            const host = (msg.hostname || "").toLowerCase();
            const cached = p.resultCache.get(host);
            if (cached) {
              try {
                sendResponse({ enabled: true, results: cached.r, errors: cached.e || [] });
              } catch (e) {
              }
              return;
            }
            const settings = await p.getSettings();
            const ti = settings.threatIntel || { enabled: false, providers: {} };
            if (!ti.enabled || !host) {
              try {
                sendResponse({ enabled: !!ti.enabled, results: [] });
              } catch (e) {
              }
              return;
            }
            const providersCfg = ti.providers || {};
            const results = [];
            const errors = [];
            for (const prov of p.providers) {
              const cfg = providersCfg[prov.id];
              if (!cfg || !cfg.enabled) continue;
              let key = cfg.apiKey || "";
              if (prov.encryptsKey && key) {
                if (p.looksEncrypted && p.looksEncrypted(key)) {
                  try {
                    key = await p.decryptKey(key);
                  } catch (e) {
                    key = "";
                  }
                }
                if (!key) {
                  errors.push({ id: prov.id, name: prov.name, status: null, reason: "decrypt", detail: "API Key 密文无法解密（可能曾手动改动或被篡改），请到「规则与名单」重新填写。" });
                  continue;
                }
              }
              try {
                const r = await prov.query(host, key, msg.url || "");
                if (r && r.malicious) {
                  results.push({ id: prov.id, name: prov.name, hasScore: !!prov.hasScore, soft: !!r.soft, score: r.score, scoreMax: r.scoreMax, detail: r.detail, src: r.src, vtLevel: r.vtLevel || "", verdictText: r.verdictText || "", engines: Array.isArray(r.engines) ? r.engines : [], stale: !!r.stale, facts: Array.isArray(r.facts) ? r.facts : [], order: prov.order || 0 });
                } else if (r && r.error) {
                  errors.push({ id: prov.id, name: prov.name, status: r.status || null, reason: r.reason || "unknown", detail: r.detail || "" });
                }
              } catch (e) {
              }
            }
            results.sort(function(a, b) {
              return (a.order || 0) - (b.order || 0);
            });
            p.resultCache.put(host, results, errors);
            try {
              sendResponse({ enabled: true, results, errors });
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ enabled: false, results: [] });
            } catch (e2) {
            }
          }
        })();
        return true;
      }
      if (msg.type === "sf-foxapi-lookup") {
        (async function() {
          try {
            const r = await p.foxApiLookup(msg.hostname || "");
            try {
              sendResponse(r);
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ ok: false, reason: "error" });
            } catch (_) {
            }
          }
        })();
        return true;
      }
      if (msg.type === "sf-partner-update") {
        if (typeof p.invalidateSettings === "function") p.invalidateSettings();
        if (typeof p.firePartnerUpdate !== "function") {
          try {
            sendResponse({ started: false, error: "unavailable" });
          } catch (e) {
          }
          return true;
        }
        p.firePartnerUpdate();
        try {
          sendResponse({ started: true });
        } catch (e) {
        }
        return true;
      }
      return;
    };
  }

  // src/app/handlers/community.js
  function createCommunityHandler(p) {
    return function handleCommunityMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      function startUpdate(sourceId) {
        p.invalidateSettings();
        p.fireManual(sourceId);
        try {
          sendResponse({ started: true });
        } catch (e) {
        }
        return true;
      }
      function checkNamed(sourceId) {
        (async function() {
          try {
            if (!await p.listsOn()) {
              try {
                sendResponse({ listed: false, count: 0, updated: 0, disabled: true });
              } catch (_) {
              }
              return;
            }
            const src = p.getSource(sourceId);
            await src.load();
            const listed = src.hit((msg.hostname || "").toLowerCase());
            const st = await src.stat();
            try {
              sendResponse({ listed, count: st.count, updated: st.updated });
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ listed: false, count: 0, updated: 0 });
            } catch (_) {
            }
          }
        })();
        return true;
      }
      if (msg.type === "sf-openphish-update") {
        startUpdate("openphish");
        return true;
      }
      if (msg.type === "sf-openphish-check") {
        checkNamed("openphish");
        return true;
      }
      if (msg.type === "sf-phishdestroy-update") {
        startUpdate("phishdestroy");
        return true;
      }
      if (msg.type === "sf-phishdestroy-check") {
        checkNamed("phishdestroy");
        return true;
      }
      if (msg.type === "sf-hagezi-update") {
        startUpdate("hagezi");
        return true;
      }
      if (msg.type === "sf-hagezi-check") {
        checkNamed("hagezi");
        return true;
      }
      if (msg.type === "sf-adlist-update") {
        const id = String(msg.id || "");
        const adlSrc = p.getSource(id);
        if (!adlSrc || adlSrc.kind !== "adblock") {
          try {
            sendResponse({ started: false, error: "未知名单" });
          } catch (e) {
          }
          return true;
        }
        return startUpdate(id);
      }
      if (msg.type === "sf-adlist-check") {
        const id = String(msg.id || "");
        const src = p.getSource(id);
        if (!src || src.kind !== "adblock") {
          (async function() {
            try {
              sendResponse({ listed: false, count: 0, updated: 0, disabled: true });
            } catch (_) {
            }
          })();
          return true;
        }
        (async function() {
          try {
            if (!await p.listsOn()) {
              try {
                sendResponse({ listed: false, count: 0, updated: 0, disabled: true });
              } catch (_) {
              }
              return;
            }
            await src.load();
            const listed = src.hit((msg.hostname || "").toLowerCase());
            const st = await src.stat();
            try {
              sendResponse({ listed, count: st.count, updated: st.updated });
            } catch (e) {
            }
          } catch (e) {
            try {
              sendResponse({ listed: false, count: 0, updated: 0 });
            } catch (_) {
            }
          }
        })();
        return true;
      }
      return;
    };
  }

  // src/app/handlers/auto-update.js
  function createAutoUpdateHandler(p) {
    return function handleAutoUpdateMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "SF_AUTO_CHECK_NOW") {
        p.checkUpdate(true).then(function(r) {
          try {
            sendResponse(r);
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "SF_AUTO_CHECK_IF_DUE") {
        p.checkUpdate(false).then(function(r) {
          try {
            sendResponse(r || { ok: true });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "SF_AUTO_CLOUD_NOW") {
        p.cloudSync(true).then(function(r) {
          try {
            sendResponse(r);
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "SF_UPDATE_NOTIFY") {
        const tag = p.normTag(msg.latest || "");
        if (tag) {
          p.record(tag, msg.current || "");
          try {
            sendResponse({ ok: true });
          } catch (e) {
          }
        } else {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        }
        return true;
      }
      return;
    };
  }

  // src/app/handlers/auto-report.js
  function createAutoReportHandler(p) {
    return function handleAutoReportMsg(msg, sender, sendResponse) {
      if (!msg || !msg.type) return;
      if (msg.type === "sf-auto-record") {
        Promise.resolve(p.record(msg.record)).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-auto-stats") {
        Promise.resolve(p.stats()).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-auto-run") {
        Promise.resolve(p.run()).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      if (msg.type === "sf-auto-clear") {
        Promise.resolve(p.clear()).then(function(r) {
          try {
            sendResponse(r || { ok: false });
          } catch (e) {
          }
        }, function() {
          try {
            sendResponse({ ok: false });
          } catch (e) {
          }
        });
        return true;
      }
      return;
    };
  }

  // src/app/auto-report/index.js
  var auto_report_exports = {};
  __export(auto_report_exports, {
    AUTO_REPORT_STORE_KEY: () => AUTO_REPORT_STORE_KEY,
    createAutoReportService: () => createAutoReportService
  });

  // src/domain/auto-report/index.js
  var STORE_SCHEMA = "sf-ar-store-1";
  var BATCH_SCHEMA = "sf-auto-batch-1";
  var POLICY_VERSION = "sf-rp-1";
  var LIMITS = {
    MAX_HOSTS: 300,
    MAX_DIGESTS_PER_HOST: 5,
    RECORD_TTL_MS: 14 * 24 * 3600 * 1e3,
    RECEIPT_TTL_MS: 7 * 24 * 3600 * 1e3,
    MAX_LANDINGS: 5,
    MAX_BRANDS: 8,
    MAX_VENDORS: 8,
    MAX_TARGET_HOSTS: 8,
    MAX_BATCH_ITEMS: 30,
    MAX_ITEMS_PER_DOMAIN: 8,
    // 2026-12-31：单注册域每批最多 8 条（去重限频，防单域刷高置信度）
    MAX_BATCH_BYTES: 256 * 1024,
    FLUSH_ITEMS: 80,
    FLUSH_MIN_GAP_MS: 3600 * 1e3,
    DAILY_MS: 24 * 3600 * 1e3,
    JITTER_MS: 3 * 3600 * 1e3,
    RETRY_BACKOFF_MS: [3600 * 1e3, 6 * 3600 * 1e3, 24 * 3600 * 1e3]
  };
  var LEVEL_RANK2 = { safe: 0, warn: 1, danger: 2 };
  var LEVELS = { safe: 1, warn: 1, danger: 1 };
  function levelRank(level) {
    const r = LEVEL_RANK2[String(level || "")];
    return typeof r === "number" ? r : 0;
  }
  function _isFiniteNum(n) {
    return typeof n === "number" && isFinite(n);
  }
  function _cleanLevel(v) {
    const s = String(v || "");
    return LEVELS[s] ? s : "safe";
  }
  function _cleanScore(v) {
    const n = Number(v);
    if (!isFinite(n) || n < 0) return 0;
    return Math.min(9999, Math.floor(n));
  }
  function _uniqStrings(arr, max, maxLen) {
    const out = [];
    const src = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < src.length && out.length < max; i++) {
      const s = String(src[i] == null ? "" : src[i]).trim();
      if (!s) continue;
      const v = s.slice(0, maxLen);
      if (out.indexOf(v) === -1) out.push(v);
    }
    return out;
  }
  function _cleanHost(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase().replace(/\.+$/, "");
    if (h.indexOf("://") !== -1) {
      try {
        h = new URL(h).hostname.toLowerCase();
      } catch (e) {
        return "";
      }
    }
    h = h.split("/")[0].split("?")[0].split("#")[0].split(":")[0];
    h = h.replace(/^www\./, "");
    if (!h || h.length > 120) return "";
    const labels = h.split(".");
    if (labels.length < 2) return "";
    for (let i = 0; i < labels.length; i++) {
      if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(labels[i])) return "";
    }
    return h;
  }
  function _cleanDomain(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase().replace(/\.+$/, "");
    if (h.indexOf("://") !== -1) {
      try {
        h = new URL(h).hostname.toLowerCase();
      } catch (e) {
        return "";
      }
    }
    h = h.split("/")[0].split("?")[0].split("#")[0].split(":")[0].replace(/^www\./, "");
    if (!h || h.length > 120) return "";
    if (h.split(".").length < 2 || !/^[a-z0-9.-]+$/.test(h) || h.indexOf("..") !== -1) return "";
    return h;
  }
  function _cleanReviewUrl(raw) {
    const s = String(raw == null ? "" : raw).trim();
    if (!s || s.length > 1024) return "";
    if (!/^https?:\/\//i.test(s)) return "";
    try {
      const u = new URL(s);
      if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    } catch (e) {
      return "";
    }
    return s;
  }
  function _cleanLanding(raw) {
    let s = String(raw == null ? "" : raw).trim();
    if (!s) return "/";
    if (/^https?:\/\//i.test(s)) {
      try {
        s = new URL(s).pathname || "/";
      } catch (e) {
        s = "/";
      }
    }
    s = s.split("#")[0].split("?")[0];
    if (s.charAt(0) !== "/") s = "/" + s;
    if (!/^\/[A-Za-z0-9._~!$&'()*+,;=:@%/-]*$/.test(s)) {
      s = s.replace(/[^A-Za-z0-9._~\-/]/g, "-");
    }
    return s.slice(0, 120) || "/";
  }
  function _saltedHostHash(salt, host) {
    const s = String(salt == null ? "" : salt) + "|" + String(host == null ? "" : host);
    let a = 2166136261 >>> 0;
    let b = 2654435769 >>> 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a ^= c;
      a = Math.imul(a, 16777619) >>> 0;
      b ^= c + i * 31 & 65535;
      b = Math.imul(b, 2246822507) >>> 0;
    }
    function hex8(n) {
      let x = (n >>> 0).toString(16);
      while (x.length < 8) x = "0" + x;
      return x;
    }
    return hex8(a) + hex8(b);
  }
  function _cleanHostPlain(raw) {
    const s = String(raw == null ? "" : raw).trim().toLowerCase().replace(/\.+$/, "");
    if (!s || s.length > 120 || !/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(s) || s.indexOf("..") !== -1) return "";
    return s;
  }
  function _clone(v) {
    if (Array.isArray(v)) {
      const a = [];
      for (let i = 0; i < v.length; i++) a.push(_clone(v[i]));
      return a;
    }
    if (v && typeof v === "object") {
      const o = {};
      const ks = Object.keys(v);
      for (let i = 0; i < ks.length; i++) o[ks[i]] = _clone(v[ks[i]]);
      return o;
    }
    return v;
  }
  function emptyStore() {
    return { schema: STORE_SCHEMA, hosts: {}, receipts: {}, lastAttempt: 0, lastOk: 0, nextRunAt: 0, attempts: 0 };
  }
  function normalizeStore(raw) {
    if (!raw || typeof raw !== "object" || raw.schema !== STORE_SCHEMA) return emptyStore();
    const hosts = raw.hosts && typeof raw.hosts === "object" && !Array.isArray(raw.hosts) ? raw.hosts : {};
    const receipts = raw.receipts && typeof raw.receipts === "object" && !Array.isArray(raw.receipts) ? raw.receipts : {};
    return {
      schema: STORE_SCHEMA,
      hosts,
      receipts,
      lastAttempt: _isFiniteNum(raw.lastAttempt) ? raw.lastAttempt : 0,
      lastOk: _isFiniteNum(raw.lastOk) ? raw.lastOk : 0,
      nextRunAt: _isFiniteNum(raw.nextRunAt) ? raw.nextRunAt : 0,
      attempts: _isFiniteNum(raw.attempts) ? Math.max(0, Math.min(3, Math.floor(raw.attempts))) : 0
    };
  }
  function sanitizeObservation(raw) {
    if (!raw || typeof raw !== "object") return null;
    const host = _cleanHost(raw.host);
    if (!host) return null;
    const report = raw.report;
    if (!report || typeof report !== "object" || Array.isArray(report)) return null;
    if (String(report.schema || "") !== "sf-auto-1") return null;
    const fp = report.fingerprint && typeof report.fingerprint === "object" ? report.fingerprint : null;
    const digest = fp ? String(fp.digest || "") : "";
    if (!/^[0-9a-f]{16}$/.test(digest)) return null;
    let rep;
    try {
      rep = JSON.parse(JSON.stringify(report));
    } catch (e) {
      return null;
    }
    return {
      host,
      domain: _cleanDomain(raw.domain),
      reviewUrl: _cleanReviewUrl(raw.reviewUrl),
      landing: _cleanLanding(raw.landing),
      brands: _uniqStrings(raw.brands, LIMITS.MAX_BRANDS, 64),
      vendors: _uniqStrings(raw.vendors, LIMITS.MAX_VENDORS, 64),
      targetHosts: _uniqStrings(raw.targetHosts, LIMITS.MAX_TARGET_HOSTS, 120).map(function(h) {
        return h.toLowerCase();
      }),
      report: rep,
      digest,
      level: _cleanLevel(report.level),
      score: _cleanScore(report.score),
      reportType: String(report.reportType || "template").slice(0, 32)
    };
  }
  function _trimHostDigests(rec) {
    const dg = rec.digests || {};
    const keys = Object.keys(dg);
    if (keys.length <= LIMITS.MAX_DIGESTS_PER_HOST) return;
    keys.sort(function(a, b) {
      const da = dg[a] || {}, db = dg[b] || {};
      return levelRank(db.level) - levelRank(da.level) || (db.score || 0) - (da.score || 0) || (db.lastSeen || 0) - (da.lastSeen || 0) || (a < b ? -1 : a > b ? 1 : 0);
    });
    for (let i = LIMITS.MAX_DIGESTS_PER_HOST; i < keys.length; i++) delete dg[keys[i]];
  }
  function _trimHosts(store) {
    const hosts = store.hosts || {};
    const keys = Object.keys(hosts);
    if (keys.length <= LIMITS.MAX_HOSTS) return;
    keys.sort(function(a, b) {
      const ra = hosts[a] || {}, rb = hosts[b] || {};
      return levelRank(rb.bestLevel) - levelRank(ra.bestLevel) || (rb.bestScore || 0) - (ra.bestScore || 0) || (rb.lastSeen || 0) - (ra.lastSeen || 0) || (a < b ? -1 : a > b ? 1 : 0);
    });
    for (let i = LIMITS.MAX_HOSTS; i < keys.length; i++) delete hosts[keys[i]];
  }
  function pruneStore(store, now) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const hosts = s.hosts || {};
    Object.keys(hosts).forEach(function(h) {
      const rec = hosts[h];
      if (!rec || typeof rec !== "object" || !_isFiniteNum(rec.lastSeen) || t - rec.lastSeen > LIMITS.RECORD_TTL_MS) {
        delete hosts[h];
        return;
      }
      const dg = rec.digests || {};
      Object.keys(dg).forEach(function(d) {
        const x = dg[d];
        if (!x || typeof x !== "object" || !_isFiniteNum(x.lastSeen) || t - x.lastSeen > LIMITS.RECORD_TTL_MS) delete dg[d];
      });
      rec.digests = dg;
    });
    const recs = s.receipts || {};
    Object.keys(recs).forEach(function(k) {
      const r = recs[k];
      if (!r || typeof r !== "object" || !_isFiniteNum(r.at) || t - r.at > LIMITS.RECEIPT_TTL_MS) delete recs[k];
    });
    Object.keys(hosts).forEach(function(h) {
      _trimHostDigests(hosts[h]);
    });
    _trimHosts(s);
    return s;
  }
  function mergeObservation(store, raw, now) {
    const s = store || emptyStore();
    if (!_isFiniteNum(now)) return { ok: false, error: "bad-time" };
    const obs = sanitizeObservation(raw);
    if (!obs) return { ok: false, error: "invalid-observation" };
    if (!s.hosts || typeof s.hosts !== "object") s.hosts = {};
    if (!s.receipts || typeof s.receipts !== "object") s.receipts = {};
    let hrec = s.hosts[obs.host];
    if (!hrec || typeof hrec !== "object") {
      hrec = {
        host: obs.host,
        domain: obs.domain || "",
        firstSeen: now,
        lastSeen: now,
        hits: 0,
        bestLevel: "safe",
        bestScore: 0,
        landings: [],
        brands: [],
        vendors: [],
        targetHosts: [],
        digests: {}
      };
      s.hosts[obs.host] = hrec;
    }
    if (obs.domain) hrec.domain = obs.domain;
    hrec.firstSeen = _isFiniteNum(hrec.firstSeen) ? Math.min(hrec.firstSeen, now) : now;
    hrec.lastSeen = now;
    hrec.hits = (_isFiniteNum(hrec.hits) ? hrec.hits : 0) + 1;
    if (levelRank(obs.level) > levelRank(hrec.bestLevel)) hrec.bestLevel = obs.level;
    if (obs.score > hrec.bestScore) hrec.bestScore = obs.score;
    hrec.landings = _uniqStrings((Array.isArray(hrec.landings) ? hrec.landings : []).concat([obs.landing]), LIMITS.MAX_LANDINGS, 120);
    hrec.brands = _uniqStrings((Array.isArray(hrec.brands) ? hrec.brands : []).concat(obs.brands), LIMITS.MAX_BRANDS, 64);
    hrec.vendors = _uniqStrings((Array.isArray(hrec.vendors) ? hrec.vendors : []).concat(obs.vendors), LIMITS.MAX_VENDORS, 64);
    hrec.targetHosts = _uniqStrings((Array.isArray(hrec.targetHosts) ? hrec.targetHosts : []).concat(obs.targetHosts), LIMITS.MAX_TARGET_HOSTS, 120);
    if (!hrec.digests || typeof hrec.digests !== "object") hrec.digests = {};
    const prev = hrec.digests[obs.digest];
    const added = !prev;
    if (prev && typeof prev === "object") {
      prev.lastSeen = now;
      prev.hits = (_isFiniteNum(prev.hits) ? prev.hits : 0) + 1;
      if (levelRank(obs.level) > levelRank(prev.level)) prev.level = obs.level;
      if (obs.score > (prev.score || 0)) prev.score = obs.score;
      prev.report = _clone(obs.report);
      prev.reportType = obs.reportType;
      if (obs.reviewUrl) prev.reviewUrl = obs.reviewUrl;
    } else {
      hrec.digests[obs.digest] = {
        digest: obs.digest,
        report: _clone(obs.report),
        reviewUrl: obs.reviewUrl || "",
        firstSeen: now,
        lastSeen: now,
        hits: 1,
        level: obs.level,
        score: obs.score,
        reportType: obs.reportType,
        sentAt: 0
      };
    }
    pruneStore(s, now);
    return { ok: true, host: obs.host, digest: obs.digest, added };
  }
  function _receiptPending(rec, receipt, now) {
    if (!receipt || typeof receipt !== "object") return true;
    if (!_isFiniteNum(receipt.at) || now - receipt.at >= LIMITS.RECEIPT_TTL_MS) return true;
    if (levelRank(rec.level) > levelRank(receipt.level)) return true;
    if (String(rec.reportType || "") !== String(receipt.reportType || "")) return true;
    return false;
  }
  function pendingEntries(store, now) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const out = [];
    const hosts = s.hosts || {};
    Object.keys(hosts).forEach(function(h) {
      const rec = hosts[h];
      if (!rec || !rec.digests) return;
      Object.keys(rec.digests).forEach(function(d) {
        const dg = rec.digests[d];
        if (!dg || !dg.report) return;
        if (!_receiptPending(dg, (s.receipts || {})[d], t)) return;
        out.push({ host: h, digest: d, rec: dg });
      });
    });
    out.sort(function(a, b) {
      return levelRank(b.rec.level) - levelRank(a.rec.level) || (b.rec.score || 0) - (a.rec.score || 0) || (b.rec.lastSeen || 0) - (a.rec.lastSeen || 0) || (a.digest < b.digest ? -1 : a.digest > b.digest ? 1 : 0) || (a.host < b.host ? -1 : a.host > b.host ? 1 : 0);
    });
    return out;
  }
  function selectBatch(store, now, opts) {
    const o = opts || {};
    const maxItems = NumericCap(o.maxItems, LIMITS.MAX_BATCH_ITEMS);
    const maxBytes = NumericCap(o.maxBytes, LIMITS.MAX_BATCH_BYTES);
    const entries = pendingEntries(store, now);
    const groups = /* @__PURE__ */ Object.create(null);
    const order = [];
    for (let i = 0; i < entries.length; i++) {
      const e = entries[i];
      if (!groups[e.digest]) {
        groups[e.digest] = [];
        order.push(e.digest);
      }
      groups[e.digest].push(e);
    }
    const items = [];
    const perDomain = /* @__PURE__ */ Object.create(null);
    const maxPerDomain = Math.max(1, Math.floor(Number(o.maxPerDomain) || LIMITS.MAX_ITEMS_PER_DOMAIN));
    let bytes = 0;
    let skipped = 0;
    for (let i = 0; i < order.length; i++) {
      if (items.length >= maxItems) {
        skipped++;
        continue;
      }
      const g = groups[order[i]];
      const top = g[0];
      const item = _clone(top.rec.report);
      item.dupCount = g.length;
      const hrec = store && store.hosts && store.hosts[top.host] || {};
      const siteDomain = hrec.domain || top.host;
      if (siteDomain) {
        const _dn = String(siteDomain).slice(0, 120);
        if ((perDomain[_dn] || 0) >= maxPerDomain) {
          skipped++;
          continue;
        }
        item.siteDomain = _dn;
      }
      item.siteHostHash = _saltedHostHash(o.hostSalt || "", top.host);
      if (o.includeHost === true) {
        const sh = _cleanHostPlain(top.host);
        if (sh) item.siteHost = sh;
      }
      if (o.includeUrl === true && top.rec.reviewUrl) item.reviewUrl = String(top.rec.reviewUrl).slice(0, 1024);
      let sz = 0;
      try {
        sz = JSON.stringify(item).length;
      } catch (e) {
        sz = maxBytes + 1;
      }
      if (items.length > 0 && bytes + sz > maxBytes) {
        skipped++;
        continue;
      }
      if (sz > maxBytes) {
        skipped++;
        continue;
      }
      items.push(item);
      if (item.siteDomain) perDomain[item.siteDomain] = (perDomain[item.siteDomain] || 0) + 1;
      bytes += sz;
    }
    return { items, grouped: order.length, skipped };
  }
  function NumericCap(v, dflt) {
    const n = Number(v);
    if (!isFinite(n) || n <= 0) return dflt;
    return Math.floor(n);
  }
  function buildBatchEnvelope(items, meta) {
    const m = meta || {};
    return {
      schema: BATCH_SCHEMA,
      policyVersion: POLICY_VERSION,
      extVersion: String(m.extVersion || "").slice(0, 40),
      day: String(m.day || ""),
      batchNonce: String(m.batchNonce || "").slice(0, 64),
      itemCount: Array.isArray(items) ? items.length : 0,
      items: Array.isArray(items) ? items : []
    };
  }
  function shouldRun(store, now, enabled, opts) {
    if (!enabled) return false;
    const t = _isFiniteNum(now) ? now : 0;
    const s = store || emptyStore();
    const pending = pendingEntries(s, t).length;
    if (!pending) return false;
    const lastAttempt = _isFiniteNum(s.lastAttempt) ? s.lastAttempt : 0;
    const gapOk = lastAttempt > 0 && t - lastAttempt >= LIMITS.FLUSH_MIN_GAP_MS;
    if (pending >= LIMITS.FLUSH_ITEMS && (lastAttempt === 0 || gapOk)) return true;
    const next = _isFiniteNum(s.nextRunAt) ? s.nextRunAt : 0;
    return t >= next;
  }
  function nextDailyRunAt(now, rand) {
    const r = _isFiniteNum(rand) ? Math.max(0, Math.min(0.999999, rand)) : 0;
    return now + LIMITS.DAILY_MS + Math.floor(r * LIMITS.JITTER_MS);
  }
  function markAttempt(store, now, result) {
    const s = store || emptyStore();
    const r = result || {};
    const t = _isFiniteNum(now) ? now : 0;
    if (!s.receipts || typeof s.receipts !== "object") s.receipts = {};
    s.lastAttempt = t;
    if (r.ok) {
      const items = Array.isArray(r.items) ? r.items : [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i] || {};
        const fp = item.fingerprint && typeof item.fingerprint === "object" ? item.fingerprint : {};
        const digest = String(fp.digest || "");
        if (!/^[0-9a-f]{16}$/.test(digest)) continue;
        const level = _cleanLevel(item.level);
        s.receipts[digest] = { at: t, level, reportType: String(item.reportType || "template").slice(0, 32) };
        const hosts = s.hosts || {};
        Object.keys(hosts).forEach(function(h) {
          const rec = hosts[h];
          const dg = rec && rec.digests ? rec.digests[digest] : null;
          if (dg) dg.sentAt = t;
        });
      }
      s.lastOk = t;
      s.attempts = 0;
      s.nextRunAt = nextDailyRunAt(t, r.rand);
      return { ok: true, nextRunAt: s.nextRunAt, sent: items.length };
    }
    s.attempts = Math.min(LIMITS.RETRY_BACKOFF_MS.length, (_isFiniteNum(s.attempts) ? s.attempts : 0) + 1);
    const backoff = LIMITS.RETRY_BACKOFF_MS[Math.min(s.attempts, LIMITS.RETRY_BACKOFF_MS.length) - 1];
    s.nextRunAt = t + backoff;
    return { ok: false, attempts: s.attempts, nextRunAt: s.nextRunAt };
  }
  function hostSummaries(store, now, limit) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const hosts = s.hosts || {};
    const pendingByHost = /* @__PURE__ */ Object.create(null);
    const entries = pendingEntries(s, t);
    for (let i = 0; i < entries.length; i++) {
      const h = entries[i].host;
      pendingByHost[h] = (pendingByHost[h] || 0) + 1;
    }
    const max = _isFiniteNum(limit) && limit > 0 ? Math.min(Math.floor(limit), LIMITS.MAX_HOSTS) : LIMITS.MAX_HOSTS;
    const out = Object.keys(hosts).map(function(h) {
      const rec = hosts[h] || {};
      const dg = rec.digests || {};
      let sentAt = 0;
      Object.keys(dg).forEach(function(d) {
        const x = dg[d] || {};
        if (_isFiniteNum(x.sentAt) && x.sentAt > sentAt) sentAt = x.sentAt;
      });
      return {
        host: h,
        level: _cleanLevel(rec.bestLevel),
        score: _isFiniteNum(rec.bestScore) ? rec.bestScore : 0,
        hits: _isFiniteNum(rec.hits) ? rec.hits : 0,
        digests: Object.keys(dg).length,
        pending: pendingByHost[h] || 0,
        lastSeen: _isFiniteNum(rec.lastSeen) ? rec.lastSeen : 0,
        lastSent: sentAt
      };
    });
    out.sort(function(a, b) {
      return (b.pending > 0 ? 1 : 0) - (a.pending > 0 ? 1 : 0) || b.pending - a.pending || levelRank(b.level) - levelRank(a.level) || b.score - a.score || b.lastSeen - a.lastSeen || (a.host < b.host ? -1 : a.host > b.host ? 1 : 0);
    });
    return out.slice(0, max);
  }
  function storeStats(store, now) {
    const s = store || emptyStore();
    const t = _isFiniteNum(now) ? now : 0;
    const entries = pendingEntries(s, t);
    const hosts = s.hosts || {};
    const hostKeys = Object.keys(hosts);
    let digests = 0, pendingHosts = 0;
    const seenHost = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < entries.length; i++) seenHost[entries[i].host] = 1;
    for (let i = 0; i < hostKeys.length; i++) {
      const h = hosts[hostKeys[i]];
      if (h && h.digests) digests += Object.keys(h.digests).length;
    }
    pendingHosts = Object.keys(seenHost).length;
    return {
      schema: STORE_SCHEMA,
      hosts: hostKeys.length,
      digests,
      pendingHosts,
      pendingItems: entries.length,
      lastAttempt: _isFiniteNum(s.lastAttempt) ? s.lastAttempt : 0,
      lastOk: _isFiniteNum(s.lastOk) ? s.lastOk : 0,
      nextRunAt: _isFiniteNum(s.nextRunAt) ? s.nextRunAt : 0,
      attempts: _isFiniteNum(s.attempts) ? s.attempts : 0
    };
  }

  // src/app/auto-report/index.js
  var AUTO_REPORT_STORE_KEY = "sfAutoReportStore";
  function _hex(buf) {
    const a = new Uint8Array(buf);
    let out = "";
    for (let i = 0; i < a.length; i++) out += (a[i] < 16 ? "0" : "") + a[i].toString(16);
    return out;
  }
  function _dayOf(now) {
    try {
      return new Date(now).toISOString().slice(0, 10);
    } catch (e) {
      return "";
    }
  }
  function _nonce(random) {
    let out = "";
    for (let i = 0; i < 4; i++) {
      let n = Math.floor((random ? random() : Math.random()) * 4294967295) >>> 0;
      out += ("00000000" + n.toString(16)).slice(-8);
    }
    return out.slice(0, 24);
  }
  function createAutoReportService(ports) {
    const p = ports || {};
    const storage = p.storageLocal || null;
    const key = String(p.storeKey || AUTO_REPORT_STORE_KEY);
    let chain = Promise.resolve();
    function nowMs() {
      try {
        return typeof p.now === "function" ? Number(p.now()) : Date.now();
      } catch (e) {
        return Date.now();
      }
    }
    function logMsg(m) {
      try {
        if (typeof p.log === "function") p.log(m);
      } catch (e) {
      }
    }
    function loadStore() {
      return new Promise(function(resolve) {
        if (!storage || typeof storage.get !== "function") {
          resolve(emptyStore());
          return;
        }
        try {
          storage.get(key, function(res) {
            const raw = res && typeof res === "object" ? res[key] : null;
            resolve(normalizeStore(raw));
          });
        } catch (e) {
          resolve(emptyStore());
        }
      });
    }
    function saveStore(store) {
      return new Promise(function(resolve) {
        if (!storage || typeof storage.set !== "function") {
          resolve(false);
          return;
        }
        try {
          const obj = {};
          obj[key] = store;
          storage.set(obj, function() {
            resolve(true);
          });
        } catch (e) {
          resolve(false);
        }
      });
    }
    function enqueue(fn) {
      const run2 = chain.then(fn, fn);
      chain = run2.then(function() {
      }, function() {
      });
      return run2;
    }
    async function settingsNow() {
      try {
        const s = await p.getSettings();
        return s && typeof s === "object" ? s : {};
      } catch (e) {
        return {};
      }
    }
    async function enabledNow() {
      const s = await settingsNow();
      return !!(s.autoReport && s.autoReport.enabled === true);
    }
    function record(rawRecord) {
      return enqueue(async function() {
        const st = await settingsNow();
        if (!(st.autoReport && st.autoReport.enabled === true)) return { ok: false, disabled: true };
        let rec = rawRecord;
        if (rec && typeof rec === "object" && rec.reviewUrl && st.autoReportFullUrl !== true) {
          rec = Object.assign({}, rec);
          delete rec.reviewUrl;
        }
        const store = await loadStore();
        const t = nowMs();
        const r = mergeObservation(store, rec, t);
        if (!r.ok) return { ok: false, error: r.error || "merge-failed" };
        await saveStore(store);
        return { ok: true, added: !!r.added };
      });
    }
    async function signHex(bodyText, ts) {
      const c = p.cryptoObj || null;
      if (!c || !c.subtle || typeof c.subtle.importKey !== "function") throw new Error("crypto-unavailable");
      const secret = String(p.secret || "");
      if (!secret) throw new Error("secret-missing");
      const enc = new TextEncoder();
      const k = await c.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
      const msg = "/auto-report\n" + ts + "\n" + bodyText;
      const mac = await c.subtle.sign("HMAC", k, enc.encode(msg));
      return _hex(mac);
    }
    async function runLocked(trigger, force) {
      const st = await settingsNow();
      if (!(st.autoReport && st.autoReport.enabled === true)) return { ok: false, skipped: "disabled", nextRunAt: 0 };
      const t = nowMs();
      const store = await loadStore();
      pruneStore(store, t);
      const dueAt = Number(store.nextRunAt) || 0;
      if (!force && !shouldRun(store, t, true)) {
        await saveStore(store);
        return { ok: false, skipped: "not-due", nextRunAt: dueAt };
      }
      const batch = selectBatch(store, t, {
        includeUrl: st.autoReportFullUrl === true,
        includeHost: st.autoReportHost === true,
        hostSalt: _nonce(p.random)
      });
      if (!batch.items.length) {
        await saveStore(store);
        return { ok: false, skipped: "empty", nextRunAt: dueAt };
      }
      const envelope = buildBatchEnvelope(batch.items, {
        extVersion: String(p.version || ""),
        day: _dayOf(t),
        batchNonce: _nonce(p.random)
      });
      const bodyText = JSON.stringify(envelope);
      const endpoint = String(p.endpoint || "");
      if (!endpoint || !p.fetchFn) {
        markAttempt(store, t, { ok: false });
        await saveStore(store);
        return { ok: false, error: "not-configured", attempted: true };
      }
      let status = 0;
      try {
        const ts = String(t);
        const sig = await signHex(bodyText, ts);
        const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
        const timer = ctrl ? setTimeout(function() {
          try {
            ctrl.abort();
          } catch (e) {
          }
        }, 2e4) : null;
        let resp;
        try {
          resp = await p.fetchFn(endpoint + "/auto-report", {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-SF-Ts": ts, "X-SF-Sig": sig },
            body: bodyText,
            signal: ctrl ? ctrl.signal : void 0
          });
        } finally {
          if (timer) clearTimeout(timer);
        }
        status = resp && typeof resp.status === "number" ? resp.status : 0;
        let text = "";
        try {
          text = await resp.text();
        } catch (e) {
          text = "";
        }
        let data = null;
        try {
          data = text ? JSON.parse(text) : null;
        } catch (e) {
          data = null;
        }
        const ok = !!(resp && resp.ok && data && data.ok !== false);
        if (ok) {
          const m = markAttempt(store, t, { ok: true, items: batch.items, rand: typeof p.random === "function" ? p.random() : 0 });
          await saveStore(store);
          logMsg("[auto-report] sent " + batch.items.length + " items (status " + status + ")");
          return { ok: true, sent: batch.items.length, nextRunAt: m.nextRunAt, status };
        }
        const m2 = markAttempt(store, t, { ok: false });
        await saveStore(store);
        logMsg("[auto-report] send failed status=" + status + " attempts=" + m2.attempts);
        return { ok: false, status, attempts: m2.attempts, nextRunAt: m2.nextRunAt, error: data && data.error || "http-error" };
      } catch (e) {
        const m3 = markAttempt(store, t, { ok: false });
        await saveStore(store);
        logMsg("[auto-report] send threw: " + (e && e.message || e));
        return { ok: false, error: "exception", attempts: m3.attempts, nextRunAt: m3.nextRunAt, status };
      }
    }
    function run(trigger, opts) {
      const force = !!(opts && opts.force === true);
      return enqueue(function() {
        return runLocked(trigger, force);
      });
    }
    function maybeRun(trigger) {
      return run(trigger);
    }
    function stats() {
      return enqueue(async function() {
        const store = await loadStore();
        const t = nowMs();
        const out = storeStats(store, t);
        out.enabled = await enabledNow();
        out.hostsList = hostSummaries(store, t, 100);
        return out;
      });
    }
    function clear() {
      return enqueue(async function() {
        await saveStore(emptyStore());
        return { ok: true };
      });
    }
    return {
      record,
      run,
      maybeRun,
      stats,
      clear,
      limits: LIMITS,
      storeSchema: STORE_SCHEMA,
      batchSchema: BATCH_SCHEMA,
      policyVersion: POLICY_VERSION
    };
  }

  // src/app/net-block/index.js
  var net_block_exports = {};
  __export(net_block_exports, {
    NET_BLOCK_STORE_KEY: () => NET_BLOCK_STORE_KEY,
    createNetBlockService: () => createNetBlockService
  });

  // src/domain/net-block/index.js
  var RULE_ID_BASE = 93e4;
  var MAX_RULE_HOSTS = 64;
  var HOST_TTL_MS = 24 * 60 * 60 * 1e3;
  var BLOCK_RESOURCE_TYPES = [
    "sub_frame",
    "object",
    "xmlhttprequest",
    "ping",
    "media",
    "websocket",
    "other"
  ];
  function normalizeHost(host) {
    let h = String(host == null ? "" : host).trim().toLowerCase();
    if (h.charAt(h.length - 1) === ".") h = h.slice(0, -1);
    if (!h || h.length > 253) return "";
    if (h.indexOf("..") !== -1) return "";
    if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(h)) return "";
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return "";
    if (h.indexOf(".") === -1) return "";
    return h;
  }
  function pruneHosts(map, now) {
    const t = Number(now) || 0;
    const rows = [];
    const keys = map && typeof map === "object" ? Object.keys(map) : [];
    for (let i = 0; i < keys.length; i++) {
      const h = normalizeHost(keys[i]);
      const exp = Number(map[keys[i]]);
      if (!h || !isFinite(exp) || exp <= t) continue;
      rows.push({ host: h, exp });
    }
    rows.sort(function(a, b) {
      return b.exp - a.exp || (a.host < b.host ? -1 : a.host > b.host ? 1 : 0);
    });
    const kept = rows.slice(0, MAX_RULE_HOSTS);
    kept.sort(function(a, b) {
      return a.host < b.host ? -1 : a.host > b.host ? 1 : 0;
    });
    const out = {};
    for (let i = 0; i < kept.length; i++) out[kept[i].host] = kept[i].exp;
    return out;
  }
  function addHost(map, host, now, ttl) {
    const h = normalizeHost(host);
    const before = map && typeof map === "object" ? map : {};
    if (!h) return { map: before, changed: false };
    const t = Number(now) || 0;
    const life = Number(ttl) > 0 ? Number(ttl) : HOST_TTL_MS;
    const next = Object.assign({}, before);
    next[h] = t + life;
    const pruned = pruneHosts(next, t);
    const changed = JSON.stringify(pruned) !== JSON.stringify(pruneHosts(before, t));
    return { map: pruned, changed };
  }
  function removeHost(map, host) {
    const h = normalizeHost(host);
    const before = map && typeof map === "object" ? map : {};
    if (!h || !Object.prototype.hasOwnProperty.call(before, h)) return { map: before, changed: false };
    const next = Object.assign({}, before);
    delete next[h];
    return { map: next, changed: true };
  }
  function isOwnRuleId(id) {
    const n = Number(id);
    return isFinite(n) && n >= RULE_ID_BASE && n < RULE_ID_BASE + MAX_RULE_HOSTS * 2;
  }
  function buildRules(map) {
    const hosts = Object.keys(map && typeof map === "object" ? map : {}).map(normalizeHost).filter(function(h) {
      return !!h;
    }).sort();
    const uniq = [];
    for (let i = 0; i < hosts.length && uniq.length < MAX_RULE_HOSTS; i++) {
      if (uniq[uniq.length - 1] !== hosts[i]) uniq.push(hosts[i]);
    }
    const out = [];
    for (let i = 0; i < uniq.length; i++) {
      const h = uniq[i];
      out.push({
        id: RULE_ID_BASE + i,
        priority: 1,
        action: { type: "block" },
        condition: {
          initiatorDomains: [h],
          resourceTypes: BLOCK_RESOURCE_TYPES.slice()
        }
      });
    }
    return out;
  }
  function diffRules(existing, desired) {
    const ours = (existing || []).filter(function(r) {
      return r && isOwnRuleId(r.id);
    });
    const want = desired || [];
    const wantById = {};
    for (let i = 0; i < want.length; i++) wantById[want[i].id] = want[i];
    const haveById = {};
    const removeRuleIds = [];
    for (let i = 0; i < ours.length; i++) {
      const r = ours[i];
      haveById[r.id] = r;
      const w = wantById[r.id];
      if (!w || JSON.stringify(r) !== JSON.stringify(w)) removeRuleIds.push(r.id);
    }
    const addRules = want.filter(function(w) {
      return !haveById[w.id] || removeRuleIds.indexOf(w.id) !== -1;
    });
    return { removeRuleIds, addRules };
  }

  // src/app/net-block/index.js
  var NET_BLOCK_STORE_KEY = "sfNetBlockHosts";
  function createNetBlockService(p) {
    const dnr = p.dnr || null;
    const session = p.session || null;
    const runtime = p.runtime || null;
    const log = typeof p.log === "function" ? p.log : function() {
    };
    const now = typeof p.now === "function" ? p.now : function() {
      return Date.now();
    };
    const getSettings = p.getSettings;
    const isReleased = typeof p.isReleased === "function" ? p.isReleased : function() {
      return false;
    };
    let hosts = {};
    let hydrated = false;
    let warnedNoApi = false;
    let queue = Promise.resolve();
    function enqueue(fn) {
      const run = queue.then(function() {
        return fn();
      }, function() {
        return fn();
      });
      queue = run.then(function() {
      }, function() {
      });
      return run;
    }
    function callDnrCb(name, args) {
      return new Promise(function(resolve, reject) {
        let settled = false;
        const ok = function(v) {
          if (!settled) {
            settled = true;
            resolve(v);
          }
        };
        const bad = function(e) {
          if (!settled) {
            settled = true;
            reject(e || new Error("dnr_error"));
          }
        };
        const cb = function(res) {
          const err = runtime && runtime.lastError;
          if (err) bad(new Error(err.message || String(err)));
          else ok(res);
        };
        let ret;
        try {
          ret = dnr[name].apply(dnr, (args || []).concat([cb]));
        } catch (e) {
          bad(e);
          return;
        }
        if (ret && typeof ret.then === "function") {
          ret.then(ok, bad);
        }
      });
    }
    function callDnr(name, args) {
      if (!dnr || typeof dnr[name] !== "function") return Promise.reject(new Error("no_dnr_" + name));
      return callDnrCb(name, args).catch(function() {
        try {
          const ret = dnr[name].apply(dnr, args || []);
          if (ret && typeof ret.then === "function") return ret;
          return Promise.reject(new Error("dnr_no_promise"));
        } catch (e) {
          return Promise.reject(e);
        }
      });
    }
    function readStore() {
      return new Promise(function(resolve) {
        if (!session || typeof session.get !== "function") {
          resolve({});
          return;
        }
        try {
          session.get({ sfNetBlockHosts: {} }, function(r) {
            try {
              void (runtime && runtime.lastError);
            } catch (e) {
            }
            resolve(r && r.sfNetBlockHosts && typeof r.sfNetBlockHosts === "object" ? r.sfNetBlockHosts : {});
          });
        } catch (e) {
          resolve({});
        }
      });
    }
    function writeStore(map) {
      return new Promise(function(resolve) {
        if (!session || typeof session.set !== "function") {
          resolve();
          return;
        }
        try {
          session.set({ sfNetBlockHosts: map }, function() {
            try {
              void (runtime && runtime.lastError);
            } catch (e) {
            }
            resolve();
          });
        } catch (e) {
          resolve();
        }
      });
    }
    async function readSettings() {
      try {
        const s = getSettings ? await getSettings() : null;
        return s && s.netBlockDownloads === true;
      } catch (e) {
        return false;
      }
    }
    async function updateRules(desired) {
      if (!dnr || typeof dnr.getDynamicRules !== "function" || typeof dnr.updateDynamicRules !== "function") {
        if (!warnedNoApi) {
          warnedNoApi = true;
          log("[net-block] 宿主无 declarativeNetRequest，硬拦截未启用");
        }
        return false;
      }
      const existing = await callDnr("getDynamicRules", []);
      const diff = diffRules(existing || [], desired);
      if (!diff.removeRuleIds.length && !diff.addRules.length) return true;
      const arg = {};
      if (diff.removeRuleIds.length) arg.removeRuleIds = diff.removeRuleIds;
      if (diff.addRules.length) arg.addRules = diff.addRules;
      await callDnr("updateDynamicRules", [arg]);
      return true;
    }
    async function applyLocked() {
      const enabled = await readSettings();
      if (!enabled) {
        if (Object.keys(hosts).length) {
          hosts = {};
        }
        await writeStore({});
        try {
          await updateRules([]);
        } catch (e) {
          log("[net-block] 清理规则失败：" + (e && e.message || e));
        }
        return;
      }
      if (!hydrated) {
        const raw = await readStore();
        const pruned = pruneHosts(raw, now());
        if (JSON.stringify(raw) !== JSON.stringify(pruned)) await writeStore(pruned);
        hosts = pruned;
        hydrated = true;
      } else {
        const before = hosts;
        hosts = pruneHosts(hosts, now());
        if (JSON.stringify(before) !== JSON.stringify(hosts)) await writeStore(hosts);
      }
      const desired = buildRules(hosts);
      try {
        await updateRules(desired);
      } catch (e) {
        log("[net-block] 更新规则失败：" + (e && e.message || e));
      }
    }
    function sync() {
      return enqueue(async function() {
        hydrated = false;
        await applyLocked();
      });
    }
    function noteDangerHost(host) {
      const h = normalizeHost(host);
      if (!h || !dnr) return Promise.resolve(false);
      return enqueue(async function() {
        const enabled = await readSettings();
        if (!enabled) return false;
        if (isReleased(h)) return false;
        if (!hydrated) {
          hosts = pruneHosts(await readStore(), now());
          hydrated = true;
        }
        const r = addHost(hosts, h, now(), HOST_TTL_MS);
        if (r.changed) {
          hosts = r.map;
          await writeStore(hosts);
        }
        await applyLocked();
        return r.changed;
      });
    }
    function releaseHost(host) {
      const h = normalizeHost(host);
      if (!h) return Promise.resolve(false);
      return enqueue(async function() {
        if (!hydrated) {
          hosts = pruneHosts(await readStore(), now());
          hydrated = true;
        }
        const r = removeHost(hosts, h);
        if (r.changed) {
          hosts = r.map;
          await writeStore(hosts);
        }
        await applyLocked();
        return r.changed;
      });
    }
    return {
      sync,
      noteDangerHost,
      releaseHost,
      /* 诊断 / 测试用：当前内存里的主机表快照 */
      peekHosts: function() {
        return Object.assign({}, hosts);
      }
    };
  }

  // src/data/serp-labels-config.js
  var SERP_REPORT_ENDPOINT_CODES = [104, 116, 116, 112, 115, 58, 47, 47, 97, 112, 105, 46, 115, 105, 108, 118, 101, 114, 102, 111, 120, 98, 108, 111, 99, 107, 101, 114, 46, 100, 112, 100, 110, 115, 46, 111, 114, 103];
  var SERP_REPORT_SECRET_CODES = [100, 101, 102, 51, 50, 98, 54, 101, 50, 101, 50, 52, 54, 51, 54, 98, 99, 101, 50, 49, 101, 101, 102, 97, 101, 52, 101, 97, 53, 48, 53, 99, 53, 54, 49, 54, 48, 50, 53, 51, 48, 102, 52, 102, 50, 101, 101, 48, 97, 98, 57, 56, 51, 51, 49, 98, 49, 55, 50, 98, 49, 55, 49, 97];

  // src/i18n/lang.js
  var LANG_ZH = "zh_CN";
  var LANG_EN = "en_US";
  var DEFAULT_LANG = LANG_ZH;
  function normalizeLang(v) {
    const s = String(v == null ? "" : v).trim().toLowerCase().replace(/-/g, "_");
    if (!s) return DEFAULT_LANG;
    const head = s.split("_")[0];
    if (head === "en") return LANG_EN;
    if (head === "zh") return LANG_ZH;
    return DEFAULT_LANG;
  }
  function isEnglish(v) {
    return normalizeLang(v) === LANG_EN;
  }
  function isLegacyLang(v) {
    const s = String(v == null ? "" : v).trim();
    return s === "zh" || s === "en";
  }

  // src/app/bg-i18n/index.js
  var LANG_KEY = "uiLang";
  function createBgI18n(p) {
    const storage = p && p.storage || null;
    const onChanged = p && p.onChanged || null;
    let lang = normalizeLang(null);
    function apply(raw) {
      const next = normalizeLang(raw);
      const changed = next !== lang;
      lang = next;
      if (isLegacyLang(raw) && storage && typeof storage.set === "function") {
        try {
          storage.set({ [LANG_KEY]: next });
        } catch (e) {
        }
      }
      return changed;
    }
    try {
      if (storage) {
        storage.get(LANG_KEY, function(r) {
          apply(r && r[LANG_KEY]);
        });
      }
      if (onChanged) {
        onChanged.addListener(function(changes, area) {
          if (area !== "sync" || !changes || !changes[LANG_KEY]) return;
          apply(changes[LANG_KEY].newValue);
        });
      }
    } catch (e) {
    }
    return {
      get lang() {
        return lang;
      },
      // t('中文', 'English')
      t: function(zh, en) {
        return isEnglish(lang) ? en : zh;
      }
    };
  }

  // src/app/intel-threat/index.js
  var intel_threat_exports = {};
  __export(intel_threat_exports, {
    createProviders: () => createProviders,
    netapiReasonLabel: () => netapiReasonLabel,
    urlhausThreatLabel: () => urlhausThreatLabel
  });

  // src/app/intel-threat/vt.js
  function createVtProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    const urlIdOf2 = env.urlIdOf;
    const classifyEngines2 = env.classifyEngines;
    function vtVerdictText(cls) {
      const hits = cls.hits;
      const fmt = function(a) {
        if (!a.length) return "";
        const head = a.slice(0, 4).join(t("、", ", "));
        return a.length > 4 ? head + t(" 等 " + a.length + " 个", " and " + a.length + " in total") : head;
      };
      const topHits = hits.top, secHits = hits.second, nicheHits = hits.niche, otherHits = hits.other;
      if (topHits.length >= 2) {
        return t(
          "VirusTotal：请提高警惕（顶级引擎 " + topHits.length + " 个检出：" + fmt(topHits) + "）",
          "VirusTotal: be very careful — " + topHits.length + " top-tier engine(s) flagged it: " + fmt(topHits)
        );
      }
      if (topHits.length === 1 || secHits.length >= 3) {
        const why = [];
        if (topHits.length === 1) why.push(t("顶级引擎检出：" + topHits[0], "top-tier engine flagged it: " + topHits[0]));
        if (secHits.length) {
          why.push(t(
            "二级引擎 " + secHits.length + " 个检出" + (secHits.length <= 4 ? "：" + fmt(secHits) : ""),
            secHits.length + " second-tier engine(s) flagged it" + (secHits.length <= 4 ? ": " + fmt(secHits) : "")
          ));
        }
        return t(
          "VirusTotal：请保持谨慎，不要点击来路不明的链接（" + why.join(t("；", "; ")) + "）",
          "VirusTotal: be cautious and do not click links from unknown sources (" + why.join("; ") + ")"
        );
      }
      if (nicheHits.length) {
        return t(
          "VirusTotal：可能是误报（仅 " + nicheHits.length + " 个小众引擎检出：" + fmt(nicheHits) + "）",
          "VirusTotal: likely a false positive (only " + nicheHits.length + " niche engine(s) flagged it: " + fmt(nicheHits) + ")"
        );
      }
      if (secHits.length) {
        return t(
          "VirusTotal：可能是误报（仅 " + secHits.length + " 个二级引擎检出：" + fmt(secHits) + "）",
          "VirusTotal: likely a false positive (only " + secHits.length + " second-tier engine(s) flagged it: " + fmt(secHits) + ")"
        );
      }
      if (otherHits.length) {
        return t(
          "VirusTotal：可能是误报（仅 " + otherHits.length + " 个未分级引擎检出：" + fmt(otherHits) + "）",
          "VirusTotal: likely a false positive (only " + otherHits.length + " unrated engine(s) flagged it: " + fmt(otherHits) + ")"
        );
      }
      return t(
        "VirusTotal：可能是误报（检出引擎均不在分级名单内）",
        "VirusTotal: likely a false positive (none of the engines that flagged it are on the tier list)"
      );
    }
    async function query(domain, apiKey, pageUrl) {
      if (!apiKey) return { error: true, reason: "no_key" };
      const key = String(apiKey).trim();
      if (!key) return { error: true, reason: "no_key" };
      const headers = { "x-apikey": key };
      const tasks = [
        doFetch("https://www.virustotal.com/api/v3/domains/" + encodeURIComponent(domain), { headers })
      ];
      let urlId = null;
      if (pageUrl && /^https?:\/\//i.test(pageUrl)) {
        try {
          urlId = urlIdOf2(pageUrl);
        } catch (e) {
          urlId = null;
        }
      }
      if (urlId) {
        tasks.push(doFetch("https://www.virustotal.com/api/v3/urls/" + encodeURIComponent(urlId), { headers }));
      }
      const settled = await Promise.allSettled(tasks);
      const domRes = settled[0];
      const urlRes = settled[1];
      let domAttr = null, domErr = null;
      if (domRes && domRes.status === "fulfilled") {
        const r = domRes.value;
        if (r.status === 401 || r.status === 403) return { error: true, status: r.status, reason: "auth", detail: t("API Key 无效或权限不足", "Invalid API key or insufficient permission") };
        if (!r.ok) domErr = { status: r.status };
        else {
          const j = await r.json().catch(function() {
            return null;
          });
          domAttr = j && j.data && j.data.attributes || null;
        }
      } else {
        domErr = { status: 0, reason: "network" };
      }
      let urlAttr = null, urlErr = null;
      if (urlId && urlRes && urlRes.status === "fulfilled") {
        const r = urlRes.value;
        if (r.status === 401 || r.status === 403) return { error: true, status: r.status, reason: "auth", detail: t("API Key 无效或权限不足", "Invalid API key or insufficient permission") };
        if (!r.ok) urlErr = { status: r.status };
        else {
          const j = await r.json().catch(function() {
            return null;
          });
          urlAttr = j && j.data && j.data.attributes || null;
        }
      }
      const domStats = domAttr && domAttr.last_analysis_stats || null;
      const urlStats = urlAttr && urlAttr.last_analysis_stats || null;
      const flaggedOf = function(s) {
        if (!s) return 0;
        return (s.malicious || 0) + (s.suspicious || 0);
      };
      const totalOf = function(s) {
        if (!s) return 0;
        return (s.malicious || 0) + (s.suspicious || 0) + (s.harmless || 0) + (s.undetected || 0) + (s.timeout || 0);
      };
      const flaggedDom = flaggedOf(domStats), flaggedUrl = flaggedOf(urlStats);
      let stats = null, srcLabel = "", attr = null;
      if (flaggedUrl > 0) {
        stats = urlStats;
        attr = urlAttr;
        srcLabel = t("网址", "URL");
      } else if (flaggedDom > 0) {
        stats = domStats;
        attr = domAttr;
        srcLabel = t("域名", "domain");
      }
      if (stats) {
        const malicious = stats.malicious || 0;
        const suspicious = stats.suspicious || 0;
        const total = totalOf(stats) || 1;
        const flagged = malicious + suspicious;
        const cls = classifyEngines2(attr && attr.last_analysis_results);
        const tierNote = cls ? t(
          "（顶级 " + cls.hits.top.length + " / 二级 " + cls.hits.second.length + " / 小众 " + cls.hits.niche.length + " / 未分级 " + cls.hits.other.length + "）",
          " (top " + cls.hits.top.length + " / second " + cls.hits.second.length + " / niche " + cls.hits.niche.length + " / unrated " + cls.hits.other.length + ")"
        ) : "";
        return {
          malicious: true,
          score: flagged,
          scoreMax: total,
          src: srcLabel,
          vtLevel: cls ? cls.level : "",
          verdictText: cls ? vtVerdictText(cls) : "",
          engines: cls && Array.isArray(cls.engines) ? cls.engines : [],
          detail: t(
            "来源=" + srcLabel + "，恶意 " + malicious + " / 可疑 " + suspicious + " / 共 " + total + " 个引擎，评分 " + flagged + "/" + total + tierNote,
            "Source: " + srcLabel + "; malicious " + malicious + " / suspicious " + suspicious + " of " + total + " engines; score " + flagged + "/" + total + tierNote
          )
        };
      }
      const authErr = domErr && (domErr.status === 401 || domErr.status === 403) || urlErr && (urlErr.status === 401 || urlErr.status === 403);
      if (authErr) return { error: true, status: 401, reason: "auth", detail: t("API Key 无效或权限不足", "Invalid API key or insufficient permission") };
      const httpErr = domErr && domErr.status && domErr.status !== 200 || urlErr && urlErr.status && urlErr.status !== 200;
      if (httpErr) return { error: true, status: domErr && domErr.status || urlErr && urlErr.status || 0, reason: "http" };
      return { malicious: false };
    }
    return {
      id: "virustotal",
      name: "VirusTotal",
      hasScore: true,
      encryptsKey: true,
      // Key 以 AES-GCM 密文落盘，查询前由 handler 解密（明文不出后台）
      query
    };
  }

  // src/app/intel-threat/fields.js
  var URLHAUS_THREAT_LABELS = {
    malware_download: "恶意软件下载",
    malware_upload: "恶意软件上传",
    malware: "恶意软件",
    malware_distribution: "恶意软件分发",
    phishing: "钓鱼站点",
    botnet_cc: "僵尸网络 C2",
    botnet: "僵尸网络",
    c2: "C2 服务器",
    ransomware: "勒索软件",
    loader: "加载器",
    dropper: "释放器",
    exploit: "漏洞利用",
    "exploit kit": "漏洞利用套件",
    scam: "诈骗",
    spam: "垃圾邮件",
    ddos: "DDoS 攻击源",
    "malicious url": "恶意网址"
  };
  var URLHAUS_THREAT_LABELS_EN = {
    malware_download: "Malware download",
    malware_upload: "Malware upload",
    malware: "Malware",
    malware_distribution: "Malware distribution",
    phishing: "Phishing",
    botnet_cc: "Botnet C2",
    botnet: "Botnet",
    c2: "C2 server",
    ransomware: "Ransomware",
    loader: "Loader",
    dropper: "Dropper",
    exploit: "Exploit",
    "exploit kit": "Exploit kit",
    scam: "Scam",
    spam: "Spam",
    ddos: "DDoS source",
    "malicious url": "Malicious URL"
  };
  function urlhausThreatLabel(raw, t) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const k = s.toLowerCase();
    return t(URLHAUS_THREAT_LABELS[k] || s, URLHAUS_THREAT_LABELS_EN[k] || s);
  }
  var NETAPI_REASON_LABELS = {
    phishing: "钓鱼",
    malware: "恶意软件",
    malware_distribution: "恶意软件分发",
    c2: "命令与控制服务器",
    botnet: "僵尸网络",
    ransomware: "勒索软件",
    exploit: "漏洞利用",
    spam: "垃圾邮件",
    scam: "诈骗",
    brute_force: "暴力破解",
    scanning: "扫描探测",
    compromised: "站点失陷"
  };
  var NETAPI_REASON_LABELS_EN = {
    phishing: "Phishing",
    malware: "Malware",
    malware_distribution: "Malware distribution",
    c2: "C2 server",
    botnet: "Botnet",
    ransomware: "Ransomware",
    exploit: "Exploit",
    spam: "Spam",
    scam: "Scam",
    brute_force: "Brute force",
    scanning: "Scanning",
    compromised: "Compromised site"
  };
  function netapiReasonLabel(raw, t) {
    const s = String(raw || "").trim();
    if (!s) return "";
    const k = s.toLowerCase();
    return t(NETAPI_REASON_LABELS[k] || s, NETAPI_REASON_LABELS_EN[k] || s);
  }

  // src/app/intel-threat/urlhaus.js
  function createUrlhausProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    const fmtIntelDate2 = env.fmtIntelDate;
    async function query(domain, apiKey, pageUrl) {
      const headers = { "Content-Type": "application/x-www-form-urlencoded" };
      const tasks = [
        { kind: "host", p: doFetch("https://urlhaus-api.abuse.ch/v1/host/", { method: "POST", headers, body: "host=" + encodeURIComponent(domain) }) }
      ];
      if (pageUrl && /^https?:\/\//i.test(pageUrl)) {
        tasks.push({ kind: "url", p: doFetch("https://urlhaus-api.abuse.ch/v1/url/", { method: "POST", headers, body: "url=" + encodeURIComponent(pageUrl) }) });
      }
      const settled = await Promise.allSettled(tasks.map(function(x) {
        return x.p;
      }));
      let hostHit = null, urlHit = null;
      for (let i = 0; i < settled.length; i++) {
        const s = settled[i];
        if (!s || s.status !== "fulfilled") continue;
        let j = null;
        try {
          j = await s.value.json();
        } catch (e) {
          continue;
        }
        if (!j || j.query_status !== "ok") continue;
        if (tasks[i].kind === "url") urlHit = j;
        else hostHit = j;
      }
      if (!hostHit && !urlHit) return { malicious: false };
      const threats = [];
      const addThreat = function(x) {
        const v = String(x || "").trim();
        if (v && threats.indexOf(v) < 0) threats.push(v);
      };
      const dates = [];
      let onlineCount = 0, offlineCount = 0, exactOnline = false, exactOffline = false;
      if (hostHit) {
        const list = Array.isArray(hostHit.urls) ? hostHit.urls : [];
        list.forEach(function(u) {
          if (!u) return;
          const st = String(u.url_status || "").toLowerCase();
          if (st === "online") onlineCount++;
          else if (st) offlineCount++;
          addThreat(u.threat);
          if (u.date_added) dates.push(String(u.date_added));
        });
        const rep = Number(hostHit.urls_online);
        if (isFinite(rep) && rep > onlineCount) onlineCount = rep;
        const totalRep = Number(hostHit.url_count);
        if (isFinite(totalRep) && totalRep > onlineCount + offlineCount) offlineCount = totalRep - onlineCount;
        if (hostHit.firstseen) dates.push(String(hostHit.firstseen));
      }
      if (urlHit) {
        const st = String(urlHit.url_status || "").toLowerCase();
        if (st === "online") exactOnline = true;
        else if (st) exactOffline = true;
        addThreat(urlHit.threat);
        if (urlHit.date_added) dates.push(String(urlHit.date_added));
      }
      const onlineTotal = onlineCount + (exactOnline && onlineCount === 0 ? 1 : 0);
      const active = onlineTotal > 0;
      const totalCount = onlineTotal + offlineCount;
      const recent = dates.slice().sort().slice(-1)[0] || "";
      const recentStr = fmtIntelDate2(recent);
      const threatStr = threats.map(function(x) {
        return urlhausThreatLabel(x, t);
      }).filter(Boolean).join("、");
      const targetLabel = exactOnline || exactOffline ? t("精确 URL", "exact URL") : t("主机", "host");
      const facts = [
        t("数据来源：URLhaus（abuse.ch）", "Source: URLhaus (abuse.ch)"),
        t("查询目标：" + targetLabel, "Queried target: " + targetLabel),
        t(
          "在线恶意 URL：" + onlineTotal + " 条" + (exactOnline ? "（当前网址在列）" : ""),
          "Online malicious URLs: " + onlineTotal + (exactOnline ? " (current URL listed)" : "")
        ),
        t("历史记录（已离线）：" + offlineCount + " 条", "History (offline): " + offlineCount),
        t("威胁类型：" + (threatStr || "未标注"), "Threat type: " + (threatStr || "unlabeled")),
        recentStr ? t("最近记录：" + recentStr, "Last seen: " + recentStr) : ""
      ].filter(Boolean);
      if (active) {
        return {
          malicious: true,
          active: true,
          stale: false,
          verdictText: t(
            "URLhaus：当前存在活跃的恶意内容关联记录（在线 " + onlineTotal + " 条）",
            "URLhaus: active records link this to malicious content (" + onlineTotal + " online)"
          ),
          detail: t(
            "在线 " + onlineTotal + " / 已离线 " + offlineCount + " 条" + (threatStr ? "，" + threatStr : "") + (recentStr ? "，最近 " + recentStr : ""),
            onlineTotal + " online / " + offlineCount + " offline" + (threatStr ? "; " + threatStr : "") + (recentStr ? "; last seen " + recentStr : "")
          ),
          facts
        };
      }
      return {
        malicious: true,
        active: false,
        stale: true,
        // 仅历史记录：内容脚本据此降级为琥珀配色 + 限定措辞
        verdictText: t(
          "URLhaus：该地址曾被标记为恶意内容分发（最后记录于 " + (recentStr || "未知日期") + "），目前无活跃记录，仅供参考",
          "URLhaus: this address was once flagged for distributing malicious content (last seen " + (recentStr || "on an unknown date") + "); no active records now — for reference only"
        ),
        detail: t(
          "仅历史记录 " + (totalCount || 1) + " 条（均已离线）" + (threatStr ? "，" + threatStr : ""),
          "History only: " + (totalCount || 1) + " record(s), all offline" + (threatStr ? "; " + threatStr : "")
        ),
        facts
      };
    }
    return {
      id: "urlhaus",
      name: "URLhaus",
      hasScore: false,
      order: 1,
      query
    };
  }

  // src/app/intel-threat/netapi.js
  function createNetapiProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    const fmtIntelDate2 = env.fmtIntelDate;
    const now = env.now || function() {
      return Date.now();
    };
    const reasonLabel = env.netapiReasonLabel || netapiReasonLabel;
    async function query(domain, apiKey, pageUrl) {
      let res;
      try {
        res = await doFetch("https://netapi.com/api-json/?method=compromised-check&value=" + encodeURIComponent(domain));
      } catch (e) {
        return { error: true, reason: "network", detail: String(e && e.message || e) };
      }
      if (!res.ok) {
        if (res.status === 429) return { error: true, status: 429, reason: "ratelimit" };
        return { error: true, status: res.status, reason: "http" };
      }
      let j = null;
      try {
        j = await res.json();
      } catch (e) {
        return { error: true, reason: "json" };
      }
      if (j && j.error) {
        return { error: true, reason: "api", detail: j.error && j.error.message || t("NetAPI 查询错误", "NetAPI query error") };
      }
      if (!j) return { malicious: false };
      const listedNow = j.listed_now === true;
      const listedEver = j.listed_ever === true;
      if (!listedNow && !listedEver) return { malicious: false };
      const firstStr = fmtIntelDate2(j.first_seen);
      const lastStr = fmtIntelDate2(j.last_seen);
      const reasonRaw = String(j.block_reason || "").trim();
      const reasonZh = reasonLabel(reasonRaw, t);
      const matched = String(j.matched_value || "").trim();
      const facts = [
        t("数据来源：NetAPI（compromised-check）", "Source: NetAPI (compromised-check)"),
        t(
          "监控状态：" + (listedNow ? "当前在列（24 小时内被报告）" : "仅历史记录（当前未在列表中）"),
          "Watchlist status: " + (listedNow ? "currently listed (reported within 24h)" : "history only (not listed now)")
        ),
        firstStr ? t("首次记录：" + firstStr, "First seen: " + firstStr) : "",
        lastStr ? t("最近记录：" + lastStr, "Last seen: " + lastStr) : "",
        reasonRaw ? t(
          "来源标签：" + reasonZh + (reasonZh !== reasonRaw ? "（" + reasonRaw + "）" : ""),
          "Source label: " + reasonZh + (reasonZh !== reasonRaw ? " (" + reasonRaw + ")" : "")
        ) : "",
        matched && matched.toLowerCase() !== String(domain || "").toLowerCase() ? t("匹配值：" + matched, "Matched value: " + matched) : "",
        t(
          "说明：域名出现在失陷名单中，可能是站点被入侵后被动托管了恶意内容，不代表持有者存在恶意意图",
          "Note: the domain appears on a compromise list; the site may be hosting malicious content after being hacked, which does not imply malicious intent by its owner"
        )
      ].filter(Boolean);
      if (listedNow) {
        return {
          malicious: true,
          active: true,
          stale: false,
          verdictText: t(
            "NetAPI：该域名近期（24 小时内）出现在威胁情报监控列表中，可能为被入侵的受害者站点，请谨慎",
            "NetAPI: this domain appeared on the threat-intel watchlist within the last 24 hours — it may be a compromised victim site, treat it with caution"
          ),
          detail: t(
            "当前在列" + (reasonZh ? "，来源标签：" + reasonZh : "") + (lastStr ? "，最近记录 " + lastStr : ""),
            "Currently listed" + (reasonZh ? "; source label: " + reasonZh : "") + (lastStr ? "; last seen " + lastStr : "")
          ),
          facts
        };
      }
      const ts = Date.parse(String(j.last_seen || "")) || Date.parse(String(j.first_seen || ""));
      const withinYear = isFinite(ts) && now() - ts < 365 * 24 * 3600 * 1e3;
      if (!withinYear) return { malicious: false };
      return {
        malicious: true,
        active: false,
        stale: true,
        verdictText: t(
          "NetAPI：该域名有历史失陷记录（最近一次 " + (lastStr || "未知日期") + "），当前未在监控列表中，仅供参考",
          "NetAPI: this domain has a past compromise record (last seen " + (lastStr || "on an unknown date") + ") but is not on the watchlist now — for reference only"
        ),
        detail: t(
          "仅历史记录，当前未在列" + (reasonZh ? "，来源标签：" + reasonZh : ""),
          "History only; not listed now" + (reasonZh ? "; source label: " + reasonZh : "")
        ),
        facts
      };
    }
    return {
      id: "netapi",
      name: "NetAPI",
      hasScore: false,
      order: 2,
      query
    };
  }

  // src/app/intel-threat/gsb.js
  function createGsbProvider(env) {
    const doFetch = env.fetch;
    const t = env.t;
    async function query(domain, apiKey, pageUrl) {
      if (!apiKey) return { error: true, reason: "no_key" };
      const key = String(apiKey).trim();
      if (!key) return { error: true, reason: "no_key" };
      const targetUrl = pageUrl && /^https?:\/\//i.test(pageUrl) ? pageUrl : "http://" + domain + "/";
      const url = "https://safebrowsing.googleapis.com/v4/threatMatches:find?key=" + encodeURIComponent(key);
      const body = {
        client: { clientId: "silverfoxblocker", clientVersion: "1.0.6" },
        threatInfo: {
          threatTypes: ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE", "POTENTIALLY_HARMFUL_APPLICATION"],
          platformTypes: ["WINDOWS", "ANY_PLATFORM"],
          threatEntryTypes: ["URL"],
          threatEntries: [{ url: targetUrl }]
        }
      };
      let res;
      try {
        res = await doFetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body)
        });
      } catch (e) {
        return { error: true, reason: "network", detail: String(e && e.message || e) };
      }
      if (!res.ok) {
        if (res.status === 400) return { error: true, status: 400, reason: "auth", detail: t(
          "API Key 无效或请求被拒（请检查 Google Cloud 控制台中该 Key 是否启用 Safe Browsing API 且未限制来源）",
          "Invalid API key or request rejected (check that this key has the Safe Browsing API enabled in Google Cloud Console and is not restricted by origin)"
        ) };
        if (res.status === 403) return { error: true, status: 403, reason: "auth", detail: t("API Key 权限不足或配额耗尽", "API key lacks permission or the quota is exhausted") };
        return { error: true, status: res.status, reason: "http" };
      }
      let j = null;
      try {
        j = await res.json();
      } catch (e) {
        return { error: true, reason: "json" };
      }
      if (j && Array.isArray(j.matches) && j.matches.length > 0) {
        const types = j.matches.map(function(m) {
          return (m.threatType || "").toLowerCase();
        }).filter(Boolean);
        const uniq = types.filter(function(x, i) {
          return types.indexOf(x) === i;
        });
        const labelMap = {
          "malware": ["恶意软件", "Malware"],
          "social_engineering": ["钓鱼/社工", "Phishing / social engineering"],
          "unwanted_software": ["潜在多余软件", "Unwanted software"],
          "potentially_harmful_application": ["可能有害的程序", "Potentially harmful application"],
          "api_abuse": ["API 滥用", "API abuse"]
        };
        const typeLabels = uniq.map(function(x) {
          const pair = labelMap[x];
          return pair ? t(pair[0], pair[1]) : x;
        });
        return {
          malicious: true,
          soft: true,
          // 软判定：横幅必须用「疑似/可能」措辞，不断言「该网站不安全」
          detail: t(
            "Google 安全浏览疑似将其标记为存在风险（类型=" + (typeLabels.join("/") || "未知") + "）。此判定来自谷歌威胁情报库，仅供参考，不代表本扩展断言该网站已确认不安全。",
            "Google Safe Browsing appears to flag this as risky (type=" + (typeLabels.join("/") || "unknown") + "). This comes from Google threat intelligence and is for reference only; it is not an assertion by this extension that the site is unsafe."
          )
        };
      }
      return { malicious: false };
    }
    return {
      id: "googlesafebrowsing",
      name: "Google Safe Browsing",
      hasScore: false,
      order: 3,
      // 显示在 NetAPI(2) 下方
      encryptsKey: true,
      // 提示 sf-intel-query handler 在调用前先解密 apiKey
      query
    };
  }

  // src/app/intel-threat/index.js
  function createProviders(env) {
    const e = env || {};
    const t = e.t;
    const fmtIntelDate2 = e.fmtIntelDate;
    return [
      createVtProvider({ fetch: e.fetch, t, urlIdOf: e.urlIdOf, classifyEngines: e.classifyEngines }),
      createUrlhausProvider({ fetch: e.fetch, t, fmtIntelDate: fmtIntelDate2 }),
      createNetapiProvider({ fetch: e.fetch, t, fmtIntelDate: fmtIntelDate2, netapiReasonLabel, now: e.now }),
      createGsbProvider({ fetch: e.fetch, t })
    ];
  }

  // src/app/rescue/index.js
  var rescue_exports = {};
  __export(rescue_exports, {
    SF_360_SOURCES: () => SF_360_SOURCES,
    SF_HRKILL_SERVERS: () => SF_HRKILL_SERVERS,
    createRescue: () => createRescue
  });

  // src/domain/rescue/name-360.js
  var NAME_RE = /360c[0o]?mpkill_?5\.1\.(\d+)\.(\d{4})-(\d{4})\.zip/i;
  var PATH_RE = /((?:\/\/|https?:\/\/)[^"'\s<>]*?\/)?(360c[0o]?mpkill_?5\.1\.\d+\.\d{4}-\d{4}\.zip)/ig;
  function normalize360Url(raw) {
    const s = (raw || "").trim();
    if (s.indexOf("//") === 0) return "https:" + s;
    return s;
  }
  function parse360Name(name) {
    const m = NAME_RE.exec(name || "");
    if (!m) return null;
    return { bits: parseInt(m[1], 10), build: parseInt(m[2], 10), name };
  }
  function pathRe() {
    PATH_RE.lastIndex = 0;
    return PATH_RE;
  }

  // src/domain/rescue/budata.js
  function decode360Budata(raw, atobFn, TextDecoderCtor) {
    try {
      const parts = String(raw).split("|||");
      const decoded = [];
      for (let i = 0; i < parts.length; i++) {
        const p = (parts[i] || "").trim();
        if (!p) continue;
        try {
          const pad = -p.length % 4;
          const bin = atobFn(p + (pad > 0 ? "=".repeat(pad) : ""));
          const bytes = Uint8Array.from(bin, function(c) {
            return c.charCodeAt(0);
          });
          decoded.push(new TextDecoderCtor("utf-8").decode(bytes));
        } catch (e) {
          decoded.push("");
        }
      }
      if (!decoded.length) return "";
      const head = decoded[0];
      const rest = decoded.slice(1);
      if (head.endsWith(":") || head.endsWith("://")) return head + "//" + rest.join("/");
      if (head.indexOf("//") === 0) return "https:" + head;
      return head + "/" + rest.join("/");
    } catch (e) {
      return "";
    }
  }
  var BUDATA_RE = /bu-data="([^"]+)"/g;
  function budataRe() {
    BUDATA_RE.lastIndex = 0;
    return BUDATA_RE;
  }

  // src/domain/rescue/hrkill.js
  var SEED_FALLBACK = 200;
  var UPPER_SPAN = 2e3;
  async function findHighestVersion(seed, exists) {
    const start = seed && seed > 0 ? seed : SEED_FALLBACK;
    let lo, hi;
    if (await exists(start)) {
      lo = start;
      hi = start + UPPER_SPAN;
    } else {
      lo = 1;
      hi = start - 1;
      if (hi < lo) return { ok: false, reason: "seed_missing" };
    }
    let last = null;
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (await exists(mid)) {
        last = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (last == null) return { ok: false, reason: "none_found" };
    const srv = await exists(last);
    if (!srv) return { ok: false, reason: "verify_failed" };
    return { ok: true, version: last, server: srv };
  }
  function hrkillFileName(v) {
    return "hrkill_unsign-1.0.0." + v + ".exe";
  }
  function hrkillUrl(server, v) {
    return "https://" + server + ".huorong.cn/hrkill/" + hrkillFileName(v);
  }
  var VERSION_RE = /hrkill_unsign-1\.0\.0\.(\d+)\.exe$/i;
  function parseHrkillVersion(url) {
    const m = VERSION_RE.exec(url || "");
    return m ? parseInt(m[1], 10) : null;
  }

  // src/domain/rescue/msert.js
  var MSERT_PAGE = "https://learn.microsoft.com/en-us/defender-endpoint/safety-scanner-download";
  var MSERT_TEXT_64 = "Download Microsoft Safety Scanner (64-bit)";
  function parseMsertUrl(html) {
    if (!html || typeof html !== "string") return "";
    const at = html.indexOf(MSERT_TEXT_64);
    if (at < 0) return "";
    const head = html.slice(Math.max(0, at - 2e3), at);
    const reTag = /<a\b([^>]*)>/g;
    let tag = null, m;
    while (m = reTag.exec(head)) tag = m[1];
    if (!tag) return "";
    const h = /\bhref\s*=\s*"([^"]*)"/i.exec(tag) || /\bhref\s*=\s*'([^']*)'/i.exec(tag);
    if (!h) return "";
    let url = h[1].trim();
    if (url.charAt(0) === "/") url = "https://learn.microsoft.com" + url;
    if (url.indexOf("http://") === 0 || url.indexOf("https://") === 0) return url;
    return "";
  }

  // src/app/rescue/index.js
  var SF_360_SOURCES = [
    { name: "官网", url: "https://weishi.360.cn/jijiuxiang/index.html" },
    { name: "软件宝库", url: "https://baoku.360.cn/aqsd/221.html" }
  ];
  var SF_HRKILL_SERVERS = ["down3", "down7", "update", "down2", "down-tencent"];
  var HTML_TIMEOUT_MS = 15e3;
  var PROBE_TIMEOUT_MS2 = 6e3;
  function createRescue(env) {
    const doFetch = env.fetch;
    const downloads = env.downloads;
    const runtime = env.runtime;
    const schedule = env.setTimeout;
    const unschedule = env.clearTimeout;
    const AbortCtl = env.AbortController;
    const atobFn = env.atob;
    const TextDecoderCtor = env.TextDecoder;
    const UA = env.ua;
    async function fetchHtml(url) {
      try {
        const ctrl = new AbortCtl();
        const t = schedule(function() {
          ctrl.abort();
        }, HTML_TIMEOUT_MS);
        const resp = await doFetch(url, { headers: { "User-Agent": UA }, signal: ctrl.signal });
        unschedule(t);
        const bytes = new Uint8Array(await resp.arrayBuffer());
        let text = "";
        try {
          text = new TextDecoderCtor("utf-8").decode(bytes);
        } catch (e) {
        }
        if (!text) return "";
        if (/\uFFFD/.test(text) && /[\u0080-\u00ff]/.test(text)) {
          try {
            text = new TextDecoderCtor("gbk").decode(bytes);
          } catch (e2) {
          }
        }
        return text;
      } catch (e) {
        return "";
      }
    }
    function extractCandidates(sourceName, html) {
      const out = [];
      if (!html) return out;
      const bitsText = function(x) {
        return x === 0 ? "32位" : x === 64 ? "64位" : "未知";
      };
      const rePath = pathRe();
      let m;
      while (m = rePath.exec(html)) {
        const prefix = m[1] || "";
        const fname = m[2];
        if (!prefix) continue;
        const url = normalize360Url(prefix + fname);
        const p = parse360Name(fname);
        if (!p) continue;
        out.push({ source: sourceName, url, x: p.bits, yyyy: p.build, name: fname, bits: bitsText(p.bits) });
      }
      const reBu = budataRe();
      while (m = reBu.exec(html)) {
        const url = decode360Budata(m[1], atobFn, TextDecoderCtor);
        if (!url) continue;
        const fm = /\/([^/]+\.zip)$/i.exec(url);
        if (!fm) continue;
        const p = parse360Name(fm[1]);
        if (!p) continue;
        out.push({ source: sourceName, url, x: p.bits, yyyy: p.build, name: fm[1], bits: bitsText(p.bits) });
      }
      return out;
    }
    async function fetch360() {
      const all = [];
      for (let i = 0; i < SF_360_SOURCES.length; i++) {
        const src = SF_360_SOURCES[i];
        const html = await fetchHtml(src.url);
        const cands = extractCandidates(src.name, html);
        for (let j = 0; j < cands.length; j++) all.push(cands[j]);
      }
      const uniq = {};
      for (let i = 0; i < all.length; i++) {
        const c = all[i];
        const k = c.url.toLowerCase();
        if (!uniq[k]) {
          uniq[k] = c;
          uniq[k].sources = [c.source];
        } else if (uniq[k].sources.indexOf(c.source) < 0) uniq[k].sources.push(c.source);
      }
      const list = [];
      for (const key in uniq) {
        if (Object.prototype.hasOwnProperty.call(uniq, key)) list.push(uniq[key]);
      }
      const c64 = list.filter(function(c) {
        return c.x === 64;
      }).sort(function(a, b) {
        return b.yyyy - a.yyyy;
      });
      if (c64.length) {
        const best = c64[0];
        return { ok: true, url: best.url, filename: best.name, fallback: false };
      }
      return { ok: false, reason: "no_candidate" };
    }
    async function versionExists(v) {
      const checks = SF_HRKILL_SERVERS.map(function(server) {
        const url = hrkillUrl(server, v);
        return (async function() {
          try {
            const ctrl = new AbortCtl();
            const t = schedule(function() {
              ctrl.abort();
            }, PROBE_TIMEOUT_MS2);
            const resp = await doFetch(url, { method: "HEAD", signal: ctrl.signal });
            unschedule(t);
            if (resp.status === 200) return server;
            if (resp.status === 404) return null;
            const ctrl2 = new AbortCtl();
            const t2 = schedule(function() {
              ctrl2.abort();
            }, PROBE_TIMEOUT_MS2);
            const r2 = await doFetch(url, { method: "GET", headers: { "Range": "bytes=0-0" }, signal: ctrl2.signal });
            unschedule(t2);
            if (r2.status === 200 || r2.status === 206) return server;
            return null;
          } catch (e) {
            return null;
          }
        })();
      });
      const results = await Promise.all(checks);
      for (let i = 0; i < results.length; i++) if (results[i]) return results[i];
      return null;
    }
    async function fetchHrkill(seedVersion) {
      const r = await findHighestVersion(seedVersion, versionExists);
      if (!r.ok) return { ok: false, reason: r.reason };
      return {
        ok: true,
        url: hrkillUrl(r.server, r.version),
        filename: hrkillFileName(r.version),
        fallback: false
      };
    }
    async function resolveFwlink(url) {
      if (!url) return "";
      const ok = function(u) {
        return typeof u === "string" && /^https:\/\/definitionupdates\.microsoft\.com\//i.test(u) ? u : "";
      };
      try {
        const ctrl = new AbortCtl();
        const t = schedule(function() {
          ctrl.abort();
        }, PROBE_TIMEOUT_MS2);
        const resp = await doFetch(url, { method: "HEAD", redirect: "follow", signal: ctrl.signal });
        unschedule(t);
        const hit = ok(resp && resp.url);
        if (hit) return hit;
      } catch (e) {
      }
      try {
        const ctrl2 = new AbortCtl();
        const t2 = schedule(function() {
          ctrl2.abort();
        }, PROBE_TIMEOUT_MS2);
        const resp2 = await doFetch(url, { redirect: "follow", signal: ctrl2.signal });
        const hit2 = ok(resp2 && resp2.url);
        try {
          ctrl2.abort();
        } catch (e3) {
        }
        unschedule(t2);
        return hit2;
      } catch (e2) {
        return "";
      }
    }
    function msertX86(url) {
      return String(url || "").replace("arch=amd64", "arch=x86");
    }
    async function fetchMsert(fallbackDirect) {
      const html = await fetchHtml(MSERT_PAGE);
      const fwlink = parseMsertUrl(html);
      const direct = await resolveFwlink(fwlink);
      const url = direct || String(fallbackDirect || "");
      if (!url) return { ok: false, reason: "no_candidate" };
      return { ok: true, url, url32: msertX86(url), filename: "msert.exe", fallback: !direct };
    }
    function startDownload(url, filename) {
      return new Promise(function(resolve) {
        try {
          downloads.download({ url, filename, conflictAction: "uniquify" }, function() {
            const err = runtime && runtime.lastError;
            resolve(err ? err.message || "download_failed" : null);
          });
        } catch (e) {
          resolve(e && e.message || "download_failed");
        }
      });
    }
    function fallbackName(tool, fallbackUrl) {
      if (tool === "hrkill") {
        return hrkillFileName(parseHrkillVersion(fallbackUrl) || 172);
      }
      if (tool === "msert") return "msert.exe";
      return fallbackUrl.split("/").pop() || "360系统急救箱.zip";
    }
    function withAlt(tool, res) {
      if (tool === "msert" && res && res.url && !res.url32) res.url32 = msertX86(res.url);
      return res;
    }
    async function handle(msg) {
      const tool = msg && msg.tool;
      const fallbackUrl = msg && msg.fallbackUrl || "";
      try {
        let res;
        if (tool === "360") {
          res = await fetch360();
        } else if (tool === "hrkill") {
          const seed = parseHrkillVersion(fallbackUrl) || 200;
          res = await fetchHrkill(seed);
        } else if (tool === "msert") {
          res = await fetchMsert(fallbackUrl);
        } else {
          return { ok: false, error: "unknown_tool" };
        }
        if (res.ok) {
          const err = await startDownload(res.url, res.filename);
          if (err) res.downloadError = err;
          return withAlt(tool, res);
        }
        if (fallbackUrl) {
          const fname = fallbackName(tool, fallbackUrl);
          try {
            await startDownload(fallbackUrl, fname);
          } catch (e) {
          }
          return withAlt(tool, { ok: true, url: fallbackUrl, filename: fname, fallback: true, reason: res.reason || "fetch_failed" });
        }
        return { ok: false, error: res.reason || "fetch_failed" };
      } catch (e) {
        if (fallbackUrl) {
          const fname = tool === "msert" ? "msert.exe" : fallbackUrl.split("/").pop() || "rescue.bin";
          try {
            await startDownload(fallbackUrl, fname);
          } catch (e2) {
          }
          return withAlt(tool, { ok: true, url: fallbackUrl, filename: fname, fallback: true, reason: "exception" });
        }
        return { ok: false, error: e && e.message || "exception" };
      }
    }
    return {
      handle,
      // 以下四个只给测试用：差分要逐字段比对中间产物，而不是只看最终回包
      _extractCandidates: extractCandidates,
      _fetch360: fetch360,
      _fetchHrkill: fetchHrkill,
      _fetchMsert: fetchMsert,
      _resolveFwlink: resolveFwlink,
      _msertX86: msertX86,
      _versionExists: versionExists
    };
  }

  // src/app/resolver/index.js
  var resolver_exports = {};
  __export(resolver_exports, {
    RESOLVER_DEDUPE_MS: () => RESOLVER_DEDUPE_MS,
    RESOLVER_TIMEOUT_MS: () => RESOLVER_TIMEOUT_MS,
    createResolverFollow: () => createResolverFollow
  });

  // src/domain/resolver/looks-payload.js
  function looksLikePayload(url, classifyLink) {
    const u = String(url || "");
    if (/\.(exe|msi|zip|rar|7z|iso|img|apk|bat|cmd|scr|vbs|jar|dmg|pkg|tgz|tar|gz)(\?|#|$)/i.test(u)) return true;
    try {
      const t = classifyLink ? classifyLink(u) : "other";
      if (t === "exec" || t === "archive" || t === "cloud") return true;
      return /(\/dsluc|\/dsnw|\/dl\/|\/go\/|\/down(load)?\/|type=download)/i.test(u);
    } catch (e) {
      return false;
    }
  }
  function isSameSite(hitHost, fromReg, regOf) {
    if (!hitHost) return false;
    const hitReg = regOf(hitHost);
    return !!(hitReg && fromReg && hitReg === fromReg);
  }

  // src/app/resolver/follow.js
  var RESOLVER_TIMEOUT_MS = 5e3;
  var RESOLVER_DEDUPE_MS = 60 * 1e3;
  function createResolverFollow(env) {
    const webRequest = env.webRequest;
    const now = env.now || function() {
      return Date.now();
    };
    const settingsPeek = env.settingsPeek || function() {
      return null;
    };
    const parseHost = env.parseHost;
    const regDomain = env.regDomain;
    const learn = env.learn;
    const notifyTab = env.notifyTab;
    const redirectLearnCandidate2 = env.redirectLearnCandidate;
    const resolveByFetch = env.resolveByFetch || function() {
      return Promise.resolve("");
    };
    const log = env.log || function() {
    };
    const probes = /* @__PURE__ */ new Map();
    const recent = /* @__PURE__ */ new Map();
    function regOf(host) {
      try {
        return regDomain(String(host || "").toLowerCase());
      } catch (e) {
        return "";
      }
    }
    function end() {
      return false;
    }
    function isProbe() {
      return false;
    }
    function recordResult(abs, fromHost, fromReg, srcTabId, rawHit) {
      let hitHost = String(rawHit || "").toLowerCase();
      let hitUrl = hitHost ? "https://" + hitHost + "/" : "";
      if (hitHost && isSameSite(hitHost, fromReg, regOf)) {
        log("[resolver] 同域命中已忽略：" + hitHost + "（起点 " + abs + "，fetch）");
        hitHost = "";
        hitUrl = "";
      }
      if (!hitHost) {
        log("[resolver] 未命中/超时（fetch）：" + abs);
        return false;
      }
      try {
        learn(hitHost, { filename: "", from: fromHost, via: "resolver" });
      } catch (e) {
      }
      if (srcTabId != null) {
        try {
          notifyTab(srcTabId, { type: "sf-resolver-hit", host: hitHost, url: hitUrl || "", from: fromHost });
        } catch (e) {
        }
      }
      log("[resolver] 命中 " + hitHost + "（fetch），来源 " + abs);
      return true;
    }
    function follow(url, srcTabId) {
      try {
        const sc = settingsPeek();
        if (sc && sc.resolverFollow === false) return { ok: false, reason: "disabled" };
      } catch (e) {
      }
      let abs = "";
      try {
        abs = new URL(String(url || "")).href;
      } catch (e) {
        return { ok: false, reason: "bad-url" };
      }
      if (!/^https?:/i.test(abs)) return { ok: false, reason: "not-http" };
      const t = now();
      const prev = recent.get(abs);
      if (prev && t - prev < RESOLVER_DEDUPE_MS) return { ok: true, skipped: "recent" };
      recent.set(abs, t);
      recent.forEach(function(ts, k) {
        if (t - ts > RESOLVER_DEDUPE_MS) recent.delete(k);
      });
      const fromHost = parseHost(abs);
      const fromReg = regOf(fromHost);
      if (!fromHost || !fromReg) return { ok: false, reason: "bad-host" };
      const src = srcTabId == null ? null : srcTabId;
      try {
        Promise.resolve(resolveByFetch(abs)).then(function(rawHit) {
          try {
            recordResult(abs, fromHost, fromReg, src, rawHit);
          } catch (e) {
          }
        }).catch(function() {
          log("[resolver] 未命中/超时（fetch 异常）：" + abs);
        });
      } catch (e) {
        return { ok: false, reason: "fetch-failed" };
      }
      return { ok: true, started: true, via: "fetch" };
    }
    function install() {
      try {
        if (webRequest && webRequest.onBeforeRedirect) {
          webRequest.onBeforeRedirect.addListener(function(d) {
            if (!redirectLearnCandidate2) return;
            let c = null;
            try {
              c = redirectLearnCandidate2(d);
            } catch (e) {
              c = null;
            }
            if (!c) return;
            log("[dl-learn] 302 提前学习 " + c.url + " → " + c.redirectUrl);
            try {
              learn(c.url, { from: c.from, via: "before-redirect" });
            } catch (e) {
            }
          }, { urls: ["<all_urls>"] }, []);
        }
      } catch (e) {
      }
    }
    return {
      follow,
      end,
      install,
      isProbe,
      // 测试用
      _probes: probes,
      _recent: recent
    };
  }

  // src/data/intel-vt-tiers.js
  var VT_TOP_NAMES = [
    "BitDefender",
    "Kaspersky",
    "ESET",
    "Fortinet",
    "Sophos",
    "Google Safe Browsing",
    "Dr.Web",
    "Emsisoft",
    "G-Data",
    "VIPRE",
    "Webroot",
    "Quick Heal",
    "Yandex Safebrowsing",
    "AlienVault",
    "Juniper Networks",
    "LevelBlue",
    "EmergingThreats",
    "URLhaus",
    "Phishtank",
    "OpenPhish",
    // 2026-12-27：以下 5 个主流引擎按顶级档计（两家检出即「请提高警惕」）
    "Avast",
    "AVG",
    "Avira",
    "F-Secure",
    "WithSecure"
  ];
  var VT_SECOND_NAMES = [
    "alphaMountain.ai",
    "Cluster25",
    "CRDF",
    "CyRadar",
    "Forcepoint ThreatSeeker",
    "Lionic",
    "Rising",
    "Seclookup",
    "SOCRadar",
    "URLQuery",
    "DNS8",
    "Gridinsoft",
    "Abusix",
    "Acronis",
    "ADMINUSLabs",
    "AILabs (MONITORAPP)",
    "Antiy-AVL",
    "BlockList",
    "Blueliv",
    "Certego",
    "Chong Lua Dao",
    "CINS Army",
    "CTX AI",
    "Cyble",
    "desenmascara.me",
    "ESTsecurity",
    "GreenSnow",
    "Heimdal Security",
    "IPsum",
    "Malwared",
    "MalwarePatrol",
    "Phishing Database",
    "PREBYTES",
    "Quttera",
    "Sangfor",
    "Scantitan",
    "SCUMWARE.org",
    "StopForumSpam",
    "Sucuri SiteCheck",
    "ThreatHive",
    "Viettel Threat Intelligence",
    "ViriBack",
    "VX Vault",
    "ZeroCERT",
    "0xSI_f33d",
    "AlphaSOC",
    "ArcSight Threat Intelligence",
    "AutoShun",
    "Bfore.Ai PreCrime",
    "ChainPatrol",
    "Criminal IP",
    "CSIS Security Group",
    "Cyan",
    "Ermes",
    "Fortra",
    "GCP Abuse Intelligence",
    "GreyNoise",
    "Guardpot",
    "Hunt.io Intelligence",
    "K7AntiVirus",
    "Lumu",
    "MalwareURL",
    "Mimecast",
    "Netcraft",
    "Orcapot",
    "PhishFort",
    "PrecisionSec",
    "SafeToOpen",
    "Sansec eComscan",
    "Snort IP sample list",
    "Synthient",
    "Xcitium Verdict Cloud",
    "ZeroFox",
    // 2026-12-27：补录 4 个二级引擎与 1 个别名（原表未覆盖）：
    //   单独检出只记研判、不触发警示，需 3 家二级或 1 家顶级才升级；
    //   与顶级 / 二级 / 小众已有条目去重后再写入（Sangfor 原已在表内）。
    "Huorong",
    "火绒",
    "Elastic",
    "Cynet",
    "深信服"
  ];
  var VT_NICHE_NAMES = [
    "Bkav",
    "Blueliv",
    "CINS Army",
    "IPsum",
    "Malwared",
    "SCUMWARE.org",
    "StopForumSpam",
    "ViriBack",
    "VX Vault",
    "0xSI_f33d",
    "AutoShun",
    "Guardpot",
    "Orcapot",
    "Snort IP sample list",
    "Synthient"
  ];

  // src/domain/intel-threat/vt-engines.js
  function vtNormEngine(s) {
    return String(s || "").toLowerCase().replace(/[\s._\-()（）]/g, "");
  }
  var TOP_SET = new Set(VT_TOP_NAMES.map(vtNormEngine));
  var SECOND_SET = new Set(VT_SECOND_NAMES.map(vtNormEngine));
  var NICHE_SET = new Set(VT_NICHE_NAMES.map(vtNormEngine));
  var TIER_RANK = { top: 0, second: 1, niche: 2, other: 3 };
  function classifyEngines(lastResults) {
    if (!lastResults || typeof lastResults !== "object") return null;
    const hits = { top: [], second: [], niche: [], other: [] };
    const engines = [];
    const seen = /* @__PURE__ */ new Set();
    Object.keys(lastResults).forEach(function(k) {
      const v = lastResults[k] || {};
      const cat = String(v.category || "").toLowerCase();
      if (cat !== "malicious" && cat !== "suspicious") return;
      const name = String(v.engine_name || k || "").trim();
      if (!name) return;
      const n = vtNormEngine(name);
      if (seen.has(n)) return;
      seen.add(n);
      let tier = "other";
      if (TOP_SET.has(n)) {
        hits.top.push(name);
        tier = "top";
      } else if (NICHE_SET.has(n)) {
        hits.niche.push(name);
        tier = "niche";
      } else if (SECOND_SET.has(n)) {
        hits.second.push(name);
        tier = "second";
      } else hits.other.push(name);
      engines.push({ n: name, t: tier, r: String(v.result || "").trim(), c: cat });
    });
    engines.sort(function(a, b) {
      const d = (TIER_RANK[a.t] || 0) - (TIER_RANK[b.t] || 0);
      return d !== 0 ? d : String(a.n).localeCompare(String(b.n));
    });
    let level = "fp";
    if (hits.top.length >= 2) level = "alert";
    else if (hits.top.length === 1 || hits.second.length >= 3) level = "caution";
    return { level, hits, engines };
  }

  // src/domain/intel-threat/date.js
  function fmtIntelDate(v) {
    const s = String(v || "").trim();
    if (!s) return "";
    const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    const t = Date.parse(s);
    if (isFinite(t)) {
      try {
        return new Date(t).toISOString().slice(0, 10);
      } catch (e) {
      }
    }
    return s.slice(0, 20);
  }

  // src/domain/intel-threat/url-id.js
  function urlIdOf(str, btoaFn) {
    try {
      const bytes = new TextEncoder().encode(String(str));
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoaFn(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    } catch (e) {
      return null;
    }
  }

  // src/entries/background.js
  var API = {
    /* 4.2：下载判定的三个纯策略模型 + 补齐的闸门状态机 */
    createDownloadPolicy,
    createAnalysisGate,
    url: { hostOf, originOfUrl, fileOfUrl, isLowRiskAsset, hasBidiControl, isLureFilename },
    limits: {
      STRONG_MATCH_MS,
      STRONG_RECENT_MS,
      STRONG_MAX,
      GESTURE_FRESH_MS,
      GESTURE_ANALYSIS_MS,
      AUTH_GESTURE_TTL_MS,
      NAV_INTENT_MS,
      GRACE_MS,
      GRACE_MAX,
      GESTURE_KEEP_MS,
      GRANT_KEEP_MS,
      PENDING_KEEP_MS,
      AUTH_PASS_TTL_MS,
      SITE_FIRST_MAX,
      SITE_FIRST_TTL
    },
    /* 5.6：拦截「决策」（纯判决）。动作仍在 background.js —— 这里只给判定，不动手。 */
    GUARD: {
      judgeAutoDownload,
      judgeMainDownload,
      judgeSourceStage,
      AUTO_ACTION,
      MAIN_ACTION
    },
    /* 5.4：标签页域（授权生命周期 / 状态清理） */
    TABS: tabs_exports,
    /* 5.1 / 5.2：消息 Schema 与单一路由器 */
    MSG: {
      INBOUND,
      OUTBOUND,
      ALL,
      BY_TYPE,
      INBOUND_TYPES,
      OUTBOUND_TYPES,
      HANDLERS,
      BY_HANDLER
    },
    createMessageRouter,
    /* 5.12：消息处理组工厂（一组一个文件，彼此零 import） */
    HANDLERS: handlers_exports,
    /* 2026-12-29：自动上报（纯域逻辑 + 后台编排 + 复用反馈端点/密钥） */
    AUTO_REPORT: auto_report_exports,
    /* 2026-12-30：网络级硬拦截编排工厂（规则计算在 domain/net-block，DNR 端口由 background 注入） */
    NET_BLOCK: net_block_exports,
    REPORT_CONFIG: {
      endpointCodes: SERP_REPORT_ENDPOINT_CODES,
      secretCodes: SERP_REPORT_SECRET_CODES
    },
    /* 5.17：后台语言层工厂（storage.sync.uiLang → 通知 / 横幅文案） */
    createBgI18n,
    /* 5.18：威胁情报 provider 域（四源装配 + 纯判定） */
    INTEL_THREAT: intel_threat_exports,
    INTEL_THREAT_PURE: {
      classifyEngines,
      fmtIntelDate,
      urlIdOf,
      vtNormEngine
    },
    /* 5.20：急救工具直链（360 页面解析 + 火绒二分） */
    RESCUE: rescue_exports,
    RESCUE_PURE: {
      parseHrkillVersion,
      parse360Name,
      decode360Budata,
      parseMsertUrl
    },
    /* 5.20：解析器跟随（纯判定 + 编排工厂） */
    RESOLVER: resolver_exports,
    RESOLVER_PURE: { looksLikePayload, isSameSite },
    createDebouncedBroadcast,
    /* 5.3：自动更新域（版本比较 / 名单识别是纯逻辑；其余是 app 编排工厂） */
    AUTO_VERSION: { normTag, cmpVersion },
    // 旧：AUTO_CLOUD_PURE: { extractDomains: extractDomains, sameList: sameList, normalizeCorrectSites: normalizeCorrectSites },
    AUTO_CLOUD_PURE: {
      extractDomains,
      sameList,
      normalizeCorrectSites,
      cloudDateOf,
      cloudVersionOf,
      cloudVersionOlder,
      cloudStoredVersion
    },
    AUTO: autoupdate_exports,
    /* 5.4：闹钟域 + 通知域 */
    ALARMS: alarms_exports,
    NOTIFY: notify_exports,
    /* 5.5：情报源域 + 布隆位图的 IndexedDB 端口 */
    INTEL: intel_exports,
    /* 5.7：拦截动作（只动手，不判该不该拦） */
    DLACT: download_exports,
    /* 5.8：自动学习的下载黑名单（纯计算在 domain，编排在 app） */
    DLBL: dl_learn_exports,
    BRANDPOOL: brand_pool_exports,
    /* 2026-12-27：按 tab 的顶级导航短链（内存 Map；只输出少量跳转元数据） */
    BEHAVIOR_CHAIN: behavior_chain_exports,
    DLBL_PURE: {
      urlsInText,
      urlsFromB64,
      b64Urls,
      looksRedirectEndpoint,
      decodeRedirectTarget,
      redirectLearnCandidate,
      isSharedStorageHost,
      keyFor,
      DL_BL_TTL,
      DL_BL_TTL_SHARED,
      DL_BL_MAX,
      DL_BL_SNIFF_PROMOTE_HITS,
      isHardBlockableEntry,
      pruneBlacklist
    },
    /* 5.9：ICP 备案核验（协议表 + 缓存/限流判定 + 对冲编排） */
    ICP: icp_exports,
    ICP_PURE: {
      ICP_PROVIDERS,
      ICP_TTL_OK,
      ICP_TTL_FAIL,
      ICP_CACHE_MAX,
      isFresh,
      evictionKey,
      admit
    },
    /* 5.9：统计域（纯计算 + 唯一读写出口） */
    STATS: stats_exports,
    STATS_PURE: {
      applyDetected,
      bumpBlocks
    },
    /* 5.10：会话状态域（纯判定 / 状态转移 + storage.session 读写出口） */
    TABSTATE: tabstate_exports,
    TABSTATE_PURE: {
      normalizeState,
      isTainted,
      setDanger,
      markTainted,
      release,
      clearChain,
      dropTab,
      chainTo,
      dropIfHostChanged,
      sourceHostOf
    },
    /* 5.13：返回来源页域（唯一对照表出口 + 关闭编排） */
    TABRETURN: tabreturn_exports,
    /* 5.13：主机名归一（与 download/RDAP/ICP 共用同一份实现） */
    NET_PURE: {
      hostOf,
      stripWww,
      registrableDomain
    },
    /* 5.10：域名年龄（RDAP 解析 + 缓存 / 查询） */
    RDAP: rdap_exports,
    RDAP_PURE: { daysFromRdap },
    /* 5.11：设置域（默认值 + 合并 / 失效判据 + 唯一读出口） */
    SETTINGS: settings_exports,
    SETTINGS_PURE: {
      DEFAULTS,
      mergeSettings,
      applyLists,
      LOCAL_SETTING_KEYS,
      shouldInvalidate
    },
    decryptCloudEnvelope,
    createIdbStore
  };
  return __toCommonJS(background_exports);
})();
var SF_BG = SFBundleBackground.API;
if (typeof self !== 'undefined') self.SF_BG = SF_BG;
if (typeof window !== 'undefined') window.SF_BG = SF_BG;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_BG;
