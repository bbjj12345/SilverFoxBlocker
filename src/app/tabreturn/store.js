/*
 * src/app/tabreturn/store.js —— 「新标签页 → 来源标签页」对照表的唯一状态出口（5.13）
 *
 * 来源：background.js 原 2827-2875（SF_RETURN_KEY / sfReturnTabs / sfPersist / sfRemember /
 *   sfForget / sfRead 六个自由函数）。它们是一个整体：同一个内存对象、同一个存储键、
 *   同一套「最多 20 条」规则，拆开任何一个都会让另外几个失配。
 *
 * 存储放 storage.session（关浏览器即失效，与其它会话态一致）：service worker 休眠重启后
 *   说明页可能还开着，点「返回上一页」时后台必须还能取到对照表。
 *
 * ⚠️ 键名 "sfReturnTabs" 是**跨版本契约**：它和已经发出去的版本共存于同一个 session 存储里，
 *   改名会让用户升级后正开着的说明页全部失去来源。所以这里不跟着模块改名。
 *
 * 端口注入：storage（可为 null，平台层缺失时退化为纯内存）、runtime（只为吞 lastError）。
 *   本文件 import 的是 domain 的规则，不是同层兄弟。
 */
import { shouldRemember, overflowKeys } from '../../domain/tabreturn/index.js';

const KEY = 'sfReturnTabs';

/**
 * @param {{ storage?: any, runtime?: any }} [p]
 */
export function createReturnTabsStore(p) {
  const o = p || {};
  const storage = o.storage || null;
  const runtime = o.runtime || null;

  let map = Object.create(null);   // String(tabId) -> srcTabId

  function persist() {
    try {
      if (!storage) return;
      const payload = {};
      payload[KEY] = map;
      storage.set(payload, function () { if (runtime) void runtime.lastError; });
    } catch (e) {}
  }

  /** 记一条「新标签页 ← 来源标签页」。非数字 id / 自指一律忽略。 */
  function remember(newTabId, srcTabId) {
    if (!shouldRemember(newTabId, srcTabId)) return;
    try {
      map[String(newTabId)] = srcTabId;
      // 只留最近 20 条：正常点一次就消费一条，这里只是防长期不清导致无限增长
      overflowKeys(Object.keys(map)).forEach(function (k) { delete map[k]; });
      persist();
    } catch (e) {}
  }

  /** 消费掉一条（来源已经激活 / 已不存在时都要清，避免下次误用）。 */
  function forget(tabId) {
    try {
      if (map[String(tabId)] === undefined) return;
      delete map[String(tabId)];
      persist();
    } catch (e) {}
  }

  /**
   * 读对照表。回调收到的是**当前内存对象**（不是副本）—— 与旧实现一致：
   *   旧 sfReadReturnTabs 也是把 sfReturnTabs 直接交给回调，读盘成功后才替换。
   *   调用方（close-return）只读不写，所以不依赖这一点，但保持原语义以免引入新差异。
   */
  function read(cb) {
    const useMemory = function () { try { cb(map); } catch (e) {} };
    try {
      if (storage) {
        const q = {};
        q[KEY] = {};
        storage.get(q, function (r) {
          if (runtime) void runtime.lastError;
          const m = r && r[KEY];
          if (m && typeof m === 'object') map = m;
          useMemory();
        });
        return;
      }
    } catch (e) {}
    useMemory();
  }

  /** 对外快照（副本）。测试与诊断用；写入仍只能走 remember / forget。 */
  function snapshot() {
    return Object.assign(Object.create(null), map);
  }

  return { remember: remember, forget: forget, read: read, snapshot: snapshot };
}
