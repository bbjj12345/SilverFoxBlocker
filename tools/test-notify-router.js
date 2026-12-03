#!/usr/bin/env node
'use strict';
/**
 * tools/test-notify-router.js —— 通知域（5.4）
 *
 * 三个模块彼此零 import，各测各的：
 *   desktop —— 造通知（id 编码、文案、按钮、10 秒自动清除）
 *   actions —— 点击 → resume / cancel（id 解码用同一个前缀）
 *   router  —— 事件 × 前缀 → 处理器
 *
 * 外加结构护栏：每个通知事件只能有一个监听器、前缀字面量只能出现一次、
 * background.js 里不再有裸 notifications.create / clear。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
const N = require(path.join(ROOT, 'bg', 'background-main.js')).NOTIFY;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}
function throws(fn) { try { fn(); return null; } catch (e) { return e; } }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

function fakeNotifications() {
  const calls = { created: [], cleared: [] };
  return {
    calls: calls,
    create: function (id, opt, cb) { calls.created.push({ id: id, opt: opt }); if (cb) cb(); },
    clear: function (id, cb) { calls.cleared.push(id); if (cb) cb(); }
  };
}
const RUNTIME = { getURL: function (p) { return 'chrome-extension://fake/' + p; }, lastError: null };
const T = function (zh) { return zh; };

/* ---------------------------------------------------------------- 1. desktop */
console.log('1) desktop：造通知');
(function () {
  const nf = fakeNotifications();
  const d = N.createDesktopNotifier({
    notifications: nf, runtime: RUNTIME, t: T,
    now: function () { return 1000; }, setTimeout: function () {}, clearTimeout: function () {},
    EXE_PREFIX: 'sf-exe-', DANGER_PREFIX: 'sf-'
  });

  const nid = d.exePaused({ downloadId: 42, host: 'a.com', filename: 'x.exe' });
  t('exePaused 返回 id 且带下载 id', nid === 'sf-exe-42', nid);
  const opt = (nf.calls.created[0] || {}).opt || {};
  t('exePaused 通知参数与原文逐字一致', same(opt, {
    type: 'basic',
    iconUrl: 'chrome-extension://fake/icons/icon128.png',
    title: '已暂停一个可执行文件下载',
    message: '来自 a.com 的 x.exe 可能不是由你的点击触发的，已暂停。点「继续下载」放行，或到下载栏里恢复 / 删除。',
    priority: 1,
    buttons: [{ title: '继续下载' }, { title: '保持拦截' }],
    requireInteraction: false
  }), opt);

  // 缺 host / filename 时的兜底文案
  const nf2 = fakeNotifications();
  const d2 = N.createDesktopNotifier({ notifications: nf2, runtime: RUNTIME, t: T, now: function () { return 1000; } });
  d2.exePaused({});
  const o2 = nf2.calls.created[0];
  t('拿不到下载 id 时用 sf-exe-x<ts> 占位', o2.id === 'sf-exe-x1000', o2.id);
  t('缺 host/filename 用「未知站点 / 文件」兜底',
    o2.opt.message.indexOf('来自 未知站点 的 文件') === 0, o2.opt.message);

  t('没有 notifications 时返回 null 且不崩',
    N.createDesktopNotifier({ runtime: RUNTIME, t: T }).exePaused({ downloadId: 1 }) === null);

  // danger：兜底文案 + 10 秒后自动清除
  const nf3 = fakeNotifications();
  const timers = [];
  const d3 = N.createDesktopNotifier({
    notifications: nf3, runtime: RUNTIME, t: T, now: function () { return 2000; },
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms }); return 1; }
  });
  const did = d3.danger({});
  t('danger 用 sf-<ts> 作 id', did === 'sf-2000', did);
  t('danger 缺省文案走兜底',
    nf3.calls.created[0].opt.title === '⚠️ SilverFoxBlocker 提醒' &&
    nf3.calls.created[0].opt.message === '发现高风险站点', nf3.calls.created[0].opt);
  t('danger 排了一个 10 秒的清除定时器', timers.length === 1 && timers[0].ms === 10000, timers.map(function (x) { return x.ms; }));
  timers[0].fn();
  t('定时器到点真的清掉了通知', nf3.calls.cleared[0] === 'sf-2000', nf3.calls.cleared);

  // 调用方给了文案就用调用方的（内容脚本已按界面语言生成）
  const nf4 = fakeNotifications();
  N.createDesktopNotifier({ notifications: nf4, runtime: RUNTIME, t: T, now: function () { return 1; }, setTimeout: function () {} })
    .danger({ title: 'T', message: 'M' });
  t('给了 title/message 就原样透传', nf4.calls.created[0].opt.title === 'T' && nf4.calls.created[0].opt.message === 'M');
})();

/* ---------------------------------------------------------------- 2. actions */
console.log('\n2) actions：点击 → resume / cancel');
(function () {
  function mk() {
    const log = { cleared: [], resumed: [], cancelled: [] };
    const a = N.createExeNotificationActions({
      EXE_PREFIX: 'sf-exe-',
      clear: function (nid) { log.cleared.push(nid); },
      resume: function (id) { log.resumed.push(id); },
      cancel: function (id) { log.cancelled.push(id); }
    });
    return { a: a, log: log };
  }

  const x = mk();
  t('按钮 0 = 继续下载：先清通知，再 resume 同一个 id',
    x.a.button('sf-exe-42', 0) === true && same(x.log.cleared, ['sf-exe-42']) && same(x.log.resumed, [42]), x.log);

  const y = mk();
  t('按钮 1 = 保持拦截：cancel 同一个 id',
    y.a.button('sf-exe-42', 1) === true && same(y.log.cancelled, [42]) && y.log.resumed.length === 0, y.log);

  const z = mk();
  t('占位 id（sf-exe-x…）只能清掉、不能恢复',
    z.a.button('sf-exe-x1000', 0) === true && same(z.log.cleared, ['sf-exe-x1000']) && z.log.resumed.length === 0, z.log);

  const w = mk();
  t('不是本类通知 → 返回 false、什么都不做',
    w.a.button('sf-upd-1.0.0', 0) === false && w.log.cleared.length === 0, w.log);
  t('非字符串 nid 不崩', w.a.button(null, 0) === false && w.a.button(undefined, 1) === false);
})();

/* ---------------------------------------------------------------- 3. router */
console.log('\n3) router：事件 × 前缀');
(function () {
  const r = N.createNotificationRouter();
  const got = [];
  r.onClicked('sf-upd-', function (nid) { got.push('click:' + nid); });
  r.onButton('sf-exe-', function (nid, i) { got.push('btn-exe:' + nid + ':' + i); });
  r.onButton('sf-upd-', function (nid, i) { got.push('btn-upd:' + nid + ':' + i); });

  t('onClicked 按前缀命中', r.clicked('sf-upd-1.2.3') === true && got.pop() === 'click:sf-upd-1.2.3');
  t('onClicked 未匹配前缀 → false', r.clicked('sf-exe-42') === false && r.clicked('nope') === false);
  t('onButton 把按钮序列原样交给处理器',
    r.button('sf-exe-42', 1) === true && got.pop() === 'btn-exe:sf-exe-42:1');
  t('onButton 两条前缀互不干扰',
    r.button('sf-upd-1.2.3', 0) === true && got.pop() === 'btn-upd:sf-upd-1.2.3:0');
  t('空 / 非字符串 nid 不崩', r.clicked('') === false && r.button(null, 0) === false && r.button(undefined) === false);

  t('同事件同前缀重复注册抛错',
    !!throws(function () { r.onButton('sf-exe-', function () {}); }) &&
    !!throws(function () { r.onClicked('sf-upd-', function () {}); }));
  t('空前缀 / 空处理器拒绝',
    !!throws(function () { r.onClicked('', function () {}); }) &&
    !!throws(function () { r.onButton('sf-x', null); }));

  t('routes() 可核对已注册前缀',
    same(r.routes(), { clicked: ['sf-upd-'], button: ['sf-exe-', 'sf-upd-'] }), r.routes());
})();

/* ---------------------------------------------------------------- 4. 结构护栏 */
console.log('\n4) 结构护栏');
(function () {
  t('onClicked 只有一个监听器', (SRC.match(/PF\.notifications\.onClicked\.addListener/g) || []).length === 1);
  t('onButtonClicked 只有一个监听器', (SRC.match(/PF\.notifications\.onButtonClicked\.addListener/g) || []).length === 1);
  t('background.js 里不再直接 create / clear 通知',
    SRC.indexOf('PF.notifications.create') === -1 && SRC.indexOf('PF.notifications.clear') === -1);

  t('三个前缀字面量各只出现一次（统一真源 NOTIFY_NS）',
    SRC.split("'sf-exe-'").length - 1 === 1 &&
    SRC.split("'sf-upd-'").length - 1 === 1 &&
    SRC.split("'sf-'").length - 1 === 1);

  // 更新通知的按钮只在 btnIndex === 0 时才打开关于页（与原文一致）
  t('更新通知的按钮仍然只看 btnIndex 0',
    /onButton\(NOTIFY_NS\.UPDATE[\s\S]{0,120}if \(btnIndex !== 0\) return;/.test(SRC));
  t('下载通知的按钮交给 actions 处理',
    /onButton\(NOTIFY_NS\.EXE, function \(nid, btnIndex\) \{ NOTIFY_ACTIONS\.button\(nid, btnIndex\); \}\)/.test(SRC));

  // 更新通知的前缀：创建（autoupdate/notify.js）与路由（background.js）必须同一个值。
  // 这里守的是「改了格式 → 通知弹得出来但点了没反应」这种跨文件失配。
  const autoNotify = fs.readFileSync(path.join(ROOT, 'src/app/autoupdate/notify.js'), 'utf8');
  t('更新通知模块接受注入前缀（不再自己拼死字面量）',
    /NID_PREFIX = p\.NID_PREFIX \|\|/.test(autoNotify) &&
    /create\(NID_PREFIX \+ tag/.test(autoNotify) &&
    /indexOf\(NID_PREFIX\)/.test(autoNotify));
  t('编排层把同一前缀传给更新通知工厂（生产不依赖默认值）',
    /NID_PREFIX: NOTIFY_NS\.UPDATE/.test(SRC));
})();

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
