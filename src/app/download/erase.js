/**
 * 取消 + 擦除一条下载（原 background.js 的 _cancelAndErase）
 *
 * 两个坑（都是踩过的）：
 *   ① downloads.erase 的签名是 erase(DownloadQuery) —— 直接传数字 id 会同步抛
 *      「No matching signature」TypeError（老写法一直在静默失败，所以下载栏总留「已中断」残影）。
 *      必须传 { id: n }。
 *   ② 条目还在取消中时 erase 会报 Invalid download state，故延迟 + 失败重试（最多 5 次、间隔 350ms）。
 *
 * 端口注入（downloads / runtime / setTimeout），零 import。
 */

/**
 * @param {{ downloads: { cancel: Function, erase: Function },
 *           runtime: { lastError: any },
 *           setTimeout: Function }} p
 */
export function createEraser(p) {
  const downloads = p.downloads;
  const runtime = p.runtime;
  const setTimeout = p.setTimeout;

  function cancelAndErase(id) {
    try { downloads.cancel(id); } catch (e) {}
    let tries = 0;
    const wipe = function () {
      tries++;
      try {
        downloads.erase({ id: id }, function () {
          const err = runtime.lastError;
          if (err && tries < 5) setTimeout(wipe, 350);
        });
      } catch (e) {}
    };
    setTimeout(wipe, 300);
  }

  return { cancelAndErase: cancelAndErase };
}
