/*
 * src/app/tabstate/store.js —— 会话状态的唯一读写出口（storage.session）
 *
 * 旧实现有两条并行的通路：
 *   ① loadState() / saveState()           —— 每次读改写都碰 storage
 *   ② releasedHostsCache + refresh…()     —— 「完全放行」的同步内存镜像，供 onCreated 同步判定
 * 两条通路的同步点散在三处（顶层初始化 / session.onChanged / sf-release 手动塞），
 * 漏一处就会出现「刚放行、这一单下载还是被拦」或反之。
 *
 * 现在镜像归本工厂所有：noteReleased 是唯一写入口，refresh 是唯一回读入口。
 * 注意 save() **不**刷新镜像 —— 与旧实现一致（旧 saveState 只写盘，
 * 只有 sf-release 那一条路径手动同步镜像）。想同步的地方显式调 noteReleased。
 *
 * 端口注入：storage（storage.session）/ normalizeState —— 本文件零 import。
 */

/**
 * @param {{ storage: { get: Function, set: Function },
 *           normalizeState: (raw: any) => { dangerTabs: object, releasedHosts: object } }} p
 */
export function createTabStateStore(p) {
  const storage = p.storage;
  const normalizeState = p.normalizeState;
  const DEFAULTS = { dangerTabs: {}, releasedHosts: {} };

  let released = null;   // 内存镜像：host -> true。null = 还没回读过

  /** 每次都真读 storage（旧 loadState 语义：拿到的是当前落盘状态，不是缓存） */
  function load() {
    return new Promise(function (resolve) {
      try {
        storage.get(DEFAULTS, function (s) { resolve(normalizeState(s)); });
      } catch (e) { resolve(normalizeState(null)); }
    });
  }

  /** 只写盘，不动内存镜像（与旧 saveState 逐字同义） */
  function save(state) {
    const s = normalizeState(state);
    try { storage.set({ dangerTabs: s.dangerTabs, releasedHosts: s.releasedHosts }); } catch (e) {}
  }

  /** 把一个主机记进「已完全放行」的同步镜像（不落盘 —— 与旧 sf-release 的第二段一致） */
  function noteReleased(host) {
    const h = String(host || '').toLowerCase();
    if (!h) return;
    if (!released) released = {};
    released[h] = true;
  }

  /** 该主机是否已放行（同步，供下载路径高频调用） */
  function releasedHost(host) {
    if (!released) return false;
    const h = String(host || '').toLowerCase();
    return !!(h && released[h]);
  }

  /**
   * 重新读盘并刷新镜像（旧 refreshReleasedCache）。
   * ⚠️ 必须拷贝：chrome.storage 的回调参数确实是副本，但这一层不该依赖宿主「一定给副本」——
   *   一旦某个桩 / 适配器把存储里的对象原样返回，镜像就会和存储共享同一个引用，
   *   于是 noteReleased 会「顺手」改掉存储对象（全量回归里就抓到过一次）。
   */
  function refresh() {
    return load().then(function (s) {
      released = Object.assign({}, s.releasedHosts || {});
      return s;
    });
  }

  return { load: load, save: save, noteReleased: noteReleased, releasedHost: releasedHost, refresh: refresh };
}
