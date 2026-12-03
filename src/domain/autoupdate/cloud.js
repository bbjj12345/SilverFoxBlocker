/*
 * src/domain/autoupdate/cloud.js —— 云端名单结构识别与比较（纯逻辑，5.3）
 *
 * 从 background.js 的 sfAutoExtractDomains / sfAutoSameList 原样下沉。
 * 纯数据判定：不 fetch、不写盘、不产人类语言。
 */

const DOMAIN_KEYS = ['domains', 'list', 'data', 'items', 'all', 'white', 'black'];

/**
 * 从各种云端响应形态里挖出域名数组。
 * 裸数组 / {domains|list|data|items|all|white|black:[]} / {data.domains} / 字符串按行拆；
 * 认不出来返回 null —— 调用方据此「整轮跳过，绝不写空名单」。
 */
export function extractDomains(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object') {
    for (let i = 0; i < DOMAIN_KEYS.length; i++) {
      if (Array.isArray(json[DOMAIN_KEYS[i]])) return json[DOMAIN_KEYS[i]];
    }
    if (json.data && Array.isArray(json.data.domains)) return json.data.domains;
    return null;
  }
  if (typeof json === 'string') return json.split(/[\r\n,]+/);
  return null;
}

/**
 * 名单内容是否相同（顺序敏感 —— 与设置页口径一致：只有逐字节相同才算没变）。
 * 内容没变就只写 meta，不触发 onChanged 重注入。
 */
export function sameList(a, b) {
  const x = a || [], y = b || [];
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}
