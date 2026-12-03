/*
 * src/ui/components/hint-bar/render.js —— 页面内提示条（warn 级提醒 / 分析中）
 *
 * 两个视图同属「一条不挡视线的横条，告诉用户当前状态」：
 *   · warnHintHtml      —— 本页有可疑特征，请谨慎（判定为 warn 时出现）
 *   · analyzingHintHtml —— 还在分析，下载先被拦（document_start 即出现）
 * 它们共用同一个容器样式族（.sf-hint / .sf-analyzing）与同一套「知道了」出口，
 * 所以放一个目录；拆成两个组件只会让「改提示条样式」要动两处。
 *
 * 两种输出形态，取决于编排处「怎么建节点」：
 *   · warnHintHtml()        —— 返回 HTML 字符串（原来就是 innerHTML，等价迁移）
 *   · analyzingHintParts()  —— 返回 [{cls, text}] 结构描述
 *     为什么不是字符串：那段代码刻意用「原生 API 快照」建节点，防止页面改写
 *     document.createElement / appendChild 来干扰扩展 UI。若改成 innerHTML，
 *     就把这层防护绕过去了。所以这里只给「文案 + 类名 + 顺序」，
 *     用哪个 API 建节点由编排处决定 —— 渲染层不该知道宿主 API 用哪套。
 */
import { escapeHtml } from '../../../kernel/html.js';
import { narrate } from '../../../i18n/narrate.js';
import { M } from '../../../i18n/message.js';
import { UI_TEXT } from '../../../i18n/catalog/ui.js';

const R = (code, params) => narrate(M(code, params), undefined, UI_TEXT);

/** warn 级温和提示。vm: { host, score } */
export function warnHintHtml(vm) {
  const v = vm || {};
  return R('UI_HINT_WARN', { host: escapeHtml(v.host), score: String(v.score || 0) }) +
    '<button id="sf-hclose" data-sf-act="hclose" type="button">' + R('UI_HINT_CLOSE') + '</button>';
}

/** 「分析中，下载先被拦」提示。两段：一句结论 + 一段说明。 */
export function analyzingHintParts() {
  return [
    { cls: 'sf-az-t', text: R('UI_AZ_T1') },
    { cls: 'sf-az-d', text: R('UI_AZ_T2') }
  ];
}
