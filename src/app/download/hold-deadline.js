/*
 * src/app/download/hold-deadline.js —— 「暂停待确认」的到期记录（2026-12-14）
 *
 * 只回答一件事：**哪一条被暂停的下载，什么时候必须有个结论**。
 * 不取消、不发消息、不计数 —— 到期之后做什么，由编排层决定（见 app/download/expire.js）。
 *
 * 为什么必须落 storage.session：MV3 的 service worker 随时会被回收；页面上的 30 秒
 *   计时器在标签页关闭 / 刷新后就不存在了。到期记录要是只放内存，「超时自动取消」就会
 *   变成「页面还在才取消、页面没了就永远暂停」，比不做更糟。
 *
 * 为什么还要一个 alarm：记录本身不会叫醒谁。alarm 是唯一能唤醒已休眠 SW 的宿主能力
 *   （最短粒度约 30 秒，这里正好够用）。分工是：
 *     · 页面自己的 30 秒计时器 → 发消息，保证「准时」；
 *     · alarm → 兜底，保证「页面关了 / 消息没送到」也会执行。
 *
 * 端口注入（session / alarms），零 import：
 *   session   storage.session（可为 null —— 那就退化成只有当前 SW 生命周期内有效）
 *   alarms    扩展的 alarms 端口（可为 null —— 那就只能靠页面那条消息）
 *   alarmName 由编排层传（名字的统一真源仍在 background.js 的 ALARM_NAMES）
 *
 * 删掉本文件：confirm 里少一次 arm，超时取消退化成「只收提示条」的老行为；
 *   判定、暂停/继续、擦除一行都不用改。
 */

/**
 * @param {{ session?: object, alarms?: object, now?: Function,
 *           alarmName?: string, key?: string, max?: number }} p
 */
export function createHoldDeadlines(p) {
  const session = (p && p.session) || null;
  const alarms = (p && p.alarms) || null;
  const now = (p && p.now) || function () { return Date.now(); };
  const ALARM = (p && p.alarmName) || 'sfDlHoldExpire';
  const K = (p && p.key) || 'sfDlHolds';
  const MAX = (p && p.max) || 24;

  /* id -> { id, tabId, host, filename, url, siteKey, at }
     键用下载 id：同一条下载只会有一份期限，重复 arm 等价于刷新 deadline。 */
  const mem = Object.create(null);

  function list() {
    return Object.keys(mem).map(function (k) { return mem[k]; });
  }

  function count() { return Object.keys(mem).length; }

  /** 立即落盘。调用频率极低（每次「暂停后询问」一次），不做防抖。 */
  function flush() {
    if (!session || !session.set) return;
    try {
      const out = {};
      out[K] = mem;
      session.set(out);
    } catch (e) {}
  }

  /** 排下一次「兜底闹钟」：只在最早的那条到期后 1 秒响一次；表空就清掉。 */
  function syncAlarm() {
    if (!alarms) return;
    try {
      const all = list();
      if (!all.length) {
        if (alarms.clear) alarms.clear(ALARM, function () {});
        return;
      }
      let earliest = all[0].at;
      for (let i = 1; i < all.length; i++) if (all[i].at < earliest) earliest = all[i].at;
      if (!alarms.create) return;
      // when 落在过去时 Chrome 会尽快触发 —— 这正是「补偿」想要的效果
      alarms.create(ALARM, { when: Math.max(now() + 1000, earliest + 1000) });
    } catch (e) {}
  }

  /**
   * 记一条期限。rec 至少要有 id；ms 不给时按 30 秒。
   * 返回实际记录的到期时刻（便于编排层打日志）。
   */
  function arm(rec, ms) {
    if (!rec || rec.id == null) return 0;
    const at = now() + (typeof ms === 'number' && ms > 0 ? ms : 30000);
    mem[rec.id] = {
      id: rec.id,
      tabId: (rec.tabId == null ? null : rec.tabId),
      host: rec.host || '',
      filename: rec.filename || '',
      url: rec.url || '',
      siteKey: rec.siteKey || '',
      at: at
    };
    // 溢出保护：只保留最近 MAX 条（异常页面连开下载时不至于把 session 撑爆）
    const keys = Object.keys(mem);
    if (keys.length > MAX) {
      keys.sort(function (a, b) { return mem[a].at - mem[b].at; });
      while (keys.length > MAX) delete mem[keys.shift()];
    }
    flush();
    syncAlarm();
    return at;
  }

  /** 这条下载已经有结论（用户点了继续 / 保持拦截 / 已经处理过）→ 撤掉期限 */
  function disarm(id) {
    if (id == null || !mem[id]) return false;
    delete mem[id];
    flush();
    syncAlarm();
    return true;
  }

  /** 纯查询：到期时刻 <= t 的记录（按到期先后排序）。t 缺省为现在。 */
  function due(t) {
    const ts = (typeof t === 'number') ? t : now();
    return list().filter(function (r) { return r.at <= ts; })
      .sort(function (a, b) { return a.at - b.at; });
  }

  /** 处理完（无论取消成功与否）就把记录删掉，避免下一轮再来一次 */
  function prune(ids) {
    if (!ids || !ids.length) return;
    let changed = false;
    for (let i = 0; i < ids.length; i++) {
      if (mem[ids[i]]) { delete mem[ids[i]]; changed = true; }
    }
    if (!changed) return;
    flush();
    syncAlarm();
  }

  function clear() {
    Object.keys(mem).forEach(function (k) { delete mem[k]; });
    flush();
    syncAlarm();
  }

  /**
   * 从 storage.session 恢复；永不 reject（它在 SW 启动路径上）。
   * 内存里有同 id 的记录时以内存为准（本轮刚 arm 的更新）。
   */
  function hydrate() {
    return new Promise(function (res) {
      try {
        if (!session || !session.get) return res();
        const defs = {};
        defs[K] = {};
        session.get(defs, function (r) {
          try {
            const saved = (r && r[K]) || {};
            Object.keys(saved).forEach(function (k) {
              if (!mem[k] && saved[k] && typeof saved[k].at === 'number') mem[k] = saved[k];
            });
            syncAlarm();
          } catch (e) {}
          res();
        });
      } catch (e) { res(); }
    });
  }

  return {
    KEYS: { holds: K },
    arm: arm,
    disarm: disarm,
    due: due,
    prune: prune,
    clear: clear,
    list: list,
    count: count,
    hydrate: hydrate,
    syncAlarm: syncAlarm
  };
}
