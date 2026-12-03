#!/usr/bin/env node
'use strict';
/**
 * tools/diff-msg-handlers-2.js —— 5.12 第二步（7 组消息分支搬迁）的差分验证
 *
 * 做法与前面几轮一致：**旧实现从 .bak 原文切出执行**（不手抄），新实现用真实
 *   src/app/handlers/*.js，两侧喂同一组桩，比对「端口调用序列 + 回话 + 返回值」。
 *
 * 为什么必须做差分而不能只跑功能测试：
 *   这一轮搬的是 if/else 长链，最容易出的错是「少搬一行」「条件抄反」「回话字段名写错」。
 *   功能测试只覆盖主路径，而这里每一条消息都有 3~6 个分支（bad_url / 未知名单 /
 *   开关关着 / changed=false …），只有把两侧并排跑才能确认每一支都对得上。
 *
 * 桩的两个职责（同一份 source 供两侧用）：
 *   1) 新侧：端口名就是 handler 的端口名；
 *   2) 旧侧：旧代码是闭包直取 `PF.*` / `_A.*` / `_authGrant` 这些自由变量，
 *      所以在 vm context 里放**同名**桩，且把 `PF.tabs.create` 之类也记成端口名
 *      （`openTab`）—— 只有名字对齐了，两侧的调用序列才可逐行比较。
 *
 * 旧侧切片：.bak/20261202_1300_step5_12_handlers/background.js 里
 *   `MSG_ROUTER.register(LEGACY_MSG_TYPES, function (...) {` 到对应的 `});`。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak/20261202_1300_step5_12_handlers/background.js'), 'utf8'
).replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

/* ---------------------------------------------------------------- 旧侧切片 */
const OLD_HEAD = 'MSG_ROUTER.register(LEGACY_MSG_TYPES, function (msg, sender, sendResponse) {';
const OLD_TAIL = '\n});\n\n// ★★ 2026-10-15 修';
const i0 = BAK.indexOf(OLD_HEAD);
const i1 = BAK.indexOf(OLD_TAIL, i0);
if (i0 < 0 || i1 < 0) throw new Error('旧 handler 切片失败');
const OLD_BODY = BAK.slice(i0 + OLD_HEAD.length, i1);

// auto-update 那一组在旧文件里是**独立注册**（不在 legacy 长链里），单独切一段
const OLD_AUTO_HEAD = 'MSG_ROUTER.register(AUTO_UPDATE_MSG_TYPES, function (msg, sender, sendResponse) {';
const j0 = BAK.indexOf(OLD_AUTO_HEAD);
const j1 = BAK.indexOf('\n});\n', j0);
if (j0 < 0 || j1 < 0) throw new Error('旧 auto-update handler 切片失败');
const OLD_AUTO_BODY = BAK.slice(j0 + OLD_AUTO_HEAD.length, j1);

/* ---------------------------------------------------------------- 计数 */
let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 序列化 */
function ser(v, depth) {
  const d = depth || 0;
  if (d > 4) return '…';
  if (typeof v === 'function') return '[fn]';
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(function (x) { return ser(x, d + 1); }).join(',') + ']';
  const keys = Object.keys(v).sort();
  return '{' + keys.map(function (k) { return k + ':' + ser(v[k], d + 1); }).join(',') + '}';
}

const BASE = 'chrome-extension://abc/';
const NOW = 1700000000000;   // 两侧共用的「当前时间」；只用于把绝对时间戳换算回毫秒窗口

/* ---------------------------------------------------------------- 桩 */
/*
 * 每条用例两侧各建一份**独立的**桩实例，保证「旧侧跑过一次」不污染新侧
 *   （尤其 tempAllowedTabs / lastVerdictLevel / _intelCache 这类可变对象）。
 * sc 可以是函数：带计数的桩（如 openTab 第一次失败）必须两侧各一份，不能共享闭包。
 */
function makeBox(scOrFactory) {
  const sc = (typeof scOrFactory === 'function') ? scOrFactory() : (scOrFactory || {});
  const log = [];
  const responses = [];

  function push(name, args) { log.push({ name: name, args: args || [] }); }
  function rec(name, impl) {
    return function () {
      const args = Array.prototype.slice.call(arguments);
      push(name, args);
      return impl ? impl.apply(null, args) : undefined;
    };
  }
  function rec0(name, value) { return function () { push(name, []); return value; }; }

  const state = sc.state || { dangerTabs: {}, releasedHosts: {} };
  const settings = sc.settings || {};

  /* 旧侧 lastVerdictLevel 是普通对象；用 Proxy 把写入记成 setLastVerdict(k, v) */
  const lastVerdictLevel = new Proxy({}, {
    set: function (t, k, v) { push('setLastVerdict', [Number(k), v]); t[k] = v; return true; }
  });

  /* 旧侧 tempAllowedTabs 记的是绝对时间戳；换算成毫秒窗口，snap 时再按秒归约 */
  const tempAllowedTabs = new Proxy({}, {
    set: function (t, k, v) {
      push('allowTabTemp', [Number(k), v - Date.now()]);
      t[k] = v; return true;
    }
  });

  /*
   * 旧侧 _intelCache 的键带 'sf_intel_' 前缀，新侧 resultCache 只认 host。
   *   两边都在「进/出缓存」这一层记一次 cacheGet / cachePut，比对时即可逐条对齐
   *   —— 这条链路正是「缓存有没有被写脏」的唯一观测点。
   */
  const _intelCache = new Proxy({}, {
    get: function (t, k) {
      if (typeof k !== 'string') return t[k];
      const host = k.replace(/^sf_intel_/, '');
      push('cacheGet', [host]);
      // 与 sc.cache 共用同一份数据（新侧的 resultCache 桩也读写它）
      return (sc.cache || {})[host];
    },
    set: function (t, k, v) {
      const host = String(k).replace(/^sf_intel_/, '');
      push('cachePut', [host, v && v.r, v && v.e]);
      if (!sc.cache) sc.cache = {};
      sc.cache[host] = v; return true;
    }
  });

  const box = {
    log: log,
    responses: responses,
    respond: function (r) { responses.push(r); },
    state: state,

    /* ---------- 通用 ---------- */
    loadState: rec('loadState', function () { return Promise.resolve(state); }),
    saveState: rec('saveState'),
    isTainted: rec('isTainted', function () { return !!sc.tainted; }),
    setDanger: rec('setDanger', function (st) { return { state: st, changed: true }; }),
    clearChain: rec('clearChain', function (st) { return { state: st, changed: sc.chainChanged !== false }; }),
    release: rec('release', function (st) { return { state: st, changed: true }; }),
    noteReleased: rec('noteReleased'),
    recordDetected: rec('recordDetected'),
    setLastVerdict: rec('setLastVerdict'),
    resolveAnalysis: rec('resolveAnalysis'),

    /* ---------- tabs ---------- */
    openTab: rec('openTab', function (opts, cb) {
      // 与真实装配一致：cb 可以不存在（SF_OPEN_OPTIONS_SECTION 就不传）
      (sc.openTab || function (o, c) { if (typeof c === 'function') c({ id: 1 }, null); })(opts, cb);
    }),
    selfBase: rec0('selfBase', BASE),
    optionsBase: rec0('optionsBase', BASE + 'ui/options.html'),
    rememberReturnTab: rec('rememberReturnTab'),
    closeAndReturn: rec('closeAndReturn', sc.closeAndReturn),
    removeTab: rec('removeTab', function (id, cb) {
      (sc.removeTab || function (i, c) { c(null); })(id, cb);
    }),
    updateTab: rec('updateTab'),

    /* ---------- rescue / notify ---------- */
    handleFetchRescue: rec('handleFetchRescue', sc.handleFetchRescue),
    danger: rec('danger'),

    /* ---------- community ---------- */
    invalidateSettings: rec('invalidateSettings'),
    fireManual: rec('fireManual'),
    listsOn: rec('listsOn', function () { return Promise.resolve(sc.listsOn !== false); }),
    getSource: rec('getSource', function (id) { return (sc.sources || {})[id] || null; }),

    /* ---------- auto-update ---------- */
    checkUpdate: rec('checkUpdate', function (f) { return Promise.resolve({ ok: true, force: !!f }); }),
    cloudSync: rec('cloudSync', function () { return Promise.resolve({ ok: true, cloud: 1 }); }),
    normTag: rec('normTag', function (s) { return String(s || '').replace(/^v/i, '').trim(); }),
    record: rec('record'),

    /* ---------- download（六条下载动作消息） ---------- */
    noteGesture: rec('noteGesture'),
    originOf: rec('originOf', function (u) {
      try { return String(u || '').replace(/^(https?:\/\/[^/]+).*$/, '$1'); } catch (e) { return ''; }
    }),
    getPending: rec('getPending', function () { return sc.pending || null; }),
    clearPending: rec('clearPending'),
    cancelAndErase: rec('cancelAndErase'),
    authGrant: rec('authGrant'),
    authPersist: rec('authPersist'),
    siteMark: rec('siteMark'),
    siteKeyOfHost: rec('siteKeyOfHost', function (h) { return 'key:' + h; }),
    parseHost: rec('parseHost', function (u) { return String(u || '').replace(/^https?:\/\//, '').split('/')[0]; }),
    addAllowed: rec('addAllowed'),
    allowTabTemp: rec('allowTabTemp'),
    canDownload: function () { return !sc.noDownloadApi; },
    downloadUrl: rec('downloadUrl', function (url, cb) { cb(sc.downloadErr ? { message: 'denied' } : null); }),
    // ⚠️ 忠实模拟真实装配：`searchByUrl` 的实现是 `PF.downloads.search(...)`，
    //   没有 downloads API 时在解引用那一步就抛 —— 调用不会「到达」宿主。
    searchByUrl: function (url, cb) {
      if (sc.noDownloadApi) throw new TypeError("Cannot read properties of undefined (reading 'search')");
      push('searchByUrl', [url, cb]);
      cb(sc.searchItems || []);
    },
    resumeDownload: rec('resumeDownload', function (id, cb) { cb(!!sc.resumeOk); }),
    tabMsg: rec('tabMsg'),
    dlLearn: rec('dlLearn'),
    learnPayloadHosts: rec('learnPayloadHosts', function () { return Promise.resolve(sc.learned || []); }),
    followResolver: rec('followResolver', function () { return sc.followResult || { ok: true, started: true }; }),
    bumpBlocks: rec('bumpBlocks'),

    /* ---------- intel（四条情报查询） ---------- */
    stripWww: function (h) { return String(h || '').replace(/^www\./, ''); },   // 纯函数：两侧都不记
    regDomain: rec('regDomain', function (h) { return String(h || '').replace(/^[^.]+\.[^.]+\./, ''); }),
    queryIcp: rec('queryIcp', function () { return Promise.resolve(sc.icp || { queried: true, hasIcp: true }); }),
    queryDomainAge: rec('queryDomainAge', function () { return Promise.resolve(sc.age); }),
    providers: sc.providers || [],
    looksEncrypted: sc.noCrypto ? null : rec('looksEncrypted', function (k) { return /^enc:/.test(k); }),
    decryptKey: rec('decryptKey', function (k) { return Promise.resolve(sc.decryptFailed ? '' : String(k).replace(/^enc:/, '')); }),
    resultCache: {
      get: rec('cacheGet', function (h) { return (sc.cache || {})[h] || null; }),
      put: rec('cachePut', function (h, r, e) { if (sc.cache) sc.cache[h] = { t: Date.now(), r: r, e: e }; })
    },
    foxApiLookup: rec('foxApiLookup', function () { return Promise.resolve(sc.fox || { ok: true, listed: false }); }),

    /* ================= 旧侧自由变量（同名同行为） ================= */
    lastVerdictLevel: lastVerdictLevel,
    tempAllowedTabs: tempAllowedTabs,
    updateStats: rec('recordDetected'),
    _tabState: { noteReleased: rec('noteReleased') },
    sfHandleFetchRescue: rec('handleFetchRescue', sc.handleFetchRescue),
    sfCloseTabAndReturn: rec('closeAndReturn', sc.closeAndReturn),
    sfRememberReturnTab: rec('rememberReturnTab'),
    NOTIFY: { danger: rec('danger') },

    _settings: { invalidate: rec('invalidateSettings') },
    /* ALARM_SCHED.fireOnce(name, ms) 反查回 sourceId，与新侧的 fireManual(sourceId) 对齐 */
    ALARM_SCHED: {
      fireOnce: rec('fireManual', function (name) {
        const fixed = { sfOpenPhishManual: 'openphish', sfPhishDestroyManual: 'phishdestroy', sfHaGeZiManual: 'hagezi' };
        const pref = 'sfAdlManual_';
        const src = fixed[name] || (name.indexOf(pref) === 0 ? name.slice(pref.length) : name);
        // 把反查结果当作「唯一的参数」重新记一次（上一条 push 用的是原始 alarm 名，这里改掉）
        log[log.length - 1].args = [src];
      })
    },
    /* 旧代码里 ALARM_NAMES 只作实参，不需要记录 */
    ALARM_NAMES: {
      opManual: 'sfOpenPhishManual', pdManual: 'sfPhishDestroyManual',
      hgManual: 'sfHaGeZiManual', adlManualPrefix: 'sfAdlManual_'
    },
    INTEL: { get: rec('getSource', function (id) { return (sc.sources || {})[id] || null; }) },
    communityListsOn: rec('listsOn', function () { return Promise.resolve(sc.listsOn !== false); }),
    sfAutoCheckUpdate: rec('checkUpdate', function (f) { return Promise.resolve({ ok: true, force: !!f }); }),
    sfAutoCloudSyncOnce: rec('cloudSync', function () { return Promise.resolve({ ok: true, cloud: 1 }); }),
    AUTO_CHECK: { record: rec('record') },
    getSettings: rec('getSettings', function () { return Promise.resolve(settings); }),

    /* download 组（旧侧闭包直取） */
    noteUserGesture: rec('noteGesture'),
    _originOfUrl: rec('originOf', function (u) {
      try { return String(u || '').replace(/^(https?:\/\/[^/]+).*$/, '$1'); } catch (e) { return ''; }
    }),
    _A: {
      getPending: rec('getPending', function () { return sc.pending || null; }),
      clearPending: rec('clearPending')
    },
    _cancelAndErase: rec('cancelAndErase'),
    _authGrant: rec('authGrant'),
    _authPersist: rec('authPersist'),
    _siteMark: rec('siteMark'),
    _siteKeyOfHost: rec('siteKeyOfHost', function (h) { return 'key:' + h; }),
    parseHost: rec('parseHost', function (u) { return String(u || '').replace(/^https?:\/\//, '').split('/')[0]; }),
    addAllowedDownload: rec('addAllowed'),
    _resumeDownload: rec('resumeDownload', function (id, cb) { cb(!!sc.resumeOk); }),
    safeTabMsg: rec('tabMsg'),
    _dlLearn: rec('dlLearn'),
    _stats: { bumpBlocks: rec('bumpBlocks') },
    learnPayloadHosts: rec('learnPayloadHosts', function () { return Promise.resolve(sc.learned || []); }),
    followResolver: rec('followResolver', function () { return sc.followResult || { ok: true, started: true }; }),

    /* intel 组（旧侧闭包直取） */
    _regDomain: rec('regDomain', function (h) { return String(h || '').replace(/^[^.]+\.[^.]+\./, ''); }),
    WWW_RE: /^www\./,
    queryIcp: rec('queryIcp', function () { return Promise.resolve(sc.icp || { queried: true, hasIcp: true }); }),
    queryDomainAge: rec('queryDomainAge', function () { return Promise.resolve(sc.age); }),
    THREAT_INTEL_PROVIDERS: sc.providers || [],
    sfLooksEncrypted: sc.noCrypto ? undefined : rec('looksEncrypted', function (k) { return /^enc:/.test(k); }),
    sfDecryptKey: rec('decryptKey', function (k) { return Promise.resolve(sc.decryptFailed ? '' : String(k).replace(/^enc:/, '')); }),
    _intelCache: _intelCache,
    _INTEL_CACHE_TTL: 10 * 60 * 1000,
    foxApiLookup: rec('foxApiLookup', function () { return Promise.resolve(sc.fox || { ok: true, listed: false }); }),
    BG: {
      TABSTATE_PURE: {
        setDanger: rec('setDanger', function (st) { return { state: st, changed: true }; }),
        clearChain: rec('clearChain', function (st) { return { state: st, changed: sc.chainChanged !== false }; }),
        release: rec('release', function (st) { return { state: st, changed: true }; })
      },
      AUTO_VERSION: { normTag: rec('normTag', function (s) { return String(s || '').replace(/^v/i, '').trim(); }) }
    }
  };

  /* 旧侧 PF：每个方法都记成**端口名**，这样两侧调用序列才可逐行比较 */
  box.PF = {
    runtime: {
      lastError: null,
      getURL: function (p) {
        if (p === '') { push('selfBase', []); return BASE; }
        if (p === 'ui/options.html') { push('optionsBase', []); return BASE + 'ui/options.html'; }
        push('getURL', [p]); return BASE + p;
      }
    },
    tabs: {
      create: function (opts, cb) {
        const hasCb = (typeof cb === 'function');
        push('openTab', hasCb ? [opts, cb] : [opts]);
        (sc.openTab || function (o, c) { c({ id: 1 }, null); })(opts, function (tab, err) {
          box.PF.runtime.lastError = err || null;
          if (hasCb) cb(tab);
        });
      },
      remove: function (id, cb) {
        push('removeTab', [id, cb]);
        (sc.removeTab || function (i, c) { c(null); })(id, function (err) {
          box.PF.runtime.lastError = err || null;
          cb();
        });
      },
      update: function (id, opts) { push('updateTab', [id, opts]); }
    },
    downloads: (function () {
      if (sc.noDownloadApi) return undefined;   // 旧代码靠 `PF.downloads && PF.downloads.download` 判断
      return {
        download: function (opts, cb) {
          push('downloadUrl', [opts.url, cb]);
          const err = sc.downloadErr ? { message: 'denied' } : null;
          box.PF.runtime.lastError = err;
          if (typeof cb === 'function') cb();
        },
        search: function (q, cb) {
          push('searchByUrl', [q.url, cb]);
          cb(sc.searchItems || []);
        }
      };
    })()
  };

  return box;
}

/** 旧侧：把切出来的函数体包成一个函数，在 vm 里跑 */
function runOld(use) {
  const box = makeBox(use.sc);
  const ctx = vm.createContext(box);
  const body = (use.old === 'auto') ? OLD_AUTO_BODY : OLD_BODY;
  vm.runInContext('globalThis.__h = (function (msg, sender, sendResponse) {' + body + '\n});', ctx);
  const returned = ctx.__h(use.msg, use.sender, box.respond);
  return { box: box, returned: returned };
}

/** 新侧：真实 handler + 同一套端口名 */
function runNew(use) {
  const box = makeBox(use.sc);
  const factory = BG.HANDLERS[use.factory];
  if (typeof factory !== 'function') throw new Error('缺少 handler 工厂：' + use.factory);
  const h = factory(box);
  const returned = h(use.msg, use.sender, box.respond);
  return { box: box, returned: returned };
}

function snap(side) {
  return {
    returned: side.returned,
    responses: side.box.responses.map(function (r) { return ser(r); }),
    calls: side.box.log.map(function (c) {
      let args = c.args;
      // 旧侧记的是「距离 now 的毫秒数」，会差 1~2ms；按秒归约后两侧才可比（6000/8000 → 6/8）
      if (c.name === 'allowTabTemp' && typeof args[1] === 'number') {
        args = [args[0], Math.round(args[1] / 1000)];
      }
      return c.name + '(' + args.map(function (a) { return ser(a); }).join(',') + ')';
    })
  };
}

/* ---------------------------------------------------------------- 比对 */
const only = process.argv[2] || '';
let curGroup = '';

async function diff(name, use) {
  const o = runOld(use);
  const n = runNew(use);
  // 两侧都有 Promise.then / async IIFE：等一轮宏任务再取终态（不重跑，避免有状态桩被消费两次）
  await new Promise(function (r) { setTimeout(r, 15); });

  const a = snap(o), b = snap(n);
  const ea = JSON.stringify(a), eb = JSON.stringify(b);
  ok('[' + curGroup + '] ' + name, ea === eb, ea === eb ? '' : '\n  旧: ' + ea + '\n  新: ' + eb);
  // 非空护栏：两侧都得真的动了东西（防止「两边都不干活」也被判一致）。
  //   allowNoop：有些用例的正确行为就是「什么都不做」（无 tabId / 无 sender.tab），
  //   这时护栏反而要保证「确实没动」。
  if (use.allowNoop) {
    ok('[' + curGroup + '] ' + name + '（护栏：确实没动）',
      b.calls.length === 0 && b.responses.length === 0,
      'calls=' + b.calls.length + ' responses=' + b.responses.length);
  } else {
    ok('[' + curGroup + '] ' + name + '（护栏：确实动了）',
      b.calls.length + b.responses.length > 0,
      'calls=' + b.calls.length + ' responses=' + b.responses.length);
  }
}

async function group(name, fn) {
  if (only && name.indexOf(only) === -1) return;
  curGroup = name;
  await fn();
}

/* ================================================================ 用例 */
(async function main() {

  /* ---------------------------------------------------------------- tabs */
  await group('tabs', async function () {
    await diff('SF_OPEN_TAB 正常（记来源 + openerTabId）', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_TAB', url: 'https://ok.test/a' },
      sender: { tab: { id: 5 } },
      sc: function () { return { openTab: function (opts, cb) { cb({ id: 9 }, null); } }; }
    });

    await diff('SF_OPEN_TAB 拒绝 javascript: 协议', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_TAB', url: 'javascript:alert(1)' },
      sender: { tab: { id: 5 } },
      sc: function () { return { openTab: function (opts, cb) { cb({ id: 9 }, null); } }; }
    });

    await diff('SF_OPEN_TAB 拒绝越权的扩展地址', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_TAB', url: 'chrome-extension://other/x.html' },
      sender: { tab: { id: 5 } },
      sc: function () { return {}; }
    });

    await diff('SF_OPEN_TAB 无 sender.tab（不记来源）', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_TAB', url: 'https://ok.test/a', active: false },
      sender: {},
      sc: function () { return { openTab: function (opts, cb) { cb({ id: 9 }, null); } }; }
    });

    await diff('SF_OPEN_TAB opener 失败 → 去掉 openerTabId 重开', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_TAB', url: 'https://ok.test/a' },
      sender: { tab: { id: 5 } },
      sc: function () {
        let n = 0;
        return {
          openTab: function (opts, cb) {
            n++;
            if (n === 1) cb(undefined, { message: 'no window' });
            else cb({ id: 11 }, null);
          }
        };
      }
    });

    await diff('SF_CLOSE_RETURN 正常', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_CLOSE_RETURN' },
      sender: { tab: { id: 7 } },
      sc: function () { return { closeAndReturn: function (id, cb) { cb({ ok: true, returned: true }); } }; }
    });

    await diff('SF_CLOSE_RETURN 无来源标签页', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_CLOSE_RETURN' },
      sender: {},
      sc: function () { return {}; }
    });

    await diff('SF_OPEN_OPTIONS_SECTION 带 section', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_OPTIONS_SECTION', section: 'about' },
      sender: {},
      sc: function () { return {}; }
    });

    await diff('SF_OPEN_OPTIONS_SECTION 缺省 section', {
      factory: 'createTabsHandler',
      msg: { type: 'SF_OPEN_OPTIONS_SECTION' },
      sender: {},
      sc: function () { return {}; }
    });

    await diff('sf-leave 关得掉', {
      factory: 'createTabsHandler',
      msg: { type: 'sf-leave' },
      sender: { tab: { id: 8 } },
      sc: function () { return { removeTab: function (id, cb) { cb(null); } }; }
    });

    await diff('sf-leave 关不掉 → 退到新标签页', {
      factory: 'createTabsHandler',
      msg: { type: 'sf-leave' },
      sender: { tab: { id: 8 } },
      sc: function () { return { removeTab: function (id, cb) { cb({ message: 'cannot' }); } }; }
    });

    await diff('sf-leave 无 sender.tab', {
      factory: 'createTabsHandler',
      msg: { type: 'sf-leave' },
      sender: {},
      allowNoop: true,
      sc: function () { return {}; }
    });
  });

  /* ---------------------------------------------------------------- rescue */
  await group('rescue', async function () {
    await diff('SF_FETCH_RESCUE 成功', {
      factory: 'createRescueHandler',
      msg: { type: 'SF_FETCH_RESCUE' },
      sender: {},
      sc: function () { return { handleFetchRescue: function () { return Promise.resolve({ ok: true, url: 'https://dl.test/x.exe' }); } }; }
    });

    await diff('SF_FETCH_RESCUE 抛错 → fetch_failed', {
      factory: 'createRescueHandler',
      msg: { type: 'SF_FETCH_RESCUE' },
      sender: {},
      sc: function () { return { handleFetchRescue: function () { return Promise.reject(new Error('boom')); } }; }
    });
  });

  /* ---------------------------------------------------------------- notify */
  await group('notify', async function () {
    await diff('sf-notify 转交原生通知', {
      factory: 'createNotifyHandler',
      msg: { type: 'sf-notify', title: 'T', message: 'M' },
      sender: {},
      sc: function () { return {}; }
    });
  });

  /* ---------------------------------------------------------------- verdict */
  await group('verdict', async function () {
    const st = { dangerTabs: { 9: { hostname: 'evil.test', released: false, chained: true } }, releasedHosts: {} };

    await diff('sf-detected danger → 记账 + 记标签', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-detected', hostname: 'evil.test', data: { level: 'danger', score: 90 } },
      sender: { tab: { id: 9 } },
      sc: function () { return { state: st }; }
    });

    await diff('sf-detected warn → 只记账', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-detected', hostname: 'evil.test', data: { level: 'warn', score: 40 } },
      sender: { tab: { id: 9 } },
      sc: function () { return { state: st }; }
    });

    await diff('sf-detected 无 sender.tab', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-detected', hostname: 'evil.test', data: { level: 'danger' } },
      sender: {},
      sc: function () { return { state: st }; }
    });

    await diff('sf-detected 缺 hostname → 回落到 data.hostname', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-detected', data: { level: 'danger', hostname: 'From.Data.Test' } },
      sender: { tab: { id: 9 } },
      sc: function () { return { state: st }; }
    });

    await diff('sf-verdict 记等级 + 结算闸门', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-verdict', level: 'warn' },
      sender: { tab: { id: 9 } },
      sc: function () { return {}; }
    });

    await diff('sf-verdict 无 tabId', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-verdict', level: 'safe' },
      sender: {},
      allowNoop: true,
      sc: function () { return {}; }
    });

    await diff('sf-check-chain 返回是否污染', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-check-chain' },
      sender: { tab: { id: 9 } },
      sc: function () { return { tainted: true }; }
    });

    await diff('sf-clear-chain changed=true → 落盘', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-clear-chain' },
      sender: { tab: { id: 9 } },
      sc: function () { return {}; }
    });

    await diff('sf-clear-chain changed=false → 不落盘', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-clear-chain' },
      sender: { tab: { id: 9 } },
      sc: function () { return { chainChanged: false }; }
    });

    await diff('sf-clear-chain 无 tabId', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-clear-chain' },
      sender: {},
      allowNoop: true,
      sc: function () { return {}; }
    });

    await diff('sf-release → 落盘 + 两次镜像（host + 标签 hostname）', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-release', hostname: 'Evil.Test' },
      sender: { tab: { id: 9 } },
      sc: function () { return { state: st }; }
    });

    await diff('sf-release 无 tabId 且无 hostname', {
      factory: 'createVerdictHandler',
      msg: { type: 'sf-release' },
      sender: {},
      sc: function () { return { state: st }; }
    });
  });

  /* ---------------------------------------------------------------- community */
  await group('community', async function () {
    function mkSrc() {
      return {
        openphish: {
          kind: 'openphish',
          load: function () { return Promise.resolve(); },
          hit: function (h) { return h === 'phish.test'; },
          stat: function () { return Promise.resolve({ count: 12, updated: 1700000000000 }); }
        },
        badware: {
          kind: 'adblock',
          load: function () { return Promise.resolve(); },
          hit: function (h) { return h === 'bad.test'; },
          stat: function () { return Promise.resolve({ count: 3, updated: 1700000000001 }); }
        }
      };
    }
    function sc(over) {
      const o = over || {};
      return function () { return Object.assign({ sources: mkSrc() }, o); };
    }

    await diff('sf-openphish-update → 丢缓存 + 触发手动 alarm', {
      factory: 'createCommunityHandler', msg: { type: 'sf-openphish-update' }, sender: {}, sc: sc()
    });
    await diff('sf-phishdestroy-update', {
      factory: 'createCommunityHandler', msg: { type: 'sf-phishdestroy-update' }, sender: {}, sc: sc()
    });
    await diff('sf-hagezi-update', {
      factory: 'createCommunityHandler', msg: { type: 'sf-hagezi-update' }, sender: {}, sc: sc()
    });
    await diff('sf-adlist-update 已知 adblock 名单', {
      factory: 'createCommunityHandler', msg: { type: 'sf-adlist-update', id: 'badware' }, sender: {}, sc: sc()
    });
    await diff('sf-adlist-update 未知名单 → 不触发', {
      factory: 'createCommunityHandler', msg: { type: 'sf-adlist-update', id: 'nope' }, sender: {}, sc: sc()
    });
    await diff('sf-adlist-update 非 adblock 名单 → 不触发', {
      factory: 'createCommunityHandler', msg: { type: 'sf-adlist-update', id: 'openphish' }, sender: {}, sc: sc()
    });
    await diff('sf-openphish-check 总开关关着', {
      factory: 'createCommunityHandler', msg: { type: 'sf-openphish-check', hostname: 'phish.test' }, sender: {},
      sc: sc({ listsOn: false })
    });
    await diff('sf-openphish-check 命中', {
      factory: 'createCommunityHandler', msg: { type: 'sf-openphish-check', hostname: 'phish.test' }, sender: {}, sc: sc()
    });
    await diff('sf-openphish-check 未命中', {
      factory: 'createCommunityHandler', msg: { type: 'sf-openphish-check', hostname: 'ok.test' }, sender: {}, sc: sc()
    });
    await diff('sf-adlist-check 命中', {
      factory: 'createCommunityHandler', msg: { type: 'sf-adlist-check', id: 'badware', hostname: 'bad.test' }, sender: {}, sc: sc()
    });
    await diff('sf-adlist-check 未知 id → disabled 且不读开关', {
      factory: 'createCommunityHandler', msg: { type: 'sf-adlist-check', id: 'nope', hostname: 'bad.test' }, sender: {}, sc: sc()
    });
    await diff('sf-adlist-check 开关关着', {
      factory: 'createCommunityHandler', msg: { type: 'sf-adlist-check', id: 'badware', hostname: 'bad.test' }, sender: {},
      sc: sc({ listsOn: false })
    });
  });

  /* ---------------------------------------------------------------- auto-update */
  await group('auto-update', async function () {
    await diff('SF_AUTO_CHECK_NOW → force', {
      factory: 'createAutoUpdateHandler', old: 'auto', msg: { type: 'SF_AUTO_CHECK_NOW' }, sender: {}, sc: function () { return {}; }
    });
    await diff('SF_AUTO_CHECK_IF_DUE → 不 force', {
      factory: 'createAutoUpdateHandler', old: 'auto', msg: { type: 'SF_AUTO_CHECK_IF_DUE' }, sender: {}, sc: function () { return {}; }
    });
    await diff('SF_AUTO_CLOUD_NOW', {
      factory: 'createAutoUpdateHandler', old: 'auto', msg: { type: 'SF_AUTO_CLOUD_NOW' }, sender: {}, sc: function () { return {}; }
    });
    await diff('SF_UPDATE_NOTIFY 有效版本 → 记录', {
      factory: 'createAutoUpdateHandler', old: 'auto', msg: { type: 'SF_UPDATE_NOTIFY', latest: 'v1.2.3', current: '1.2.0' }, sender: {}, sc: function () { return {}; }
    });
    await diff('SF_UPDATE_NOTIFY 空版本 → 不记录', {
      factory: 'createAutoUpdateHandler', old: 'auto', msg: { type: 'SF_UPDATE_NOTIFY', latest: '  ' }, sender: {}, sc: function () { return {}; }
    });
  });

  /* ---------------------------------------------------------------- download */
  await group('download', async function () {
    function dsc(over) { return function () { return Object.assign({}, over || {}); }; }

    await diff('sf-gesture strong 带上链接与来源', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-gesture', strength: 'strong', url: 'https://a.test/b.exe', host: 'a.test', file: 'b.exe', origin: 'https://a.test', dl: true },
      sender: { tab: { id: 5 } },
      sc: dsc()
    });

    await diff('sf-gesture weak 无 origin → 用页面 URL 推', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-gesture' },
      sender: { tab: { id: 5, url: 'https://p.test/x' } },
      sc: dsc()
    });

    await diff('sf-exe-deny 有 pending → 取消擦除 + 清队列 + 落盘', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-exe-deny' },
      sender: { tab: { id: 5 } },
      sc: dsc({ pending: { id: 42 } })
    });

    await diff('sf-exe-deny 无 pending → 只清队列', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-exe-deny' },
      sender: { tab: { id: 5 } },
      sc: dsc()
    });

    await diff('sf-exe-deny 无 tabId → 什么都不做', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-exe-deny' },
      sender: {},
      sc: dsc()
    });

    await diff('sf-allow-download resume 成功 → 只记账不重下', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: true })
    });

    await diff('sf-allow-download resume 失败 → 后台兜底重下并提示失败', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: false, downloadErr: true })
    });

    await diff('sf-allow-download resume 失败但已有 in_progress → 当已继续', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: false, searchItems: [{ state: 'in_progress' }] })
    });

    await diff('sf-allow-download 无下载 API → 不重下', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: false, noDownloadApi: true })
    });

    await diff('sf-allow-download fromPage → 开 6s 临时窗口', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe', fromPage: true },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: true })
    });

    await diff('sf-allow-download fromPage + forceBgDownload → 仍要兜底重下', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe', fromPage: true, forceBgDownload: true },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: false })
    });

    await diff('sf-allow-download 无 url → 开 8s 临时窗口', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: false })
    });

    await diff('sf-allow-download grantPage → 授权 + 记站点 + 清队列', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe', grantPage: true, origin: 'https://a.test' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: true, pending: { siteKey: 'a.test' } })
    });

    await diff('sf-allow-download grantPage 但 siteKey 为空 → 不记站点', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe', grantPage: true },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: true, pending: { siteKey: '' } })
    });

    await diff('sf-allow-download 显式 dlId（pending 为空）', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe', dlId: 77 },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: true })
    });

    await diff('sf-allow-download dlId 非数字 → 忽略', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-allow-download', url: 'https://a.test/b.exe', dlId: '77' },
      sender: { tab: { id: 5, url: 'https://a.test/p' } },
      sc: dsc({ resumeOk: true })
    });

    await diff('sf-record-blocked-download → 学习 + 计数', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-record-blocked-download', url: '  https://cdn.test/b.exe  ', host: 'a.test' },
      sender: { tab: { id: 5 } },
      sc: dsc()
    });

    await diff('sf-learn-payload 有新域名 → 回推页面', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-learn-payload', hosts: ['cdn.test'] },
      sender: { tab: { id: 5 } },
      sc: dsc({ learned: ['cdn.test'] })
    });

    await diff('sf-learn-payload 无新域名 → 只回执', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-learn-payload', hosts: ['cdn.test'] },
      sender: { tab: { id: 5 } },
      sc: dsc({ learned: [] })
    });

    await diff('sf-probe-resolver 立即回执', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-probe-resolver', url: 'https://a.test/go' },
      sender: { tab: { id: 5 } },
      sc: dsc({ followResult: { ok: true, started: true } })
    });

    await diff('sf-probe-resolver 端口抛错 → error', {
      factory: 'createDownloadHandler',
      msg: { type: 'sf-probe-resolver', url: 'https://a.test/go' },
      sender: { tab: { id: 5 } },
      sc: function () {
        return { followResolver: function () { throw new Error('x'); } };
      }
    });
  });

  /* ---------------------------------------------------------------- intel */
  await group('intel', async function () {
    function isc(over) { return function () { return Object.assign({}, over || {}); }; }

    await diff('sf-icp-verify 无 hostname → 直接回不查', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-icp-verify' },
      sender: {},
      sc: isc()
    });

    await diff('sf-icp-verify 总开关关着 → 不发外部请求', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-icp-verify', hostname: 'www.example.co.uk' },
      sender: {},
      sc: isc({ settings: { icpApiVerify: false } })
    });

    await diff('sf-icp-verify 正常 → 去 www 后查注册域', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-icp-verify', hostname: 'WWW.Example.CO.UK' },
      sender: {},
      sc: isc({ icp: { queried: true, hasIcp: true, licence: 'X' } })
    });

    await diff('sf-domain-age 有天数', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-domain-age', hostname: 'www.new.test' },
      sender: {},
      sc: isc({ age: 3 })
    });

    await diff('sf-domain-age 查不到 → null', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-domain-age', hostname: 'new.test' },
      sender: {},
      sc: isc({ age: null })
    });

    await diff('sf-intel-query 缓存命中 → 不读设置', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'cached.test' },
      sender: {},
      sc: isc({ cache: { 'cached.test': { t: Date.now(), r: [{ id: 'vt' }], e: [{ id: 'x' }] } } })
    });

    await diff('sf-intel-query 总开关关着', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'x.test' },
      sender: {},
      sc: isc({ settings: { threatIntel: { enabled: false, providers: {} } } })
    });

    await diff('sf-intel-query 无 hostname', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query' },
      sender: {},
      sc: isc({ settings: { threatIntel: { enabled: true, providers: {} } } })
    });

    await diff('sf-intel-query provider 判恶意 → 排序后回 + 写缓存', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'bad.test', url: 'https://bad.test/p' },
      sender: {},
      sc: isc({
        settings: { threatIntel: { enabled: true, providers: { b: { enabled: true }, a: { enabled: true } } } },
        providers: [
          { id: 'b', name: 'B', order: 2, query: function () { return Promise.resolve({ malicious: true, score: 3, scoreMax: 70, detail: 'd2', src: 's2' }); } },
          { id: 'a', name: 'A', order: 1, query: function () { return Promise.resolve({ malicious: true, score: 1, scoreMax: 100, detail: 'd1', src: 's1' }); } },
          { id: 'c', name: 'C', order: 3, query: function () { return Promise.resolve({ malicious: false }); } }
        ]
      })
    });

    await diff('sf-intel-query provider 报错 → 进 errors', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'bad.test' },
      sender: {},
      sc: isc({
        settings: { threatIntel: { enabled: true, providers: { a: { enabled: true } } } },
        providers: [{ id: 'a', name: 'A', order: 1, query: function () { return Promise.resolve({ error: true, status: 403, reason: 'quota', detail: 'no quota' }); } }]
      })
    });

    await diff('sf-intel-query 未启用的 provider 不查', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'bad.test' },
      sender: {},
      sc: isc({
        settings: { threatIntel: { enabled: true, providers: { a: { enabled: false } } } },
        providers: [{ id: 'a', name: 'A', order: 1, query: function () { throw new Error('不该被调用'); } }]
      })
    });

    await diff('sf-intel-query 加密 Key 解不开 → decrypt 错误且不查', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'bad.test' },
      sender: {},
      sc: isc({
        settings: { threatIntel: { enabled: true, providers: { a: { enabled: true, apiKey: 'enc:xx' } } } },
        providers: [{ id: 'a', name: 'A', order: 1, encryptsKey: true, query: function () { throw new Error('不该被调用'); } }],
        decryptFailed: true
      })
    });

    await diff('sf-intel-query 加密 Key 解得开 → 用明文查', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'bad.test' },
      sender: {},
      sc: isc({
        settings: { threatIntel: { enabled: true, providers: { a: { enabled: true, apiKey: 'enc:PLAIN' } } } },
        providers: [{ id: 'a', name: 'A', order: 1, encryptsKey: true, query: function (h, k) { return Promise.resolve({ malicious: !!(h && k === 'PLAIN'), score: 1, scoreMax: 10, detail: k, src: 's' }); } }]
      })
    });

    await diff('sf-intel-query 没有加密组件 → 明文 Key 直接用', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-intel-query', hostname: 'bad.test' },
      sender: {},
      sc: isc({
        settings: { threatIntel: { enabled: true, providers: { a: { enabled: true, apiKey: 'PLAIN' } } } },
        providers: [{ id: 'a', name: 'A', order: 1, encryptsKey: true, query: function (h, k) { return Promise.resolve({ malicious: k === 'PLAIN', score: 1, scoreMax: 10, detail: k, src: 's' }); } }],
        noCrypto: true
      })
    });

    await diff('sf-foxapi-lookup 正常', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-foxapi-lookup', hostname: 'fox.test' },
      sender: {},
      sc: isc({ fox: { ok: true, level: 'danger', facts: [] } })
    });

    await diff('sf-foxapi-lookup 抛错 → error', {
      factory: 'createIntelHandler',
      msg: { type: 'sf-foxapi-lookup', hostname: 'fox.test' },
      sender: {},
      sc: function () {
        return { foxApiLookup: function () { return Promise.reject(new Error('net')); } };
      }
    });
  });

  console.log((fail ? 'FAIL' : 'PASS') + ' 5.12 消息组差分（八组）：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
