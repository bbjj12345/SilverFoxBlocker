// diff-intel-banner.js —— 威胁情报横幅搬迁的差分测试（5.22）
//
// 旧实现：从 .bak 里**原文切出** content/content.js 的 3913-4537 行
//   （queryAndShowThreatIntel / renderIntelBanners / ensureIntelStack / positionIntelStack /
//    ibInsertSorted / appendIntelBanner / 四份本地名单 / showCloudUpdatedBanner），
//   整段进 vm 执行，宿主与内部依赖全部作为 context 全局注入。
// 新实现：src/app/content/{banner-stack,intel-banner,cloud-update} 三个工厂。
//
// 两侧喂**同一组**假 DOM 与**同一个**渲染层桩，比：
//   ① 容器：是否建、是否复用、class 与 data 标记
//   ② 排序：乱序插入后的子节点顺序（这条错了就是「横幅压在红色横幅上」）
//   ③ 定位：top 的计算与 important（CSS 里是 !important，普通内联盖不住）
//   ④ 去重：同一结论渲染两次只留一条
//   ⑤ 关闭：280ms 后移除、容器空了回收
//   ⑥ 云端更新：30 秒倒计时、顺延一轮、忽略不重判
//
// 这些都是「在浏览器里看一眼就知道」的行为，但也正因为如此，回归时最容易被漏掉。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');
const { createDom } = require('./lib/fake-dom.js');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261202_2358_step5_22_intel_banner', 'content', 'content.js');
const APP = path.join(ROOT, 'src', 'app', 'content');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v);

/* ---------------------------------------------------------------- 旧实现（切原文） */

function sliceBak(from, to) {
  const raw = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  return raw.slice(from - 1, to).join('\n');
}

const OLD_SRC = sliceBak(3418, 3854);
for (const must of [
  'function queryAndShowThreatIntel',
  'function renderIntelBanners',
  'function ensureIntelStack',
  'function positionIntelStack',
  'function ibInsertSorted',
  'function appendIntelBanner',
  'function showCloudUpdatedBanner',
  'function renderAdListBanner'
]) {
  if (OLD_SRC.indexOf(must) < 0) throw new Error('旧实现切片缺 ' + must + '（锚点可能被改过）');
}
if (OLD_SRC.indexOf('function installHardGuards') >= 0) throw new Error('旧实现切片越界（切到硬拦截段）');

const OLD_EXPORT = `
this.__api = {
  queryAndShowThreatIntel, renderIntelBanners, ensureIntelStack, positionIntelStack,
  ibInsertSorted, appendIntelBanner, renderOpenPhishBanner, renderPhishDestroyBanner,
  renderHaGeZiBanner, renderAdListBanner, showCloudUpdatedBanner
};`;

/* ---------------------------------------------------------------- 共用桩 */

/** 渲染层桩：两侧用**同一个**，这样比的是「编排」而不是「谁的 HTML 更好」 */
const UI_STUB = {
  intelBannerText: (r) => String(r.verdictText || r.name || ''),
  intelBannerHtml: (r) => '<div class="sf-ib-text">' + String(r.verdictText || r.name || '') + '</div>' +
    '<button type="button" class="sf-ib-close" data-sf-ib-close="1">知道了</button>',
  detailToggleLabel: (open) => (open ? '收起' : '详情'),
  simpleBannerHtml: (text) => '<div class="sf-ib-text">' + String(text) + '</div>' +
    '<button type="button" class="sf-ib-close" data-sf-ib-close="1">知道了</button>'
};

/** 假定时器：只收集不执行，由测试显式推进（否则 30 秒倒计时没法测） */
function makeClock() {
  const timers = [];
  let seq = 0;
  const clock = {
    setInterval(fn, ms) { const h = { id: ++seq, fn, ms, kind: 'interval', alive: true }; timers.push(h); return h.id; },
    setTimeout(fn, ms) { const h = { id: ++seq, fn, ms, kind: 'timeout', alive: true }; timers.push(h); return h.id; },
    clearInterval(id) { const h = timers.find((x) => x.id === id); if (h) h.alive = false; },
    clearTimeout(id) { const h = timers.find((x) => x.id === id); if (h) h.alive = false; },
    /** 推进 N 个「interval 周期」（只打 ms 匹配的） */
    ticks(ms, n) {
      for (let i = 0; i < n; i++) {
        timers.filter((x) => x.kind === 'interval' && x.ms === ms && x.alive).forEach((x) => x.fn());
      }
    },
    /** 跑掉所有 ms 匹配的 timeout（模拟 280ms 淡出结束） */
    flushTimeouts(ms) {
      timers.filter((x) => x.kind === 'timeout' && x.ms === ms && x.alive)
        .forEach((x) => { x.alive = false; x.fn(); });
    },
    liveIntervals(ms) { return timers.filter((x) => x.kind === 'interval' && x.ms === ms && x.alive).length; }
  };
  return clock;
}

const MO_STUB = function () { this.observe = function () {}; this.disconnect = function () {}; };

/** 把「按语言拼句子」的桩做得和 SFBI 同形：默认中文 */
function makeT(lang) {
  return (zh, en) => (lang === 'en' ? en : zh);
}

/* ---------------------------------------------------------------- 两侧装配 */

function bootOld(opts) {
  const o = opts || {};
  const dom = createDom(o.html || '');
  const clock = makeClock();
  const state = { sent: [], reanalyzed: 0, restored: 0, ensured: 0, cloudPromiseTouched: 0 };
  const ctx = vm.createContext({
    document: dom.document,
    location: { href: 'https://page.test/a', origin: 'https://page.test', hostname: 'page.test' },
    window: { __sfLocalize: null },
    _UI: o.ui === undefined ? UI_STUB : o.ui,
    sendMsg: function (msg) {
      state.sent.push(msg);
      return Promise.resolve(o.intelResp === undefined ? { results: [] } : o.intelResp);
    },
    currentFontMode: o.fontMode || 'system',
    SFBI: makeT(o.lang),
    MutationObserver: MO_STUB,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    console: { log() {}, error() {}, warn() {} },
    restoreBlockedEntries: function () { state.restored++; },
    ensureCloudLists: function () { state.ensured++; },
    reanalyzeForRoute: function () { state.reanalyzed++; },
    run: function () { state.reanalyzed++; },
    _cloudListsPromise: {}
  });
  vm.runInContext(OLD_SRC + OLD_EXPORT, ctx, { filename: 'old-intel-banner.js' });
  return { api: ctx.__api, document: dom.document, clock, state, ctx };
}

async function bootNew(opts) {
  const o = opts || {};
  const dom = createDom(o.html || '');
  const clock = makeClock();
  const state = { sent: [], reanalyzed: 0, restored: 0, ensured: 0, cloudPromiseTouched: 0 };

  const { createBannerStack } = await import(pathToFileURL(path.join(APP, 'banner-stack', 'index.js')).href);
  const { createIntelBanner } = await import(pathToFileURL(path.join(APP, 'intel-banner', 'index.js')).href);
  const { createCloudUpdateNotice } = await import(pathToFileURL(path.join(APP, 'cloud-update', 'index.js')).href);

  const stack = createBannerStack({
    doc: dom.document,
    fontMode: () => (o.fontMode || 'system'),
    MO: MO_STUB,
    every: clock.setInterval,
    stop: clock.clearInterval
  });
  const intel = createIntelBanner({
    doc: dom.document,
    loc: { href: 'https://page.test/a', origin: 'https://page.test', hostname: 'page.test' },
    stack: stack,
    ui: o.ui === undefined ? UI_STUB : o.ui,
    send: function (msg) {
      state.sent.push(msg);
      return Promise.resolve(o.intelResp === undefined ? { results: [] } : o.intelResp);
    },
    log: function () {},
    after: clock.setTimeout
  });
  const cloud = createCloudUpdateNotice({
    doc: dom.document,
    stack: stack,
    t: makeT(o.lang),
    onReanalyze: function () {
      state.restored++;
      state.ensured++;
      state.reanalyzed++;
    },
    every: clock.setInterval,
    stop: clock.clearInterval,
    after: clock.setTimeout
  });
  // 名字对齐旧实现（内部叫 render / appendSimple，差分与调用方都按旧名比）
  const api = Object.assign({}, intel, {
    queryAndShowThreatIntel: intel.queryAndShow,
    renderIntelBanners: intel.render,
    appendIntelBanner: intel.appendSimple,
    renderOpenPhishBanner: intel.renderOpenPhish,
    renderPhishDestroyBanner: intel.renderPhishDestroy,
    renderHaGeZiBanner: intel.renderHaGeZi,
    renderAdListBanner: intel.renderAdList,
    showCloudUpdatedBanner: cloud.show,
    ensureIntelStack: stack.ensure,
    positionIntelStack: stack.position,
    ibInsertSorted: stack.insertSorted
  });
  return { api, document: dom.document, clock, state, stack };
}

/* ---------------------------------------------------------------- 用例 */

(async function () {
  /* ============ 1. 容器 ============ */
  console.log('1) 容器：建、复用、标记');
  {
    const oldB = bootOld();
    const newB = await bootNew();
    const a = oldB.api.ensureIntelStack();
    const b = newB.api.ensureIntelStack();
    t('两侧都建出了 #sfIntelStack', !!a && !!b);
    t('挂在 body 下', a.parent !== null && b.parent !== null && a.parent.tagName === 'BODY' && b.parent.tagName === 'BODY');
    t('两个容器属性一致（id/class/data-sf-ui）',
      a.id === b.id && a.className === b.className && a.getAttribute('data-sf-ui') === b.getAttribute('data-sf-ui'),
      j([a.className, b.className, a.getAttribute('data-sf-ui'), b.getAttribute('data-sf-ui')]));

    const a2 = oldB.api.ensureIntelStack();
    const b2 = newB.api.ensureIntelStack();
    t('再次 ensure 返回同一节点（不重复建）', a === a2 && b === b2);
    t('文档里只有一个容器',
      oldB.document.querySelectorAll('#sfIntelStack').length === 1 &&
      newB.document.querySelectorAll('#sfIntelStack').length === 1);
  }

  {
    const oldB = bootOld({ fontMode: 'smiley' });
    const newB = await bootNew({ fontMode: 'smiley' });
    const a = oldB.api.ensureIntelStack();
    const b = newB.api.ensureIntelStack();
    t('smiley 字体模式下容器带 sf-font-smiley', a.className === b.className && a.classList.contains('sf-font-smiley'),
      j([a.className, b.className]));
  }

  /* ============ 2. 定位：给顶部横幅让位 ============ */
  console.log('\n2) 定位：top 与 important');
  {
    const html = '<div class="sf-banner" id="topbar">危险</div>';
    const oldB = bootOld({ html });
    const newB = await bootNew({ html });
    // 给两侧的顶部横幅设同一个 bottom
    oldB.document.querySelector('.sf-banner')._rect = { top: 0, bottom: 100 };
    newB.document.querySelector('.sf-banner')._rect = { top: 0, bottom: 100 };
    const a = oldB.api.ensureIntelStack();
    const b = newB.api.ensureIntelStack();
    const at = a.style.getPropertyValue('top');
    const bt = b.style.getPropertyValue('top');
    t('有顶部横幅时 top = bottom + 8', at === '108px' && bt === '108px', '旧=' + at + ' 新=' + bt);
    t('用的是 important（CSS 里是 !important，普通内联压不住）',
      a.style._props.some((p) => p.prio === 'important') && b.style._props.some((p) => p.prio === 'important'));
  }
  {
    const oldB = bootOld();
    const newB = await bootNew();
    const a = oldB.api.ensureIntelStack();
    const b = newB.api.ensureIntelStack();
    t('无顶部横幅时 top = 8px',
      a.style.getPropertyValue('top') === '8px' && b.style.getPropertyValue('top') === '8px',
      '旧=' + a.style.getPropertyValue('top') + ' 新=' + b.style.getPropertyValue('top'));
  }

  /* ============ 3. 排序 ============ */
  console.log('\n3) 排序：按 rank 归位');
  {
    const oldB = bootOld();
    const newB = await bootNew();
    const orderOf = (api, doc) => {
      const st = api.ensureIntelStack();
      [[30, 'c'], [1, 'a'], [20, 'b']].forEach(([rank, label]) => {
        const el = doc.createElement('div');
        el.className = 'sf-intel-banner';
        el.textContent = label;
        api.ibInsertSorted(st, el, rank);
      });
      return st.children.map((c) => c.textContent + ':' + c.getAttribute('data-sf-order')).join(',');
    };
    const a = orderOf(oldB.api, oldB.document);
    const b = orderOf(newB.api, newB.document);
    t('乱序插入后按 rank 排列（1 → 20 → 30）', a === b && a === 'a:1,b:20,c:30', '旧=' + a + ' 新=' + b);
    t('每条横幅都带 data-sf-ui 标记（防被当下载入口灰化）',
      newB.api.ensureIntelStack().children.every((c) => c.getAttribute('data-sf-ui') === '1'));
  }

  /* ============ 4. 情报渲染与去重 ============ */
  console.log('\n4) 情报渲染：顺序、去重、关闭');
  {
    const results = [
      { name: 'VIRUSTOTAL', verdictText: '请保持谨慎', vtLevel: 'warn' },
      { name: 'URLHAUS', verdictText: '该域名曾分发恶意软件', detail: '2 条在线' }
    ];
    const oldB = bootOld();
    const newB = await bootNew();
    oldB.api.renderIntelBanners(results);
    newB.api.renderIntelBanners(results);
    const oc = oldB.api.ensureIntelStack().children.map((c) => c.className);
    const nc = newB.api.ensureIntelStack().children.map((c) => c.className);
    t('两条结果画两条横幅，class 一致', j(oc) === j(nc) && oc.length === 2, '旧=' + j(oc) + ' 新=' + j(nc));
    t('按 rank 1/2 排列', j(newB.api.ensureIntelStack().children.map((c) => c.getAttribute('data-sf-order'))) === j(['1', '2']));

    // 同一组结果再渲染一次 → 不新增
    oldB.api.renderIntelBanners(results);
    newB.api.renderIntelBanners(results);
    t('同一组结果重复渲染不叠加',
      oldB.api.ensureIntelStack().children.length === 2 && newB.api.ensureIntelStack().children.length === 2,
      '旧=' + oldB.api.ensureIntelStack().children.length + ' 新=' + newB.api.ensureIntelStack().children.length);

    // 关闭：点第一条的「知道了」→ 280ms 后移除，容器还在（还有第二条）
    const oldClose = oldB.api.ensureIntelStack().children[0].querySelector('[data-sf-ib-close]');
    const newClose = newB.api.ensureIntelStack().children[0].querySelector('[data-sf-ib-close]');
    t('横幅里能查到 [data-sf-ib-close] 按钮', !!oldClose && !!newClose);
    oldClose._fire('click');
    newClose._fire('click');
    oldB.clock.flushTimeouts(280);
    newB.clock.flushTimeouts(280);
    t('关闭后该条被移除、容器仍在',
      oldB.api.ensureIntelStack().children.length === 1 && newB.api.ensureIntelStack().children.length === 1,
      '旧=' + oldB.api.ensureIntelStack().children.length + ' 新=' + newB.api.ensureIntelStack().children.length);

    // 关掉最后一条 → 容器被回收
    oldB.api.ensureIntelStack().children[0].querySelector('[data-sf-ib-close]')._fire('click');
    newB.api.ensureIntelStack().children[0].querySelector('[data-sf-ib-close]')._fire('click');
    oldB.clock.flushTimeouts(280);
    newB.clock.flushTimeouts(280);
    t('最后一条关闭后容器被回收（顶部不留空白）',
      oldB.document.getElementById('sfIntelStack') === null && newB.document.getElementById('sfIntelStack') === null);
  }

  /* ============ 5. 本地名单横幅 ============ */
  console.log('\n5) 本地名单：class 与文案');
  {
    const oldB = bootOld();
    const newB = await bootNew();
    const pairs = [
      ['renderOpenPhishBanner', 'openphish'],
      ['renderPhishDestroyBanner', 'phishdestroy'],
      ['renderHaGeZiBanner', 'hagezi']
    ];
    for (const [fn, tag] of pairs) {
      oldB.api[fn]('evil.test');
      newB.api[fn]('evil.test');
    }
    oldB.api.renderAdListBanner('badware', 'evil.test');
    newB.api.renderAdListBanner('badware', 'evil.test');
    oldB.api.renderAdListBanner('dsam', 'evil.test');
    newB.api.renderAdListBanner('dsam', 'evil.test');

    const oc = oldB.api.ensureIntelStack().children.map((c) => c.className + '|' + c.textContent);
    const nc = newB.api.ensureIntelStack().children.map((c) => c.className + '|' + c.textContent);
    t('五条名单横幅的 class 与文案逐字一致', j(oc) === j(nc), '旧=' + j(oc) + '\n         新=' + j(nc));

    // 未知 id 不渲染
    const before = newB.api.ensureIntelStack().children.length;
    newB.api.renderAdListBanner('nope', 'evil.test');
    t('未知名单 id 不渲染', newB.api.ensureIntelStack().children.length === before);
  }

  /* ============ 6. 情报查询：容器已存在则跳过 ============ */
  console.log('\n6) 情报查询：容器已存在不重复发');
  {
    const oldB = bootOld({ intelResp: { results: [{ name: 'VIRUSTOTAL', verdictText: 'x' }] } });
    const newB = await bootNew({ intelResp: { results: [{ name: 'VIRUSTOTAL', verdictText: 'x' }] } });

    oldB.api.queryAndShowThreatIntel('a.test');
    newB.api.queryAndShowThreatIntel('a.test');
    await new Promise((r) => setImmediate(r));
    t('首次查询发出 sf-intel-query',
      oldB.state.sent.length === 1 && newB.state.sent.length === 1,
      '旧=' + oldB.state.sent.length + ' 新=' + newB.state.sent.length);
    t('消息内容一致（含 hostname 与 url）',
      j(oldB.state.sent[0]) === j(newB.state.sent[0]), '旧=' + j(oldB.state.sent[0]) + ' 新=' + j(newB.state.sent[0]));
    t('回包后画出横幅',
      oldB.api.ensureIntelStack().children.length === 1 && newB.api.ensureIntelStack().children.length === 1);

    // 容器已存在 → 不再发
    oldB.api.queryAndShowThreatIntel('a.test');
    newB.api.queryAndShowThreatIntel('a.test');
    await new Promise((r) => setImmediate(r));
    t('容器已存在时不再发查询（SPA 重跑不重复渲染）',
      oldB.state.sent.length === 1 && newB.state.sent.length === 1,
      '旧=' + oldB.state.sent.length + ' 新=' + newB.state.sent.length);
  }

  /* ============ 7. 云端更新横幅 ============ */
  console.log('\n7) 云端更新横幅：倒计时 / 顺延 / 忽略');
  {
    const oldB = bootOld();
    const newB = await bootNew();
    oldB.api.showCloudUpdatedBanner({ black: 12, white: 3 });
    newB.api.showCloudUpdatedBanner({ black: 12, white: 3 });

    const ob = oldB.document.getElementById('sfCloudUpdated');
    const nb = newB.document.getElementById('sfCloudUpdated');
    t('两侧都建出 #sfCloudUpdated', !!ob && !!nb);
    t('class 与 id 一致', ob.className === nb.className && ob.id === nb.id, j([ob.className, nb.className]));
    t('按钮文案含 30s 倒计时起点',
      /确认 30s/.test(ob.textContent) && /确认 30s/.test(nb.textContent),
      '旧=' + ob.textContent.slice(0, 40) + ' 新=' + nb.textContent.slice(0, 40));
    t('副行说明本次同步条数', ob.textContent.indexOf('12') >= 0 && nb.textContent.indexOf('12') >= 0);

    // 再来一次同步：只刷新副行，不叠一条
    oldB.api.showCloudUpdatedBanner({ black: 20, white: 5 });
    newB.api.showCloudUpdatedBanner({ black: 20, white: 5 });
    t('重复同步只刷新条数、不叠横幅',
      oldB.document.querySelectorAll('.sf-cloud-updated').length === 1 &&
      newB.document.querySelectorAll('.sf-cloud-updated').length === 1);
    t('副行已更新为新条数',
      ob.querySelector('.sf-ib-sub').textContent.indexOf('20') >= 0 &&
      nb.querySelector('.sf-ib-sub').textContent.indexOf('20') >= 0);

    // 倒计时 29 秒 → 还不重判
    oldB.clock.ticks(1000, 29);
    newB.clock.ticks(1000, 29);
    t('29 秒时尚未重判', oldB.state.reanalyzed === 0 && newB.state.reanalyzed === 0,
      '旧=' + oldB.state.reanalyzed + ' 新=' + newB.state.reanalyzed);
    t('29 秒时文案倒数到 1s',
      /确认 1s/.test(ob.textContent) && /确认 1s/.test(nb.textContent),
      '旧=' + (ob.textContent.match(/确认 \d+s/) || [''])[0] + ' 新=' + (nb.textContent.match(/确认 \d+s/) || [''])[0]);

    // 第 30 秒 → 自动确认并重判
    oldB.clock.ticks(1000, 1);
    newB.clock.ticks(1000, 1);
    t('30 秒到点自动重判',
      oldB.state.reanalyzed === 1 && newB.state.reanalyzed === 1,
      '旧=' + oldB.state.reanalyzed + ' 新=' + newB.state.reanalyzed);
    oldB.clock.flushTimeouts(280);
    newB.clock.flushTimeouts(280);
    t('重判后横幅被移除', oldB.document.getElementById('sfCloudUpdated') === null && newB.document.getElementById('sfCloudUpdated') === null);
  }

  {
    // 用户正在输入 → 顺延一轮（第 30 秒不重判，第 60 秒才重判）
    const oldB = bootOld();
    const newB = await bootNew();
    oldB.document.activeElement = { nodeType: 1, tagName: 'TEXTAREA', isContentEditable: false };
    newB.document.activeElement = { nodeType: 1, tagName: 'TEXTAREA', isContentEditable: false };
    oldB.api.showCloudUpdatedBanner({ black: 1, white: 0 });
    newB.api.showCloudUpdatedBanner({ black: 1, white: 0 });
    oldB.clock.ticks(1000, 30);
    newB.clock.ticks(1000, 30);
    t('正在输入时第 30 秒顺延、不重判',
      oldB.state.reanalyzed === 0 && newB.state.reanalyzed === 0,
      '旧=' + oldB.state.reanalyzed + ' 新=' + newB.state.reanalyzed);
    t('顺延后倒计时回到 30s',
      /确认 30s/.test(oldB.document.getElementById('sfCloudUpdated').textContent) &&
      /确认 30s/.test(newB.document.getElementById('sfCloudUpdated').textContent));
    oldB.clock.ticks(1000, 30);
    newB.clock.ticks(1000, 30);
    t('只顺延一轮：第 60 秒无条件重判',
      oldB.state.reanalyzed === 1 && newB.state.reanalyzed === 1,
      '旧=' + oldB.state.reanalyzed + ' 新=' + newB.state.reanalyzed);
  }

  {
    // 点「忽略」→ 立即收起且不重判；之后 30 秒到点也不许再重判
    const oldB = bootOld();
    const newB = await bootNew();
    oldB.api.showCloudUpdatedBanner({ black: 1, white: 0 });
    newB.api.showCloudUpdatedBanner({ black: 1, white: 0 });
    const pick = (doc) => doc.getElementById('sfCloudUpdated').children
      .filter((c) => c.className.indexOf('sf-ib-detail-btn') >= 0)[0];
    pick(oldB.document)._fire('click');
    pick(newB.document)._fire('click');
    oldB.clock.flushTimeouts(280);
    newB.clock.flushTimeouts(280);
    t('点「忽略」后横幅移除',
      oldB.document.getElementById('sfCloudUpdated') === null &&
      newB.document.getElementById('sfCloudUpdated') === null);
    oldB.clock.ticks(1000, 40);
    newB.clock.ticks(1000, 40);
    t('忽略之后定时器已停，不会再触发重判',
      oldB.state.reanalyzed === 0 && newB.state.reanalyzed === 0,
      '旧=' + oldB.state.reanalyzed + ' 新=' + newB.state.reanalyzed);
    t('两侧都没有残留的 1s 定时器',
      oldB.clock.liveIntervals(1000) === 0 && newB.clock.liveIntervals(1000) === 0,
      '旧=' + oldB.clock.liveIntervals(1000) + ' 新=' + newB.clock.liveIntervals(1000));
  }

  {
    // 页面切到后台 → 倒计时冻结
    const oldB = bootOld();
    const newB = await bootNew();
    oldB.document.hidden = true;
    newB.document.hidden = true;
    oldB.api.showCloudUpdatedBanner({ black: 1, white: 0 });
    newB.api.showCloudUpdatedBanner({ black: 1, white: 0 });
    oldB.clock.ticks(1000, 40);
    newB.clock.ticks(1000, 40);
    t('页面在后台时倒计时冻结、不重判',
      oldB.state.reanalyzed === 0 && newB.state.reanalyzed === 0,
      '旧=' + oldB.state.reanalyzed + ' 新=' + newB.state.reanalyzed);
    t('冻结期间文案停在 30s',
      /确认 30s/.test(oldB.document.getElementById('sfCloudUpdated').textContent) &&
      /确认 30s/.test(newB.document.getElementById('sfCloudUpdated').textContent));
  }

  /* ============ 8. 反向护栏 ============ */
  console.log('\n8) 反向护栏：实现只有一份、模块互不依赖');
  {
    const main = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
    t('content/main.js 里不再有 renderIntelBanners 实现',
      main.indexOf('function renderIntelBanners') < 0);
    t('content/main.js 里不再有位置/排序实现',
      main.indexOf('setProperty(\'top\'') < 0 && main.indexOf('data-sf-order') < 0);
    t('保留六个薄壳（调用点与静态断言不动）',
      ['queryAndShowThreatIntel', 'renderOpenPhishBanner', 'renderPhishDestroyBanner',
        'renderHaGeZiBanner', 'renderAdListBanner', 'showCloudUpdatedBanner']
        .every((n) => new RegExp('function ' + n + '\\([^)]*\\) \\{ ').test(main)));

    const stackSrc = fs.readFileSync(path.join(APP, 'banner-stack', 'stack.js'), 'utf8');
    const intelSrc = fs.readFileSync(path.join(APP, 'intel-banner', 'banner.js'), 'utf8');
    const cloudSrc = fs.readFileSync(path.join(APP, 'cloud-update', 'notice.js'), 'utf8');
    t('三个模块都零 import（端口注入）',
      !/^\s*import\s/m.test(stackSrc) && !/^\s*import\s/m.test(intelSrc) && !/^\s*import\s/m.test(cloudSrc));
    // 判「有没有 import」而不是「有没有提到名字」：注释里互相点名是好事
    // （说明这一块的边界为什么这么划），真正的耦合是 import 边。
    t('两个横幅模块互不 import，各自只用注入的 stack 端口（并列功能，不是父子）',
      !/^\s*import\s/m.test(intelSrc) && !/^\s*import\s/m.test(cloudSrc) &&
      /stackApi\./.test(intelSrc) && /stackApi\./.test(cloudSrc));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});
