/**
 * 端到端：拦截动作的「真实装配」对跑新旧两侧
 *
 * 为什么要这个（diff-download-actions.js 不够）：
 *   那份差分里，出口层（block / confirm / cancel）用的是**我手写的 notify 替身** ——
 *   如果 notify.js 里的消息形状写错了，两边都会错成一样，测不出来。
 *
 * 这里两边都用真实代码：
 *   旧侧：从 .bak 抽 9 个函数，拼在一个作用域里执行。
 *   新侧：从**当前 background.js 抽出真实的装配段**（5.15 起是 base / entry / guard / release
 *        四段 + 一张别名出口表，按 `// >>> dl-actions:` 标记整段抽取），注入同一个假 PF 后执行
 *        —— 连装配参数都一起验。
 * 比对最终落到 chrome 的所有可观察调用：tabs.sendMessage / downloads.* / storage.set。
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak/20261202_0030_step5_7_actions/background.js');
const CUR = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
const B = require(path.join(ROOT, 'bg', 'background-main.js'));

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

/* ---------------------------------------------------------------- 旧侧：9 个函数 */
const LINES = fs.readFileSync(BAK, 'utf8').split('\r\n');
const seg = (a, z) => LINES.slice(a - 1, z).join('\r\n');
const OLD_CHAIN = [
  seg(250, 255),   // safeTabMsg
  seg(493, 506),   // _cancelAndErase
  seg(539, 563),   // _pauseDownload
  seg(566, 582),   // _resumeDownload
  seg(584, 592),   // _bumpBlockStatOnce
  seg(608, 634),   // blockAutoDownload
  seg(643, 709),   // confirmHighRiskDownload
  seg(784, 796),   // _notifyAuthAllow
  seg(4667, 4745)  // cancelDownload
].join('\r\n');

/* ---------------------------------------------------------------- 新侧：真实装配块 */
// 5.15：装配拆成四段（base / entry / guard / release）+ 一张别名出口表，
//   段落用 // >>> dl-actions: <段名> 标记切分。这里按标记整体抽取 ——
//   不再靠「从 const _dlActions 开始找第一个 })();」，否则段落一多就会截断。
const a = CUR.indexOf('// >>> dl-actions: base');
const bEnd = CUR.indexOf('// <<< dl-actions: end');
if (a < 0 || bEnd < 0 || bEnd <= a) throw new Error('background.js 里找不到 dl-actions 装配段');
const NEW_ASSEMBLY = CUR.slice(a, bEnd) + '\r\nreturn _dlActions;';

/* ---------------------------------------------------------------- 假宿主 */
function makeEnv(sc) {
  sc = sc || {};
  const calls = [];
  const rt = { lastError: null };
  const downloads = {
    cancel: function (id, cb) { calls.push(['downloads.cancel', id]); rt.lastError = sc.cancelErr || null; if (cb) cb(); },
    erase: function (q, cb) { calls.push(['downloads.erase', q && q.id]); rt.lastError = null; if (cb) cb(); },
    search: function (q, cb) { calls.push(['downloads.search', q && q.id]); cb(sc.searchItems || []); },
    pause: function (id, cb) { calls.push(['downloads.pause', id]); rt.lastError = sc.pauseErr || null; if (cb) cb(); },
    resume: function (id, cb) { calls.push(['downloads.resume', id]); rt.lastError = null; if (cb) cb(); }
  };
  const msgs = [];
  const tabs = {
    sendMessage: function (tabId, msg) {
      msgs.push([tabId, msg]);
      // 真实 chrome 在没有接收方时会置 lastError —— 顺带验证「消费 lastError」没写坏
      if (sc.sendErr) rt.lastError = { message: 'Receiving end does not exist.' };
    }
  };
  const sets = [];
  const storage = {
    local: {
      get: function (defs, cb) { cb(sc.storageData || {}); },
      set: function (obj) { sets.push(obj); }
    }
  };
  const PF = { downloads: downloads, tabs: tabs, storage: storage, runtime: rt };
  return { PF: PF, calls: calls, msgs: msgs, sets: sets, rt: rt };
}

function commonArgs(env, sc) {
  sc = sc || {};
  /* 同步假定时器：本测试断言的是「调用序列」，延时体必须立刻跑掉。
     5.30 起 background.js 把端口定时器包成了 PORT_TIMEOUT / PORT_CLEAR_TIMEOUT，
     这两个包装**必须复用同一个假定时器** —— 用 Node 的真 setTimeout 会变成异步，
     断言时 downloads.erase 还没发生（上一版就是踩了这个）。 */
  const fakeSetTimeout = function (fn) { fn(); return 1; };
  return [
    B.DLACT,
    env.PF,
    fakeSetTimeout,
    function (u) { try { return new URL(u).hostname.toLowerCase(); } catch (e) { return ''; } },
    function (u) { return String(u || '').split('?')[0].split('/').pop(); },
    function () { return sc.uiTab === undefined ? 5 : sc.uiTab; },
    { setPending: function (tid, o) { (sc.pending || (sc.pending = [])).push([tid, o]); } },
    function () { sc.persisted = (sc.persisted || 0) + 1; },
    function () { return 'https://src.test'; },
    { 5: 'https://src.test/page' },
    function () { return 'src.test'; },
    { exePaused: function (o) { (sc.desktop || (sc.desktop = [])).push(o); } },
    function (url) { (sc.learnedCalls || (sc.learnedCalls = [])).push(url); return Promise.resolve(sc.learned || ''); },
    { log: function () {} },
    Promise,
    { now: function () { return 1700000000000; } },
    /* 5.30：background.js 的端口定时器改成了包装函数（PORT_TIMEOUT / PORT_CLEAR_TIMEOUT）。
       切片里直接引用了这两个标识符 —— 沙箱必须提供，否则整段装配 ReferenceError。 */
    function (fn, ms) { return fakeSetTimeout(fn, ms); },
    function (id) {},
    /* 2026-12-14：暂停待确认的 30 秒期限。装配段里被 confirm 注入、被 expireDue 读取；
       本测试只验「拦截动作的调用序列」，期限本身用替身即可（真实行为另有单测）。 */
    { arm: function () {}, disarm: function () { return false; }, due: function () { return []; },
      prune: function () {}, clear: function () {}, hydrate: function () { return Promise.resolve(); },
      list: function () { return []; }, count: function () { return 0; }, syncAlarm: function () {} }
  ];
}
const ARG_NAMES = ['DLACT', 'PF', 'setTimeout', 'parseHost', '_fileOfUrl', '_dlUiTab', '_A', '_authPersist',
  '_originOfUrl', 'lastTopUrl', '_siteKeyOfItem', 'NOTIFY', '_dlLearn', 'console', 'Promise', 'Date',
  'PORT_TIMEOUT', 'PORT_CLEAR_TIMEOUT', '_dlHold'];

function buildOld(env, sc) {
  return new Function(...ARG_NAMES,
    OLD_CHAIN + '\r\nreturn { safeTabMsg: safeTabMsg, block: blockAutoDownload, confirm: confirmHighRiskDownload, cancel: cancelDownload, allow: _notifyAuthAllow };'
  )(...commonArgs(env, sc));
}
function buildNew(env, sc) {
  return new Function('BG', ...ARG_NAMES, NEW_ASSEMBLY)(
    B, ...commonArgs(env, sc)
  );
}

/* ---------------------------------------------------------------- 用例 */
(async function () {
  console.log('1) 静默拦截（blockAutoDownload）真实消息形状');
  [
    ['① 分析期 → sf-dl-checking', { id: 1, url: 'https://cdn.test/a.exe', filename: 'a.exe' }, 5, 'analysis'],
    ['② 非分析期 → sf-auto-dl-blocked', { id: 2, url: 'https://cdn.test/b.zip', filename: 'b.zip' }, 5, 'auto'],
    ['③ 归不到标签页 → 无消息', { id: 3, url: 'https://cdn.test/c.msi', filename: 'c.msi' }, -1, 'auto'],
    ['④ reason 缺省', { id: 4, url: 'https://cdn.test/d.exe' }, 5, undefined],
    ['⑤ filename 缺失 → 空串', { id: 5, url: 'https://cdn.test/e.exe' }, 5, 'auto']
  ].forEach(function (c) {
    const s1 = {}, s2 = {};
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    buildOld(e1, s1).block(c[1], c[2], c[3]);
    buildNew(e2, s2).blockAutoDownload(c[1], c[2], c[3]);
    eq(c[0] + ' · 消息', e2.msgs, e1.msgs);
    eq(c[0] + ' · 宿主调用', e2.calls, e1.calls);
    eq(c[0] + ' · 统计', e2.sets, e1.sets);
  });

  console.log('2) 暂停后询问（confirmHighRiskDownload）真实消息形状');
  [
    ['① 暂停成功 → sf-exe-confirm + 待确认队列',
      { id: 11, url: 'https://cdn.test/a.exe?x=1', filename: 'a.exe' }, 5, 'first', 'evil.com', { searchItems: [] }, true],
    ['② siteKey 空 → siteFirst=false',
      { id: 12, url: 'https://cdn.test/b.exe' }, 5, 'analysis', '', { searchItems: [] }, true],
    ['③ 暂停失败 → sf-dl-taken-over（无 url/stage）',
      { id: 13, url: 'https://cdn.test/c.exe' }, 5, 'first', 'evil.com', { pauseErr: { message: 'x' }, searchItems: [] }, false],
    ['④ 归不到标签页 → 系统通知兜底',
      { id: 14, url: 'https://cdn.test/d.exe' }, -1, 'first', 'evil.com', { uiTab: null, searchItems: [] }, true],
    ['⑤ reason 缺省 → guard',
      { id: 15, url: 'https://cdn.test/e.exe' }, 5, undefined, 'evil.com', { searchItems: [] }, true]
  ].forEach(function (c) {
    const s1 = JSON.parse(JSON.stringify(c[5])), s2 = JSON.parse(JSON.stringify(c[5]));
    if (c[5].uiTab === null) { s1.uiTab = null; s2.uiTab = null; }
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    buildOld(e1, s1).confirm(c[1], c[2], c[3], c[4]);
    buildNew(e2, s2).confirmHighRiskDownload(c[1], c[2], c[3], c[4]);
    eq(c[0] + ' · 消息', e2.msgs, e1.msgs);
    eq(c[0] + ' · 宿主调用', e2.calls, e1.calls);
    eq(c[0] + ' · 待确认队列', s2.pending || [], s1.pending || []);
    eq(c[0] + ' · 系统通知兜底', s2.desktop || [], s1.desktop || []);
    eq(c[0] + ' · 落盘次数', s2.persisted || 0, s1.persisted || 0);
    eq(c[0] + ' · 统计', e2.sets, e1.sets);
  });

  console.log('3) 取消并告知（cancelDownload）真实消息形状');
  const CANCEL_CASES = [
    ['① 拦住 + 学到域名 → 三条消息（learned + blocked）', { learned: 'cdn.test' }],
    ['② 拦住但没学到 → 只有 blocked', { learned: '' }],
    ['③ 没拦住（条目消失）→ 只有 taken-over(gone)', { cancelErr: { message: 'x' }, searchItems: [] }],
    ['④ 没拦住（已完成）→ taken-over(complete)', { cancelErr: { message: 'x' }, searchItems: [{ id: 21, state: 'complete' }] }],
    ['⑤ 已中断 → 算拦住', { cancelErr: { message: 'x' }, searchItems: [{ id: 21, state: 'interrupted' }] }],
    ['⑥ 仍在跑 → taken-over(cancel-failed)', { cancelErr: { message: 'x' }, searchItems: [{ id: 21, state: 'in_progress' }] }],
    ['⑦ 扩展分发拦截 → sf-dl-ext-blocked', { extBlock: true, learned: '' }]
  ];
  for (const c of CANCEL_CASES) {
    const s1 = Object.assign({}, c[1]), s2 = Object.assign({}, c[1]);
    if (c[1].searchItems) {
      s1.searchItems = JSON.parse(JSON.stringify(c[1].searchItems));
      s2.searchItems = JSON.parse(JSON.stringify(c[1].searchItems));
    }
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    buildOld(e1, s1).cancel(21, 'src.test', [5], 'https://cdn.test/a.exe', 'a.exe', c[1].extBlock);
    buildNew(e2, s2).cancelDownload(21, 'src.test', [5], 'https://cdn.test/a.exe', 'a.exe', c[1].extBlock);
    await tick(); await tick();
    eq(c[0] + ' · 消息', e2.msgs, e1.msgs);
    eq(c[0] + ' · 宿主调用', e2.calls, e1.calls);
    eq(c[0] + ' · 统计', e2.sets, e1.sets);
    eq(c[0] + ' · 学习入参', s2.learnedCalls || [], s1.learnedCalls || []);
  }

  console.log('4) 放行轻提示（_notifyAuthAllow）');
  [['page', 5], ['', 5], ['gesture', 5], ['navintent', -1]].forEach(function (c) {
    const s1 = {}, s2 = {};
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    buildOld(e1, s1).allow({ id: 31, url: 'https://cdn.test/a.exe', filename: 'a.exe' }, c[1], c[0]);
    buildNew(e2, s2).notifyAuthAllow({ id: 31, url: 'https://cdn.test/a.exe', filename: 'a.exe' }, c[1], c[0]);
    eq('reason=' + (c[0] || '(空)'), e2.msgs, e1.msgs);
  });

  console.log('5) 无接收方时 lastError 被消费（不向外抛）');
  (function () {
    const s = { sendErr: true, learned: '' };
    const e = makeEnv(s);
    let threw = null;
    try {
      buildNew(e, s).blockAutoDownload({ id: 41, url: 'https://cdn.test/a.exe', filename: 'a.exe' }, 5, 'auto');
    } catch (err) { threw = err && err.message; }
    ok('sendMessage 置 lastError 时不抛错', threw === null, threw);
    ok('消息仍然发出去了', e.msgs.length === 1, e.msgs);
  })();

  console.log('6) 非空护栏');
  (async function () {
    // 装配块必须真的产出 12 个入口（薄壳 12 处转发一一对应），而不是空对象
    //   2026-12-14：新增 hold / expireHeld / expireDue（暂停待确认的 30 秒期限）。
    const e = makeEnv({});
    const api = buildNew(e, {});
    eq('装配块暴露 12 个入口（与薄壳转发一一对应）', Object.keys(api).sort(), [
      'blockAutoDownload', 'bumpBlockStatOnce', 'cancelAndErase', 'cancelDownload',
      'confirmHighRiskDownload', 'notifyAuthAllow', 'pause', 'resume', 'tabMsg',
      'hold', 'expireHeld', 'expireDue'
    ].sort());
    // 每种消息 type 都必须在真实代码里出现过至少一次（不是只在我手写的替身里）
    const seen = new Set();
    const push = (arr) => (arr || []).forEach((m) => seen.add(m[1].type));
    ['security'].forEach(() => {});
    const s1 = { learned: 'cdn.test' }, e1 = makeEnv(s1);
    buildNew(e1, s1).blockAutoDownload({ id: 51, url: 'https://c/a.exe', filename: 'a.exe' }, 5, 'analysis');
    buildNew(e1, s1).blockAutoDownload({ id: 52, url: 'https://c/b.exe', filename: 'b.exe' }, 5, 'auto');
    buildNew(e1, s1).confirmHighRiskDownload({ id: 53, url: 'https://c/c.exe', filename: 'c.exe' }, 5, 'first', 'evil.com');
    buildNew(e1, s1).notifyAuthAllow({ id: 54, url: 'https://c/d.exe', filename: 'd.exe' }, 5, 'gesture');
    buildNew(e1, s1).cancelDownload(55, 'src.test', [5], 'https://c/e.exe', 'e.exe', false);
    buildNew(e1, s1).cancelDownload(56, 'src.test', [5], 'https://c/f.exe', 'f.exe', true);
    // 没拦住那条路才会发 sf-dl-taken-over
    const s2 = { cancelErr: { message: 'x' }, searchItems: [] };
    const e2 = makeEnv(s2);
    buildNew(e2, s2).cancelDownload(57, 'src.test', [5], 'https://c/g.exe', 'g.exe', false);
    await tick(); await tick();
    push(e1.msgs);
    push(e2.msgs);
    const got = [...seen].sort();
    eq('真实代码跑出全部 8 种消息 type', got, [
      'sf-allow-note', 'sf-auto-dl-blocked', 'sf-dl-checking', 'sf-dl-ext-blocked',
      'sf-dl-learned', 'sf-dl-taken-over', 'sf-download-blocked', 'sf-exe-confirm'
    ].sort());
  })().then(finish);

  function finish() {
    console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
    process.exitCode = fail ? 1 : 0;
  }
})();
