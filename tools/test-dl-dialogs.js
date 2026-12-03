#!/usr/bin/env node
/**
 * tools/test-dl-dialogs.js —— 两个「下载被拦」弹窗的行为测试（5.31 外移后新增）
 *
 * 跑法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-dl-dialogs.js
 *
 * 这段代码最容易出错的地方**不是文案**，是顺序：
 *   ① 「仍要下载」必须**先**把 URL 交给后台、拿到回执**再**重放点击
 *      （反了就会被 onCreated 抢先取消，用户看到「点了没用」）；
 *   ② 后台回执说 `resumed` ⇒ 那条暂停的下载已经继续，**不能**再重放（会下两份）；
 *   ③ 记录「拦截一次」只在页面级拦截时做，fromBackground 那条后台已经计过数；
 *   ④ 没有任何可重放入口时，必须如实提示，不能假装已放行。
 * 所以这里用 jsdom 真点按钮、真看消息与 DOM。
 */
'use strict';

const path = require('path');
const UI = require('./lib/ui-esm.js');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('SKIP：未安装 jsdom（本地可用 NODE_PATH=/tmp/jsd/node_modules 跑）');
  process.exit(0);
}

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

const dom = new JSDOM('<!doctype html><html><body><a id="entry" href="/x.exe">下载</a></body></html>', {
  url: 'https://evil.test/', runScripts: 'outside-only', pretendToBeVisual: true
});
const win = dom.window;
const doc = win.document;

const NS_WARN = UI.loadIntoWindow(win, 'src/app/content/warn-overlay/index.js');
const NS_DLG = UI.loadIntoWindow(win, 'src/app/content/dl-dialogs/index.js');

const native = {
  byId: (id) => doc.getElementById(id),
  mk: (tag) => doc.createElement(tag),
  put: (parent, el) => (parent && el ? parent.appendChild(el) : null),
  rm: (el) => { try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {} },
  attr: (el, name) => (el && el.getAttribute ? el.getAttribute(name) : null),
  setAttribute: win.Element.prototype.setAttribute,
  qs: (root, sel) => (root && root.querySelector ? root.querySelector(sel) : null),
  qsAll: (root, sel) => (root && root.querySelectorAll ? root.querySelectorAll(sel) : []),
  on: (el, type, fn, opts) => el.addEventListener(type, fn, opts)
};

const ui = {
  downloadBlockedHtml: (o) => '<div class="sf-card"><h2 class="sf-title">下载已被拦截</h2>' +
    '<p class="sf-sub">' + o.host + '</p>' +
    '<button data-sf-act="dl-keep" id="sf-dl-keep" type="button">保持拦截</button>' +
    '<button data-sf-act="dl-allow" id="sf-dl-allow" type="button">仍要下载</button>' +
    (o.dlMgrNoticeOn ? '<p class="sf-foot">dlmgr</p>' : '') + '</div>',
  extDownloadHtml: (o) => '<div class="sf-card"><h2 class="sf-title">已拦截可疑下载</h2>' +
    '<p class="sf-sub">' + o.host + ' / ' + (o.filename || '') + '</p>' +
    '<button data-sf-act="dl-ext-keep" id="sf-dl-ext-keep" type="button">保持拦截</button>' +
    '<button data-sf-act="dl-ext-allow" id="sf-dl-ext-allow" type="button">放行</button></div>'
};

const overlay = NS_WARN.createWarnOverlay({
  doc: doc, win: win, native: native, ui: ui, MutationObserver: win.MutationObserver,
  hostname: () => 'evil.test', fontMode: () => 'system', t: (zh) => zh, toast: () => {},
  localize: () => {}, acknowledged: () => false, markAcknowledged: () => {}, onContinue: () => {},
  countBlocked: () => 0, syncBlacklistButton: () => {}, actionsFor: () => ({}), bannerActions: () => ({})
});

function makeDialogs(over) {
  over = over || {};
  const log = [];
  const api = NS_DLG.createDownloadDialogs({
    doc: doc,
    ui: ui,
    byId: (id) => doc.getElementById(id),
    mount: overlay.mount,
    finish: overlay.finish,
    forceWhiteText: overlay.forceWhiteText,
    close: overlay.close,
    fontMode: () => over.fontMode || 'system',
    msg: (payload, cb) => {
      log.push(['msg', payload]);
      if (over.msg === 'fail') return false;
      if (typeof cb === 'function') cb(over.resp);
      return true;
    },
    toast: (m) => log.push(['toast', m]),
    allowNextAction: (ms) => log.push(['allowNext', ms]),
    restoreEntryHandlers: (el) => log.push(['restore', el && el.id]),
    getEntryDownloadUrl: (el) => (el && el.getAttribute ? (el.getAttribute('href') || '') : ''),
    absolutizeUrl: (u) => (u ? new win.URL(u, 'https://evil.test/').href : ''),
    extractBlockUrl: (opts) => (opts && opts.url) || (opts && opts.target ? opts.target.getAttribute('href') : ''),
    recordBlocked: (host, url) => log.push(['record', host, url]),
    dlMgrNoticeOn: () => !!over.dlMgr,
    setTimeout: (fn, ms) => win.setTimeout(fn, ms)
  });
  return { api, log };
}

const click = (el) => el.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function reset() {
  ['sf-dl-blocked', 'sf-dl-ext', 'sf-overlay'].forEach((id) => {
    const el = doc.getElementById(id);
    if (el) el.remove();
  });
}

(async function () {
  /* ---------------------------------------------------------- 1. 页面级拦截弹窗 */
  {
    reset();
    const d = makeDialogs();
    const entry = doc.getElementById('entry');
    const ok = d.api.showBlocked('evil.test', { url: 'https://evil.test/a.exe', target: entry });
    const ov = doc.getElementById('sf-dl-blocked');
    t('[1] 弹窗挂上且返回 true', ok === true && !!ov);
    t('[1] 卡片渲染进浮层', !!ov && /下载已被拦截/.test(ov.textContent));
    t('[1] 渲染成功后保底条被撤', !!ov && !ov.querySelector('[data-sf-fallback]'));
    t('[1] 同 id 已存在时不重复弹', d.api.showBlocked('evil.test', {}) === false && doc.querySelectorAll('#sf-dl-blocked').length === 1);
    t('[1] 页面级拦截会记一次拦截（host + 绝对 URL）',
      d.log.some((c) => c[0] === 'record' && c[1] === 'evil.test' && /a\.exe$/.test(c[2])),
      JSON.stringify(d.log.filter((c) => c[0] === 'record')));
  }

  /* ---------------------------------------------------------- 2. fromBackground 不重复计数 */
  {
    reset();
    const d = makeDialogs();
    d.api.showBlocked('evil.test', { url: 'https://evil.test/b.exe', fromBackground: true });
    t('[2] fromBackground 那条不再记一次（后台已计过）',
      !d.log.some((c) => c[0] === 'record'), JSON.stringify(d.log));
  }

  /* ---------------------------------------------------------- 3. 保持拦截 / Esc */
  {
    reset();
    const d = makeDialogs();
    d.api.showBlocked('evil.test', {});
    click(doc.getElementById('sf-dl-keep'));
    await wait(460);
    t('[3] 点「保持拦截」→ 弹窗移除，且没有任何放行消息',
      !doc.getElementById('sf-dl-blocked') && !d.log.some((c) => c[0] === 'msg'), JSON.stringify(d.log));
  }

  /* ---------------------------------------------------------- 4. 仍要下载：先问后台，再重放 */
  {
    reset();
    let clicked = 0;
    const entry = doc.getElementById('entry');
    const origClick = entry.click;
    entry.click = function () { clicked++; };

    const d = makeDialogs({ resp: {} });
    d.api.showBlocked('evil.test', { url: 'https://evil.test/a.exe', target: entry });
    click(doc.getElementById('sf-dl-allow'));
    await wait(20);
    const msg = d.log.find((c) => c[0] === 'msg');
    t('[4] 先给后台发 sf-allow-download（带绝对 URL 与 host）',
      !!msg && msg[1].type === 'sf-allow-download' && /a\.exe$/.test(msg[1].url) && msg[1].hostname === 'evil.test',
      JSON.stringify(msg));
    t('[4] 回执后重放原入口点击', clicked === 1, 'clicked=' + clicked);
    t('[4] 重放前先恢复入口处理器', d.log.some((c) => c[0] === 'restore' && c[1] === 'entry'));
    t('[4] 重放时打开 1500ms 放行窗口', d.log.some((c) => c[0] === 'allowNext' && c[1] === 1500));
    entry.click = origClick;
  }

  /* ---------------------------------------------------------- 5. 后台说已 resume → 不重放 */
  {
    reset();
    let clicked = 0;
    const entry = doc.getElementById('entry');
    const origClick = entry.click;
    entry.click = function () { clicked++; };
    const d = makeDialogs({ resp: { resumed: true } });
    d.api.showBlocked('evil.test', { url: 'https://evil.test/a.exe', target: entry });
    click(doc.getElementById('sf-dl-allow'));
    await wait(20);
    t('[5] resumed=true 时不重放（否则会下两份）', clicked === 0, 'clicked=' + clicked);
    t('[5] 提示「已继续下载」', d.log.some((c) => c[0] === 'toast' && /已继续下载/.test(c[1])));
    entry.click = origClick;
  }

  /* ---------------------------------------------------------- 6. 没有入口，只有 URL → <a> 兜底 */
  {
    reset();
    const d = makeDialogs({ resp: {} });
    const seen = [];
    const realAppend = doc.body.appendChild.bind(doc.body);
    doc.body.appendChild = function (el) {
      if (el && el.tagName === 'A') {
        seen.push(el.getAttribute('href'));
        el.click = function () { seen.push('clicked'); };
      }
      return realAppend(el);
    };
    d.api.showBlocked('evil.test', { url: '/dl/a.exe' });     // 相对路径
    click(doc.getElementById('sf-dl-allow'));
    await wait(20);
    t('[6] 无入口时用 <a download> 打开绝对 URL',
      seen.indexOf('https://evil.test/dl/a.exe') >= 0 && seen.indexOf('clicked') >= 0, JSON.stringify(seen));
  }

  /* ---------------------------------------------------------- 7. 拿不到 URL → 如实提示 */
  {
    reset();
    const d = makeDialogs({ resp: {} });
    d.api.showBlocked('evil.test', {});
    click(doc.getElementById('sf-dl-allow'));
    await wait(20);
    t('[7] 既无入口也无 URL 时如实提示（不假装放行）',
      d.log.some((c) => c[0] === 'toast' && /手动重新点击下载/.test(c[1])), JSON.stringify(d.log));
  }

  /* ---------------------------------------------------------- 8. 运行时不可用 → 直接重放 */
  {
    reset();
    const d = makeDialogs({ msg: 'fail' });
    let clicked = 0;
    const entry = doc.getElementById('entry');
    const origClick = entry.click;
    entry.click = function () { clicked++; };
    d.api.showBlocked('evil.test', { url: 'https://evil.test/a.exe', target: entry });
    click(doc.getElementById('sf-dl-allow'));
    await wait(20);
    t('[8] sendMessage 不可用时直接重放（不等回执）', clicked === 1, 'clicked=' + clicked);
    entry.click = origClick;
  }

  /* ---------------------------------------------------------- 9. 下载器扩展弹窗 */
  {
    reset();
    const d = makeDialogs();
    const ok = d.api.showExt('dl.example.com', { url: 'https://dl.example.com/setup.exe', filename: 'setup.exe' });
    const ov = doc.getElementById('sf-dl-ext');
    t('[9] 下载器弹窗挂上且带文件名', ok === true && !!ov && /setup\.exe/.test(ov.textContent));
    click(doc.getElementById('sf-dl-ext-allow'));
    await wait(460);
    const msg = d.log.find((c) => c[0] === 'msg');
    t('[9] 放行 → 发 sf-allow-download', !!msg && msg[1].type === 'sf-allow-download' && /setup\.exe$/.test(msg[1].url));
    t('[9] 放行 → 提示「正在重新下载」', d.log.some((c) => c[0] === 'toast' && /重新下载/.test(c[1])));
    t('[9] 放行后弹窗移除', !doc.getElementById('sf-dl-ext'));
    t('[9] 这个弹窗不记「页面级拦截」', !d.log.some((c) => c[0] === 'record'));

    reset();
    const d2 = makeDialogs();
    d2.api.showExt('dl.example.com', {});
    click(doc.getElementById('sf-dl-ext-keep'));
    await wait(460);
    t('[9] 「保持拦截」不发消息', !d2.log.some((c) => c[0] === 'msg'), JSON.stringify(d2.log));
  }

  /* ---------------------------------------------------------- 10. 字体模式透传 */
  {
    reset();
    const d = makeDialogs({ fontMode: 'smiley' });
    d.api.showBlocked('evil.test', {});
    t('[10] 字体模式透传到浮层类名', /sf-font-smiley/.test(doc.getElementById('sf-dl-blocked').className));
    reset();
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.log('异常：' + (e && e.stack || e));
  process.exit(1);
});
