#!/usr/bin/env node
/**
 * tools/test-return-tab.js —— 说明页「返回上一页」焦点回归的测试（2026-11-28）
 *
 * 跑法：node tools/test-return-tab.js
 *
 * 背景：说明页由后台 chrome.tabs.create 打开、排在最右侧，页面自己 window.close()
 *   之后 Chrome 会把焦点交给左邻（打开前的最后一个标签页），用户看到的就成了
 *   「关掉说明页 + 焦点跳到最右边那个标签」，并没有回到触发拦截的页面。
 *   修法是后台记一张「新标签页 id → 来源标签页 id」，返回时先激活来源页再关自己。
 *
 * 覆盖什么：
 *   1) 记录与消费：store.remember 只收数字、拒绝自指，超过 20 条丢最旧；
 *   2) 正常路径：先 tabs.update(active) → windows.update(focused) → 再 tabs.remove，
 *      顺序错就会「先关后激活」，焦点仍可能落回左邻；
 *   3) 没记录（手动粘贴打开）/ 来源页已关：只关自己，返回 returned=false 让页面走旧兜底；
 *   4) 消费后清账：同一条记录不会被第二次使用。
 *
 * 为什么要单独留这份测试：这段逻辑的正确性全靠「调用顺序」和「谁先谁后关」，
 *   错一处就是「点了返回，页面还在 / 焦点去了别的标签」，而且只在真浏览器里才看得出来。
 *
 * 5.13 改造：实现搬到了 src/app/tabreturn/{store,close-return}.js，原来的「从
 *   background.js 按锚点切一段出来跑」不再成立（切到的是空段）。现在直接跑**真实模块**，
 *   宿主 API 经一组语义端口注入 —— 这也正是本轮「解决 tab 端口依赖」要达到的效果：
 *   测试不再依赖 background.js 的文本形态。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const BG_PATH = path.join(__dirname, '..', 'background.js');
const BUNDLE = require(path.join(__dirname, '..', 'bg', 'background-main.js'));

/**
 * 用真实工厂装一份，端口就是 background.js 里的装配（见「5.13：返回来源页域」那段）。
 * 适配器只做「回调风格转换」：chrome 的 tabs.* 把错误放进 runtime.lastError，
 *   域端口用 cb(err, ...) —— 转换在这一层完成，模块本身不认识 lastError。
 */
function build(chrome) {
  const store = BUNDLE.TABRETURN.createReturnTabsStore({
    storage: chrome.storage && chrome.storage.session,
    runtime: chrome.runtime
  });
  const closeReturn = BUNDLE.TABRETURN.createCloseReturn({
    store: store,
    tabs: {
      get: function (id, cb) {
        chrome.tabs.get(id, function (t) { cb(chrome.runtime.lastError, t); });
      },
      activate: function (id, cb) {
        chrome.tabs.update(id, { active: true }, function () { cb(chrome.runtime.lastError); });
      },
      remove: function (id, cb) {
        chrome.tabs.remove(id, function () { cb(chrome.runtime.lastError); });
      }
    },
    windows: {
      focus: function (id, cb) {
        chrome.windows.update(id, { focused: true }, function () { cb(chrome.runtime.lastError); });
      }
    }
  });
  return {
    remember: store.remember,
    forget: store.forget,
    close: closeReturn.run,
    read: store.read,
    table: store.snapshot
  };
}

function makeEnv(opts) {
  opts = opts || {};
  const log = [];
  const session = { sfReturnTabs: Object.assign({}, opts.table || {}) };
  const liveTabs = new Set(opts.liveTabs || []);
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
        set: function (obj, cb) { Object.assign(session, obj); if (cb) cb(); }
      }
    },
    tabs: {
      get: function (id, cb) {
        log.push(['get', id]);
        if (!liveTabs.has(id)) {
          chrome.runtime.lastError = { message: 'No tab with id: ' + id };
          cb(undefined);
          chrome.runtime.lastError = null;
          return;
        }
        cb({ id: id, windowId: opts.windowId || 1 });
      },
      update: function (id, props, cb) { log.push(['update', id, props && props.active]); if (cb) cb({ id: id }); },
      remove: function (id, cb) { log.push(['remove', id]); if (cb) cb(); }
    },
    windows: {
      update: function (id, props, cb) { log.push(['window', id, props && props.focused]); if (cb) cb({ id: id }); }
    }
  };
  return { chrome: chrome, log: log, session: session };
}

let pass = 0;
let fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  →  ' + extra : '')); }
}
function eq(name, actual, expected) {
  ok(name, JSON.stringify(actual) === JSON.stringify(expected), '实际 ' + JSON.stringify(actual));
}

// 每节自己 build（build 现在接受 env.chrome；原来是无参的切片工厂）

// ---------------------------------------------------------------------------
console.log('\n[1] 记录的收与放');
{
  const env = makeEnv({});
  const api = build(env.chrome);

  api.remember(101, 7);
  eq('记下 101 → 7', env.session.sfReturnTabs['101'], 7);

  api.remember(101, 101);
  eq('拒绝自指（新页 = 来源页）', env.session.sfReturnTabs['101'], 7);

  api.remember('102', 7);
  eq('拒绝非数字 id', env.session.sfReturnTabs['102'], undefined);

  for (let i = 200; i < 230; i++) api.remember(i, 7);
  ok('超过 20 条后丢最旧', Object.keys(env.session.sfReturnTabs).length === 20,
    '实际 ' + Object.keys(env.session.sfReturnTabs).length + ' 条');

  api.forget(229);
  eq('consume 后能清账', env.session.sfReturnTabs['229'], undefined);
}
{
  const env = makeEnv({});
  const api = build(env.chrome);
  api.read(function (map) { eq('read 取回存储里的表', Object.keys(map).length, 0); });
}

// ---------------------------------------------------------------------------
console.log('\n[2] 正常路径：先激活来源页，再关自己');
{
  const env = makeEnv({ table: { 55: 33 }, liveTabs: [33, 55] });
  const api = build(env.chrome);
  let res = null;
  api.close(55, function (r) { res = r; });

  eq('返回 returned=true', res, { ok: true, returned: true });
  eq('调用顺序 = 查来源页 → 激活 → 提窗口 → 关自己',
    env.log,
    [['get', 33], ['update', 33, true], ['window', 1, true], ['remove', 55]]);
  eq('关掉的是说明页本身', env.log[env.log.length - 1], ['remove', 55]);
  eq('消费后清账', env.session.sfReturnTabs['55'], undefined);
}

// ---------------------------------------------------------------------------
console.log('\n[3] 异常路径：只关自己，交回浏览器默认行为');
{
  const env = makeEnv({ table: {}, liveTabs: [55] });
  const api = build(env.chrome);
  let res = null;
  api.close(55, function (r) { res = r; });
  eq('没记录 → returned=false(NO-ORIGIN)', res, { ok: true, returned: false, reason: 'no-origin' });
  eq('没记录时不乱激活别的标签', env.log, [['remove', 55]]);
}
{
  const env = makeEnv({ table: { 55: 33 }, liveTabs: [55] });   // 33 已被用户关掉
  const api = build(env.chrome);
  let res = null;
  api.close(55, function (r) { res = r; });
  eq('来源页已关 → returned=false(ORIGIN-GONE)', res, { ok: true, returned: false, reason: 'origin-gone' });
  eq('来源页已关时仍然关掉自己', env.log, [['get', 33], ['remove', 55]]);
  eq('失效记录被清掉', env.session.sfReturnTabs['55'], undefined);
}

// ---------------------------------------------------------------------------
console.log('\n[4] 二次点击不会重复消费');
{
  const env = makeEnv({ table: { 55: 33 }, liveTabs: [33, 55] });
  const api = build(env.chrome);
  let first = null;
  let second = null;
  api.close(55, function (r) { first = r; });
  api.close(55, function (r) { second = r; });
  ok('第一次 returned=true', first && first.returned === true);
  ok('第二次变成 no-origin（记录已消费）', second && second.returned === false && second.reason === 'no-origin');
}

// ---------------------------------------------------------------------------
console.log('\n[5] 代码层面的护栏');
{
  // 5.12：SF_OPEN_TAB / SF_CLOSE_RETURN 两个分支搬到了 src/app/handlers/tabs.js。
  //   「后台合集」= background.js + handlers/**；另单独核一遍端口确实接在 host 上。
  const bg = require('./lib/bg-src.js').readAll();
  const bgRaw = fs.readFileSync(BG_PATH, 'utf8');
  ok('SF_OPEN_TAB 会记下来源标签页', bg.indexOf('rememberReturnTab(tab.id, srcTabId)') >= 0);
  ok('tabs.create 带 openerTabId', bg.indexOf('createOpts.openerTabId = srcTabId') >= 0);
  ok('openerTabId 失败时能重开（不至于打不开说明页）',
    /openTab\(\{ url: u, active: msg\.active !== false \}, onCreated\)/.test(bg));
  // 装配里的 openTab 允许 cb 缺省（SF_OPEN_OPTIONS_SECTION 不传），所以不锁死一行
  ok('openTab 端口确实接到 tabs.create',
    /PF\.tabs\.create\(opts, function \(tab\) \{[\s\S]{0,240}cb\(tab, PF\.runtime\.lastError\)/.test(bgRaw));
  ok('存在 SF_CLOSE_RETURN 分支', bg.indexOf("msg.type === 'SF_CLOSE_RETURN'") >= 0);
  ok('SF_OPEN_TAB 旧实现以注释形式保留', /旧实现（保留备查）[\s\S]{0,600}SF_OPEN_TAB/.test(bg));

  // 5.13：返回来源页域整体搬到了 src/app/tabreturn/**。红线是「旧代码不得直接删除」——
  //   这里核两件事：旧实现在 .bak 里完整存在；background 里指明它在备份的哪几行。
  const bakPath = path.join(__dirname, '..', '.bak/20261202_1320_step5_13_return_net/background.js');
  const bak = fs.readFileSync(bakPath, 'utf8');
  ok('旧实现完整保留在备份（sfRemember / sfForget / sfRead / sfCloseTabAndReturn）',
    /function sfRememberReturnTab\(/.test(bak) && /function sfForgetReturnTab\(/.test(bak) &&
    /function sfReadReturnTabs\(/.test(bak) && /function sfCloseTabAndReturn\(/.test(bak));
  ok('background 指路到备份的具体行号',
    /\.bak\/20261202_1320_step5_13_return_net\/background\.js 第 \d+-\d+ 行/.test(bgRaw));
  ok('background 里不再有返回来源页域的自由函数',
    bgRaw.indexOf('function sfCloseTabAndReturn(') === -1 &&
    bgRaw.indexOf('function sfRememberReturnTab(') === -1);
  ok('tabs 端口直接接域工厂（不再指向薄壳）',
    /rememberReturnTab: _returnTabs\.remember/.test(bgRaw) &&
    /closeAndReturn: _returnClose\.run/.test(bgRaw));

  const page = fs.readFileSync(path.join(__dirname, '..', 'ui', 'no-correct-site.js'), 'utf8');
  ok('说明页改为走后台', page.indexOf("type: 'SF_CLOSE_RETURN'") >= 0);
  ok('说明页保留本地兜底 legacyClose', page.indexOf('function legacyClose()') >= 0);
  ok('说明页旧实现以注释形式保留', page.indexOf('旧实现（保留备查）') >= 0);
}

console.log('\n通过 ' + pass + ' / ' + (pass + fail));
process.exit(fail ? 1 : 0);
