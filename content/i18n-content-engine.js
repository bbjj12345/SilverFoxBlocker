// 内容脚本的界面语言层（2026-11-30）
// ---------------------------------------------------------------
// 作用范围：**只**处理扩展自己插进页面的节点（拦截浮层 sf-overlay / 横幅 sf-banner /
//   提示条 sf-hint / toast sf-toast），绝不碰网页本身的文字。
// 数据来源：content/i18n-content.js（由 tools/i18n_content_build.py 生成）。
// 语言来源：storage.sync.uiLang，与设置页的「中文版本 / English Version」同一个键。
//
// 为什么不用 ui/i18n.js：那个文件带的是设置页的 600+ 条词典，注入到每个网页太重；
//   而且它挂的 MutationObserver 是观察整页的，会误译站点自身内容。
//
// 对外：
//   window.__sfLocalize(root, watch)  翻译 root 子树（watch=true 时持续跟踪后续重绘）
//   window.__sfT(text)                翻译一段拼好的字符串（toast、通知）
'use strict';

(function () {
  var DICT = (window.__SF_I18N_C && typeof window.__SF_I18N_C === 'object') ? window.__SF_I18N_C : {};
  var FRAGS = (window.__SF_I18N_CF && typeof window.__SF_I18N_CF === 'object') ? window.__SF_I18N_CF : {};
  var RULES = Array.isArray(window.__SF_I18N_CR) ? window.__SF_I18N_CR : [];
  var FRAG_KEYS = Object.keys(FRAGS).sort(function (a, b) { return b.length - a.length; });

  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1 };
  var hasCN = /[\u4e00-\u9fa5]/;

  var lang = 'zh';          // 读到 storage 之前一律按中文（即不翻译）
  var ready = false;        // storage 是否已回调（决定要不要补扫已渲染的浮层）
  var roots = [];           // 需要持续跟踪的容器
  var observer = null;
  var queue = [];
  var pending = false;

  function norm(s) { return String(s).replace(/\s+/g, ' ').trim(); }

  function lookupPlain(text) {
    if (!text) return null;
    if (Object.prototype.hasOwnProperty.call(DICT, text)) return DICT[text];
    for (var i = 0; i < RULES.length; i++) {
      var re = RULES[i][0];
      if (re.test(text)) return text.replace(re, RULES[i][1]);
    }
    return null;
  }

  // 整串 → 规则 → 前后缀片段拼接（同 ui/i18n.js 的退让顺序）
  function resolve(text, depth) {
    var hit = lookupPlain(text);
    if (hit) return hit;
    if (depth >= 4 || text.length < 2) return null;
    for (var i = 0; i < FRAG_KEYS.length; i++) {
      var f = FRAG_KEYS[i];
      if (text.length < f.length) continue;
      if (text.indexOf(f) === 0) {
        var rest = text.slice(f.length);
        var en = rest ? resolve(rest, depth + 1) : '';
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
    if (lang !== 'en') return text;
    var n = norm(text);
    if (!hasCN.test(n)) return text;
    var en = resolve(n, 0);
    return (en === null || en === '') ? text : en;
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
    if (node.nodeValue !== lead + en + tail) node.nodeValue = lead + en + tail;
  }

  function walkText(root) {
    if (!root) return;
    if (root.nodeType === 3) { swapNode(root); return; }
    if (root.nodeType !== 1) return;
    if (SKIP_TAGS[root.tagName]) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || p.nodeType !== 1) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
        return hasCN.test(n.nodeValue || '') ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var n;
    while ((n = walker.nextNode())) swapNode(n);
  }

  function walkAttrs(root) {
    if (!root || root.nodeType !== 1) return;
    var list = [];
    if (root.matches && root.matches('[title],[placeholder],[aria-label],[alt]')) list.push(root);
    if (root.querySelectorAll) {
      var found = root.querySelectorAll('[title],[placeholder],[aria-label],[alt]');
      for (var i = 0; i < found.length; i++) list.push(found[i]);
    }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      for (var k = 0; k < ATTRS.length; k++) {
        var a = ATTRS[k];
        var v = el.getAttribute && el.getAttribute(a);
        if (!v || !hasCN.test(v)) continue;
        var en = resolve(norm(v), 0);
        if (en && en !== v) el.setAttribute(a, en);
      }
    }
  }

  function translate(node) {
    if (!node) return;
    if (node.nodeType === 3) { swapNode(node); return; }
    walkText(node);
    walkAttrs(node);
  }

  function flush() {
    pending = false;
    var nodes = queue; queue = [];
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i] && nodes[i].isConnected) translate(nodes[i]);
    }
  }

  function schedule(node) {
    if (!node) return;
    queue.push(node);
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(flush);
  }

  function watch(root) {
    if (!root || root.__sfI18nWatched) return;
    root.__sfI18nWatched = true;
    roots.push(root);
    if (!observer) {
      observer = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var m = muts[i];
          if (m.type === 'characterData') { if (hasCN.test(m.target.nodeValue || '')) schedule(m.target); continue; }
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
    if (lang === 'en') { translate(root); }
    if (watchIt) watch(root);
  }

  function applyLang(next) {
    next = next === 'en' ? 'en' : 'zh';
    var changed = next !== lang;
    lang = next;
    if (!changed) return;
    if (lang === 'en') {
      // 补扫：浮层可能在本文件拿到 storage 之前就渲染好了
      for (var i = 0; i < roots.length; i++) {
        if (roots[i].isConnected) translate(roots[i]);
      }
    }
  }

  try {
    chrome.storage.sync.get('uiLang', function (r) {
      ready = true;
      applyLang(r && r.uiLang);
    });
    // 设置页切语言后，已打开的页面若重绘浮层也应跟上（不强制刷新页面）
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync' || !changes || !changes.uiLang) return;
      applyLang(changes.uiLang.newValue);
    });
  } catch (e) {
    ready = true;
  }

  window.__sfLocalize = localize;
  window.__sfT = t;
  window.__sfI18nReady = function () { return ready; };
  // ★ 2026-11-30：把当前语言暴露出去。content.js 里有些文案是「域名 + 文件名」现拼的
  //   整句（下载暂停卡、放行轻提示），词典里查不到整串，只能生成时就按语言拼。
  window.__sfLang = function () { return lang; };
})();
