/*
 * src/domain/lists/correct-site.js —— 官网映射的规范化和关联合并（原 rules/iocs.js 2203-2494）
 *
 * 职责（单一）：把 src/data/correct-site-catalog.js 的原始条目变成说明页可直接渲染的结构。
 *   · _normCorrectSite      单条站点 → { url, host, label, kind }（含协议 / 端口 / 通配符护栏）
 *   · normalizeCorrectSites 一个字段（字符串 / 数组 / 对象）→ 站点数组
 *   · _flattenCorrectSites  目录 → 品牌词索引 + 品牌词顺序
 *   · _applyCorrectRelations 关联品牌词双向补站点（按 url 去重、受上限约束）
 *   · 不碰 DOM，不查云端 —— 云端条目由 analyzer 侧合并。
 */
import { CORRECT_SITE_CATALOG } from '../../data/correct-site-catalog.js';

var CORRECT_SITE_MAX = 8;           // 单个品牌最多展示几个站点（再多说明页也看不过来）
var CORRECT_LABEL_MAX = 24;         // 自定义文案长度上限

function _normCorrectSite(raw) {
  var url = '', label = '', kind = '';
  if (typeof raw === 'string') {
    url = raw;
  } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    // 兼容简写键：url/u/domain/d、label/l/text、kind/k
    var u = (raw.url != null) ? raw.url : (raw.u != null ? raw.u : (raw.domain != null ? raw.domain : raw.d));
    var l = (raw.label != null) ? raw.label : (raw.l != null ? raw.l : raw.text);
    var k = (raw.kind != null) ? raw.kind : raw.k;
    url = String(u == null ? '' : u);
    label = String(l == null ? '' : l);
    kind = String(k == null ? '' : k).toLowerCase();
  } else {
    // 数组形态一律不收：[url, label] 与「两个站点」无法区分，容易把官网写成文案
    return null;
  }

  url = String(url).trim();
  if (!url) return null;

  // 协议：只认 http/https；没写协议时按 https 补
  var proto = 'https:';
  var m = /^([a-z][a-z0-9+.-]*):\/\//i.exec(url);
  if (m) {
    var sch = m[1].toLowerCase();
    if (sch !== 'http' && sch !== 'https') return null;
    proto = sch + ':';
    url = url.slice(m[0].length);
  }
  // 含空白 / 引号 / 尖括号 / 反斜杠 / 通配符 → 不是地址（多半是把说明文字写进来了）
  if (/[\s<>"'`\\*?]/.test(url)) return null;

  // 拆出查询串（# 与 ? 之后原样保留，链接级站点经常靠它定位）
  var tailAt = url.search(/[?#]/);
  var tail = '';
  if (tailAt !== -1) { tail = url.slice(tailAt); url = url.slice(0, tailAt); }

  var slash = url.indexOf('/');
  var host = (slash === -1) ? url : url.slice(0, slash);
  var path = (slash === -1) ? '' : url.slice(slash);
  host = host.toLowerCase().replace(/:\d+$/, '');      // 去端口
  if (host.indexOf('.') === -1) return null;           // 必须有点号（裸 localhost / IP 不收）
  if (host.length > 253) return null;
  if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host)) return null;

  // kind：显式优先，否则「有路径或有查询串」= 链接级
  var hasPath = !!(path && path !== '/') || !!tail;
  if (kind !== 'host' && kind !== 'link') kind = hasPath ? 'link' : 'host';
  // 声明成主机名级却写了路径：按主机名级处理并丢掉路径（数据写错时以 kind 为准，行为可预期）
  if (kind === 'host') { path = ''; tail = ''; }

  label = String(label).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (label.length > CORRECT_LABEL_MAX) label = label.slice(0, CORRECT_LABEL_MAX) + '…';

  return {
    url: (kind === 'link') ? (proto + '//' + host + (path || '/') + tail) : (proto + '//' + host),
    host: host,
    label: label,
    kind: kind
  };
}

// 一个字段 → 站点数组。接受：'a.com' / ['a.com', {url:…,label:…}] / {url:…} / []
// ★ 2026-11-28：空字段静默跳过 + 告警带上上下文
//   旧实现只要 _normCorrectSite 返回 null 就告警，而「这条本来就没写站点」
//   （第三字段是 '' / null / 缺省 / []）同样走这条路 —— String('') 是空串，
//   控制台里只剩一句「正确官网条目无法解析，已忽略: 」，既看不出是哪条，
//   又会在每个页面加载时刷一遍（iocs.js 是随内容脚本加载的）。
//   现在：空值静默跳过（这条映射本来就没有站点，不是错误）；真写错了才告警，
//   并带上产品名与原始值，方便回表定位。ctx 为可选参数，旧调用方不受影响。
function normalizeCorrectSites(field, ctx) {
  var list = [];
  if (typeof field === 'string') list = [field];
  else if (Array.isArray(field)) list = field;
  else if (field && typeof field === 'object') list = [field];
  else return [];
  var out = [];
  var seen = Object.create(null);
  for (var i = 0; i < list.length && out.length < CORRECT_SITE_MAX; i++) {
    var s = _normCorrectSite(list[i]);
    if (!s) {
      // 旧（2026-11-28 前）：空字段也告警，且只打 String(list[i]) —— 空值打出空文案
      // if (typeof console !== 'undefined' && console.warn) {
      //   console.warn('[SF_IOCS] unparsable correct-site entry, ignored: ' + String(list[i]));
      // }
      // continue;
      // 新：先区分「本来就没写站点」与「写了但解析不了」，只有后者值得告警
      var rawItem = list[i];
      var rawEmpty = (rawItem === undefined) || (rawItem === null) ||
        (typeof rawItem === 'string' && !rawItem.trim()) ||
        (Array.isArray(rawItem) && rawItem.length === 0);
      if (!rawEmpty && typeof console !== 'undefined' && console.warn) {
        console.warn('[SF_IOCS] unparsable correct-site entry, ignored: ' + JSON.stringify(rawItem) +
          (ctx ? ' (product: ' + String(ctx) + ')' : ''));
      }
      continue;
    }
    if (seen[s.url]) continue;      // 同一个地址写两遍只留一条
    seen[s.url] = 1;
    out.push(s);
  }
  return out;
}

// 扁平化：品牌词 → { domain, sites, product, cat }
// 只做「首次出现生效」，与 WHITELIST_CATALOG 的域名去重语义一致；
// 重复项在控制台告警，方便发现「同一个品牌词写了两行」的维护错误。
// 旧（单域名，2026-11-12）：整块停用、保留备查 —— 第三个字段只当字符串处理，
//   写成数组会被 `String(['a','b'])` 拼成 "a,b" 再被 `indexOf('.')` 判成脏数据丢掉。
/*
function _flattenCorrectSites(catalog) {
  const index = Object.create(null);
  const order = [];
  for (let i = 0; i < catalog.length; i++) {
    const cat = catalog[i][0];
    const items = catalog[i][1] || [];
    for (let j = 0; j < items.length; j++) {
      const product = String(items[j][0] || '');
      const brands = String(items[j][1] || '').toLowerCase().split(/\s+/);
      const domain = String(items[j][2] || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (!domain || domain.indexOf('.') === -1) continue;
      for (let k = 0; k < brands.length; k++) {
        const b = brands[k].trim();
        if (!b) continue;
        if (index[b]) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[SF_IOCS] duplicate brand in correct-site map, ignoring the later entry: ' + b);
          }
          continue;
        }
        index[b] = { domain: domain, product: product, cat: cat };
        order.push(b);
      }
    }
  }
  return { index: index, order: order };
}
*/
// 旧（2026-11-18）：支持多站点 / 链接级站点
//   2026-11-22 停用：不认识第 5 个字段「关联品牌词」，换成下面那版。
/*
function _flattenCorrectSites(catalog) {
  const index = Object.create(null);
  const order = [];
  for (let i = 0; i < catalog.length; i++) {
    const cat = catalog[i][0];
    const items = catalog[i][1] || [];
    for (let j = 0; j < items.length; j++) {
      const product = String(items[j][0] || '');
      const brands = String(items[j][1] || '').toLowerCase().split(/\s+/);
      const sites = normalizeCorrectSites(items[j][2]);
      if (!sites.length) continue;                       // 一条站点都没有 → 这条映射没有意义
      // .domain 兼容字段 = 第一个「主机名级」站点；全是链接级时退回第一个站点的主机名
      let domain = '';
      for (let s = 0; s < sites.length; s++) {
        if (sites[s].kind === 'host') { domain = sites[s].host; break; }
      }
      if (!domain) domain = sites[0].host;
      for (let k = 0; k < brands.length; k++) {
        const b = brands[k].trim();
        if (!b) continue;
        if (index[b]) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[SF_IOCS] duplicate brand in correct-site map, ignoring the later entry: ' + b);
          }
          continue;
        }
        index[b] = { domain: domain, sites: sites, product: product, cat: cat };
        order.push(b);
      }
    }
  }
  return { index: index, order: order };
}
*/
// 新（2026-11-22）：支持多站点 / 链接级站点 / 关联品牌词（第 5 个字段，见文件头说明）
function _flattenCorrectSites(catalog) {
  const index = Object.create(null);
  const order = [];
  const entries = [];              // 去重后的条目（关联合并以条目为单位，而不是以品牌词为单位）
  for (let i = 0; i < catalog.length; i++) {
    const cat = catalog[i][0];
    const items = catalog[i][1] || [];
    for (let j = 0; j < items.length; j++) {
      const product = String(items[j][0] || '');
      const brands = String(items[j][1] || '').toLowerCase().split(/\s+/);
      // 旧（2026-11-28 前）：不传上下文，告警里只剩一句空文案
      // const sites = normalizeCorrectSites(items[j][2]);
      // 新：把产品名传进去，告警能指回具体条目
      const sites = normalizeCorrectSites(items[j][2], product);
      if (!sites.length) continue;                       // 一条站点都没有 → 这条映射没有意义
      // .domain 兼容字段 = 第一个「主机名级」站点；全是链接级时退回第一个站点的主机名
      let domain = '';
      for (let s = 0; s < sites.length; s++) {
        if (sites[s].kind === 'host') { domain = sites[s].host; break; }
      }
      if (!domain) domain = sites[0].host;
      // 第 5 个字段：关联品牌词（空格分隔字符串，或字符串数组）；写错只跳过、不抛异常
      const relRaw = items[j][4];
      const relList = Array.isArray(relRaw)
        ? relRaw
        : String(relRaw == null ? '' : relRaw).split(/\s+/);
      const rel = [];
      for (let r = 0; r < relList.length; r++) {
        const t = String(relList[r] == null ? '' : relList[r]).trim().toLowerCase();
        if (t && rel.indexOf(t) === -1) rel.push(t);
      }
      const entry = { domain: domain, sites: sites, product: product, cat: cat, brands: [], rel: rel };
      entries.push(entry);
      for (let k = 0; k < brands.length; k++) {
        const b = brands[k].trim();
        if (!b) continue;
        if (index[b]) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[SF_IOCS] duplicate brand in correct-site map, ignoring the later entry: ' + b);
          }
          continue;
        }
        index[b] = entry;
        entry.brands.push(b);
        order.push(b);
      }
    }
  }
  _applyCorrectRelations(entries, index);
  return { index: index, order: order };
}
// 关联品牌词 → 双向追加站点（2026-11-22 新增）
//   · 双向：A 声明 B，则 B 也认 A —— 一边漏写不会造成「单向可见」
//   · 只追加「对方条目自己的」站点，且按 url 去重：自己条目永远排在前面，不会被顶掉
//   · 追加进来的站点带 group = 对方产品名，说明页据此分段展示；对方无产品名时 group 为空
//   · 合并后仍受 CORRECT_SITE_MAX 限制，超出部分丢弃并在控制台告警（宁可少一条，不要刷屏）
function _applyCorrectRelations(entries, index) {
  const pairs = [];
  for (let i = 0; i < entries.length; i++) {
    const from = entries[i];
    for (let r = 0; r < from.rel.length; r++) {
      const to = index[from.rel[r]];
      if (!to || to === from) continue;
      pairs.push([from, to]);
      pairs.push([to, from]);        // 反向也认
    }
  }
  for (let p = 0; p < pairs.length; p++) {
    const from = pairs[p][0];
    const to = pairs[p][1];
    const merged = from.sites.slice();
    const seen = Object.create(null);
    for (let s = 0; s < merged.length; s++) seen[merged[s].url] = 1;
    let overflow = 0;
    for (let s = 0; s < to.sites.length; s++) {
      const src = to.sites[s];
      if (seen[src.url]) continue;
      if (merged.length >= CORRECT_SITE_MAX) { overflow++; continue; }
      seen[src.url] = 1;
      merged.push({
        url: src.url, host: src.host, label: src.label, kind: src.kind,
        group: src.group || to.product || ''      // 链式关联时沿用它原来的分组名
      });
    }
    from.sites = merged;
    if (overflow && typeof console !== 'undefined' && console.warn) {
      console.warn('[SF_IOCS] merged correct sites exceed limit ' + CORRECT_SITE_MAX + ', dropped ' + overflow + ' entries: ' + (from.product || ''));
    }
  }
}
const _CORRECT_FLAT = _flattenCorrectSites(CORRECT_SITE_CATALOG);
// 品牌词 → { domain, sites, product, cat }
//   .domain 第一个主机名级站点（兼容「只想要一个域名」的旧调用方）
//   .group  仅「关联品牌词」带出来的站点才有：值为来源条目的产品名，说明页据此分段
//   .sites  [{ url, host, label, kind }]，顺序即说明页展示顺序
//   .sites[].group（2026-11-22）：仅「关联品牌词」带出来的站点才有，值为来源条目的产品名
const CORRECT_DOMAIN_MAP = _CORRECT_FLAT.index;
// 新（2026-11-22 方案二）：品牌词 → 关联品牌词列表，交给 analyzer 在「内置 + 云端」合并表上再跑一遍。
//   为什么 iocs 里做不完：这里只能看到内置表，够不到云端补录的独立条目 ——
//   例：火绒论坛若只存在于云端（品牌词 huorongbbs），给内置 huorong 写 rel 在 iocs 内不会有任何效果。
const CORRECT_SITE_RELATIONS = Object.create(null);
(function () {
  for (let i = 0; i < _CORRECT_FLAT.order.length; i++) {
    const b = _CORRECT_FLAT.order[i];
    const e = CORRECT_DOMAIN_MAP[b];
    if (e && e.rel && e.rel.length) CORRECT_SITE_RELATIONS[b] = e.rel.slice();
  }
})();
// 品牌词列表（按长度降序：长词优先命中，sogoubrowser 先于 sogou）
const CORRECT_BRANDS = _CORRECT_FLAT.order.slice().sort(function (a, b) {
  return b.length - a.length;
});

export {
  CORRECT_SITE_MAX,
  CORRECT_LABEL_MAX,
  _normCorrectSite,
  normalizeCorrectSites,
  _flattenCorrectSites,
  _applyCorrectRelations,
  _CORRECT_FLAT,
  CORRECT_DOMAIN_MAP,
  CORRECT_SITE_RELATIONS,
  CORRECT_BRANDS
};
