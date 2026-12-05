/*
 * src/ui/components/banner/render.js —— 顶部横幅的两个视图：已禁用提示 / 放行确认
 *
 * 与 overlay-warning 同构：入 viewModel，出 HTML 字符串，不碰 DOM、不绑事件。
 * 单独成一个组件的理由：
 *   横幅与浮层的**生命周期完全不同** —— 浮层是「一页一次、挡住全屏」，
 *   横幅是「常驻并可折叠、随禁用计数更新」。放进同一个组件，
 *   改横幅的折叠样式就要碰浮层文件，删横幅也会连带浮层的 import。
 *
 * 注意 #sf-bcount：updateBannerCount 会按 id 直接改这个节点的文本，
 *   改 id 必须同时改编排处；它是横幅与编排处之间的契约。
 */
import { narrate } from '../../../i18n/narrate.js';
import { M } from '../../../i18n/message.js';
import { UI_TEXT } from '../../../i18n/catalog/ui.js';

const R = (code, params) => narrate(M(code, params), undefined, UI_TEXT);

/** 横幅常态。vm: { count } */
export function renderBannerHtml(vm) {
  const n = (vm && vm.count) || 0;
  return '<div class="sf-btext">' + R('UI_BANNER_TEXT', { n }) + '</div>' +
    '<div class="sf-bbtns">' +
    '<button id="sf-release" data-sf-act="release" type="button">' + R('UI_BANNER_RELEASE') + '</button>' +
    '<button id="sf-bclose" data-sf-act="bclose" type="button">' + R('UI_BANNER_CLOSE') + '</button>' +
    '</div>';
}

/** 横幅切到「确认完全放行」。 */
export function renderReleaseConfirmHtml() {
  return '<div class="sf-btext">' + R('UI_RELEASE_CONFIRM_TEXT') + '</div>' +
    '<div class="sf-bbtns sf-confirm-row">' +
    '<button id="sf-release-confirm" data-sf-act="release-confirm" class="sf-btn-danger" type="button">' + R('UI_RELEASE_CONFIRM_OK') + '</button>' +
    '<button id="sf-release-cancel" data-sf-act="release-cancel" type="button">' + R('UI_RELEASE_CONFIRM_CANCEL') + '</button>' +
    '</div>';
}
