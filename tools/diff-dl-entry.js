// diff-dl-entry.js —— 下载入口识别与禁用搬迁的差分测试（5.23）
//
// 旧实现：从 .bak 里**原文切出** content/content.js 的 1851-2176 行
//   （DOWNLOAD_TEXT / isDownloadUrl / elementText / isSfUiElement / isDownloadEntry /
//    findDownloadAncestor / getEntryDownloadUrl / _blockedEls / neutralize /
//    restoreEntryHandlers / restoreBlockedEntries / blockHandler），整段进 vm。
// 新实现：src/app/content/dl-entry/{identify,guard}.js。
//
// 两侧喂**同一组**假 DOM 与同一组开关量，比：
//   ① 识别：12 组元素 × 3 种开关（普通 / fullLockdown / unblocked）的 isDownloadEntry
//   ② 地址提取：href / data-sf-original-href / 容器内 <a> / 提取不到
//   ③ 灰化：dataset 标记、样式、disabled、href 摘除、账本、计数
//   ④ 恢复：样式清空、href 回来、账本清空、计数归零
//   ⑤ 点击拦截：dangerActive 时 preventDefault + 弹窗，非 danger 时完全不干预
//
// 这块最怕的回归是「整页发白且点不动」——一旦账本漏记一个元素，放行后它就永久停在灰态。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');
const { createDom } = require('./lib/fake-dom.js');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_0023_step5_23_dl_entry', 'content', 'content.js');
const APP = path.join(ROOT, 'src', 'app', 'content', 'dl-entry');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v);

/** 去掉 // 与 /* *\/ 注释（只用于「源码里还有没有某个实现」这类判断） */
function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

/* ---------------------------------------------------------------- 旧实现（切原文） */

function sliceBak(from, to) {
  const raw = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  return raw.slice(from - 1, to).join('\n');
}

const OLD_SRC = sliceBak(1851, 2177);
for (const must of [
  'const DOWNLOAD_TEXT', 'function isDownloadUrl', 'function elementText', 'function isSfUiElement',
  'function isDownloadEntry', 'function findDownloadAncestor', 'function getEntryDownloadUrl',
  'const _blockedEls', 'function neutralize', 'function restoreEntryHandlers',
  'function restoreBlockedEntries', 'function blockHandler'
]) {
  if (OLD_SRC.indexOf(must) < 0) throw new Error('旧实现切片缺 ' + must + '（锚点可能被改过）');
}
if (OLD_SRC.indexOf('function blockAllDownloadEntries') >= 0) throw new Error('旧实现切片越界（切到钩子装配段）');

const OLD_EXPORT = `
this.__api = {
  isDownloadUrl, elementText, isSfUiElement, isDownloadEntry, findDownloadAncestor,
  getEntryDownloadUrl, neutralize, restoreEntryHandlers, restoreBlockedEntries, blockHandler,
  // _blockedEls 在旧段里是 const（词法绑定），从 context 属性读不到，必须由段内取
  blockedEls: function () { return _blockedEls; }
};`;

/* ---------------------------------------------------------------- 两侧装配 */

function bootOld(opts) {
  const o = opts || {};
  const dom = createDom(o.html || '');
  const state = { blockedCalls: [], lastTarget: null };
  const ctx = vm.createContext({
    document: dom.document,
    location: { href: 'https://page.test/dir/page.html', hostname: 'page.test' },
    // ★ vm 的沙箱里没有 URL 全局：旧实现用 `new URL(raw, location.href)` 解析相对路径，
    //   缺了它会被内层 try 吞成 `abs = null` → 一律返回空串，测试就会误判成「旧实现坏了」。
    //   （这正是「差分第一个失败先怀疑自己的桩」的典型：实现没问题，沙箱少了东西。）
    URL: URL,
    SF: { classifyLink: o.classifyLink || (() => 'other') },
    unblocked: !!o.unblocked,
    dangerActive: !!o.dangerActive,
    fullLockdown: !!o.fullLockdown,
    analyzing: !!o.analyzing,
    isNextAllowed: () => !!o.nextAllowed,
    showDownloadBlocked: (host, opts2) => { state.blockedCalls.push({ host, opts: opts2 }); },
    blockedCount: 0,
    _blockedEls: []
  });
  vm.runInContext(OLD_SRC + OLD_EXPORT, ctx, { filename: 'old-dl-entry.js' });
  return { api: ctx.__api, document: dom.document, ctx, state };
}

async function bootNew(opts) {
  const o = opts || {};
  const dom = createDom(o.html || '');
  const state = { blockedCalls: [], unblocked: !!o.unblocked, dangerActive: !!o.dangerActive };
  const { createDlEntryGuard } = await import(pathToFileURL(path.join(APP, 'index.js')).href);
  const api = createDlEntryGuard({
    doc: dom.document,
    loc: { href: 'https://page.test/dir/page.html', hostname: 'page.test' },
    classifyLink: o.classifyLink || (() => 'other'),
    isUnblocked: () => state.unblocked,
    isDangerActive: () => state.dangerActive,
    isFullLockdown: () => !!o.fullLockdown,
    isNextAllowed: () => !!o.nextAllowed,
    showDownloadBlocked: (host, opts2) => { state.blockedCalls.push({ host, opts: opts2 }); }
  });
  return { api, document: dom.document, state };
}

/** 造一组覆盖主要形态的元素 */
function buildSet(document) {
  const mk = (tag, attrs, text, parent) => {
    const el = document.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => el.setAttribute(k, attrs[k]));
    if (text) el.textContent = text;
    if (parent) parent.appendChild(el);
    return el;
  };
  const body = document.body;
  const exe = mk('a', { href: 'https://cdn.test/pkg/Setup.exe' }, '下载', body);
  const plain = mk('a', { href: 'https://site.test/about' }, '关于我们', body);
  const jsDl = mk('a', { href: 'javascript:void(0)', 'data-download': '1' }, '立即下载', body);
  const btn = mk('button', {}, '免费下载', body);
  const cta = mk('button', {}, '开始对话', body);
  const divBtn = mk('div', { 'class': 'btn-download' }, '高速下载', body);
  const textOnly = mk('div', {}, '普通文字', body);
  const img = mk('img', { src: '/a.png', alt: '点击下载' }, '', body);
  const wrap = mk('div', {}, '', body);
  const inner = mk('span', {}, '下载', wrap);

  // 扩展自身 UI：容器带 data-sf-ui，内部按钮文字也含「下载」
  const uiWrap = mk('div', { 'class': 'sf-intel-banner', 'data-sf-ui': '1' }, '', body);
  const uiBtn = mk('button', {}, '立即下载', uiWrap);

  // 大容器（> 40 个子元素）
  const huge = mk('div', { 'class': 'card' }, '下载', body);
  for (let i = 0; i < 45; i++) mk('span', {}, 'x', huge);

  return { exe, plain, jsDl, btn, cta, divBtn, textOnly, img, wrap, inner, uiWrap, uiBtn, huge };
}

/* ---------------------------------------------------------------- 用例 */

(async function () {
  const CLS = (u) => {
    const s = String(u).toLowerCase();
    if (/\.exe$/.test(s)) return 'exec';
    if (/\.zip$/.test(s)) return 'archive';
    return 'other';
  };

  /* ============ 1. isDownloadUrl ============ */
  console.log('1) isDownloadUrl：四条硬判据 + 分类');
  {
    const oldB = bootOld({ classifyLink: CLS });
    const newB = await bootNew({ classifyLink: CLS });
    const cases = [
      'https://cdn.test/pkg/Setup.exe',
      'https://cdn.test/a.zip',
      'https://site.test/about',
      'blob:https://site.test/abc-123',
      'data:application/octet-stream;base64,' + 'A'.repeat(600),
      'data:text/plain;base64,' + 'A'.repeat(10),   // 太短，不算
      'javascript:void(0)',
      '',
      null
    ];
    for (const c of cases) {
      const a = oldB.api.isDownloadUrl(c);
      const b = newB.api.isDownloadUrl(c);
      t('isDownloadUrl(' + (c === null ? 'null' : String(c).slice(0, 32)) + ') = ' + b, a === b, '旧=' + a + ' 新=' + b);
    }
  }

  /* ============ 2. isDownloadEntry：普通模式 ============ */
  console.log('\n2) isDownloadEntry：普通模式');
  {
    const oldB = bootOld({ classifyLink: CLS });
    const newB = await bootNew({ classifyLink: CLS });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    const keys = ['exe', 'plain', 'jsDl', 'btn', 'cta', 'divBtn', 'textOnly', 'img', 'inner', 'uiBtn'];
    for (const k of keys) {
      const a = oldB.api.isDownloadEntry(so[k]);
      const b = newB.api.isDownloadEntry(sn[k]);
      t('isDownloadEntry(' + k + ') = ' + b, a === b, '旧=' + a + ' 新=' + b);
    }
  }

  /* ============ 3. isDownloadEntry：全面锁定 ============ */
  console.log('\n3) isDownloadEntry：fullLockdown（所有交互型入口都算投递点）');
  {
    const oldB = bootOld({ classifyLink: CLS, fullLockdown: true });
    const newB = await bootNew({ classifyLink: CLS, fullLockdown: true });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    const keys = ['exe', 'plain', 'jsDl', 'btn', 'cta', 'divBtn', 'textOnly', 'uiBtn'];
    for (const k of keys) {
      const a = oldB.api.isDownloadEntry(so[k]);
      const b = newB.api.isDownloadEntry(sn[k]);
      t('[锁定] isDownloadEntry(' + k + ') = ' + b, a === b, '旧=' + a + ' 新=' + b);
    }
    t('[锁定] 真实导航链接不被锁（否则整页链接全灰）',
      newB.api.isDownloadEntry(sn.plain) === false);
    t('[锁定] 扩展自身 UI 仍不参与',
      newB.api.isDownloadEntry(sn.uiBtn) === false);
  }

  /* ============ 4. isSfUiElement ============ */
  console.log('\n4) isSfUiElement：data-sf-ui 与类名两条路径');
  {
    const oldB = bootOld();
    const newB = await bootNew();
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    for (const k of ['uiBtn', 'uiWrap', 'btn', 'inner']) {
      const a = oldB.api.isSfUiElement(so[k]);
      const b = newB.api.isSfUiElement(sn[k]);
      t('isSfUiElement(' + k + ') = ' + b, a === b, '旧=' + a + ' 新=' + b);
    }
  }

  /* ============ 5. getEntryDownloadUrl ============ */
  console.log('\n5) getEntryDownloadUrl：相对路径 / 原始 href / 容器内 <a>');
  {
    const oldB = bootOld();
    const newB = await bootNew();
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);

    t('相对路径按当前页绝对化', (() => {
      const a = oldB.api.getEntryDownloadUrl(so.exe);
      const b = newB.api.getEntryDownloadUrl(sn.exe);
      return a === b && b === 'https://cdn.test/pkg/Setup.exe';
    })(), newB.api.getEntryDownloadUrl(sn.exe));

    // neutralize 会把 href 摘走存进 data-sf-original-href，必须还能取回来
    const mk = (doc) => {
      const el = doc.createElement('a');
      el.setAttribute('data-sf-original-href', '/files/tool.zip');
      doc.body.appendChild(el);
      return el;
    };
    const a2 = oldB.api.getEntryDownloadUrl(mk(oldB.document));
    const b2 = newB.api.getEntryDownloadUrl(mk(newB.document));
    t('认 data-sf-original-href（否则「仍要下载」拿到的永远是空串）',
      a2 === b2 && b2 === 'https://page.test/files/tool.zip', '旧=' + a2 + ' 新=' + b2);

    // 容器 div → 子元素 <a>
    const mkWrap = (doc) => {
      const d = doc.createElement('div');
      const a = doc.createElement('a');
      a.setAttribute('href', '/f/x.exe');
      d.appendChild(a);
      doc.body.appendChild(d);
      return d;
    };
    const a3 = oldB.api.getEntryDownloadUrl(mkWrap(oldB.document));
    const b3 = newB.api.getEntryDownloadUrl(mkWrap(newB.document));
    t('入口是容器时从子元素 <a> 抠地址', a3 === b3 && b3 === 'https://page.test/f/x.exe', '旧=' + a3 + ' 新=' + b3);

    t('提取不到时返回空串', newB.api.getEntryDownloadUrl(sn.textOnly) === '');
  }

  /* ============ 6. neutralize：灰化与记账 ============ */
  console.log('\n6) neutralize：标记 / 样式 / 断触发 / 记账');
  {
    const oldB = bootOld({ classifyLink: CLS });
    const newB = await bootNew({ classifyLink: CLS });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);

    // 给可点击元素装原生 click，用来验「原函数引用被保留」
    let oldClicked = 0, newClicked = 0;
    so.btn.click = function () { oldClicked++; return true; };
    sn.btn.click = function () { newClicked++; return true; };

    oldB.api.neutralize(so.btn);
    newB.api.neutralize(sn.btn);

    const pick = (el) => ({
      blocked: el.dataset.sfBlocked,
      disabled: el.disabled,
      opacity: el.style.opacity,
      filter: el.style.filter,
      count: 1
    });
    t('两侧都打了 data-sf-blocked 且 disabled',
      j(pick(so.btn)) === j(pick(sn.btn)) && sn.btn.dataset.sfBlocked === '1' && sn.btn.disabled === true,
      '旧=' + j(pick(so.btn)) + ' 新=' + j(pick(sn.btn)));
    t('视觉降级一致（opacity / grayscale）',
      so.btn.style.opacity === sn.btn.style.opacity && so.btn.style.filter === sn.btn.style.filter,
      '旧=' + so.btn.style.opacity + '/' + so.btn.style.filter + ' 新=' + sn.btn.style.opacity + '/' + sn.btn.style.filter);
    t('账本各记一条', oldB.api.blockedEls().length === 1 && newB.api.els().length === 1,
      '旧=' + oldB.api.blockedEls().length + ' 新=' + newB.api.els().length);
    t('计数各 +1', oldB.ctx.blockedCount === 1 && newB.api.count() === 1,
      '旧=' + oldB.ctx.blockedCount + ' 新=' + newB.api.count());

    // click 被包装：未放行时返回 false，且不调到原函数
    const r1o = so.btn.click();
    const r1n = sn.btn.click();
    t('未放行时 click 被拦住（返回 false 且不触发原函数）',
      r1o === false && r1n === false && oldClicked === 0 && newClicked === 0,
      '旧=' + j([r1o, oldClicked]) + ' 新=' + j([r1n, newClicked]));

    // 放行后包装交还
    oldB.ctx.unblocked = true;
    newB.state.unblocked = true;
    so.btn.click();
    sn.btn.click();
    t('放行后 click 交还原函数',
      oldClicked === 1 && newClicked === 1, '旧=' + oldClicked + ' 新=' + newClicked);
    oldB.ctx.unblocked = false;
    newB.state.unblocked = false;

    // 重复 neutralize 不重复记账
    oldB.api.neutralize(so.btn);
    newB.api.neutralize(sn.btn);
    t('重复 neutralize 不重复记账',
      oldB.api.blockedEls().length === 1 && newB.api.els().length === 1);
  }

  /* ============ 7. neutralize：不该动的东西 ============ */
  console.log('\n7) neutralize：不该动的不动');
  {
    const oldB = bootOld({ classifyLink: CLS });
    const newB = await bootNew({ classifyLink: CLS });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    const keys = ['plain', 'uiBtn', 'textOnly', 'huge'];
    for (const k of keys) {
      oldB.api.neutralize(so[k]);
      newB.api.neutralize(sn[k]);
      t('不灰化 ' + k, !so[k].dataset.sfBlocked && !sn[k].dataset.sfBlocked,
        '旧=' + so[k].dataset.sfBlocked + ' 新=' + sn[k].dataset.sfBlocked);
    }
    t('账本仍为空（一条都没记）', oldB.api.blockedEls().length === 0 && newB.api.els().length === 0);
  }

  {
    // 已完全放行 → 一个都不灰
    const oldB = bootOld({ classifyLink: CLS, unblocked: true });
    const newB = await bootNew({ classifyLink: CLS, unblocked: true });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    oldB.api.neutralize(so.btn);
    newB.api.neutralize(sn.btn);
    t('unblocked 时一律不灰化', !so.btn.dataset.sfBlocked && !sn.btn.dataset.sfBlocked);
  }

  /* ============ 8. 链接：href 摘除与恢复 ============ */
  console.log('\n8) 链接入口：href 摘除 → 恢复');
  {
    const oldB = bootOld({ classifyLink: CLS });
    const newB = await bootNew({ classifyLink: CLS });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);

    oldB.api.neutralize(so.exe);
    newB.api.neutralize(sn.exe);
    t('href 被摘走、原文存进 data-sf-original-href',
      so.exe.getAttribute('href') === null && sn.exe.getAttribute('href') === null &&
      so.exe.dataset.sfOriginalHref === sn.exe.dataset.sfOriginalHref,
      '旧=' + so.exe.dataset.sfOriginalHref + ' 新=' + sn.exe.dataset.sfOriginalHref);
    t('摘走之后仍能抠出下载地址（供「仍要下载」重放）',
      oldB.api.getEntryDownloadUrl(so.exe) === newB.api.getEntryDownloadUrl(sn.exe) &&
      newB.api.getEntryDownloadUrl(sn.exe) === 'https://cdn.test/pkg/Setup.exe');

    oldB.api.restoreBlockedEntries();
    newB.api.restoreBlockedEntries();
    t('恢复后 href 回来',
      so.exe.getAttribute('href') === sn.exe.getAttribute('href') &&
      sn.exe.getAttribute('href') === 'https://cdn.test/pkg/Setup.exe',
      '旧=' + so.exe.getAttribute('href') + ' 新=' + sn.exe.getAttribute('href'));
    t('恢复后 dataset 清干净',
      so.exe.dataset.sfBlocked === undefined && sn.exe.dataset.sfBlocked === undefined &&
      so.exe.dataset.sfOriginalHref === undefined && sn.exe.dataset.sfOriginalHref === undefined);
    t('恢复后样式清空',
      so.exe.style.opacity === '' && sn.exe.style.opacity === '' &&
      so.exe.style.filter === '' && sn.exe.style.filter === '');
    t('恢复后账本清空、计数归零',
      oldB.api.blockedEls().length === 0 && newB.api.els().length === 0 &&
      oldB.ctx.blockedCount === 0 && newB.api.count() === 0,
      '旧=' + oldB.ctx.blockedCount + ' 新=' + newB.api.count());
  }

  {
    // 按钮的 disabled / click 也要一起还回去（否则「完全放行」后仍点不动）
    const oldB = bootOld({ classifyLink: CLS });
    const newB = await bootNew({ classifyLink: CLS });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    let oc = 0, nc = 0;
    so.btn.click = function () { oc++; };
    sn.btn.click = function () { nc++; };
    oldB.api.neutralize(so.btn);
    newB.api.neutralize(sn.btn);
    oldB.api.restoreBlockedEntries();
    newB.api.restoreBlockedEntries();
    t('恢复后 disabled 解除', so.btn.disabled === false && sn.btn.disabled === false);
    so.btn.click();
    sn.btn.click();
    t('恢复后 click 直接生效（不需要放行窗口）', oc === 1 && nc === 1, '旧=' + oc + ' 新=' + nc);
  }

  /* ============ 9. blockHandler ============ */
  console.log('\n9) blockHandler：点击已禁入口');
  {
    const mkEvent = (target) => {
      const e = { target, prevented: 0, stopped: 0, immediate: 0 };
      e.preventDefault = () => { e.prevented++; };
      e.stopPropagation = () => { e.stopped++; };
      e.stopImmediatePropagation = () => { e.immediate++; };
      return e;
    };

    const oldB = bootOld({ classifyLink: CLS, dangerActive: true });
    const newB = await bootNew({ classifyLink: CLS, dangerActive: true });
    const so = buildSet(oldB.document);
    const sn = buildSet(newB.document);
    const eo = mkEvent(so.btn);
    const en = mkEvent(sn.btn);
    oldB.api.blockHandler(eo);
    newB.api.blockHandler(en);
    t('判危时拦住并弹「下载已被拦截」',
      eo.prevented === 1 && en.prevented === 1 &&
      oldB.state.blockedCalls.length === 1 && newB.state.blockedCalls.length === 1,
      '旧=' + j([eo.prevented, oldB.state.blockedCalls.length]) + ' 新=' + j([en.prevented, newB.state.blockedCalls.length]));
    t('弹窗收到 hostname 与 target',
      j(oldB.state.blockedCalls[0]) === j(newB.state.blockedCalls[0]),
      '旧=' + j(oldB.state.blockedCalls[0]) + ' 新=' + j(newB.state.blockedCalls[0]));

    // 未判危 → 完全不干预
    const oldB2 = bootOld({ classifyLink: CLS, dangerActive: false });
    const newB2 = await bootNew({ classifyLink: CLS, dangerActive: false });
    const so2 = buildSet(oldB2.document);
    const sn2 = buildSet(newB2.document);
    const eo2 = mkEvent(so2.btn);
    const en2 = mkEvent(sn2.btn);
    oldB2.api.blockHandler(eo2);
    newB2.api.blockHandler(en2);
    t('未判危时完全不干预',
      eo2.prevented === 0 && en2.prevented === 0 &&
      oldB2.state.blockedCalls.length === 0 && newB2.state.blockedCalls.length === 0);

    // 点扩展自身 UI → 不拦
    const eo3 = mkEvent(so.uiBtn);
    const en3 = mkEvent(sn.uiBtn);
    oldB.api.blockHandler(eo3);
    newB.api.blockHandler(en3);
    t('点扩展自身 UI 不拦（否则「知道了」会被弹成下载拦截）',
      eo3.prevented === 0 && en3.prevented === 0);
  }

  /* ============ 10. 反向护栏 ============ */
  console.log('\n10) 反向护栏：实现只有一份');
  {
    const main = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
    // 薄壳的签名长得和原实现一样，所以不能只搜函数名 —— 要搜「实现特征」。
    t('content/main.js 里不再有下载词表（识别的真身）',
      main.indexOf("const DOWNLOAD_TEXT = ['下载'") < 0);
    t('content/main.js 里不再有灰化的实现特征（dataset.sfBlocked 赋值）',
      main.indexOf("el.dataset.sfBlocked = '1'") < 0);
    t('content/main.js 里不再有账本（去掉注释后）',
      stripComments(main).indexOf('_blockedEls') < 0);
    t('保留了十个薄壳（调用点与测试锚点不动）',
      ['isDownloadUrl', 'elementText', 'isSfUiElement', 'isDownloadEntry', 'findDownloadAncestor',
        'getEntryDownloadUrl', 'neutralize', 'restoreEntryHandlers', 'restoreBlockedEntries', 'blockHandler']
        .every((n) => new RegExp('function ' + n + '\\([^)]*\\) \\{ ').test(main)));
    t('blockAllDownloadEntries 仍在 main.js（它是装钩子的编排，不该搬）',
      main.indexOf('function blockAllDownloadEntries() {') >= 0);

    const idSrc = fs.readFileSync(path.join(APP, 'identify.js'), 'utf8');
    t('identify.js 零 import（纯判定，与宿主无关）', !/^\s*import\s/m.test(idSrc));
    // 只判「写」：读 dataset 是合法的（要从 data-sf-original-href 抠地址）
    t('identify.js 没有写 DOM 的操作（只读判定）',
      !/dataset\s*\.[\w$]+\s*=/.test(idSrc) && !/\.disabled\s*=/.test(idSrc) &&
      !/\.style\s*\./.test(idSrc) && !/setAttribute\s*\(/.test(idSrc));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});
