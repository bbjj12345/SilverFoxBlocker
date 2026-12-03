/*
 * src/domain/stats/index.js —— 检测记账的纯计算出口（R-11）
 *
 * 只有算：去重窗口、计数规则、可疑列表维护、拦截次数 +1。
 * 读写 storage.local 在 src/app/stats/store.js —— 那层只做「读—算—写」，规则全在这里。
 */
export { applyDetected, bumpBlocks } from './record.js';
