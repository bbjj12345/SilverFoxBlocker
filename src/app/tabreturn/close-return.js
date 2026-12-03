/*
 * src/app/tabreturn/close-return.js —— 「关掉说明页并把焦点交回来源页」的编排（5.13）
 *
 * 来源：background.js 原 2878-2916（sfCloseTabAndReturn）。四个出口对应四种现实：
 *
 *   no-tab        调用方没给标签 id            → 什么都不做
 *   no-origin     没有对照记录（手动粘贴打开）  → 关自己，交回浏览器默认行为
 *   origin-gone   来源页已经被关掉              → 关自己
 *   正常          来源页在                      → 先激活它（跨窗口连窗口提到前台），再关自己
 *
 * 「先回话再关自己」的顺序是必须的：来源页已经在前面了，关掉本页不会再把焦点带走；
 *   反过来先关自己会让「激活来源页」落在一个已经不存在的窗口上。
 *
 * 端口注入（全部语义化，不出现 PF / chrome）：
 *   store.read(cb) / store.forget(tabId)
 *   tabs.get(id, cb(err, tab)) / tabs.activate(id, cb(err)) / tabs.remove(id, cb(err))
 *   windows.focus(windowId, cb(err)) —— 可为 null（无 windows 权限时退化为只激活标签）
 */
import { sourceOf } from '../../domain/tabreturn/index.js';

/**
 * @param {{ store: any, tabs: any, windows?: any }} p
 */
export function createCloseReturn(p) {
  const store = p.store;
  const tabs = p.tabs;
  const windows = p.windows || null;

  /** @param {number} curTabId @param {(res: any) => void} cb */
  function run(curTabId, cb) {
    const respond = function (res) { try { cb(res); } catch (e) {} };
    const closeSelf = function () {
      try { tabs.remove(curTabId, function () {}); } catch (e) {}
    };

    if (typeof curTabId !== 'number') {
      respond({ ok: false, returned: false, reason: 'no-tab' });
      return;
    }

    store.read(function (map) {
      const src = sourceOf(map, curTabId);
      if (src === null) {
        store.forget(curTabId);
        respond({ ok: true, returned: false, reason: 'no-origin' });
        closeSelf();
        return;
      }

      tabs.get(src, function (err, t) {
        if (err || !t) {
          store.forget(curTabId);
          respond({ ok: true, returned: false, reason: 'origin-gone' });
          closeSelf();
          return;
        }
        tabs.activate(src, function () {
          try {
            if (windows && typeof t.windowId === 'number') windows.focus(t.windowId, function () {});
          } catch (e) {}
          store.forget(curTabId);
          respond({ ok: true, returned: true });
          closeSelf();
        });
      });
    });
  }

  return { run: run };
}
