/*
 * src/ui/components/overlay-warning/index.js —— 本组件的唯一出口
 *
 * 只做导出，不做编排（R-11）：这里不出现「先画主卡再绑事件」这类顺序逻辑，
 * 那是 content.js 编排处的事。
 */
export { renderWarningHtml, renderContinueHtml } from './render.js';
