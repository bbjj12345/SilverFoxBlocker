/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/i18n/content-engine.js（+ src/i18n/lang.js、src/platform/browser.js）
 *    构建：node build/build.mjs
 *    版本：4.31.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
(() => {
  // src/platform/browser.js
  function getHost() {
    try {
      if (typeof chrome !== "undefined" && chrome) return chrome;
      if (typeof browser !== "undefined" && browser) return browser;
    } catch (e) {
    }
    return {};
  }
  var H = getHost();
  var runtime = H.runtime;
  var storage = H.storage;
  var tabs = H.tabs;
  var downloads = H.downloads;
  var alarms = H.alarms;
  var notifications = H.notifications;
  var webNavigation = H.webNavigation;
  var scripting = H.scripting;
  var declarativeNetRequest = H.declarativeNetRequest;
  var contextMenus = H.contextMenus;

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

  // src/i18n/content-engine.js
  (function() {
    var DICT = window.__SF_I18N_C && typeof window.__SF_I18N_C === "object" ? window.__SF_I18N_C : {};
    var FRAGS = window.__SF_I18N_CF && typeof window.__SF_I18N_CF === "object" ? window.__SF_I18N_CF : {};
    var RULES = Array.isArray(window.__SF_I18N_CR) ? window.__SF_I18N_CR : [];
    var FRAG_KEYS = Object.keys(FRAGS).sort(function(a, b) {
      return b.length - a.length;
    });
    var ATTRS = ["title", "placeholder", "aria-label", "alt"];
    var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1 };
    var hasCN = /[\u4e00-\u9fa5]/;
    var lang = LANG_ZH;
    var ready = false;
    var roots = [];
    var observer = null;
    var queue = [];
    var pending = false;
    var listeners = [];
    var ORIG_TXT = /* @__PURE__ */ new WeakMap();
    var ORIG_ATTR = /* @__PURE__ */ new WeakMap();
    function norm(s) {
      return String(s).replace(/\s+/g, " ").trim();
    }
    function lookupPlain(text) {
      if (!text) return null;
      if (Object.prototype.hasOwnProperty.call(DICT, text)) return DICT[text];
      for (var i = 0; i < RULES.length; i++) {
        var re = RULES[i][0];
        if (re.test(text)) return text.replace(re, RULES[i][1]);
      }
      return null;
    }
    function resolve(text, depth) {
      var hit = lookupPlain(text);
      if (hit) return hit;
      if (depth >= 4 || text.length < 2) return null;
      for (var i = 0; i < FRAG_KEYS.length; i++) {
        var f = FRAG_KEYS[i];
        if (text.length < f.length) continue;
        if (text.indexOf(f) === 0) {
          var rest = text.slice(f.length);
          var en = rest ? resolve(rest, depth + 1) : "";
          if (en !== null) return FRAGS[f] + en;
        } else if (text.length > f.length && text.lastIndexOf(f) === text.length - f.length) {
          var head = text.slice(0, text.length - f.length);
          var hen = resolve(head, depth + 1);
          if (hen) return hen + FRAGS[f];
        }
      }
      return null;
    }
    function t(text) {
      if (!isEnglish(lang)) return text;
      var n = norm(text);
      if (!hasCN.test(n)) return text;
      var en = resolve(n, 0);
      return en === null || en === "" ? text : en;
    }
    function swapNode(node) {
      var raw = node.nodeValue;
      if (!raw || !hasCN.test(raw)) return;
      var s = norm(raw);
      if (s.length < 2) return;
      var en = resolve(s, 0);
      if (!en || en === s) return;
      var lead = raw.match(/^\s*/)[0];
      var tail = raw.match(/\s*$/)[0];
      if (!ORIG_TXT.has(node)) ORIG_TXT.set(node, raw);
      if (node.nodeValue !== lead + en + tail) node.nodeValue = lead + en + tail;
    }
    function restoreNode(node) {
      var orig = ORIG_TXT.get(node);
      if (orig == null) return;
      if (node.nodeValue !== orig) node.nodeValue = orig;
    }
    function restoreTree(root) {
      if (!root) return;
      if (root.nodeType === 3) {
        restoreNode(root);
        return;
      }
      if (root.nodeType !== 1) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: function(n2) {
          return ORIG_TXT.has(n2) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      });
      var n;
      while (n = walker.nextNode()) restoreNode(n);
      var list = [];
      if (root.nodeType === 1 && ORIG_ATTR.has(root)) list.push(root);
      if (root.querySelectorAll) {
        var all = root.querySelectorAll("*");
        for (var i = 0; i < all.length; i++) if (ORIG_ATTR.has(all[i])) list.push(all[i]);
      }
      for (var j = 0; j < list.length; j++) {
        var el = list[j];
        var map = ORIG_ATTR.get(el);
        if (!map) continue;
        for (var k in map) {
          if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
          try {
            el.setAttribute(k, map[k]);
          } catch (e) {
          }
        }
      }
    }
    function walkText(root) {
      if (!root) return;
      if (root.nodeType === 3) {
        swapNode(root);
        return;
      }
      if (root.nodeType !== 1) return;
      if (SKIP_TAGS[root.tagName]) return;
      var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode: function(n2) {
          var p = n2.parentNode;
          if (!p || p.nodeType !== 1) return NodeFilter.FILTER_REJECT;
          if (SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
          return hasCN.test(n2.nodeValue || "") ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
        }
      });
      var n;
      while (n = walker.nextNode()) swapNode(n);
    }
    function walkAttrs(root) {
      if (!root || root.nodeType !== 1) return;
      var list = [];
      if (root.matches && root.matches("[title],[placeholder],[aria-label],[alt]")) list.push(root);
      if (root.querySelectorAll) {
        var found = root.querySelectorAll("[title],[placeholder],[aria-label],[alt]");
        for (var i = 0; i < found.length; i++) list.push(found[i]);
      }
      for (var j = 0; j < list.length; j++) {
        var el = list[j];
        for (var k = 0; k < ATTRS.length; k++) {
          var a = ATTRS[k];
          var v = el.getAttribute && el.getAttribute(a);
          if (!v || !hasCN.test(v)) continue;
          var en = resolve(norm(v), 0);
          if (en && en !== v) {
            try {
              var m = ORIG_ATTR.get(el);
              if (!m) {
                m = {};
                ORIG_ATTR.set(el, m);
              }
              if (!Object.prototype.hasOwnProperty.call(m, a)) m[a] = v;
            } catch (e) {
            }
            el.setAttribute(a, en);
          }
        }
      }
    }
    function translate(node) {
      if (!isEnglish(lang)) return;
      if (!node) return;
      if (node.nodeType === 3) {
        swapNode(node);
        return;
      }
      walkText(node);
      walkAttrs(node);
    }
    function flush() {
      pending = false;
      var nodes = queue;
      queue = [];
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i] && nodes[i].isConnected) translate(nodes[i]);
      }
    }
    function schedule(node) {
      if (!node) return;
      queue.push(node);
      if (pending) return;
      pending = true;
      (window.requestAnimationFrame || function(f) {
        setTimeout(f, 16);
      })(flush);
    }
    function watch(root) {
      if (!root || root.__sfI18nWatched) return;
      root.__sfI18nWatched = true;
      roots.push(root);
      if (!observer) {
        observer = new MutationObserver(function(muts) {
          for (var i = 0; i < muts.length; i++) {
            var m = muts[i];
            if (m.type === "characterData") {
              if (hasCN.test(m.target.nodeValue || "")) schedule(m.target);
              continue;
            }
            for (var j = 0; j < m.addedNodes.length; j++) {
              var nd = m.addedNodes[j];
              if (nd.nodeType === 1 || nd.nodeType === 3) schedule(nd);
            }
          }
        });
      }
      observer.observe(root, { childList: true, subtree: true, characterData: true });
    }
    function localize(root, watchIt) {
      root = root || document.body;
      if (!root) return;
      if (isEnglish(lang)) {
        translate(root);
      }
      if (watchIt) watch(root);
    }
    function applyLang(next, isInitial) {
      next = normalizeLang(next);
      var changed = next !== lang;
      lang = next;
      if (!changed) return;
      if (isEnglish(lang)) {
        for (var i = 0; i < roots.length; i++) {
          if (roots[i].isConnected) translate(roots[i]);
        }
      } else {
        for (var j = 0; j < roots.length; j++) {
          if (roots[j].isConnected) restoreTree(roots[j]);
        }
      }
      for (var k = 0; k < listeners.length; k++) {
        try {
          listeners[k](lang, !!isInitial);
        } catch (e) {
        }
      }
    }
    function onLangChange(cb) {
      if (typeof cb !== "function") return;
      listeners.push(cb);
      if (ready && isEnglish(lang)) {
        setTimeout(function() {
          try {
            cb(lang, true);
          } catch (e) {
          }
        }, 0);
      }
    }
    try {
      storage.sync.get("uiLang", function(r) {
        ready = true;
        applyLang(r && r.uiLang, true);
      });
      storage.onChanged.addListener(function(changes, area) {
        if (area !== "sync" || !changes || !changes.uiLang) return;
        applyLang(changes.uiLang.newValue);
      });
    } catch (e) {
      ready = true;
    }
    window.__sfLocalize = localize;
    window.__sfT = t;
    window.__sfI18nReady = function() {
      return ready;
    };
    window.__sfOnLangChange = onLangChange;
    window.__sfRestore = restoreTree;
    window.__sfLangState = function() {
      return { lang, ready };
    };
    window.__sfLang = function() {
      return lang;
    };
  })();
})();
