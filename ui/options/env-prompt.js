/*
 * ui/options/env-prompt.js —— 首次安装后的「先检查一下环境」提示（2026-12-04）
 *
 * 背景：Chromium 线的装法有「商店版」与「开发人员模式」两种，二者的更新方式完全不同
 *   （商店版由浏览器自己推，开发人员模式要自己去 GitHub / 蓝奏云拿新包）。新用户往往不知道
 *   自己属于哪种，于是「检查更新」查到新版本却装不上。首次安装时问一句、并把人送到
 *   「关于 → 版本」那一行，是这个提示存在的唯一理由。
 *
 * 触发条件只有一个：storage.local.sfEnvPromptPending === true。
 *   · 由后台 onInstalled 在 reason === 'install' 时写入（升级不会写）→ 老用户不会被打扰；
 *   · 用户点「确定」或「取消」都清掉这个键，所以一辈子只出现一次。
 *
 * 为什么单独成模块而不是塞进 about/updater.js：
 *   它要在**设置页一打开**就弹，与当前停在哪个分区无关；而 updater 是「关于」分区的模块，
 *   两者生命周期不同。这里只认三个端口（读/清 pending、跳到版本行），不 import 任何兄弟模块。
 */

export function createEnvPrompt(port) {
  const $ = port.$;
  const readPending = port.readPending;
  const clearPending = port.clearPending;
  const openAboutEnv = port.openAboutEnv;

  let bound = false;
  let shown = false;

  function overlay() { return $('envPromptModal'); }

  function show() {
    const ov = overlay();
    if (!ov) return;
    shown = true;
    ov.classList.add('show');
    /* 焦点默认落在「取消」：与「发现新版本」弹窗把焦点放「稍后」同一个理由 ——
       误按回车的代价要小。用户真要去看，手移过去点一下「确定」。 */
    setTimeout(function () {
      const no = $('envPromptCancel');
      if (no && typeof no.focus === 'function') { try { no.focus(); } catch (e) {} }
    }, 30);
  }

  function hide() {
    const ov = overlay();
    if (ov) ov.classList.remove('show');
  }

  /* 确定 / 取消 / Esc 都走这里：清 pending 只写一次，避免两处各写一遍。
     go=true 时才跳转 —— 取消就是关掉，不做任何页面动作。 */
  function dismiss(go) {
    try { clearPending(); } catch (e) {}
    hide();
    if (!go) return;
    try { openAboutEnv(); } catch (e) {}
  }

  function bind() {
    if (bound) return;
    bound = true;
    const ok = $('envPromptOk');
    const no = $('envPromptCancel');
    if (ok) ok.addEventListener('click', function () { dismiss(true); });
    if (no) no.addEventListener('click', function () { dismiss(false); });
    /* Esc = 取消。只在弹窗可见时响应，避免和别的弹窗抢 Esc
       （更新弹窗自己也监听 Esc，两边都只看自己的 .show）。 */
    document.addEventListener('keydown', function (e) {
      if (!shown) return;
      const ov = overlay();
      if (!ov || !ov.classList.contains('show')) return;
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); dismiss(false); }
    });
  }

  function init() {
    if (!overlay()) return;       // 页面里没有这块 UI：安静跳过（不抛错，其余功能不受影响）
    bind();
    try {
      readPending(function (pending) {
        if (pending === true) show();
      });
    } catch (e) {}
  }

  return { init: init, show: show, hide: hide, dismiss: dismiss };
}
