#!/usr/bin/env node
'use strict';
/**
 * tools/test-msg-schema.js —— 第 5 步 5.1 / 5.2 的守护测试
 *
 * 盯住四件会「悄悄失守」的事：
 *   1) 新增 msg.type 没登记进 Schema（老问题：三个监听器各认一半，加一条要改多处）；
 *   2) 又挂了第二个 runtime.onMessage 监听器（路由表形同虚设）；
 *   3) 路由注册没覆盖全部入站 type（某条消息永远收不到）；
 *   4) importScripts 漏了 bg/background-main.js，或它没排在最后。
 * 另外用真实 bundle 跑一遍 dispatch，锁住「异步消息 return true、未知 type 不回话」。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
// 5.4：闸门状态机的三个 sf-held-* 出站消息已下沉到领域层，断言按归属查两处源码。
const ALL_SRC = SRC
  + fs.readFileSync(path.join(ROOT, 'src/domain/download/analysis-gate.js'), 'utf8')
  // 5.5：六个 sf-*-updated/progress 出站消息已随情报源下沉到 src/app/intel/sources/**
  + fs.readdirSync(path.join(ROOT, 'src/app/intel/sources'))
      .filter(function (f) { return /\.js$/.test(f); })
      .map(function (f) { return fs.readFileSync(path.join(ROOT, 'src/app/intel/sources', f), 'utf8'); })
      .join('\n')
  // 5.7：拦截动作的七条出站消息（sf-dl-checking / sf-auto-dl-blocked / sf-exe-confirm /
  //   sf-dl-taken-over / sf-download-blocked / sf-dl-ext-blocked / sf-dl-learned / sf-allow-note）
  //   已随动作下沉到 src/app/download/**，消息形状集中在 notify.js。
  + fs.readdirSync(path.join(ROOT, 'src/app/download'))
      .filter(function (f) { return /\.js$/.test(f); })
      .map(function (f) { return fs.readFileSync(path.join(ROOT, 'src/app/download', f), 'utf8'); })
      .join('\n')
  // 5.20：sf-resolver-hit（探测命中通知发起页）随解析器跟随下沉到 src/app/resolver/follow.js
  + fs.readFileSync(path.join(ROOT, 'src/app/resolver/follow.js'), 'utf8')
  // 5.12：九组消息处理搬到 src/app/handlers/**，出站回推也随之下沉
  //   （例如 sf-payload-learned 现在在 handlers/download.js 里发）
  + (fs.existsSync(path.join(ROOT, 'src/app/handlers'))
      ? fs.readdirSync(path.join(ROOT, 'src/app/handlers'))
          .filter(function (f) { return /\.js$/.test(f); })
          .map(function (f) { return fs.readFileSync(path.join(ROOT, 'src/app/handlers', f), 'utf8'); })
          .join('\n')
      : '');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

/*
 * 5.12：消息处理开始按 handler 分组搬出 background.js。
 * 扫描范围必须跟着走 —— 否则「源码里没有这个分支」会被误判成「表里有失效类型」。
 * 每个来源单独扫描（分组标记在文件内生效，新文件第一行就是自己的标记）。
 */
const HANDLER_DIR = path.join(ROOT, 'src/app/handlers');
const HANDLER_FILES = fs.existsSync(HANDLER_DIR)
  ? fs.readdirSync(HANDLER_DIR).filter(function (f) { return /\.js$/.test(f); }).sort()
  : [];
const SOURCES = [{ name: 'background.js', raw: SRC }].concat(
  HANDLER_FILES.map(function (f) {
    return { name: 'src/app/handlers/' + f, raw: fs.readFileSync(path.join(HANDLER_DIR, f), 'utf8') };
  })
);
const { scan: scanSrc } = require('./lib/js-scan.js');
const NC_SOURCES = SOURCES.map(function (x) { return { name: x.name, raw: x.raw, nc: scanSrc(x.raw, { keepStrings: true }) }; });

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 1. Schema 自身 */
const M = BG.MSG;
ok('入站消息 37 条', M.INBOUND_TYPES.length === 37, String(M.INBOUND_TYPES.length));
ok('出站消息 21 条', M.OUTBOUND_TYPES.length === 21, String(M.OUTBOUND_TYPES.length));
ok('入站无重复', new Set(M.INBOUND_TYPES).size === M.INBOUND_TYPES.length);
ok('出站无重复', new Set(M.OUTBOUND_TYPES).size === M.OUTBOUND_TYPES.length);
ok('INBOUND 全部 async 字段已登记', M.INBOUND.every(function (e) { return typeof e.async === 'boolean' && !!e.domain; }));
ok('OUTBOUND 全部带 domain', M.OUTBOUND.every(function (e) { return e.dir === 'out' && !!e.domain; }));
ok('BY_TYPE 与 ALL 同长度', Object.keys(M.BY_TYPE).length === M.ALL.length);

/* ---------------------------------------------------------------- 2. 源码里的 msg.type 全在表内 */
const used = [];
for (const src of NC_SOURCES) {
  for (const m of src.nc.matchAll(/msg\.type === '([^']+)'/g)) used.push(m[1]);
}
const usedSet = Array.from(new Set(used)).sort();
ok('源码确实有消息分支（非空跑护栏）', usedSet.length >= 30, String(usedSet.length));
const missing = usedSet.filter(function (t) { return M.INBOUND_TYPES.indexOf(t) === -1; });
ok('源码所有 msg.type 分支都已登记', missing.length === 0, missing.join(', '));
const stale = M.INBOUND_TYPES.filter(function (t) { return usedSet.indexOf(t) === -1; });
ok('Schema 没有已失效的入站类型', stale.length === 0, stale.join(', '));

/* ---------------------------------------------------------------- 3. 出站消息确实被发送 */
const outboundMissing = M.OUTBOUND_TYPES.filter(function (t) { return ALL_SRC.indexOf("'" + t + "'") === -1; });
ok('Schema 的出站类型都能在后台源码或领域层找到', outboundMissing.length === 0, outboundMissing.join(', '));

/* ------------------------------------------------- 3b. 处理组（handler）双向锁定（5.12） */
/*
 * 为什么需要这一节：入站表原来只回答「这条消息属于哪个域」，不回答「哪段代码动手」。
 *   而 background.js 里 intel 域的消息被拆成四段散落在 680 行里 —— 按 domain 猜会搬错。
 *   所以 5.12 加了 handler 字段，并在源码里用独占一行的 `// >>> handler: <name>` 分段。
 *   下面四条把「表」与「源码」双向锁死：既防漏登记，也防标错段。
 */
const { scan } = require('./lib/js-scan.js');
const SRC_NC = scan(SRC, { keepStrings: true });   // 去注释（等长，位置可互换）

ok('每条入站消息都登记了 handler', M.INBOUND.every(function (e) { return typeof e.handler === 'string' && !!e.handler; }));
{
  const bad = M.INBOUND.filter(function (e) { return M.HANDLERS.indexOf(e.handler) === -1; })
    .map(function (e) { return e.type + '→' + e.handler; });
  ok('handler 值都在白名单内', bad.length === 0, bad.join(', '));
}
ok('每个处理组至少负责一条消息',
  M.HANDLERS.every(function (h) { return (M.BY_HANDLER[h] || []).length > 0; }),
  M.HANDLERS.filter(function (h) { return !(M.BY_HANDLER[h] || []).length; }).join(','));
ok('处理组分组合计 = 入站总数',
  M.HANDLERS.reduce(function (a, h) { return a + M.BY_HANDLER[h].length; }, 0) === M.INBOUND_TYPES.length,
  String(M.HANDLERS.reduce(function (a, h) { return a + M.BY_HANDLER[h].length; }, 0)));

{
  // 逐条 `msg.type === 'x'` 找它前面最近的 `// >>> handler:` 标记。
  // ⚠️ 标记本身就是注释，必须从**原文**取（去注释版本里它被抹成空格了）；
  //    `msg.type` 则必须从**去注释**版本取（源码里有一段被 /* */ 注释掉的旧实现）。
  //    5.12 起逐个来源文件独立扫描：分组标记只在文件内生效，新文件第一行就是自己的标记。
  const markRe = /^\s*\/\/ >>> handler: ([a-z-]+)\s*$/;
  const typeRe = /msg\.type === '([^']+)'/;
  const assigned = {};       // handler -> Set(type)
  const seenMarks = {};
  const errors = [];

  for (const source of NC_SOURCES) {
    const rawLines = source.raw.split(/\r?\n/);
    const lines = source.nc.split(/\r?\n/);
    ok('去注释扫描与原文行数一致：' + source.name, rawLines.length === lines.length,
      rawLines.length + ' vs ' + lines.length);

    let cur = null;
    for (let i = 0; i < lines.length; i++) {
      const mk = rawLines[i].match(markRe);
      if (mk) { cur = mk[1]; seenMarks[mk[1]] = true; continue; }
      const tm = lines[i].match(typeRe);
      if (!tm) continue;
      const type = tm[1];
      if (!M.BY_TYPE[type] || M.BY_TYPE[type].dir !== 'in') continue;
      if (!cur) { errors.push(source.name + ':' + type + ' 之前没有分组标记'); continue; }
      const want = M.BY_TYPE[type].handler;
      if (want !== cur) { errors.push(source.name + ':' + type + ' 归属 ' + cur + '，表里是 ' + want); continue; }
      if (!assigned[cur]) assigned[cur] = Object.create(null);
      assigned[cur][type] = true;
    }
  }

  ok('源码里每个入站分支都有正确的分组标记（且与表一致）', errors.length === 0, errors.slice(0, 5).join(' | '));
  ok('每个处理组在源码里至少出现一次标记',
    M.HANDLERS.every(function (h) { return !!seenMarks[h]; }),
    M.HANDLERS.filter(function (h) { return !seenMarks[h]; }).join(','));

  const mismatch = [];
  M.HANDLERS.forEach(function (h) {
    const inSrc = Object.keys(assigned[h] || {}).sort().join(',');
    const inTable = (M.BY_HANDLER[h] || []).slice().sort().join(',');
    if (inSrc !== inTable) mismatch.push(h + ': 源码[' + inSrc + '] 表[' + inTable + ']');
  });
  ok('每个处理组「源码里实现的消息」与「表里登记的消息」完全一致', mismatch.length === 0, mismatch.join(' | '));
}

/* ------------------------------------------------- 3c. async 口径 = 实现是否 return true（5.12） */
/*
 * 表里的 async 是「是否保持 sendResponse 通道」的唯一文档来源。
 *   它一旦与实现漂移，后来者按表改代码就会把「异步回执」改成「同步回执」
 *   —— 表现是设置页点了按钮却没反应（通道提前关闭，响应被丢弃）。
 *   这里逐分支切片核对：分支体里有独立 `return true;` ⇔ 表里 async === true。
 */
{
  const drift = [];
  let scanned = 0;
  for (const source of NC_SOURCES) {
    const lines = source.nc.split(/\r?\n/);
    const hit = [];
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/msg\.type === '([^']+)'/);
      if (m) hit.push([i, m[1]]);
    }
    for (let k = 0; k < hit.length; k++) {
      const start = hit[k][0];
      const end = (k + 1 < hit.length) ? hit[k + 1][0] : lines.length;
      const body = lines.slice(start, end).join('\n');
      const keeps = /return true;/.test(body);
      const e = M.BY_TYPE[hit[k][1]];
      if (!e || e.dir !== 'in') continue;
      scanned++;
      if (e.async !== keeps) drift.push(source.name + ':' + hit[k][1] + '：表 async=' + e.async + '，实现 return true=' + keeps);
    }
  }
  ok('每条消息的 async 口径都与实现一致', drift.length === 0, drift.join(' | '));
  ok('护栏：确实扫到了全部入站分支', scanned === M.INBOUND_TYPES.length,
    scanned + ' vs ' + M.INBOUND_TYPES.length);
}

/* ---------------------------------------------------------------- 4. 单一监听器 */
const listeners = SRC.split(/\r?\n/).filter(function (l) {
  const s = l.trim();
  return s.indexOf('PF.runtime.onMessage.addListener(') === 0 && s.indexOf('//') !== 0;
});
ok('runtime.onMessage.addListener 只有一处（注释不算）', listeners.length === 1, String(listeners.length));
ok('唯一监听器只做 dispatch', /PF\.runtime\.onMessage\.addListener\(function \(msg, sender, sendResponse\) \{\s*return MSG_ROUTER\.dispatch\(msg, sender, sendResponse\);/.test(SRC));
{
  // 5.12 收尾：九组全部按 MSG.BY_HANDLER['x'] 注册 —— types 只有消息表一处真源。
  //   少一组 = 那组消息永远收不到；同一组多注册一次 = 一条消息被处理两遍（会双写状态）。
  const regs = Array.from(SRC.matchAll(/MSG_ROUTER\.register\(MSG\.BY_HANDLER\['([a-z-]+)'\]/g))
    .map(function (m) { return m[1]; });
  const badRegs = regs.filter(function (h) { return M.HANDLERS.indexOf(h) === -1; });
  ok('按 handler 注册的处理组都在白名单内', badRegs.length === 0, badRegs.join(','));
  ok('九组各注册恰好一次',
    regs.length === M.HANDLERS.length && regs.slice().sort().join(',') === M.HANDLERS.slice().sort().join(','),
    regs.join(','));
  const covered = regs.reduce(function (a, h) { return a + (M.BY_HANDLER[h] || []).length; }, 0);
  ok('九组注册合计覆盖全部入站类型', covered === M.INBOUND_TYPES.length,
    covered + ' vs ' + M.INBOUND_TYPES.length);
  // 拆分前的「一把抓」注册不能再出现：它一旦回潮，表就不再是唯一真源
  ok('不再存在 LEGACY_MSG_TYPES 大注册', SRC.indexOf('LEGACY_MSG_TYPES') === -1);
}
const auto = M.INBOUND.filter(function (e) { return e.domain === 'auto-update'; }).length;
ok('auto-update 仍是 4 条', auto === 4, String(auto));
ok('auto-update 四条全部 async', M.INBOUND.filter(function (e) { return e.domain === 'auto-update'; })
  .every(function (e) { return e.async === true; }));

/* ---------------------------------------------------------------- 5. 加载链 */
const imp = SRC.match(/importScripts\(([^)]*)\)/);
ok('importScripts 存在', !!imp);
const names = imp ? Array.from(imp[1].matchAll(/'([^']+)'/g)).map(function (m) { return m[1]; }) : [];
ok('bg/background-main.js 已加入 importScripts', names.indexOf('bg/background-main.js') !== -1, names.join(','));
ok('bg/background-main.js 排在最后（全局数据源先就绪）',
  names[names.length - 1] === 'bg/background-main.js', names[names.length - 1]);
ok('rules/platform.js 仍排第一', names[0] === 'rules/platform.js', names[0]);
ok('产物文件存在', fs.existsSync(path.join(ROOT, 'bg', 'background-main.js')));

/* ---------------------------------------------------------------- 6. router 行为（真实 bundle） */
const R = BG.createMessageRouter();
let syncHit = 0, asyncHit = 0, unknown = '';
R.register(['sf-gesture'], function (msg, sender, respond) { syncHit++; respond({ ok: true }); });
R.register(['SF_AUTO_CHECK_NOW'], function () { asyncHit++; return true; });
const r1 = R.dispatch({ type: 'sf-gesture' }, {}, function () {});
ok('同步 handler 不保持通道', r1 === false && syncHit === 1);
const r2 = R.dispatch({ type: 'SF_AUTO_CHECK_NOW' }, {}, function () {});
ok('异步 handler 返回 true', r2 === true && asyncHit === 1);
ok('无 type 的消息直接忽略', R.dispatch({}, {}, function () {}) === false && R.dispatch(null, {}, function () {}) === false);
const R2 = BG.createMessageRouter({ onUnknown: function (t) { unknown = t; } });
ok('未知 type 不回话且可观测', R2.dispatch({ type: 'sf-not-in-schema' }, {}, function () {}) === false && unknown === 'sf-not-in-schema');
ok('未登记在 Schema 的 type 不能注册', (function () {
  try { R2.register(['totally-unknown'], function () {}); return false; } catch (e) { return true; }
})());

/* ---------------------------------------------------------------- 7. 去抖 */
let sent = [];
const deb = BG.createDebouncedBroadcast(function (m) { sent.push(m); }, 1);
deb({ n: 1 }); deb({ n: 2 }); deb({ n: 3 });
setTimeout(function () {
  ok('广播去抖只发最后一条', sent.length === 1 && sent[0].n === 3, JSON.stringify(sent));
  console.log((fail ? 'FAIL' : 'PASS') + ' 消息 Schema / 路由：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
}, 30);
