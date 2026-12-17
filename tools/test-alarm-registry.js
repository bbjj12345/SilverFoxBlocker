#!/usr/bin/env node
'use strict';
/**
 * tools/test-alarm-registry.js —— 闹钟域（5.4）
 *
 * 守两件事：
 *   ① 分派语义与原实现等价：未登记的名字静默忽略、精确名优先于前缀、
 *      处理器抛错不被吞（原实现的 try/catch 是业务语义，必须留在处理器内部）；
 *   ② **OpenPhish 那个真实缺陷不再回来**：`alarms.create` 同名会取消并重建，
 *      MV3 的 SW 每次唤醒都重跑顶层代码 —— 无条件 create 会把 24h 倒计时
 *      一次次重置，日更实际可能永不触发。ensurePeriodic 必须「存在即不动」。
 *
 * 另有一组结构护栏，防止「加了闹钟忘了接」或「名字又分裂成两份」。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
// 5.12：三条「立即更新」消息搬到 src/app/handlers/community.js，
//   但 fireOnce(ALARM_NAMES.x) 这层仍在 background 的装配里 —— 断言读后台合集。
const SRC = require('./lib/bg-src.js').readAll();
const B = require(path.join(ROOT, 'bg', 'background-main.js'));
const A = B.ALARMS;

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}
function throws(fn) { try { fn(); return null; } catch (e) { return e; } }

/* ---------------------------------------------------------------- 1. 分派表 */
console.log('1) 分派表语义');
(function () {
  const reg = A.createAlarmRegistry();
  const got = [];
  reg.define('star', function (al) { got.push('exact:' + al.name); });
  reg.definePrefix('pre_', function (al) { got.push('prefix:' + al.name); });

  t('精确名命中', reg.dispatch({ name: 'star' }) === true && got.join('|') === 'exact:star', got);
  t('前缀名命中动态部分', reg.dispatch({ name: 'pre_42' }) === true && got[got.length - 1] === 'prefix:pre_42', got);
  t('未登记的名字静默忽略（返回 false）', reg.dispatch({ name: 'nobody' }) === false);
  t('null / 无 name 不抛错', reg.dispatch(null) === false && reg.dispatch({}) === false && reg.dispatch({ name: '' }) === false);
  t('名字不是字符串也能分派（转成字符串匹配）', reg.dispatch({ name: 123 }) === false);

  // 精确优先：即使前缀也能匹配到，也必须走精确那条
  const reg2 = A.createAlarmRegistry();
  const order = [];
  reg2.definePrefix('sfAdl', function () { order.push('prefix'); });
  reg2.define('sfAdlDaily', function () { order.push('exact'); });
  reg2.dispatch({ name: 'sfAdlDaily' });
  t('精确名优先于前缀（与注册顺序无关）', order.join('|') === 'exact', order);

  t('重复注册精确名直接抛错', !!throws(function () { reg.define('star', function () {}); }));
  t('重复注册前缀直接抛错', !!throws(function () { reg.definePrefix('pre_', function () {}); }));
  t('空名字 / 空处理器拒绝', !!throws(function () { reg.define('', function () {}); }) &&
    !!throws(function () { reg.define('x', null); }));

  // 处理器抛错必须冒泡：原实现每个监听器自己的 try/catch 是业务语义
  const reg3 = A.createAlarmRegistry();
  reg3.define('boom', function () { throw new Error('boom'); });
  t('处理器抛错不被吞（业务 catch 留在处理器内）', !!throws(function () { reg3.dispatch({ name: 'boom' }); }));

  t('names() / prefixes() 可用于核对接线', reg.names().indexOf('star') !== -1 && reg.prefixes().indexOf('pre_') !== -1);
})();

/* ---------------------------------------------------------------- 2. 调度 */
console.log('\n2) 调度：幂等是硬要求');
function fakeAlarms(seed) {
  const calls = { get: [], create: [], clear: [] };
  const existing = seed || {};
  return {
    calls: calls,
    get: function (name, cb) { calls.get.push(name); cb(existing[name] || null); },
    create: function (name, opt) { calls.create.push({ name: name, opt: opt }); },
    clear: function (name, cb) { calls.clear.push(name); if (cb) cb(); }
  };
}
(function () {
  // ★ 缺陷回归：闹钟已存在时，第二次（SW 再次唤醒）必须一次 create 都不发
  const fa = fakeAlarms({ sfOpenPhishDaily: { name: 'sfOpenPhishDaily' } });
  const sched = A.createAlarmScheduler({ alarms: fa, now: function () { return 1000; } });
  sched.ensurePeriodic('sfOpenPhishDaily', 1440);
  t('已存在 → 不重建（SW 反复唤醒不会重置 24h 倒计时）', fa.calls.create.length === 0, fa.calls);
  t('已存在时仍然读了一次状态', fa.calls.get.length === 1);

  // 不存在 → 建，且**不带** delayInMinutes（省略 ≠ 0，省略时首次触发在「一个周期后」）
  const fa2 = fakeAlarms();
  A.createAlarmScheduler({ alarms: fa2, now: function () { return 1000; } }).ensurePeriodic('sfXDaily', 1440);
  const c = fa2.calls.create[0] || {};
  t('不存在 → 创建周期闹钟', c.name === 'sfXDaily' && c.opt && c.opt.periodInMinutes === 1440, c);
  t('不传 firstDelay 时绝不写 delayInMinutes', c.opt && !('delayInMinutes' in c.opt), c.opt);

  // 带 firstDelay 才写
  const fa3 = fakeAlarms();
  A.createAlarmScheduler({ alarms: fa3, now: function () { return 1000; } }).ensurePeriodic('sfY', 360, 2);
  t('传了 firstDelay 才写 delayInMinutes', fa3.calls.create[0].opt.delayInMinutes === 2, fa3.calls.create[0].opt);

  // fireOnce：when = now + delay（原实现固定 +200ms，借一次性 alarm 让 SW 保活）
  const fa4 = fakeAlarms();
  A.createAlarmScheduler({ alarms: fa4, now: function () { return 5000; } }).fireOnce('sfManual', 200);
  t('fireOnce 用 when = now + 200', fa4.calls.create[0].name === 'sfManual' && fa4.calls.create[0].opt.when === 5200, fa4.calls.create);

  // 宿主缺失 / 抛错都不得崩
  const bad = A.createAlarmScheduler({ alarms: { get: function () { throw new Error('x'); }, create: function () { throw new Error('y'); } } });
  let ok = true;
  try { bad.ensurePeriodic('a', 1); bad.fireOnce('b', 1); } catch (e) { ok = false; }
  t('宿主抛错不冒泡（与原 try/catch 一致）', ok);
  const none = A.createAlarmScheduler({});
  let ok2 = true;
  try { none.ensurePeriodic('a', 1); none.fireOnce('b', 1); none.cancel('c'); } catch (e) { ok2 = false; }
  t('没有 alarms 端口时全部静默', ok2);
})();

/* ---------------------------------------------------------------- 3. 结构护栏 */
console.log('\n3) 结构护栏（防「加了闹钟忘了接」「名字又分裂」）');
(function () {
  const listeners = (SRC.match(/PF\.alarms\.onAlarm\.addListener/g) || []).length;
  t('全局只有一个 onAlarm 监听器（下沉前是 5 个）', listeners === 1, listeners);

  t('background.js 里不再直接调 alarms.create / alarms.get（全走 scheduler）',
    SRC.indexOf('PF.alarms.create') === -1 && SRC.indexOf('PF.alarms.get') === -1);

  // 名字只允许出现在 ALARM_NAMES 一处
  const names = ['sfOpenPhishDaily', 'sfOpenPhishManual', 'sfPhishDestroyDaily', 'sfPhishDestroyManual',
    'sfHaGeZiDaily', 'sfHaGeZiManual', 'sfAdlDaily', 'sfAdlManual_',
    // 2026-12-14：暂停待确认的兜底闹钟
    'sfDlHoldExpire'];
  const dup = names.filter(function (n) { return SRC.split("'" + n + "'").length - 1 !== 1; });
  t('9 个名字字面量各只出现一次（统一真源 ALARM_NAMES）', dup.length === 0, dup);

  // 每个每日闹钟都必须「既建又接」；每个手动闹钟必须「可建可接」
  const daily = ['opDaily', 'pdDaily', 'hgDaily', 'adlDaily'];
  const missingCreate = daily.filter(function (k) { return SRC.indexOf('ensurePeriodic(ALARM_NAMES.' + k) === -1; });
  t('四个每日闹钟都经 ensurePeriodic 创建（幂等）', missingCreate.length === 0, missingCreate);

  const missingDefine = daily.filter(function (k) { return SRC.indexOf('define(ALARM_NAMES.' + k) === -1; });
  t('四个每日闹钟都登记了处理器', missingDefine.length === 0, missingDefine);

  const manual = ['opManual', 'pdManual', 'hgManual'];
  const missManualCreate = manual.filter(function (k) { return SRC.indexOf('fireOnce(ALARM_NAMES.' + k) === -1; });
  const missManualDefine = manual.filter(function (k) { return SRC.indexOf('define(ALARM_NAMES.' + k) === -1; });
  t('三个手动闹钟都可建（fireOnce）且都有人接', missManualCreate.length === 0 && missManualDefine.length === 0,
    missManualCreate.concat(missManualDefine));

  t('AdBlock 手动闹钟走前缀匹配（动态名 sfAdlManual_<id>）',
    SRC.indexOf('definePrefix(ALARM_NAMES.adlManualPrefix') !== -1 &&
    /fireOnce\(ALARM_NAMES\.adlManualPrefix \+ \w+/.test(SRC));

  // 自动更新域的两个闹钟也必须进同一张表（不允许又开一个监听器）
  t('自动更新的两个闹钟也进了同一张表',
    SRC.indexOf('ALARM_REG.define(SF_AUTO_VER_ALARM') !== -1 && SRC.indexOf('ALARM_REG.define(SF_AUTO_CLOUD_ALARM') !== -1);

  // 兜底：runtime 层面表里不能有重复登记（装配时会抛错，这里静态再核一次）
  const defs = (SRC.match(/ALARM_REG\.define\(/g) || []).length;
  const prefixes = (SRC.match(/ALARM_REG\.definePrefix\(/g) || []).length;
  t('登记点数量与预期一致（4 每日 + 3 手动 + 2 自动更新 + 1 下载期限 = 10 个精确，1 个前缀）', defs === 10 && prefixes === 1, { defs: defs, prefixes: prefixes });
})();

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
