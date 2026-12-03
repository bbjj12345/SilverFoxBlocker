/*
 * src/app/content/notices/index.js —— 页面轻提示三件套的唯一出口（R-11）
 *
 * 三个都是「浮在页面上、说到点就自己收」的小表面，共用一套宿主端口：
 *   createToast       右下角一次性提示（1.5s 去抖 / 2.6s 收起 / 复用同一节点）
 *   createAllowNote   「已按你的点击放行」提示条（10s + 倒计时 + 知道了）
 *   createExeConfirm  高危文件「先暂停，再问一次」确认条（30s 自动收起）
 *
 * 三者互不 import；唯一的一处联动在下面的工厂里：确认条要弹 toast —— 用**注入的函数**，
 * 不是 import。所以删掉 toast，确认条只是少一句提示，其余一行不用改。
 */

import { createToast } from './toast.js';
import { createAllowNote } from './allow-note.js';
import { createExeConfirm } from './exe-confirm.js';

export function createNotices(env) {
  const shared = {
    doc: env.doc,
    native: env.native,
    t: env.t,
    fontMode: env.fontMode,
    setTimeout: env.setTimeout,
    clearTimeout: env.clearTimeout,
    setInterval: env.setInterval,
    clearInterval: env.clearInterval,
    now: env.now
  };

  const toast = createToast(Object.assign({ translate: env.translate }, shared));

  const allowNote = createAllowNote(shared);

  const exeConfirm = createExeConfirm(Object.assign({}, shared, {
    send: env.send,
    origin: env.origin,
    allowNextAction: env.allowNextAction,
    storageSync: env.storageSync,
    toast: function (msg) { return toast.show(msg); }
  }));

  /**
   * 按当前语言重画还在屏幕上的提示（5.32）。
   *
   * 只有这两条能重画，因为它们**有生命周期**（10 秒 / 30 秒）且带倒计时：
   *   · 放行轻提示  —— 「已按你的点击放行下载 … Closes in 7 s」
   *   · 高危文件确认条 —— 「已暂停一个可执行文件下载 …」
   * 重画时用剩余时间，用户看到的剩余秒数不变（不会因为切了语言就多等 30 秒）。
   *
   * toast 故意不参与：它 2.6 秒就消失，切语言时重画等于「把一条快没的提示重新点亮」，
   *   而且它的文案是运行时拼的整句、下一秒就过期，重画的收益远小于打扰。
   *   它自己的文案在下次弹出时按当时语言生成，不会残留旧语言。
   */
  function rerender() {
    let n = 0;
    try { if (allowNote.rerender()) n++; } catch (e) {}
    try { if (exeConfirm.rerender()) n++; } catch (e) {}
    return n;
  }

  return {
    toast: toast.show,
    hideToast: toast.hide,
    allowNote: allowNote.show,
    removeAllowNote: allowNote.remove,
    exeConfirm: exeConfirm.show,
    removeExeBar: exeConfirm.remove,
    // 切语言重画（编排层调用；两条各自决定「还在不在、还剩多久」）
    rerender: rerender,
    // 测试用：确认条里那段「页面侧重放」是双下载的源头，单独暴露出来验
    _replayDownload: exeConfirm.replayDownload
  };
}

export { createToast, createAllowNote, createExeConfirm };
