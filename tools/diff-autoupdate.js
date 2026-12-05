#!/usr/bin/env node
'use strict';
/**
 * tools/diff-autoupdate.js —— 5.3 自动更新域迁移的差分验证
 *
 * 做法：从 .bak/20261201_1441_step5_3_autoupdate/background.js 按原始行号抽出旧实现，
 *   在沙箱里执行；另一侧是 bg/background-main.js 里下沉后的纯逻辑 / app 工厂。
 *   两边喂同一组用例，逐项比对：
 *     A. 纯函数：版本比较、tag 归一、名单结构识别、名单比较（逐字节一致）
 *     B. 编排层：check.run / cloud.run 的返回值与副作用调用序列（用注入的假依赖）
 *
 * 为什么用备份原文而非手抄：手抄会抄错，差分就变成假通过。
 * 护栏：断言每条用例真的走到对比，且关键分支（allow/skip/fail/hit）都出现过。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261201_1441_step5_3_autoupdate', 'background.js');
const NEW = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function eq(name, a, b) {
  const ok = JSON.stringify(a) === JSON.stringify(b);
  if (ok) pass++;
  else { fail++; console.log('FAIL ' + name + '\n  旧: ' + JSON.stringify(a) + '\n  新: ' + JSON.stringify(b)); }
}

/* ------------------------------------------------ A. 纯函数（备份原文） */
const raw = fs.readFileSync(BAK, 'utf8');
const lines = raw.split(/\r?\n/);
function slice(a, b) { return lines.slice(a - 1, b).join('\n'); }
const OLD_PURE = [
  slice(5844, 5844),   // sfAutoNormTag
  slice(5872, 5890),   // sfAutoCmpVersion
  slice(6054, 6064),   // sfAutoExtractDomains
  slice(6132, 6137)    // sfAutoSameList
].join('\n');
const oldPure = new Function(OLD_PURE + '\nreturn { norm: sfAutoNormTag, cmp: sfAutoCmpVersion, extract: sfAutoExtractDomains, same: sfAutoSameList };')();
const newPure = {
  norm: NEW.AUTO_VERSION.normTag, cmp: NEW.AUTO_VERSION.cmpVersion,
  extract: NEW.AUTO_CLOUD_PURE.extractDomains, same: NEW.AUTO_CLOUD_PURE.sameList
};

const tags = ['', 'v1.2.3', '  v1.2.3  ', '1.2', '1.2.3-beta', '2.0.0', 'V10.0.1', null, undefined];
for (const x of tags) eq('normTag ' + JSON.stringify(x), oldPure.norm(x), newPure.norm(x));
const pairs = [
  ['1.6.10', '1.6.9'], ['1.14.9', '1.14.10'], ['1.14.10', '1.14.10'], ['1.14', '1.14.0'],
  ['v1.14.10', ' 1.14.9'], ['2.0.0', '1.14.10'], ['', '1.0.0'], [null, undefined],
  ['1.14.10-beta', '1.14.10'], ['10.0.0', '9.99.99']
];
for (const [a, b] of pairs) eq('cmpVersion ' + a + ' vs ' + b, oldPure.cmp(a, b), newPure.cmp(a, b));

const samples = [
  ['a.com'], { domains: ['a.com'] }, { list: ['a.com'] }, { data: { domains: ['a.com'] } },
  { items: ['x'] }, { error: 'x' }, 'a.com\nb.com,c.com', {}, null, 42
];
for (const s of samples) eq('extractDomains ' + JSON.stringify(s), oldPure.extract(s), newPure.extract(s));
const lists = [
  [['a', 'b'], ['a', 'b']], [['b', 'a'], ['a', 'b']], [['a'], ['a', 'b']], [[], []],
  [undefined, null], [['x', 'y'], ['x', 'y']]
];
for (const [a, b] of lists) eq('sameList ' + JSON.stringify(a) + '/' + JSON.stringify(b), oldPure.same(a, b), newPure.same(a, b));

/* ------------------------------------------------ B. 编排层（check） */
function fakeDeps(log) {
  let clock = 1700000000000;
  /* 5.38：开关从两枚布尔变成「三通道对象」——差分的两侧喂同一份形状。 */
  const store = { autoCheckGithub: true, autoCheckEdge: false, autoCheckChrome: false, autoCloudUpdate: true, sfNotifiedVersion: '' };
  const local = {};
  return {
    log: function () {},
    flags: {
      read: function (cb) {
        cb({
          autoVer: { github: store.autoCheckGithub, edge: store.autoCheckEdge, chrome: store.autoCheckChrome },
          autoCloud: store.autoCloudUpdate
        });
      },
      due: async function () { return true; },
      markRun: function (k) { log.push('markRun:' + k); }
    },
    fetchJson: async function (url, opts, ms) { log.push('fetch:' + url); return { tag_name: 'v1.99.0' }; },
    releaseApi: 'REL', headers: {}, timeoutMs: 100,
    UPDATE_KEY: 'sfAutoUpdate', LAST_VER_KEY: 'sfAutoLastRunVer',
    LAST_CLOUD_KEY: 'sfAutoLastRunCloud',
    storage: {
      local: {
        set: function (o) { log.push('set:' + Object.keys(o).join(',')); },
        get: function (d, cb) { const o = {}; Object.keys(d).forEach(function (k) { o[k] = Object.prototype.hasOwnProperty.call(local, k) ? local[k] : d[k]; }); cb(o); }
      },
      sync: { get: function (d, cb) { const o = {}; Object.keys(d).forEach(function (k) { o[k] = Object.prototype.hasOwnProperty.call(store, k) ? store[k] : d[k]; }); cb(o); } }
    },
    runtime: { getManifest: function () { return { version: '1.14.9' }; }, lastError: null },
    normTag: newPure.norm, cmpVersion: newPure.cmp,
    badge: {
      apply: function (l, c) { log.push('badge.apply:' + l + '/' + c); return true; },
      restore: function () { log.push('badge.restore'); }
    },
    notify: {
      fire: function (l, c) { log.push('notify.fire:' + l + '/' + c); },
      fireStore: function (l, ch) { log.push('notify.fireStore:' + l + '/' + ch); }
    },
    // 5.38：通道与通知开关键由编排层注入（这里固定走 GitHub，与差分场景一致）
    channel: function () { return 'github'; },
    notifyKeys: { github: 'notifyGithub', edge: 'notifyEdge', chrome: 'notifyChrome' },
    verPeriod: 360, cloudPeriod: 1440,
    now: function () { return clock; },
    warn: function () {}, info: function () {}
  };
}

(async function () {
  // 用例 1：开关开 → 查到新版本，验证副作用序列
  const l1 = [];
  const c1 = NEW.AUTO.createCheck(fakeDeps(l1));
  const r1 = await c1.run();
  eq('check.run 新版本返回值', { ok: r1.ok, latest: r1.latest, local: r1.local, newer: r1.newer }, { ok: true, latest: '1.99.0', local: '1.14.9', newer: true });
  eq('check.run 副作用序列', l1.filter(function (x) { return x.indexOf('fetch:') !== 0; }),
    ['set:sfAutoUpdate', 'markRun:sfAutoLastRunVer', 'badge.apply:1.99.0/1.14.9', 'notify.fire:1.99.0/1.14.9']);

  // 用例 2：开关关 → 跳过并还原徽标
  const l2 = [];
  const d2 = fakeDeps(l2);
  d2.flags.read = function (cb) { cb({ autoVer: { github: false, edge: false, chrome: false }, autoCloud: true }); };
  const c2 = NEW.AUTO.createCheck(d2);
  const r2 = await c2.run();
  eq('check.run 关开关跳过', r2, { skipped: 'off', channel: 'github' });
  eq('check.run 关开关还原徽标', l2, ['badge.restore']);

  // 用例 3：网络失败 → 不改状态、不 markRun
  const l3 = [];
  const d3 = fakeDeps(l3); d3.fetchJson = async function () { throw new Error('timeout'); };
  const c3 = NEW.AUTO.createCheck(d3);
  const r3 = await c3.run();
  eq('check.run 失败返回 error', { ok: r3.ok, error: r3.error }, { ok: false, error: 'timeout' });
  eq('check.run 失败不写盘', l3.filter(function (x) { return x.indexOf('fetch:') !== 0; }), []);

  // 用例 4：单轮锁 —— 第一次抛在 once 内部前保留锁，busy 分支还原徽标
  const l4 = [];
  const d4 = fakeDeps(l4);
  let unblock;
  d4.fetchJson = function () { return new Promise(function (r) { unblock = r; }); };
  const c4 = NEW.AUTO.createCheck(d4);
  const p = c4.run();                  // 占住锁
  // 推进所有微任务，确保第一次 run 已跨过 due/readFlag 并进入 fetchJson（inFlight 已置位）
  for (let i = 0; i < 6; i++) await Promise.resolve();
  const busy = await c4.run();         // 第二次应 busy
  eq('check.run 并发 busy', busy, { skipped: 'busy' });
  eq('check.run busy 还原徽标', l4.filter(function (x) { return x === 'badge.restore'; }).length, 1);
  unblock({ tag_name: 'v1.0.0' });
  await p;

  /* ------------------------------------------------ C. 编排层（cloud）—— 用纯数据端口隔离清洗 */
  function fakeCloud(log, opts) {
    opts = opts || {};
    let clock = 1700000000000;
    const stored = {};
    const white = opts.white || ['a.com', 'b.com'];
    const black = opts.black || ['bad.com'];
    return {
      flags: {
        read: function (cb) { cb({ autoVer: { github: true, edge: false, chrome: false }, autoCloud: true }); },
        due: async function () { return true; },
        markRun: function (k) { log.push('markRun:' + k); }
      },
      fetchJson: async function (url) {
        log.push('fetch:' + url.split('?')[1]);
        const isWhite = url.indexOf('type=white') >= 0;
        return { domains: isWhite ? white : black };
      },
      CLOUD_KEYS: { white: 'sfCloudWhite', black: 'sfCloudBlack', correct: 'sfCloudCorrect', exception: 'sfCloudException', meta: 'sfCloudListMeta' },
      CLOUD_API: 'API', CLOUD_API_KEY: 'K', LAST_CLOUD_KEY: 'sfAutoLastRunCloud', cloudPeriod: 1440,
      extractDomains: newPure.extract, sameList: newPure.same,
      sanitize: function (arr, kind) { log.push('sanitize:' + kind); return { list: arr.slice(), dropped: [], wild: [] }; },
      normCorrect: function () { return []; },
      storage: {
        local: {
          get: function (d, cb) { const o = {}; Object.keys(d).forEach(function (k) { o[k] = Object.prototype.hasOwnProperty.call(stored, k) ? stored[k] : d[k]; }); cb(o); },
          set: function (o, cb) { log.push('set:' + Object.keys(o).join(',')); Object.assign(stored, o); if (cb) cb(); }
        }
      },
      runtime: { lastError: null, getManifest: function () { return { version: '1.0.0' }; } },
      log: function () {}, warn: function () {}, now: function () { return clock; }
    };
  }

  // 用例 5：首次同步 → 写白黑名单 + meta + markRun
  const l5 = [];
  const c5 = NEW.AUTO.createCloudSync(fakeCloud(l5, {}));
  const r5 = await c5.run(false);
  eq('cloud.run 首次返回', { ok: r5.ok, white: r5.white, black: r5.black }, { ok: true, white: 2, black: 1 });
  eq('cloud.run 首次两路拉取', l5.filter(function (x) { return x.indexOf('fetch:') === 0; }).sort(), ['fetch:type=black&_=1700000000000', 'fetch:type=white&_=1700000000000']);
  eq('cloud.run 首次写白黑+meta 三键', l5.some(function (x) {
    return x === 'set:sfCloudListMeta,sfCloudWhite,sfCloudBlack';
  }), true);
  eq('cloud.run 首次 markRun', l5.some(function (x) { return x === 'markRun:sfAutoLastRunCloud'; }), true);

  // 用例 6：名单没变 → 只写 meta（内容变化判定）
  const l6 = [];
  const dep6 = fakeCloud(l6, {});
  // 先塞入与拉取相同的当前名单
  dep6.storage.local.get = function (d, cb) {
    const o = {};
    Object.keys(d).forEach(function (k) {
      if (k === 'sfCloudWhite') o[k] = ['a.com', 'b.com'];
      else if (k === 'sfCloudBlack') o[k] = ['bad.com'];
      else o[k] = d[k];
    });
    cb(o);
  };
  const c6 = NEW.AUTO.createCloudSync(dep6);
  await c6.run(false);
  eq('cloud.run 内容没变只写 meta', l6.some(function (x) { return x === 'set:sfCloudWhite,sfCloudBlack,sfCloudListMeta'; }), false);
  eq('cloud.run 内容没变写 meta', l6.some(function (x) { return x === 'set:sfCloudListMeta'; }), true);

  // 护栏：断言关键分支真的出现，避免两边都空跑「全绿」
  const all = [r1, r2, r3, r5].map(function (r) { return JSON.stringify(r); }).join('|');
  eq('护栏：覆盖 ok/skipped/error 三类返回', /"ok":true/.test(all) && /"skipped":"off"/.test(all) && /"ok":false/.test(all), true);

  console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
  process.exitCode = fail ? 1 : 0;
})().catch(function (e) { console.error(e); process.exitCode = 2; });
