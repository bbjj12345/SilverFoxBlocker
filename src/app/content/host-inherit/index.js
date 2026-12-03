/*
 * src/app/content/host-inherit/index.js —— 域名级联动（祖/父/子/孙 递归连坐）
 *
 * 任一被拦截域名的子孙（子域/子页）一律连坐拦截；只有「最先被拦截的那一级」记入集合，
 * 其下级仅拦截不记录，避免同域反复刷屏。完整域名链示例：
 *   祖(com) / 父(wlygrowth.com) / 子(es.wlygrowth.com) / 孙(x.es.wlygrowth.com)
 *
 * 注意这块现在的职责已经收缩成「**只读**历史集合」：
 *   2026-11-03 起「判危即自动拉黑」被取消（会把 84 分的页面记进集合 → 二次访问被抬到 100 分 →
 *   误报无法复查），所以写入路径 `record()` 已无调用点、没有搬过来（原文仍在 content/main.js
 *   的注释里）。保留的是三条读/清路径：
 *     ensureLoaded()     载入集合（含一次性迁移与误伤名单清理）
 *     inheritedLevel(h)  这个 host 是否该因祖先被判过危/可疑而连坐
 *     clear(h)           用户把某域设为例外/白名单时，清掉它和它子域的历史残留
 *   少了 clear()，「例外放行」会被旧记录重新抬成 100 分 —— 例外就白设了。
 *
 * 端口（零 import）：
 *   storageLocal   storage.local 端口（get(keys, cb) / set(obj)）
 *   promise        Promise 构造器（默认用全局；注入是为了能在假环境里测）
 *
 * 删掉这个模块，判定链只是少了「子域连坐」这一条加分项，其它判定一行不用改。
 */

/** 一次性清理名单（2026-11-04）：历史上「评高分即自动拉黑」误写入连坐集合的域名，需从本地黑名单移除。 */
const PURGED_BLOCKED_HOSTS = ['malware-filter.gitlab.io'];

/** 集合上限：只留最近 500 条，防无限增长（storage.local 单键虽然够大，但没必要留全史） */
const MAX_HOSTS = 500;

export function createHostInherit(env) {
  const storageLocal = env.storageLocal;
  const PromiseCtor = env.promise || Promise;

  let blockedHosts = null;   // Map<host, 'danger'|'warn'>；null = 还没载入

  function normalize(host) {
    return String(host || '').toLowerCase().replace(/^www\./, '');
  }

  function isPurged(host) {
    const h = normalize(host);
    if (!h) return false;
    return PURGED_BLOCKED_HOSTS.some((p) => h === p || h.endsWith('.' + p));
  }

  /**
   * 当前 host 的所有层级后缀（自身 → 父 → 祖…直至顶层），用于递归连坐判定。
   * 不做「注册域」截断：连坐要沿着整条链看，截断会漏掉「父域被判危、孙域连坐」这一档。
   */
  function ancestorsOf(host) {
    const h = normalize(host);
    const out = [h];
    let idx = h.indexOf('.');
    while (idx !== -1) {
      out.push(h.slice(idx + 1));
      idx = h.indexOf('.', idx + 1);
    }
    return out;
  }

  function sevOf(level) { return level === 'danger' ? 2 : 1; }

  /**
   * 载入集合（幂等；已载入则直接 resolve 同一个 Map）。
   *
   * 里面有两段历史包袱，都不能省：
   *  ① 一次性迁移：旧版本「判危即自动记入」产生的集合不可信（用户从未主动拉黑），
   *     升级后清空一次（sfBlockedHostsCleared 标记）。
   *  ② 兼容两种存储格式：旧版纯 host 字符串数组（一律视为 danger）、新版 "host|level"。
   *     以及把误伤名单（含其子域）剔掉并持久化，避免下次再被连坐判 100 分。
   */
  function ensureLoaded() {
    if (blockedHosts) return PromiseCtor.resolve(blockedHosts);
    return new PromiseCtor(function (resolve) {
      try {
        storageLocal.get({ sfBlockedHosts: [], sfBlockedHostsCleared: false }, function (o) {
          if (!o || !o.sfBlockedHostsCleared) {
            try { storageLocal.set({ sfBlockedHosts: [], sfBlockedHostsCleared: true }); } catch (e) {}
            blockedHosts = new Map();
            resolve(blockedHosts);
            return;
          }
          const m = new Map();
          let purged = 0;
          (Array.isArray(o.sfBlockedHosts) ? o.sfBlockedHosts : []).forEach(function (s) {
            if (typeof s !== 'string') return;
            const i = s.lastIndexOf('|');
            const hostKey = (i === -1 ? s : s.slice(0, i)).toLowerCase();
            if (isPurged(hostKey)) { purged++; return; }
            if (i === -1) m.set(hostKey, 'danger');
            else m.set(hostKey, s.slice(i + 1) === 'warn' ? 'warn' : 'danger');
          });
          if (purged) {
            const arr = Array.from(m.entries()).map(([k, v]) => k + '|' + v);
            try { storageLocal.set({ sfBlockedHosts: arr }); } catch (e) {}
          }
          blockedHosts = m;
          resolve(blockedHosts);
        });
      } catch (e) { blockedHosts = new Map(); resolve(blockedHosts); }
    });
  }

  /**
   * 当前 host 是否因「自身/祖先域名此前已被判危/可疑」而需连坐（仍判相应等级但不记录）。
   * @returns {'danger'|'warn'|null}  null 表示无需连坐；危险优先于可疑。
   */
  function inheritedLevel(host) {
    if (!blockedHosts) return null;
    let best = null, bestSev = 0;
    const list = ancestorsOf(host);
    for (let i = 0; i < list.length; i++) {
      const lv = blockedHosts.get(list[i]);
      if (!lv) continue;
      const s = sevOf(lv);
      if (s > bestSev) { bestSev = s; best = lv; }
    }
    return best;
  }

  /** 清除某 host 及其全部子域在连坐集合中的残留记录（用户豁免域名时用） */
  function clear(host) {
    const h = normalize(host);
    if (!h || !blockedHosts || !blockedHosts.size) return;
    let changed = false;
    const keys = Array.from(blockedHosts.keys());
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      // 原实现是「先 normalize 再整体覆盖 host」，所以这里只比 h（不是原始入参）
      if (k === h || k.endsWith('.' + h)) { blockedHosts.delete(k); changed = true; }
    }
    if (changed) {
      const arr = Array.from(blockedHosts.entries()).map(([k, v]) => k + '|' + v);
      try { storageLocal.set({ sfBlockedHosts: arr }); } catch (e) {}
    }
  }

  return {
    ensureLoaded: ensureLoaded,
    inheritedLevel: inheritedLevel,
    clear: clear,
    // 只给测试用：差分要逐条比集合内容，而不是只看「有没有命中」
    _hosts: function () { return blockedHosts; },
    _ancestorsOf: ancestorsOf,
    MAX_HOSTS: MAX_HOSTS,
    PURGED: PURGED_BLOCKED_HOSTS.slice()
  };
}
