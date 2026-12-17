#!/usr/bin/env node
'use strict';
/**
 * tools/test-cloud-version.js —— 云端名单版本（分发日期）与拒旧回归（2026-12-16）
 *
 * 覆盖三件事：
 *   1) 日期识别：云端 JSON 顶层 version / 镜像信封 at / 响应头 X-List-Version / Last-Modified；
 *   2) 设置页手动同步（ui/options/rules/cloud-list.js）：
 *      · 拉取时显示名单日期；
 *      · 候选名单或加密镜像日期早于上次分发日期 → 拒绝写入（继续尝试其它通道）；
 *      · X-Data-Stale: 1 的旧缓存响应直接拒绝；
 *   3) 后台自动同步（src/app/autoupdate/cloud.js + ports.createFetchJson）：
 *      · 响应头随 JSON 带回（不可枚举 __sfMeta）；
 *      · 旧日期 / 缺日期 / X-Data-Stale 均拒绝写入；新日期写入 meta.white/black.version。
 *
 * 跑法：node tools/test-cloud-version.js
 */
const fs = require('fs');
const path = require('path');
const os = require('os');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined ? '  → ' + String(extra).slice(0, 300) : '')); }
}

const BG = require(path.join(ROOT, 'bg', 'background-main.js'));
const P = BG.AUTO_CLOUD_PURE || {};
const AUTO = BG.AUTO || {};
const ENC = require('./encrypt_cloud.js');

// 1b. 打包时自动时间戳（Node 脚本 + 浏览器 pack-snapshot.html）
t('encrypt_cloud：autoStamp 生成带时区的本地 ISO 时间戳（精确到秒）',
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/.test(ENC.autoStamp(new Date(2026, 11, 17, 9, 5, 7))) &&
  ENC.autoStamp(new Date(2026, 11, 17, 9, 5, 7)).indexOf('2026-12-17T09:05:07') === 0);
t('encrypt_cloud：stampSourceText 更新已有 version 并保留其余文本',
  ENC.stampSourceText('{\n  "version": "2026-12-16",\n  "domains": ["a.com"]\n}', '2026-12-17T09:05:07+08:00')
    .indexOf('"version": "2026-12-17T09:05:07+08:00"') > 0);
t('encrypt_cloud：源码中打包时自动写回 JSON 与信封（不再沿用旧手写 version）', (() => {
  const src = fs.readFileSync(path.join(ROOT, 'tools', 'encrypt_cloud.js'), 'utf8');
  return /const ver = stamp;/.test(src) && /stampSourceText\(raw, ver\)/.test(src) &&
    /version: \(meta && meta\.version\) \|\| ''/.test(src);
})());
t('pack-snapshot.html：打包时自动生成时间戳并写入内层与信封',
  (() => {
    const hp = path.join(ROOT, '..', '..', 'SilverFoxBlocker-Cloud', 'pack-snapshot.html');
    if (!fs.existsSync(hp)) return true;   // 仓库外独立目录时跳过
    const html = fs.readFileSync(hp, 'utf8');
    return /function autoStamp/.test(html) && /version: \(meta && meta\.version\) \|\| ''/.test(html) &&
      /stamped = Object\.assign\(\{\}, stamped, \{ version: stamp \}\)/.test(html) &&
      /verifyRoundTrip\(stamped, null, \{ file: j\.file, version: stamp \}\)/.test(html);
  })());

function fakeHeaders(obj) {
  return { get: function (n) { return obj && Object.prototype.hasOwnProperty.call(obj, n) ? obj[n] : null; } };
}
function withMeta(obj, headers) {
  Object.defineProperty(obj, '__sfMeta', { value: { status: 200, headers: fakeHeaders(headers || {}) }, enumerable: false, configurable: true });
  return obj;
}

(async function main() {
  /* ------------------------------------------------------------ 1. 纯日期函数 */
  t('纯函数已从后台包导出', typeof P.cloudVersionOf === 'function' && typeof P.cloudStoredVersion === 'function' &&
    typeof P.cloudVersionOlder === 'function' && typeof P.cloudDateOf === 'function');
  t('version=YYYY-MM-DD 直接识别', P.cloudVersionOf({ version: '2026-12-16' }) === '2026-12-16');
  // 2026-12-17：版本升级为自动生成的完整时间戳——比较保留时间，展示日期另走 cloudDateOf
  t('ISO 时间保留完整时间戳，展示时只取日期部分',
    P.cloudVersionOf({ version: '2026-12-16T23:59:00+08:00' }) === '2026-12-16T23:59:00+08:00' &&
    P.cloudDateOf('2026-12-16T23:59:00+08:00') === '2026-12-16');
  t('旧信封 at 保留完整时间', P.cloudVersionOf({ at: '2026-11-23T10:09:54.000Z' }) === '2026-11-23T10:09:54.000Z');
  t('同日不同时刻也能比较先后（精确到秒）',
    P.cloudVersionOlder('2026-12-17T08:00:00+08:00', '2026-12-17T09:00:00+08:00') === true &&
    P.cloudVersionOlder('2026-12-17T09:00:00+08:00', '2026-12-17T08:00:00+08:00') === false &&
    P.cloudVersionOlder('2026-12-17T09:00:00+08:00', '2026-12-17T09:00:00+08:00') === false);
  t('纯日期与完整时间可混比（旧基线不被同日新快照卡住）',
    P.cloudVersionOlder('2026-12-16', '2026-12-17T00:00:01+08:00') === true);
  t('兼容 updatedAt / date 字段', P.cloudVersionOf({ updatedAt: '2026-12-10' }) === '2026-12-10' &&
    P.cloudVersionOf({ date: '2026-12-11' }) === '2026-12-11');
  t('非法日期返回空串', P.cloudVersionOf({ version: '2026-13-40' }) === '' && P.cloudVersionOf({ version: 'v2' }) === '');
  t('旧版 meta 的 updated（本机时间戳）可作回退基线', P.cloudStoredVersion({ updated: new Date(2026, 11, 15, 12, 0, 0).getTime() }) === '2026-12-15');
  t('新 meta 优先用显式 version', P.cloudStoredVersion({ version: '2026-12-16', updated: 1 }) === '2026-12-16');
  t('日期先后比较', P.cloudVersionOlder('2026-11-23', '2026-12-16') === true &&
    P.cloudVersionOlder('2026-12-16', '2026-12-16') === false &&
    P.cloudVersionOlder('2026-12-17', '2026-12-16') === false);

  /* ------------------------------------------------------------ 2. 后台自动同步 */
  function fakeCloud(log, store, opts) {
    opts = opts || {};
    let clock = 1700000000000;
    return {
      flags: {
        read: function (cb) { cb({ autoVer: { github: true, edge: false, chrome: false }, autoCloud: true }); },
        due: async function () { return true; },
        markRun: function (k) { log.push('markRun:' + k); }
      },
      fetchJson: function (url) {
        log.push('fetch:' + url.split('?')[1]);
        return opts.fetch ? opts.fetch(url) : Promise.resolve(withMeta({ version: '2026-12-17', domains: ['new.com'] }, {}));
      },
      CLOUD_KEYS: { white: 'sfCloudWhite', black: 'sfCloudBlack', correct: 'sfCloudCorrect', exception: 'sfCloudException', meta: 'sfCloudListMeta' },
      CLOUD_API: 'API', CLOUD_API_KEY: 'K', LAST_CLOUD_KEY: 'sfAutoLastRunCloud', cloudPeriod: 1440,
      extractDomains: P.extractDomains, sameList: P.sameList,
      cloudVersionOf: P.cloudVersionOf, cloudStoredVersion: P.cloudStoredVersion, cloudVersionOlder: P.cloudVersionOlder,
      sanitize: function (arr) { return { list: arr.slice(), dropped: [], wild: [] }; },
      normCorrect: function () { return []; },
      storage: {
        local: {
          get: function (d, cb) {
            const o = {};
            Object.keys(d).forEach(function (k) { o[k] = Object.prototype.hasOwnProperty.call(store, k) ? store[k] : d[k]; });
            cb(o);
          },
          set: function (o, cb) { log.push('set:' + Object.keys(o).sort().join(',')); Object.assign(store, o); if (cb) cb(); }
        }
      },
      runtime: { lastError: null },
      log: function () {}, warn: function () {}, now: function () { return clock; }
    };
  }
  function baseStore(ver) {
    return {
      sfCloudWhite: ['old.com'], sfCloudBlack: ['old-bad.com'],
      sfCloudListMeta: {
        white: { updated: 1700000000000, version: ver },
        black: { updated: 1700000000000, version: ver }
      }
    };
  }

  // 2a. 候选日期更旧 → 拒绝写入，不写盘、不 markRun
  {
    const log = [];
    const store = baseStore('2026-12-16');
    const port = fakeCloud(log, store, {
      fetch: function () { return Promise.resolve(withMeta({ version: '2026-11-23', domains: ['stale.com'] }, {})); }
    });
    const r = await AUTO.createCloudSync(port).run(true);
    t('后台：旧分发日期被拒绝', r && r.ok === false && r.rejected === 'older' && /2026-11-23/.test(r.error || ''), JSON.stringify(r));
    t('后台：旧日期不写盘、不 markRun', !log.some(function (x) { return x.indexOf('set:') === 0 || x === 'markRun:sfAutoLastRunCloud'; }), JSON.stringify(log));
    t('后台：旧日期不覆盖本地名单', store.sfCloudWhite[0] === 'old.com' && store.sfCloudListMeta.white.version === '2026-12-16');
  }

  // 2b. 已有基线但候选没有日期 → 同样拒绝（无法确认不旧）
  {
    const log = [];
    const store = baseStore('2026-12-16');
    const port = fakeCloud(log, store, {
      fetch: function () { return Promise.resolve(withMeta({ domains: ['nodate.com'] }, {})); }
    });
    const r = await AUTO.createCloudSync(port).run(true);
    t('后台：缺分发日期且有基线 → 拒绝', r && r.ok === false && /缺少分发日期/.test(r.error || ''), JSON.stringify(r));
    t('后台：缺日期不写盘', !log.some(function (x) { return x.indexOf('set:') === 0; }), JSON.stringify(log));
  }

  // 2c. X-Data-Stale: 1 → 拒绝（即使 JSON 版本更新）
  {
    const log = [];
    const store = baseStore('2026-12-16');
    const port = fakeCloud(log, store, {
      fetch: function () { return Promise.resolve(withMeta({ version: '2026-12-17', domains: ['stale.com'] }, { 'X-Data-Stale': '1' })); }
    });
    const r = await AUTO.createCloudSync(port).run(true);
    t('后台：X-Data-Stale 旧副本被拒绝', r && r.ok === false && /X-Data-Stale/.test(r.error || ''), JSON.stringify(r));
    t('后台：X-Data-Stale 不写盘', !log.some(function (x) { return x.indexOf('set:') === 0; }), JSON.stringify(log));
  }

  // 2d. 新日期（黑名单用 JSON version，白名单用响应头 X-List-Version 兜底）→ 写入 meta.version
  {
    const log = [];
    const store = baseStore('2026-12-16');
    const port = fakeCloud(log, store, {
      fetch: function (url) {
        if (url.indexOf('type=white') >= 0) {
          return Promise.resolve(withMeta({ domains: ['new-white.com'] }, { 'X-List-Version': '2026-12-17' }));
        }
        return Promise.resolve(withMeta({ version: '2026-12-17', domains: ['new-black.com'] }, {}));
      }
    });
    const r = await AUTO.createCloudSync(port).run(true);
    t('后台：新日期写入成功', r && r.ok === true, JSON.stringify(r));
    t('后台：meta 记录分发日期（JSON 与响应头两种来源）',
      store.sfCloudListMeta && store.sfCloudListMeta.white && store.sfCloudListMeta.white.version === '2026-12-17' &&
      store.sfCloudListMeta.black && store.sfCloudListMeta.black.version === '2026-12-17' &&
      store.sfCloudListMeta.dist === '2026-12-17',
      JSON.stringify(store.sfCloudListMeta));
    t('后台：新名单确实落盘', store.sfCloudWhite[0] === 'new-white.com' && store.sfCloudBlack[0] === 'new-black.com');
    t('后台：成功后 markRun', log.indexOf('markRun:sfAutoLastRunCloud') !== -1, JSON.stringify(log));
  }

  // 2d2. 2026-12-17（改进2）：同时间戳但内容不同 → 冲突拒绝；同时间戳同内容 → 正常
  {
    const log = [];
    const store = baseStore('2026-12-17T09:00:00+08:00');
    const port = fakeCloud(log, store, {
      fetch: function (url) {
        return Promise.resolve(withMeta({ version: '2026-12-17T09:00:00+08:00',
          domains: url.indexOf('type=white') >= 0 ? ['changed-white.com'] : ['changed-black.com'] }, {}));
      }
    });
    // 先写入一次拿到 hash，再以同时间戳不同内容重试
    const r1 = await AUTO.createCloudSync(port).run(true);
    const hw = store.sfCloudListMeta.white.hash, hb = store.sfCloudListMeta.black.hash;
    t('后台：写入 meta 记录内容指纹', r1 && r1.ok === true && /^[0-9a-f]{16}$/.test(hw) && /^[0-9a-f]{16}$/.test(hb), hw + '/' + hb);
    log.length = 0;
    const port2 = fakeCloud(log, store, {
      fetch: function (url) {
        return Promise.resolve(withMeta({ version: '2026-12-17T09:00:00+08:00',
          domains: url.indexOf('type=white') >= 0 ? ['other-white.com'] : ['other-black.com'] }, {}));
      }
    });
    const r2 = await AUTO.createCloudSync(port2).run(true);
    t('后台：同时间戳不同内容被拒绝', r2 && r2.ok === false && r2.rejected === 'conflict' && /同一时间戳/.test(r2.error || ''), JSON.stringify(r2));
    t('后台：冲突不写盘、不 markRun', !log.some(function (x) { return x.indexOf('set:') === 0 || x === 'markRun:sfAutoLastRunCloud'; }) &&
      store.sfCloudWhite[0] === ['changed-white.com'][0], JSON.stringify(log));
  }

  // 2e. 首次同步（无基线）：无版本的旧测试桩仍可写入（向后兼容），有版本则记录
  {
    const log = [];
    const store = {};
    const port = fakeCloud(log, store, {
      fetch: function (url) {
        return Promise.resolve({ domains: url.indexOf('type=white') >= 0 ? ['a.com'] : ['bad.com'] });
      }
    });
    const r = await AUTO.createCloudSync(port).run(true);
    t('后台：首次同步无版本不误拒', r && r.ok === true && store.sfCloudListMeta && store.sfCloudListMeta.white.version === '', JSON.stringify(r));
  }

  // 2f. createFetchJson 把响应头带回（不可枚举，原 JSON 形状不变）
  {
    const fetchJson = AUTO.createFetchJson({
      fetch: async function () {
        return {
          ok: true, status: 200,
          headers: fakeHeaders({ 'X-List-Version': '2026-12-16', 'X-Data-Stale': '0' }),
          text: async function () { return JSON.stringify({ domains: ['a.com'], version: '2026-12-16' }); }
        };
      },
      AbortController: class { constructor() { this.signal = {}; } abort() {} },
      setTimeout: function () { return 0; }, clearTimeout: function () {}
    });
    const out = await fetchJson('https://example.test/list', {}, 100);
    t('端口：fetchJson 返回原 JSON 形状', out && out.domains && out.domains[0] === 'a.com' && out.version === '2026-12-16');
    t('端口：__sfMeta 不可枚举、可读响应头',
      Object.keys(out).indexOf('__sfMeta') === -1 &&
      out.__sfMeta && out.__sfMeta.headers.get('X-List-Version') === '2026-12-16' &&
      P.cloudVersionOf(out) === '2026-12-16');
    t('端口：JSON.stringify 不含 __sfMeta', JSON.stringify(out).indexOf('__sfMeta') === -1);
  }

  /* ------------------------------------------------------------ 3. 设置页手动同步（真实模块） */
  const store = {};
  global.chrome = {
    runtime: { lastError: null, id: 'test', getManifest: function () { return { version: '0.0.0' }; } },
    storage: {
      local: {
        get: function (d, cb) {
          const o = {};
          Object.keys(d).forEach(function (k) { o[k] = Object.prototype.hasOwnProperty.call(store, k) ? store[k] : d[k]; });
          cb(o);
        },
        set: function (o, cb) { Object.assign(store, o); if (cb) cb(); }
      },
      sync: { get: function (d, cb) { cb(d); }, set: function (o, cb) { if (cb) cb(); } }
    }
  };
  global.document = { readyState: 'complete', addEventListener: function () {}, querySelector: function () { return null; } };
  if (!global.window) global.window = {};
  if (!global.window.crypto) global.window.crypto = require('crypto').webcrypto;

  const esbuild = require('esbuild');
  const built = esbuild.buildSync({
    entryPoints: [path.join(ROOT, 'ui', 'options', 'rules', 'cloud-list.js')],
    bundle: true, write: false, format: 'cjs', platform: 'node', target: 'es2020', logLevel: 'silent'
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require);
  const createCloudList = mod.exports && mod.exports.createCloudList;
  t('设置页模块可加载并导出 createCloudList', typeof createCloudList === 'function');

  const els = {
    cloudListStatus: { textContent: '', title: '' },
    cloudDropRow: { style: {}, textContent: '' },
    cloudDropDetail: { textContent: '' }
  };
  const api = createCloudList({
    $: function (id) { return els[id] || null; },
    hasStorageLocal: function () { return true; },
    toast: function () {},
    formatTime: function () { return '2026-12-16 13:00'; },
    giteeRepo: 'owner/repo',
    t: function (zh, en) { return zh; },
    isEn: function () { return false; },
    translate: function (x) { return x; }
  });
  t('设置页模块确实返回 fetch / refreshStatus', api && typeof api.fetch === 'function' && typeof api.refreshStatus === 'function');

  // fetch 桩：按 URL 返回不同响应（记录被请求的通道，便于确认跳过/继续）
  const origFetch = global.fetch;
  let called = [];
  let route = function () { return { ok: false, status: 404, headers: fakeHeaders({}), body: 'nope' }; };
  global.fetch = function (url) {
    const u = String(url);
    called.push(u);
    const r = route(u);
    return Promise.resolve({
      ok: !!r.ok, status: r.status || 200,
      headers: fakeHeaders(r.headers || {}),
      text: async function () { return typeof r.body === 'string' ? r.body : JSON.stringify(r.body); }
    });
  };
  function resetRoute(fn) { called = []; route = fn; }

  // 3a. 正常拉取新版本 + 显示名单日期
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: { 'X-Data-Source': 'GitHub' }, body: { version: '2026-12-17', domains: ['new-white.com'] } };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  let r = await api.fetch('white', '2026-12-16');
  t('设置页：新版本通过并返回日期', r && r.version === '2026-12-17' && r.list && r.list[0] === 'new-white.com', JSON.stringify(r && { v: r.version, l: r.list }));
  t('设置页：读取响应头 X-Data-Source', r && r.dataSource === 'GitHub', r && r.dataSource);

  // 3b. 名单日期早于上次 → 拒绝该通道
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: {}, body: { version: '2026-11-23', domains: ['old-white.com'] } };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  let err = null;
  try { await api.fetch('white', '2026-12-16'); } catch (e) { err = e; }
  t('设置页：名单日期更旧被拒绝', !!err && /名单日期 2026-11-23 早于上次更新的 2026-12-16/.test(err.message || ''), err && err.message);

  // 3c. 缺少版本号且有基线 → 拒绝
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: {}, body: { domains: ['no-ver.com'] } };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  err = null;
  try { await api.fetch('white', '2026-12-16'); } catch (e) { err = e; }
  t('设置页：缺日期且有基线被拒绝', !!err && /无法识别名单日期/.test(err.message || ''), err && err.message);

  // 3d. X-Data-Stale: 1 旧缓存 → 拒绝（即使版本号更新）
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: { 'X-Data-Stale': '1' }, body: { version: '2026-12-20', domains: ['stale.com'] } };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  err = null;
  try { await api.fetch('white', '2026-12-16'); } catch (e) { err = e; }
  t('设置页：X-Data-Stale 旧副本被拒绝', !!err && /X-Data-Stale/.test(err.message || ''), err && err.message);

  // 3e. 加密镜像：信封/名单日期旧于上次 → 拒绝（API 失败后走 GitHub raw 镜像）
  const oldEnv = ENC.encryptJson({ domains: ['old-mirror.com'] }, ENC.DEFAULT_PASS, { file: 'whitelist.json', version: '2026-11-23' });
  oldEnv.at = '2026-11-23T02:00:00.000Z';   // 改进4后 at 也参与快照时间比较，旧镜像必须同时是旧快照
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) return { ok: false, status: 500, headers: {}, body: 'down' };
    if (u.indexOf('raw.githubusercontent.com') >= 0) return { ok: true, status: 200, headers: {}, body: oldEnv };
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  err = null;
  try { await api.fetch('white', '2026-12-16'); } catch (e) { err = e; }
  t('设置页：旧加密镜像日期被拒绝', !!err && /(加密镜像日期|名单日期) 2026-11-23 早于上次更新的 2026-12-16/.test(err.message || ''), err && err.message);
  t('设置页：旧镜像被拒后没有返回名单', !!err);

  // 3f. 新镜像：信封 version + 内层 version 都新 → 接受并带日期
  const newEnv = ENC.encryptJson({ version: '2026-12-17', domains: ['new-mirror.com'] }, ENC.DEFAULT_PASS, { file: 'whitelist.json', version: '2026-12-17' });
  newEnv.at = '2026-12-17T00:00:00.000Z';
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) return { ok: false, status: 500, headers: {}, body: 'down' };
    if (u.indexOf('raw.githubusercontent.com') >= 0) return { ok: true, status: 200, headers: {}, body: newEnv };
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  r = null;
  try { r = await api.fetch('white', '2026-12-16'); } catch (e) { r = null; }
  t('设置页：新镜像经解密后通过', !!r && r.version === '2026-12-17' && r.list && r.list[0] === 'new-mirror.com',
    r ? JSON.stringify({ v: r.version, l: r.list, s: r.source }) : 'rejected');

  // 3h. 2026-12-17：内层 JSON 的旧 version 不压住更新的响应头 / 镜像信封时间戳
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: { 'X-List-Version': '2026-12-17T09:30:00+08:00' },
        body: { version: '2026-12-16', domains: ['fresh-api.com'] } };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  r = null;
  try { r = await api.fetch('white', '2026-12-17T08:00:00+08:00'); } catch (e) { r = null; }
  t('设置页：响应头新时间戳胜过 JSON 里的旧 version',
    !!r && r.version === '2026-12-17T09:30:00+08:00' && r.list && r.list[0] === 'fresh-api.com',
    r ? JSON.stringify({ v: r.version, l: r.list }) : 'rejected');

  // 3i. 镜像：内层 JSON 还是旧日期，但信封已由打包工具盖上今天的新时间戳 → 应接受
  const envStaleInner = ENC.encryptJson({ version: '2026-12-16', domains: ['mirror-new.com'] }, ENC.DEFAULT_PASS,
    { file: 'whitelist.json', version: '2026-12-17T09:45:00+08:00' });
  envStaleInner.at = '2026-12-17T01:45:00.000Z';
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) return { ok: false, status: 500, headers: {}, body: 'down' };
    if (u.indexOf('raw.githubusercontent.com') >= 0) return { ok: true, status: 200, headers: {}, body: envStaleInner };
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  r = null;
  try { r = await api.fetch('white', '2026-12-17T08:00:00+08:00'); } catch (e) { r = null; }
  t('设置页：信封新时间戳 + 内层旧 version 被接受（不被自己的旧字段拦住）',
    !!r && r.version === '2026-12-17T09:45:00+08:00' && r.list && r.list[0] === 'mirror-new.com',
    r ? JSON.stringify({ v: r.version, l: r.list }) : 'rejected');

  // 3j. 2026-12-17（改进2）：同时间戳但内容不同 → 拒绝该通道
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: {}, body: { version: '2026-12-17T09:00:00+08:00', domains: ['conflict.com'] } };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  err = null;
  try { await api.fetch('white', '2026-12-17T09:00:00+08:00', 'deadbeefdeadbeef'); } catch (e) { err = e; }
  t('设置页：同时间戳不同内容被拒绝', !!err && /同一时间戳.*内容与上次同步不同/.test(err.message || ''), err && err.message);

  // 3k. 2026-12-17（改进3）：主接口被拒后降级镜像成功，返回前序通道被拒原因
  const envGood = ENC.encryptJson({ version: '2026-12-17T10:00:00+08:00', domains: ['mirror-ok.com'] }, ENC.DEFAULT_PASS,
    { file: 'whitelist.json', version: '2026-12-17T10:00:00+08:00' });
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) {
      return { ok: true, status: 200, headers: {}, body: { version: '2026-12-16', domains: ['old-api.com'] } };
    }
    if (u.indexOf('raw.githubusercontent.com') >= 0) return { ok: true, status: 200, headers: {}, body: envGood };
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  r = null;
  try { r = await api.fetch('white', '2026-12-17T09:00:00+08:00'); } catch (e) { r = null; }
  t('设置页：降级镜像成功时带回前序通道被拒原因',
    !!r && r.source === 'GitHub 镜像' && Array.isArray(r.skipped) &&
    r.skipped.some(function (x) { return /^云端接口：/.test(x) && /早于上次更新/.test(x); }),
    r ? JSON.stringify({ s: r.source, k: r.skipped }) : 'rejected');

  // 3l. 2026-12-17（改进4）：信封 version 旧但 at 更新 → r.version 取真实快照时间，另记标注版本
  const envAtNewer = ENC.encryptJson({ version: '2026-12-16', domains: ['snap-new.com'] }, ENC.DEFAULT_PASS,
    { file: 'whitelist.json', version: '' });
  envAtNewer.at = '2026-12-17T11:30:00+08:00';
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) return { ok: false, status: 500, headers: {}, body: 'down' };
    if (u.indexOf('raw.githubusercontent.com') >= 0) return { ok: true, status: 200, headers: {}, body: envAtNewer };
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  r = null;
  try { r = await api.fetch('white', '2026-12-17T08:00:00+08:00'); } catch (e) { r = null; }
  t('设置页：信封 at 比内层标注版本新时，version 取真实快照时间',
    !!r && r.version === '2026-12-17T11:30:00+08:00' &&
    r.labelVersion === '2026-12-16' && r.snapshotAt === '2026-12-17T11:30:00+08:00',
    r ? JSON.stringify({ v: r.version, l: r.labelVersion, s: r.snapshotAt }) : 'rejected');

  // 3m. Last-Modified 作为快照时间来源（信封无 version 且 at 旧）
  const envOldAt = ENC.encryptJson({ version: '2026-12-16', domains: ['lm-new.com'] }, ENC.DEFAULT_PASS,
    { file: 'whitelist.json', version: '' });
  envOldAt.at = '2026-12-16T01:00:00.000Z';
  resetRoute(function (u) {
    if (u.indexOf('api.silverfoxblocker') >= 0) return { ok: false, status: 500, headers: {}, body: 'down' };
    if (u.indexOf('raw.githubusercontent.com') >= 0) {
      return { ok: true, status: 200, headers: { 'Last-Modified': 'Thu, 17 Dec 2026 03:00:00 GMT' }, body: envOldAt };
    }
    return { ok: false, status: 404, headers: {}, body: 'nope' };
  });
  r = null;
  try { r = await api.fetch('white', '2026-12-17T08:00:00+08:00'); } catch (e) { r = null; }
  t('设置页：Last-Modified 晚于信封 at 时取 Last-Modified',
    !!r && r.version === '2026-12-17T03:00:00.000Z' && r.labelVersion === '2026-12-16',
    r ? JSON.stringify({ v: r.version, l: r.labelVersion }) : 'rejected');

  // 3g. 状态行显示名单日期（刷新区）
  store.sfCloudWhite = ['a.com'];
  store.sfCloudBlack = ['bad.com'];
  store.sfCloudMetaDummy = null;
  store.sfCloudListMeta = {
    white: { updated: 1700000000000, version: '2026-12-16', count: 1, wild: 0, paths: 0, dropped: 0, correct: 0, exceptions: 0, source: '云端接口' },
    black: { updated: 1700000000000, version: '2026-12-16', count: 1, wild: 0, paths: 0, dropped: 0, source: '云端接口' },
    dist: '2026-12-16'
  };
  els.cloudListStatus.textContent = '';
  api.refreshStatus();
  t('设置页：状态行显示名单日期', /名单日期 2026-12-16/.test(els.cloudListStatus.textContent || ''), els.cloudListStatus.textContent);

  // 3g2. 2026-12-17（改进3）：刷新后仍显示前序通道被拒提示与备用源
  store.sfCloudListMeta.white.source = 'GitHub 镜像';
  store.sfCloudListMeta.white.skipped = ['云端接口：名单日期 2026-12-16 早于上次更新的 2026-12-17，已拒绝写入'];
  els.cloudListStatus.textContent = '';
  api.refreshStatus();
  const st = els.cloudListStatus.textContent || '';
  t('设置页：刷新后状态行显示前序通道被拒原因与已改用来源',
    /前序通道被拒/.test(st) && /云端接口：/.test(st) && /已改用 GitHub 镜像/.test(st), st);

  // 3g3. 2026-12-17（改进4）：标注版本与快照时间日期不同 → 状态行同时显示
  store.sfCloudListMeta.white.version = '2026-12-17T11:30:00+08:00';
  store.sfCloudListMeta.white.labelVersion = '2026-12-16';
  store.sfCloudListMeta.white.snapshotAt = '2026-12-17T11:30:00+08:00';
  els.cloudListStatus.textContent = '';
  api.refreshStatus();
  const st2 = els.cloudListStatus.textContent || '';
  t('设置页：标注版本与快照时间不同则分别显示（主日期为快照日）',
    /白名单 2026-12-17（标注 2026-12-16 · 快照 2026-12-17）/.test(st2), st2);

  global.fetch = origFetch;

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  if (fail) process.exit(1);
})().catch(function (e) { console.error(e); process.exit(2); });
