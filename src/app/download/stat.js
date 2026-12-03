/**
 * 「拦截下载」计数（原 background.js 的 _bumpBlockStatOnce）
 *
 * 三个拦截路径共用一个计数位。语义有意保守：只有**真的没让文件落地**才计数，
 *   「已被下载器接管」那种不算（见 cancel.js 的 _notifyBlocked）。
 *
 * 端口注入，零 import。
 */

/**
 * @param {{ storage: { local: { get: Function, set: Function } } }} p
 */
export function createBlockStat(p) {
  const storage = p.storage;

  function bumpOnce() {
    try {
      storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function (r) {
        const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
        stats.blocks = (stats.blocks || 0) + 1;
        storage.local.set({ stats });
      });
    } catch (e) {}
  }

  return { bumpOnce };
}
