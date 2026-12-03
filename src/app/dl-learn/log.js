/**
 * 学习判定日志（原 background.js 的 _dlLearnLog）
 *
 * 同时打 console 和 storage.local：选项页「存储」面板里能直接查最近 40 条判定，
 *   用来回答「为什么这条没学到」—— 以前没有这个面板时只能靠猜。
 *
 * 端口注入（storage / now / console），零 import。
 */

/**
 * @param {{ storage: { local: { get: Function, set: Function } },
 *           now: () => number,
 *           log: Function }} p
 */
export function createLearnLog(p) {
  const storage = p.storage;
  const now = p.now || function () { return Date.now(); };
  const log = p.log || function () {};

  // 最近 40 条的内存镜像（只用于排序/裁剪，对外不暴露）
  const ring = [];

  function learnLog(kind, url, host, note) {
    try { log('[dl-learn] ' + kind + ' | ' + (host || '-') + ' | ' + (note || '') + ' | ' + String(url || '').slice(0, 200)); } catch (e) {}
    try {
      const rec = { t: now(), kind: kind, host: host || '', note: note || '', url: String(url || '').slice(0, 300) };
      ring.push(rec);
      if (ring.length > 40) ring.shift();
      storage.local.get({ sf_dl_learn_log: [] }, function (r) {
        const arr = Array.isArray(r.sf_dl_learn_log) ? r.sf_dl_learn_log : [];
        arr.push(rec);
        while (arr.length > 40) arr.shift();
        try { storage.local.set({ sf_dl_learn_log: arr }); } catch (e) {}
      });
    } catch (e) {}
  }

  return { learnLog: learnLog };
}
