/**
 * src/app/download/save-probe.js —— 「非高危下载为什么被拦」的本地诊断记录（2026-12-15）
 *
 * 只做一件事：把一次非高危下载的**字段快照 + 判决结果**记进 storage.local 的
 *   `sfDlSaveProbe`（最多 20 条，同 URL 60 秒内只记一次），供排查
 *   「右键另存为图片却被拦」这类问题时，确认 `tabId / initiator / referrer / filename /
 *   mime / gesture / assetSave` 的真实取值 —— 而不是靠猜。
 *
 * 为什么单开一个模块而不塞进 block / stat：
 *   · block 是「动手」，它不该关心「为什么这么判」；stat 只该加一，不该存明细；
 *   · 诊断是纯旁路：删掉本模块，拦截链一行不用改（只是少一份记录）；
 *   · 端口注入（storage / now / log），零 import，与同层兄弟模块互不认识。
 *
 * 写入节奏：调用方只在**非高危**下载上调用（高危走的是另一套确认链，字段没有诊断价值）；
 *   模块自己再按 URL 做 60 秒节流，避免下载站连点十几张图把存储刷满。
 */

const KEY = 'sfDlSaveProbe';
const MAX = 20;
const THROTTLE_MS = 60000;

/**
 * @param {{
 *   storage: { local: { get: Function, set: Function } },
 *   now?: () => number,
 *   log?: Function
 * }} p
 */
export function createSaveProbe(p) {
  const storage = p.storage;
  const now = typeof p.now === 'function' ? p.now : function () { return Date.now(); };
  const log = typeof p.log === 'function' ? p.log : function () {};

  // url → 上次记录时刻（只用于节流，不落盘；SW 重启后清空，最多多记一条）
  const lastAt = new Map();

  function note(rec) {
    try {
      if (!rec || !rec.url) return;
      if (rec.highRisk) return;              // 诊断只管非高危：高危有自己的确认链与记录
      const t = now();
      const url = String(rec.url);
      const prev = lastAt.get(url);
      if (prev && (t - prev) < THROTTLE_MS) return;
      lastAt.set(url, t);
      if (lastAt.size > 200) lastAt.clear();

      storage.local.get({ [KEY]: [] }, function (r) {
        try {
          const arr = (r && Array.isArray(r[KEY])) ? r[KEY] : [];
          arr.unshift(Object.assign({ at: t }, rec));
          storage.local.set({ [KEY]: arr.slice(0, MAX) });
        } catch (e) {}
      });
    } catch (e) {
      log('[dl-probe] 记录失败：' + (e && e.message ? e.message : e));
    }
  }

  return { note, KEY: KEY };
}
