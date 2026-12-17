// 运行时界面语言层（2026-11-30，中英双语第一期）
// ---------------------------------------------------------------
// 为什么不用 chrome.i18n 做「点击切换」：
//   i18n 的 message 在扩展启动时按浏览器 UI 语言解析一次，运行期无法改；
//   _locales/en 只能决定「浏览器是英文时装什么名字/描述」，不能响应用户点击。
// 所以界面文案仍然以中文书写在 HTML/JS 里，本文件在英文时把
// 文本节点与少数展示属性换成英文（字典见 i18n-en.js，键 = 中文原文）。
//
// 设计约束：
//   · 只做「整串精确匹配」（归一化空白后比较）。动态拼接出来的半句不会命中，
//     此时宁可保留中文，也不做半句替换——半句替换会产出「Total 3 条」这种坏文本。
//   · 不碰 input/textarea/option 的 value，不碰 data-* 属性：那些值是逻辑用的，
//     翻译它们会改坏判定与上报（例如反馈类型 data-v="误报"）。
//   · 切换语言一律刷新设置页（不用原地重译），避免同一页面出现「一半中一半英」。
//   · 关闭（lang=zh）时本文件完全不介入，等于零开销、零风险。
import { SF_I18N_EN, SF_I18N_RULES, SF_I18N_FRAGS } from './i18n-en.js';
/* 5.29：语言代号归一（zh/en → zh_CN/en_US）只有一份实现（src/i18n/lang.js 的产物）。
   本文件不再写 `=== 'en'`，也不再有本地 DEFAULT_LANG 常量。 */
import { normalizeLang, isEnglish, isLegacyLang, DEFAULT_LANG, LANG_ZH, LANG_EN } from './lang.js';
/* 5.27：宿主调用统一经平台层产物 ui/host.js（R-2b）。 */
import * as PF from './host.js';

/* 5.16：本文件从「经典脚本 + window.SFI18N」改成 ESM（R-7 禁止全局挂载）。
 *   旧写法（window.SFI18N = API）保留在 .bak/20261202_1655_step5_16_ui_esm/ui/i18n.js。
 *   三个消费者（options.js / popup.js / no-correct-site.js）改为 import { SFI18N }。
 *   时序不变：模块脚本在解析完成后、DOMContentLoaded 之前执行，DOM 已完整。 */
const SFI18N = (function () {
  'use strict';

  var LANG_KEY = 'uiLang';          // storage.sync，与设置页其它开关同一处
  /* ★ 2026-11-30：本地同步镜像。
     storage.sync.get 是异步的，而 options.js 在同一个 DOMContentLoaded 里就要拼文案
     （「已更新，云端黑名单 12 条…」这类行只能在生成时按语言拼，事后再按整串翻译是对不上的）。
     所以切换语言时先同步写一份 localStorage，重载后 boot() 先用它把 lang 定下来，
     再让 storage 的异步结果来确认/纠正 —— 这样同一帧里跑起来的其它脚本读到的就是新语言。 */
  var MIRROR_KEY = 'sfUiLang';
  var SWITCH_FLAG = 'sfLangJustSwitched'; // sessionStorage：只用于刷新后弹一次提示
  // 5.29：DEFAULT_LANG 从 ./lang.js 引入（唯一真源），本文件不再自建常量。

  // 5.16：三个数据表改为 import。保留 typeof 兜底 —— 曾出现「词典生成失败写出空文件」，
  //   那时宁可整页保持中文，也不能在 boot 期抛（抛了整个设置页的交互脚本都不执行）。
  var DICT = (SF_I18N_EN && typeof SF_I18N_EN === 'object') ? SF_I18N_EN : {};
  var RULES = Array.isArray(SF_I18N_RULES) ? SF_I18N_RULES : [];
  // 拼接片段（半句，例如「发送失败：」「，源：」）。只有在片段与余下部分都能译出时
  // 才拼接；任何一半译不出就整条保留中文——这样绝不会出现「Send failed: 网络错误」。
  var FRAGS = (SF_I18N_FRAGS && typeof SF_I18N_FRAGS === 'object') ? SF_I18N_FRAGS : {};
  var FRAG_KEYS = Object.keys(FRAGS).sort(function (a, b) { return b.length - a.length; });

  // 这些标签里的文字是代码/示例，不能译。
  // ★ 2026-11-30：OPTION 从这里移出——<option> 的文字是用户能看到的选项名
  //   （「完整版（覆盖最全…）」），原先被整块跳过导致下拉框里还是中文。
  //   选项的 value 是逻辑值，引擎本来就不碰（只改文本节点与四个展示属性）。
  // ★ 2026-11-30：CODE 不再跳过。设置页里「桶.区域.平台」写在 <code> 里，
  //   跳过 CODE 等于把它永久留在中文段落中。CODE 内多为 ASCII 代码片段（不含中文），
  //   而 walker 只挑「含中文」的文本节点，所以放开不会误译代码示例。
  var SKIP_TAGS = { SCRIPT: 1, STYLE: 1, PRE: 1, TEXTAREA: 1 };
  // 只译「展示用」属性；这四个不参与任何逻辑判定。
  // ★ 2026-11-30：补上 data-title / data-desc —— 侧栏每个 nav-item 都把菜单名与副标题
  //   放在这两个属性里，由 options.js 原样写进页头（secTitle / secDesc）。
  //   只翻这两个 data-* ，其它 data-*（data-target、data-v 等）一律不碰：那些是逻辑值。
  var ATTRS = ['title', 'placeholder', 'aria-label', 'alt', 'data-title', 'data-desc'];

  var hasCN = /[\u4e00-\u9fa5]/;
  var applied = false;
  var observer = null;
  var pending = false;
  // ★ 2026-11-30 修复：lang 原先漏了声明。文件是 'use strict'，所以
  //   `lang = v`（boot）与 `next === lang`（switchTo）都会抛 ReferenceError，
  //   表现就是「语言按钮点了没反应、整页也不翻译」——readLang 的回调在第一行就炸了。
  var lang = DEFAULT_LANG;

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

  // 整串 → 规则 → 拼接，逐层退让。depth 防止片段互相嵌套时无限递归
  // （每层至少吃掉一个片段，文本必然变短，所以最多几步就会停）。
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

  function lookup(text) { return resolve(text, 0); }

  // 保留原文两端的空白，只替换中间的文本（避免把行内间距吃掉）
  function swapNode(node) {
    var raw = node.nodeValue;
    if (!raw) return;
    /* ★ 2026-11-30：全角括号单独成节点时先处理 —— U+FF08/FF09 不在 hasCN（汉字区）里，
       原来连 walker 都进不来，于是英文界面留下「the bucket level（bucket.region.platform）」。 */
    var tk = norm(raw);
    if (tk === '（') { node.nodeValue = ' ('; return; }
    /* ★ 2026-11-30（无头审计）：全角冒号单独成节点时（「…支持<strong>通配符</strong>：<code>*</code>…」）
       也要转成半角，否则英文里留着「supported：」。只处理整节点就是冒号的情况。 */
    if (tk === '：') { node.nodeValue = ': '; return; }
    if (tk === '）') {
      var nb = node.nextSibling;
      var nx = nb ? String(nb.nodeValue || nb.textContent || '').replace(/^\s+/, '') : '';
      node.nodeValue = /^[，,。；;、]/.test(nx) ? ')' : ') ';
      return;
    }
    if (!hasCN.test(raw)) return;
    var t = norm(raw);
    /* ★ 2026-11-30：允许单字节点。中文长句里被行内 <code>/<b> 切开的连接词会单独成节点，
       例如「…；支持 <code>*</code> 与 <code>?</code> 通配符）」里的「与」。
       它们只走词典精确匹配（resolve 内部仍要求 length>=2 才做片段拼接），
       所以放开长度限制不会误伤别的单字。 */
    stats.nodes++;
    var en = lookup(t);
    if (!en || en === t) return;
    /* ★ 2026-11-30：英文之间补空格。中文在行内标签前不加空格（「…只记到<b>桶级</b>」），
       译成英文后就粘成「thebucket」。只在本节点译文以字母数字结尾、紧跟的元素又以
       字母数字开头时补一个空格，不会影响中文界面（中文分支不进这里）。 */
    var next = node.nextSibling;
    if (next && next.nodeType === 1 && !/\s$/.test(en)) {
      var head = String(next.textContent || '').replace(/^\s+/, '');
      if (/[A-Za-z0-9,.;:)]$/.test(en) && /^[A-Za-z0-9\u4e00-\u9fa5]/.test(head)) en += ' ';
    }
    var lead = raw.match(/^\s*/)[0];
    var tail = raw.match(/\s*$/)[0];
    if (node.nodeValue !== lead + en + tail) node.nodeValue = lead + en + tail;
  }

  /* ---------- 5.35（D-4）：按分区懒加载文案 ----------
   * 设置页所有 <section class="sec"> 一直留在 DOM 里（靠 .active 切显示），
   *   原来首屏 applyAll() 会把 6 个分区的 799 条文案全查一遍，而用户一次只看得见一块。
   * 现在只在「常驻区（侧栏 / 页头 / 页脚 / toast / 弹窗）」+「当前 active 分区」上查表：
   *   · 判据是「祖先是 .sec 且没有 active」—— 不列举常驻容器，以后增删容器也不会漏；
   *   · 切到别的分区时由 options.js 调 localizeSection(id) 补翻，每个分区只翻一次；
   *   · MutationObserver 不受影响：它只翻新增/变更的节点，不动存量文案。
   * 语言切换仍然是整页 reload，所以不需要「反翻译」。
   */
  var doneSections = {};
  var stats = { nodes: 0 };          // 进入查表的候选文本/属性数（供测试度量首屏开销）

  function dormantSectionOf(node) {
    var p = node && (node.nodeType === 1 ? node : node.parentNode);
    while (p && p !== document.body && p !== document.documentElement) {
      if (p.classList && p.classList.contains('sec') && !p.classList.contains('active')) return p;
      p = p.parentNode;
    }
    return null;
  }

  function walkText(root, forceRoot) {
    if (!root) return;
    if (root.nodeType === 3) {
      if (!forceRoot && dormantSectionOf(root)) return;
      swapNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (SKIP_TAGS[root.tagName]) return;
    if (root.hasAttribute && root.hasAttribute('data-i18n-skip')) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        var p = n.parentNode;
        if (!p || p.nodeType !== 1) return NodeFilter.FILTER_REJECT;
        if (SKIP_TAGS[p.tagName]) return NodeFilter.FILTER_REJECT;
        if (p.closest && p.closest('[data-i18n-skip]')) return NodeFilter.FILTER_REJECT;
        var v = n.nodeValue || '';
        // ★ 2026-11-30：孤立的全角括号/冒号也要进来（它们不在汉字区，swapNode 里有专门处理）
        if (!(hasCN.test(v) || /^\s*[（）:：]\s*$/.test(v))) return NodeFilter.FILTER_REJECT;
        // 5.35：尚未显示过的分区先不翻，切过去时再补（applyAll 的 scope 就是这里）
        var dorm = dormantSectionOf(n);
        if (dorm && dorm !== forceRoot) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var n;
    while ((n = walker.nextNode())) swapNode(n);
  }

  function walkAttrs(root, forceRoot) {
    if (!root || root.nodeType !== 1) return;
    var list = [];
    if (root.matches && root.matches('[title],[placeholder],[aria-label],[alt],[data-title],[data-desc]')) list.push(root);
    if (root.querySelectorAll) {
      var found = root.querySelectorAll('[title],[placeholder],[aria-label],[alt],[data-title],[data-desc]');
      for (var i = 0; i < found.length; i++) list.push(found[i]);
    }
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      if (el.closest && el.closest('[data-i18n-skip]')) continue;
      var dormEl = dormantSectionOf(el);
      if (dormEl && dormEl !== forceRoot) continue;
      for (var k = 0; k < ATTRS.length; k++) {
        var a = ATTRS[k];
        var v = el.getAttribute && el.getAttribute(a);
        if (!v || !hasCN.test(v)) continue;
        stats.nodes++;
        var en = lookup(norm(v));
        /* ★ 2026-11-30（无头审计）：权重输入框的 aria-label 是「域名仿冒官方品牌 权重」这种
           「维度名 + 空格 + 权重」现拼串，整串查不到、片段表也拼不出（维度名本身是一个整串键）。
           这里把尾巴摘掉、先译维度名再补 weight。 */
        if ((!en || en === v) && / 权重$/.test(v)) {
          var base = lookup(norm(v).replace(/ 权重$/, ''));
          if (base) en = base + ' weight';
        }
        if (en && en !== v) el.setAttribute(a, en);
      }
    }
  }

  /* 2026-12-05：`data-href-en="plans/index.en.html"` —— 英文界面下把 href 换成这条。
     为什么需要：方案页是生成期产出的静态文件（chrome-extension:// 下浏览器内置翻译不启用），
     英文版是另一份 html，入口必须跟着语言走；中文界面一律不动，保留原 href。
     只在整页翻译时做一次，且 attributeFilter 里不放它，避免 MutationObserver 自己触发自己。 */
  function applyLangHrefs() {
    if (!document.querySelectorAll) return;
    var list = document.querySelectorAll('[data-href-en]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var href = el.getAttribute('data-href-en');
      if (href && el.getAttribute('href') !== href) el.setAttribute('href', href);
    }
  }

  function applyAll() {
    walkText(document.body);
    walkAttrs(document.body);
    applyLangHrefs();
    // 首屏的 active 分区已经翻过，记下来 —— 切走再切回不必重扫
    var acts = document.querySelectorAll('.sec.active');
    for (var i = 0; i < acts.length; i++) if (acts[i].id) doneSections[acts[i].id] = 1;
    if (document.title) {
      var t = lookup(norm(document.title));
      if (t) document.title = t;
    }
    applied = true;
  }

  function translateNode(node) {
    if (!node) return;
    if (node.nodeType === 3) { swapNode(node); return; }
    walkText(node);
    walkAttrs(node);
  }

  // ★ 2026-11-30 修复（第二批）：节流原先只留「第一个」变更节点。
  //   一次 `nav.innerHTML = ...` 会产生几十条 mutation，结果只译了其中一条文本节点，
  //   侧栏「检测拦截/防护统计/关于」、页头副标题、底部「防护中」全都留在中文——
  //   表现就是「按钮能切了，但页面一半英文一半中文」。
  //   现在改为队列累积：同一帧内的所有变更节点都处理；超过阈值直接整页重扫。
  var queue = [];
  var BATCH_FULL = 40;   // 超过这么多节点，逐个跑不如整页扫一遍快

  function schedule(node) {
    if (node) queue.push(node);
    if (pending) return;
    pending = true;
    (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(function () {
      pending = false;
      var nodes = queue; queue = [];
      if (nodes.length > BATCH_FULL) { applyAll(); return; }
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (!n || !n.isConnected) continue;
        translateNode(n);
      }
    });
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'characterData') { schedule(m.target); continue; }
        /* ★ 2026-11-30：属性也要看。options.js 会在初始化时**重写**一批
           placeholder / title（例如「粘贴你的 VirusTotal API Key（保存时自动加密）」），
           这些赋值发生在首屏翻译之后；只监听 childList 的话它们就永久留在中文。
           这里只监听展示类属性（ATTRS），class / data-v 之类的逻辑属性不触发。 */
        if (m.type === 'attributes') { schedule(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) {
          var nd = m.addedNodes[j];
          if (nd.nodeType === 1 || nd.nodeType === 3) schedule(nd);
        }
      }
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }

  // ---------- 语言开关 ----------
  function setPressed(lang) {
    var box = document.getElementById('langSwitch');
    if (!box) return;
    var btns = box.querySelectorAll('[data-lang]');
    for (var i = 0; i < btns.length; i++) {
      var on = btns[i].getAttribute('data-lang') === lang;
      btns[i].classList.toggle('active', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
  }

  function syncArea() {
    try { return (PF.storage && PF.storage.sync) || null; } catch (e) { return null; }
  }

  function readLang(cb) {
    var area = syncArea();
    if (!area) { cb(DEFAULT_LANG); return; }
    try {
      area.get(LANG_KEY, function (r) {
        var v = r && r[LANG_KEY];
        // 旧值 zh/en 在这里就归一（后台负责写回存储，本页只读不写）
        cb(normalizeLang(v));
      });
    } catch (e) { cb(DEFAULT_LANG); }
  }

  function switchTo(next) {
    // 只接受「认得的语言」：规范代号或历史代号；垃圾值直接忽略
    if (next !== LANG_ZH && next !== LANG_EN && !isLegacyLang(next)) return;
    next = normalizeLang(next);
    if (next === lang) { setPressed(lang); return; }
    var area = syncArea();
    if (!area) {
      // 没有扩展存储（例如把 ui/options.html 当普通网页打开）：
      // 绝不刷新——否则会陷入「刷新 → 仍读不到 → 再点 → 再刷新」的死循环。
      setPressed(lang);
      showSwitchModal('fail');
      return;
    }
    // 立刻给出视觉反馈（写盘 + 刷新之间通常只有几十毫秒，慢的时候不至于像「没点上」）
    setPressed(next);
    try { sessionStorage.setItem(SWITCH_FLAG, next); } catch (e) {}
    // 同步镜像：重载后 boot() 第一时间就能读到新语言（见 MIRROR_KEY 注释）
    try { localStorage.setItem(MIRROR_KEY, next); } catch (e) {}
    // 强制刷新：不原地重译，避免同一页面残留半中半英。
    // 先等 set 的回调落盘再刷新——否则重载可能早于写入完成，语言被打回中文。
    var done = false;
    function go() { if (done) return; done = true; location.reload(); }
    try {
      area.set({ uiLang: next }, go);
      // 极少见：storage 回调不触发（扩展上下文失效）时兜底，避免按钮点了没反应
      setTimeout(go, 800);
    } catch (e) { setPressed(lang); showSwitchModal('fail'); }
  }

  function bindSwitch() {
    var box = document.getElementById('langSwitch');
    if (!box) return;
    box.addEventListener('click', function (ev) {
      var btn = ev.target.closest ? ev.target.closest('[data-lang]') : null;
      if (!btn) return;
      ev.preventDefault();
      switchTo(btn.getAttribute('data-lang'));
    });
  }

  // ---------- 切换后的提示弹窗 ----------
  /* 5.29：文案表的键就是语言代号（zh_CN / en_US），与 storage 里的值同形，
     于是 `MODAL_TEXT[lang]` 可以直接查 —— 不再需要「拿 zh/en 当键、再单独判英文」两套。 */
  var MODAL_TEXT = {
    zh_CN: {
      title: '语言已切换',
      // ★ 2026-12-01：旧文案是按「切语言只在设置页生效」写的，现已过时——
      //   内容脚本收到语言变化后会**自动**清掉旧 UI 并按新语言重跑分析。原文保留在此备查：
      //   body: '请刷新已打开的旧页面，以在旧页面上切换语言。',
      body: '已打开的页面会自动换成新语言（页面内的拦截提示会重新生成，约需一两秒）。若仍看到旧文案，刷新该页面即可。',
      ok: '知道了'
    },
    en_US: {
      title: 'Language switched',
      // 旧文案（同上，已过时）：body: 'Please refresh any pages you already have open so they switch to the new language.',
      body: 'Pages you already have open switch automatically (in-page warnings are regenerated, which takes a second or two). If you still see old wording, refresh that page.',
      ok: 'Got it'
    },
    fail: {
      title: '无法保存语言设置',
      body: '当前页面读不到扩展存储，语言无法保存。请在扩展的「设置」页里切换，或重新加载扩展后再试。',
      ok: '知道了',
      title_en: 'Cannot save the language setting',
      body_en: 'This page has no access to extension storage, so the language cannot be saved. Switch it from the extension settings page, or reload the extension and try again.',
      ok_en: 'Got it'
    }
  };

  function showSwitchModal(which) {
    var t = MODAL_TEXT[which] || MODAL_TEXT[DEFAULT_LANG];
    // fail 分支要和界面当前语言一致：lang 已是 en 就取 *_en 文案
    if (which === 'fail' && isEnglish(lang)) {
      t = { title: t.title_en, body: t.body_en, ok: t.ok_en };
    }
    var old = document.getElementById('sfLangModal');
    if (old) old.remove();

    var wrap = document.createElement('div');
    wrap.className = 'modal-overlay show';
    wrap.id = 'sfLangModal';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'sfLangModalTitle');

    var card = document.createElement('div');
    card.className = 'modal';

    var ico = document.createElement('div');
    ico.className = 'modal-ico';
    ico.innerHTML = '<svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#7db4ff" stroke-width="1.6"></circle>' +
                    '<path d="M3.5 12h17M12 3.2c4.2 4.6 4.2 13 0 17.6M12 3.2c-4.2 4.6-4.2 13 0 17.6" stroke="#7db4ff" stroke-width="1.4"></path></svg>';

    var h = document.createElement('h3');
    h.id = 'sfLangModalTitle';
    h.textContent = t.title;

    var p = document.createElement('p');
    p.textContent = t.body;

    var acts = document.createElement('div');
    acts.className = 'modal-actions';
    var ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'btn btn-primary';
    ok.id = 'sfLangModalOk';
    ok.textContent = t.ok;
    acts.appendChild(ok);

    card.appendChild(ico); card.appendChild(h); card.appendChild(p); card.appendChild(acts);
    wrap.appendChild(card);
    document.body.appendChild(wrap);

    function close() { wrap.remove(); }
    ok.addEventListener('click', close);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); }, { once: true });
    setTimeout(function () { try { ok.focus(); } catch (e) {} }, 30);
  }

  function maybeShowSwitchModal() {
    var flag = null;
    try { flag = sessionStorage.getItem(SWITCH_FLAG); } catch (e) {}
    if (!flag) return;
    try { sessionStorage.removeItem(SWITCH_FLAG); } catch (e) {}
    showSwitchModal(lang);
  }

  // ---------- 对外接口 ----------
  var API = {
    get lang() { return lang; },
    // 供 JS 拼装文案时使用：SFI18N.t('中文原文')，未收录则原样返回
    t: function (s) { return isEnglish(lang) ? (lookup(norm(String(s || ''))) || s) : s; },
    refresh: function () { if (isEnglish(lang)) applyAll(); },
    /* 切到某个分区时补翻它（options.js 的 activateSection 调）。
       doneSections 只省时间：重复翻同一段是幂等的（英文里没有汉字，swapNode 直接 return）。 */
    localizeSection: function (id) {
      if (!isEnglish(lang)) return;
      var sec = id ? document.getElementById(id) : null;
      if (!sec || doneSections[sec.id]) return;
      doneSections[sec.id] = 1;
      walkText(sec, sec);
      walkAttrs(sec, sec);
    },
    // 只读度量：{ nodes } —— 进入查表的候选数。用来验证「首屏只翻一块」而不是整页
    stats: stats,
    setLang: switchTo
  };
  // 5.16：原来是 window.SFI18N = API（全局挂载，R-7）。改为返回给模块作用域。

  function boot() {
    bindSwitch();
    // ① 先用同步镜像定语言：同一帧里随后执行的 options.js 才能按正确语言拼文案
    var cached = null;
    try { cached = localStorage.getItem(MIRROR_KEY); } catch (e) {}
    if (cached) applyLang(normalizeLang(cached), false);
    // ② 再用扩展存储确认（首次安装没有镜像，只能等这里）
    readLang(function (v) {
      applyLang(v, true);
    });
  }

  function applyLang(v, final) {
    var changed = (v !== lang);
    lang = v;
    try { localStorage.setItem(MIRROR_KEY, lang); } catch (e) {}
    document.documentElement.setAttribute('data-sf-lang', lang);
    // html[lang] 用 BCP-47 的短写法（en / zh-CN），与存储里的代号是两回事
    document.documentElement.lang = isEnglish(lang) ? 'en' : 'zh-CN';
    setPressed(lang);
    if (isEnglish(lang)) {
      applyAll();
      startObserver();
    }
    if (final) {
      maybeShowSwitchModal();
      document.documentElement.classList.add('sf-lang-ready');
    }
    if (changed) {
      try { window.dispatchEvent(new CustomEvent('sf-lang-change', { detail: lang })); } catch (e) {}
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  return API;
})();

export { SFI18N };
