/*
 * src/entries/ui.js —— 页面内 UI 渲染层的装配入口
 *
 * 产物 content/ui.js 挂 window.SF_UI，供 content.js 取 HTML 字符串 / 通知文案。
 *
 * 为什么是「字符串」而不是「建好的节点」：
 *   content.js 原本就是 innerHTML = '...'，保持字符串形态才能做到逐字节等价迁移；
 *   节点创建、挂载位置、事件绑定都还在 content.js —— 那里才知道「画到哪个根上」。
 *
 * notifyText 为什么也在这里：
 *   系统通知的文案必须由页面侧生成（后台读不到页面语言），
 *   但它不属于任何一个 DOM 组件，所以放在装配层做「两次查表」的适配，不塞进组件里。
 *
 * 兼容壳（window.SF_UI）由 build footer 暴露，本文件不写全局（R-7）。
 */
import { renderWarningHtml, renderContinueHtml } from '../ui/components/overlay-warning/index.js';
import { renderBannerHtml, renderReleaseConfirmHtml } from '../ui/components/banner/index.js';
import { downloadBlockedHtml, extDownloadHtml } from '../ui/components/overlay-download/index.js';
import { intelBannerHtml, simpleBannerHtml, detailToggleLabel, bannerText } from '../ui/components/intel-banner/index.js';
import { warnHintHtml, analyzingHintParts } from '../ui/components/hint-bar/index.js';
import { narrate } from '../i18n/narrate.js';
import { M } from '../i18n/message.js';
import { UI_TEXT } from '../i18n/catalog/ui.js';

const R = (code, params) => narrate(M(code, params), undefined, UI_TEXT);

export const API = {
  warningHtml: renderWarningHtml,
  continueHtml: renderContinueHtml,
  bannerHtml: renderBannerHtml,
  releaseConfirmHtml: renderReleaseConfirmHtml,
  downloadBlockedHtml,
  extDownloadHtml,
  intelBannerHtml,
  intelBannerText: bannerText,
  simpleBannerHtml,
  detailToggleLabel,
  warnHintHtml,
  analyzingHintParts,
  // 后台只负责原样创建通知，文案在这里按当前语言生成
  notifyText(host) {
    return {
      title: R('UI_NOTIFY_TITLE'),
      message: R('UI_NOTIFY_MSG', { host: String(host || '') })
    };
  }
};
