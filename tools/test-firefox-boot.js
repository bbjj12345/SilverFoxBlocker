#!/usr/bin/env node
/**
 * tools/test-firefox-boot.js —— Firefox（AMO）后台启动自检（2026-11-29）
 *
 * 跑法：node tools/test-firefox-boot.js
 *
 * 为什么单独测这个：
 *   Firefox 的 MV3 后台是 **event page**（普通页面上下文），没有 `importScripts`。
 *   旧版 background.js 第一行就是 importScripts(...)，在 Firefox 里会直接 TypeError，
 *   表现为「扩展装上了、图标也在，但什么都不拦」—— 不报错给用户、只进控制台。
 *   这类问题只能靠「按 Firefox 的加载顺序真的跑一遍」来钉住。
 *
 * 做法：按 manifest 里 background.scripts 的顺序，把 4 个依赖 + background.js
 *   依次放进**同一个** vm 上下文（模拟页面里多个 <script> 共享全局作用域），
 *   全程**不提供** importScripts，chrome / indexedDB 用万能桩。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}

// ---- 断言 1：manifest 两个后台键都在，且 scripts 的顺序把 background.js 放在最后 ----
console.log('\n【manifest：双后台声明】');
const bg = MANIFEST.background || {};
t('同时声明 service_worker（Chromium）与 scripts（Firefox）', !!bg.service_worker && Array.isArray(bg.scripts));
t('scripts 以 background.js 结尾（依赖必须先加载）',
  (bg.scripts || [])[bg.scripts.length - 1] === 'background.js',
  JSON.stringify(bg.scripts));
t('scripts 覆盖 background.js 里 importScripts 的同一批依赖',
  ['rules/iocs.js', 'rules/analyzer.js', 'rules/liststore.js', 'crypto-helper.js']
    .every((f) => (bg.scripts || []).indexOf(f) !== -1));
t('gecko.id 是自有域名（不依赖 GitHub Pages）',
  !!(MANIFEST.browser_specific_settings && MANIFEST.browser_specific_settings.gecko &&
     /@silverfoxblocker\.dpdns\.org$/.test(MANIFEST.browser_specific_settings.gecko.id || '')));
t('data_collection_permissions 已声明（2025-11-03 起新扩展必填）',
  !!(MANIFEST.browser_specific_settings.gecko.data_collection_permissions || {}).required);
const dcp = MANIFEST.browser_specific_settings.gecko.data_collection_permissions;
t('默认不外发浏览数据（required 只有 none，浏览活动放 optional）',
  JSON.stringify(dcp.required) === '["none"]' &&
  (dcp.optional || []).indexOf('browsingActivity') !== -1, JSON.stringify(dcp));

// ---- 断言 2：按 Firefox 的顺序真的跑一遍（无 importScripts）----
console.log('\n【Firefox event page：无 importScripts 冷启动】');
function anyFn() {
  const f = function () { return anyFn(); };
  return new Proxy(f, {
    get: (o, p) => (p === 'then' || p === Symbol.toPrimitive || p === 'toString' ? undefined : anyFn()),
    apply: () => anyFn(),
  });
}
const chromeStub = new Proxy(function () {}, { get: () => anyFn(), apply: () => anyFn() });

const ctx = {
  console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
  chrome: chromeStub,
  setTimeout, clearTimeout, setInterval, clearInterval,
  Promise, Date, Math, JSON, URL, URLSearchParams, TextEncoder, TextDecoder, atob, btoa,
  AbortController, fetch: () => Promise.reject(new Error('no network in test')),
  indexedDB: anyFn(), IDBKeyRange: anyFn(), caches: anyFn(), crypto: anyFn(),
  navigator: { userAgent: 'Mozilla/5.0 (X11; Linux x86_64; rv:141.0) Gecko/20100101 Firefox/141.0' },
  // 注意：**故意不提供 importScripts**，这正是 Firefox 的真实环境
};
ctx.self = ctx;
ctx.window = ctx;
ctx.globalThis = ctx;
const context = vm.createContext(ctx);

let bootError = null;
try {
  for (const rel of bg.scripts) {
    const code = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    vm.runInContext(code, context, { filename: rel });
  }
} catch (e) {
  bootError = e;
}
t('按 manifest 顺序加载 4 个依赖 + background.js 不抛错', !bootError,
  bootError && (bootError.name + ': ' + bootError.message));
t('importScripts 不存在时没有 TypeError', !(bootError && /importScripts/.test(String(bootError.message))));

// 依赖是否真的挂到了全局（Firefox 下靠 scripts 顺序，不靠 importScripts）
t('rules/iocs.js 已注入全局分析器', !!(ctx.SF_ANALYZER || (ctx.self && ctx.self.SF)),
  Object.keys(ctx).filter((k) => /^SF/.test(k)).join(','));
t('background.js 的 queryIcp 已定义', typeof ctx.queryIcp === 'function');
// 注意：顶层 const 不会变成 globalThis 的属性（浏览器里也一样），必须在本上下文里求值。
t('background.js 的 SF_IS_FIREFOX 被识别为 false（桩是 chrome-extension://）',
  vm.runInContext('SF_IS_FIREFOX', context) === false,
  vm.runInContext('typeof SF_IS_FIREFOX', context));

// ---- 断言 3：真实的 Firefox URL 前缀下 SF_IS_FIREFOX 必须为 true ----
console.log('\n【SF_IS_FIREFOX：moz-extension 前缀】');
const ctx2 = vm.createContext(Object.assign({}, ctx, { chrome: new Proxy({}, {
  get: (o, p) => (p === 'runtime' ? { getURL: () => 'moz-extension://11111111-2222-3333-4444-555555555555/' } : anyFn())
}) }));
// 只截取常量的那一小段，避免整个 background.js 再跑一遍
const src = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
const i = src.indexOf('const SF_IS_FIREFOX = (function () {');
const j = src.indexOf('})();', i) + 5;
vm.runInContext('var chrome = this.chrome;' + src.slice(i, j), ctx2);
t('moz-extension:// → SF_IS_FIREFOX === true',
  vm.runInContext('SF_IS_FIREFOX', ctx2) === true,
  vm.runInContext('typeof SF_IS_FIREFOX', ctx2));

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
