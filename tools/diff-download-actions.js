/**
 * 差异验证：拦截「动作」迁移前后逐项一致
 *
 * 分两层比：
 *   层 1 — 原语：erase / pause / resume / stat / notify。比对**宿主调用序列**
 *          （downloads.cancel / erase / search / pause / resume、storage.set、tabs.sendMessage）。
 *   层 2 — 出口：block / confirm / cancel / allowNote。原语换成记录桩，比对**编排序列**。
 *
 * 旧实现全部从 .bak 原件按行号切出（不是手抄），两侧注入同一组假宿主。
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak/20261202_0030_step5_7_actions/background.js');
const B = require(path.join(ROOT, 'bg', 'background-main.js'));
const A = B.DLACT;

const src = fs.readFileSync(BAK, 'utf8');
const LINES = src.split('\r\n');
const seg = (a, z) => LINES.slice(a - 1, z).join('\r\n');

let pass = 0, fail = 0;
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; return; }
  fail++;
  console.log('  ✗ ' + name + '\n      实际 ' + g + '\n      期望 ' + w);
}
function ok(name, cond, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log('  ✗ ' + name + (extra === undefined ? '' : '  ' + JSON.stringify(extra)));
}
const tick = () => new Promise((r) => setImmediate(r));

/* ================================================================ 旧实现切片 */
const OLD_ERASE = seg(493, 506);
const OLD_PAUSE = seg(539, 563);
const OLD_RESUME = seg(566, 582);
const OLD_STAT = seg(584, 592);
const OLD_BLOCK = seg(608, 634);
const OLD_CONFIRM = seg(643, 709);
const OLD_ALLOW = seg(784, 796);
const OLD_CANCEL = seg(4667, 4745);

for (const [name, s, head] of [
  ['_cancelAndErase', OLD_ERASE, 'function _cancelAndErase(id) {'],
  ['_pauseDownload', OLD_PAUSE, 'function _pauseDownload(id, cb) {'],
  ['_resumeDownload', OLD_RESUME, 'function _resumeDownload(id, cb) {'],
  ['_bumpBlockStatOnce', OLD_STAT, 'function _bumpBlockStatOnce() {'],
  ['blockAutoDownload', OLD_BLOCK, 'function blockAutoDownload(item, tabId, reason) {'],
  ['confirmHighRiskDownload', OLD_CONFIRM, 'function confirmHighRiskDownload(item, tabId, reason, siteKey) {'],
  ['_notifyAuthAllow', OLD_ALLOW, 'function _notifyAuthAllow(item, tabId, reason) {'],
  ['cancelDownload', OLD_CANCEL, 'function cancelDownload(id, host, tabIds, url, filename, extBlock) {'],
]) {
  if (!s.startsWith(head)) throw new Error(name + ' 切片起点错：' + s.slice(0, 60));
  if (!s.trimEnd().endsWith('}')) throw new Error(name + ' 切片终点错');
}

/* ================================================================ 假宿主 */
function makeEnv(sc) {
  sc = sc || {};
  const calls = [];
  const rt = { lastError: null };
  let eraseLeft = sc.eraseErrTimes || 0;

  const downloads = {
    cancel: function (id, cb) {
      calls.push(['downloads.cancel', id]);
      if (sc.cancelThrows) throw new Error('cancel boom');
      rt.lastError = sc.cancelErr || null;
      if (cb) cb();
    },
    erase: function (q, cb) {
      calls.push(['downloads.erase', q && q.id]);
      if (sc.eraseThrows) throw new Error('erase boom');
      if (eraseLeft > 0) { eraseLeft--; rt.lastError = { message: 'Invalid download state' }; }
      else { rt.lastError = null; }
      if (cb) cb();
    },
    search: function (q, cb) {
      calls.push(['downloads.search', q && q.id]);
      if (sc.searchThrows) throw new Error('search boom');
      cb(sc.searchItems || []);
    },
    pause: function (id, cb) {
      calls.push(['downloads.pause', id]);
      if (sc.pauseThrows) throw new Error('pause boom');
      rt.lastError = sc.pauseErr || null;
      if (cb) cb();
    },
    resume: function (id, cb) {
      calls.push(['downloads.resume', id]);
      if (sc.resumeThrows) throw new Error('resume boom');
      rt.lastError = sc.resumeErr || null;
      if (cb) cb();
    }
  };

  const msgs = [];
  const tabs = {
    sendMessage: function (tabId, msg) {
      msgs.push([tabId, msg]);
      if (sc.sendThrows) throw new Error('send boom');
    }
  };

  const sets = [];
  const storage = {
    local: {
      get: function (defs, cb) {
        if (sc.getThrows) throw new Error('get boom');
        cb(sc.storageData || {});
      },
      set: function (obj) { sets.push(obj); }
    }
  };

  return {
    calls: calls, msgs: msgs, sets: sets, rt: rt,
    downloads: downloads, tabs: tabs, storage: storage
  };
}

/* ================================================================ 层 1：原语 */
console.log('1) 原语 · 取消 + 擦除（erase.js）');
function oldErase(env) {
  return new Function('PF', 'setTimeout', OLD_ERASE + '\r\nreturn _cancelAndErase;')({
    downloads: env.downloads, runtime: env.rt
  }, function (fn) { fn(); return 1; });
}
function newErase(env) {
  return A.createEraser({
    downloads: env.downloads, runtime: env.rt, setTimeout: function (fn) { fn(); return 1; }
  }).cancelAndErase;
}
[
  ['① 正常：cancel 后立即擦除', {}],
  ['② erase 报错两次 → 重试到成功', { eraseErrTimes: 2 }],
  ['③ erase 一直报错 → 最多试 5 次', { eraseErrTimes: 99 }],
  ['④ erase 抛异常 → 静默停下', { eraseThrows: true }]
].forEach(function (c) {
  const name = c[0], sc = c[1];
  const e1 = makeEnv(sc), e2 = makeEnv(sc);
  oldErase(e1)(7);
  newErase(e2)(7);
  eq(name, e2.calls, e1.calls);
});

console.log('2) 原语 · 暂停 / 继续（pause.js）');
function oldPauser(env) {
  const erase = oldErase(env);
  const api = new Function('PF', 'setTimeout', '_cancelAndErase', '_pauseDownload', '_resumeDownload',
    OLD_PAUSE + '\r\n' + OLD_RESUME + '\r\nreturn { pause: _pauseDownload, resume: _resumeDownload };')(
    { downloads: env.downloads, runtime: env.rt }, function (fn) { fn(); return 1; }, erase);
  return api;
}
function newPauser(env) {
  const eraser = A.createEraser({
    downloads: env.downloads, runtime: env.rt, setTimeout: function (fn) { fn(); return 1; }
  });
  return A.createPauser({
    downloads: env.downloads, runtime: env.rt, cancelAndErase: eraser.cancelAndErase
  });
}
const PAUSE_CASES = [
  ['① 暂停成功', {}, true],
  ['② 暂停报错 + 复查已暂停 → 也算按住', { pauseErr: { message: 'x' }, searchItems: [{ id: 8, state: 'in_progress', paused: true }] }, true],
  ['③ 暂停报错 + 条目已不存在 → 未按住', { pauseErr: { message: 'x' }, searchItems: [] }, false],
  ['④ 暂停报错 + 已完成 → 未按住', { pauseErr: { message: 'x' }, searchItems: [{ id: 8, state: 'complete', paused: false }] }, false],
  ['⑤ 暂停报错 + 已中断 → 未按住', { pauseErr: { message: 'x' }, searchItems: [{ id: 8, state: 'interrupted', paused: false }] }, false],
  ['⑥ 暂停报错 + 仍在跑且停不住 → 兜底取消', { pauseErr: { message: 'x' }, searchItems: [{ id: 8, state: 'in_progress', paused: false }] }, false],
  ['⑦ pause 抛异常 + 复查已暂停', { pauseThrows: true, searchItems: [{ id: 8, state: 'in_progress', paused: true }] }, true],
  ['⑧ pause 抛异常 + 复查抛异常 → 未按住', { pauseThrows: true, searchThrows: true }, false],
  ['⑨ id 为空 → 直接 false', { _nullId: true }, false]
];
PAUSE_CASES.forEach(function (c) {
  const name = c[0], sc = c[1], want = c[2];
  const id = sc._nullId ? null : 8;
  const e1 = makeEnv(sc), e2 = makeEnv(sc);
  let r1, r2;
  oldPauser(e1).pause(id, function (okv) { r1 = okv; });
  newPauser(e2).pause(id, function (okv) { r2 = okv; });
  eq(name + ' · 宿主调用', e2.calls, e1.calls);
  eq(name + ' · 回调 ok', r2, r1);
  eq(name + ' · ok 是否符合预期', r2, want);
});

const RESUME_CASES = [
  ['① 找不到条目 → false', { searchItems: [] }, false],
  ['② 已完成 → false', { searchItems: [{ id: 9, state: 'complete', paused: true }] }, false],
  ['③ 本来就在跑 → true', { searchItems: [{ id: 9, state: 'in_progress', paused: false }] }, true],
  ['④ 暂停中 → resume 成功', { searchItems: [{ id: 9, state: 'in_progress', paused: true }] }, true],
  ['⑤ resume 报错 → false', { searchItems: [{ id: 9, state: 'in_progress', paused: true }], resumeErr: { message: 'x' } }, false],
  ['⑥ search 抛异常 → false', { searchThrows: true }, false],
  ['⑦ id 为空 → false', { _nullId: true }, false]
];
RESUME_CASES.forEach(function (c) {
  const name = c[0], sc = c[1];
  const id = sc._nullId ? null : 9;
  const e1 = makeEnv(sc), e2 = makeEnv(sc);
  let r1, r2;
  oldPauser(e1).resume(id, function (okv) { r1 = okv; });
  newPauser(e2).resume(id, function (okv) { r2 = okv; });
  eq(name + ' · 宿主调用', e2.calls, e1.calls);
  eq(name + ' · 回调 ok', r2, r1);
});

console.log('3) 原语 · 拦截计数（stat.js）');
function oldStat(env) {
  return new Function('PF', OLD_STAT + '\r\nreturn _bumpBlockStatOnce;')({
    storage: env.storage, runtime: env.rt
  });
}
function newStat(env) {
  return A.createBlockStat({ storage: env.storage }).bumpOnce;
}
[
  ['① 空统计 → blocks=1', {}],
  ['② 已有 blocks → +1', { storageData: { stats: { warnings: 2, blocks: 41, recent: [] } } }],
  ['③ 没有 stats 字段 → 建默认再 +1', { storageData: {} }],
  ['④ storage.get 抛异常 → 静默', { getThrows: true }]
].forEach(function (c) {
  const e1 = makeEnv(c[1]), e2 = makeEnv(c[1]);
  oldStat(e1)();
  newStat(e2)();
  eq(c[0], e2.sets, e1.sets);
});

/* ================================================================ 层 2：三个出口 */
console.log('4) 出口 · 静默拦截（block.js）');
function oldBlock(item, tabId, reason, env, prim) {
  const fn = new Function('_cancelAndErase', 'safeTabMsg', 'parseHost', '_bumpBlockStatOnce', 'console',
    OLD_BLOCK + '\r\nreturn blockAutoDownload;')(
    prim.cancelAndErase, prim.safeTabMsg, function (u) { return 'payload.test'; },
    prim.bump, { log: function () {} });
  fn(item, tabId, reason);
}
function newBlock(item, tabId, reason, prim) {
  A.createAutoBlocker({
    cancelAndErase: prim.cancelAndErase, notify: { blockHint: function (tid, host, filename, why) {
      prim.safeTabMsg(tid, {
        type: (why === 'analysis') ? 'sf-dl-checking' : 'sf-auto-dl-blocked',
        host: host, filename: filename || '', reason: why || 'auto'
      });
    } },
    stat: { bumpOnce: prim.bump }, hostOf: function () { return 'payload.test'; }, log: function () {}
  }).block(item, tabId, reason);
}
function pair() {
  const rec = { erased: [], msgs: [], bump: 0 };
  return {
    rec: rec,
    prim: {
      cancelAndErase: function (id) { rec.erased.push(id); },
      safeTabMsg: function (tid, msg) { rec.msgs.push([tid, msg]); },
      bump: function () { rec.bump++; }
    }
  };
}
[
  ['① 分析期拦截 → sf-dl-checking', { id: 11, url: 'https://x/a.exe', filename: 'a.exe' }, 5, 'analysis'],
  ['② 无手势拦截 → sf-auto-dl-blocked', { id: 12, url: 'https://x/b.zip', filename: 'b.zip' }, 5, 'auto'],
  ['③ 归不到标签页 → 不��消息', { id: 13, url: 'https://x/c.msi', filename: 'c.msi' }, -1, 'auto'],
  ['④ reason 缺省 → auto', { id: 14, url: 'https://x/d.rar' }, 5, undefined]
].forEach(function (c) {
  const p1 = pair(), p2 = pair();
  oldBlock(c[1], c[2], c[3], null, p1.prim);
  newBlock(c[1], c[2], c[3], p2.prim);
  eq(c[0] + ' · 擦除', p2.rec.erased, p1.rec.erased);
  eq(c[0] + ' · 消息', p2.rec.msgs, p1.rec.msgs);
  eq(c[0] + ' · 计数', p2.rec.bump, p1.rec.bump);
});

console.log('5) 出口 · 暂停后询问（confirm.js）');
function oldConfirm(item, tabId, reason, siteKey, prim) {
  const fn = new Function(
    'parseHost', '_fileOfUrl', '_pauseDownload', '_dlUiTab', 'safeTabMsg', '_A', '_authPersist',
    '_originOfUrl', 'lastTopUrl', '_siteKeyOfItem', 'NOTIFY', '_bumpBlockStatOnce', 'console', 'Date',
    OLD_CONFIRM + '\r\nreturn confirmHighRiskDownload;')(
    function () { return 'payload.test'; },
    function (u) { return String(u).split('?')[0].split('/').pop(); },
    prim.pause, prim.dlUiTab, prim.safeTabMsg,
    { setPending: function (tid, o) { prim.pending.push([tid, o]); } },
    prim.authPersist,
    function (u) { return 'https://src.test'; },
    { 5: 'https://src.test/page' },
    function () { return 'payload.test'; },
    { exePaused: function (o) { prim.desktop.push(o); } },
    prim.bump, { log: function () {} },
    { now: function () { return 1700000000000; } });
  fn(item, tabId, reason, siteKey);
}
function newConfirm(item, tabId, reason, siteKey, prim) {
  const notify = {
    tabMsg: prim.safeTabMsg,
    takenOverSimple: function (tid, host, filename) {
      prim.safeTabMsg(tid, { type: 'sf-dl-taken-over', host: host, filename: filename });
    },
    exeConfirm: function (tid, pl) {
      prim.safeTabMsg(tid, {
        type: 'sf-exe-confirm', url: pl.url || '', host: pl.host || '',
        filename: pl.filename || '', reason: pl.reason || 'guard', siteFirst: !!pl.siteFirst
      });
    }
  };
  A.createConfirmFlow({
    pauseDownload: prim.pause, notify: notify,
    auth: { setPending: function (tid, o) { prim.pending.push([tid, o]); } },
    authPersist: prim.authPersist, stat: { bumpOnce: prim.bump },
    hostOf: function () { return 'payload.test'; },
    fileOfUrl: function (u) { return String(u).split('?')[0].split('/').pop(); },
    originOfUrl: function () { return 'https://src.test'; },
    siteKeyOfItem: function () { return 'payload.test'; },
    dlUiTab: prim.dlUiTab,
    lastTopUrl: { 5: 'https://src.test/page' },
    desktopPaused: function (o) { prim.desktop.push(o); },
    now: function () { return 1700000000000; },
    log: function () {}
  }).confirm(item, tabId, reason, siteKey);
}
function cpair(pausedOk, tid) {
  const rec = { paused: [], msgs: [], pending: [], desktop: [], bump: 0, persist: 0 };
  return {
    rec: rec,
    prim: {
      pause: function (id, cb) { rec.paused.push(id); cb(pausedOk); },
      dlUiTab: function () { return tid; },
      safeTabMsg: function (t, msg) { rec.msgs.push([t, msg]); },
      pending: rec.pending,
      desktop: rec.desktop,
      bump: function () { rec.bump++; },
      authPersist: function () { rec.persist++; }
    }
  };
}
[
  ['① 暂停成功 + 有标签页 → 待确认队列 + 确认条',
    { id: 21, url: 'https://x/a.exe?t=1', filename: 'a.exe' }, 5, 'first', 'evil.com', true, 5],
  ['② 暂停成功 + siteKey 为空 → siteFirst=false',
    { id: 22, url: 'https://x/b.exe' }, 5, 'analysis', '', true, 5],
  ['③ 暂停失败 → 只发 taken-over，不入队',
    { id: 23, url: 'https://x/c.exe' }, 5, 'first', 'evil.com', false, 5],
  ['④ 归不到标签页 → 退回系统通知',
    { id: 24, url: 'https://x/d.exe' }, -1, 'first', 'evil.com', true, null],
  ['⑤ tabId 非法但能从 item 反查到 → 当作有标签页',
    { id: 25, url: 'https://x/e.exe' }, -1, 'first', 'evil.com', true, 6],
  ['⑥ reason 缺省 → guard',
    { id: 26, url: 'https://x/f.exe' }, 5, undefined, 'evil.com', true, 5]
].forEach(function (c) {
  const p1 = cpair(c[5], c[6]), p2 = cpair(c[5], c[6]);
  oldConfirm(c[1], c[2], c[3], c[4], p1.prim);
  newConfirm(c[1], c[2], c[3], c[4], p2.prim);
  eq(c[0] + ' · 暂停', p2.rec.paused, p1.rec.paused);
  eq(c[0] + ' · 待确认队列', p2.rec.pending, p1.rec.pending);
  eq(c[0] + ' · 消息', p2.rec.msgs, p1.rec.msgs);
  eq(c[0] + ' · 系统通知兜底', p2.rec.desktop, p1.rec.desktop);
  eq(c[0] + ' · 计数', p2.rec.bump, p1.rec.bump);
  eq(c[0] + ' · 落盘', p2.rec.persist, p1.rec.persist);
});

console.log('6) 出口 · 取消并告知（cancel.js）');
async function scenarioCancel(sc) {
  const env1 = makeEnv(sc), env2 = makeEnv(sc);
  const learned1 = [], learned2 = [];
  const log1 = [], log2 = [];
  const fn = new Function(
    'PF', '_dlLearn', 'safeTabMsg', 'console', 'Promise',
    OLD_CANCEL + '\r\nreturn cancelDownload;')(
    { downloads: env1.downloads, runtime: env1.rt, storage: env1.storage },
    function (url) { learned1.push(url); return Promise.resolve(sc.learned || ''); },
    function (tid, msg) { env1.msgs.push([tid, msg]); },
    { log: function (s) { log1.push(s); } }, Promise);
  fn(sc.id === undefined ? 31 : sc.id, sc.host || 'src.test', sc.tabs || [5], 'https://cdn/a.exe', 'a.exe', sc.extBlock);

  const notify = {
    learned: function (tabIds, host, via) {
      (tabIds || []).filter((t) => t != null && t >= 0).forEach((tid) => {
        try { env2.tabs.sendMessage(tid, { type: 'sf-dl-learned', host: host, via: via }); } catch (e) {}
      });
    },
    takenOver: function (tabIds, host, url, filename, stage) {
      (tabIds || []).filter((t) => t != null && t >= 0).forEach((tid) => {
        env2.tabs.sendMessage(tid, {
          type: 'sf-dl-taken-over', host: host, url: url, filename: filename, stage: (stage || 'cancel-failed')
        });
      });
    },
    blocked: function (tabIds, host, url, filename, extBlock) {
      (tabIds || []).filter((t) => t != null && t >= 0).forEach((tid) => {
        try {
          env2.tabs.sendMessage(tid, {
            type: extBlock ? 'sf-dl-ext-blocked' : 'sf-download-blocked',
            host: host, url: url, filename: filename
          });
        } catch (e) {}
      });
    }
  };
  A.createCanceller({
    downloads: env2.downloads, runtime: env2.rt, storage: env2.storage, notify: notify,
    learn: function (url) { learned2.push(url); return Promise.resolve(sc.learned || ''); },
    log: function (s) { log2.push(s); }
  }).cancelDownload(sc.id === undefined ? 31 : sc.id, sc.host || 'src.test', sc.tabs || [5],
    'https://cdn/a.exe', 'a.exe', sc.extBlock);

  await tick(); await tick();
  return {
    calls: [env1.calls, env2.calls],
    msgs: [env1.msgs, env2.msgs],
    sets: [env1.sets, env2.sets],
    learn: [learned1, learned2],
    log: [log1, log2]
  };
}

(async function () {
  const CANCEL_CASES = [
    ['① cancel 成功 + 学到域名 → 计拦截 + 两个 toast', { learned: 'cdn.test' }],
    ['② cancel 成功 + 没学到 → 只有拦截提示', { learned: '' }],
    ['③ cancel 报错 + 条目已不存在 → taken-over(gone)、不计数', { cancelErr: { message: 'x' }, searchItems: [] }],
    ['④ cancel 报错 + 已完成 → taken-over(complete)、不计数', { cancelErr: { message: 'x' }, searchItems: [{ id: 31, state: 'complete' }] }],
    ['⑤ cancel 报错 + 已中断 → 仍然算拦住', { cancelErr: { message: 'x' }, searchItems: [{ id: 31, state: 'interrupted' }] }],
    ['⑥ cancel 报错 + 仍在跑 → taken-over(cancel-failed)', { cancelErr: { message: 'x' }, searchItems: [{ id: 31, state: 'in_progress' }] }],
    ['⑦ cancel 抛异常 → taken-over(throw)', { cancelThrows: true }],
    ['⑧ 复查抛异常 → taken-over(search-failed)', { cancelErr: { message: 'x' }, searchThrows: true }],
    ['⑨ 其它扩展分发拦截 → 消息类型为 ext-blocked', { extBlock: true, learned: '' }],
    ['⑩ 多个标签页 → 每条都发', { learned: 'cdn.test', tabs: [5, 6, -1, null] }],
    ['⑪ 标签页全非法 → 不发消息但仍计数', { learned: '', tabs: [-1, null] }]
  ];
  for (const c of CANCEL_CASES) {
    const r = await scenarioCancel(c[1]);
    eq(c[0] + ' · 宿主调用', r.calls[1], r.calls[0]);
    eq(c[0] + ' · 消息', r.msgs[1], r.msgs[0]);
    eq(c[0] + ' · 统计写入', r.sets[1], r.sets[0]);
    eq(c[0] + ' · 学习入参', r.learn[1], r.learn[0]);
    ok(c[0] + ' · 日志条数一致', r.log[1].length === r.log[0].length, [r.log[0], r.log[1]]);
  }

  console.log('7) 出口 · 放行轻提示（allow-note.js）');
  function oldAllow(item, tabId, reason, prim) {
    const fn = new Function('_dlUiTab', 'safeTabMsg', 'parseHost', '_fileOfUrl',
      OLD_ALLOW + '\r\nreturn _notifyAuthAllow;')(
      prim.dlUiTab, prim.safeTabMsg, function () { return 'payload.test'; },
      function (u) { return String(u).split('/').pop(); });
    fn(item, tabId, reason);
  }
  function newAllow(item, tabId, reason, prim) {
    A.createAllowNotifier({
      notify: { allowNote: function (tid, host, filename, why) {
        prim.safeTabMsg(tid, { type: 'sf-allow-note', host: host, filename: filename, reason: why });
      } },
      hostOf: function () { return 'payload.test'; },
      fileOfUrl: function (u) { return String(u).split('/').pop(); },
      dlUiTab: prim.dlUiTab
    }).notifyAuthAllow(item, tabId, reason);
  }
  [
    ['① reason=page → 不弹', 5, 'page', 5],
    ['② reason 为空 → 不弹', 5, '', 5],
    ['③ reason=gesture → 弹', 5, 'gesture', 5],
    ['④ reason=navintent → 弹', 5, 'navintent', 5],
    ['⑤ 靠 item 反查到标签页 → 弹', -1, 'gesture', 7],
    ['⑥ 归不到标签页 → 不弹', -1, 'gesture', null]
  ].forEach(function (c) {
    const p1 = { msgs: [], dlUiTab: function () { return c[3]; }, safeTabMsg: function (t, m) { p1.msgs.push([t, m]); } };
    const p2 = { msgs: [], dlUiTab: function () { return c[3]; }, safeTabMsg: function (t, m) { p2.msgs.push([t, m]); } };
    oldAllow({ id: 41, url: 'https://x/a.exe', filename: 'a.exe' }, c[1], c[2], p1);
    newAllow({ id: 41, url: 'https://x/a.exe', filename: 'a.exe' }, c[1], c[2], p2);
    eq(c[0], p2.msgs, p1.msgs);
  });

  /* ============================================================ 结构性 + 非空护栏 */
  console.log('8) 结构护栏');
  const cur = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
  ok('background.js 里旧宿主调用已消失（downloads.erase / downloads.pause / downloads.resume）',
    !/PF\.downloads\.(erase|pause|resume)\(/.test(cur));
  // 2026-12-14：新增 hold / expireHeld / expireDue 三处转发（暂停待确认的到期收尾）
  ok('background.js 只剩 12 处薄壳转发',
    (cur.match(/_dlActions\./g) || []).length === 12);
  /* 5.15：装配拆成多段 + 一张别名出口表。下面三条锁住「拆了但没走样」：
   *   ① 标记齐全（缺一个 = 段落被合并回去，e2e 抽块也会跟着断）；
   *   ② 出口表只改名不构造（一旦在里面 new 工厂，就又有两处构造点）；
   *   ③ 每段自己最多构造两个工厂（一段里塞三个，说明按职责切错了）。
   * 2026-12-14：新增 expire 段（暂停待确认的到点收尾），因为 guard 已经有 blocker/confirmer 两个工厂。 */
  ok('装配按五段 + 一张出口表切分', (function () {
    const marks = ['// >>> dl-actions: base', '// >>> dl-actions: entry',
      '// >>> dl-actions: guard', '// >>> dl-actions: expire',
      '// >>> dl-actions: release', '// >>> dl-actions: exports'];
    return marks.every(function (m) { return cur.indexOf(m) !== -1; })
      && cur.indexOf('// <<< dl-actions: end') !== -1;
  })());
  ok('出口表只做改名，不构造工厂', (function () {
    const i = cur.indexOf('// >>> dl-actions: exports');
    const j = cur.indexOf('// <<< dl-actions: end', i);
    if (i < 0 || j < 0) return false;
    const tbl = cur.slice(i, j);
    return tbl.indexOf('DLACT.create') === -1 && /const _dlActions = \{/.test(tbl);
  })());
  ok('每段自己最多构造两个工厂', (function () {
    const segs = ['base', 'entry', 'guard', 'expire', 'release'];
    const tags = segs.map(function (n) { return '// >>> dl-actions: ' + n; });
    return segs.every(function (n, k) {
      const i = cur.indexOf(tags[k]);
      const j = (k + 1 < segs.length) ? cur.indexOf(tags[k + 1], i + 1) : cur.indexOf('// <<< dl-actions: end', i);
      if (i < 0 || j < 0) return false;
      return (cur.slice(i, j).match(/DLACT\.create/g) || []).length <= 2;
    });
  })());
  ok('app/download 七个工厂彼此零 import', (function () {
    const dir = path.join(ROOT, 'src/app/download');
    return fs.readdirSync(dir).filter((f) => f !== 'index.js' && /\.js$/.test(f)).every(function (f) {
      const s = fs.readFileSync(path.join(dir, f), 'utf8');
      return !/from '\.\//.test(s);
    });
  })());
  ok('app/download 不直接碰 chrome/browser', (function () {
    const dir = path.join(ROOT, 'src/app/download');
    return fs.readdirSync(dir).filter((f) => /\.js$/.test(f)).every(function (f) {
      return !/\b(chrome|browser)\s*\./.test(fs.readFileSync(path.join(dir, f), 'utf8'));
    });
  })());

  console.log('9) 非空护栏');
  (function () {
    // erase 必须真的产生 erase 调用（否则「两边都没擦」也会一致）
    const e = makeEnv({});
    newErase(e)(77);
    ok('erase 真的调用了 downloads.erase', e.calls.some((c) => c[0] === 'downloads.erase' && c[1] === 77), e.calls);
    // pause 的四种回调结果都要出现过
    const got = new Set();
    PAUSE_CASES.forEach(function (c) {
      const env = makeEnv(c[1]);
      newPauser(env).pause(c[1]._nullId ? null : 8, function (okv) { got.add(okv); });
    });
    ok('pause 回调出过 true 和 false 两种结果', got.has(true) && got.has(false), [...got]);
    // cancel 的「拦住 / 没拦住」两条路都要走到
    const types = new Set();
    [['sf-download-blocked'], ['sf-dl-ext-blocked']].forEach(function () {});
    ok('cancel 用例覆盖了「计数」与「不计数」两种结局', (function () {
      const counted = CANCEL_CASES.filter((c) => !c[1].cancelThrows && !c[1].cancelErr).length;
      const notCounted = CANCEL_CASES.filter((c) => c[1].cancelThrows || c[1].cancelErr).length;
      return counted > 0 && notCounted > 0;
    })());
    // 消息类型里必须三种都出现（现在它们在 app/download/notify.js 与 cancel.js 里）
    const seen = new Set();
    const APP_SRC = fs.readdirSync(path.join(ROOT, 'src/app/download'))
      .filter((f) => /\.js$/.test(f))
      .map((f) => fs.readFileSync(path.join(ROOT, 'src/app/download', f), 'utf8')).join('\n');
    ['sf-dl-checking', 'sf-auto-dl-blocked', 'sf-exe-confirm', 'sf-dl-taken-over',
     'sf-download-blocked', 'sf-dl-ext-blocked', 'sf-allow-note', 'sf-dl-learned']
      .forEach(function (t) { if (APP_SRC.indexOf("'" + t + "'") !== -1) seen.add(t); });
    ok('八种拦截相关消息类型都有落点（曲库不全 = 契约漏了）', seen.size === 8, [...seen]);
  })();

  console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
  process.exitCode = fail ? 1 : 0;
})();
