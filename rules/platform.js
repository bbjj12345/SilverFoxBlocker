/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/platform.js（+ src/platform/browser.js）
 *    构建：node build/build.mjs
 *    版本：4.31.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundlePlatform = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/entries/platform.js
  var platform_exports = {};
  __export(platform_exports, {
    API: () => API
  });

  // src/platform/browser.js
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
  var declarativeNetRequest = H.declarativeNetRequest;
  var contextMenus = H.contextMenus;
  function sendTabMessage(tabId, message) {
    return new Promise(function(resolve) {
      try {
        if (!tabs || typeof tabs.sendMessage !== "function") {
          resolve(null);
          return;
        }
        tabs.sendMessage(tabId, message, function(res) {
          try {
            void (runtime && runtime.lastError);
          } catch (e) {
          }
          resolve(res === void 0 ? null : res);
        });
      } catch (e) {
        resolve(null);
      }
    });
  }
  function captureVisibleTabBlob(windowId) {
    return new Promise(function(resolve) {
      try {
        if (!tabs || typeof tabs.captureVisibleTab !== "function") {
          resolve(null);
          return;
        }
        tabs.captureVisibleTab(windowId, { format: "png" }, function(dataUrl) {
          try {
            void (runtime && runtime.lastError);
          } catch (e) {
          }
          if (!dataUrl || typeof dataUrl !== "string") {
            resolve(null);
            return;
          }
          try {
            const comma = dataUrl.indexOf(",");
            const b64 = comma >= 0 ? dataUrl.slice(comma + 1) : "";
            if (!b64 || typeof atob !== "function") {
              resolve(null);
              return;
            }
            const bin = atob(b64);
            const len = bin.length;
            const buf = new Uint8Array(len);
            for (let i = 0; i < len; i++) buf[i] = bin.charCodeAt(i);
            resolve(new Blob([buf], { type: "image/png" }));
          } catch (e) {
            resolve(null);
          }
        });
      } catch (e) {
        resolve(null);
      }
    });
  }
  function has(area) {
    return !!(H && H[area]);
  }

  // src/entries/platform.js
  var API = {
    runtime,
    storage,
    tabs,
    downloads,
    alarms,
    notifications,
    webNavigation,
    scripting,
    declarativeNetRequest,
    /* 2027-01-01 P2：二维码本地识别（右键菜单 + 截图回退） */
    contextMenus,
    sendTabMessage,
    captureVisibleTabBlob,
    has
  };
  return __toCommonJS(platform_exports);
})();
var SF_PLATFORM = SFBundlePlatform.API;
if (typeof self !== 'undefined') self.SF_PLATFORM = SF_PLATFORM;
if (typeof window !== 'undefined') window.SF_PLATFORM = SF_PLATFORM;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_PLATFORM;
