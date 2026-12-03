// diff-gesture.js —— 手势信标搬迁的差分测试（5.21）
//
// 旧实现：从 .bak 里**原文切出** content/content.js 的 4957-5046 行
//   （let _gestureSentAt / GESTURE_STRONG_SEL / _gesturePayload / installGestureBeacon），
//   用 new Function 注入假 document / window / location / Date / isDownloadEntry / chrome 执行。
// 新实现：src/app/gesture/beacon.js 的 createGestureBeacon（端口注入）。
//
// 两侧喂**同一组**假 DOM 事件，比：
//   ① payloadOf 的返回值（逐字段 JSON，含字段顺序无关的深比较）
//   ② install 之后的「发出消息序列」与「节流次数」
//
// 为什么要差分而不是只跑新实现：手势判定决定后台是否给一次自动下载「背书」。
//   判强了 → 流氓站的静默下载被当成用户点的；判弱了 → 用户真点下载却被多问一次。
//   两个方向都是回归，只有和旧实现逐字段对齐才能保证搬迁没改语义。

'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261202_2340_step5_21_content', 'content', 'content.js');
const BEACON = path.join(ROOT, 'src', 'app', 'gesture', 'beacon.js');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v);

/* ---------------------------------------------------------------- 极简假 DOM */

const STRONG_SEL_PATTERNS = [
  { re: /^a\[href\]$/, m: (el) => el.tagName === 'A' && el.hasAttribute('href') },
  { re: /^button$/, m: (el) => el.tagName === 'BUTTON' },
  { re: /^\[role="button"\]$/, m: (el) => el.getAttribute('role') === 'button' },
  { re: /^\[download\]$/, m: (el) => el.hasAttribute('download') },
  { re: /^input\[type="submit"\]$/, m: (el) => el.tagName === 'INPUT' && el.getAttribute('type') === 'submit' },
  { re: /^input\[type="button"\]$/, m: (el) => el.tagName === 'INPUT' && el.getAttribute('type') === 'button' }
];
function matchSel(el, sel) {
  const p = STRONG_SEL_PATTERNS.find((x) => x.re.test(sel.trim()));
  return p ? p.m(el) : false;
}

function El(tag, attrs, opts) {
  opts = opts || {};
  const el = {
    nodeType: 1,
    tagName: String(tag).toUpperCase(),
    _attrs: Object.assign({}, attrs || {}),
    textContent: opts.text || '',
    innerText: opts.text || '',
    className: opts.cls || '',
    id: opts.id || '',
    parentElement: null,
    _kids: [],
    getAttribute(n) { return Object.prototype.hasOwnProperty.call(this._attrs, n) ? this._attrs[n] : null; },
    hasAttribute(n) { return Object.prototype.hasOwnProperty.call(this._attrs, n); },
    closest(sel) {
      let cur = this;
      while (cur && cur.nodeType === 1) {
        if (matchSel(cur, sel)) return cur;
        cur = cur.parentElement;
      }
      return null;
    },
    querySelector(sel) {
      const stack = this._kids.slice();
      while (stack.length) {
        const n = stack.shift();
        if (n.nodeType === 1 && matchSel(n, sel)) return n;
        if (n._kids) stack.push.apply(stack, n._kids);
      }
      return null;
    }
  };
  return el;
}
function append(parent, child) { child.parentElement = parent; parent._kids.push(child); return child; }

/** 造一棵固定的 DOM：body > wrap > card(btn-download, 文本「立即下载」) */
function buildDom() {
  const body = El('body');
  const wrap = append(body, El('div', {}, { cls: 'wrap' }));
  const card = append(wrap, El('div', {}, { cls: 'btn-download', text: '立即下载' }));
  const inner = append(card, El('span', {}, { text: '立即下载' }));
  const link = append(body, El('a', { href: 'https://dl.test/pkg/Setup.exe' }));
  const relLink = append(body, El('a', { href: '/files/tool.zip' }));
  const jsLink = append(body, El('a', { href: 'javascript:void(0)', download: '' }));
  const hashLink = append(body, El('a', { href: '#section' }));
  const btn = append(body, El('button', {}, { text: '免费下载' }));
  const plain = append(body, El('div', {}, { text: '普通文字' }));
  const deep = append(body, El('div', {}, { cls: 'x' }));
  let cur = deep;
  for (let i = 0; i < 3; i++) cur = append(cur, El('div', {}, { cls: 'lvl' + i }));
  return { body, wrap, card, inner, link, relLink, jsLink, hashLink, btn, plain, deep, deepLeaf: cur };
}

/* ---------------------------------------------------------------- 旧实现（切原文） */

function sliceBak(fromLine, toLine) {
  const raw = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  return raw.slice(fromLine - 1, toLine).join('\n');
}

const OLD_SRC = sliceBak(4957, 5046);
// 双向校验：锚点找不到 / 切偏了都要立刻炸，不能静默通过
if (OLD_SRC.indexOf('let _gestureSentAt = 0;') < 0) throw new Error('旧实现切片起点错位');
if (OLD_SRC.indexOf('function _gesturePayload(ev)') < 0) throw new Error('旧实现切片缺 _gesturePayload');
if (OLD_SRC.indexOf('function installGestureBeacon()') < 0) throw new Error('旧实现切片缺 installGestureBeacon');
if (OLD_SRC.indexOf('启动：document_start') >= 0) throw new Error('旧实现切片越界（切到启动段）');

function loadOld(dom, env) {
  const sent = [];
  const chrome = {
    runtime: {
      lastError: null,
      sendMessage(msg, cb) { sent.push(msg); if (typeof cb === 'function') cb(); }
    }
  };
  const document = {
    body: dom.body,
    get activeElement() { return env.active || null; }
  };
  const win = { addEventListener() {} };
  const location = { href: 'https://page.test/landing/index.html', origin: 'https://page.test' };
  const DateStub = { now: () => env.now };
  const factory = new Function(
    'document', 'window', 'location', 'isDownloadEntry', 'chrome', 'Date',
    OLD_SRC + '\nreturn { payload: _gesturePayload, install: installGestureBeacon };'
  );
  const api = factory(document, win, location, env.isDownloadEntry, chrome, DateStub);
  return { api, sent };
}

async function loadNew(dom, env) {
  const mod = await import(pathToFileURL(BEACON).href);
  const sent = [];
  const api = mod.createGestureBeacon({
    win: { addEventListener() {} },
    doc: { body: dom.body, get activeElement() { return env.active || null; } },
    loc: { href: 'https://page.test/landing/index.html', origin: 'https://page.test' },
    now: () => env.now,
    isDownloadEntry: env.isDownloadEntry,
    send: (p) => sent.push(p)
  });
  return { api, sent };
}

/* ---------------------------------------------------------------- 用例 */

(async function () {
  const dom = buildDom();

  /* isDownloadEntry 的桩：只有 .btn-download 那个卡片算下载入口 ——
     两侧必须用**同一个**桩，否则比的是「谁的判定更宽」而不是「搬迁有没有改行为」 */
  const isDl = function (el) {
    try {
      return !!(el && el.className && String(el.className).indexOf('btn-download') >= 0);
    } catch (e) { return false; }
  };

  const mkEnv = (over) => Object.assign({ now: 1000, active: null, isDownloadEntry: isDl }, over || {});
  const ev = (type, target, extra) => Object.assign({ type, target, isTrusted: true }, extra || {});

  /* ============ 1. payloadOf 逐字段 ============ */
  console.log('1) payloadOf：DOM 事件 → 消息');
  {
    const cases = [
      ['点普通下载链接 → strong + 绝对 URL/主机/文件名', ev('click', dom.link)],
      ['点相对路径链接 → URL 按当前页解析', ev('click', dom.relLink)],
      ['点容器型下载按钮（div.btn-download）→ strong', ev('click', dom.card)],
      ['点容器内 span → 向上找到下载入口', ev('click', dom.inner)],
      ['点深度 3 层的普通 div → weak（超过 4 层不再上溯）', ev('click', dom.deepLeaf)],
      ['点 body 空白 → weak', ev('click', dom.body)],
      ['点普通文字 div → weak', ev('click', dom.plain)],
      ['点 button → strong', ev('click', dom.btn)],
      ['点 javascript: 链接 → strong 但 url 为空', ev('click', dom.jsLink)],
      ['点 #hash 链接 → strong 但 url 为空', ev('click', dom.hashLink)],
      ['keydown Enter 且焦点在链接上 → strong', ev('keydown', dom.body, { key: 'Enter' })],
      ['keydown Enter 且焦点在普通 div → weak', ev('keydown', dom.plain, { key: 'Enter' })]
    ];

    for (const [name, e] of cases) {
      // 键盘用例要把焦点放进 activeElement
      const active = (e.type === 'keydown')
        ? (name.indexOf('焦点在链接') >= 0 ? dom.link : dom.plain)
        : null;
      const env = mkEnv({ active });
      const oldR = loadOld(dom, env);
      const newR = await loadNew(dom, env);
      const a = oldR.api.payload(e);
      const b = newR.api._payloadOf(e);
      t(name, j(a) === j(b), '旧=' + j(a) + ' 新=' + j(b));
    }
  }

  /* ============ 2. 强/弱语义（不是「相等」而是「该强就强」） ============ */
  console.log('\n2) 强/弱语义：后台只认 strong');
  {
    const env = mkEnv();
    const newR = await loadNew(dom, env);
    t('点容器型下载按钮 → strong（不能因为不是 <a>/<button> 就降级）',
      newR.api._payloadOf(ev('click', dom.card)).strength === 'strong');
    t('点空白 → weak（不能给静默下载背书）',
      newR.api._payloadOf(ev('click', dom.body)).strength === 'weak');
    const p = newR.api._payloadOf(ev('click', dom.card));
    t('容器型入口也带 dl=true（文本含「下载」）', p.dl === true, j(p));
  }

  /* ============ 3. install：监听与节流 ============ */
  console.log('\n3) install：三个监听 + 300ms 节流 + isTrusted');
  {
    // 假 window 记录注册的监听，供手工触发
    function mkWin(handlers) {
      return { addEventListener(type, fn, cap) { handlers.push({ type, fn, cap }); } };
    }
    async function run(api, dom2, env, script) {
      return script;
    }

    // 3a) 旧实现
    const hOld = [];
    const sentOld = [];
    {
      const document2 = { body: dom.body, get activeElement() { return null; } };
      const location2 = { href: 'https://page.test/', origin: 'https://page.test' };
      const win2 = mkWin(hOld);
      const chrome2 = { runtime: { lastError: null, sendMessage(m, cb) { sentOld.push(m); if (cb) cb(); } } };
      const f = new Function('document', 'window', 'location', 'isDownloadEntry', 'chrome', 'Date',
        OLD_SRC + '\nreturn installGestureBeacon;');
      const install = f(document2, win2, location2, isDl, chrome2, { now: () => 1000 });
      install();
    }
    // 3b) 新实现
    const hNew = [];
    const sentNew = [];
    {
      const mod = await import(pathToFileURL(BEACON).href);
      const api = mod.createGestureBeacon({
        win: mkWin(hNew),
        doc: { body: dom.body, get activeElement() { return null; } },
        loc: { href: 'https://page.test/', origin: 'https://page.test' },
        now: () => 1000,
        isDownloadEntry: isDl,
        send: (p) => sentNew.push(p)
      });
      api.install();
    }

    t('两侧都注册了 3 个监听（pointerdown / click / keydown）', hOld.length === 3 && hNew.length === 3,
      '旧=' + hOld.length + ' 新=' + hNew.length);
    t('监听类型与顺序一致',
      j(hOld.map((x) => x.type)) === j(hNew.map((x) => x.type)) &&
      j(hOld.map((x) => !!x.cap)) === j(hNew.map((x) => !!x.cap)),
      j(hOld.map((x) => x.type)) + ' vs ' + j(hNew.map((x) => x.type)));

    const fire = (handlers, type, e) => {
      const hit = handlers.filter((h) => h.type === type);
      hit.forEach((h) => h.fn(e));
    };

    // 3c) isTrusted=false 必须不发
    fire(hOld, 'click', ev('click', dom.link, { isTrusted: false }));
    fire(hNew, 'click', ev('click', dom.link, { isTrusted: false }));
    t('isTrusted=false 时两侧都不发', sentOld.length === 0 && sentNew.length === 0,
      '旧=' + sentOld.length + ' 新=' + sentNew.length);

    // 3d) 第一次真实点击 → 发一条
    fire(hOld, 'click', ev('click', dom.link));
    fire(hNew, 'click', ev('click', dom.link));
    t('真实点击各发一条', sentOld.length === 1 && sentNew.length === 1,
      '旧=' + sentOld.length + ' 新=' + sentNew.length);
    t('发出的消息逐字段一致', j(sentOld[0]) === j(sentNew[0]), '旧=' + j(sentOld[0]) + ' 新=' + j(sentNew[0]));

    // 3e) 节流：同一时刻再点一次 → 不发
    fire(hOld, 'click', ev('click', dom.link));
    fire(hNew, 'click', ev('click', dom.link));
    t('300ms 内第二次点击被节流（两侧一致）', sentOld.length === 1 && sentNew.length === 1,
      '旧=' + sentOld.length + ' 新=' + sentNew.length);

    // 3f) keydown 只认 Enter / 空格
    fire(hOld, 'keydown', ev('keydown', dom.body, { key: 'a' }));
    fire(hNew, 'keydown', ev('keydown', dom.body, { key: 'a' }));
    t('普通按键不触发上报（两侧一致）', sentOld.length === 1 && sentNew.length === 1,
      '旧=' + sentOld.length + ' 新=' + sentNew.length);
  }

  /* ============ 4. 反向护栏 ============ */
  console.log('\n4) 反向护栏：实现只有一份');
  {
    const main = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
    t('content/main.js 里不再有 _gesturePayload 实现',
      main.indexOf('function _gesturePayload') < 0);
    t('content/main.js 里不再有 GESTURE_STRONG_SEL 常量',
      main.indexOf('GESTURE_STRONG_SEL') < 0);
    t('content/main.js 保留了 installGestureBeacon 薄壳（启动处调用与测试锚点不动）',
      /function installGestureBeacon\(\) \{ GESTURE\.install\(\); \}/.test(main));
    t('beacon.js 不 import 任何模块（端口注入）',
      !/^\s*import\s/m.test(fs.readFileSync(BEACON, 'utf8')));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});
