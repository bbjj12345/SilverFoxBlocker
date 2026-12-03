/*
 * src/domain/intel/fox-lookup.js —— FoxAPI 响应的**协议字段归一**（纯函数）
 *
 * 为什么单独放领域层：
 *   「什么样的响应算合法」是协议约定，不是编排。判断只有一条：
 *   `official` 必须是 boolean —— 缺字段 / 是字符串 / 整个 body 不是对象，都归为 format 错，
 *   绝不能默认成 false（那会把「接口出错」当成「官方未收录」，评分凭空少加 45 分）。
 *
 * 本文件不碰网络、不碰缓存、不碰设置（R-2a）；判定结果只是数据，不含任何句子（R-1）。
 */

/**
 * @param {*} json 响应体（可能为 null / 非对象 / 字段缺失）
 * @returns {{ok:true, official:boolean, matched:string, source:string} | {ok:false, reason:'format'}}
 */
export function normalizeFoxLookup(json) {
  if (!json || typeof json !== 'object' || typeof json.official !== 'boolean') {
    return { ok: false, reason: 'format' };
  }
  return {
    ok: true,
    official: json.official,
    // matched / source 只用于日志与调试展示，非字符串一律当空串（不当成「未命中」的依据）
    matched: String(json.matched == null ? '' : json.matched),
    source: String(json.source == null ? '' : json.source)
  };
}
