/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/resolver.js（+ src/domain/discovery/**、src/platform/net.js、src/i18n/{message,narrate}）
 *    构建：node build/build.mjs
 *    版本：2.17.12
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleResolver = (() => {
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

  // src/entries/resolver.js
  var resolver_exports = {};
  __export(resolver_exports, {
    API: () => API
  });

  // src/domain/discovery/limits.js
  var LIMITS = {
    MAX_DEPTH: 3,
    // 页面本身 depth=0，最多向下 3 层
    MAX_TOTAL_RESOURCES: 20,
    // 整个解析最多处理的资源数（含页面本身）
    MAX_TXT_SIZE: 256 * 1024,
    // .txt 最大下载 256KB
    PER_RESOURCE_TIMEOUT: 2e3,
    // 单资源 fetch 超时
    TOTAL_TIMEOUT: 5e3,
    // 整个 Resolver 总超时
    MAX_REDIRECTS: 5,
    // HTTP 30x 最长跟随
    MAX_TXT_RECURSION: 2,
    // .txt → .txt 递归层数
    MAX_REDIRECT_PROBES: 10
    // 跳转链探测最大探针数
  };
  var RESOURCE_TYPES = {
    HTML: "html",
    SCRIPT_INLINE: "script_inline",
    META_REFRESH: "meta_refresh",
    IFRAME: "iframe",
    TXT: "txt",
    JSON: "json",
    ARCHIVE: "archive",
    EXECUTABLE: "executable",
    REDIRECT_PROBE: "redirect_probe",
    REDIRECT: "redirect",
    UNKNOWN: "unknown"
  };
  var SOURCE_TYPES = {
    PAGE_ROOT: "page_root",
    A_HREF: "a_href",
    INLINE_SCRIPT: "inline_script",
    META_REFRESH: "meta_refresh",
    IFRAME_SRC: "iframe_src",
    TXT_CONTENT: "txt_content",
    REDIRECT: "redirect",
    STRING_LITERAL: "string_literal",
    PAGE_TEXT: "html_text",
    SCRIPT_PROBE: "script_probe"
  };

  // src/kernel/data-source.js
  function resolve() {
    if (typeof window !== "undefined" && window.SF_IOCS) return window.SF_IOCS;
    if (typeof self !== "undefined" && self.SF_IOCS) return self.SF_IOCS;
    if (typeof module !== "undefined" && module && typeof module.require === "function") {
      try {
        return module.require("./iocs");
      } catch (e) {
      }
    }
    return {};
  }
  var DATA = resolve();

  // src/domain/discovery/ext-lists.js
  var FALLBACK_EXEC = ["exe", "msi", "scr", "bat", "cmd", "com", "pif", "vbs", "ps1", "jar", "lnk", "cpl", "wsf", "hta", "dll", "sys"];
  var FALLBACK_ARCHIVE = ["zip", "rar", "7z", "gz", "tar", "iso", "img", "tgz", "bz2", "xz", "z", "cab", "arj", "lzh", "zst", "apk"];
  var FALLBACK_TXT = ["txt", "text", "log", "csv"];
  var FALLBACK_JSON = ["json"];
  var FALLBACK_CLOUD = ["pan.baidu.com", "aliyundrive.com", "lanzou", "quark.cn", "115.com", "ctfile", "cowtransfer", "weiyun", "123pan"];
  function execExts() {
    return DATA.EXEC_EXTENSIONS || FALLBACK_EXEC;
  }
  function archiveExts() {
    return DATA.ARCHIVE_EXTENSIONS || FALLBACK_ARCHIVE;
  }
  function txtExts() {
    return DATA.TEXT_EXTENSIONS || FALLBACK_TXT;
  }
  function jsonExts() {
    return DATA.JSON_EXTENSIONS || FALLBACK_JSON;
  }
  function fallbackClassify(href) {
    if (!href || typeof href !== "string") return "other";
    const h = href.toLowerCase().split(/[?#]/)[0];
    for (const e of execExts()) if (h.endsWith("." + e)) return "exec";
    for (const e of archiveExts()) if (h.endsWith("." + e)) return "archive";
    for (const c of FALLBACK_CLOUD) if (h.indexOf(c) !== -1) return "cloud";
    if (/download|down|\u4e0b\u8f7d/i.test(href)) return "download";
    return "other";
  }
  function classifyLink(href) {
    const fn = DATA.classifyLink;
    return typeof fn === "function" ? fn(href) : fallbackClassify(href);
  }
  function isDownloadLink(href) {
    const c = classifyLink(href);
    return c === "exec" || c === "archive" || c === "cloud" || c === "download";
  }

  // src/domain/discovery/url-tools.js
  function normalizeKey(url) {
    try {
      const u = new URL(url);
      u.hash = "";
      return u.href.toLowerCase();
    } catch (e) {
      return (url || "").replace(/#.*$/, "").toLowerCase();
    }
  }
  function extractExt(url) {
    try {
      const p = new URL(url).pathname.toLowerCase();
      if (p.endsWith(".tar.gz")) return ".tar.gz";
      if (p.endsWith(".tar.bz2")) return ".tar.bz2";
      if (p.endsWith(".tar.xz")) return ".tar.xz";
      const m = p.match(/\.([a-z0-9]+)$/i);
      return m ? "." + m[1].toLowerCase() : "";
    } catch (e) {
      return "";
    }
  }
  function isCrossDomain(u1, u2) {
    try {
      return new URL(u1).hostname !== new URL(u2).hostname;
    } catch (e) {
      return true;
    }
  }
  function resolveUrl(rawUrl, baseUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return null;
    const t = rawUrl.trim();
    if (!t) return null;
    if (/^(javascript|data|mailto|tel|file|vbscript):/i.test(t)) return null;
    if (/^#/.test(t)) return null;
    try {
      const r = new URL(t, baseUrl);
      if (r.protocol !== "http:" && r.protocol !== "https:") return null;
      return r.href;
    } catch (e) {
      return null;
    }
  }
  function extKind(url) {
    const ext = extractExt(url).replace(/^\./, "");
    const a = archiveExts(), e = execExts(), t = txtExts(), j = jsonExts();
    if (a.indexOf(ext) !== -1) return "archive";
    if (e.indexOf(ext) !== -1) return "exec";
    if (t.indexOf(ext) !== -1) return "txt";
    if (j.indexOf(ext) !== -1) return "json";
    return "none";
  }
  function execAll(re, str) {
    const out = [];
    if (!str) return out;
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(str)) !== null) {
      out.push(m);
      if (m.index === re.lastIndex) re.lastIndex++;
    }
    return out;
  }

  // src/domain/discovery/graph.js
  function ResourceGraph(pageUrl) {
    this.pageUrl = (function() {
      try {
        return new URL(pageUrl).href;
      } catch (e) {
        return pageUrl;
      }
    })();
    try {
      this.pageDomain = new URL(pageUrl).hostname;
    } catch (e) {
      this.pageDomain = "";
    }
    this.nodes = {};
    this.downloadLinks = [];
    this.redirectChain = [];
    this.allUrls = [];
    this.totalResources = 0;
    this.maxDepth = 0;
    this._downloadSeen = /* @__PURE__ */ new Set();
  }
  ResourceGraph.prototype.addNode = function(node) {
    const key = normalizeKey(node.url);
    if (this.nodes[key]) return this.nodes[key];
    this.nodes[key] = node;
    this.totalResources = Object.keys(this.nodes).length;
    this.maxDepth = Math.max(this.maxDepth, node.depth || 0);
    this.allUrls.push(node.url);
    const kind = node.type;
    const isDl = kind === RESOURCE_TYPES.ARCHIVE || kind === RESOURCE_TYPES.EXECUTABLE || isDownloadLink(node.url);
    if (isDl && !this._downloadSeen.has(key)) {
      this._downloadSeen.add(key);
      this.downloadLinks.push({
        href: node.url,
        text: "",
        // 由入口层按 source 渲染（ADR-2）
        source: node.sourceType,
        depth: node.depth || 0,
        ext: node.metadata && node.metadata.ext || extractExt(node.url),
        crossDomain: !!(node.metadata && node.metadata.isCrossDomain)
      });
    }
    return node;
  };
  ResourceGraph.prototype.addRedirect = function(from, to, statusCode) {
    this.redirectChain.push({ from, to, statusCode });
  };
  ResourceGraph.prototype.getSummary = function() {
    return {
      pageUrl: this.pageUrl,
      totalResources: this.totalResources,
      maxDepth: this.maxDepth,
      downloadLinks: this.downloadLinks.length,
      redirectCount: this.redirectChain.length,
      archiveUrls: this.downloadLinks.filter(function(d) {
        return /\.(zip|rar|7z|gz|tar|iso|img|tgz|bz2|xz|cab|apk)(\?|#|$)/i.test(d.href);
      }).map(function(d) {
        return d.href;
      }),
      executableUrls: this.downloadLinks.filter(function(d) {
        return /\.(exe|msi|scr|bat|cmd|com|pif|vbs|ps1|jar|lnk|cpl|wsf|hta|dll|sys)(\?|#|$)/i.test(d.href);
      }).map(function(d) {
        return d.href;
      })
    };
  };

  // src/domain/discovery/patterns.js
  var LOCATION_PATTERNS = [
    /window\.location\s*=\s*["'`]([^"'`]+)["'`]/gi,
    /location\.href\s*=\s*["'`]([^"'`]+)["'`]/gi,
    /location\.assign\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/gi,
    /location\.replace\s*\(\s*["'`]([^"'`]+)["'`]\s*\)/gi,
    /window\.location\.href\s*=\s*["'`]([^"'`]+)["'`]/gi,
    /self\.location\s*=\s*["'`]([^"'`]+)["'`]/gi,
    /top\.location\s*=\s*["'`]([^"'`]+)["'`]/gi,
    /parent\.location\s*=\s*["'`]([^"'`]+)["'`]/gi
  ];
  var WINDOW_OPEN_PATTERN = /window\.open\s*\(\s*["'`]([^"'`]+)["'`]/gi;
  var FETCH_PATTERNS = [
    /fetch\s*\(\s*["'`]([^"'`]+)["'`]/gi,
    /axios\s*\(\s*["'`]([^"'`]+)["'`]/gi,
    /axios\.get\s*\(\s*["'`]([^"'`]+)["'`]/gi,
    /axios\.post\s*\(\s*["'`]([^"'`]+)["'`]/gi
  ];
  var DOWNLOAD_ATTR_PATTERN = /download\s*=\s*["'`]([^"'`]*)["'`]/gi;
  var NEW_URL_PATTERN = /new\s+URL\s*\(\s*["'`]([^"'`]+)["'`]/gi;
  var URL_PATTERN = /https?:\/\/[^\s<>"'`{}[\]|\\^\u4e00-\u9fff]+/gi;
  var AE_EXTS = (function() {
    try {
      return [].concat(archiveExts(), execExts());
    } catch (e) {
      return [];
    }
  })();
  var EXT_ALT = AE_EXTS.map(function(e) {
    return e.replace(/^\./, "");
  }).join("|");
  var STRING_URL_PATTERN = new RegExp(
    `['"](https?://[^'"]*\\.(` + EXT_ALT + `)(?:[\\?&#]|$))['"]`,
    "gi"
  );
  var ARCHIVE_URL_PATTERN = new RegExp(
    'https?:\\/\\/[^\\s<>"]*\\.(' + EXT_ALT + `)(?:[\\?&#>"'<]|\\s|$)`,
    "gi"
  );
  function extractStringLiterals(code) {
    const lits = [];
    const MIN = 5;
    const patterns = [/'([^'\\]*(?:\\.[^'\\]*)*)'/g, /"([^"\\]*(?:\\.[^"\\]*)*)"/g, /`([^`\\]*(?:\\.[^`\\]*)*)`/g];
    patterns.forEach(function(p) {
      execAll(p, code).forEach(function(m) {
        if (m[1].length > MIN) lits.push(m[1]);
      });
    });
    return lits;
  }

  // src/domain/discovery/resolvers.js
  function makeChild(url, forcedType, sourceType, parent, ctx) {
    let kind = forcedType || RESOURCE_TYPES.UNKNOWN;
    const ext = extractExt(url);
    const xdom = isCrossDomain(url, ctx.pageUrl);
    if (kind === RESOURCE_TYPES.UNKNOWN) {
      const k = extKind(url);
      if (k === "txt") kind = RESOURCE_TYPES.TXT;
      else if (k === "json") kind = RESOURCE_TYPES.JSON;
      else if (k === "archive") kind = RESOURCE_TYPES.ARCHIVE;
      else if (k === "exec") kind = RESOURCE_TYPES.EXECUTABLE;
    }
    return {
      url,
      parentUrl: parent.url,
      depth: (parent.depth || 0) + 1,
      type: kind,
      sourceType,
      metadata: { ext, isCrossDomain: xdom }
    };
  }
  function resolveScript(node, ctx) {
    const out = [];
    const scriptText = node.metadata && node.metadata.scriptText || "";
    if (!scriptText || scriptText.length < 3) return out;
    const pageUrl = node.parentUrl || ctx.pageUrl;
    const found = /* @__PURE__ */ new Set();
    function add(u) {
      const a = resolveUrl(u, pageUrl);
      if (a) found.add(a);
    }
    LOCATION_PATTERNS.forEach(function(p) {
      execAll(p, scriptText).forEach(function(m) {
        add(m[1]);
      });
    });
    execAll(WINDOW_OPEN_PATTERN, scriptText).forEach(function(m) {
      add(m[1]);
    });
    FETCH_PATTERNS.forEach(function(p) {
      execAll(p, scriptText).forEach(function(m) {
        add(m[1]);
      });
    });
    execAll(DOWNLOAD_ATTR_PATTERN, scriptText).forEach(function(m) {
      if (m[1] && m[1].indexOf("/") !== -1) add(m[1]);
    });
    execAll(NEW_URL_PATTERN, scriptText).forEach(function(m) {
      add(m[1]);
    });
    execAll(STRING_URL_PATTERN, scriptText).forEach(function(m) {
      add(m[1]);
    });
    extractStringLiterals(scriptText).forEach(function(lit) {
      execAll(URL_PATTERN, lit).forEach(function(m) {
        add(m[0]);
      });
    });
    found.forEach(function(url) {
      out.push(makeChild(url, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.INLINE_SCRIPT, node, ctx));
    });
    return out;
  }
  async function resolveTxt(node, ctx) {
    const out = [];
    if ((node.metadata && node.metadata.txtHop || 0) >= ctx.cfg.maxTxtRecursion) return out;
    let content;
    try {
      const r = await ctx.fetchFn(node.url, { sizeLimit: LIMITS.MAX_TXT_SIZE, method: "GET" });
      content = await r.text();
    } catch (e) {
      return out;
    }
    if (!content) return out;
    const pageUrl = node.parentUrl || ctx.pageUrl;
    const found = /* @__PURE__ */ new Set();
    execAll(ARCHIVE_URL_PATTERN, content).forEach(function(m) {
      const a = resolveUrl(m[0], pageUrl);
      if (a) found.add(a);
    });
    execAll(URL_PATTERN, content).forEach(function(m) {
      const a = resolveUrl(m[0], pageUrl);
      if (a) found.add(a);
    });
    found.forEach(function(url) {
      const ch = makeChild(url, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.TXT_CONTENT, node, ctx);
      if (extKind(url) === "txt") ch.metadata.txtHop = (node.metadata && node.metadata.txtHop || 0) + 1;
      out.push(ch);
    });
    return out;
  }
  function resolveMeta(node, ctx) {
    const out = [];
    const metas = node.metadata && node.metadata.metaUrls || [];
    metas.forEach(function(m) {
      const a = resolveUrl(m.url, node.parentUrl || ctx.pageUrl);
      if (!a) return;
      out.push(makeChild(a, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.META_REFRESH, node, ctx));
    });
    return out;
  }
  async function resolveIframe(node, ctx) {
    const out = [];
    const url = node.url;
    const kind = extKind(url);
    if (kind === "archive" || kind === "exec" || kind === "txt" || kind === "json") {
      out.push(makeChild(url, kind === "txt" ? RESOURCE_TYPES.TXT : kind === "json" ? RESOURCE_TYPES.JSON : RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.IFRAME_SRC, node, ctx));
      return out;
    }
    if (!isCrossDomain(url, ctx.pageUrl)) {
      try {
        const r = await ctx.fetchFn(url, { sizeLimit: LIMITS.MAX_TXT_SIZE, method: "GET" });
        const html = await r.text();
        const found = /* @__PURE__ */ new Set();
        execAll(ARCHIVE_URL_PATTERN, html).forEach(function(m) {
          const a = resolveUrl(m[0], url);
          if (a) found.add(a);
        });
        execAll(URL_PATTERN, html).forEach(function(m) {
          const a = resolveUrl(m[0], url);
          if (a) found.add(a);
        });
        found.forEach(function(u) {
          out.push(makeChild(u, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.IFRAME_SRC, node, ctx));
        });
      } catch (e) {
      }
    }
    return out;
  }
  async function resolveRedirect(node, ctx) {
    const out = [];
    if (node.depth >= ctx.cfg.maxDepth) return out;
    let current = node.url;
    const chainSeen = /* @__PURE__ */ new Set();
    for (let i = 0; i < ctx.cfg.maxRedirects; i++) {
      if (chainSeen.has(current)) break;
      chainSeen.add(current);
      try {
        const r = await ctx.fetchFn(current, { method: "HEAD", followRedirects: true });
        const status = r.status || 0;
        const finalUrl = r.url && r.url !== current ? r.url : null;
        if (status >= 300 && status < 400 && r.headers) {
          const loc = getHeader(r, "location");
          if (loc) {
            const next = resolveUrl(loc, current);
            if (next && next !== current) {
              ctx.graph.addRedirect(current, next, status);
              const kind = extKind(next);
              current = next;
              if (i === ctx.cfg.maxRedirects - 1 || kind === "archive" || kind === "exec" || kind === "txt" || kind === "json") {
                out.push(makeChild(next, kind === "txt" ? RESOURCE_TYPES.TXT : kind === "json" ? RESOURCE_TYPES.JSON : RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.REDIRECT, node, ctx));
              }
              continue;
            }
          }
        }
        if (finalUrl) {
          ctx.graph.addRedirect(current, finalUrl, status);
          const kind = extKind(finalUrl);
          out.push(makeChild(finalUrl, kind === "txt" ? RESOURCE_TYPES.TXT : kind === "json" ? RESOURCE_TYPES.JSON : RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.REDIRECT, node, ctx));
        }
        break;
      } catch (e) {
        break;
      }
    }
    return out;
  }
  function getHeader(r, name) {
    if (!r || !r.headers) return null;
    if (typeof r.headers.get === "function") return r.headers.get(name) || r.headers.get(name.toLowerCase());
    return r.headers[name] || r.headers[name.toLowerCase()] || null;
  }
  async function resolveJson(node, ctx) {
    const out = [];
    let content;
    try {
      const r = await ctx.fetchFn(node.url, { sizeLimit: LIMITS.MAX_TXT_SIZE, method: "GET" });
      content = await r.text();
    } catch (e) {
      return out;
    }
    if (!content) return out;
    const found = /* @__PURE__ */ new Set();
    execAll(URL_PATTERN, content).forEach(function(m) {
      const a = resolveUrl(m[0], node.parentUrl || ctx.pageUrl);
      if (a) found.add(a);
    });
    found.forEach(function(url) {
      out.push(makeChild(url, RESOURCE_TYPES.UNKNOWN, SOURCE_TYPES.TXT_CONTENT, node, ctx));
    });
    return out;
  }
  var RESOLVERS = [
    { can: function(n) {
      return n.type === RESOURCE_TYPES.SCRIPT_INLINE;
    }, run: resolveScript },
    { can: function(n) {
      return n.type === RESOURCE_TYPES.META_REFRESH;
    }, run: resolveMeta },
    { can: function(n) {
      return n.type === RESOURCE_TYPES.TXT;
    }, run: resolveTxt },
    { can: function(n) {
      return n.type === RESOURCE_TYPES.IFRAME;
    }, run: resolveIframe },
    { can: function(n) {
      return n.type === RESOURCE_TYPES.JSON;
    }, run: resolveJson },
    { can: function(n) {
      return n.type === RESOURCE_TYPES.REDIRECT_PROBE || (n.type || "").indexOf(SOURCE_TYPES.REDIRECT) === 0;
    }, run: resolveRedirect }
  ];
  async function resolveNode(node, ctx) {
    for (const r of RESOLVERS) {
      if (r.can(node)) {
        try {
          const res = await Promise.race([
            r.run(node, ctx),
            new Promise(function(_, rej) {
              setTimeout(function() {
                rej(new Error("per_resource_timeout"));
              }, ctx.cfg.perResourceTimeout);
            })
          ]);
          return res || [];
        } catch (e) {
          return [];
        }
      }
    }
    return [];
  }

  // src/domain/discovery/bfs.js
  var NO_NETWORK = {
    ok: false,
    status: 0,
    skipped: true,
    headers: null,
    text: async function() {
      return "";
    }
  };
  async function noFetch() {
    return NO_NETWORK;
  }
  function enqueueInitial(queue, initialData, pageUrl) {
    initialData = initialData || {};
    (initialData.inlineScripts || []).forEach(function(s, i) {
      const text = s && s.text || "";
      if (!text || text.length < 3) return;
      queue.push({ url: pageUrl + "?__inline_script_" + i, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.SCRIPT_INLINE, sourceType: SOURCE_TYPES.INLINE_SCRIPT, metadata: { scriptText: text, isExternal: false } });
    });
    (initialData.metaRefreshUrls || []).forEach(function(m, i) {
      const u = m && m.url;
      if (!u) return;
      queue.push({ url: pageUrl + "?__meta_refresh_" + i, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.META_REFRESH, sourceType: SOURCE_TYPES.META_REFRESH, metadata: { metaUrls: [{ url: u, delay: m.delay || 0, originalContent: m.originalContent || "" }] } });
    });
    (initialData.iframeSrcs || []).forEach(function(src) {
      if (!src) return;
      const a = resolveUrl(src, pageUrl);
      if (!a) return;
      queue.push({ url: a, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.IFRAME, sourceType: SOURCE_TYPES.IFRAME_SRC, metadata: { ext: extractExt(a), isCrossDomain: isCrossDomain(a, pageUrl) } });
    });
    let probes = 0;
    (initialData.links || []).forEach(function(l) {
      if (probes >= LIMITS.MAX_REDIRECT_PROBES) return;
      const href = l && l.href || "";
      if (!href) return;
      if (!/^https?:\/\//i.test(href)) return;
      const cl = classifyLink(href);
      if (cl === "cloud" || cl === "archive" || cl === "exec") return;
      const ek = extKind(href);
      if (ek === "txt" || ek === "json") return;
      const cross = isCrossDomain(href, pageUrl);
      const handler = /\.(php|asp|aspx|jsp|do|action|cgi|html?)(?:[?#]|$)/i.test(href) || /\?/.test(href);
      if (!cross && !handler) return;
      probes++;
      queue.push({ url: href, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.REDIRECT_PROBE, sourceType: SOURCE_TYPES.SCRIPT_PROBE, metadata: { ext: extractExt(href), isCrossDomain: cross } });
    });
  }
  function extractFromPageText(graph, pageText, pageUrl, visited, cfg) {
    const found = /* @__PURE__ */ new Set();
    execAll(ARCHIVE_URL_PATTERN, pageText).forEach(function(m) {
      try {
        const a = new URL(m[0], pageUrl).href;
        if (!visited.has(normalizeKey(a))) found.add(a);
      } catch (e) {
      }
    });
    found.forEach(function(url) {
      if (graph.totalResources >= cfg.maxTotalResources) return;
      graph.addNode({ url, parentUrl: pageUrl, depth: 1, type: RESOURCE_TYPES.ARCHIVE, sourceType: SOURCE_TYPES.PAGE_TEXT, metadata: { ext: extractExt(url), isCrossDomain: isCrossDomain(url, pageUrl) } });
    });
  }
  async function resolve2(pageUrl, initialData, options) {
    options = options || {};
    const cfg = {
      maxDepth: options.maxDepth || LIMITS.MAX_DEPTH,
      maxTotalResources: options.maxTotalResources || LIMITS.MAX_TOTAL_RESOURCES,
      maxTxtSize: options.maxTxtSize || LIMITS.MAX_TXT_SIZE,
      perResourceTimeout: options.perResourceTimeout || LIMITS.PER_RESOURCE_TIMEOUT,
      totalTimeout: options.totalTimeout || LIMITS.TOTAL_TIMEOUT,
      maxRedirects: options.maxRedirects || LIMITS.MAX_REDIRECTS,
      maxTxtRecursion: options.maxTxtRecursion || LIMITS.MAX_TXT_RECURSION
    };
    const fetchFn = options.fetchFn || noFetch;
    const graph = new ResourceGraph(pageUrl);
    const visited = /* @__PURE__ */ new Set();
    visited.add(normalizeKey(pageUrl));
    const ctx = { graph, cfg, pageUrl, fetchFn, startTime: Date.now() };
    const queue = [];
    enqueueInitial(queue, initialData, pageUrl);
    while (queue.length > 0 && graph.totalResources < cfg.maxTotalResources) {
      if (Date.now() - ctx.startTime > cfg.totalTimeout) break;
      const cur = queue.shift();
      const key = normalizeKey(cur.url);
      if (visited.has(key)) continue;
      visited.add(key);
      graph.addNode(cur);
      if ((cur.depth || 0) > cfg.maxDepth) continue;
      const children = await resolveNode(cur, ctx);
      for (const ch of children) {
        if (!visited.has(normalizeKey(ch.url))) queue.push(ch);
        if (graph.totalResources >= cfg.maxTotalResources) break;
      }
    }
    if (initialData && initialData.pageText && graph.totalResources < cfg.maxTotalResources) {
      extractFromPageText(graph, initialData.pageText, pageUrl, visited, cfg);
    }
    return graph;
  }

  // src/platform/net.js
  async function defaultFetch(url, opts) {
    opts = opts || {};
    if (!/^https?:\/\//i.test(String(url || ""))) {
      return { ok: false, status: 0, skipped: true, headers: null, text: async function() {
        return "";
      } };
    }
    let finalUrl = String(url);
    try {
      if (typeof location !== "undefined" && location.protocol === "https:" && /^http:\/\//i.test(finalUrl)) {
        finalUrl = "https://" + finalUrl.slice(7);
      }
    } catch (e) {
    }
    const ctrl = new AbortController();
    const tid = setTimeout(function() {
      try {
        ctrl.abort();
      } catch (e) {
      }
    }, LIMITS.PER_RESOURCE_TIMEOUT);
    try {
      const r = await fetch(finalUrl, {
        method: opts.method || "GET",
        signal: ctrl.signal,
        redirect: opts.followRedirects === false ? "manual" : "follow",
        cache: "no-store"
      });
      return {
        ok: r.ok,
        status: r.status,
        headers: r.headers,
        text: async function() {
          const cl = r.headers && r.headers.get ? r.headers.get("content-length") : null;
          if (cl && parseInt(cl, 10) > (opts.sizeLimit || LIMITS.MAX_TXT_SIZE)) throw new Error("size_exceeded");
          const t = await r.text();
          if (t.length > (opts.sizeLimit || LIMITS.MAX_TXT_SIZE)) throw new Error("size_exceeded");
          return t;
        }
      };
    } finally {
      clearTimeout(tid);
    }
  }

  // src/i18n/message.js
  function M(code, params) {
    return { $m: 1, code: String(code), params: params || {} };
  }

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
  function currentLang() {
    try {
      if (typeof window !== "undefined" && typeof window.__sfLang === "function") {
        const l = window.__sfLang();
        if (l) return normalizeLang(l);
      }
      if (typeof self !== "undefined" && self.SFBG && self.SFBG.lang) return normalizeLang(self.SFBG.lang);
    } catch (e) {
    }
    return DEFAULT_LANG;
  }

  // src/i18n/narrate.js
  var MISSING = (code) => "[" + code + "]";
  function narrate(node, lang, table) {
    const L = lang || currentLang();
    const T = table || {};
    if (node == null) return "";
    if (typeof node === "string") return node;
    if (typeof node === "number" || typeof node === "boolean") return String(node);
    if (Array.isArray(node)) return node.map((n) => narrate(n, L, T)).join("");
    if (!node || node.$m !== 1) return String(node);
    if (node.code === "@pick") {
      const pz = node.params || {};
      const v = isEnglish(L) ? pz.en : pz.zh;
      return v == null ? "" : String(v);
    }
    if (node.code === "@join") {
      const sep = narrate(node.params.sep, L, T);
      const parts = node.params.parts || [];
      return parts.map((p) => narrate(p, L, T)).filter((s) => s !== "").join(sep);
    }
    const entry = T[node.code];
    if (!entry) return MISSING(node.code);
    const tpl = entry[L] != null ? entry[L] : entry[DEFAULT_LANG];
    if (tpl == null) return MISSING(node.code);
    if (typeof tpl === "function") {
      const p = {};
      const raw = node.params || {};
      for (const k of Object.keys(raw)) p[k] = narrate(raw[k], L, T);
      return String(tpl(p, raw, L));
    }
    return String(tpl);
  }

  // src/i18n/catalog/src-labels.js
  var SRC_LABELS = {
    LBL_SRC_INLINE_SCRIPT: { zh_CN: "(脚本内直链)", en_US: "(direct link in inline script)" },
    LBL_SRC_STRING_LITERAL: { zh_CN: "(脚本字符串直链)", en_US: "(direct link in script string)" },
    LBL_SRC_META_REFRESH: { zh_CN: "(meta刷新跳转)", en_US: "(meta-refresh redirect)" },
    LBL_SRC_IFRAME: { zh_CN: "(iframe嵌套)", en_US: "(nested iframe)" },
    LBL_SRC_TXT: { zh_CN: "(.txt内嵌)", en_US: "(embedded in .txt)" },
    LBL_SRC_REDIRECT: { zh_CN: "(重定向终点)", en_US: "(redirect destination)" },
    LBL_SRC_PAGE_TEXT: { zh_CN: "(页面文本)", en_US: "(page text)" },
    LBL_SRC_PROBE: { zh_CN: "(跳转探测)", en_US: "(redirect probe)" },
    LBL_SRC_DEFAULT: { zh_CN: "(页面发现)", en_US: "(found on page)" }
  };

  // src/entries/resolver.js
  var SRC_LABEL = {
    [SOURCE_TYPES.INLINE_SCRIPT]: M("LBL_SRC_INLINE_SCRIPT"),
    [SOURCE_TYPES.STRING_LITERAL]: M("LBL_SRC_STRING_LITERAL"),
    [SOURCE_TYPES.META_REFRESH]: M("LBL_SRC_META_REFRESH"),
    [SOURCE_TYPES.IFRAME_SRC]: M("LBL_SRC_IFRAME"),
    [SOURCE_TYPES.TXT_CONTENT]: M("LBL_SRC_TXT"),
    [SOURCE_TYPES.REDIRECT]: M("LBL_SRC_REDIRECT"),
    [SOURCE_TYPES.PAGE_TEXT]: M("LBL_SRC_PAGE_TEXT"),
    [SOURCE_TYPES.SCRIPT_PROBE]: M("LBL_SRC_PROBE")
  };
  var SRC_LABEL_FALLBACK = M("LBL_SRC_DEFAULT");
  function labelOf(source) {
    return narrate(SRC_LABEL[source] || SRC_LABEL_FALLBACK, void 0, SRC_LABELS);
  }
  async function resolve3(pageUrl, initialData, options) {
    const opts = Object.assign({}, options);
    if (!opts.fetchFn) opts.fetchFn = defaultFetch;
    const graph = await resolve2(pageUrl, initialData, opts);
    for (const d of graph.downloadLinks || []) d.text = labelOf(d.source);
    return graph;
  }
  var API = {
    resolve: resolve3,
    extractExt,
    classifyLink,
    LIMITS,
    RESOURCE_TYPES,
    SOURCE_TYPES,
    isDownloadLink,
    _internal: { normalizeKey, resolveUrl, extKind }
  };
  return __toCommonJS(resolver_exports);
})();
var SF_RESOLVER = SFBundleResolver.API;
if (typeof self !== 'undefined') self.SF_RESOLVER = SF_RESOLVER;
if (typeof window !== 'undefined') window.SF_RESOLVER = SF_RESOLVER;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_RESOLVER;
