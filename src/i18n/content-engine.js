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
// 对外（都挂在 window 上，因为是内容脚本的对外接口，不是模块导出）：
//   window.__sfLocalize(root, watch)  翻译 root 子树（watch=true 时持续跟踪后续重绘）
//   window.__sfT(text)                翻译一段拼好的字符串（toast、通知）
//
// ⚠️ 5.29 起这是**构建产物**：源码 src/i18n/content-engine.js，构建 node build/build.mjs。
//    转成 ESM 源之后它才能 import 平台层与语言归一（此前只能读 self.SF_PLATFORM 兼容壳）。
import * as HOST from '../platform/browser.js';
import { normalizeLang, isEnglish, LANG_ZH } from './lang.js';

(function () {
  var DICT = (window.__SF_I18N_C && typeof window.__SF_I18N_C === 'object') ? window.__SF_I18N_C : {};
  var FRAGS = (window.__SF_I18N_CF && typeof window.__SF_I18N_CF === 'object') ? window.__SF_I18N_CF : {};
  var RULES = Array.isArray(window.__SF_I18N_CR) ? window.__SF_I18N_CR : [];
  var FRAG_KEYS = Object.keys(FRAGS).sort(function (a, b) { return b.length - a.length; });

  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt'];
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1 };
  var hasCN = /[\u4e00-\u9fa5]/;

  var lang = LANG_ZH;       // 读到 storage 之前一律按中文（即不翻译）
  var ready = false;        // storage 是否已回调（决定要不要补扫已渲染的浮层）
  var roots = [];           // 需要持续跟踪的容器
  var observer = null;
  var queue = [];
  var pending = false;
  var listeners = [];       // ★ 2026-12-01：语言真正变化时的回调（content.js 据此重建页面内 UI）

  // ★ 2026-12-01：翻译是**可逆**的。
  //   旧实现只有 zh→en 一个方向：用户把界面切回中文时，已经被译成英文的节点没有任何还原途径，
  //   于是同一个卡片上出现「标题/维度名是英文、评分依据是中文」的半英半中状态（用户截图）。
  //   现在翻译成功时把原文一起记下来，切回中文就把原文写回去。
  //   用 WeakMap 存原文：节点被页面/扩展移除后自动回收，不需要手动清理。
  var ORIG_TXT = new WeakMap();   // 文本节点 → 原文
  var ORIG_ATTR = new WeakMap();  // 元素 → { 属性名: 原文 }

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
    if (!isEnglish(lang)) return text;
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
    // ★ 2026-12-01：记下原文，切回中文时用得到（只记第一次，避免把英文当原文）
    if (!ORIG_TXT.has(node)) ORIG_TXT.set(node, raw);
    if (node.nodeValue !== lead + en + tail) node.nodeValue = lead + en + tail;
  }

  // ★ 2026-12-01：把节点还原成翻译前的原文（只对确实翻译过的节点生效）
  function restoreNode(node) {
    var orig = ORIG_TXT.get(node);
    if (orig == null) return;
    if (node.nodeValue !== orig) node.nodeValue = orig;
  }

  // 还原一棵子树（含自身的属性）。只改写「我们翻译过」的节点，网页自己的文字一律不碰。
  function restoreTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { restoreNode(root); return; }
    if (root.nodeType !== 1) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        return ORIG_TXT.has(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
      }
    });
    var n;
    while ((n = walker.nextNode())) restoreNode(n);
    // 属性
    var list = [];
    if (root.nodeType === 1 && ORIG_ATTR.has(root)) list.push(root);
    if (root.querySelectorAll) {
      var all = root.querySelectorAll('*');
      for (var i = 0; i < all.length; i++) if (ORIG_ATTR.has(all[i])) list.push(all[i]);
    }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      var map = ORIG_ATTR.get(el);
      if (!map) continue;
      for (var k in map) {
        if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
        try { el.setAttribute(k, map[k]); } catch (e) {}
      }
    }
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
        // ★ 2026-12-01：属性同样记原文，切回中文时还原（title / placeholder / aria-label / alt）
        if (en && en !== v) {
          try {
            var m = ORIG_ATTR.get(el);
            if (!m) { m = {}; ORIG_ATTR.set(el, m); }
            if (!Object.prototype.hasOwnProperty.call(m, a)) m[a] = v;
          } catch (e) {}
          el.setAttribute(a, en);
        }
      }
    }
  }

  function translate(node) {
    // ★ 2026-12-01（根因修复）：中文界面下**任何**重绘都不得翻译。
    //   旧实现只在 localize() 入口判断了一次 lang，而 watch() 挂的 MutationObserver
    //   走的是 flush() → translate() 这条**没有语言判断**的路径：中文界面下卡片重绘
    //   （innerHTML 替换、分数刷新、二次确认视图切换）依然会把标题/按钮/维度名译成英文，
    //   而「评分依据」是分析时拼出来的整句、词典查不到 ⇒ 同一张卡片半英半中（用户截图）。
    if (!isEnglish(lang)) return;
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
    if (isEnglish(lang)) { translate(root); }
    if (watchIt) watch(root);
  }

  function applyLang(next, isInitial) {
    next = normalizeLang(next);   // 旧值 zh/en 与各种写法都归一（唯一真源 src/i18n/lang.js）
    var changed = next !== lang;
    lang = next;
    if (!changed) return;
    if (isEnglish(lang)) {
      // 补扫：浮层可能在本文件拿到 storage 之前就渲染好了
      for (var i = 0; i < roots.length; i++) {
        if (roots[i].isConnected) translate(roots[i]);
      }
    } else {
      // ★ 2026-12-01：切回中文 → 把翻译过的节点还原成原文。
      //   旧实现这里什么都不做，已译成英文的标题/维度名会永远留在页面上，
      //   与新弹出的中文评分依据拼成「半英半中」。
      for (var j = 0; j < roots.length; j++) {
        if (roots[j].isConnected) restoreTree(roots[j]);
      }
    }
    // ★ 2026-12-01：通知 consume 方（content.js）语言已变。
    //   已渲染的拦截卡片里，「评分依据」是分析时按当时语言拼出来的整句，词典查不到，
    //   只能改字是改不动的 —— 必须重跑分析、按新语言重新生成。见 installLangSwitchWatch()。
    //   第二个参数 isInitial：本次变化是否只是「首次从默认中文解析出真实语言」。
    //   那种情况发生在页面刚开始加载时，content.js 不该为此白跑一遍分析（英文用户每个页面
    //   都会遇到），除非它已经渲染出结论了（说明 storage 回调比分析还慢）。
    for (var k = 0; k < listeners.length; k++) {
      try { listeners[k](lang, !!isInitial); } catch (e) {}
    }
  }

  // ★ 2026-12-01：注册语言变化回调 cb(lang, isInitial)
  //   仅「真正变化」时触发；首次从默认中文解析出 en 也算一次，但会带 isInitial=true。
  //
  //   ★ 2026-12-01 补（注册竞态）：回调注册可能**晚于**「首次解析」那次 fire。
  //     content.js 有 4900 行要解析执行，而 storage.get 的回调是异步的 —— 两者谁先到
  //     并不确定。一旦回调先 fire、监听器后注册，这次语言变化就彻底丢失：
  //       分析在 storage 回调**之前**完成（detail 按默认中文生成）
  //       → 回调 fire 时 listeners 为空，没人重跑
  //       → 之后 DOM 把标题/维度名译成英文，detail 仍是中文
  //       ⇒ 正是「标题英文、依据中文」。
  //     因此：若注册时已经 ready 且当前不是默认语言（默认语言不翻译，无需重跑），
  //     异步补发一次当前状态。isInitial=true 让 content.js 只在「结论已渲染」时才重建，
  //     避免英文用户每个页面白跑两遍分析。
  function onLangChange(cb) {
    if (typeof cb !== 'function') return;
    listeners.push(cb);
    if (ready && isEnglish(lang)) {
      setTimeout(function () {
        try { cb(lang, true); } catch (e) {}
      }, 0);
    }
  }

  try {
    HOST.storage.sync.get('uiLang', function (r) {
      ready = true;
      // ★ 2026-12-01：标记为「首次解析」——消费方据此避免在页面刚加载时白跑一次重分析
      applyLang(r && r.uiLang, true);
    });
    // 设置页切语言后，已打开的页面若重绘浮层也应跟上（不强制刷新页面）
    HOST.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync' || !changes || !changes.uiLang) return;
      applyLang(changes.uiLang.newValue);
    });
  } catch (e) {
    ready = true;
  }

  window.__sfLocalize = localize;
  window.__sfT = t;
  window.__sfI18nReady = function () { return ready; };
  // ★ 2026-12-01：语言变化订阅（内容脚本据此重建页面内的扩展 UI，见 content.js）
  window.__sfOnLangChange = onLangChange;
  // ★ 2026-12-01：可逆翻译的内部入口（仅测试与调试使用）
  window.__sfRestore = restoreTree;
  window.__sfLangState = function () { return { lang: lang, ready: ready }; };
  // ★ 2026-11-30：把当前语言暴露出去。content.js 里有些文案是「域名 + 文件名」现拼的
  //   整句（下载暂停卡、放行轻提示），词典里查不到整串，只能生成时就按语言拼。
  window.__sfLang = function () { return lang; };
})();
