/*
 * tools/lib/fake-dom.js —— **可写**的极简 DOM，给「页面内 UI 编排」的差分测试用
 *
 * 与 lib/mini-dom.js 的分工：
 *   mini-dom   只读 —— 解析一段 HTML，供「采集层 / 渲染层输出结构」的断言使用。
 *   fake-dom   可写 —— 能 createElement / appendChild / remove / setAttribute / classList /
 *              innerHTML / addEventListener，并且能**触发**已绑的事件。
 *
 * 为什么要另写一个：横幅编排的整个行为就是「建节点 → 排序插入 → 绑关闭 → 移除后回收容器」，
 * 只读 DOM 根本跑不起来。而这类行为又最值得差分 —— 排序错一位、关闭后容器没回收，
 * 在浏览器里表现为「横幅压在红色横幅上」「页面顶部留一条空白」，都很容易漏掉。
 *
 * 刻意**不做**的事：不实现 JS 属性反射（`el.href` 之类）、不做 CSS 级联、不做事件冒泡。
 * 需要哪个就加哪个，加的时候在注释里写明「谁在用它」。
 */
'use strict';

const { parseHtml } = require('./mini-dom.js');

/* ---------------------------------------------------------------- 选择器 */

/**
 * 支持四种基本形状及其**组合**（够用，且不会因为「半吊子支持」产生假绿）：
 *   tag / .class / #id / [attr] / [attr="value"] / tag[attr] / tag.class
 * 组合这一条不是可选：`querySelector('a[href]')` 在「容器里抠下载地址」那条路径上是关键，
 * 不支持的话两侧都会返回空串 —— 测试会变成「两个都错，所以相等」的假绿。
 */
function matchSimple(el, sel) {
  const s = String(sel).trim();
  if (!s) return false;
  const m = /^([a-zA-Z][\w-]*)?(?:(\.|#)([\w-]+))?(?:\[([\w:-]+)(?:=["']([^"']*)["'])?\])?$/.exec(s);
  if (!m) return false;
  const tag = m[1];
  const kind = m[2];
  const name = m[3];
  const attr = m[4];
  const val = m[5];
  if (!tag && !kind && !attr) return false;
  if (tag && el.tagName !== tag.toUpperCase()) return false;
  if (kind === '.' && !el.classList.contains(name)) return false;
  if (kind === '#' && el.getAttribute('id') !== name) return false;
  if (attr) {
    const v = el.getAttribute(attr);
    if (v === null) return false;
    if (val !== undefined && v !== val) return false;
  }
  return true;
}

function matchAny(el, sel) {
  return String(sel).split(',').some((g) => matchSimple(el, g.trim()));
}

/* ---------------------------------------------------------------- 元素 */

function El(tag, doc) {
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    _tag: String(tag).toLowerCase(),
    attrs: Object.create(null),
    children: [],
    parent: null,
    _text: '',
    _listeners: Object.create(null),
    _rect: { top: 0, bottom: 0 },
    _doc: doc,
    // style 只实现 setProperty：容器定位那条断言关心的就是「有没有带 important」
    style: {
      _props: [],
      setProperty(k, v, prio) { this._props.push({ k, v, prio }); },
      getPropertyValue(k) { const h = this._props.filter((p) => p.k === k); return h.length ? h[h.length - 1].v : ''; }
    },

    getAttribute(n) {
      const k = String(n).toLowerCase();
      return Object.prototype.hasOwnProperty.call(this.attrs, k) ? this.attrs[k] : null;
    },
    setAttribute(n, v) { this.attrs[String(n).toLowerCase()] = String(v); },
    hasAttribute(n) { return Object.prototype.hasOwnProperty.call(this.attrs, String(n).toLowerCase()); },
    removeAttribute(n) { delete this.attrs[String(n).toLowerCase()]; },

    get id() { return this.getAttribute('id') || ''; },
    set id(v) { this.setAttribute('id', v); },
    get className() { return this.getAttribute('class') || ''; },
    set className(v) { this.setAttribute('class', v); },

    /**
     * dataset 用 Proxy 直接映射到 data-* 属性 —— 不存第二份状态，就不会出现
     * 「setAttribute 了但 dataset 没变」这种假绿。`delete el.dataset.x` 也映射成移除属性。
     * neutralize/restore 那套账本全靠 dataset.sfBlocked，所以这里必须和真实 DOM 同构。
     */
    get dataset() {
      const self = this;
      if (!self._datasetProxy) {
        const attrOf = (k) => 'data-' + String(k).replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
        self._datasetProxy = new Proxy({}, {
          get(t, k) {
            if (typeof k !== 'string') return undefined;
            const v = self.getAttribute(attrOf(k));
            return v === null ? undefined : v;
          },
          set(t, k, v) { self.setAttribute(attrOf(k), v); return true; },
          has(t, k) { return self.hasAttribute(attrOf(k)); },
          deleteProperty(t, k) { self.removeAttribute(attrOf(k)); return true; },
          ownKeys() {
            return Object.keys(self.attrs)
              .filter((a) => a.indexOf('data-') === 0)
              .map((a) => a.slice(5).replace(/-([a-z])/g, (m, c) => c.toUpperCase()));
          },
          getOwnPropertyDescriptor() { return { enumerable: true, configurable: true }; }
        });
      }
      return self._datasetProxy;
    },

    /** 子树内按标签收集（`'*'` 表示全部）。_isHugeContainer 靠它判断「这是不是一个整页容器」 */
    getElementsByTagName(tag) {
      const want = String(tag).toUpperCase();
      const out = [];
      walk(this, (n) => { if (want === '*' || n.tagName === want) out.push(n); });
      return out;
    },

    classList: {
      add(...cs) { const cur = el.className.split(/\s+/).filter(Boolean); cs.forEach((c) => { if (cur.indexOf(c) < 0) cur.push(c); }); el.className = cur.join(' '); },
      remove(...cs) { el.className = el.className.split(/\s+/).filter((x) => x && cs.indexOf(x) < 0).join(' '); },
      contains(c) { return (' ' + el.className + ' ').indexOf(' ' + c + ' ') >= 0; },
      toggle(c, force) {
        const has = el.classList.contains(c);
        const want = (force === undefined) ? !has : !!force;
        if (want) el.classList.add(c); else el.classList.remove(c);
        return want;
      }
    },

    get textContent() {
      let out = this._text || '';
      for (const c of this.children) out += c.textContent;
      return out;
    },
    set textContent(v) {
      this._text = String(v == null ? '' : v);
      this.children.forEach((c) => { c.parent = null; });
      this.children = [];
    },

    /** 解析一段 HTML 片段并挂成子节点（渲染层给的就是这种扁平结构） */
    get innerHTML() {
      return this.children.map((c) => c.outerHTML).join('');
    },
    set innerHTML(html) {
      this.children.forEach((c) => { c.parent = null; });
      this.children = [];
      this._text = '';
      const parsed = parseHtml(String(html == null ? '' : html));
      for (const mini of parsed.root.children) attachFragment(this, mini);
    },

    get outerHTML() {
      const a = Object.keys(this.attrs).map((k) => ' ' + k + '="' + this.attrs[k] + '"').join('');
      return '<' + this._tag + a + '>' + (this._text || '') + this.innerHTML + '</' + this._tag + '>';
    },

    appendChild(child) { return insertInto(this, child, null); },
    insertBefore(child, ref) { return insertInto(this, child, ref); },
    /** 真实 DOM 里 parentElement 与 parent 同义（文本节点除外，本实现不建文本节点） */
    get parentElement() { return this.parent; },
    remove() {
      if (this.parent) {
        const i = this.parent.children.indexOf(this);
        if (i >= 0) this.parent.children.splice(i, 1);
        this.parent = null;
      }
    },

    querySelectorAll(sel) {
      const out = [];
      walk(this, (n) => { if (matchAny(n, sel)) out.push(n); });
      return out;
    },
    querySelector(sel) {
      const r = this.querySelectorAll(sel);
      return r.length ? r[0] : null;
    },

    getBoundingClientRect() { return { top: this._rect.top, bottom: this._rect.bottom }; },

    addEventListener(type, fn) {
      (this._listeners[type] = this._listeners[type] || []).push(fn);
    },
    /** 触发已绑事件（测试用）。返回被调用次数，便于断言「按钮真的接上了」。 */
    _fire(type, ev) {
      const list = this._listeners[type] || [];
      const e = Object.assign({ type, target: this, stopPropagation() {}, preventDefault() {} }, ev || {});
      list.forEach((fn) => fn(e));
      return list.length;
    },

    get isConnected() { return !!this._connected(); },
    _connected() {
      let cur = this;
      while (cur) {
        if (cur._isRoot) return true;
        cur = cur.parent;
      }
      return false;
    }
  };
  return el;
}

function insertInto(parent, child, ref) {
  if (!child) return child;
  if (child.parent) child.remove();
  child.parent = parent;
  if (ref) {
    const i = parent.children.indexOf(ref);
    parent.children.splice(i < 0 ? parent.children.length : i, 0, child);
  } else {
    parent.children.push(child);
  }
  return child;
}

function walk(node, fn) {
  for (const c of node.children) {
    if (c.nodeType !== 1) continue;
    fn(c);
    walk(c, fn);
  }
}

/** 把 mini-dom 解析出来的只读元素转成可写元素（保留标签/属性/文本/子树） */
function attachFragment(parent, mini) {
  const el = El(mini._tag, parent._doc);
  Object.keys(mini.attrs || {}).forEach((k) => { el.attrs[k] = mini.attrs[k]; });
  el._text = mini._text || '';
  parent.children.push(el);
  el.parent = parent;
  for (const c of mini.children || []) attachFragment(el, c);
  return el;
}

/* ---------------------------------------------------------------- 文档 */

function createDom(html, opt) {
  const o = opt || {};
  const doc = {
    nodeType: 9,
    title: '',
    documentElement: null,
    body: null,
    hidden: false,
    fullscreenElement: null,
    activeElement: null,

    createElement(tag) { return El(tag, doc); },

    getElementById(id) {
      let hit = null;
      walk(doc.documentElement, (n) => { if (!hit && n.getAttribute('id') === id) hit = n; });
      return hit;
    },
    querySelectorAll(sel) {
      const out = [];
      walk(doc.documentElement, (n) => { if (matchAny(n, sel)) out.push(n); });
      return out;
    },
    querySelector(sel) {
      const r = doc.querySelectorAll(sel);
      return r.length ? r[0] : null;
    },
    addEventListener() {},
    removeEventListener() {}
  };

  const root = El('html', doc);
  root._isRoot = true;
  const body = El('body', doc);
  root.appendChild(body);
  doc.documentElement = root;
  doc.body = body;

  if (html) {
    const parsed = parseHtml(String(html));
    for (const mini of parsed.root.children) attachFragment(body, mini);
  }
  return { document: doc, body: root };
}

module.exports = { createDom, El, matchSimple };
