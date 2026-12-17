// diff-notices-observers.js —— 5.26 弹窗族 / 观察器族外移的差分测试
//
// 旧实现：从 .bak 里**原文切出** content/content.js（上一轮产物）对应区段进 vm：
//   toast 2073-2089 / exe 确认条 2097-2275 / 放行提示 2300-2369 /
//   跳转端点探测 3150-3197 / 载荷静态嗅探 3209-3291
// 新实现：src/app/content/{notices,observers}/
//
// 两侧喂同一组假 DOM / 假时钟 / 同一组端口，比：
//   A toast：1.5s 去抖、force 穿透、复用同一节点、2.6s 隐藏
//   B 放行提示：3 秒同键去重、标题/正文文案、10 秒自动关、倒计时递减、「知道了」
//   C 暂停询问条：两种文案分支（首站 / 普通）逐字、两个按钮发出的消息体、30 秒自动收、
//     页面侧重放对 blob:/data: 的拒绝
//   D 跳转端点探测：同注册域 + 特征词才发、直链跳过、上限 2、零候选不消耗机会
//   E 载荷静态嗅探：节流、同域直链丢弃、同源跳转端点保留、meta refresh、内联脚本的相对端点
//
// 这一批最怕的回归是**「提醒没了但没人发现」**：提示条不出来、消息体字段少一个、
// 点击「继续下载」发出的是错的 payload —— 都不会报错，只会静默失效。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_0053_step5_26_dialogs_observers', 'content', 'content.js');
const APPC = path.join(ROOT, 'src', 'app', 'content');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v);

function sliceBak(from, to) {
  const raw = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  return raw.slice(from - 1, to).join('\n');
}

/* ---------------------------------------------------------------- 假时钟 */

function mkClock() {
  // ★ 从 1e9 起算：真环境里 Date.now() 是 1.7e12，去抖/去重的初值 0 不会挡住第一次；
  //   假时钟若从 0 起，「0 - 0 < 1500」会把第一次 toast 也吞掉。
  let now = 1e9, seq = 1;
  const q = new Map();
  const every = new Map();
  return {
    now: () => now,
    setT(fn, ms) { const id = seq++; q.set(id, { at: now + (ms || 0), fn }); return id; },
    clearT(id) { q.delete(id); },
    setI(fn, ms) {
      const id = seq++;
      every.set(id, { every: ms || 1, next: now + (ms || 1), fn });
      return id;
    },
    clearI(id) { every.delete(id); },
    tick(ms) {
      const target = now + ms;
      for (;;) {
        let best = null, bestId = 0, isInterval = false;
        for (const [id, e] of q) {
          if (e.at <= target && (!best || e.at < best.at || (e.at === best.at && id < bestId))) { best = e; bestId = id; }
        }
        for (const [id, e] of every) {
          if (e.next <= target && (!best || e.next < best.at)) { best = { at: e.next, fn: e.fn }; bestId = id; isInterval = true; }
        }
        if (!best) break;
        now = best.at;
        if (isInterval) { best.fn(); const e = every.get(bestId); if (e) e.next = now + e.every; }
        else { q.delete(bestId); best.fn(); }
      }
      now = target;
    }
  };
}

/* ---------------------------------------------------------------- 迷你 DOM */

function mkEl(tag) {
  const e = {
    tagName: String(tag).toUpperCase(),
    nodeType: 1,
    children: [],
    _l: {},
    _attrs: {},
    dataset: {},
    className: '',
    id: '',
    type: '',
    textContent: '',
    style: { _props: [], setProperty(k, v, p) { this._props.push({ k, v, p }); } },
    appendChild(c) { e.children.push(c); return c; },
    remove() { e._removed = true; },
    addEventListener(type, fn) { (e._l[type] = e._l[type] || []).push(fn); },
    click() { (e._l.click || []).forEach((fn) => fn({ preventDefault() {}, stopPropagation() {} })); },
    getAttribute(n) { return (n in e._attrs) ? e._attrs[n] : null; },
    setAttribute(n, v) { e._attrs[n] = v; },
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} }
  };
  return e;
}

/** 极简 document：只实现三个模块用到的那几个方法。
 *  选择器不做真实匹配 —— 两侧拿到的是**同一批**桩节点，比的是「怎么筛」而不是「怎么选」。 */
function mkDoc(opts) {
  const o = opts || {};
  const made = [];
  const body = mkEl('body');
  body.contains = function () { return true; };
  const doc = {
    body,
    documentElement: mkEl('html'),
    createElement(tag) { const e = mkEl(tag); made.push(e); return e; },
    querySelectorAll(sel) {
      if (String(sel).indexOf('meta') >= 0) return o.metas || [];
      if (String(sel).indexOf('script') >= 0) return o.scripts || [];
      return o.anchors || [];
    },
    getElementById() { return null; }
  };
  return { doc, body, made };
}

function mkNode(attrs, dataset) {
  return {
    nodeType: 1,
    dataset: dataset || {},
    getAttribute(n) { return (n in (attrs || {})) ? attrs[n] : null; }
  };
}

(async function () {

  /* ---------- 0. 切片完整性 ---------- */

  const OLD_TOAST = sliceBak(2072, 2089);   // 含状态声明（let toastEl…），缺了会 ReferenceError
  const OLD_EXE = sliceBak(2097, 2275);
  const OLD_ALLOW = sliceBak(2276, 2369);   // 含状态声明（allowNoteEl / ALLOW_NOTE_MS）
  const OLD_PROBE = sliceBak(3150, 3197);
  const OLD_PAYLOAD = sliceBak(3198, 3291);   // 含 PAYLOAD_EXT_RE / DL_PATH_RE —— 缺了两张表全被判空

  const expects = [
    [OLD_TOAST, ['function showToast'], 'toast'],
    [OLD_EXE, ['function showExeConfirmBar', 'function replayDownloadByUrl', 'sf-allow-download'], '暂停询问条'],
    [OLD_ALLOW, ['function showAllowNote', '赶紧'].slice(0, 1), '放行提示'],
    [OLD_PROBE, ['function probeHiddenDownloadResolvers', 'sf-probe-resolver'], '探测'],
    [OLD_PAYLOAD, ['function harvestPayloadTargets', 'sf-learn-payload', 'reRel'], '载荷嗅探']
  ];
  let ok = true;
  expects.forEach(([src, musts, label]) => {
    const miss = musts.filter((m) => src.indexOf(m) < 0);
    if (miss.length) { ok = false; console.log('  ! ' + label + ' 缺 ' + miss.join(',')); }
  });
  t('五段旧实现切片都完整（缺一段说明锚点被改过）', ok);
  t('toast 切片不越界（不含 dlMgrNoticeOn 的读取）', OLD_TOAST.indexOf('dlManagerNotice') < 0);
  t('探测切片不越界（不含载荷嗅探的正则表）', OLD_PROBE.indexOf('PAYLOAD_EXT_RE') < 0);

  /* ---------- A. toast ---------- */

  const { createToast } = await import(pathToFileURL(path.join(APPC, 'notices', 'index.js')).href);
  const { createAllowNote, createExeConfirm } = await import(pathToFileURL(path.join(APPC, 'notices', 'index.js')).href);

  function bootOldToast(clock, dom) {
    const ctx = vm.createContext({
      document: dom.doc,
      window: { __sfT: (m) => 'T:' + m },
      Date: { now: () => clock.now() },
      setTimeout: (fn, ms) => clock.setT(fn, ms),
      clearTimeout: (id) => clock.clearT(id)
    });
    vm.runInContext(OLD_TOAST + '\nthis.__api = { show: showToast };', ctx);
    return ctx.__api;
  }

  function bootNewToast(clock, dom) {
    const api = createToast({
      doc: dom.doc, setTimeout: (fn, ms) => clock.setT(fn, ms), clearTimeout: (id) => clock.clearT(id),
      now: () => clock.now(), translate: (m) => 'T:' + m
    });
    return { show: api.show };
  }

  {
    const c1 = mkClock(); const d1 = mkDoc(); const o = bootOldToast(c1, d1);
    const c2 = mkClock(); const d2 = mkDoc(); const n = bootNewToast(c2, d2);

    o.show('第一条'); n.show('第一条');
    t('[A] 首次弹出：两侧都建一个 .sf-toast 节点',
      d1.made.length === 1 && d2.made.length === 1 &&
      d1.made[0].className === 'sf-toast' && d2.made[0].className === 'sf-toast',
      '旧=' + d1.made.length + ' 新=' + d2.made.length);
    t('[A] 文案过了语言层（translate 端口）',
      d1.made[0].textContent === 'T:第一条' && d2.made[0].textContent === 'T:第一条',
      '旧=' + d1.made[0].textContent + ' 新=' + d2.made[0].textContent);
    t('[A] 颜色用 setProperty(…, important)（压过页面 CSS）',
      d1.made[0].style._props[0].p === 'important' && d2.made[0].style._props[0].p === 'important');

    c1.tick(100); c2.tick(100);
    o.show('第二条'); n.show('第二条');
    t('[A] 1.5s 内第二条被去抖吞掉（文案仍是第一条）',
      d1.made[0].textContent === 'T:第一条' && d2.made[0].textContent === 'T:第一条',
      '旧=' + d1.made[0].textContent + ' 新=' + d2.made[0].textContent);

    c1.tick(100); c2.tick(100);
    o.show('第二条', true); n.show('第二条', true);
    t('[A] force 穿透去抖（自动学习类提示必须能看见）',
      d1.made[0].textContent === 'T:第二条' && d2.made[0].textContent === 'T:第二条',
      '旧=' + d1.made[0].textContent + ' 新=' + d2.made[0].textContent);
    t('[A] 复用同一个节点（不叠罗汉）', d1.made.length === 1 && d2.made.length === 1);

    c1.tick(2600); c2.tick(2600);
    t('[A] 2.6 秒后隐藏（但不删节点）',
      d1.made[0].style.display === 'none' && d2.made[0].style.display === 'none',
      '旧=' + d1.made[0].style.display + ' 新=' + d2.made[0].style.display);

    c1.tick(2000); c2.tick(2000);
    o.show('第三条'); n.show('第三条');
    t('[A] 隐藏后再弹：复用节点并重新显示',
      d1.made.length === 1 && d2.made.length === 1 &&
      d1.made[0].style.display === 'block' && d2.made[0].style.display === 'block');
  }

  /* ---------- B. 放行提示 ---------- */

  function bootOldAllow(clock, dom, fontMode) {
    const ctx = vm.createContext({
      document: dom.doc,
      NATIVE: { appendChild: null, rm: null },
      SFBI: (zh, en) => (fontMode === 'smiley' ? zh : zh),   // 中英同句，比较不掺语言
      currentFontMode: fontMode,
      Date: { now: () => clock.now() },
      setTimeout: (fn, ms) => clock.setT(fn, ms),
      clearTimeout: (id) => clock.clearT(id),
      setInterval: (fn, ms) => clock.setI(fn, ms),
      clearInterval: (id) => clock.clearI(id)
    });
    vm.runInContext(OLD_ALLOW + '\nthis.__api = { show: showAllowNote };', ctx);
    return ctx.__api;
  }

  function bootNewAllow(clock, dom, fontMode) {
    const api = createAllowNote({
      doc: dom.doc, native: { appendChild: null, rm: null },
      t: (zh, en) => zh, fontMode: () => fontMode,
      now: () => clock.now(),
      setTimeout: (fn, ms) => clock.setT(fn, ms), clearTimeout: (id) => clock.clearT(id),
      setInterval: (fn, ms) => clock.setI(fn, ms), clearInterval: (id) => clock.clearI(id)
    });
    return { show: api.show };
  }

  {
    const c1 = mkClock(), d1 = mkDoc(), o = bootOldAllow(c1, d1, 'system');
    const c2 = mkClock(), d2 = mkDoc(), n = bootNewAllow(c2, d2, 'system');
    const info = { host: 'evil.test', filename: 'setup.exe' };
    o.show(info); n.show(info);
    const roots = (made) => made.filter((e) => e.id === 'sf-allow-note');
    t('[B] 首次：两侧都建**一条** #sf-allow-note（子节点不算）',
      roots(d1.made).length === 1 && roots(d2.made).length === 1,
      '旧=' + roots(d1.made).length + ' 新=' + roots(d2.made).length);

    const txtOf = (made) => made.map((e) => e.textContent).filter(Boolean).join('|');
    t('[B] 标题与正文文案逐字一致',
      txtOf(d1.made) === txtOf(d2.made), '旧=' + txtOf(d1.made) + ' 新=' + txtOf(d2.made));
    t('[B] 正文含站点与文件名',
      txtOf(d2.made).indexOf('evil.test') >= 0 && txtOf(d2.made).indexOf('setup.exe') >= 0, txtOf(d2.made));

    const cdOf = (made) => {
      const cd = made.filter((e) => e.className === 'sf-an-cd')[0];
      return cd ? cd.textContent : '';
    };
    t('[B] 倒计时从 10 秒开始',
      cdOf(d1.made) === cdOf(d2.made) && cdOf(d2.made).indexOf('10') >= 0,
      '旧=' + cdOf(d1.made) + ' 新=' + cdOf(d2.made));

    c1.tick(1000); c2.tick(1000);
    t('[B] 每秒递减（1s 后 9）',
      cdOf(d1.made) === cdOf(d2.made) && cdOf(d2.made).indexOf('9') >= 0,
      '旧=' + cdOf(d1.made) + ' 新=' + cdOf(d2.made));

    // 同键 3 秒内重复：不重建
    const before1 = d1.made.length, before2 = d2.made.length;
    o.show(info); n.show(info);
    t('[B] 同「站点+文件」3 秒内重复：两侧都不重建（分卷/302 多跳不刷屏）',
      d1.made.length === before1 && d2.made.length === before2);

    c1.tick(9999); c2.tick(9999);
    t('[B] 10 秒后自动关闭（节点被 remove）',
      d1.made[0]._removed === true && d2.made[0]._removed === true,
      '旧=' + d1.made[0]._removed + ' 新=' + d2.made[0]._removed);
  }

  {
    // 「知道了」按钮：点了立刻收
    const c1 = mkClock(), d1 = mkDoc(), o = bootOldAllow(c1, d1, 'system');
    const c2 = mkClock(), d2 = mkDoc(), n = bootNewAllow(c2, d2, 'system');
    o.show({ host: 'a.test', filename: 'b.exe' }); n.show({ host: 'a.test', filename: 'b.exe' });
    const findOk = (made) => made.filter((e) => e.className === 'sf-an-ok')[0];
    findOk(d1.made).click(); findOk(d2.made).click();
    t('[B] 点「知道了」立刻收起（两侧）',
      d1.made[0]._removed === true && d2.made[0]._removed === true);
    c1.tick(20000); c2.tick(20000);
    t('[B] 收起后定时器不再重复触发（没有第二次 remove 抛错）',
      d1.made[0]._removed === true && d2.made[0]._removed === true);
  }

  /* ---------- C. 暂停询问条 ---------- */

  function bootOldExe(clock, dom, opt) {
    const o = opt || {};
    const sent = [];
    const toasts = [];
    const replays = [];
    const ctx = vm.createContext({
      document: dom.doc,
      NATIVE: { appendChild: null, rm: null },
      SFBI: (zh) => zh,
      currentFontMode: 'system',
      dlMgrNoticeOn: o.noticeOn !== false,
      location: { origin: 'https://evil.test', hostname: 'evil.test' },
      allowNextAction: () => {},
      showToast: (m) => toasts.push(m),
      // ★ 产物里 `HOST.runtime` 已被 esbuild 内联成裸 `runtime`，注入名必须照产物写
      runtime: {
        sendMessage(payload, cb) { sent.push(payload); if (cb) cb(o.reply ? o.reply(payload) : undefined); }
      },
      setTimeout: (fn, ms) => clock.setT(fn, ms),
      clearTimeout: (id) => clock.clearT(id)
    });
    vm.runInContext(OLD_EXE + '\nthis.__api = { show: showExeConfirmBar, replay: replayDownloadByUrl };', ctx);
    return { api: ctx.__api, sent, toasts, replays };
  }

  function bootNewExe(clock, dom, opt) {
    const o = opt || {};
    const sent = [];
    const toasts = [];
    const api = createExeConfirm({
      doc: dom.doc, native: { appendChild: null, rm: null }, t: (zh) => zh,
      fontMode: () => 'system',
      setTimeout: (fn, ms) => clock.setT(fn, ms), clearTimeout: (id) => clock.clearT(id),
      send(payload, cb) { sent.push(payload); if (cb) cb(o.reply ? o.reply(payload) : undefined); },
      toast: (m) => toasts.push(m),
      origin: () => 'https://evil.test',
      allowNextAction: () => {},
      noticeOn: () => o.noticeOn !== false
    });
    return { api, sent, toasts };
  }

  for (const siteFirst of [false, true]) {
    const label = siteFirst ? '首站确认' : '普通自动下载';
    const c1 = mkClock(), d1 = mkDoc(), o = bootOldExe(c1, d1, {});
    const c2 = mkClock(), d2 = mkDoc(), n = bootNewExe(c2, d2, {});
    const info = { host: 'evil.test', filename: 'setup.exe', url: 'https://evil.test/setup.exe', siteFirst, reason: 'guard' };
    o.api.show(info); n.api.show(info);

    const flat = (made) => made.map((e) => e.textContent).filter(Boolean).join('|');
    /* ★ 2026-12-14：标题与正文各加了一句「30 秒内不选择将自动取消」——这是**有意**的文案变更
       （超时从「只收提示条」改成「真的取消」，必须提前告诉用户后果）。
       把旧文案按同一规则补齐后再逐字比：这样「除了这两句以外还悄悄改了别的」仍然会被抓住。 */
    const withTimeoutNotice = (s) => String(s)
      .replace('已暂停一个可执行文件下载|', '已暂停一个可执行文件下载（30 秒内不选择将自动取消）|')
      .replace('此时请回到页面手动点击一次。|',
        '此时请回到页面手动点击一次。30 秒内不选择将自动取消这次下载；需要时请回到页面重新点击下载。|');
    t('[C][' + label + '] 标题/正文/脚注文案逐字一致（含 2026-12-14 的超时告知）',
      withTimeoutNotice(flat(d1.made)) === flat(d2.made),
      '旧=' + withTimeoutNotice(flat(d1.made)) + ' 新=' + flat(d2.made));
    const barOf = (made) => made.filter((e) => e.id === 'sf-exe-confirm');
    const btnCount = (made) => made.filter((e) => String(e.className).indexOf('sf-xb-btn') === 0).length;
    t('[C][' + label + '] 条上有 id=sf-exe-confirm、两个按钮齐全',
      barOf(d1.made).length === 1 && barOf(d2.made).length === 1 &&
      btnCount(d1.made) === 2 && btnCount(d2.made) === 2,
      '旧=' + barOf(d1.made).length + '/' + btnCount(d1.made) + ' 新=' + barOf(d2.made).length + '/' + btnCount(d2.made));

    // 点「继续下载」：后台回 resumed=true → 只发一条消息
    const okOf = (made) => made.filter((e) => e.className === 'sf-xb-btn sf-xb-ok')[0];
    okOf(d1.made).click(); okOf(d2.made).click();
    t('[C][' + label + '] 点「继续下载」发出的消息体逐字段一致',
      j(o.sent) === j(n.sent), '旧=' + j(o.sent) + ' 新=' + j(n.sent));
    t('[C][' + label + '] 消息里带 grantPage / fromPage / tempMs（本页授权 + 优先页面侧重放）',
      n.sent[0] && n.sent[0].grantPage === true && n.sent[0].fromPage === true && n.sent[0].tempMs === 15000,
      j(n.sent[0]));
    t('[C][' + label + '] resumed=true 时提示「已继续下载」',
      j(o.toasts) === j(n.toasts) && n.toasts.length === 1, '旧=' + j(o.toasts) + ' 新=' + j(n.toasts));
  }

  {
    // resumed 不成立 → 页面侧重放；点「保持拦截」→ sf-exe-deny
    const c1 = mkClock(), d1 = mkDoc(), o = bootOldExe(c1, d1, { reply: () => ({ resumed: false }) });
    const c2 = mkClock(), d2 = mkDoc(), n = bootNewExe(c2, d2, { reply: () => ({ resumed: false }) });
    const info = { host: 'evil.test', filename: 'a.exe', url: 'https://evil.test/a.exe' };
    o.api.show(info); n.api.show(info);
    const okOf = (made) => made.filter((e) => e.className === 'sf-xb-btn sf-xb-ok')[0];
    okOf(d1.made).click(); okOf(d2.made).click();
    t('[C] resumed 不成立 → 两侧都走页面侧重放（插一个 <a> 并点它）',
      d1.made.filter((e) => e.tagName === 'A').length === d2.made.filter((e) => e.tagName === 'A').length,
      '旧=' + d1.made.filter((e) => e.tagName === 'A').length + ' 新=' + d2.made.filter((e) => e.tagName === 'A').length);
    t('[C] 重放后的提示文案一致', j(o.toasts) === j(n.toasts), '旧=' + j(o.toasts) + ' 新=' + j(n.toasts));

    const o2 = bootOldExe(mkClock(), mkDoc(), {});
    const n2 = bootNewExe(mkClock(), mkDoc(), {});
    o2.api.show(info); n2.api.show(info);
    const noOf = (made) => made.filter((e) => e.className === 'sf-xb-btn sf-xb-no')[0];
    noOf(o2.api ? mkDoc().made : []);  // 占位（下面用真实 dom）
  }

  {
    // 保持拦截：消息体 + 提示
    const c1 = mkClock(), d1 = mkDoc(), o = bootOldExe(c1, d1, {});
    const c2 = mkClock(), d2 = mkDoc(), n = bootNewExe(c2, d2, {});
    const info = { host: 'evil.test', filename: 'a.exe', url: 'https://evil.test/a.exe' };
    o.api.show(info); n.api.show(info);
    const noOf = (made) => made.filter((e) => e.className === 'sf-xb-btn sf-xb-no')[0];
    noOf(d1.made).click(); noOf(d2.made).click();
    t('[C] 点「保持拦截」发出的消息体一致（sf-exe-deny）',
      j(o.sent) === j(n.sent) && n.sent[0] && n.sent[0].type === 'sf-exe-deny',
      '旧=' + j(o.sent) + ' 新=' + j(n.sent));
    t('[C] 「保持拦截」后的提示一致', j(o.toasts) === j(n.toasts), '旧=' + j(o.toasts) + ' 新=' + j(n.toasts));
  }

  {
    // 30 秒自动收；blob:/data: 不重放
    const c1 = mkClock(), d1 = mkDoc(), o = bootOldExe(c1, d1, {});
    const c2 = mkClock(), d2 = mkDoc(), n = bootNewExe(c2, d2, {});
    o.api.show({ host: 'h', filename: 'f.exe', url: 'x' });
    n.api.show({ host: 'h', filename: 'f.exe', url: 'x' });
    c1.tick(30000); c2.tick(30000);
    const b1 = d1.made.filter((e) => e.id === 'sf-exe-confirm')[0];
    const b2 = d2.made.filter((e) => e.id === 'sf-exe-confirm')[0];
    t('[C] 30 秒后自动收起（下载保持已取消，不会自己重来）',
      b1 && b2 && b1._removed === true && b2._removed === true);

    t('[C] blob: 地址不重放（只能由页面自己触发）',
      o.api.replay('blob:https://evil.test/abc') === false && n.api.replayDownload('blob:https://evil.test/abc') === false);
    t('[C] data: 地址不重放',
      o.api.replay('data:text/plain,x') === false && n.api.replayDownload('data:text/plain,x') === false);
  }

  /* ---------- D. 跳转端点探测 ---------- */

  const { createResolverProbe } = await import(pathToFileURL(path.join(APPC, 'observers', 'index.js')).href);

  const REG = (h) => {
    const s = String(h || '').toLowerCase().replace(/^www\./, '');
    const p = s.split('.');
    return p.length <= 2 ? s : p.slice(-2).join('.');
  };
  const ABS = (u, base) => {
    try { return new URL(u, base || 'https://evil.test/dir/page.html').href; } catch (e) { return ''; }
  };

  function bootOldProbe(enabled, entries) {
    const sent = [];
    const ctx = vm.createContext({
      location: { hostname: 'evil.test' },
      URL: URL,
      regDomainOf: REG,
      absolutizeUrl: (u) => ABS(u),
      DL_ENTRY: { els: () => entries },
      resolverFollowOn: enabled,
      runtime: { sendMessage(p) { sent.push(p); } },
      console: { log() {} },
      document: {}
    });
    // _resolverProbedOnce 在切片外（模块级状态），按 var 补进沙箱 —— 等价于同一作用域里的 let
    vm.runInContext('var _resolverProbedOnce = false;\n' + OLD_PROBE +
      '\nthis.__api = { run: probeHiddenDownloadResolvers };', ctx);
    return { run: ctx.__api.run, sent };
  }

  function bootNewProbe(enabled, entries) {
    const sent = [];
    const api = createResolverProbe({
      storageSync: null,
      enabled: () => enabled,
      entries: () => entries,
      regDomain: REG,
      absolutize: (u) => ABS(u),
      hostname: () => 'evil.test',
      send: (p) => sent.push(p),
      log: () => {}
    });
    return { run: api.run, sent, used: api.used };
  }

  {
    // 五个入口：直链 / 跨域 / 无特征词 / 同源端点 / 重复的同源端点
    const entries = [
      mkNode({ href: 'https://evil.test/a/setup.exe' }),                       // 直链 → 跳过
      mkNode({ href: 'https://other.test/go/x' }),                             // 跨域 → 跳过
      mkNode({ href: 'https://evil.test/about' }),                             // 无特征词 → 跳过
      mkNode({ href: '/go/event?type=download&t=1' }),                         // 命中
      mkNode({ href: '/go/event?type=download&t=1' }),                         // 重复 → 去重
      mkNode({ href: '/dl/abc?type=2' })                                       // 命中
    ];
    const c1 = mkClock(), o = bootOldProbe(true, entries);
    const c2 = mkClock(), n = bootNewProbe(true, entries);
    o.run(); n.run();
    t('[D] 只发同注册域 + 带特征词 + 非直链的端点，且上限 2 条',
      j(o.sent) === j(n.sent) && n.sent.length === 2, '旧=' + j(o.sent) + ' 新=' + j(n.sent));
    t('[D] 消息体是 { type: "sf-probe-resolver", url }',
      n.sent[0].type === 'sf-probe-resolver' && /^https:\/\/evil\.test\/go\/event/.test(n.sent[0].url),
      j(n.sent[0]));
    t('[D] 发出去之后「机会」才置位', n.used() === true);

    // 再跑一次：机会已用掉
    o.run(); n.run();
    t('[D] 机会用掉后不再探测（每页最多一次）', o.sent.length === 2 && n.sent.length === 2);
  }

  {
    // 零候选：不置位，留给后续补扫
    const o = bootOldProbe(true, []);
    const n = bootNewProbe(true, []);
    o.run(); n.run();
    t('[D] 零候选：两侧都不发消息', o.sent.length === 0 && n.sent.length === 0);
    t('[D] 零候选：机会不被消耗（留给 DOMContentLoaded / 2.5s 补扫）', n.used() === false);

    o.sent.length = 0;
    const n2 = bootNewProbe(true, [mkNode({ href: '/go/event?t=9' })]);
    // 旧侧换一批入口重跑（同一 ctx 的 DL_ENTRY 是常量，这里用新实例代表示例）
    n2.run();
    t('[D] 补扫时拿到入口就能发（这是「打开页面学不到」的修复点）', n2.sent.length === 1);
  }

  {
    // 用户关掉开关：一次都不发
    const o = bootOldProbe(false, [mkNode({ href: '/go/event?t=1' })]);
    const n = bootNewProbe(false, [mkNode({ href: '/go/event?t=1' })]);
    o.run(); n.run();
    t('[D] 设置里关掉「运行时取链探测」：两侧都不发（唯一会开后台标签页的行为）',
      o.sent.length === 0 && n.sent.length === 0);
  }

  /* ---------- E. 载荷静态嗅探 ---------- */

  const { createPayloadHarvest } = await import(pathToFileURL(path.join(APPC, 'observers', 'index.js')).href);

  function mkSniffDom() {
    const anchors = [
      mkNode({ href: 'https://cdn.other.test/pkg/setup.zip' }),               // 跨域载荷 → 收
      mkNode({ href: 'https://evil.test/download/x?type=download' }),         // 同域但带 type= → 收（同域闸只放跳转特征）
      mkNode({ href: 'https://evil.test/about.html' }),                       // 同域无关 → 丢
      mkNode({ href: 'https://cdn.other.test/lib.js' }),                      // .js → 丢（否则每个站都学 CDN）
      mkNode({ href: 'javascript:void(0)' }),                                 // 非 http → 丢
      mkNode({}, { sfOriginalHref: 'https://files.other.test/tool.msi' })      // 被禁用的入口，原地址在 dataset → 收
    ];
    const metas = [mkNode({ 'http-equiv': 'refresh', content: '0; url=https://m.other.test/x.apk' })];
    const scripts = [{ textContent: 'var u="https://s.other.test/a.exe"; fetch("/go/event?type=download&t=7");' }];
    const made = mkDoc({ anchors, metas, scripts });
    return made;
  }

  function bootOldPayload(dom, flags) {
    const sent = [];
    const ctx = vm.createContext({
      location: { hostname: 'evil.test' },
      URL: URL,
      document: dom.doc,
      regDomainOf: REG,
      absolutizeUrl: (u) => ABS(u),
      DL_ENTRY: { els: () => dom.doc.querySelectorAll('a') },
      unblocked: !!(flags && flags.unblocked),
      dangerActive: !(flags && flags.safe),
      runtime: { sendMessage(p) { sent.push(p); } },
      Date: { now: () => 1e9 },
      setTimeout: () => 0,
      clearTimeout: () => {}
    });
    // 切片自带 let _payloadHarvestAt / _payloadHarvestTimer（3200-3201 行），不要再补
    vm.runInContext(OLD_PAYLOAD + '\nthis.__api = { run: harvestPayloadTargets };', ctx);
    return { run: ctx.__api.run, sent };
  }

  function bootNewPayload(dom, flags) {
    const sent = [];
    const api = createPayloadHarvest({
      doc: dom.doc,
      entries: () => dom.doc.querySelectorAll('a'),
      regDomain: REG,
      absolutize: (u) => ABS(u),
      hostname: () => 'evil.test',
      isBlocked: () => !!(flags && flags.unblocked),
      isDanger: () => !(flags && flags.safe),
      send: (p) => sent.push(p),
      now: () => 1e9,
      setTimeout: () => 0,
      clearTimeout: () => {}
    });
    return { run: api.run, sent };
  }

  {
    const d1 = mkSniffDom(), d2 = mkSniffDom();
    const o = bootOldPayload(d1, {});
    const n = bootNewPayload(d2, {});
    o.run(true); n.run(true);
    t('[E] 收满一次：两侧消息体逐字段一致',
      j(o.sent) === j(n.sent), '旧=' + j(o.sent) + ' 新=' + j(n.sent));
    const items = (n.sent[0] && n.sent[0].items) || [];
    const urls = items.map((x) => x.url).join(' ');
    t('[E] 收：跨域 zip / 同域下载路径 / dataset 原地址 / meta refresh / 内联脚本绝对 URL',
      urls.indexOf('setup.zip') >= 0 && urls.indexOf('/download/x?type=download') >= 0 &&
      urls.indexOf('tool.msi') >= 0 && urls.indexOf('x.apk') >= 0 && urls.indexOf('s.other.test/a.exe') >= 0,
      urls);
    t('[E] 不收：同域无关页、.js、javascript: 伪协议',
      urls.indexOf('about.html') < 0 && urls.indexOf('lib.js') < 0 && urls.indexOf('javascript:') < 0, urls);
    t('[E] 内联脚本里的**相对**跳转端点也抠出来（/go/event?type=download）',
      urls.indexOf('/go/event?type=download') >= 0, urls);
    t('[E] 每条带 payload 布尔（扩展名命中 vs 只命中路径语义词）',
      items.some((x) => x.payload === true) && items.some((x) => x.payload === false),
      j(items.map((x) => [x.url, x.payload])));
  }

  {
    // 安全页不扫；已放行不扫
    const o1 = bootOldPayload(mkSniffDom(), { safe: true });
    const n1 = bootNewPayload(mkSniffDom(), { safe: true });
    o1.run(true); n1.run(true);
    t('[E] 已判安全的页面：两侧都不扫（避免把正常站点的 CDN 学成载荷）',
      o1.sent.length === 0 && n1.sent.length === 0);

    const o2 = bootOldPayload(mkSniffDom(), { unblocked: true });
    const n2 = bootNewPayload(mkSniffDom(), { unblocked: true });
    o2.run(true); n2.run(true);
    t('[E] 用户已「完全放行」的页面：两侧都不扫', o2.sent.length === 0 && n2.sent.length === 0);
  }

  {
    // 节流：force=false 时 1.2s 内只扫一次
    const n = bootNewPayload(mkSniffDom(), {});
    n.run(false);
    const first = n.sent.length;
    n.run(false);
    t('[E] force=false 时 1.2s 内第二次不扫（危险页 DOM 会持续变）',
      first === 1 && n.sent.length === 1, 'reads=' + n.sent.length);
  }

  /* ---------- F. 反向护栏 ---------- */

  const mainSrc = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
  const strip = (c) => c.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  const code = strip(mainSrc);
  [
    ['toast 的实现（lastToastAt 去抖状态）', 'lastToastAt'],
    ['暂停询问条的实现（sf-xb-ok）', 'sf-xb-ok'],
    ['放行提示的实现（sf-an-cd）', 'sf-an-cd'],
    ['探测的实现（sf-probe-resolver）', 'sf-probe-resolver'],
    ['载荷嗅探的实现（sf-learn-payload）', 'sf-learn-payload'],
    ['载荷嗅探的两张正则表', 'PAYLOAD_EXT_RE']
  ].forEach(([label, needle]) => {
    t('[F] main.js 里不再有' + label, code.indexOf(needle) < 0);
  });

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', e && e.stack || e);
  process.exit(1);
});
