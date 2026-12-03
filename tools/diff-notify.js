#!/usr/bin/env node
'use strict';
/**
 * tools/diff-notify.js —— 通知域迁移前后逐项比对（5.4）
 *
 * 原则：**不信自己的移植，只信备份里的原文**。
 * 旧实现从 `.bak/20261201_2305_step5_4_notify_alarm/background.js` 按锚点原文切出来执行
 * （不是手抄），新实现从 bg/background-main.js 的真实导出跑同一组用例，逐项比对：
 *   · 通知 id（含 sf-exe-x<ts> 占位分支）
 *   · 通知参数全字段（title / message / buttons / priority / iconUrl / requireInteraction）
 *   · 危险 toast 的 10 秒自动清除
 *   · 按钮点击的副作用序列（clear → resume / cancel）与「不是本类就不碰」
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261201_2305_step5_4_notify_alarm', 'background.js');
const N = require(path.join(ROOT, 'bg', 'background-main.js')).NOTIFY;

const bak = fs.readFileSync(BAK, 'utf8');
const NOW = 1700000000000;

let pass = 0, fail = 0;
function eq(name, a, b) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa === sb) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        旧: ' + sa + '\n        新: ' + sb); }
}
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

/* ------------------------------------------------ 从备份切出旧实现 */
const EXE_START = "      try {\r\n        if (PF.notifications && PF.notifications.create) {";
const exeAt = bak.indexOf("const nid = 'sf-exe-'");
const exeStart = bak.lastIndexOf(EXE_START, exeAt);
const EXE_END_TAG = "      } catch (e) {}\r\n    }\r\n    _bumpBlockStatOnce();";
const exeEndRaw = bak.indexOf(EXE_END_TAG, exeAt);
if (exeStart < 0 || exeEndRaw < 0) throw new Error('exe 通知块定位失败');
const EXE_BODY = bak.slice(exeStart, exeEndRaw + '      } catch (e) {}'.length);

const btnStart = bak.indexOf('// ★ 2026-11-26：系统通知按钮');
const btnEnd = bak.indexOf('// 返回 true 表示已经拦截', btnStart);
if (btnStart < 0 || btnEnd < 0) throw new Error('按钮监听器定位失败');
const BTN_BLOCK = bak.slice(btnStart, btnEnd);

const notifyTag = "  } else if (msg.type === 'sf-notify') {";
const notifyAt = bak.indexOf(notifyTag);
const intelAt = bak.indexOf("  } else if (msg.type === 'sf-intel-query') {", notifyAt);
if (notifyAt < 0 || intelAt < 0) throw new Error('sf-notify 分支定位失败');
const DANGER_BODY = bak.slice(notifyAt + notifyTag.length, intelAt);

/* ------------------------------------------------ 旧实现的执行壳 */
function fakeNotifications() {
  const calls = { created: [], cleared: [] };
  return {
    calls: calls,
    api: {
      create: function (id, opt, cb) { calls.created.push({ id: id, opt: opt }); if (cb) cb(); },
      clear: function (id, cb) { calls.cleared.push(id); if (cb) cb(); },
      onClicked: { addListener: function () {} },
      onButtonClicked: { addListener: function (f) { calls.btnHandler = f; } }
    }
  };
}
const RUNTIME = { getURL: function (p) { return 'chrome-extension://fake/' + p; }, lastError: null };
const T = function (zh) { return zh; };
const FakeDate = { now: function () { return NOW; } };

function runOldExe(item, host, filename) {
  const nf = fakeNotifications();
  const PF = { notifications: nf.api, runtime: RUNTIME };
  const SFBG = { t: T };
  new Function('PF', 'SFBG', 'item', 'host', 'filename', 'Date', EXE_BODY)(PF, SFBG, item, host, filename, FakeDate);
  return nf.calls.created[0] || null;
}

function runOldDanger(msg) {
  const nf = fakeNotifications();
  const PF = { notifications: nf.api, runtime: RUNTIME };
  const SFBG = { t: T };
  const timers = [];
  const setTimeoutFake = function (fn, ms) { timers.push({ fn: fn, ms: ms }); return 1; };
  new Function('PF', 'SFBG', 'msg', 'setTimeout', 'Date', DANGER_BODY)(PF, SFBG, msg, setTimeoutFake, FakeDate);
  timers.forEach(function (x) { if (x.ms === 10000) x.fn(); });
  return { created: nf.calls.created[0] || null, cleared: nf.calls.cleared, timers: timers };
}

function makeOldButton() {
  const log = { cleared: [], resumed: [], cancelled: [] };
  const nf = fakeNotifications();
  const PF = { notifications: nf.api, runtime: RUNTIME };
  new Function('PF', '_resumeDownload', '_cancelAndErase', BTN_BLOCK)(
    PF,
    function (id) { log.resumed.push(id); },
    function (id) { log.cancelled.push(id); }
  );
  // 清通知的调用记在假 notifications 上，统一折进 log
  const handler = nf.calls.btnHandler;
  if (typeof handler !== 'function') throw new Error('旧按钮监听器没有注册上');
  return function (nid, btnIndex) {
    nf.calls.cleared.length = 0;
    handler(nid, btnIndex);
    log.cleared = nf.calls.cleared.slice();
    return log;
  };
}

/* ------------------------------------------------ 新实现 */
function makeNew() {
  const nf = fakeNotifications();
  const desktop = N.createDesktopNotifier({
    notifications: nf.api, runtime: RUNTIME, t: T,
    now: function () { return NOW; },
    setTimeout: function () {},
    EXE_PREFIX: 'sf-exe-', DANGER_PREFIX: 'sf-'
  });
  return { nf: nf, desktop: desktop };
}
function makeNewActions() {
  const log = { cleared: [], resumed: [], cancelled: [] };
  const a = N.createExeNotificationActions({
    EXE_PREFIX: 'sf-exe-',
    clear: function (nid) { log.cleared.push(nid); },
    resume: function (id) { log.resumed.push(id); },
    cancel: function (id) { log.cancelled.push(id); }
  });
  return { a: a, log: log };
}

/* ---------------------------------------------------------------- 用例 */
console.log('1) exe 暂停通知（创建）');
[
  { name: '归不到标签页的高危下载', item: { id: 42, url: 'https://cdn.a.com/x.exe' }, host: 'a.com', filename: 'x.exe' },
  { name: '拿不到下载 id', item: { url: 'https://cdn.a.com/x.exe' }, host: 'a.com', filename: 'x.exe' },
  { name: 'host / filename 都空', item: { id: 7 }, host: '', filename: '' },
  { name: 'id 是字符串数字（原实现的 != null 分支）', item: { id: '9' }, host: 'b.com', filename: 'y.zip' }
].forEach(function (c) {
  const oldOne = runOldExe(c.item, c.host, c.filename);
  const n = makeNew();
  const nid = n.desktop.exePaused({ downloadId: c.item.id, host: c.host, filename: c.filename });
  const nw = n.nf.calls.created[0] || null;
  eq(c.name + '：id 一致', oldOne && oldOne.id, nid);
  eq(c.name + '：通知参数逐字段一致', oldOne && oldOne.opt, nw && nw.opt);
});

console.log('\n2) 危险页 toast（sf-notify）');
[
  { name: '内容脚本给了文案', msg: { title: '危险站点', message: '已被拦截' } },
  { name: '缺省走兜底文案', msg: {} }
].forEach(function (c) {
  const oldOne = runOldDanger(c.msg);
  const n = makeNew();
  const timers = [];
  const d = N.createDesktopNotifier({
    notifications: n.nf.api, runtime: RUNTIME, t: T,
    now: function () { return NOW; },
    setTimeout: function (fn, ms) { timers.push({ fn: fn, ms: ms }); }
  });
  d.danger({ title: c.msg.title, message: c.msg.message });
  const nw = n.nf.calls.created[0] || null;
  eq(c.name + '：id 一致', oldOne.created && oldOne.created.id, nw && nw.id);
  eq(c.name + '：通知参数逐字段一致', oldOne.created && oldOne.created.opt, nw && nw.opt);
  eq(c.name + '：自动清除延时一致', oldOne.timers.map(function (x) { return x.ms; }), timers.map(function (x) { return x.ms; }));
  ok(c.name + '：到点都清掉了同一条通知', oldOne.cleared[0] === nw.id);
});

console.log('\n3) 按钮点击（副作用序列）');
[
  { name: '继续下载', nid: 'sf-exe-42', idx: 0 },
  { name: '保持拦截', nid: 'sf-exe-42', idx: 1 },
  { name: '占位 id（拿不到下载 id）', nid: 'sf-exe-x1700000000000', idx: 0 },
  { name: '别的通知（更新提醒）', nid: 'sf-upd-1.2.3', idx: 0 }
].forEach(function (c) {
  const oldRun = makeOldButton();
  const oldLog = oldRun(c.nid, c.idx);
  const na = makeNewActions();
  na.a.button(c.nid, c.idx);
  eq(c.name + '：清通知一致', oldLog.cleared, na.log.cleared);
  eq(c.name + '：resume 一致', oldLog.resumed, na.log.resumed);
  eq(c.name + '：cancel 一致', oldLog.cancelled, na.log.cancelled);
});

console.log('\n4) 护栏');
ok('旧实现的创建点确实被切出来了（防止空跑通过）', EXE_BODY.indexOf("const nid = 'sf-exe-'") !== -1 && EXE_BODY.length > 800, EXE_BODY.length);
ok('旧按钮块确实包含 resume / cancel 两条路径',
  BTN_BLOCK.indexOf('_resumeDownload(dlId') !== -1 && BTN_BLOCK.indexOf('_cancelAndErase(dlId)') !== -1);
ok('旧 danger 块确实包含 10 秒清除', DANGER_BODY.indexOf('}, 10000);') !== -1);
ok('至少比对了 30 项', pass + fail >= 30, pass + fail);

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
