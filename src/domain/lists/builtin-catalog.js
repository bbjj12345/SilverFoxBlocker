/*
 * src/domain/lists/builtin-catalog.js —— 目录 → 扁平数组的派生（原 rules/iocs.js 2512-2543 / 2561-2574）
 *
 * 职责（单一）：把「大类 → 小项 → 域名」三级目录压成扁平数组 + 反查索引。
 *   · 只读 src/data/ 的目录，不持有自己的数据；
 *   · 不涉及评分、不涉及 ILM（那是 engine 的事）；
 *   · 重复域名「首次出现生效」并告警 —— 与白名单目录的语义保持一致。
 */
import { WHITELIST_CATALOG } from '../../data/whitelist-catalog.js';
import { BLACKLIST_CATALOG } from '../../data/blacklist-catalog.js';

// ---------- 由目录派生扁平数组（等价于旧版逐条枚举，仅去重）----------
// 为什么要派生而不是直接维护扁平数组：1344 条域名原本散落在 400 行注释里，
// 同一个品牌（如 360）被拆到「安全软件」「浏览器」两处且大量重复（原表重复 163 条）。
// 目录化后「品牌 → 大类/小项」一目了然，扁平数组退化成派生产物，不再手改。
function _catalogFlatten(catalog, out, index) {
  for (let i = 0; i < catalog.length; i++) {
    const catName = catalog[i][0];
    const items = catalog[i][1] || [];
    for (let j = 0; j < items.length; j++) {
      const itemName = items[j][0];
      const doms = String(items[j][1] || '').split(/\s+/);
      for (let k = 0; k < doms.length; k++) {
        const dom = doms[k].trim().toLowerCase();
        if (!dom) continue;
        if (index[dom]) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[SF_IOCS] duplicate domain category, ignoring the later entry: ' + dom);
          }
          continue;
        }
        index[dom] = { cat: catName, item: itemName };
        out.push(dom);
      }
    }
  }
  return out;
}

const DOMAIN_CATALOG_INDEX = Object.create(null);
const OFFICIAL_DOMAINS = _catalogFlatten(WHITELIST_CATALOG, [], DOMAIN_CATALOG_INDEX);
const KNOWN_BAD_DOMAINS = _catalogFlatten(BLACKLIST_CATALOG, [], Object.create(null));

function categoryOfDomain(host) {
  let h = String(host || '').toLowerCase().replace(/^www\./, '');
  if (!h) return null;
  let hit = DOMAIN_CATALOG_INDEX[h];
  if (hit) return hit;
  let i = h.indexOf('.');
  while (i !== -1) {
    hit = DOMAIN_CATALOG_INDEX[h.slice(i + 1)];
    if (hit) return hit;
    i = h.indexOf('.', i + 1);
  }
  return null;
}

// ============ 已知银狐木马投递站黑名单（硬编码：命中即判 danger，永不豁免）============
// 来源：用户上报 / CNCERT 通报。命中即强制拦截，不受灵敏度或维度开关影响。
// KNOWN_BAD_DOMAINS 由上方 BLACKLIST_CATALOG 派生（见 _catalogFlatten）。

export {
  _catalogFlatten,
  DOMAIN_CATALOG_INDEX,
  OFFICIAL_DOMAINS,
  KNOWN_BAD_DOMAINS,
  categoryOfDomain
};
