#!/usr/bin/env node
'use strict';
/**
 * tools/diff-return-tab.js —— 5.13「返回来源页」域迁移的差分验证
 *
 * 旧实现（sfPersist / sfRemember / sfForget / sfRead / sfCloseTabAndReturn 五个自由函数）
 *   从 .bak 原文整段切出执行；新实现用真实的 src/app/tabreturn/**。
 *   两侧喂同一套 chrome 桩，比对「session 内容 + 宿主调用序列 + 回话」。
 *
 * 为什么这个域必须差分：它的正确性几乎全在**调用顺序**上
 *   （先激活来源页 → 再关自己），而顺序错在功能测试里也可能「看起来对」
 *   （返回 true、页面也关了），只有把两侧的调用序列并排才能确认没变。
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak/20261202_1320_step5_13_return_net/background.js'), 'utf8'
).replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

/* ---------------------------------------------------------------- 旧侧切片 */
const HEAD = "const SF_RETURN_KEY = 'sfReturnTabs';";
const TAIL = '\n// ===== 5.12：消息分支已按 handler 分组搬到';
const i0 = BAK.indexOf(HEAD);
const i1 = BAK.indexOf(TAIL, i0);
if (i0 < 0 || i1 < 0) throw new Error('旧返回来源页域切片失败');
const OLD_SRC = BAK.slice(i0, i1);

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

function ser(v) {
  if (v === undefined) return 'undefined';
  if (v === null) return 'null';
  if (typeof v === 'function') return '[fn]';
  if (typeof v !== 'object') return JSON.stringify(v);
  const keys = Object.keys(v).sort();
  return '{' + keys.map(function (k) { return k + ':' + ser(v[k]); }).join(',') + '}';
}

/* ---------------------------------------------------------------- 环境 */
/**
 * @param {{table?: object, liveTabs?: number[], windowId?: number, noWindows?: boolean}} opts
 */
function makeEnv(opts) {
  const o = opts || {};
  const log = [];
  const session = { sfReturnTabs: Object.assign({}, o.table || {}) };
  const live = new Set(o.liveTabs || []);
  const chrome = {
    runtime: { lastError: null },
    storage: {
      session: {
        get: function (defaults, cb) {
          const out = {};
          Object.keys(defaults || {}).forEach(function (k) {
            out[k] = (k in session) ? session[k] : defaults[k];
          });
          cb(out);
        },
        set: function (obj, cb) {
          log.push(['persist', Object.keys(obj.sfReturnTabs || {}).length]);
          Object.assign(session, obj);
          if (cb) cb();
        }
      }
    },
    tabs: {
      get: function (id, cb) {
        log.push(['get', id]);
        if (!live.has(id)) {
          chrome.runtime.lastError = { message: 'No tab with id: ' + id };
          cb(undefined);
          chrome.runtime.lastError = null;
          return;
        }
        cb({ id: id, windowId: o.windowId || 1 });
      },
      update: function (id, props, cb) {
        log.push(['update', id, props && props.active]);
        if (cb) cb({ id: id });
      },
      remove: function (id, cb) { log.push(['remove', id]); if (cb) cb(); }
    },
    windows: o.noWindows ? undefined : {
      update: function (id, props, cb) {
        log.push(['window', id, props && props.focused]);
        if (cb) cb({ id: id });
      }
    }
  };
  return { chrome: chrome, log: log, session: session };
}

/* ---------------------------------------------------------------- 两侧 */
function runOld(use) {
  const env = makeEnv(use);
  const ctx = vm.createContext({ PF: env.chrome, Object: Object, console: console });
  vm.runInContext(
    'globalThis.__api = (function () {\n' + OLD_SRC + '\n'
    + 'return { remember: sfRememberReturnTab, forget: sfForgetReturnTab, close: sfCloseTabAndReturn,'
    + ' read: sfReadReturnTabs, table: function () { return sfReturnTabs; } };\n})();',
    ctx
  );
  return { env: env, api: ctx.__api, chrome: env.chrome };
}

function runNew(use) {
  const env = makeEnv(use);
  const chrome = env.chrome;
  const store = BG.TABRETURN.createReturnTabsStore({
    storage: chrome.storage && chrome.storage.session,
    runtime: chrome.runtime
  });
  const closeReturn = BG.TABRETURN.createCloseReturn({
    store: store,
    tabs: {
      get: function (id, cb) { chrome.tabs.get(id, function (t) { cb(chrome.runtime.lastError, t); }); },
      activate: function (id, cb) { chrome.tabs.update(id, { active: true }, function () { cb(chrome.runtime.lastError); }); },
      remove: function (id, cb) { chrome.tabs.remove(id, function () { cb(chrome.runtime.lastError); }); }
    },
    windows: chrome.windows ? {
      focus: function (id, cb) { chrome.windows.update(id, { focused: true }, function () { cb(chrome.runtime.lastError); }); }
    } : null
  });
  return {
    env: env,
    chrome: chrome,
    api: {
      remember: store.remember,
      forget: store.forget,
      close: closeReturn.run,
      read: store.read,
      table: store.snapshot
    }
  };
}

/* ---------------------------------------------------------------- 比对 */
function snap(side, res) {
  return {
    res: res,
    session: ser(side.env.session.sfReturnTabs || {}),
    log: JSON.stringify(side.env.log)
  };
}

function diff(name, use) {
  const o = runOld(use),
        n = runNew(use);
  let ro, rn;
  const nBefore = ser(n.env.session.sfReturnTabs || {});
  use.act(o.api, function (r) { ro = r; });
  use.act(n.api, function (r) { rn = r; });
  const a = snap(o, ro), b = snap(n, rn);
  const same = JSON.stringify(a) === JSON.stringify(b);
  ok(name, same, same ? '' : '\n  旧: ' + JSON.stringify(a) + '\n  新: ' + JSON.stringify(b));

  // 护栏用「相对初值有没有变化」判断：预置了 table 的用例 session 本来就不是空的
  const moved = b.log !== '[]' || b.session !== nBefore;
  if (use.allowNoop) ok(name + '（护栏：确实没动）', !moved, JSON.stringify(b));
  else ok(name + '（护栏：确实动了）', moved || b.res !== undefined, JSON.stringify(b));
}

/* ================================================================ 用例 */
console.log('[返回来源页域] 旧实现（.bak 切片）vs 新实现（src/app/tabreturn/**）');

diff('remember 正常写入并落盘', {
  act: function (api) { api.remember(101, 7); }
});

diff('remember 拒绝自指', {
  act: function (api) { api.remember(101, 101); },
  allowNoop: true
});

diff('remember 拒绝非数字 id', {
  act: function (api) { api.remember('102', 7); },
  allowNoop: true
});

diff('超过 20 条丢最旧', {
  act: function (api) { for (let i = 200; i < 230; i++) api.remember(i, 7); }
});

// 注意：内存表初始是空的（与旧实现一致），必须先 read 一次才谈得上 forget
diff('forget 已存在的记录', {
  table: { 229: 7 },
  act: function (api) { api.read(function () { api.forget(229); }); }
});

diff('forget 不存在的记录 → 不写盘', {
  table: { 229: 7 },
  act: function (api) { api.read(function () { api.forget(300); }); },
  allowNoop: true
});

diff('close 无 tab id → no-tab', {
  act: function (api, cb) { api.close(undefined, cb); }
});

diff('close 无对照记录 → 只关自己', {
  act: function (api, cb) { api.close(55, cb); }
});

diff('close 来源页已关 → origin-gone', {
  table: { 55: 33 }, liveTabs: [55],
  act: function (api, cb) { api.close(55, cb); }
});

diff('close 正常 → 激活来源页 → 聚焦窗口 → 关自己', {
  table: { 55: 33 }, liveTabs: [33, 55],
  act: function (api, cb) { api.close(55, cb); }
});

diff('close 正常（无 windows 权限）', {
  table: { 55: 33 }, liveTabs: [33, 55], noWindows: true,
  act: function (api, cb) { api.close(55, cb); }
});

diff('close 二次点击 → 记录已消费', {
  table: { 55: 33 }, liveTabs: [33, 55],
  act: function (api, cb) {
    api.close(55, function () {});
    api.close(55, cb);
  }
});

console.log((fail ? 'FAIL' : 'PASS') + ' 返回来源页域差分：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
