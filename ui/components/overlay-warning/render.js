/*
 * src/ui/components/overlay-warning/render.js —— 拦截浮层的两个视图：主卡 / 二次确认
 *
 * 职责边界（DEVELOP 4.8）：
 *   入：一个普通对象（viewModel），出：一段 HTML 字符串。
 *   不碰 DOM（不写 innerHTML、不查节点）、不绑事件、不读存储、不做名单判断。
 *   「画到哪个节点」「按钮点了做什么」全部留在 content.js 的编排处。
 *   所以删掉本目录 → 编排处拿不到字符串，改个兜底即可，其它功能一行不用改。
 *
 * 为什么返回字符串而不是建好的节点：
 *   现有实现就是 card.innerHTML = '...'，字符串形态让迁移是逐字节等价的
 *   （标签顺序、属性引号、空白都不变），差分测试可以直接比对 innerHTML。
 *
 * 两个不变量：
 *   1. 所有来自页面 / 名单的变量必须先 escapeHtml —— 拼进 innerHTML 的字符串
 *      等于让外部决定扩展 UI 的 DOM 结构。
 *   2. id 与 data-sf-act 是对编排处事件委托的**契约**，改名必须同时改编排处与 CSS。
 */
import { escapeHtml } from '../../../kernel/html.js';
import { narrate } from '../../../i18n/narrate.js';
import { M } from '../../../i18n/message.js';
import { UI_TEXT } from '../../../i18n/catalog/ui.js';
import { SHIELD_SVG } from '../../kit/icons.js';

const R = (code, params) => narrate(M(code, params), undefined, UI_TEXT);

/**
 * 主拦截卡。
 * vm: { host, reasons: [{label, detail}], score, threshold }
 */
export function renderWarningHtml(vm) {
  const v = vm || {};
  // reasons 未必是数组（异常判定路径会传 null / 对象），必须兜底：
  //   直接 .map 会抛错 → 调用方 catch 后只剩一张空遮罩，比不弹还糟。
  const reasons = Array.isArray(v.reasons) ? v.reasons : [];
  const reasonsHtml = reasons.map((r) =>
    '<li><span class="sf-dot"></span><span><b>' + escapeHtml(r && r.label) + '</b><br>' + escapeHtml((r && r.detail) || '') + '</span></li>'
  ).join('');

  const subText = R('UI_WARN_SUB', {
    host: escapeHtml(v.host),
    n: reasons.length,
    score: v.score || 0,
    threshold: v.threshold || 0
  });

  return SHIELD_SVG +
    '<h2 class="sf-title">' + R('UI_WARN_TITLE') + '</h2>' +
    '<p class="sf-sub">' + subText + '</p>' +
    '<ul class="sf-reasons">' + reasonsHtml + '</ul>' +
    '<div class="sf-actions sf-actions-stack">' +
    '<button class="sf-btn sf-btn-blocklist" id="sf-blocklist" data-sf-act="add-blacklist" type="button">' + R('UI_WARN_ADD_BLACKLIST') + '</button>' +
    '</div>' +
    '<div class="sf-actions">' +
    // 动作走 data-sf-act + 根节点上的事件委托，不再逐个 addEventListener
    '<button class="sf-btn sf-btn-leave" id="sf-leave" data-sf-act="leave" type="button">' + R('UI_WARN_LEAVE') + '</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-continue" data-sf-act="continue" type="button">' + R('UI_WARN_CONTINUE') + '</button>' +
    '</div>' +
    // 第三个出口「访问正确的页面」独占一行：它是修正入口，与离开/继续不是同级选择；
    //   并排会让三个按钮在 460px 卡片里被压到折行。
    '<div class="sf-actions sf-actions-correct">' +
    '<button class="sf-btn sf-btn-correct" id="sf-correct-site" data-sf-act="open-correct" type="button">' + R('UI_WARN_CORRECT') + '</button>' +
    '</div>' +
    '<p class="sf-foot">' + R('UI_WARN_FOOT') + '</p>';
}

/**
 * 二次确认卡（点「继续访问」之后）。
 * vm: { host }
 * 注意：本视图不使用 sfMainActions，动作表由编排处按「主卡动作为基底 + cc-back/cc-go」组装，
 *   因为「返回」之后主卡的按钮必须还能用（早先独立小表漏了 continue，导致死按钮）。
 */
export function renderContinueHtml(vm) {
  const v = vm || {};
  return SHIELD_SVG +
    '<h2 class="sf-title">' + R('UI_CC_TITLE') + '</h2>' +
    '<p class="sf-sub">' + R('UI_CC_SUB', { host: escapeHtml(v.host) }) + '</p>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-cc-back" data-sf-act="cc-back" type="button">' + R('UI_CC_BACK') + '</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-cc-go" data-sf-act="cc-go" type="button">' + R('UI_CC_GO') + '</button>' +
    '</div>' +
    '<p class="sf-foot">' + R('UI_CC_FOOT') + '</p>';
}
