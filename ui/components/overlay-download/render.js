/*
 * src/ui/components/overlay-download/render.js —— 下载被拦的两个弹窗
 *
 * 两个视图同属一个功能「告诉用户这次下载被拦了，并给出选择」，区别只在来源：
 *   · 页面点击 / 浏览器下载路径 → downloadBlockedHtml（可带上「下载器接管」提示）
 *   · 下载器扩展绕过浏览器直接抓取 → extDownloadHtml（文案与按钮不同）
 * 它们共用同一个视觉语言与同一个「保持拦截 / 放行」二选一结构，
 * 所以放在一个目录、共用一个 index 导出，而不拆成两个组件。
 *
 * 职责边界：只产 HTML 字符串。点「仍要下载」之后那一整串动作
 *   （恢复入口 → 等后台回执 → 重放点击 → 双下载提示）全部在 content.js 编排处，
 *   因为那涉及放行窗口、消息回执竞态与 DOM 恢复，跟「画界面」无关。
 */
import { escapeHtml } from '../../../kernel/html.js';
import { narrate } from '../../../i18n/narrate.js';
import { M } from '../../../i18n/message.js';
import { UI_TEXT } from '../../../i18n/catalog/ui.js';
import { SHIELD_SVG } from '../../kit/icons.js';

const R = (code, params) => narrate(M(code, params), undefined, UI_TEXT);

/**
 * 下载被拦主弹窗。
 * vm: { host, dlMgrNoticeOn }
 */
export function downloadBlockedHtml(vm) {
  const v = vm || {};
  return '<div class="sf-card">' + SHIELD_SVG +
    '<h2 class="sf-title">' + R('UI_DL_TITLE') + '</h2>' +
    '<p class="sf-sub">' + R('UI_DL_SUB', { host: escapeHtml(v.host) }) + '</p>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-dl-keep" data-sf-act="dl-keep" type="button">' + R('UI_DL_KEEP') + '</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-dl-allow" data-sf-act="dl-allow" type="button">' + R('UI_DL_ALLOW') + '</button>' +
    '</div>' +
    '<p class="sf-foot">' + R('UI_DL_FOOT') + '</p>' +
    // 这条**始终显示**：它描述的是点按钮的后果（浏览器会再下一份），属操作告知，
    //   不是「检测到下载器」的情报，所以不受「下载器接管提示」开关控制。
    '<p class="sf-foot sf-foot-warn">' + R('UI_DL_FOOT_WARN') + '</p>' +
    (v.dlMgrNoticeOn ? '<p class="sf-foot">' + R('UI_DL_FOOT_MGR') + '</p>' : '') +
    '</div>';
}

/**
 * 下载器扩展绕过浏览器时的询问弹窗。
 * vm: { host, filename }
 * filename 可能为空（后台只给了 host），此时用「一个可执行/压缩文件」占位 ——
 *   中英文的占位语序不同（中文在「来自 X 的」之后），所以整句必须由词条模板拼，
 *   不能先拼中文再翻译（那样英文会留下「from host 的 setup.exe」）。
 */
export function extDownloadHtml(vm) {
  const v = vm || {};
  const fn = v.filename ? escapeHtml(String(v.filename).slice(0, 120)) : '';
  return '<div class="sf-card">' + SHIELD_SVG +
    '<h2 class="sf-title">' + R('UI_EXT_TITLE') + '</h2>' +
    '<p class="sf-sub">' + R('UI_EXT_SUB', { host: escapeHtml(String(v.host || '')), fn }) + '</p>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-dl-ext-keep" data-sf-act="dl-ext-keep" type="button">' + R('UI_EXT_KEEP') + '</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-dl-ext-allow" data-sf-act="dl-ext-allow" type="button">' + R('UI_EXT_ALLOW') + '</button>' +
    '</div>' +
    '<p class="sf-foot">' + R('UI_EXT_FOOT') + '</p>' +
    '</div>';
}
