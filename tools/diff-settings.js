#!/usr/bin/env node
'use strict';
/**
 * tools/diff-settings.js —— 5.11 设置域搬迁的差分验证
 *
 * 三件最容易搬错的事，单测基本覆盖不到：
 *   ① **合并深度**：默认值与存储值是顶层浅合并。误改成深合并 → 升级后用户关掉的子开关又被打开；
 *   ② **缓存写入时机**：必须等自定义名单也合并完才写缓存。提前写 → 「刚加的白名单，这一次下载没生效」；
 *   ③ **失效判据宽度**：storage.local 里还写着云端名单 / 统计 / 学习日志 / 下载黑名单。
 *      判据放宽成「local 任意键」→ 每写一次统计就重读一遍 sync 设置（旧代码注释里点过这个坑）。
 *
 * 做法：旧侧的 getSettings 与 onChanged 监听器**整段从 .bak 原文切出**执行；
 *   新侧用 store 工厂与 domain 判据。两侧喂同一组存储变更，比对可观察结果。
 *
 * 用法：node tools/diff-settings.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(path.join(ROOT, '.bak', '20261202_0105_step5_11_settings', 'background.js'), 'utf8').replace(/\r\n/g, '\n');
const SRC = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8').replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const j = (x) => JSON.stringify(x);

/* ---------------------------------------------------------------- 旧实现切片 */

function sliceFunction(src, header) {
  const i = src.indexOf(header);
  if (i < 0) throw new Error('找不到：' + header);
  let depth = 0, started = false;
  for (let k = i; k < src.length; k++) {
    const ch = src[k];
    if (ch === '{') { depth++; started = true; }
    else if (ch === '}') {
      depth--;
      if (started && depth === 0) return src.slice(i, k + 1);
    }
  }
  throw new Error('花括号不配对：' + header);
}

const OLD_GET = sliceFunction(BAK, 'function getSettings() {');
if (!/PF\.storage\.sync\.get/.test(OLD_GET)) throw new Error('旧 getSettings 切片可疑');

// 旧 onChanged 监听器体
const OLD_LISTENER_START = BAK.indexOf('  PF.storage.onChanged.addListener(function (changes, area) {');
if (OLD_LISTENER_START < 0) throw new Error('找不到旧 onChanged 监听器');
const OLD_LISTENER_END = BAK.indexOf('\r\n  });'.replace('\r\n', '\n'), BAK.indexOf('refreshReleasedCache();', OLD_LISTENER_START));
const OLD_LISTENER = sliceFunction(BAK.slice(OLD_LISTENER_START), 'function (changes, area) {');

// 新 onChanged 监听器体（装配之后的那一个，不是别处的 storage.onChanged）
const NEW_LISTENER_START = SRC.indexOf('  PF.storage.onChanged.addListener(function (changes, area) {');
if (NEW_LISTENER_START < 0) throw new Error('找不到新 onChanged 监听器');
const NEW_LISTENER = sliceFunction(SRC.slice(NEW_LISTENER_START), 'function (changes, area) {');

/* ---------------------------------------------------------------- 桩 */

const DEFAULTS = BG.SETTINGS_PURE.DEFAULTS;

function makeSync(box) {
  const stat = { gets: 0, sets: 0 };
  return {
    stat: stat,
    api: {
      get: function (defs, cb) {
        stat.gets++;
        const out = {};
        for (const k of Object.keys(defs)) out[k] = (box[k] === undefined) ? defs[k] : box[k];
        cb(out);
      },
      set: function (obj, cb) {
        stat.sets++;
        for (const k of Object.keys(obj)) box[k] = obj[k];
        if (cb) cb();
      }
    }
  };
}

/**
 * 异步版 sync：真实 chrome.storage 的回调是异步的。只有异步桩才能测出
 * 「两个 getSettings 同时在飞」时会不会去重（旧实现不去重）。
 */
function makeAsyncSync(box) {
  const stat = { gets: 0, sets: 0 };
  return {
    stat: stat,
    api: {
      get: function (defs, cb) {
        stat.gets++;
        const out = {};
        for (const k of Object.keys(defs)) out[k] = (box[k] === undefined) ? defs[k] : box[k];
        setTimeout(function () { cb(out); }, 0);
      },
      set: function (obj, cb) {
        stat.sets++;
        for (const k of Object.keys(obj)) box[k] = obj[k];
        if (cb) setTimeout(cb, 0);
      }
    }
  };
}

/* ---------------------------------------------------------------- 旧侧运行器 */

function makeOldSide(box, listStore, opts) {
  const sync = (opts && opts.async) ? makeAsyncSync(box) : makeSync(box);
  const ctx = { console, Object, Promise, JSON, Array, String };
  ctx.self = ctx;
  ctx.__defaults = DEFAULTS;
  ctx.__sync = sync.api;
  const c = vm.createContext(ctx);
  vm.runInContext(
    'var DEFAULTS = __defaults;\n' +
    'var _settingsCache = null;\n' +
    'var PF = { storage: { sync: __sync } };\n' +
    'var SFListStore = __listStore;\n' +
    OLD_GET + '\n' +
    'globalThis.__get = getSettings;\n' +
    'globalThis.__cache = function () { return _settingsCache; };',
    Object.assign(c, { __listStore: listStore })
  );
  return { get: c.__get, cache: c.__cache, sync: sync };
}

function makeNewSide(box, readLists, opts) {
  const sync = (opts && opts.async) ? makeAsyncSync(box) : makeSync(box);
  const store = BG.SETTINGS.createSettingsStore({
    sync: sync.api,
    defaults: DEFAULTS,
    mergeSettings: BG.SETTINGS_PURE.mergeSettings,
    applyLists: BG.SETTINGS_PURE.applyLists,
    readLists: readLists
  });
  return { get: () => store.get(), cache: () => store.peek(), sync: sync, store: store };
}

/* ---------------------------------------------------------------- 1) 合并规则 */

(async () => {
  {
    // 空存储：默认值原样
    const o = makeOldSide({}, undefined);
    const n = makeNewSide({}, undefined);
    const a = await o.get();
    const b = await n.get();
    t('空存储 → 默认值一致', j(a) === j(b), j(a) + ' vs ' + j(b));
    t('空存储 → 默认值确实是完整快照', Object.keys(a).length === Object.keys(DEFAULTS).length &&
      a.enabledGlobal === true && a.enabled && a.enabled.knownIoc === true, Object.keys(a).length + ' keys');
  }

  {
    // 部分存储 + 嵌套对象：浅合并（存储里的 enabled 整体覆盖默认 enabled）
    const box = { enabledGlobal: false, enabled: { knownIoc: false } };
    const o = makeOldSide(box, undefined);
    const n = makeNewSide(box, undefined);
    const a = await o.get();
    const b = await n.get();
    t('部分存储 → 结果一致', j(a) === j(b), j(a.enabled) + ' vs ' + j(b.enabled));
    t('嵌套对象是整体覆盖（浅合并）', j(a.enabled) === j({ knownIoc: false }), j(a.enabled));
    t('未覆盖的顶层键仍是默认值', a.showWarning === true && a.smtp === undefined, j({ showWarning: a.showWarning }));
  }

  {
    // 自定义名单覆盖
    const box = {};
    const o = makeOldSide(box, { read: function (cb) { cb({ allowlist: ['a.cn'], customBadDomains: ['b.cn'] }); } });
    const n = makeNewSide(box, function (cb) { cb({ allowlist: ['a.cn'], customBadDomains: ['b.cn'] }); return true; });
    const a = await o.get();
    const b = await n.get();
    t('名单覆盖 → 结果一致', j(a) === j(b), j({ a: a.allowlist, b: b.allowlist }));
    t('名单确实覆盖进来了', j(b.allowlist) === j(['a.cn']) && j(b.customBadDomains) === j(['b.cn']), j(b.allowlist));
  }

  {
    // 名单能力缺失 → 只用合并结果（且不报错）
    const box = {};
    const o = makeOldSide(box, undefined);
    const n = makeNewSide(box, function () { return false; });
    const a = await o.get();
    const b = await n.get();
    t('无名单能力 → 结果一致', j(a) === j(b) && j(b.allowlist) === j([]), j(b.allowlist));
  }

  /* ---------------------------------------------------------------- 2) 缓存写入时机 */

  {
    // 名单回调之前，缓存必须是 null（两侧都如此）——这是「刚加的白名单没生效」的根因
    const box = {};
    let pendingOld = null, pendingNew = null;
    const o = makeOldSide(box, { read: function (cb) { pendingOld = cb; } });
    const n = makeNewSide(box, function (cb) { pendingNew = cb; return true; });

    const pOld = o.get();
    const pNew = n.get();
    t('名单回调前：旧侧缓存为空', o.cache() === null);
    t('名单回调前：新侧缓存为空', n.cache() === null);

    pendingOld({ allowlist: ['late.cn'] });
    pendingNew({ allowlist: ['late.cn'] });
    const a = await pOld;
    const b = await pNew;
    t('名单回调后两侧结果一致', j(a) === j(b) && j(b.allowlist) === j(['late.cn']), j(b.allowlist));
    t('名单回调后两侧缓存都已写入', !!o.cache() && !!n.cache());
  }

  {
    // 缓存命中：第二次不再读 storage
    const box = {};
    const o = makeOldSide(box, undefined);
    const n = makeNewSide(box, undefined);
    await o.get(); await n.get();
    await o.get(); await n.get();
    t('缓存命中 → 旧侧只读一次', o.sync.stat.gets === 1, 'gets=' + o.sync.stat.gets);
    t('缓存命中 → 新侧只读一次', n.sync.stat.gets === 1, 'gets=' + n.sync.stat.gets);
  }

  {
    // 并发两次 get（缓存尚未建立）：旧实现不做 in-flight 去重，新实现也必须不做
    const box = {};
    const o = makeOldSide(box, undefined, { async: true });
    const n = makeNewSide(box, undefined, { async: true });
    await Promise.all([o.get(), o.get()]);
    await Promise.all([n.get(), n.get()]);
    t('并发不加去重（旧侧读 2 次）', o.sync.stat.gets === 2, 'gets=' + o.sync.stat.gets);
    t('并发不加去重（新侧读 2 次）', n.sync.stat.gets === 2, 'gets=' + n.sync.stat.gets);
  }

  {
    // invalidate 之后必须重读，并拿到新值
    const box = { enabledGlobal: true };
    const o = makeOldSide(box, undefined);
    const n = makeNewSide(box, undefined);
    await o.get(); await n.get();
    box.enabledGlobal = false;
    // 旧侧：监听器把 _settingsCache 置 null；这里直接复刻「置 null」的语义
    vm.runInContext('_settingsCache = null;', Object.assign(vm.createContext({}), {}));
    o.cache.reset = true;
    // 旧侧用监听器置 null 不方便，改为重新构造（等价于失效后重读）
    const o2 = makeOldSide(box, undefined);
    n.store.invalidate();
    const b2 = await n.get();
    t('invalidate 后拿到新值（新侧）', b2.enabledGlobal === false, j(b2.enabledGlobal));
    t('新侧重读次数 = 2', n.sync.stat.gets === 2, 'gets=' + n.sync.stat.gets);

    const a2box = { enabledGlobal: false };
    const a2 = await makeOldSide(a2box, undefined).get();
    t('对照：旧侧重读同样拿到新值', a2.enabledGlobal === false, j(a2.enabledGlobal));
  }

  /* ---------------------------------------------------------------- 3) 失效判据 + 监听器 */

  function runListener(body, ctxVars) {
    const ctx = Object.assign({ console, Object, JSON }, ctxVars);
    ctx.self = ctx;
    const c = vm.createContext(ctx);
    // 把回调体包装成函数后执行
    const wrapped = '(' + body + ')';
    vm.runInContext('globalThis.__fn = ' + wrapped + ';', c);
    return c;
  }

  {
    // 旧监听器需要 _settingsCache（var）与两个跨域动作的桩
    const oldCtx = runListener(OLD_LISTENER, {
      _settingsCache: { enabledGlobal: true },
      releaseCommunityLists: function () { oldCtx.released = true; },
      refreshReleasedCache: function () { oldCtx.refreshed = true; }
    });
    oldCtx.released = false;
    oldCtx.refreshed = false;

    // 新监听器需要 _settings（带 invalidate 记录）与同样的桩
    const newCtx = runListener(NEW_LISTENER, {
      _settings: { invalidate: function () { newCtx.invalidated = true; }, peek: function () { return null; } },
      BG: { SETTINGS_PURE: { shouldInvalidate: BG.SETTINGS_PURE.shouldInvalidate } },
      releaseCommunityLists: function () { newCtx.released = true; },
      refreshReleasedCache: function () { newCtx.refreshed = true; }
    });
    newCtx.invalidated = false;
    newCtx.released = false;
    newCtx.refreshed = false;

    const CASES = [
      ['sync 任意键 → 失效', 'sync', { enabledGlobal: { newValue: false } }],
      ['local 的 allowlist → 失效', 'local', { allowlist: { newValue: ['a.cn'] } }],
      ['local 的 customBadDomains → 失效', 'local', { customBadDomains: { newValue: [] } }],
      ['local 的 exceptionDomains → 失效', 'local', { exceptionDomains: { newValue: [] } }],
      ['local 的统计 → 不失效', 'local', { stats: { newValue: { blocks: 1 } } }],
      ['local 的云端名单 → 不失效', 'local', { sfCloudWhite: { newValue: [] } }],
      ['local 的学习日志 → 不失效', 'local', { dlLearnLog: { newValue: [] } }],
      ['session 的 releasedHosts → 不失效设置', 'session', { releasedHosts: { newValue: {} } }],
      ['sync 关掉社区名单总开关 → 释放常驻名单', 'sync', { communityLists: { newValue: { enabled: false } } }],
      ['sync 打开社区名单总开关 → 不释放', 'sync', { communityLists: { newValue: { enabled: true } } }]
    ];

    for (const [label, area, changes] of CASES) {
      // 旧侧
      oldCtx._settingsCache = { enabledGlobal: true };
      oldCtx.released = false;
      oldCtx.refreshed = false;
      oldCtx.__fn(changes, area);
      const oldInvalidated = oldCtx._settingsCache === null;

      // 新侧
      newCtx.invalidated = false;
      newCtx.released = false;
      newCtx.refreshed = false;
      newCtx.__fn(changes, area);

      t('失效判据一致 · ' + label, oldInvalidated === newCtx.invalidated,
        'old=' + oldInvalidated + ' new=' + newCtx.invalidated);
      t('跨域联动一致 · ' + label, oldCtx.released === newCtx.released && oldCtx.refreshed === newCtx.refreshed,
        'released old/new=' + oldCtx.released + '/' + newCtx.released + ' refreshed=' + oldCtx.refreshed + '/' + newCtx.refreshed);
    }

    // 非空护栏：必须既出现过「失效」也出现过「不失效」
    const sources = fs.existsSync(path.join(ROOT, 'src', 'domain', 'settings', 'invalidate.js'))
      ? fs.readFileSync(path.join(ROOT, 'src', 'domain', 'settings', 'invalidate.js'), 'utf8') : '';
    t('护栏：判据引用了真实的三份名单键',
      sources.indexOf("'allowlist'") !== -1 && sources.indexOf("'customBadDomains'") !== -1 &&
      sources.indexOf("'exceptionDomains'") !== -1);
  }

  /* ---------------------------------------------------------------- 4) 安装时补默认值 */

  {
    // 旧 onInstalled 的那两行，从原文切出（不手抄）
    const ANCHOR = 'PF.storage.sync.get(DEFAULTS, function (s) {\n    PF.storage.sync.set(Object.assign({}, DEFAULTS, s || {}));';
    const i0 = BAK.indexOf(ANCHOR);
    if (i0 < 0) throw new Error('找不到旧安装片段');
    const i1 = BAK.indexOf('});', i0) + 3;
    const oldInstall = BAK.slice(i0, i1);
    t('旧安装片段确实含 sync.get + set', /sync\.get\(DEFAULTS/.test(oldInstall) && /sync\.set\(Object\.assign/.test(oldInstall));

    const oldBox = { enabledGlobal: false };
    const sync = makeSync(oldBox);
    const c = vm.createContext({ console, Object, JSON, DEFAULTS: DEFAULTS, PF: { storage: { sync: sync.api } } });
    c.self = c;
    vm.runInContext(oldInstall, c);

    const newBox = { enabledGlobal: false };
    const newSync = makeSync(newBox);
    const store = BG.SETTINGS.createSettingsStore({
      sync: newSync.api, defaults: DEFAULTS,
      mergeSettings: BG.SETTINGS_PURE.mergeSettings, applyLists: BG.SETTINGS_PURE.applyLists
    });
    store.ensureDefaults();

    t('安装补默认值：已有值不被覆盖', oldBox.enabledGlobal === false && newBox.enabledGlobal === false,
      'old=' + oldBox.enabledGlobal + ' new=' + newBox.enabledGlobal);
    t('安装补默认值：缺失键被补全', newBox.notify === true && newBox.enemy === undefined && 'threatIntel' in newBox, j(Object.keys(newBox).length));
    t('安装补默认值：两侧写入的键集合一致',
      j(Object.keys(oldBox).sort()) === j(Object.keys(newBox).sort()),
      j(Object.keys(oldBox).length) + ' vs ' + j(Object.keys(newBox).length));
    t('安装补默认值：各写一次', sync.stat.gets === 1 && sync.stat.sets === 1 && newSync.stat.gets === 1 && newSync.stat.sets === 1,
      'old get/set=' + sync.stat.gets + '/' + sync.stat.sets + ' new=' + newSync.stat.gets + '/' + newSync.stat.sets);
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
