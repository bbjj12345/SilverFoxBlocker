// test-engine-platform.js —— 内容语言引擎的接线与语言代号回归（5.27 建，5.29 重写）
//
// 背景：
//   引擎以前是**手写经典脚本**，自己写 `chrome.storage.sync.get('uiLang')`；
//   5.27 把它改成读 rules/platform.js 挂的 `self.SF_PLATFORM`；
//   5.29 它变成**构建产物**（源码 src/i18n/content-engine.js，自己 import 平台层与 lang.js），
//   manifest 里那条 rules/platform.js 也随之撤掉 —— 它不再需要任何兼容壳。
//
// 这条测试守三件事（都**不报错**，只会静默出错）：
//   ① 平台层接线：读不到 storage 时不能抛，要退回默认语言并照常注册对外接口；
//   ② 语言代号：en / en_US / zh / zh_CN 都要识别对（历史值会残留在用户机器上）；
//   ③ 产物形态：它是构建产物，且源码里没有裸宿主调用、不再引用 SF_PLATFORM。
//
// 用最小假 window/self 真跑**产物**（不需要 jsdom：引擎对 DOM 的依赖只在 localize 时，
//   语言状态是纯 storage 读）。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const OUT = fs.readFileSync(path.join(ROOT, 'content', 'i18n-content-engine.js'), 'utf8');
const SRC = fs.readFileSync(path.join(ROOT, 'src', 'i18n', 'content-engine.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

/** 最小浏览器：引擎只碰 window / self / document.querySelectorAll / chrome */
function boot(opts) {
  opts = opts || {};
  const win = {};
  const rec = { gets: [], listeners: [], sets: [] };
  const storage = opts.storage === null ? null : {
    sync: {
      get: function (key, cb) {
        rec.gets.push(key);
        // 同步回调：引擎对「回调何时到达」没有假设（ready 只影响补扫），同步跑能让断言直读终态
        cb(opts.initial);
      },
      set: function (obj, cb) { rec.sets.push(obj); if (cb) cb(); }
    },
    onChanged: { addListener: function (fn) { rec.listeners.push(fn); } }
  };
  const sb = {
    window: win,
    setTimeout: setTimeout,
    console,
    document: { querySelectorAll: function () { return []; }, addEventListener: function () {} },
    MutationObserver: function () { this.observe = function () {}; this.disconnect = function () {}; },
    NodeFilter: { SHOW_ALL: 0xFFFFFFFF, SHOW_TEXT: 4, SHOW_ELEMENT: 1 }
  };
  sb.self = sb;   // 内容脚本里 self 就是全局；平台层读全局 chrome
  if (storage) sb.chrome = { storage: storage };
  sb.globalThis = sb;
  vm.createContext(sb);
  try {
    vm.runInContext(OUT, sb, { filename: 'content/i18n-content-engine.js' });
  } catch (e) {
    return { err: e, rec: rec };
  }
  return {
    rec: rec,
    state: win.__sfLangState ? win.__sfLangState() : null,
    hasT: typeof win.__sfT === 'function',
    sandbox: sb
  };
}

/** 给定存储里的原始值，返回引擎看到的语言状态 */
function langOf(raw) {
  const r = boot({ initial: { uiLang: raw } });
  if (r.err) throw r.err;
  return r.state;
}

console.log('=== test-engine-platform.js · 内容语言引擎的接线与语言代号 ===\n');

console.log('1) 读到语言（含历史代号）');
{
  const cases = [
    ['en', 'en_US'], ['en_US', 'en_US'], ['en-US', 'en_US'], ['EN', 'en_US'],
    ['zh', 'zh_CN'], ['zh_CN', 'zh_CN'], ['zh-CN', 'zh_CN'],
    [null, 'zh_CN'], [undefined, 'zh_CN'], ['', 'zh_CN'], ['fr', 'zh_CN']
  ];
  const bad = [];
  for (const c of cases) {
    const st = langOf(c[0]);
    if (!st || st.lang !== c[1] || st.ready !== true) bad.push(String(c[0]) + '→' + JSON.stringify(st));
  }
  t('11 组输入（en / en_US / en-US / EN / zh / zh_CN / zh-CN / 空 / undefined / 垃圾）全部落到位',
    bad.length === 0, bad.join(' | '));
}

console.log('\n2) 对外接口与存储接线');
{
  const r = boot({ initial: { uiLang: 'en' } });
  t('storage.sync.get 收到 "uiLang"（与设置页同一个键）', r.rec.gets.indexOf('uiLang') >= 0, JSON.stringify(r.rec.gets));
  t('注册了 onChanged 监听（设置页切语言后已打开页面也能跟上）', r.rec.listeners.length === 1, r.rec.listeners.length + '');
  t('__sfT / __sfLocalize / __sfOnLangChange 都已挂到 window',
    r.hasT && typeof r.sandbox.window.__sfLocalize === 'function'
    && typeof r.sandbox.window.__sfOnLangChange === 'function');
  t('内容脚本对外语言读取器 __sfLang 返回规范代号',
    typeof r.sandbox.window.__sfLang === 'function' && r.sandbox.window.__sfLang() === 'en_US',
    String(r.sandbox.window.__sfLang && r.sandbox.window.__sfLang()));
}

console.log('\n3) 平台层缺失（宿主异常）');
{
  const r = boot({ initial: { uiLang: 'en' }, storage: null });
  t('没有 storage → 退回默认中文、不抛', !r.err && r.state && r.state.lang === 'zh_CN' && r.state.ready === true,
    r.err ? String(r.err.message) : JSON.stringify(r.state));
  t('降级时仍然注册了对外接口（后续仍能用，只是不翻译）',
    !r.err && r.hasT && typeof r.sandbox.window.__sfLocalize === 'function');
}

console.log('\n4) 切换语言（onChanged）');
{
  const r = boot({ initial: { uiLang: 'zh' } });
  const fn = r.rec.listeners[0];
  fn({ uiLang: { newValue: 'en' } }, 'sync');
  t('sync.uiLang → en：语言变 en_US', r.sandbox.window.__sfLang() === 'en_US', r.sandbox.window.__sfLang());
  fn({ uiLang: { newValue: 'zh_CN' } }, 'sync');
  t('sync.uiLang → zh_CN：语言变回 zh_CN', r.sandbox.window.__sfLang() === 'zh_CN', r.sandbox.window.__sfLang());
  fn({ uiLang: { newValue: 'en' } }, 'local');
  t('local 区域的 uiLang 被忽略（只认 sync）', r.sandbox.window.__sfLang() === 'zh_CN', r.sandbox.window.__sfLang());
}

console.log('\n5) 产物形态与源码边界');
{
  t('content/i18n-content-engine.js 是构建产物（有产物横幅）',
    OUT.indexOf('本文件是构建产物，请勿直接编辑') >= 0);
  t('产物是 IIFE（内容脚本不能是 ESM 模块）', /^\(\(\) => \{/m.test(OUT) || /^\(function \(\) \{/m.test(OUT));
  const code = SRC.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
  t('源码里没有裸 chrome./browser.（R-2b）', !/\b(chrome|browser)\s*\.(?!js\b)/.test(code));
  t('源码不再读 SF_PLATFORM 兼容壳（已改 import 平台层）', !/SF_PLATFORM/.test(code));
  t('源码 import 语言归一（不再自己写 === "en"）',
    /from '\.\/lang\.js'/.test(SRC) && !/=== 'en'/.test(code) && !/!== 'en'/.test(code));
  t('manifest 的 content_scripts 里不再挂 rules/platform.js',
    (function () {
      const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
      const js = (m.content_scripts[0] || {}).js || [];
      return js.indexOf('rules/platform.js') < 0 && js.indexOf('content/i18n-content-engine.js') >= 0;
    })());
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
