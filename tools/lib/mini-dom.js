/*
 * tools/lib/mini-dom.js —— 给采集层差分测试用的「够用的 DOM」
 *
 * 为什么要自己写：项目约定 tools/package.json 只能有 1 个 devDependency（esbuild，P-2），
 *   不能为了一次差分把 jsdom 拉进来。采集层实际用到的 DOM 能力非常窄，列出来就这几样：
 *     getElementsByTagName('*') / querySelectorAll(简单选择器) / getAttribute /
 *     innerText / textContent / outerHTML / title / body / documentElement
 *   超出这个范围的用法会直接抛错（而不是悄悄返回空数组）—— 宁可测试红，也不要假绿。
 *
 * 支持的 CSS 选择器：逗号分组、标签名、`[attr]`、`tag[attr]`、`*`。
 *   够用于采集层；不支持后代/子代/类/伪类 —— 真用到时会抛「不支持的选择器」。
 */

function parseAttrs(raw) {
  const attrs = {};
  if (!raw) return attrs;
  const re = /([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+))/g;
  let m;
  while ((m = re.exec(raw))) attrs[m[1].toLowerCase()] = m[3] !== undefined ? m[3] : (m[4] !== undefined ? m[4] : m[5]);
  return attrs;
}

const VOID_TAGS = new Set(['meta', 'link', 'img', 'br', 'hr', 'input', 'source', 'embed', 'area', 'base', 'col', 'param', 'track', 'wbr']);
const RAW_TEXT_TAGS = new Set(['script', 'style', 'title', 'textarea']);
// 块级元素在真实浏览器里会让 innerText 产生换行。这里必须模拟：
//   不换行的话相邻元素文本会粘成一条长串，正文里的裸 URL 会把后面的中文一起吞进去
//   （"…/app.7z立即下载网盘下载"），classifyLink 认不出扩展名，差分就会漏掉整条路径。
const BLOCK_TAGS = new Set(['html', 'body', 'div', 'p', 'li', 'ul', 'ol', 'tr', 'td', 'th', 'table',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'section', 'article', 'header', 'footer', 'main', 'nav',
  'form', 'blockquote', 'pre', 'br', 'hr', 'dd', 'dt', 'figure', 'figcaption']);

function makeElement(tag, attrs) {
  return {
    nodeType: 1,
    tagName: tag.toUpperCase(),
    _tag: tag.toLowerCase(),
    attrs: attrs,
    children: [],
    parent: null,
    _text: '',
    isConnected: true,
    getAttribute(name) {
      const k = String(name).toLowerCase();
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(this.attrs, String(name).toLowerCase());
    },
    get textContent() {
      let out = this._text || '';
      for (const c of this.children) out += c.textContent;
      return out;
    },
    get innerText() {
      if (this._tag === 'script' || this._tag === 'style') return this._text || '';
      let out = this._text || '';
      for (const c of this.children) out += (c._tag === 'script' || c._tag === 'style') ? '' : c.innerText;
      return BLOCK_TAGS.has(this._tag) ? '\n' + out + '\n' : out;
    },
    get innerHTML() {
      return this.children.map((c) => c.outerHTML).join('');
    },
    get outerHTML() {
      const a = Object.keys(this.attrs).map((k) => ` ${k}="${this.attrs[k]}"`).join('');
      if (VOID_TAGS.has(this._tag)) return `<${this._tag}${a}>`;
      // 纯文本必须一起输出：采集层会拿 outerHTML 再扫一遍内嵌直链，
      //   只吐标签的话「HTML 文本里裸链」这条路径在测试里永远走不到（假绿）。
      return `<${this._tag}${a}>${this._text || ''}${this.innerHTML}</${this._tag}>`;
    }
  };
}

/** 解析 HTML → { all: 元素数组, byTag: Map, root, body, title } */
function parseHtml(html) {
  const all = [];
  const root = makeElement('html', {});
  const stack = [root];
  const re = /<(\/?)([a-zA-Z][\w:-]*)((?:\s+[^>]*?)?)(\/?)>/g;
  let last = 0;
  let m;
  const appendText = (txt) => {
    if (!txt) return;
    const top = stack[stack.length - 1];
    top._text = (top._text || '') + txt.replace(/&nbsp;/g, ' ');
  };
  while ((m = re.exec(html))) {
    appendText(html.slice(last, m.index));
    last = re.lastIndex;
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (closing) {
      // 弹栈到同名标签（容忍不闭合）
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i]._tag === tag) { stack.length = i; break; }
      }
      continue;
    }
    const el = makeElement(tag, parseAttrs(m[3]));
    el.parent = stack[stack.length - 1];
    el.parent.children.push(el);
    all.push(el);
    if (!m[4] && !VOID_TAGS.has(tag)) {
      if (RAW_TEXT_TAGS.has(tag)) {
        // script/style/title：吞到对应闭合标签为止，保留原文
        const endRe = new RegExp('</' + tag + '\\s*>', 'i');
        const rest = html.slice(re.lastIndex);
        const em = endRe.exec(rest);
        const body = em ? rest.slice(0, em.index) : rest;
        el._text = body;
        re.lastIndex += (em ? em.index + em[0].length : rest.length);
        last = re.lastIndex;
      } else {
        stack.push(el);
      }
    }
  }
  appendText(html.slice(last));

  const byTag = new Map();
  for (const el of all) {
    if (!byTag.has(el._tag)) byTag.set(el._tag, []);
    byTag.get(el._tag).push(el);
  }
  const htmlEl = byTag.get('html') ? byTag.get('html')[0] : root;
  const body = byTag.get('body') ? byTag.get('body')[0] : htmlEl;
  const titleEl = byTag.get('title') ? byTag.get('title')[0] : null;
  return { all, byTag, root: htmlEl, body, title: titleEl ? titleEl.textContent.trim() : '', source: html };
}

function matchSimple(el, sel) {
  const m = /^(\*|[a-zA-Z][\w-]*)?\s*(?:\[([\w:.-]+)\])?$/.exec(sel.trim());
  if (!m) throw new Error('mini-dom: 不支持的选择器 "' + sel + '"');
  const tag = m[1];
  const attr = m[2];
  if (tag === '*' || !tag) { /* 任意标签 */ }
  else if (el._tag !== tag.toLowerCase()) return false;
  if (attr && !el.hasAttribute(attr)) return false;
  return true;
}

/**
 * 建一个「长得像浏览器」的沙箱环境。
 * @param {string} html  页面 HTML
 * @param {object} [opt] { hostname, href, flags } —— flags 用来模拟 window.React 之类
 */
function createDom(html, opt) {
  const o = opt || {};
  const parsed = parseHtml(html);
  const doc = {
    nodeType: 9,
    title: parsed.title,
    documentElement: parsed.root,
    body: parsed.body,
    _parsed: parsed,
    getElementsByTagName(tag) {
      if (tag === '*') return parsed.all.slice();
      return (parsed.byTag.get(String(tag).toLowerCase()) || []).slice();
    },
    querySelectorAll(sel) {
      const groups = String(sel).split(',').map((s) => s.trim()).filter(Boolean);
      const out = [];
      const seen = new Set();
      for (const g of groups) {
        for (const el of parsed.all) {
          if (seen.has(el)) continue;
          if (matchSimple(el, g)) { out.push(el); seen.add(el); }
        }
      }
      return out;
    },
    querySelector(sel) {
      const r = doc.querySelectorAll(sel);
      return r.length ? r[0] : null;
    },
    addEventListener() {},
    removeEventListener() {}
  };

  const win = {
    addEventListener() {},
    removeEventListener() {},
    setTimeout: setTimeout,
    clearTimeout: clearTimeout,
    setInterval: setInterval,
    clearInterval: clearInterval,
    MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
    document: doc,
    navigator: { userAgent: 'node' }
  };
  if (o.flags) Object.assign(win, o.flags);

  const loc = {
    href: o.href || 'https://example.com/page.html',
    hostname: o.hostname || 'example.com',
    protocol: 'https:'
  };
  win.location = loc;

  return { window: win, document: doc, location: loc, parsed };
}

module.exports = { createDom, parseHtml };
