#!/usr/bin/env node
'use strict';
/**
 * tools/diff-analysis-gate.js —— 4.2 补齐 / 5.4：闸门状态机迁移前后逐项一致
 *
 * 旧实现从 .bak/20261201_1456_step5_4_download_tabs/background.js 按**原始行号**
 * 抽取（不是手抄）：
 *   440-445    _anyAnalyzingTab
 *   5213-5335  闸门 7 函数（_analyzingTabBySource … armAnalysis）
 * 新实现来自 bg/background-main.js 的 createAnalysisGate（经 src/entries/background.js 导出）。
 *
 * 两侧注入**同一组**状态对象、副作用桩、可控定时器，跑同一串状态序列，
 * 每一步比对：状态快照 + 副作用调用序列。任何一处分叉立即判失败。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak/20261201_1456_step5_4_download_tabs/background.js');
const NEW = require(path.join(ROOT, 'bg/background-main.js'));

let pass = 0, fail = 0;
function eq(label, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) { pass++; return; }
  fail++;
  console.log('  ✗ ' + label + '\n      got  ' + a + '\n      want ' + b);
}

// ---- 从备份原文抽旧函数（保留原样，仅包一层 Function 注入依赖）----
const bakLines = fs.readFileSync(BAK, 'utf8').split(/\r?\n/);
function slice(a, b) { return bakLines.slice(a - 1, b).join('\n'); }
const OLD_SRC = slice(440, 445) + '\n' + slice(5213, 5335);

function makeOld() {
  const state = { analysisState: {}, heldDownloads: {}, reissuedUrls: new Set(), analysisTimers: {} };
  const lastTopUrl = { 1: 'https://evil.com/page', 2: 'https://cdn.example.org/land', 3: 'https://evil.com/drop' };
  const log = [];
  const effects = makeEffects(log);
  const timer = makeTimer();
  const api = new Function(
    'analysisState', 'heldDownloads', 'reissuedUrls', 'analysisTimers', 'lastTopUrl',
    'parseHost', 'safeTabMsg', '_dlLearn', '_cancelAndErase', '_resumeDownload', '_pauseDownload',
    'PF', 'setTimeout', 'clearTimeout', 'ANALYSIS_TIMEOUT_MS', 'URL', 'console',
    OLD_SRC + '\nreturn {\n' +
    '  anyAnalyzingTab: _anyAnalyzingTab,\n' +
    '  analyzingTabBySource: _analyzingTabBySource,\n' +
    '  hold: holdDownload, flush: flushHeld, drop: dropHeld,\n' +
    '  keepPaused: keepHeldPaused, resolve: resolveAnalysis, arm: armAnalysis\n' +
    '};'
  )(
    state.analysisState, state.heldDownloads, state.reissuedUrls, state.analysisTimers, lastTopUrl,
    parseHost, effects.safeTabMsg, effects.dlLearn, effects.cancelAndErase,
    effects.resumeDownload, effects.pauseDownload,
    { downloads: { download: effects.download } },
    timer.set, timer.clear, 11000, URL, { log: function () {} }
  );
  return { api: api, state: state, lastTopUrl: lastTopUrl, log: log, timer: timer };
}

function makeNew() {
  const state = { analysisState: {}, heldDownloads: {}, reissuedUrls: new Set(), analysisTimers: {} };
  const lastTopUrl = { 1: 'https://evil.com/page', 2: 'https://cdn.example.org/land', 3: 'https://evil.com/drop' };
  const log = [];
  const effects = makeEffects(log);
  const timer = makeTimer();
  const api = NEW.createAnalysisGate({
    state: state, lastTopUrl: lastTopUrl, parseHost: parseHost,
    safeTabMsg: effects.safeTabMsg, dlLearn: effects.dlLearn,
    cancelAndErase: effects.cancelAndErase, resumeDownload: effects.resumeDownload,
    pauseDownload: effects.pauseDownload, download: effects.download,
    setTimeout: timer.set, clearTimeout: timer.clear, timeoutMs: 11000
  });
  return { api: api, state: state, lastTopUrl: lastTopUrl, log: log, timer: timer };
}

function parseHost(u) { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } }

function makeTimer() {
  let seq = 0;
  const timers = {};
  return {
    set: function (fn, ms) { const id = ++seq; timers[id] = { fn: fn, ms: ms }; return id; },
    clear: function (id) { delete timers[id]; },
    fireAll: function () {
      Object.keys(timers).forEach(function (id) { const t = timers[id]; delete timers[id]; t.fn(); });
    },
    pending: function () { return Object.keys(timers).length; }
  };
}

function makeEffects(log) {
  return {
    safeTabMsg: function (tabId, msg) {
      log.push(['msg', tabId, msg.type, msg.count === undefined ? null : msg.count, msg.host || null]);
    },
    dlLearn: function (url, info) { log.push(['learn', url, info && info.filename || null, info && info.from || null]); },
    pauseDownload: function (id) { log.push(['pause', id]); },
    resumeDownload: function (id, cb) { log.push(['resume', id]); if (cb) cb(true); },
    cancelAndErase: function (id) { log.push(['cancel', id]); },
    download: function (o) { log.push(['download', o.url, o.filename, o.saveAs]); }
  };
}

function snap(h) {
  return {
    analysisState: Object.assign({}, h.state.analysisState),
    heldDownloads: JSON.parse(JSON.stringify(h.state.heldDownloads)),
    reissuedUrls: Array.from(h.state.reissuedUrls).sort(),
    timerKeys: Object.keys(h.state.analysisTimers).sort(),
    timerPending: h.timer.pending(),
    log: h.log
  };
}

const OLD = makeOld(), NEW_H = makeNew();
function step(label, fn) {
  fn(OLD); fn(NEW_H);
  eq(label, snap(NEW_H), snap(OLD));
}

const ITEM1 = { id: 101, url: 'https://evil.com/payload.exe', filename: 'payload.exe' };
const ITEM2 = { id: 102, url: 'https://cdn.example.org/a.zip', filename: 'a.zip' };

try {
  step('arm 起闸', function (h) { h.api.arm(1); });
  step('hold 挂起（暂停同一条）', function (h) { h.api.hold(1, ITEM1); });
  step('anyAnalyzingTab 命中', function (h) { h.log.push(['any', h.api.anyAnalyzingTab()]); });
  step('analyzingTabBySource 按 initiator 反查', function (h) {
    h.log.push(['src', h.api.analyzingTabBySource({ initiator: 'https://evil.com/page' })]);
  });
  step('analyzingTabBySource 无来源返回 null', function (h) {
    h.log.push(['src', h.api.analyzingTabBySource({})]);
  });
  step('超时兜底 → keepHeldPaused', function (h) { h.timer.fireAll(); });
  step('arm+hold 第二标签', function (h) { h.api.arm(2); h.api.hold(2, ITEM2); });
  step('resolve safe → resume 同一条', function (h) { h.api.resolve(2, 'safe'); });
  step('arm+hold 第三标签', function (h) { h.api.arm(3); h.api.hold(3, ITEM1); });
  step('resolve danger → 入库+弹窗+取消', function (h) { h.api.resolve(3, 'danger'); });
  step('flush 普通链接 → 静默重下+reissued', function (h) {
    h.state.heldDownloads[4] = [{ id: 104, url: 'https://cdn.example.org/b.zip', filename: 'b.zip' }];
    h.api.flush(4);
  });
  step('flush blob → 提示手动', function (h) {
    h.state.heldDownloads[5] = [{ id: 105, url: 'blob:https://x/y', filename: '' }];
    h.api.flush(5);
  });
  step('drop 放弃挂起', function (h) {
    h.state.heldDownloads[6] = [{ id: 106, url: 'https://x/c.exe', filename: 'c.exe' }];
    h.log.push(['drop', h.api.drop(6, 'safe')]);
  });
  step('同标签重复 arm → 旧 timer 被清', function (h) { h.api.arm(2); });
  step('空 held 的 resolve danger', function (h) { h.api.resolve(9, 'danger'); });
  eq('护栏：至少有 15 次逐步比对', pass >= 15, true);
} catch (e) {
  fail++;
  console.error('运行异常：' + (e && e.stack || e));
}

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
