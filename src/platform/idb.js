/*
 * src/platform/idb.js —— IndexedDB 键值存储端口（第 5.5 步）
 *
 * 为什么在这里：HaGeZi 与 AdBlock 的布隆位图（5MB / 几百 KB）必须以 ArrayBuffer
 * 直接存取，不能走 JSON / base64（旧版把 18.5MB base64 塞进 storage.local，
 * 每个页面导航都要解码一次，实测把扩展拖死）。
 *
 * 原实现是 background.js 里的三个函数（hgOpenDB / hgIdbGet / hgIdbPut），
 * 数据库名与表名写死。抽成端口后：app 层只看到 get(key) / put(key, value)，
 * indexedDB 这个宿主 API 不再出现在 app 代码里（与 PF 收口同一个思路）。
 *
 * 语义按原样保留：
 *   · 连接 Promise 缓存一份；打开失败 / 被 blocked 时清掉缓存，下次可重试
 *   · get 没记录时返回 null（不是 undefined）
 *   · put 走 out-of-line key（put(value, key)），事务 complete 才算成功
 */
export function createIdbStore(opts) {
  const o = opts || {};
  const dbName = o.dbName;
  const storeName = o.storeName;
  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      try {
        if (typeof indexedDB === 'undefined') { reject(new Error('当前环境不支持 IndexedDB')); return; }
        const req = indexedDB.open(dbName, 1);
        req.onupgradeneeded = function () {
          const db = req.result;
          if (!db.objectStoreNames.contains(storeName)) db.createObjectStore(storeName);
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { dbPromise = null; reject(req.error || new Error('打开 IndexedDB 失败')); };
        req.onblocked = function () { dbPromise = null; reject(new Error('IndexedDB 被占用')); };
      } catch (e) { dbPromise = null; reject(e); }
    });
    return dbPromise;
  }

  function get(key) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(storeName, 'readonly');
        const req = tx.objectStore(storeName).get(key);
        req.onsuccess = function () { resolve(req.result || null); };
        req.onerror = function () { reject(req.error || new Error('读取失败')); };
      });
    });
  }

  function put(key, value) {
    return openDB().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(storeName, 'readwrite');
        tx.objectStore(storeName).put(value, key);
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { reject(tx.error || new Error('写入失败')); };
        tx.onabort = function () { reject(tx.error || new Error('写入被中止')); };
      });
    });
  }

  return { get: get, put: put };
}
