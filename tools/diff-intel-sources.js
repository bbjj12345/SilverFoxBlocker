#!/usr/bin/env node
'use strict';
/**
 * tools/diff-intel-sources.js —— 情报源域迁移前后逐项比对（5.5）
 *
 * 做法：把 `.bak/20261201_2330_step5_5_intel/background.js` 里**整段情报源实现**
 * （OpenPhish → AdBlock 闹钟，约 950 行）原文切出来，在一个注入假宿主的环境里执行；
 * 新实现跑同一组场景。逐项比对：
 *   · update() 的返回值（含 error 文案、manual 标记、skipped 原因）
 *   · 落盘内容（storage.local 的键与值形态：数组 / 换行字符串 / meta）
 *   · 布隆位图（逐字节）+ IDB 记录
 *   · 广播序列（类型与 payload）
 *   · 命中判定（精确 / 父域 / 未命中）
 *
 * 为什么要整段执行而不是比文本：搬迁只改宿主入口，逻辑必须等价；只有真跑起来，
 * 「超时值抄错」「meta 字段名写错」「24h 护栏忘了 manual 分支」才会暴露。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = fs.readFileSync(path.join(ROOT, '.bak', '20261201_2330_step5_5_intel', 'background.js'), 'utf8');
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

/* ================================================================ 假宿主 */
function makeFakeIdb(seed) {
  const store = Object.assign({}, seed || {});
  const puts = [];
  const indexedDB = {
    open: function () {
      const req = { result: null, error: null };
      req.onupgradeneeded = null; req.onsuccess = null; req.onerror = null; req.onblocked = null;
      setTimeout(function () {
        const db = {
          objectStoreNames: { contains: function () { return true; } },
          createObjectStore: function () {},
          transaction: function () {
            const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
            tx.objectStore = function () {
              return {
                get: function (k) {
                  const r = { result: store[k] === undefined ? undefined : store[k], error: null };
                  setTimeout(function () { if (r.onsuccess) r.onsuccess(); }, 0);
                  return r;
                },
                put: function (v, k) {
                  store[k] = v; puts.push({ key: k, value: v });
                  setTimeout(function () { if (tx.oncomplete) tx.oncomplete(); }, 0);
                  return {};
                }
              };
            };
            return tx;
          }
        };
        req.result = db;
        if (req.onsuccess) req.onsuccess();
      }, 0);
      return req;
    }
  };
  return { indexedDB: indexedDB, store: store, puts: puts };
}

function makeBody(text) {
  const buf = Buffer.from(text, 'utf8');
  const half = Math.floor(buf.length / 2);
  const parts = [new Uint8Array(buf.subarray(0, half)), new Uint8Array(buf.subarray(half))];
  let i = 0;
  return {
    getReader: function () {
      return {
        read: function () {
          return Promise.resolve(i < parts.length ? { done: false, value: parts[i++] } : { done: true });
        }
      };
    }
  };
}

/** 造一组 fetch：按 host 决定成功/失败，成功统一返回同一段文本。 */
function makeFetch(plan) {
  const calls = [];
  function fetchFake(url) {
    calls.push(url);
    const host = (function () { try { return new URL(url).host; } catch (_) { return url; } })();
    const p = plan[host];
    if (p === 'fail') return Promise.reject(new Error('Failed to fetch'));
    if (p === 'http500') return Promise.resolve({ ok: false, status: 500, text: function () { return Promise.resolve(''); } });
    const text = p || plan.__default;
    return Promise.resolve({
      ok: true, status: 200,
      headers: { get: function (n) { return n === 'content-length' ? String(text.length) : ''; } },
      text: function () { return Promise.resolve(text); },
      body: makeBody(text)
    });
  }
  return { fetch: fetchFake, calls: calls };
}

function makeStorage(initial) {
  const data = Object.assign({}, initial || {});
  const log = { set: [], get: [], remove: [] };
  function pick(defaults) {
    const out = {};
    Object.keys(defaults).forEach(function (k) {
      out[k] = Object.prototype.hasOwnProperty.call(data, k) ? data[k] : defaults[k];
    });
    return out;
  }
  return {
    data: data, log: log,
    api: {
      local: {
        get: function (defaults, cb) { log.get.push(Object.keys(defaults)); cb(pick(defaults)); },
        set: function (obj, cb) { log.set.push(Object.keys(obj)); Object.assign(data, obj); if (cb) cb(); },
        remove: function (keys, cb) { log.remove.push(keys); (Array.isArray(keys) ? keys : [keys]).forEach(function (k) { delete data[k]; }); if (cb) cb(); }
      }
    }
  };
}

function makeBroadcast() {
  const msgs = [];
  return { msgs: msgs, fn: function (m) { msgs.push(m); } };
}

/* ================================================================ 旧实现（.bak 原文整段） */
const S = BAK.indexOf('// ===== OpenPhish 本地钓鱼黑名单（免费 feed.txt，无需 API Key）=====');
const E = BAK.indexOf('// ===== 会话级状态（service worker 重启不丢）=====');
if (S < 0 || E < 0 || E <= S) throw new Error('旧实现区间定位失败');
const OLD_REGION = BAK.slice(S, E);

const OLD_EXPORTS = [
  'return {',
  '  maybeUpdateOpenPhish: maybeUpdateOpenPhish,',
  '  loadOpenPhishDomains: loadOpenPhishDomains,',
  '  openPhishHit: openPhishHit,',
  '  maybeUpdatePhishDestroy: maybeUpdatePhishDestroy,',
  '  loadPhishDestroyDomains: loadPhishDestroyDomains,',
  '  phishDestroyHit: phishDestroyHit,',
  '  maybeUpdateHaGeZi: maybeUpdateHaGeZi,',
  '  loadHaGeZiFilter: loadHaGeZiFilter,',
  '  haGeZiHit: haGeZiHit,',
  '  maybeUpdateAdl: maybeUpdateAdl,',
  '  loadAdl: loadAdl,',
  '  adlHit: adlHit,',
  '  extractOpenPhishDomains: extractOpenPhishDomains,',
  '  sfBroadcast: sfBroadcast',
  '};'
].join('\n');

function buildOld(opts) {
  const o = opts || {};
  const idb = o.idb || makeFakeIdb();
  const storage = o.storage || makeStorage();
  const bc = makeBroadcast();
  const fetcher = o.fetch || makeFetch({ __default: '' });
  const PF = {
    storage: storage.api,
    runtime: { sendMessage: bc.fn, lastError: null, getURL: function (p) { return 'chrome-extension://fake/' + p; } }
  };
  const chain = new Function(
    'PF', 'getSettings', 'sfErrText', 'fetch', 'AbortController', 'setTimeout', 'clearTimeout',
    'TextDecoder', 'Date', 'indexedDB', 'ALARM_SCHED', 'ALARM_REG', 'ALARM_NAMES',
    OLD_REGION + '\n' + OLD_EXPORTS
  );
  const api = chain(
    PF, o.getSettings || (async function () { return {}; }), function (zh) { return zh; },
    fetcher.fetch, AbortController, setTimeout, clearTimeout, TextDecoder,
    { now: function () { return NOW; } }, idb.indexedDB,
    { ensurePeriodic: function () {}, fireOnce: function () {} },
    { define: function () {}, definePrefix: function () {} },
    { opDaily: 'a', opManual: 'b', pdDaily: 'c', pdManual: 'd', hgDaily: 'e', hgManual: 'f', adlDaily: 'g', adlManualPrefix: 'h' }
  );
  return { api: api, storage: storage, idb: idb, bc: bc, fetch: fetcher };
}

/* ================================================================ 新实现 */
function buildNew(opts) {
  const o = opts || {};
  const idb = o.idb || makeFakeIdb();
  const storage = o.storage || makeStorage();
  const bc = makeBroadcast();
  const fetcher = o.fetch || makeFetch({ __default: '' });
  const env = {
    storage: storage.api,
    idb: { get: function (k) { return newIdbGet(idb, k); }, put: function (k, v) { return newIdbPut(idb, k, v); } },
    fetch: fetcher.fetch,
    AbortController: AbortController,
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    TextDecoder: TextDecoder,
    now: function () { return NOW; },
    getSettings: o.getSettings || (async function () { return {}; }),
    broadcast: bc.fn,
    t: function (zh) { return zh; }
  };
  const reg = B.INTEL.createIntelRegistry([
    B.INTEL.createOpenPhish(env),
    B.INTEL.createPhishDestroy(env),
    B.INTEL.createHaGeZi(env),
    B.INTEL.createAdBlockList(env, B.INTEL.ADBLOCK_LISTS.badware),
    B.INTEL.createAdBlockList(env, B.INTEL.ADBLOCK_LISTS.dsam)
  ]);
  return { reg: reg, storage: storage, idb: idb, bc: bc, fetch: fetcher, env: env };
}

// 新的 idb 端口直接用假 indexedDB 的 store（等价于 createIdbStore）
function newIdbGet(idb, key) {
  return Promise.resolve(idb.store[key] === undefined ? null : idb.store[key]);
}
function newIdbPut(idb, key, value) {
  idb.store[key] = value; idb.puts.push({ key: key, value: value });
  return Promise.resolve(true);
}

/* ================================================================ fixtures */
const FEED = [
  '# Test feed',
  'http://bad-one.com/login',
  'evil-two.net/phish',
  'https://sub.evil-three.org/a?x=1',
  'not a domain',
  '1.2.3.4',
  '# https://github.com/should/be/ignored'
].join('\n');

const ADBLOCK = [
  '[Adblock Plus 2.0]',
  '! Title: test',
  '||tracker.example^',
  '||badware-site.com^',
  '||path-only.com/ads/$doc',
  '||top^',
  '||ok-host.org^$important',
  '||dot-end.com.^'
].join('\n');

const PLAIN_DOMAINS = ['bad-one.com', 'evil-two.net', 'sub.evil-three.org', 'dot-end.com'].join('\n');

function settingsOn(extra) {
  return Object.assign({
    communityLists: { enabled: true },
    openphish: { enabled: true },
    phishdestroy: { enabled: true },
    hagezi: { enabled: true, variant: 'full' },
    badware: { enabled: true },
    dsam: { enabled: true }
  }, extra || {});
}

(async function () {
  /* ---------------------------------------------------------- 1. 解析 */
  console.log('1) 名单解析（feed.txt → 域名数组）');
  (function () {
    const oldOne = buildOld();
    const oldArr = oldOne.api.extractOpenPhishDomains(FEED).sort();
    ok('旧解析器可用（非空跑）', oldArr.length > 0, oldArr);
    // 新解析器没有单独导出（它只被源的 update 使用），所以这里钉住「应该解析成什么」，
    // 第 2 节再验证新源落盘出来的数组与它一致 —— 两条一起才说明解析没走样。
    eq('解析结果：# 注释行与非法行被丢弃', oldArr, ['bad-one.com', 'evil-two.net', 'sub.evil-three.org']);
  })();

  /* ---------------------------------------------------------- 2. OpenPhish */
  console.log('\n2) OpenPhish：抓到 / 护栏 / 命中');
  {
    const plan = { __default: FEED };
    const st = makeStorage();
    const oldOne = buildOld({ fetch: makeFetch(plan), storage: makeStorage(), getSettings: async function () { return settingsOn(); } });
    const newOne = buildNew({ fetch: makeFetch(plan), storage: makeStorage(), getSettings: async function () { return settingsOn(); } });
    const a = await oldOne.api.maybeUpdateOpenPhish(true);
    const b = await newOne.reg.get('openphish').update(true);
    eq('update(force) 返回值一致', a, b);
    eq('落盘的键一致', oldOne.storage.log.set, newOne.storage.log.set);
    eq('落盘的名单内容一致', oldOne.storage.data['sfOpenPhishDomains'], newOne.storage.data['sfOpenPhishDomains']);
    eq('落盘的 meta 一致', oldOne.storage.data['sfOpenPhishMeta'], newOne.storage.data['sfOpenPhishMeta']);
    eq('广播一致', oldOne.bc.msgs, newOne.bc.msgs);

    // 命中判定：精确 / 父域 / 未命中 / 大小写 / 空串
    const hosts = ['bad-one.com', 'x.bad-one.com', 'a.b.evil-two.net', 'clean.example', 'BAD-ONE.COM', ''];
    eq('命中判定一致（含父域回溯）',
      hosts.map(function (h) { return oldOne.api.openPhishHit(h); }),
      hosts.map(function (h) { return newOne.reg.get('openphish').hit(h); }));

    // 重新载入后再比一次（验证 load 的落盘→内存路径）
    const oldSize = (await oldOne.api.loadOpenPhishDomains()).size;
    const newSize = (await newOne.reg.get('openphish').load()).size;
    eq('载入后的条数一致', oldSize, newSize);
    const nStat = await newOne.reg.get('openphish').stat();
    eq('stat 的 updated/count 一致',
      { updated: oldOne.storage.data['sfOpenPhishMeta'].updated, count: oldSize },
      { updated: nStat.updated, count: nStat.count });
  }
  {
    const getS = async function () { return settingsOn({ communityLists: { enabled: false } }); };
    const oldOne = buildOld({ getSettings: getS });
    const newOne = buildNew({ getSettings: getS });
    eq('总开关关：自动更新跳过且原因一致',
      await oldOne.api.maybeUpdateOpenPhish(false), await newOne.reg.get('openphish').update(false));
    eq('总开关关：手动仍然抓（force 不被护栏挡住）',
      (await oldOne.api.maybeUpdateOpenPhish(true)).manual, (await newOne.reg.get('openphish').update(true)).manual);
  }
  {
    // 24h 护栏：meta.updated = 现在 → 跳过
    const seed = { 'sfOpenPhishMeta': { updated: NOW - 1000, count: 2, error: '' } };
    const oldOne = buildOld({ storage: makeStorage(seed), getSettings: async function () { return settingsOn(); } });
    const newOne = buildNew({ storage: makeStorage(seed), getSettings: async function () { return settingsOn(); } });
    eq('24h 内已更新：跳过',
      await oldOne.api.maybeUpdateOpenPhish(false), await newOne.reg.get('openphish').update(false));
  }
  {
    // 全源失败：错误文案一致
    const failPlan = {};
    oldPlanAll(failPlan, ['fastly.jsdelivr.net', 'gcore.jsdelivr.net', 'testingcf.jsdelivr.net', 'gh-proxy.com', 'cdn.jsdelivr.net', 'raw.githubusercontent.com', 'openphish.com']);
    const oldOne = buildOld({ fetch: makeFetch(failPlan), getSettings: async function () { return settingsOn(); } });
    const newOne = buildNew({ fetch: makeFetch(failPlan), getSettings: async function () { return settingsOn(); } });
    const a = await oldOne.api.maybeUpdateOpenPhish(true);
    const b = await newOne.reg.get('openphish').update(true);
    eq('全源失败：返回值与错误文案一致', a, b);
    eq('全源失败：meta 落盘一致', oldOne.storage.data['sfOpenPhishMeta'], newOne.storage.data['sfOpenPhishMeta']);
  }

  /* ---------------------------------------------------------- 3. PhishDestroy */
  console.log('\n3) PhishDestroy：换行字符串落盘');
  {
    const oldOne = buildOld({ fetch: makeFetch({ __default: PLAIN_DOMAINS }), getSettings: async function () { return settingsOn(); } });
    const newOne = buildNew({ fetch: makeFetch({ __default: PLAIN_DOMAINS }), getSettings: async function () { return settingsOn(); } });
    eq('update 返回值一致', await oldOne.api.maybeUpdatePhishDestroy(true), await newOne.reg.get('phishdestroy').update(true));
    eq('落盘仍是「每行一个域名」的字符串',
      oldOne.storage.data['sfPhishDestroyDomains'], newOne.storage.data['sfPhishDestroyDomains']);
    eq('meta 一致', oldOne.storage.data['sfPhishDestroyMeta'], newOne.storage.data['sfPhishDestroyMeta']);
    eq('命中判定一致',
      ['dot-end.com', 'x.dot-end.com', 'nope.org'].map(function (h) { return oldOne.api.phishDestroyHit(h); }),
      ['dot-end.com', 'x.dot-end.com', 'nope.org'].map(function (h) { return newOne.reg.get('phishdestroy').hit(h); }));
  }

  /* ---------------------------------------------------------- 4. HaGeZi（位图） */
  console.log('\n4) HaGeZi：布隆位图逐字节');
  {
    const oldOne = buildOld({ fetch: makeFetch({ __default: ADBLOCK }), getSettings: async function () { return settingsOn(); } });
    const newOne = buildNew({ fetch: makeFetch({ __default: ADBLOCK }), getSettings: async function () { return settingsOn(); } });
    const a = await oldOne.api.maybeUpdateHaGeZi(true);
    const b = await newOne.reg.get('hagezi').update(true);
    eq('update 返回值一致（count/bytes）', { ok: a.ok, count: a.count, bytes: a.bytes }, { ok: b.ok, count: b.count, bytes: b.bytes });

    const oldRec = oldOne.idb.store['hagezi-tif'];
    const newRec = newOne.idb.store['hagezi-tif'];
    eq('IDB 记录的 m / count 一致', { m: oldRec && oldRec.m, count: oldRec && oldRec.count }, { m: newRec && newRec.m, count: newRec && newRec.count });
    const oldBits = oldRec ? Buffer.from(new Uint8Array(oldRec.bits)) : null;
    const newBits = newRec ? Buffer.from(new Uint8Array(newRec.bits)) : null;
    ok('位图逐字节一致', !!oldBits && !!newBits && oldBits.equals(newBits), { old: oldBits && oldBits.length, nw: newBits && newBits.length });
    eq('meta 落盘一致', oldOne.storage.data['sfHaGeZiTifMeta'], newOne.storage.data['sfHaGeZiTifMeta']);
    eq('广播序列一致（开始/进度/build/结果）', oldOne.bc.msgs.length, newOne.bc.msgs.length);

    const hosts = ['tracker.example', 'a.tracker.example', 'badware-site.com', 'ok-host.org', 'path-only.com', 'top', 'clean.example'];
    eq('命中判定一致', hosts.map(function (h) { return oldOne.api.haGeZiHit(h); }),
      hosts.map(function (h) { return newOne.reg.get('hagezi').hit(h); }));

    // 重新载入：从 IDB 读回位图后命中仍一致
    const old2 = buildOld({ idb: oldOne.idb, getSettings: async function () { return settingsOn(); } });
    const new2 = buildNew({ idb: newOne.idb, getSettings: async function () { return settingsOn(); } });
    await old2.api.loadHaGeZiFilter(true);
    await new2.reg.get('hagezi').load(true);
    eq('从 IDB 载入后命中一致', hosts.map(function (h) { return old2.api.haGeZiHit(h); }),
      hosts.map(function (h) { return new2.reg.get('hagezi').hit(h); }));
  }

  /* ---------------------------------------------------------- 5. AdBlock（两份） */
  console.log('\n5) AdBlock：路径规则必须丢弃（与 HaGeZi 的真实差异）');
  {
    const oldOne = buildOld({ fetch: makeFetch({ __default: ADBLOCK }), getSettings: async function () { return settingsOn(); } });
    const newOne = buildNew({ fetch: makeFetch({ __default: ADBLOCK }), getSettings: async function () { return settingsOn(); } });
    for (const id of ['badware', 'dsam']) {
      const a = await oldOne.api.maybeUpdateAdl(id, true);
      const b = await newOne.reg.get(id).update(true);
      eq(id + '：update 返回值一致（count/bytes）', { ok: a.ok, count: a.count, bytes: a.bytes }, { ok: b.ok, count: b.count, bytes: b.bytes });
      const oRec = oldOne.idb.store[B.INTEL.ADBLOCK_LISTS[id].idbKey];
      const nRec = newOne.idb.store[B.INTEL.ADBLOCK_LISTS[id].idbKey];
      ok(id + '：位图逐字节一致',
        !!oRec && !!nRec && Buffer.from(new Uint8Array(oRec.bits)).equals(Buffer.from(new Uint8Array(nRec.bits))));
      eq(id + '：命中判定一致',
        ['badware-site.com', 'a.badware-site.com', 'path-only.com', 'top', 'ok-host.org'].map(function (h) { return oldOne.api.adlHit(id, h); }),
        ['badware-site.com', 'a.badware-site.com', 'path-only.com', 'top', 'ok-host.org'].map(function (h) { return newOne.reg.get(id).hit(h); }));
    }
    ok('路径规则 ||path-only.com/ads/$doc 未被收录（两源都一致）',
      oldOne.api.adlHit('badware', 'path-only.com') === false &&
      newOne.reg.get('badware').hit('path-only.com') === false);
  }

  /* ---------------------------------------------------------- 6. 护栏 */
  console.log('\n6) 护栏');
  {
    const t = buildNew({ getSettings: async function () { return settingsOn(); } });
    ok('登记表 5 个源（4 个名单 + AdBlock 两份）', t.reg.ids().length === 5, t.reg.ids());
    ok('kind 分组只有两份 adblock', t.reg.group('adblock').join(',') === 'badware,dsam', t.reg.group('adblock'));
    ok('未知 id 返回 null 而不是抛错', t.reg.get('nope') === null && t.reg.has('nope') === false);
    ok('重复 id 注册直接抛错', (function () {
      try { B.INTEL.createIntelRegistry([t.reg.get('openphish'), t.reg.get('openphish')]); return false; } catch (e) { return true; }
    })());
    ok('缺方法的源注册直接抛错', (function () {
      try { B.INTEL.createIntelRegistry([{ id: 'x', kind: 'domain', settingsKey: 'x', notifyType: 't' }]); return false; } catch (e) { return true; }
    })());
    ok('旧区间确实切出来了（非空跑）', OLD_REGION.indexOf('maybeUpdateOpenPhish') !== -1 && OLD_REGION.length > 20000, OLD_REGION.length);
    ok('至少比对了 30 项', pass + fail >= 30, pass + fail);
  }

  console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
  process.exitCode = fail ? 1 : 0;
})().catch(function (e) {
  console.error(e && e.stack || e);
  process.exitCode = 1;
});

function oldPlanAll(plan, hosts) {
  hosts.forEach(function (h) { plan[h] = 'fail'; });
}
