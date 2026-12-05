/*
 * src/i18n/message.js —— 事实消息的构造器（领域层唯一允许的「文案」形态）
 *
 * ADR-1：领域层只产事实码，不产句子。
 * ADR-2：句子在渲染时按语言生成，禁止「生成一次再翻译」。
 *
 * 所以领域层写的是 M('SPOOF_01', { brand: kw }) 而不是 SFDT('域名含品牌词「x」', ...)。
 * 一个消息是一棵**树**：params 的值可以是普通值（数字/字符串）、也可以是另一个 M()。
 * 这样「多项子特征用分号连接」这类复合句也能保持结构化，而不必在领域层拼字符串。
 *
 * 本文件只有构造函数、没有一句文案，所以放在 i18n 层也不算「领域层依赖文案」。
 */

/** 构造一条事实消息。params 里的值会在渲染时递归求值。 */
export function M(code, params) {
  return { $m: 1, code: String(code), params: params || {} };
}

export function isMsg(v) {
  return !!(v && typeof v === 'object' && v.$m === 1);
}

/**
 * 多条子句按分隔符连接。
 * 分隔符本身也是消息码（中英文标点不同：；vs "; "、·vs ", "），所以不能写死。
 */
export function joinM(parts, sepCode) {
  // 分隔符也是消息（中英标点不同），这里统一包成消息码，narrate 才好按语言取。
  return M('@join', { parts: parts || [], sep: M(sepCode || 'SEP_DEFAULT') });
}

/**
 * 直接拼接（无分隔符）。用于「主句 + 可选补充句」这种本来就没有标点的组合，
 * 以及原来用 `a + b` 拼消息的地方 —— 字符串拼接会把消息变成 "[object Object]"。
 * 空串会被 @join 过滤掉，所以可选分支写 `cond ? M(...) : ''` 即可。
 */
export function catM(parts) {
  return M('@join', { parts: parts || [], sep: M('SEP_NONE') });
}

/** 占位：某些分支确实没有内容（比如未命中的 detail 是空串），保持空串语义。 */
export const EMPTY = '';
