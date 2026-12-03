/*
 * src/data/icp-providers.js —— 第三方备案接口的「应答标记」
 *
 * 数据层：只放字面量，不放逻辑。
 * · 允许中文：这些字符串是**上游接口的协议约定值**（它写什么，我们就得匹配什么），
 *   不是给人看的句子，所以放在数据层；领域层因此保持零 CJK（R-1）。
 * · 不允许 import 其它模块，也不允许调用函数。
 *
 * 维护：上游接口改文案时只改这里，解析逻辑在 src/domain/icp/providers.js。
 * 实测记录（2026-11-24）：
 *   · uapis：有备案 → serviceLicence 含「ICP备…号」；无备案 → serviceLicence 恰好是「查询失败」，
 *     或 HTTP 404 + {"code":"NOT_FOUND"}；
 *   · apihz：无备案 → code:400 + msg「查询失败或没有备案。」，或被限流时
 *     msg「调用频次过快，请19秒后再试，或购买钻石会员！」（**必须**与无记录区分）；
 *     另有一种 HTTP 200 + icp/type 均「查询失败」的应答形状。
 */

// 备案号真实形态的前缀：只有含这两个前缀之一，才算「确有备案」
const ICP_LICENCE_PREFIXES = ['ICP备', 'ICP证'];

// uapis：明确「无记录」的响应码与正文口径
const UAPIS_NO_RECORD_CODE = 'NOT_FOUND';
const UAPIS_NO_RECORD_LICENCE = '查询失败';

// apihz：明确「无记录」的 msg 用词（缺一不可，不能放宽成「任何非 200」）
const APIHZ_NO_RECORD_WORDS = ['查询失败', '没有备案'];

// apihz：限流文案用词。出现任一 → 这是「我没问到」，绝不是「权威确认无备案」。
const APIHZ_RATE_LIMIT_WORDS = ['频次', '稍后', '会员'];

// apihz 第二种无记录形状：icp 与 type 两个字段都恰好是这个词
const APIHZ_NO_RECORD_FIELD = '查询失败';

export {
  ICP_LICENCE_PREFIXES,
  UAPIS_NO_RECORD_CODE, UAPIS_NO_RECORD_LICENCE,
  APIHZ_NO_RECORD_WORDS, APIHZ_RATE_LIMIT_WORDS, APIHZ_NO_RECORD_FIELD
};
