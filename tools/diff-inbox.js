// diff-inbox.js —— 5.27 消息收件箱外移的差分测试
//
// 旧实现：从 .bak 里**原文切出** content/content.js（上一轮产物）的 4566-4679 行
//   （那一条 137 行的 onMessage if 长链，esbuild 产物里标识符没被压缩，可直接切）；
// 新实现：src/app/content/inbox/index.js（type → 处理函数的表）。
//
// 比的是**端口调用序列**：同一组消息喂给两侧，把「调了哪个端口、参数是什么、
// 返回值是什么」逐条记下来对比。这条链最容易的回归是「某个消息还在、但字段少传一个」
// 或「某个分支悄悄多返回 true 把通道挂住」—— 两者都不会报错，只会静默失效。
//
// 覆盖：16 个已注册类型的各形态（有/无文件名、stage/reason 分支、hosts 空/非空、
//   count 数字/字符串/缺省、exe-confirm 全字段与默认值），外加 3 个畸形输入
//   （null / 无 type / 未知 type），以及「无 try 的分支抛错要冒泡」这一条行为差异。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_0053_step5_26_dialogs_observers', 'content', 'content.js');
const OLD_FROM = 4566, OLD_TO = 4679;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v === undefined ? '__undef__' : v);

const OLD = (function () {
  const lines = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  const body = lines.slice(OLD_FROM - 1, OLD_TO).join('\n');
  // 切片必须首末行对得上 —— 行号是从这个文件自己量的，改过 .bak 就会错位
  if (!/^runtime\.onMessage\.addListener\(/.test(body.trim())) throw new Error('切片首行不是收件箱注册');
  if (!/\}\);$/.test(body.trim())) throw new Error('切片末行不是 });');
  return body;
})();

/* ---------------------------------------------------------------- 记录器 */

/**
 * 两侧共用的「端口实现」。
 * @param {Array} log  调用日志（端口名 + 参数）
 * @param {Object} opt 抛错开关：simulate 里哪个端口要炸
 */
function mkPorts(log, opt) {
  opt = opt || {};
  const boom = (name, args) => {
    if (opt.throwOn === name) throw new Error('boom:' + name);
    log.push([name].concat(args.map((x) => (x === undefined ? '__undef__' : x))));
  };
  return {
    showToast: (msg, force) => boom('toast', force === undefined ? [msg] : [msg, force]),
    showDownloadBlocked: (host, o) => boom('downloadBlocked', [host, o]),
    showExtDlConfirm: (host, o) => boom('extDlConfirm', [host, o]),
    showExeConfirmBar: (o) => boom('exeConfirm', [o]),
    showAllowNote: (o) => boom('allowNote', [o]),
    CLOUD_REV: { receive: (m) => boom('cloudUpdate', [m]) },
    // SFBI 在真实代码里按当前语言二选一；差分只关心「同一句话传给了谁」，
    // 所以这里取中文（与旧实现同参时结果必然相同）。
    SFBI: (zh) => zh
  };
}

/* ---------------------------------------------------------------- 旧侧 */

function bootOld(msgList, opt) {
  const log = [];
  const ports = mkPorts(log, opt);
  const state = { lastResult: { analyzed: true, level: 'safe', n: 7 } };
  let listener = null;
  const ctx = vm.createContext({
    runtime: { onMessage: { addListener(fn) { listener = fn; } } },
    location: { hostname: 'evil.test' },
    lastResult: state.lastResult,
    showToast: ports.showToast,
    showDownloadBlocked: ports.showDownloadBlocked,
    showExtDlConfirm: ports.showExtDlConfirm,
    showExeConfirmBar: ports.showExeConfirmBar,
    showAllowNote: ports.showAllowNote,
    CLOUD_REV: ports.CLOUD_REV,
    SFBI: ports.SFBI
  });
  vm.runInContext(OLD, ctx);
  if (!listener) throw new Error('旧实现没有注册 listener');
  const responses = [];
  const rets = [];
  for (const m of msgList) {
    let threw = null;
    let ret;
    try {
      ret = listener(m.msg, { id: 'sender' }, (r) => responses.push(r));
    } catch (e) { threw = String(e && e.message); }
    rets.push(threw ? 'THREW:' + threw : (ret === undefined ? '__undef__' : ret));
  }
  return { log, responses, rets };
}

/* ---------------------------------------------------------------- 新侧 */

async function bootNew(msgList, opt) {
  const mod = await import(pathToFileURL(path.join(ROOT, 'src', 'app', 'content', 'inbox', 'index.js')).href);
  const log = [];
  const ports = mkPorts(log, opt);
  let listener = null;
  const inbox = mod.createInbox({
    runtime: { onMessage: { addListener(fn) { listener = fn; } } },
    hostname: () => 'evil.test',
    getLastResult: () => ({ analyzed: true, level: 'safe', n: 7 }),
    toast: ports.showToast,
    downloadBlocked: ports.showDownloadBlocked,
    extDlConfirm: ports.showExtDlConfirm,
    exeConfirm: ports.showExeConfirmBar,
    allowNote: ports.showAllowNote,
    cloudUpdate: ports.CLOUD_REV.receive,
    bilingual: ports.SFBI
  });
  inbox.install();
  if (!listener) throw new Error('新实现没有注册 listener');
  const responses = [];
  const rets = [];
  for (const m of msgList) {
    let threw = null;
    let ret;
    try {
      ret = listener(m.msg, { id: 'sender' }, (r) => responses.push(r));
    } catch (e) { threw = String(e && e.message); }
    rets.push(threw ? 'THREW:' + threw : (ret === undefined ? '__undef__' : ret));
  }
  return { log, responses, rets, inbox };
}

/* ---------------------------------------------------------------- 用例 */

const MSGS = [
  // 1. 唯一要同步回话的
  { name: 'sf-getStatus', msg: { type: 'sf-getStatus' } },

  // 2. 后台推拦截
  { name: 'sf-download-blocked', msg: { type: 'sf-download-blocked', url: 'https://evil.test/a.exe' } },
  { name: 'sf-download-blocked(无 url)', msg: { type: 'sf-download-blocked' } },
  { name: 'sf-dl-ext-blocked', msg: { type: 'sf-dl-ext-blocked', url: 'https://evil.test/setup.zip', filename: 'setup.zip' } },
  { name: 'sf-download-allow-failed', msg: { type: 'sf-download-allow-failed' } },

  // 3. 分析期暂停
  { name: 'sf-dl-checking(带文件名)', msg: { type: 'sf-dl-checking', filename: '工具.exe' } },
  { name: 'sf-dl-checking(无文件名)', msg: { type: 'sf-dl-checking' } },

  // 4. 自动下载被拦：reason 两分支 × 文件名有无
  { name: 'sf-auto-dl-blocked(analysis+名字)', msg: { type: 'sf-auto-dl-blocked', reason: 'analysis', filename: 'a.msi' } },
  { name: 'sf-auto-dl-blocked(其它原因无名字)', msg: { type: 'sf-auto-dl-blocked', reason: 'gesture' } },

  // 5. 被下载器接走：stage 两分支
  { name: 'sf-dl-taken-over(complete)', msg: { type: 'sf-dl-taken-over', stage: 'complete', filename: 'x.dmg' } },
  { name: 'sf-dl-taken-over(未完成)', msg: { type: 'sf-dl-taken-over', stage: 'started' } },

  // 6. 确认条 / 放行提示
  { name: 'sf-exe-confirm(全字段)', msg: { type: 'sf-exe-confirm', url: 'https://evil.test/a.exe', host: 'cdn.evil.test', filename: 'a.exe', reason: 'ext', siteFirst: true } },
  { name: 'sf-exe-confirm(仅 type，走默认值)', msg: { type: 'sf-exe-confirm' } },
  { name: 'sf-allow-note', msg: { type: 'sf-allow-note', host: 'evil.test', filename: 'b.zip', reason: 'gesture' } },

  // 7. 分析期挂起三态：count 数字 / 字符串 / 缺省
  { name: 'sf-held-dropped(3)', msg: { type: 'sf-held-dropped', count: 3 } },
  { name: 'sf-held-resumed("2")', msg: { type: 'sf-held-resumed', count: '2' } },
  { name: 'sf-held-timeout(缺省)', msg: { type: 'sf-held-timeout' } },

  // 8. 三个「已记录域名」提示
  { name: 'sf-resolver-hit', msg: { type: 'sf-resolver-hit', host: 'hidden.evil.test' } },
  { name: 'sf-payload-learned(2 个)', msg: { type: 'sf-payload-learned', hosts: ['a.test', 'b.test'] } },
  { name: 'sf-payload-learned(空)', msg: { type: 'sf-payload-learned', hosts: [] } },
  { name: 'sf-dl-learned', msg: { type: 'sf-dl-learned', host: 'dl.evil.test' } },

  // 9. 云端名单
  { name: 'sf-cloud-lists-updated', msg: { type: 'sf-cloud-lists-updated', black: ['a'], white: [], updated: 1 } },

  // 10. 畸形输入：不许抛、不许乱调端口
  { name: 'null', msg: null },
  { name: '无 type', msg: { foo: 1 } },
  { name: 'type 非字符串', msg: { type: 42 } },
  { name: '未知 type', msg: { type: 'sf-not-a-thing' } }
];

(async function main() {
  console.log('=== diff-inbox.js · 5.27 收件箱外移差分 ===\n');

  /* ---------- A. 全量调用序列 ---------- */
  const o = bootOld(MSGS, {});
  const n = await bootNew(MSGS, {});

  t('[A] 端口调用次数一致（' + o.log.length + ' 次）', o.log.length === n.log.length, '旧=' + o.log.length + ' 新=' + n.log.length);
  let firstDiff = -1;
  for (let i = 0; i < Math.max(o.log.length, n.log.length); i++) {
    if (j(o.log[i]) !== j(n.log[i])) { firstDiff = i; break; }
  }
  t('[A] 逐条调用（端口名 + 全部参数）一致', firstDiff < 0,
    firstDiff < 0 ? '' : '第 ' + firstDiff + ' 条：旧=' + j(o.log[firstDiff]) + ' 新=' + j(n.log[firstDiff]));
  t('[A] 回话一致（只有 getStatus 一条）', j(o.responses) === j(n.responses), '旧=' + j(o.responses) + ' 新=' + j(n.responses));
  t('[A] 返回值一致（仅 getStatus 为 true，其余 undefined）', j(o.rets) === j(n.rets), '旧=' + j(o.rets) + ' 新=' + j(n.rets));

  /* ---------- B. 每条消息单独归位（防止「串台」被总量掩盖） ---------- */
  for (const c of MSGS) {
    const oo = bootOld([c], {});
    const nn = await bootNew([c], {});
    t('[B] ' + c.name + ' → ' + (oo.log.length ? oo.log[0][0] : '（无端口调用）'),
      j(oo.log) === j(nn.log) && j(oo.rets) === j(nn.rets),
      '旧=' + j(oo.log) + j(oo.rets) + ' 新=' + j(nn.log) + j(nn.rets));
  }

  /* ---------- C. 没 try 的分支：异常必须照样冒泡 ---------- */
  {
    const oc = bootOld([{ msg: { type: 'sf-download-blocked', url: 'https://evil.test/a.exe' } }], { throwOn: 'downloadBlocked' });
    const nc = await bootNew([{ msg: { type: 'sf-download-blocked', url: 'https://evil.test/a.exe' } }], { throwOn: 'downloadBlocked' });
    t('[C] sf-download-blocked 抛错时两侧都冒泡（旧实现这一支没有 try）',
      /^THREW:boom:downloadBlocked$/.test(oc.rets[0]) && /^THREW:boom:downloadBlocked$/.test(nc.rets[0]),
      '旧=' + oc.rets[0] + ' 新=' + nc.rets[0]);
  }
  {
    const oc = bootOld([{ msg: { type: 'sf-dl-checking', filename: 'x.exe' } }], { throwOn: 'toast' });
    const nc = await bootNew([{ msg: { type: 'sf-dl-checking', filename: 'x.exe' } }], { throwOn: 'toast' });
    t('[C] sf-dl-checking 抛错时两侧都吞掉（这一支本来就有 try）',
      oc.rets[0] === '__undef__' && nc.rets[0] === '__undef__',
      '旧=' + oc.rets[0] + ' 新=' + nc.rets[0]);
  }
  {
    const oc = bootOld([{ msg: { type: 'sf-cloud-lists-updated', black: [] } }], { throwOn: 'cloudUpdate' });
    const nc = await bootNew([{ msg: { type: 'sf-cloud-lists-updated', black: [] } }], { throwOn: 'cloudUpdate' });
    t('[C] sf-cloud-lists-updated 抛错时两侧都冒泡（这一支也没有 try）',
      /^THREW:/.test(oc.rets[0]) && /^THREW:/.test(nc.rets[0]), '旧=' + oc.rets[0] + ' 新=' + nc.rets[0]);
  }

  /* ---------- D. 表结构：17 个类型，一个不多一个不少 ---------- */
  {
    const nn = await bootNew([], {});
    const keys = Object.keys(nn.inbox._handlers).sort();
    t('[D] 消息表恰好 17 个类型', keys.length === 17, keys.join(', '));
    // 旧实现里真实注册过的 16 个 type（写死一份，防止「表里少了但样本也没测」的假绿）
    //   2026-12-14 新增第 17 个 sf-dl-timeout-cancelled（暂停确认条 30 秒到点后的结果），旧实现没有它。
    const EXPECTED = [
      'sf-getStatus', 'sf-download-blocked', 'sf-dl-ext-blocked', 'sf-download-allow-failed',
      'sf-dl-checking', 'sf-auto-dl-blocked', 'sf-dl-taken-over', 'sf-exe-confirm',
      'sf-allow-note', 'sf-held-dropped', 'sf-held-resumed', 'sf-held-timeout',
      'sf-resolver-hit', 'sf-payload-learned', 'sf-dl-learned', 'sf-cloud-lists-updated',
      'sf-dl-timeout-cancelled'
    ].sort();
    t('[D] 17 个 type 与旧实现逐一对应（缺一或多一都算错）', j(keys) === j(EXPECTED),
      '缺=' + EXPECTED.filter((k) => keys.indexOf(k) < 0).join(',') +
      ' 多=' + keys.filter((k) => EXPECTED.indexOf(k) < 0).join(','));
  }

  /* ---------- E. 未知消息不得被当成已知消息处理 ---------- */
  {
    const nn = await bootNew([{ msg: { type: 'sf-getStatusX' } }, { msg: { type: 'constructor' } }, { msg: { type: '__proto__' } }], {});
    t('[E] 未知 type / 原型链上的键都不会被调用', nn.log.length === 0 && nn.responses.length === 0,
      '调用=' + j(nn.log));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
