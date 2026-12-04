/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/liststore.js（+ src/domain/liststore/**、src/platform/storage.js）
 *    构建：node build/build.mjs
 *    版本：2.18.12
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleListStore = (() => {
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

  // src/entries/liststore.js
  var liststore_exports = {};
  __export(liststore_exports, {
    API: () => API
  });

  // src/domain/liststore/keys.js
  var LIST_KEYS = ["allowlist", "customBadDomains", "exceptionDomains"];
  var MIRROR_MAX = 7e3;

  // src/domain/liststore/policy.js
  function createListStore(ports) {
    const local = ports && ports.local || null;
    const sync = ports && ports.sync || null;
    function hasLocal() {
      return !!(local && local.available());
    }
    function hasSync() {
      return !!(sync && sync.available());
    }
    function sizeOf(v) {
      try {
        return JSON.stringify(v).length;
      } catch (e) {
        return MIRROR_MAX + 1;
      }
    }
    function mirror(patch) {
      if (!hasSync()) return;
      const setObj = {}, del = [];
      LIST_KEYS.forEach(function(k) {
        if (!Object.prototype.hasOwnProperty.call(patch, k)) return;
        if (sizeOf(patch[k]) <= MIRROR_MAX) setObj[k] = patch[k];
        else del.push(k);
      });
      const clear = function(keys) {
        if (!keys.length) return;
        sync.remove(keys);
      };
      if (Object.keys(setObj).length) {
        sync.set(setObj, function(err) {
          if (err) clear(Object.keys(setObj));
        });
      }
      clear(del);
    }
    function read(cb) {
      cb = typeof cb === "function" ? cb : function() {
      };
      if (!hasLocal()) {
        if (!hasSync()) return cb({});
        return sync.get(LIST_KEYS, function(s) {
          cb(s || {});
        });
      }
      const forward = function(localVals, syncVals) {
        const out = {};
        LIST_KEYS.forEach(function(k) {
          if (localVals && Array.isArray(localVals[k])) out[k] = localVals[k];
          else if (syncVals && Array.isArray(syncVals[k])) out[k] = syncVals[k];
        });
        cb(out);
      };
      local.get(LIST_KEYS, function(l) {
        if (l === void 0) return cb({});
        l = l || {};
        const missing = LIST_KEYS.filter(function(k) {
          return !Array.isArray(l[k]);
        });
        if (!missing.length || !hasSync()) return forward(l, null);
        sync.get(missing, function(s) {
          if (s === void 0) return forward(l, null);
          s = s || {};
          const migrate = {};
          missing.forEach(function(k) {
            if (Array.isArray(s[k])) migrate[k] = s[k];
          });
          if (Object.keys(migrate).length) local.set(migrate, function() {
          });
          forward(l, s);
        });
      });
    }
    function write(obj, cb) {
      cb = typeof cb === "function" ? cb : function() {
      };
      const patch = {};
      LIST_KEYS.forEach(function(k) {
        if (obj && Array.isArray(obj[k])) patch[k] = obj[k];
      });
      if (!Object.keys(patch).length) return cb(null);
      if (!hasLocal()) {
        if (!hasSync()) return cb(null);
        sync.set(patch, function(err) {
          cb(err || null);
        });
        return;
      }
      local.set(patch, function(err) {
        mirror(patch);
        cb(err || null);
      });
    }
    return {
      KEYS: LIST_KEYS,
      isListKey: function(k) {
        return LIST_KEYS.indexOf(k) !== -1;
      },
      read,
      write
    };
  }

  // src/platform/storage.js
  function storageArea(name) {
    try {
      if (typeof chrome === "undefined" || !chrome || !chrome.storage) return null;
      return chrome.storage[name] || null;
    } catch (e) {
      return null;
    }
  }
  function lastError() {
    try {
      return typeof chrome !== "undefined" && chrome && chrome.runtime && chrome.runtime.lastError || null;
    } catch (e) {
      return null;
    }
  }
  function makeTier(name) {
    return {
      available: function() {
        return !!storageArea(name);
      },
      get: function(keys, cb) {
        const area = storageArea(name);
        if (!area) return cb(void 0);
        try {
          area.get(keys, function(vals) {
            void lastError();
            cb(vals || {});
          });
        } catch (e) {
          cb(void 0);
        }
      },
      set: function(obj, cb) {
        cb = cb || function() {
        };
        const area = storageArea(name);
        if (!area) return cb(new Error("storage_unavailable"));
        try {
          area.set(obj, function() {
            cb(lastError());
          });
        } catch (e) {
          cb(e);
        }
      },
      remove: function(keys) {
        const area = storageArea(name);
        if (!area) return;
        try {
          area.remove(keys, function() {
            void lastError();
          });
        } catch (e) {
        }
      }
    };
  }
  var LOCAL = makeTier("local");
  var SYNC = makeTier("sync");
  function localTier() {
    return LOCAL;
  }
  function syncTier() {
    return SYNC;
  }

  // src/entries/liststore.js
  var API = createListStore({ local: localTier(), sync: syncTier() });
  return __toCommonJS(liststore_exports);
})();
var SFListStore = SFBundleListStore.API;
if (typeof self !== 'undefined') self.SFListStore = SFListStore;
if (typeof window !== 'undefined') window.SFListStore = SFListStore;
if (typeof module !== 'undefined' && module.exports) module.exports = SFListStore;
