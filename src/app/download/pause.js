/**
 * 暂停 / 继续一条下载（原 background.js 的 _pauseDownload / _resumeDownload）
 *
 * 为什么是「暂停」而不是「取消 + 重下」（2026-11-26 改的，理由保留在这里）：
 *   ① 重发的是「扩展发起的下载」，没有 mousedown→mouseup→click 这一串页面事件。
 *      IDM 的内容脚本挂在 window 捕获阶段，只把这串事件上报给原生进程；它的
 *      downloads.onCreated 兜底又被「开关 + 2~4 小时节流」双重限制 ⇒ IDM 两头都收不到信号。
 *   ② 重发丢掉原请求的 Referer / Cookie，需要站内鉴权的直链直接 403。
 *   ③ 先 cancel + erase 之后，IDM 若已 pause 住同一条，接管会静默失败（它手里的记录指向已消失的条目）。
 *
 * 暂停失败时的判定（顺序不能换）：已中断/不存在 = 被别人接管；已完成 = 来不及；
 *   已暂停 = 目标达成（不管谁按的）；仍在跑却停不住 → 才兜底取消。
 *
 * 端口注入（downloads / runtime / cancelAndErase），零 import。
 *   cancelAndErase 作为端口注入而不是 import —— 删掉 erase.js，这里只是兜底失效，
 *   代码一行不用改（这就是 MoFI 的判据）。
 */

/**
 * @param {{ downloads: { search: Function, pause: Function, resume: Function },
 *           runtime: { lastError: any },
 *           cancelAndErase: (id: any) => void }} p
 */
export function createPauser(p) {
  const downloads = p.downloads;
  const runtime = p.runtime;
  const cancelAndErase = p.cancelAndErase;

  /** 暂停；cb(ok, item)。ok 表示「这条下载现在确实处在暂停态」 */
  function pause(id, cb) {
    cb = cb || function () {};
    if (id == null) { cb(false, null); return; }
    let done = false;
    const finish = function (ok, it) { if (!done) { done = true; cb(ok, it || null); } };
    const check = function () {
      try {
        downloads.search({ id: id }, function (items) {
          const it = items && items[0];
          if (!it) { finish(false, null); return; }                     // 条目已被下载器 erase
          if (it.state !== 'in_progress') { finish(false, it); return; } // 已完成 / 已中断
          if (it.paused) { finish(true, it); return; }                   // 已经有别人暂停 → 也算按住
          cancelAndErase(id);                                            // 仍在下载却停不住 → 兜底取消
          finish(false, it);
        });
      } catch (e) { finish(false, null); }
    };
    try {
      downloads.pause(id, function () {
        if (runtime.lastError) { check(); return; }
        finish(true, null);
      });
    } catch (e) { check(); }
  }

  /** 继续；cb(ok, item)。ok=true 表示「现在它已经在跑」或「本来就是跑着的」 */
  function resume(id, cb) {
    cb = cb || function () {};
    if (id == null) { cb(false, null); return; }
    try {
      downloads.search({ id: id }, function (items) {
        const it = items && items[0];
        if (!it || it.state !== 'in_progress') { cb(false, it || null); return; }
        if (!it.paused) { cb(true, it); return; }
        try {
          downloads.resume(id, function () {
            const err = runtime.lastError;
            cb(!err, it);
          });
        } catch (e) { cb(false, it); }
      });
    } catch (e) { cb(false, null); }
  }

  return { pause: pause, resume: resume };
}
