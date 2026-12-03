/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/host.js（+ src/platform/browser.js）
 *    构建：node build/build.mjs
 *    版本：2.17.12
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/platform/browser.js
var browser_exports = {};
__export(browser_exports, {
  alarms: () => alarms,
  downloads: () => downloads,
  has: () => has,
  notifications: () => notifications,
  runtime: () => runtime,
  scripting: () => scripting,
  storage: () => storage,
  tabs: () => tabs,
  webNavigation: () => webNavigation
});
function getHost() {
  try {
    if (typeof chrome !== "undefined" && chrome) return chrome;
    if (typeof browser !== "undefined" && browser) return browser;
  } catch (e) {
  }
  return {};
}
var H = getHost();
var runtime = H.runtime;
var storage = H.storage;
var tabs = H.tabs;
var downloads = H.downloads;
var alarms = H.alarms;
var notifications = H.notifications;
var webNavigation = H.webNavigation;
var scripting = H.scripting;
function has(area) {
  return !!(H && H[area]);
}

// src/app/ui-host/index.js
function createUiHost(env) {
  return {
    runtime: env.runtime,
    storage: env.storage,
    tabs: env.tabs,
    downloads: env.downloads,
    /**
     * 页面到处都在问「这次能不能用存储」：
     *   装在扩展里一定可以；把 ui/options.html 当普通网页打开（开发者预览）一定不行。
     * 统一在这里回答，省得每个页面各写一遍 typeof。
     * @param {'sync'|'local'|'session'} [area] 默认 sync
     */
    hasStorage: function(area) {
      return !!(env.storage && env.storage[area || "sync"]);
    }
  };
}

// src/entries/host.js
var uiHost = createUiHost(browser_exports);
var runtime2 = uiHost.runtime;
var storage2 = uiHost.storage;
var tabs2 = uiHost.tabs;
var downloads2 = uiHost.downloads;
var hasStorage = uiHost.hasStorage;
export {
  downloads2 as downloads,
  hasStorage,
  runtime2 as runtime,
  storage2 as storage,
  tabs2 as tabs
};
