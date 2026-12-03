/*
 * src/domain/intel-threat/index.js —— 威胁情报「判定」域的唯一出口（R-11）
 *
 * 这里只有算：引擎分级 / 时间串规整 / VT 的 URL id 编码。
 * 对外 HTTP 请求与文案拼接都在 src/app/intel-threat/（app 层）。
 *
 * 三个文件彼此零 import，删掉任意一个另两个不受影响：
 *   vt-engines.js —— 读 data/intel-vt-tiers.js 的三档名单
 *   date.js       —— 纯字符串/日期
 *   url-id.js     —— 注入 btoa，零宿主依赖
 */
export { vtNormEngine, classifyEngines } from './vt-engines.js';
export { fmtIntelDate } from './date.js';
export { urlIdOf } from './url-id.js';
