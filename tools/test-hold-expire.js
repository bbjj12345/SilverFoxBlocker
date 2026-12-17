/**
 * tools/test-hold-expire.js —— 「暂停待确认 30 秒 → 自动取消」的行为与接线护栏（2026-12-14）
 *
 * 背景：以前 30 秒到点只把提示条 remove 掉，下载仍停在「已暂停」——
 *   用户没有入口，浏览器却能续传，是假拦截。现在改成「到点 = 没确认 = 取消」，
 *   并且超时同样计入一次「拦截下载」。
 *
 * 三层各测一半，互不重叠：
 *   ① app/download/hold-deadline.js —— 只记时刻：arm / due / disarm / prune / hydrate / 落盘 / 兜底闹钟
 *   ② app/download/expire.js        —— 只动手：取消 + 复查（gone/complete/interrupted）+ 计数 + 通知
 *   ③ 接线护栏                       —— 页面到点发消息 / 后台有分支 / 闹钟有人接 / 消息进 schema
 *
 * 不测 DOM：确认条本身的渲染另有 test-notices-rerender（需要 jsdom）。
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const B = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); return; }
  fail++;
  console.log('  ✗ ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra)));
}
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ---------------------------------------------------------------- 1. 到期记录 */
console.log('1) hold-deadline：只记时刻');
(function () {
  let now = 1000000;
  const sets = [];
  const alarmCalls = [];
  const port = {
    now: function () { return now; },
    session: {
      get: function (defs, cb) { cb({}); },
      set: function (o) { sets.push(o); }
    },
    alarms: {
      create: function (n, o) { alarmCalls.push(['create', n, o]); },
      clear: function (n, cb) { alarmCalls.push(['clear', n]); if (cb) cb(); }
    },
    alarmName: 'sfTestHold'
  };
  const H = B.DLACT.createHoldDeadlines(port);

  const at = H.arm({ id: 7, tabId: 3, host: 'a.test', filename: 'a.exe', url: 'https://a.test/a.exe' }, 30000);
  t('arm 返回到期时刻 = now + 30s', at === 1030000, at);
  t('arm 之后 due() 为空（还没到点）', H.due().length === 0);
  t('到期时刻一到就出现在 due() 里', (() => { now = 1030000; return H.due().length === 1 && H.due()[0].id === 7; })());
  t('due() 带出进入时需要的字段', (() => {
    const r = H.due()[0];
    return r.tabId === 3 && r.host === 'a.test' && r.filename === 'a.exe' && r.url === 'https://a.test/a.exe';
  })());
  t('每次变更都落 storage.session（不防抖，进程被回收也不丢）',
    sets.length >= 1 && sets[sets.length - 1].sfDlHolds && sets[sets.length - 1].sfDlHolds['7']);

  now = 900000;
  H.arm({ id: 8, tabId: 4, host: 'b.test' }, 30000);
  const earliest = alarmCalls.filter((c) => c[0] === 'create').pop();
  t('兜底闹钟按「最早到期 + 1s」建（不是每条都建）',
    earliest && earliest[1] === 'sfTestHold' && earliest[2].when === 931000, earliest);

  t('disarm 后记录消失', H.disarm(8) === true && H.count() === 1);
  t('disarm 不存在的 id 返回 false', H.disarm(999) === false);
  t('prune 批量删（取消成功/失败都要删，避免每轮重试）', (() => {
    H.prune([7]);
    return H.count() === 0;
  })());
  const lastAlarm = alarmCalls[alarmCalls.length - 1];
  t('表空了就把闹钟清掉（不留空转闹钟）', lastAlarm[0] === 'clear' && lastAlarm[1] === 'sfTestHold', lastAlarm);
})();

/* ---------------------------------------------------------------- 2. 从 session 恢复 */
console.log('\n2) hold-deadline：hydrate 恢复（SW 重启 / 页面已关）');
(async function () {
  let now = 5000000;
  const H = B.DLACT.createHoldDeadlines({
    now: function () { return now; },
    session: {
      get: function (defs, cb) {
        cb({ sfDlHolds: { '11': { id: 11, tabId: 2, host: 'c.test', filename: 'c.exe', at: 5000000 } } });
      },
      set: function () {}
    }
  });
  t('hydrate 之前是空的（内存里没有）', H.count() === 0);
  await H.hydrate();
  t('hydrate 之后恢复出那条记录', H.count() === 1 && H.list()[0].id === 11);
  t('已过期的记录能被 due() 立刻取出（启动补偿的前提）', H.due().length === 1);

  // 宿主缺失 / 抛错都不得崩（SW 启动路径上）
  let ok = true;
  try {
    const none = B.DLACT.createHoldDeadlines({});
    none.arm({ id: 1 }, 1000); none.disarm(1); none.due(); none.prune([1]); none.clear();
    await none.hydrate();
  } catch (e) { ok = false; }
  t('没有 session / alarms 端口时全部静默（启动路径不许抛）', ok);

  let ok2 = true;
  try {
    const bad = B.DLACT.createHoldDeadlines({
      session: { get: function () { throw new Error('x'); }, set: function () { throw new Error('y'); } },
      alarms: { create: function () { throw new Error('z'); }, clear: function () { throw new Error('w'); } }
    });
    bad.arm({ id: 2 }, 1000);
    await bad.hydrate();
  } catch (e) { ok2 = false; }
  t('宿主抛错不冒泡', ok2);
})();

/* ---------------------------------------------------------------- 3. 到点收尾 */
console.log('\n3) expire：取消 + 复查 + 计数 + 通知');
(function () {
  function mk(sc) {
    const calls = [];
    const rt = { lastError: null };
    const msgs = [];
    let bumps = 0;
    const api = B.DLACT.createExpireFlow({
      downloads: {
        cancel: function (id, cb) { calls.push(['cancel', id]); rt.lastError = sc.cancelErr || null; if (cb) cb(); },
        search: function (q, cb) { calls.push(['search', q.id]); cb(sc.items || []); }
      },
      runtime: rt,
      cancelAndErase: function (id) { calls.push(['erase', id]); },
      stat: { bumpOnce: function () { bumps++; } },
      notify: { holdExpired: function (tid, host, fn, stage) { msgs.push([tid, host, fn, stage]); } },
      log: function () {}
    });
    return { api, calls, msgs, bumps: function () { return bumps; } };
  }

  const okEnv = mk({});
  t('正常取消：调 downloads.cancel', okEnv.api.expire({ id: 21, tabId: 9, host: 'h', filename: 'f.exe' }) === true &&
    okEnv.calls[0][0] === 'cancel' && okEnv.calls[0][1] === 21);
  t('取消成功后擦除（走 erase.js 的延迟 + 重试）', okEnv.calls.some((c) => c[0] === 'erase' && c[1] === 21));
  t('超时也计一次「拦截下载」', okEnv.bumps() === 1, okEnv.bumps());
  t('回推 stage=cancelled', okEnv.msgs.length === 1 && okEnv.msgs[0][3] === 'cancelled', okEnv.msgs);

  const done = mk({ cancelErr: { message: 'Invalid download state' }, items: [{ id: 22, state: 'complete' }] });
  done.api.expire({ id: 22, tabId: 9, host: 'h', filename: 'g.exe' });
  t('已经下完：报 complete，不擦除、不计数',
    done.msgs[0][3] === 'complete' && !done.calls.some((c) => c[0] === 'erase') && done.bumps() === 0, done.msgs);

  const gone = mk({ cancelErr: { message: 'Invalid download ID' }, items: [] });
  gone.api.expire({ id: 23, tabId: 9 });
  t('条目已被下载器接走：报 gone，不计「拦截」',
    gone.msgs[0][3] === 'gone' && gone.bumps() === 0, gone.msgs);

  const inter = mk({ cancelErr: { message: 'x' }, items: [{ id: 24, state: 'interrupted' }] });
  inter.api.expire({ id: 24, tabId: 9 });
  t('已是中断态：算取消成功（可能别的原因先取消了）', inter.bumps() === 1 && inter.msgs[0][3] === 'cancelled');

  const noTab = mk({});
  noTab.api.expire({ id: 25 });
  t('没有 tabId 时照常取消，只是不发页面提示', noTab.bumps() === 1 && noTab.msgs.length === 0);

  t('没有 id 时不动手', mk({}).api.expire({}) === false);
})();

/* ---------------------------------------------------------------- 4. 接线护栏 */
console.log('\n4) 接线：页面到点发消息 / 后台有分支 / 闹钟有人接 / schema 登记');
(function () {
  const BAR = read('src/app/content/notices/exe-confirm.js');
  t('确认条 30 秒到点会发 sf-exe-timeout（不再只是 remove）',
    /send\(\{ type: 'sf-exe-timeout' \}/.test(BAR) && /timer = after\(function \(\) \{[\s\S]{0,200}sf-exe-timeout/.test(BAR));
  t('到点前先 remove 再发消息（提示条不得留着）',
    /timer = after\(function \(\) \{\s*\n\s*remove\(\);/.test(BAR));
  t('标题与正文都写明「30 秒内不选择将自动取消」',
    (BAR.match(/30 秒内不选择/g) || []).length >= 2, (BAR.match(/30 秒内不选择/g) || []).length);

  const HANDLER = read('src/app/handlers/download.js');
  t('后台有 sf-exe-timeout 分支，且只处理本页登记过的 pending',
    /msg\.type === 'sf-exe-timeout'/.test(HANDLER) && /p\.getPending\(tid\)/.test(HANDLER));
  t('保持拦截 / 继续下载都会撤掉 30 秒期限', (HANDLER.match(/p\.hold\.disarm\(/g) || []).length >= 2);

  const BG = read('background.js');
  t('闹钟名字进 ALARM_NAMES（统一真源）', /dlHold: 'sfDlHoldExpire'/.test(BG));
  t('闹钟登记到同一张表并调用 expireDue',
    /ALARM_REG\.define\(ALARM_NAMES\.dlHold, function \(\) \{ return _dlActions\.expireDue\(\); \}\)/.test(BG));
  t('SW 启动先 hydrate 再补偿收尾',
    /_dlHold\.hydrate\(\)\.then\(function \(\) \{ return _dlActions\.expireDue\(\); \}\)/.test(BG));
  t('处理器注入了 hold 与 expireHeld', /hold: _dlHold,/.test(BG) && /expireHeld: expireHeldDownload/.test(BG));

  const SCHEMA = read('src/app/background/msg-schema.js');
  t('两条消息都登记了',
    /type: 'sf-exe-timeout',\s+dir: 'in'/.test(SCHEMA) && /type: 'sf-dl-timeout-cancelled',\s+dir: 'out'/.test(SCHEMA));

  const INBOX = read('src/app/content/inbox/index.js');
  t('页面对三种结果分开提示', /sf-dl-timeout-cancelled/.test(INBOX) &&
    /stage === 'complete'/.test(INBOX) && /已自动取消/.test(INBOX));
})();

/* ---------------------------------------------------------------- 5. 处理器分支真的跑通 */
console.log('\n5) 消息分支：sf-exe-timeout → 取消 + 撤期限 + 清 pending');
(function () {
  let cleared = null;
  const H = B.HANDLERS.createDownloadHandler({
    getPending: function (tid) { return (tid === 3) ? { id: 31, host: 'h.test', filename: 'x.exe', url: '' } : null; },
    clearPending: function (tid) { cleared = tid; },
    hold: { disarm: function (id) { H.disarmed = id; return true; } },
    expireHeld: function (pd, tid) { H.expired = [pd.id, tid]; return { ok: true }; }
  });
  let resp = null;
  H({ type: 'sf-exe-timeout' }, { tab: { id: 3 } }, function (r) { resp = r; });
  t('有 pending → 调用 expireHeld（由后台真的取消）', H.expired && H.expired[0] === 31 && H.expired[1] === 3, H.expired);
  t('有 pending → 先撤掉期限、再清队列', H.disarmed === 31 && cleared === 3, [H.disarmed, cleared]);
  t('有 pending → 回执 ok', resp && resp.ok === true, resp);

  let resp2 = null;
  H({ type: 'sf-exe-timeout' }, { tab: { id: 9 } }, function (r) { resp2 = r; });
  t('没有 pending → 不动手，回执 no_pending', resp2 && resp2.ok === false && resp2.reason === 'no_pending', resp2);

  let resp3 = null;
  H({ type: 'sf-exe-timeout' }, {}, function (r) { resp3 = r; });
  t('没有 sender.tab → 也不动手', resp3 && resp3.ok === false, resp3);
})();

/* ---------------------------------------------------------------- 6. 暂停成功才记期限 */
console.log('\n6) confirm：暂停成功 → 记 30 秒期限；暂停失败 → 不记');
(function () {
  function mkFlow(pausedOk) {
    const arms = [];
    const notices = [];
    const flow = B.DLACT.createConfirmFlow({
      pauseDownload: function (id, cb) { cb(pausedOk); },
      notify: {
        takenOverSimple: function (tid, host, fn) { notices.push(['takenOver', tid, host, fn]); },
        exeConfirm: function (tid, payload) { notices.push(['confirm', tid, payload.host]); }
      },
      auth: { setPending: function () {} },
      authPersist: function () {},
      stat: { bumpOnce: function () {} },
      hold: { arm: function (rec, ms) { arms.push([rec, ms]); } },
      hostOf: function () { return 'h.test'; },
      fileOfUrl: function () { return 'x.exe'; },
      originOfUrl: function () { return 'https://h.test'; },
      siteKeyOfItem: function () { return 'h.test'; },
      dlUiTab: function () { return null; },
      lastTopUrl: {},
      desktopPaused: function () {},
      now: function () { return 1000; }
    });
    flow.confirm({ id: 7, url: 'https://h.test/x.exe', filename: 'x.exe' }, 5, 'siteFirst', 'h.test');
    return { arms, notices };
  }

  const ok = mkFlow(true);
  t('暂停成功：arm 记下这条下载与 30 秒期限',
    ok.arms.length === 1 && ok.arms[0][0].id === 7 && ok.arms[0][0].tabId === 5 && ok.arms[0][1] === 30000, ok.arms);
  t('暂停成功：仍然弹确认条（期限不替代询问）', ok.notices.some((n) => n[0] === 'confirm'));

  const bad = mkFlow(false);
  t('暂停失败（已被下载器接走）：不记期限', bad.arms.length === 0, bad.arms);
  t('暂停失败：只发「已被接管」告知', bad.notices.length === 1 && bad.notices[0][0] === 'takenOver', bad.notices);
})();

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
