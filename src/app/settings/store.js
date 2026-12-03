/*
 * src/app/settings/store.js —— 设置的唯一读出口（storage.sync + 进程内缓存）
 *
 * 旧实现的三点设计必须原样保留：
 *   ① **缓存只在合并完成后才写入**。旧代码注释里记着一次险情：先赋 _settingsCache
 *      再异步覆盖自定义名单，中间这段时间别的调用会拿到「没有自定义名单」的设置，
 *      表现为「用户刚加的域名，这一次下载没被拦」。所以 finish() 是唯一写缓存的点。
 *   ② **没有 in-flight 去重**。同时进来两个 getSettings 会各读一次 storage —— 旧实现如此，
 *      保持意义在于不引入「后来者共享前一次 Promise」的时序变化（那会让「设置刚改完立刻读」
 *      拿到改之前的结果）。缓存命中才是唯一的短路。
 *   ③ 名单读取靠回调式 `readLists(cb) -> boolean`：返回 true 表示「我接手了，稍后回调」，
 *      返回 false 表示当前环境没有这份能力（SFListStore 未加载）→ 直接用合并结果。
 *
 * 端口注入：sync（storage.sync）/ defaults / mergeSettings / applyLists / readLists。
 */

/**
 * @param {{
 *   sync: { get: Function, set: Function },
 *   defaults: object,
 *   mergeSettings: (defaults: object, stored: any) => object,
 *   applyLists: (settings: object, lists: any) => object,
 *   readLists?: (cb: (lists: any) => void) => boolean
 * }} p
 */
export function createSettingsStore(p) {
  const sync = p.sync;
  const defaults = p.defaults;
  const mergeSettings = p.mergeSettings;
  const applyLists = p.applyLists;
  const readLists = p.readLists;
  let cache = null;

  /** @returns {Promise<object>} 设置快照（含自定义名单）。命中缓存时同步 resolve */
  function get() {
    if (cache) return Promise.resolve(cache);
    return new Promise(function (resolve) {
      sync.get(defaults, function (s) {
        const merged = mergeSettings(defaults, s);
        const finish = function (lists) {
          cache = lists ? applyLists(merged, lists) : merged;
          resolve(cache);
        };
        try {
          if (readLists && readLists(finish)) return;   // 名单读取是异步的，由回调收尾
        } catch (e) {}
        finish(null);
      });
    });
  }

  /** 同步取当前快照（可能为 null）。给「必须在同步分支里判设置」的调用方用 */
  function peek() { return cache; }

  /** 丢弃缓存：下次 get() 重读。幂等，可无条件调用 */
  function invalidate() { cache = null; }

  /** 安装/升级时把缺省键补进 storage.sync（不改已有值） */
  function ensureDefaults() {
    sync.get(defaults, function (s) {
      sync.set(Object.assign({}, defaults, s || {}));
    });
  }

  return { get: get, peek: peek, invalidate: invalidate, ensureDefaults: ensureDefaults };
}
