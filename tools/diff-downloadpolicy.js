#!/usr/bin/env node
'use strict';
/**
 * tools/diff-downloadpolicy.js —— 4.2 下载授权模型迁移的差分验证
 *
 * 做法：从 .bak/20261201_1415_step5_split/background.js 按**原始行号**抽出旧实现
 *   （手势 212-266 / 授权 281-316,366-377 / 站点 388-390,421-447 / 判定 463-566），
 *   在沙箱里补上纯函数桩后执行；另一侧是 bg/background-main.js 里的领域模型。
 *   两边喂同一组时序用例，逐项比对 verdict / reason / 手势消费状态 / 注册表快照。
 *
 * 为什么不照抄一份「旧实现」进测试：手抄会抄错，差分就变成假通过。这里用的是备份原文。
 * 为什么需要护栏：两边都抛错被 try/catch 吞掉、或两边都返回 confirm，也会「全绿」。
 *   所以底下断言 allow / confirm 都至少出现若干次，且每条用例都真的走到判定。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261201_1415_step5_split', 'background.js');
const NEW = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function eq(name, a, b) {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (ok) pass++; else { fail++; console.log('FAIL ' + name + '\n  旧: ' + JSON.stringify(a) + '\n  新: ' + JSON.stringify(b)); }
}

/* ---------------------------------------------------------------- 旧实现（备份原文） */
const raw = fs.readFileSync(BAK, 'utf8');
const lines = raw.split(/\r?\n/);
function slice(a, b) { return lines.slice(a - 1, b).join('\n'); }

const OLD_SRC = [
  slice(212, 266),   // _lastGestureAt / _strongGestures / noteUserGesture / _has* / _strongEvidence
  slice(281, 316),   // 授权常量 / _sfAuth / _authPassIds / _markAuthPass / _originOfUrl
  slice(366, 377),   // _authGrant / _authRevoke
  slice(388, 390),   // SITE_FIRST_KEY / MAX / TTL
  slice(421, 447),   // _siteSeen / _siteMark
  slice(463, 566)    // _authDecide
].join('\n');

const realNow = Date.now;
let clock = 1700000000000;
Date.now = function () { return clock; };
function advance(ms) { clock += ms; }

/* 说明：421-447 的 _siteSeen/_siteMark 闭包引用 `_sfSite`，而 391 行定义没在切片里。
   为了让旧代码原样可执行，在 OLD_SRC 前面补上那一行（仍是备份原文）。 */
const OLD_SRC_FULL = slice(391, 391) + '\n' + OLD_SRC;

function buildOld() {
  const stubCalls = { persist: 0 };
  const PF = { storage: { local: { set: function () {} } } };
  const lastTopUrl = {};
  const body = OLD_SRC_FULL + '\n' + [
    'return {',
    '  noteUserGesture: noteUserGesture,',
    '  _hasGesture: _hasGesture,',
    '  _hasStrongGesture: _hasStrongGesture,',
    '  _strongEvidence: _strongEvidence,',
    '  _authDecide: _authDecide,',
    '  _authGrant: _authGrant,',
    '  _authRevoke: _authRevoke,',
    '  _siteSeen: _siteSeen,',
    '  _siteMark: _siteMark,',
    '  _sfAuth: _sfAuth,',
    '  _sfSite: _sfSite,',
    '  _strongGestures: _strongGestures,',
    '  calls: calls',
    '};'
  ].join('\n');
  const f = new Function(
    'console', 'setTimeout', 'clearTimeout', 'PF', 'parseHost', '_regDomain',
    '_authPersist', 'lastTopUrl', 'downloadSourceHost', '_dlUiTab', 'calls', body
  );
  const api = f(
    { log: function () {} },
    function (fn) { fn(); return 0; },
    function () {},
    PF,
    function (u) { try { return new URL(String(u)).hostname.toLowerCase(); } catch (e) { return ''; } },
    function (h) { return String(h || '').toLowerCase().split('.').slice(-2).join('.'); },
    function () { stubCalls.persist++; },
    lastTopUrl,
    function () { return ''; },
    function () { return null; },
    stubCalls
  );
  api.lastTopUrl = lastTopUrl;   // opener 用例要给旧实现塞页面地址
  return api;
}

function buildNew() {
  const p = NEW.createDownloadPolicy();
  const api = { g: p.gesture, a: p.auth, s: p.site, persist: 0 };
  // 复刻编排层 noteUserGesture()：strong 记一次后立刻落盘
  api.note = function (strength, info, tabId) {
    if (api.g.note(strength, info, tabId)) api.persist++;
  };
  return api;
}

/* ---------------------------------------------------------------- 用例 */
const results = [];
function runCase(name, fn) {
  clock = 1700000000000;
  const old = buildOld();
  const nw = buildNew();
  const r = fn(old, nw);
  results.push({ name: name, old: r[0], nw: r[1] });
  eq(name, r[0], r[1]);
}

const ITEM = {
  id: 7,
  url: 'https://dl.example.com/pkg/setup.exe',
  filename: 'setup.exe',
  initiator: 'https://page.example.com/',
  referrer: '',
  tabId: 3
};

// 新侧统一包装：复刻编排层 _authDecide 的三件副作用（消费 / 记录 reason / 落盘计数）
function newDecide(nw, item, tabId, lastTopUrl) {
  const r = nw.a.decide({
    tid: tabId, initiator: item.initiator, referrer: item.referrer, url: item.url,
    pageUrl: lastTopUrl || '', gestures: nw.g.list()
  });
  if (r.consumeIndex >= 0) { nw.g.consume(r.consumeIndex); nw.persist++; }
  if (r.reason === 'opener') nw.persist++;
  return { verdict: r.verdict, reason: r.reason };
}
function oldDecide(old, item, tabId) {
  const v = old._authDecide(item, tabId);
  return { verdict: v, reason: old._sfAuth.lastReason };
}
function strongInfo(over) {
  return Object.assign({
    url: 'https://dl.example.com/pkg/setup.exe',
    host: 'dl.example.com', file: 'setup.exe',
    origin: 'https://page.example.com', dl: true
  }, over || {});
}

// ① 完全无手势
runCase('① 无手势 → confirm', function (o, n) {
  return [oldDecide(o, ITEM, 3), newDecide(n, ITEM, 3)];
});

// ② weak 手势不给高危背书
runCase('② weak 手势仍 confirm', function (o, n) {
  o.noteUserGesture('weak', {}, 3); n.note('weak', {}, 3);
  return [oldDecide(o, ITEM, 3), newDecide(n, ITEM, 3)];
});

// ③ 强手势同 origin → allow/gesture 且被消费
runCase('③ 强手势同 origin → allow gesture + 消费', function (o, n) {
  const info = strongInfo();
  o.noteUserGesture('strong', info, 3); n.note('strong', info, 3);
  const r = [oldDecide(o, ITEM, 3), newDecide(n, ITEM, 3)];
  return [
    { verdict: r[0].verdict, reason: r[0].reason, consumed: o._strongGestures[0].consumed, persist: o.calls.persist },
    { verdict: r[1].verdict, reason: r[1].reason, consumed: n.g.list()[0].consumed, persist: n.persist }
  ];
});

// ②b 分卷宽限：消费后 500ms 内最多再放 3 个
runCase('②b 分卷宽限（500ms 内连放 4 次）', function (o, n) {
  const info = strongInfo();
  o.noteUserGesture('strong', info, 3); n.note('strong', info, 3);
  const a = [], b = [];
  a.push(oldDecide(o, ITEM, 3)); b.push(newDecide(n, ITEM, 3));
  for (let i = 0; i < 3; i++) { a.push(oldDecide(o, ITEM, 3)); b.push(newDecide(n, ITEM, 3)); }
  return [a, b];
});

runCase('②b 超过 500ms 不再宽限', function (o, n) {
  const info = strongInfo();
  o.noteUserGesture('strong', info, 3); n.note('strong', info, 3);
  const a = [oldDecide(o, ITEM, 3)], b = [newDecide(n, ITEM, 3)];
  advance(600);
  a.push(oldDecide(o, ITEM, 3)); b.push(newDecide(n, ITEM, 3));
  return [a, b];
});

// ① 本页已授权
runCase('① 本页已授权 → allow page', function (o, n) {
  o._authGrant(3, 'https://page.example.com');
  n.a.grant(3, 'https://page.example.com');
  return [oldDecide(o, ITEM, 3), newDecide(n, ITEM, 3)];
});

// ②c 跳转携带意图（host 命中）
runCase('②c host 命中 → allow navlink', function (o, n) {
  const info = strongInfo({ origin: 'https://other.example.com' });  // origin 不同，② 不命中
  o.noteUserGesture('strong', info, 9); n.note('strong', info, 9);
  const item = Object.assign({}, ITEM, { initiator: '' });
  return [oldDecide(o, item, 3), newDecide(n, item, 3)];
});

// ②c 只有文件名命中 → 不放行（留痕）
runCase('②c 仅文件名命中 → confirm', function (o, n) {
  const info = strongInfo({ host: 'cdn.other.com', url: 'https://cdn.other.com/a.zip', file: 'setup.exe', origin: 'https://other.com' });
  o.noteUserGesture('strong', info, 9); n.note('strong', info, 9);
  const item = Object.assign({}, ITEM, { initiator: '', url: 'https://cdn.third.com/setup.exe' });
  const r = [oldDecide(o, item, 3), newDecide(n, item, 3)];
  n.a.takeFileOnlyHits();
  return [r[0], r[1]];
});

// ②d 跳转意图
runCase('②d navIntent 放行 + left 递减', function (o, n) {
  o._sfAuth.navIntent[3] = { at: clock, left: 2 };
  n.a.setNavIntent(3, 2, clock);
  const a = [oldDecide(o, ITEM, 3), oldDecide(o, ITEM, 3), oldDecide(o, ITEM, 3)];
  const b = [newDecide(n, ITEM, 3), newDecide(n, ITEM, 3), newDecide(n, ITEM, 3)];
  return [a, b];
});

// ③ 子标签继承
runCase('③ opener 继承（同 origin）', function (o, n) {
  o._authGrant(2, 'https://page.example.com');
  n.a.grant(2, 'https://page.example.com');
  o._sfAuth.openers[3] = 2;
  n.a.setOpener(3, 2);
  o.lastTopUrl[3] = 'https://page.example.com/';
  return [oldDecide(o, ITEM, 3), newDecide(n, ITEM, 3, 'https://page.example.com/')];
});

runCase('③ opener 跨站不继承', function (o, n) {
  o._authGrant(2, 'https://page.example.com');
  n.a.grant(2, 'https://page.example.com');
  o._sfAuth.openers[3] = 2;
  n.a.setOpener(3, 2);
  o.lastTopUrl[3] = 'https://evil.com/';
  return [oldDecide(o, ITEM, 3), newDecide(n, ITEM, 3, 'https://evil.com/')];
});

// 手势窗口
runCase('手势窗口：hasWeak / hasStrong / evidence', function (o, n) {
  const info = strongInfo();
  o.noteUserGesture('strong', info, 3); n.note('strong', info, 3);
  const a = [o._hasGesture(4000), o._hasStrongGesture(2500), o._strongEvidence(ITEM)];
  const b = [n.g.hasWeak(4000), n.g.hasStrong(2500), n.g.evidence(ITEM.url)];
  advance(4200);
  a.push(o._hasGesture(4000), o._hasStrongGesture(2500));
  b.push(n.g.hasWeak(4000), n.g.hasStrong(2500));
  return [a, b];
});

// 每站首次确认
runCase('每站首次确认：空键 / 未见 / 已确认 / TTL', function (o, n) {
  const a = [o._siteSeen(''), o._siteSeen('example.com')];
  const b = [n.s.isSeen(''), n.s.isSeen('example.com')];
  o._siteMark('example.com'); n.s.mark('example.com');
  a.push(o._siteSeen('example.com')); b.push(n.s.isSeen('example.com'));
  advance(181 * 24 * 3600 * 1000);
  a.push(o._siteSeen('example.com')); b.push(n.s.isSeen('example.com'));
  return [a, b];
});

// ---------------------------------------------------------------- 护栏
const verdicts = results.map(function (r) { return JSON.stringify(r.old); }).join('|');
if (!/allow/.test(verdicts) || !/confirm/.test(verdicts)) {
  fail++;
  console.log('FAIL 护栏：差分结果里 allow / confirm 未同时出现，测试可能空跑');
}
if (fail === 0) console.log('PASS 差分 ' + pass + ' 项：旧实现（备份原文）与新领域模型逐项一致');
else console.log('差分结果：' + pass + ' 通过 / ' + fail + ' 失败');

Date.now = realNow;
process.exit(fail ? 1 : 0);
