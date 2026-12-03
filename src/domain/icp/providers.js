/*
 * src/domain/icp/providers.js —— 第三方备案接口的「协议适配表」
 *
 * 每个 provider 只声明四件事：怎么拼 URL、怎么判「有备案 / 明确无记录 / 没答案」、
 * 哪些非 2xx 状态码可能是「无记录」、发请求前要不要先等一会儿（对冲延迟）。
 * 发请求、计时、中止、缓存都在 src/app/icp/ —— 这里一行网络代码都没有。
 *
 * 三态是本域的核心约定（缺一不可）：
 *   { hasIcp: true }  → 该域名确有备案主体
 *   { hasIcp: false } → **接口明确**说没有记录（只有这种情况才能用于「盗用他人备案号」重罚）
 *   null              → 这一源没答案（限流 / 参数错误 / 改版返回 HTML / 结构不认识）→ 换源
 *
 * 为什么把「没答案」与「无记录」分得这么细：两者混淆过一次，代价是 55 分重罚砸到正规站
 * （apihz 被限流时返回 code:400，旧 parse 当成 hasIcp:false；uapis 404 时旧实现直接换源，
 *   导致「无记录」这条路永远拿不到 → 反过来整条规则静默失效）。
 * 上游应答文案（中文）在 src/data/icp-providers.js —— 那是数据，不是逻辑。
 */
import {
  ICP_LICENCE_PREFIXES,
  UAPIS_NO_RECORD_CODE, UAPIS_NO_RECORD_LICENCE,
  APIHZ_NO_RECORD_WORDS, APIHZ_RATE_LIMIT_WORDS, APIHZ_NO_RECORD_FIELD
} from '../../data/icp-providers.js';

// 与旧实现逐字相同（大小写不敏感、容忍任意空白）：判据只能收紧，不能放宽。
const NO_RECORD_MESSAGE_RE = /no\s+icp\s+record/i;

/** 备案号真实形态：含「ICP备」或「ICP证」。只是「有值」不算 —— 上游会用「查询失败」占位。 */
function hasLicence(text) {
  for (let i = 0; i < ICP_LICENCE_PREFIXES.length; i++) {
    if (text.indexOf(ICP_LICENCE_PREFIXES[i]) !== -1) return true;
  }
  return false;
}

/** text 是否含 words 里任意一个词 */
function hasAnyWord(text, words) {
  for (let i = 0; i < words.length; i++) {
    if (text.indexOf(words[i]) !== -1) return true;
  }
  return false;
}

/** 接口返回的 code 可能被上游写成数字或字符串，统一成字符串比较 */
function codeOf(d) {
  if (!d) return '';
  return String(d.code == null ? '' : d.code);
}

const ICP_PROVIDERS = [
  {
    name: 'uapis', rateLimitPerMin: 0,
    // 「无备案」是 HTTP 404（见 uapis 的 parse 注释）：非 2xx 也要读正文，
    // 只有状态码在白名单里 + 正文明确「没有记录」才算已查询且无记录。
    acceptStatus: [404],
    buildUrl: function (d) { return 'https://uapis.cn/api/v1/network/icp?domain=' + encodeURIComponent(d); },
    // 有备案：{"code":200,"serviceLicence":"京ICP备xxxxxxx号","unitName":"..."}
    // 无备案：{"code":200,"serviceLicence":"查询失败"} 或 HTTP 404 + {"code":"NOT_FOUND"}
    // 查不到时它仍可能回 code:200，必须靠「是否含 ICP备/ICP证」区分真实备案号与失败文案，
    // 否则会把无备案的外国站误判成 hasIcp:true，直接放行造成漏检。
    parse: function (d) {
      const lic = (d && typeof d.serviceLicence === 'string') ? d.serviceLicence.trim() : '';
      const ok = codeOf(d) === '200';
      if (ok && hasLicence(lic)) {
        return { hasIcp: true, icpNumber: lic, unitName: (d.unitName && d.unitName !== UAPIS_NO_RECORD_LICENCE) ? d.unitName : '' };
      }
      // 只有恰好是占位文案才算「明确无记录」；其余（字段缺失 / 未预期结构）返回 null 让调用方换源。
      if (ok && lic === UAPIS_NO_RECORD_LICENCE) return { hasIcp: false };
      return null;
    },
    // 非 2xx 时「这条 404 是不是无记录」的判定。参数错误（INVALID_PARAM）、
    // 接口改版返回 HTML、网关 5xx 一律不算 ——「查不到原因」绝不能当成「权威确认无备案」。
    noRecord: function (d) {
      const code = codeOf(d).toUpperCase();
      const msg = String((d && d.message) || '');
      return code === UAPIS_NO_RECORD_CODE || NO_RECORD_MESSAGE_RE.test(msg);
    }
  },
  {
    // 公开 demo 凭据，上游可能随时撤销；撤销后本源静默失败并回退首源/页面扫描，不影响判定安全性
    name: 'apihz', rateLimitPerMin: 10, id: '88888888', key: '88888888',
    // 对冲延迟：uapis 有备案时 70~200ms 就答完，这 400ms 的推迟让「有备案的正常站」
    // 根本不会向第二个接口披露域名；只有 uapis 迟迟不答（无备案要 8~10s）时才真正发出请求。
    hedgeDelay: 400,
    buildUrl: function (d, c) {
      return 'https://cn.apihz.cn/api/wangzhan/icp.php?id=' + encodeURIComponent(c.id) +
             '&key=' + encodeURIComponent(c.key) + '&domain=' + encodeURIComponent(d);
    },
    // 有备案：{"code":200,"icp":"蜀ICP备xxx号"} / 无备案：{"code":400,"msg":"查询失败或没有备案。"}
    // 这个公开 demo key 经常被限流（HTTP 仍是 200 + code:400 + "调用频次过快…"），
    // 旧实现把所有 code≠200 都当 hasIcp:false，等于把「我刚被限流」当成「权威确认无备案」。
    // 现在只有 msg 明确是「查询失败 / 没有备案」且不含限流词才算无记录。
    parse: function (d) {
      const lic = (d && typeof d.icp === 'string') ? d.icp.trim() : '';
      const msg = String((d && d.msg) || '');
      const code = codeOf(d);
      if (code === '200' && hasLicence(lic)) {
        return { hasIcp: true, icpNumber: lic, unitName: (d.unit && d.unit !== APIHZ_NO_RECORD_FIELD) ? d.unit : '' };
      }
      if (code === '400' && hasAnyWord(msg, APIHZ_NO_RECORD_WORDS) && !hasAnyWord(msg, APIHZ_RATE_LIMIT_WORDS)) {
        return { hasIcp: false };
      }
      // 第二种「无记录」应答形状：HTTP 200 + {"code":200,"type":"查询失败","icp":"查询失败",...}
      // 判据收得很紧：icp 与 type **两个字段都恰好是**占位词、且不含限流文案。
      if (code === '200' && lic === APIHZ_NO_RECORD_FIELD &&
          String((d && d.type) || '').trim() === APIHZ_NO_RECORD_FIELD) {
        return { hasIcp: false };
      }
      return null;
    }
  }
];

export { ICP_PROVIDERS };
