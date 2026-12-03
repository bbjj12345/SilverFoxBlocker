/**
 * 下载黑名单的存储与查询（原 background.js 的 _dlBl / _dlBlLoad / _dlBlSave /
 *   _dlBlPrune / dlBlacklistHas / dlBlacklistDomains + 设置页那三处直接操作 _dlBl 的地方）
 *
 * 这是本域**唯一有状态**的模块。对外只给方法与数据，不给「判断」：
 *   upsert 返回「是不是新增」，要不要打日志、要不要记进 learned 列表由调用方决定。
 *   以前设置页的三条消息直接 `_dlBl[d] = ...` / `_dlBl = {}`，等于让三个调用方各改一半状态；
 *   现在它们走 remove / clear，状态只有这一个出口。
 *
 * 写入规则（哪个域名该记成什么键）在 domain 的 key.js；这里只管存取。
 * 端口注入（storage / now / isSharedStorageHost），零 import 兄弟模块 —— 淘汰判定由调用方注入。
 */

/**
 * @param {{ storage: { local: { get: Function, set: Function } },
 *           now: () => number,
 *           key?: string,
 *           isSharedStorageHost: (host: string) => boolean,
 *           pruneBlacklist: (map: object, now: number, isShared: Function) => boolean }} p
 */
export function createDlBlacklist(p) {
  const storage = p.storage;
  const now = p.now || function () { return Date.now(); };
  const KEY = p.key || 'dlBlacklist';
  const isShared = p.isSharedStorageHost;
  const pruneBlacklist = p.pruneBlacklist;

  let map = null;          // { domain: { first, last, hits, sample, from, via } }
  let loading = null;

  function save() {
    try { storage.local.set({ [KEY]: map || {} }); } catch (e) {}
  }

  /** 过期清理 + 超量淘汰。返回是否发生了改动（改动即落盘） */
  function prune() {
    if (!map) return false;
    const changed = pruneBlacklist(map, now(), isShared);
    if (changed) save();
    return changed;
  }

  function load() {
    if (map) return Promise.resolve(map);
    if (loading) return loading;
    loading = new Promise(function (resolve) {
      try {
        storage.local.get({ [KEY]: {} }, function (r) {
          map = (r && r[KEY]) || {};
          prune();
          resolve(map);
        });
      } catch (e) { map = {}; resolve(map); }
    });
    return loading;
  }

  /**
   * 记一条。key 由调用方按 domain/key.js 算好。
   * @param {string} key
   * @param {{ sample?: string, from?: string, via?: string }} meta
   * @param {{ updateFrom?: boolean }} [opts]  updateFrom: 已存在时是否用新的 from 覆盖
   * @returns {boolean} true = 新增，false = 已有条目计数 +1
   */
  function upsert(key, meta, opts) {
    if (!map || !key) return false;
    const o = opts || {};
    const t = now();
    const cur = map[key];
    if (cur) {
      cur.last = t;
      cur.hits = (cur.hits || 1) + 1;
      // 两条学习路径在这里有真实差异（不是遗漏）：
      //   · 被拦下载（add）：来源页可能换，所以顺手更新 from，留最新落地页；
      //   · 页面嗅探（sniff）：来源页就是当前页，逐条覆盖没有意义，反而会来回抖动。
      if (o.updateFrom && meta && meta.from && cur.from !== meta.from) cur.from = meta.from;
      return false;
    }
    map[key] = {
      first: t, last: t, hits: 1,
      sample: (meta && meta.sample) ? String(meta.sample).slice(0, 80) : '',
      from: (meta && meta.from) ? String(meta.from).slice(0, 120) : '',
      via: (meta && meta.via) ? String(meta.via).slice(0, 16) : ''
    };
    return true;
  }

  /** 命中查询（按注册域名匹配，含全部子域名）。未加载完成时保守返回 false（不误拦） */
  function has(host, keyFor, regDomain) {
    if (!map) return false;
    const h = (host || '').toLowerCase();
    if (!h) return false;
    // 先按「记账键」精确匹配（普通域名 = 注册域；共享存储 = 桶级主机名）
    const key = keyFor(h);
    if (key && map[key]) return true;
    // 兼容旧条目：仍允许用注册域命中，但共享平台的过宽键已在 prune 里剔除
    const dom = regDomain(h);
    if (dom && map[dom]) return true;
    // 共享存储：桶级条目也要覆盖它的子域（bucket.region.volces.com 命中 → x.bucket.region.volces.com）
    if (isShared(h)) {
      let rest = h;
      while (rest.indexOf('.') > 0 && rest.split('.').length >= 3) {
        rest = rest.slice(rest.indexOf('.') + 1);
        if (map[rest]) return true;
      }
    }
    return false;
  }

  function domains() {
    return load().then(function () { return Object.keys(map || {}); });
  }

  /** 设置页「存储」面板用：把内部条目摊平成数据（不交出 map 本身），按最近命中降序 */
  function entries() {
    return load().then(function () {
      return Object.keys(map || {}).map(function (d) {
        return Object.assign({ domain: d }, map[d]);
      }).sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
    });
  }

  function remove(domain) {
    return load().then(function () {
      if (domain && map[domain]) { delete map[domain]; save(); }
      return Object.keys(map || {});
    });
  }

  function clear() {
    return load().then(function () {
      map = {};
      save();
      return [];
    });
  }

  return {
    load: load, save: save, prune: prune,
    upsert: upsert, has: has,
    domains: domains, entries: entries, remove: remove, clear: clear
  };
}
