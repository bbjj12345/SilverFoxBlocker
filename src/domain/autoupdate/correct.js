/*
 * src/domain/autoupdate/correct.js —— 「官网映射」（correct_sites）归一（纯逻辑）
 *
 * 从 background.js 的 sfAutoNormCorrect 下沉。原实现之所以留在编排层，是因为它要调
 * SF_IOCS.normalizeCorrectSites（190 KB 特征库不进 bundle）—— 但那只占一行：
 * 站点归一交给宿主，**其余全是纯逻辑**（字符串/对象两种输入形态、品牌清洗、去重、选主域名）。
 * 把纯逻辑放进编排层，等于让 40 行无法单测的业务代码常驻 background.js，
 * 也是「background.js 无业务逻辑」这条验收标准迟迟达不到的直接原因。
 *
 * 边界：本模块不读 self / 不碰 storage，站点归一函数以参数注入（R-1 / R-2a）。
 * 删掉本模块，编排层只是少一次 normalizeCorrectSites 调用，其余代码零改动（C-0）。
 */
'use strict';

/**
 * @param {Array} arr 云端返回的 correct_sites（字符串或对象混排）
 * @param {(input: string|string[]) => Array} normalizeSites SF_IOCS.normalizeCorrectSites
 * @returns {Array<{product: string, brands: string[], domain: string, sites: Array}>}
 */
export function normalizeCorrectSites(arr, normalizeSites) {
  const out = [];
  if (typeof normalizeSites !== 'function') return out;
  if (!Array.isArray(arr)) return out;
  const seen = Object.create(null);

  arr.forEach(function (x) {
    let domain = '', brands = [], product = '', sitesRaw = null;
    if (typeof x === 'string') {
      const parts = x.split('|');
      domain = parts[0] || '';
      brands = String(parts[1] || '').split(/[\s,]+/);
    } else if (x && typeof x === 'object') {
      domain = x.domain || x.d || '';
      product = x.product || x.p || '';
      const b = (x.brands != null) ? x.brands : x.b;
      brands = Array.isArray(b) ? b : String(b || '').split(/[\s,]+/);
      if (Array.isArray(x.sites) && x.sites.length) sitesRaw = x.sites;
    } else { return; }

    const sites = normalizeSites(sitesRaw || String(domain || '').trim());
    if (!sites || !sites.length) return;

    let primary = '';
    for (let i = 0; i < sites.length; i++) if (sites[i].kind === 'host') { primary = sites[i].host; break; }
    if (!primary) primary = sites[0].host;

    const clean = brands
      .map(function (b) { return String(b == null ? '' : b).trim().toLowerCase(); })
      .filter(function (b) { return b && b.length >= 2 && !/[*?\s]/.test(b); });
    if (!clean.length) return;

    const key = primary + '|' + clean.join(' ');
    if (seen[key]) return;
    seen[key] = 1;
    out.push({ product: String(product).slice(0, 60), brands: clean, domain: primary, sites: sites });
  });

  return out;
}
