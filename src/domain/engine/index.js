/*
 * src/domain/engine/index.js —— 评分引擎（原 rules/analyzer.js 1184-1620 + 1632-4543）
 *
 * 职责（单一）：把页面事实变成 {score, level, reasons, features}。
 *   · 名单判定一律委托 lists/index.js（本文件不自己查表）；
 *   · 不碰 chrome.* / DOM；
 *   · 产出的 reasons[].label/detail 是**事实码消息树**（语言无关），渲染在 src/entries/analyzer.js 完成。
 */
import { DATA } from '../../kernel/data-source.js';
import { FRIENDLY_MARKERS } from '../../data/link-anchors.js';
import { M, joinM, catM } from '../../i18n/message.js';
import { currentLang, isEnglish } from '../../i18n/lang.js';
import { _CACHE_MISS, _lruGet, _lruPut, _memoHost } from '../../kernel/lru.js';
import { caches } from '../../kernel/cache-slots.js';
// 2026-12-14：名单早退要在「例外 vs 黑名单（含路径级）」上采用与 resolveListTier 相同的顺序，
//   因此这里多引一个 isCloudException（注：注释写在 import 块外——check-imports 不解析块内注释）
import {
  listReason,
  _wildListHit,
  OFFICIAL_SET,
  OFFICIAL_WILD,
  OFFICIAL_EXACT_LIST,
  isExceptionHost,
  WWW_RE,
  SKIP_HREF_RE,
  _suffixHit,
  isKnownBad,
  isCloudBad,
  isCloudException,
  isCloudOfficial,
  matchCloudWhiteUrl,
  matchCloudBadUrl,
  isOfficialDomain
} from '../lists/index.js';


  // ============ 「访问正确的页面」：被拦主机名 → 正确官网（2026-11-12）============
  // 数据源两级：内置表（iocs.js 的 CORRECT_DOMAIN_MAP，随扩展发布）
  //            + 云端补录（云端白名单 JSON 的 correct_sites 字段，同步下来后注入）。
  // 为什么是「品牌词 → 官网」而不是「仿冒域 → 官网」：
  //   仿冒域是无限的（huorongsafe / huorong-safe / hu0rong…），永远列不完；
  //   而品牌词是有限的，只要从主机名里认出品牌，就能给出唯一确定的官网。
  //
  // 匹配规则（与 iocs.js 表头注释一致，改这里必须同步改那边）：
  //   1) 主机名小写、去前导 www.；
  //   2) 品牌词子串查找，左侧必须是标签边界（开头 / `.` / `-` / `_`），右侧不限；
  //   3) 长度 ≤ 3 且不含数字的品牌词额外要求右侧非字母（qq 命中 qq.com / qq2013.com，不命中 qqq.com；360 不受限）；
  //   4) 多词命中取**最长**品牌词（sogoubrowser 优先于 sogou）；等长取表内先出现的。
  //   5) 字面全部落空时，再用检测链路的结论兜底（typo / branddomain，见 _spoofBrandFallback）：
  //   ⚠️ 这里只做「字符串猜测」，不做网络请求：按钮是用户被拦时的出口，
  //      不能因为查官网而卡住、更不能因为查不到就不给出口（查不到走说明页）。
  const EXTRA_CORRECT_MAP = new Map();   // 云端补录：`品牌词` → { domain, product }
  // 合并表：内置 ∪ 云端，并在同一次扫描里比长度。
  //   为什么不能「先查内置、没命中再查云端」：内置的 `qq` 会先命中 exmail-qq.com，
  //   云端更精确的 `exmail` 永远轮不到，"补录" 就成了死数据。合并后正确语义是：
  //   多个品牌词同时命中 → 取**最长**（跨两级数据源统一比较）；等长 → 内置优先。
  //   同一个品牌词两边都有时，内置覆盖云端（防止云端误配把用户送到错站）。
  let _correctMerged = null;             // { brands: [...], map: Map } 懒构造，两份表都变时置 null
  let _correctSkipped = [];              // 云端被护栏拒掉的条目（诊断用）
  const _correctCache = new Map();       // host → { domain, product, brand, source } | null
  const CORRECT_CACHE_MAX = 512;

  function _correctBoundaryOk(h, at, token) {
    // 含数字的品牌词（360 / 126）不适用「右侧非字母」护栏：
    //   360safe / 360anquan 这类后缀正是仿冒站的典型写法，而 360 本身就是数字，不会与普通词根混淆。
    const short = token.length <= 3 && !/[0-9]/.test(token);
    let ok;
    if (at === 0) {
      ok = true;
    } else {
      const prev = h.charAt(at - 1);
      ok = (prev === '.' || prev === '-' || prev === '_');
    }
    if (!ok) return false;
    if (!short) return true;
    // 短词（qq / 126 / avg）后面紧跟字母时多半是别的词根（qqq、126blog→ok，qqmail→拒绝），
    // 用「右侧非字母」这一条兜住误报；右侧是数字/点/连字符/结尾都放行。
    const next = h.charAt(at + token.length);
    return next === '' || !/[a-z]/.test(next);
  }

  // ★ 2026-11-18：站点列表归一化 —— 内置表、云端补录、说明页**共用 iocs 的同一套校验**。
  //   为什么要统一：云端 correct_sites 是热更新数据，内置表随发版；如果两边各写一套校验，
  //   同一个地址会出现「内置收、云端拒」或反之的怪象，排查时极难定位。
  //   只有 IOCS 还没升级到带 normalizeCorrectSites 的版本时，才退回下面的单站点兜底。
  function _sitesOf(field) {
    if (DATA && typeof DATA.normalizeCorrectSites === 'function') {
      try { return DATA.normalizeCorrectSites(field); } catch (e) { /* 落到下面 */ }
    }
    const out = [];
    if (typeof field === 'string' && field) {
      const h = field.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (h.indexOf('.') !== -1) out.push({ url: 'https://' + h, host: h, label: '', kind: 'host' });
    }
    return out;
  }
  // 单域名 → 单站点数组（兼容旧数据里只有 domain 的条目）
  function _oneSite(domain) { return _sitesOf(domain); }

  // 合并两级数据源（内置 + 云端）。顺序即优先级：内置表先入、云端只补新词；
  // 排序用稳定排序（V8 保证），因此同长度的词仍然保持「内置在前」。
  function _correctTables() {
    if (_correctMerged) return _correctMerged;
    const map = new Map();
    const order = [];
    const bm = DATA.CORRECT_DOMAIN_MAP || {};
    const bl = DATA.CORRECT_BRANDS || [];
    for (let i = 0; i < bl.length; i++) {
      const k = bl[i];
      const v = bm[k];
      if (!v || !v.domain) continue;
      // ★ 2026-11-18：带上完整站点列表（多官网 / 链接级官网）。
      //   内置表现已自带 .sites；万一拿到的是旧版 iocs（没有 .sites），退回「单站点」形态，
      //   这样扩展本体与数据文件可以先升级一个、不会因为字段缺失而整条映射失效。
      // 旧：map.set(k, { domain: v.domain, product: v.product || '', source: 'builtin' });
      map.set(k, {
        domain: v.domain,
        sites: (Array.isArray(v.sites) && v.sites.length) ? v.sites : _oneSite(v.domain),
        product: v.product || '',
        source: 'builtin'
      });
      order.push(k);
    }
    EXTRA_CORRECT_MAP.forEach(function (v, k) {
      if (map.has(k)) return;                      // 同名 → 内置优先
      // 旧：map.set(k, { domain: v.domain, product: v.product || '', source: 'cloud' });
      map.set(k, {
        domain: v.domain,
        sites: (Array.isArray(v.sites) && v.sites.length) ? v.sites : _oneSite(v.domain),
        product: v.product || '',
        source: 'cloud'
      });
      order.push(k);
    });
    // 新（2026-11-22 方案二）：两级数据源都进表之后，再跑一次「关联品牌词」合并。
    //   内置表在 iocs 里已经跑过一遍（仅内置 ↔ 内置），这里补上「内置 ↔ 云端」这一半 ——
    //   否则「内置条目 rel 指向云端补录的独立条目」会静默失效（火绒 ↔ 火绒论坛就是这种形态）。
    //   重复跑是幂等的：追加前按 url 去重，已有条目原样保留、顺序不变。
    _mergeCorrectRelations(map);
    // 长词优先：exmail 优于 qq、sogoubrowser 优于 sogou
    order.sort(function (a, b) { return b.length - a.length; });
    _correctMerged = { brands: order, map: map };
    return _correctMerged;
  }

  // 跨数据源「关联品牌词」（2026-11-22 方案二）
  //   数据侧：iocs.js 的条目第 5 个字段写出关联品牌词，导出为 DATA.CORRECT_SITE_RELATIONS；
  //   这里在「内置 + 云端」合并表上按品牌词查两侧条目，把对方的站点追加进来。
  //   规则与 iocs 内保持一致：双向、按 url 去重、受 8 条上限、追加站点带 group = 来源产品名。
  //   每次合并表重建（首次调用 / 云端名单变更）都会重跑，所以本身不再缓存。
  function _mergeCorrectRelations(map) {
    const rel = DATA.CORRECT_SITE_RELATIONS;
    if (!rel) return;
    // 内置表里「一行多个品牌词」共用同一个 sites 数组；合并后要把结果写回同一行的所有品牌词，
    // 否则会出现「用品牌词 A 查得到关联站点、用同一行的品牌词 B 却查不到」的不一致。
    const alias = new Map();
    map.forEach(function (e) {
      if (!e || !Array.isArray(e.sites)) return;
      if (!alias.has(e.sites)) alias.set(e.sites, []);
      alias.get(e.sites).push(e);
    });
    const brands = Object.keys(rel);
    for (let i = 0; i < brands.length; i++) {
      const from = map.get(brands[i]);
      if (!from) continue;                       // 关联方可能在云端被删掉了：跳过即可，不报错
      const targets = rel[brands[i]] || [];
      for (let t = 0; t < targets.length; t++) {
        const to = map.get(targets[t]);
        if (!to || to === from) continue;
        const fromArr = from.sites;
        const toArr = to.sites;
        _appendSites(from, to);                  // A 带出 B 的站点
        _appendSites(to, from);                  // B 也带出 A 的（双向）
        // 把合并结果同步给「同一行」的其它品牌词（按合并前的数组引用找同伴）
        const fh = alias.get(fromArr);
        if (fh && fh.length > 1) for (let k = 0; k < fh.length; k++) fh[k].sites = from.sites;
        const th = alias.get(toArr);
        if (th && th.length > 1) for (let k = 0; k < th.length; k++) th[k].sites = to.sites;
      }
    }
  }
  // 把 src 条目自己的站点追加到 dst 条目末尾（dst 自己的一律在前，绝不会被顶掉）
  const REL_SITE_MAX = 8;    // 与 iocs 的 CORRECT_SITE_MAX 对齐（iocs 未导出该常量，这里单独定义）
  function _appendSites(dst, src) {
    const own = (Array.isArray(dst.sites) && dst.sites.length) ? dst.sites : _oneSite(dst.domain);
    const add = (Array.isArray(src.sites) && src.sites.length) ? src.sites : _oneSite(src.domain);
    const out = own.slice();
    const seen = Object.create(null);
    for (let i = 0; i < out.length; i++) seen[out[i].url] = 1;
    for (let i = 0; i < add.length; i++) {
      const s = add[i];
      if (!s || !s.url || seen[s.url]) continue;
      if (out.length >= REL_SITE_MAX) break;
      seen[s.url] = 1;
      out.push({ url: s.url, host: s.host, label: s.label, kind: s.kind, group: s.group || src.product || '' });
    }
    dst.sites = out;
  }

  // 在一张「品牌词 → 条目」的表里找最长命中；命中返回 { brand, entry }

  function _scanCorrectTable(h, brands, map) {
    for (let i = 0; i < brands.length; i++) {
      const token = brands[i];
      let at = h.indexOf(token);
      while (at !== -1) {
        // 内置表是普通对象（Object.create(null)），云端表是 Map —— 两种容器都要能取
        if (_correctBoundaryOk(h, at, token)) {
          // ★ 2026-12-14：词根型品牌词（tuba）在官网表里也必须「带限定词」才算命中，
          //   否则 tubatu.com（土巴兔）被别的原因拦下时，按钮会把用户送去 tbtool.cn。
          //   判据与检测链路完全同一处（_rootQualifiedOK），不另写一套。
          if (_BRAND_ROOTS.has(token) && !_rootQualifiedOK(h, token)) { at = h.indexOf(token, at + 1); continue; }
          const entry = (typeof map.get === 'function') ? map.get(token) : map[token];
          return { brand: token, entry: entry };
        }
        at = h.indexOf(token, at + 1);
      }
    }
    return null;
  }

  // ===== 检测结论回退：typo + branddomain（2026-11-12 新增，同日扩展 branddomain）=====
  // 背景：解析器原本只做「品牌词子串」匹配，于是两类主机名会自相矛盾 ——
  //   ① typo：huorlong.cn（huorong 漏了一个 r）在检测链路能靠编辑距离被判仿冒
  //      （弹窗写着「编辑距离 1」），但按钮拿不到官网，只能打开说明页；
  //   ② branddomain：todesk.com.cn 的注册域主干 todesk 恰好等于品牌词，检测链路
  //      判为「跨注册局抢注品牌名（仿冒站典型形态）」，但按钮侧同样可能查不到 ——
  //      品牌词表（BRAND_KEYWORDS）和正确官网表（CORRECT_SITE_CATALOG）不是同一张表，
  //      官网表里没登记的品牌词（huawei / quark / teams …）永远查不到，只能落说明页。
  // 做法：解析失败时复用检测链路**已经算好**的结论（detectSpoof），把它的 brand
  //   当作「用户其实想去的品牌」，再查一次正确官网表；branddomain 还有一条独有通道：
  //   主干 == 品牌词 是强关联，可直接拿品牌词去官方域名表反查同名官网（todesk → todesk.com）。
  //   不新增任何数据、不发起网络请求。
  // 为什么不是机器学习：品牌词是有限闭集（1000+），typo 形态就是「编辑距离 1/2 的变形」
  //   （漏字 / 多字 / 相邻互换 / o↔0 / rn↔m），编辑距离 + 首尾公共子串护栏足以覆盖；
  //   而这个结论必须**可解释、可复现**（弹窗要给用户写原因，同一域名不能时灵时不灵），
  //   概率模型两头都做不到，还会给 MV3 包体和每次分析加负担。
  // 四层护栏，任一不过就退回说明页：
  //   ① detectSpoof 自带：官方域 / UGC 平台 / 用户豁免域一律返回 null；
  //   ② 只接受 matchType ∈ {typo, branddomain}：子串 / 段匹配类命中在上一步就已经能查到，
  //      走到这里说明是「字面不同」的情形，正是本条要补的那类；
  //   ③ 品牌词必须能查到官方域：优先正确官网表；branddomain 允许退一步在官方域名表
  //      反查（要求官方域主干**恰好等于**该品牌词，不能只是包含）；
  //   ④ 解析结果不得与被拦主机名同属一个注册域 —— 否则打开的是同一个站，等于没修。
  // 已知误伤面：与品牌共享 ≥4 前缀/后缀、编辑距离 ≤2 的**另一家公司**（如 huolong.cn 火龙）
  //   会被送到品牌官网。实测 huolong.cn 与 huorong 只共享前缀 'huo' 三字符，被 ② 的护栏挡住；
  //   且本函数只在「页面已被拦截、用户主动点按钮」时才会被调用，误伤上限是「多开一个正确官网」。
  //
  // ⚠️ 必须显式传 { verifiedIcp: false }：detectSpoof 的 branddomain 分支在「无备案上下文」
  //   （opts 缺省）时一律返回 null —— 那是给下载拦截路径留的旧行为（只拿到 hostname，
  //   无法证实真伪故放行）。按钮侧恰恰需要这个结论，且只有带上下文才会给出。
  //   verifiedIcp=false 只影响 branddomain 这一条判定，typo 结论不受任何影响。
  // 品牌词（注册域主干）→ 官方域，来源是官方域名表（只收**主站级**条目，见 _isReverseEligibleSuffix）。
  // 为什么这么挑：这张反查表是「主干同名」推出的，本身没有产品信息，必须靠后缀收窄可错范围。
  //   实测反例：panda.com.cn → 表里只有 panda.tv（熊猫直播，2019 已停运），
  //           2345.com.cn → 表里只有 haozip.2345.cc（好压子站），
  //   这类「同名但不是主站」的条目一旦放进来，按钮就会把用户送到不相干的页面。
  let _officialLabelIndex = null;
  // 反查表可用的后缀：.com > .net/.org > 通用 gTLD；国别域（cn / tv / cc / io …）与二级后缀
  // （com.cn / co.uk）一律不收 —— 它们多半是地区站或内容站，拿去代表「品牌主站」风险最高。
  function _isReverseEligibleSuffix(suf) {
    if (!suf || suf.indexOf('.') !== -1) return false;
    if (_ABUSED_SUFFIX.has(suf) || _CHEAP_TLD.has(suf)) return false;
    if (suf === 'com' || suf === 'net' || suf === 'org') return true;
    return suf.length >= 3;   // info / app / dev / wiki …；两字母国别域直接排除
  }
  function _officialByLabel() {
    if (_officialLabelIndex) return _officialLabelIndex;
    const m = new Map();
    for (let i = 0; i < OFFICIAL_EXACT_LIST.length; i++) {
      const d = String(OFFICIAL_EXACT_LIST[i] || '').toLowerCase();
      if (!d || d.indexOf('.') === -1 || /[*?\s]/.test(d)) continue;
      const reg = getRegistrableDomain(d);
      const lb = reg.split('.');
      if (lb.length < 2) continue;
      const sld = lb[0];
      if (!sld || sld.length < 4) continue;
      // 只收主站（裸域或 www.）：haozip.2345.cc 这类子站不能代表 2345
      const dl = d.split('.');
      if (dl.length !== lb.length && !(dl.length === lb.length + 1 && dl[0] === 'www')) continue;
      const suf = lb.slice(1).join('.');
      if (!_isReverseEligibleSuffix(suf)) continue;
      const rank = (suf === 'com') ? 0 : ((suf === 'net' || suf === 'org') ? 1 : 2);
      const cur = m.get(sld);
      if (!cur || rank < cur.rank) m.set(sld, { domain: reg, rank: rank });
    }
    _officialLabelIndex = m;
    return m;
  }
  function _spoofBrandFallback(h) {
    let r = null;
    try { r = detectSpoof(h, { verifiedIcp: false }); } catch (e) { return null; }
    // 旧（只能看到 basic 一条线）：
    //   if (!r || !r.brand) return null;
    //   const mt = r.matchType;
    //   if (mt !== 'typo' && mt !== 'digit' && mt !== 'branddomain') return null;
    // ★ 2026-11-24（本轮）：basic 落空时补跑**隐藏变体分支**（与 detSpoof 完全同一套信号）。
    //   缺陷：`ai.deekseep-e.com.cn` 在检测链路已经判了 45 分「拼写变体」，点「访问正确的页面」
    //   却落到「没有已收录的正确域名」—— 两条线自相矛盾。原因是 detectSpoof 只覆盖 basic，
    //   变体结论在 detectBrandVariantCached 里，旧代码根本没看这一层。
    //   口径与 getBrandSignal 一致：basic 优先，未命中才问变体；只有确认了品牌词才继续，
    //   拿不到 brand 就保持说明页（绝不凭「大概像谁」把用户送走）。
    let brand = (r && r.brand) || '';
    let mt = (r && r.matchType) || '';
    if (!brand) {
      let v = null;
      try { v = detectBrandVariantCached(h); } catch (e) { return null; }
      if (!v || !v.brand) return null;
      // ⚠️ `variant-typo`（编辑距离型变体）故意不接：它和 basic 的 typo 是同一种「拼写差一两个字母」，
      //   只是没通过 basic 的 lcp/lcs 护栏才落到变体分支。huolong.cn（火龙）与 huorong 编辑距离 1，
      //   是**另一家公司**——把它送到 huorong.cn 比留在说明页更糟（test-correct-site 有反向护栏）。
      //   其余变体（重排 / 插字 / 分片拼接 / 子串包含）都建立在「字母组成就是该品牌」上，可以放心给官网。
      if (v.matchType === 'variant-typo') return null;
      brand = v.brand;
      mt = 'variant';
    }
    // ★ 2026-11-24：digit（数字形近，ba1du / g00gle）与 typo 同属「拼写对不上」，
    //   官网表里登记了这个品牌就照样能把用户送到官网；confidence 统一按 typo 输出，
    //   说明页 / 提示语复用「当前域名拼写与该品牌相近」的措辞。
    //   variant（重排 / 插字 / 分片拼接，deekseep-e / deeposieek）：字母组成就是同一个品牌，
    //   单独给一种置信度，文案说明「字母被重排或插入了个别字母」，比笼统说「拼写相近」准确。
    if (mt !== 'typo' && mt !== 'digit' && mt !== 'branddomain' && mt !== 'variant') return null;
    const tables = _correctTables();
    const e = tables.map.get(brand);
    if (e && e.domain) {
      if (e.domain === h) return null;
      return {
        domain: e.domain,
        sites: (Array.isArray(e.sites) && e.sites.length) ? e.sites : _oneSite(e.domain),
        product: e.product || '', brand: brand, source: e.source,
        confidence: mt === 'digit' ? 'typo' : mt
      };
    }
    // 官网表里没登记这个品牌词：branddomain 还能靠「主干 == 品牌词」反查官方域名表；
    // typo / digit / variant 不行 —— 错拼词若不在官网表里，就没有依据猜它该去哪（保持说明页）。
    if (mt !== 'branddomain') return null;
    const rev = _officialByLabel().get(brand);
    if (!rev || !rev.domain || rev.domain === h) return null;
    if (getRegistrableDomain(rev.domain) === getRegistrableDomain(h)) return null;
    return {
      domain: rev.domain,
      sites: _oneSite(rev.domain),
      product: '', brand: brand, source: 'official', confidence: 'branddomain'
    };
  }
  // 「被拦主机名的注册域主干恰好等于品牌词」—— 只用于给提示语定性，不参与域名解析。
  // 与 detectSpoof 同一判据（含各层护栏），故不会和弹窗里的判定打架。
  function _brandDomainVerdict(h) {
    let r = null;
    try { r = detectSpoof(h, { verifiedIcp: false }); } catch (e) { return false; }
    return !!(r && r.matchType === 'branddomain');
  }

  function _correctLookup(hostname) {
    let h = String(hostname || '').toLowerCase().trim();
    h = h.replace(/^https?:\/\//, '').replace(/[/?#].*$/, '');
    h = h.replace(/:\d+$/, '').replace(/^www\./, '');
    if (!h || h.indexOf('.') === -1) return null;
    if (_correctCache.has(h)) return _lruGet(_correctCache, h);

    // 两级数据源先合并成一张表再扫：这样「云端的长词」才能压过「内置的短词」，
    // 而同名词仍然内置优先。先查内置、再查云端的写法会让云端补录永远生效不了。
    let out = null;
    const tables = _correctTables();
    const hit = _scanCorrectTable(h, tables.brands, tables.map);
    if (hit && hit.entry && hit.entry.domain) {
      // 直出命中也可能出现在仿冒站上（todesk.com.cn 靠字面 todesk 就能查到 todesk.com），
      // 这时仍补一次「主干 == 品牌词」判定：命中说明用户当前站是被抢注的同名域，
      // 提示语要按「疑似仿冒站」措辞，而不是「打开该站官网」。判定失败不影响结果。
      out = {
        domain: hit.entry.domain,
        // ★ 2026-11-18：整份站点列表（多官网 / 链接级官网），说明页按这个顺序展示
        sites: (Array.isArray(hit.entry.sites) && hit.entry.sites.length)
          ? hit.entry.sites
          : _oneSite(hit.entry.domain),
        product: hit.entry.product || '',
        brand: hit.brand,
        source: hit.entry.source,
        confidence: _brandDomainVerdict(h) ? 'branddomain' : ''
      };
    } else {
      // 字面查不到：huorlong（typo）/ todesk.com.cn（主干==品牌词）这类仍可能被检测链路
      // 认出品牌，交给检测结论回退（typo / branddomain）
      out = _spoofBrandFallback(h);
    }
    _lruPut(_correctCache, h, out, CORRECT_CACHE_MAX);
    return out;
  }

  // 返回 { domain, sites, product, brand, source, confidence } 或 null
  //   domain：第一个主机名级站点（旧调用方只需要一个域名时用它）
  //   sites ：[{ url, host, label, kind }]，kind = 'host' | 'link'，顺序即展示顺序（2026-11-18）
  //   confidence：'' 直出（字面命中官网表）/ 'typo' 错拼推断 / 'branddomain' 主干同名抢注推断
  function resolveCorrectSite(hostname) { return _correctLookup(hostname); }
  // 只要域名（调用方不关心产品名时用这个）
  function resolveCorrectDomain(hostname) {
    const r = _correctLookup(hostname);
    return r ? r.domain : '';
  }

  // 云端补录注入：arr 元素支持三种写法
  //   { product:'…', brands:['huorong'], domain:'huorong.cn' }
  //   { p:'…', b:'huorong', d:'huorong.cn' }        （简写）
  //   'huorong.cn|huorong'                          （字符串：域名|品牌词，多个品牌词空格分隔）
  // ★ 2026-11-18：对象形态新增可选 sites 字段（多官网 / 链接级官网），写法则与内置表一致：
  //   { product:'…', brands:['…'], sites:['a.com', { url:'https://b.com/x', label: '发布页' }] }
  //   给了 sites 就以 sites 为准（domain 可省略）；只给 domain 时按「单站点、主机名级」处理，
  //   与旧数据完全兼容。sites 里全是脏数据时该条进 skipped，而不是硬塞一个空域名。
  // 覆盖语义：云端这份是镜像，每次同步整体替换；空数组等价于「没有云端补录」。
  // 注意：这里**不清空内置表**——两者是不同层级的补充关系，不是同一份名单的两个来源。
  function registerCloudCorrect(arr) {
    EXTRA_CORRECT_MAP.clear();
    _correctSkipped = [];
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) {
        const raw = arr[i];
        let domain = '', brands = [], product = '', sites = null;
        if (typeof raw === 'string') {
          const parts = raw.split('|');
          domain = String(parts[0] || '').trim().toLowerCase();
          brands = String(parts[1] || '').toLowerCase().split(/\s+/);
        } else if (raw && typeof raw === 'object') {
          domain = String(raw.domain || raw.d || '').trim().toLowerCase();
          product = String(raw.product || raw.p || '');
          const b = (raw.brands != null) ? raw.brands : raw.b;
          brands = Array.isArray(b) ? b.slice() : String(b || '').split(/[\s,]+/);
          // 新：显式站点列表优先。空数组视为「没写」，退回 domain，避免一条写错就让整条消失。
          if (Array.isArray(raw.sites) && raw.sites.length) sites = _sitesOf(raw.sites);
        }
        // 旧：只把 domain 当一个主机名字符串清洗；现在改为走统一的站点归一化，
        //     因为「链接级官网」是合法数据，旧写法会把路径截掉。
        // domain = domain.replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
        if (!sites) {
          if (domain) sites = _sitesOf(domain);
        } else if (domain) {
          // 同时写了 sites 与 domain：以 sites 为准，但允许 domain 参与排序（不太可能用到）
          domain = '';
        }
        if (!sites || !sites.length) {
          _correctSkipped.push(String(raw));
          continue;
        }
        // .domain 兼容字段：第一个主机名级站点；全是链接级时退回第一个站点的主机名
        let primary = '';
        for (let s = 0; s < sites.length; s++) {
          if (sites[s].kind === 'host') { primary = sites[s].host; break; }
        }
        if (!primary) primary = sites[0].host;
        let added = 0;
        for (let k = 0; k < brands.length; k++) {
          const token = String(brands[k] || '').trim().toLowerCase();
          if (!token || token.length < 2 || /[*?\s]/.test(token)) continue;
          if (EXTRA_CORRECT_MAP.has(token)) continue;
          // 旧：EXTRA_CORRECT_MAP.set(token, { domain: domain, product: product });
          EXTRA_CORRECT_MAP.set(token, { domain: primary, sites: sites, product: product });
          added++;
        }
        if (!added) _correctSkipped.push(String(primary));
      }
    }
    _correctMerged = null;   // 云端表变了 → 合并表重建
    // 覆盖语义下即使条数相同、内容也可能变了 → 无条件失效
    _correctCache.clear();
    return EXTRA_CORRECT_MAP.size;
  }

  // 诊断：云端补录条目明细 + 被拒条目
  function getCloudCorrectSites() {
    const items = [];
    // 旧：items 里只有 domain，看不出「多官网」这一层
    // EXTRA_CORRECT_MAP.forEach((v, k) => { items.push({ brand: k, domain: v.domain, product: v.product }); });
    EXTRA_CORRECT_MAP.forEach((v, k) => {
      items.push({ brand: k, domain: v.domain, product: v.product, sites: v.sites || [] });
    });
    return { items: items, skipped: _correctSkipped.slice() };
  }



  // ============ UGC 平台白名单（合入自 VirusDetector 的 TrustedPlatforms）============
  // Wiki 农场 / 代码托管 Pages / 静态托管 PaaS / 博客平台等，其子域由用户自由创建。
  // 豁免层级只有一条：跳过「域名仿冒」判定；其余全部规则照常运行。
  // 详见 iocs.js 中 TRUSTED_PLATFORMS 的设计说明。
  const TRUSTED_PLATFORM_SET = new Set((DATA.TRUSTED_PLATFORMS || []).map(d => d.toLowerCase()));
  const _platformCache = new Map();
  function isTrustedPlatform(hostname) {
    return _memoHost(_platformCache, hostname, (h) => _suffixHit(TRUSTED_PLATFORM_SET, h));
  }

  // ============ link classify 结果缓存（性能优化）============
  // 多个 link 检测器（detLinkAnalysis / detCrossDomainDownload / detDirectExec / detCloudDisk /
  // detBrandedExe / hasDownloadLink / detPasswordArchive / detDoubleExt / detLowQuality）会对同一批
  // link 反复调用 DATA.classifyLink（内部 toLowerCase + split + 40+ 次循环）。单次 analyze 内把结果缓存到
  // link 对象的 _class 字段，N 个 link 从约 6N 次调用降到 N 次，判定完全等价。
  function classifyLinkCached(l) {
    if (l && l._class !== undefined) return l._class;
    const c = DATA.classifyLink ? DATA.classifyLink(l && l.href) : 'other';
    if (l) l._class = c;
    return c;
  }

  // ============ 品牌词命中：ASCII 词必须走词边界（根治短词子串误伤）============
  // ⚠️ 2026-08-31 实测暴露的致命缺陷：品牌词原先一律用 indexOf 子串匹配，而
  // BRAND_KEYWORDS 里含大量 2–4 字母短词（ie / tor / qq / jd / word / wps …），
  // 于是任意页面都会「命中品牌词」：
  //   'ie'   命中 v[ie]w / cl[ie]nt / spec[ie]s …
  //   'tor'  命中 edi[tor] / moni[tor] / fac[tor] …
  //   'word' 命中 pass[word] / key[word] …
  // 实测 www.workbuddy.cn 命中 8 个「品牌词」，其中 tor / ie / word 全是子串误伤，
  // 直接推高 brandedExe 与域名仿冒判定。
  //
  // 修复：纯 ASCII 品牌词一律要求词边界（前后不能是字母或数字）；
  //       中文/CJK 品牌词无词边界问题，保持子串匹配。
  const _brandReCache = new Map();
  function _escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function _brandRegex(b) {
    if (_brandReCache.has(b)) return _brandReCache.get(b);
    let re = null;
    // 仅对「纯 ASCII」品牌词启用词边界；含 CJK 的词直接用 indexOf（返回 null 表示走 indexOf）
    if (/^[\x21-\x7E]+$/.test(b)) {
      // 边界定义为「非字母数字」——刻意允许 . - _ / 作为边界，
      // 以便正常命中 wechat-setup.exe、/wps/download、qq_installer 这类真实投递文件名。
      re = new RegExp('(?:^|[^a-z0-9])' + _escapeRe(b.toLowerCase()) + '(?:[^a-z0-9]|$)', 'i');
    }
    _brandReCache.set(b, re);
    return re;
  }
  function brandHit(text, brand) {
    if (!text || !brand || brand.length < 2) return false;
    const re = _brandRegex(brand);
    if (re) return re.test(text);
    return text.indexOf(brand.toLowerCase()) !== -1;
  }

  // ============ 性能：模块级预编译（消除热循环里的重复 toLowerCase / 逐词正则）============
  // 这些关键词列表在 300+ 页面 × 每条链接 的循环里被反复 .toLowerCase()，每次都重新分配字符串。
  // 改为模块加载时预编译一次，热循环只做纯 includes/indexOf。
  const SOCIAL_STRONG_LOWER = (DATA.SOCIAL_ENGINEERING_STRONG || []).map(k => k.toLowerCase());
  const SOCIAL_WEAK_LOWER = (DATA.SOCIAL_ENGINEERING_WEAK || []).map(k => k.toLowerCase());
  const FAKE_OFFICIAL_LOWER = (DATA.FAKE_OFFICIAL || []).map(k => k.toLowerCase());
  const LURE_THEMES_LOWER = (DATA.LURE_THEMES || []).map(k => k.toLowerCase());
  const FAKE_UPDATE_LOWER = (DATA.FAKE_UPDATE_TERMS || []).map(k => k.toLowerCase());
  const FAKE_UPDATE_ORIG = (DATA.FAKE_UPDATE_TERMS || []);

  // 纯 ASCII 品牌词合并为单个「词边界」正则：一次 test 替代「每条链接 × 全量品牌词」的 brandHit 循环，
  // 与逐词 brandHit 判定完全等价（边界规则 `(?:^|[^a-z0-9])…(?:[^a-z0-9]|$)` 一致）。
  const _asciiBrands = (DATA.BRAND_KEYWORDS || []).filter(b => /^[\x21-\x7E]+$/.test(b) && b.length >= 2);
  const _cjkBrands = (DATA.BRAND_KEYWORDS || []).filter(b => !/^[\x21-\x7E]+$/.test(b) && b.length >= 2);
  let _brandCombinedRe = null;
  function _getBrandCombinedRe() {
    if (_brandCombinedRe) return _brandCombinedRe;
    if (_asciiBrands.length) {
      const alt = _asciiBrands.map(b => _escapeRe(b.toLowerCase())).join('|');
      _brandCombinedRe = new RegExp('(?:^|[^a-z0-9])(?:' + alt + ')(?:[^a-z0-9]|$)', 'i');
    }
    return _brandCombinedRe;
  }
  // ⚠️ 2026-11-27 误报治理：下载链接 blob 里「品牌词」与「文件扩展名 / 平台名」会撞车。
  //   实测两例官网官下载页被判危（116 分），其中一条主因就在于此：
  //     · www.libreoffice.org：文件名 LibreOffice_26.8.3_Win_x86-64.msi 的 **.msi 扩展名**
  //       被当成品牌词「msi」（微星），叠加「可执行文件」判据 → 「品牌仿冒安装包」+40 强特征；
  //     · www.onlyoffice.com：.../install/mobile/android/onlyoffice-documents.apk 命中平台名「android」。
  //   两者都不是「第三方站点分发他人品牌安装包」，是纯结构误报。匹配前先抹掉这两类 token：
  //     · **只抹「点 + 扩展名」形式**（.msi）——绝不碰路径段（/msi/）与词内（MSI_Afterburner 仍命中）；
  //     · 平台/系统名不参与「品牌安装包」判定（android 不是可被仿冒的软件品牌）。
  //   告警文案仍用原始 text，不影响可读性。
  const _BRAND_BLOB_EXT_RE = /\.(?:msi|msix|msixbundle|exe|apk|apks|xapk|dmg|pkg|deb|rpm|zip|rar|7z|tar|gz|tgz|bz2|xz|iso|jar|crx|xpi|vsix|cab|appimage)(?![a-z0-9])/gi;
  const _BRAND_BLOB_PLATFORM_RE = /(?:^|[^a-z0-9])(?:android|ios|ipados|windows|linux|macos|osx|darwin|ubuntu|debian|centos|fedora|arm64|x86|x64|amd64|win32|win64)(?=[^a-z0-9]|$)/gi;
  function _cleanBrandBlob(s) {
    return String(s || '').replace(_BRAND_BLOB_EXT_RE, ' ').replace(_BRAND_BLOB_PLATFORM_RE, ' ');
  }
  // 一次判定 blob（已小写）是否含任意品牌词。返回 Boolean，供维度快速早退。
  function blobHasBrand(blob) {
    const re = _getBrandCombinedRe();
    if (re && re.test(blob)) return true;
    for (const b of _cjkBrands) if (blob.indexOf(b) !== -1) return true;
    return false;
  }
  // 仅在已确认命中时调用（命中极少），回查具体品牌词用于告警文案，成本可忽略。
  function _matchedBrand(blob) {
    const re = _getBrandCombinedRe();
    if (re) for (const b of _asciiBrands) if (brandHit(blob, b)) return b;
    for (const b of _cjkBrands) if (blob.indexOf(b) !== -1) return b;
    return '';
  }

  // ============ 可信文件分发平台判定（GitHub Releases / 官方 CDN / 包管理器）============
  // 用途：这些平台上的 .exe/.zip 直链是开源软件与厂商官方分发的常态，
  // 不应因「页面有 exe 直链」而给风险分。
  const TRUSTED_DL_SET = new Set((DATA.TRUSTED_DOWNLOAD_HOSTS || []).map(d => d.toLowerCase()));
  const _trustedDlCache = new Map();
  function isTrustedDownloadHost(host) {
    return _memoHost(_trustedDlCache, host, (h) => _suffixHit(TRUSTED_DL_SET, h));
  }
  // 从链接对象取 host（优先用采集时带的 hostname，否则从 href 解析）
  function _linkHost(l, pageHost) {
    if (l && l.hostname) return String(l.hostname).toLowerCase();
    const href = (l && l.href) || '';
    const m = href.match(/^https?:\/\/([^/:?#]+)/i);
    if (m) return m[1].toLowerCase();
    return (pageHost || '').toLowerCase(); // 相对链接 → 同站
  }

  // ============ 注册域名 / 站点主品牌标签（eTLD+1 & SLD）============
  // ⚠️ 2026-10-27 误报治理（引入「站点身份」概念）：此前「域名仿冒 / 跨域分发 /
  // 以品牌名义下载」等维度只做「标签==品牌词」或「完整 hostname 比对」，无法区分
  // 「品牌方自家站点」与「仿冒品牌方」。于是 drweb.cn / kaspersky.com.cn 自家官网、
  // 及其自有 CDN（dl.kaspersky.com）被当成仿冒 / 跨域分发。以下两个函数给出
  // 「注册域名(eTLD+1)」与「二级标签(主品牌)」，用于把「品牌方自己的域名 / 同品牌主机」
  // 识别为同组织，不再误判。
  const _MULTI_PART_SUFFIX = new Set([
    'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'co.cn', 'ac.cn', 'go.cn',
    'com.hk', 'com.tw', 'com.mo', 'org.hk', 'net.hk', 'co.uk', 'org.uk', 'me.uk',
    'com.au', 'co.jp', 'or.jp', 'ne.jp', 'com.br', 'co.za', 'com.sg', 'com.my'
  ]);
  function getRegistrableDomain(host) {
    let h = (host || '').toLowerCase().replace(/^www\./, '');
    const labels = h.split('.');
    if (labels.length <= 2) return labels.join('.');
    const last2 = labels.slice(-2).join('.');
    if (_MULTI_PART_SUFFIX.has(last2)) return labels.slice(-3).join('.');
    return labels.slice(-2).join('.');
  }
  function getSiteBrandLabel(host) {
    const reg = getRegistrableDomain(host);
    const labels = reg.split('.');
    return labels.length >= 2 ? labels[0] : reg;
  }
  // ============ 公共后缀（public suffix）============
  // 域名中「由注册局统一分配、站点无法自行选择」的部分：TLD（com / cn / live / top …）
  // 与二级后缀（com.cn / co.uk …）。
  // ⚠️ 2026-10-29 实测误报（btsow.live 被判「域名仿冒官方品牌」）：
  //   detectSpoof 此前把 **TLD 标签**也当作"域名段"参与品牌匹配，
  //   而 live 又恰好是从 live.com 自动派生的品牌词 ⇒
  //   「后缀字段」被当成「品牌名字段」匹配 ⇒ 字段乱匹配 ⇒ 普通域名被误判仿冒（STRONG +60）。
  //   正确语义：仿冒品牌只可能发生在**站点自有标签**上，后缀由注册局统一发放，永远不可能被仿冒。
  function getPublicSuffix(host) {
    const reg = getRegistrableDomain(host);
    const labels = reg.split('.');
    return labels.length >= 2 ? labels.slice(1).join('.') : '';
  }

  // ============ 「品牌词专有性」闸门（2026-10-29 字段乱匹配治理）============
  // BRAND_GENERIC_WORDS = 通用英文词 / 行业词 / 廉价 TLD 等**非专有词**。
  // 这些词即使是官方域的主标签（live.com → live、tool.lu → tool、code.org → code、
  // book.com → book、china.com → china），也**不是"可被仿冒的品牌"**，
  // 不得进入品牌词表参与域名仿冒判定，否则 xxx.live / tool.xxx / code.top
  // 这类普通域名会因「域名段精确匹配」被误判为仿冒（STRONG +60）。
  const _SPOOF_GENERIC = new Set(
    (DATA.BRAND_GENERIC_WORDS || []).map(w => String(w).toLowerCase())
  );
  function _isGenericBrandWord(w) {
    return _SPOOF_GENERIC.has(String(w || '').toLowerCase());
  }

  // ============ 通用行业缩写：只豁免「裸域」这一种形态（2026-11-24）============
  // 与上面的通用词表不同：这些词**保留在品牌词表里**，因为「品牌词 + 词缀 / 子域」
  // 仍是有效的仿冒形态（erp-login.xxx.top、erp.evil.com 都要能命中段匹配）；
  // 但当一个域名**整个主干就是这一个词**（erp.com / www.erp.com / erp.com.cn）时，
  // 「段 == 品牌词」不构成任何仿冒证据：缩写本身没有专有性，做 ERP 的公司注册 erp.com
  // 是最自然的用法，仿冒者也不会拿一个通用缩写当仿冒目标（没有"官方"可冒充）。
  // 实测（tools/test-brand-variant.js 第 14 节）：品牌词表中落入这一格的只有 erp；
  //   pdf 早已被「通用词表」整体剔除；msi 虽是缩写但同时是真实品牌名（微星 / Windows 安装包），
  //   故意不收 —— 裸域 msi.net 仍按仿冒 60 分处理。
  // 新增品牌词后若与下表撞上，会立即体现为「裸域不再计 60 分」，可用同一节测试发现。
  const _GENERIC_ABBR = new Set([
    'erp', 'crm', 'hrm', 'ehr', 'oa', 'mes', 'wms', 'plm', 'bpm', 'srm', 'scm', 'aps', 'mrp',
    'pdm', 'pos', 'mis', 'bi', 'cms', 'ecm', 'saas', 'paas', 'iaas', 'vpn', 'sdk', 'ide', 'api'
  ]);

  // 仅取 ASCII、长度≥4 的品牌词作为「可识别的主品牌标签」，避免 qq / jd 等超短词
  // 或中文品牌词造成的边界误判；短品牌（qq 等）仍由 OFFICIAL_DOMAINS 兜底。
  // 通用词（live / tool / office / pdf …）一并剔除：它们不构成"品牌方自有站点"的证据。
  const _BRAND_LABEL_SET = new Set(
    (DATA.BRAND_KEYWORDS || []).map(b => b.toLowerCase())
      .filter(b => /^[a-z0-9-]{4,}$/.test(b) && !_isGenericBrandWord(b))
  );

  // ============ 中国境内后缀族（跨注册局 → 域名主干不构成所有权证据）============
  // ⚠️ 2026-11-05 实测漏报（todesk.com.cn 未判仿冒，而 todesk.cn.com 判 124 分）：
  //   下方「品牌方自有站点」豁免原先把「注册域主干恰好等于品牌词」当成**所有权证据**。
  //   该推定只在**同一注册局内**成立：todesk.com 若已被他人抢注，ToDesk 就拿不到它；
  //   但 todesk.com 属于 .com 注册局、todesk.com.cn 属于 .cn 注册局，
  //   ToDesk 持有前者与「谁能注册后者」毫无关系 —— 任何人花几十元就能拿到 todesk.com.cn。
  //   而国内用户天然把 xxx.com.cn 当成「官方中国站」，这正是银狐最爱的仿冒形态。
  //   旧的廉价后缀黑名单（tk/ml/xyz/top…）恰好漏掉了 cn 系，于是 todesk.com.cn 被当成
  //   品牌方自有站点 ⇒ 域名仿冒 / 缺备案号 / 假冒官方话术 三个维度同时弃权 ⇒ 只剩 18 分 ⇒ 漏报。
  //   修复：cn 系后缀上的「主干 == 品牌词」只算**候选身份**，必须另有所有权佐证
  //   （权威 ICP 备案库确认本域名确有备案，或官方域名表本就登记了该品牌在同后缀上的域名）。
  const _CN_FAMILY_SUFFIX = new Set([
    'cn', 'com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'ac.cn', 'co.cn',
    'com.hk', 'com.tw', 'com.mo'
  ]);
  function _isCnFamilySuffix(suffix) {
    return !!suffix && _CN_FAMILY_SUFFIX.has(String(suffix).toLowerCase());
  }
  // 品牌 → 官方域名表里已登记过的「中国境内后缀」集合
  // （例：OFFICIAL_DOMAINS 含 lenovo.com.cn ⇒ lenovo 在 com.cn 上的站点属于已核实官网）。
  const _brandCnSuffixes = new Map();
  // 旧：for (const _od of (DATA.OFFICIAL_DOMAINS || [])) {   ← 同上，只认精确条目
  for (const _od of OFFICIAL_EXACT_LIST) {
    const _oreg = getRegistrableDomain(_od);
    const _olb = _oreg.split('.');
    if (_olb.length < 2) continue;
    const _osuf = _olb.slice(1).join('.');
    if (!_isCnFamilySuffix(_osuf)) continue;
    const _osld = _olb[0];
    if (!_osld || _osld.length < 4) continue;
    if (!_brandCnSuffixes.has(_osld)) _brandCnSuffixes.set(_osld, new Set());
    _brandCnSuffixes.get(_osld).add(_osuf);
  }

  // ============ 「品牌方自家站点」判定 ============
  // 判据（任一成立，均属不可伪造的所有权证据）：
  //   ① 域名命中人工维护的官方域名表（isOfficialDomain）；
  //   ② 注册域名的二级标签**恰好等于**已知品牌词，且后缀是品牌方会用的常规后缀 ——
  //      drweb.cn 的 SLD 就是 drweb，kaspersky.com.cn 的 SLD 就是 kaspersky。
  //      ⚠️ ② 在 cn 系后缀上只是**候选身份**（见上），需 ICP 备案佐证后才成立。
  // 用途：这类站点上「缺备案号」「以品牌名义提供下载」「外链分散」等维度天然不成立，
  // 应在这些**与站点身份相关**的维度上弃权；但载荷级证据（可疑文件名 / 运行时取链 /
  // 混淆脚本 / 已知投递域名）一律照常参与判定——官网被入侵挂马时仍能被拦下。
  //
  // ⚠️ 后缀白名单不可省：只看「SLD == 品牌词」会把 kaspersky.xyz / drweb.top 这类
  //    几块钱就能注册的仿冒域一并豁免（上一版即存在此缺口）。品牌方的地区站只会用
  //    com/net/org 或 ccTLD（含 com.cn 这类二级后缀），而滥用集中在 tk/ml/ga/cf/gq/
  //    cc/pw/ws/su/top/xyz 等后缀上。若品牌确实注册了其它后缀，把它加进 OFFICIAL_DOMAINS
  //    走 ① 号通道即可。
  //    ⚠️ 2026-11-05：cn 系后缀例外——它们同样「几块钱就能注册」，只是贵一点，
  //    且是银狐最主要的仿冒后缀，故在 _brandSelfVerdict 里额外要求 ICP 备案佐证（见上）。
  const _ABUSED_SUFFIX = new Set(['tk', 'ml', 'ga', 'cf', 'gq', 'cc', 'pw', 'ws', 'su', 'cm', 'top', 'xyz', 'buzz', 'cyou', 'icu', 'rest', 'sbs', 'cfd']);
  // 廉价/批量注册 TLD 黑名单（复用 iocs.js 的 SUSPICIOUS_TLDS，避免两张表各自维护）
  const _CHEAP_TLD = new Set((DATA.SUSPICIOUS_TLDS || []).map(t => String(t).toLowerCase()));
  // ⚠️ 2026-10-30 误报治理（adguard.info 被判「仿冒 AdGuard」）：
  //   原判据是一张**正向白名单** { com | net | org | 两字母 ccTLD | com.xx }，
  //   于是品牌方自己的**备用域名**只要换了个没进白名单的 TLD，就会被打成仿冒：
  //     adguard.info ← AdGuard 官方知识库（官方域表里只有 adguard.com/.org/.net）
  //     ⇒ 段精确匹配命中派生品牌词 adguard ⇒ 判「域名仿冒官方品牌」(STRONG +60)
  //   现实里厂商持有多个后缀是常态（.info / .io / .dev / .app / .wiki / .cloud …），
  //   把它们一概当成仿冒就是纯误报。
  //   改为**反向判据**：只要后缀不在「滥用后缀」与「廉价 TLD」两张黑名单里，
  //   且二级标签恰好等于品牌词 ⇒ 视为品牌方自有站点。
  //   两张黑名单已覆盖黑产实际使用的绝大多数后缀（top/xyz/live/shop/vip/online/
  //   click/link/icu/cyou/buzz/work/stream/download/loan/…），
  //   因此 kaspersky.xyz / drweb.top / microsoft.live 这类真仿冒仍照常判危。
  function _isReputableSuffix(suffix) {
    if (!suffix) return false;
    if (_ABUSED_SUFFIX.has(suffix)) return false;
    if (suffix === 'com' || suffix === 'net' || suffix === 'org') return true;
    // 二级后缀（com.cn / co.uk / com.hk …）：看最后一段
    const last = suffix.split('.').pop();
    if (_ABUSED_SUFFIX.has(last)) return false;
    if (_CHEAP_TLD.has(last)) return false;
    // 两字母国家/地区顶级域（cn / jp / de / uk …）或常见的 com.xx 地区结构
    if (/^[a-z]{2}$/.test(last) || /^com\.[a-z]{2}$/.test(suffix)) return true;
    // 其余非黑名单的通用顶级域（info / io / dev / app / wiki / cloud / edu / gov …）
    return /^[a-z]{3,}$/.test(last);
  }
  // 判定「注册域主干恰好是品牌词」这一身份候选，并给出该证据链是否可独立成立。
  // 返回 { sld, suffix, needIcp } 或 null：
  //   needIcp=true ⇒ 该候选跨了注册局（cn 系后缀且官方域名表未登记同后缀域名），
  //                  名字本身不构成所有权证据，必须另有 ICP 备案佐证才能豁免。
  function _brandSelfVerdict(hostname) {
    const reg = getRegistrableDomain(hostname);
    const labels = reg.split('.');
    if (labels.length < 2) return null;
    const sld = labels[0];
    const suffix = labels.slice(1).join('.');
    if (!sld || !suffix) return null;
    // 词库与仿冒判定同源：人工品牌词表 + 由官方域派生的品牌词（adguard 等），
    // 否则 adguard.info 这类品牌方备用域名会因「派生词命中」被判仿冒（2026-10-30 治理）。
    const known = _BRAND_LABEL_SET.has(sld) || (_SPOOF_KW_SET.has(sld) && sld.length >= 4);
    if (!known) return null;
    // ★ 2026-12-14：本表品牌只持有一个官网，同 SLD 的其它后缀是抢注而非「备用域」。
    //   放行会让 tbtool.com / tbtool.net 直接漏检（实测），因此不进入自持豁免。
    //   官方域名本身在此之前就被 _spoofExempt 的 OFFICIAL_SET 放走了，不受影响。
    if (_SOLE_DOMAIN_BRANDS.has(sld)) return null;
    if (!_isReputableSuffix(suffix)) return null;
    let needIcp = false;
    if (_isCnFamilySuffix(suffix)) {
      const listed = _brandCnSuffixes.get(sld);
      needIcp = !(listed && listed.has(suffix));
    }
    return { sld: sld, suffix: suffix, needIcp: needIcp };
  }
  // 纯 hostname 版本（没有页面 / 备案上下文）：只有「同注册局证据」才算自有站点。
  // 跨注册局的候选身份一律不放行——留给带上下文的 _isBrandSelfSiteData(data) 用 ICP 佐证，
  // 绝不在这里凭名字直接豁免（这正是 todesk.com.cn 漏报的口子）。
  function isBrandSelfSite(hostname) {
    const h = String(hostname || '').toLowerCase().replace(WWW_RE, '');
    if (!h) return false;
    return _memoHost(caches.brandSelf, h, function (x) {
      if (isOfficialDomain(x)) return true;
      const v = _brandSelfVerdict(x);
      return !!(v && !v.needIcp);
    });
  }
  // 带上下文版本：跨注册局候选身份可用「确有 ICP 备案」佐证（备案需实名 + 审核 + 留痕，
  // 银狐一次性投递域名基本不会去备案；kaspersky.com.cn / drweb.cn 这类真实地区站均有备案）。
  function _isBrandSelfSiteData(data) {
    if (!data) return false;
    const h = String(data.hostname || '').toLowerCase().replace(WWW_RE, '');
    if (!h) return false;
    if (isOfficialDomain(h)) return true;
    const v = _brandSelfVerdict(h);
    if (!v) return false;
    return !v.needIcp || _icpCorroborated(data);
  }

  // ============ 前端渲染未完成识别（SPA 骨架页护栏）============
  // ⚠️ 2026-08-31 定位到的**架构级误报根因**：
  // content script 以 run_at=document_start 注入、DOMContentLoaded 即开始分析。
  // 对 React / Vue 等前端渲染站点，此刻 DOM 仍是骨架（<div id="app"></div>），
  // 于是被「代码工程化低 +40」「低质量/AI生成痕迹 +25」判定为手搓模板站。
  // 实测：www.ghxi.com DOM=30 正文=1 字、www.workbuddy.cn DOM=58 正文=1 字 —— 均因此被判 danger。
  //
  // 判据：DOM 少 + 正文近乎空 + 却具备现代前端工程特征（挂载点 / module 脚本 /
  //       带 hash 的 bundle 文件名 / 大量外部资源）→ 页面只是「还没渲染完」，
  //       而非「粗制滥造」，这两个维度必须弃权而不是加分。
  function _isUnrendered(data) {
    if (data._unrenderedCache !== undefined) return data._unrenderedCache;
    const m = data.metrics || {};
    const elem = m.domElementCount || 0;
    const textLen = m.textLength || 0;
    let unrendered = false;
    // 骨架特征：DOM 稀疏且几乎没有可读正文
    if (elem < 150 && textLen < 400) {
      const html = data._lowerHtml || (data.html || '').toLowerCase();
      const hasMountPoint = /<div[^>]+id=["'](?:app|root|__next|__nuxt|main)["']/.test(html);
      const hasModuleScript = /<script[^>]+type=["']module["']/.test(html);
      // webpack / vite / rollup 产物：文件名带内容 hash（如 index-4f3a9c2b.js、app.8f2e1d.css）
      const hasHashedBundle = /[/-][a-z0-9_]*[.-][a-f0-9]{8,}\.(?:js|css|mjs)/.test(html);
      const hasBundlerHint = /(?:webpack|vite|__next_data__|nuxt|_app-|chunk-|runtime~)/.test(html);
      const manyExternalRes = (m.externalResourceCount || 0) >= 8;
      if (hasMountPoint || hasModuleScript || hasHashedBundle || hasBundlerHint || manyExternalRes) {
        unrendered = true;
      }
    }
    data._unrenderedCache = unrendered;
    return unrendered;
  }

  // ============ 内容型站点识别（正文充实、链接繁多的真实运营站）============
  // 用途：老牌论坛 / 资讯站 / 软件目录站会自然存在少量安装包链接，
  // 这属正常业态，不该与「只有一个下载按钮的空壳投递页」同等计分。
  function _isContentRichSite(data) {
    const m = data.metrics || {};
    const links = (data.links || []).length;
    return (m.textLength || 0) >= 2500 && (m.domElementCount || 0) >= 400 && links >= 40;
  }

  // ============ 资源引用总数（工程化程度的正确度量）============
  // ⚠️ 2026-08-31：metrics.externalResourceCount 只统计【跨域】资源，衡量的是
  // 「用了多少第三方 CDN」，与「页面工程化程度」无关。把 CSS/JS/图片全部同域自托管的
  // 站点（蓝奏云、大量政企站、自建站）该值恒为 0，却被判成「页面简陋 / 外部资源极少」。
  // 因此改用 metrics.resourceCount（同域 + 跨域的资源引用总数）判定「资源极少」；
  // 旧版采集数据不含该字段时回退到跨域计数，保持向后兼容。
  function _resCount(m) {
    if (!m) return 0;
    return (typeof m.resourceCount === 'number') ? m.resourceCount : (m.externalResourceCount || 0);
  }

  // ============ 域名仿冒检测 ============
  // ⚠️ 系统性补全（2026-08-31）：SPOOF_KEYWORDS 原本只取 BRAND_KEYWORDS，
  // 但 #341 把上千官方品牌域补进 OFFICIAL_DOMAINS 却没同步品牌词到 BRAND_KEYWORDS，
  // 导致这些品牌被仿冒时（如 go0gle.top / amaz0n-account.top / icloud-apple.top）漏报。
  // 修复：把每个官方域「紧邻 TLD 的主标签」自动并入仿冒词库（长度≥4 且非通用子域词），
  // 使「官方域 ↔ 仿冒词」始终同源——新增官方域即自动获得仿冒防护，不再依赖手工补词。
  const _SPOOF_STOP = new Set([
    'pages', 'www', 'dev', 'app', 'web', 'mail', 'api', 'cdn', 'img', 'blog', 'shop', 'static',
    'mobile', 'ns', 'smtp', 'pop', 'ftp', 'admin', 'test', 'stage', 'm', 's', 's3', 'vpn', 'w'
  ]);
  const _officialBrandTokens = [];
  // 旧：for (const d of (DATA.OFFICIAL_DOMAINS || [])) {   ← 会把通配条目的 `*media` 当品牌词
  for (const d of OFFICIAL_EXACT_LIST) {
    const _labels = String(d).toLowerCase().split('.');
    if (_labels.length < 2) continue;
    const _brand = _labels[_labels.length - 2]; // 紧邻 TLD 的标签：google.com→google、mail.google.com→google
    // ⚠️ 2026-10-29：必须再过一道「专有性闸门」。
    //   OFFICIAL_DOMAINS 混入了大量第三方站点（tool.lu 吾爱破解工具站、code.org、
    //   book.com、live.com…），它们的 SLD 是**普通名词**而非品牌；
    //   若不剔除，派生词就会变成"品牌名"，导致 tool.xxx / code.top / xxx.live
    //   这类普通域名命中「域名段精确匹配品牌词」而被误判仿冒。
    if (_brand && _brand.length >= 4 && !_SPOOF_STOP.has(_brand) && !_isGenericBrandWord(_brand)) {
      _officialBrandTokens.push(_brand);
    }
  }
  const SPOOF_KEYWORDS = [...new Set(
    (DATA.BRAND_KEYWORDS || []).map(k => k.toLowerCase()).concat(_officialBrandTokens)
  )].filter(k => !_isGenericBrandWord(k)).sort((a, b) => b.length - a.length);
  // 仿冒词库的 Set 视图：供 detectSpoof 做 O(1) 的「SLD 是否等于某品牌词」判定
  // （2026-10-30：品牌方自有域名豁免需要与仿冒词库同源）。
  const _SPOOF_KW_SET = new Set(SPOOF_KEYWORDS);
  // ============ 词根型品牌词（2026-12-14）============
  // 数据在 data/brands.js 的 BRAND_ROOT_QUALIFIERS：`{ 词根: [限定词…] }`。
  // 语义（与数据侧注释一致）：词根**单独不构成仿冒证据**，只有「词根 + 限定词」才算。
  //   tuba.com / tubatu.com（土巴兔）/ tubemate.net —— 一律放过；
  //   tubapro / tubaapp / tubatool / tubatoolbox / tubaw —— 判仿冒。
  // 为什么不能靠「通用词闸门」（BRAND_GENERIC_WORDS）解决：那个表是「一律不参与判定」，
  //   而这里要的是「参与判定但必须是拼接形态」，是两套语义，混用会把真仿冒一起放掉。
  const _QUAL_RULES = (() => {
    const src = (DATA.BRAND_QUALIFIER_RULES && typeof DATA.BRAND_QUALIFIER_RULES === 'object')
      ? DATA.BRAND_QUALIFIER_RULES : {};
    const out = { roots: new Map(), tails: new Map() };
    for (const k of Object.keys(src)) {
      const v = src[k] || {};
      const quals = (Array.isArray(v.quals) ? v.quals : [])
        .map(q => String(q).toLowerCase()).filter(Boolean)
        .sort((a, b) => b.length - a.length);   // 最长优先，gongjuxiang 先于 gongju
      if (!k || !quals.length) continue;
      // bare:'none' ⇒ 词根（裸用不算仿冒）；其余（含缺省）⇒ 完整品牌词（裸用照常算仿冒）
      (v.bare === 'none' ? out.roots : out.tails).set(String(k).toLowerCase(), quals);
    }
    return out;
  })();
  const _BRAND_ROOTS = _QUAL_RULES.roots;
  const _BRAND_TAILS = _QUAL_RULES.tails;
  // 「单一官网」品牌：同 SLD 的其它后缀不再算品牌方自有站点（见 data/brands.js）
  const _SOLE_DOMAIN_BRANDS = new Set(
    (Array.isArray(DATA.BRAND_SOLE_DOMAINS) ? DATA.BRAND_SOLE_DOMAINS : [])
      .map(x => String(x).toLowerCase()).filter(Boolean)
  );

  // 编辑距离 typo 检测只处理「手工精选」品牌词（长度 ≥5），【不含】从官方域自动派生的词：
  // 派生词含 gmail/outlook 等常见词，会对 mail/login 等常见标签产生编辑距离 1 的误判
  // （mail ↔ gmail），造成海量误报。派生词的仿冒防护由「段匹配 + 子串（含形近归一化）」覆盖，
  // 已足够拦截 go0gle/amaz0n 等形近仿冒。
  // ⚠️ 2026-10-29：同样过滤通用词（office365 之类**产品名**保留，它们确属可仿冒品牌）。
  // ★ 2026-12-14：再剔除「词根型」品牌词（tuba）—— 编辑距离分支对 4~5 字符的常用词根
  //   毫无约束力（tuba ↔ tubu / tubas 全在距离 1 内），词根只准走限定词规则。
  const SPOOF_KEYWORDS_LONG = (DATA.BRAND_KEYWORDS || [])
    .map(k => k.toLowerCase()).filter(k => k.length >= 5 && !_isGenericBrandWord(k) && !_BRAND_ROOTS.has(k));


  // ============ 通用词品牌：只保留「官方域整串嵌入」这一条规则============
  // 通用词（live / tool / code / book / china …）没有专有性：出现在域名主干里完全合法，
  // 因此不能参与「段精确匹配」（否则 btsow.live / tool.lu / code.top 全被误杀）。
  // 但把**品牌方的官方域整段照抄**塞进一个更长的域名里（live.com.evil.top）
  // 是典型仿冒手法 —— 这类品牌改用一条高置信度规则兜底：
  //   「官方域整串出现在域名中、且其后仍跟着一段独立域名」→ 判仿冒。
  // 说明：因通用词被移出品牌词表，若无此规则，live.com.evil.top / code.org.evil.top
  //       这类"整段照抄"会从"能判仿冒"退化为"漏报"，属于治理引入的回归，必须补上。
  const _GENERIC_OFFICIAL_DOMAINS = [];
  // 旧：for (const d of (DATA.OFFICIAL_DOMAINS || [])) {   ← 会把通配条目的 `*media` 当品牌词
  for (const d of OFFICIAL_EXACT_LIST) {
    const _labels = String(d).toLowerCase().split('.');
    if (_labels.length < 2) continue;
    const _sld = _labels[_labels.length - 2];
    if (_sld && _isGenericBrandWord(_sld)) _GENERIC_OFFICIAL_DOMAINS.push(String(d).toLowerCase());
  }

  // ============ 子串/去连字符仿冒的「词边界」护栏（2026-10-27 误报治理）============
  // 实测根因：B 类（标签含品牌词子串）与去连字符检测把「品牌词埋在更长语义标签里」的情形
  // 一律判仿冒，导致大量合法域名被误杀，例如：
  //   myoffice365site.com  → 'office' 子串命中（实则 "my office 365 site" 正常企业站）
  //   product2024demo.com  → 同上
  // 真正的仿冒标签通常是「品牌词 + 词缀/数字」（office365 / office-cn / taoba0-shop），
  // 品牌词占标签主体或剔除首尾数字与已知词缀后所剩为空。
  // 护栏：子串命中须满足以下任一，否则视为「品牌词恰好是长词的一部分」而放过：
  //   ① 品牌词长度 ≥ 标签长度 60%（占主体）；
  //   ② 去掉品牌词后，首尾仅剩数字串与已知仿冒词缀（剥离后即空）。
  const _SPOOF_AFFIX = new Set([
    'cn', 'com', 'net', 'org', 'app', 'official', 'login', 'download', 'update', 'vip',
    'online', 'secure', 'security', 'service', 'mail', 'web', 'cloud', 'pay', 'bank',
    'club', 'top', 'shop', 'site', 'pro', 'plus', 'group', 'china', 'hd', 'tv', 'live',
    'x', '2024', '2025', '2026', '365', 'official'
  ]);
  function _stripSpoofAffix(rem) {
    let changed = true;
    const affixes = [..._SPOOF_AFFIX].sort((a, b) => b.length - a.length);
    while (changed) {
      changed = false;
      for (const a of affixes) {
        // 旧（严格大于）：rem 与词缀**等长**时整段剥不掉 —— `deepseekcn` 去掉品牌词后剩 "cn"，
        //   `"cn".length(2) > "cn".length(2)` 为 false，于是永远判不干净，只剩 45 分的变体分。
        //   这正是「品牌词 + 完整词缀」（deepseekcn / deepseekapp / deepseekvip / taobaocn）漏检的根因。
        // if (rem.length > a.length && rem.startsWith(a)) { rem = rem.slice(a.length); changed = true; }
        // else if (rem.length > a.length && rem.endsWith(a)) { rem = rem.slice(0, rem.length - a.length); changed = true; }
        // 新（允许等长）：等长说明去掉品牌词后**只剩一个词缀**，是「品牌词 + 词缀」最纯的形态。
        //   剥成空串后循环自然结束，不会无限循环。
        if (rem.length >= a.length && rem.startsWith(a)) { rem = rem.slice(a.length); changed = true; }
        else if (rem.length >= a.length && rem.endsWith(a)) { rem = rem.slice(0, rem.length - a.length); changed = true; }
      }
    }
    return rem.replace(/^[.\-_]+/, '').replace(/[.\-_]+$/, '');
  }
  // ============ 词根型品牌词的「限定词」判定（2026-12-14）============
  // 与 _substrSpoofOK 并列的第二种判据，两者不互相调用：
  //   _substrSpoofOK    —— 完整品牌词（tbtool）：去掉品牌词后剩数字/词缀即可；
  //   _rootQualifiedOK  —— 词根（tuba）：去掉词根后必须是「限定词拼接 + 数字」，且不允许为空。
  //     ⚠️ 「为空」正是两者的关键差别：裸词根（tuba.com）不是仿冒证据，
  //        而完整品牌词裸用（tbtool.com）本身就是抢注 —— 语义不同，不能共用一条函数。
  // 限定词拼接用「最长优先」的贪心切分：gongjuxiang = gongju + xiang 不会因为先吃到 gongju 就失败，
  //   因为表里同时有 gongjuxiang（11 字符）与 gongju（6 字符），长词先匹配即成功。
  //   切不动（tubatu → tu / tubemate → mate / tuba.com 的空串）一律返回 false，宁可漏也不误伤。
  function _qualJoinedOK(rem, quals) {
    let s = String(rem || '').toLowerCase().replace(/[-_]/g, '');
    s = s.replace(/[0-9]+/g, '');            // 数字只是版本号 / 年份，不影响判定
    if (!s) return false;                    // 裸词根 → 不是仿冒证据
    let guard = 0;
    while (s && guard++ < 8) {               // 限定词最多 8 段，防止拼接过长时死循环
      let hit = '';
      for (let i = 0; i < quals.length; i++) {
        if (s.indexOf(quals[i]) === 0) { hit = quals[i]; break; }
      }
      if (!hit) return false;
      s = s.slice(hit.length);
    }
    return s === '';
  }
  // text 可以是单个域名标签，也可以是完整主机名（官网表解析传的是主机名）。
  // 左侧只接受「标签开头」或「-/_ 分隔」—— 与品牌词子串判定的边界口径保持一致，
  // 避免 stubapro（前面粘了别的词）被当成 tuba 的仿冒。
  function _rootQualifiedOK(text, kw) {
    const quals = _BRAND_ROOTS.get(kw) || _BRAND_TAILS.get(kw);
    if (!quals || !text || !kw) return false;
    const labels = String(text).toLowerCase().split('.');
    for (let i = 0; i < labels.length; i++) {
      const lb = labels[i];
      let at = lb.indexOf(kw);
      while (at !== -1) {
        const left = at === 0 ? '' : lb.charAt(at - 1);
        if (at === 0 || left === '-' || left === '_') {
          const rem = lb.slice(0, at) + lb.slice(at + kw.length);
          if (_qualJoinedOK(rem, quals)) return true;
        }
        at = lb.indexOf(kw, at + 1);
      }
    }
    return false;
  }
  // 子串类分支的统一入口：词根走限定词判据，其余品牌词走原来的「去掉品牌词剩词缀」判据。
  function _kwSubstrOK(label, kw) {
    if (_BRAND_ROOTS.has(kw)) return _rootQualifiedOK(label, kw);
    // 完整品牌词：原判据（去掉品牌词剩数字/通用词缀）**或**本品牌的限定词拼接
    //   —— 后者只为补漏（tbtoolbox / tbtoolxz），不改变原有命中面。
    return _substrSpoofOK(label, kw) || _rootQualifiedOK(label, kw);
  }
  function _substrSpoofOK(label, kw) {
    if (!label || !kw) return false;
    // 仅当「去掉品牌词后，首尾只剩数字串与已知仿冒词缀（剥离后即空）」才视为仿冒，
    // 避免品牌词仅占一部分、却被更长语义词包裹的合法域名被误判：
    //   myoffice365site → 去 office365 剩 "mysite" → 非纯词缀 → 放过
    //   office365cn      → 去 office365 剩 "cn"    → 词缀 → 仿冒（典型）
    //   office365app     → 去 office365 剩 "app"   → 词缀 → 仿冒（典型）
    // 仿冒标签通常是「品牌词 + 数字/词缀」，品牌词占满标签主体；本函数据此区分。
    const idx = label.indexOf(kw);
    if (idx === -1) return false;
    let rem = label.slice(0, idx) + label.slice(idx + kw.length); // 去掉品牌词
    rem = rem.replace(/^[0-9]+/, '').replace(/[0-9]+$/, '');     // 剥离首尾数字串
    rem = _stripSpoofAffix(rem);                                 // 剥离首尾已知词缀
    return rem.length === 0;
  }

  // 编辑距离：一维滚动数组实现（原实现每次调用都分配 (m+1)×(n+1) 的二维数组，
  // 在「品牌词 × 域名标签」的双层循环里造成大量短命对象分配）。返回值完全等价。
  const _levRow = [];
  function _levenshtein(a, b) {
    const la = a.length, lb = b.length;
    if (la === 0) return lb;
    if (lb === 0) return la;
    const row = _levRow;
    for (let j = 0; j <= la; j++) row[j] = j;
    for (let i = 1; i <= lb; i++) {
      let prevDiag = row[0];
      row[0] = i;
      const bi = b.charCodeAt(i - 1);
      for (let j = 1; j <= la; j++) {
        const tmp = row[j];
        const cost = (a.charCodeAt(j - 1) === bi) ? 0 : 1;
        let v = prevDiag + cost;
        const del = row[j] + 1, ins = row[j - 1] + 1;
        if (del < v) v = del;
        if (ins < v) v = ins;
        row[j] = v;
        prevDiag = tmp;
      }
    }
    return row[la];
  }

  // 最长公共前缀 / 后缀长度：用于编辑距离 typo 的护栏，
  // 仅当首尾共有足够字符时才认作「同一词 typo」，避免无语义两词被误判（参原作 S5）。
  function _lcp(a, b) { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; }
  function _lcs(a, b) { let i = 0; while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++; return i; }

  // ★ typo 分支的「真英文词」排除表（2026-11-24）。
  //   缘由：编辑距离 1 的**同长度替换**（discard → discord 只差第 5 位 a/o）在结构上与
  //   「deepseak → deepseek」这类真 typo 完全同形，没有任何字符串层面的区别可言：
  //   都是首尾各咬住一段、中间改一个字符、长度不变。LCP/LCS 护栏对它无效（discard 的
  //   LCP=4 / LCS=2，深度咬合），只能靠「这个词本身是常用英文词」来判断。
  //   生成方式（**不要手改**，改品牌词表后重跑即可）：tools/test-brand-variant.js 把
  //     tools/data/en-common-10000.txt（google-10000-english）+ 少量手工常用词
  //   逐个当域名扫一遍，凡是会命中「域名仿冒」的英文词就收进本表。当前 63 个。
  //   没直接内嵌 9424 词的完整词表（72 KB、每页还要建 Set），是因为只有这 63 个词真正
  //   与品牌词碰撞，其余词在 typo/variant 分支里本来就过不了编辑距离护栏。
  //   维护约定：新增品牌词后跑测试，若出现「新碰撞词不在本表」会直接失败并给出词面。
  const _TYPO_EN_STOPWORDS = new Set([
    // ★ 2026-11-24（本轮补 6 词）：全量 9424 个常用英文词复扫时新抓到的一批变体碰撞，
    //   全部是「变体分支」而非 typo/basic —— 因为 analyze 的 rr.spoof 只带 basic 结论，
    //   旧的词表自检用 rr.spoof 取样，把这 6 条整批漏掉了（测试已改为看 reasons）。
    //   accent↔antecc（重排）、discovered↔discord（插 vee）、officers↔office（插 rs）、
    //   operating / operation↔openai（插 rtg / rto）、tenant↔tencent（编辑距离 2）。
    //   它们既是误报分，也是「访问正确的页面」误跳的源头（discovered.com → discord.com）。
    'accent', 'discovered', 'officers', 'operating', 'operation', 'tenant',
    'amanda', 'berry', 'bitter', 'black', 'burton', 'class', 'data', 'decent',
    'decode', 'discard', 'double', 'doubt', 'down', 'dreams', 'emerge', 'encode',
    'erp', 'exceed', 'except', 'excess', 'ferry', 'grave', 'illustrated', 'illustration',
    'index', 'intend', 'intent', 'inter', 'jerry', 'kerry', 'kingdom', 'lack',
    'mall', 'marathon', 'matrix', 'merge', 'merry', 'micro', 'north', 'officer',
    'offices', 'opened', 'opens', 'percent', 'perry', 'premier', 'racial', 'recent',
    'release', 'rwanda', 'seasonal', 'seasons', 'skill', 'small', 'sought', 'team',
    'terry', 'tongue', 'uganda', 'vast', 'vincent', 'webchat', 'winston',
  ]);

  // ============ 形近字符混淆检测（homoglyph，原作 S3 算法，此前缺失）============
  // 银狐常用形近字符替换绕过品牌词检测：0↔o、1↔l、rn↔m、vv↔w 等。
  // 只在仿冒匹配阶段对 ASCII 段做规范化；官方豁免仍用原始 normalized，
  // 防止 go0gle 类被误判为官方域名。
  const HOMOGLYPH_MAP = [
    [/0/g, 'o'], [/1/g, 'l'], [/rn/g, 'm'], [/vv/g, 'w']
  ];
  function normalizeHomoglyph(s) {
    let out = s.toLowerCase();
    for (const [re, to] of HOMOGLYPH_MAP) out = out.replace(re, to);
    return out;
  }

  // ============ 数字的「多义读法」（2026-11-24）============
  // 上面的 HOMOGLYPH_MAP 是**固定置换**：1 一律读成 l。但同一个数字在域名里的读法是
  //   多义的 —— 1 既可以是 l 也可以是 i，5 可以是 s，3 可以是 e；选错一种就整条判定作废。
  // 实测漏报 ba1du.com：折算后成 baldu，与品牌词 baidu 的 LCP/LCS 都只有 2，
  //   编辑距离护栏（max(lcp,lcs) ≥ 4）直接否掉，隐藏分支的 lcp ≥ 3 也进不去。
  // 所以这里不再做「先折算、后比对」，而是把数字当成**一个字符的多种可能写法**，
  //   逐个位置判断「这个数字能不能读成品牌词这一格上的字母」。
  const DIGIT_HOMOGLYPH = {
    '0': 'o', '1': 'li', '2': 'z', '3': 'e', '4': 'a', '5': 's',
    '6': 'g', '7': 't', '8': 'b', '9': 'g',
  };
  // 标签与品牌词等长、且「非数字位置逐字相同、数字位置都能读成对应字母」时，返回替换处数；否则 0。
  // 只允许数字顶替字母（反向不认）：`360` / `hao123` 这类含数字品牌自己的数字位不受影响。
  function _digitLetterHits(label, kw) {
    if (label.length !== kw.length) return 0;
    let hits = 0;
    for (let i = 0; i < label.length; i++) {
      const a = label[i], b = kw[i];
      if (a === b) continue;
      const reads = DIGIT_HOMOGLYPH[a];
      if (!reads || reads.indexOf(b) === -1) return 0;   // 该位置既不是数字，也不是合法读法 → 整体否决
      if (++hits > 2) return 0;                          // 顶替超过 2 处不再算「形近」，交给 A/B 分支
    }
    return hits;
  }

  // ============ 域名仿冒：两条检测线的公共前置（2026-11-24 架构整理）============
  // 之前 basic 与隐藏分支各自把「例外 / 官方域 / UGC 平台」判一遍，重复且已实际漂移过一次
  // （隐藏分支漏了 `_brandSelfVerdict`，chrome.com / android.com 被"拼接式"误判 45）。
  // 现在统一成一道闸门：两边都调用它，改一处两边同时生效。
  function _spoofExempt(normalized) {
    if (isExceptionHost(normalized)) return 'exception';
    if (_suffixHit(OFFICIAL_SET, normalized) || _wildListHit(OFFICIAL_WILD, normalized)) return 'official';
    if (isTrustedPlatform(normalized)) return 'ugc';
    return '';
  }

  function detectSpoof(hostname, opts) {
    // opts.verifiedIcp：调用方是否已确认「本域名确有 ICP 备案」（权威库或页面备案号）。
    //   undefined ⇒ 调用方没有备案上下文（如下载拦截路径只拿到 hostname）→ 保持旧行为放行，
    //   避免在无证据可查时误伤品牌方真实地区站；带上下文的调用方（analyze 主链路）必须显式传入。
    const _ctxKnown = !!(opts && typeof opts.verifiedIcp === 'boolean');
    const _verifiedIcp = !!(opts && opts.verifiedIcp);
    const normalized = (hostname || '').toLowerCase().replace(WWW_RE, '');
    // ★ 统一豁免闸门（例外域名 / 官方域 / UGC 平台）—— 原先三行分散判断，现与隐藏分支共用。
    //   · 例外域名（如 qianwenai.com）：整站不判品牌仿冒，其余检测照常；
    //   · 官方域（www.moonshot.cn / kimi.moonshot.cn / qq.com）：用**原始** normalized 判定，
    //     不施加形近规范化，防止 go0gle 类被误认为官方域名；内置白名单的通配条目同样算官方；
    //   · UGC 托管（wechat-tips.github.io / wps-guide.vercel.app）：子域由用户自由创建，
    //     只跳过本条规则，页面内容仍参与混淆脚本 / 沙箱探测 / 木马安装包等全部检测。
    // 旧：
    // if (isExceptionHost(normalized)) return null;
    // if (_suffixHit(OFFICIAL_SET, normalized) || _wildListHit(OFFICIAL_WILD, normalized)) return null;
    // if (isTrustedPlatform(normalized)) return null;
    if (_spoofExempt(normalized)) return null;
    // ★ 站点自身品牌豁免（2026-11-05 改造）：注册域主标签恰好等于某品牌词。
    //   同一注册局内这是可靠的所有权证据（他人抢注 brand.com，品牌方就拿不到 brand.com）；
    //   但跨注册局毫无约束力 —— todesk.com.cn / todesk.cn 谁都能注册，
    //   故 cn 系后缀上的这类候选（needIcp=true）必须另有 ICP 备案佐证才豁免。
    //   未获佐证时直接判仿冒，并给出可解释的 detail（这正是原先漏报 todesk.com.cn 的位置）。
    const _selfV = _brandSelfVerdict(normalized);
    if (_selfV) {
      if (!_selfV.needIcp || _verifiedIcp) return null;
      if (!_ctxKnown) return null;   // 无备案上下文 → 沿用旧行为（下载拦截路径）
      return {
        brand: _selfV.sld,
        matchType: 'branddomain',
        detail: M('SPOOF_ECT_SPOOF_14', { p0: _selfV.sld, p1: _selfV.suffix })
      };
    }
    // 形近字符规范化后再做品牌词匹配（捕获 0→o / rn→m / 1→l 等 homoglyph 仿冒）
    const h = normalizeHomoglyph(normalized);
    // ★ 2026-10-29 字段乱匹配治理：**剔除公共后缀标签**（TLD / 二级后缀）。
    //   后缀由注册局统一分配，站点无法自行选择，也永远不可能是"被仿冒的品牌"；
    //   此前把 .live / .top / .com.cn 等后缀当作普通域名段参与品牌匹配，
    //   导致 `btsow.live` 因派生品牌词 live 被判「域名仿冒官方品牌」。
    const _suffixLabels = new Set(getPublicSuffix(h).split('.').filter(Boolean));
    // 旧（只扫形近折叠后的标签）：
    // const labels = h.split('.').filter(l => !_suffixLabels.has(l));
    // const labelSegs = labels.map(l => l.split(/[-_]/));
    // ★ 2026-11-24「数字被形近归一化吃掉」：normalizeHomoglyph 把 0→o、1→l 之后，
    //   `deepseek10` 变成 `deepseeklo`、`deepseek2026` 变成 `deepseek2o26`。原本 B 类子串规则
    //   会先剥掉首尾数字串（_substrSpoofOK），「品牌词 + 数字」本来能命中 60 分，
    //   折叠后剩下 `lo` / `2o26` 这种**假剩余**，剥数字剥不掉、剥词缀也剥不掉 → 整条规则失效，
    //   只剩隐藏分支的 45 分。实测：deepseek10=45（应 60）、deepseek2026=45。
    //   做法：**两组标签各扫一遍** —— 原始标签（保留数字）在前，形近折叠标签兜底；
    //   两组字符串完全相同（绝大多数域名）时只扫一遍，不做双倍开销。
    const _rawLabels = normalized.split('.').filter(l => !_suffixLabels.has(l));
    const _foldLabels = h.split('.').filter(l => !_suffixLabels.has(l));
    const _labelSets = _rawLabels.join('\n') === _foldLabels.join('\n')
      ? [_rawLabels]
      : [_rawLabels, _foldLabels];

    // ---- 通用词品牌：官方域「整串嵌入」判定（2026-10-29）----
    // 通用词品牌（live / tool / code / book / china …）已从品牌词表剔除，
    // 段匹配对它们一律失效；但「整段照抄官方域再接一段独立域名」是典型仿冒：
    //   live.com.evil.top / code.org.evil.top / book.com.evil.top
    // 判据（三者同时成立才命中，避免把 live.com.cn 这类国家域名变体误杀）：
    //   ① 官方域以**完整标签边界**出现在域名中（前一个字符是 '.' 或位于开头）；
    //   ② 其后仍跟着**至少两段**独立域名（说明后面挂的不是单纯的后缀）；
    //   ③ 官方域本身不是该域名的结尾（结尾即正常子域，已被上面的官方豁免覆盖）。
    for (const gd of _GENERIC_OFFICIAL_DOMAINS) {
      const idx = normalized.indexOf(gd + '.');
      if (idx === -1) continue;
      if (idx > 0 && normalized[idx - 1] !== '.') continue;      // ① 非标签边界 → 放过
      const rest = normalized.slice(idx + gd.length + 1);
      if (rest.split('.').filter(Boolean).length < 2) continue;  // ② 只是后缀 → 放过
      if (normalized.endsWith(gd)) continue;                     // ③ 官方域结尾 → 放过
      const _gparts = gd.split('.');
      return {
        brand: _gparts[_gparts.length - 2],
        matchType: 'embed',
        detail: M('SPOOF_ECT_SPOOF_13', { p0: gd })
      };
    }

    // ★ 2026-11-24：两组标签依次扫描，命中即返回（原始标签优先：数字保留时「品牌词 + 数字」
    //   这类子串证据更强；折叠标签兜底 0→o / 1→l 替换式仿冒）。扫描逻辑整体抽到 _scanBrandLabels。
    for (const labels of _labelSets) {
      const hit = _scanBrandLabels(labels, h);
      if (hit) return hit;
    }
    return null;
  }

  // ---- 单组标签的品牌词扫描（A 段匹配 / B 子串 / C 堆叠 / D 编辑距离 / 去连字符）----
  // 从 detectSpoof 内联抽出，只为让它能对「原始标签」「形近折叠标签」各跑一遍（见调用处注释）。
  // 逻辑与抽出前逐行一致：只依赖 labels 与 h（h 仅用于判断是否存在连字符），无其它状态。
  function _scanBrandLabels(labels, h) {
    const labelSegs = labels.map(l => l.split(/[-_]/));

    // ---- 性能重构（#343）：把「品牌词 × 域名段」的嵌套遍历换成查表 ----
    // 原实现对 325 个品牌词各自遍历一遍全部域名段（A 类）与全部段计数（C 类），
    // 是 O(品牌词数 × 段数) 的矩阵扫描。域名段是极小集合（通常 2–5 个），
    // 反过来把段建成 Set / 计数 Map，A、C 两类即降为 O(1) 查表，判定结果完全等价。
    const segCount = new Map();
    for (const segs of labelSegs) {
      for (const seg of segs) segCount.set(seg, (segCount.get(seg) || 0) + 1);
    }
    // B 类（子串包含）的快速否定：品牌词不含换行，故用 \n 拼接各标签后整体 includes
    // 与「逐个标签 includes」等价，且能一次否掉绝大多数品牌词，避免进入内层循环。
    const labelsJoined = labels.join('\n');

    for (const kw of SPOOF_KEYWORDS) {
      // A. 精确段匹配（查表；命中时 seg === kw）
      const cnt = segCount.get(kw) || 0;
      // 旧：
      // if (cnt > 0) return { brand: kw, matchType: 'seg', detail: `域名段「${kw}」精确匹配品牌词「${kw}」` };
      // 新（2026-11-24）：「通用行业缩写 + 裸域」不计分 —— 见 _GENERIC_ABBR 处注释。
      //   判据（三者同时成立才豁免）：
      //     ① labels.length === 1：去掉公共后缀后只剩**一个**标签，即域名主干就是这个词；
      //     ② labels[0] === kw：该标签**整体**等于品牌词，而不是 erp-login 这种拆分后恰好含 erp
      //        （`erp-login.xxx.top` 的 labels 也是长度 1，但标签是 "erp-login"，②不成立 → 照常 60 分）；
      //     ③ kw 在通用缩写表里。
      //   命中后只是**跳过本条品牌词**，其余品牌词与 B/C/D/E 各分支照常跑，不是整条规则弃权。
      if (cnt > 0) {
        const _bareAbbr = labels.length === 1 && labels[0] === kw && _GENERIC_ABBR.has(kw);
        // ★ 2026-12-14：词根型品牌词（tuba）跳过本段 —— 整段等于词根本身
        //   （tuba.com）不构成「这是该品牌」的证据，释义见 _rootQualifiedOK 的注释。
        if (!_bareAbbr && !_BRAND_ROOTS.has(kw)) return { brand: kw, matchType: 'seg',
          detail: M('SPOOF_SPOOF_EXACT', { p0: kw }) };
      }
      // B. 子串包含（kw≥4）—— 加「词边界」护栏，避免品牌词埋在更长语义标签里被误判
      if (kw.length >= 4 && labelsJoined.includes(kw)) {
        for (const label of labels)
          if (label.includes(kw) && _kwSubstrOK(label, kw))
            return { brand: kw, matchType: 'substr', detail: M('SPOOF_ECT_SPOOF_12', { p0: label, p1: kw }) };
      }
      // C. 关键词堆叠（cnt 已由查表得出；cnt>0 已在 A 处返回，此处仅保留原判定语义）
      if (cnt >= 3 && !_BRAND_ROOTS.has(kw))
        return { brand: kw, matchType: 'stack', detail: M('SPOOF_ECT_SPOOF_11', { p0: kw, p1: cnt }) };
    }

    // D. 约束编辑距离（kw≥5, dist 1-2, 长度差≤2）+ LCP/LCS 护栏
    // 仅当首尾共有 ≥4 字符时才认 typo（参原作 S5），避免 wuyou↔kugou 这类无语义两词误判；
    // 双编辑距离(dist=2)且长度差>1 时收紧排除（太弱）。
    // 性能重构（#343）：LCP/LCS 护栏（O(n) 逐字符比较）前移到编辑距离（O(n×m) 动态规划）之前。
    // 二者都只是过滤条件、无副作用，换序后结果集完全等价，却能砍掉绝大多数编辑距离计算。
    for (const kw of SPOOF_KEYWORDS_LONG) {
      for (const label of labels) {
        const diff = Math.abs(label.length - kw.length);
        if (diff > 2) continue;
        const lcp = _lcp(label, kw), lcs = _lcs(label, kw);
        if (Math.max(lcp, lcs) < 4) continue;
        // ⚠️ 曾试过两条「结构护栏」，实测全部放弃（保留记录避免重复踩坑）：
        //   ① 要求 lcp ≥ 2（首部必须咬住）—— 会丢掉「首字母被删/被换」这一大类真仿冒：
        //      eepseek.com（删 d）、aipay.com（删 l）、penai.com（删 o）、wchatpay.com（删 e）、
        //      slipay.com（插 s）、dbepseek.com（插 d）、cyhatglm.com（换 c）。
        //      900 个单字符变异样本里 205 条从「命中」变「漏检」（23%），代价不可接受。
        //   ② d=2 要求 lcp≥2 且 lcs≥2 —— 同样误伤（release↔netease 与 eepseek↔deepseek
        //      在字符串层面完全同形：都是「一端咬合、另一端全不同」）。
        // 结论：这类误报的根因是「候选本身是常用英文单词」，只能靠词表判定，见 ③。
        const d = _levenshtein(label, kw);
        if (d < 1 || d > 2) continue;
        if (d === 2 && diff > 1) continue;
        //   ③ 极少数「真英文词 ↔ 品牌词编辑距离 1~2」的碰撞，结构与真 typo 完全同形
        //      （discard↔discord 只差第 5 位 a/o，LCP=4/LCS=2），只能靠词表排除。
        //      词表由 tools/test-brand-variant.js 用 10000 个常用英文词离线扫描生成，
        //      只收**实测撞上**的词；品牌词表变动后重跑该测试即可发现新增碰撞。
        if (_TYPO_EN_STOPWORDS.has(label)) continue;
        return { brand: kw, matchType: 'typo', detail: M('SPOOF_ECT_SPOOF_10', { p0: label, p1: kw, p2: d }) };
      }
    }

    // ---- E. 数字形近（1→i/l、5→s、3→e …）2026-11-24 ----
    // 缘起：ba1du.com 漏检（见 DIGIT_HOMOGLYPH 处的注释）。数字被折成某一种读法后，
    //   typo 的 LCP/LCS 护栏与隐藏分支的 lcp≥3 都可能同时失效，而它本身证据并不弱：
    //   除数字以外的每个字母都精确对上。判据因此写得很紧 ——
    //     ① 与品牌词**等长**；② 非数字位置**逐字相同**；③ 数字顶替 1~2 处；
    //   满足三条的标签在结构上就是「把品牌词里的字母写成数字」，误报面极小
    //   （纯字母域名根本进不来：没有数字位就没有替换，hits=0）。
    // 分值语义等同「编辑距离 1 的 typo」（basic 档 60 分）。
    if (/\d/.test(labelsJoined)) {
      // 用**全量**品牌词（含从官方域派生的 apple / xiaomi / steam），比 D 段更宽：
      //   D 段只用精选词是因为「编辑距离」本身会把 mail↔gmail 这类常见词撞进来，
      //   而本条要求「等长 + 非数字位逐字相同」，没有这个风险面。
      // 长度先筛一遍：等长是判据的一半，长度不在标签集合里的品牌词根本不用比。
      const _lens = new Set(labels.map(l => l.length));
      for (const kw of SPOOF_KEYWORDS) {
        if (kw.length < 5 || _BRAND_ROOTS.has(kw) || !_lens.has(kw.length)) continue;
        for (const label of labels) {
          if (label.length !== kw.length) continue;
          const hits = _digitLetterHits(label, kw);
          if (!hits) continue;
          if (_TYPO_EN_STOPWORDS.has(label)) continue;   // 与 typo/variant 共用同一份英文词排除表
          return {
            brand: kw, matchType: 'digit',
            detail: M('SPOOF_ECT_SPOOF_09', { p0: label, p1: kw, p2: hits })
          };
        }
      }
    }

    // 去连字符二次检测（覆盖 kn-wps、pay-pal-login 等）
    // ⚠️ 2026-10-29：与上方段/子串检测保持同一口径 —— **公共后缀不参与**，
    //   否则 `foo-live-bar.top` 之类会让后缀字段再次进入品牌匹配。
    if (h.indexOf('-') !== -1 || h.indexOf('_') !== -1) {
      const dhLabels = labels.map(l => l.replace(/[-_]/g, ''));
      const dhJoined = dhLabels.join('\n');
      for (const kw of SPOOF_KEYWORDS) {
        if (!dhJoined.includes(kw)) continue;   // 快速否定，语义等价
        for (const label of dhLabels)
          if (label.includes(kw) && _kwSubstrOK(label, kw))
            return { brand: kw, matchType: 'dehyphen', detail: M('SPOOF_ECT_SPOOF_08', { p0: label, p1: kw }) };
      }
    }
    return null;
  }

  // ============ 隐藏分支 A+B：品牌词「重排 / 插字」变体（2026-11-24）============
  // 背景：上面的 basic 用「段匹配 / 子串 / 编辑距离(1-2 步) + LCP·LCS≥4」判定，有两条护栏会漏掉
  //   一类真实样本（均实测）：
  //     ai.deekseep-e.com.cn —— 与 deepseek 字母多重集**完全相同**（p/k 换位），LCP 只有 3，被 typo 护栏否掉；
  //     cn.deeposieek.com.cn —— 与 deepseek 编辑距离 2、LCP 4，被「d==2 且长度差>1 视为太弱」否掉。
  // 本分支**不改动 basic**、与之独立判断，任一方命中都计分（basic 60 / 本分支 45）。
  //   A（宽松编辑距离）：长度差 ≤2、LCP≥3 且 LCS≥2（两端都咬住、只改中间）、字母多重集 Jaccard≥0.6；
  //   B（字母多重集）：① 纯重排（多重集完全相等、顺序不同）；② 品牌词 + 2~3 个额外字母且额外部分非英文词缀。
  // 护栏（全部字符串层，不引入外部数据源）：
  //   ① 只对长度 ≥6 的品牌词生效 —— ≤5 的词（kimi / wps / steam）做 2 步编辑会与大量英文词撞车
  //      （实测 steam↔teams、desktop↔todesk 都是 0.73~0.75 的相似度）；
  //   ② 首字母必须相同（A 由 LCP≥3 隐含；B② 显式要求；B① 是多重集相等，天然强约束）；
  //   ③ 官方域 / 内置白名单 / 例外域名 / UGC 托管平台 一律跳过（与 basic 共用同一套豁免）；
  //   ④ 权威备案库确认有备案的域名跳过（与 basic 的 ICP 联动口径一致，由调用方判断）；
  //   ⑤ 命中只给 45 分并标记 soft —— **不进 STRONG 组合升级**，否则「近似拼写」单条就会判死，
  //      webchat.com / deepseeker.com 这类英文词撞车立刻变成误拦。
  const BRAND_VARIANT_MIN_KW = 6;
  // ⚠️ 2026-11-27 误报治理：「通用名词型品牌词」不参与拼接 / 插入判定。
  //   实测 www.libreoffice.org 与 www.onlyoffice.com 被判「域名仿冒官方品牌（拼写变体）」30 分：
  //   `libre`/`only` + `office` 被当作「品牌词 + 填充片段」的拼接式仿冒。但 office 是**通用英文名词**
  //   （办公室/办公软件），它作为后缀出现在自有品牌里是常态：libreoffice / onlyoffice / openoffice。
  //   同理 android 是平台名而非可被仿冒的软件品牌。
  //   注意这只影响**嵌入与插入**两条弱分支；basic 的段匹配（office-login.xxx.top → token `office` 60 分）、
  //   typo（offlce）与数字形近照常生效——真仿冒不靠这条 30 分的软信号定案。
  //   扩充原则与 _TYPO_EN_STOPWORDS 一致：**只收实测撞上的词**，加词前先跑一遍英文词表与真实站点。
  const _VARIANT_SKIP_KW = new Set(['office', 'android']);
  // 额外字母若恰好是常见英文派生词缀（deepseek+ers / +ing / +ly），更像正常构词而非仿冒 → 不计。
  // ⚠️ 存的是**排序后**的词缀（'ing'→'gin'），与 _sortedChars(extra) 比对，避免插入顺序影响判定。
  const _VARIANT_EXTRA_AFFIX = new Set(['s', 'es', 'er', 'ers', 'ing', 'ings', 'ed', 'ly', 'ies', 'al', 'ic', 'ical',
    'est', 'ish', 'ness', 'tion', 'sion', 'ment', 'able', 'ible', 'ive', 'ous', 'ful', 'less', 'ist', 'ism',
    'ance', 'ence', 'ity', 'age', 'dom', 'hood', 'ship', 'ward', 'wise', 'ise', 'ize', 'ation']
    .map(x => x.split('').sort().join('')));
  function _sortedChars(s) { return s.split('').sort().join(''); }
  // cand 比 kw 多出的字母；cand 不是 kw 的超集时返回 null
  function _extraLetters(cand, kw) {
    const need = new Map();
    for (const ch of kw) need.set(ch, (need.get(ch) || 0) + 1);
    let extra = '';
    for (const ch of cand) {
      const n = need.get(ch) || 0;
      if (n > 0) need.set(ch, n - 1); else extra += ch;
    }
    for (const v of need.values()) if (v > 0) return null;
    return extra;
  }
  // 字母多重集的 Jaccard（按出现次数取最小/最大值），衡量「同一堆字母」的程度
  function _multisetJaccard(a, b) {
    const ma = new Map(), mb = new Map();
    for (const ch of a) ma.set(ch, (ma.get(ch) || 0) + 1);
    for (const ch of b) mb.set(ch, (mb.get(ch) || 0) + 1);
    let inter = 0, union = 0;
    for (const [ch, n] of ma) {
      const k = mb.get(ch) || 0;
      inter += Math.min(n, k);
      union += Math.max(n, k);
    }
    for (const [ch, n] of mb) if (!ma.has(ch)) union += n;
    return union ? inter / union : 0;
  }
  // ============ 预处理分叉：raw / squash / tokens / windows / boundary（2026-11-24）============
  // 难点：B①/B② 要比「字母多重集」，任何剥离都会改变集合（deekseep-e 一剥就不是那个集合了）；
  //   A 要的是「去噪后的可比串」，两者共用一份字符串必然互相将就。做法是**输入层分叉、一次生成**：
  //   · raw      —— 原样标签，交给 B①/B② 与最后的兜底比对（信息最全）；
  //   · squash   —— 整标签去 `-`/`_`，dehyphen 型仿冒的基线（旧实现只有这一种）；
  //   · tokens   —— 按 `.` 与 `-` 切片，精确/编辑距离的比对单位；
  //   · windows  —— 连续 1~3 片拼接（deep + seek → deepseek），专治"被拼进超长串后长度差超标"；
  //   · boundary —— 只剥首尾的连字符/数字，不碰中间（否则 `deekseep-e` 的 `-e` 会被算成插入字母）。
  // cands 按「信息损失从小到大」排列，同一域名多种解读并存时优先给出损失最小的解释。
  // 一次生成、两处复用，A/B 不再各自 normalize 一遍（上一轮就是各写一份豁免才漂移的）。
  function _spoofPrep(hostname) {
    const normalized = (hostname || '').toLowerCase().replace(WWW_RE, '');
    if (!normalized) return null;
    const h = normalizeHomoglyph(normalized);
    const suffixLabels = new Set(getPublicSuffix(h).split('.').filter(Boolean));
    const hLabels = h.split('.');
    const oLabels = normalized.split('.');
    const cands = [];
    const contain = [];
    // ★ 2026-11-24：记录每个「多 token 窗口拼接」结果两侧还剩哪些 token，
    //   供 detectBrandVariant 判断「品牌词之外是不是只剩站点性质词」（my-deep-seek-app 这类）。
    //   key = 拼接结果，value = { pre: [...], suf: [...] }（首次出现者为准，同串语义一致）。
    const winCtx = new Map();
    const seenC = new Set();
    for (let i = 0; i < hLabels.length; i++) {
      const l = hLabels[i];
      if (!l || suffixLabels.has(l)) continue;
      const squash = l.replace(/[-_]/g, '');
      const toks = l.split(/[-_]+/).filter(Boolean);
      // 顺序 = 信息损失从小到大
      cands.push(squash);
      for (let k = 0; k < toks.length; k++) {
        if (toks[k].length >= 5) cands.push(toks[k]);
        let acc = '';
        for (let n = 0; n < 3 && k + n < toks.length; n++) {
          acc += toks[k + n];
          if (acc.length >= 5) cands.push(acc);
          if (n >= 1 && acc.length >= 5 && !winCtx.has(acc)) {
            winCtx.set(acc, { pre: toks.slice(0, k), suf: toks.slice(k + n + 1) });
          }
        }
      }
      const boundary = l.replace(/^[-_\d]+/, '').replace(/[-_\d]+$/, '');
      if (boundary && boundary !== l) cands.push(boundary);
      cands.push(l);              // raw 兜底，放最后
      // 子串包含用的文本：squash（连字符被整段删除的障眼法在这里还原成连续串）
      if (squash.length >= 5 && squash.length <= 40 && !seenC.has(squash)) {
        seenC.add(squash);
        contain.push({ text: squash, display: String(oLabels[i] || '').replace(/[-_]/g, '') || squash });
      }
    }
    return { normalized, h, suffixLabels, cands, contain, winCtx };
  }

  // 子串包含（拼接式仿冒）的「填充片段」词表：品牌词前后只挂这类站点性质词时，
  //   更像第三方工具站 / 粉丝站（mydeepseek.com、deepseekapp.com），不作为仿冒证据。
  const _VARIANT_WEAK_CTX = new Set(['my', 'the', 'get', 'go', 'free', 'best', 'top', 'api', 'cdn', 'dl',
    'app', 'web', 'www', 'new', 'pro', 'download', 'down', 'soft', 'tool', 'tools', 'online', 'site',
    'home', 'hub', 'all', 'open', 'use', 'try', 'hey', 'its', 'cn', 'com', 'net', 'org', 'vip', 'club',
    'shop', 'china', 'official', 'login', 'secure', 'service', 'mail', 'cloud', 'pay', 'bank', 'plus',
    'group', 'hd', 'tv', 'live', 'game', 'news',
    // 2026-11-24 补：粉丝站 / 民间团队站最常见的三个词（deep-seek-team、deepseekfan 这类）
    'team', 'fan', 'fans']);
  // 旧（本地再算一遍，已废弃 —— 现在由 _spoofPrep 统一生成）：
  // function _variantContainTexts(h, normalized, suffixLabels) {
  //   const hLabels = h.split('.');
  //   const oLabels = normalized.split('.');
  //   const out = [];
  //   const seen = new Set();
  //   for (let i = 0; i < hLabels.length; i++) {
  //     const l = hLabels[i];
  //     if (!l || suffixLabels.has(l)) continue;
  //     const text = l.replace(/[-_]/g, '');
  //     if (text.length < 5 || text.length > 40 || seen.has(text)) continue;
  //     seen.add(text);
  //     const o = String(oLabels[i] || '').replace(/[-_]/g, '');
  //     out.push({ text, display: o || text });
  //   }
  //   return out;
  // }
  // 品牌词作为连续子串出现在 text 中，且前后填充片段不是"合法构词"→ 返回 {pre, suf}
  function _variantContain(text, kw) {
    const extra = text.length - kw.length;
    if (extra < 4 || extra > 12) return null;   // 太短交给 A/B，太长不像「品牌词 + 少量填充」
    let from = 0;
    for (;;) {
      const idx = text.indexOf(kw, from);
      if (idx === -1) return null;
      const pre = text.slice(0, idx).replace(/[0-9_-]/g, '');
      const suf = text.slice(idx + kw.length).replace(/[0-9_-]/g, '');
      const preOK = !pre || (!_VARIANT_WEAK_CTX.has(pre) && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(pre)));
      const sufOK = !suf || (!_VARIANT_WEAK_CTX.has(suf) && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(suf)));
      if (preOK && sufOK && pre.length + suf.length >= 4) return { pre, suf };
      from = idx + 1;
    }
  }
  function detectBrandVariant(hostname) {
    const prep = _spoofPrep(hostname);
    if (!prep) return null;
    const normalized = prep.normalized;
    // ★ 统一豁免闸门（与 basic 同一份判断）
    // 旧（本分支各写一遍，已在实际中漏掉 _brandSelfVerdict）：
    // if (isExceptionHost(normalized)) return null;
    // if (_suffixHit(OFFICIAL_SET, normalized) || _wildListHit(OFFICIAL_WILD, normalized)) return null;
    // if (isTrustedPlatform(normalized)) return null;
    if (_spoofExempt(normalized)) return null;
    // ★ 与 basic 对齐：注册域主干恰好等于品牌词（chrome.com / android.com / safari.com）
    //   属于「品牌自有域名」。本分支有"与品牌词完全相等"的判定，不豁免会把这类官网判成 45 分。
    if (_brandSelfVerdict(normalized)) return null;
    // h / suffixLabels 现由 _spoofPrep 提供（旧：const h = normalizeHomoglyph(normalized);）
    // 旧（2026-11-24 初版，**全局去连字符**：把所有 `-`/`_` 一次性删掉再比对）。
    //   问题：这一步把所有 token 边界抹平，品牌词一旦被连字符拆开（deep-seek）就会被拼进
    //   一个更长的串里，长度差超过 3 后直接进不了编辑距离；而拆分后的单片（deep / seek）
    //   又因 <5 字符被过滤，两个方向都拿不到，信息被"截断"掉了。
    //   实测：382web.cnds-deep-seek-harness.com.cn → 18 分（仅缺备案），未识别。
    // const cands = [];
    // for (const l of h.split('.')) {
    //   if (!l || suffixLabels.has(l)) continue;
    //   cands.push(l.replace(/[-_]/g, ''));
    //   if (l.indexOf('-') !== -1 || l.indexOf('_') !== -1) {
    //     for (const seg of l.split(/[-_]/)) if (seg.length >= 4) cands.push(seg);
    //   }
    // }
    // 新：候选由 _spoofPrep 一次生成（squash → token → 窗口 → 边界 → raw），此处只做去重与长度过滤。
    const uniq = [...new Set(prep.cands)].filter(c => c.length >= 5 && c.length <= 40);
    if (!uniq.length) return null;
    for (const cand of uniq) {
      // 真英文词不做变体判定（与 typo 分支共用同一份词表，口径一致）：
      // 例：discard 与 discord 字母多重集 Jaccard=0.75、编辑距离 2，A 分支会判 45 分；
      // 但它是一个常用英文单词，不是品牌词的误写。
      if (_TYPO_EN_STOPWORDS.has(cand)) continue;
      for (const kw of SPOOF_KEYWORDS_LONG) {
        if (kw.length < BRAND_VARIANT_MIN_KW) continue;
        // 旧：综合命中与品牌词完全相同时也直接跳过（basic 的段匹配负责这种情况）。
        //   ⚠️ 但品牌词被连字符拆开时（deep-seek）段匹配拿不到，只有窗口拼接能还原，
        //   此时"拼接后完全相等"恰恰是强证据（分片式仿冒），故改为命中。
        // if (cand === kw) continue;
        if (cand === kw) {
          // ★ 2026-11-24：分片拼接按「品牌词之外还剩什么」分档。
          //   还剩非站点性质词的 token（cnds-deep-seek-harness）→ 45 分，分片式仿冒特征明显；
          //   只剩 my / the / app / tool / open / fan 这类站点性质词（my-deep-seek-app）→ 30 分，
          //   与「子串包含」同一档：单独够不到可疑线 42，必须叠加页面证据才升级。
          //   理由：粉丝站 / 第三方工具站也常把品牌词拆开书写，而这类词在结构上与仿冒完全同形。
          const ctx = prep.winCtx.get(cand);
          const outside = ctx ? [...ctx.pre, ...ctx.suf].filter(Boolean) : [];
          const onlyFiller = outside.length > 0 && outside.every(t => _VARIANT_WEAK_CTX.has(t));
          if (onlyFiller) {
            return {
              brand: kw, matchType: 'variant-token-weak', weight: 30,
              detail: M('SPOOF_ECT_BRAND_VARIANT_07', { p0: kw, p1: outside.join('/') })
            };
          }
          return {
            brand: kw, matchType: 'variant-token', weight: 45,
            detail: M('SPOOF_ECT_BRAND_VARIANT_06', { p0: kw })
          };
        }
        const diff = Math.abs(cand.length - kw.length);
        if (diff > 3) continue;
        const lcp = _lcp(cand, kw);
        const lcs = _lcs(cand, kw);
        // ---- B①：纯重排（多重集完全相等、顺序不同）----
        if (diff === 0 && _sortedChars(cand) === _sortedChars(kw)) {
          return {
            brand: kw, matchType: 'variant-anagram',
            detail: M('SPOOF_ECT_BRAND_VARIANT_05', { p0: cand, p1: kw })
          };
        }
        // ---- B②：品牌词 + 2~3 个额外字母（额外部分不是常见英文词缀）----
        if (diff >= 2 && cand.length > kw.length && cand.charCodeAt(0) === kw.charCodeAt(0) && lcp >= 3) {
          const extra = _extraLetters(cand, kw);
          // 旧：if (extra && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(extra))) {
          //   ⚠️ 2026-11-27：通用名词型品牌词（office / android）不走「插入式仿冒」，
          //   否则 xxxoffice.com 这类自有品牌会被当成「品牌词 + 填充字母」。只挡 B②，
          //   同循环后面的 A（编辑距离）仍照常判 offlce 这类真错拼。
          if (extra && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(extra)) && !_VARIANT_SKIP_KW.has(kw)) {
            // 与「分片拼接」同口径：额外部分若是站点性质词（deepseekfan / deepseektools），
            // 和 my-deep-seek-app 一样属于「品牌词 + 填充词」，降为 30 分弱信号。
            if (_VARIANT_WEAK_CTX.has(extra)) {
              return {
                brand: kw, matchType: 'variant-insert-weak', weight: 30,
                detail: M('SPOOF_ECT_BRAND_VARIANT_04', { p0: cand, p1: kw, p2: extra })
              };
            }
            return {
              brand: kw, matchType: 'variant-insert',
              detail: M('SPOOF_ECT_BRAND_VARIANT_03', { p0: cand, p1: kw, p2: extra })
            };
          }
        }
        // ---- A：宽松编辑距离（两端咬住、只改中间；d=2 时不再因长度差>1 直接放弃）----
        if (diff <= 2 && lcp >= 3 && lcs >= 2 && _multisetJaccard(cand, kw) >= 0.6) {
          const d = _levenshtein(cand, kw);
          if (d >= 1 && d <= 2) {
            return {
              brand: kw, matchType: 'variant-typo',
              detail: M('SPOOF_ECT_BRAND_VARIANT_02', { p0: cand, p1: kw, p2: d, p3: lcp, p4: lcs })
            };
          }
        }
      }
    }
    // ---- 子串包含（滑动窗口）：品牌词完整嵌在更长的标签内部，且两侧不是"合法构词"----
    // 场景：cndsdeepseekharness.com —— 连字符被整段删掉（障眼法），既无可切分的 token，
    //   长度差又超出编辑距离护栏，A/B 都拿不到。这里按「品牌词作为连续子串出现」兜底。
    // 只给 30 分且 soft：证据强度弱于编辑距离（品牌词可能只是某个词根的一部分），
    //   单独 30 分够不到可疑线（42），必须叠加「缺备案 / 下载入口 / 自称官方」等页面证据才升级。
    for (const item of prep.contain) {
      for (const kw of SPOOF_KEYWORDS_LONG) {
        if (kw.length < BRAND_VARIANT_MIN_KW) continue;
        // ⚠️ 2026-11-27：通用名词型品牌词不参与嵌入判定（libreoffice / onlyoffice 曾被判 30 分）
        if (_VARIANT_SKIP_KW.has(kw)) continue;
        if (item.text === kw) continue;
        const c = _variantContain(item.text, kw);
        if (!c) continue;
        // 前缀/后缀同样优先用原始标签算一次，避免形近归一化把 rn→m 的结果写进理由
        const d = item.display !== item.text ? _variantContain(item.display, kw) : null;
        const pre = d ? d.pre : c.pre, suf = d ? d.suf : c.suf;
        return {
          brand: kw, matchType: 'variant-embed', weight: 30,
          detail: M('SPOOF_VARIANT_EMBED', {
            p0: item.display, p1: kw,
            p2: pre || M('LBL_NONE'), p3: suf || M('LBL_NONE')
          })
        };
      }
    }
    return null;
  }
  // 2026-12-01 事实码化后：缓存里存的是消息树（语言无关），这个 tag 已成冗余。
  // 保留是为了不改变既有缓存命中行为；P4 清理缓存层时一并删除（届时它只是个死字段）。
  // 下面这段保留仅为说明历史；实际 key 不再拼语言。
  // ★ 2026-12-01：缓存里存的是「已经拼好的整句 detail」（SFDT 双语），语言一变就会串味——
  //   英文界面下重跑分析却拿回中文依据（或反之），卡片立刻半英半中。
  //   把当前语言并进 key：切语言后旧条目自然不再命中，不必手动清缓存。
  /* 5.29：语言代号并进缓存键（ADR-1：句子不进缓存，但「按哪种语言生成的」必须进）。
     用 isEnglish 判断，不写 `=== 'en'` —— 归一规则只有 src/i18n/lang.js 一份。 */
  function _langTag() { return isEnglish(currentLang()) ? '|en_US' : '|zh_CN'; }
  // host 级缓存（同一域名在多次 analyze / 多次重判间复用；结果与 data 无关）
  const _brandVariantCache = new Map();
  function detectBrandVariantCached(hostname) {
    const h = (hostname || '').toLowerCase();
    const k = h + _langTag();
    const got = _lruGet(_brandVariantCache, k);
    if (got !== _CACHE_MISS) return got;
    const r = detectBrandVariant(h);
    _lruPut(_brandVariantCache, k, r, 512);
    return r;
  }

  // detectSpoof 只依赖 hostname + verifiedIcp，但单次 analyze 内的 data 级缓存会在
  // 每次 analyze 入口被清空（异步补强后需按新 icpAuth 重判），导致同一域名反复重算。
  // 这里加一层 host 级缓存：结果恒定，重判时直接命中，省掉整轮品牌词矩阵与编辑距离。
  // ⚠️ 2026-11-05：缓存的 key 必须带上 verifiedIcp —— 同一域名在「无备案上下文」与
  //   「已确认备案」两种上下文下结论可能不同（cn 系品牌候选身份），否则会串味。
  // ★ 2026-12-01：同上，detail 是按语言生成的，key 必须带上语言标签。
  function detectSpoofCached(hostname, verifiedIcp) {
    const k = (hostname || '') + (verifiedIcp ? '|1' : '|0') + _langTag();
    const got = _lruGet(caches.spoofHost, k);
    if (got !== _CACHE_MISS) return got;
    const r = detectSpoof(hostname, { verifiedIcp: !!verifiedIcp });
    _lruPut(caches.spoofHost, k, r, 512);
    return r;
  }

  // ============ 权威 ICP 备案核验结果（由后台 sf-icp-verify 查询后注入 data.icpAuth）============
  // 三态：{queried:true,hasIcp:true} 确有备案 / {queried:true,hasIcp:false} 确认无备案 /
  //       {queried:false} 查询失败 → 一律回退页面文本扫描，绝不凭失败结果加分。
  function _hasVerifiedIcp(data) {
    const a = data && data.icpAuth;
    return !!(a && a.queried && a.hasIcp);
  }

  // ============ 「本域名确有备案」的佐证（用于 cn 系后缀的品牌候选身份）============
  // 优先级：权威备案库 > 页面备案号。
  //   权威库明确「无备案」时，页面上的备案号反而是盗用证据（detIcpStolen 重罚 55 分），
  //   绝不能拿它当佐证 —— 故 auth.queried && !hasIcp 一律否决。
  //   仅在「查询失败 / 用户关闭联网核验」时回退页面扫描（与 detIcpMissing 同口径）。
  function _icpCorroborated(data) {
    if (!data) return false;
    if (_hasVerifiedIcp(data)) return true;
    const a = data.icpAuth || {};
    if (a.queried) return false;
    let icp = data.icp;
    if (!icp) {
      // data.icp 由 content.js 采集；后台 / 测试等只传 html 的入口按需补算一次（结果缓存回 data）
      icp = data.icp = extractIcp(data.html || '');
    }
    return !!(icp.hasIcpNumber || icp.hasGovIcp || icp.hasBeianLink);
  }

  // 性能优化：detectSpoof 含编辑距离计算，单次 analyze 内会被多次调用，
  // 在同一 data 对象上缓存结果，避免重复计算
  function getSpoof(data) {
    if (data._spoofCache === undefined) {
      // ★ 官方 ICP 确认联动跳过：权威备案库确认本域名确有备案主体时，跳过域名仿冒判定。
      //   依据：ICP 备案需企业/个人实名提交资料并经审核（周期数周且留实名记录），
      //   银狐一次性投递域名基本不会去备案；「确有备案」因此是很强的可信信号。
      //   ⚠️ 仅跳过仿冒这一条规则，其余检测照常——备案站也可能被入侵或由空壳主体持有；
      //      且硬编码恶意域名黑名单在 analyze 最前面拦截，永不受本跳过影响。
      if (_hasVerifiedIcp(data)) data._spoofCache = null;
      else data._spoofCache = detectSpoofCached(data.hostname, _icpCorroborated(data));
    }
    return data._spoofCache;
  }

  // ============ ICP 备案提取 ============
  function extractIcp(html) {
    const h = html || '';
    const hasIcpNumber = /(?:[京津冀晋蒙辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝川贵云藏陕甘青宁新]ICP[\d]+号?|ICP备[\d]{6,12}号?)/i.test(h)
      || /ICP\/IP地址\/域名信息备案管理系统/.test(h)
      || /beian\.miit\.gov\.cn/i.test(h);
    const hasGovIcp = /www\.beian\.gov\.cn|公网安备|公安局备案|联网备案/i.test(h);
    let icpNumber = null;
    const m = h.match(/(?:[京津冀晋蒙辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝川贵云藏陕甘青宁新]ICP[\d]+号?|ICP备[\d]{6,12}号?)/i);
    if (m) icpNumber = m[0];
    return { hasIcpNumber, hasGovIcp, icpNumber };
  }

  // ============ 单个检测器（返回 {hit, weight, label, detail}）============
  function mk(hit, weight, label, detail) { return { hit: !!hit, weight: hit ? weight : 0, label, detail: hit ? detail : '' }; }

  // ============ 统一的「信号分级」（2026-11-24）============
  // 两条线不再各自返回布尔值，而是返回带置信度的信号：
  //   basic（段 / 子串 / 编辑距离，最准）60  >  variant（重排 / 插字 / 分片拼接）45  >  embed（子串包含）30。
  // detSpoof 取**权重最高**的一条，只产出一条理由：
  //   · 结构上不可能出现「两条线各加一次分」的双计误报（旧写法靠 if/else 顺序保证，容易改坏）；
  //   · 流水线短路：basic 命中即返回，正常站点在第一级就被放过；后面级别开销更大，只在未命中时才跑；
  //   · 以后要加开销更大的 C 线，只需在末尾追加一级，调用方与评分体系都不用动。
  // tier 只影响文案与 soft 标记：非 basic 一律 soft，不参与 STRONG 组合升级，
  //   否则单条「近似拼写」就能判死（webchat / deepseeker 这类英文词撞车会立刻变成误拦）。
  /**
   * 2026-12-14：域名仿冒的「基础分」60 → 78（只针对**非 .cn、且页面与权威库都没有备案佐证**的站）。
   *
   * 为什么要做这个等值替换：旧实现里这类站除了 60 分仿冒，还会被「缺备案号」再扣 18 分 ——
   *   因为 detIcpMissing 把「已判仿冒」也算成「中国语境」。而 ICP 备案是 **.cn 域名**的法定要求，
   *   境外域名（.com/.net/…）本来就不需要备案；对 app-vivaldi.com 这种全英文的境外品牌站
   *   说「疑似面向国内用户、没有备案号」是事实错误（用户实测反馈）。
   *
   * 现在「缺备案号」收窄成只对 .cn 生效（见 detIcpMissing）。如果直接把那 18 分丢掉，
   *   纯域名仿冒的站会从 78 掉到 60 —— 低于危险线 72，「仅仿冒、其他信号都弱」的页面会
   *   从「警告浮层」掉成「仅提示」，判定分档会漂。所以把 18 分并进仿冒本身：
   *   总分与改动前**逐点相等**，但理由只剩一条，也不会再对境外站提备案要求。
   *
   * 返回 60 的三种情况（都与旧口径严格对齐，保证分数不变）：
   *   · 页面自己展示了备案号 / 公安备案 / 备案查询入口 → 旧实现的 ICP 维度不加分；
   *   · 权威备案库确认确有备案（理论上 getSpoof 已被豁免，兜底保留）；
   *   · .cn 域名 → 仍由「缺备案号」那条单独 +18（法定要求，文案也改成只说 .cn）。
   */
  function _spoofBaseWeight(data) {
    const icp = (data && data.icp) || {};
    if (icp.hasIcpNumber || icp.hasGovIcp || icp.hasBeianLink) return 60;
    if (_hasVerifiedIcp(data)) return 60;
    const h = ((data && data.hostname) || '').toLowerCase();
    if (h.endsWith('.cn')) return 60;
    return 78;
  }

  function getBrandSignal(data) {
    // ---- 第 1 级：basic（查表 O(段数)，仅少量编辑距离）----
    const s = getSpoof(data);
    // 旧：weight 固定 60（另由「缺备案号」补 18，见 _spoofBaseWeight 的注释）
    // if (s) return { tier: 'basic', weight: 60, brand: s.brand, matchType: s.matchType, detail: s.detail };
    if (s) return { tier: 'basic', weight: _spoofBaseWeight(data), brand: s.brand, matchType: s.matchType, detail: s.detail };
    // 权威备案库确认有备案 → 第 2/3 级同样不跑（与 basic 的 ICP 联动口径一致）
    if (_hasVerifiedIcp(data)) return null;
    // ---- 第 2/3 级：隐藏分支（host 级缓存；首次计算含 token 矩阵）----
    const v = detectBrandVariantCached(data.hostname);
    if (!v) return null;
    const w = v.weight || 45;
    return {
      tier: w >= 45 ? 'variant' : 'embed',
      weight: w, brand: v.brand, matchType: v.matchType, detail: v.detail
    };
  }

  function detSpoof(data) {
    // ---- 网盘平台自指排除（与 detCloudDisk 同源问题）----
    // 蓝奏云等网盘自身的域名（lanzouw.com / lanzoux.com / lanzoui.com …）
    // 必然包含网盘品牌词（lanzou），会被「域名标签含品牌词」判定为仿冒，
    // 产生「访问蓝奏云 = 仿冒蓝奏云」的自指误判（实测 wwtr.lanzouw.com 因此 +60 分）。
    // 这里仅跳过「域名仿冒」这一个维度，其余检测（混淆脚本 / 沙箱探测 / 社工话术 /
    // 木马化文件名 / 双扩展名 / 网盘分发…）全部照常运行，
    // 因此托管在蓝奏云上的恶意文件依然可被检出。
    const h = (data.hostname || '').toLowerCase().replace(/^www\./, '');
    const isSelfCloud = h && (DATA.CLOUD_DISK_HOSTS || []).some((c) => h.indexOf(c) !== -1);
    if (isSelfCloud) return mk(false, 0, M('LBL_SPOOF'), '');

    // 旧（两条线在维度里手写顺序与分值，加一条线就要改一次这里）：
    // const s = getSpoof(data);
    // if (s) return mk(true, 60, M('LBL_SPOOF'), s.detail);
    // if (!_hasVerifiedIcp(data)) {
    //   const v = detectBrandVariantCached(data.hostname);
    //   if (v) { const r = mk(true, v.weight || 45, M('LBL_SPOOF_VARIANT'), v.detail); r.soft = true; return r; }
    // }
    // return mk(false, 0, M('LBL_SPOOF'), '');
    // 新：统一取最高置信度的信号（basic 60 / variant 45 / embed 30），只产出一条理由。
    const sig = getBrandSignal(data);
    if (!sig) return mk(false, 0, M('LBL_SPOOF'), '');
    /* 2026-12-14：非 .cn 的仿冒站按 78 分计（18 分是从「缺备案号」并过来的），
       依据后面补一句「未找到备案佐证」，让加分的来源看得见 —— 否则用户只看到 60 分的解释、
       分数却是 78，会以为算错了。 */
    /* ⚠️ sig.detail 有时是**消息对象**（branddomain 那条走 M()），不是字符串 ——
       无条件 `+` 会把它变成 "[object Object]"（2026-12-14 差分当场抓到）。
       只有「基础级 + 78 分」这一种才追加后缀，且必须确认 detail 是字符串。 */
    const _needNoIcp = (sig.tier === 'basic' && sig.weight > 60);
    const _detail = (!_needNoIcp)
      ? sig.detail
      : (typeof sig.detail === 'string' ? sig.detail + M('SPOOF_NOICP_SUFFIX') : sig.detail);
    const r = mk(true, sig.weight,
      sig.tier === 'basic' ? M('LBL_SPOOF') : M('LBL_SPOOF_VARIANT'), _detail);
    if (sig.tier !== 'basic') r.soft = true;
    return r;
  }

  function detIcpMissing(data) {
    const icp = data.icp || {};
    // ★ 权威核验优先：确认本域名确有备案 → 直接判合规，即使页面上一个字都没写。
    //   这是根治「大量合法国内站点（政府/企业/工具站）不在页面展示备案号，
    //   却被『缺备案号』误扣 35 分」的手段——页面文本扫描从此只作兜底。
    if (_hasVerifiedIcp(data)) return mk(false, 0, M('LBL_ICP_MISSING'), '');
    // ⚠️ 2026-10-27：品牌方自家站点（官网域名表命中，或注册域 SLD 恰好等于品牌词，
    //   如 drweb.cn / kaspersky.com.cn、以及 free.drweb.cn 这类子站）在 .cn 上
    //   完全可能把备案信息放在「关于我们」或仅以图片展示，页面文本扫不到。
    //   「缺备案号」这一弱信号的用途是识别伪造国内身份的钓鱼站，
    //   而品牌官方站的身份已由域名本身证明，故该维度直接弃权。
    if (_isBrandSelfSiteData(data)) return mk(false, 0, M('LBL_ICP_MISSING'), '');
    const isCn = (data.hostname || '').toLowerCase().endsWith('.cn');
    /* ★ 2026-12-14：本条**只对 .cn 说话**。
       旧（把「品牌仿冒」也算成中国语境 → 对境外仿冒站再扣 18 分，文案还写成「疑似面向国内用户」）：
    // 品牌仿冒（如 m1-update-secure.com 这类仿小米但非 .cn 的站）仍需 ICP 维度兜底
    const spoof = getSpoof(data);
    // 中国语境判定收紧为「.cn 域名」或「品牌仿冒」——ICP 备案是 .cn 的法定要求，
    // 不再对「仅含中文内容的 .com 官网」误扣（如 mi.com / samsung.com 中文页），根治整类官方站误判。
    const chineseContext = isCn || !!spoof;
    if (!chineseContext) return mk(false, 0, M('LBL_ICP_MISSING'), '');
       新：ICP 备案是**境内注册域名（.cn）**的法定要求；境外域名本来就不需要备案，
       不备案不构成任何证据。判定「面向谁」这件事代码里从来没有依据（页面语言、服务器位置
       都不参与），所以必须把口径收回到「域名后缀」这一个可验证的事实上。
       非 .cn 的仿冒站那 18 分已并进「域名仿冒」权重（见 _spoofBaseWeight），
       总分不变、理由不再重复，也不会对英文国际站说「面向国内用户」。 */
    if (!isCn) return mk(false, 0, M('LBL_ICP_MISSING'), '');
    if (icp.hasIcpNumber) return mk(false, 0, M('LBL_ICP_MISSING'), '');
    // 公网安备 / 公安局备案 / 联网备案 同样属于合规备案资质（高考志愿填报等正规 .cn 站常挂公安备案
    // 而非工信部 ICP 号），命中即视为合规，不再误扣「缺备案号」。
    if (icp.hasGovIcp) return mk(false, 0, M('LBL_ICP_MISSING'), '');
    // 页脚挂了工信部 / 全国互联网安全管理服务平台的官方备案查询入口 → 视为已声明备案资质，不扣分。
    // 绕过风险由 detIcpStolen 兜住：若权威备案库显示本域名无任何记录，该维度反而重罚 55 分。
    if (icp.hasBeianLink) return mk(false, 0, M('LBL_ICP_MISSING'), '');
    // ⚠️ 2026-08-31 权重 35→18。原因：35 分接近 warn 线（42）的八成，
    // 只要再叠加任意一条轻微信号即误报。而「页面上没写备案号」的成因极多——
    // 备案信息由 JS 异步渲染在页脚（实测 www.52pojie.cn 即属此类）、放在「关于」子页、
    // 或以图片形式展示，都会导致文本扫描取不到。它只是「缺少一项可信加成」，
    // 而非「存在恶意证据」，因此下调为真正的弱信号量级。
    return mk(true, 18, M('LBL_ICP_MISSING'), M('ICP_ICP_MISSING_07'));
  }

  // ============ 盗用他人 ICP 备案号（强特征，重罚）============
  // 钓鱼站惯用手法：在页脚抄一个真实存在的备案号伪装「已合规」，骗过只做页面文本扫描的检测。
  // 判定必须三条同时成立，避免任何误伤：
  //   ① 权威备案接口查询成功（queried）——查询失败一律不判，绝不冤枉；
  //   ② 权威结果为「本域名无备案记录」（!hasIcp）；
  //   ③ 页面上却确实展示了备案号（icp.hasIcpNumber）。
  // 三者同时成立时，页面上的备案号必定不属于本域名 → 盗用，属高置信恶意信号，列入 STRONG 组。
  function detIcpStolen(data) {
    const auth = data.icpAuth || {};
    const icp = data.icp || {};
    if (!auth.queried) return mk(false, 0, M('LBL_ICP_STOLEN'), '');   // 查询失败 → 不判
    if (auth.hasIcp) return mk(false, 0, M('LBL_ICP_STOLEN'), '');     // 确有备案 → 不判
    // 页面既没写备案号、也没挂官方备案查询入口 → 不属「盗用」，归「缺备案号」管
    if (!icp.hasIcpNumber && !icp.hasBeianLink) return mk(false, 0, M('LBL_ICP_STOLEN'), '');
    const shown = icp.icpNumber || M('ICP_ICP_STOLEN_06');
    return mk(true, 55, M('LBL_ICP_STOLEN'),
      M('ICP_ICP_STOLEN_05', { p0: shown }));
  }

  function detLowQuality(data) {
    const m = data.metrics || {};
    // 没有真实页面指标时不作判定（避免后台/测试只传 hostname 时误伤）
    if (!data.metrics || (!m.textLength && !m.domElementCount)) return mk(false, 0, M('LBL_LOW_QUALITY'), '');
    // 风险语境门槛：仅在「存在下载入口 / 跳转注入 / 域名仿冒」时计入，
    // 避免普通简陋但合法的小站（个人博客等）被「无框架+emoji+无备案」堆叠误判为银狐。
    if (!hasDownloadLink(data) && !_hasRedirectOrIframe(data) && !getSpoof(data)) return mk(false, 0, M('LBL_LOW_QUALITY'), '');
    // ★ SPA 骨架护栏：页面只是尚未渲染完，不能据此判「粗制滥造」（详见 _isUnrendered 说明）
    if (_isUnrendered(data)) return mk(false, 0, M('LBL_LOW_QUALITY'), '');
    let w = 0; const bits = [];
    const elem = m.domElementCount || 0;
    const ext = _resCount(m);   // 资源引用总数（含同域），非「第三方 CDN 数」
    const framework = m.framework;
    // ⚠️ 2026-08-31 收紧：ext < 12 门槛过高——把静态资源全部自托管（不用公共 CDN）
    // 的正规站一律算成「无外部资源」。改为「资源引用总数 < 4」，并要求 DOM 确实稀疏。
    if (elem < 150 && ext < 4) { w += 18; bits.push(M('DOM_LOW_QUALITY_37', { p0: elem })); }
    // ⚠️ 收紧：原 elem<300 且无框架即 +12。原生 JS / 服务端渲染（SSR）站点大量存在，
    // 「不用前端框架」本身完全不是恶意信号。改为仅在 DOM 也极稀疏时作为辅助信号。
    if (!framework && elem < 120) { w += 8; bits.push(M('DOM_LOW_QUALITY_36')); }
    if (m.emojiDensity > 6 && (m.textLength || 0) < 900) { w += 15; bits.push(M('DOM_LOW_QUALITY_35', { p0: m.emojiDensity })); }
    if ((m.textLength || 0) < 220 && (data.links || []).some(l => classifyLinkCached(l) !== 'other')) { w += 15; bits.push(M('DOM_LOW_QUALITY_34')); }
    if (ext < 3 && (data.links || []).some(l => { const c = classifyLinkCached(l); return c === 'exec' || c === 'download'; })) { w += 20; bits.push(M('DOM_LOW_QUALITY_33')); }
    if (w > 18) w = 18; // 弱信号封顶 25→18：页面简陋 ≠ 木马，不应逼近 warn 线
    return w > 0 ? mk(true, w, M('LBL_LOW_QUALITY'), joinM(bits, 'DOM_LOW_QUALITY_32')) : mk(false, 0, M('LBL_LOW_QUALITY'), '');
  }

  function detCodeEngineering(data) {
    const m = data.metrics || {};
    if (!data.metrics || (!m.textLength && !m.domElementCount)) return mk(false, 0, M('LBL_CODE_ENGINEERING'), '');
    // 风险语境门槛：仅在「存在下载入口 / 跳转注入 / 域名仿冒」时计入，
    // 简陋合法站（无下载/跳转/仿冒）不因此拿分。银狐投递站必有下载/跳转/仿冒，不受影响。
    if (!hasDownloadLink(data) && !_hasRedirectOrIframe(data) && !getSpoof(data)) return mk(false, 0, M('LBL_CODE_ENGINEERING'), '');
    // ★ SPA 骨架护栏：DOMContentLoaded 时前端尚未渲染，此刻的 DOM 数量不代表工程质量。
    //   实测 ghxi.com（DOM=30）/ workbuddy.cn（DOM=58）即被此维度误判 +40 分。
    if (_isUnrendered(data)) return mk(false, 0, M('LBL_CODE_ENGINEERING'), '');
    const scripts = data.scripts || [];
    const html = data.html || '';
    let w = 0; const bits = [];
    const elem = m.domElementCount || 0;
    const ext = _resCount(m);   // 资源引用总数（含同域），非「第三方 CDN 数」
    const scriptCnt = m.scriptCount || 0;
    const inlineCnt = m.inlineScriptCount || 0;
    const externalCnt = m.externalScriptCount || 0;
    const iframeCnt = m.iframeCount || 0;

    // 1) DOM 复杂度低 + 无主流框架 = 手搓/AI 生成站特征（视频 60 分代码工程化维度）
    //    ⚠️ 收紧 elem<200 → <120：200 个元素已是一个正常的中小型页面，门槛过宽。
    if (elem < 120 && !m.framework) { w += 18; bits.push(M('DOM_CODE_ENGINEERING_31', { p0: elem })); }
    if (elem < 100 && scriptCnt < 5) { w += 14; bits.push(M('DOM_CODE_ENGINEERING_30')); }

    // 2) 外部资源过少或过度单一：银狐模板常只引用 1~2 个外部脚本/统计
    //    ⚠️ 2026-08-31 收紧：原条件 (ext<=2 && scriptCnt>0) 命中面极广——把全部静态资源
    //    自托管在本域名下（不引用任何第三方 CDN）的正规站一律算「外部资源极少」。
    //    实测 lanzou.com（ext=0，资源全自托管）因此白扣 12 分。
    //    改为必须【同时】DOM 也稀疏，才视为「银狐单页模板」特征。
    if (ext <= 2 && scriptCnt > 0 && elem < 200) { w += 12; bits.push(M('DOM_CODE_ENGINEERING_29', { p0: ext })); }

    // 3) 脚本工程化：外部脚本 vs 内联脚本比例异常（银狐常内联混淆/打包）
    if (inlineCnt > 0 && externalCnt === 0 && scriptCnt >= 2) { w += 10; bits.push(M('DOM_CODE_ENGINEERING_28')); }

    // 4) 符号密度异常：单个大脚本内变量名/字符串极度稠密
    // ⚠️ 2026-08-31 收紧：原阈值 maxScriptLen>2000 且 avgDensity>1200 命中面过广——
    // 现代站点内联一段 2KB 的初始化/配置/埋点脚本极为普通（实测 ghxi、workbuddy、
    // lanzou 三站全部命中本条白扣 10 分）。真正值得警惕的是「整站逻辑塞进一个巨大内联块
    // 且没有任何外部脚本分离」，故把体积阈值抬到 20KB 并要求无外部脚本。
    let totalScriptLen = 0, maxScriptLen = 0;
    for (const s of scripts) { totalScriptLen += s.length; maxScriptLen = Math.max(maxScriptLen, s.length); }
    if (scripts.length > 0 && maxScriptLen > 20000 && externalCnt === 0 && scripts.length <= 3) {
      w += 10; bits.push(M('DOM_CODE_ENGINEERING_27'));
    }

    // 5) 与现有混淆/VM检测组合：若已命中混淆则加工程化分，避免重复满分
    if (data._obfuscationHit) { w += 12; bits.push(M('DOM_CODE_ENGINEERING_26')); }
    // ⚠️ 2026-10-27：原「命中沙箱探测再 +10」删除。
    //   vmDetection 本身已是 STRONG（命中即 danger），同一份证据在这里再计 10 分属重复计分，
    //   会把「一次误命中」放大成 45 分并稳定越过 warn/danger 线（Sangfor 即 35+10）。
    //   证据已经足够决定结论，无需二次加权。

    // 6) 存在跨域 iframe 框架但 DOM 极简单
    if (iframeCnt > 0 && elem < 300) { w += 8; bits.push(M('DOM_CODE_ENGINEERING_25', { p0: iframeCnt })); }

    // 封顶 40→28：代码工程化低属中风险（页面简陋 ≠ 木马）。
    // 40 分几乎等于「一条维度就把页面推到 warn(42) 门口」，与「中风险」定位不符。
    if (w > 28) w = 28;
    return w > 0 ? mk(true, w, M('LBL_CODE_ENGINEERING'), joinM(bits, 'DOM_CODE_ENGINEERING_24')) : mk(false, 0, M('LBL_CODE_ENGINEERING'), '');
  }

  // ============ 链接分析（按页面规模归一化）============
  // ⚠️ 2026-10-27 重写。原实现按**绝对条数**计分：
  //     externalCount>=5 且 downloadCount>=2 → +16；crossDomain>=1 → +10；
  //     duplicate>=5 → +8；domains>=6 → +8（合计封顶 50，实测大站稳定拿 42）。
  //   三个硬伤：
  //     ① 不按页面规模归一 —— 门户/企业站天然有几十个外链，与企业规模成正比，与恶意无关；
  //     ② 未去重 —— 导航/页脚同一链接重复几十次被算成「模板站重复链接」
  //        （实测 kaspersky 66 处、sangfor 64 处），纯属计数噪声；
  //     ③ classifyLink 把 href 含 "download" 的**导航链接**也计入下载入口，
  //        企业站的「下载中心」一个栏目就能贡献几十条。
  //   改为「下载入口占全部链接的比例」这一结构性指标：交付页的比例极高，
  //   内容站/企业站极低，且**天然与页面规模无关**——异步补进多少链接都不会让分数跳变。
  function detLinkAnalysis(data) {
    const links = data.links || [];
    const pageHost = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    const pageReg = getRegistrableDomain(pageHost);
    const pageBrand = getSiteBrandLabel(pageHost);

    // 先按 href 去重：同一链接在导航/页脚重复出现是常态，一链接只算一次
    const uniq = new Map();
    for (const l of links) {
      const href = (l && l.href) || '';
      if (!href || SKIP_HREF_RE.test(href)) continue;
      if (!uniq.has(href)) uniq.set(href, l);
    }

    let fileCnt = 0;      // 真实文件 / 网盘入口（exec / archive / cloud）
    let wordingCnt = 0;   // 仅有「下载」字样、但不指向文件的导航链接
    const domains = new Set();

    for (const [href, l] of uniq) {
      let host = '';
      try { host = _linkHost(l, pageHost); } catch (e) { host = ''; }
      const sameOrg = !!host && (
        (pageReg && getRegistrableDomain(host) === pageReg) ||
        (pageBrand && getSiteBrandLabel(host) === pageBrand)
      );
      if (host && host !== pageHost && !sameOrg) domains.add(getRegistrableDomain(host) || host);

      const c = classifyLinkCached(l);
      if (c === 'exec' || c === 'archive' || c === 'cloud') fileCnt++;
      else if (c === 'download') wordingCnt++;
    }

    const total = uniq.size || 1;
    const dlCnt = fileCnt + wordingCnt;
    const dlRatio = dlCnt / total;
    // 供其它维度（社工话术等）判断「本页是否为下载交付页」
    data._dlRatio = dlRatio;
    data._uniqueLinkCount = uniq.size;

    let w = 0; const bits = [];
    const pct = Math.round(dlRatio * 100);
    // 品牌方自家站点：官网/下载中心天然集中陈列多个安装包（卡巴斯基、Dr.Web 的下载页就是
    // 「一屏都是下载按钮」），「下载入口占比高」是该业态的必然结果，不是交付页特征。
    // 载荷级证据（可疑文件名 / 跨域投递 / 运行时取链）不受影响，仍由各自维度判定。
    const brandSelf = _isBrandSelfSiteData(data);
    if (brandSelf && dlRatio < 0.5) return mk(false, 0, M('LBL_LINK_ANALYSIS'), '');
    // ① 下载入口占比：交付页 10 条链接里 6 条下载（60%）；企业站 180 条里 8 条（4%）
    if (dlCnt >= 2 && dlRatio >= 0.3) { w += 16; bits.push(M('DL_LINK_ANALYSIS_26', { p0: dlCnt, p1: pct })); }
    // ② 跨域分发不在此计分 —— 由 detCrossDomainDownload 单独判定。
    //    原实现两处各算一次（+10 与 +20），同一份证据被计了两遍，
    //    也是「大站天然逼近 danger 线」的原因之一。
    // ③ 外链过度分散：仅对交付页有意义（内容站友链/合作方天然多域）
    if (domains.size >= 6 && dlRatio >= 0.25) { w += 8; bits.push(M('DL_LINK_ANALYSIS_25', { p0: domains.size })); }
    if (w > 24) w = 24;
    // 品牌方自家站点再封顶 8：即使整页都是下载入口，「品牌官网陈列自家安装包」也不构成交付页证据。
    if (brandSelf && w > 8) w = 8;
    return w > 0 ? mk(true, w, M('LBL_LINK_ANALYSIS'), joinM(bits, 'DL_LINK_ANALYSIS_24')) : mk(false, 0, M('LBL_LINK_ANALYSIS'), '');
  }

  function detCrossDomainDownload(data) {
    const links = data.links || [];
    const pageHost = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    const pageReg = getRegistrableDomain(pageHost);
    const pageBrand = getSiteBrandLabel(pageHost);
    // 同一链接在导航/页脚重复出现是常态，按 href 去重后再判，
    // 并且只按「不同目标域名」计数——同一分发商的多个链接不重复加分。
    const uniq = new Set();
    const crossHosts = new Set();
    for (const l of links) {
      const href = l.href || '';
      if (!href || SKIP_HREF_RE.test(href) || uniq.has(href)) continue;
      uniq.add(href);
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive' && c !== 'download') continue;
      let host = '';
      try { host = _linkHost(l, pageHost); } catch (e) { continue; }
      if (!host || host === pageHost) continue;
      // ⚠️ 2026-10-27 同组织豁免：同注册域或同主品牌标签（跨 TLD 自有 CDN）的下载链接
      //   是品牌官网的标准分发方式，不算「跨域分发」。
      const sameOrg = (getRegistrableDomain(host) === pageReg) || (getSiteBrandLabel(host) === pageBrand && pageBrand);
      if (sameOrg) continue;
      // ⚠️ 2026-08-31：把安装包托管到 GitHub Releases / 官方 CDN / 包管理器再从官网外链过去，
      // 是开源项目与中小软件官网的普遍做法（自建站省带宽），并非「规避检测的跨域分发」。
      // 载荷文件名本身可疑时（伪装系统进程 / 双扩展名等）不予豁免。
      if (isTrustedDownloadHost(host) && !_isPayloadishName(href)) continue;
      crossHosts.add(getRegistrableDomain(host) || host);
    }
    const cross = crossHosts.size;
    if (cross > 0) return mk(true, Math.min(cross * 10, 20), M('LBL_CROSS_DOMAIN_DOWNLOAD'), M('DL_CROSS_DOMAIN_DOWNLOAD_23', { p0: cross }));
    return mk(false, 0, M('LBL_CROSS_DOMAIN_DOWNLOAD'), '');
  }

  // ============ 指向已拦截的投递域名（#16 下载黑名单跨站复用）============
  // data.dlBlacklist 由内容脚本从后台取回（纯本地记录：过去真正被拦下来的那些载荷域名）。
  // 银狐落地页天天换、载荷 CDN 却长期复用，所以「新站 + 老载荷域名」是高价值信号。
  // 权重 45 归入 MEDIUM：单独命中不强制判危（避免早期一次误拦污染名单后无限传染），
  // 但与任意其它中/弱信号叠加即升级 danger。受保护域名在后台入库时已被拦下，不会进名单。
  function detBlacklistedPayload(data) {
    const list = data.dlBlacklist;
    if (!list || !list.length) return mk(false, 0, M('LBL_BLACKLISTED_PAYLOAD'), '');
    const set = new Set(list.map(function (d) { return String(d).toLowerCase(); }));
    const pageHost = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    const hit = new Set();
    for (const l of (data.links || [])) {
      const href = (l && l.href) || '';
      if (!href || SKIP_HREF_RE.test(href)) continue;
      let host = '';
      try { host = _linkHost(l, pageHost); } catch (e) { continue; }
      if (!host) continue;
      if (set.has(host)) { hit.add(host); continue; }
      // 子域名匹配：载荷桶常换子域（a1.cdn-x.top / a2.cdn-x.top），按注册域名命中
      const parts = host.split('.');
      for (let i = 1; i < parts.length - 1; i++) {
        const cand = parts.slice(i).join('.');
        if (set.has(cand)) { hit.add(cand); break; }
      }
    }
    if (!hit.size) return mk(false, 0, M('LBL_BLACKLISTED_PAYLOAD'), '');
    const names = joinM(Array.from(hit).slice(0, 3), 'DL_BLACKLISTED_PAYLOAD_22');
    return mk(true, 45, M('LBL_BLACKLISTED_PAYLOAD'),
      M('DL_BLACKLISTED_PAYLOAD_MAIN', { p0: names, p1: hit.size > 3 ? M('DL_ETC') : '' }));
  }

  function detDomainAge(data) {
    if (typeof data.domainAgeDays !== 'number') return mk(false, 0, M('LBL_DOMAIN_AGE'), '');
    const days = data.domainAgeDays;
    if (days < 30) return mk(true, 60, M('LBL_NEW_DOMAIN'), M('CERT_DOMAIN_AGE_02', { p0: days }));
    if (days > 180) return mk(true, -20, M('LBL_AGE_DISCOUNT'), M('CERT_DOMAIN_AGE_01', { p0: days }));
    return mk(false, 0, M('LBL_DOMAIN_AGE'), '');
  }

  // ⚠️ 2026-08-31 重构（实测第一误报源：5/5 良性样本全部命中本维度）
  // 旧实现的三个致命问题：
  //   ① hasKw 用 DOWNLOAD_KEYWORDS 扫【整页 HTML】，词表含「下载 / download / 安装 / 客户端」，
  //      而中文站页脚、导航、App 推广位几乎必然出现「下载」二字 → hasKw 恒为真，
  //      于是「页面存在 1 个 .exe 链接」即无条件 +22 分。
  //   ② 完全不看 .exe 链接【指向哪里】：GitHub Releases、微软官方 CDN、包管理器
  //      这类可信分发平台的安装包直链与投递站的自建落地包同等计分。
  //   ③ 完全不看【页面体量】：老牌论坛/软件目录站正文数万字、链接数百条，
  //      其中夹带几个安装包属正常业态，与「只有一个下载按钮的空壳页」判定强度相同。
  // 修复：可信分发平台链接不计分；话术要求「就近」而非全页；内容型大站少量安装包豁免；
  //      权重 22→12（单独不再足以把页面推过 warn 线，须与其他信号叠加）。
  // ============ 投递型文件名识别（放宽豁免时的兜底防线）============
  // 上述三条豁免（可信平台 / 就近话术 / 内容型大站）都可能被投递站针对性利用：
  // 灌一堆正文与内链把自己刷成「内容型大站」，或把下载按钮文案写成「继续」躲开话术判定。
  // 但载荷文件名本身是躲不掉的——它必须让受害者双击运行。以下四类文件名一旦出现，
  // 任何豁免都不再生效：
  //   ① 伪装 Windows 系统进程（svchost.exe / rundll32.exe …）——正规站绝不会提供
  //   ② 双扩展名伪装（发票.pdf.exe）
  //   ③ 纯随机串命名（8–40 位十六进制/数字，无任何语义）——自动化生成载荷特征
  //   ④ 中文诱饵命名（工资表.exe / 通知.exe / 附件.exe / 对账单.exe …）
  const _SYS_PROC_RE = /(?:^|[^a-z0-9])(?:svchost|rundll32|lsass|csrss|winlogon|dllhost|taskhost(?:w)?|conhost|spoolsv|services|smss|wininit|explorer|regsvr32|mshta|wscript|cscript)\.(?:exe|com|scr|pif)$/i;
  const _DOUBLE_EXT_RE = /\.(?:pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|zip|rar|7z|mp4|apk)\.(?:exe|scr|com|pif|bat|cmd|vbs|js|hta|lnk)$/i;
  const _RANDOM_NAME_RE = /(?:^|\/)(?:[0-9a-f]{8,40}|\d{8,20})\.(?:exe|msi|scr|com|pif|bat|cmd|vbs|hta|lnk)$/i;
  const _CN_LURE_NAME_RE = /(?:工资|薪资|奖金|补贴|通知|通告|文件|附件|对账|账单|发票|合同|报表|简历|名单|投诉|举报|判决|传票|催收|资料|照片|视频|安装包|驱动|补丁|激活|破解)[^/]{0,12}\.(?:exe|msi|scr|com|pif|bat|cmd|vbs|hta|lnk)$/i;

  function _payloadFileName(href) {
    const s = String(href || '').split('#')[0].split('?')[0];
    return (s.split('/').pop() || '').toLowerCase();
  }
  function _isPayloadishName(href) {
    const name = _payloadFileName(href);
    if (!name) return false;
    if (_SYS_PROC_RE.test(name)) return true;
    if (_DOUBLE_EXT_RE.test(name)) return true;
    if (_RANDOM_NAME_RE.test('/' + name)) return true;
    if (_CN_LURE_NAME_RE.test(decodeURIComponentSafe(name))) return true;
    const bad = DATA.KNOWN_BAD_FILENAMES || [];
    if (bad.some(b => name === String(b).toLowerCase())) return true;
    const pats = DATA.SUSPICIOUS_DOWNLOAD_NAME_PATTERNS || [];
    if (pats.some(re => { try { return re.test(name); } catch (e) { return false; } })) return true;
    return false;
  }
  function decodeURIComponentSafe(s) {
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }

  // ============ 空壳投递页识别 ============
  // 「整个页面除了一个下载链接几乎什么都没有」本身就是投递页的核心形态。
  // 与 _isUnrendered 的区别：未渲染 SPA 会带有 mount point / 打包产物脚本 / 大量资源引用，
  // 而空壳投递页是真的没有内容。故此处显式排除未渲染情形，避免与 SPA 护栏冲突。
  function _isShellPage(data) {
    if (_isUnrendered(data)) return false;
    const m = data.metrics || {};
    if (!data.metrics) return false;
    const elem = m.domElementCount || 0;
    const textLen = m.textLength || 0;
    const links = (data.links || []).length;
    return elem > 0 && elem < 150 && textLen < 400 && links < 8;
  }

  function detDirectExec(data) {
    const links = data.links || [];
    const pageHost = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    let execCount = 0, archCount = 0, trustedSkipped = 0;
    let execNearKw = 0;   // 链接自身文本/文件名带下载话术的可执行链接数
    let payloadish = [];  // 命中投递型文件名的载荷（不吃任何豁免）
    const DL_KW = DATA.DOWNLOAD_KEYWORDS || [];
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive') continue;
      const isBadName = _isPayloadishName(l && l.href);
      // ① 可信分发平台豁免：GitHub Releases / 官方 CDN / PyPI 等
      //    ——但文件名本身就是投递特征时不豁免（可信平台同样会被滥用托管载荷）
      const lh = _linkHost(l, pageHost);
      // ⚠️ 2026-10-27：官方域名（含品牌方自有 CDN，如 dl.kaspersky.com / download.drweb.com）
      //   上的安装包直链是厂商标准分发方式，不计「直链可执行文件」。命中投递型文件名时不豁免。
      if ((isTrustedDownloadHost(lh) || isOfficialDomain(lh)) && !isBadName) { trustedSkipped++; continue; }
      if (isBadName) payloadish.push(_payloadFileName(l && l.href));
      if (c === 'exec') {
        execCount++;
        const near = ((l.href || '') + ' ' + (l.text || '')).toLowerCase();
        if (DL_KW.some(k => near.includes(k.toLowerCase()))) execNearKw++;
      } else {
        archCount++;
      }
    }

    // ★ 兜底防线：出现投递型文件名 → 跳过后续所有豁免逻辑，按正常权重计分。
    //   文件名本身的恶意判定归 payloadNamePattern 维度（STRONG 组）负责重罚，
    //   此处不重复计分，只是不让豁免把这条链接洗白。
    if (payloadish.length) {
      return mk(true, 12, M('LBL_EXEC_DOWNLOAD'),
        M('DL_DIRECT_EXEC_21', { p0: payloadish.length }));
    }

    // ③ 内容型大站（正文充实 + 链接繁多）夹带少量安装包 → 正常业态，不计分。
    //    投递站不具备这种体量：它们正文短、链接少、目标单一。
    if (_isContentRichSite(data) && execCount <= 3 && archCount <= 5) {
      return mk(false, 0, M('LBL_EXEC_DOWNLOAD'), '');
    }

    if (execCount > 0) {
      // ② 话术判定改为「就近」：链接文本/文件名本身带下载话术才算强化信号。
      //    仅凭页面别处出现「下载」二字不再作为升格依据。
      const strong = execNearKw > 0 || execCount > 2;
      if (!strong && execCount === 1) {
        // 孤立一个 .exe 链接、且链接本身无下载话术 → 通常是正规站的客户端下载入口。
        // 但若整个页面就是个空壳（DOM 稀疏 + 正文极短 + 链接极少），
        // 「全站只有一个 exe」恰恰是投递页的典型形态，此时照常计分。
        if (_isShellPage(data)) {
          return mk(true, 12, M('LBL_EXEC_DOWNLOAD'),
            M('DL_DIRECT_EXEC_20'));
        }
        return mk(false, 0, M('LBL_EXEC_DOWNLOAD'), '');
      }
      const d = catM([
        M('DL_DIRECT_EXEC_19', { p0: execCount }),
        execNearKw > 0 ? M('DL_DIRECT_EXEC_18') : '',
        trustedSkipped > 0 ? M('DL_DIRECT_EXEC_17', { p0: trustedSkipped }) : ''
      ]);
      return mk(true, 12, M('LBL_EXEC_DOWNLOAD'), d);
    }
    // 压缩包：须多个且带就近话术，权重下调 18→8
    if (archCount >= 2) {
      return mk(true, 8, M('LBL_DIRECT_ARCHIVE'), M('DL_DIRECT_EXEC_16', { p0: archCount }));
    }
    return mk(false, 0, M('LBL_EXEC_DOWNLOAD'), '');
  }

  // 脚本/标签内是否把下载重定向到网盘域名（仅认「URL 形态」，避免正文/教程文字提及误判）
  function _cloudUrlInScripts(data) {
    const s = ((data._joinedScripts || '') + '\n' + (data.html || '')).toLowerCase();
    for (const c of (DATA.CLOUD_DISK_HOSTS || [])) {
      if (c.indexOf('.') !== -1) {
        if (new RegExp('(?:https?:\\/\\/|\\/\\/)[^\\s\'"]*' + c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(s)) return true;
      } else {
        const tok = c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp('(?:https?:\\/\\/|\\/\\/)[^\\s\'"]*(?:^|\\.)' + tok + '[a-z0-9]*\\.').test(s)) return true;
      }
    }
    return false;
  }

  function detCloudDisk(data) {
    // ---- 自指排除：当前站点本身就是一个网盘平台时，不应把它判为「网盘分发」----
    // 原实现直接扫页面 HTML 是否包含网盘域名字符串，而网盘自己的页面必然包含自己的域名
    // （如 wwtr.lanzouw.com 页面满是 "lanzou"、pan.baidu.com 满是 "pan.baidu.com"），
    // 导致「访问网盘官网 = 命中网盘分发 +30」的自指误判，这是 lanzouw / 百度网盘 /
    // Google Drive 等官网被误拦的主因。此处先判断自指，是网盘本体则本维度不计分
    // （外链指向网盘的检测照常：用户仍可从网盘页跳到第三方投递页，那条链路不受影响）。
    const selfHost = (data.hostname || '').toLowerCase().replace(/^www\./, '');
    const isSelfCloud = selfHost && (DATA.CLOUD_DISK_HOSTS || []).some((h) => selfHost.indexOf(h) !== -1);
    // ⚠️ 2026-08-31 二次修复：上一版仅排除「自指」，仍保留「网盘站内有跳到其他网盘的
    // 链接 → +30」的分支。但网盘官网首页天然会出现其他网盘域名——帮助文档的迁移教程、
    // 「支持从 X 网盘导入」的功能介绍、页脚合作与友链、乃至竞品对比表都会触发。
    // 实测 www.lanzou.com 因 3 个此类链接被 +30 分。
    // 「网盘分发」这一维度的本意是识别【非网盘站把安装包托管到网盘来规避检测】，
    // 对网盘平台本体而言该语义根本不成立，故整条维度对网盘本体一律弃权。
    // （托管在网盘上的恶意文件仍由文件名/双扩展名/密码压缩包等维度照常检出。）
    if (isSelfCloud) return mk(false, 0, M('LBL_CLOUD_DISK'), '');

    const links = data.links || [];
    let n = 0;
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c === 'cloud') n++;
    }
    // ⚠️ 2026-10-27 误报治理：去掉「整页 HTML 文本扫描网盘域名」这一分支。
    // 原实现只要页面正文/教程里【提到】一次 pan.baidu.com / lanzou 等字眼（并非真有下载入口）
    // 就 +30，是软件资讯站、技术教程页被误判「网盘分发」的主因（例如一篇讲压缩包的
    // 文章顺带提了一句网盘，整页被 +30 并叠加其它弱信号推过 warn 线）。
    // 改为只认两类真实分发信号：
    //   ① 页面存在指向网盘域名的真实链接（n>0，且 classifyLink 已按 hostname 标签边界判定）；
    //   ② JS 在脚本里把下载地址重定向到网盘（避免漏掉「脚本跳转式」分发）。
    // 纯文字提及不再计分。
    if (n > 0) return mk(true, 30, M('LBL_CLOUD_DISK'), M('DL_CLOUD_DISK_15', { p0: n }));
    if (_cloudUrlInScripts(data)) return mk(true, 30, M('LBL_CLOUD_DISK'), M('DL_CLOUD_DISK_14'));
    return mk(false, 0, M('LBL_CLOUD_DISK'), '');
  }

  function detObfuscation(data) {
    const scripts = data.scripts || [];
    let hit = false, detail = '';
    for (const s of scripts) {
      for (const p of (DATA.OBFUSCATION_PATTERNS || [])) {
        if (p.test(s)) { hit = true; detail = M('DOM_OBFUSCATION_23'); break; }
      }
      if (hit) break;
    }
    return mk(hit, 30, M('LBL_OBFUSCATED_JS'), detail);
  }

  // ============ 沙箱探测 / 恶意代码 ============
  // 判定分层，避免「正文里提到 VMware」被当成探测代码（STRONG，命中即 danger）：
  //   ① 已知恶意/落地载荷片段（PowerShell 编码执行、Defender 排除、内存注入…）→ 硬证据；
  //   ② 自我表明意图的探测代码串（anti-debug / isVM / sandboxCheck…）→ 硬证据；
  //   ③ 产品名（VMware / VirtualBox / Wireshark…）→ 必须与「探测语境」同处出现，
  //      即附近有 navigator./webgl/getParameter/hardwareConcurrency/WMI 等取指纹的写法。
  //      这条是本轮误报治理的关键：Sangfor 命中的是内嵌 CMS 数据里的「vmware 替代方案」，
  //      附近只有 JSON 字段，没有取任何运行环境属性。
  function detVm(data) {
    const scripts = data.scripts || [];
    if (!scripts.length) return mk(false, 0, M('LBL_VM_DETECTION'), '');
    const lower = data._joinedScriptsLower || '';

    for (const p of (DATA.KNOWN_BAD_SNIPPETS || [])) {
      if (p.test(lower)) return mk(true, 35, M('LBL_VM_DETECTION'), M('DOM_VM_22'));
    }
    for (const p of (DATA.VM_CODE_PATTERNS || DATA.VM_DETECTION_PATTERNS || [])) {
      if (p.test(lower)) return mk(true, 35, M('LBL_VM_DETECTION'), M('DOM_VM_21'));
    }

    const termRe = DATA.VM_PROBE_TERMS;
    const ctxRe = DATA.VM_PROBE_CONTEXT;
    if (termRe && ctxRe) {
      termRe.lastIndex = 0;
      let m, hitTerm = '';
      while ((m = termRe.exec(lower)) !== null) {
        const win = lower.slice(Math.max(0, m.index - 160), m.index + 160);
        if (ctxRe.test(win)) { hitTerm = m[0]; break; }
      }
      if (hitTerm) {
        return mk(true, 35, M('LBL_VM_DETECTION'),
          M('DOM_VM_20', { p0: hitTerm }));
      }
    }
    return mk(false, 0, M('LBL_VM_DETECTION'), '');
  }

  function detSocial(data) {
    const text = data._titleHtmlLower;
    let strong = 0, weak = 0;
    for (const kw of SOCIAL_STRONG_LOWER) if (text.includes(kw)) strong++;
    for (const kw of SOCIAL_WEAK_LOWER) if (text.includes(kw)) weak++;
    // 供组合升级规则使用：只有「强诱导」话术才参与「下载分发 + 社工话术」的致命组合升级。
    // 否则正规软件下载站（页面含"限时/福利/领取"等营销词 + 下载按钮）会被直接判死。
    data._socialStrong = strong > 0;
    // ⚠️ 2026-10-27：弱词（业态词/新闻词：名单、限时、最新通知、培训资料…）只在
    //   「本页确为下载交付页」时才计入。企业官网/新闻中心的这类词是正常文案，
    //   与社工诱导无关——实测 Sangfor 因 2~3 个此类词白拿 4~6 分，成为压线的最后一根稻草。
    const dlRatio = (typeof data._dlRatio === 'number') ? data._dlRatio : 0;
    const weakScore = (dlRatio >= 0.25) ? weak * 2 : 0;
    const w = strong * 8 + weakScore;
    if (w > 0) return mk(true, Math.min(w, 24), M('LBL_SOCIAL'), catM([
      M('SCAM_SOCIAL_05', { p0: strong, p1: weak }),
      weakScore ? '' : M('SCAM_SOCIAL_04')
    ]));
    return mk(false, 0, M('LBL_SOCIAL'), '');
  }

  function detFakeOfficial(data) {
    if (isOfficialDomain(data.hostname)) return mk(false, 0, M('LBL_FAKE_OFFICIAL'), '');
    // ⚠️ 2026-10-27 自品牌豁免：注册域 SLD 恰好是品牌词且后缀为品牌方常规后缀
    //   （kaspersky.com.cn / drweb.cn），这是品牌方自己的站点，页面出现「官方版 / 正版」
    //   属常态。后缀白名单见 _isReputableSuffix —— kaspersky.xyz 这类仿冒域名不在此列。
    if (_isBrandSelfSiteData(data)) return mk(false, 0, M('LBL_FAKE_OFFICIAL'), '');
    const text = data._titleHtmlLower;
    let n = 0;
    for (const kw of FAKE_OFFICIAL_LOWER) if (text.includes(kw)) n++;
    if (n > 0) return mk(true, Math.min(n * 4, 16), M('LBL_FAKE_OFFICIAL'), M('SCAM_FAKE_OFFICIAL_03', { p0: n }));
    return mk(false, 0, M('LBL_FAKE_OFFICIAL'), '');
  }

  // 判断一个跳转目标是否为「真实外部异品牌」域名（需警惕），排除站内/同品牌/同注册域。
  function _isExternalRedirectTarget(url, pageHost) {
    if (!url) return false;
    if (/^[#/?]/.test(url)) return false;             // 相对路径 / 锚点 → 站内
    if (!/^https?:\/\//i.test(url)) return false;      // 非绝对 URL（变量拼接等）→ 不判
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) { return false; }
    if (!host || host === (pageHost || '').toLowerCase()) return false;
    const pageBrand = getSiteBrandLabel(pageHost);
    if (getSiteBrandLabel(host) === pageBrand && pageBrand) return false; // 同品牌跨域（自有 CDN / 多语言站）
    if (getRegistrableDomain(host) === getRegistrableDomain(pageHost)) return false; // 同注册域子域
    return true;
  }
  function detRedirect(data) {
    const html = data.html || '';
    let hit = false, detail = '';
    // meta refresh 自动跳转（仅当跳向真实外部异品牌域名）
    const metaM = html.match(/<meta[^>]+http\-equiv\s*=\s*['"]?refresh[^>]*?(?:url\s*=\s*['"]?([^'">\s]+)|content\s*=\s*['"][^'"]*?url\s*=\s*['"]?([^'">\s]+))/i);
    if (metaM && _isExternalRedirectTarget(metaM[1] || metaM[2], data.hostname)) {
      hit = true; detail = M('REDIR_REDIRECT_05');
    }
    // 脚本内 location.href= / window.open( / setTimeout(…location 跳转（排除站内与同品牌）
    if (!hit) {
      const navM = html.match(/location\.(?:href|replace|assign)\s*=\s*['"]([^'"]+)['"]|window\.open\s*\(\s*['"]([^'"]+)['"]/i)
        || html.match(/setTimeout\s*\(\s*function[\s\S]{0,60}?https?:\/\/([^'"\s)\]]+)/i);
      if (navM) {
        const url = navM[1] || navM[2] || navM[3] || '';
        if (_isExternalRedirectTarget(url, data.hostname)) { hit = true; detail = M('REDIR_REDIRECT_04'); }
      }
    }
    // 跨域 iframe 嵌套（排除同品牌 / 同注册域子域与已白名单平台）
    if (!hit && (data.iframeSrcs || []).some(src => {
      try {
        const h = new URL(src, 'http://' + data.hostname).hostname.toLowerCase();
        const ph = (data.hostname || '').toLowerCase();
        if (h === ph) return false;
        const pb = getSiteBrandLabel(ph), hb = getSiteBrandLabel(h);
        if (hb === pb && pb) return false;
        if (getRegistrableDomain(h) === getRegistrableDomain(ph)) return false;
        return true;
      } catch (e) { return false; }
    })) { hit = true; detail = M('REDIR_REDIRECT_03'); }
    // ★ 2026-11-11 权重下调 25 → 12：本条把「外跳注入」和「跨域 iframe 嵌套」混在同一个出口，
    //   而后者在正规大站极其常见（同意管理 / 视频 / 客服 / 评论组件），Evernote 正常下载页就是被它
    //   加了 25 分并凑成「3 项中风险」。仍保留为一个独立评分项，但只按辅助信号计分；
    //   真正的 meta refresh / 脚本外跳通常同时命中 linkAnalysis / downloadRedirector / domainAge 等，不会因此漏判。
    return mk(hit, 12, M('LBL_REDIRECT'), detail);
  }

  // ============ NOAH 投递组件检测 ============
  // 银狐新型「运行时取链」投递组件：恶意下载地址不在静态 HTML 里，
  // 而是页面加载后由 JS 从多个中继后端（relays.json / api.php）动态拉取 download_link 再触发下载。
  // 以此规避「静态 URL 特征」检测——这是 deepseek-mac.com.cn 等站曾绕过本扩展的根本原因。
  // 锚定 NOAH 专属内部标识（与落地域名无关，域名轮换仍有效），且需多标记同时命中避免误报。
  function detNoahKit(data) {
    const scripts = data.scripts || [];
    const joined = data._joinedScripts;
    if (!joined) return mk(false, 0, M('LBL_NOAH_KIT'), '');
    // 必须先出现 NOAH 专属标识之一，才可能是该组件（避免 download_link 等通用词误伤正常站）
    if (!/NOAH_DL_REV|noah_relay_pool/i.test(joined)) return mk(false, 0, M('LBL_NOAH_KIT'), '');
    const markers = [
      /NOAH_DL_REV/i, /noah_relay_pool/i, /api\.php\?t=/i, /relays\.json/i,
      /DISCOVERY\s*=/i, /download_link/i, /startDownload/i, /POOL_KEY/i
    ];
    let hit = 0;
    for (const p of markers) if (p.test(joined)) hit++;
    if (hit >= 3 && /download_link/i.test(joined)) {
      return mk(true, 50, M('LBL_NOAH_KIT'),
        M('INTEL_NOAH_KIT_05'));
    }
    return mk(false, 0, M('LBL_NOAH_KIT'), '');
  }

  // ============ 通用「运行时取链投递」检测（与组件名/落地域名无关） ============
  // 银狐一类「运行时取链」投递手法的通用指纹：恶意下载地址不在静态 HTML，
  // 而是页面 JS 运行时从外部中继/配置/后端动态取得下载链接，再创建隐藏 <a> 并 .click() 触发下载，
  // 刻意规避「静态 URL 特征」检测。本检测器不依赖任何组件专属标识（如 NOAH_*/noah_relay_pool），
  // 只认「投递机制」——无论攻击者把组件改名还是轮换落地域名都通用，根治「只针对单一站点」的盲区。
  function detRuntimeDownload(data) {
    const html = data.html || '';
    const scripts = data.scripts || [];
    const joined = data._joinedScripts;
    if (!joined) return mk(false, 0, M('LBL_RUNTIME_DOWNLOAD'), '');
    // 机制①：运行时创建隐藏锚点并 .click() 触发导航/下载（createElement('a')…a.click() / appendChild…click()）
    const tempAnchorClick = /createElement\(\s*['"]a['"]\s*\)[\s\S]{0,600}?\.click\(\)/i.test(joined) ||
                            /appendChild\([^)]*\)[\s\S]{0,300}?\.click\(\)/i.test(joined);
    if (!tempAnchorClick) return mk(false, 0, M('LBL_RUNTIME_DOWNLOAD'), '');
    // 机制②：下载链接来自运行时获取（外部中继/配置/变量），而非写死在静态 HTML。
    // 用「下载链接变量名」或「relay 风格 fetch」判定，避免误伤正常站（config/dl 等常见词不计入）。
    const runtimeLink = /(download_link|durl|file_url|down_url|downloadUrl|apk_url|exe_url|getDownloadUrl|fileLink|download_url)/i.test(joined) ||
                        /(relays\.json|api\.php|relayPool|getRelay|fetch\(['"][^'"]*relay)/i.test(joined);
    if (!runtimeLink) return mk(false, 0, M('LBL_RUNTIME_DOWNLOAD'), '');
    // 机制③：页面确有下载入口（避免误伤正常站用 createElement('a').click() 做复制/分享等 benign 用途）
    const hasDlEntry = /(下载|立即下载|免费下载|高速下载|官方下载|电脑版|btn-download|data-download|download)/i.test(html) ||
                       /(下载|立即下载|免费下载)/i.test(joined);
    if (!hasDlEntry) return mk(false, 0, M('LBL_RUNTIME_DOWNLOAD'), '');
    return mk(true, 50, M('LBL_RUNTIME_DOWNLOAD'),
      M('REDIR_RUNTIME_DOWNLOAD_02'));
  }

  // ============ 极简自跳转下载中转页检测 ============
  // 银狐新型「瞬间下载」中转页：页面本身近乎空白、仅加载流量统计（如 51.la），
  // 再用 JS（window.location.replace）或 meta refresh 在数百毫秒内自跳转到带下载参数的同域 URL，
  // 该 URL 由服务端直接吐二进制附件（Content-Disposition: attachment），内容脚本看不到响应体而无法拦。
  // 这是 sau912om.com/inst15 等站「跳转没被去掉」的手法。
  function detDownloadRedirector(data) {
    const html = data.html || '';
    const scripts = data.scripts || [];
    const scriptText = data._joinedScripts;
    const host = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    // 同源自跳转：JS 改写 location，或 meta refresh 指向同域（含 noscript 内的）
    const jsSelfRedirect = /(?:window\.)?location\.(?:replace|assign|href)\s*=\s*['"`](\/[^'"`]|https?:\/\/[^'"`]*\.)?/i.test(scriptText);
    const metaSelf = (data.metaRefreshUrls || []).some(function (m) {
      const u = m.url || '';
      if (/^(https?:)?\/\//i.test(u)) {
        try { return new URL(u).hostname.toLowerCase().replace(WWW_RE, '') === host; } catch (e) { return false; }
      }
      return u.indexOf('/') === 0;
    });
    if (!jsSelfRedirect && !metaSelf) return mk(false, 0, M('LBL_DOWNLOAD_REDIRECTOR'), '');
    // 收窄误报：正常 SPA 有完整 DOM；仅「极简页面 + (统计脚本 | 下载参数)」才认作中转页
    const textLen = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().length;
    const tinyBody = (data.metrics && (data.metrics.domElementCount || 0) < 50) || textLen < 250;
    const hasAnalytics = /sdk\.51\.la|51\.la|cnzz|tongji|matomo|gtag|gtm|analytics/i.test(html + scriptText);
    const dlParam = /[?&](?:la_)?download|dl=|file=|exe=|soft=|pc=|mac=|win=/i.test(scriptText + html);
    if (tinyBody && (hasAnalytics || dlParam)) {
      return mk(true, 45, M('LBL_DOWNLOAD_REDIRECTOR'),
        M('REDIR_DOWNLOAD_REDIRECTOR_01'));
    }
    return mk(false, 0, M('LBL_DOWNLOAD_REDIRECTOR'), '');
  }

  // 是否存在「可执行/压缩包/网盘/下载」类链接（用于门控文本类检测，降低误报）
  function hasDownloadLink(data) {
    const links = data.links || [];
    return links.some((l) => {
      const c = classifyLinkCached(l);
      return c === 'exec' || c === 'archive' || c === 'cloud' || c === 'download';
    });
  }

  // ============ 银狐「木马化正版软件」投递检测 ============
  // 手搓银狐站常把流行软件（微信/钉钉/WPS/迅雷/QQ 等）重打包成带毒安装包分发，
  // 且页面做得像正版下载站——这是「疑似风险却漏判」的主因。
  // 特征：下载链接的文件名/文本含品牌词，且为可执行或压缩包扩展名 → 强风险。
  // ⚠️ 2026-08-31 重构：原实现把「页面以品牌软件名义提供下载」也归入本维度并列为
  // STRONG 强特征，而 medium 档 strongToDanger=1 —— 命中即直接判 danger。
  // 实测 tool.lu 总分仅 52（低于 danger 线 72）却因本维度被强制判危；
  // 果核剥壳 ghxi.com 同样命中。原因有两层：
  //   ① 品牌词用 indexOf 子串匹配，短词（ie/tor/word/wps…）在任意页面都能命中；
  //   ② 匹配范围是【整页 HTML】，任何软件站/工具站/技术社区都必然同时出现
  //      「某品牌名」与「最新版/客户端/安装包」这类词。
  // 修复：本维度只保留真正高置信的「下载链接文件名含品牌词」（分支 1，仍属 STRONG），
  //      并加词边界匹配 + 可信分发平台豁免；分支 2 拆分为独立的弱信号维度
  //      detBrandedSoftSite（见下），不再参与强特征直判。
  function detBrandedExe(data) {
    const links = data.links || [];
    const pageHost = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive') continue;
      // 可信分发平台（GitHub Releases / 官方 CDN / 包管理器）上的品牌安装包是正常分发
      const lh = _linkHost(l, pageHost);
      if (isTrustedDownloadHost(lh)) continue;
      // 链接指向品牌自己的官网 → 是官方下载入口，不是仿冒投递
      if (isOfficialDomain(lh)) continue;
      // 旧：直接用原始 blob 匹配，导致 `.msi` 扩展名 / `android` 平台名被当品牌词（见 _cleanBrandBlob）
      // const blob = ((l.href || '') + ' ' + (l.text || '')).toLowerCase();
      // if (blobHasBrand(blob)) {
      //   const b = _matchedBrand(blob);
      const blob = _cleanBrandBlob(((l.href || '') + ' ' + (l.text || '')).toLowerCase());
      if (blobHasBrand(blob)) {
        const b = _matchedBrand(blob);
        return mk(true, 40, M('LBL_BRANDED_EXE'),
          M('DL_BRANDED_EXE_MAIN', {
            p0: l.text || l.href,
            p1: b || M('LBL_KNOWN_SOFT'),
            p2: c === 'exec' ? M('DL_KIND_EXEC') : M('DL_KIND_ARCHIVE')
          }));
      }
    }
    return mk(false, 0, M('LBL_BRANDED_EXE'), '');
  }

  // ============ 「以品牌软件名义提供下载」——弱信号维度 ============
  // 由 detBrandedExe 分支 2 拆分而来，定位从 STRONG 降为 WEAK，权重 22→10。
  // 依据：正规软件目录站（果核剥壳/ZNDS/便携软件站）与在线工具站的业态本身就是
  // 「介绍某品牌软件 + 提供下载」，这一组合无法区分善恶，只能作为堆叠时的辅助信号。
  // 同时把品牌词匹配范围从【整页 HTML】收紧为【标题 + 下载链接文本/文件名】，
  // 避免页脚友链、导航、推荐位里的品牌名参与判定。
  function detBrandedSoftSite(data) {
    if (!hasDownloadLink(data)) return mk(false, 0, M('LBL_BRANDED_SOFT_SITE'), '');
    const pageHost = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    const pageBrand = getSiteBrandLabel(pageHost);
    // 仅在标题 + 下载类链接的文本/href 内查找品牌词
    let scope = (data.title || '').toLowerCase();
    for (const l of (data.links || [])) {
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive' && c !== 'download') continue;
      const lh = _linkHost(l, pageHost);
      if (isTrustedDownloadHost(lh) || isOfficialDomain(lh)) continue;
      scope += ' ' + ((l.href || '') + ' ' + (l.text || '')).toLowerCase();
    }
    if (!scope.trim()) return mk(false, 0, M('LBL_BRANDED_SOFT_SITE'), '');
    const lowerHtml = data._lowerHtml;
    const hasDistWording = /(安装包|客户端|pc版|电脑版|官方版|完整版|绿色版|本地下载|最新版|修复补丁|离线安装包|升级包|离线包|便携版|免安装版|纯净版|高速下载)/.test(lowerHtml);
    if (!hasDistWording) return mk(false, 0, M('LBL_BRANDED_SOFT_SITE'), '');
    // 与 detBrandedExe 同口径：先抹掉扩展名 / 平台名，避免 `.msi`、`android` 被当品牌词
    const brandScope = _cleanBrandBlob(scope);
    if (blobHasBrand(brandScope)) {
      const b = _matchedBrand(brandScope);
      // ⚠️ 2026-10-27 自品牌豁免：命中品牌词恰好是页面自身主品牌（如 kaspersky 官网下载页标题含
      //   kaspersky）→ 这是品牌方自己的下载页，不是「以品牌名义投递」的软件目录站，不计分。
      if (b && b === pageBrand) return mk(false, 0, M('LBL_BRANDED_SOFT_SITE'), '');
      return mk(true, 10, M('LBL_BRANDED_SOFT_SITE'), M('DL_BRANDED_SOFT_MAIN', { p0: b || M('LBL_KNOWN_SOFT') }));
    }
    return mk(false, 0, M('LBL_BRANDED_SOFT_SITE'), '');
  }

  // ============ 已知木马化投递物文件名检测 ============
  // 与 iocs.js 的 KNOWN_BAD_FILENAMES / SUSPICIOUS_DOWNLOAD_NAME_PATTERNS 联动：
  // 样本（bzy.exe=假冒 A Great VPN、shanlian_VPN_64.exe=假冒闪连VPN）经静态分析提取的文件名
  // 作为「稳定可观测」的 IOC——MV3 扩展读不到下载字节，文件名是银狐木马化安装包最可靠的识别锚点之一。
  // 精确命中已知文件名 → 强特征（STRONG）；仅符合可疑命名模式 → 中风险（MEDIUM）。
  function _fileNameOf(l) {
    const href = (l && l.href) || '';
    const fromHref = href.split(/[?#]/)[0].split('/').pop() || '';
    const fromText = (l && l.text) || '';
    return (fromHref + ' ' + fromText).toLowerCase().trim();
  }
  function detBadPayloadName(data) {
    const links = data.links || [];
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive') continue;
      const name = _fileNameOf(l);
      if (!name) continue;
      for (const f of (DATA.KNOWN_BAD_FILENAMES || [])) {
        if (name === f) {
          return mk(true, 45, M('LBL_BAD_PAYLOAD_NAME'), M('DL_BAD_PAYLOAD_NAME_13', { p0: name }));
        }
      }
      for (const p of (DATA.SUSPICIOUS_DOWNLOAD_NAME_PATTERNS || [])) {
        if (p.test(name)) {
          return mk(true, 25, M('LBL_SUSPICIOUS_INSTALLER_NAME'), M('DL_BAD_PAYLOAD_NAME_12', { p0: name }));
        }
      }
    }
    return mk(false, 0, M('LBL_BAD_PAYLOAD_NAME'), '');
  }

  // ============ 载荷文件名模式（高置信投递特征，STRONG 组）============
  // 与 badPayloadName 的分工：那一维靠【已知样本名单】（精确匹配，命中率低但零误报），
  // 本维靠【命名模式】覆盖未知样本。四类模式均为正规站点不会出现的形态：
  //   ① 与 Windows 系统进程同名（svchost.exe / rundll32.exe / lsass.exe …）
  //      —— 正规站没有任何理由提供系统进程同名可执行文件下载
  //   ② 双扩展名伪装（发票.pdf.exe / 报表.xlsx.scr）
  //   ③ 纯随机串命名（16 位十六进制 / 长数字串），无任何语义 —— 自动化批量生成载荷
  //   ④ 中文诱饵命名（工资表.exe / 通知.exe / 判决书.exe …）—— 正规软件不这么命名
  // 该维度设计目的：让「老域名 + 有正文内容 + 无仿冒」这类躲开所有形态学信号的投递站，
  // 仍能凭载荷文件名本身被识别（载荷必须让受害者双击运行，这是躲不掉的暴露面）。
  function detPayloadNamePattern(data) {
    const links = data.links || [];
    const hits = [];
    let kind = '';
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive') continue;
      const name = _payloadFileName(l && l.href);
      if (!name) continue;
      const decoded = decodeURIComponentSafe(name);
      let k = '';
      if (_SYS_PROC_RE.test(name)) k = M('DL_PAYLOAD_NAME_PATTERN_11');
      else if (_DOUBLE_EXT_RE.test(name)) k = M('DL_PAYLOAD_NAME_PATTERN_10');
      else if (_RANDOM_NAME_RE.test('/' + name)) k = M('DL_PAYLOAD_NAME_PATTERN_09');
      else if (_CN_LURE_NAME_RE.test(decoded)) k = M('DL_PAYLOAD_NAME_PATTERN_08');
      if (!k) continue;
      if (!kind) kind = k;
      if (hits.indexOf(decoded) === -1) hits.push(decoded);
    }
    if (!hits.length) return mk(false, 0, M('LBL_PAYLOAD_NAME_PATTERN'), '');
    return mk(true, 40, M('LBL_PAYLOAD_NAME_PATTERN'),
      M('DL_PAYLOAD_NAME_MAIN', {
        p0: kind,
        p1: joinM(hits.slice(0, 3), 'SEP_LIST'),
        p2: hits.length > 3 ? M('DL_PAYLOAD_NAME_PATTERN_07', { p0: hits.length }) : ''
      }));
  }

  // ============ 带密码压缩包分发检测 ============
  // 银狐常用「网盘/压缩包 + 解压密码」规避杀软查杀（密码包无法被静态扫描）。
  function detPasswordArchive(data) {
    const links = data.links || [];
    const lowerHtml = data._lowerHtml;
    const hasArchive = links.some((l) => {
      const c = classifyLinkCached(l);
      return c === 'archive' || c === 'cloud';
    });
    if (!hasArchive) return mk(false, 0, M('LBL_PASSWORD_ARCHIVE'), '');
    if (/解压密码|提取密码|压缩包密码|解压码|解压口令|密码[:：]?\s*[一-龥a-z0-9]{4,}|password\s*[:：]/i.test(lowerHtml)) {
      return mk(true, 26, M('LBL_PASSWORD_ARCHIVE_DIST'), M('DL_PASSWORD_ARCHIVE_06'));
    }
    return mk(false, 0, M('LBL_PASSWORD_ARCHIVE'), '');
  }

  // ============ 银狐「签名诱饵」主题检测 ============
  // 财税/稽查/补贴/违规记录等是银狐 2025–2026 反复使用的投递主题，正常站点极少出现；
  // 门控：页面须含下载/网盘入口，避免政府/企业正常网页（多已被官方/政府域名豁免）误伤。
  function detLureTheme(data) {
    if (!hasDownloadLink(data)) return mk(false, 0, M('LBL_LURE_THEME'), '');
    const text = data._titleHtmlLower;
    let n = 0;
    for (const kw of LURE_THEMES_LOWER) {
      if (text.indexOf(kw) !== -1) n++;
    }
    if (n > 0) return mk(true, 28, M('LBL_LURE_THEME'), M('SCAM_LURE_THEME_02', { p0: n }));
    return mk(false, 0, M('LBL_LURE_THEME'), '');
  }

  // ============ 伪造「插件/浏览器版本过低」更新提示 ============
  // 银狐常用「点击页面任意位置→弹窗 flash/浏览器版本过低→重定向下载页」诱导。
  // 门控：需页面含自动跳转/跨域 iframe 或下载入口，避免正常「请更新浏览器」横幅误伤。
  function _hasRedirectOrIframe(data) {
    const html = data.html || '';
    for (const p of (DATA.REDIRECT_PATTERNS || [])) if (p.test(html)) return true;
    if ((data.iframeSrcs || []).some(src => {
      try { return new URL(src, 'http://' + data.hostname).hostname !== data.hostname; } catch (e) { return false; }
    })) return true;
    return false;
  }
  function detFakeUpdate(data) {
    const text = data._titleHtmlLower;
    let hit = false, kw = '';
    for (let i = 0; i < FAKE_UPDATE_LOWER.length; i++) {
      if (text.indexOf(FAKE_UPDATE_LOWER[i]) !== -1) { hit = true; kw = FAKE_UPDATE_ORIG[i]; break; }
    }
    if (!hit) return mk(false, 0, M('LBL_FAKE_UPDATE'), '');
    if (!_hasRedirectOrIframe(data) && !hasDownloadLink(data)) return mk(false, 0, M('LBL_FAKE_UPDATE'), '');
    return mk(true, 22, M('LBL_FAKE_UPDATE'), M('SCAM_FAKE_UPDATE_01', { p0: kw }));
  }

  // ============ 友情链接区块「指向无关大牌」检测 ============
  // 银狐伪官方下载站模板常在页脚放「友情链接」区块，里面塞一堆百度/淘宝/QQ/微信等
  // 与本站毫无相关的大牌外链，用来显得正规。判定：页面含友情链接类标记 + 其下方链接块内
  // ≥3 个指向「不同且非本站品牌」的大牌外链（同域内链忽略）→ 弱特征，疑似批量模板/钓鱼伪装。
  const _FL_BRANDS = [...new Set((DATA.FRIENDLY_LINK_BRANDS || []).map(k => k.toLowerCase()))];

  // 提取 html 中从 fromIdx 起、window 窗口内的 <a> 链接（href + 去标签文本）
  function _extractLinksAfter(html, fromIdx, window) {
    const slice = (html || '').slice(fromIdx, fromIdx + window);
    const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const out = [];
    let m;
    while ((m = re.exec(slice)) !== null && out.length < 300) {
      out.push({ href: m[1], text: m[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() });
    }
    return out;
  }

  // 注册域（eTLD+1），含 .com.cn / .net.cn 等二级后缀
  function _regDomain(host) {
    if (!host) return '';
    host = host.toLowerCase().replace(WWW_RE, '');
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    const two = ['com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'co.uk', 'com.au', 'com.tw', 'co.jp'];
    if (parts.length >= 3 && two.includes(parts.slice(-2).join('.'))) return parts.slice(-3).join('.');
    return parts.slice(-2).join('.');
  }

  // 品牌词「词边界」匹配：前后不能是字母/数字（允许 . - _ / 作为边界），
  // 避免 "qq" 命中 "addqq" / "163" 命中 "9163" / "360" 命中 "3600" 等子串误伤。
  function _brandTokenHit(hay, b) {
    if (!hay || !b) return false;
    const re = new RegExp('(?:^|[^a-z0-9])' + b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:[^a-z0-9]|$)', 'i');
    return re.test(hay);
  }

  function detFriendlyLinks(data) {
    const html = data.html || '';
    if (!html) return mk(false, 0, M('LBL_FRIENDLY_LINKS'), '');
    const lowHtml = data._lowerHtml;
    let markerIdx = -1;
    for (const mk2 of FRIENDLY_MARKERS) {
      const idx = lowHtml.indexOf(mk2.toLowerCase());
      if (idx !== -1) { markerIdx = idx; break; }
    }
    if (markerIdx === -1) return mk(false, 0, M('LBL_FRIENDLY_LINKS'), '');
    const links = _extractLinksAfter(html, markerIdx, 6000);
    if (links.length === 0) return mk(false, 0, M('LBL_FRIENDLY_LINKS'), '');

    // 本站自身品牌（hostname/title 命中大牌库）→ 友情链接里指向它自己不算「无关」
    const pageHost = (data.hostname || '').toLowerCase();
    const pageTitle = (data.title || '').toLowerCase();
    const ownBrands = new Set();
    for (const b of _FL_BRANDS) { if (b.length < 2) continue; if (pageHost.indexOf(b) !== -1 || pageTitle.indexOf(b) !== -1) ownBrands.add(b); }
    const pageReg = _regDomain(pageHost);

    // 官方域名（百度/淘宝等真官网）的友情链接不算异常
    if (isOfficialDomain(pageHost)) return mk(false, 0, M('LBL_FRIENDLY_LINKS'), '');

    const unrelated = new Set();
    for (const l of links) {
      const href = (l.href || '').trim();
      if (!/^https?:\/\//i.test(href)) continue; // 只算外链
      let host;
      try { host = new URL(href).hostname.toLowerCase(); } catch (e) { continue; }
      const reg = _regDomain(host);
      if (!reg || reg === pageReg) continue; // 同域/子域内链忽略
      const hay = host + ' ' + (l.text || '').toLowerCase();
      for (const b of _FL_BRANDS) {
        if (b.length < 2) continue;
        if (_brandTokenHit(hay, b) && !ownBrands.has(b)) { unrelated.add(b); break; }
      }
    }
    if (unrelated.size >= 3) {
      // 门控：有备案的正规中文站常互相加友情链接（百度/淘宝/京东互链是常态），
      // 单独出现会大规模误报。仅当页面同时存在其它风险背景时才计入，避免误伤良性站。
      const m = data.metrics || {};
      const otherRisk =
        hasDownloadLink(data) ||
        !!getSpoof(data) ||
        ((data.hostname || '').toLowerCase().endsWith('.cn') && !(data.icp && data.icp.hasIcpNumber)) ||
        ((m.domElementCount || 0) < 60 || (m.textLength || 0) < 400);
      if (!otherRisk) return mk(false, 0, M('LBL_FRIENDLY_LINKS'), '');
      const w = Math.min(unrelated.size, 5) * 6; // 3→18, 4→24, 5+→30（弱特征）
      return mk(true, w, M('LBL_FRIENDLY_LINKS'),
        M('DOM_FRIENDLY_LINKS_19', { p0: unrelated.size, p1: [...unrelated].slice(0, 5).join('/') }));
    }
    return mk(false, 0, M('LBL_FRIENDLY_LINKS'), '');
  }

  // ============ 双扩展名/伪装扩展名可执行文件检测 ============
  // 银狐常把恶意 exe 命名为「发票.pdf.exe」「报告.doc.exe」「xxx.exe.zip」伪装成文档/压缩包。
  const DOUBLE_EXT_RE = /\.(pdf|docx?|xlsx?|pptx?|jpg|jpeg|png|gif|txt|mp4|mp3|html?|zip|rar|7z|tar|gz|iso|img)\.(exe|scr|msi|bat|cmd|com|pif|vbs|ps1|jar|lnk|cpl|wsf|hta|dll)$/i;
  const REV_DOUBLE_EXT_RE = /\.exe\.(zip|rar|7z|pdf|docx?|xlsx?|pptx?|jpg|jpeg|png|txt|html?)$/i;
  function detDoubleExt(data) {
    const links = data.links || [];
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive') continue;
      const url = (l.href || '').split('?')[0].split('#')[0];
      const base = url.substring(url.lastIndexOf('/') + 1);
      if (DOUBLE_EXT_RE.test(base) || REV_DOUBLE_EXT_RE.test(base)) {
        return mk(true, 30, M('LBL_DOUBLE_EXT'), M('DL_DOUBLE_EXT_05', { p0: base }));
      }
    }
    return mk(false, 0, M('LBL_DOUBLE_EXT'), '');
  }

  // ============ 「流氓推广 / 诱导下载」（Grayware/Adware）专项维度（2026-11-24 新增）============
  // 来源：对比另一款同类扩展（银狐拦截系统 2.0.0）的评分表后吸收的高价值项。
  // 对方把「诱导下载链路」拆成十来个条目（JS 占位按钮、脚本集中下载地址、多平台共用同一安装包、
  // 运行时改写链接、反开发者模式、黑产指纹域名…），而本扩展此前几乎全部精力在「银狐木马投递」
  // 方向，对「灰产推广站 / 诱导下载站」缺少专门维度。
  // 吸收原则（与该对比结论一致）：
  //   ✔ 只收「机制类、可跨站复用」的特征 —— 判断的是投递手法，不是某个域名或某句文案；
  //   ✘ 不收主观文本类（官方/安全/正版话术堆叠、大量表情符号、密集安全承诺）与纯 SEO 类
  //     （canonical 模板、站长验证、外部统计脚本）：正规站同样常见，误报率极高且与威胁无关。
  //   ✘ 不收「品牌是否与官网域名匹配」这类需要品牌库编辑距离的项 —— 本扩展已有域名仿冒维度覆盖。

  // 占位下载按钮：`href="javascript:void(0)"` / `href="#"`，带「下载」字样，
  //   真实地址在运行时由脚本写入。单看这一条在正规站也很常见（弹层按钮），
  //   因此必须叠加「脚本集中下载地址 / 运行时取链 / 域名仿冒」之一才算命中。
  const JS_VOID_HREF_RE = /^(?:javascript:\s*void(?:\(0\))?;?|javascript:\s*;|#)$/i;
  function detJsVoidDownload(data) {
    const links = data.links || [];
    let voidBtn = 0;
    for (const l of links) {
      const href = String((l && l.href) || '').trim();
      if (!JS_VOID_HREF_RE.test(href)) continue;
      const text = String((l && l.text) || '');
      if (/下载|download|安装包|安装|获取|免费/i.test(text)) voidBtn++;
    }
    if (voidBtn < 2) return mk(false, 0, M('LBL_JS_VOID_DOWNLOAD'), '');
    // 门控：必须有「脚本集中下载地址 / 运行时取链 / 域名仿冒」之一
    if (!(detScriptedDownload(data).hit || detRuntimeDownload(data).hit || !!getSpoof(data))) {
      return mk(false, 0, M('LBL_JS_VOID_DOWNLOAD'), '');
    }
    return mk(true, 18, M('LBL_JS_VOID_DOWNLOAD'),
      M('DL_JS_VOID_DOWNLOAD_04', { p0: voidBtn }));
  }

  // 脚本集中下载地址：脚本里定义全局下载变量，全站按钮共用同一个「带参数、不带文件名」的端点。
  //   与「运行时取链投递」的区别：这条看的是**静态存在**的集中地址常量（常见于国产 CMS 的
  //   `GLOBAL_DOWNLOAD_URL = '/download.php?id=xx'`），不要求运行时再拉取。
  const SCRIPTED_DL_VAR_RE = /\b(?:GLOBAL_DOWNLOAD_URL|DOWNLOAD_URL|DOWNLOAD_LINK|downloadUrl|download_url|down_url|file_url|apk_url|exe_url|soft_url|dl_url|downurl)\b\s*[:=]\s*['"]([^'"]{6,300})['"]/i;
  function detScriptedDownload(data) {
    const joined = data._joinedScripts;
    if (!joined) return mk(false, 0, M('LBL_SCRIPTED_DOWNLOAD'), '');
    const m = joined.match(SCRIPTED_DL_VAR_RE);
    if (!m) return mk(false, 0, M('LBL_SCRIPTED_DOWNLOAD'), '');
    const url = m[1];
    // 该地址必须形如「下载端点」：路径以 download/down/dl/get/file/soft/setup 结尾，
    //   或带 id/fid/file 等参数 —— 否则只是普通资源地址（如 logo、sdk），不予计分。
    let endpointish = false;
    try {
      const u = new URL(url, 'https://' + (data.hostname || 'example.com'));
      endpointish = /\/(?:download|down|dl|get|file|soft|setup|install)(?:\.php|\.asp|\.jsp|\.aspx|\.cgi)?$/i.test(u.pathname) ||
        /(?:^|[?&])(?:id|fid|file|soft|aid|appid|dl)=/i.test(u.search);
    } catch (e) {
      endpointish = /download\.php\?/i.test(url);
    }
    if (!endpointish) return mk(false, 0, M('LBL_SCRIPTED_DOWNLOAD'), '');
    // 权重校准（2026-11-24）：旧值 40 —— 单条就占 danger 线（72）的 56%，而国产 CMS 的
    //   官方下载页普遍存在 `GLOBAL_DOWNLOAD_URL = '/download/file.php?id=x'` 这类写法，
    //   与「防复制脚本（+18）」「直链 exe（+12）」「官方话术（+4）」叠加即 74 分误拦。
    //   新值 34：单条仍是最重的机制类证据，但留给其它维度的余量更大（同样的叠加为 68，停在 warn）。
    // return mk(true, 40, M('LBL_SCRIPTED_DOWNLOAD'),
    return mk(true, 34, M('LBL_SCRIPTED_DOWNLOAD'),
      M('DL_SCRIPTED_DOWNLOAD_03', { p0: url.slice(0, 120) }));
  }

  // 多平台共用同一安装包：同一个 .zip/.exe 被「Windows 版 / Mac 版 / Android 版」等多个
  //   平台标签的按钮指向 —— 正规分发不会拿同一个包冒充多平台，属诱导下载站的典型做法。
  const PLATFORM_LABEL_RES = [
    /windows|win10|win11|win7|电脑版|pc版/i,
    /macos|\bmac\b|苹果电脑/i,
    /linux|ubuntu|debian|centos/i,
    /android|安卓/i,
    /ios|iphone|ipad/i,
    /智能电视|tv版|电视版|android tv|fire tv/i
  ];
  function detSharedPackage(data) {
    const groups = new Map();
    for (const l of (data.links || [])) {
      const href = String((l && l.href) || '').trim();
      if (!href || SKIP_HREF_RE.test(href)) continue;
      const c = classifyLinkCached(l);
      if (c !== 'exec' && c !== 'archive') continue;
      const text = String((l && l.text) || '');
      if (!/下载|download|安装|获取/i.test(text)) continue;
      if (!groups.has(href)) groups.set(href, { count: 0, plats: new Set() });
      const g = groups.get(href);
      g.count++;
      for (const p of PLATFORM_LABEL_RES) if (p.test(text)) g.plats.add(String(p));
    }
    let best = null;
    groups.forEach(function (g, href) {
      if (g.count >= 3 && g.plats.size >= 2 && (!best || g.count > best.count)) {
        best = { count: g.count, plats: g.plats.size, href: href };
      }
    });
    if (!best) return mk(false, 0, M('LBL_SHARED_PACKAGE'), '');
    return mk(true, 26, M('LBL_SHARED_PACKAGE'),
      M('DL_SHARED_PACKAGE_02', { p0: best.plats, p1: best.count, p2: best.href.slice(0, 100) }));
  }

  // 下载链接运行时改写：由内容脚本统计（data.hrefRewrites）——
  //   元素的 href 从占位值被脚本改成真实地址，且文案含「下载」。
  function detHrefRewrite(data) {
    const n = Number(data.hrefRewrites || 0);
    if (!n || n < 2) return mk(false, 0, M('LBL_HREF_REWRITE'), '');
    return mk(true, 20, M('LBL_HREF_REWRITE'),
      M('DL_HREF_REWRITE_01', { p0: n }));
  }

  // 品牌冒充 + 声明官方身份：单看「官方」字样在软件站太常见，故必须与域名仿冒同时成立。
  function detBrandOfficialClaim(data) {
    const s = getSpoof(data);
    if (!s) return mk(false, 0, M('LBL_BRAND_OFFICIAL_CLAIM'), '');
    const t = data._titleHtmlLower || '';
    if (!/官方网站|官网|官方下载|官方正版|官方客户端|唯一官方|授权下载|官方指定/.test(t)) {
      return mk(false, 0, M('LBL_BRAND_OFFICIAL_CLAIM'), '');
    }
    return mk(true, 20, M('LBL_BRAND_OFFICIAL_CLAIM'), catM([s.detail, M('SPOOF_BRAND_OFFICIAL_CLAIM_01')]));
  }

  // 备案号格式可疑：页面展示了形如 ICP 备案号，但格式不符合法定规则。
  //   与「盗用他人备案号」的分工：那条靠权威库查询（网络请求，失败即不判）；
  //   这条只看**格式本身**，无需联网 —— 伪造站连编号规则都常写错（6 位流水号、全 0、顺子）。
  //   护栏：权威库确认确有备案时不判；格式项至少要命中一条，正常备案站绝不会命中。
  const ICP_PROV_RE = /^(?:京|津|冀|晋|蒙|辽|吉|黑|沪|苏|浙|皖|闽|赣|鲁|豫|鄂|湘|粤|桂|琼|渝|川|贵|云|藏|陕|甘|青|宁|新|兵|教|工信)/;
  function detIcpFormat(data) {
    const icp = data.icp || {};
    const num = String(icp.icpNumber || '').replace(/\s+/g, '');
    if (!num) return mk(false, 0, M('LBL_ICP_FORMAT'), '');
    const auth = data.icpAuth || {};
    if (auth.queried && auth.hasIcp) return mk(false, 0, M('LBL_ICP_FORMAT'), '');
    const bits = [];
    if (!ICP_PROV_RE.test(num)) bits.push(M('ICP_ICP_FORMAT_04'));
    const sm = num.match(/备(\d{1,12})号/);
    const serial = sm ? sm[1] : '';
    if (serial && serial.length < 6) bits.push(M('ICP_ICP_FORMAT_03', { p0: serial.length }));
    const digits = (num.match(/\d+/g) || []).join('');
    if (digits.length >= 6) {
      if (/^(\d)\1+$/.test(digits)) bits.push(M('ICP_ICP_FORMAT_02'));
      else if ('01234567890123456789'.indexOf(digits) !== -1 || '98765432109876543210'.indexOf(digits) !== -1) bits.push(M('ICP_ICP_FORMAT_01'));
    }
    if (!bits.length) return mk(false, 0, M('LBL_ICP_FORMAT'), '');
    // 权重校准（2026-11-24）：16 → 12。本条只看页脚字符串，与站点善恶无直接因果
    //   （「ICP备12345678号」漏写省份缩写这类排版疏忽并不罕见），作为纯粹的临近阈值时的加分项。
    // return mk(true, 16, M('LBL_ICP_FORMAT'),
    return mk(true, 12, M('LBL_ICP_FORMAT'),
      M('ICP_ICP_FORMAT_MAIN', { p0: num, p1: joinM(bits, 'SEP_SEMI') }));
  }

  // 黑产基础设施指纹：命中即说明站点与已知灰产/黑产服务有直接引用关系。
  //   adseo.com.cn —— 国产黑产 SEO 站群/跳转服务，正规站不会引用；
  //   noah 域名的 /api.php —— 银狐系「运行时取链」投递后端（与 detNoahKit 互补：
  //     那条要求脚本里出现 NOAH 专属标记，本条只认「引用了这个后端」，覆盖改名后的变种）。
  const ADSEO_RE = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)*adseo\.com\.cn(?=[\/:'"?\s]|$)/i;
  // 旧（2026-11-24 前）：/\/\/(?:[a-z0-9-]+\.)*noah[a-z0-9.-]*\/[a-z0-9_\/\-]*api\.php/i
  //   —— 直接对整段文本做无锚点匹配，`https://www.noah.com.cn/api.php`（诺亚一类正常品牌域）
  //      或 `https://noahsoft.io/api.php` 都会被判成黑产后端，单条 +35 且计入中风险组合。
  // 新：取主机名后过两道闸（同站自身后端不算；noah 后必须跟数字/连字符/下划线等基础设施式命名）。
  const NOAH_API_RE = /(?:https?:)?\/\/((?:[a-z0-9-]+\.)*noah[a-z0-9.-]*)\/[a-z0-9_\/\-]*api\.php/gi;
  function isNoahInfraHost(host, pageHost) {
    host = String(host || '').toLowerCase();
    if (!host) return false;
    const h = host.replace(/^www\./, '');
    const ph = String(pageHost || '').toLowerCase().replace(/^www\./, '');
    // 闸①：与所在页面同站（互为后缀）= 本站自己的接口，不是外部黑产基础设施
    if (ph && (h === ph || h.slice(-(ph.length + 1)) === '.' + ph || ph.slice(-(h.length + 1)) === '.' + h)) return false;
    const labels = h.split('.');
    // 闸②：找 noah 开头的标签；后缀是纯字母的视为品牌词（noahsoft / noahgroup），不计
    for (let i = 0; i < labels.length; i++) {
      const l = labels[i];
      if (l.indexOf('noah') !== 0) continue;
      const rest = l.slice(4);
      if (!rest || !/^[a-z]+$/.test(rest)) return true;
    }
    return false;
  }
  function detBlackhatFingerprint(data) {
    const hay = (data.html || '') + '\n' + (data._joinedScripts || '');
    const hits = [];
    if (ADSEO_RE.test(hay)) hits.push(M('INTEL_BLACKHAT_FINGERPRINT_04'));
    NOAH_API_RE.lastIndex = 0;
    let nm;
    while ((nm = NOAH_API_RE.exec(hay))) {
      if (isNoahInfraHost(nm[1], data.hostname)) { hits.push(M('INTEL_BLACKHAT_FINGERPRINT_03')); break; }
      if (NOAH_API_RE.lastIndex === nm.index) NOAH_API_RE.lastIndex++;
    }
    if (!hits.length) return mk(false, 0, M('LBL_BLACKHAT_FINGERPRINT'), '');
    // 权重校准（2026-11-24，第二轮）：35 → 45。原值只比「占位按钮」高一点，实测两种漏判：
    //   ① 只有 adseo 引用的页面 = 35 分，连 warn 线（42）都不到，等于没预警；
    //   ② adseo/noah + 脚本集中下载地址 = 69 分，两条**硬机制证据**叠加仍差 3 分不拦。
    //   本条是「页面与已确认黑产后端存在直接引用关系」，与 blacklistedPayload(45)、
    //   badPayloadName(45) 同属硬 IOC 量级，故对齐 45；实测 M4/M7 升到 79 判危，M3 升到 warn。
    // return mk(true, 35, M('LBL_BLACKHAT_FINGERPRINT'),
    return mk(true, 45, M('LBL_BLACKHAT_FINGERPRINT'), M('INTEL_BLACKHAT_MAIN', { p0: joinM(hits, 'INTEL_BLACKHAT_FINGERPRINT_01') }));
  }

  // 反开发者/反审查：页面主动阻止用户查看源代码、开控制台。
  //   银狐与诱导下载站都爱用（debugger 死循环、禁右键、拦 F12），
  //   但正规站也有「防复制」类脚本，故要求本页同时存在下载入口或域名仿冒才计分。
  function detAntiDeveloper(data) {
    // 门控放宽：除链接集合外，也从 HTML 里认「可下载文件直链」——
    //   内容脚本的 links 只收 <a href>，而这类站常用 <button data-url> 或脚本拼接，
    //   只看 links 会漏掉最典型的样本。
    // ★ 2026-11-24 补：再认「脚本集中下载地址」与「运行时改写」两条 —— 恰好在最典型的一类页面上，
    //   下载期望值本来就**不写在 href 里**（`javascript:void(0)` / `#`），
    //   旧门控因此在这些页上恒为 false，导致「同一页既藏下载地址又反调试」只拿到 58~62 分（停在 warn）。
    //   旧：const hasDl = hasDownloadLink(data) || !!getSpoof(data) ||
    const hasDl = hasDownloadLink(data) || detScriptedDownload(data).hit ||
      Number(data.hrefRewrites || 0) >= 2 || !!getSpoof(data) ||
      /href\s*=\s*["'][^"']+\.(?:zip|rar|7z|exe|msi|apk|dmg|pkg)(?:[?#][^"']*)?["']/i.test(data.html || '');
    if (!hasDl) return mk(false, 0, M('LBL_ANTI_DEVELOPER'), '');
    const s = data._joinedScriptsLower || '';
    if (!s) return mk(false, 0, M('LBL_ANTI_DEVELOPER'), '');
    const sig = [];
    if (/(?:setInterval|setTimeout)\s*\([\s\S]{0,160}?debugger/i.test(s) ||
        /while\s*\(\s*(?:true|1)\s*\)\s*\{[\s\S]{0,160}?debugger/i.test(s)) {
      sig.push(M('DOM_ANTI_DEVELOPER_18'));
    }
    if (/contextmenu[\s\S]{0,160}(?:preventDefault\s*\(|return\s+false)/i.test(s)) sig.push(M('DOM_ANTI_DEVELOPER_17'));
    if (/(?:keyCode|which|key|code)\s*={2,3}\s*(?:['"]?123['"]?|['"]?F12['"]?)/i.test(s)) sig.push(M('DOM_ANTI_DEVELOPER_16'));
    if (!sig.length) return mk(false, 0, M('LBL_ANTI_DEVELOPER'), '');
    // 权重校准（2026-11-24，第二轮）：18 → 20。门控补认「脚本集中下载地址」后，本条在典型诱导页上
    //   与「占位按钮 18 + 集中地址 34」合计只有 70 分，差 2 分不判危（实测：去掉「官方」话术即停在 warn）。
    //   提到 20 后同页 = 72 达线；良性侧（防复制 + 直链 exe）由 30 升到 32，仍远低于可疑线。
    // return mk(true, 18, M('LBL_ANTI_DEVELOPER'),
    return mk(true, 20, M('LBL_ANTI_DEVELOPER'), M('DOM_ANTI_DEVELOPER_MAIN', { p0: joinM(sig, 'DOM_ANTI_DEVELOPER_14') }));
  }

  function detSuspiciousTld(data) {
    const h = (data.hostname || '').toLowerCase();
    const tld = h.split('.').pop();
    const inList = (DATA.SUSPICIOUS_TLDS || []).includes(tld);
    // 随机串域名：单一长段由无语义字母数字混杂组成
    const labels = h.split('.');
    // ⚠️ 2026-10-27 误报治理：原规则只要标签≥10字符且混有字母数字即判随机，
    // 把「品牌/产品名+年份」类合法域名（如 myoffice365site、product2024demo）一概误判为随机串(+20)。
    // 收紧为：长度≥12 且至少含 4 位数字与 4 位字母 —— 真正由工具批量生成的随机串才会命中，
    // 含少量数字的语义化域名不再冤枉。仍属弱信号（20 分），仅作辅助参考。
    const randomish = labels.some(l => {
      if (!/^[a-z0-9]{12,}$/.test(l)) return false;
      let d = 0, a = 0;
      for (let i = 0; i < l.length; i++) {
        const ch = l.charCodeAt(i);
        if (ch >= 48 && ch <= 57) d++;
        else if (ch >= 97 && ch <= 122) a++;
      }
      return d >= 4 && a >= 4;
    });
    if (inList || randomish) {
      const d = inList
        ? M('DOM_SUSPICIOUS_TLD_13', { p0: tld })
        : M('DOM_SUSPICIOUS_TLD_12');
      // ⚠️ 2026-08-30 降权：20 → 8。
      // 依据（项目方确认）：银狐投递站现已普遍改用「二类域名」（正常注册的普通域名），
      // 基本不再使用 top/xyz 这类廉价或免费后缀；而廉价后缀的主要使用者是
      // 预算有限的普通个人站长与小项目。继续按高风险打分只会制造大量误报，
      // 且对检出率几乎没有贡献。故降为弱信号（8 分），仅作辅助参考。
      return mk(true, inList ? 8 : 20, M('LBL_DOMAIN_STRUCTURE'), d);
    }
    return mk(false, 0, M('LBL_DOMAIN_STRUCTURE'), '');
  }

  // ============ 灵敏度 → 阈值（分层：low=保守高门槛少误报 / medium=均衡 / high=激进低门槛）============
  // 注意：阈值只决定「纯分数」判危线；组合升级规则（见 analyze 内）同样随灵敏度调整，
  // 否则切到 low 仍会被组合逻辑强拦，灵敏度形同虚设。
  function thresholds(sensitivity) {
    switch ((sensitivity || 'medium').toLowerCase()) {
      // 标定依据（见下方 comboConfig）：真实恶意样本纯分值落在 93–232，
      // 旧值 medium=65 / high=50 冗余过大，良性站仅靠「无备案+低质量+一句社工」即可凑到 80+ 误拦。
      // 新值把 danger 线抬到中风险特征主导区，同时由 mediumToDanger 组合规则兜住「多中风险撑分」的恶意页。
      case 'low':    return { warn: 55, danger: 88 };
      case 'high':   return { warn: 30, danger: 58 };
      case 'medium':
      default:       return { warn: 42, danger: 72 };
    }
  }

  // ============ 组合升级配置（随灵敏度变化）============
  // low  ：只认硬强特征 + 多信号叠加（少误报）
  // medium：均衡
  // high  ：放宽弱特征组合（多拦截）
  // ============ 风险特征分层（模块级常量，避免每次 analyze 重建数组）============
  //   STRONG  ：高置信木马信号 —— 域名仿冒 / 沙箱探测 / 品牌木马安装包 / 双扩展名 /
  //             盗用备案 / Noah 套件 / 下载中转 / 运行时下载 / 已知投递物 / 可疑载荷文件名
  //   MEDIUM  ：中风险 —— 代码工程化低 / 链接异常 / 网盘分发 / 直链可执行 / 密码包 /
  //             诱饵主题 / 跳转注入 / 域名年龄 / 已拦截载荷域名 / JS 混淆
  //   WEAK    ：弱信号 —— 缺备案 / 低质量痕迹 / 钓鱼话术 / 假冒官方 / 可疑域名结构 /
  //             跨域下载 / 友链异常 / 品牌软件下载站
  // 注：execDownload / cloudDiskDist 已从 STRONG 移出（普通软件站也常见，不应单凭 .exe/网盘直链强拦）。
  // ⚠️ 2026-08-30：obfuscatedJs 由 STRONG 降至 MEDIUM —— 现代前端普遍 webpack/terser 打包，
  //    base64 内联资源、fromCharCode、长转义在正规站极常见，而 medium 档 strongToDanger=1
  //    意味着命中即 danger，这曾是正规站被误拦的主要来源。
  // ⚠️ 2026-08-31：brandedSoftSite 由 STRONG/brandedExe 拆分降级至 WEAK —— 正规软件目录站
  //    与在线工具站的业态即「介绍品牌软件 + 提供下载」，无法据此区分善恶。
  const FEATURE_STRONG = ['domainImpersonation', 'vmDetection', 'brandedExe', 'doubleExt', 'icpStolen', 'noahKit', 'downloadRedirector', 'runtimeDownload', 'badPayloadName', 'payloadNamePattern'];
  const FEATURE_MEDIUM = ['codeEngineering', 'linkAnalysis', 'cloudDiskDist', 'execDownload', 'passwordArchive', 'lureTheme', 'redirectIframe', 'domainAge', 'blacklistedPayload', 'obfuscatedJs',
    // ★ 2026-11-24：诱导下载链路的机制类证据，与「链接分析/网盘分发」同属中风险量级
    'scriptedDownload', 'blackhatFingerprint', 'sharedPackage'];
  const FEATURE_WEAK   = ['icpMissing', 'lowQuality', 'socialEngineering', 'fakeOfficial', 'domainStructure', 'crossDomainDownload', 'friendlyLinks', 'brandedSoftSite',
    // ★ 2026-11-24：仅在已有其它证据时才可能成立的弱信号（三条都以「另有一条风险证据」为前置）
    'jsVoidDownload', 'hrefRewrite', 'brandOfficialClaim'];
  // ⚠️ icpFormat（备案号格式可疑）与 antiDeveloper（反开发者）只参与计分、不进组合升级：
  //   两者分别可能命中「备案号写错」与「防复制脚本」的正常站点，单独作为升级因子会放大误报；
  //   作为加分项与其它维度叠加已足够影响 warn/danger 阈值。

  // ============ 判定稳定性（同一页面的多次重判）============
  // 症状：同一页面刚打开 71 分（safe/warn），十来秒后变成 81 分并突然拦截。
  // 成因：异步补强（ICP 核验 / 同域 .txt 下挖 / BFS 从脚本里挖下载入口）会给 data.links
  //       追加条目后重判。只要维度按条数计分，链接一多分数就涨——这是**同类证据的量变**，
  //       不是新证据，却足以把页面推过阈值。
  // 规则：允许多次重判，但等级升级（safe→warn→danger）必须由下列之一支撑：
  //       ① 出现新的 STRONG 特征（仿冒 / 沙箱探测 / 品牌木马包 / 运行时取链 …）；
  //       ② 分值比上一次高出 ≥ 12（相当于一整条中风险维度的量级）。
  //       否则沿用上一次的等级，只更新分值明细，避免同一页在浏览过程中反复横跳。
  const LEVEL_RANK = { safe: 0, warn: 1, danger: 2 };
  function stabilizeVerdict(prev, next) {
    if (!prev || !next) return next;
    if (!prev.analyzed || prev.allowlisted || prev.disabled || !prev.level) return next;
    // ★ 已按 danger 出过拦截浮层 / 禁用下载：后续异步补强（.txt 下挖 / BFS 大幅新增普通链接拉低下载占比）
    //   即使算出更低分，也不得降级为安全/可疑 —— 否则会出现「遮罩判定风险、弹窗却判安全」的矛盾。
    //   维持已生效的拦截结论，确保弹窗评分与页面浮层一致。
    if (prev.level === 'danger' && (LEVEL_RANK[next.level] || 0) < (LEVEL_RANK[prev.level] || 0)) {
      return prev;
    }
    // ★ 2026-11-04 修复「弹窗与浮层评分不一致」：
    //   原实现只比较 level，忽略了「等级不变、分数却下降」的情形。异步补强会往 data.links
    //   追加链接，而链接类维度按「占比」计分（下载入口数 / 总链接数），分母变大后同一份证据
    //   的分值会自己变小（实测同一页首次 92 分、补强后 76 分，少掉的正是 16 分的「链接分析异常」）。
    //   等级仍为 danger 时不触发上面的降级保护，于是 next 被整体采纳 → 浮层停在 92、下拉菜单
    //   读到 76。这里补上「同级不降分」：等级相同且分值下降，视为同类证据的量变，沿用上次结论，
    //   让浮层与下拉菜单、横幅读到的始终是同一份结果。
    const sameLevel = (LEVEL_RANK[prev.level] || 0) === (LEVEL_RANK[next.level] || 0);
    if (sameLevel && prev.level !== 'safe' && (next.score || 0) < (prev.score || 0)) {
      // 例外：补强挖到了「上次没有的强特征」→ 属新证据，允许按新结果重算（分数可能因分母变化略降）
      const newStrong = FEATURE_STRONG.some((id) => next.features && next.features[id] && !(prev.features && prev.features[id]));
      if (!newStrong) {
        return Object.assign({}, prev, { stabilized: true, scoreHeld: true });
      }
    }
    const up = (LEVEL_RANK[next.level] || 0) > (LEVEL_RANK[prev.level] || 0);
    if (!up) return next;
    const strongNow = FEATURE_STRONG.some((id) => next.features && next.features[id]);
    const delta = (next.score || 0) - (prev.score || 0);
    if (strongNow || delta >= 12) return next;   // 新证据充足 → 正常升级
    const adjusted = Object.assign({}, next, {
      level: prev.level,
      detected: prev.level === 'danger',
      stabilized: true
    });
    /* ★ 5.31：这条「分数维持」的依据只往**事实树**里加，不往已叙述的 reasons 里塞对象。
       旧实现把它 push 进 reasons —— 而 reasons 在 analyze() 出口已经是字符串，
       于是界面上会出现「[object Object]」（要靠上层再叙述一遍才不会漏）。
       现在：rawReasons 保留树，上层（content）在渲染前统一叙述一次；
       没走那条路时最多是「少一条依据」，绝不会把对象当句子显示。 */
    const held = {
      label: M('LBL_VERDICT_HELD'),
      detail: M('DOM_SUSPICIOUS_TLD_11', { p0: prev.score, p1: next.score, p2: delta >= 0 ? '+' : '', p3: delta, p4: prev.level }),
      weight: 0
    };
    /* ★ 2026-12-14：结论退回上一等级时，**理由必须跟着退回**。
       旧实现 `adjusted.reasons = next.reasons` 把进来的理由原样留下 —— 于是刚算出的
       「组合信号升级…判定为具有较高风险」（combo 标记）会留在界面上，而等级已经退回安全，
       卡片变成「34 分 / 保持警惕」却写着「具有较高风险」。
       现在：① 带 combo 标记的那条一律剔除（它属于被否决的那次结论）；
             ② 「判定维持」这条同时进 reasons（旧实现只进 rawReasons，界面根本看不到解释）。
       两条合起来 = 你看到等级、分数、理由说的是同一件事。 */
    const _keep = function (arr) {
      return (arr || []).filter(function (r) { return !(r && r.combo); });
    };
    adjusted.rawReasons = _keep(next.rawReasons || next.reasons).concat([held]);
    adjusted.reasons = _keep(next.reasons).concat([held]);
    return adjusted;
  }

  function comboConfig(sens) {    switch ((sens || 'medium').toLowerCase()) {
      // mediumToDanger：中风险特征（代码工程化/链接异常/网盘/直链exe/密码包/诱饵主题/跳转注入/新域名）
      // 累计达到该数量即升级 danger。用于「无强特征、纯靠多中风险撑分」的恶意页（如伪造更新+跳转+exe=69分），
      // 避免抬高分值阈值后这类页漏判。
      case 'low':   return { strongToDanger: 1, strongPlusOther: 2, mediumToDanger: 4, weakToDanger: 4, icpPlusWeak: 3, useDownloadSocial: false, useFakeSocial: false };
      case 'high':  return { strongToDanger: 1, strongPlusOther: 1, mediumToDanger: 2, weakToDanger: 3, icpPlusWeak: 2, useDownloadSocial: true,  useFakeSocial: true };
      case 'medium':
      default:      return { strongToDanger: 1, strongPlusOther: 2, mediumToDanger: 3, weakToDanger: 3, icpPlusWeak: 2, useDownloadSocial: true,  useFakeSocial: true };
    }
  }

  const ALL = [
    { id: 'domainImpersonation', fn: detSpoof },
    { id: 'icpMissing', fn: detIcpMissing },
    { id: 'icpStolen', fn: detIcpStolen },
    { id: 'codeEngineering', fn: detCodeEngineering },
    { id: 'linkAnalysis', fn: detLinkAnalysis },
    { id: 'crossDomainDownload', fn: detCrossDomainDownload },
    { id: 'blacklistedPayload', fn: detBlacklistedPayload },
    { id: 'domainAge', fn: detDomainAge },
    { id: 'lowQuality', fn: detLowQuality },
    { id: 'execDownload', fn: detDirectExec },
    { id: 'cloudDiskDist', fn: detCloudDisk },
    { id: 'obfuscatedJs', fn: detObfuscation },
    { id: 'vmDetection', fn: detVm },
    { id: 'socialEngineering', fn: detSocial },
    { id: 'fakeOfficial', fn: detFakeOfficial },
    { id: 'redirectIframe', fn: detRedirect },
    { id: 'noahKit', fn: detNoahKit },
    { id: 'downloadRedirector', fn: detDownloadRedirector },
    { id: 'runtimeDownload', fn: detRuntimeDownload },
    { id: 'domainStructure', fn: detSuspiciousTld },
    { id: 'brandedExe', fn: detBrandedExe },
    { id: 'brandedSoftSite', fn: detBrandedSoftSite },
    { id: 'badPayloadName', fn: detBadPayloadName },
    { id: 'payloadNamePattern', fn: detPayloadNamePattern },
    { id: 'passwordArchive', fn: detPasswordArchive },
    { id: 'lureTheme', fn: detLureTheme },
    { id: 'fakeUpdate', fn: detFakeUpdate },
    { id: 'friendlyLinks', fn: detFriendlyLinks },
    { id: 'doubleExt', fn: detDoubleExt },
    // ★ 2026-11-24：「流氓推广 / 诱导下载」专项（吸收自同类扩展的下载链路特征）
    { id: 'jsVoidDownload', fn: detJsVoidDownload },
    { id: 'scriptedDownload', fn: detScriptedDownload },
    { id: 'sharedPackage', fn: detSharedPackage },
    { id: 'hrefRewrite', fn: detHrefRewrite },
    { id: 'brandOfficialClaim', fn: detBrandOfficialClaim },
    { id: 'icpFormat', fn: detIcpFormat },
    { id: 'blackhatFingerprint', fn: detBlackhatFingerprint },
    { id: 'antiDeveloper', fn: detAntiDeveloper }
  ];

  /**
   * 主分析入口
   * @param {Object} data  enrich 后的页面数据
   * @param {Object} [options] { enabled: {...bool}, sensitivity: 'low'|'medium'|'high' }
   */
  function analyze(data, options) {
    options = options || {};
    const enabled = options.enabled || {};
    const { warn, danger } = thresholds(options.sensitivity);

    data = data || {};
    data.hostname = data.hostname || location.hostname || '';

    // 仿冒判定缓存只在「单次 analyze 内」有效，进入时必须清空。
    // 原因：内容脚本会先用主采集数据判一次，随后异步补到 icpAuth / domainAgeDays 后拿同一个
    // data 对象重判；若沿用上一轮缓存，「官方 ICP 确认联动跳过」在重判时会失效（读到旧的仿冒结果）。
    data._spoofCache = undefined;

    // ---- 协议早退：非 http(s) 页面（file://、chrome://、edge://、about: 等）一律判安全 ----
    const _proto = (data.protocol || location.protocol || '').toLowerCase();
    if (_proto && _proto !== 'http:' && _proto !== 'https:') {
      return {
        score: 0, level: 'safe', detected: false, official: false, spoof: null, skip: 'protocol',
        reasons: [{ label: M('LBL_LOCAL_PAGE'), detail: M('DOM_SUSPICIOUS_TLD_10', { p0: _proto }), weight: 0 }],
        features: {}, threshold: danger
      };
    }

    // ---- 本地回环早退：localhost / 127.0.0.1 等本地开发地址一律判安全 ----
    // 对标上游 v2.5.1 修复的「本地回环 Bug」：localhost 是 http(s) 协议，会进入正常评分流程被误检。
    const _host = (data.hostname || '').toLowerCase().replace(WWW_RE, '');
    if (_host === 'localhost' || _host === '127.0.0.1' || _host === '[::1]' || _host.endsWith('.localhost')) {
      return {
        score: 0, level: 'safe', detected: false, official: true, spoof: null, skip: 'localhost',
        reasons: [{ label: M('LBL_LOCAL_DEV'), detail: M('DOM_SUSPICIOUS_TLD_09'), weight: 0 }],
        features: {}, threshold: danger
      };
    }

    // ---- 云端例外早退（2026-12-14）----
    // 例外是名单体系的最高优先级（见 resolveListTier），但 analyze() 过去只让 isKnownBad
    // 绕过黑名单、随后继续往下评分：一个「被例外放行、却不在任何白名单里」的域名会算出一个
    // 分数，与页面级结论（exc → 放行）相反。这里提前返回，归因也写云端例外本身。
    if (isCloudException(data.hostname)) {
      return {
        score: 0, level: 'safe', detected: false, official: true, spoof: null, skip: 'cloudException',
        reasons: [listReason('cloudException', 0)],
        features: {}, threshold: danger
      };
    }

    // ---- 已知木马投递站硬拦截（内置 / 云端黑名单，永不豁免，强制 danger）----
    // ★ 2026-11-09 定版优先级：**任意黑名单 > 任意白名单**（宁可杀错，不可放过）。
    //   本函数必须把黑名单放在官方/白名单早期退出**之前**，否则直接调用 analyze() 时
    //   会出现「黑名单域名被判 safe」的漏洞。叠色归因顺序：云端 > 内置 > 自定义。
    // ★ 2026-11-09：云端名单支持「主机名/路径」条目，所以黑名单判定除了 hostname
    //   还要看当前页面 URL 是否命中路径条目（例如 bad-site.top/pay/ 只拦那个子路径）。
    //   路径条目与普通黑名单强度完全一致：命中即强制 danger，且不被任何白名单豁免。
    const _pageUrl = data.url || (typeof location !== 'undefined' && location ? location.href : '');
    // 云端例外已在上面早退，所以这里不必再为「例外 vs 路径黑名单」做特判。
    const _cloudBadPath = matchCloudBadUrl(_pageUrl);
    if (isKnownBad(data.hostname) || _cloudBadPath) {
      // 区分来源只为文案准确：云端名单是用户自己「从云端更新」拉下来的，写「内置」会说不通。
      //   若同一域名同时出现在云端黑名单与内置黑名单里，这里归因给「云端黑名单」
      //   （匹配顺序也是云端在前）；两者判定强度完全一致，都是强制 danger 100，不存在放行差异。
      const _fromCloud = !!_cloudBadPath || isCloudBad(data.hostname);
      return {
        score: 100, level: 'danger', detected: true, official: false, spoof: null,
        reasons: [listReason(_cloudBadPath ? 'cloudBlackPath' : (_fromCloud ? 'cloudBlack' : 'builtinBlack'), 100)],
        features: { knownBad: true }, threshold: danger
      };
    }

    // ---- 官方早期退出（根治真官网误拦）----
    // 路径白名单（wwavz.lanzout.com/b01gigjayb 这类）只放行那一个链接，不一并放行整站：
    //   因此它排在 isOfficialDomain 之后判定也不会被「整站 official」覆盖，两者是并列的两个入口。
    const _cloudWhitePath = matchCloudWhiteUrl(_pageUrl);
    if (isOfficialDomain(data.hostname) || _cloudWhitePath) {
      // 区分「云端白名单」与「扩展内置白名单」：两者都是直接放行，但文案必须说实话，
      //   否则用户会以为云端名单里的域名是内置官方域名。
      const _cloudWhite = isCloudOfficial(data.hostname);
      const _key = _cloudWhitePath ? 'cloudWhitePath' : (_cloudWhite ? 'cloudWhite' : 'builtinWhite');
      return {
        score: 0, level: 'safe', detected: false, official: true, spoof: null,
        skip: _key,
        reasons: [listReason(_key, 0)],
        features: {}, threshold: danger
      };
    }

    // ---- 性能优化：预计算供多个检测器复用的派生字符串 ----
    // 避免对整页 html / 脚本反复 toLowerCase()、反复 scripts.join('\n')（长页面可达数 MB，
    // 多个检测器各算一次会造成可观的字符串分配与遍历开销）。判定结果完全等价。
    data._lowerHtml = (data.html || '').toLowerCase();
    data._titleHtmlLower = ((data.title || '') + ' ' + (data.html || '')).toLowerCase();
    const _scriptsArr = data.scripts || [];
    data._joinedScripts = _scriptsArr.join('\n');
    data._joinedScriptsLower = data._joinedScripts.toLowerCase();

    let score = 0;
    const reasons = [];
    const features = {};
    let _ageDiscount = null;   // 老域名减分暂存，是否生效取决于本页有无明确恶意证据
    for (const cat of ALL) {
      if (enabled[cat.id] === false) continue; // 用户关闭的维度跳过
      let r;
      try { r = cat.fn(data) || { hit: false, weight: 0, label: cat.id, detail: '' }; }
      catch (e) { r = { hit: false, weight: 0, label: cat.id, detail: '' }; }
      // ★ 用户自定义权重：设置页「检测与拦截」逐项可调，保存后在此生效。
      //   命中时使用用户权重；原权重为负（如老域名减分）则保持负号、取用户权重的绝对值，
      //   使「权重」同时控制正负两侧的强度（避免出现「用户设 60 却仍 -20 减分」的割裂）。
      /* ⚠️ 2026-12-14 旧实现（同一个数字两种含义，已废弃）：
         用户权重**直接覆盖**检测器算出的分值。对「按条/按处累计」的维度（假冒官方话术、
         跨域下载…）等于把动态分值压成一个常量 —— 用户没动过时那个数字是「上限」，
         动过之后变成「固定加分」，同一个控件、同一串数字，含义却取决于你碰没碰过它。
         旧行保留如下：
         if (r.hit && options.weights && typeof options.weights[cat.id] === 'number') {
           r.weight = r.weight < 0 ? -Math.abs(options.weights[cat.id]) : options.weights[cat.id];
         }
         新规则：设置页的「权重」统一表示**该项上限**（与 CATEGORIES[].weight 同义），
         用户改动按比例缩放检测器给出的分值（单价与上限一起缩放，见 _scaleDimWeight）。 */
      if (r.hit && options.weights && typeof options.weights[cat.id] === 'number') {
        r.weight = _scaleDimWeight(cat.id, r.weight, options.weights[cat.id]);
      }
      // 只把正向风险维度计入 feature 组合（域名年龄减分等负向维度不参与组合升级）
      // ★ 2026-11-24：soft 命中（域名仿冒的「拼写变体」隐藏分支）只加分、不计入组合升级 ——
      //   近似拼写是靠字符串相似度推断的，置信度低于「域名含品牌词」，单条不该判死。
      // features[cat.id] = r.hit && r.weight > 0;
      features[cat.id] = r.hit && r.weight > 0 && !r.soft;
      if (r.hit) {
        // 老域名减分先暂存，稍后按「是否存在明确恶意证据」决定是否应用
        if (cat.id === 'domainAge' && r.weight < 0) { _ageDiscount = r; }
        else { score += r.weight; reasons.push({ label: r.label, detail: r.detail, weight: r.weight }); }
      }
      // 为代码工程化维度提供混淆/VM 命中信号
      if (cat.id === 'obfuscatedJs' && r.hit) data._obfuscationHit = true;
      if (cat.id === 'vmDetection' && r.hit) data._vmHit = true;
    }

    // ⚠️ 2026-08-31：老域名减分（-20）必须在出现明确恶意证据时失效。
    // 原实现无条件减 20 分，于是「注册多年的域名」成了通用免死金牌 —— 而现实中长期投递站、
    // 被入侵接管的老站、到期抢注的老域名都极常见。实测：老域名 + 伪装系统进程载荷
    // （svchost.exe）原本因 -20 抵消而落到 safe。
    // 规则：命中任一 STRONG 特征，或累计 ≥2 条 MEDIUM 特征时，不再给予老域名减分；
    //       仅在「页面整体干净、最多一条中风险」时保留这份信任加成。
    if (_ageDiscount) {
      const _strongN = FEATURE_STRONG.filter((id) => features[id]).length;
      const _mediumN = FEATURE_MEDIUM.filter((id) => features[id]).length;
      if (_strongN === 0 && _mediumN < 2) {
        score += _ageDiscount.weight;
        reasons.push({ label: _ageDiscount.label, detail: _ageDiscount.detail, weight: _ageDiscount.weight });
      } else {
        reasons.push({
          label: M('LBL_AGE_DISCOUNT_VOID'), weight: 0,
          detail: M('DOM_SUSPICIOUS_TLD_08', { p0: _strongN, p1: _mediumN })
        });
      }
    }

    // 域名年龄减分可能把总分拉低，但不允许低于 0
    if (score < 0) score = 0;

    let level = 'safe';
    if (score >= danger) level = 'danger';
    else if (score >= warn) level = 'warn';

    // ---- 组合信号升级：多个风险信号叠加时，银狐投递概率极高，强制 danger ----
    // 灵敏度感知（comboConfig）：low 只认硬强特征+多信号叠加（少误报）；high 放宽弱特征组合（多拦截）。
    // 特征重估后分层：
    //   STRONG  ：域名仿冒 / JS混淆 / 沙箱探测 / 品牌木马安装包 / 双扩展名伪装 —— 高置信木马信号
    //   MEDIUM  ：代码工程化低 / 链接异常 / 网盘分发 / 直链可执行 / 密码包 / 诱饵主题 / 重定向注入 / 新域名
    //   WEAK    ：缺备案 / 低质量AI痕迹 / 钓鱼话术 / 假冒官方 / 可疑域名结构 / 跨域下载 / 友情链接异常
    // 注：execDownload / cloudDiskDist 已从 STRONG 移出（普通软件站也常见，不应单凭 .exe/网盘直链强拦）。
    // ⚠️ 2026-08-30 重构：obfuscatedJs 由 STRONG 降至 MEDIUM。
    // 原因：现代前端普遍使用 webpack / terser 打包压缩，base64 内联资源（图标、字体、
    // 小图）、fromCharCode、长字符串转义等「混淆特征」在正规站点极其常见。它原本是
    // STRONG，而 medium 档 strongToDanger=1 —— 命中即 danger，这是大量正规站点
    // （尤其含内联资源、图表库、字体图标、SPA 的站点）被误拦的主要来源。
    // 降级后：单靠混淆不再直接判死，须与其他信号叠加才升级；真正高置信的
    // obfuscator.io 专属特征（_0x 变量数组、packed 打包器）仍保留在词表内正常加分。
    const STRONG = FEATURE_STRONG, MEDIUM = FEATURE_MEDIUM, WEAK = FEATURE_WEAK;
    const cfg = comboConfig(options.sensitivity);
    const strongHits = STRONG.filter(id => features[id]);
    const mediumHits = MEDIUM.filter(id => features[id]);
    const weakHits   = WEAK.filter(id => features[id]);
    const otherCount = mediumHits.length + weakHits.length;

    if (level !== 'danger') {
      let escalated = false, detail = '';
      if (strongHits.length >= cfg.strongToDanger) {
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_07', { p0: strongHits.join('/') });
      } else if (strongHits.length >= 1 && otherCount >= cfg.strongPlusOther) {
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_06', { p0: strongHits.join('/') });
      } else if (mediumHits.length >= cfg.mediumToDanger) {
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_05', { p0: mediumHits.join('/') });
      } else if (weakHits.length >= cfg.weakToDanger) {
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_04', { p0: weakHits.join('/') });
      } else if (features.icpMissing && weakHits.length >= cfg.icpPlusWeak) {
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_03');
      } else if (cfg.useDownloadSocial &&
                 (features.execDownload || features.cloudDiskDist || features.brandedExe || features.passwordArchive) &&
                 // ⚠️ 2026-08-30：原先这里用 features.socialEngineering（只要命中任意社工词），
                 // 导致「有下载按钮 + 页面有'限时/福利/验证码'等常见营销词」的正规软件站被判死。
                 // 改为只认「强诱导话术」（qq群/客服微信/安全账户/破解/激活工具等）。
                 (data._socialStrong || features.fakeOfficial || features.lureTheme || features.fakeUpdate)) {
        // 「下载分发 + 社工/假冒/诱饵话术」：手搓银狐（做得像正版）的典型组合，分数卡 warn 却漏拦 → 升级。
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_02');
      } else if (cfg.useFakeSocial && features.fakeOfficial && data._socialStrong) {
        // 「假冒官方话术 + 社工话术」：钓鱼站强组合，两条弱信号也升级。
        escalated = true; detail = M('DOM_SUSPICIOUS_TLD_01');
      }
      if (escalated) {
        level = 'danger';
        /* 2026-12-14：升级只改等级、不改分数，界面就会自相矛盾 ——
           实测一张页只有 34 分（网盘 30 + 假冒官方话术 4），理由里却写着
           「组合信号升级…判定为具有较高风险」，徽章还是「保持警惕」。
           等级与分数必须同侧：既然判到 danger，分数就抬到 danger 线。
           抬多少记在这条理由的 weight 上（= danger - 抬分前分数），
           这样「依据逐条相加」仍然等于总分，不会出现「34 分却写着 72」的第二重困惑。
           注：`combo: true` 是给上层「结论回退」用的标记 —— 等级被 maintain 逻辑退回时，
           这条理由必须跟着退回，不能留在界面上（见 stabilizeVerdict）。 */
        const _bump = Math.max(0, danger - score);
        if (_bump > 0) score = danger;
        reasons.push({ label: M('LBL_COMBO_ESCALATED'), detail, weight: _bump, combo: true });
      }
    }

    return {
      score, level, detected: level === 'danger', official: false,
      spoof: getSpoof(data),
      trustedPlatform: isTrustedPlatform(data.hostname),
      reasons, features, threshold: danger
    };
  }

  // 维度元信息（供设置面板渲染：开关、权重、说明）
  const CATEGORIES = [
    { id: 'domainImpersonation', label: M('LBL_SPOOF'), weight: 60, desc: M('DSC_DOMAIN_IMPERSONATION') },
    { id: 'icpMissing', label: M('LBL_ICP_MISSING'), weight: 18, desc: M('DSC_ICP_MISSING') },
    { id: 'icpStolen', label: M('LBL_ICP_STOLEN'), weight: 55, desc: M('DSC_ICP_STOLEN') },
    { id: 'codeEngineering', label: M('LBL_CODE_ENGINEERING'), weight: 28, desc: M('DSC_CODE_ENGINEERING') },
    /* 2026-12-14：旧值 50 是 2026-10-27 那次重写之前的口径，检测器早已封顶 24
       （占比 +16、外链分散再 +8），设置页却一直写着 50 —— 用户按 50 理解「这一项最多值 50」，
       实际最多只给 24。旧行保留：
       { id: 'linkAnalysis', label: M('LBL_LINK_ANALYSIS'), weight: 50, desc: M('DSC_LINK_ANALYSIS') }, */
    { id: 'linkAnalysis', label: M('LBL_LINK_ANALYSIS'), weight: 24, desc: M('DSC_LINK_ANALYSIS') },
    // perHit = 单价（每条 +10），weight = 上限（2 条封顶 20）；perHit 只作元信息（说明文案与后续界面用），引擎不读它
    { id: 'crossDomainDownload', label: M('LBL_CROSS_DOMAIN_DOWNLOAD'), weight: 20, perHit: 10, desc: M('DSC_CROSS_DOMAIN_DOWNLOAD') },
    { id: 'blacklistedPayload', label: M('LBL_BLACKLISTED_PAYLOAD'), weight: 45, desc: M('DSC_BLACKLISTED_PAYLOAD') },
    { id: 'domainAge', label: M('LBL_DOMAIN_AGE'), weight: 60, desc: M('DSC_DOMAIN_AGE') },
    { id: 'lowQuality', label: M('LBL_LOW_QUALITY'), weight: 18, desc: M('DSC_LOW_QUALITY') },
    { id: 'execDownload', label: M('LBL_EXEC_DOWNLOAD'), weight: 12, desc: M('DSC_EXEC_DOWNLOAD') },
    { id: 'cloudDiskDist', label: M('LBL_CLOUD_DISK'), weight: 30, desc: M('DSC_CLOUD_DISK_DIST') },
    { id: 'obfuscatedJs', label: M('LBL_OBFUSCATED_JS'), weight: 30, desc: M('DSC_OBFUSCATED_JS') },
    { id: 'vmDetection', label: M('LBL_VM_DETECTION'), weight: 35, desc: M('DSC_VM_DETECTION') },
    { id: 'socialEngineering', label: M('LBL_SOCIAL'), weight: 24, desc: M('DSC_SOCIAL_ENGINEERING') },
    // perHit = 每出现 1 处 +4 分，weight = 上限 16 分（4 处封顶）
    { id: 'fakeOfficial', label: M('LBL_FAKE_OFFICIAL'), weight: 16, perHit: 4, desc: M('DSC_FAKE_OFFICIAL') },
    { id: 'redirectIframe', label: M('LBL_REDIRECT'), weight: 12, desc: M('DSC_REDIRECT_IFRAME') },
    { id: 'noahKit', label: M('LBL_NOAH_KIT'), weight: 50, desc: M('DSC_NOAH_KIT') },
    { id: 'downloadRedirector', label: M('LBL_DOWNLOAD_REDIRECTOR'), weight: 45, desc: M('DSC_DOWNLOAD_REDIRECTOR') },
    { id: 'runtimeDownload', label: M('LBL_RUNTIME_DOWNLOAD'), weight: 50, desc: M('DSC_RUNTIME_DOWNLOAD') },
    { id: 'domainStructure', label: M('LBL_DOMAIN_STRUCTURE'), weight: 20, desc: M('DSC_DOMAIN_STRUCTURE') },
    { id: 'brandedExe', label: M('LBL_BRANDED_EXE'), weight: 40, desc: M('DSC_BRANDED_EXE') },
    { id: 'brandedSoftSite', label: M('LBL_BRANDED_SOFT_SITE'), weight: 10, desc: M('DSC_BRANDED_SOFT_SITE') },
    { id: 'badPayloadName', label: M('LBL_BAD_PAYLOAD_NAME'), weight: 45, desc: M('DSC_BAD_PAYLOAD_NAME') },
    { id: 'payloadNamePattern', label: M('LBL_PAYLOAD_NAME_PATTERN'), weight: 40, desc: M('DSC_PAYLOAD_NAME_PATTERN') },
    { id: 'passwordArchive', label: M('LBL_PASSWORD_ARCHIVE_B'), weight: 26, desc: M('DSC_PASSWORD_ARCHIVE') },
    { id: 'lureTheme', label: M('LBL_LURE_THEME'), weight: 28, desc: M('DSC_LURE_THEME') },
    { id: 'fakeUpdate', label: M('LBL_FAKE_UPDATE'), weight: 22, desc: M('DSC_FAKE_UPDATE') },
    { id: 'friendlyLinks', label: M('LBL_FRIENDLY_LINKS'), weight: 30, desc: M('DSC_FRIENDLY_LINKS') },
    { id: 'doubleExt', label: M('LBL_DOUBLE_EXT'), weight: 30, desc: M('DSC_DOUBLE_EXT') },
    // ★ 2026-11-24：以下 8 项吸收自同类扩展（银狐拦截系统 2.0.0）的评分表，
    //   聚焦「诱导下载 / 灰产推广站」的**投递机制**特征（对方的主观文案类与纯 SEO 类规则按对比结论不吸收）。
    { id: 'jsVoidDownload', label: M('LBL_JS_VOID_DOWNLOAD'), weight: 18, desc: M('DSC_JS_VOID_DOWNLOAD') },
    { id: 'scriptedDownload', label: M('LBL_SCRIPTED_DOWNLOAD'), weight: 34, desc: M('DSC_SCRIPTED_DOWNLOAD') },
    { id: 'sharedPackage', label: M('LBL_SHARED_PACKAGE'), weight: 26, desc: M('DSC_SHARED_PACKAGE') },
    { id: 'hrefRewrite', label: M('LBL_HREF_REWRITE'), weight: 20, desc: M('DSC_HREF_REWRITE') },
    { id: 'brandOfficialClaim', label: M('LBL_BRAND_OFFICIAL_CLAIM'), weight: 20, desc: M('DSC_BRAND_OFFICIAL_CLAIM') },
    { id: 'icpFormat', label: M('LBL_ICP_FORMAT'), weight: 12, desc: M('DSC_ICP_FORMAT') },
    { id: 'blackhatFingerprint', label: M('LBL_BLACKHAT_FINGERPRINT'), weight: 45, desc: M('DSC_BLACKHAT_FINGERPRINT') },
    { id: 'antiDeveloper', label: M('LBL_ANTI_DEVELOPER'), weight: 20, desc: M('DSC_ANTI_DEVELOPER') }
  ];

  /* ★ 2026-12-14：把「权重」的语义收敛成一条。
     CATEGORIES[].weight 从此**只表示该项的上限（满值）**，全表同义：
       · 固定分维度（spam 单次命中即满值）→ 上限就是那一次的分；
       · 累计维度（假冒官方话术 4/处、跨域下载 10/条）→ 上限是封顶值，单价写在 perHit（只读，供界面显示）。
     设置页改的是「上限」，引擎按 capTarget / capDefault 等比缩放检测器算出的分值 —— 单价与上限一起缩放，
     不再出现「同一个数字没动过时是上限、动过之后是固定加分」这种一件事两套解释。 */
  const _CAT_BY_ID = (function () {
    const m = {};
    for (const c of CATEGORIES) m[c.id] = c;
    return m;
  })();

  /** 按「用户设定的上限 / 内置上限」等比缩放一个维度的分值；负分（老域名减分）保持负号。 */
  function _scaleDimWeight(id, raw, target) {
    const base = (_CAT_BY_ID[id] || {}).weight;
    if (!(base > 0) || typeof raw !== 'number' || typeof target !== 'number') return target;
    const v = Math.round((raw * target) / base);
    return raw < 0 ? -Math.abs(v) : v;
  }


export {
  EXTRA_CORRECT_MAP,
  _correctMerged,
  _correctSkipped,
  CORRECT_CACHE_MAX,
  _correctBoundaryOk,
  _sitesOf,
  _oneSite,
  _correctTables,
  _mergeCorrectRelations,
  REL_SITE_MAX,
  _appendSites,
  _scanCorrectTable,
  _officialLabelIndex,
  _isReverseEligibleSuffix,
  _officialByLabel,
  _spoofBrandFallback,
  _brandDomainVerdict,
  _correctLookup,
  resolveCorrectSite,
  resolveCorrectDomain,
  registerCloudCorrect,
  getCloudCorrectSites,
  TRUSTED_PLATFORM_SET,
  isTrustedPlatform,
  classifyLinkCached,
  _escapeRe,
  _brandRegex,
  brandHit,
  SOCIAL_STRONG_LOWER,
  SOCIAL_WEAK_LOWER,
  FAKE_OFFICIAL_LOWER,
  LURE_THEMES_LOWER,
  FAKE_UPDATE_LOWER,
  FAKE_UPDATE_ORIG,
  _asciiBrands,
  _cjkBrands,
  _brandCombinedRe,
  _getBrandCombinedRe,
  _BRAND_BLOB_EXT_RE,
  _BRAND_BLOB_PLATFORM_RE,
  _cleanBrandBlob,
  blobHasBrand,
  _matchedBrand,
  TRUSTED_DL_SET,
  isTrustedDownloadHost,
  _linkHost,
  _MULTI_PART_SUFFIX,
  getRegistrableDomain,
  getSiteBrandLabel,
  getPublicSuffix,
  _SPOOF_GENERIC,
  _isGenericBrandWord,
  _GENERIC_ABBR,
  _BRAND_LABEL_SET,
  _CN_FAMILY_SUFFIX,
  _isCnFamilySuffix,
  _brandCnSuffixes,
  _ABUSED_SUFFIX,
  _CHEAP_TLD,
  _isReputableSuffix,
  _brandSelfVerdict,
  isBrandSelfSite,
  _isBrandSelfSiteData,
  _isUnrendered,
  _isContentRichSite,
  _resCount,
  _SPOOF_STOP,
  _officialBrandTokens,
  SPOOF_KEYWORDS,
  _SPOOF_KW_SET,
  SPOOF_KEYWORDS_LONG,
  _GENERIC_OFFICIAL_DOMAINS,
  _SPOOF_AFFIX,
  _stripSpoofAffix,
  _substrSpoofOK,
  _levRow,
  _levenshtein,
  _lcp,
  _lcs,
  _TYPO_EN_STOPWORDS,
  HOMOGLYPH_MAP,
  normalizeHomoglyph,
  DIGIT_HOMOGLYPH,
  _digitLetterHits,
  _spoofExempt,
  detectSpoof,
  _scanBrandLabels,
  BRAND_VARIANT_MIN_KW,
  _VARIANT_SKIP_KW,
  _VARIANT_EXTRA_AFFIX,
  _sortedChars,
  _extraLetters,
  _multisetJaccard,
  _spoofPrep,
  _VARIANT_WEAK_CTX,
  _variantContain,
  detectBrandVariant,
  _langTag,
  detectBrandVariantCached,
  detectSpoofCached,
  _hasVerifiedIcp,
  _icpCorroborated,
  getSpoof,
  extractIcp,
  mk,
  getBrandSignal,
  detSpoof,
  detIcpMissing,
  detIcpStolen,
  detLowQuality,
  detCodeEngineering,
  detLinkAnalysis,
  detCrossDomainDownload,
  detBlacklistedPayload,
  detDomainAge,
  _SYS_PROC_RE,
  _DOUBLE_EXT_RE,
  _RANDOM_NAME_RE,
  _CN_LURE_NAME_RE,
  _payloadFileName,
  _isPayloadishName,
  decodeURIComponentSafe,
  _isShellPage,
  detDirectExec,
  _cloudUrlInScripts,
  detCloudDisk,
  detObfuscation,
  detVm,
  detSocial,
  detFakeOfficial,
  _isExternalRedirectTarget,
  detRedirect,
  detNoahKit,
  detRuntimeDownload,
  detDownloadRedirector,
  hasDownloadLink,
  detBrandedExe,
  detBrandedSoftSite,
  _fileNameOf,
  detBadPayloadName,
  detPayloadNamePattern,
  detPasswordArchive,
  detLureTheme,
  _hasRedirectOrIframe,
  detFakeUpdate,
  FRIENDLY_MARKERS,
  _FL_BRANDS,
  _extractLinksAfter,
  _regDomain,
  _brandTokenHit,
  detFriendlyLinks,
  DOUBLE_EXT_RE,
  REV_DOUBLE_EXT_RE,
  detDoubleExt,
  JS_VOID_HREF_RE,
  detJsVoidDownload,
  SCRIPTED_DL_VAR_RE,
  detScriptedDownload,
  PLATFORM_LABEL_RES,
  detSharedPackage,
  detHrefRewrite,
  detBrandOfficialClaim,
  ICP_PROV_RE,
  detIcpFormat,
  ADSEO_RE,
  NOAH_API_RE,
  isNoahInfraHost,
  detBlackhatFingerprint,
  detAntiDeveloper,
  detSuspiciousTld,
  thresholds,
  FEATURE_STRONG,
  FEATURE_MEDIUM,
  FEATURE_WEAK,
  LEVEL_RANK,
  stabilizeVerdict,
  comboConfig,
  ALL,
  analyze,
  CATEGORIES
};
