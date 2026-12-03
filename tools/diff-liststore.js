#!/usr/bin/env node
'use strict';
/**
 * tools/diff-liststore.js —— 自定义名单存储层「迁移前后行为一致」差分测试（P1 第 4 步）
 *
 * 做法：给两边装同一套**假 chrome.storage**，逐场景比对
 *   ① 回调拿到的值 ② 存储调用序列（顺序 + 参数）—— 两者都一致才算没变。
 * 比"读产物源码找关键字"可靠得多：镜像阈值、回落顺序、失败清理这些行为只有跑起来才看得见。
 *
 * 注意一处**有意的接口差异**：Node 里 require 的返回值
 *   旧版 = `{ SFListStore: API }`（IIFE 把 API 挂在 module.exports 上）
 *   新版 = `API` 本身（与 iocs/analyzer/resolver 三个包一致）
 *   浏览器侧 `self.SFListStore` / `window.SFListStore` 完全相同，而 Node 侧没有任何消费者。
 *   下面的 `pickApi()` 兼容这两种形状。
 *
 * 用法：node tools/diff-liststore.js [--verbose]
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VERBOSE = process.argv.includes('--verbose');
const BASE = path.join(ROOT, '.bak', process.env.SF_LISTSTORE_BASE || '20261201_1240_step1_3_discovery', 'rules', 'liststore.js');

if (!fs.existsSync(BASE)) {
  console.error('缺基线：' + BASE + '\n可用 SF_LISTSTORE_BASE=<快照目录名> 指定');
  process.exit(1);
}

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; if (VERBOSE) console.log('  ok   ' + name); return; }
  fail++;
  console.log('  FAIL ' + name + (extra ? '\n         ' + extra : ''));
}

const NEW_PATH = path.join(ROOT, 'rules', 'liststore.js');
const pickApi = (m) => (m && m.SFListStore) ? m.SFListStore : m;

/* ---------- 假 chrome.storage ---------- */
function installChrome(opt) {
  opt = opt || {};
  const log = [];
  let lastError = null;
  const areas = {};
  for (const name of ['local', 'sync']) {
    const cfg = opt[name];
    if (!cfg) { areas[name] = null; continue; }
    const data = Object.assign({}, cfg.data || {});
    areas[name] = {
      data,
      get(keys, cb) {
        log.push(name + '.get(' + JSON.stringify(keys) + ')');
        if (cfg.throwGet) throw new Error('boom');
        const out = {};
        for (const k of keys) if (Object.prototype.hasOwnProperty.call(data, k)) out[k] = data[k];
        cb(out);
      },
      set(obj, cb) {
        log.push(name + '.set(' + JSON.stringify(Object.keys(obj)) + ')');
        if (cfg.throwSet) { if (cb) cb(); throw new Error('boom'); }
        if (cfg.failSet) lastError = { message: 'quota' };
        Object.assign(data, obj);
        if (cb) cb();
        lastError = null;
      },
      remove(keys, cb) {
        log.push(name + '.remove(' + JSON.stringify(keys) + ')');
        for (const k of keys) delete data[k];
        if (cb) cb();
      }
    };
  }
  global.chrome = {
    runtime: { get lastError() { return lastError; } },
    storage: {
      get local() { return areas.local; },
      get sync() { return areas.sync; }
    }
  };
  return { log, areas };
}

/* ---------- 一次场景：两边各跑一遍，返回 {ret, log} ---------- */
function runCase(opt, op) {
  const result = {};
  for (const [tag, file] of [['old', BASE], ['new', NEW_PATH]]) {
    // 每次都重新加载：旧版在模块求值时就把 "有没有 chrome" 固化了
    delete require.cache[require.resolve(file)];
    if (opt === null) delete global.chrome; else installChrome(opt); // 旧版在模块求值时固化"有没有 chrome"
    const api = pickApi(require(file));
    const env = (opt === null) ? { log: [] } : installChrome(opt);   // 重置数据，再跑一遍操作
    const box = { ret: undefined, calls: 0 };
    op(api, function (v) { box.ret = v; });
    // 用 setTimeout 冲刷微任务/回调（chrome 回调是异步的，假实现是同步的，留一拍更稳）
    result[tag] = { box, log: env.log };
  }
  return result;
}

function compare(name, opt, op, expectCalls) {
  const r = runCase(opt, op);
  // 防"空跑通过"：有存储层却没有发生任何调用，说明假 chrome 没接上，两边都是空日志自然相等。
  // 只有"本来就不该调用存储"的场景（expectCalls === false）才允许空日志。
  const needCalls = (expectCalls !== false) && opt !== null;
  if (needCalls && r.old.log.length === 0) {
    t(name + ' —— 返回值与调用序列一致', false, '调用序列为空：假 chrome 未生效，本项是空跑');
    return r;
  }
  const ok = JSON.stringify(r.old.box.ret) === JSON.stringify(r.new.box.ret) &&
             JSON.stringify(r.old.log) === JSON.stringify(r.new.log);
  t(name + ' —— 返回值与调用序列一致', ok,
    'old ret=' + JSON.stringify(r.old.box.ret) + ' log=' + JSON.stringify(r.old.log) +
    '\n         new ret=' + JSON.stringify(r.new.box.ret) + ' log=' + JSON.stringify(r.new.log));
  return r;
}

/* ---------- 场景 ---------- */
console.log('=== diff-liststore · 迁移前后差分 ===');
console.log('基线：' + path.relative(ROOT, BASE));

/* 0. 无 chrome（纯网页预览） */
compare('无 chrome：read/write 都不炸且不调用存储', null, function (api, cb) {
  api.read(function () {});
  api.write({ allowlist: ['a.com'] }, function () {});
});

/* 1. 两层都在，local 为空 → 回落 sync 并迁移 */
compare('local 缺键 → 回落 sync 且写回 local 完成迁移',
  { local: { data: {} }, sync: { data: { allowlist: ['a.com', 'b.com'] } } },
  function (api, cb) { api.read(cb); });

/* 2. local 有键 → local 优先，sync 只补缺失项 */
compare('local 与 sync 各有键 → 取并集且 local 优先',
  { local: { data: { allowlist: ['local.com'] } }, sync: { data: { allowlist: ['sync.com'], customBadDomains: ['bad.com'] } } },
  function (api, cb) { api.read(cb); });

/* 3. local 全都有 → 完全不碰 sync */
compare('local 齐全 → 不触碰 sync',
  { local: { data: { allowlist: ['a.com'], customBadDomains: [], exceptionDomains: ['ok.com'] } }, sync: { data: { allowlist: ['x.com'] } } },
  function (api, cb) { api.read(cb); });

/* 4. 写小名单 → local.set + sync 镜像 */
compare('写小名单 → 先 local 后 sync 镜像',
  { local: { data: {} }, sync: { data: {} } },
  function (api, cb) { api.write({ allowlist: ['a.com'], notAList: 1, theme: 'dark' }, cb); });

/* 5. 写大名单（>7000）→ sync 镜像被删除而不是写入 */
compare('写超限名单 → sync 里删除旧键、只镜像小键',
  { local: { data: {} }, sync: { data: { allowlist: ['old.com'] } } },
  function (api, cb) {
    api.write({ allowlist: new Array(900).fill('long-domain-name.example.com'), customBadDomains: ['b.com'] }, cb);
  });

/* 6. 不含名单键 → 不写任何东西 */
compare('写入不含名单键 → 直接回 null 且不调用存储',
  { local: { data: {} }, sync: { data: {} } },
  function (api, cb) { api.write({ theme: 'dark', threshold: 60 }, cb); }, false);

/* 7. sync 镜像失败（配额）→ 回滚删除 */
compare('sync 镜像失败 → 删除已写入的键，local 仍成功',
  { local: { data: {} }, sync: { data: {}, failSet: true } },
  function (api, cb) { api.write({ allowlist: ['a.com'] }, cb); });

/* 8. 只有 sync（无 local）→ 读写都走 sync */
compare('只有 sync → read 读 sync、write 写 sync',
  { sync: { data: { allowlist: ['s.com'] } } },
  function (api, cb) { api.read(cb); api.write({ customBadDomains: ['x.com'] }, cb); });

/* 9. local.get 抛错 → 整体放弃，返回空对象，不回落 sync */
compare('local.get 抛错 → 返回空对象且不回落 sync',
  { local: { data: {}, throwGet: true }, sync: { data: { allowlist: ['a.com'] } } },
  function (api, cb) { api.read(cb); });

/* 10. API 形状 */
{
  delete global.chrome;
  delete require.cache[require.resolve(BASE)];
  delete require.cache[require.resolve(NEW_PATH)];
  const OLD = pickApi(require(BASE));
  const NEW = pickApi(require(NEW_PATH));
  t('导出键一致', JSON.stringify(Object.keys(OLD).sort()) === JSON.stringify(Object.keys(NEW).sort()),
    Object.keys(OLD).sort().join(',') + ' vs ' + Object.keys(NEW).sort().join(','));
  t('KEYS 一致', JSON.stringify(OLD.KEYS) === JSON.stringify(NEW.KEYS), JSON.stringify(NEW.KEYS));
  const probes = ['allowlist', 'customBadDomains', 'exceptionDomains', 'theme', '', 'BAD'];
  t('isListKey 判定一致', JSON.stringify(probes.map(OLD.isListKey)) === JSON.stringify(probes.map(NEW.isListKey)));
}

console.log('\n' + (fail === 0 ? '结论：一致（' + pass + ' 项全过）' : '结论：有差异（' + fail + ' 项失败）'));
process.exit(fail === 0 ? 0 : 1);
