#!/usr/bin/env node
'use strict';
/**
 * tools/diff-alarm-handlers.js —— 情报源每日/手动闹钟：迁移前后逐项比对（5.5）
 *
 * 迁移前后形状变了：
 *   旧：每个源一个 onAlarm 监听器，内部 if/else 分每日与手动，自己读设置、自己更新、自己广播。
 *   新：一个闹钟表 + 两个薄助手（intelTick / intelDailyTick），规则全在 src/app/intel 的源里。
 *
 * 因此这里不再比对「调用了哪个函数」，而是比对**可观察行为**：
 *   · 有没有广播（以及广播的类型与 payload：ok / skipped / reason / manual）
 *   · 有没有发抓取请求、请求了哪个 URL
 *   · 写了哪些 storage 键
 * 旧侧把 `.bak` 里整段实现原文切出来执行（不手抄）；新侧把当前 background.js 的
 * 闹钟块原文切出来执行（同样不手抄）。两边共用同一套假宿主。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = fs.readFileSync(path.join(ROOT, '.bak', '20261201_2330_step5_5_intel', 'background.js'), 'utf8');
const SRC = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
const B = require(path.join(ROOT, 'bg', 'background-main.js'));

const NOW = 1700000000000;
let pass = 0, fail = 0;
function eq(name, a, b) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b);
  if (sa === sb) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + '\n        旧: ' + sa + '\n        新: ' + sb); }
}
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

/* ------------------------------------------------ 切片 */
const OLD_S = BAK.indexOf('// ===== OpenPhish 本地钓鱼黑名单（免费 feed.txt，无需 API Key）=====');
const OLD_E = BAK.indexOf('// ===== 会话级状态（service worker 重启不丢）=====');
if (OLD_S < 0 || OLD_E <= OLD_S) throw new Error('旧实现区间定位失败');
const OLD_REGION = BAK.slice(OLD_S, OLD_E);

const NEW_S = SRC.indexOf('async function intelTick(id, force) {');
const NEW_E = SRC.indexOf('// ===== 会话级状态（service worker 重启不丢）=====');
if (NEW_S < 0 || NEW_E <= NEW_S) throw new Error('新实现区间定位失败');
const NEW_BLOCK = SRC.slice(NEW_S, NEW_E);

/* ------------------------------------------------ 假宿主 */
const FEED = ['# feed', 'bad-one.com', 'evil-two.net', 'sub.evil-three.org'].join('\n');
const ADBLOCK = ['[Adblock Plus 2.0]', '||tracker.example^', '||badware-site.com^', '||path-only.com/ads/$doc'].join('\n');

function fakeIdb() {
  const store = {};
  return {
    store: store,
    indexedDB: {
      open: function () {
        const req = {};
        setTimeout(function () {
          req.result = {
            objectStoreNames: { contains: function () { return true; } },
            createObjectStore: function () {},
            transaction: function () {
              const tx = {};
              tx.objectStore = function () {
                return {
                  get: function (k) { const r = { result: store[k] }; setTimeout(function () { if (r.onsuccess) r.onsuccess(); }, 0); return r; },
                  put: function (v, k) { store[k] = v; setTimeout(function () { if (tx.oncomplete) tx.oncomplete(); }, 0); return {}; }
                };
              };
              return tx;
            }
          };
          if (req.onsuccess) req.onsuccess();
        }, 0);
        return req;
      }
    }
  };
}

function fakeStorage() {
  const data = {};
  const writes = [];
  function pick(defaults) {
    const out = {};
    Object.keys(defaults).forEach(function (k) {
      out[k] = Object.prototype.hasOwnProperty.call(data, k) ? data[k] : defaults[k];
    });
    return out;
  }
  return {
    data: data, writes: writes,
    api: {
      local: {
        get: function (d, cb) { cb(pick(d)); },
        set: function (o, cb) { writes.push(Object.keys(o)); Object.assign(data, o); if (cb) cb(); },
        remove: function (k, cb) { (Array.isArray(k) ? k : [k]).forEach(function (x) { delete data[x]; }); if (cb) cb(); }
      }
    }
  };
}

function fakeFetch() {
  const urls = [];
  function fn(url) {
    urls.push(url);
    const text = /openphish|phishdestroy/.test(url) ? FEED : ADBLOCK;
    return Promise.resolve({
      ok: true, status: 200,
      headers: { get: function () { return ''; } },
      text: function () { return Promise.resolve(text); }
    });
  }
  return { fetch: fn, urls: urls };
}

function settings(extra) {
  return Object.assign({
    communityLists: { enabled: true },
    openphish: { enabled: true },
    phishdestroy: { enabled: true },
    hagezi: { enabled: true, variant: 'full' },
    badware: { enabled: true },
    dsam: { enabled: true }
  }, extra || {});
}

/** 跑一次旧监听器：返回 { notices, fetchUrls } */
async function runOld(alarmName, o) {
  const idb = fakeIdb();
  const storage = fakeStorage();
  const fetcher = fakeFetch();
  const notices = [];
  const handlers = [];
  const PF = {
    storage: storage.api,
    alarms: { get: function (n, cb) { cb(null); }, create: function () {}, onAlarm: { addListener: function (h) { handlers.push(h); } } },
    runtime: {
      sendMessage: function (m) { notices.push(m); },
      lastError: null, getURL: function (p) { return 'chrome-extension://fake/' + p; }
    }
  };
  // 改前（.bak）的闹钟已经过一次重构：不再是裸 onAlarm，而是 ALARM_REG.define 登记。
  // 所以旧侧的处理器同样从登记表里取 —— 这样两边比的是「处理器行为」，不是「注册方式」。
  const captured = {};
  const chain = new Function(
    'PF', 'getSettings', 'sfErrText', 'fetch', 'AbortController', 'setTimeout', 'clearTimeout',
    'TextDecoder', 'Date', 'indexedDB', 'ALARM_SCHED', 'ALARM_REG', 'ALARM_NAMES',
    OLD_REGION + '\nreturn { };'
  );
  chain(
    PF, o.getSettings || (async function () { return settings(); }), function (zh) { return zh; },
    fetcher.fetch, AbortController, setTimeout, clearTimeout, TextDecoder,
    { now: function () { return NOW; } }, idb.indexedDB,
    { ensurePeriodic: function () {}, fireOnce: function () {} },
    { define: function (n, h) { captured['=' + n] = h; }, definePrefix: function (p, h) { captured['^' + p] = h; } },
    { opDaily: 'sfOpenPhishDaily', opManual: 'sfOpenPhishManual', pdDaily: 'sfPhishDestroyDaily', pdManual: 'sfPhishDestroyManual',
      hgDaily: 'sfHaGeZiDaily', hgManual: 'sfHaGeZiManual', adlDaily: 'sfAdlDaily', adlManualPrefix: 'sfAdlManual_' }
  );
  let h = captured['=' + alarmName];
  if (!h) {
    Object.keys(captured).forEach(function (k) {
      if (!h && k.charAt(0) === '^' && alarmName.indexOf(k.slice(1)) === 0) h = captured[k];
    });
  }
  if (!h) throw new Error('旧实现没有登记该名字：' + alarmName);
  await h({ name: alarmName });
  return { notices: notices, fetchUrls: fetcher.urls, fired: 1 };
}

/** 跑一次新处理器：返回 { notices, fetchUrls } */
async function runNew(alarmName, opts) {
  const o = opts || {};
  const idb = fakeIdb();
  const storage = fakeStorage();
  const fetcher = fakeFetch();
  const notices = [];
  const captured = {};
  const env = {
    storage: storage.api,
    idb: { get: function (k) { return Promise.resolve(idb.store[k] === undefined ? null : idb.store[k]); },
           put: function (k, v) { idb.store[k] = v; return Promise.resolve(true); } },
    fetch: fetcher.fetch,
    AbortController: AbortController, setTimeout: setTimeout, clearTimeout: clearTimeout,
    TextDecoder: TextDecoder,
    now: function () { return NOW; },
    getSettings: o.getSettings || (async function () { return settings(); }),
    broadcast: function (m) { notices.push(m); },
    t: function (zh) { return zh; }
  };
  const reg = B.INTEL.createIntelRegistry([
    B.INTEL.createOpenPhish(env), B.INTEL.createPhishDestroy(env), B.INTEL.createHaGeZi(env),
    B.INTEL.createAdBlockList(env, B.INTEL.ADBLOCK_LISTS.badware),
    B.INTEL.createAdBlockList(env, B.INTEL.ADBLOCK_LISTS.dsam)
  ]);
  const names = {
    opDaily: 'sfOpenPhishDaily', opManual: 'sfOpenPhishManual',
    pdDaily: 'sfPhishDestroyDaily', pdManual: 'sfPhishDestroyManual',
    hgDaily: 'sfHaGeZiDaily', hgManual: 'sfHaGeZiManual',
    adlDaily: 'sfAdlDaily', adlManualPrefix: 'sfAdlManual_'
  };
  new Function('INTEL', 'ALARM_SCHED', 'ALARM_REG', 'ALARM_NAMES', 'getSettings', 'sfBroadcast', NEW_BLOCK)(
    reg,
    { ensurePeriodic: function () {}, fireOnce: function () {} },
    { define: function (n, h) { captured['=' + n] = h; }, definePrefix: function (p, h) { captured['^' + p] = h; } },
    names,
    o.getSettings || (async function () { return settings(); }),
    function (m) { notices.push(m); }
  );
  let h = captured['=' + alarmName];
  if (!h) {
    Object.keys(captured).forEach(function (k) {
      if (!h && k.charAt(0) === '^' && alarmName.indexOf(k.slice(1)) === 0) h = captured[k];
    });
  }
  if (!h) throw new Error('新实现没有登记该名字：' + alarmName);
  await h({ name: alarmName });
  return { notices: notices, fetchUrls: fetcher.urls, fired: 1 };
}

/* ------------------------------------------------ 用例 */
const CASES = [
  ['OpenPhish 每日（打开）', 'sfOpenPhishDaily', { getSettings: async function () { return settings(); } }],
  ['OpenPhish 每日（关闭 → 不抓不广播）', 'sfOpenPhishDaily', { getSettings: async function () { return settings({ openphish: { enabled: false } }); } }],
  ['OpenPhish 手动（关着也要抓）', 'sfOpenPhishManual', { getSettings: async function () { return settings({ openphish: { enabled: false } }); } }],
  ['OpenPhish 读设置抛错（回推 ok:false）', 'sfOpenPhishDaily', { getSettings: async function () { throw new Error('settings boom'); } }],
  ['PhishDestroy 每日（打开）', 'sfPhishDestroyDaily', { getSettings: async function () { return settings(); } }],
  ['PhishDestroy 每日（关闭）', 'sfPhishDestroyDaily', { getSettings: async function () { return settings({ phishdestroy: { enabled: false } }); } }],
  ['PhishDestroy 手动', 'sfPhishDestroyManual', { getSettings: async function () { return settings({ phishdestroy: { enabled: false } }); } }],
  ['HaGeZi 每日（打开）', 'sfHaGeZiDaily', { getSettings: async function () { return settings(); } }],
  ['HaGeZi 每日（关闭）', 'sfHaGeZiDaily', { getSettings: async function () { return settings({ hagezi: { enabled: false } }); } }],
  ['HaGeZi 手动', 'sfHaGeZiManual', { getSettings: async function () { return settings({ hagezi: { enabled: false } }); } }],
  ['AdBlock 每日（总开关关 → 不抓不广播）', 'sfAdlDaily', { getSettings: async function () { return settings({ communityLists: { enabled: false } }); } }],
  ['AdBlock 每日（只抓开启的那份）', 'sfAdlDaily', { getSettings: async function () { return settings({ dsam: { enabled: false } }); } }],
  ['AdBlock 手动（按 id）', 'sfAdlManual_uBlock', { getSettings: async function () { return settings({ communityLists: { enabled: true } }); } }]
];

(async function () {
  console.log('1) 每日 / 手动闹钟：广播与抓取逐项比对');
  for (const c of CASES) {
    const a = await runOld(c[1], c[2]);
    const b = await runNew(c[1], c[2]);
    eq(c[0] + ' · 广播条数与类型', a.notices.map(function (m) { return m.type; }), b.notices.map(function (m) { return m.type; }));
    eq(c[0] + ' · 广播 payload', a.notices.map(function (m) { return m.result; }), b.notices.map(function (m) { return m.result; }));
    eq(c[0] + ' · 抓取的源 URL', a.fetchUrls, b.fetchUrls);
  }

  console.log('\n2) 护栏');
  ok('旧区间切出来了（非空跑）', OLD_REGION.indexOf('maybeUpdateOpenPhish') !== -1 && OLD_REGION.length > 20000, OLD_REGION.length);
  ok('新区间切出来了（含两个助手 + 9 个登记）',
    NEW_BLOCK.indexOf('async function intelTick') !== -1 && NEW_BLOCK.indexOf('intelDailyTick') !== -1 &&
    (NEW_BLOCK.match(/ALARM_REG\.define/g) || []).length === 8, (NEW_BLOCK.match(/ALARM_REG\.define/g) || []).length);
  ok('至少比对了 13 组场景 × 3 项', pass + fail >= 39, pass + fail);

  console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
  process.exitCode = fail ? 1 : 0;
})().catch(function (e) {
  console.error(e && e.stack || e);
  process.exitCode = 1;
});
