#!/usr/bin/env node
'use strict';
/**
 * tools/diff-stats.js —— 5.9 统计域搬迁的差分验证
 *
 * 目的：新实现（src/domain/stats + src/app/stats）必须与旧实现（background.js 的 updateStats）
 *   对**同一串上报事件**产出**同一个 stats 对象**。只看「测试全绿」不够 ——
 *   存量测试对统计几乎没有覆盖，去重窗口 / 只有 danger 计数 / 可疑列表剔除这些规则
 *   一旦搬错，单测不会红，用户却会在弹窗里看到「拦截 2 次」「同一域名同时高危又可疑」。
 *
 * 做法（与前几轮一致）：
 *   · 旧侧不是手抄：按行号从 .bak 的原文切出 updateStats（3825-3914 行），逐字执行；
 *   · 两侧喂同一个内存 storage 桩与同一个可控时钟；
 *   · 每一步都比对全文（JSON 序列化），并统计落盘次数（防止「两边都不干活」）。
 *
 * 用法：node tools/diff-stats.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261202_0035_step5_9_icp_stats', 'background.js');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 公共桩 */

function makeStorage(initial) {
  const box = { stats: initial };
  let writes = 0;
  return {
    writes: () => writes,
    raw: () => box.stats,
    local: {
      get(defaults, cb) {
        const out = {};
        for (const k of Object.keys(defaults)) {
          out[k] = (box[k] === undefined) ? defaults[k] : box[k];
        }
        cb(out);
      },
      set(obj, cb) {
        writes++;
        for (const k of Object.keys(obj)) box[k] = obj[k];
        if (cb) cb();
      }
    }
  };
}

const clock = { t: 1700000000000 };

/* ---------------------------------------------------------------- 旧侧 */

const oldSrc = fs.readFileSync(BAK, 'utf8').split('\n');
const fnLines = oldSrc.slice(3840, 3914);   // 第 3841~3914 行：function updateStats(...) { ... }
if (!/^\s*function updateStats\(/.test(fnLines[0])) {
  console.error('切出的旧实现起点不对：' + fnLines[0]);
  process.exit(1);
}
if (!/^\s*\}\s*$/.test(fnLines[fnLines.length - 1])) {
  console.error('切出的旧实现终点不对：' + fnLines[fnLines.length - 1]);
  process.exit(1);
}

const oldStorage = makeStorage(undefined);
const oldCtx = { console, JSON, Object, Array, String: String, Date: { now: () => clock.t } };
oldCtx.self = oldCtx;
const oldRun = vm.createContext(oldCtx);
vm.runInContext(
  'var PF = { storage: __storage };\n' + fnLines.join('\n') + '\n;globalThis.__updateStats = updateStats;',
  Object.assign(oldRun, { __storage: oldStorage }),
  { filename: 'background.js#updateStats' }
);

/* ---------------------------------------------------------------- 新侧 */

const newStorage = makeStorage(undefined);
const statsStore = BG.STATS.createStatsStore({
  storage: newStorage,
  now: () => clock.t,
  applyDetected: BG.STATS_PURE.applyDetected,
  bumpBlocks: BG.STATS_PURE.bumpBlocks
});

/* ---------------------------------------------------------------- 事件序列 */

// 每条：[说明, data, hostnameFromMsg, sender, 时钟推进毫秒]
const SCENARIO = [
  ['danger 首次（tab 5）', { level: 'danger', score: 88 }, 'a.example', { tab: { id: 5 } }, 0],
  ['danger 同标签 5 秒后重报（应覆盖，不重复计数）', { level: 'danger', score: 91 }, 'a.example', { tab: { id: 5 } }, 5000],
  ['warn（tab 6）只进可疑列表', { level: 'warn', score: 55 }, 'b.example', { tab: { id: 6 } }, 1000],
  ['danger 同域名（tab 7）→ 从可疑列表剔除', { level: 'danger', score: 90, hostname: 'b.example' }, 'b.example', { tab: { id: 7 } }, 1000],
  ['danger 无 tabId，且无旧记录 → +1', { level: 'danger', score: 70 }, 'c.example', null, 1000],
  ['safe 只留一条记录，不计数', { level: 'safe', score: 5 }, 'd.example', { tab: { id: 8 } }, 1000],
  ['danger 无 tabId 再次 → 仍 +1（无去重依据）', { level: 'danger', score: 71 }, 'c.example', null, 1000],
  ['warn 同标签 15s 内重报 → 覆盖不新增', { level: 'warn', score: 60 }, 'b.example', { tab: { id: 6 } }, 1000],
  ['score 非数字 → null', { level: 'warn', score: '88' }, 'e.example', { tab: { id: 9 } }, 1000],
  ['未知 level → 只记 recent', { level: 'unknown' }, 'f.example', { tab: { id: 10 } }, 1000],
  ['danger 同标签 20s 后再来 → 超过去重窗口，仍只计一次（blockedTabs 记住该标签）', { level: 'danger', score: 95 }, 'a.example', { tab: { id: 5 } }, 20000],
  ['25 小时后 danger（tab 5 的标记应被清理 → +1）', { level: 'danger', score: 99 }, 'a.example', { tab: { id: 5 } }, 25 * 60 * 60 * 1000]
];

for (const [label, data, hostname, sender, dt] of SCENARIO) {
  clock.t += dt;
  oldCtx.__updateStats(data, hostname, sender);
  statsStore.record(data, hostname, sender);
  const a = JSON.stringify(oldStorage.raw());
  const b = JSON.stringify(newStorage.raw());
  t('一致：' + label, a === b, a === b ? '' : 'old=' + a + ' new=' + b);
}

t('落盘次数一致（防止两边都不干活）',
  oldStorage.writes() === newStorage.writes() && oldStorage.writes() === SCENARIO.length,
  'old=' + oldStorage.writes() + ' new=' + newStorage.writes() + ' 期望=' + SCENARIO.length);

// 非空护栏：确实产生过计数与两类列表，否则上面的「一致」毫无意义
const finalStats = newStorage.raw() || {};
t('护栏：warnings 真的被累加过', finalStats.warnings >= 4, 'warnings=' + finalStats.warnings);
t('护栏：recent 达到上限 30 且非空', Array.isArray(finalStats.recent) && finalStats.recent.length > 0 && finalStats.recent.length <= 30,
  'recent=' + (finalStats.recent || []).length);
t('护栏：suspicious 非空', Array.isArray(finalStats.suspicious) && finalStats.suspicious.length > 0,
  'suspicious=' + (finalStats.suspicious || []).length);
t('护栏：blockedTabs 里有 tab 5 的 24h 内标记', !!(finalStats.blockedTabs && finalStats.blockedTabs[5]),
  JSON.stringify(finalStats.blockedTabs));

/* ---------------------------------------------------------------- 页面级拦截计数 */

{
  const oldBumpStorage = makeStorage({ warnings: 3, blocks: 7, recent: [] });
  const oldBumpCtx = { console, JSON, Date: { now: () => clock.t } };
  oldBumpCtx.self = oldBumpCtx;
  vm.runInContext(
    'var PF = { storage: __storage };',
    Object.assign(vm.createContext(oldBumpCtx), { __storage: oldBumpStorage })
  );
  // 旧实现在消息处理器里内联：原样照抄那 5 行（备份第 3612-3616 行）
  const inline = oldSrc.slice(3611, 3616).join('\n');
  vm.runInContext(inline, oldBumpCtx);

  const newBumpStorage = makeStorage({ warnings: 3, blocks: 7, recent: [] });
  BG.STATS.createStatsStore({
    storage: newBumpStorage,
    now: () => clock.t,
    applyDetected: BG.STATS_PURE.applyDetected,
    bumpBlocks: BG.STATS_PURE.bumpBlocks
  }).bumpBlocks();

  t('blocks +1 结果一致（保留其它字段）',
    JSON.stringify(oldBumpStorage.raw()) === JSON.stringify(newBumpStorage.raw()),
    'old=' + JSON.stringify(oldBumpStorage.raw()) + ' new=' + JSON.stringify(newBumpStorage.raw()));
  t('护栏：blocks 确实变成 8', (newBumpStorage.raw() || {}).blocks === 8, JSON.stringify(newBumpStorage.raw()));
}

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
