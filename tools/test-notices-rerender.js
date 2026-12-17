// 页面轻提示的「切语言重画」回归（5.32）
// 用法：node tools/test-notices-rerender.js   （需 jsdom：NODE_PATH=/tmp/jsd/node_modules）
//
// 为什么单独一个测试：
//   5.31 把「切语言」改成 render(lastResult) 之后，页面上还剩两种「不在 lastResult 里」的提示
//   ——放行轻提示（10 秒）与高危文件确认条（30 秒）。它们的文案是生成时双语的，
//   切语言如果不重画，屏幕上就留着一整段旧语言的文字直到自己消失。
//
// 本测试只断言「重画」这一件事，不重复测按钮行为（那是 test-warn-overlay / test-dl-dialogs 的事）：
//   ① 中文 → 英文：重画后整条零汉字（含标题、正文、按钮）；
//   ② 倒计时不重置：10 秒的提示过了 3 秒再重画，显示的是 7 秒，不是 10 秒；
//   ③ 不叠罗汉：重画后页面上仍然只有一个 #sf-allow-note / #sf-exe-confirm；
//   ④ 已关闭的不复活：用户点过「知道了」/「保持拦截」后，重画什么也不做；
//   ⑤ 已到点的不重画：超过存活时长后 rerender 返回 0 且节点被移除；
//   ⑥ toast 不参与重画（2.6 秒的瞬时提示，重画等于把它重新点亮）。
const path = require('path');
const fs = require('fs');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const CN = /[\u4e00-\u9fff]/;

let JSDOM;
try { JSDOM = require('jsdom').JSDOM; } catch (e) {
  console.log('SKIP 未安装 jsdom（NODE_PATH=/tmp/jsd/node_modules）');
  process.exit(0);
}
const UI = require('./lib/ui-esm.js');

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://evil.test/', runScripts: 'outside-only', pretendToBeVisual: true
});
const win = dom.window;
const doc = win.document;
const NOTES = UI.loadIntoWindow(win, 'src/app/content/notices/index.js');

/* 假时钟：定时器只登记不执行，由测试显式推进（重画要验「剩余时间」，
   真定时器会让断言依赖墙钟）。 */
function makeClock() {
  let now = 1000000000000;
  const timers = new Map();
  let seq = 1;
  return {
    now: () => now,
    setTimeout: (fn, ms) => { const id = seq++; timers.set(id, { fn: fn, at: now + (ms || 0) }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: (fn, ms) => { const id = seq++; timers.set(id, { fn: fn, at: now + (ms || 0), every: ms || 0 }); return id; },
    clearInterval: (id) => { timers.delete(id); },
    advance(ms) {
      const target = now + ms;
      for (;;) {
        let hit = null;
        for (const [id, tm] of timers) if (tm.at <= target && (!hit || tm.at < hit[1].at)) hit = [id, tm];
        if (!hit) break;
        const [id, tm] = hit;
        now = tm.at;
        if (tm.every) tm.at = now + tm.every; else timers.delete(id);
        try { tm.fn(); } catch (e) {}
      }
      now = target;
    },
    pending: () => timers.size
  };
}

function makeNotices(langRef) {
  const clock = makeClock();
  const sent = [];
  const api = NOTES.createNotices({
    doc: doc,
    native: {},
    // 与 content/main.js 注入的 SFBI 同义：生成时按语言二选一
    t: function (zh, en) { return langRef().en ? en : zh; },
    fontMode: function () { return 'normal'; },
    translate: function (m) { return langRef().en ? ('[en]' + m) : m; },
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    setInterval: clock.setInterval,
    clearInterval: clock.clearInterval,
    now: clock.now,
    // 2026-12-14：记录发出的消息 —— 确认条到点必须发 sf-exe-timeout（后台据此真取消）
    send: function (m) { sent.push(m); },
    origin: function () { return 'https://evil.test'; },
    allowNextAction: function () {},
    noticeOn: function () { return true }
  });
  return { api: api, clock: clock, sent: sent };
}

function txt(id) {
  const el = doc.getElementById(id);
  return el ? el.textContent.replace(/\s+/g, ' ') : '';
}
function resetDom() {
  ['sf-allow-note', 'sf-exe-confirm'].forEach(function (id) {
    const el = doc.getElementById(id);
    if (el) el.remove();
  });
  // toast 用的是 class（没有 id），必须单独清 —— 漏了它上一段留下的提示会串到下一段，
  // 表现为「toast 有两个节点」「文案是上一段那句」。
  doc.querySelectorAll('.sf-toast').forEach(function (el) { el.remove(); });
}

/* ------------------------------------------------------------------ 1. 放行轻提示 */
{
  resetDom();
  let en = false;
  const o = makeNotices(() => ({ en: en }));

  o.api.allowNote({ host: 'dl.example.com', filename: 'setup.exe' });
  t('[1] 中文模式：整条是中文', CN.test(txt('sf-allow-note')), txt('sf-allow-note').slice(0, 60));
  t('[1] 中文模式：倒计时是 10 秒', /10 秒后自动关闭/.test(txt('sf-allow-note')), txt('sf-allow-note'));

  // 过 3 秒再切语言：剩余应是 7 秒，不是 10 秒
  o.clock.advance(3000);
  en = true;
  const n = o.api.rerender();
  t('[1] 重画报告了 1 条', n === 1, String(n));
  const after = txt('sf-allow-note');
  t('[1] 英文模式：整条零汉字', !CN.test(after), after.slice(0, 120));
  t('[1] 英文模式：标题是 Download allowed', /Download allowed based on your click/.test(after), after.slice(0, 80));
  t('[1] 英文模式：按钮是 Got it', /Got it/.test(after));
  t('[1] 倒计时不重置：剩余 7 秒（不是 10 秒）', /Closes in 7 s/.test(after), after.slice(0, 160));
  t('[1] 页面上仍然只有一个提示节点', doc.querySelectorAll('#sf-allow-note').length === 1);

  // 再切回中文：还原路径也要成立
  en = false;
  o.api.rerender();
  t('[1] 切回中文：整条恢复中文', CN.test(txt('sf-allow-note')) && /秒后自动关闭/.test(txt('sf-allow-note')));

  // 点「知道了」之后不复活
  en = true;
  o.api.rerender();
  const ok = doc.querySelector('#sf-allow-note .sf-an-ok');
  ok.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
  t('[1] 点「知道了」→ 节点消失', !doc.getElementById('sf-allow-note'));
  t('[1] 关闭后重画不复活', o.api.rerender() === 0 && !doc.getElementById('sf-allow-note'));
}

/* ------------------------------------------------------------------ 2. 到点自动消失后不重画 */
{
  resetDom();
  let en = false;
  const o = makeNotices(() => ({ en: en }));
  o.api.allowNote({ host: 'a.test', filename: 'b.exe' });
  o.clock.advance(10000);            // 到点：定时器把节点撤掉
  t('[2] 到点后节点已被移除', !doc.getElementById('sf-allow-note'), txt('sf-allow-note'));
  en = true;
  t('[2] 到点后重画返回 0', o.api.rerender() === 0);
}

/* ------------------------------------------------------------------ 3. 高危文件确认条 */
{
  resetDom();
  let en = false;
  const o = makeNotices(() => ({ en: en }));

  o.api.exeConfirm({ host: 'package.avira.com', filename: 'avira.exe', siteFirst: true, reason: 'analysis' });
  t('[3] 中文：暂停条已渲染', /已暂停一个可执行文件下载/.test(txt('sf-exe-confirm')), txt('sf-exe-confirm').slice(0, 60));

  o.clock.advance(12000);            // 过 12 秒（30 秒寿命还剩 18 秒）
  en = true;
  const n = o.api.rerender();
  t('[3] 重画报告了 1 条', n === 1, String(n));
  const bar = txt('sf-exe-confirm');
  t('[3] 英文：整条零汉字', !CN.test(bar), bar.slice(0, 140));
  t('[3] 英文：标题 / 两个按钮 / 脚注都换了', /An executable download was paused/.test(bar)
    && /Keep blocked/.test(bar) && /Resume/.test(bar) && /download manager/.test(bar));
  t('[3] 英文：域名与文件名原样保留', /package\.avira\.com/.test(bar) && /avira\.exe/.test(bar));
  t('[3] 重画后仍然只有一个确认条', doc.querySelectorAll('#sf-exe-confirm').length === 1);

  // 重画后按钮仍然可用（绑定没丢）→ 点「保持拦截」应关掉并通知后台
  const sent = [];
  const no = doc.querySelector('#sf-exe-confirm .sf-xb-no');
  no.dispatchEvent(new win.MouseEvent('click', { bubbles: true, cancelable: true }));
  t('[3] 重画后「保持拦截」仍能关掉确认条', !doc.getElementById('sf-exe-confirm'));
  t('[3] 关闭后重画不复活', o.api.rerender() === 0 && !doc.getElementById('sf-exe-confirm'));
}

/* ------------------------------------------------------------------ 4. 到点后不重画（确认条 30 秒） */
{
  resetDom();
  let en = false;
  const o = makeNotices(() => ({ en: en }));
  o.api.exeConfirm({ host: 'x.test', filename: 'y.exe' });
  t('[4] 到点之前不发超时消息', o.sent.length === 0, JSON.stringify(o.sent));
  o.clock.advance(30000);
  t('[4] 30 秒到点后确认条已移除', !doc.getElementById('sf-exe-confirm'));
  t('[4] 30 秒到点发出 sf-exe-timeout（后台据此真的取消）',
    o.sent.length === 1 && o.sent[0].type === 'sf-exe-timeout', JSON.stringify(o.sent));
  en = true;
  t('[4] 到点后重画返回 0', o.api.rerender() === 0);
}

/* ------------------------------------------------------------------ 5. 什么都没显示时是空操作 */
{
  resetDom();
  const o = makeNotices(() => ({ en: true }));
  t('[5] 没有任何提示时重画返回 0', o.api.rerender() === 0);
  t('[5] 也不会凭空建节点', !doc.getElementById('sf-allow-note') && !doc.getElementById('sf-exe-confirm'));
}

/* ------------------------------------------------------------------ 6. 两条同时在场：一起换语言 */
{
  resetDom();
  let en = false;
  const o = makeNotices(() => ({ en: en }));
  o.api.allowNote({ host: 'a.test', filename: 'a.zip' });
  o.api.exeConfirm({ host: 'b.test', filename: 'b.exe' });
  en = true;
  const n = o.api.rerender();
  t('[6] 两条一起重画（返回 2）', n === 2, String(n));
  t('[6] 两条都不含汉字', !CN.test(txt('sf-allow-note')) && !CN.test(txt('sf-exe-confirm')),
    txt('sf-allow-note').slice(0, 40) + ' || ' + txt('sf-exe-confirm').slice(0, 40));
}

/* ------------------------------------------------------------------ 7. toast 不参与重画 */
{
  resetDom();
  let en = false;
  const o = makeNotices(() => ({ en: en }));
  o.api.toast('已加入黑名单：a.com');
  /* toast 没有 id（它用的是 class），所以这里按 class 取 —— 用 #sf-toast 会永远取到空串，
     断言就变成「空 === 空」的假绿。 */
  const readToast = function () {
    const el = doc.querySelector('.sf-toast');
    return el ? el.textContent : '';
  };
  const before = readToast();
  t('[7] toast 已显示（中文原句）', before.indexOf('已加入黑名单') === 0, before);
  en = true;
  o.api.rerender();
  t('[7] toast 文案不被重画改写（它是 2.6 秒的瞬时提示）', readToast() === before, readToast());
  t('[7] toast 仍然只有一个节点', doc.querySelectorAll('.sf-toast').length === 1);
}

/* ------------------------------------------------------------------ 8. 静态：主流程确实调了它 */
{
  const main = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
  t('[8] rerenderForLang 里调了 NOTICES.rerender()', /NOTICES\.rerender\(\)/.test(main));
  const at = main.indexOf('function rerenderForLang');
  const body = main.slice(at, main.indexOf('\n  function ', at + 10));
  const call = body.indexOf('NOTICES.rerender()');
  const early = body.indexOf('!lastResult || !lastResult.analyzed');
  t('[8] 重画排在「还没出结论就早退」之前（safe 页上的提示也要换语言）',
    call > 0 && early > 0 && call < early, 'call=' + call + ' early=' + early);
  const notices = fs.readFileSync(path.join(ROOT, 'src', 'app', 'content', 'notices', 'index.js'), 'utf8');
  t('[8] 收件箱出口暴露了 rerender', /rerender: rerender/.test(notices));
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
