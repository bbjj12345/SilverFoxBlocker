/*
 * src/app/background/router.js —— 单一 onMessage 路由表（第 5 步 5.2）
 *
 * 合并前：background.js 挂了三个 runtime.onMessage 监听器（其中一个已注释掉），
 *   每个监听器各自 if/else 认一批 type。Chrome 的语义是「任一监听器 return true
 *   就保持 sendResponse 通道」，于是「谁该 return true」散落在三处，
 *   加一条消息要记得改多处 —— 这正是「改 A 必须记得改 B」。
 *
 * 合并后：只有一个监听器，所有 type 走同一张表；handler 的返回值决定通道是否保留，
 *   async 口径写在 msg-schema.js 里并由 test-msg-schema.js 核对。
 *
 * 本模块零业务、零宿主 API：PF.runtime.addListener 由编排层调用 dispatch。
 */
import { BY_TYPE } from './msg-schema.js';

/**
 * @param {{ onUnknown?: (type: string) => void }} [opts]
 */
export function createMessageRouter(opts) {
  const o = opts || {};
  const routes = new Map();   // type -> [handler]

  /** 登记一批 type 到同一个 handler。未登记在 Schema 里的 type 直接拒绝。 */
  function register(types, handler) {
    if (typeof handler !== 'function') throw new Error('message handler must be a function');
    const list = Array.isArray(types) ? types : [types];
    list.forEach(function (t) {
      if (!BY_TYPE[t]) throw new Error('message type not in schema: ' + t);
      if (!routes.has(t)) routes.set(t, []);
      routes.get(t).push(handler);
    });
  }

  /**
   * 供 addListener 直接使用。返回 true 表示 sendResponse 通道要保持打开。
   * 多个 handler 命中同一 type 时全部执行（原多监听器语义），任一返回 true 即 true。
   */
  function dispatch(msg, sender, sendResponse) {
    if (!msg || !msg.type) return false;
    const list = routes.get(msg.type);
    if (!list || !list.length) {
      if (typeof o.onUnknown === 'function') o.onUnknown(String(msg.type));
      return false;
    }
    let keepOpen = false;
    for (let i = 0; i < list.length; i++) {
      try {
        if (list[i](msg, sender, sendResponse) === true) keepOpen = true;
      } catch (e) {
        // 单个 handler 抛错不能让其余 handler 收不到消息（原多监听器也是彼此隔离的）
        try { console.error('[SilverFoxBlocker] message handler failed:', msg.type, e); } catch (_) {}
      }
    }
    return keepOpen;
  }

  function registeredTypes() { return Array.from(routes.keys()).sort(); }

  return { register: register, dispatch: dispatch, registeredTypes: registeredTypes };
}

/**
 * 广播去抖（5.1 的第二半）：一次同步会连写三四个 storage 键，onChanged 可能回调多次，
 * 合并成一条广播，避免同一页面上叠出多条一模一样的横幅。
 *
 * 只做「时间窗合并」，不碰发送方式：send 由编排层注入（PF.runtime.sendMessage / tabs.sendMessage）。
 */
export function createDebouncedBroadcast(send, waitMs, timer) {
  const t = timer || { id: null };
  let pending = null;
  const delay = Number(waitMs) > 0 ? Number(waitMs) : 300;
  return function (msg) {
    pending = msg;
    if (t.id) clearTimeout(t.id);
    t.id = setTimeout(function () {
      t.id = null;
      const m = pending;
      pending = null;
      if (m) { try { send(m); } catch (e) {} }
    }, delay);
  };
}
