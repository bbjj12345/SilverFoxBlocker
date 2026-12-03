/*
 * src/platform/storage.js —— chrome.storage 的端口适配（唯一知道 chrome.* 的地方）
 *
 * 为领域层提供两个「存储层」端口（local / sync），契约只有四个词：
 *   available() → boolean        当前上下文有没有这一层（内容脚本 / SW / 网页预览不同）
 *   get(keys, cb)                 cb(vals)；**API 调用本身抛错时 cb(undefined)**（区别于"没有该键"）
 *   set(obj, cb)                  cb(err|null)；err = runtime.lastError 或抛出的异常
 *   remove(keys)                  尽力删除，失败静默（sync 配额满时常见）
 *
 * 为什么把"抛错"与"lastError"都给出来：
 *   名单存储的迁移逻辑要区分两种情况 —— 读不到（当作空、继续回落 sync 层）和
 *   调用直接失败（整体放弃、返回空对象）。少了这个区分，极端路径下的行为就和旧实现不一样。
 *
 * 第 2 步（存储收敛）会把 background/options/content 里的裸 chrome.storage 也收口到这里。
 */
function storageArea(name) {
  try {
    if (typeof chrome === 'undefined' || !chrome || !chrome.storage) return null;
    return chrome.storage[name] || null;
  } catch (e) { return null; }
}

function lastError() {
  try {
    return (typeof chrome !== 'undefined' && chrome && chrome.runtime && chrome.runtime.lastError) || null;
  } catch (e) { return null; }
}

/** 统一的端口工厂：local 与 sync 共用一套实现，差别只在 area 名 */
function makeTier(name) {
  return {
    available: function () { return !!storageArea(name); },
    get: function (keys, cb) {
      const area = storageArea(name);
      if (!area) return cb(undefined);
      try {
        // 回调里读一次 lastError 是为了"消费"它，否则 MV3 会在控制台打 Unchecked runtime.lastError；
        // 对调用方一律给 {}：读失败等价于"没有这些键"，由上层决定是否回落另一层存储。
        area.get(keys, function (vals) { void lastError(); cb(vals || {}); });
      } catch (e) { cb(undefined); }
    },
    set: function (obj, cb) {
      cb = cb || function () {};
      const area = storageArea(name);
      if (!area) return cb(new Error('storage_unavailable'));
      try {
        area.set(obj, function () { cb(lastError()); });
      } catch (e) { cb(e); }
    },
    remove: function (keys) {
      const area = storageArea(name);
      if (!area) return;
      try { area.remove(keys, function () { void lastError(); }); } catch (e) {}
    }
  };
}

// 端口对象本身无状态，创建一次反复用即可
const LOCAL = makeTier('local');
const SYNC = makeTier('sync');

export function localTier() { return LOCAL; }
export function syncTier() { return SYNC; }
