#!/usr/bin/env node
'use strict';
/**
 * tools/diff-rdap.js —— 5.10 域名年龄（RDAP）搬迁的差分验证
 *
 * 域名年龄是评分里的「加分项」，查错不会拦错站，但会**白白加分**（比如把 20 年老站算成 1 天）。
 * 三个容易搬错的点：
 *   ① events 里挑错事件（last changed / expiration 也会带 eventDate）；
 *   ② 无数据返回 0 而不是 null（引擎会把 0 当「刚注册」加重嫌疑）；
 *   ③ 缓存的 null 与「未缓存」的 undefined 混淆（前者应命中缓存，后者应发请求）。
 *
 * 做法：旧侧整段从 .bak 原文切出（_ageCache* + queryDomainAge），逐字执行；
 *   新侧从 bg bundle 装配。同一组 fetch 应答 + 同一个固定时钟，比对返回值与请求序列。
 *
 * 用法：node tools/diff-rdap.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(path.join(ROOT, '.bak', '20261202_0045_step5_10_tabstate_rdap', 'background.js'), 'utf8')
  .replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 旧实现（原文切片） */

const S = BAK.indexOf('const _ageCache = new Map();');
const E = BAK.indexOf('// ===== 下载黑名单：被拦下载的载荷域名自动入库 + 跨站复用 =====');
if (S < 0 || E <= S) { console.error('旧实现区间定位失败'); process.exit(1); }
const OLD_SRC = BAK.slice(S, E) + '\n;globalThis.__q = queryDomainAge;';
if (!/async function queryDomainAge/.test(OLD_SRC)) { console.error('切出的旧实现不含 queryDomainAge'); process.exit(1); }

const clock = { t: Date.UTC(2026, 11, 2) };
class FakeDate extends Date { static now() { return clock.t; } }

function makeOld(fetchImpl) {
  const calls = [];
  const ctx = {
    console, JSON, Promise, Object, String, Number, Math, Date: FakeDate,
    setTimeout, clearTimeout, AbortController, encodeURIComponent, isNaN,
    fetch: function (url, opt) { calls.push(url); return fetchImpl(url, opt); }
  };
  ctx.self = ctx;
  const c = vm.createContext(ctx);
  vm.runInContext(OLD_SRC, c, { filename: 'background.js#rdap' });
  return { query: c.__q, calls: calls };
}

function makeNew(fetchImpl) {
  const calls = [];
  const q = BG.RDAP.createDomainAgeQuery({
    cache: BG.RDAP.createAgeCache({ now: () => clock.t }),
    fetch: (url, opt) => { calls.push(url); return fetchImpl(url, opt); },
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    createAbort: () => new AbortController(),
    now: () => clock.t,
    daysFromRdap: BG.RDAP_PURE.daysFromRdap
  });
  return { query: (d) => q.query(d), calls: calls };
}

/* ---------------------------------------------------------------- 桩 */

const jsonResp = (body) => () => Promise.resolve({
  ok: true, status: 200,
  json: () => Promise.resolve(body)
});
const badResp = (status) => () => Promise.resolve({
  ok: false, status: status,
  json: () => Promise.reject(new Error('should not be called'))
});
const rejectResp = () => () => Promise.reject(new Error('network down'));
const notJson = () => () => Promise.resolve({
  ok: true, status: 200,
  json: () => Promise.reject(new SyntaxError('Unexpected token <'))
});

const REG = (iso) => ({ events: [
  { eventAction: 'last changed', eventDate: '2020-01-01T00:00:00Z' },
  { eventAction: 'registration', eventDate: iso },
  { eventAction: 'expiration', eventDate: '2030-01-01T00:00:00Z' }
] });

/* ---------------------------------------------------------------- 场景 */

const CASES = [
  ['注册于 100 天前', jsonResp(REG('2026-08-24T00:00:00Z'))],
  ['注册时间在未来 → 0', jsonResp(REG('2027-01-01T00:00:00Z'))],
  ['只有 last changed → null', jsonResp({ events: [{ eventAction: 'last changed', eventDate: '2020-01-01T00:00:00Z' }] })],
  ['events 为空 → null', jsonResp({ events: [] })],
  ['无 events 字段 → null', jsonResp({})],
  ['非法 eventDate → null', jsonResp({ events: [{ eventAction: 'registration', eventDate: 'not-a-date' }] })],
  ['HTTP 404 → null', badResp(404)],
  ['非 JSON 正文 → null', notJson()],
  ['网络错误 → null', rejectResp()],
  ['空域名 → null 且不发请求', jsonResp({})]
];

(async () => {
  for (const [label, fetchImpl] of CASES) {
    const domain = label.indexOf('空域名') === 0 ? '' : 'case.example.cn';
    const oldSide = makeOld(fetchImpl);
    const newSide = makeNew(fetchImpl);

    const a = await oldSide.query(domain);
    const b = await newSide.query(domain);

    t('结果一致 · ' + label, a === b, 'old=' + a + ' new=' + b);
    t('请求次数一致 · ' + label, oldSide.calls.length === newSide.calls.length,
      'old=' + oldSide.calls.length + ' new=' + newSide.calls.length);
    t('请求 URL 一致 · ' + label, JSON.stringify(oldSide.calls) === JSON.stringify(newSide.calls),
      JSON.stringify(oldSide.calls) + ' vs ' + JSON.stringify(newSide.calls));
  }

  /* ---------- 缓存语义：null 也必须被缓存（不能每次都重查） ---------- */
  {
    const fetchImpl = notJson();
    const oldSide = makeOld(fetchImpl);
    const newSide = makeNew(fetchImpl);

    const a1 = await oldSide.query('cache-null.example.cn');
    const a2 = await oldSide.query('cache-null.example.cn');
    const b1 = await newSide.query('cache-null.example.cn');
    const b2 = await newSide.query('cache-null.example.cn');

    t('无数据结果被缓存（旧）', a1 === null && a2 === null && oldSide.calls.length === 1, 'calls=' + oldSide.calls.length);
    t('无数据结果被缓存（新）', b1 === null && b2 === null && newSide.calls.length === 1, 'calls=' + newSide.calls.length);
  }

  /* ---------- 有数据也要缓存 ---------- */
  {
    const fetchImpl = jsonResp(REG('2026-11-02T00:00:00Z'));
    const oldSide = makeOld(fetchImpl);
    const newSide = makeNew(fetchImpl);
    const a1 = await oldSide.query('cache-hit.example.cn');
    const a2 = await oldSide.query('cache-hit.example.cn');
    const b1 = await newSide.query('cache-hit.example.cn');
    const b2 = await newSide.query('cache-hit.example.cn');
    t('有数据结果一致且只请求一次',
      a1 === b1 && a2 === b2 && oldSide.calls.length === 1 && newSide.calls.length === 1,
      'old=' + [a1, a2, oldSide.calls.length] + ' new=' + [b1, b2, newSide.calls.length]);
  }

  /* ---------- 缓存过期：6 小时后重查 ---------- */
  {
    const fetchImpl = jsonResp(REG('2026-11-02T00:00:00Z'));
    const oldSide = makeOld(fetchImpl);
    const newSide = makeNew(fetchImpl);
    await oldSide.query('ttl.example.cn');
    await newSide.query('ttl.example.cn');
    clock.t += 7 * 60 * 60 * 1000;   // 超过 6 小时
    await oldSide.query('ttl.example.cn');
    await newSide.query('ttl.example.cn');
    clock.t = Date.UTC(2026, 11, 2);
    t('TTL 过期后两侧都重查', oldSide.calls.length === 2 && newSide.calls.length === 2,
      'old=' + oldSide.calls.length + ' new=' + newSide.calls.length);
  }

  /* ---------- 非空护栏：必须真的覆盖到「有值」「null」两类 ---------- */
  {
    const some = [];
    for (const [label, fetchImpl] of CASES) {
      const s = makeNew(fetchImpl);
      some.push(await s.query(label.indexOf('空域名') === 0 ? '' : 'guard.example.cn'));
    }
    t('护栏：出现过数值结果', some.some((x) => typeof x === 'number'), JSON.stringify(some));
    t('护栏：出现过 null 结果', some.some((x) => x === null), JSON.stringify(some));
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
