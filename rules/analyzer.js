/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/analyzer.js（+ src/domain/{lists,engine}、src/kernel、src/i18n/legacy-sfdt）
 *    构建：node build/build.mjs
 *    版本：4.28.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundle = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/entries/analyzer.js
  var analyzer_exports = {};
  __export(analyzer_exports, {
    API: () => API
  });

  // src/kernel/data-source.js
  function resolve() {
    if (typeof window !== "undefined" && window.SF_IOCS) return window.SF_IOCS;
    if (typeof self !== "undefined" && self.SF_IOCS) return self.SF_IOCS;
    if (typeof module !== "undefined" && module && typeof module.require === "function") {
      try {
        return module.require("./iocs");
      } catch (e) {
      }
    }
    return {};
  }
  var DATA = resolve();

  // src/i18n/message.js
  function M(code, params) {
    return { $m: 1, code: String(code), params: params || {} };
  }
  function joinM(parts, sepCode) {
    return M("@join", { parts: parts || [], sep: M(sepCode || "SEP_DEFAULT") });
  }
  function catM(parts) {
    return M("@join", { parts: parts || [], sep: M("SEP_NONE") });
  }

  // src/kernel/lru.js
  var _CACHE_MISS = /* @__PURE__ */ Symbol("cache-miss");
  function _lruGet(cache, key) {
    if (!cache.has(key)) return _CACHE_MISS;
    const v = cache.get(key);
    cache.delete(key);
    cache.set(key, v);
    return v;
  }
  function _lruPut(cache, key, val, max) {
    if (cache.has(key)) cache.delete(key);
    else if (cache.size >= max) cache.delete(cache.keys().next().value);
    cache.set(key, val);
  }
  function _memoHost(cache, hostname, calc) {
    const k = hostname || "";
    const hit = _lruGet(cache, k);
    if (hit !== _CACHE_MISS) return hit;
    const r = calc(k);
    _lruPut(cache, k, r, 4096);
    return r;
  }

  // src/kernel/cache-slots.js
  var caches = {
    official: /* @__PURE__ */ new Map(),
    // 官网域名判定（isOfficialDomain）
    brandSelf: /* @__PURE__ */ new Map(),
    // 品牌方自家站点（isBrandSelfSite）
    spoofHost: /* @__PURE__ */ new Map()
    // 仿冒检测 host 级缓存（detectSpoofCached）
  };

  // src/domain/lists/index.js
  var LIST_TEXT = {
    cloudBlack: { label: M("LBL_LIST_CLOUD_BLACK"), detail: M("LIST_CLOUD_BLACK_DETAIL") },
    builtinBlack: { label: M("LBL_LIST_BUILTIN_BLACK"), detail: M("LIST_BUILTIN_BLACK_DETAIL") },
    customBlack: { label: M("LBL_LIST_CUSTOM_BLACK"), detail: M("LIST_CUSTOM_BLACK_DETAIL") },
    cloudWhite: { label: M("LBL_LIST_CLOUD_WHITE"), detail: M("LIST_CLOUD_WHITE_DETAIL") },
    builtinWhite: { label: M("LBL_LIST_BUILTIN_WHITE"), detail: M("LIST_BUILTIN_WHITE_DETAIL") },
    customWhite: { label: M("LBL_LIST_CUSTOM_WHITE"), detail: M("LIST_CUSTOM_WHITE_DETAIL") },
    // 2026-11-09：路径级条目（主机名/路径）。单列两条是为了让用户一眼看出
    //   「放行/拦截的只是这个链接」，而不是以为整站被放行或整站被封。
    cloudBlackPath: { label: M("LBL_LIST_CLOUD_BLACK_PATH"), detail: M("LIST_CLOUD_BLACK_PATH_DETAIL") },
    cloudWhitePath: { label: M("LBL_LIST_CLOUD_WHITE_PATH"), detail: M("LIST_CLOUD_WHITE_PATH_DETAIL") },
    // ★ 2026-11-23：三层「例外」（可推翻黑名单的放行）。与白名单的区别见下方 priorityOf 注释：
    //   白名单只在「所有黑名单都没命中」时才生效；例外则按优先级矩阵**主动**推翻对应层级的黑名单。
    cloudException: { label: M("LBL_LIST_CLOUD_EXCEPTION"), detail: M("LIST_CLOUD_EXCEPTION_DETAIL") },
    builtinException: { label: M("LBL_LIST_BUILTIN_EXCEPTION"), detail: M("LIST_BUILTIN_EXCEPTION_DETAIL") },
    customException: { label: M("LBL_LIST_CUSTOM_EXCEPTION"), detail: M("LIST_CUSTOM_EXCEPTION_DETAIL") }
  };
  function listReason(key, weight) {
    const t = LIST_TEXT[key] || LIST_TEXT.builtinBlack;
    return { label: t.label, detail: t.detail, weight: typeof weight === "number" ? weight : 0 };
  }
  function _wildBucketKey(pat) {
    const labels = String(pat).split(".");
    const tld = labels[labels.length - 1] || "";
    if (tld.indexOf("*") !== -1 || tld.indexOf("?") !== -1) return "";
    const second = labels.length >= 2 ? labels[labels.length - 2] : "";
    if (second && second.indexOf("*") === -1 && second.indexOf("?") === -1) return second + "." + tld;
    return "." + tld;
  }
  function _wildBag() {
    return { items: [], idx: /* @__PURE__ */ new Map(), any: [] };
  }
  function _wildBagAdd(bag, src, re) {
    const item = { src, re };
    bag.items.push(item);
    const key = _wildBucketKey(src);
    if (!key) {
      bag.any.push(item);
      return;
    }
    let arr = bag.idx.get(key);
    if (!arr) {
      arr = [];
      bag.idx.set(key, arr);
    }
    arr.push(item);
  }
  function _wildBagClear(bag) {
    bag.items.length = 0;
    bag.idx.clear();
    bag.any.length = 0;
  }
  function _wildBagScan(arr, h) {
    for (let i = 0; i < arr.length; i++) {
      if (arr[i].re.test(h)) return true;
    }
    return false;
  }
  function _wildBagHit(bag, h) {
    if (!bag || !bag.idx) return false;
    if (bag.any && bag.any.length && _wildBagScan(bag.any, h)) return true;
    if (!bag.idx.size) return false;
    const d1 = h.lastIndexOf(".");
    if (d1 === -1) return false;
    const b1 = bag.idx.get("." + h.slice(d1 + 1));
    if (b1 && _wildBagScan(b1, h)) return true;
    const d2 = h.lastIndexOf(".", d1 - 1);
    if (d2 !== -1) {
      const b2 = bag.idx.get(h.slice(d2 + 1));
      if (b2 && _wildBagScan(b2, h)) return true;
    }
    return false;
  }
  var WILD_POLICY = {
    // #1 前导 `*.` 与其它通配混用（如 `*.ab?.foo.com`、`*.*deepseek*.com`）。
    //    旧：整条按 suffix-malformed 丢弃；新：编译为「后缀正则」，语义 = rest 的任意子域
    //    （与 `*.foo.com` 归一为 foo.com 完全同一语义：既命中 ab1.foo.com，也命中 x.ab1.foo.com）。
    leadingDotMixed: true,
    // #3 TLD 位允许通配（如 `*-deepseek-*.*`）。默认关 —— 一条 `*.*` 就能拦掉半个互联网。
    tldWildcard: false,
    // #3 的配套护栏：TLD 位一旦带通配，就要求「除 TLD 外至少有一个标签，去掉 * ? 后仍有 minAnchorLen
    //    个字面字符」。否则 `*.*`、`*a*.*`、`*.c?m` 这类没有品牌锚点的写法照样能全拦。
    minAnchorLen: 4,
    // #3b TLD 位的裸 `*` 可吃**多级后缀**（`com.cn` / `co.uk` / `com.hk`）。默认关：
    //    关着时 `*.?*deepseek*.*` 覆盖不到 app.vip-deepseek-offical.com.cn（后缀是 com.cn，
    //    最后一个 `*` 只能吃一级），只能按后缀逐个列举。只对「TLD 位恰好是一个 `*`」生效。
    tldMultilevel: false,
    // #9 `*` 跨标签（等价 `.*`）。默认关：一条 `*deepseek*` 会连带匹配 URL 里的一切，
    //    且分桶彻底失效（每次判定全表扫正则），风险与性能双输。
    crossLabel: false
  };
  var LIST_WILD_POLICY = {
    builtinBlack: Object.assign({}, WILD_POLICY),
    builtinWhite: Object.assign({}, WILD_POLICY),
    cloudBlack: Object.assign({}, WILD_POLICY, { tldWildcard: true, tldMultilevel: true }),
    cloudWhite: Object.assign({}, WILD_POLICY),
    customBlack: Object.assign({}, WILD_POLICY),
    customWhite: Object.assign({}, WILD_POLICY),
    // ★ 2026-11-23：三层「例外」各持一份策略，目前与默认策略逐位相同（即：不放宽任何一条）。
    //   为什么不跟云端黑名单一样放开 TLD 通配：例外是**放行侧**，一条写宽的例外等于给半个互联网
    //   开免检通道（`*.*deepseek*.*` 能放行所有带 deepseek 的域名）。放行侧的风险本来就比拦截侧大，
    //   所以云端下发的例外也只允许「精确 / 后缀 / 标签内通配」。
    builtinException: Object.assign({}, WILD_POLICY),
    cloudException: Object.assign({}, WILD_POLICY),
    customException: Object.assign({}, WILD_POLICY)
  };
  function wildPolicyOf(kind) {
    return LIST_WILD_POLICY[kind] || WILD_POLICY;
  }
  function _hasWild(s) {
    return s.indexOf("*") !== -1 || s.indexOf("?") !== -1;
  }
  function _splitBuiltinList(list, pol) {
    const exact = /* @__PURE__ */ new Set();
    const wild = _wildBag();
    const skipped = [];
    const src = Array.isArray(list) ? list : [];
    for (let i = 0; i < src.length; i++) {
      const raw = String(src[i] == null ? "" : src[i]).trim().toLowerCase();
      if (!raw) continue;
      if (raw.indexOf("*") === -1 && raw.indexOf("?") === -1) {
        exact.add(raw);
        continue;
      }
      const c = _compileBadWild(raw, pol);
      if (c.kind === "suffix") {
        exact.add(c.value);
        continue;
      }
      if (c.kind !== "wild" && c.kind !== "suffix-wild") {
        skipped.push(raw);
        continue;
      }
      _wildBagAdd(wild, c.value, c.re);
    }
    return { exact, wild, skipped };
  }
  function _wildListHit(wild, h) {
    if (!wild) return false;
    if (wild.idx) return _wildBagHit(wild, h);
    if (!wild.length) return false;
    for (let i = 0; i < wild.length; i++) {
      if (wild[i].re.test(h)) return true;
    }
    return false;
  }
  var _OFFICIAL_BUILTIN = _splitBuiltinList(DATA.OFFICIAL_DOMAINS, wildPolicyOf("builtinWhite"));
  var OFFICIAL_SET = _OFFICIAL_BUILTIN.exact;
  var OFFICIAL_WILD = _OFFICIAL_BUILTIN.wild;
  var _EXCEPTION_BUILTIN = _splitBuiltinList(DATA.EXCEPTION_DOMAINS, wildPolicyOf("builtinException"));
  var EXCEPTION_SET = _EXCEPTION_BUILTIN.exact;
  var EXCEPTION_WILD = _EXCEPTION_BUILTIN.wild;
  var OFFICIAL_EXACT_LIST = Array.from(OFFICIAL_SET);
  function isExceptionHost(host) {
    host = (host || "").toLowerCase().replace(WWW_RE, "");
    if (!host) return false;
    if (OFFICIAL_SET.has(host)) return true;
    if (_wildListHit(OFFICIAL_WILD, host)) return true;
    let i = host.indexOf(".");
    while (i !== -1) {
      if (OFFICIAL_SET.has(host.slice(i + 1))) return true;
      i = host.indexOf(".", i + 1);
    }
    return false;
  }
  var WWW_RE = /^www\./;
  var SKIP_HREF_RE = /^javascript:|^#|^mailto:|^tel:/i;
  function _suffixHit(set, hostname) {
    const h = (hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!h) return false;
    if (set.has(h)) return true;
    let idx = h.indexOf(".");
    while (idx !== -1) {
      if (set.has(h.slice(idx + 1))) return true;
      idx = h.indexOf(".", idx + 1);
    }
    return false;
  }
  var _BAD_BUILTIN = _splitBuiltinList(DATA.KNOWN_BAD_DOMAINS, wildPolicyOf("builtinBlack"));
  var BAD_SET = _BAD_BUILTIN.exact;
  var BAD_WILD = _BAD_BUILTIN.wild;
  var _badCache = /* @__PURE__ */ new Map();
  var EXTRA_BAD_SET = /* @__PURE__ */ new Set();
  var EXTRA_BAD_WILD = _wildBag();
  var _wildBadSkipped = [];
  function _globBody(pat, pol) {
    const star = pol && pol.crossLabel ? ".*" : "[^.]*";
    const labels = String(pat).split(".");
    const body = [];
    for (let n = 0; n < labels.length; n++) {
      const lab = labels[n];
      let out = "";
      for (let i = 0; i < lab.length; i++) {
        const ch = lab.charAt(i);
        if (ch === "*") out += star;
        else if (ch === "?") out += "[^.]";
        else out += /[\\^$.|+()\[\]{}]/.test(ch) ? "\\" + ch : ch;
      }
      body.push(out);
    }
    if (labels.length >= 2 && labels[labels.length - 1] === "*" && pol && pol.tldMultilevel) {
      body[body.length - 1] = "(?:[^.]+\\.)*[^.]+";
    }
    return body.join("\\.");
  }
  function _globToRegExp(pat, pol) {
    try {
      return new RegExp("^" + _globBody(pat, pol) + "$", "i");
    } catch (e) {
      return null;
    }
  }
  function _suffixGlobToRegExp(rest, pol) {
    try {
      return new RegExp("^(?:[^.]*\\.)*" + _globBody(rest, pol) + "$", "i");
    } catch (e) {
      return null;
    }
  }
  function _wildGuard(labels, pol, risky) {
    const tld = labels[labels.length - 1] || "";
    const tldWild = _hasWild(tld);
    if (tldWild && !pol.tldWildcard) return "tld-wildcard";
    if (!risky) return "";
    if (!tldWild) {
      const second = labels[labels.length - 2] || "";
      if (second && !_hasWild(second)) return "";
    }
    let anchor = 0;
    for (let i = 0; i < labels.length; i++) {
      const lit = labels[i].replace(/[*?]/g, "").length;
      if (lit > anchor) anchor = lit;
    }
    if (anchor < (pol.minAnchorLen || 0)) return "weak-anchor";
    return "";
  }
  function compileWildEntry(entry, listKind) {
    const ex = _normCloudEntryEx(entry, { allowWild: true });
    if (!ex.value) return { kind: "", value: "", host: "", path: "", reason: ex.reason || "invalid" };
    if (!ex.wild) return { kind: "exact", value: ex.value, host: ex.host, path: ex.path, reason: "" };
    const c = _compileBadWild(ex.host, wildPolicyOf(listKind));
    return {
      kind: c.kind || "",
      value: c.kind ? c.value + ex.path : "",
      host: ex.host,
      path: ex.path,
      reason: c.reason || ""
    };
  }
  function wildHelpLines(listKind) {
    const p = wildPolicyOf(listKind);
    const out = [];
    out.push(M("WILD_01"));
    out.push(p.leadingDotMixed ? M("WILD_02A") : M("WILD_02B"));
    out.push(p.tldWildcard ? M("WILD_03A", { p0: p.minAnchorLen }) : M("WILD_03B"));
    if (p.tldWildcard && p.tldMultilevel) out.push(M("WILD_04"));
    out.push(p.crossLabel ? M("WILD_05A") : M("WILD_05B"));
    return out;
  }
  function _compileBadWild(v, pol) {
    const P = pol || WILD_POLICY;
    if (v.slice(0, 2) === "*.") {
      const rest = v.slice(2);
      if (!_hasWild(rest) && rest.split(".").length >= 2) {
        return { kind: "suffix", value: rest };
      }
      if (!P.leadingDotMixed || !_hasWild(rest)) return { kind: "", reason: "suffix-malformed" };
      const rl = rest.split(".");
      if (rl.length < 2) return { kind: "", reason: "suffix-malformed" };
      if (v.length < 4 || v.length > 253) return { kind: "", reason: "bad-length" };
      for (let i = 0; i < rl.length; i++) {
        if (!rl[i]) return { kind: "", reason: "empty-label" };
      }
      const g2 = _wildGuard(rl, P, true);
      if (g2) return { kind: "", reason: g2 };
      const sr = _suffixGlobToRegExp(rest, P);
      if (!sr) return { kind: "", reason: "bad-syntax" };
      return { kind: "suffix-wild", value: v, re: sr };
    }
    const labels = v.split(".");
    if (labels.length < 2) return { kind: "", reason: "need-two-labels" };
    if (v.length < 4 || v.length > 253) return { kind: "", reason: "bad-length" };
    for (let i = 0; i < labels.length; i++) {
      if (!labels[i]) return { kind: "", reason: "empty-label" };
    }
    const g = _wildGuard(labels, P, _hasWild(labels[labels.length - 1]));
    if (g) return { kind: "", reason: g };
    const re = _globToRegExp(v, P);
    if (!re) return { kind: "", reason: "bad-syntax" };
    return { kind: "wild", value: v, re };
  }
  function _addBadWild(v, skipped, pol) {
    const c = _compileBadWild(v, pol);
    if (!c.kind) {
      skipped.push(v);
      return "";
    }
    if (c.kind === "suffix") {
      EXTRA_BAD_SET.add(c.value);
      return "suffix";
    }
    _wildBagAdd(EXTRA_BAD_WILD, c.value, c.re);
    return "wild";
  }
  function _labelToAscii(label) {
    if (!/[^\x00-\x7f]/.test(label)) return label;
    if (label.indexOf("*") !== -1 || label.indexOf("?") !== -1) return "";
    try {
      const h = new URL("http://" + label + ".invalid").hostname;
      return h.slice(0, h.length - ".invalid".length);
    } catch (e) {
      return "";
    }
  }
  function _toAsciiDomain(v) {
    if (!/[^\x00-\x7f]/.test(v)) return v;
    const labels = v.split(".");
    const out = [];
    for (let i = 0; i < labels.length; i++) {
      const a = _labelToAscii(labels[i]);
      if (!a) return "";
      out.push(a);
    }
    return out.join(".");
  }
  function _wildBadHit(h) {
    return _wildBagHit(EXTRA_BAD_WILD, h);
  }
  function isKnownBad(hostname) {
    return _memoHost(_badCache, (hostname || "").toLowerCase(), (h) => {
      if (isCloudException(h)) return false;
      if (_suffixHit(EXTRA_BAD_SET, h) || _wildBadHit(h.replace(WWW_RE, ""))) return true;
      if (isBuiltinException(h)) return false;
      return _suffixHit(BAD_SET, h) || // 2026-11-11：内置黑名单通配条目（云端通配在前，两者语义一致，来源不同）
      _wildListHit(BAD_WILD, h.replace(WWW_RE, ""));
    });
  }
  function isCloudBad(hostname) {
    const h = (hostname || "").toLowerCase().replace(WWW_RE, "");
    return _suffixHit(EXTRA_BAD_SET, h) || _wildBadHit(h);
  }
  function isBuiltinBad(hostname) {
    const h = (hostname || "").toLowerCase().replace(WWW_RE, "");
    return _suffixHit(BAD_SET, h) || _wildListHit(BAD_WILD, h);
  }
  function isBuiltinException(hostname) {
    const h = (hostname || "").toLowerCase().replace(WWW_RE, "");
    return _suffixHit(EXCEPTION_SET, h) || _wildListHit(EXCEPTION_WILD, h);
  }
  function isCloudOfficial(hostname) {
    const h = (hostname || "").toLowerCase().replace(WWW_RE, "");
    return _suffixHit(EXTRA_OFFICIAL_SET, h) || _wildListHit(EXTRA_OFFICIAL_WILD, h);
  }
  var _customPatCache = /* @__PURE__ */ new Map();
  function _customHostHit(h, d) {
    return h === d || h.length > d.length && h.slice(-(d.length + 1)) === "." + d;
  }
  function _customPattern(d, kind, pol) {
    const key = kind + "|" + d;
    const got = _lruGet(_customPatCache, key);
    if (got !== _CACHE_MISS) return got;
    let out = null;
    if (d.indexOf("*") !== -1 || d.indexOf("?") !== -1) {
      const c = _compileBadWild(d, pol);
      if (c.kind === "suffix") out = { suffix: c.value };
      else if (c.kind === "suffix-wild") out = { suffixRe: c.re };
      else if (c.kind === "wild") out = { re: c.re };
    }
    _lruPut(_customPatCache, key, out, 512);
    return out;
  }
  function matchHostList(hostname, list, listKind) {
    const kind = listKind || "customBlack";
    const pol = wildPolicyOf(kind);
    const h = (hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!h) return false;
    const arr = Array.isArray(list) ? list : [];
    for (let i = 0; i < arr.length; i++) {
      let d = String(arr[i] == null ? "" : arr[i]).trim().toLowerCase();
      if (!d) continue;
      const proto = d.indexOf("://");
      if (proto !== -1) d = d.slice(proto + 3);
      const slash = d.indexOf("/");
      if (slash !== -1) d = d.slice(0, slash);
      const at = d.lastIndexOf("@");
      if (at !== -1) d = d.slice(at + 1);
      d = d.replace(WWW_RE, "").replace(/:\d+$/, "");
      if (!d) continue;
      if (d.indexOf("*") === -1 && d.indexOf("?") === -1) {
        if (_customHostHit(h, d)) return true;
        continue;
      }
      const p = _customPattern(d, kind, pol);
      if (!p) continue;
      if (p.suffix) {
        if (_customHostHit(h, p.suffix)) return true;
        continue;
      }
      if ((p.re || p.suffixRe).test(h)) return true;
    }
    return false;
  }
  function sanitizeCloudDomains(arr, opts) {
    const allowWild = !(opts && opts.allowWild === false);
    const pol = wildPolicyOf(opts && opts.listKind || "");
    const seen = /* @__PURE__ */ new Set();
    const list = [];
    const wild = [];
    const dropped = [];
    let paths = 0;
    const keepWww = opts && opts.listKind === "cloudException";
    const src = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < src.length; i++) {
      const ex = _normCloudEntryEx(src[i], { allowWild, keepWww });
      if (!ex.value) {
        dropped.push({ entry: String(src[i] == null ? "" : src[i]), reason: ex.reason || "invalid" });
        continue;
      }
      if (ex.wild) {
        const c = _compileBadWild(ex.host, pol);
        if (!c.kind) {
          dropped.push({ entry: ex.value, reason: c.reason || "wild-invalid" });
          continue;
        }
        const stored = c.value + ex.path;
        const isNew = !seen.has(stored);
        if (isNew) {
          seen.add(stored);
          list.push(stored);
          if (ex.path) paths++;
        }
        if (isNew) wild.push(stored);
        continue;
      }
      if (ex.path) {
        if (!seen.has(ex.value)) {
          seen.add(ex.value);
          list.push(ex.value);
          paths++;
        }
        continue;
      }
      if (!seen.has(ex.value)) {
        seen.add(ex.value);
        list.push(ex.value);
      }
    }
    return { list, wild, dropped, paths };
  }
  var GOV_TLDS = ["gov.cn", "gov", "edu.cn", "edu", "ac.cn", "mil"];
  var GOV_SET = new Set(GOV_TLDS);
  var EXTRA_OFFICIAL_SET = /* @__PURE__ */ new Set();
  var EXTRA_OFFICIAL_WILD = _wildBag();
  var _wildOfficialSkipped = [];
  function _normCloudDomainEx(d, opts) {
    if (typeof d !== "string") return { value: "", reason: "not-string" };
    const rawLower = String(d).trim().toLowerCase();
    const explicitWww = !!(opts && opts.keepWww) && rawLower.indexOf("www.") === 0;
    let v = explicitWww ? rawLower : rawLower.replace(WWW_RE, "");
    if (!v) return { value: "", reason: "empty" };
    if (v.length > 253) return { value: "", reason: "too-long" };
    if (v.indexOf(" ") !== -1 || v.indexOf("/") !== -1 || v.indexOf("@") !== -1 || v.indexOf("..") !== -1) {
      return { value: "", reason: "invalid-char" };
    }
    v = v.replace(/^\.+/, "").replace(/\.+$/, "");
    if (!v) return { value: "", reason: "empty" };
    if (v.indexOf(".") === -1) return { value: "", reason: "no-dot" };
    const ascii = _toAsciiDomain(v);
    if (!ascii) return { value: "", reason: "idn-in-wildcard" };
    return { value: ascii, reason: "", explicitWww };
  }
  var EXTRA_OFFICIAL_PATH = [];
  var EXTRA_BAD_PATH = [];
  var EXTRA_EXCEPTION_SET = /* @__PURE__ */ new Set();
  var EXTRA_EXCEPTION_HOST = /* @__PURE__ */ new Set();
  var EXTRA_EXCEPTION_WILD = _wildBag();
  var EXTRA_EXCEPTION_PATH = [];
  var _wildExceptionSkipped = [];
  function _splitHostPath(v) {
    let s = String(v).trim().toLowerCase();
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, "");
    const hashCut = s.search(/#/);
    if (hashCut !== -1) s = s.slice(0, hashCut);
    const firstSlash = s.indexOf("/");
    if (firstSlash !== -1) {
      const q = s.slice(firstSlash).indexOf("?");
      if (q !== -1) s = s.slice(0, firstSlash + q);
    }
    const slash = s.indexOf("/");
    let host = slash === -1 ? s : s.slice(0, slash);
    let path = slash === -1 ? "" : s.slice(slash).replace(/\/+$/, "");
    host = host.replace(/:\d+$/, "");
    if (path === "/") path = "";
    return { host, path };
  }
  function _pathReason(p) {
    if (p.length > 512) return "too-long";
    if (/[\s\x00-\x1f\x7f]/.test(p)) return "invalid-char";
    if (p.indexOf("..") !== -1) return "invalid-char";
    return "";
  }
  function _normCloudEntryEx(d, opts) {
    const allowWild = !(opts && opts.allowWild === false);
    if (typeof d !== "string") return { value: "", host: "", path: "", wild: false, exactHost: false, reason: "not-string" };
    const sp = _splitHostPath(d);
    if (!sp.host) return { value: "", host: "", path: "", wild: false, exactHost: false, reason: "empty" };
    const hostEx = _normCloudDomainEx(sp.host, opts);
    if (!hostEx.value) return { value: "", host: "", path: "", wild: false, exactHost: false, reason: hostEx.reason || "invalid-char" };
    if (sp.path) {
      const r = _pathReason(sp.path);
      if (r) return { value: "", host: "", path: "", wild: false, exactHost: false, reason: r };
    }
    const wild = hostEx.value.indexOf("*") !== -1 || hostEx.value.indexOf("?") !== -1;
    if (wild && !allowWild) return { value: "", host: "", path: "", wild: true, exactHost: false, reason: "wild-not-allowed" };
    return {
      value: hostEx.value + sp.path,
      host: hostEx.value,
      path: sp.path,
      wild,
      // 带通配时「精确」没有意义（`www.*.foo.com` 仍是模式），一律交回原通配流程
      exactHost: !!hostEx.explicitWww && !wild,
      reason: ""
    };
  }
  function _hostHit(h, host) {
    return h === host || h.length > host.length && h.slice(-(host.length + 1)) === "." + host;
  }
  function _pathPrefixHit(pathname, p) {
    const a = pathname || "/";
    if (a === p) return true;
    if (a.length <= p.length) return false;
    if (a.lastIndexOf(p, 0) !== 0) return false;
    return a.charAt(p.length) === "/";
  }
  function _urlHostPath(url) {
    if (typeof url !== "string" || !url) return null;
    let s = url;
    if (s.indexOf("://") === -1) s = "https://" + s.replace(/^\/+/, "");
    try {
      const u = new URL(s);
      const hn = u.hostname.toLowerCase();
      return {
        host: hn,
        hostNoWww: hn.replace(WWW_RE, ""),
        path: (u.pathname || "/").toLowerCase()
      };
    } catch (e) {
      return null;
    }
  }
  function matchCloudWhiteUrl(url) {
    if (!EXTRA_OFFICIAL_PATH.length) return "";
    const u = _urlHostPath(url);
    if (!u) return "";
    for (let i = 0; i < EXTRA_OFFICIAL_PATH.length; i++) {
      const r = EXTRA_OFFICIAL_PATH[i];
      const hostOk = r.re ? r.re.test(u.host) || r.re.test(u.hostNoWww) : _hostHit(u.host, r.host) || _hostHit(u.hostNoWww, r.host);
      if (hostOk && _pathPrefixHit(u.path, r.path)) return r.src;
    }
    return "";
  }
  function isCloudOfficialUrl(url) {
    return !!matchCloudWhiteUrl(url);
  }
  function matchCloudBadUrl(url) {
    if (!EXTRA_BAD_PATH.length) return "";
    const u = _urlHostPath(url);
    if (!u) return "";
    for (let i = 0; i < EXTRA_BAD_PATH.length; i++) {
      const r = EXTRA_BAD_PATH[i];
      const hostOk = r.re ? r.re.test(u.host) || r.re.test(u.hostNoWww) : _hostHit(u.host, r.host) || _hostHit(u.hostNoWww, r.host);
      if (hostOk && _pathPrefixHit(u.path, r.path)) return r.src;
    }
    return "";
  }
  function isCloudBadUrl(url) {
    return !!matchCloudBadUrl(url);
  }
  function registerCloudOfficial(arr, opts) {
    const replace = !!(opts && opts.replace);
    const pol = wildPolicyOf("cloudWhite");
    const skipped = [];
    const before = EXTRA_OFFICIAL_SET.size + EXTRA_OFFICIAL_WILD.items.length + EXTRA_OFFICIAL_PATH.length;
    if (replace) {
      EXTRA_OFFICIAL_SET.clear();
      _wildBagClear(EXTRA_OFFICIAL_WILD);
      EXTRA_OFFICIAL_PATH.length = 0;
    }
    if (Array.isArray(arr)) {
      for (const d of arr) {
        const ex = _normCloudEntryEx(d, { allowWild: true });
        if (!ex.value) {
          if (typeof d === "string" && /[*?]/.test(d)) skipped.push(d.trim());
          continue;
        }
        if (ex.path) {
          if (!ex.wild) {
            EXTRA_OFFICIAL_PATH.push({ src: ex.value, host: ex.host, path: ex.path, re: null });
            continue;
          }
          const c = _compileBadWild(ex.host, pol);
          if (!c.kind) {
            skipped.push(ex.value);
            continue;
          }
          EXTRA_OFFICIAL_PATH.push({
            src: c.value + ex.path,
            host: c.kind === "suffix" ? c.value : "",
            path: ex.path,
            re: c.kind === "suffix" ? null : c.re
          });
          continue;
        }
        if (ex.wild) {
          const c = _compileBadWild(ex.host, pol);
          if (c.kind === "suffix") {
            EXTRA_OFFICIAL_SET.add(c.value);
            continue;
          }
          if (c.kind !== "wild" && c.kind !== "suffix-wild") {
            skipped.push(ex.value);
            continue;
          }
          _wildBagAdd(EXTRA_OFFICIAL_WILD, c.value, c.re);
          continue;
        }
        EXTRA_OFFICIAL_SET.add(ex.host);
      }
    }
    _wildOfficialSkipped = skipped;
    const after = EXTRA_OFFICIAL_SET.size + EXTRA_OFFICIAL_WILD.items.length + EXTRA_OFFICIAL_PATH.length;
    const added = replace ? after : after - before;
    if (replace || after !== before) {
      caches.official.clear();
      caches.brandSelf.clear();
      caches.spoofHost.clear();
    }
    return added;
  }
  function registerCloudBad(arr, opts) {
    const replace = !!(opts && opts.replace);
    const pol = wildPolicyOf("cloudBlack");
    const before = EXTRA_BAD_SET.size + EXTRA_BAD_WILD.items.length + EXTRA_BAD_PATH.length;
    const skipped = [];
    if (replace) {
      EXTRA_BAD_SET.clear();
      _wildBagClear(EXTRA_BAD_WILD);
      EXTRA_BAD_PATH.length = 0;
    }
    if (Array.isArray(arr)) {
      for (const d of arr) {
        const ex = _normCloudEntryEx(d, { allowWild: true });
        if (!ex.value) {
          if (typeof d === "string" && /[*?]/.test(d)) skipped.push(d.trim());
          continue;
        }
        if (ex.path) {
          if (!ex.wild) {
            EXTRA_BAD_PATH.push({ src: ex.value, host: ex.host, path: ex.path, re: null });
            continue;
          }
          const c = _compileBadWild(ex.host, pol);
          if (!c.kind) {
            skipped.push(ex.value);
            continue;
          }
          EXTRA_BAD_PATH.push({
            src: c.value + ex.path,
            host: c.kind === "suffix" ? c.value : "",
            path: ex.path,
            re: c.kind === "suffix" ? null : c.re
          });
          continue;
        }
        if (ex.wild) _addBadWild(ex.host, skipped, pol);
        else EXTRA_BAD_SET.add(ex.host);
      }
    }
    _wildBadSkipped = skipped;
    const after = EXTRA_BAD_SET.size + EXTRA_BAD_WILD.items.length + EXTRA_BAD_PATH.length;
    const added = replace ? after : after - before;
    if (replace || added) _badCache.clear();
    return added;
  }
  function registerCloudException(arr, opts) {
    const replace = !!(opts && opts.replace);
    const pol = wildPolicyOf("cloudException");
    const before = EXTRA_EXCEPTION_SET.size + EXTRA_EXCEPTION_HOST.size + EXTRA_EXCEPTION_WILD.items.length + EXTRA_EXCEPTION_PATH.length;
    const skipped = [];
    if (replace) {
      EXTRA_EXCEPTION_SET.clear();
      EXTRA_EXCEPTION_HOST.clear();
      _wildBagClear(EXTRA_EXCEPTION_WILD);
      EXTRA_EXCEPTION_PATH.length = 0;
    }
    if (Array.isArray(arr)) {
      for (const d of arr) {
        const ex = _normCloudEntryEx(d, { allowWild: true, keepWww: true });
        if (!ex.value) {
          if (typeof d === "string" && /[*?]/.test(d)) skipped.push(d.trim());
          continue;
        }
        if (ex.path) {
          if (!ex.wild) {
            EXTRA_EXCEPTION_PATH.push({ src: ex.value, host: ex.host, path: ex.path, re: null });
            continue;
          }
          const c = _compileBadWild(ex.host, pol);
          if (!c.kind) {
            skipped.push(ex.value);
            continue;
          }
          EXTRA_EXCEPTION_PATH.push({
            src: c.value + ex.path,
            host: c.kind === "suffix" ? c.value : "",
            path: ex.path,
            re: c.kind === "suffix" ? null : c.re
          });
          continue;
        }
        if (ex.wild) {
          const c = _compileBadWild(ex.host, pol);
          if (c.kind === "suffix") {
            EXTRA_EXCEPTION_SET.add(c.value);
            continue;
          }
          if (c.kind !== "wild" && c.kind !== "suffix-wild") {
            skipped.push(ex.value);
            continue;
          }
          _wildBagAdd(EXTRA_EXCEPTION_WILD, c.value, c.re);
          continue;
        }
        if (ex.exactHost) {
          EXTRA_EXCEPTION_HOST.add(ex.host);
          continue;
        }
        EXTRA_EXCEPTION_SET.add(ex.host);
      }
    }
    _wildExceptionSkipped = skipped;
    const after = EXTRA_EXCEPTION_SET.size + EXTRA_EXCEPTION_HOST.size + EXTRA_EXCEPTION_WILD.items.length + EXTRA_EXCEPTION_PATH.length;
    const added = replace ? after : after - before;
    if (replace || after !== before) {
      _badCache.clear();
      caches.official.clear();
    }
    return added;
  }
  function isCloudException(hostname) {
    const raw = (hostname || "").toLowerCase();
    if (!raw) return false;
    if (EXTRA_EXCEPTION_HOST.has(raw)) return true;
    const h = raw.replace(WWW_RE, "");
    return _suffixHit(EXTRA_EXCEPTION_SET, h) || _wildListHit(EXTRA_EXCEPTION_WILD, h);
  }
  function matchCloudExceptionUrl(url) {
    if (!EXTRA_EXCEPTION_PATH.length) return "";
    const u = _urlHostPath(url);
    if (!u) return "";
    for (let i = 0; i < EXTRA_EXCEPTION_PATH.length; i++) {
      const r = EXTRA_EXCEPTION_PATH[i];
      const hostOk = r.re ? r.re.test(u.host) || r.re.test(u.hostNoWww) : _hostHit(u.host, r.host) || _hostHit(u.hostNoWww, r.host);
      if (hostOk && _pathPrefixHit(u.path, r.path)) return r.src;
    }
    return "";
  }
  function isCloudExceptionUrl(url) {
    return !!matchCloudExceptionUrl(url);
  }
  function resolveListTier(host, url, settings, extraOfficial) {
    const rawHost = (host || "").toLowerCase();
    const h = rawHost.replace(WWW_RE, "");
    const s = settings || {};
    if (url && matchCloudExceptionUrl(url) || isCloudException(rawHost)) return { kind: "exc", key: "cloudException" };
    if (url && matchCloudBadUrl(url)) return { kind: "bad", key: "cloudBlackPath" };
    if (isCloudBad(h)) return { kind: "bad", key: "cloudBlack" };
    if (isBuiltinException(h)) return { kind: "exc", key: "builtinException" };
    if (isBuiltinBad(h)) return { kind: "bad", key: "builtinBlack" };
    if (matchHostList(h, s.exceptionDomains, "customException")) return { kind: "exc", key: "customException" };
    if (matchHostList(h, s.customBadDomains, "customBlack")) return { kind: "bad", key: "customBlack" };
    if (url && matchCloudWhiteUrl(url)) return { kind: "white", key: "cloudWhitePath" };
    if (isCloudOfficial(h)) return { kind: "white", key: "cloudWhite" };
    if (isOfficialDomain(h) && !/\.cn$/.test(h) && !isHostedUserContent(h, url) || extraOfficial) return { kind: "white", key: "builtinWhite" };
    if (matchHostList(h, s.allowlist, "customWhite")) return { kind: "white", key: "customWhite" };
    return { kind: "", key: "" };
  }
  function getCloudBadWild() {
    return {
      // 旧：active: EXTRA_BAD_WILD.map((x) => x.src),
      active: EXTRA_BAD_WILD.items.map((x) => x.src),
      suffix: Array.from(EXTRA_BAD_SET),
      paths: EXTRA_BAD_PATH.map((x) => x.src),
      skipped: _wildBadSkipped.slice()
    };
  }
  function getCloudWhiteWild() {
    return {
      // 旧：active: EXTRA_OFFICIAL_WILD.map((x) => x.src),
      active: EXTRA_OFFICIAL_WILD.items.map((x) => x.src),
      suffix: Array.from(EXTRA_OFFICIAL_SET),
      paths: EXTRA_OFFICIAL_PATH.map((x) => x.src),
      skipped: _wildOfficialSkipped.slice()
    };
  }
  function isOfficialDomain(hostname) {
    return _memoHost(
      caches.official,
      hostname,
      (h) => (
        // 政府/公立机构可信后缀 → 直接判安全；其余走官方白名单后缀查表
        _suffixHit(GOV_SET, h) || _suffixHit(OFFICIAL_SET, h) || _suffixHit(EXTRA_OFFICIAL_SET, h) || // 2026-11-11：内置白名单通配条目（与 isExceptionHost 同源，避免两处结论不一致）
        _wildListHit(OFFICIAL_WILD, h.replace(WWW_RE, "")) || // 2026-11-11：云端白名单通配条目（原先白名单不支持通配，这里只查 Set）
        _wildListHit(EXTRA_OFFICIAL_WILD, h.replace(WWW_RE, ""))
      )
    );
  }
  var HOSTED_USER_CONTENT_LIST = Array.isArray(DATA.HOSTED_USER_CONTENT) ? DATA.HOSTED_USER_CONTENT : [];
  function _hostedPathOf(url) {
    let rest = String(url || "");
    if (!rest) return "/";
    const m = rest.match(/^[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^/?#]*/);
    if (m) rest = rest.slice(m[0].length);
    const q = rest.search(/[?#]/);
    if (q !== -1) rest = rest.slice(0, q);
    if (!rest) return "/";
    if (rest.charAt(0) !== "/") rest = "/" + rest;
    return rest.toLowerCase();
  }
  function isHostedUserContent(hostname, url) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "").replace(/\.+$/, "");
    if (!h) return false;
    const path = _hostedPathOf(url);
    for (let i = 0; i < HOSTED_USER_CONTENT_LIST.length; i++) {
      const r = HOSTED_USER_CONTENT_LIST[i];
      if (!r || typeof r.host !== "string") continue;
      if (h !== r.host.toLowerCase()) continue;
      if (!Array.isArray(r.paths) || !r.paths.length) return true;
      for (let j = 0; j < r.paths.length; j++) {
        const px = String(r.paths[j] || "").toLowerCase();
        if (px && path.indexOf(px) === 0) return true;
      }
    }
    return false;
  }
  function isHostedUserContentHost(hostname) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "").replace(/\.+$/, "");
    if (!h) return false;
    for (let i = 0; i < HOSTED_USER_CONTENT_LIST.length; i++) {
      const r = HOSTED_USER_CONTENT_LIST[i];
      if (r && typeof r.host === "string" && h === r.host.toLowerCase()) return true;
    }
    return false;
  }

  // src/data/oss-endpoints.js
  var OSS_PUBLIC_ENDPOINTS = [
    // ── 公共云 · 亚太-中国（外网）──
    "oss-cn-hangzhou.aliyuncs.com",
    "oss-cn-shanghai.aliyuncs.com",
    "oss-cn-wuhan-lr.aliyuncs.com",
    "oss-cn-qingdao.aliyuncs.com",
    "oss-cn-beijing.aliyuncs.com",
    "oss-cn-zhangjiakou.aliyuncs.com",
    "oss-cn-huhehaote.aliyuncs.com",
    "oss-cn-wulanchabu.aliyuncs.com",
    "oss-cn-shenzhen.aliyuncs.com",
    "oss-cn-heyuan.aliyuncs.com",
    "oss-cn-guangzhou.aliyuncs.com",
    "oss-cn-chengdu.aliyuncs.com",
    "oss-cn-zhongwei.aliyuncs.com",
    "oss-cn-hongkong.aliyuncs.com",
    // 无地域属性
    "oss-rg-china-mainland.aliyuncs.com",
    // ── 公共云 · 双栈（<region>.oss.aliyuncs.com；无该列的地域不列）──
    "cn-hangzhou.oss.aliyuncs.com",
    "cn-shanghai.oss.aliyuncs.com",
    "cn-qingdao.oss.aliyuncs.com",
    "cn-beijing.oss.aliyuncs.com",
    "cn-zhangjiakou.oss.aliyuncs.com",
    "cn-huhehaote.oss.aliyuncs.com",
    "cn-wulanchabu.oss.aliyuncs.com",
    "cn-shenzhen.oss.aliyuncs.com",
    "cn-heyuan.oss.aliyuncs.com",
    "cn-guangzhou.oss.aliyuncs.com",
    "cn-chengdu.oss.aliyuncs.com",
    "cn-hongkong.oss.aliyuncs.com",
    // ── 公共云 · 亚太-其他（外网）──
    "oss-ap-northeast-1.aliyuncs.com",
    "oss-ap-northeast-2.aliyuncs.com",
    "oss-ap-southeast-1.aliyuncs.com",
    "oss-ap-southeast-3.aliyuncs.com",
    "oss-ap-southeast-5.aliyuncs.com",
    "oss-ap-southeast-6.aliyuncs.com",
    "oss-ap-southeast-7.aliyuncs.com",
    "oss-ap-southeast-8.aliyuncs.com",
    // ── 公共云 · 欧洲与美洲、中东（外网）──
    "oss-sa-east-1.aliyuncs.com",
    "oss-eu-central-1.aliyuncs.com",
    "oss-eu-west-1.aliyuncs.com",
    "oss-us-west-1.aliyuncs.com",
    "oss-us-east-1.aliyuncs.com",
    "oss-na-south-1.aliyuncs.com",
    "oss-eu-west-2.aliyuncs.com",
    "oss-eu-west-3.aliyuncs.com",
    "oss-me-east-1.aliyuncs.com",
    // 海外双栈（截图仅 eu-central-1 有）
    "eu-central-1.oss.aliyuncs.com",
    // ── 金融云 · 外网 ──
    "oss-cn-hzfinance.aliyuncs.com",
    "oss-cn-shanghai-finance-1-pub.aliyuncs.com",
    "oss-cn-szfinance.aliyuncs.com",
    "oss-cn-beijing-finance-1-pub.aliyuncs.com",
    // 金融云双栈
    "cn-hangzhou-finance.oss.aliyuncs.com",
    "cn-shanghai-finance.oss.aliyuncs.com",
    "cn-shenzhen-finance.oss.aliyuncs.com",
    // ── 政务云 · 外网 ──
    "oss-cn-north-2-gov-1.aliyuncs.com",
    "cn-north-2-gov-1.oss.aliyuncs.com"
  ];
  var OSS_INTERNAL_ENDPOINTS = [
    // 公共云 · 中国
    "oss-cn-hangzhou-internal.aliyuncs.com",
    "oss-cn-shanghai-internal.aliyuncs.com",
    "oss-cn-wuhan-lr-internal.aliyuncs.com",
    "oss-cn-qingdao-internal.aliyuncs.com",
    "oss-cn-beijing-internal.aliyuncs.com",
    "oss-cn-zhangjiakou-internal.aliyuncs.com",
    "oss-cn-huhehaote-internal.aliyuncs.com",
    "oss-cn-wulanchabu-internal.aliyuncs.com",
    "oss-cn-shenzhen-internal.aliyuncs.com",
    "oss-cn-heyuan-internal.aliyuncs.com",
    "oss-cn-guangzhou-internal.aliyuncs.com",
    "oss-cn-chengdu-internal.aliyuncs.com",
    "oss-cn-zhongwei-internal.aliyuncs.com",
    "oss-cn-hongkong-internal.aliyuncs.com",
    // 公共云 · 海外
    "oss-ap-northeast-1-internal.aliyuncs.com",
    "oss-ap-northeast-2-internal.aliyuncs.com",
    "oss-ap-southeast-1-internal.aliyuncs.com",
    "oss-ap-southeast-3-internal.aliyuncs.com",
    "oss-ap-southeast-5-internal.aliyuncs.com",
    "oss-ap-southeast-6-internal.aliyuncs.com",
    "oss-ap-southeast-7-internal.aliyuncs.com",
    "oss-ap-southeast-8-internal.aliyuncs.com",
    "oss-sa-east-1-internal.aliyuncs.com",
    "oss-eu-central-1-internal.aliyuncs.com",
    "oss-eu-west-1-internal.aliyuncs.com",
    "oss-eu-west-2-internal.aliyuncs.com",
    "oss-eu-west-3-internal.aliyuncs.com",
    "oss-us-west-1-internal.aliyuncs.com",
    "oss-us-east-1-internal.aliyuncs.com",
    "oss-na-south-1-internal.aliyuncs.com",
    "oss-me-east-1-internal.aliyuncs.com",
    // 金融云 · 外网对应的内网
    "oss-cn-hzfinance-internal.aliyuncs.com",
    "oss-cn-shanghai-finance-1-pub-internal.aliyuncs.com",
    "oss-cn-szfinance-internal.aliyuncs.com",
    "oss-cn-beijing-finance-1-pub-internal.aliyuncs.com",
    // 金融云 · 内网环境
    "oss-cn-hzjbp-a-internal.aliyuncs.com",
    "oss-cn-hzjbp-b-internal.aliyuncs.com",
    "oss-cn-shanghai-finance-1-internal.aliyuncs.com",
    "oss-cn-shenzhen-finance-1-internal.aliyuncs.com",
    "oss-cn-beijing-finance-1-internal.aliyuncs.com",
    // 政务云 · 内网
    "oss-cn-north-2-gov-1-internal.aliyuncs.com"
  ];

  // src/data/oss-lure-terms.js
  var OSS_LURE_BRAND_TERMS = [
    "wechat",
    "weixin",
    "wx",
    "wxwork",
    "wecom",
    "dingtalk",
    "ding",
    "dingding",
    "qq",
    "tencent",
    "tencentmeeting",
    "wemeet",
    "feishu",
    "lark",
    "bytedance",
    "chrome",
    "google",
    "edge",
    "microsoft",
    "firefox",
    "mozilla",
    "360",
    "huorong",
    "wps",
    "office",
    "kingdee",
    "yonyou",
    "erp",
    "todesk",
    "sunlogin",
    "anydesk",
    "teamviewer",
    "alipay",
    "unionpay",
    "icbc",
    "ccb",
    "boc",
    "abchina",
    "cmb",
    "bank",
    "chrome-update",
    "wechat-setup"
  ];
  var OSS_LURE_ACTION_TERMS = [
    "update",
    "upgrade",
    "setup",
    "install",
    "installer",
    "download",
    "dl",
    "client",
    "driver",
    "patch",
    "full",
    "latest",
    "new"
  ];
  var OSS_LURE_SCENARIO_TERMS = [
    "invoice",
    "fapiao",
    "duizhang",
    "bill",
    "statement",
    "report",
    "salary",
    "wage",
    "bonus",
    "tax",
    "subsidy",
    "notice",
    "tongzhi",
    "contract",
    "resume",
    "claim",
    "reimburse",
    "payment",
    "finance",
    "account",
    "center",
    "erp",
    "oa"
  ];

  // src/domain/engine/temp-bucket.js
  var WEIGHT_CAP = 26;
  var MAX_CANDIDATES = 240;
  var MAX_LINKS = 200;
  var MAX_SCRIPTS = 30;
  var MAX_SCRIPT_CHARS = 2e4;
  var MAX_HTML_CHARS = 3e5;
  var ENDPOINTS = OSS_PUBLIC_ENDPOINTS.map((s) => String(s).toLowerCase()).sort((a, b) => b.length - a.length);
  var BRAND_SET = new Set(OSS_LURE_BRAND_TERMS.map((s) => String(s).toLowerCase()));
  var ACTION_SET = new Set(OSS_LURE_ACTION_TERMS.map((s) => String(s).toLowerCase()));
  var SCENARIO_SET = new Set(OSS_LURE_SCENARIO_TERMS.map((s) => String(s).toLowerCase()));
  var BRAND_LONG = OSS_LURE_BRAND_TERMS.filter((s) => String(s).length >= 4).map((s) => String(s).toLowerCase());
  var ACTION_LONG = OSS_LURE_ACTION_TERMS.filter((s) => String(s).length >= 4).map((s) => String(s).toLowerCase());
  var PAYLOAD_EXT_RE = /\.(?:exe|msi|msix|scr|com|pif|bat|cmd|vbs|js|hta|lnk|ps1|jar|apk|zip|rar|7z|tar|gz|tgz|iso|img|dmg|pkg|bin)$/i;
  var DOUBLE_EXT_RE = /\.(?:pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|zip|rar|7z|mp4|apk)\.(?:exe|scr|com|pif|bat|cmd|vbs|js|hta|lnk)$/i;
  var RESOURCE_EXT_RE = /\.(?:jpe?g|png|gif|webp|svg|ico|css|js|map|mp3|mp4|m4a|ogg|wav|flac|woff2?|ttf|otf|eot)$/i;
  var CN_CHAR_RE = /[\u4e00-\u9fff]/;
  var BRACKET_DUP_RE = /[（(【\[]\s*\d+\s*[）)】\]]/;
  var DL_TEXT_RE = /下载|download|安装|安装包|电脑版|客户端|立即获取/i;
  var DL_SRC_DL_RE = /download|dl\/|\/dl(?:[/?]|$)|dsluc|dsnw|type=download|action=download|setup|install/i;
  var DL_PATH_RE = /(?:^|\/)(?:download|downloads|dl|go|goto|jump|redirect|redir|out|link|click|event|transfer)(?:\/|$)|dsluc|dsnw|download\.php|type=download|action=download/i;
  var GOTO_PATH_RE = /(?:^|\/)(?:go|goto|jump|redirect|redir|out|link|click|event|transfer)(?:\/|$)/i;
  var GOTO_QUERY_RE = /(?:^|[?&])(?:url|u|target|to|redirect|redir|jump|link|t)=(?:https?%3a|https?:|%2f|\/)/i;
  function _decodeSafe(s) {
    try {
      return decodeURIComponent(String(s || ""));
    } catch (e) {
      return String(s || "");
    }
  }
  function _countAlphaNum(s) {
    let d = 0, l = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      if (c >= 48 && c <= 57) d++;
      else if (c >= 97 && c <= 122) l++;
    }
    return { d, l };
  }
  function _bucketPart(host) {
    const h = String(host || "").toLowerCase().replace(/\.$/, "");
    if (!h) return null;
    for (let i = 0; i < ENDPOINTS.length; i++) {
      const ep = ENDPOINTS[i];
      if (h.length > ep.length + 1 && h.slice(-(ep.length + 1)) === "." + ep) {
        const bucket = h.slice(0, -(ep.length + 1));
        if (!/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket)) return null;
        return { bucket, endpoint: ep, host: h };
      }
    }
    return null;
  }
  function _bucketForm(label) {
    const lab = String(label || "").toLowerCase();
    if (!lab) return { score: 0, msg: M("TEMP_BUCKET_FORM_04") };
    const tokens = lab.split("-").filter(Boolean);
    const brandExact = tokens.some((t) => BRAND_SET.has(t));
    const brandSub = BRAND_LONG.some((b) => lab.indexOf(b) >= 0);
    const brandHit2 = brandExact || brandSub;
    const actionHit = tokens.some((t) => ACTION_SET.has(t)) || ACTION_LONG.some((a) => lab.indexOf(a) >= 0);
    const scenarioTokens = tokens.filter((t) => SCENARIO_SET.has(t));
    const scenarioHit = scenarioTokens.length > 0;
    const yearHit = /(?:19|20)\d{2}/.test(lab);
    const distinctCue = /* @__PURE__ */ new Set();
    tokens.forEach((t) => {
      if (ACTION_SET.has(t) || SCENARIO_SET.has(t)) distinctCue.add(t);
    });
    const lure = brandExact || brandSub && (actionHit || scenarioHit) || scenarioHit && (yearHit || actionHit || scenarioTokens.length >= 2) || distinctCue.size >= 2;
    if (lure) return { score: 8, msg: M("TEMP_BUCKET_FORM_01") };
    const noYear = lab.replace(/(?:19|20)\d{2}/g, "");
    const compact = noYear.replace(/-/g, "");
    const cnt = _countAlphaNum(compact);
    const hexRun = /[a-f0-9]{8,}/.test(noYear) && /[a-f]/.test(noYear) && /[0-9]/.test(noYear);
    if (lab.length >= 12 && (cnt.d >= 4 && cnt.l >= 4 || hexRun)) {
      return { score: 8, msg: M("TEMP_BUCKET_FORM_02") };
    }
    if (lab.length >= 8 && lab.length <= 11 && cnt.d >= 2 && cnt.l >= 4) {
      return { score: 4, msg: M("TEMP_BUCKET_FORM_03") };
    }
    return { score: 0, msg: M("TEMP_BUCKET_FORM_04") };
  }
  function _keyForm(filename) {
    const decoded = _decodeSafe(filename || "").toLowerCase();
    if (!decoded || !PAYLOAD_EXT_RE.test(decoded)) {
      return { score: 0, msg: M("TEMP_BUCKET_KEY_05") };
    }
    if (DOUBLE_EXT_RE.test(decoded)) return { score: 8, msg: M("TEMP_BUCKET_KEY_01") };
    const tokens = decoded.split(/[^a-z0-9\u4e00-\u9fff]+/).filter(Boolean);
    const brandHit2 = tokens.some((t) => BRAND_SET.has(t)) || BRAND_LONG.some((b) => decoded.indexOf(b) >= 0);
    const setupish = /(?:setup|installer|install|update|client|full|portable)/.test(decoded) || /(?:^|[_\-.])v?\d+(?:[._]\d+)+/.test(decoded) || BRACKET_DUP_RE.test(decoded);
    if (brandHit2 && setupish) return { score: 8, msg: M("TEMP_BUCKET_KEY_02") };
    if (CN_CHAR_RE.test(decoded)) return { score: 4, msg: M("TEMP_BUCKET_KEY_03") };
    if (BRACKET_DUP_RE.test(decoded) || /(?:^|[_\-.])v?\d+(?:\.\d+){3,}/.test(decoded)) {
      return { score: 4, msg: M("TEMP_BUCKET_KEY_04") };
    }
    return { score: 0, msg: M("TEMP_BUCKET_KEY_05") };
  }
  function _parseHttp(raw, base) {
    let s = String(raw || "").trim();
    if (!s) return null;
    s = s.replace(/&amp;/gi, "&");
    if (/[\\\u0000-\u001f\u007f]/.test(s) || /\s/.test(s)) return null;
    let u = null;
    try {
      u = new URL(s, base);
    } catch (e) {
      return null;
    }
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    try {
      if (u.username || u.password) return null;
    } catch (e) {
      return null;
    }
    return u;
  }
  var B64_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function _b64Decode(str) {
    let s = String(str || "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    if (!s || s.length < 8 || /[^A-Za-z0-9+/]/.test(s)) return "";
    let out = "", bits = 0, acc = 0;
    for (let i = 0; i < s.length; i++) {
      const v = B64_ALPHA.indexOf(s.charAt(i));
      if (v < 0) return "";
      acc = acc << 6 | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out += String.fromCharCode(acc >> bits & 255);
      }
    }
    return out;
  }
  function _urlsInText(txt, out, cap) {
    const re = /https?:\/\/[^\s"'<>\\]+/ig;
    let m, guard = 0;
    while ((m = re.exec(String(txt || ""))) && guard++ < 200 && out.length < cap) {
      out.push(m[0].replace(/[.,;]+$/, ""));
    }
  }
  function _isGotoUrl(u) {
    const p = u.pathname || "";
    if (GOTO_PATH_RE.test(p)) return true;
    if (GOTO_QUERY_RE.test(u.search || "")) return true;
    const h = (u.hash || "").replace(/^#\/?[^?]*\??/, "");
    if (h && /(?:^|[&])(?:url|u|target|to|redirect|redir|jump|link|t)=/i.test(h)) return true;
    return false;
  }
  function _gotoTargets(u) {
    const out = [];
    const add = function(x) {
      const v = String(x || "").trim();
      if (!v || out.length >= 8) return;
      if (out.indexOf(v) === -1) out.push(v);
    };
    const scan = function(rawVal) {
      const v = String(rawVal || "");
      if (!v || out.length >= 8) return;
      const dv = _decodeSafe(v);
      if (/^https?:\/\//i.test(dv)) {
        add(dv);
        return;
      }
      if (/^https?:\/\//i.test(v)) {
        add(v);
        return;
      }
      const pieces = v.indexOf(".") >= 0 ? v.split(".") : [v];
      for (let i = 0; i < pieces.length && out.length < 8; i++) {
        const p = pieces[i];
        if (p.length < 12 || p.length > 4096) continue;
        const txt = _b64Decode(p);
        if (!txt) continue;
        _urlsInText(txt, out, 8);
      }
    };
    try {
      u.searchParams.forEach(function(val) {
        scan(val);
      });
    } catch (e) {
    }
    if (u.hash && u.hash.length > 1) {
      const h = u.hash.replace(/^#\/?[^?]*\??/, "");
      try {
        new URLSearchParams(h).forEach(function(val) {
          scan(val);
        });
      } catch (e) {
      }
    }
    return out;
  }
  function _extractFromText(text, kind, out, cap) {
    const s = String(text || "");
    const reAbs = /https?:\/\/[^\s"'<>\\)\]}]+/ig;
    let m, guard = 0;
    while ((m = reAbs.exec(s)) && guard++ < 300 && out.length < cap) {
      out.push({ raw: m[0].replace(/[.,;]+$/, ""), kind, text: "" });
    }
    const reRel = /['"](\/(?:go|goto|jump|redirect|redir|out|link|click|event|transfer|dl|download)(?:\/[^'"\s<>]{0,200})?)['"]/gi;
    guard = 0;
    while ((m = reRel.exec(s)) && guard++ < 200 && out.length < cap) {
      out.push({ raw: m[1], kind, text: "" });
    }
  }
  function _collectCandidates(data) {
    const out = [];
    const push = function(raw, kind, text) {
      if (!raw || out.length >= MAX_CANDIDATES) return;
      const s = String(raw).trim();
      if (!s) return;
      out.push({ raw: s, kind, text: String(text || "") });
    };
    const links = data.links || [];
    for (let i = 0; i < links.length && i < MAX_LINKS; i++) {
      const l = links[i] || {};
      push(l.href, "link", l.text || "");
    }
    const iframes = data.iframeSrcs || [];
    for (let i = 0; i < iframes.length && i < 20; i++) push(iframes[i], "iframe", "");
    const metas = data.metaRefreshUrls || [];
    for (let i = 0; i < metas.length && i < 20; i++) {
      const it = metas[i];
      push(it && typeof it === "object" ? it.url : it, "meta", "");
    }
    const scripts = data.scripts || [];
    const fromScript = [];
    for (let i = 0; i < scripts.length && i < MAX_SCRIPTS; i++) {
      _extractFromText(String(scripts[i] || "").slice(0, MAX_SCRIPT_CHARS), "script", fromScript, MAX_CANDIDATES);
    }
    fromScript.forEach(function(x) {
      push(x.raw, x.kind, "");
    });
    const html = String(data.html || "").slice(0, MAX_HTML_CHARS);
    if (html && (/aliyuncs\.com/i.test(html) || /(?:go|goto|jump|redirect|dsluc|dsnw)/i.test(html))) {
      const fromHtml = [];
      _extractFromText(html, "html", fromHtml, 120);
      fromHtml.forEach(function(x) {
        push(x.raw, x.kind, "");
      });
    }
    return out;
  }
  function _dlEligibleFilename(u, cand) {
    const decodedPath = _decodeSafe(u.pathname || "");
    const segs = decodedPath.split("/").filter(Boolean);
    const filename = segs.length ? segs[segs.length - 1] : "";
    const srcDl = DL_TEXT_RE.test(cand.text || "") || DL_SRC_DL_RE.test(cand.sourcePath || "");
    if (filename && RESOURCE_EXT_RE.test(filename)) {
      if (!PAYLOAD_EXT_RE.test(filename)) return null;
      if (!srcDl) return null;
    }
    const targetDl = PAYLOAD_EXT_RE.test(filename) || PAYLOAD_EXT_RE.test(decodedPath) || DL_PATH_RE.test(decodedPath + _decodeSafe(u.search || ""));
    if (!targetDl && !srcDl) return null;
    return filename;
  }
  function _evalOssTarget(u, info, cand) {
    const filename = _dlEligibleFilename(u, cand);
    if (filename === null) return null;
    const form = _bucketForm(info.bucket);
    const key = _keyForm(filename);
    return {
      host: info.host,
      bucket: info.bucket,
      filename,
      form: form.score,
      formMsg: form.msg,
      key: key.score,
      keyMsg: key.msg
    };
  }
  function _matchCandidate(cand, base) {
    const u = _parseHttp(cand.raw, base);
    if (!u) return null;
    const host = (u.hostname || "").toLowerCase().replace(/\.$/, "");
    const direct = _bucketPart(host);
    if (direct) return _evalOssTarget(u, direct, cand);
    if (!_isGotoUrl(u)) return null;
    const targets = _gotoTargets(u);
    for (let i = 0; i < targets.length; i++) {
      const tu = _parseHttp(targets[i], base);
      if (!tu) continue;
      const info = _bucketPart((tu.hostname || "").toLowerCase().replace(/\.$/, ""));
      if (!info) continue;
      const r = _evalOssTarget(tu, info, {
        text: cand.text,
        sourcePath: (u.pathname || "") + (u.search || "")
      });
      if (r) return r;
    }
    return null;
  }
  var PUBLIC_EP_SET = new Set(OSS_PUBLIC_ENDPOINTS.map((x) => String(x).toLowerCase()));
  var INTERNAL_EP_SET = new Set(OSS_INTERNAL_ENDPOINTS.map((x) => String(x).toLowerCase()));
  function detectTempBucket(data, opts) {
    const d = data || {};
    const base = "https://" + (String(d.hostname || "") || "example.invalid") + "/";
    const cands = _collectCandidates(d);
    let best = null;
    let bestTotal = -1;
    const seen = /* @__PURE__ */ new Set();
    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      const k = c.raw;
      if (seen.has(k)) continue;
      seen.add(k);
      let r = null;
      try {
        r = _matchCandidate(c, base);
      } catch (e) {
        r = null;
      }
      if (!r) continue;
      const total2 = r.form + r.key;
      if (!best || total2 > bestTotal) {
        best = r;
        bestTotal = total2;
      }
    }
    if (!best) {
      return { hit: false, weight: 0, label: M("LBL_TEMP_OBJECT_BUCKET"), detail: "" };
    }
    const riskBg = !!(opts && opts.riskBg);
    const bg = riskBg ? 10 : 4;
    let total = best.form + best.key + bg;
    if (total > WEIGHT_CAP) total = WEIGHT_CAP;
    const detail = joinM([
      M("DOM_TEMP_BUCKET_01", { p0: best.host, p1: best.formMsg }),
      M("DOM_TEMP_BUCKET_02", { p0: best.filename || best.bucket, p1: best.keyMsg }),
      M("DOM_TEMP_BUCKET_03", { p0: riskBg ? M("TEMP_BUCKET_BG_01") : M("TEMP_BUCKET_BG_02") })
    ], "SEP_SEMI");
    return {
      hit: true,
      weight: total,
      label: M("LBL_TEMP_OBJECT_BUCKET"),
      detail
    };
  }

  // src/domain/engine/archive-header.js
  var ZIP_MAGIC = [80, 75, 3, 4];
  var ZIP_EMPTY_MAGIC = [80, 75, 5, 6];
  var RAR4_MAGIC = [82, 97, 114, 33, 26, 7, 0];
  var RAR5_MAGIC = [82, 97, 114, 33, 26, 7, 1, 0];
  var SEVENZ_MAGIC = [55, 122, 188, 175, 39, 28];
  var GZIP_MAGIC = [31, 139];
  function startsWith(b, sig) {
    if (!b || typeof b.length !== "number" || b.length < sig.length) return false;
    for (let i = 0; i < sig.length; i++) {
      if ((b[i] & 255) !== sig[i]) return false;
    }
    return true;
  }
  function parseArchiveHeader(bytes) {
    const b = bytes && typeof bytes.length === "number" ? bytes : [];
    if (b.length < 4) return { archive: false, format: "", encrypted: null };
    if (startsWith(b, ZIP_MAGIC)) {
      if (b.length < 8) return { archive: true, format: "zip", encrypted: null };
      const flag = b[6] & 255 | (b[7] & 255) << 8;
      return { archive: true, format: "zip", encrypted: (flag & 1) !== 0 };
    }
    if (startsWith(b, ZIP_EMPTY_MAGIC)) {
      return { archive: true, format: "zip", encrypted: false };
    }
    if (startsWith(b, RAR4_MAGIC)) {
      if (b.length >= 12) {
        const mainFlags = b[10] & 255 | (b[11] & 255) << 8;
        if (mainFlags & 128) return { archive: true, format: "rar4", encrypted: true };
      }
      if (b.length >= 14) {
        const mainSize = b[12] & 255 | (b[13] & 255) << 8;
        const p = 7 + mainSize;
        if (p > 0 && p + 5 <= b.length) {
          const ftype = b[p + 2] & 255;
          if (ftype === 116) {
            const fflags = b[p + 3] & 255 | (b[p + 4] & 255) << 8;
            return { archive: true, format: "rar4", encrypted: (fflags & 4) !== 0 };
          }
        }
      }
      return { archive: true, format: "rar4", encrypted: null };
    }
    if (startsWith(b, RAR5_MAGIC)) return { archive: true, format: "rar5", encrypted: null };
    if (startsWith(b, SEVENZ_MAGIC)) return { archive: true, format: "7z", encrypted: null };
    if (startsWith(b, GZIP_MAGIC)) return { archive: true, format: "gzip", encrypted: false };
    return { archive: false, format: "", encrypted: null };
  }

  // src/data/link-anchors.js
  var FRIENDLY_MARKERS = ["友情链接", "合作伙伴", "相关网站", "推荐网站", "互换链接", "友链"];

  // src/data/serp-labels-config.js
  var SERP_BADGE_CLAIM_OFFICIAL_RE_SRC = "官方网站|官网|官方平台|官方网址|官方入口|唯一官网|官方正版|official\\s+(?:website|site|page)";
  var SERP_BADGE_CLAIM_SKIP_RE_SRC = "下载|软件园|软件站|下载站|安装包|绿色版|破解版|汉化版|download";

  // src/data/wrapper-terms.js
  var WRAPPER_PREREQ_RE_SRC = "(?:需要?|须|请)?(?:先|首先|提前)安装[^。；;，,]{0,40}?(?:软件市场|软件管家|软件中心|软件商店|软件库|应用商店|应用市场|应用中心|下载器|安装器|安装助手|下载助手|装机助手|装机工具|一键装机|工具箱|软件盒子|应用盒子|安装盒子)";
  var WRAPPER_VIA_RE_SRC = "(?:再|并|然后)?(?:通过|使用)[^。；;，,]{0,30}?(?:软件市场|软件管家|软件中心|软件商店|软件库|应用商店|应用市场|应用中心|下载器|安装器|安装助手|下载助手|装机助手|装机工具|一键装机|工具箱|软件盒子|应用盒子|安装盒子)[^。；;，,]{0,20}?(?:完成|进行|实现)?(?:安装|下载)";
  var WRAPPER_THIRDPARTY_RE_SRC = "提供第三方(?:软件)?下载服务|由[^。；;]{0,40}?(?:软件市场|软件管家|软件中心|软件商店|软件库|应用商店|应用市场|应用中心|下载器|安装器|安装助手|下载助手|装机助手|装机工具|一键装机|工具箱|软件盒子|应用盒子|安装盒子)[^。；;]{0,20}?提供(?:第三方)?(?:软件)?下载";
  var WRAPPER_FLOW_RE_SRC = "(?:下载流程|安装流程)[\\s\\S]{0,260}?(?:软件市场|软件管家|软件中心|软件商店|软件库|应用商店|应用市场|应用中心|下载器|安装器|安装助手|下载助手|装机助手|装机工具|一键装机|工具箱|软件盒子|应用盒子|安装盒子)[\\s\\S]{0,260}?(?:自动(?:调起|安装|捆绑|静默)|静默安装|捆绑安装|一键安装)";
  var WRAPPER_CTA_RE_SRC = "(?:立即|高速|安全|免费|一键|极速|点击|马上|直接)下载|下载(?:安装|客户端)";
  var WRAPPER_CLEAN_CHANNEL_RE_SRC = "本地下载|普通下载|普通网络下载|通用网络下载|直接下载";

  // src/data/icp-format.js
  var ICP_PROVINCE_CHARS = "京津冀晋蒙辽吉黑沪苏浙皖闽赣鲁豫鄂湘粤桂琼渝蜀黔滇藏陕甘青宁新川贵云";
  var ICP_PREFIX_RE_SRC = "^(?:京|津|冀|晋|蒙|辽|吉|黑|沪|苏|浙|皖|闽|赣|鲁|豫|鄂|湘|粤|桂|琼|渝|蜀|黔|滇|藏|陕|甘|青|宁|新|川|贵|云|兵|教|工信)";
  var ICP_EXTRACT_TAIL_RE_SRC = "ICP\\d+号?|ICP备\\d{6,12}号?";
  var ICP_PLACEHOLDER_TAIL_RE_SRC = "?\\s*ICP\\s*[备证]\\s*\\d{6,12}\\s*号(?:\\s*-\\s*\\d+)?";

  // src/i18n/lang.js
  var LANG_ZH = "zh_CN";
  var LANG_EN = "en_US";
  var DEFAULT_LANG = LANG_ZH;
  function normalizeLang(v) {
    const s = String(v == null ? "" : v).trim().toLowerCase().replace(/-/g, "_");
    if (!s) return DEFAULT_LANG;
    const head = s.split("_")[0];
    if (head === "en") return LANG_EN;
    if (head === "zh") return LANG_ZH;
    return DEFAULT_LANG;
  }
  function isEnglish(v) {
    return normalizeLang(v) === LANG_EN;
  }
  function currentLang() {
    try {
      if (typeof window !== "undefined" && typeof window.__sfLang === "function") {
        const l = window.__sfLang();
        if (l) return normalizeLang(l);
      }
      if (typeof self !== "undefined" && self.SFBG && self.SFBG.lang) return normalizeLang(self.SFBG.lang);
    } catch (e) {
    }
    return DEFAULT_LANG;
  }

  // src/domain/engine/index.js
  var EXTRA_CORRECT_MAP = /* @__PURE__ */ new Map();
  var _correctMerged = null;
  var _correctSkipped = [];
  var _correctCache = /* @__PURE__ */ new Map();
  var CORRECT_CACHE_MAX = 512;
  function _correctBoundaryOk(h, at, token) {
    const short = token.length <= 3 && !/[0-9]/.test(token);
    let ok;
    if (at === 0) {
      ok = true;
    } else {
      const prev = h.charAt(at - 1);
      ok = prev === "." || prev === "-" || prev === "_";
    }
    if (!ok) return false;
    if (!short) return true;
    const next = h.charAt(at + token.length);
    return next === "" || !/[a-z]/.test(next);
  }
  function _sitesOf(field) {
    if (DATA && typeof DATA.normalizeCorrectSites === "function") {
      try {
        return DATA.normalizeCorrectSites(field);
      } catch (e) {
      }
    }
    const out = [];
    if (typeof field === "string" && field) {
      const h = field.toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
      if (h.indexOf(".") !== -1) out.push({ url: "https://" + h, host: h, label: "", kind: "host" });
    }
    return out;
  }
  function _oneSite(domain) {
    return _sitesOf(domain);
  }
  function _correctTables() {
    if (_correctMerged) return _correctMerged;
    const map = /* @__PURE__ */ new Map();
    const order = [];
    const bm = DATA.CORRECT_DOMAIN_MAP || {};
    const bl = DATA.CORRECT_BRANDS || [];
    for (let i = 0; i < bl.length; i++) {
      const k = bl[i];
      const v = bm[k];
      if (!v || !v.domain) continue;
      map.set(k, {
        domain: v.domain,
        sites: Array.isArray(v.sites) && v.sites.length ? v.sites : _oneSite(v.domain),
        product: v.product || "",
        source: "builtin"
      });
      order.push(k);
    }
    EXTRA_CORRECT_MAP.forEach(function(v, k) {
      if (map.has(k)) return;
      map.set(k, {
        domain: v.domain,
        sites: Array.isArray(v.sites) && v.sites.length ? v.sites : _oneSite(v.domain),
        product: v.product || "",
        source: "cloud"
      });
      order.push(k);
    });
    _mergeCorrectRelations(map);
    order.sort(function(a, b) {
      return b.length - a.length;
    });
    _correctMerged = { brands: order, map };
    return _correctMerged;
  }
  function _mergeCorrectRelations(map) {
    const rel = DATA.CORRECT_SITE_RELATIONS;
    if (!rel) return;
    const alias = /* @__PURE__ */ new Map();
    map.forEach(function(e) {
      if (!e || !Array.isArray(e.sites)) return;
      if (!alias.has(e.sites)) alias.set(e.sites, []);
      alias.get(e.sites).push(e);
    });
    const brands = Object.keys(rel);
    for (let i = 0; i < brands.length; i++) {
      const from = map.get(brands[i]);
      if (!from) continue;
      const targets = rel[brands[i]] || [];
      for (let t = 0; t < targets.length; t++) {
        const to = map.get(targets[t]);
        if (!to || to === from) continue;
        const fromArr = from.sites;
        const toArr = to.sites;
        _appendSites(from, to);
        _appendSites(to, from);
        const fh = alias.get(fromArr);
        if (fh && fh.length > 1) for (let k = 0; k < fh.length; k++) fh[k].sites = from.sites;
        const th = alias.get(toArr);
        if (th && th.length > 1) for (let k = 0; k < th.length; k++) th[k].sites = to.sites;
      }
    }
  }
  var REL_SITE_MAX = 8;
  function _appendSites(dst, src) {
    const own = Array.isArray(dst.sites) && dst.sites.length ? dst.sites : _oneSite(dst.domain);
    const add = Array.isArray(src.sites) && src.sites.length ? src.sites : _oneSite(src.domain);
    const out = own.slice();
    const seen = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < out.length; i++) seen[out[i].url] = 1;
    for (let i = 0; i < add.length; i++) {
      const s = add[i];
      if (!s || !s.url || seen[s.url]) continue;
      if (out.length >= REL_SITE_MAX) break;
      seen[s.url] = 1;
      out.push({ url: s.url, host: s.host, label: s.label, kind: s.kind, group: s.group || src.product || "" });
    }
    dst.sites = out;
  }
  function _scanCorrectTable(h, brands, map) {
    for (let i = 0; i < brands.length; i++) {
      const token = brands[i];
      let at = h.indexOf(token);
      while (at !== -1) {
        if (_correctBoundaryOk(h, at, token)) {
          if (_BRAND_ROOTS.has(token) && !_rootQualifiedOK(h, token)) {
            at = h.indexOf(token, at + 1);
            continue;
          }
          const entry = typeof map.get === "function" ? map.get(token) : map[token];
          return { brand: token, entry };
        }
        at = h.indexOf(token, at + 1);
      }
    }
    return null;
  }
  var _officialLabelIndex = null;
  function _isReverseEligibleSuffix(suf) {
    if (!suf || suf.indexOf(".") !== -1) return false;
    if (_ABUSED_SUFFIX.has(suf) || _CHEAP_TLD.has(suf)) return false;
    if (suf === "com" || suf === "net" || suf === "org") return true;
    return suf.length >= 3;
  }
  function _officialByLabel() {
    if (_officialLabelIndex) return _officialLabelIndex;
    const m = /* @__PURE__ */ new Map();
    for (let i = 0; i < OFFICIAL_EXACT_LIST.length; i++) {
      const d = String(OFFICIAL_EXACT_LIST[i] || "").toLowerCase();
      if (!d || d.indexOf(".") === -1 || /[*?\s]/.test(d)) continue;
      const reg = getRegistrableDomain(d);
      const lb = reg.split(".");
      if (lb.length < 2) continue;
      const sld = lb[0];
      if (!sld || sld.length < 4) continue;
      const dl = d.split(".");
      if (dl.length !== lb.length && !(dl.length === lb.length + 1 && dl[0] === "www")) continue;
      const suf = lb.slice(1).join(".");
      if (!_isReverseEligibleSuffix(suf)) continue;
      const rank = suf === "com" ? 0 : suf === "net" || suf === "org" ? 1 : 2;
      const cur = m.get(sld);
      if (!cur || rank < cur.rank) m.set(sld, { domain: reg, rank });
    }
    _officialLabelIndex = m;
    return m;
  }
  function _spoofBrandFallback(h) {
    let r = null;
    try {
      r = detectSpoof(h, { verifiedIcp: false });
    } catch (e2) {
      return null;
    }
    let brand = r && r.brand || "";
    let mt = r && r.matchType || "";
    if (!brand) {
      let v = null;
      try {
        v = detectBrandVariantCached(h);
      } catch (e2) {
        return null;
      }
      if (!v || !v.brand) return null;
      if (v.matchType === "variant-typo") return null;
      brand = v.brand;
      mt = "variant";
    }
    if (mt !== "typo" && mt !== "digit" && mt !== "branddomain" && mt !== "variant") return null;
    const tables = _correctTables();
    const e = tables.map.get(brand);
    if (e && e.domain) {
      if (e.domain === h) return null;
      return {
        domain: e.domain,
        sites: Array.isArray(e.sites) && e.sites.length ? e.sites : _oneSite(e.domain),
        product: e.product || "",
        brand,
        source: e.source,
        confidence: mt === "digit" ? "typo" : mt
      };
    }
    if (mt !== "branddomain") return null;
    const rev = _officialByLabel().get(brand);
    if (!rev || !rev.domain || rev.domain === h) return null;
    if (getRegistrableDomain(rev.domain) === getRegistrableDomain(h)) return null;
    return {
      domain: rev.domain,
      sites: _oneSite(rev.domain),
      product: "",
      brand,
      source: "official",
      confidence: "branddomain"
    };
  }
  function _brandDomainVerdict(h) {
    let r = null;
    try {
      r = detectSpoof(h, { verifiedIcp: false });
    } catch (e) {
      return false;
    }
    return !!(r && r.matchType === "branddomain");
  }
  function _correctLookup(hostname) {
    let h = String(hostname || "").toLowerCase().trim();
    h = h.replace(/^https?:\/\//, "").replace(/[/?#].*$/, "");
    h = h.replace(/:\d+$/, "").replace(/^www\./, "");
    if (!h || h.indexOf(".") === -1) return null;
    if (_correctCache.has(h)) return _lruGet(_correctCache, h);
    let out = null;
    const tables = _correctTables();
    const hit = _scanCorrectTable(h, tables.brands, tables.map);
    if (hit && hit.entry && hit.entry.domain) {
      out = {
        domain: hit.entry.domain,
        // ★ 2026-11-18：整份站点列表（多官网 / 链接级官网），说明页按这个顺序展示
        sites: Array.isArray(hit.entry.sites) && hit.entry.sites.length ? hit.entry.sites : _oneSite(hit.entry.domain),
        product: hit.entry.product || "",
        brand: hit.brand,
        source: hit.entry.source,
        confidence: _brandDomainVerdict(h) ? "branddomain" : ""
      };
    } else {
      out = _spoofBrandFallback(h);
    }
    _lruPut(_correctCache, h, out, CORRECT_CACHE_MAX);
    return out;
  }
  function resolveCorrectSite(hostname) {
    return _correctLookup(hostname);
  }
  function resolveCorrectDomain(hostname) {
    const r = _correctLookup(hostname);
    return r ? r.domain : "";
  }
  function registerCloudCorrect(arr) {
    EXTRA_CORRECT_MAP.clear();
    _correctSkipped = [];
    if (Array.isArray(arr)) {
      for (let i = 0; i < arr.length; i++) {
        const raw = arr[i];
        let domain = "", brands = [], product = "", sites = null;
        if (typeof raw === "string") {
          const parts = raw.split("|");
          domain = String(parts[0] || "").trim().toLowerCase();
          brands = String(parts[1] || "").toLowerCase().split(/\s+/);
        } else if (raw && typeof raw === "object") {
          domain = String(raw.domain || raw.d || "").trim().toLowerCase();
          product = String(raw.product || raw.p || "");
          const b = raw.brands != null ? raw.brands : raw.b;
          brands = Array.isArray(b) ? b.slice() : String(b || "").split(/[\s,]+/);
          if (Array.isArray(raw.sites) && raw.sites.length) sites = _sitesOf(raw.sites);
        }
        if (!sites) {
          if (domain) sites = _sitesOf(domain);
        } else if (domain) {
          domain = "";
        }
        if (!sites || !sites.length) {
          _correctSkipped.push(String(raw));
          continue;
        }
        let primary = "";
        for (let s = 0; s < sites.length; s++) {
          if (sites[s].kind === "host") {
            primary = sites[s].host;
            break;
          }
        }
        if (!primary) primary = sites[0].host;
        let added = 0;
        for (let k = 0; k < brands.length; k++) {
          const token = String(brands[k] || "").trim().toLowerCase();
          if (!token || token.length < 2 || /[*?\s]/.test(token)) continue;
          if (EXTRA_CORRECT_MAP.has(token)) continue;
          EXTRA_CORRECT_MAP.set(token, { domain: primary, sites, product });
          added++;
        }
        if (!added) _correctSkipped.push(String(primary));
      }
    }
    _correctMerged = null;
    _correctCache.clear();
    return EXTRA_CORRECT_MAP.size;
  }
  function getCloudCorrectSites() {
    const items = [];
    EXTRA_CORRECT_MAP.forEach((v, k) => {
      items.push({ brand: k, domain: v.domain, product: v.product, sites: v.sites || [] });
    });
    return { items, skipped: _correctSkipped.slice() };
  }
  var TRUSTED_PLATFORM_SET = new Set((DATA.TRUSTED_PLATFORMS || []).map((d) => d.toLowerCase()));
  var _platformCache = /* @__PURE__ */ new Map();
  function isTrustedPlatform(hostname) {
    return _memoHost(_platformCache, hostname, (h) => _suffixHit(TRUSTED_PLATFORM_SET, h));
  }
  var BRAND_TLD_SET = new Set((DATA.BRAND_TLDS || []).map((d) => String(d).toLowerCase()));
  function _brandTldHit(hostname) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "");
    const dot = h.lastIndexOf(".");
    if (dot < 0) return false;
    return BRAND_TLD_SET.has(h.slice(dot + 1));
  }
  function classifyLinkCached(l) {
    if (l && l._class !== void 0) return l._class;
    const c = DATA.classifyLink ? DATA.classifyLink(l && l.href) : "other";
    if (l) l._class = c;
    return c;
  }
  var _brandReCache = /* @__PURE__ */ new Map();
  function _escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function _brandRegex(b) {
    if (_brandReCache.has(b)) return _brandReCache.get(b);
    let re = null;
    if (/^[\x21-\x7E]+$/.test(b)) {
      re = new RegExp("(?:^|[^a-z0-9])" + _escapeRe(b.toLowerCase()) + "(?:[^a-z0-9]|$)", "i");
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
  var SOCIAL_STRONG_LOWER = (DATA.SOCIAL_ENGINEERING_STRONG || []).map((k) => k.toLowerCase());
  var SOCIAL_WEAK_LOWER = (DATA.SOCIAL_ENGINEERING_WEAK || []).map((k) => k.toLowerCase());
  var FAKE_OFFICIAL_LOWER = (DATA.FAKE_OFFICIAL || []).map((k) => k.toLowerCase());
  var LURE_THEMES_LOWER = (DATA.LURE_THEMES || []).map((k) => k.toLowerCase());
  var FAKE_UPDATE_LOWER = (DATA.FAKE_UPDATE_TERMS || []).map((k) => k.toLowerCase());
  var FAKE_UPDATE_ORIG = DATA.FAKE_UPDATE_TERMS || [];
  var _asciiBrands = (DATA.BRAND_KEYWORDS || []).filter((b) => /^[\x21-\x7E]+$/.test(b) && b.length >= 2);
  var _cjkBrands = (DATA.BRAND_KEYWORDS || []).filter((b) => !/^[\x21-\x7E]+$/.test(b) && b.length >= 2);
  var _brandCombinedRe = null;
  function _getBrandCombinedRe() {
    if (_brandCombinedRe) return _brandCombinedRe;
    if (_asciiBrands.length) {
      const alt = _asciiBrands.map((b) => _escapeRe(b.toLowerCase())).join("|");
      _brandCombinedRe = new RegExp("(?:^|[^a-z0-9])(?:" + alt + ")(?:[^a-z0-9]|$)", "i");
    }
    return _brandCombinedRe;
  }
  var _BRAND_BLOB_EXT_RE = /\.(?:msi|msix|msixbundle|exe|apk|apks|xapk|dmg|pkg|deb|rpm|zip|rar|7z|tar|gz|tgz|bz2|xz|iso|jar|crx|xpi|vsix|cab|appimage)(?![a-z0-9])/gi;
  var _BRAND_BLOB_PLATFORM_RE = /(?:^|[^a-z0-9])(?:android|ios|ipados|windows|linux|macos|osx|darwin|ubuntu|debian|centos|fedora|arm64|x86|x64|amd64|win32|win64)(?=[^a-z0-9]|$)/gi;
  function _cleanBrandBlob(s) {
    return String(s || "").replace(_BRAND_BLOB_EXT_RE, " ").replace(_BRAND_BLOB_PLATFORM_RE, " ");
  }
  function blobHasBrand(blob) {
    const re = _getBrandCombinedRe();
    if (re && re.test(blob)) return true;
    for (const b of _cjkBrands) if (blob.indexOf(b) !== -1) return true;
    return false;
  }
  function _matchedBrand(blob) {
    const re = _getBrandCombinedRe();
    if (re) {
      for (const b of _asciiBrands) if (brandHit(blob, b)) return b;
    }
    for (const b of _cjkBrands) if (blob.indexOf(b) !== -1) return b;
    return "";
  }
  var TRUSTED_DL_SET = new Set((DATA.TRUSTED_DOWNLOAD_HOSTS || []).map((d) => d.toLowerCase()));
  var _trustedDlCache = /* @__PURE__ */ new Map();
  function isTrustedDownloadHost(host) {
    return _memoHost(_trustedDlCache, host, (h) => _suffixHit(TRUSTED_DL_SET, h));
  }
  function _linkHost(l, pageHost) {
    if (l && l.hostname) return String(l.hostname).toLowerCase();
    const href = l && l.href || "";
    const m = href.match(/^https?:\/\/([^/:?#]+)/i);
    if (m) return m[1].toLowerCase();
    return (pageHost || "").toLowerCase();
  }
  var _MULTI_PART_SUFFIX = /* @__PURE__ */ new Set([
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "co.cn",
    "ac.cn",
    "go.cn",
    "com.hk",
    "com.tw",
    "com.mo",
    "org.hk",
    "net.hk",
    "co.uk",
    "org.uk",
    "me.uk",
    "com.au",
    "co.jp",
    "or.jp",
    "ne.jp",
    "com.br",
    "co.za",
    "com.sg",
    "com.my"
  ]);
  function getRegistrableDomain(host) {
    let h = (host || "").toLowerCase().replace(/^www\./, "");
    const labels = h.split(".");
    if (labels.length <= 2) return labels.join(".");
    const last2 = labels.slice(-2).join(".");
    if (_MULTI_PART_SUFFIX.has(last2)) return labels.slice(-3).join(".");
    return labels.slice(-2).join(".");
  }
  function getSiteBrandLabel(host) {
    const reg = getRegistrableDomain(host);
    const labels = reg.split(".");
    return labels.length >= 2 ? labels[0] : reg;
  }
  function getPublicSuffix(host) {
    const reg = getRegistrableDomain(host);
    const labels = reg.split(".");
    return labels.length >= 2 ? labels.slice(1).join(".") : "";
  }
  var _SPOOF_GENERIC = new Set(
    (DATA.BRAND_GENERIC_WORDS || []).map((w) => String(w).toLowerCase())
  );
  function _isGenericBrandWord(w) {
    return _SPOOF_GENERIC.has(String(w || "").toLowerCase());
  }
  var _GENERIC_ABBR = /* @__PURE__ */ new Set([
    "erp",
    "crm",
    "hrm",
    "ehr",
    "oa",
    "mes",
    "wms",
    "plm",
    "bpm",
    "srm",
    "scm",
    "aps",
    "mrp",
    "pdm",
    "pos",
    "mis",
    "bi",
    "cms",
    "ecm",
    "saas",
    "paas",
    "iaas",
    "vpn",
    "sdk",
    "ide",
    "api",
    // 2026-12-23：品牌目录补入短词后，裸域段匹配撞常见人名 / 通用缩写；
    // 按「通用行业缩写」处理：仅裸域整标签豁免，品牌词 + 词缀 / 子域形态仍照常命中。
    "tim",
    "tgp"
  ]);
  var _BRAND_LABEL_SET = new Set(
    (DATA.BRAND_KEYWORDS || []).map((b) => b.toLowerCase()).filter((b) => /^[a-z0-9-]{4,}$/.test(b) && !_isGenericBrandWord(b))
  );
  var _CN_FAMILY_SUFFIX = /* @__PURE__ */ new Set([
    "cn",
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "ac.cn",
    "co.cn",
    "com.hk",
    "com.tw",
    "com.mo"
  ]);
  function _isCnFamilySuffix(suffix) {
    return !!suffix && _CN_FAMILY_SUFFIX.has(String(suffix).toLowerCase());
  }
  var _brandCnSuffixes = /* @__PURE__ */ new Map();
  for (const _od of OFFICIAL_EXACT_LIST) {
    const _oreg = getRegistrableDomain(_od);
    const _olb = _oreg.split(".");
    if (_olb.length < 2) continue;
    const _osuf = _olb.slice(1).join(".");
    if (!_isCnFamilySuffix(_osuf)) continue;
    const _osld = _olb[0];
    if (!_osld || _osld.length < 4) continue;
    if (!_brandCnSuffixes.has(_osld)) _brandCnSuffixes.set(_osld, /* @__PURE__ */ new Set());
    _brandCnSuffixes.get(_osld).add(_osuf);
  }
  var _ABUSED_SUFFIX = /* @__PURE__ */ new Set(["tk", "ml", "ga", "cf", "gq", "cc", "pw", "ws", "su", "cm", "top", "xyz", "buzz", "cyou", "icu", "rest", "sbs", "cfd"]);
  var _CHEAP_TLD = new Set((DATA.SUSPICIOUS_TLDS || []).map((t) => String(t).toLowerCase()));
  function _isReputableSuffix(suffix) {
    if (!suffix) return false;
    if (_ABUSED_SUFFIX.has(suffix)) return false;
    if (suffix === "com" || suffix === "net" || suffix === "org") return true;
    const last = suffix.split(".").pop();
    if (_ABUSED_SUFFIX.has(last)) return false;
    if (_CHEAP_TLD.has(last)) return false;
    if (/^[a-z]{2}$/.test(last) || /^com\.[a-z]{2}$/.test(suffix)) return true;
    return /^[a-z]{3,}$/.test(last);
  }
  function _brandSelfVerdict(hostname) {
    const reg = getRegistrableDomain(hostname);
    const labels = reg.split(".");
    if (labels.length < 2) return null;
    const sld = labels[0];
    const suffix = labels.slice(1).join(".");
    if (!sld || !suffix) return null;
    const known = _BRAND_LABEL_SET.has(sld) || _SPOOF_KW_SET.has(sld) && sld.length >= 4;
    if (!known) return null;
    if (_SOLE_DOMAIN_BRANDS.has(sld)) return null;
    if (!_isReputableSuffix(suffix)) return null;
    let needIcp = false;
    if (_isCnFamilySuffix(suffix)) {
      const listed = _brandCnSuffixes.get(sld);
      needIcp = !(listed && listed.has(suffix));
    }
    return { sld, suffix, needIcp };
  }
  function isBrandSelfSite(hostname) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!h) return false;
    return _memoHost(caches.brandSelf, h, function(x) {
      if (isOfficialDomain(x)) return true;
      const v = _brandSelfVerdict(x);
      return !!(v && !v.needIcp);
    });
  }
  function _isBrandSelfSiteData(data) {
    if (!data) return false;
    if (_hostedUcOf(data)) return false;
    const h = String(data.hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!h) return false;
    if (isOfficialDomain(h)) return true;
    const v = _brandSelfVerdict(h);
    if (!v) return false;
    return !v.needIcp || _icpCorroborated(data);
  }
  function _hostedUcOf(data) {
    if (!data) return false;
    if (typeof data._hostedUc === "boolean") return data._hostedUc;
    const url = data.url || (typeof location !== "undefined" && location ? location.href : "");
    return isHostedUserContent(data.hostname, url);
  }
  function _isOfficialPageHost(data) {
    if (!data) return false;
    if (!isOfficialDomain(data.hostname)) return false;
    return !_hostedUcOf(data);
  }
  function _isUnrendered(data) {
    if (data._unrenderedCache !== void 0) return data._unrenderedCache;
    const m = data.metrics || {};
    const elem = m.domElementCount || 0;
    const textLen = m.textLength || 0;
    let unrendered = false;
    if (elem < 150 && textLen < 400) {
      const html = data._lowerHtml || (data.html || "").toLowerCase();
      const hasMountPoint = /<div[^>]+id=["'](?:app|root|__next|__nuxt|main)["']/.test(html);
      const hasModuleScript = /<script[^>]+type=["']module["']/.test(html);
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
  function _isContentRichSite(data) {
    const m = data.metrics || {};
    const links = (data.links || []).length;
    return (m.textLength || 0) >= 2500 && (m.domElementCount || 0) >= 400 && links >= 40;
  }
  function _resCount(m) {
    if (!m) return 0;
    return typeof m.resourceCount === "number" ? m.resourceCount : m.externalResourceCount || 0;
  }
  var _SPOOF_STOP = /* @__PURE__ */ new Set([
    "pages",
    "www",
    "dev",
    "app",
    "web",
    "mail",
    "api",
    "cdn",
    "img",
    "blog",
    "shop",
    "static",
    "mobile",
    "ns",
    "smtp",
    "pop",
    "ftp",
    "admin",
    "test",
    "stage",
    "m",
    "s",
    "s3",
    "vpn",
    "w"
  ]);
  var _officialBrandTokens = [];
  for (const d of OFFICIAL_EXACT_LIST) {
    const _labels = String(d).toLowerCase().split(".");
    if (_labels.length < 2) continue;
    const _brand = _labels[_labels.length - 2];
    if (_brand && _brand.length >= 4 && !_SPOOF_STOP.has(_brand) && !_isGenericBrandWord(_brand)) {
      _officialBrandTokens.push(_brand);
    }
  }
  var SPOOF_KEYWORDS = [...new Set(
    (DATA.BRAND_KEYWORDS || []).map((k) => k.toLowerCase()).concat(_officialBrandTokens)
  )].filter((k) => !_isGenericBrandWord(k)).sort((a, b) => b.length - a.length);
  var _MANUAL_BRAND_SET = new Set((DATA.BRAND_KEYWORDS || []).map((k) => k.toLowerCase()));
  var _DERIVED_ONLY_SET = new Set(_officialBrandTokens.filter((t) => !_MANUAL_BRAND_SET.has(t)));
  var _SPOOF_KW_SET = new Set(SPOOF_KEYWORDS);
  function isBrandClaimHost(hostname) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!h || h.indexOf(".") === -1) return false;
    const reg = getRegistrableDomain(h) || h;
    const stem = reg.split(".")[0];
    if (!stem) return false;
    for (const kw of _MANUAL_BRAND_SET) {
      if (!kw) continue;
      if (stem === kw) return true;
      if (kw.length >= 4 && stem.indexOf(kw) !== -1) return true;
    }
    return false;
  }
  var _QUAL_RULES = (() => {
    const src = DATA.BRAND_QUALIFIER_RULES && typeof DATA.BRAND_QUALIFIER_RULES === "object" ? DATA.BRAND_QUALIFIER_RULES : {};
    const out = { roots: /* @__PURE__ */ new Map(), tails: /* @__PURE__ */ new Map() };
    for (const k of Object.keys(src)) {
      const v = src[k] || {};
      const quals = (Array.isArray(v.quals) ? v.quals : []).map((q) => String(q).toLowerCase()).filter(Boolean).sort((a, b) => b.length - a.length);
      if (!k || !quals.length) continue;
      (v.bare === "none" ? out.roots : out.tails).set(String(k).toLowerCase(), quals);
    }
    return out;
  })();
  var _BRAND_ROOTS = _QUAL_RULES.roots;
  var _BRAND_TAILS = _QUAL_RULES.tails;
  var _SOLE_DOMAIN_BRANDS = new Set(
    (Array.isArray(DATA.BRAND_SOLE_DOMAINS) ? DATA.BRAND_SOLE_DOMAINS : []).map((x) => String(x).toLowerCase()).filter(Boolean)
  );
  var SPOOF_KEYWORDS_LONG = (DATA.BRAND_KEYWORDS || []).map((k) => k.toLowerCase()).filter((k) => k.length >= 5 && !_isGenericBrandWord(k) && !_BRAND_ROOTS.has(k));
  var _GENERIC_OFFICIAL_DOMAINS = [];
  for (const d of OFFICIAL_EXACT_LIST) {
    const _labels = String(d).toLowerCase().split(".");
    if (_labels.length < 2) continue;
    const _sld = _labels[_labels.length - 2];
    if (_sld && _isGenericBrandWord(_sld)) _GENERIC_OFFICIAL_DOMAINS.push(String(d).toLowerCase());
  }
  var _SPOOF_AFFIX = /* @__PURE__ */ new Set([
    "cn",
    "com",
    "net",
    "org",
    "app",
    "official",
    "login",
    "download",
    "update",
    "vip",
    "online",
    "secure",
    "security",
    "service",
    "mail",
    "web",
    "cloud",
    "pay",
    "bank",
    "club",
    "top",
    "shop",
    "site",
    "pro",
    "plus",
    "group",
    "china",
    "hd",
    "tv",
    "live",
    "x",
    "2024",
    "2025",
    "2026",
    "365",
    "official"
  ]);
  for (const _ca of DATA.SPOOF_AFFIX_CJK || []) _SPOOF_AFFIX.add(String(_ca).toLowerCase());
  var _CJK_HOST_RE = /[\u3400-\u9fff]/;
  function _stripSpoofAffix(rem) {
    let changed = true;
    const affixes = [..._SPOOF_AFFIX].sort((a, b) => b.length - a.length);
    while (changed) {
      changed = false;
      for (const a of affixes) {
        if (rem.length >= a.length && rem.startsWith(a)) {
          rem = rem.slice(a.length);
          changed = true;
        } else if (rem.length >= a.length && rem.endsWith(a)) {
          rem = rem.slice(0, rem.length - a.length);
          changed = true;
        }
      }
    }
    return rem.replace(/^[.\-_]+/, "").replace(/[.\-_]+$/, "");
  }
  function _qualJoinedOK(rem, quals) {
    let s = String(rem || "").toLowerCase().replace(/[-_]/g, "");
    s = s.replace(/[0-9]+/g, "");
    if (!s) return false;
    let guard = 0;
    while (s && guard++ < 8) {
      let hit = "";
      for (let i = 0; i < quals.length; i++) {
        if (s.indexOf(quals[i]) === 0) {
          hit = quals[i];
          break;
        }
      }
      if (!hit) return false;
      s = s.slice(hit.length);
    }
    return s === "";
  }
  function _rootQualifiedOK(text, kw) {
    const quals = _BRAND_ROOTS.get(kw) || _BRAND_TAILS.get(kw);
    if (!quals || !text || !kw) return false;
    const labels = String(text).toLowerCase().split(".");
    for (let i = 0; i < labels.length; i++) {
      const lb = labels[i];
      let at = lb.indexOf(kw);
      while (at !== -1) {
        const left = at === 0 ? "" : lb.charAt(at - 1);
        if (at === 0 || left === "-" || left === "_") {
          const rem = lb.slice(0, at) + lb.slice(at + kw.length);
          if (_qualJoinedOK(rem, quals)) return true;
        }
        at = lb.indexOf(kw, at + 1);
      }
    }
    return false;
  }
  function _kwSubstrOK(label, kw) {
    if (_BRAND_ROOTS.has(kw)) return _rootQualifiedOK(label, kw);
    return _substrSpoofOK(label, kw) || _rootQualifiedOK(label, kw);
  }
  function _substrSpoofOK(label, kw) {
    if (!label || !kw) return false;
    const idx = label.indexOf(kw);
    if (idx === -1) return false;
    let rem = label.slice(0, idx) + label.slice(idx + kw.length);
    rem = rem.replace(/^[0-9]+/, "").replace(/[0-9]+$/, "");
    rem = _stripSpoofAffix(rem);
    return rem.length === 0;
  }
  var _levRow = [];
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
        const cost = a.charCodeAt(j - 1) === bi ? 0 : 1;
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
  function _lcp(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[i] === b[i]) i++;
    return i;
  }
  function _lcs(a, b) {
    let i = 0;
    while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
    return i;
  }
  var _TYPO_EN_STOPWORDS = /* @__PURE__ */ new Set([
    // ★ 2026-11-24（本轮补 6 词）：全量 9424 个常用英文词复扫时新抓到的一批变体碰撞，
    //   全部是「变体分支」而非 typo/basic —— 因为 analyze 的 rr.spoof 只带 basic 结论，
    //   旧的词表自检用 rr.spoof 取样，把这 6 条整批漏掉了（测试已改为看 reasons）。
    //   accent↔antecc（重排）、discovered↔discord（插 vee）、officers↔office（插 rs）、
    //   operating / operation↔openai（插 rtg / rto）、tenant↔tencent（编辑距离 2）。
    //   它们既是误报分，也是「访问正确的页面」误跳的源头（discovered.com → discord.com）。
    "accent",
    "discovered",
    "officers",
    "operating",
    "operation",
    "tenant",
    "amanda",
    "berry",
    "bitter",
    "black",
    "burton",
    "class",
    "data",
    "decent",
    "decode",
    "discard",
    "double",
    "doubt",
    "down",
    "dreams",
    "emerge",
    "encode",
    "erp",
    "exceed",
    "except",
    "excess",
    "ferry",
    "grave",
    "illustrated",
    "illustration",
    "index",
    "intend",
    "intent",
    "inter",
    "jerry",
    "kerry",
    "kingdom",
    "lack",
    "mall",
    "marathon",
    "matrix",
    "merge",
    "merry",
    "micro",
    "north",
    "officer",
    "offices",
    "opened",
    "opens",
    "percent",
    "perry",
    "premier",
    "racial",
    "recent",
    "release",
    "rwanda",
    "seasonal",
    "seasons",
    "skill",
    "small",
    "sought",
    "team",
    "terry",
    "tongue",
    "uganda",
    "vast",
    "vincent",
    "webchat",
    "winston",
    // ★ 2026-12-23：品牌目录扩充后英文词表扫描新撞出的 8 个常见词（rising↔using/missing、
    //   suning↔running/dining/mining、dingding↔finding/binding、blender↔gender），
    //   以及 CMS 夹具里被 zwsoft 误判为 typo 的 mysoft —— 均只收实测撞上的词。
    "using",
    "running",
    "finding",
    "missing",
    "binding",
    "dining",
    "gender",
    "mining",
    "mysoft",
    "turning",
    "burning",
    "raising",
    "losing",
    "pissing",
    "founder",
    "arising",
    "sender",
    "tender",
    "signing",
    "steady",
    "kissing",
    "tuning",
    "zoning",
    "lender",
    "posing",
    "steal",
    "longest",
    "surprising",
    // ★ 2026-12-24：品牌目录再补词后英文词表扫描新撞出的常见词
    //   music↔musify、tools/pools↔utools、quick/quickly↔quickq、rabbit↔tabbit
    "music",
    "tools",
    "pools",
    "quick",
    "quickly",
    "rabbit"
  ]);
  var HOMOGLYPH_MAP = [
    [/0/g, "o"],
    [/1/g, "l"],
    [/rn/g, "m"],
    [/vv/g, "w"]
  ];
  function normalizeHomoglyph(s) {
    let out = s.toLowerCase();
    for (const [re, to] of HOMOGLYPH_MAP) out = out.replace(re, to);
    return out;
  }
  var DIGIT_HOMOGLYPH = {
    "0": "o",
    "1": "li",
    "2": "z",
    "3": "e",
    "4": "a",
    "5": "s",
    "6": "g",
    "7": "t",
    "8": "b",
    "9": "g"
  };
  function _digitLetterHits(label, kw) {
    if (label.length !== kw.length) return 0;
    let hits = 0;
    for (let i = 0; i < label.length; i++) {
      const a = label[i], b = kw[i];
      if (a === b) continue;
      const reads = DIGIT_HOMOGLYPH[a];
      if (!reads || reads.indexOf(b) === -1) return 0;
      if (++hits > 2) return 0;
    }
    return hits;
  }
  function _spoofExempt(normalized) {
    if (isExceptionHost(normalized)) return "exception";
    if (_suffixHit(OFFICIAL_SET, normalized) || _wildListHit(OFFICIAL_WILD, normalized)) return "official";
    if (isTrustedPlatform(normalized)) return "ugc";
    if (_brandTldHit(normalized)) return "brandtld";
    return "";
  }
  var _PUNY_BASE = 36;
  var _PUNY_TMIN = 1;
  var _PUNY_TMAX = 26;
  var _PUNY_SKEW = 38;
  var _PUNY_DAMP = 700;
  var _PUNY_INITIAL_BIAS = 72;
  var _PUNY_INITIAL_N = 128;
  var _PUNY_MAXINT = 2147483647;
  function _punyAdapt(delta, numPoints, firstTime) {
    delta = firstTime ? Math.floor(delta / _PUNY_DAMP) : delta >> 1;
    delta += Math.floor(delta / numPoints);
    let k = 0;
    while (delta > (_PUNY_BASE - _PUNY_TMIN) * _PUNY_TMAX >> 1) {
      delta = Math.floor(delta / (_PUNY_BASE - _PUNY_TMIN));
      k += _PUNY_BASE;
    }
    return k + Math.floor((_PUNY_BASE - _PUNY_TMIN + 1) * delta / (delta + _PUNY_SKEW));
  }
  function _punyDigitToBasic(cp) {
    if (cp - 48 < 10) return cp - 22;
    if (cp - 65 < 26) return cp - 65;
    if (cp - 97 < 26) return cp - 97;
    return _PUNY_BASE;
  }
  function _punyFromCodePoint(cp) {
    if (typeof String.fromCodePoint === "function") return String.fromCodePoint(cp);
    if (cp <= 65535) return String.fromCharCode(cp);
    cp -= 65536;
    return String.fromCharCode(55296 + (cp >> 10), 56320 + (cp & 1023));
  }
  function _punyDecodeLabel(input) {
    if (!input || typeof input !== "string" || input.length > 256) return null;
    const output = [];
    let n = _PUNY_INITIAL_N, i = 0, bias = _PUNY_INITIAL_BIAS;
    const lastDelim = input.lastIndexOf("-");
    let pos = 0;
    if (lastDelim > 0) {
      for (let j = 0; j < lastDelim; j++) {
        if (input.charCodeAt(j) >= 128) return null;
        output.push(input.charAt(j));
      }
      pos = lastDelim + 1;
    }
    while (pos < input.length) {
      const oldi = i;
      let w = 1;
      for (let k = _PUNY_BASE; ; k += _PUNY_BASE) {
        if (pos >= input.length) return null;
        const digit = _punyDigitToBasic(input.charCodeAt(pos++));
        if (digit >= _PUNY_BASE) return null;
        if (digit > Math.floor((_PUNY_MAXINT - i) / w)) return null;
        i += digit * w;
        const t = k <= bias ? _PUNY_TMIN : k >= bias + _PUNY_TMAX ? _PUNY_TMAX : k - bias;
        if (digit < t) break;
        if (w > Math.floor(_PUNY_MAXINT / (_PUNY_BASE - t))) return null;
        w *= _PUNY_BASE - t;
      }
      const outLen = output.length + 1;
      bias = _punyAdapt(i - oldi, outLen, oldi === 0);
      if (Math.floor(i / outLen) > _PUNY_MAXINT - n) return null;
      n += Math.floor(i / outLen);
      i = i % outLen;
      if (n < 0 || n > 1114111) return null;
      output.splice(i, 0, _punyFromCodePoint(n));
      i++;
    }
    return output.join("");
  }
  function _punyDecodeHost(host) {
    if (!host || typeof host !== "string" || host.indexOf("xn--") === -1) return host;
    const labels = host.split(".");
    let changed = false;
    for (let i = 0; i < labels.length; i++) {
      const lab = labels[i];
      if (lab.length > 4 && lab.slice(0, 4).toLowerCase() === "xn--") {
        const dec = _punyDecodeLabel(lab.slice(4));
        if (dec && /[^\x00-\x7f]/.test(dec)) {
          labels[i] = dec;
          changed = true;
        }
      }
    }
    return changed ? labels.join(".") : host;
  }
  function detectSpoof(hostname, opts) {
    const _ctxKnown = !!(opts && typeof opts.verifiedIcp === "boolean");
    const _verifiedIcp = !!(opts && opts.verifiedIcp);
    const normalized = (hostname || "").toLowerCase().replace(WWW_RE, "");
    if (_spoofExempt(normalized)) return null;
    const _selfV = _brandSelfVerdict(normalized);
    if (_selfV) {
      if (!_selfV.needIcp || _verifiedIcp) return null;
      if (!_ctxKnown) return null;
      return {
        brand: _selfV.sld,
        matchType: "branddomain",
        detail: M("SPOOF_ECT_SPOOF_14", { p0: _selfV.sld, p1: _selfV.suffix })
      };
    }
    let _matchHost = normalized;
    if (normalized.indexOf("xn--") !== -1) {
      const _decHost = _punyDecodeHost(normalized);
      if (_decHost && _decHost !== normalized && /[^\x00-\x7f]/.test(_decHost)) _matchHost = _decHost;
    }
    const h = normalizeHomoglyph(_matchHost);
    const _suffixLabels = new Set(getPublicSuffix(h).split(".").filter(Boolean));
    const _rawLabels = _matchHost.split(".").filter((l) => !_suffixLabels.has(l));
    const _foldLabels = h.split(".").filter((l) => !_suffixLabels.has(l));
    const _labelSets = _rawLabels.join("\n") === _foldLabels.join("\n") ? [_rawLabels] : [_rawLabels, _foldLabels];
    for (const gd of _GENERIC_OFFICIAL_DOMAINS) {
      const idx = normalized.indexOf(gd + ".");
      if (idx === -1) continue;
      if (idx > 0 && normalized[idx - 1] !== ".") continue;
      const rest = normalized.slice(idx + gd.length + 1);
      if (rest.split(".").filter(Boolean).length < 2) continue;
      if (normalized.endsWith(gd)) continue;
      const _gparts = gd.split(".");
      return {
        brand: _gparts[_gparts.length - 2],
        matchType: "embed",
        detail: M("SPOOF_ECT_SPOOF_13", { p0: gd })
      };
    }
    const _stem = (function() {
      const reg = getRegistrableDomain(_matchHost);
      return reg ? reg.split(".")[0] : "";
    })();
    for (const labels of _labelSets) {
      const hit = _scanBrandLabels(labels, h, _stem);
      if (hit) return hit;
    }
    return null;
  }
  function _scanBrandLabels(labels, h, stem) {
    const labelSegs = labels.map((l) => l.split(/[-_]/));
    const segCount = /* @__PURE__ */ new Map();
    for (const segs of labelSegs) {
      for (const seg of segs) segCount.set(seg, (segCount.get(seg) || 0) + 1);
    }
    const labelsJoined = labels.join("\n");
    for (const kw of SPOOF_KEYWORDS) {
      const cnt = segCount.get(kw) || 0;
      if (cnt > 0) {
        const _bareAbbr = labels.length === 1 && labels[0] === kw && _GENERIC_ABBR.has(kw);
        const _shortSkip = kw.length <= 3 && labels.indexOf(kw) === -1;
        if (!_shortSkip && !_bareAbbr && !_BRAND_ROOTS.has(kw)) {
          return { brand: kw, matchType: "seg", detail: M("SPOOF_SPOOF_EXACT", { p0: kw }) };
        }
      }
      if (kw.length >= 4 && !_DERIVED_ONLY_SET.has(kw) && labelsJoined.includes(kw)) {
        for (const label of labels) {
          if (stem && label !== stem) continue;
          if (label.includes(kw) && _kwSubstrOK(label, kw)) {
            const _hit = { brand: kw, matchType: "substr", detail: M("SPOOF_ECT_SPOOF_12", { p0: label, p1: kw }) };
            if (_CJK_HOST_RE.test(label)) _hit.cjkFiller = 1;
            return _hit;
          }
        }
      }
      if (_CJK_HOST_RE.test(labelsJoined) && kw.length >= 2 && !_BRAND_ROOTS.has(kw) && labelsJoined.includes(kw)) {
        for (const label of labels) {
          if (label === kw || !_CJK_HOST_RE.test(label)) continue;
          if (stem && label !== stem) continue;
          if (label.indexOf(kw) === -1) continue;
          if (!_kwSubstrOK(label, kw)) continue;
          return { brand: kw, matchType: "substr", cjkFiller: 1, detail: M("SPOOF_ECT_SPOOF_12", { p0: label, p1: kw }) };
        }
      }
      if (cnt >= 3 && !_BRAND_ROOTS.has(kw))
        return { brand: kw, matchType: "stack", detail: M("SPOOF_ECT_SPOOF_11", { p0: kw, p1: cnt }) };
    }
    for (const kw of SPOOF_KEYWORDS_LONG) {
      for (const label of labels) {
        if (stem && label !== stem) continue;
        const diff = Math.abs(label.length - kw.length);
        if (diff > 2) continue;
        const lcp = _lcp(label, kw), lcs = _lcs(label, kw);
        if (Math.max(lcp, lcs) < 4) continue;
        const d = _levenshtein(label, kw);
        if (d < 1 || d > 2) continue;
        if (d === 2 && diff > 1) continue;
        if (_TYPO_EN_STOPWORDS.has(label)) continue;
        return { brand: kw, matchType: "typo", detail: M("SPOOF_ECT_SPOOF_10", { p0: label, p1: kw, p2: d }) };
      }
    }
    if (/\d/.test(labelsJoined)) {
      const _lens = new Set(labels.map((l) => l.length));
      for (const kw of SPOOF_KEYWORDS) {
        if (kw.length < 5 || _BRAND_ROOTS.has(kw) || !_lens.has(kw.length)) continue;
        for (const label of labels) {
          if (label.length !== kw.length) continue;
          if (stem && label !== stem) continue;
          const hits = _digitLetterHits(label, kw);
          if (!hits) continue;
          if (_TYPO_EN_STOPWORDS.has(label)) continue;
          return {
            brand: kw,
            matchType: "digit",
            detail: M("SPOOF_ECT_SPOOF_09", { p0: label, p1: kw, p2: hits })
          };
        }
      }
    }
    if (h.indexOf("-") !== -1 || h.indexOf("_") !== -1) {
      const dhLabels = labels.map((l) => l.replace(/[-_]/g, ""));
      const dhJoined = dhLabels.join("\n");
      for (const kw of SPOOF_KEYWORDS) {
        if (_DERIVED_ONLY_SET.has(kw)) continue;
        if (kw.length <= 3 && dhLabels.indexOf(kw) === -1) continue;
        if (!dhJoined.includes(kw)) continue;
        for (const label of dhLabels)
          if (label.includes(kw) && _kwSubstrOK(label, kw))
            return { brand: kw, matchType: "dehyphen", detail: M("SPOOF_ECT_SPOOF_08", { p0: label, p1: kw }) };
      }
    }
    return null;
  }
  var BRAND_VARIANT_MIN_KW = 6;
  var _VARIANT_SKIP_KW = /* @__PURE__ */ new Set(["office", "android"]);
  var _VARIANT_EXTRA_AFFIX = new Set([
    "s",
    "es",
    "er",
    "ers",
    "ing",
    "ings",
    "ed",
    "ly",
    "ies",
    "al",
    "ic",
    "ical",
    "est",
    "ish",
    "ness",
    "tion",
    "sion",
    "ment",
    "able",
    "ible",
    "ive",
    "ous",
    "ful",
    "less",
    "ist",
    "ism",
    "ance",
    "ence",
    "ity",
    "age",
    "dom",
    "hood",
    "ship",
    "ward",
    "wise",
    "ise",
    "ize",
    "ation"
  ].map((x) => x.split("").sort().join("")));
  function _sortedChars(s) {
    return s.split("").sort().join("");
  }
  function _extraLetters(cand, kw) {
    const need = /* @__PURE__ */ new Map();
    for (const ch of kw) need.set(ch, (need.get(ch) || 0) + 1);
    let extra = "";
    for (const ch of cand) {
      const n = need.get(ch) || 0;
      if (n > 0) need.set(ch, n - 1);
      else extra += ch;
    }
    for (const v of need.values()) if (v > 0) return null;
    return extra;
  }
  function _multisetJaccard(a, b) {
    const ma = /* @__PURE__ */ new Map(), mb = /* @__PURE__ */ new Map();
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
  function _spoofPrep(hostname) {
    const normalized = (hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!normalized) return null;
    const h = normalizeHomoglyph(normalized);
    const suffixLabels = new Set(getPublicSuffix(h).split(".").filter(Boolean));
    const hLabels = h.split(".");
    const oLabels = normalized.split(".");
    const cands = [];
    const contain = [];
    const winCtx = /* @__PURE__ */ new Map();
    const seenC = /* @__PURE__ */ new Set();
    for (let i = 0; i < hLabels.length; i++) {
      const l = hLabels[i];
      if (!l || suffixLabels.has(l)) continue;
      const squash = l.replace(/[-_]/g, "");
      const toks = l.split(/[-_]+/).filter(Boolean);
      cands.push(squash);
      for (let k = 0; k < toks.length; k++) {
        if (toks[k].length >= 5) cands.push(toks[k]);
        let acc = "";
        for (let n = 0; n < 3 && k + n < toks.length; n++) {
          acc += toks[k + n];
          if (acc.length >= 5) cands.push(acc);
          if (n >= 1 && acc.length >= 5 && !winCtx.has(acc)) {
            winCtx.set(acc, { pre: toks.slice(0, k), suf: toks.slice(k + n + 1) });
          }
        }
      }
      const boundary = l.replace(/^[-_\d]+/, "").replace(/[-_\d]+$/, "");
      if (boundary && boundary !== l) cands.push(boundary);
      cands.push(l);
      if (squash.length >= 5 && squash.length <= 40 && !seenC.has(squash)) {
        seenC.add(squash);
        contain.push({ text: squash, display: String(oLabels[i] || "").replace(/[-_]/g, "") || squash });
      }
    }
    return { normalized, h, suffixLabels, cands, contain, winCtx };
  }
  var _VARIANT_WEAK_CTX = /* @__PURE__ */ new Set([
    "my",
    "the",
    "get",
    "go",
    "free",
    "best",
    "top",
    "api",
    "cdn",
    "dl",
    "app",
    "web",
    "www",
    "new",
    "pro",
    "download",
    "down",
    "soft",
    "tool",
    "tools",
    "online",
    "site",
    "home",
    "hub",
    "all",
    "open",
    "use",
    "try",
    "hey",
    "its",
    "cn",
    "com",
    "net",
    "org",
    "vip",
    "club",
    "shop",
    "china",
    "official",
    "login",
    "secure",
    "service",
    "mail",
    "cloud",
    "pay",
    "bank",
    "plus",
    "group",
    "hd",
    "tv",
    "live",
    "game",
    "news",
    // 2026-11-24 补：粉丝站 / 民间团队站最常见的三个词（deep-seek-team、deepseekfan 这类）
    "team",
    "fan",
    "fans"
  ]);
  function _variantContain(text, kw) {
    const extra = text.length - kw.length;
    if (extra < 4 || extra > 12) return null;
    let from = 0;
    for (; ; ) {
      const idx = text.indexOf(kw, from);
      if (idx === -1) return null;
      const pre = text.slice(0, idx).replace(/[0-9_-]/g, "");
      const suf = text.slice(idx + kw.length).replace(/[0-9_-]/g, "");
      const preOK = !pre || !_VARIANT_WEAK_CTX.has(pre) && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(pre));
      const sufOK = !suf || !_VARIANT_WEAK_CTX.has(suf) && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(suf));
      if (preOK && sufOK && pre.length + suf.length >= 4) return { pre, suf };
      from = idx + 1;
    }
  }
  function detectBrandVariant(hostname) {
    const prep = _spoofPrep(hostname);
    if (!prep) return null;
    const normalized = prep.normalized;
    if (_spoofExempt(normalized)) return null;
    if (_brandSelfVerdict(normalized)) return null;
    const uniq = [...new Set(prep.cands)].filter((c) => c.length >= 5 && c.length <= 40);
    if (!uniq.length) return null;
    for (const cand of uniq) {
      if (_TYPO_EN_STOPWORDS.has(cand)) continue;
      for (const kw of SPOOF_KEYWORDS_LONG) {
        if (kw.length < BRAND_VARIANT_MIN_KW) continue;
        if (cand === kw) {
          const ctx = prep.winCtx.get(cand);
          const outside = ctx ? [...ctx.pre, ...ctx.suf].filter(Boolean) : [];
          const onlyFiller = outside.length > 0 && outside.every((t) => _VARIANT_WEAK_CTX.has(t));
          if (onlyFiller) {
            return {
              brand: kw,
              matchType: "variant-token-weak",
              weight: 30,
              detail: M("SPOOF_ECT_BRAND_VARIANT_07", { p0: kw, p1: outside.join("/") })
            };
          }
          return {
            brand: kw,
            matchType: "variant-token",
            weight: 45,
            detail: M("SPOOF_ECT_BRAND_VARIANT_06", { p0: kw })
          };
        }
        const diff = Math.abs(cand.length - kw.length);
        if (diff > 3) continue;
        const lcp = _lcp(cand, kw);
        const lcs = _lcs(cand, kw);
        if (diff === 0 && _sortedChars(cand) === _sortedChars(kw)) {
          return {
            brand: kw,
            matchType: "variant-anagram",
            detail: M("SPOOF_ECT_BRAND_VARIANT_05", { p0: cand, p1: kw })
          };
        }
        if (diff >= 2 && cand.length > kw.length && cand.charCodeAt(0) === kw.charCodeAt(0) && lcp >= 3) {
          const extra = _extraLetters(cand, kw);
          if (extra && !_VARIANT_EXTRA_AFFIX.has(_sortedChars(extra)) && !_VARIANT_SKIP_KW.has(kw)) {
            if (_VARIANT_WEAK_CTX.has(extra)) {
              return {
                brand: kw,
                matchType: "variant-insert-weak",
                weight: 30,
                detail: M("SPOOF_ECT_BRAND_VARIANT_04", { p0: cand, p1: kw, p2: extra })
              };
            }
            return {
              brand: kw,
              matchType: "variant-insert",
              detail: M("SPOOF_ECT_BRAND_VARIANT_03", { p0: cand, p1: kw, p2: extra })
            };
          }
        }
        if (diff <= 2 && lcp >= 3 && lcs >= 2 && _multisetJaccard(cand, kw) >= 0.6) {
          const d = _levenshtein(cand, kw);
          if (d >= 1 && d <= 2) {
            return {
              brand: kw,
              matchType: "variant-typo",
              detail: M("SPOOF_ECT_BRAND_VARIANT_02", { p0: cand, p1: kw, p2: d, p3: lcp, p4: lcs })
            };
          }
        }
      }
    }
    for (const item of prep.contain) {
      if (_TYPO_EN_STOPWORDS.has(item.text) || _TYPO_EN_STOPWORDS.has(item.display)) continue;
      for (const kw of SPOOF_KEYWORDS_LONG) {
        if (kw.length < BRAND_VARIANT_MIN_KW) continue;
        if (_VARIANT_SKIP_KW.has(kw)) continue;
        if (item.text === kw) continue;
        const c = _variantContain(item.text, kw);
        if (!c) continue;
        const d = item.display !== item.text ? _variantContain(item.display, kw) : null;
        const pre = d ? d.pre : c.pre, suf = d ? d.suf : c.suf;
        return {
          brand: kw,
          matchType: "variant-embed",
          weight: 30,
          detail: M("SPOOF_VARIANT_EMBED", {
            p0: item.display,
            p1: kw,
            p2: pre || M("LBL_NONE"),
            p3: suf || M("LBL_NONE")
          })
        };
      }
    }
    return null;
  }
  function _langTag() {
    return isEnglish(currentLang()) ? "|en_US" : "|zh_CN";
  }
  var _brandVariantCache = /* @__PURE__ */ new Map();
  function detectBrandVariantCached(hostname) {
    const h = (hostname || "").toLowerCase();
    const k = h + _langTag();
    const got = _lruGet(_brandVariantCache, k);
    if (got !== _CACHE_MISS) return got;
    const r = detectBrandVariant(h);
    _lruPut(_brandVariantCache, k, r, 512);
    return r;
  }
  function detectSpoofCached(hostname, verifiedIcp) {
    const k = (hostname || "") + (verifiedIcp ? "|1" : "|0") + _langTag();
    const got = _lruGet(caches.spoofHost, k);
    if (got !== _CACHE_MISS) return got;
    const r = detectSpoof(hostname, { verifiedIcp: !!verifiedIcp });
    _lruPut(caches.spoofHost, k, r, 512);
    return r;
  }
  function _hasVerifiedIcp(data) {
    const a = data && data.icpAuth;
    return !!(a && a.queried && a.hasIcp);
  }
  var ICP_EXEMPT_SET = new Set((DATA.ICP_EXEMPT_DOMAINS || []).map((d) => String(d).toLowerCase()));
  var _icpExemptCache = /* @__PURE__ */ new Map();
  function isIcpExemptHost(hostname) {
    return _memoHost(_icpExemptCache, hostname, (h) => _suffixHit(ICP_EXEMPT_SET, h));
  }
  var ICP_PROV_RE = new RegExp(ICP_PREFIX_RE_SRC);
  var ICP_CHAR_CLASS = "[" + ICP_PROVINCE_CHARS + "]";
  var _ICP_PREFIX_STRIP_RE = new RegExp("^" + ICP_CHAR_CLASS);
  var _ICP_EXTRACT_RE = new RegExp("(?:" + ICP_CHAR_CLASS + ICP_EXTRACT_TAIL_RE_SRC + ")", "i");
  var _ICP_PLACEHOLDER_HTML_RE = new RegExp(ICP_CHAR_CLASS + ICP_PLACEHOLDER_TAIL_RE_SRC, "i");
  var ICP_PLACEHOLDER_SET = new Set(
    (DATA.ICP_PLACEHOLDER_NUMBERS || []).map((s) => _icpPlaceholderCore(s))
  );
  function _icpPlaceholderCore(num) {
    return String(num || "").replace(/\s+/g, "").toUpperCase().replace(_ICP_PREFIX_STRIP_RE, "");
  }
  function _isPlaceholderIcpNumber(num) {
    const n = _icpPlaceholderCore(num);
    return !!n && ICP_PLACEHOLDER_SET.has(n);
  }
  function _icpNumberUsable(icp) {
    return !!(icp && icp.hasIcpNumber && !_isPlaceholderIcpNumber(icp.icpNumber));
  }
  function _icpCorroborated(data) {
    if (!data) return false;
    if (_hasVerifiedIcp(data)) return true;
    const a = data.icpAuth || {};
    if (a.queried) return false;
    let icp = data.icp;
    if (!icp) {
      icp = data.icp = extractIcp(data.html || "");
    }
    return !!(_icpNumberUsable(icp) || icp.hasGovIcp || icp.hasBeianLink);
  }
  var FULLY_TRUSTED_SUFFIXES = ["gov.cn", "edu.cn", "ac.cn", "gov.hk", "gov.tw"];
  function _fullyTrustedSuffix(hostname) {
    let h = String(hostname || "").toLowerCase().replace(WWW_RE, "").replace(/\.+$/, "");
    if (!h) return "";
    for (let i = 0; i < FULLY_TRUSTED_SUFFIXES.length; i++) {
      const suf = FULLY_TRUSTED_SUFFIXES[i];
      if (h === suf || h.length > suf.length && h.slice(-(suf.length + 1)) === "." + suf) return suf;
    }
    return "";
  }
  function _icpTrustedSite(data) {
    if (!data) return false;
    const auth = data.icpAuth || {};
    if (auth.queried) return !!auth.hasIcp;
    const h = String(data.hostname || "").toLowerCase();
    if (!h.endsWith(".cn")) return false;
    const icp = data.icp || {};
    let hasNum = !!(_icpNumberUsable(icp) || icp.hasGovIcp);
    if (!data.icp) {
      const html = String(data.html || "");
      const _ex = extractIcp(html);
      hasNum = _icpNumberUsable(_ex) || _ex.hasGovIcp || /ICP\/IP地址\/域名信息备案管理系统/.test(html) || /www\.beian\.gov\.cn|公网安备|公安局备案|联网备案/i.test(html);
    }
    if (!hasNum) return false;
    let hasLink = !!icp.hasBeianLink;
    if (!hasLink) hasLink = /beian\.miit\.gov\.cn|beian\.gov\.cn|tsm\.miit\.gov\.cn/i.test(String(data.html || ""));
    return hasLink;
  }
  function _officialExitConfirmed(data) {
    if (!data) return false;
    const h = String(data.hostname || "").toLowerCase();
    if (!/\.cn$/.test(h)) return true;
    const auth = data.icpAuth || {};
    if (auth.queried) return !!auth.hasIcp;
    const icp = data.icp || {};
    if (_icpNumberUsable(icp) || icp.hasGovIcp || icp.hasBeianLink) return true;
    const html = String(data.html || "");
    const _ex = extractIcp(html);
    if (_icpNumberUsable(_ex) || _ex.hasGovIcp) return true;
    return /beian\.miit\.gov\.cn|beian\.gov\.cn|tsm\.miit\.gov\.cn/i.test(html) || /www\.beian\.gov\.cn|公网安备|公安局备案|联网备案/i.test(html);
  }
  function _titleClaimsAnyBrand(title) {
    const t = String(title || "").trim().toLowerCase();
    if (!t) return false;
    return blobHasBrand(t);
  }
  var TRUSTED_EXTERNAL_SET = new Set((DATA.TRUSTED_EXTERNAL_DOMAINS || []).map((d) => String(d).toLowerCase()));
  function _hasTrustedExternalRef(data) {
    const links = data && data.links || [];
    const pageHost = String(data && data.hostname || "").toLowerCase().replace(WWW_RE, "");
    for (const l of links) {
      const href = l && l.href || "";
      if (!href || SKIP_HREF_RE.test(href)) continue;
      let host = "";
      try {
        host = _linkHost(l, pageHost);
      } catch (e) {
        continue;
      }
      if (!host || host === pageHost) continue;
      if (_suffixHit(TRUSTED_EXTERNAL_SET, host)) return true;
    }
    const m = data && data.metrics || {};
    if (m.generator) return true;
    return /<meta\b[^>]*\bname\s*=\s*["']?generator["']?[^>]*>/i.test(String(data && data.html || ""));
  }
  function getSpoof(data) {
    if (data._spoofCache === void 0) {
      if (_hasVerifiedIcp(data)) data._spoofCache = null;
      else data._spoofCache = detectSpoofCached(data.hostname, _icpCorroborated(data));
    }
    return data._spoofCache;
  }
  function extractIcp(html) {
    const h = html || "";
    const hasIcpNumber = _ICP_EXTRACT_RE.test(h) || /ICP\/IP地址\/域名信息备案管理系统/.test(h) || /beian\.miit\.gov\.cn/i.test(h);
    const hasGovIcp = /www\.beian\.gov\.cn|公网安备|公安局备案|联网备案/i.test(h);
    let icpNumber = null;
    const m = h.match(_ICP_EXTRACT_RE);
    if (m) icpNumber = m[0];
    return { hasIcpNumber, hasGovIcp, icpNumber };
  }
  function mk(hit, weight, label, detail) {
    return { hit: !!hit, weight: hit ? weight : 0, label, detail: hit ? detail : "" };
  }
  function _spoofHitIsStrong(sig) {
    if (!sig) return false;
    if (sig.sub) return false;
    if (sig.cjkFiller) return true;
    const mt = sig.matchType || "";
    const kw = String(sig.brand || "").toLowerCase();
    if (mt === "substr") return false;
    if (mt === "seg" || mt === "dehyphen") return kw.length >= 4;
    return true;
  }
  function _pageTitleClaimsBrand(data, brand) {
    if (!brand) return false;
    const title = String(data && data.title || "").toLowerCase();
    if (!title) return false;
    if (title.indexOf(String(brand).toLowerCase()) !== -1) return true;
    try {
      const e = _correctTables().map.get(brand);
      if (e && e.product && title.indexOf(String(e.product).toLowerCase()) !== -1) return true;
    } catch (err) {
    }
    return false;
  }
  function _spoofTierWeight(data, sig) {
    if (_spoofHitIsStrong(sig)) return 45;
    return _pageTitleClaimsBrand(data, sig.brand) ? 10 : 5;
  }
  function getBrandSignal(data) {
    const s = getSpoof(data);
    if (s) return { tier: "basic", weight: _spoofTierWeight(data, s), strong: _spoofHitIsStrong(s), brand: s.brand, matchType: s.matchType, detail: s.detail };
    if (_hasVerifiedIcp(data)) return null;
    const v = detectBrandVariantCached(data.hostname);
    if (!v) return null;
    const w = v.weight || 45;
    return {
      tier: w >= 45 ? "variant" : "embed",
      weight: w,
      brand: v.brand,
      matchType: v.matchType,
      detail: v.detail
    };
  }
  var _SERP_CLAIM_OFFICIAL_RE = new RegExp(SERP_BADGE_CLAIM_OFFICIAL_RE_SRC, "i");
  var _SERP_CLAIM_SKIP_RE = new RegExp(SERP_BADGE_CLAIM_SKIP_RE_SRC, "i");
  function serpHostSpoof(hostname) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "");
    if (!h || h.indexOf(".") === -1) return null;
    let sig = null;
    try {
      sig = getBrandSignal({ hostname: h, title: "", icp: {}, html: "", links: [] });
    } catch (e) {
      return null;
    }
    if (!sig || !sig.brand) return null;
    const strong = !!sig.strong || typeof sig.weight === "number" && sig.weight >= 45;
    if (!strong) return null;
    return { brand: String(sig.brand), matchType: String(sig.matchType || ""), weight: typeof sig.weight === "number" ? sig.weight : 0 };
  }
  function _serpTermInTitle(titleLower, termLower) {
    if (!titleLower || !termLower) return false;
    const ascii = /^[\x21-\x7e]+$/.test(termLower);
    if (!ascii) return titleLower.indexOf(termLower) !== -1;
    const isWord = function(c) {
      if (!c) return false;
      const code = c.charCodeAt(0);
      return code >= 97 && code <= 122 || code >= 48 && code <= 57;
    };
    let from = 0;
    while (true) {
      const i = titleLower.indexOf(termLower, from);
      if (i === -1) return false;
      const b = i > 0 ? titleLower.charAt(i - 1) : "";
      const a = titleLower.charAt(i + termLower.length);
      if (!isWord(b) && !isWord(a)) return true;
      from = i + 1;
    }
  }
  function _hostCoveredByEntry(host, e) {
    if (!e) return false;
    const sites = Array.isArray(e.sites) && e.sites.length ? e.sites : _oneSite(e.domain);
    for (let i = 0; i < sites.length; i++) {
      const sh = String(sites[i] && sites[i].host || "").toLowerCase();
      if (!sh) continue;
      if (host === sh || host.endsWith("." + sh)) return true;
    }
    return false;
  }
  var HOSTED_IMPERSONATION_WEIGHT = 20;
  var HOSTED_CLAIM_OFFICIAL_RE = /官方网站|官网|官方平台|官方网址|官方入口|唯一官网|唯一官方|官方正版|官方下载|官方客户端|官方版|官方指定|授权下载|正版下载|official\s+(?:website|site|page)/i;
  function _hostedClaimMismatch(data) {
    if (!_hostedUcOf(data)) return null;
    const h = String(data && data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const t = String(data && data.title || "").trim().toLowerCase();
    if (!h || !t || !HOSTED_CLAIM_OFFICIAL_RE.test(t)) return null;
    const tables = _correctTables();
    let best = null;
    for (let i = 0; i < tables.brands.length; i++) {
      const rawKey = tables.brands[i];
      const key = String(rawKey || "").toLowerCase();
      if (!key) continue;
      const e = tables.map.get(rawKey);
      if (!e || !e.domain && !(e.sites && e.sites.length)) continue;
      let hit = "";
      if (_serpTermInTitle(t, key)) hit = key;
      if (!hit) {
        const prod = String(e.product || "").toLowerCase();
        if (prod.length >= 2 && _serpTermInTitle(t, prod)) hit = prod;
      }
      if (!hit) continue;
      if (!best || hit.length > best.len) {
        best = { brand: key, len: hit.length, entry: e, display: String(e.product || rawKey || key) };
      }
    }
    if (!best) return null;
    if (_hostCoveredByEntry(h, best.entry)) return null;
    const officialDomain = String(best.entry.domain || best.entry.sites && best.entry.sites[0] && best.entry.sites[0].host || "");
    return { brand: best.brand, display: best.display, officialDomain };
  }
  function serpClaimMismatch(hostname, title) {
    const h = String(hostname || "").toLowerCase().replace(WWW_RE, "");
    const t = String(title || "").trim().toLowerCase();
    if (!h || h.indexOf(".") === -1 || !t) return null;
    if (!_SERP_CLAIM_OFFICIAL_RE.test(t) || _SERP_CLAIM_SKIP_RE.test(t)) return null;
    if (isTrustedPlatform(h) || isOfficialDomain(h) && !isHostedUserContentHost(h)) return null;
    const tables = _correctTables();
    let best = null;
    for (let i = 0; i < tables.brands.length; i++) {
      const rawKey = tables.brands[i];
      const key = String(rawKey || "").toLowerCase();
      if (!key) continue;
      const e2 = tables.map.get(rawKey);
      if (!e2 || !e2.domain && !(e2.sites && e2.sites.length)) continue;
      let hit = "";
      if (_serpTermInTitle(t, key)) hit = key;
      if (!hit) {
        const prod = String(e2.product || "").toLowerCase();
        if (prod.length >= 2 && _serpTermInTitle(t, prod)) hit = prod;
      }
      if (!hit) continue;
      if (!best || hit.length > best.len) best = { brand: key, len: hit.length, entry: e2 };
    }
    if (!best) return null;
    if (_hostCoveredByEntry(h, best.entry)) return null;
    const e = best.entry;
    const sites = Array.isArray(e.sites) && e.sites.length ? e.sites : _oneSite(e.domain);
    const officialHost = String(e.domain || sites[0] && sites[0].host || "");
    return { brand: best.brand, officialDomain: officialHost, product: String(e.product || "") };
  }
  function serpClaimedBrand(title, hostname) {
    const t = String(title || "").trim().toLowerCase();
    if (!t || t.length < 2) return "";
    const pageHost = String(hostname || "").toLowerCase().replace(/:\d+$/, "").replace(WWW_RE, "");
    const tables = _correctTables();
    function hostCoverScore(entry) {
      if (!pageHost || !entry) return 0;
      let best = 0;
      const dom = String(entry.domain || "").toLowerCase().replace(/:\d+$/, "").replace(WWW_RE, "");
      if (dom) {
        if (pageHost === dom) best = 2e3 + dom.length;
        else if (pageHost.endsWith("." + dom)) best = 1e3 + dom.length;
      }
      const sites = Array.isArray(entry.sites) && entry.sites.length ? entry.sites : _oneSite(entry.domain);
      for (let i = 0; i < sites.length; i++) {
        const sh = String(sites[i] && sites[i].host || "").toLowerCase().replace(/:\d+$/, "").replace(WWW_RE, "");
        if (!sh || sh === dom) continue;
        if (pageHost === sh) {
          if (best < 500 + sh.length) best = 500 + sh.length;
        } else if (pageHost.endsWith("." + sh)) {
          if (best < 100 + sh.length) best = 100 + sh.length;
        }
      }
      return best;
    }
    let bestLen = 0;
    let bestName = "";
    function consider(term, display) {
      const k = String(term || "").toLowerCase();
      if (k.length < 2 || k.length <= bestLen) return;
      if (!_serpTermInTitle(t, k)) return;
      bestLen = k.length;
      bestName = String(display || term || "");
    }
    for (let i = 0; i < tables.brands.length; i++) {
      const key = tables.brands[i];
      const e = tables.map.get(key);
      const k = String(key || "").toLowerCase();
      const product = e && e.product ? String(e.product) : "";
      consider(k, product || key);
      if (product) {
        const pk = product.toLowerCase();
        if (pk !== k) consider(pk, product);
      }
    }
    const kws = DATA.BRAND_KEYWORDS || [];
    for (let i = 0; i < kws.length; i++) {
      const kw = String(kws[i] || "");
      if (kw.length < 2 || /^[\x21-\x7e]+$/.test(kw)) continue;
      const k = kw.toLowerCase();
      if (k.length <= bestLen) continue;
      if (!_serpTermInTitle(t, k)) continue;
      let display = kw;
      let mapped = "";
      let mappedHost = 0;
      let mappedDepth = 99;
      let mappedLen = 99;
      for (let j = 0; j < tables.brands.length; j++) {
        const e2 = tables.map.get(tables.brands[j]);
        const p = e2 && e2.product ? String(e2.product) : "";
        if (!p || p.toLowerCase().indexOf(k) !== 0) continue;
        const dom = String(e2 && e2.domain || "");
        const depth = dom ? dom.split(".").length : 99;
        const hostScore = hostCoverScore(e2);
        if (!mapped || hostScore > mappedHost || hostScore === mappedHost && (depth < mappedDepth || depth === mappedDepth && p.length < mappedLen)) {
          mapped = p;
          mappedHost = hostScore;
          mappedDepth = depth;
          mappedLen = p.length;
        }
      }
      if (mapped) display = mapped;
      bestLen = k.length;
      bestName = display;
    }
    return bestName;
  }
  function detSpoof(data) {
    const h = (data.hostname || "").toLowerCase().replace(/^www\./, "");
    const isSelfCloud = h && (DATA.CLOUD_DISK_HOSTS || []).some((c) => h.indexOf(c) !== -1);
    if (isSelfCloud) return mk(false, 0, M("LBL_SPOOF"), "");
    if (_hostedUcOf(data)) {
      const hm = _hostedClaimMismatch(data);
      if (!hm) return mk(false, 0, M("LBL_SPOOF"), "");
      const hr = mk(
        true,
        HOSTED_IMPERSONATION_WEIGHT,
        M("LBL_HOSTED_IMPERSONATION"),
        M("SPOOF_HOSTED_CLAIM_01", { p0: hm.display, p1: h })
      );
      hr.soft = true;
      return hr;
    }
    const sig = getBrandSignal(data);
    if (!sig) return mk(false, 0, M("LBL_SPOOF"), "");
    const r = mk(true, sig.weight, sig.tier === "basic" ? M("LBL_SPOOF") : M("LBL_SPOOF_VARIANT"), sig.detail);
    if (sig.tier !== "basic") r.soft = true;
    return r;
  }
  function detIcpMissing(data) {
    const icp = data.icp || {};
    if (_hasVerifiedIcp(data)) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    if (_isBrandSelfSiteData(data)) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    if (isIcpExemptHost(data.hostname)) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    const isCn = (data.hostname || "").toLowerCase().endsWith(".cn");
    if (!isCn) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    if (_icpNumberUsable(icp)) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    if (icp.hasGovIcp) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    if (icp.hasBeianLink) return mk(false, 0, M("LBL_ICP_MISSING"), "");
    return mk(true, 18, M("LBL_ICP_MISSING"), M("ICP_ICP_MISSING_07"));
  }
  function detIcpStolen(data) {
    const auth = data.icpAuth || {};
    const icp = data.icp || {};
    if (!auth.queried) return mk(false, 0, M("LBL_ICP_STOLEN"), "");
    if (auth.hasIcp) return mk(false, 0, M("LBL_ICP_STOLEN"), "");
    if (!icp.hasIcpNumber && !icp.hasBeianLink) return mk(false, 0, M("LBL_ICP_STOLEN"), "");
    const shown = icp.icpNumber || M("ICP_ICP_STOLEN_06");
    return mk(
      true,
      55,
      M("LBL_ICP_STOLEN"),
      M("ICP_ICP_STOLEN_05", { p0: shown })
    );
  }
  function detLowQuality(data) {
    const m = data.metrics || {};
    if (!data.metrics || !m.textLength && !m.domElementCount) return mk(false, 0, M("LBL_LOW_QUALITY"), "");
    if (!hasDownloadLink(data) && !_hasRedirectOrIframe(data) && !getSpoof(data)) return mk(false, 0, M("LBL_LOW_QUALITY"), "");
    if (_isUnrendered(data)) return mk(false, 0, M("LBL_LOW_QUALITY"), "");
    let w = 0;
    const bits = [];
    const elem = m.domElementCount || 0;
    const ext = _resCount(m);
    const framework = m.framework;
    if (elem < 150 && ext < 4) {
      w += 18;
      bits.push(M("DOM_LOW_QUALITY_37", { p0: elem }));
    }
    if (!framework && elem < 120) {
      w += 8;
      bits.push(M("DOM_LOW_QUALITY_36"));
    }
    if (m.emojiDensity > 6 && (m.textLength || 0) < 900) {
      w += 15;
      bits.push(M("DOM_LOW_QUALITY_35", { p0: m.emojiDensity }));
    }
    if ((m.textLength || 0) < 220 && (data.links || []).some((l) => classifyLinkCached(l) !== "other")) {
      w += 15;
      bits.push(M("DOM_LOW_QUALITY_34"));
    }
    if (ext < 3 && (data.links || []).some((l) => {
      const c = classifyLinkCached(l);
      return c === "exec" || c === "download";
    })) {
      w += 20;
      bits.push(M("DOM_LOW_QUALITY_33"));
    }
    if (w > 18) w = 18;
    return w > 0 ? mk(true, w, M("LBL_LOW_QUALITY"), joinM(bits, "DOM_LOW_QUALITY_32")) : mk(false, 0, M("LBL_LOW_QUALITY"), "");
  }
  function detCodeEngineering(data) {
    const m = data.metrics || {};
    if (!data.metrics || !m.textLength && !m.domElementCount) return mk(false, 0, M("LBL_CODE_ENGINEERING"), "");
    if (!hasDownloadLink(data) && !_hasRedirectOrIframe(data) && !getSpoof(data)) return mk(false, 0, M("LBL_CODE_ENGINEERING"), "");
    if (_isUnrendered(data)) return mk(false, 0, M("LBL_CODE_ENGINEERING"), "");
    const scripts = data.scripts || [];
    const html = data.html || "";
    let w = 0;
    const bits = [];
    const elem = m.domElementCount || 0;
    const ext = _resCount(m);
    const scriptCnt = m.scriptCount || 0;
    const inlineCnt = m.inlineScriptCount || 0;
    const externalCnt = m.externalScriptCount || 0;
    const iframeCnt = m.iframeCount || 0;
    if (elem < 120 && !m.framework) {
      w += 18;
      bits.push(M("DOM_CODE_ENGINEERING_31", { p0: elem }));
    }
    if (elem < 100 && scriptCnt < 5) {
      w += 14;
      bits.push(M("DOM_CODE_ENGINEERING_30"));
    }
    if (ext <= 2 && scriptCnt > 0 && elem < 200) {
      w += 12;
      bits.push(M("DOM_CODE_ENGINEERING_29", { p0: ext }));
    }
    if (inlineCnt > 0 && externalCnt === 0 && scriptCnt >= 2) {
      w += 10;
      bits.push(M("DOM_CODE_ENGINEERING_28"));
    }
    let totalScriptLen = 0, maxScriptLen = 0;
    for (const s of scripts) {
      totalScriptLen += s.length;
      maxScriptLen = Math.max(maxScriptLen, s.length);
    }
    if (scripts.length > 0 && maxScriptLen > 2e4 && externalCnt === 0 && scripts.length <= 3) {
      w += 10;
      bits.push(M("DOM_CODE_ENGINEERING_27"));
    }
    if (data._obfuscationHit) {
      w += 12;
      bits.push(M("DOM_CODE_ENGINEERING_26"));
    }
    if (iframeCnt > 0 && elem < 300) {
      w += 8;
      bits.push(M("DOM_CODE_ENGINEERING_25", { p0: iframeCnt }));
    }
    if (w > 28) w = 28;
    return w > 0 ? mk(true, w, M("LBL_CODE_ENGINEERING"), joinM(bits, "DOM_CODE_ENGINEERING_24")) : mk(false, 0, M("LBL_CODE_ENGINEERING"), "");
  }
  function _extPkgAbuse(data) {
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const pageReg = getRegistrableDomain(pageHost);
    const pageBrand = getSiteBrandLabel(pageHost);
    const title = (data.title || "").toLowerCase();
    if (!title || !blobHasBrand(_cleanBrandBlob(title))) return null;
    if (_isOfficialPageHost(data)) return null;
    if (_isBrandSelfSiteData(data)) return null;
    if (isTrustedDownloadHost(pageHost)) return null;
    const NAV_RE = /(?:帮助|文档|关于|客服|支持|教程|指南|说明书|常见问题|下载说明|help|docs?|documentation|about|support|contact|guide|manual|tutorial|faq)/i;
    const FILE_RE = /\.(?:exe|msi|msix|msp|zip|rar|7z|apk|dmg|pkg|scr|bat|cmd|vbs|lnk)(?:[?#]|$)/i;
    const byHref = {};
    const links = data.links || [];
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      const href = l && l.href || "";
      if (!href || SKIP_HREF_RE.test(href)) continue;
      const label = String(l && l.text || "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40);
      if (!label || !NAV_RE.test(label)) continue;
      let host = "";
      try {
        host = _linkHost(l, pageHost);
      } catch (e) {
        continue;
      }
      if (!host || host === pageHost) continue;
      if (pageReg && getRegistrableDomain(host) === pageReg || pageBrand && getSiteBrandLabel(host) === pageBrand) continue;
      const c = classifyLinkCached(l);
      if (!(c === "exec" || c === "archive" || FILE_RE.test(href))) continue;
      if (!byHref[href]) byHref[href] = { n: 0, labels: {}, host };
      byHref[href].n++;
      byHref[href].labels[label] = 1;
    }
    for (const k in byHref) {
      const rec = byHref[k];
      const labels = Object.keys(rec.labels).length;
      if (rec.n >= 5 && labels >= 3) return { n: rec.n, labels, host: rec.host };
    }
    return null;
  }
  function detLinkAnalysis(data) {
    const links = data.links || [];
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const pageReg = getRegistrableDomain(pageHost);
    const pageBrand = getSiteBrandLabel(pageHost);
    const uniq = /* @__PURE__ */ new Map();
    for (const l of links) {
      const href = l && l.href || "";
      if (!href || SKIP_HREF_RE.test(href)) continue;
      if (!uniq.has(href)) uniq.set(href, l);
    }
    let fileCnt = 0;
    let wordingCnt = 0;
    const domains = /* @__PURE__ */ new Set();
    let riskyDlCnt = 0;
    for (const [href, l] of uniq) {
      let host = "";
      try {
        host = _linkHost(l, pageHost);
      } catch (e) {
        host = "";
      }
      const sameOrg = !!host && (pageReg && getRegistrableDomain(host) === pageReg || pageBrand && getSiteBrandLabel(host) === pageBrand);
      if (host && host !== pageHost && !sameOrg) domains.add(getRegistrableDomain(host) || host);
      const c = classifyLinkCached(l);
      if (c === "exec" || c === "archive" || c === "cloud") {
        fileCnt++;
        const _trustedDl = host && isTrustedDownloadHost(host);
        if (c === "cloud" || host && host !== pageHost && !sameOrg && !_trustedDl || _isPayloadishName(href)) riskyDlCnt++;
      } else if (c === "download") {
        wordingCnt++;
      }
    }
    const total = uniq.size || 1;
    const dlCnt = fileCnt + wordingCnt;
    const dlRatio = dlCnt / total;
    data._dlRatio = dlRatio;
    data._uniqueLinkCount = uniq.size;
    let w = 0;
    const bits = [];
    const pct = Math.round(dlRatio * 100);
    const brandSelf = _isBrandSelfSiteData(data);
    if (brandSelf && dlRatio < 0.5) return mk(false, 0, M("LBL_LINK_ANALYSIS"), "");
    if (dlCnt >= 2 && dlRatio >= 0.3 && riskyDlCnt >= 1) {
      w += 16;
      bits.push(M("DL_LINK_ANALYSIS_26", { p0: dlCnt, p1: pct }));
    }
    if (domains.size >= 6 && dlRatio >= 0.25) {
      w += 8;
      bits.push(M("DL_LINK_ANALYSIS_25", { p0: domains.size }));
    }
    const _epa = _extPkgAbuse(data);
    if (_epa) {
      w += 8;
      bits.push(M("DL_EXT_PKG_ABUSE_01", { p0: _epa.labels, p1: _epa.n, p2: _epa.host }));
    }
    if (w > 24) w = 24;
    if (brandSelf && w > 8) w = 8;
    return w > 0 ? mk(true, w, M("LBL_LINK_ANALYSIS"), joinM(bits, "DL_LINK_ANALYSIS_24")) : mk(false, 0, M("LBL_LINK_ANALYSIS"), "");
  }
  function detCrossDomainDownload(data) {
    const links = data.links || [];
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const pageReg = getRegistrableDomain(pageHost);
    const pageBrand = getSiteBrandLabel(pageHost);
    const uniq = /* @__PURE__ */ new Set();
    const crossHosts = /* @__PURE__ */ new Set();
    const trustedHosts = /* @__PURE__ */ new Set();
    for (const l of links) {
      const href = l.href || "";
      if (!href || SKIP_HREF_RE.test(href) || uniq.has(href)) continue;
      uniq.add(href);
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive" && c !== "download") continue;
      let host = "";
      try {
        host = _linkHost(l, pageHost);
      } catch (e) {
        continue;
      }
      if (!host || host === pageHost) continue;
      const sameOrg = getRegistrableDomain(host) === pageReg || getSiteBrandLabel(host) === pageBrand && pageBrand;
      if (sameOrg) continue;
      if (isTrustedDownloadHost(host) && !_isPayloadishName(href)) {
        trustedHosts.add(getRegistrableDomain(host) || host);
        continue;
      }
      crossHosts.add(getRegistrableDomain(host) || host);
    }
    const cross = crossHosts.size;
    const trustedCross = trustedHosts.size;
    if (cross > 0 || trustedCross > 0) {
      const pts = Math.min(cross * 10 + trustedCross * 3, 20);
      const detail = trustedCross > 0 ? joinM([
        M("DL_CROSS_DOMAIN_DOWNLOAD_23", { p0: cross + trustedCross }),
        M("DL_CROSS_DOMAIN_DOWNWEIGHT_27", { p0: trustedCross })
      ], "DL_LINK_ANALYSIS_24") : M("DL_CROSS_DOMAIN_DOWNLOAD_23", { p0: cross });
      return mk(true, pts, M("LBL_CROSS_DOMAIN_DOWNLOAD"), detail);
    }
    return mk(false, 0, M("LBL_CROSS_DOMAIN_DOWNLOAD"), "");
  }
  function detBlacklistedPayload(data) {
    const list = data.dlBlacklist;
    if (!list || !list.length) return mk(false, 0, M("LBL_BLACKLISTED_PAYLOAD"), "");
    const set = new Set(list.map(function(d) {
      return String(d).toLowerCase();
    }));
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const hit = /* @__PURE__ */ new Set();
    for (const l of data.links || []) {
      const href = l && l.href || "";
      if (!href || SKIP_HREF_RE.test(href)) continue;
      let host = "";
      try {
        host = _linkHost(l, pageHost);
      } catch (e) {
        continue;
      }
      if (!host) continue;
      if (set.has(host)) {
        hit.add(host);
        continue;
      }
      const parts = host.split(".");
      for (let i = 1; i < parts.length - 1; i++) {
        const cand = parts.slice(i).join(".");
        if (set.has(cand)) {
          hit.add(cand);
          break;
        }
      }
    }
    if (!hit.size) return mk(false, 0, M("LBL_BLACKLISTED_PAYLOAD"), "");
    const names = joinM(Array.from(hit).slice(0, 3), "DL_BLACKLISTED_PAYLOAD_22");
    return mk(
      true,
      45,
      M("LBL_BLACKLISTED_PAYLOAD"),
      M("DL_BLACKLISTED_PAYLOAD_MAIN", { p0: names, p1: hit.size > 3 ? M("DL_ETC") : "" })
    );
  }
  function detDomainAge(data) {
    if (typeof data.domainAgeDays !== "number") return mk(false, 0, M("LBL_DOMAIN_AGE"), "");
    const days = data.domainAgeDays;
    if (days < 30) return mk(true, 60, M("LBL_NEW_DOMAIN"), M("CERT_DOMAIN_AGE_02", { p0: days }));
    if (days > 365) return mk(true, -20, M("LBL_AGE_DISCOUNT"), M("CERT_DOMAIN_AGE_01", { p0: days }));
    return mk(false, 0, M("LBL_DOMAIN_AGE"), "");
  }
  var _SYS_PROC_RE = /(?:^|[^a-z0-9])(?:svchost|rundll32|lsass|csrss|winlogon|dllhost|taskhost(?:w)?|conhost|spoolsv|services|smss|wininit|explorer|regsvr32|mshta|wscript|cscript)\.(?:exe|com|scr|pif)$/i;
  var _DOUBLE_EXT_RE = /\.(?:pdf|docx?|xlsx?|pptx?|txt|jpe?g|png|gif|zip|rar|7z|mp4|apk)\.(?:exe|scr|com|pif|bat|cmd|vbs|js|hta|lnk)$/i;
  var _RANDOM_NAME_RE = /(?:^|\/)(?:[0-9a-f]{8,40}|\d{8,20})\.(?:exe|msi|scr|com|pif|bat|cmd|vbs|hta|lnk)$/i;
  var _CN_LURE_NAME_RE = /(?:工资|薪资|奖金|补贴|通知|通告|文件|附件|对账|账单|发票|合同|报表|简历|名单|投诉|举报|判决|传票|催收|资料|照片|视频|安装包|驱动|补丁|激活|破解)[^/]{0,12}\.(?:exe|msi|scr|com|pif|bat|cmd|vbs|hta|lnk)$/i;
  function _payloadFileName(href) {
    const s = String(href || "").split("#")[0].split("?")[0];
    return (s.split("/").pop() || "").toLowerCase();
  }
  function _isPayloadishName(href) {
    const name = _payloadFileName(href);
    if (!name) return false;
    if (_SYS_PROC_RE.test(name)) return true;
    if (_DOUBLE_EXT_RE.test(name)) return true;
    if (_RANDOM_NAME_RE.test("/" + name)) return true;
    if (_CN_LURE_NAME_RE.test(decodeURIComponentSafe(name))) return true;
    const bad = DATA.KNOWN_BAD_FILENAMES || [];
    if (bad.some((b) => name === String(b).toLowerCase())) return true;
    const pats = DATA.SUSPICIOUS_DOWNLOAD_NAME_PATTERNS || [];
    if (pats.some((re) => {
      try {
        return re.test(name);
      } catch (e) {
        return false;
      }
    })) return true;
    return false;
  }
  function decodeURIComponentSafe(s) {
    try {
      return decodeURIComponent(s);
    } catch (e) {
      return s;
    }
  }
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
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    let execCount = 0, archCount = 0, trustedSkipped = 0;
    let trustedExec = 0, trustedArch = 0;
    let execNearKw = 0;
    let payloadish = [];
    const DL_KW = DATA.DOWNLOAD_KEYWORDS || [];
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive") continue;
      const isBadName = _isPayloadishName(l && l.href);
      const lh = _linkHost(l, pageHost);
      if ((isTrustedDownloadHost(lh) || isOfficialDomain(lh)) && !isBadName) {
        trustedSkipped++;
        if (isTrustedDownloadHost(lh)) {
          if (c === "exec") trustedExec++;
          else trustedArch++;
        }
        continue;
      }
      if (isBadName) payloadish.push(_payloadFileName(l && l.href));
      if (c === "exec") {
        execCount++;
        const near = ((l.href || "") + " " + (l.text || "")).toLowerCase();
        if (DL_KW.some((k) => near.includes(k.toLowerCase()))) execNearKw++;
      } else {
        archCount++;
      }
    }
    if (payloadish.length) {
      return mk(
        true,
        12,
        M("LBL_EXEC_DOWNLOAD"),
        M("DL_DIRECT_EXEC_21", { p0: payloadish.length })
      );
    }
    if (_isContentRichSite(data) && execCount <= 3 && archCount <= 5) {
      return mk(false, 0, M("LBL_EXEC_DOWNLOAD"), "");
    }
    if (execCount === 0 && archCount === 0 && (trustedExec > 0 || trustedArch >= 2)) {
      const r = trustedExec > 0 ? mk(true, 4, M("LBL_EXEC_DOWNLOAD"), M("DL_DIRECT_EXEC_TRUSTED_28", { p0: trustedExec })) : mk(true, 3, M("LBL_DIRECT_ARCHIVE"), M("DL_DIRECT_EXEC_TRUSTED_29", { p0: trustedArch }));
      r.soft = true;
      return r;
    }
    if (execCount > 0) {
      const strong = execNearKw > 0 || execCount > 2;
      if (!strong && execCount === 1) {
        if (_isShellPage(data)) {
          return mk(
            true,
            12,
            M("LBL_EXEC_DOWNLOAD"),
            M("DL_DIRECT_EXEC_20")
          );
        }
        return mk(false, 0, M("LBL_EXEC_DOWNLOAD"), "");
      }
      const d = catM([
        M("DL_DIRECT_EXEC_19", { p0: execCount }),
        execNearKw > 0 ? M("DL_DIRECT_EXEC_18") : "",
        trustedSkipped > 0 ? M("DL_DIRECT_EXEC_17", { p0: trustedSkipped }) : ""
      ]);
      return mk(true, 12, M("LBL_EXEC_DOWNLOAD"), d);
    }
    if (archCount >= 2) {
      return mk(true, 8, M("LBL_DIRECT_ARCHIVE"), M("DL_DIRECT_EXEC_16", { p0: archCount }));
    }
    return mk(false, 0, M("LBL_EXEC_DOWNLOAD"), "");
  }
  function _cloudUrlInScripts(data) {
    const s = ((data._joinedScripts || "") + "\n" + (data.html || "")).toLowerCase();
    for (const c of DATA.CLOUD_DISK_HOSTS || []) {
      if (c.indexOf(".") !== -1) {
        if (new RegExp(`(?:https?:\\/\\/|\\/\\/)[^\\s'"]*` + c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(s)) return true;
      } else {
        const tok = c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`(?:https?:\\/\\/|\\/\\/)[^\\s'"]*(?:^|\\.)` + tok + "[a-z0-9]*\\.").test(s)) return true;
      }
    }
    return false;
  }
  function _hasLureWording(data) {
    const t = data._titleHtmlLower || "";
    for (const kw of LURE_THEMES_LOWER) if (t.indexOf(kw) !== -1) return true;
    return false;
  }
  function detCloudDisk(data) {
    const selfHost = (data.hostname || "").toLowerCase().replace(/^www\./, "");
    const isSelfCloud = selfHost && (DATA.CLOUD_DISK_HOSTS || []).some((h) => selfHost.indexOf(h) !== -1);
    if (isSelfCloud) return mk(false, 0, M("LBL_CLOUD_DISK"), "");
    const links = data.links || [];
    let n = 0;
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c === "cloud") n++;
    }
    const _h = (data.hostname || "").toLowerCase();
    const _icp = data.icp || {};
    const _auth = data.icpAuth || {};
    const _noIcpCtx = _h.endsWith(".cn") && !_hasVerifiedIcp(data) && !_icp.hasIcpNumber && !_icp.hasGovIcp && !_icp.hasBeianLink || _auth.queried === true && _auth.hasIcp === false;
    const _newDomainCtx = typeof data.domainAgeDays === "number" && data.domainAgeDays < 30;
    const _cloudCtx = !!getSpoof(data) || _noIcpCtx || detPasswordArchive(data).hit || _hasLureWording(data) || _newDomainCtx;
    if (!_cloudCtx) return mk(false, 0, M("LBL_CLOUD_DISK"), "");
    if (n > 0) return mk(true, 30, M("LBL_CLOUD_DISK"), M("DL_CLOUD_DISK_15", { p0: n }));
    if (_cloudUrlInScripts(data)) return mk(true, 30, M("LBL_CLOUD_DISK"), M("DL_CLOUD_DISK_14"));
    return mk(false, 0, M("LBL_CLOUD_DISK"), "");
  }
  function detObfuscation(data) {
    const scripts = data.scripts || [];
    let hit = false, detail = "";
    for (const s of scripts) {
      for (const p of DATA.OBFUSCATION_PATTERNS || []) {
        if (p.test(s)) {
          hit = true;
          detail = M("DOM_OBFUSCATION_23");
          break;
        }
      }
      if (hit) break;
    }
    return mk(hit, 30, M("LBL_OBFUSCATED_JS"), detail);
  }
  function detVm(data) {
    const scripts = data.scripts || [];
    if (!scripts.length) return mk(false, 0, M("LBL_VM_DETECTION"), "");
    const lower = data._joinedScriptsLower || "";
    for (const p of DATA.KNOWN_BAD_SNIPPETS || []) {
      if (p.test(lower)) return mk(true, 40, M("LBL_VM_DETECTION"), M("DOM_VM_22"));
    }
    for (const p of DATA.VM_CODE_PATTERNS || DATA.VM_DETECTION_PATTERNS || []) {
      if (p.test(lower)) return mk(true, 40, M("LBL_VM_DETECTION"), M("DOM_VM_21"));
    }
    const termRe = DATA.VM_PROBE_TERMS;
    const ctxRe = DATA.VM_PROBE_CONTEXT;
    if (termRe && ctxRe) {
      termRe.lastIndex = 0;
      let m, hitTerm = "";
      while ((m = termRe.exec(lower)) !== null) {
        const win = lower.slice(Math.max(0, m.index - 160), m.index + 160);
        if (ctxRe.test(win)) {
          hitTerm = m[0];
          break;
        }
      }
      if (hitTerm) {
        return mk(
          true,
          40,
          M("LBL_VM_DETECTION"),
          M("DOM_VM_20", { p0: hitTerm })
        );
      }
    }
    return mk(false, 0, M("LBL_VM_DETECTION"), "");
  }
  function detSocial(data) {
    const text = data._titleHtmlLower;
    let strong = 0, weak = 0;
    for (const kw of SOCIAL_STRONG_LOWER) if (text.includes(kw)) strong++;
    for (const kw of SOCIAL_WEAK_LOWER) if (text.includes(kw)) weak++;
    data._socialStrong = strong > 0;
    const dlRatio = typeof data._dlRatio === "number" ? data._dlRatio : 0;
    const weakScore = dlRatio >= 0.25 ? weak * 2 : 0;
    const w = strong * 8 + weakScore;
    if (w > 0) return mk(true, Math.min(w, 24), M("LBL_SOCIAL"), catM([
      M("SCAM_SOCIAL_05", { p0: strong, p1: weak }),
      weakScore ? "" : M("SCAM_SOCIAL_04")
    ]));
    return mk(false, 0, M("LBL_SOCIAL"), "");
  }
  var JSONLD_SEARCH_SUFFIXES = ["bing.com", "google.com", "google.com.hk", "google.co.jp", "baidu.com", "sogou.com", "so.com", "sm.cn", "yandex.com", "yandex.ru", "duckduckgo.com", "search.yahoo.com", "yahoo.com", "naver.com"];
  function _jsonLdSignals(data) {
    const out = { publisherBrand: "", searchHost: "", ratingInflated: false };
    const arr = Array.isArray(data.jsonLd) ? data.jsonLd : [];
    if (!arr.length) return out;
    const pageBrand = getSiteBrandLabel((data.hostname || "").toLowerCase().replace(WWW_RE, ""));
    const body = data._lowerHtml || "";
    for (let i = 0; i < arr.length; i++) {
      const rec = arr[i];
      if (!rec || typeof rec !== "object") continue;
      const hosts = Array.isArray(rec.downloadHosts) ? rec.downloadHosts : [];
      for (let k = 0; k < hosts.length && !out.searchHost; k++) {
        const h = String(hosts[k] || "").toLowerCase();
        if (!h) continue;
        for (let si = 0; si < JSONLD_SEARCH_SUFFIXES.length; si++) {
          const suf = JSONLD_SEARCH_SUFFIXES[si];
          if (h === suf || h.slice(-(suf.length + 1)) === "." + suf) {
            out.searchHost = h;
            break;
          }
        }
      }
      if (!out.publisherBrand) {
        const names = [].concat(Array.isArray(rec.publishers) ? rec.publishers : []).concat(Array.isArray(rec.authors) ? rec.authors : []);
        for (let k = 0; k < names.length; k++) {
          const nm = String(names[k] || "").toLowerCase();
          if (!nm || !blobHasBrand(nm)) continue;
          const b = _matchedBrand(nm);
          if (b && b !== pageBrand) {
            out.publisherBrand = b;
            break;
          }
        }
      }
      if (!out.ratingInflated && Number(rec.ratingCount) >= 1e5) {
        out.ratingInflated = /(?:\d+(?:\.\d+)?\s*(?:亿|万)\s*(?:用户|人|下载|次)|\b\d+(?:\.\d+)?\s*(?:million|billion)\s*(?:users?|downloads?))/i.test(body);
      }
    }
    return out;
  }
  function detFakeOfficial(data) {
    if (_isOfficialPageHost(data)) return mk(false, 0, M("LBL_FAKE_OFFICIAL"), "");
    if (_isBrandSelfSiteData(data)) return mk(false, 0, M("LBL_FAKE_OFFICIAL"), "");
    const text = data._titleHtmlLower || "";
    let n = 0;
    for (const kw of FAKE_OFFICIAL_LOWER) if (text.includes(kw)) n++;
    const jl = _jsonLdSignals(data);
    const bits = [];
    if (n > 0) bits.push(M("SCAM_FAKE_OFFICIAL_03", { p0: n }));
    let extra = 0;
    if (jl.publisherBrand) {
      extra++;
      bits.push(M("SCAM_FAKE_OFFICIAL_JSONLD_01", { p0: jl.publisherBrand }));
    }
    if (jl.searchHost) {
      extra++;
      bits.push(M("SCAM_JSONLD_DL_SEARCH_02", { p0: jl.searchHost }));
    }
    if (jl.ratingInflated) {
      extra++;
      bits.push(M("SCAM_JSONLD_RATING_03"));
    }
    const total = n + extra;
    if (total > 0) return mk(
      true,
      Math.min(total * 4, 16),
      M("LBL_FAKE_OFFICIAL"),
      bits.length === 1 ? bits[0] : joinM(bits, "SEP_SEMI")
    );
    return mk(false, 0, M("LBL_FAKE_OFFICIAL"), "");
  }
  function _isExternalRedirectTarget(url, pageHost) {
    if (!url) return false;
    if (/^[#/?]/.test(url)) return false;
    if (!/^https?:\/\//i.test(url)) return false;
    let host = "";
    try {
      host = new URL(url).hostname.toLowerCase();
    } catch (e) {
      return false;
    }
    if (!host || host === (pageHost || "").toLowerCase()) return false;
    const pageBrand = getSiteBrandLabel(pageHost);
    if (getSiteBrandLabel(host) === pageBrand && pageBrand) return false;
    if (getRegistrableDomain(host) === getRegistrableDomain(pageHost)) return false;
    return true;
  }
  function detRedirect(data) {
    const html = data.html || "";
    let hit = false, detail = "";
    const metaM = html.match(/<meta[^>]+http\-equiv\s*=\s*['"]?refresh[^>]*?(?:url\s*=\s*['"]?([^'">\s]+)|content\s*=\s*['"][^'"]*?url\s*=\s*['"]?([^'">\s]+))/i);
    if (metaM && _isExternalRedirectTarget(metaM[1] || metaM[2], data.hostname)) {
      hit = true;
      detail = M("REDIR_REDIRECT_05");
    }
    if (!hit) {
      const navM = html.match(/location\.(?:href|replace|assign)\s*=\s*['"]([^'"]+)['"]|window\.open\s*\(\s*['"]([^'"]+)['"]/i) || html.match(/setTimeout\s*\(\s*function[\s\S]{0,60}?https?:\/\/([^'"\s)\]]+)/i);
      if (navM) {
        const url = navM[1] || navM[2] || navM[3] || "";
        if (_isExternalRedirectTarget(url, data.hostname)) {
          hit = true;
          detail = M("REDIR_REDIRECT_04");
        }
      }
    }
    if (!hit && (data.iframeSrcs || []).some((src) => {
      try {
        const h = new URL(src, "http://" + data.hostname).hostname.toLowerCase();
        const ph = (data.hostname || "").toLowerCase();
        if (h === ph) return false;
        const pb = getSiteBrandLabel(ph), hb = getSiteBrandLabel(h);
        if (hb === pb && pb) return false;
        if (getRegistrableDomain(h) === getRegistrableDomain(ph)) return false;
        return true;
      } catch (e) {
        return false;
      }
    })) {
      hit = true;
      detail = M("REDIR_REDIRECT_03");
    }
    return mk(hit, 12, M("LBL_REDIRECT"), detail);
  }
  function detNoahKit(data) {
    const scripts = data.scripts || [];
    const joined = data._joinedScripts;
    if (!joined) return mk(false, 0, M("LBL_NOAH_KIT"), "");
    if (!/NOAH_DL_REV|noah_relay_pool/i.test(joined)) return mk(false, 0, M("LBL_NOAH_KIT"), "");
    const markers = [
      /NOAH_DL_REV/i,
      /noah_relay_pool/i,
      /api\.php\?t=/i,
      /relays\.json/i,
      /DISCOVERY\s*=/i,
      /download_link/i,
      /startDownload/i,
      /POOL_KEY/i
    ];
    let hit = 0;
    for (const p of markers) if (p.test(joined)) hit++;
    if (hit >= 3 && /download_link/i.test(joined)) {
      return mk(
        true,
        50,
        M("LBL_NOAH_KIT"),
        M("INTEL_NOAH_KIT_05")
      );
    }
    return mk(false, 0, M("LBL_NOAH_KIT"), "");
  }
  function detRuntimeDownload(data) {
    const html = data.html || "";
    const scripts = data.scripts || [];
    const joined = data._joinedScripts;
    const probes = Array.isArray(data.apiProbes) ? data.apiProbes : [];
    const apiHit = probes.find(function(p) {
      return p && p.hasDlLink === true && /\/api\.php(?:[?#]|$)/i.test(String(p.url || ""));
    });
    if (apiHit) {
      const dlCtx = /(下载|立即下载|免费下载|安装包|安装|客户端|download)/i.test(html + " " + (joined || ""));
      if (dlCtx) {
        return mk(
          true,
          40,
          M("LBL_RUNTIME_DOWNLOAD"),
          M("REDIR_RUNTIME_DOWNLOAD_03", { p0: String(apiHit.url || "").slice(0, 120) })
        );
      }
    }
    if (!joined) return mk(false, 0, M("LBL_RUNTIME_DOWNLOAD"), "");
    const tempAnchorClick = /createElement\(\s*['"]a['"]\s*\)[\s\S]{0,600}?\.click\(\)/i.test(joined) || /appendChild\([^)]*\)[\s\S]{0,300}?\.click\(\)/i.test(joined);
    if (!tempAnchorClick) return mk(false, 0, M("LBL_RUNTIME_DOWNLOAD"), "");
    const runtimeLink = /(download_link|durl|file_url|down_url|downloadUrl|apk_url|exe_url|getDownloadUrl|fileLink|download_url)/i.test(joined) || /(relays\.json|api\.php|relayPool|getRelay|fetch\(['"][^'"]*relay)/i.test(joined);
    if (!runtimeLink) return mk(false, 0, M("LBL_RUNTIME_DOWNLOAD"), "");
    const hasDlEntry = /(下载|立即下载|免费下载|高速下载|官方下载|电脑版|btn-download|data-download|download)/i.test(html) || /(下载|立即下载|免费下载)/i.test(joined);
    if (!hasDlEntry) return mk(false, 0, M("LBL_RUNTIME_DOWNLOAD"), "");
    return mk(
      true,
      50,
      M("LBL_RUNTIME_DOWNLOAD"),
      M("REDIR_RUNTIME_DOWNLOAD_02")
    );
  }
  function detDownloadRedirector(data) {
    const html = data.html || "";
    const scripts = data.scripts || [];
    const scriptText = data._joinedScripts;
    const host = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const jsSelfRedirect = /(?:window\.)?location\.(?:replace|assign|href)\s*=\s*['"`](\/[^'"`]|https?:\/\/[^'"`]*\.)?/i.test(scriptText);
    const metaSelf = (data.metaRefreshUrls || []).some(function(m) {
      const u = m.url || "";
      if (/^(https?:)?\/\//i.test(u)) {
        try {
          return new URL(u).hostname.toLowerCase().replace(WWW_RE, "") === host;
        } catch (e) {
          return false;
        }
      }
      return u.indexOf("/") === 0;
    });
    if (!jsSelfRedirect && !metaSelf) return mk(false, 0, M("LBL_DOWNLOAD_REDIRECTOR"), "");
    const textLen = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().length;
    const tinyBody = data.metrics && (data.metrics.domElementCount || 0) < 50 || textLen < 250;
    const hasAnalytics = /sdk\.51\.la|51\.la|cnzz|tongji|matomo|gtag|gtm|analytics/i.test(html + scriptText);
    const dlParam = /[?&](?:la_)?download|dl=|file=|exe=|soft=|pc=|mac=|win=/i.test(scriptText + html);
    if (tinyBody && (hasAnalytics || dlParam)) {
      return mk(
        true,
        45,
        M("LBL_DOWNLOAD_REDIRECTOR"),
        M("REDIR_DOWNLOAD_REDIRECTOR_01")
      );
    }
    return mk(false, 0, M("LBL_DOWNLOAD_REDIRECTOR"), "");
  }
  function hasDownloadLink(data) {
    const links = data.links || [];
    return links.some((l) => {
      const c = classifyLinkCached(l);
      return c === "exec" || c === "archive" || c === "cloud" || c === "download";
    });
  }
  function _isSoftwareCatalog(data) {
    if (data._softCatalog !== void 0) return data._softCatalog;
    let items = 0;
    const brands = /* @__PURE__ */ new Set();
    const links = data.links || [];
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      const href = String(l && l.href || "");
      if (!href) continue;
      if (!/(?:\/(?:detail|details|soft|software|app|apps|down|xiazai|az)\/|[?&](?:id|softid|appid|soft_id)=\d)/i.test(href)) continue;
      items++;
      const blob = _cleanBrandBlob((l && l.text || "") + " " + href);
      if (blobHasBrand(blob)) {
        const b = _matchedBrand(blob);
        if (b) brands.add(b);
      }
      if (items >= 40) break;
    }
    data._softCatalog = items >= 8 && brands.size >= 2;
    return data._softCatalog;
  }
  function detBrandedExe(data) {
    if (_isSoftwareCatalog(data)) return mk(false, 0, M("LBL_BRANDED_EXE"), "");
    const links = data.links || [];
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    let trustedHit = null;
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive") continue;
      const lh = _linkHost(l, pageHost);
      const blob = _cleanBrandBlob(((l.href || "") + " " + (l.text || "")).toLowerCase());
      if (isTrustedDownloadHost(lh)) {
        if (!trustedHit && blobHasBrand(blob)) trustedHit = { l, b: _matchedBrand(blob), c };
        continue;
      }
      if (isOfficialDomain(lh)) continue;
      if (blobHasBrand(blob)) {
        const b = _matchedBrand(blob);
        return mk(
          true,
          20,
          M("LBL_BRANDED_EXE"),
          M("DL_BRANDED_EXE_MAIN", {
            p0: l.text || l.href,
            p1: b || M("LBL_KNOWN_SOFT"),
            p2: c === "exec" ? M("DL_KIND_EXEC") : M("DL_KIND_ARCHIVE")
          })
        );
      }
    }
    if (trustedHit) {
      const r = mk(
        true,
        4,
        M("LBL_BRANDED_EXE"),
        M("DL_BRANDED_EXE_MAIN", {
          p0: trustedHit.l.text || trustedHit.l.href,
          p1: trustedHit.b || M("LBL_KNOWN_SOFT"),
          p2: trustedHit.c === "exec" ? M("DL_KIND_EXEC") : M("DL_KIND_ARCHIVE")
        })
      );
      r.soft = true;
      return r;
    }
    return mk(false, 0, M("LBL_BRANDED_EXE"), "");
  }
  function detBrandedSoftSite(data) {
    if (_isSoftwareCatalog(data)) return mk(false, 0, M("LBL_BRANDED_SOFT_SITE"), "");
    if (!hasDownloadLink(data)) return mk(false, 0, M("LBL_BRANDED_SOFT_SITE"), "");
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const pageBrand = getSiteBrandLabel(pageHost);
    let scope = (data.title || "").toLowerCase();
    for (const l of data.links || []) {
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive" && c !== "download") continue;
      const lh = _linkHost(l, pageHost);
      if (isTrustedDownloadHost(lh) || isOfficialDomain(lh)) continue;
      scope += " " + ((l.href || "") + " " + (l.text || "")).toLowerCase();
    }
    if (!scope.trim()) return mk(false, 0, M("LBL_BRANDED_SOFT_SITE"), "");
    const lowerHtml = data._lowerHtml;
    const hasDistWording = /(安装包|客户端|pc版|电脑版|官方版|完整版|绿色版|本地下载|最新版|修复补丁|离线安装包|升级包|离线包|便携版|免安装版|纯净版|高速下载)/.test(lowerHtml);
    if (!hasDistWording) return mk(false, 0, M("LBL_BRANDED_SOFT_SITE"), "");
    const brandScope = _cleanBrandBlob(scope);
    if (blobHasBrand(brandScope)) {
      const b = _matchedBrand(brandScope);
      if (b && b === pageBrand) return mk(false, 0, M("LBL_BRANDED_SOFT_SITE"), "");
      return mk(true, 10, M("LBL_BRANDED_SOFT_SITE"), M("DL_BRANDED_SOFT_MAIN", { p0: b || M("LBL_KNOWN_SOFT") }));
    }
    return mk(false, 0, M("LBL_BRANDED_SOFT_SITE"), "");
  }
  function _fileNameOf(l) {
    const href = l && l.href || "";
    const fromHref = href.split(/[?#]/)[0].split("/").pop() || "";
    const fromText = l && l.text || "";
    return (fromHref + " " + fromText).toLowerCase().trim();
  }
  function detBadPayloadName(data) {
    const links = data.links || [];
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive") continue;
      const name = _fileNameOf(l);
      if (!name) continue;
      for (const f of DATA.KNOWN_BAD_FILENAMES || []) {
        if (name === f) {
          return mk(true, 45, M("LBL_BAD_PAYLOAD_NAME"), M("DL_BAD_PAYLOAD_NAME_13", { p0: name }));
        }
      }
      for (const p of DATA.SUSPICIOUS_DOWNLOAD_NAME_PATTERNS || []) {
        if (p.test(name)) {
          return mk(true, 25, M("LBL_SUSPICIOUS_INSTALLER_NAME"), M("DL_BAD_PAYLOAD_NAME_12", { p0: name }));
        }
      }
    }
    return mk(false, 0, M("LBL_BAD_PAYLOAD_NAME"), "");
  }
  function detPayloadNamePattern(data) {
    const links = data.links || [];
    const hits = [];
    let kind = "";
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive") continue;
      const name = _payloadFileName(l && l.href);
      if (!name) continue;
      const decoded = decodeURIComponentSafe(name);
      let k = "";
      if (_SYS_PROC_RE.test(name)) k = M("DL_PAYLOAD_NAME_PATTERN_11");
      else if (_DOUBLE_EXT_RE.test(name)) k = M("DL_PAYLOAD_NAME_PATTERN_10");
      else if (_RANDOM_NAME_RE.test("/" + name)) k = M("DL_PAYLOAD_NAME_PATTERN_09");
      else if (_CN_LURE_NAME_RE.test(decoded)) k = M("DL_PAYLOAD_NAME_PATTERN_08");
      if (!k) continue;
      if (!kind) kind = k;
      if (hits.indexOf(decoded) === -1) hits.push(decoded);
    }
    if (!hits.length) return mk(false, 0, M("LBL_PAYLOAD_NAME_PATTERN"), "");
    return mk(
      true,
      40,
      M("LBL_PAYLOAD_NAME_PATTERN"),
      M("DL_PAYLOAD_NAME_MAIN", {
        p0: kind,
        p1: joinM(hits.slice(0, 3), "SEP_LIST"),
        p2: hits.length > 3 ? M("DL_PAYLOAD_NAME_PATTERN_07", { p0: hits.length }) : ""
      })
    );
  }
  function detPasswordArchive(data) {
    const links = data.links || [];
    const archiveHrefs = [];
    for (const l of links) {
      if (!l) continue;
      if (classifyLinkCached(l) !== "archive") continue;
      const h = String(l.href || "").trim();
      if (h && archiveHrefs.indexOf(h) === -1) archiveHrefs.push(h);
    }
    if (!archiveHrefs.length) return mk(false, 0, M("LBL_PASSWORD_ARCHIVE"), "");
    const probes = Array.isArray(data.archiveProbes) ? data.archiveProbes : [];
    if (!probes.length) return mk(false, 0, M("LBL_PASSWORD_ARCHIVE"), "");
    const byHref = /* @__PURE__ */ Object.create(null);
    for (const p of probes) {
      if (!p || typeof p.href !== "string") continue;
      if (!byHref[p.href]) byHref[p.href] = p;
    }
    let confirmedEncrypted = false;
    let undeterminedArchive = false;
    for (const href of archiveHrefs) {
      const p = byHref[href];
      if (!p || p.ok !== true || !Array.isArray(p.bytes) || !p.bytes.length) continue;
      const sig = parseArchiveHeader(p.bytes);
      if (!sig || sig.archive !== true) continue;
      if (sig.encrypted === true) {
        confirmedEncrypted = true;
        break;
      }
      if (sig.encrypted === null) undeterminedArchive = true;
    }
    if (confirmedEncrypted) {
      return mk(true, 26, M("LBL_PASSWORD_ARCHIVE_DIST"), M("DL_PASSWORD_ARCHIVE_06"));
    }
    const textCue = /解压密码|压缩包密码|解压码|解压口令|unzip\s*password|zip\s*password|archive\s*password/i.test(
      String(data._titleHtmlLower || "") + " " + String(data._lowerHtml || "")
    );
    if (undeterminedArchive && textCue) {
      return mk(true, 26, M("LBL_PASSWORD_ARCHIVE_DIST"), M("DL_PASSWORD_ARCHIVE_06"));
    }
    return mk(false, 0, M("LBL_PASSWORD_ARCHIVE"), "");
  }
  function detLureTheme(data) {
    if (!hasDownloadLink(data)) return mk(false, 0, M("LBL_LURE_THEME"), "");
    const text = data._titleHtmlLower;
    let n = 0;
    for (const kw of LURE_THEMES_LOWER) {
      if (text.indexOf(kw) !== -1) n++;
    }
    if (n > 0) return mk(true, 28, M("LBL_LURE_THEME"), M("SCAM_LURE_THEME_02", { p0: n }));
    return mk(false, 0, M("LBL_LURE_THEME"), "");
  }
  function _hasRedirectOrIframe(data) {
    const html = data.html || "";
    for (const p of DATA.REDIRECT_PATTERNS || []) if (p.test(html)) return true;
    if ((data.iframeSrcs || []).some((src) => {
      try {
        return new URL(src, "http://" + data.hostname).hostname !== data.hostname;
      } catch (e) {
        return false;
      }
    })) return true;
    return false;
  }
  function detFakeUpdate(data) {
    const text = data._titleHtmlLower;
    let hit = false, kw = "";
    for (let i = 0; i < FAKE_UPDATE_LOWER.length; i++) {
      if (text.indexOf(FAKE_UPDATE_LOWER[i]) !== -1) {
        hit = true;
        kw = FAKE_UPDATE_ORIG[i];
        break;
      }
    }
    if (!hit) return mk(false, 0, M("LBL_FAKE_UPDATE"), "");
    if (!_hasRedirectOrIframe(data) && !hasDownloadLink(data)) return mk(false, 0, M("LBL_FAKE_UPDATE"), "");
    return mk(true, 22, M("LBL_FAKE_UPDATE"), M("SCAM_FAKE_UPDATE_01", { p0: kw }));
  }
  var _FL_BRANDS = [...new Set((DATA.FRIENDLY_LINK_BRANDS || []).map((k) => k.toLowerCase()))];
  function _extractLinksAfter(html, fromIdx, window2) {
    const slice = (html || "").slice(fromIdx, fromIdx + window2);
    const re = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    const out = [];
    let m;
    while ((m = re.exec(slice)) !== null && out.length < 300) {
      out.push({ href: m[1], text: m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() });
    }
    return out;
  }
  function _regDomain(host) {
    if (!host) return "";
    host = host.toLowerCase().replace(WWW_RE, "");
    const parts = host.split(".");
    if (parts.length <= 2) return host;
    const two = ["com.cn", "net.cn", "org.cn", "gov.cn", "edu.cn", "co.uk", "com.au", "com.tw", "co.jp"];
    if (parts.length >= 3 && two.includes(parts.slice(-2).join("."))) return parts.slice(-3).join(".");
    return parts.slice(-2).join(".");
  }
  function _brandTokenHit(hay, b) {
    if (!hay || !b) return false;
    const re = new RegExp("(?:^|[^a-z0-9])" + b.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?:[^a-z0-9]|$)", "i");
    return re.test(hay);
  }
  function detFriendlyLinks(data) {
    const html = data.html || "";
    if (!html) return mk(false, 0, M("LBL_FRIENDLY_LINKS"), "");
    const lowHtml = data._lowerHtml;
    let markerIdx = -1;
    for (const mk2 of FRIENDLY_MARKERS) {
      const idx = lowHtml.indexOf(mk2.toLowerCase());
      if (idx !== -1) {
        markerIdx = idx;
        break;
      }
    }
    if (markerIdx === -1) return mk(false, 0, M("LBL_FRIENDLY_LINKS"), "");
    const links = _extractLinksAfter(html, markerIdx, 6e3);
    if (links.length === 0) return mk(false, 0, M("LBL_FRIENDLY_LINKS"), "");
    const pageHost = (data.hostname || "").toLowerCase();
    const pageTitle = (data.title || "").toLowerCase();
    const ownBrands = /* @__PURE__ */ new Set();
    for (const b of _FL_BRANDS) {
      if (b.length < 2) continue;
      if (pageHost.indexOf(b) !== -1 || pageTitle.indexOf(b) !== -1) ownBrands.add(b);
    }
    const pageReg = _regDomain(pageHost);
    if (_isOfficialPageHost(data)) return mk(false, 0, M("LBL_FRIENDLY_LINKS"), "");
    const unrelated = /* @__PURE__ */ new Set();
    for (const l of links) {
      const href = (l.href || "").trim();
      if (!/^https?:\/\//i.test(href)) continue;
      let host;
      try {
        host = new URL(href).hostname.toLowerCase();
      } catch (e) {
        continue;
      }
      const reg = _regDomain(host);
      if (!reg || reg === pageReg) continue;
      const hay = host + " " + (l.text || "").toLowerCase();
      for (const b of _FL_BRANDS) {
        if (b.length < 2) continue;
        if (_brandTokenHit(hay, b) && !ownBrands.has(b)) {
          unrelated.add(b);
          break;
        }
      }
    }
    if (unrelated.size >= 3) {
      const m = data.metrics || {};
      const otherRisk = hasDownloadLink(data) || !!getSpoof(data) || (data.hostname || "").toLowerCase().endsWith(".cn") && !(data.icp && data.icp.hasIcpNumber) || ((m.domElementCount || 0) < 60 || (m.textLength || 0) < 400);
      if (!otherRisk) return mk(false, 0, M("LBL_FRIENDLY_LINKS"), "");
      const w = Math.min(unrelated.size, 5) * 6;
      return mk(
        true,
        w,
        M("LBL_FRIENDLY_LINKS"),
        M("DOM_FRIENDLY_LINKS_19", { p0: unrelated.size, p1: [...unrelated].slice(0, 5).join("/") })
      );
    }
    return mk(false, 0, M("LBL_FRIENDLY_LINKS"), "");
  }
  var DOUBLE_EXT_RE2 = /\.(pdf|docx?|xlsx?|pptx?|jpg|jpeg|png|gif|txt|mp4|mp3|html?|zip|rar|7z|tar|gz|iso|img)\.(exe|scr|msi|bat|cmd|com|pif|vbs|ps1|jar|lnk|cpl|wsf|hta|dll)$/i;
  var REV_DOUBLE_EXT_RE = /\.exe\.(zip|rar|7z|pdf|docx?|xlsx?|pptx?|jpg|jpeg|png|txt|html?)$/i;
  function detDoubleExt(data) {
    const links = data.links || [];
    for (const l of links) {
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive") continue;
      const url = (l.href || "").split("?")[0].split("#")[0];
      const base = url.substring(url.lastIndexOf("/") + 1);
      if (DOUBLE_EXT_RE2.test(base) || REV_DOUBLE_EXT_RE.test(base)) {
        return mk(true, 30, M("LBL_DOUBLE_EXT"), M("DL_DOUBLE_EXT_05", { p0: base }));
      }
    }
    return mk(false, 0, M("LBL_DOUBLE_EXT"), "");
  }
  var JS_VOID_HREF_RE = /^(?:javascript:\s*void(?:\(0\))?;?|javascript:\s*;|#)$/i;
  function detJsVoidDownload(data) {
    const links = data.links || [];
    let voidBtn = 0;
    for (const l of links) {
      const href = String(l && l.href || "").trim();
      if (!JS_VOID_HREF_RE.test(href)) continue;
      const text = String(l && l.text || "");
      if (/下载|download|安装包|安装|获取|免费/i.test(text)) voidBtn++;
    }
    if (voidBtn < 2) return mk(false, 0, M("LBL_JS_VOID_DOWNLOAD"), "");
    if (!(detScriptedDownload(data).hit || detRuntimeDownload(data).hit || !!getSpoof(data))) {
      return mk(false, 0, M("LBL_JS_VOID_DOWNLOAD"), "");
    }
    return mk(
      true,
      18,
      M("LBL_JS_VOID_DOWNLOAD"),
      M("DL_JS_VOID_DOWNLOAD_04", { p0: voidBtn })
    );
  }
  var SCRIPTED_DL_VAR_RE = /\b(?:GLOBAL_DOWNLOAD_URL|DOWNLOAD_URL|DOWNLOAD_LINK|downloadUrl|download_url|down_url|file_url|apk_url|exe_url|soft_url|dl_url|downurl)\b\s*[:=]\s*['"]([^'"]{6,300})['"]/i;
  function detScriptedDownload(data) {
    const joined = data._joinedScripts;
    if (!joined) return mk(false, 0, M("LBL_SCRIPTED_DOWNLOAD"), "");
    const m = joined.match(SCRIPTED_DL_VAR_RE);
    if (!m) return mk(false, 0, M("LBL_SCRIPTED_DOWNLOAD"), "");
    const url = m[1];
    let endpointish = false;
    let crossHost = false;
    const _pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    try {
      const u = new URL(url, "https://" + (_pageHost || "example.com"));
      endpointish = /\/(?:download|down|dl|get|file|soft|setup|install)(?:\.php|\.asp|\.jsp|\.aspx|\.cgi)?$/i.test(u.pathname) || /(?:^|[?&])(?:id|fid|file|soft|aid|appid|dl)=/i.test(u.search);
      const _uh = (u.hostname || "").toLowerCase().replace(WWW_RE, "");
      if (_uh && _uh !== _pageHost && getRegistrableDomain(_uh) !== getRegistrableDomain(_pageHost)) crossHost = true;
    } catch (e) {
      endpointish = /download\.php\?/i.test(url);
    }
    if (!endpointish) return mk(false, 0, M("LBL_SCRIPTED_DOWNLOAD"), "");
    const _newDomain = typeof data.domainAgeDays === "number" && data.domainAgeDays < 30;
    if (!(crossHost || _newDomain || !!getSpoof(data))) return mk(false, 0, M("LBL_SCRIPTED_DOWNLOAD"), "");
    return mk(
      true,
      34,
      M("LBL_SCRIPTED_DOWNLOAD"),
      M("DL_SCRIPTED_DOWNLOAD_03", { p0: url.slice(0, 120) })
    );
  }
  var PLATFORM_LABEL_RES = [
    /windows|win10|win11|win7|电脑版|pc版/i,
    /macos|\bmac\b|苹果电脑/i,
    /linux|ubuntu|debian|centos/i,
    /android|安卓/i,
    /ios|iphone|ipad/i,
    /智能电视|tv版|电视版|android tv|fire tv/i
  ];
  function detSharedPackage(data) {
    const groups = /* @__PURE__ */ new Map();
    for (const l of data.links || []) {
      const href = String(l && l.href || "").trim();
      if (!href || SKIP_HREF_RE.test(href)) continue;
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive") continue;
      const text = String(l && l.text || "");
      if (!/下载|download|安装|获取/i.test(text)) continue;
      if (!groups.has(href)) groups.set(href, { count: 0, plats: /* @__PURE__ */ new Set() });
      const g = groups.get(href);
      g.count++;
      for (const p of PLATFORM_LABEL_RES) if (p.test(text)) g.plats.add(String(p));
    }
    let best = null;
    groups.forEach(function(g, href) {
      if (g.count >= 3 && g.plats.size >= 2 && (!best || g.count > best.count)) {
        best = { count: g.count, plats: g.plats.size, href };
      }
    });
    if (best) {
      return mk(
        true,
        26,
        M("LBL_SHARED_PACKAGE"),
        M("DL_SHARED_PACKAGE_02", { p0: best.plats, p1: best.count, p2: best.href.slice(0, 100) })
      );
    }
    if (getSpoof(data)) {
      const epGroups = /* @__PURE__ */ new Map();
      const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
      for (const l of data.links || []) {
        const href = String(l && l.href || "").trim();
        if (!href || SKIP_HREF_RE.test(href)) continue;
        const text = String(l && l.text || "");
        if (!/下载|download|安装|获取/i.test(text)) continue;
        try {
          const u = new URL(href, "https://" + (pageHost || "example.com"));
          if (!/^https?:$/.test(u.protocol)) continue;
          if (u.search) continue;
          if (!/\/download\.php$/i.test(u.pathname) && !/\/down\/[^/]+$/i.test(u.pathname)) continue;
          const key = u.href;
          if (!epGroups.has(key)) epGroups.set(key, { count: 0, plats: /* @__PURE__ */ new Set() });
          const g = epGroups.get(key);
          g.count++;
          for (const p of PLATFORM_LABEL_RES) if (p.test(text)) g.plats.add(String(p));
        } catch (e) {
        }
      }
      let endpoint = null;
      epGroups.forEach(function(g, href) {
        if (g.count >= 3 && g.plats.size >= 3 && !endpoint) endpoint = { count: g.count, plats: g.plats.size, href };
      });
      if (endpoint) {
        return mk(
          true,
          26,
          M("LBL_SHARED_PACKAGE"),
          M("DL_SHARED_PACKAGE_03", { p0: endpoint.plats, p1: endpoint.count, p2: endpoint.href.slice(0, 100) })
        );
      }
    }
    return mk(false, 0, M("LBL_SHARED_PACKAGE"), "");
  }
  var _WRAPPER_PREREQ_RE = new RegExp(WRAPPER_PREREQ_RE_SRC, "i");
  var _WRAPPER_VIA_RE = new RegExp(WRAPPER_VIA_RE_SRC, "i");
  var _WRAPPER_THIRDPARTY_RE = new RegExp(WRAPPER_THIRDPARTY_RE_SRC, "i");
  var _WRAPPER_FLOW_RE = new RegExp(WRAPPER_FLOW_RE_SRC, "i");
  var _WRAPPER_CTA_RE = new RegExp(WRAPPER_CTA_RE_SRC, "i");
  var _WRAPPER_CLEAN_CHANNEL_RE = new RegExp(WRAPPER_CLEAN_CHANNEL_RE_SRC, "i");
  function detThirdPartyWrapper(data) {
    const label = M("LBL_THIRD_PARTY_WRAPPER");
    const title = String(data.title || "").toLowerCase();
    if (!title || !blobHasBrand(title)) return mk(false, 0, label, "");
    if (_isOfficialPageHost(data)) return mk(false, 0, label, "");
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    if (isTrustedDownloadHost(pageHost)) return mk(false, 0, label, "");
    if (getSpoof(data)) return mk(false, 0, label, "");
    const plain = String(data.html || "").replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").toLowerCase();
    if (!plain) return mk(false, 0, label, "");
    const _ea = data.entryAudit && typeof data.entryAudit === "object" ? data.entryAudit : null;
    const _eaAllBad = !!(_ea && _ea.allBad === true);
    if (!(hasDownloadLink(data) || _WRAPPER_CTA_RE.test(plain) || _eaAllBad)) return mk(false, 0, label, "");
    let hits = 0;
    if (_WRAPPER_PREREQ_RE.test(plain)) hits++;
    if (_WRAPPER_VIA_RE.test(plain)) hits++;
    if (_WRAPPER_THIRDPARTY_RE.test(plain)) hits++;
    if (_WRAPPER_FLOW_RE.test(plain)) hits++;
    const cleanChannel = _ea ? Number(_ea.clean) > 0 : _WRAPPER_CLEAN_CHANNEL_RE.test(plain);
    if (hits < (cleanChannel ? 3 : 2) && !_eaAllBad) return mk(false, 0, label, "");
    return mk(true, 40, label, M("WRAPPER_THIRD_PARTY_01"));
  }
  function detHrefRewrite(data) {
    const n = Number(data.hrefRewrites || 0);
    if (!n || n < 2) return mk(false, 0, M("LBL_HREF_REWRITE"), "");
    return mk(
      true,
      20,
      M("LBL_HREF_REWRITE"),
      M("DL_HREF_REWRITE_01", { p0: n })
    );
  }
  function detBrandOfficialClaim(data) {
    const s = getSpoof(data);
    if (!s) return mk(false, 0, M("LBL_BRAND_OFFICIAL_CLAIM"), "");
    const t = data._titleHtmlLower || "";
    if (!/官方网站|官网|官方下载|官方正版|官方客户端|唯一官方|授权下载|官方指定/.test(t)) {
      return mk(false, 0, M("LBL_BRAND_OFFICIAL_CLAIM"), "");
    }
    return mk(true, 20, M("LBL_BRAND_OFFICIAL_CLAIM"), catM([s.detail, M("SPOOF_BRAND_OFFICIAL_CLAIM_01")]));
  }
  function detIcpFormat(data) {
    const icp = data.icp || {};
    const num = String(icp.icpNumber || "").replace(/\s+/g, "");
    if (!num) return mk(false, 0, M("LBL_ICP_FORMAT"), "");
    const auth = data.icpAuth || {};
    if (auth.queried && auth.hasIcp) return mk(false, 0, M("LBL_ICP_FORMAT"), "");
    const bits = [];
    const sm = num.match(/备(\d{1,12})号/);
    const serial = sm ? sm[1] : "";
    if (serial && serial.length < 6) bits.push(M("ICP_ICP_FORMAT_03", { p0: serial.length }));
    const digits = (num.match(/\d+/g) || []).join("");
    if (digits.length >= 6) {
      if (/^(\d)\1+$/.test(digits)) bits.push(M("ICP_ICP_FORMAT_02"));
      else if ("01234567890123456789".indexOf(digits) !== -1 || "98765432109876543210".indexOf(digits) !== -1) bits.push(M("ICP_ICP_FORMAT_01"));
    }
    if (!bits.length) return mk(false, 0, M("LBL_ICP_FORMAT"), "");
    return mk(
      true,
      12,
      M("LBL_ICP_FORMAT"),
      M("ICP_ICP_FORMAT_MAIN", { p0: num, p1: joinM(bits, "SEP_SEMI") })
    );
  }
  function detIcpPlaceholder(data) {
    const icp = data.icp || {};
    let num = String(icp.icpNumber || "").replace(/\s+/g, "");
    if (!num && data.html) {
      const m = String(data.html).match(_ICP_PLACEHOLDER_HTML_RE);
      if (m) num = m[0].replace(/\s+/g, "");
    }
    if (!num) return mk(false, 0, M("LBL_ICP_PLACEHOLDER"), "");
    const auth = data.icpAuth || {};
    if (auth.queried && auth.hasIcp) return mk(false, 0, M("LBL_ICP_PLACEHOLDER"), "");
    if (!_isPlaceholderIcpNumber(num)) return mk(false, 0, M("LBL_ICP_PLACEHOLDER"), "");
    return mk(
      true,
      30,
      M("LBL_ICP_PLACEHOLDER"),
      M("ICP_ICP_PLACEHOLDER_MAIN", { p0: num })
    );
  }
  var ADSEO_RE = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)*adseo\.com\.cn(?=[\/:'"?\s]|$)/i;
  var NOAH_API_RE = /(?:https?:)?\/\/((?:[a-z0-9-]+\.)*noah[a-z0-9.-]*)\/[a-z0-9_\/\-]*api\.php/gi;
  var SPST2_RE = /(?:https?:)?\/\/(?:[a-z0-9-]+\.)*spst2\.com(?=[\/:'"?\s]|$)/i;
  function isNoahInfraHost(host, pageHost) {
    host = String(host || "").toLowerCase();
    if (!host) return false;
    const h = host.replace(/^www\./, "");
    const ph = String(pageHost || "").toLowerCase().replace(/^www\./, "");
    if (ph && (h === ph || h.slice(-(ph.length + 1)) === "." + ph || ph.slice(-(h.length + 1)) === "." + h)) return false;
    const labels = h.split(".");
    for (let i = 0; i < labels.length; i++) {
      const l = labels[i];
      if (l.indexOf("noah") !== 0) continue;
      const rest = l.slice(4);
      if (!rest || !/^[a-z]+$/.test(rest)) return true;
    }
    return false;
  }
  function detBlackhatFingerprint(data) {
    const hay = (data.html || "") + "\n" + (data._joinedScripts || "");
    const hits = [];
    if (ADSEO_RE.test(hay)) hits.push(M("INTEL_BLACKHAT_FINGERPRINT_04"));
    NOAH_API_RE.lastIndex = 0;
    let nm;
    while (nm = NOAH_API_RE.exec(hay)) {
      if (isNoahInfraHost(nm[1], data.hostname)) {
        hits.push(M("INTEL_BLACKHAT_FINGERPRINT_03"));
        break;
      }
      if (NOAH_API_RE.lastIndex === nm.index) NOAH_API_RE.lastIndex++;
    }
    const extHits = Array.isArray(data.extScriptHits) ? data.extScriptHits : [];
    if (extHits.length && extHits[0] && extHits[0].host) {
      hits.push(M("INTEL_BLACKHAT_FINGERPRINT_05", { p0: String(extHits[0].host).slice(0, 80) }));
    }
    if (!hits.length) {
      if (SPST2_RE.test(hay)) {
        const r = mk(true, 12, M("LBL_BLACKHAT_FINGERPRINT"), M("INTEL_BLACKHAT_FINGERPRINT_06"));
        r.soft = true;
        return r;
      }
      return mk(false, 0, M("LBL_BLACKHAT_FINGERPRINT"), "");
    }
    return mk(true, 45, M("LBL_BLACKHAT_FINGERPRINT"), M("INTEL_BLACKHAT_MAIN", { p0: joinM(hits, "INTEL_BLACKHAT_FINGERPRINT_01") }));
  }
  function detAntiDeveloper(data) {
    const hasDl = hasDownloadLink(data) || detScriptedDownload(data).hit || Number(data.hrefRewrites || 0) >= 2 || !!getSpoof(data) || /href\s*=\s*["'][^"']+\.(?:zip|rar|7z|exe|msi|apk|dmg|pkg)(?:[?#][^"']*)?["']/i.test(data.html || "");
    if (!hasDl) return mk(false, 0, M("LBL_ANTI_DEVELOPER"), "");
    const s = data._joinedScriptsLower || "";
    if (!s) return mk(false, 0, M("LBL_ANTI_DEVELOPER"), "");
    const sig = [];
    if (/(?:setInterval|setTimeout)\s*\([\s\S]{0,160}?debugger/i.test(s) || /while\s*\(\s*(?:true|1)\s*\)\s*\{[\s\S]{0,160}?debugger/i.test(s)) {
      sig.push(M("DOM_ANTI_DEVELOPER_18"));
    }
    if (/contextmenu[\s\S]{0,160}(?:preventDefault\s*\(|return\s+false)/i.test(s)) sig.push(M("DOM_ANTI_DEVELOPER_17"));
    if (/(?:keyCode|which|key|code)\s*={2,3}\s*(?:['"]?123['"]?|['"]?F12['"]?)/i.test(s)) sig.push(M("DOM_ANTI_DEVELOPER_16"));
    if (!sig.length) return mk(false, 0, M("LBL_ANTI_DEVELOPER"), "");
    return mk(true, 20, M("LBL_ANTI_DEVELOPER"), M("DOM_ANTI_DEVELOPER_MAIN", { p0: joinM(sig, "DOM_ANTI_DEVELOPER_14") }));
  }
  function _isPublicIpv4(host) {
    const s = String(host || "").trim();
    if (!/^\d{1,3}(?:\.\d{1,3}){3}$/.test(s)) return false;
    const parts = s.split(".").map(Number);
    for (let i = 0; i < 4; i++) if (!(parts[i] >= 0 && parts[i] <= 255)) return false;
    const a = parts[0], b = parts[1];
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    return true;
  }
  function _publicIpDownloadHost(data) {
    const pageHost = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    const links = data.links || [];
    const seen = {};
    for (let i = 0; i < links.length; i++) {
      const l = links[i];
      const href = l && l.href || "";
      if (!href || SKIP_HREF_RE.test(href)) continue;
      const c = classifyLinkCached(l);
      if (c !== "exec" && c !== "archive" && c !== "download" && c !== "cloud") continue;
      let host = "";
      try {
        host = _linkHost(l, pageHost);
      } catch (e) {
        continue;
      }
      if (!host || seen[host]) continue;
      if (_isPublicIpv4(host)) return host;
      seen[host] = 1;
    }
    return "";
  }
  function detSuspiciousTld(data) {
    const h = (data.hostname || "").toLowerCase();
    const tld = h.split(".").pop();
    const inList = (DATA.SUSPICIOUS_TLDS || []).includes(tld);
    const labels = h.split(".");
    const randomish = labels.some((l) => {
      if (!/^[a-z0-9]{12,}$/.test(l)) return false;
      let d = 0, a = 0;
      for (let i = 0; i < l.length; i++) {
        const ch = l.charCodeAt(i);
        if (ch >= 48 && ch <= 57) d++;
        else if (ch >= 97 && ch <= 122) a++;
      }
      return d >= 4 && a >= 4;
    });
    const bits = [];
    let w = 0;
    if (inList) {
      w = 8;
      bits.push(M("DOM_SUSPICIOUS_TLD_13", { p0: tld }));
    } else if (randomish) {
      w = 20;
      bits.push(M("DOM_SUSPICIOUS_TLD_12"));
    }
    const ipHost = _publicIpDownloadHost(data);
    if (ipHost) {
      w += 6;
      if (w > 20) w = 20;
      bits.push(M("DOM_IP_HOST_DOWNLOAD_01", { p0: ipHost }));
    }
    if (w > 0) {
      return mk(true, w, M("LBL_DOMAIN_STRUCTURE"), bits.length === 1 ? bits[0] : joinM(bits, "SEP_SEMI"));
    }
    return mk(false, 0, M("LBL_DOMAIN_STRUCTURE"), "");
  }
  function thresholds(sensitivity) {
    switch ((sensitivity || "medium").toLowerCase()) {
      case "low":
        return { warn: 60, danger: 130 };
      case "high":
        return { warn: 32, danger: 70 };
      case "medium":
      default:
        return { warn: 40, danger: 80 };
    }
  }
  var FEATURE_HARD = ["doubleExt", "icpStolen", "noahKit", "badPayloadName", "payloadNamePattern"];
  var FEATURE_STRONG = ["domainImpersonation", "vmDetection", "brandedExe", "doubleExt", "icpStolen", "noahKit", "downloadRedirector", "runtimeDownload", "badPayloadName", "payloadNamePattern"];
  var FEATURE_MEDIUM = [
    "codeEngineering",
    "linkAnalysis",
    "cloudDiskDist",
    "execDownload",
    "passwordArchive",
    "lureTheme",
    "redirectIframe",
    "domainAge",
    "blacklistedPayload",
    "obfuscatedJs",
    // ★ 2026-11-24：诱导下载链路的机制类证据，与「链接分析/网盘分发」同属中风险量级
    "scriptedDownload",
    "blackhatFingerprint",
    "sharedPackage",
    "tempObjectBucket",
    "thirdPartyWrapper"
  ];
  var FEATURE_WEAK = [
    "icpMissing",
    "lowQuality",
    "socialEngineering",
    "fakeOfficial",
    "domainStructure",
    "crossDomainDownload",
    "friendlyLinks",
    "brandedSoftSite",
    // ★ 2026-11-24：仅在已有其它证据时才可能成立的弱信号（三条都以「另有一条风险证据」为前置）
    "jsVoidDownload",
    "hrefRewrite",
    "brandOfficialClaim"
  ];
  var ICP_TRUSTED_SKIP = /* @__PURE__ */ new Set([
    "icpMissing",
    "icpFormat",
    "codeEngineering",
    "linkAnalysis",
    "crossDomainDownload",
    "domainAge",
    "lowQuality",
    "execDownload",
    "cloudDiskDist",
    "obfuscatedJs",
    "socialEngineering",
    "fakeOfficial",
    "redirectIframe",
    "domainStructure",
    "brandedSoftSite",
    "passwordArchive",
    "lureTheme",
    "fakeUpdate",
    "friendlyLinks",
    "jsVoidDownload",
    "scriptedDownload",
    "sharedPackage",
    "hrefRewrite",
    "brandOfficialClaim",
    "antiDeveloper",
    "tempObjectBucket"
  ]);
  var TRUST_PROFILE_HALVE = new Set(FEATURE_WEAK.concat(["codeEngineering"]));
  var DL_CHAIN_IDS = ["linkAnalysis", "crossDomainDownload", "execDownload", "cloudDiskDist", "scriptedDownload", "brandedSoftSite"];
  var DL_CHAIN_CAP = 40;
  var TEMP_BUCKET_IDS = ["tempObjectBucket"];
  var TEMP_BUCKET_CAP = 8;
  var TEXT_SOFT_IDS = ["socialEngineering", "fakeOfficial", "lureTheme", "fakeUpdate", "friendlyLinks", "brandOfficialClaim"];
  var TEXT_SOFT_CAP = 20;
  var CODE_QUALITY_IDS = ["codeEngineering", "lowQuality"];
  var CODE_QUALITY_CAP = 20;
  var EVIDENCE_SHARED_GROUPS = [
    { ids: ["noahKit", "runtimeDownload"], cap: 50 },
    { ids: ["brandedExe", "brandedSoftSite"], cap: 20 },
    { ids: ["payloadNamePattern", "doubleExt"], cap: 40 }
  ];
  function _capDimGroup(objs, cap) {
    const items = (objs || []).filter(function(o) {
      return o && o.weight > 0;
    });
    if (!items.length) return 0;
    let total = 0;
    for (const o of items) total += o.weight;
    if (total <= cap) return 0;
    const orig = items.map(function(o) {
      return o.weight;
    });
    let sum = 0;
    for (let i = 0; i < items.length; i++) {
      let nw = Math.floor(orig[i] * cap / total);
      if (nw < 1) nw = 1;
      items[i]._p2w = nw;
      sum += nw;
    }
    while (sum > cap) {
      let idx = -1;
      for (let i = 0; i < items.length; i++) {
        if (items[i]._p2w > 1 && (idx < 0 || items[i]._p2w > items[idx]._p2w)) idx = i;
      }
      if (idx < 0) break;
      items[idx]._p2w--;
      sum--;
    }
    if (sum < cap) {
      let idx = 0;
      for (let i = 1; i < items.length; i++) if (orig[i] > orig[idx]) idx = i;
      items[idx]._p2w += cap - sum;
    }
    let removed = 0;
    for (let i = 0; i < items.length; i++) {
      removed += orig[i] - items[i]._p2w;
      items[i].weight = items[i]._p2w;
      delete items[i]._p2w;
    }
    return removed;
  }
  var LEVEL_RANK = { safe: 0, warn: 1, danger: 2 };
  function stabilizeVerdict(prev, next) {
    if (!prev || !next) return next;
    if (!prev.analyzed || prev.allowlisted || prev.disabled || !prev.level) return next;
    if (prev.level === "danger" && (LEVEL_RANK[next.level] || 0) < (LEVEL_RANK[prev.level] || 0)) {
      return prev;
    }
    const sameLevel = (LEVEL_RANK[prev.level] || 0) === (LEVEL_RANK[next.level] || 0);
    if (sameLevel && prev.level !== "safe" && (next.score || 0) < (prev.score || 0)) {
      const newStrong = FEATURE_STRONG.some((id) => next.features && next.features[id] && !(prev.features && prev.features[id]));
      if (!newStrong) {
        return Object.assign({}, prev, { stabilized: true, scoreHeld: true });
      }
    }
    const up = (LEVEL_RANK[next.level] || 0) > (LEVEL_RANK[prev.level] || 0);
    if (!up) return next;
    const strongNow = FEATURE_STRONG.some((id) => next.features && next.features[id]);
    const delta = (next.score || 0) - (prev.score || 0);
    if (strongNow || delta >= 12) return next;
    const adjusted = Object.assign({}, next, {
      level: prev.level,
      detected: prev.level === "danger",
      stabilized: true
    });
    const held = {
      label: M("LBL_VERDICT_HELD"),
      detail: M("DOM_SUSPICIOUS_TLD_11", { p0: prev.score, p1: next.score, p2: delta >= 0 ? "+" : "", p3: delta, p4: prev.level }),
      weight: 0
    };
    const _keep = function(arr) {
      return (arr || []).filter(function(r) {
        return !(r && r.combo);
      });
    };
    adjusted.rawReasons = _keep(next.rawReasons || next.reasons).concat([held]);
    adjusted.reasons = _keep(next.reasons).concat([held]);
    return adjusted;
  }
  function comboConfig(sens) {
    switch ((sens || "medium").toLowerCase()) {
      case "low":
        return { hardToDanger: 1, strongToDanger: 2, strongPlusOther: 2, mediumToDanger: 4, weakToDanger: 4, icpPlusWeak: 3, useDownloadSocial: false, useFakeSocial: false, useScriptLure: false, useBlackhatDl: true };
      case "high":
        return { hardToDanger: 1, strongToDanger: 2, strongPlusOther: 1, mediumToDanger: 2, weakToDanger: 3, icpPlusWeak: 2, useDownloadSocial: true, useFakeSocial: true, useScriptLure: true, useBlackhatDl: true };
      case "medium":
      default:
        return { hardToDanger: 1, strongToDanger: 2, strongPlusOther: 2, mediumToDanger: 3, weakToDanger: 3, icpPlusWeak: 2, useDownloadSocial: true, useFakeSocial: true, useScriptLure: true, useBlackhatDl: true };
    }
  }
  var BEHAVIOR_FACT_CAP = 40;
  var BEHAVIOR_FACT_WEIGHTS = {
    BEH_LOW_GESTURE_DOWNLOAD: 14,
    BEH_LURE_CLICK: 8,
    BEH_SHELL_TO_DOWNLOAD: 20,
    BEH_RUNTIME_LINK_BIND: 22
  };
  var BEHAVIOR_FACT_MSG = {
    BEH_LOW_GESTURE_DOWNLOAD: function() {
      return M("BEH_LOW_GESTURE_DOWNLOAD_01");
    },
    BEH_LURE_CLICK: function() {
      return M("BEH_LURE_CLICK_02");
    },
    BEH_SHELL_TO_DOWNLOAD: function() {
      return M("BEH_SHELL_DOWNLOAD_03");
    },
    BEH_RUNTIME_LINK_BIND: function() {
      return M("BEH_RUNTIME_LINK_04");
    }
  };
  function detBehavior(data) {
    const label = M("LBL_BEHAVIOR_EVIDENCE");
    const facts = data && Array.isArray(data.behaviorFacts) ? data.behaviorFacts : [];
    if (!facts.length) return mk(false, 0, label, "");
    const seen = {};
    const parts = [];
    let total = 0;
    for (let i = 0; i < facts.length && i < 32; i++) {
      const f = facts[i];
      const id = f && typeof f.id === "string" ? f.id : "";
      if (!id || seen[id]) continue;
      const w = BEHAVIOR_FACT_WEIGHTS[id];
      if (!(w > 0)) continue;
      seen[id] = true;
      total += w;
      const mf = BEHAVIOR_FACT_MSG[id];
      if (typeof mf === "function") parts.push(mf());
    }
    if (!(total > 0) || !parts.length) return mk(false, 0, label, "");
    if (total > BEHAVIOR_FACT_CAP) total = BEHAVIOR_FACT_CAP;
    return mk(true, total, label, joinM(parts, "SEP_SEMI"));
  }
  var ALL = [
    { id: "domainImpersonation", fn: detSpoof },
    { id: "icpMissing", fn: detIcpMissing },
    { id: "icpStolen", fn: detIcpStolen },
    { id: "codeEngineering", fn: detCodeEngineering },
    { id: "linkAnalysis", fn: detLinkAnalysis },
    { id: "crossDomainDownload", fn: detCrossDomainDownload },
    { id: "blacklistedPayload", fn: detBlacklistedPayload },
    { id: "domainAge", fn: detDomainAge },
    { id: "lowQuality", fn: detLowQuality },
    { id: "execDownload", fn: detDirectExec },
    { id: "cloudDiskDist", fn: detCloudDisk },
    { id: "obfuscatedJs", fn: detObfuscation },
    { id: "vmDetection", fn: detVm },
    { id: "socialEngineering", fn: detSocial },
    { id: "fakeOfficial", fn: detFakeOfficial },
    { id: "redirectIframe", fn: detRedirect },
    { id: "noahKit", fn: detNoahKit },
    { id: "downloadRedirector", fn: detDownloadRedirector },
    { id: "runtimeDownload", fn: detRuntimeDownload },
    { id: "domainStructure", fn: detSuspiciousTld },
    { id: "brandedExe", fn: detBrandedExe },
    { id: "brandedSoftSite", fn: detBrandedSoftSite },
    { id: "badPayloadName", fn: detBadPayloadName },
    { id: "payloadNamePattern", fn: detPayloadNamePattern },
    { id: "passwordArchive", fn: detPasswordArchive },
    { id: "lureTheme", fn: detLureTheme },
    { id: "fakeUpdate", fn: detFakeUpdate },
    { id: "friendlyLinks", fn: detFriendlyLinks },
    { id: "doubleExt", fn: detDoubleExt },
    // ★ 2026-11-24：「流氓推广 / 诱导下载」专项（下载链路特征）
    { id: "jsVoidDownload", fn: detJsVoidDownload },
    { id: "scriptedDownload", fn: detScriptedDownload },
    { id: "sharedPackage", fn: detSharedPackage },
    { id: "hrefRewrite", fn: detHrefRewrite },
    { id: "brandOfficialClaim", fn: detBrandOfficialClaim },
    { id: "icpFormat", fn: detIcpFormat },
    { id: "icpPlaceholder", fn: detIcpPlaceholder },
    { id: "blackhatFingerprint", fn: detBlackhatFingerprint },
    { id: "antiDeveloper", fn: detAntiDeveloper },
    { id: "thirdPartyWrapper", fn: detThirdPartyWrapper },
    // ★ 2026-12-23：临时对象存储桶（阿里云 OSS）投递维度；放末尾以便使用前序维度已写入的 features 判背景分
    { id: "tempObjectBucket", fn: detectTempBucket },
    // ★ 2026-12-27：被动行为事实（只读 data.behaviorFacts；缺省时静默）
    { id: "behaviorEvidence", fn: detBehavior }
  ];
  function analyze(data, options) {
    options = options || {};
    const enabled = options.enabled || {};
    const { warn, danger } = thresholds(options.sensitivity);
    data = data || {};
    data.hostname = data.hostname || location.hostname || "";
    data._spoofCache = void 0;
    const _proto = (data.protocol || location.protocol || "").toLowerCase();
    if (_proto && _proto !== "http:" && _proto !== "https:") {
      return {
        score: 0,
        level: "safe",
        detected: false,
        official: false,
        spoof: null,
        skip: "protocol",
        reasons: [{ label: M("LBL_LOCAL_PAGE"), detail: M("DOM_SUSPICIOUS_TLD_10", { p0: _proto }), weight: 0 }],
        features: {},
        threshold: danger
      };
    }
    const _host = (data.hostname || "").toLowerCase().replace(WWW_RE, "");
    if (_host === "localhost" || _host === "127.0.0.1" || _host === "[::1]" || _host.endsWith(".localhost")) {
      return {
        score: 0,
        level: "safe",
        detected: false,
        official: true,
        spoof: null,
        skip: "localhost",
        reasons: [{ label: M("LBL_LOCAL_DEV"), detail: M("DOM_SUSPICIOUS_TLD_09"), weight: 0 }],
        features: {},
        threshold: danger
      };
    }
    if (isCloudException(data.hostname)) {
      return {
        score: 0,
        level: "safe",
        detected: false,
        official: true,
        spoof: null,
        skip: "cloudException",
        reasons: [listReason("cloudException", 0)],
        features: {},
        threshold: danger
      };
    }
    const _pageUrl = data.url || (typeof location !== "undefined" && location ? location.href : "");
    const _cloudBadPath = matchCloudBadUrl(_pageUrl);
    if (isKnownBad(data.hostname) || _cloudBadPath) {
      const _fromCloud = !!_cloudBadPath || isCloudBad(data.hostname);
      return {
        score: 100,
        level: "danger",
        detected: true,
        official: false,
        spoof: null,
        reasons: [listReason(_cloudBadPath ? "cloudBlackPath" : _fromCloud ? "cloudBlack" : "builtinBlack", 100)],
        features: { knownBad: true },
        threshold: danger
      };
    }
    const _cloudWhitePath = matchCloudWhiteUrl(_pageUrl);
    const _hostedUc = isHostedUserContent(data.hostname, _pageUrl);
    data._hostedUc = _hostedUc;
    const _officialHost = isOfficialDomain(data.hostname);
    if (_cloudWhitePath || _officialHost && !_hostedUc && _officialExitConfirmed(data)) {
      const _cloudWhite = isCloudOfficial(data.hostname);
      const _key = _cloudWhitePath ? "cloudWhitePath" : _cloudWhite ? "cloudWhite" : "builtinWhite";
      return {
        score: 0,
        level: "safe",
        detected: false,
        official: true,
        spoof: null,
        skip: _key,
        reasons: [listReason(_key, 0)],
        features: {},
        threshold: danger
      };
    }
    const _ftSuffix = _fullyTrustedSuffix(data.hostname);
    if (_ftSuffix) {
      return {
        score: 0,
        level: "safe",
        detected: false,
        official: true,
        spoof: null,
        skip: "trustedSuffix",
        reasons: [{ label: M("LBL_TRUSTED_SUFFIX"), detail: M("DOM_TRUSTED_SUFFIX_16", { p0: _ftSuffix }), weight: 0 }],
        features: {},
        threshold: danger
      };
    }
    data._lowerHtml = (data.html || "").toLowerCase();
    data._titleHtmlLower = ((data.title || "") + " " + (data.html || "")).toLowerCase();
    const _scriptsArr = data.scripts || [];
    data._joinedScripts = _scriptsArr.join("\n");
    data._joinedScriptsLower = data._joinedScripts.toLowerCase();
    const _icpGoodNow = _icpTrustedSite(data);
    const _icpBypassWeak = _icpGoodNow && !getBrandSignal(data);
    const _claimsAnyBrand = _titleClaimsAnyBrand(data.title);
    const _oldDomain = typeof data.domainAgeDays === "number" && data.domainAgeDays > 365;
    const _trustedRefs = _hasTrustedExternalRef(data);
    const _trustedProfilePre = !_claimsAnyBrand && (_oldDomain || _icpGoodNow || _trustedRefs);
    let score = 0;
    const reasons = [];
    const features = {};
    let _ageDiscount = null;
    const _halveIdx = [];
    const _dimReason = {};
    for (const cat of ALL) {
      if (enabled[cat.id] === false) continue;
      if (_icpBypassWeak && ICP_TRUSTED_SKIP.has(cat.id)) continue;
      const _tempBucketRiskBg = !!(features.domainImpersonation || features.domainAge || features.icpStolen || features.icpFormat || features.blackhatFingerprint || features.passwordArchive || features.scriptedDownload || features.payloadNamePattern || features.badPayloadName);
      let r;
      try {
        r = cat.fn(data, { riskBg: _tempBucketRiskBg }) || { hit: false, weight: 0, label: cat.id, detail: "" };
      } catch (e) {
        r = { hit: false, weight: 0, label: cat.id, detail: "" };
      }
      if (r.hit && options.weights && typeof options.weights[cat.id] === "number") {
        r.weight = _scaleDimWeight(cat.id, r.weight, options.weights[cat.id]);
      }
      if (cat.id !== "behaviorEvidence") features[cat.id] = r.hit && r.weight > 0 && !r.soft;
      else if (r.hit && r.weight > 0 && !r.soft) features[cat.id] = true;
      if (r.hit) {
        if (cat.id === "domainAge" && r.weight < 0) {
          _ageDiscount = r;
        } else {
          const _ri = reasons.length;
          score += r.weight;
          const _ro = { label: r.label, detail: r.detail, weight: r.weight };
          reasons.push(_ro);
          _dimReason[cat.id] = _ro;
          if (TRUST_PROFILE_HALVE.has(cat.id)) _halveIdx.push(_ri);
        }
      }
      if (cat.id === "obfuscatedJs" && r.hit) data._obfuscationHit = true;
      if (cat.id === "vmDetection" && r.hit) data._vmHit = true;
    }
    const _strongNBeforeProfile = FEATURE_STRONG.filter((id) => features[id]).length;
    const _trustedProfile = _trustedProfilePre && _strongNBeforeProfile === 0;
    if (_trustedProfile && _halveIdx.length) {
      for (const _ri of _halveIdx) {
        const _ow = reasons[_ri].weight;
        const _nw = Math.ceil(_ow / 2);
        if (_nw < _ow) {
          reasons[_ri].weight = _nw;
          score -= _ow - _nw;
        }
      }
    }
    const _textCtx = !!(features.domainImpersonation || features.crossDomainDownload || features.icpMissing || features.icpStolen || features.icpFormat || features.domainAge);
    if (!_textCtx) {
      if (data._socialStrong) data._socialStrong = false;
      for (const _id of TEXT_SOFT_IDS) {
        const ro = _dimReason[_id];
        if (ro && ro.weight > 0) {
          score -= ro.weight;
          ro.weight = 0;
          ro._drop = true;
          features[_id] = false;
        }
      }
    }
    const _p2Groups = [
      { ids: CODE_QUALITY_IDS, cap: CODE_QUALITY_CAP },
      { ids: DL_CHAIN_IDS, cap: DL_CHAIN_CAP },
      { ids: TEMP_BUCKET_IDS, cap: TEMP_BUCKET_CAP },
      { ids: TEXT_SOFT_IDS, cap: TEXT_SOFT_CAP }
    ].concat(EVIDENCE_SHARED_GROUPS);
    for (const g of _p2Groups) {
      if (options.weights && g.ids.some((id) => typeof options.weights[id] === "number")) continue;
      const _objs = [];
      for (const id of g.ids) {
        const ro = _dimReason[id];
        if (ro && !ro._drop && ro.weight > 0) _objs.push(ro);
      }
      if (_objs.length) score -= _capDimGroup(_objs, g.cap);
    }
    (function _capTempBucketNoCross() {
      const _tr = _dimReason["tempObjectBucket"];
      if (!_tr || _tr._drop || !(_tr.weight > 0)) return;
      const _base = score - _tr.weight;
      let _cap = score;
      if (_base < warn && score >= warn) _cap = warn - 1;
      else if (_base < danger && score >= danger) _cap = danger - 1;
      if (_cap < score) {
        const _cut = score - _cap;
        _tr.weight = Math.max(0, _tr.weight - _cut);
        score = _cap;
      }
    })();
    if (_ageDiscount) {
      const _strongN = FEATURE_STRONG.filter((id) => features[id]).length;
      if (_strongN === 0) {
        score += _ageDiscount.weight;
        reasons.push({ label: _ageDiscount.label, detail: _ageDiscount.detail, weight: _ageDiscount.weight });
      } else {
        reasons.push({
          label: M("LBL_AGE_DISCOUNT_VOID"),
          weight: 0,
          detail: M("DOM_SUSPICIOUS_TLD_08", { p0: _strongN })
        });
      }
    }
    if (score < 0) score = 0;
    let level = "safe";
    if (score >= danger) level = "danger";
    else if (score >= warn) level = "warn";
    const STRONG = FEATURE_STRONG, MEDIUM = FEATURE_MEDIUM, WEAK = FEATURE_WEAK;
    const cfg = comboConfig(options.sensitivity);
    const strongHits = STRONG.filter((id) => features[id]);
    const hardHits = FEATURE_HARD.filter((id) => features[id]);
    const mediumHits = MEDIUM.filter((id) => features[id] && id !== "tempObjectBucket" && id !== "thirdPartyWrapper");
    const weakHits = WEAK.filter((id) => features[id]);
    const otherCount = mediumHits.length + weakHits.length;
    if (level !== "danger") {
      let escalated = false, detail = "";
      if (hardHits.length >= cfg.hardToDanger) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_07", { p0: hardHits.join("/") });
      } else if (strongHits.length >= cfg.strongToDanger) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_07", { p0: strongHits.join("/") });
      } else if (strongHits.length >= 1 && otherCount >= cfg.strongPlusOther) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_06", { p0: strongHits.join("/") });
      } else if (!_trustedProfile && mediumHits.length >= cfg.mediumToDanger) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_05", { p0: mediumHits.join("/") });
      } else if (!_trustedProfile && weakHits.length >= cfg.weakToDanger) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_04", { p0: weakHits.join("/") });
      } else if (!_trustedProfile && features.icpMissing && weakHits.length >= cfg.icpPlusWeak) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_03");
      } else if (cfg.useDownloadSocial && (features.execDownload || features.cloudDiskDist || features.brandedExe || features.passwordArchive) && // ⚠️ 2026-08-30：原先这里用 features.socialEngineering（只要命中任意社工词），
      // 导致「有下载按钮 + 页面有'限时/福利/验证码'等常见营销词」的正规软件站被判死。
      // 改为只认「强诱导话术」（qq群/客服微信/安全账户/破解/激活工具等）。
      (data._socialStrong || features.fakeOfficial || features.lureTheme || features.fakeUpdate)) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_02");
      } else if (cfg.useFakeSocial && features.fakeOfficial && data._socialStrong) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_01");
      } else if (cfg.useScriptLure && features.scriptedDownload && features.jsVoidDownload && (features.antiDeveloper || features.fakeOfficial || features.obfuscatedJs || data._socialStrong)) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_14");
      } else if (cfg.useBlackhatDl && features.blackhatFingerprint && (features.scriptedDownload || features.jsVoidDownload || features.execDownload || features.cloudDiskDist || features.brandedExe || features.passwordArchive)) {
        escalated = true;
        detail = M("DOM_SUSPICIOUS_TLD_15");
      }
      if (escalated) {
        level = "danger";
        const _bump = Math.max(0, danger - score);
        if (_bump > 0) score = danger;
        reasons.push({ label: M("LBL_COMBO_ESCALATED"), detail: catM([detail, M("DOM_SUSPICIOUS_TLD_16")]), weight: _bump, combo: true });
      }
    }
    const _finalReasons = reasons.filter((r) => r && !r._drop);
    return {
      score,
      level,
      detected: level === "danger",
      official: false,
      spoof: getSpoof(data),
      trustedPlatform: isTrustedPlatform(data.hostname),
      reasons: _finalReasons,
      features,
      threshold: danger
    };
  }
  var CATEGORIES = [
    { id: "domainImpersonation", label: M("LBL_SPOOF"), weight: 45, desc: M("DSC_DOMAIN_IMPERSONATION") },
    // perHit = 每出现 1 处 +4 分，weight = 上限 16 分（4 处封顶）
    { id: "fakeOfficial", label: M("LBL_FAKE_OFFICIAL"), weight: 16, perHit: 4, desc: M("DSC_FAKE_OFFICIAL") },
    { id: "brandOfficialClaim", label: M("LBL_BRAND_OFFICIAL_CLAIM"), weight: 20, desc: M("DSC_BRAND_OFFICIAL_CLAIM") },
    { id: "icpMissing", label: M("LBL_ICP_MISSING"), weight: 18, desc: M("DSC_ICP_MISSING") },
    { id: "icpFormat", label: M("LBL_ICP_FORMAT"), weight: 12, desc: M("DSC_ICP_FORMAT") },
    { id: "icpPlaceholder", label: M("LBL_ICP_PLACEHOLDER"), weight: 30, desc: M("DSC_ICP_PLACEHOLDER") },
    { id: "icpStolen", label: M("LBL_ICP_STOLEN"), weight: 55, desc: M("DSC_ICP_STOLEN") },
    // ★ 2026-12-23：临时对象存储桶（阿里云 OSS）投递维度（上限 26 = 形态 8 + key 8 + 背景 10）
    { id: "tempObjectBucket", label: M("LBL_TEMP_OBJECT_BUCKET"), weight: 26, desc: M("DSC_TEMP_OBJECT_BUCKET") },
    /* 2026-12-14：旧值 50 是 2026-10-27 那次重写之前的口径，检测器早已封顶 24
       （占比 +16、外链分散再 +8），设置页却一直写着 50 —— 用户按 50 理解「这一项最多值 50」，
       实际最多只给 24。旧行保留：
       { id: 'linkAnalysis', label: M('LBL_LINK_ANALYSIS'), weight: 50, desc: M('DSC_LINK_ANALYSIS') }, */
    { id: "linkAnalysis", label: M("LBL_LINK_ANALYSIS"), weight: 24, desc: M("DSC_LINK_ANALYSIS") },
    { id: "cloudDiskDist", label: M("LBL_CLOUD_DISK"), weight: 30, desc: M("DSC_CLOUD_DISK_DIST") },
    { id: "passwordArchive", label: M("LBL_PASSWORD_ARCHIVE_B"), weight: 26, desc: M("DSC_PASSWORD_ARCHIVE") },
    // perHit = 单价（每条 +10），weight = 上限（2 条封顶 20）；perHit 只作元信息（说明文案与后续界面用），引擎不读它
    { id: "crossDomainDownload", label: M("LBL_CROSS_DOMAIN_DOWNLOAD"), weight: 20, perHit: 10, desc: M("DSC_CROSS_DOMAIN_DOWNLOAD") },
    { id: "blacklistedPayload", label: M("LBL_BLACKLISTED_PAYLOAD"), weight: 45, desc: M("DSC_BLACKLISTED_PAYLOAD") },
    { id: "redirectIframe", label: M("LBL_REDIRECT"), weight: 12, desc: M("DSC_REDIRECT_IFRAME") },
    { id: "domainAge", label: M("LBL_DOMAIN_AGE"), weight: 60, desc: M("DSC_DOMAIN_AGE") },
    { id: "codeEngineering", label: M("LBL_CODE_ENGINEERING"), weight: 28, desc: M("DSC_CODE_ENGINEERING") },
    { id: "lowQuality", label: M("LBL_LOW_QUALITY"), weight: 18, desc: M("DSC_LOW_QUALITY") },
    { id: "execDownload", label: M("LBL_EXEC_DOWNLOAD"), weight: 12, desc: M("DSC_EXEC_DOWNLOAD") },
    { id: "noahKit", label: M("LBL_NOAH_KIT"), weight: 50, desc: M("DSC_NOAH_KIT") },
    { id: "downloadRedirector", label: M("LBL_DOWNLOAD_REDIRECTOR"), weight: 45, desc: M("DSC_DOWNLOAD_REDIRECTOR") },
    { id: "runtimeDownload", label: M("LBL_RUNTIME_DOWNLOAD"), weight: 50, desc: M("DSC_RUNTIME_DOWNLOAD") },
    { id: "domainStructure", label: M("LBL_DOMAIN_STRUCTURE"), weight: 20, desc: M("DSC_DOMAIN_STRUCTURE") },
    // 旧（2026-12-22 P0 前，上限 40）：
    // { id: 'brandedExe', label: M('LBL_BRANDED_EXE'), weight: 40, desc: M('DSC_BRANDED_EXE') },
    { id: "brandedExe", label: M("LBL_BRANDED_EXE"), weight: 20, desc: M("DSC_BRANDED_EXE") },
    { id: "brandedSoftSite", label: M("LBL_BRANDED_SOFT_SITE"), weight: 10, desc: M("DSC_BRANDED_SOFT_SITE") },
    { id: "badPayloadName", label: M("LBL_BAD_PAYLOAD_NAME"), weight: 45, desc: M("DSC_BAD_PAYLOAD_NAME") },
    { id: "payloadNamePattern", label: M("LBL_PAYLOAD_NAME_PATTERN"), weight: 40, desc: M("DSC_PAYLOAD_NAME_PATTERN") },
    { id: "doubleExt", label: M("LBL_DOUBLE_EXT"), weight: 30, desc: M("DSC_DOUBLE_EXT") },
    { id: "socialEngineering", label: M("LBL_SOCIAL"), weight: 24, desc: M("DSC_SOCIAL_ENGINEERING") },
    { id: "lureTheme", label: M("LBL_LURE_THEME"), weight: 28, desc: M("DSC_LURE_THEME") },
    { id: "fakeUpdate", label: M("LBL_FAKE_UPDATE"), weight: 22, desc: M("DSC_FAKE_UPDATE") },
    { id: "friendlyLinks", label: M("LBL_FRIENDLY_LINKS"), weight: 30, desc: M("DSC_FRIENDLY_LINKS") },
    // ★ 2026-11-24：以下 8 项聚焦「诱导下载 / 灰产推广站」的**投递机制**特征
    //   （主观文案类与纯 SEO 类规则不收录）。
    { id: "jsVoidDownload", label: M("LBL_JS_VOID_DOWNLOAD"), weight: 18, desc: M("DSC_JS_VOID_DOWNLOAD") },
    { id: "scriptedDownload", label: M("LBL_SCRIPTED_DOWNLOAD"), weight: 34, desc: M("DSC_SCRIPTED_DOWNLOAD") },
    { id: "sharedPackage", label: M("LBL_SHARED_PACKAGE"), weight: 26, desc: M("DSC_SHARED_PACKAGE") },
    { id: "hrefRewrite", label: M("LBL_HREF_REWRITE"), weight: 20, desc: M("DSC_HREF_REWRITE") },
    { id: "blackhatFingerprint", label: M("LBL_BLACKHAT_FINGERPRINT"), weight: 45, desc: M("DSC_BLACKHAT_FINGERPRINT") },
    { id: "obfuscatedJs", label: M("LBL_OBFUSCATED_JS"), weight: 30, desc: M("DSC_OBFUSCATED_JS") },
    // 旧（2026-12-22 校准前）：{ id: 'vmDetection', label: M('LBL_VM_DETECTION'), weight: 35, desc: M('DSC_VM_DETECTION') },
    // 新：中档可疑线 40，单条 VM/沙箱探测也应达到可疑线（35 差 5 分永远停在 safe）
    { id: "vmDetection", label: M("LBL_VM_DETECTION"), weight: 40, desc: M("DSC_VM_DETECTION") },
    { id: "antiDeveloper", label: M("LBL_ANTI_DEVELOPER"), weight: 20, desc: M("DSC_ANTI_DEVELOPER") },
    // ★ 2026-12-24：第三方下载器/软件市场代装（品牌落地页，不声称官方；不参与组合升级）
    { id: "thirdPartyWrapper", label: M("LBL_THIRD_PARTY_WRAPPER"), weight: 40, desc: M("DSC_THIRD_PARTY_WRAPPER") },
    // ★ 2026-12-27：被动行为事实（脚本自动点击 / 分阶段壳页 / 运行时取链绑定 / 诱导点击）
    { id: "behaviorEvidence", label: M("LBL_BEHAVIOR_EVIDENCE"), weight: 40, desc: M("DSC_BEHAVIOR_EVIDENCE") }
  ];
  var _CAT_BY_ID = (function() {
    const m = {};
    for (const c of CATEGORIES) m[c.id] = c;
    return m;
  })();
  function _scaleDimWeight(id, raw, target) {
    const base = (_CAT_BY_ID[id] || {}).weight;
    if (!(base > 0) || typeof raw !== "number" || typeof target !== "number") return target;
    const v = Math.round(raw * target / base);
    return raw < 0 ? -Math.abs(v) : v;
  }

  // src/domain/net/host.js
  function stripWww(host) {
    return String(host || "").replace(/^www\./, "");
  }
  var SECOND_LEVEL_SUFFIXES = [
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "co.uk",
    "com.au",
    "com.tw",
    "co.jp"
  ];
  function registrableDomain(host) {
    if (!host) return "";
    const h = stripWww(String(host).toLowerCase());
    const parts = h.split(".");
    if (parts.length <= 2) return h;
    if (parts.length >= 3 && SECOND_LEVEL_SUFFIXES.indexOf(parts.slice(-2).join(".")) !== -1) {
      return parts.slice(-3).join(".");
    }
    return parts.slice(-2).join(".");
  }

  // src/data/partner-scope.js
  var PARTNER_LIMITS = {
    penalty: 45,
    // 未收录 → 风险分 +45（仅在仿冒语境下、且无足够正向证据时）
    trustReduce: 12,
    // 白名单可信降分上限（仅 fresh + 非 danger + 双源正证）
    freshDays: 30,
    // 名单更新日距今 ≤30 天：可用于「可信降分」
    maxAgeDays: 180,
    // 超过：整份名单不再参与任何判定（避免过期白名单变成漏报源）
    minPositiveSources: 2
    // 双源正证：至少两项彼此独立的本地正向证据
  };
  var PARTNER_DENY_APEXES = [
    // 共享托管 / 用户内容平台
    "github.io",
    "githubusercontent.com",
    "gitlab.io",
    "gitee.io",
    "bitbucket.io",
    "vercel.app",
    "now.sh",
    "netlify.app",
    "netlify.com",
    "pages.dev",
    "workers.dev",
    "herokuapp.com",
    "herokussl.com",
    "appspot.com",
    "web.app",
    "firebaseapp.com",
    "glitch.me",
    "surge.sh",
    "fly.dev",
    "onrender.com",
    "render.com",
    "railway.app",
    "replit.dev",
    "replit.app",
    "repl.co",
    "deno.dev",
    "neocities.org",
    "blogspot.com",
    "blogger.com",
    "wordpress.com",
    "tumblr.com",
    "wixsite.com",
    "wix.com",
    "weebly.com",
    "squarespace.com",
    "medium.com",
    "substack.com",
    "notion.site",
    "notion.so",
    "telegraph.ph",
    // 云存储 / CDN / 基础设施根域
    "cloudfront.net",
    "amazonaws.com",
    "azurewebsites.net",
    "azureedge.net",
    "cloudapp.net",
    "aliyuncs.com",
    "myqcloud.com",
    "qcloud.com",
    "qiniudn.com",
    "bcebos.com",
    "upyun.com",
    "upaiyun.com",
    "cdn77.org",
    "fastly.net",
    "akamaized.net",
    "akamai.net",
    "cloudflare.com",
    "cloudflare.net",
    "cloudflare-dns.com",
    "googleapis.com",
    "gstatic.com",
    "googleusercontent.com",
    "fbcdn.net",
    "googlevideo.com",
    "googletagmanager.com",
    "domaincontrol.com",
    // 短链
    "bit.ly",
    "bitly.com",
    "t.co",
    "tinyurl.com",
    "tiny.cc",
    "goo.gl",
    "ow.ly",
    "is.gd",
    "v.gd",
    "rebrand.ly",
    "cutt.ly",
    "shorturl.at",
    "s.id",
    "t.cn",
    "url.cn",
    "dwz.cn",
    "suo.im",
    "mrw.so",
    "sourl.cn",
    "b23.tv",
    // 免费动态域名 / 隧道
    "ddns.net",
    "duckdns.org",
    "no-ip.org",
    "no-ip.com",
    "dynu.net",
    "hopto.org",
    "zapto.org",
    "dyndns.org",
    "freeddns.org",
    "ngrok.io",
    "ngrok-free.app",
    "trycloudflare.com",
    "localhost.run",
    "loca.lt",
    "serveo.net"
  ];

  // src/domain/intel/partner-list.js
  var _BARE_PUBLIC_SUFFIXES = [
    "com.cn",
    "net.cn",
    "org.cn",
    "gov.cn",
    "edu.cn",
    "ac.cn",
    "co.uk",
    "com.au",
    "com.tw",
    "co.jp",
    "co.kr",
    "com.hk"
  ];
  function partnerHostKey(raw) {
    let h = String(raw == null ? "" : raw).trim().toLowerCase();
    if (!h || h.length > 253) return "";
    if (h.indexOf("://") !== -1 || h.indexOf("/") !== -1 || h.indexOf("*") !== -1) return "";
    h = stripWww(h);
    if (h.endsWith(".")) h = h.slice(0, -1);
    if (!h || h.indexOf("..") !== -1 || h.endsWith("-") || h.startsWith("-")) return "";
    if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(h)) return "";
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)) return "";
    return h;
  }
  function partnerScopeAllows(raw) {
    const h = partnerHostKey(raw);
    if (!h) return false;
    for (let i = 0; i < PARTNER_DENY_APEXES.length; i++) {
      const d = PARTNER_DENY_APEXES[i];
      if (h === d || h.endsWith("." + d)) return false;
    }
    const reg = registrableDomain(h);
    if (!reg || reg.indexOf(".") === -1) return false;
    if (_BARE_PUBLIC_SUFFIXES.indexOf(h) !== -1 || _BARE_PUBLIC_SUFFIXES.indexOf(reg) !== -1) return false;
    return true;
  }
  function preparePartnerEntries(entries) {
    const seen = /* @__PURE__ */ new Set();
    const out = [];
    const dropped = { invalid: 0, scope: 0, duplicate: 0, nonstring: 0 };
    if (!Array.isArray(entries)) return { domains: out, dropped };
    for (let i = 0; i < entries.length; i++) {
      const raw = entries[i];
      if (typeof raw !== "string") {
        dropped.nonstring++;
        continue;
      }
      const k = partnerHostKey(raw);
      if (!k) {
        dropped.invalid++;
        continue;
      }
      if (!partnerScopeAllows(k)) {
        dropped.scope++;
        continue;
      }
      const reg = registrableDomain(k);
      if (!reg || reg.indexOf(".") === -1) {
        dropped.invalid++;
        continue;
      }
      if (seen.has(reg)) {
        dropped.duplicate++;
        continue;
      }
      seen.add(reg);
      out.push(reg);
    }
    return { domains: out, dropped };
  }
  function partnerAgeDays(meta, nowMs) {
    const m = meta || {};
    const v = String(m.updated || m.version || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    const t = Date.parse(v + "T00:00:00Z");
    if (!isFinite(t)) return null;
    const now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
    return Math.max(0, Math.floor((now - t) / 864e5));
  }
  function partnerFreshness(ageDays) {
    if (typeof ageDays !== "number" || !isFinite(ageDays) || ageDays < 0) return "expired";
    if (ageDays <= PARTNER_LIMITS.freshDays) return "fresh";
    if (ageDays <= PARTNER_LIMITS.maxAgeDays) return "stale";
    return "expired";
  }
  function evaluatePartnerSignal(input) {
    const x = input || {};
    const miss = function(gates2) {
      return { kind: "none", delta: 0, code: "", gates: gates2 };
    };
    if (x.member !== true && x.member !== false) return miss(["no_signal"]);
    if (x.knownBad) return miss(["known_bad"]);
    if (!x.scopeOk) return miss(["scope"]);
    const fresh = x.freshness;
    const pos = typeof x.positiveSources === "number" && isFinite(x.positiveSources) ? x.positiveSources : 0;
    const gates = [];
    if (x.member === false) {
      if (fresh !== "fresh" && fresh !== "stale") gates.push("expired");
      if (!x.brandContext) gates.push("no_brand_context");
      if (pos >= PARTNER_LIMITS.minPositiveSources) gates.push("sufficient_positive");
      if (gates.length) return miss(gates);
      return { kind: "penalize", delta: PARTNER_LIMITS.penalty, code: "PARTNER_UNLISTED", gates: [] };
    }
    if (fresh === "expired") gates.push("expired");
    else if (fresh !== "fresh") gates.push("stale");
    if (x.level === "danger") gates.push("danger");
    else if (x.level !== "warn") gates.push("not_warn");
    if (pos < PARTNER_LIMITS.minPositiveSources) gates.push("insufficient_positive");
    if (gates.length) return miss(gates);
    return { kind: "trust", delta: -PARTNER_LIMITS.trustReduce, code: "PARTNER_TRUSTED", gates: [] };
  }

  // src/i18n/legacy-sfdt.js
  function SFDT(zh, en) {
    try {
      var l = "";
      if (typeof window !== "undefined" && typeof window.__sfLang === "function") l = window.__sfLang();
      else if (typeof self !== "undefined" && self.SFBG && self.SFBG.lang) l = self.SFBG.lang;
      return isEnglish(l) ? en : zh;
    } catch (e) {
      return zh;
    }
  }

  // src/i18n/narrate.js
  var MISSING = (code) => "[" + code + "]";
  function narrate(node, lang, table) {
    const L = lang || currentLang();
    const T = table || {};
    if (node == null) return "";
    if (typeof node === "string") return node;
    if (typeof node === "number" || typeof node === "boolean") return String(node);
    if (Array.isArray(node)) return node.map((n) => narrate(n, L, T)).join("");
    if (!node || node.$m !== 1) return String(node);
    if (node.code === "@pick") {
      const pz = node.params || {};
      const v = isEnglish(L) ? pz.en : pz.zh;
      return v == null ? "" : String(v);
    }
    if (node.code === "@join") {
      const sep = narrate(node.params.sep, L, T);
      const parts = node.params.parts || [];
      return parts.map((p) => narrate(p, L, T)).filter((s) => s !== "").join(sep);
    }
    const entry = T[node.code];
    if (!entry) return MISSING(node.code);
    const tpl = entry[L] != null ? entry[L] : entry[DEFAULT_LANG];
    if (tpl == null) return MISSING(node.code);
    if (typeof tpl === "function") {
      const p = {};
      const raw = node.params || {};
      for (const k of Object.keys(raw)) p[k] = narrate(raw[k], L, T);
      return String(tpl(p, raw, L));
    }
    return String(tpl);
  }
  function narrateReason(r, lang, table) {
    if (!r) return r;
    const out = Object.assign({}, r);
    out.label = narrate(r.label, lang, table);
    out.detail = narrate(r.detail, lang, table);
    return out;
  }
  function narrateReasons(list, lang, table) {
    return (list || []).map((r) => narrateReason(r, lang, table));
  }

  // src/domain/behavior/index.js
  var MAX_EVENTS = 256;
  var MAX_DT = 6e4;
  var HIDDEN_CLICK_INSERT_MS = 600;
  var SHELL_MAX_ELEMENTS = 50;
  var SHELL_MAX_TEXT = 250;
  var SHELL_INJECT_WINDOW_MS = 8e3;
  var BIND_WINDOW_MS = 2e3;
  var SHADOW_DELAY_MS = 1500;
  var SHADOW_TOGGLE_WINDOW_MS = 3e3;
  var NAV_CHAIN_WINDOW_MS = 3e3;
  var RESOURCE_TYPES = { fetch: 1, xmlhttprequest: 1, script: 1, iframe: 1, other: 1 };
  var STRUCT_CN_SUFFIX_RE = /\.(?:com|net|org|gov|edu|ac)\.cn$|\.hl\.cn$/;
  var STRUCT_PROMO_TOKENS = " official guanfang guanwang xiazai download down setup install pc win mac for free zh zhcn chinese china gf gw app apps soft cloud pro plus ";
  function _structRisk(host, official) {
    const h = String(host || "").toLowerCase().replace(/^www\./, "").replace(/:\d+$/, "");
    if (!h || h.indexOf(".") === -1) return null;
    const labels = h.split(".");
    const cnSuffix = STRUCT_CN_SUFFIX_RE.test("." + h);
    const mainLabel = cnSuffix ? labels[labels.length - 3] || "" : labels[labels.length - 2] || "";
    const cnHyphen = !!(cnSuffix && mainLabel && mainLabel.indexOf("-") !== -1);
    let randomLabel = false;
    let hyphenAffix = false;
    for (let i = 0; i < labels.length - 1; i++) {
      const l = labels[i];
      if (l.length >= 14 && /^[a-z0-9]+$/.test(l)) {
        let d = 0, a = 0;
        for (let j = 0; j < l.length; j++) {
          const c = l.charCodeAt(j);
          if (c >= 48 && c <= 57) d++;
          else if (c >= 97 && c <= 122) a++;
        }
        if (d >= 4 && a >= 4) randomLabel = true;
      }
      if (l.indexOf("-") !== -1) {
        const parts = l.split("-");
        for (let k = 0; k < parts.length; k++) {
          if (parts[k] && STRUCT_PROMO_TOKENS.indexOf(" " + parts[k] + " ") !== -1) {
            hyphenAffix = true;
            break;
          }
        }
      }
    }
    if (!cnHyphen && !randomLabel && !hyphenAffix) return null;
    return { cnHyphen, randomLabel, hyphenAffix, official: !!official, labelLen: mainLabel.length };
  }
  function _num(v) {
    return typeof v === "number" && isFinite(v) ? v : -1;
  }
  function _dt(ev) {
    const t = ev ? _num(ev.dt) : -1;
    return t < 0 ? -1 : Math.min(t, MAX_DT);
  }
  function _isObj(v) {
    return !!(v && typeof v === "object");
  }
  function _clickTarget(ev) {
    return _isObj(ev) && _isObj(ev.target) ? ev.target : null;
  }
  function _isClick(ev) {
    return ev && ev.kind === "click";
  }
  function _isDlClick(ev) {
    const t = _clickTarget(ev);
    return !!t && _isClick(ev) && t.isDownload === true;
  }
  function _isDomInsert(ev) {
    return ev && ev.kind === "dom_insert" && _isObj(ev.delta);
  }
  function _isResource(ev) {
    return ev && ev.kind === "resource" && _isObj(ev.resource);
  }
  function _resourceUsable(ev) {
    if (!_isResource(ev)) return false;
    const r = ev.resource;
    const typ = String(r.initiatorType || "").toLowerCase();
    if (!RESOURCE_TYPES[typ]) return false;
    const ext = String(r.ext || "").toLowerCase();
    if (typ === "script" && ext && ext !== "js" && ext !== "mjs" && ext !== "json") return false;
    return true;
  }
  function _isShellBase(b) {
    if (!_isObj(b)) return false;
    if (_num(b.at) < 0) return false;
    if (_num(b.dlEntries) !== 0) return false;
    const elems = _num(b.elements);
    const text = _num(b.textLen);
    return elems >= 0 && elems < SHELL_MAX_ELEMENTS || text >= 0 && text < SHELL_MAX_TEXT;
  }
  function _isOfficialCtx(ctx) {
    return !!(ctx && (ctx.isOfficialHost === true || ctx.isTrustedHost === true));
  }
  function evaluateBehaviorTrace(trace, ctx) {
    const out = { facts: [], shadow: [] };
    try {
      let add = function(list, seenMap, id, evidence) {
        if (!id || seenMap[id]) return;
        seenMap[id] = true;
        list.push({ id, evidence: evidence || {} });
      }, addFact = function(id, evidence) {
        add(facts, seen, id, evidence);
      }, addShadow = function(id, evidence) {
        add(shadow, seenShadow, id, evidence);
      };
      if (!_isObj(trace) || !Array.isArray(trace.events)) return out;
      const facts = out.facts;
      const shadow = out.shadow;
      const seen = {};
      const seenShadow = {};
      const evs = [];
      for (let i = 0; i < trace.events.length && evs.length < MAX_EVENTS; i++) {
        const ev = trace.events[i];
        if (!_isObj(ev) || typeof ev.kind !== "string") continue;
        const t = _dt(ev);
        if (t < 0) continue;
        evs.push(ev);
        if (evs.length === MAX_EVENTS) break;
      }
      const clicks = evs.filter(_isClick);
      const dlClicks = clicks.filter(_isDlClick);
      const base = _isObj(trace.baseline) ? trace.baseline : null;
      const shellBase = _isShellBase(base);
      const official = _isOfficialCtx(ctx);
      const apiProbes = ctx && Array.isArray(ctx.apiProbes) ? ctx.apiProbes : [];
      for (let i = 0; i < dlClicks.length; i++) {
        const ev = dlClicks[i];
        if (ev.trust !== false) continue;
        const t = _clickTarget(ev);
        if (!t || t.isDownload !== true) continue;
        const hidden = t.hidden === true;
        const filed = _num(t.insertedAgoMs);
        const fresh = filed >= 0 && filed <= HIDDEN_CLICK_INSERT_MS;
        const tiny = t.tiny === true;
        if (!hidden && !fresh && !tiny) continue;
        addFact("BEH_LOW_GESTURE_DOWNLOAD", { dt: _dt(ev), hidden, fresh });
        break;
      }
      if (!official) {
        for (let i = 0; i < clicks.length; i++) {
          const ev = clicks[i];
          if (ev.trust !== true) continue;
          const t = _clickTarget(ev);
          if (!t) continue;
          if (t.dlText !== true || t.isDownload !== true) continue;
          addFact("BEH_LURE_CLICK", { dt: _dt(ev) });
          break;
        }
      }
      if (shellBase) {
        const baseAt = _num(base.at);
        for (let i = 0; i < evs.length; i++) {
          const ev = evs[i];
          if (!_isDomInsert(ev)) continue;
          const dt = _dt(ev);
          if (dt < baseAt) continue;
          if (_num(ev.delta.dlAnchors) <= 0) continue;
          if (dt - baseAt > SHELL_INJECT_WINDOW_MS) continue;
          addFact("BEH_SHELL_TO_DOWNLOAD", { dt, shellText: Math.max(0, _num(base.textLen)), dlAnchors: _num(ev.delta.dlAnchors) });
          break;
        }
      }
      let apiProbeHit = false;
      for (let i = 0; i < apiProbes.length; i++) {
        const p = apiProbes[i];
        if (!_isObj(p) || p.hasDlLink !== true) continue;
        if (/\/api\.php(?:[?#]|$)/i.test(String(p.url || ""))) {
          apiProbeHit = true;
          break;
        }
      }
      if (!apiProbeHit) {
        for (let i = 0; i < evs.length; i++) {
          const r = evs[i];
          if (!_resourceUsable(r)) continue;
          const rdt = _dt(r);
          let hit = "";
          for (let j = i + 1; j < evs.length; j++) {
            const ev = evs[j];
            const dt = _dt(ev);
            if (dt < rdt) continue;
            if (dt - rdt > BIND_WINDOW_MS) break;
            if (_isDlClick(ev) && ev.trust === false) {
              hit = "click";
              break;
            }
            if (_isDomInsert(ev) && _num(ev.delta.dlAnchors) > 0 && shellBase) {
              hit = "inject";
              break;
            }
          }
          if (hit) {
            addFact("BEH_RUNTIME_LINK_BIND", { dt: rdt, via: hit, initiator: String(r.resource.initiatorType || "").slice(0, 16) });
            break;
          }
        }
      }
      if (_isObj(base)) {
        const baseAt = _num(base.at);
        if (baseAt >= 0) {
          for (let i = 0; i < evs.length; i++) {
            const ev = evs[i];
            const dt = _dt(ev);
            if (dt - baseAt < SHADOW_DELAY_MS) continue;
            const risk = _isDomInsert(ev) && _num(ev.delta.dlAnchors) > 0 || _isDlClick(ev) || _isClick(ev) && _clickTarget(ev) && _clickTarget(ev).dlText === true && _clickTarget(ev).isDownload === true;
            if (!risk) continue;
            addShadow("BEH_DELAYED_ACTIVATION", { dt, delayMs: dt - baseAt });
            break;
          }
        }
      }
      const toggleEvs = evs.filter(function(ev) {
        return ev && (ev.kind === "visibility" || ev.kind === "blur" || ev.kind === "focus");
      });
      if (toggleEvs.length >= 2) {
        for (let i = 0; i < toggleEvs.length; i++) {
          const t0 = _dt(toggleEvs[i]);
          for (let j = i + 1; j < toggleEvs.length; j++) {
            if (_dt(toggleEvs[j]) - t0 > SHADOW_TOGGLE_WINDOW_MS) break;
          }
          let riskAfter = false;
          for (let j = 0; j < evs.length; j++) {
            const ev = evs[j];
            const dt = _dt(ev);
            if (dt <= t0 || dt - t0 > SHADOW_TOGGLE_WINDOW_MS) continue;
            if (_isDomInsert(ev) && _num(ev.delta.dlAnchors) > 0 || _isDlClick(ev)) {
              riskAfter = true;
              break;
            }
          }
          if (riskAfter) {
            addShadow("BEH_CLOAK_TOGGLE", { dt: t0, toggles: toggleEvs.length });
            break;
          }
        }
      }
      for (let i = 0; i < evs.length; i++) {
        const ev = evs[i];
        if (_isDlClick(ev)) {
          const t = _clickTarget(ev);
          if (t && t.sameSite === false) {
            addShadow("BEH_OFFSITE_NAV", { dt: _dt(ev), trust: ev.trust === true, via: "click" });
            break;
          }
        }
        if (ev.kind === "form_submit" && ev.sameSite === false) {
          addShadow("BEH_OFFSITE_NAV", { dt: _dt(ev), trust: ev.trust === true, via: "form" });
          break;
        }
      }
      if (Array.isArray(trace.navChain) && trace.navChain.length >= 2) {
        const chain = trace.navChain.filter(function(x) {
          return _isObj(x) && _num(x.dt) >= 0;
        });
        if (chain.length >= 2) {
          const lastDt = _dt(chain[chain.length - 1]);
          let k = chain.length - 1;
          while (k > 0 && lastDt - _dt(chain[k - 1]) <= NAV_CHAIN_WINDOW_MS) k--;
          const hops = chain.length - k;
          if (hops >= 2) {
            addShadow("BEH_REDIRECT_CHAIN", { dt: _dt(chain[k]), hops, spanMs: lastDt - _dt(chain[k]) });
          }
        }
      }
      const _host = ctx && typeof ctx.host === "string" ? ctx.host : "";
      if (_host) {
        const sr = _structRisk(_host, official);
        if (sr) addShadow("BEH_STRUCT_RISK", sr);
      }
    } catch (e) {
      return { facts: [], shadow: [] };
    }
    return out;
  }

  // src/i18n/catalog/facts.js
  var BRAND_EN_LATIN = {
    "火绒": "huorong",
    "火绒安全": "huorong",
    "火绒安全软件": "huorong",
    "火绒安全论坛": "huorong",
    "微信": "wechat",
    "微信支付": "wechatpay",
    "企业微信": "wecom",
    "支付宝": "alipay",
    "淘宝": "taobao",
    "天猫": "tmall",
    "京东": "jd",
    "腾讯": "tencent",
    "腾讯会议": "tencentmeeting",
    "钉钉": "dingtalk",
    "飞书": "feishu",
    "向日葵": "sunlogin",
    "向日葵远程控制": "sunlogin",
    "百度": "baidu",
    "搜狗": "sogou",
    "金山毒霸": "duba",
    "金山办公": "wps",
    "金山文档": "wps",
    "图吧": "tbtool",
    "图吧工具箱": "tbtool",
    "迅雷": "xunlei",
    "夸克": "quark",
    "火狐": "firefox",
    "火狐浏览器": "firefox",
    "谷歌浏览器": "chrome",
    "谷歌": "google",
    "网易云音乐": "cloudmusic",
    "酷狗音乐": "kugou"
  };
  function _brandEn(v) {
    const s = String(v == null ? "" : v);
    if (!/[\u3400-\u9fff]/.test(s)) return s;
    return BRAND_EN_LATIN[s] || s;
  }
  var FACTS = {
    // ── CERT ──
    CERT_DOMAIN_AGE_01: {
      zh_CN: (p) => `域名已注册 ${p.p0} 天，风险下调`,
      en_US: (p) => `Registered ${p.p0} days ago — risk lowered`
    },
    CERT_DOMAIN_AGE_02: {
      zh_CN: (p) => `域名注册时间不足 30 天（${p.p0} 天），新注册域名是银狐/钓鱼网站的高频特征`,
      en_US: (p) => `Registered less than 30 days ago (${p.p0} days); newly registered domains are a common trait of Silver Fox / phishing sites`
    },
    // ── DL ──
    DL_HREF_REWRITE_01: {
      zh_CN: (p) => `${p.p0} 个「下载」链接的 href 在页面加载后被脚本从占位值改写为真实地址（点击前才确定投递目标）`,
      en_US: (p) => `The href of ${p.p0} "download" link(s) is rewritten from a placeholder to the real address after page load (the delivery target is only decided at click time)`
    },
    DL_SHARED_PACKAGE_02: {
      zh_CN: (p) => `${p.p0} 个不同平台的 ${p.p1} 个下载按钮指向同一个安装包「${p.p2}」（正规分发不会用一个包冒充多平台）`,
      en_US: (p) => `${p.p1} download buttons across ${p.p0} platforms all point to the same installer "${p.p2}" (legitimate distribution does not pass one package off as several platforms)`
    },
    // ★ 2026-12-24：多平台入口共用同一无参数下载端点（品牌仿冒语境）
    DL_SHARED_PACKAGE_03: {
      zh_CN: (p) => `${p.p0} 个不同平台的 ${p.p1} 个下载按钮共用同一个无参数下载端点「${p.p2}」（集中端点按请求头/参数决定投递物，静态看不到真实载荷）`,
      en_US: (p) => `${p.p1} download buttons across ${p.p0} platforms share the same parameter-less download endpoint "${p.p2}" (a central endpoint decides the payload at request time, invisible to static scans)`
    },
    DL_SCRIPTED_DOWNLOAD_03: {
      zh_CN: (p) => `脚本内集中定义了下载地址「${p.p0}」，页面各按钮共用这一个不带文件名的端点（真实载荷由服务端按参数投递，静态扫描看不到）`,
      en_US: (p) => `The script centrally defines the download address "${p.p0}", and every button shares this one filename-less endpoint (the server picks the payload by parameter, so static scanning sees nothing)`
    },
    DL_JS_VOID_DOWNLOAD_04: {
      zh_CN: (p) => `${p.p0} 个「下载」按钮使用 javascript:void(0)/# 占位，真实下载地址由脚本在运行时写入（点击前无法看到投递目标）`,
      en_US: (p) => `${p.p0} "download" button(s) use a javascript:void(0)/# placeholder; the real address is written at runtime (the delivery target is invisible before clicking)`
    },
    DL_DOUBLE_EXT_05: {
      zh_CN: (p) => `下载链接「${p.p0}」使用双扩展名伪装（银狐常用文档/压缩包外衣藏可执行）`,
      en_US: (p) => `Download link "${p.p0}" uses a double extension (Silver Fox hides executables behind document / archive names)`
    },
    DL_PASSWORD_ARCHIVE_06: { zh_CN: "压缩包文件头已确认加密（或格式无法判定时页面附有「解压密码」线索），银狐常用加密压缩包规避杀软查杀", en_US: 'The archive header confirms encryption (or the format is undetermined and the page shows an "unzip password" cue); Silver Fox often uses encrypted archives to evade antivirus' },
    DL_PAYLOAD_NAME_PATTERN_07: {
      zh_CN: (p) => ` 等 ${p.p0} 个`,
      en_US: (p) => ` and ${p.p0} in total`
    },
    DL_PAYLOAD_NAME_PATTERN_08: { zh_CN: "中文诱饵命名", en_US: "Chinese lure name" },
    DL_PAYLOAD_NAME_PATTERN_09: { zh_CN: "纯随机串命名", en_US: "random-string name" },
    DL_PAYLOAD_NAME_PATTERN_10: { zh_CN: "双扩展名伪装", en_US: "double-extension disguise" },
    DL_PAYLOAD_NAME_PATTERN_11: { zh_CN: "与 Windows 系统进程同名", en_US: "same name as a Windows system process" },
    DL_BAD_PAYLOAD_NAME_12: {
      zh_CN: (p) => `下载链接文件名「${p.p0}」符合银狐木马化安装包命名规律（如 仿冒VPN/加速器安装包） 等`,
      en_US: (p) => `Download filename "${p.p0}" follows the naming pattern of Silver Fox trojanised installers (e.g. fake VPN / accelerator installers)`
    },
    DL_BAD_PAYLOAD_NAME_13: {
      zh_CN: (p) => `下载链接指向已知银狐木马化安装包「${p.p0}」（样本静态分析确认的投递物文件名）`,
      en_US: (p) => `A download link points to a known Silver Fox trojanised installer "${p.p0}" (filename confirmed by static sample analysis)`
    },
    DL_CLOUD_DISK_14: { zh_CN: "页面脚本将下载地址重定向到网盘域名", en_US: "Page scripts redirect the download address to a cloud-drive domain" },
    DL_CLOUD_DISK_15: {
      zh_CN: (p) => `检测到 ${p.p0} 个网盘跳转链接`,
      en_US: (p) => `${p.p0} cloud-drive redirect link(s) detected`
    },
    DL_DIRECT_EXEC_16: {
      zh_CN: (p) => `发现 ${p.p0} 个压缩包直链`,
      en_US: (p) => `${p.p0} direct archive link(s)`
    },
    DL_DIRECT_EXEC_17: {
      // ★ 2026-12-23：可信下载平台由「豁免」改为「降权」—— 混合页里这些链接不再零分，
      //   而是按可信平台小幅计分（纯可信页见 DL_DIRECT_EXEC_TRUSTED_28/29）。
      zh_CN: (p) => `，另有 ${p.p0} 个指向可信分发平台（按可信平台降权计分）`,
      en_US: (p) => `; another ${p.p0} point to trusted distribution platforms (scored at reduced weight)`
    },
    DL_DIRECT_EXEC_18: { zh_CN: "（含下载话术）", en_US: " (with download wording)" },
    DL_DIRECT_EXEC_19: {
      zh_CN: (p) => `发现 ${p.p0} 个 .exe 直链`,
      en_US: (p) => `${p.p0} .exe direct link(s)`
    },
    DL_DIRECT_EXEC_20: { zh_CN: "页面内容近乎为空，却只提供一个 .exe 直链（空壳投递页典型形态）", en_US: "The page is almost empty yet offers a single .exe direct link (a typical shell delivery page)" },
    DL_DIRECT_EXEC_21: {
      zh_CN: (p) => `发现 ${p.p0} 个具备投递特征的可执行文件直链（已跳过全部豁免）`,
      en_US: (p) => `${p.p0} executable direct link(s) with delivery traits (all exemptions skipped)`
    },
    DL_CROSS_DOMAIN_DOWNLOAD_23: {
      zh_CN: (p) => `发现 ${p.p0} 个第三方域名承载下载/可执行入口`,
      en_US: (p) => `${p.p0} third-party domain(s) serve download / executable entries`
    },
    // ★ 2026-12-27（DEVELOP5 P2）：常规导航标签被劫持到同一外部安装包
    DL_EXT_PKG_ABUSE_01: {
      zh_CN: (p) => `帮助/文档/关于等 ${p.p0} 种导航标签共 ${p.p1} 处均指向同一外部安装包（${p.p2}）`,
      en_US: (p) => `${p.p0} kinds of navigation labels (help/docs/about, ${p.p1} occurrences) all point to the same external installer (${p.p2})`
    },
    // ★ 2026-12-23（对齐原版「可信下载平台只降权」）：可信分发平台的跨域下载按 3 分/个降权计分
    DL_CROSS_DOMAIN_DOWNWEIGHT_27: {
      zh_CN: (p) => `其中 ${p.p0} 个为可信分发平台（降权计分）`,
      en_US: (p) => `${p.p0} of them are trusted distribution platforms (scored at reduced weight)`
    },
    // ★ 2026-12-23：纯可信下载平台直链的软信号文案（只加分、不进强/中风险组合升级）
    DL_DIRECT_EXEC_TRUSTED_28: {
      zh_CN: (p) => `发现 ${p.p0} 个指向可信分发平台的 .exe 直链（只降权计分，不参与组合升级）`,
      en_US: (p) => `${p.p0} .exe direct link(s) on trusted distribution platforms (reduced-weight score only, no combo escalation)`
    },
    DL_DIRECT_EXEC_TRUSTED_29: {
      zh_CN: (p) => `发现 ${p.p0} 个指向可信分发平台的压缩包直链（只降权计分，不参与组合升级）`,
      en_US: (p) => `${p.p0} archive direct link(s) on trusted distribution platforms (reduced-weight score only, no combo escalation)`
    },
    DL_LINK_ANALYSIS_24: { zh_CN: "；", en_US: "; " },
    DL_LINK_ANALYSIS_25: {
      zh_CN: (p) => `外链分散到 ${p.p0} 个外部域名（交付页特征）`,
      en_US: (p) => `outbound links spread across ${p.p0} external domains (typical of delivery pages)`
    },
    DL_LINK_ANALYSIS_26: {
      zh_CN: (p) => `下载/可执行入口 ${p.p0} 个，占本站链接 ${p.p1}%`,
      en_US: (p) => `${p.p0} download / executable entries, ${p.p1}% of this site's links`
    },
    // ── DOM ──
    DOM_SUSPICIOUS_TLD_01: { zh_CN: "同时使用假冒官方话术与社工话术，判定为具有较高风险", en_US: "fake-official wording combined with social-engineering wording; rated high risk" },
    DOM_SUSPICIOUS_TLD_02: { zh_CN: "存在下载分发入口且页面含社工/假冒/诱饵话术，判定为具有较高风险", en_US: "download delivery entries plus social-engineering / fake-official / bait wording; rated high risk" },
    DOM_SUSPICIOUS_TLD_03: { zh_CN: "国内无备案且多项弱可疑特征叠加，判定为具有较高风险", en_US: "no ICP filing plus several weak suspicious features; rated high risk" },
    DOM_SUSPICIOUS_TLD_04: {
      zh_CN: (p) => `多项弱可疑特征叠加（${p.p0}），判定为具有较高风险`,
      en_US: (p) => `several weak suspicious features combined (${p.p0}); rated high risk`
    },
    DOM_SUSPICIOUS_TLD_05: {
      zh_CN: (p) => `多项中风险特征叠加（${p.p0}），判定为具有较高风险`,
      en_US: (p) => `several medium-risk features combined (${p.p0}); rated high risk`
    },
    DOM_SUSPICIOUS_TLD_06: {
      zh_CN: (p) => `强特征（${p.p0}）叠加其他可疑信号，判定为具有较高风险`,
      en_US: (p) => `strong features (${p.p0}) combined with other suspicious signals; rated high risk`
    },
    DOM_SUSPICIOUS_TLD_07: {
      zh_CN: (p) => `命中银狐强特征（${p.p0}），判定为具有较高风险`,
      en_US: (p) => `matched Silver Fox strong features (${p.p0}); rated high risk`
    },
    DOM_SUSPICIOUS_TLD_08: {
      /* 旧（2026-12-22 P1 前，p1 还写着「N 项中风险特征」）：
      zh_CN: (p) => `域名注册年限较长，但本页已命中 ${p.p0} 项高置信恶意特征与 ${p.p1} 项中风险特征 —— 老域名不作为信任依据（长期投递站 / 被接管老站 / 过期抢注域名均属常见）`,
      en_US: (p) => `The domain is old, but this page matches ${p.p0} high-confidence malicious feature(s) and ${p.p1} medium-risk feature(s) — domain age is not a reason to trust it (long-running delivery sites, hijacked old sites and expired-then-snapped domains are all common)`, */
      zh_CN: (p) => `域名注册年限较长，但本页已命中 ${p.p0} 项高置信恶意特征 —— 老域名不作为信任依据（长期投递站 / 被接管老站 / 过期抢注域名均属常见）`,
      en_US: (p) => `The domain is old, but this page matches ${p.p0} high-confidence malicious feature(s) — domain age is not a reason to trust it (long-running delivery sites, hijacked old sites and expired-then-snapped sites are all common)`
    },
    DOM_SUSPICIOUS_TLD_09: { zh_CN: "localhost / 127.0.0.1 本地回环地址，跳过银狐检测", en_US: "localhost / 127.0.0.1 loopback address; Silver Fox checks skipped" },
    DOM_SUSPICIOUS_TLD_10: {
      zh_CN: (p) => `非 http(s) 协议（${p.p0}），跳过银狐检测`,
      en_US: (p) => `non-http(s) protocol (${p.p0}); Silver Fox checks skipped`
    },
    DOM_SUSPICIOUS_TLD_11: {
      zh_CN: (p) => `补强后分值由 ${p.p0} 变为 ${p.p1}（${p.p2}${p.p3}），属同类证据的量变而非新证据，沿用首次判定「${p.p4}」`,
      en_US: (p) => `After enrichment the score moved from ${p.p0} to ${p.p1} (${p.p2}${p.p3}); this is more of the same evidence rather than new evidence, so the first verdict "${p.p4}" stands`
    },
    DOM_SUSPICIOUS_TLD_12: { zh_CN: "域名含无语义随机字符串段", en_US: "Domain contains a meaningless random string segment" },
    DOM_SUSPICIOUS_TLD_13: {
      zh_CN: (p) => `域名使用廉价/免费 TLD(.${p.p0})`,
      en_US: (p) => `Domain uses a cheap / free TLD (.${p.p0})`
    },
    // ★ 2026-12-27（DEVELOP5 P2）：下载链接目标为公网 IP
    DOM_IP_HOST_DOWNLOAD_01: {
      zh_CN: (p) => `下载链接直指公网 IP（${p.p0}）`,
      en_US: (p) => `Download link points directly to a public IP address (${p.p0})`
    },
    // ★ 2026-12-22 P0：阈值抬到 95 后，两类「机制组合」仍应直接判危（不靠裸分堆到 95）
    DOM_SUSPICIOUS_TLD_14: { zh_CN: "脚本集中下载地址 + 占位下载按钮 + 反调试/假冒官方话术，判定为具有较高风险", en_US: "central download endpoint via script plus placeholder download buttons and anti-debug / fake-official wording; rated high risk" },
    DOM_SUSPICIOUS_TLD_15: { zh_CN: "命中黑产基础设施指纹，且页面存在下载分发入口，判定为具有较高风险", en_US: "known grey-market infrastructure fingerprint combined with a download distribution entry; rated high risk" },
    // ★ 2026-12-26：组合信号升级只在原分数未到判危线时补足差额（weight 已显示在理由上）。
    //   补一句说明，避免用户把前面各小项与这条 +N 当作重复相加。
    DOM_SUSPICIOUS_TLD_16: {
      zh_CN: "；注：以上各小项已计入基础分，本行所列仅为补足到判危线的差额，不会重复累加",
      en_US: "; note: the items above are already included in the base score — the points on this line only top up to the danger threshold and are not counted again"
    },
    // ★ 2026-12-22 P1：完全信任后缀（政府 / 教育 / 科研）跳过全部评分
    DOM_TRUSTED_SUFFIX_16: {
      zh_CN: (p) => `域名属于完全信任后缀（.${p.p0}），整后缀不参与评分`,
      en_US: (p) => `Domain belongs to a fully trusted suffix (.${p.p0}); all scoring is skipped`
    },
    DOM_ANTI_DEVELOPER_14: { zh_CN: "、", en_US: ", " },
    DOM_ANTI_DEVELOPER_16: { zh_CN: "拦截 F12", en_US: "F12 blocked" },
    DOM_ANTI_DEVELOPER_17: { zh_CN: "禁用右键菜单", en_US: "right-click menu disabled" },
    DOM_ANTI_DEVELOPER_18: { zh_CN: "debugger 死循环", en_US: "infinite debugger loop" },
    DOM_FRIENDLY_LINKS_19: {
      zh_CN: (p) => `页脚「友情链接」区块含 ${p.p0} 个与本站品牌无关的大牌外链（${p.p1}），疑似批量模板站/钓鱼伪装`,
      en_US: (p) => `The footer "friendly links" block holds ${p.p0} big-brand outbound links unrelated to this site (${p.p1}) — likely a mass-produced template site or phishing disguise`
    },
    DOM_VM_20: {
      zh_CN: (p) => `内联脚本在读取运行环境指纹的同时判断「${p.p0}」（虚拟机/沙箱探测，银狐 loader 强特征）`,
      en_US: (p) => `Inline script reads runtime fingerprints while probing for "${p.p0}" (VM / sandbox detection, a strong Silver Fox loader trait)`
    },
    DOM_VM_21: { zh_CN: "内联脚本含虚拟机/沙箱探测代码（银狐 loader 强特征）", en_US: "Inline script contains VM / sandbox detection code (a strong Silver Fox loader trait)" },
    DOM_VM_22: { zh_CN: "内联脚本含已知恶意/落地载荷特征", en_US: "Inline script contains known malicious / payload traits" },
    DOM_OBFUSCATION_23: { zh_CN: "内联脚本含 JS 混淆/打包特征", en_US: "Inline script contains JS obfuscation / packing traits" },
    DOM_CODE_ENGINEERING_24: { zh_CN: "；", en_US: "; " },
    DOM_CODE_ENGINEERING_25: {
      zh_CN: (p) => `含 ${p.p0} 个 iframe 但 DOM 简单`,
      en_US: (p) => `contains ${p.p0} iframe(s) but the DOM is simple`
    },
    DOM_CODE_ENGINEERING_26: { zh_CN: "JS 已命中混淆特征", en_US: "the JS already matches obfuscation patterns" },
    DOM_CODE_ENGINEERING_27: { zh_CN: "全部逻辑塞入单个超大内联脚本且无外部脚本分离（打包/混淆迹象）", en_US: "all logic crammed into one oversized inline script with no external files (packed / obfuscated)" },
    DOM_CODE_ENGINEERING_28: { zh_CN: "全为内联脚本（无外部脚本分离）", en_US: "all scripts are inline, nothing separated into external files" },
    DOM_CODE_ENGINEERING_29: {
      zh_CN: (p) => `资源引用极少(${p.p0}个)且页面结构简单`,
      en_US: (p) => `very few resource references (${p.p0}) with a simple page structure`
    },
    DOM_CODE_ENGINEERING_30: { zh_CN: "页面结构极简且几乎无脚本", en_US: "extremely simple page structure with almost no scripts" },
    DOM_CODE_ENGINEERING_31: {
      zh_CN: (p) => `DOM 极简(${p.p0})且无主流框架`,
      en_US: (p) => `minimal DOM (${p.p0}) with no mainstream framework`
    },
    DOM_LOW_QUALITY_32: { zh_CN: "；", en_US: "; " },
    DOM_LOW_QUALITY_33: { zh_CN: "页面几乎无任何资源引用却直推可执行下载", en_US: "almost no resource references, yet an executable download is pushed directly" },
    DOM_LOW_QUALITY_34: { zh_CN: "极简页面却包含下载/跳转链接", en_US: "a minimal page that still contains download / redirect links" },
    DOM_LOW_QUALITY_35: {
      zh_CN: (p) => `emoji 密度异常(${p.p0}‰)且正文短`,
      en_US: (p) => `abnormal emoji density (${p.p0}‰) with short body text`
    },
    DOM_LOW_QUALITY_36: { zh_CN: "结构简单且未使用主流前端框架", en_US: "simple structure with no mainstream front-end framework" },
    DOM_LOW_QUALITY_37: {
      zh_CN: (p) => `页面元素极少(${p.p0})且几乎无任何资源引用`,
      en_US: (p) => `very few elements (${p.p0}) and almost no resource references`
    },
    // ── ICP ──
    ICP_ICP_FORMAT_01: { zh_CN: "数字为连号顺子", en_US: "the digits are a consecutive run" },
    ICP_ICP_FORMAT_02: { zh_CN: "数字全部相同", en_US: "all digits are identical" },
    ICP_ICP_FORMAT_03: {
      zh_CN: (p) => `备案流水号仅 ${p.p0} 位（法定为 8~10 位）`,
      en_US: (p) => `the filing serial has only ${p.p0} digits (8–10 required)`
    },
    ICP_ICP_STOLEN_05: {
      zh_CN: (p) => `页面展示备案号「${p.p0}」，但权威备案库查询显示本域名并无任何备案记录 —— 该备案号不属于本站，属盗用他人备案伪装合规（钓鱼站典型手法）`,
      en_US: (p) => `The page shows the ICP number "${p.p0}", but the authoritative registry has no record for this domain — that number belongs to someone else, borrowed to fake compliance (a typical phishing trick)`
    },
    ICP_ICP_STOLEN_06: { zh_CN: "（页脚挂官方备案查询入口，声明已备案）", en_US: "(the footer links to the official ICP lookup, claiming registration)" },
    /* 2026-12-14：旧文案是「该站点疑似面向国内用户…」——但代码里从来没有判断过「面向谁」，
       真正的判据只有「域名以 .cn 结尾」。对全英文的境外站套这句话是事实错误，已改口径。 */
    ICP_ICP_MISSING_07: {
      zh_CN: "域名以 .cn 结尾（境内注册域名依法需要备案），但页面未找到 ICP 备案号；备案信息也可能由 JS 异步渲染或放在子页",
      en_US: "The domain ends in .cn (mainland-registered domains are required to file), but no ICP filing number was found on the page; the details may be rendered by JavaScript or kept on a subpage"
    },
    // ── INTEL ──
    INTEL_BLACKHAT_FINGERPRINT_01: { zh_CN: "、", en_US: ", " },
    INTEL_BLACKHAT_FINGERPRINT_03: { zh_CN: "noah 域名的 /api.php（银狐系取链后端）", en_US: "/api.php on a noah domain (a Silver Fox link-fetching backend)" },
    INTEL_BLACKHAT_FINGERPRINT_04: { zh_CN: "adseo.com.cn（黑产 SEO 站群服务）", en_US: "adseo.com.cn (black-hat SEO network service)" },
    INTEL_BLACKHAT_FINGERPRINT_06: { zh_CN: "引用 spst2.com 统计/推广脚本资源", en_US: "References spst2.com stats / promotion script resources" },
    // ★ 2026-12-24：外部脚本源码里引用已知恶意域名（只读扫描结果）
    INTEL_BLACKHAT_FINGERPRINT_05: {
      zh_CN: (p) => `外部脚本引用了已知恶意域名 ${p.p0}`,
      en_US: (p) => `An external script references a known malicious domain: ${p.p0}`
    },
    INTEL_NOAH_KIT_05: { zh_CN: "内联脚本含 NOAH 下载投递组件特征（运行时从多中继后端动态拉取 download_link 再触发下载，刻意规避静态 URL 检测）", en_US: "Inline script contains the NOAH download-delivery component (it pulls download_link from multiple relay backends at runtime and then triggers the download, deliberately evading static URL checks)" },
    // ── REDIR ──
    REDIR_DOWNLOAD_REDIRECTOR_01: { zh_CN: "页面近乎空白却用 JS/meta 自跳转到下载参数地址（服务端直接吐二进制附件），属银狐「瞬间下载」中转页手法", en_US: 'The page is nearly blank but self-redirects via JS/meta to a download-parameter URL (the server returns a binary attachment directly) — a Silver Fox "instant download" relay page' },
    REDIR_RUNTIME_DOWNLOAD_02: { zh_CN: "内联脚本在运行时从外部中继/配置动态取得下载链接，并创建隐藏锚点触发下载（规避静态 URL 特征检测），属银狐一类「运行时取链」投递手法", en_US: "Inline script obtains the download link from an external relay or config at runtime, then creates a hidden anchor to trigger the download (evading static URL checks) — a Silver Fox style runtime link-fetching delivery" },
    // ★ 2026-12-24：/api.php 响应含 download_link（页面世界只读观测）
    REDIR_RUNTIME_DOWNLOAD_03: {
      zh_CN: (p) => `页面 /api.php 接口响应中出现 download_link 下载地址（${p.p0}），属运行时取链投递（静态 HTML 不含该地址）`,
      en_US: (p) => `The /api.php response contains a download_link download address (${p.p0}) — runtime link fetching not present in static HTML`
    },
    REDIR_REDIRECT_03: { zh_CN: "检测到跨域 iframe 嵌套", en_US: "Cross-origin iframe embedding detected" },
    REDIR_REDIRECT_04: { zh_CN: "脚本将页面跳转到外部域名（疑似重定向注入）", en_US: "A script redirects the page to an external domain (possible redirect injection)" },
    REDIR_REDIRECT_05: { zh_CN: "页面 meta refresh 自动跳转到外部域名（疑似重定向注入）", en_US: "Meta refresh auto-redirects to an external domain (possible redirect injection)" },
    // ── SCAM ──
    SCAM_FAKE_UPDATE_01: {
      zh_CN: (p) => `页面含「${p.p0}」提示，疑似伪造更新诱导下载（银狐常用手法）`,
      en_US: (p) => `The page shows a "${p.p0}" prompt, likely a fake update lure to trigger a download (a common Silver Fox trick)`
    },
    SCAM_LURE_THEME_02: {
      zh_CN: (p) => `命中 ${p.p0} 处银狐高频投递主题（税务/稽查/补贴等），且页面含下载入口`,
      en_US: (p) => `${p.p0} high-frequency Silver Fox lure theme(s) matched (tax / audit / subsidy, etc.) and the page has download entries`
    },
    SCAM_FAKE_OFFICIAL_03: {
      zh_CN: (p) => `非官方域名却使用「${p.p0}」处官方话术`,
      en_US: (p) => `A non-official domain uses official-sounding wording ${p.p0} time(s)`
    },
    // ★ 2026-12-27（DEVELOP5 P1）：JSON-LD 交叉核对（并入 fakeOfficial 补充证据，不单独立维）
    SCAM_FAKE_OFFICIAL_JSONLD_01: {
      zh_CN: (p) => `JSON-LD 发布者自称「${p.p0}」品牌`,
      en_US: (p) => `JSON-LD publisher claims the "${p.p0}" brand`
    },
    SCAM_JSONLD_DL_SEARCH_02: {
      zh_CN: (p) => `JSON-LD 下载地址指向搜索引擎/门户（${p.p0}）`,
      en_US: (p) => `JSON-LD download URL points to a search engine / portal (${p.p0})`
    },
    SCAM_JSONLD_RATING_03: {
      zh_CN: "「JSON-LD 评分数异常夸大且正文宣称巨量用户」",
      en_US: "JSON-LD rating count is implausibly inflated alongside huge user-count claims in the text"
    },
    SCAM_SOCIAL_04: { zh_CN: "（非交付页，弱词不计分）", en_US: " (not a delivery page, so weak terms are not scored)" },
    SCAM_SOCIAL_05: {
      zh_CN: (p) => `命中强诱导话术 ${p.p0} 处、一般可疑词 ${p.p1} 处`,
      en_US: (p) => `${p.p0} strong lure phrase(s) and ${p.p1} mildly suspicious term(s) matched`
    },
    // ── SPOOF ──
    SPOOF_BRAND_OFFICIAL_CLAIM_01: { zh_CN: "；页面同时以「官方」身份自居", en_US: '; the page also presents itself as "official"' },
    SPOOF_HOSTED_CLAIM_01: {
      zh_CN: (p) => `托管页「${p.p1}」上的页面声称「${p.p0}」官方，但该主机不属于该品牌官网`,
      en_US: (p) => `The page on hosted host "${p.p1}" claims to be the official site of "${p.p0}", but this host does not belong to that brand`
    },
    SPOOF_ECT_BRAND_VARIANT_02: {
      zh_CN: (p) => `域名「${p.p0}」与品牌词「${p.p1}」编辑距离 ${p.p2}（首尾分别保留 ${p.p3}/${p.p4} 个字符，中间被替换或调换），疑似拼写变体仿冒`,
      en_US: (p) => `Domain "${p.p0}" is edit-distance ${p.p2} from the brand keyword "${p.p1}" (first ${p.p3} and last ${p.p4} characters kept, middle replaced or transposed) — likely a spelling variant`
    },
    SPOOF_ECT_BRAND_VARIANT_03: {
      zh_CN: (p) => `域名「${p.p0}」= 品牌词「${p.p1}」插入「${p.p2}」且不属于英文构词词缀，疑似字母插入式仿冒`,
      en_US: (p) => `Domain "${p.p0}" = brand keyword "${p.p1}" with "${p.p2}" inserted, which is not an English affix — likely letter-insertion impersonation`
    },
    SPOOF_ECT_BRAND_VARIANT_04: {
      zh_CN: (p) => `域名「${p.p0}」= 品牌词「${p.p1}」+「${p.p2}」（站点性质词），更像粉丝站/工具站，仅作弱信号`,
      en_US: (p) => `Domain "${p.p0}" = brand keyword "${p.p1}" + "${p.p2}" (a site-type word); this looks more like a fan or tool site, so it counts as a weak signal only`
    },
    SPOOF_ECT_BRAND_VARIANT_05: {
      zh_CN: (p) => `域名「${p.p0}」与品牌词「${p.p1}」由完全相同的字母重排而成（仅顺序不同），疑似重排式仿冒`,
      en_US: (p) => `Domain "${p.p0}" is an anagram of the brand keyword "${p.p1}" (same letters, different order) — likely anagram-style impersonation`
    },
    SPOOF_ECT_BRAND_VARIANT_06: {
      zh_CN: (p) => `域名分片拼接后与品牌词「${p.p0}」完全一致（品牌词被连字符/数字拆开书写，分片式仿冒）`,
      en_US: (p) => `Joined fragments equal the brand keyword "${p.p0}" exactly (the keyword was split with hyphens or digits — fragment-style impersonation)`
    },
    SPOOF_ECT_BRAND_VARIANT_07: {
      zh_CN: (p) => `域名分片拼接后与品牌词「${p.p0}」一致，但品牌词之外只剩站点性质词（${p.p1}），更像粉丝站/工具站而非仿冒，仅作弱信号`,
      en_US: (p) => `After joining the fragments the domain equals the brand keyword "${p.p0}", but only site-type words remain outside it (${p.p1}); this looks more like a fan or tool site than impersonation, so it counts as a weak signal only`
    },
    SPOOF_ECT_SPOOF_08: {
      zh_CN: (p) => `去连字符后「${p.p0}」含品牌词「${p.p1}」`,
      en_US: (p) => `After removing hyphens, "${p.p0}" contains the brand keyword "${p.p1}"`
    },
    SPOOF_ECT_SPOOF_09: {
      zh_CN: (p) => `域名「${p.p0}」把品牌词「${p.p1}」中的 ${p.p2} 个字母写成数字（形近读法），疑似仿冒`,
      en_US: (p) => `Domain "${p.p0}" writes ${p.p2} letter(s) of the brand keyword "${p.p1}" as look-alike digits (likely impersonation)`
    },
    SPOOF_ECT_SPOOF_10: {
      zh_CN: (p) => `域名「${p.p0}」与品牌词「${p.p1}」编辑距离 ${p.p2}（疑似 typo 仿冒）`,
      en_US: (p) => `Domain "${p.p0}" is edit-distance ${p.p2} from the brand keyword "${p.p1}" (likely a typosquat)`
    },
    SPOOF_ECT_SPOOF_11: {
      zh_CN: (p) => `品牌词「${p.p0}」在域名中重复出现 ${p.p1} 次`,
      en_US: (p) => `The brand keyword "${p.p0}" repeats ${p.p1} times in the domain`
    },
    SPOOF_ECT_SPOOF_12: {
      zh_CN: (p) => `域名标签「${p.p0}」包含品牌词「${p.p1}」`,
      en_US: (p) => `The domain label "${p.p0}" contains the brand keyword "${p.p1}"`
    },
    SPOOF_ECT_SPOOF_13: {
      zh_CN: (p) => `域名内嵌官方域「${p.p0}」且其后仍挂独立域名段（疑似仿冒）`,
      en_US: (p) => `The domain embeds the official domain "${p.p0}" and carries another domain segment after it (possible impersonation)`
    },
    SPOOF_ECT_SPOOF_14: {
      zh_CN: (p) => `域名主干「${p.p0}」等于品牌词，但「${p.p0}.${p.p1}」既不在官方域名表中、也查不到 ICP 备案 —— ${p.p1} 与品牌方官网分属不同注册局，任何人都可注册该同名域名（仿冒站典型形态）`,
      en_US: (p) => `The registrable label "${p.p0}" is the brand name itself, but "${p.p0}.${p.p1}" is neither in the official-domain table nor ICP-registered — the "${p.p1}" registry is different from the brand's own, so anyone could register this exact name (a classic impersonation pattern).`
    },
    // ── 手工补充（自动生成覆盖不到：分隔符、可空片段、拼接式句子） ──
    SEP_NONE: { zh_CN: "", en_US: "" },
    SEP_SEMI: { zh_CN: "；", en_US: "; " },
    SEP_LIST: { zh_CN: "、", en_US: ", " },
    LBL_NONE: { zh_CN: "无", en_US: "none" },
    LBL_KNOWN_SOFT: { zh_CN: "知名软件", en_US: "a well-known app" },
    DL_KIND_EXEC: { zh_CN: "可执行", en_US: "an executable" },
    DL_KIND_ARCHIVE: { zh_CN: "压缩包", en_US: "an archive" },
    DL_ETC: { zh_CN: " 等", en_US: " and others" },
    /* 旧（2026-12-22 P0 取消 78 分并分后不再使用，词条整体注释保留）：
    SPOOF_NOICP_SUFFIX: {
      zh_CN: '（该域名未找到 ICP 备案佐证）',
      en_US: ' (no ICP filing corroboration for this domain)',
    }, */
    SPOOF_SPOOF_EXACT: {
      zh_CN: (p) => `域名段「${p.p0}」精确匹配品牌词「${p.p0}」`,
      en_US: (p) => `A domain segment is exactly the brand keyword "${p.p0}"`
    },
    SPOOF_VARIANT_EMBED: {
      zh_CN: (p) => `域名「${p.p0}」中嵌有品牌词「${p.p1}」（前缀「${p.p2}」/ 后缀「${p.p3}」均为填充片段），疑似拼接式仿冒`,
      en_US: (p) => `Domain "${p.p0}" embeds the brand keyword "${p.p1}" (prefix "${p.p2}" / suffix "${p.p3}" are filler fragments) — likely concatenation-style impersonation`
    },
    DL_BLACKLISTED_PAYLOAD_MAIN: {
      zh_CN: (p) => `本页下载链接指向 ${p.p0}${p.p1} —— 该域名此前已因投递可疑文件被本扩展拦截过，属跨站复用的载荷分发域名`,
      en_US: (p) => `Download links on this page point to ${p.p0}${p.p1} — this domain was already blocked by this extension for delivering suspicious files, a payload host reused across sites`
    },
    DL_BRANDED_EXE_MAIN: {
      zh_CN: (p) => `下载链接「${p.p0}」含品牌词「${p.p1}」且为${p.p2}文件（银狐常用木马化正版软件投递）`,
      en_US: (p) => `Download link "${p.p0}" contains the brand keyword "${_brandEn(p.p1)}" and is ${p.p2} (Silver Fox commonly trojanises legitimate software)`
    },
    DL_BRANDED_SOFT_MAIN: {
      zh_CN: (p) => `站点以「${p.p0}」软件名义提供下载（软件目录站常态，仅作辅助信号）`,
      en_US: (p) => `The site offers downloads under the name of "${_brandEn(p.p0)}" (normal for software directories; auxiliary signal only)`
    },
    DL_PAYLOAD_NAME_MAIN: {
      zh_CN: (p) => `下载链接文件名具备木马投递特征（${p.p0}）：${p.p1}${p.p2}`,
      en_US: (p) => `Download filenames show trojan delivery traits (${p.p0}): ${p.p1}${p.p2}`
    },
    ICP_ICP_FORMAT_MAIN: {
      zh_CN: (p) => `页面展示的备案号「${p.p0}」不符合法定格式（${p.p1}），疑似伪造/占位`,
      en_US: (p) => `The ICP number shown, "${p.p0}", is not in the legal format (${p.p1}) — likely forged or a placeholder`
    },
    ICP_ICP_PLACEHOLDER_MAIN: {
      zh_CN: (p) => `页面展示的备案号「${p.p0}」属于已知占位/演示假备案号（黑名单命中），不是真实备案`,
      en_US: (p) => `The ICP number shown, "${p.p0}", is a known placeholder/demo fake filing number (blocklist hit), not a real filing`
    },
    INTEL_BLACKHAT_MAIN: {
      zh_CN: (p) => `页面引用已知黑产基础设施：${p.p0}`,
      en_US: (p) => `The page references known black-hat infrastructure: ${p.p0}`
    },
    DOM_ANTI_DEVELOPER_MAIN: {
      zh_CN: (p) => `页面脚本针对审计操作设置障碍：${p.p0}`,
      en_US: (p) => `Page scripts obstruct inspection: ${p.p0}`
    },
    // ── 判定理由的标题（LBL_*）：设置页与浮层共用 ──
    LBL_SPOOF: { zh_CN: "域名仿冒官方品牌", en_US: "Domain impersonates an official brand" },
    LBL_TRUSTED_SUFFIX: { zh_CN: "政府/教育/科研机构信任域", en_US: "Trusted government / education / research domain" },
    LBL_SPOOF_VARIANT: { zh_CN: "域名仿冒官方品牌（拼写变体）", en_US: "Domain impersonates an official brand (spelling variant)" },
    LBL_HOSTED_IMPERSONATION: { zh_CN: "免费托管页仿冒官方品牌", en_US: "Free hosted page impersonates an official brand" },
    LBL_ICP_MISSING: { zh_CN: "缺少备案号（ICP）", en_US: "Missing ICP filing number" },
    LBL_ICP_STOLEN: { zh_CN: "盗用他人备案号", en_US: "Stolen ICP filing number" },
    LBL_LOW_QUALITY: { zh_CN: "低质量/AI生成痕迹", en_US: "Low-quality / AI-generated" },
    LBL_CODE_ENGINEERING: { zh_CN: "代码工程化低", en_US: "Low engineering effort" },
    LBL_LINK_ANALYSIS: { zh_CN: "链接分析异常", en_US: "Suspicious link profile" },
    LBL_CROSS_DOMAIN_DOWNLOAD: { zh_CN: "下载链接跨域", en_US: "Download link on another domain" },
    LBL_BLACKLISTED_PAYLOAD: { zh_CN: "指向已拦截的投递域名", en_US: "Points to an already blocked delivery domain" },
    LBL_DOMAIN_AGE: { zh_CN: "域名年龄", en_US: "Domain age" },
    LBL_NEW_DOMAIN: { zh_CN: "新注册域名", en_US: "Newly registered domain" },
    LBL_AGE_DISCOUNT: { zh_CN: "老域名减分", en_US: "Old-domain bonus" },
    LBL_EXEC_DOWNLOAD: { zh_CN: "直链可执行文件", en_US: "Direct executable link" },
    LBL_DIRECT_ARCHIVE: { zh_CN: "直链压缩包", en_US: "Direct archive link" },
    LBL_CLOUD_DISK: { zh_CN: "网盘/云盘分发", en_US: "Netdisk distribution" },
    LBL_OBFUSCATED_JS: { zh_CN: "JS 代码混淆", en_US: "Obfuscated JavaScript" },
    LBL_VM_DETECTION: { zh_CN: "沙箱探测/恶意代码", en_US: "Sandbox probing / malicious code" },
    LBL_SOCIAL: { zh_CN: "钓鱼诱导话术", en_US: "Phishing script wording" },
    LBL_FAKE_OFFICIAL: { zh_CN: "假冒官方话术", en_US: "Fake-official wording" },
    LBL_REDIRECT: { zh_CN: "重定向/注入", en_US: "Redirect / injection" },
    LBL_NOAH_KIT: { zh_CN: "NOAH 投递组件", en_US: "NOAH delivery component" },
    LBL_RUNTIME_DOWNLOAD: { zh_CN: "运行时取链投递", en_US: "Runtime link fetching" },
    LBL_DOWNLOAD_REDIRECTOR: { zh_CN: "极简自跳转下载页", en_US: "Minimal self-redirecting download page" },
    LBL_BRANDED_EXE: { zh_CN: "品牌仿冒安装包", en_US: "Brand-impersonating installer" },
    LBL_BRANDED_SOFT_SITE: { zh_CN: "品牌软件下载站", en_US: "Brand software download site" },
    LBL_BAD_PAYLOAD_NAME: { zh_CN: "已知木马化投递物", en_US: "Known trojanised payload" },
    LBL_SUSPICIOUS_INSTALLER_NAME: { zh_CN: "可疑安装包文件名", en_US: "Suspicious installer filename" },
    LBL_PAYLOAD_NAME_PATTERN: { zh_CN: "可疑载荷文件名", en_US: "Suspicious payload filename" },
    LBL_PASSWORD_ARCHIVE: { zh_CN: "密码压缩包", en_US: "Password-protected archive" },
    LBL_PASSWORD_ARCHIVE_DIST: { zh_CN: "带密码的压缩包分发", en_US: "Password-protected archive distribution" },
    LBL_PASSWORD_ARCHIVE_B: { zh_CN: "带密码压缩包", en_US: "Password-protected archive" },
    LBL_LURE_THEME: { zh_CN: "银狐诱饵主题", en_US: "Silver Fox lure theme" },
    LBL_FAKE_UPDATE: { zh_CN: "伪造更新提示", en_US: "Fake update prompt" },
    LBL_FRIENDLY_LINKS: { zh_CN: "友情链接异常", en_US: "Unusual footer links" },
    LBL_DOUBLE_EXT: { zh_CN: "双扩展名伪装", en_US: "Double-extension disguise" },
    LBL_JS_VOID_DOWNLOAD: { zh_CN: "占位下载按钮", en_US: "Placeholder download buttons" },
    LBL_SCRIPTED_DOWNLOAD: { zh_CN: "脚本集中下载地址", en_US: "Central download URL in script" },
    LBL_SHARED_PACKAGE: { zh_CN: "多平台共用同一安装包", en_US: "One installer for several platforms" },
    LBL_THIRD_PARTY_WRAPPER: { zh_CN: "第三方下载器代装", en_US: "Third-party downloader wrapper" },
    LBL_HREF_REWRITE: { zh_CN: "下载链接运行时改写", en_US: "Download links rewritten at runtime" },
    LBL_BRAND_OFFICIAL_CLAIM: { zh_CN: "品牌冒充并声明官方身份", en_US: "Brand impersonation with official claims" },
    LBL_ICP_FORMAT: { zh_CN: "备案号格式可疑", en_US: "Suspicious ICP number format" },
    LBL_ICP_PLACEHOLDER: { zh_CN: "假备案号（占位黑名单）", en_US: "Fake ICP filing number (placeholder)" },
    LBL_BLACKHAT_FINGERPRINT: { zh_CN: "黑产基础设施指纹", en_US: "Grey-market infrastructure fingerprint" },
    LBL_ANTI_DEVELOPER: { zh_CN: "反开发者/反审查", en_US: "Anti-devtools / anti-review" },
    LBL_DOMAIN_STRUCTURE: { zh_CN: "可疑域名结构", en_US: "Suspicious domain structure" },
    LBL_VERDICT_HELD: { zh_CN: "等级保持稳定", en_US: "Verdict held steady" },
    LBL_LOCAL_PAGE: { zh_CN: "本地/内部页面", en_US: "Local / internal page" },
    LBL_LOCAL_DEV: { zh_CN: "本地开发地址", en_US: "Local development address" },
    LBL_AGE_DISCOUNT_VOID: { zh_CN: "老域名减分已作废", en_US: "Old-domain bonus retired" },
    LBL_COMBO_ESCALATED: { zh_CN: "组合信号升级", en_US: "Combined signals escalated" },
    // 下载发现层的来源短标签（LBL_SRC_*）不在本表：它只被 entries/resolver.js 用，
    // 放进本表会让 46 KB 词条表被整份打进 resolver 包（每个页面多解析 44 KB，纯浪费）。
    // 见 src/i18n/catalog/src-labels.js。
    // ── 维度说明（DSC_*）：只出现在设置页「检测与拦截」 ──
    /* 旧（2026-12-22 P0 前，固定 60/78）：
    DSC_DOMAIN_IMPERSONATION: { zh_CN: '域名含品牌词/编辑距离近似，命中任意一个品牌词即加 60 分；非 .cn 站点若同时查不到备案佐证，按 78 分计（原本由「缺备案号」另计的 18 分并入，总分不变）', en_US: 'The domain contains a brand word or is close in edit distance; any brand-word hit adds 60. On non-.cn sites with no filing corroboration it counts as 78 — the 18 points that used to come from a separate “missing ICP” item, merged so the total stays the same' }, */
    // 2026-12-22 P0：仿冒分层（强 45 / 弱 10，title 未声称品牌 5），单条不再直接判危。
    DSC_DOMAIN_IMPERSONATION: { zh_CN: "域名含品牌词/编辑距离近似：强形态（typo、数字形近、段精确匹配等）加 45 分；弱形态（子串包含、短品牌词）加 10 分，页面 title 未声称品牌时只加 5 分。单条仿冒不再直接判危，需与其他可疑信号叠加", en_US: "The domain contains a brand word or is close in edit distance: strong forms (typos, digit homoglyphs, exact segment matches and the like) add 45; weak forms (substring inclusion or short brand words) add 10, or 5 when the page title does not claim the brand. A spoof alone no longer trips danger and must combine with other suspicious signals" },
    DSC_ICP_MISSING: { zh_CN: "仅对 .cn 域名判断：.cn 属境内注册、依法需要备案，页面内却找不到备案号。境外域名本来就不需要中国备案，不参与此项", en_US: "Only applies to .cn domains: .cn is a mainland registration and filing is required by law, yet the page contains no filing number. Overseas domains need no mainland filing and are not scored here" },
    DSC_ICP_STOLEN: { zh_CN: "页面展示备案号但权威备案库查无此域名记录，属于盗用他人备案号、伪装合规", en_US: "The page shows an ICP number, but the authoritative registry has no record for this domain — someone else's filing number borrowed to look compliant" },
    DSC_CODE_ENGINEERING: { zh_CN: "DOM 极简、无主流框架、外部资源极少、脚本打包异常，疑似手搓/模板站；与「低质量痕迹」合计最多 +20 分（前端渲染未完成的页面已豁免）", en_US: "Minimal DOM, no mainstream framework, almost no external assets and oddly bundled scripts — looks hand-rolled or templated; combined with low-quality traces, capped at +20 (pages still being rendered client-side are exempt)" },
    /* 2026-12-14：旧文案写「封顶 50 分」，而检测器自 2026-10-27 重写后就封顶 24（占比 +16，外链分散再 +8）。
       设置页显示的上限同步改成 24，说明改成讲清这两档怎么来的。
       旧：{ zh_CN: '外链/下载链接/重复链接/跨域分发等维度综合评分，封顶 50 分（#4 重构后链接来源增多，已下调以防误报）', en_US: 'Scored across outbound, download, duplicate and cross-domain links, capped at 50 (lowered after the #4 refactor added more link sources, to avoid false positives)' }, */
    DSC_LINK_ANALYSIS: { zh_CN: "按「下载入口占比」与「外链分散度」合成：占比 ≥30% 且至少有一个跨域 / 网盘 / 可疑命名下载入口时 +16 分，外链域名 ≥6 个再 +8 分，最多 +24 分（设置里的「权重」是这项的上限）", en_US: 'Combined from the share of download links (+16 when ≥30% and at least one cross-domain, netdisk or suspiciously named download entry) and link spread (+8 when ≥6 domains), capped at +24 (the "weight" in settings is this cap)' },
    // 2026-12-14：补上单价/上限，与 DSC_FAKE_OFFICIAL 同口径（「权重」= 上限，按比例缩放单价）
    DSC_CROSS_DOMAIN_DOWNLOAD: { zh_CN: "下载/可执行链接指向与页面不同的域名：每条 +10 分，最多 +20 分（设置里的「权重」是这项的上限）", en_US: 'A download or executable link points to a different domain than the page: +10 each, capped at +20 (the "weight" in settings is this cap)' },
    DSC_BLACKLISTED_PAYLOAD: { zh_CN: "下载链接指向此前已被拦截过的载荷域名，这是换落地页不换载荷 CDN 的典型复用特征", en_US: "The download link points to a payload domain that was blocked before — this is the typical reuse pattern of swapping landing pages while keeping the same payload CDN" },
    /* 旧（2026-12-22 P1 前）：
    DSC_DOMAIN_AGE: { zh_CN: '新注册域名 +60 分（异步 WHOIS），老域名 -20 分', en_US: 'A newly registered domain adds 60 (async WHOIS); an old domain subtracts 20' }, */
    DSC_DOMAIN_AGE: { zh_CN: "新注册域名（<30 天）+60 分（异步 WHOIS）；注册超过 365 天的老域名 -20 分（仅本页命中强证据时失效）", en_US: "A newly registered domain (<30 days) adds 60 (async WHOIS); a domain older than 365 days subtracts 20 (voided only when strong evidence is present on this page)" },
    DSC_LOW_QUALITY: { zh_CN: "DOM 极简、emoji 异常，疑似批量复制/AI 生成站；与「代码工程化低」合计最多 +20 分，前端渲染未完成的页面已豁免", en_US: "Minimal DOM and unusual emoji use — looks bulk-copied or AI-generated; combined with low code engineering, capped at +20; pages still being rendered client-side are exempt" },
    DSC_EXEC_DOWNLOAD: { zh_CN: "页面存在 .exe/.msi 直链（指向 GitHub/官方 CDN 等可信分发平台、以及内容型大站的少量安装包已豁免）", en_US: "The page links straight to .exe/.msi files (exempt when hosted on trusted distribution platforms such as GitHub or official CDNs, and for the few installers offered by large content sites)" },
    DSC_CLOUD_DISK_DIST: { zh_CN: "通过阿里云盘/百度网盘等网盘跳转分发安装包（需同时存在仿冒、无备案、带密码压缩包、诱饵话术或新域名等风险语境才计分；网盘平台本体已整体豁免）", en_US: "Installers are distributed through netdisks such as Aliyun Drive or Baidu Netdisk (scored only with a risk context such as impersonation, missing ICP filing, password-protected archive, lure wording or a newly registered domain; the netdisk sites themselves are fully exempt)" },
    DSC_OBFUSCATED_JS: { zh_CN: "内联脚本存在打包/编码混淆", en_US: "Inline scripts are bundled or obfuscated" },
    DSC_VM_DETECTION: { zh_CN: "脚本探测虚拟机/沙箱，或含已知落地载荷特征", en_US: "Scripts probe for virtual machines or sandboxes, or carry known payload signatures" },
    DSC_SOCIAL_ENGINEERING: { zh_CN: "出现「公检法/涉案/安全账户/内部通知」等诈骗剧本话术（软件站业态词与 QQ 群等社群词已降级为弱信号）；仅在存在仿冒 / 跨域分发 / 备案异常 / 新域名背景时计分，与其它文案类弱维度合计最多 +20 分", en_US: "Uses scam script lines such as “police / case involved / safe account / internal notice” (software-site and community terms were downgraded to weak signals); scored only against a background of impersonation, cross-domain distribution, filing anomaly or a new domain, and capped at +20 together with other wording-based weak dimensions" },
    /* 2026-12-14：旧文案只写「使用官方话术」，用户看到设置页「权重 16」就以为命中一次加 16 分，
       实际是每处 +4、最多 +16（1 处 → 4 分）。现在把计分方式写进说明，并把「权重」的含义说清：
       它是**上限**，改动按比例同时缩放单价与上限。
       旧：{ zh_CN: '非官方域名却使用"官方下载/安全下载"等话术', en_US: 'A non-official domain uses wording such as "official download / safe download"' }, */
    DSC_FAKE_OFFICIAL: { zh_CN: "非官方域名却使用「官方下载/安全下载」等话术：按出现处数累加，每处 +4 分、最多 +16 分（设置里的「权重」是这项的上限；调整它会按比例同时缩放单价与上限）；仅在存在仿冒 / 跨域分发 / 备案异常 / 新域名背景时计分，与其它文案类弱维度合计最多 +20 分", en_US: 'A non-official domain uses wording such as "official download / safe download": +4 per occurrence, capped at +16 (the "weight" in settings is this cap; changing it scales both the per-hit value and the cap); scored only against a background of impersonation, cross-domain distribution, filing anomaly or a new domain, and capped at +20 together with other wording-based weak dimensions' },
    DSC_REDIRECT_IFRAME: { zh_CN: "存在外部 iframe 嵌套或 meta refresh 自动跳转；第三方跨域 iframe 在正规站极常见，仅作辅助信号", en_US: "External iframe embeds or meta-refresh redirects are present; third-party cross-domain iframes are very common on legitimate sites, so this is only a supporting signal" },
    DSC_NOAH_KIT: { zh_CN: "内联脚本含 NOAH 运行时取链投递组件（通过多中继动态拉取 download_link，规避静态 URL 检测）", en_US: "Inline scripts contain the NOAH runtime link-fetching component (it pulls download_link dynamically through multiple relays to dodge static URL checks)" },
    DSC_DOWNLOAD_REDIRECTOR: { zh_CN: "空白页用 JS/meta 自跳转下载参数地址、服务端直接分发二进制附件，属于银狐木马的「瞬间下载」中转页", en_US: "A blank page that redirects itself to a parameterised download URL via JS or meta refresh, or a server that pushes a binary attachment directly — the Silver Fox “instant download” hop page" },
    DSC_RUNTIME_DOWNLOAD: { zh_CN: "内联脚本运行时从外部中继/配置动态拉取下载链接并创建隐藏锚点触发下载，与组件名/落地域名无关，通用识别此类投递手法", en_US: "Inline scripts fetch the download link from an external relay or config at runtime and trigger a download from a hidden anchor; this is detected generically, regardless of the component name or landing domain" },
    DSC_DOMAIN_STRUCTURE: { zh_CN: "使用高风险后缀或含无语义随机字符串段", en_US: "Uses a high-risk suffix or contains a random, meaningless label" },
    /* 旧：
    DSC_BRANDED_EXE: { zh_CN: '下载链接文件名含品牌词且为可执行/压缩包，银狐木马化正版软件投递', en_US: 'The downloaded filename contains a brand word and is an executable or archive — Silver Fox trojanising legitimate software' }, */
    // 2026-12-22 P0：权重 40 → 20，且不再单条判危（需与其他证据叠加）。
    DSC_BRANDED_EXE: { zh_CN: "下载链接文件名含品牌词且为可执行文件/压缩包，疑似银狐木马仿冒正版软件投递。单条不判危，需与其他证据叠加", en_US: "The downloaded filename contains a brand word and is an executable or archive — likely Silver Fox trojanising legitimate software. A single hit does not trip danger and must be combined with other evidence" },
    DSC_BRANDED_SOFT_SITE: { zh_CN: "页面以某品牌软件名义提供下载。软件目录站/工具站的正常业态，仅作堆叠时的辅助弱信号", en_US: "The page offers downloads under a branded product's name. Normal for software catalogues and tool sites; only a weak supporting signal when stacked" },
    DSC_BAD_PAYLOAD_NAME: { zh_CN: "下载链接文件名命中已知银狐木马分发包、或样本静态分析确认的 IOC", en_US: "The downloaded filename matches a known Silver Fox trojanised distribution package, or an IOC confirmed by static sample analysis" },
    DSC_PAYLOAD_NAME_PATTERN: { zh_CN: "下载文件名与 Windows 系统进程同名、双扩展名伪装、纯随机串或中文诱饵命名等正规站点不会出现的命名形态", en_US: "The filename mimics a Windows system process, hides a double extension, is a random string or uses a Chinese lure name — naming forms that legitimate sites never ship" },
    DSC_PASSWORD_ARCHIVE: { zh_CN: "直接下载的压缩包经文件头魔数校验确认格式，并按头部加密标志位判定是否加密（ZIP 等；7z/RAR5 等无法判定时辅以页面「解压密码」线索）；网盘分发链接不参与本维度", en_US: 'A directly downloadable archive is verified by its file-header magic bytes and checked for encryption flags (ZIP etc.); for formats whose flag cannot be determined (7z/RAR5 etc.) a "unzip password" cue on the page is used as supporting evidence. Cloud-drive links are not scored here' },
    DSC_LURE_THEME: { zh_CN: "页面含税务稽查/补贴/违规记录等银狐高频投递主题，且含下载入口；仅在存在仿冒 / 跨域分发 / 备案异常 / 新域名背景时计分，与其它文案类弱维度合计最多 +20 分", en_US: "The page uses frequent Silver Fox lures (tax audit, subsidies, violation records) and offers a download entry; scored only against a background of impersonation, cross-domain distribution, filing anomaly or a new domain, and capped at +20 together with other wording-based weak dimensions" },
    DSC_FAKE_UPDATE: { zh_CN: '页面含"版本过低/请更新插件"等伪造更新诱导，疑似银狐手法；仅在存在仿冒 / 跨域分发 / 备案异常 / 新域名背景时计分，与其它文案类弱维度合计最多 +20 分', en_US: 'The page shows fake update lures such as "your version is outdated / please update the plugin" — a likely Silver Fox trick; scored only against a background of impersonation, cross-domain distribution, filing anomaly or a new domain, and capped at +20 together with other wording-based weak dimensions' },
    DSC_FRIENDLY_LINKS: { zh_CN: "页脚友情链接区块含≥3个与本站品牌无关的大牌外链，疑似批量模板站/钓鱼伪装；仅在存在仿冒 / 跨域分发 / 备案异常 / 新域名背景时计分，与其它文案类弱维度合计最多 +20 分", en_US: "The footer link block holds three or more big-brand links unrelated to this site — likely a bulk template site or a phishing disguise; scored only against a background of impersonation, cross-domain distribution, filing anomaly or a new domain, and capped at +20 together with other wording-based weak dimensions" },
    DSC_DOUBLE_EXT: { zh_CN: "下载链接使用 .pdf.exe 等双扩展名伪装成文档/压缩包", en_US: "The download link uses a double extension such as .pdf.exe to look like a document or archive" },
    DSC_JS_VOID_DOWNLOAD: { zh_CN: "≥2 个「下载」按钮用 javascript:void(0)/# 占位，真实地址运行时才写入；需叠加脚本集中下载地址/运行时取链/域名仿冒才计分", en_US: "Two or more “download” buttons use javascript:void(0) or # placeholders and the real URL is written at runtime; scored only together with a central download URL, runtime link fetching or domain impersonation" },
    DSC_SCRIPTED_DOWNLOAD: { zh_CN: "脚本内定义全局下载地址变量（GLOBAL_DOWNLOAD_URL 等），全站按钮共用一个不带文件名的下载端点（需端点为跨域地址，或存在域名仿冒 / 新注册域名语境；本域 CMS 常规下载端点不再单独计分）", en_US: "Scripts define a global download URL (GLOBAL_DOWNLOAD_URL and the like) so every button on the site shares one endpoint with no filename (scored only when the endpoint is cross-domain, or with domain impersonation / a newly registered domain; an ordinary same-domain CMS download endpoint no longer scores on its own)" },
    DSC_SHARED_PACKAGE: { zh_CN: "同一个 .zip/.exe 被「≥2 个不同平台类目标签、且至少 3 个下载按钮」指向（平台类目如 Windows / macOS / Linux 等）；正规分发不会用同一个包冒充多个平台的产品", en_US: `The same .zip/.exe is pointed to by "at least 2 different platform-category labels and at least 3 download buttons" (platform categories such as Windows / macOS / Linux); legitimate distribution never ships one package as several platforms' product` },
    DSC_THIRD_PARTY_WRAPPER: { zh_CN: "页面要求先安装第三方软件市场/下载器/工具箱，再由其安装所指向的品牌软件；正规分发不会先装第三方下载器", en_US: "The page requires installing a third-party software market / downloader / toolbox first and then installing the brand software through it; legitimate distribution does not install a third-party downloader first" },
    DSC_HREF_REWRITE: { zh_CN: "≥2 个「下载」链接的 href 在加载后被脚本从占位值改写为真实地址（点击前才确定投递目标）", en_US: "Two or more download hrefs are rewritten from placeholders to real addresses after load, so the target is only decided at click time" },
    DSC_BRAND_OFFICIAL_CLAIM: { zh_CN: "域名仿冒某品牌，且页面同时以「官方网站/官方下载」身份自居；与其它文案类弱维度合计最多 +20 分", en_US: "The domain impersonates a brand while the page presents itself as the official site or official download; capped at +20 together with other wording-based weak dimensions" },
    DSC_ICP_FORMAT: { zh_CN: "页面展示的备案号不符合法定格式，疑似伪造/占位；权威库确认有备案时不判定", en_US: "The ICP number shown does not follow the legal format — likely forged or a placeholder; not flagged when the authoritative registry confirms a filing" },
    DSC_ICP_PLACEHOLDER: { zh_CN: "页面展示的备案号命中已知占位/演示假备案号黑名单；该号码不算有效备案，权威库确认确有备案时不判定", en_US: "The ICP number shown matches the known placeholder/demo fake-filing blocklist; it does not count as a valid filing and is not flagged when the authoritative registry confirms a real filing" },
    DSC_BLACKHAT_FINGERPRINT: { zh_CN: "页面引用 adseo.com.cn（黑产 SEO 站群）或 noah 域名的 /api.php（银狐系取链后端）等已知灰产基础设施", en_US: "The page references known grey-market infrastructure such as adseo.com.cn (an SEO spam network) or /api.php on noah domains (the Silver Fox link-fetching backend)" },
    DSC_ANTI_DEVELOPER: { zh_CN: "debugger 死循环、禁用右键、拦截 F12 等阻止用户审查页面的脚本；需本页有下载入口或域名仿冒才计分", en_US: "Scripts that fight inspection (debugger loops, blocked context menu, F12 interception); scored only when the page offers a download entry or impersonates a domain" },
    // ── 临时对象存储桶（阿里云 OSS）：2026-12-23，方案见 New/DEVELOP/DEVELOP2-OSS临时桶评分方案.md ──
    LBL_TEMP_OBJECT_BUCKET: { zh_CN: "临时对象存储桶", en_US: "Temporary object-storage bucket" },
    DSC_TEMP_OBJECT_BUCKET: { zh_CN: "下载入口的跳转落点在阿里云 OSS 的桶上：按桶名形态（随机串/品牌诱饵词，0–8）、对象文件名形态（0–8）与页面风险背景（4/10）累计计分，封顶 26；单条不判危，纯资源引用与已备案可信站不计", en_US: "A download entry resolves to a bucket on Alibaba Cloud OSS: scored by bucket-name form (random string / brand lure wording, 0–8), object-key form (0–8) and page risk background (4/10), capped at 26; a single hit never trips danger, and pure resource references or ICP-verified trusted sites are skipped" },
    TEMP_BUCKET_FORM_01: { zh_CN: "桶名含品牌/场景诱饵词", en_US: "bucket name contains brand or scenario lure wording" },
    TEMP_BUCKET_FORM_02: { zh_CN: "桶名为高熵随机串", en_US: "bucket name is a high-entropy random string" },
    TEMP_BUCKET_FORM_03: { zh_CN: "桶名为短随机串", en_US: "bucket name is a short random string" },
    TEMP_BUCKET_FORM_04: { zh_CN: "桶名为中性语义名", en_US: "bucket name is neutral / semantic" },
    TEMP_BUCKET_KEY_01: { zh_CN: "双扩展名/隐藏扩展名", en_US: "double or hidden extension" },
    TEMP_BUCKET_KEY_02: { zh_CN: "疑似伪装官方安装包命名", en_US: "looks like a disguised official installer name" },
    TEMP_BUCKET_KEY_03: { zh_CN: "中文/全角诱饵命名", en_US: "Chinese / full-width lure naming" },
    TEMP_BUCKET_KEY_04: { zh_CN: "括号/版本号堆叠命名", en_US: "bracket or version iteration stacking in the name" },
    TEMP_BUCKET_KEY_05: { zh_CN: "普通载荷命名", en_US: "ordinary payload name" },
    TEMP_BUCKET_BG_01: { zh_CN: "页面同时存在仿冒/新域/备案异常/黑产或载荷类证据", en_US: "the page also shows impersonation, new-domain, filing-anomaly, grey-market or payload evidence" },
    TEMP_BUCKET_BG_02: { zh_CN: "页面仅有下载入口、未见其他风险背景", en_US: "the page only offers a download entry with no other risk background" },
    DOM_TEMP_BUCKET_01: {
      zh_CN: (p) => `下载入口解析后落在 OSS 桶「${p.p0}」（${p.p1}）`,
      en_US: (p) => `The download entry resolves to OSS bucket "${p.p0}" (${p.p1})`
    },
    DOM_TEMP_BUCKET_02: {
      zh_CN: (p) => `对象文件名「${p.p0}」：${p.p1}`,
      en_US: (p) => `Object filename "${p.p0}": ${p.p1}`
    },
    DOM_TEMP_BUCKET_03: {
      zh_CN: (p) => `背景分：${p.p0}`,
      en_US: (p) => `Background score: ${p.p0}`
    },
    // ── 名单判定（LIST_*）：六类名单 + 三层例外 ──
    LBL_LIST_CLOUD_BLACK: { zh_CN: "云端黑名单", en_US: "Cloud blocklist" },
    LIST_CLOUD_BLACK_DETAIL: { zh_CN: "该域名在云端恶意域名黑名单中，已强制判定为危险并拦截。", en_US: 'This domain is on the cloud malicious-domain blacklist. It has been forced to "danger" and blocked.' },
    LBL_LIST_BUILTIN_BLACK: { zh_CN: "扩展内置黑名单", en_US: "Built-in blocklist" },
    LIST_BUILTIN_BLACK_DETAIL: { zh_CN: "该域名在扩展内置的恶意域名黑名单中，已强制判定为危险并拦截。", en_US: `This domain is on the extension's built-in malicious-domain blacklist. It has been forced to "danger" and blocked.` },
    LBL_LIST_CUSTOM_BLACK: { zh_CN: "自定义黑名单", en_US: "Custom blocklist" },
    LIST_CUSTOM_BLACK_DETAIL: { zh_CN: "该域名在自定义恶意域名黑名单中，已强制判定为危险并拦截。", en_US: 'This domain is on your custom malicious-domain blacklist. It has been forced to "danger" and blocked.' },
    LBL_LIST_CLOUD_WHITE: { zh_CN: "云端白名单", en_US: "Cloud allowlist" },
    LIST_CLOUD_WHITE_DETAIL: { zh_CN: "该域名在云端信任域名白名单中，未进入评分引擎。", en_US: "This domain is on the cloud trusted-domain whitelist. It never enters the scoring engine." },
    LBL_LIST_BUILTIN_WHITE: { zh_CN: "扩展内置白名单", en_US: "Built-in allowlist" },
    LIST_BUILTIN_WHITE_DETAIL: { zh_CN: "该域名在扩展内置的信任域名白名单中，未进入评分引擎。", en_US: "This domain is on the extension's built-in trusted-domain whitelist. It never enters the scoring engine." },
    LBL_LIST_CUSTOM_WHITE: { zh_CN: "自定义白名单", en_US: "Custom allowlist" },
    LIST_CUSTOM_WHITE_DETAIL: { zh_CN: "该域名在自定义信任域名白名单中，未进入评分引擎。", en_US: "This domain is on your custom trusted-domain whitelist. It never enters the scoring engine." },
    LBL_LIST_CLOUD_BLACK_PATH: { zh_CN: "云端黑名单（链接级）", en_US: "Cloud blocklist (link level)" },
    LIST_CLOUD_BLACK_PATH_DETAIL: { zh_CN: "该页面链接命中云端黑名单的路径条目，已强制判定为危险并拦截。", en_US: `This page's link matches a path entry on the cloud blacklist. It has been forced to "danger" and blocked.` },
    LBL_LIST_CLOUD_WHITE_PATH: { zh_CN: "云端白名单（链接级）", en_US: "Cloud allowlist (link level)" },
    LIST_CLOUD_WHITE_PATH_DETAIL: { zh_CN: "该页面链接命中云端白名单的路径条目，未进入评分引擎（同站其它链接照常检测）。", en_US: "This page's link matches a path entry on the cloud whitelist. It never enters the scoring engine (other links on the same site are still checked)." },
    LBL_LIST_CLOUD_EXCEPTION: { zh_CN: "云端例外", en_US: "Cloud exception" },
    LIST_CLOUD_EXCEPTION_DETAIL: { zh_CN: "该域名命中云端下发的例外规则，已跳过拦截（即使同时命中云端黑名单）。", en_US: "This domain matches an exception rule published by the cloud service, so blocking was skipped (even if it is also on the cloud blacklist)." },
    LBL_LIST_BUILTIN_EXCEPTION: { zh_CN: "扩展内置例外", en_US: "Built-in exception" },
    LIST_BUILTIN_EXCEPTION_DETAIL: { zh_CN: "该域名在扩展内置的例外名单中，已跳过拦截（可推翻扩展内置黑名单，但云端黑名单仍然优先）。", en_US: "This domain is on the extension's built-in exception list, so blocking was skipped (this overrides the built-in blacklist, but the cloud blacklist still takes priority)." },
    LBL_LIST_CUSTOM_EXCEPTION: { zh_CN: "自定义例外", en_US: "Custom exception" },
    LIST_CUSTOM_EXCEPTION_DETAIL: { zh_CN: "该域名在自定义例外名单中，已跳过拦截（可推翻自定义黑名单，但云端与内置黑名单仍然优先）。", en_US: "This domain is on your custom exception list, so blocking was skipped (this overrides your custom blacklist, but the cloud and built-in blacklists still take priority)." },
    // ── 通配写法说明（WILD_*）：设置页「关于 → 通配支持」 ──
    WILD_01: { zh_CN: "* 匹配同一级域名内的任意字符（不跨 .），? 匹配单个字符；`*.foo.com` 等价于 `foo.com`。", en_US: "* matches any characters within one domain label (it does not cross “.”), ? matches a single character; `*.foo.com` is equivalent to `foo.com`." },
    WILD_02A: { zh_CN: "前导 `*.` 可与其它通配混用：`*.ab?.foo.com` = 「ab? 的任意子域」（含 ab1.foo.com 与 x.ab1.foo.com）。", en_US: "A leading `*.` may be mixed with other wildcards: `*.ab?.foo.com` = “any subdomain of ab?” (including ab1.foo.com and x.ab1.foo.com)." },
    WILD_02B: { zh_CN: "前导 `*.` 后面不允许再出现通配符，此类条目会被丢弃。", en_US: "A leading `*.` may not be followed by another wildcard; such entries are discarded." },
    WILD_03A: {
      zh_CN: (p) => `顶级域可通配（\`*-brand-*.*\`），但除 TLD 外至少有一个标签需保留 ${p.p0} 个字面字符，否则丢弃。`,
      en_US: (p) => `Top-level wildcards are allowed (\`*-brand-*.*\`), but at least one label other than the TLD must keep ${p.p0} literal characters, otherwise the entry is discarded.`
    },
    WILD_03B: { zh_CN: "顶级域不可通配：`foo.*`、`*.*`、`*-brand-*.*` 一律丢弃（需要按 TLD 逐条写）。", en_US: "Top-level wildcards are not allowed: `foo.*`, `*.*` and `*-brand-*.*` are all discarded (write them per TLD instead)." },
    WILD_04: { zh_CN: "TLD 位的 `*` 还包含多级后缀（`com.cn` / `co.uk` / `com.hk`），所以 `*.*deepseek-*.*` 能覆盖 `app.vip-deepseek-offical.com.cn`；其它位置的 `*` 仍不跨 `.`。", en_US: "A `*` in the TLD position also covers multi-level suffixes (`com.cn` / `co.uk` / `com.hk`), so `*.*deepseek-*.*` covers `app.vip-deepseek-offical.com.cn`; `*` elsewhere still does not cross “.”." },
    WILD_05A: { zh_CN: "`*` 可跨标签匹配（等价 `.*`）。", en_US: "`*` may cross labels (equivalent to `.*`)." },
    WILD_05B: { zh_CN: "`*` 不跨标签，跨级要显式多写一段。", en_US: "`*` does not cross labels; write one more segment explicitly to cross levels." },
    WRAPPER_THIRD_PARTY_01: { zh_CN: "页面说明需先安装第三方软件市场/下载器/工具箱，再由其完成品牌软件安装；属于第三方下载器代装或捆绑分发", en_US: "The page states that a third-party software market / downloader / toolbox must be installed first before the branded software is installed through it; this is a third-party downloader wrapper or bundle distribution" },
    // ── 行为引擎（2026-12-27 Phase 1）──
    LBL_BEHAVIOR_EVIDENCE: { zh_CN: "页面行为异常", en_US: "Suspicious page behavior" },
    DSC_BEHAVIOR_EVIDENCE: { zh_CN: "被动观察页面行为（脚本自动点击、分阶段注入壳页、运行时取链绑定、诱导点击）补充静态规则覆盖不到的未知变种；只增加风险分，不单独判危", en_US: "Passively observes page behaviour (scripted clicks, staged shell injection, runtime link binding, lure clicks) to cover unknown variants missed by static rules; adds risk only and never trips danger on its own" },
    BEH_LOW_GESTURE_DOWNLOAD_01: { zh_CN: "未经用户手势的程序化点击直接指向下载物（隐藏或刚插入的元素被脚本触发）", en_US: "A programmatic click without a user gesture points straight at a download (a hidden or newly inserted element triggered by script)" },
    BEH_LURE_CLICK_02: { zh_CN: "用户真实点击「下载/更新/安装」按钮后指向可执行文件、压缩包或网盘地址，且当前主机不是对应官方站点", en_US: 'A real user click on a "download / update / install" button leads to an executable, archive or netdisk address on a host that is not the official site' },
    BEH_SHELL_DOWNLOAD_03: { zh_CN: "首屏近乎空白且没有下载入口，随后脚本加载资源并在短时间内注入下载入口（分阶段下发壳页）", en_US: "The first screen is nearly empty with no download entry, then scripts load resources and inject a download entry shortly after (staged shell page)" },
    BEH_RUNTIME_LINK_04: { zh_CN: "页面运行时加载接口/脚本后立即创建下载入口或触发下载点击（下载地址不在静态 HTML 中）", en_US: "The page loads an API/script at runtime and immediately creates a download entry or triggers a download click (the download URL is not in the static HTML)" }
  };

  // src/entries/analyzer.js
  var RT = (node) => narrate(node, void 0, FACTS);
  function renderResult(r) {
    if (!r || typeof r !== "object") return r;
    const out = Object.assign({}, r);
    if (Array.isArray(r.reasons)) {
      out.rawReasons = r.reasons;
      out.reasons = narrateReasons(r.reasons, void 0, FACTS);
    }
    if (r.spoof && typeof r.spoof === "object" && r.spoof.detail !== void 0) {
      out.spoof = Object.assign({}, r.spoof, { detail: RT(r.spoof.detail) });
    }
    return out;
  }
  function analyzeRendered(data, options) {
    let d = data;
    try {
      if (data && data.behaviorTrace && !Array.isArray(data.behaviorFacts)) {
        const host = String(data.hostname || data.behaviorTrace && data.behaviorTrace.host || "");
        const bv = evaluateBehaviorTrace(data.behaviorTrace, {
          host,
          // 2026-12-27 P0：官方父域下的用户内容托管页不算「官方主机」（行为事实照常生效）
          isOfficialHost: !!(host && isOfficialDomain(host) && !isHostedUserContent(host, data.url || "")),
          isTrustedHost: !!(host && isTrustedPlatform(host)),
          title: data.title || "",
          apiProbes: data.apiProbes || []
        }) || { facts: [], shadow: [] };
        d = Object.assign({}, data, { behaviorFacts: Array.isArray(bv.facts) ? bv.facts : [] });
      }
    } catch (e) {
      d = data;
    }
    return renderResult(analyze(d, options));
  }
  function categoriesRendered() {
    return CATEGORIES.map((c) => Object.assign({}, c, { label: RT(c.label), desc: RT(c.desc) }));
  }
  function detectSpoofRendered(host) {
    const s = detectSpoof(host);
    return s && typeof s === "object" && s.detail !== void 0 ? Object.assign({}, s, { detail: RT(s.detail) }) : s;
  }
  var API = {
    analyze: analyzeRendered,
    LIST_TEXT,
    listReason: (k, w) => narrateReason(listReason(k, w), void 0, FACTS),
    isOfficialDomain,
    isHostedUserContent,
    isHostedUserContentHost,
    isExceptionHost,
    isBrandSelfSite,
    registerCloudOfficial,
    // 2026-11-12：「访问正确的页面」——被拦主机名 → 正确官网
    resolveCorrectSite,
    resolveCorrectDomain,
    registerCloudCorrect,
    getCloudCorrectSites,
    registerCloudBad,
    // ★ 2026-11-23：三层「例外」（云端 / 内置 / 自定义里，前两层在这里；自定义由 matchHostList 匹配）
    registerCloudException,
    isCloudException,
    matchCloudExceptionUrl,
    isCloudExceptionUrl,
    isBuiltinException,
    // ★ 2026-11-23：三层「例外」优先矩阵（唯一实现，内容脚本与测试都走这里）
    resolveListTier,
    sanitizeCloudDomains,
    // 2026-11-12：通配符「放行策略」——六份名单共用一张表，设置页/测试脚本据此生成说明与预检
    WILD_POLICY,
    LIST_WILD_POLICY,
    wildPolicyOf,
    compileWildEntry,
    wildHelpLines: (k) => wildHelpLines(k).map((m) => RT(m)),
    isKnownBad,
    isCloudBad,
    isBuiltinBad,
    isCloudOfficial,
    // 2026-11-09：路径级条目（主机名/路径）的 URL 判定入口，黑白各一对
    matchCloudWhiteUrl,
    matchCloudBadUrl,
    isCloudOfficialUrl,
    isCloudBadUrl,
    getCloudBadWild,
    // 2026-11-11：白名单通配诊断（与黑名单结构一致）+ 用户自定义名单的通配匹配入口
    getCloudWhiteWild,
    matchHostList,
    isTrustedPlatform,
    detectSpoof: detectSpoofRendered,
    isBrandClaimHost,
    // 2026-12-25：搜索结果页徽章的只读主机事实（L2 强仿冒 / L3 标题声称官网但非官方域）
    serpHostSpoof,
    serpClaimMismatch,
    // 2026-12-26：标题声称品牌只读提取（仅面板展示，不参与判定）
    serpClaimedBrand,
    // 2026-12-24：合作者官网名单（本地快照 / FoxAPI）的三闸裁决与作用域/时效工具（纯函数）
    partnerHostKey,
    partnerScopeAllows,
    preparePartnerEntries,
    partnerAgeDays,
    partnerFreshness,
    partnerSignal: evaluatePartnerSignal,
    extractIcp,
    classifyLink: DATA.classifyLink,
    thresholds,
    stabilizeVerdict,
    // 5.31：切语言重画用 —— 把事实树按当前语言重新叙述；pick 用来在内容脚本里造一条「二选一」的事实码
    narrateReason: (r) => narrateReason(r, void 0, FACTS),
    narrateReasons: (list) => narrateReasons(list, void 0, FACTS),
    pick: (zh, en) => ({ $m: 1, code: "@pick", params: { zh, en } }),
    // 2026-12-27：被动行为 trace 纯判定（内容脚本给本地只读诊断面求影子事实用；不参与评分）
    evaluateBehaviorTrace,
    // STRONG 特征清单：内容脚本用它判断「等级升级是否由新的强证据引起」，
    // 从而避免同一页面因异步补强的量变而反复跳变（见 content.js 的稳定性护栏）。
    STRONG_FEATURES: FEATURE_STRONG,
    CATEGORIES: categoriesRendered(),
    SFDT
  };
  return __toCommonJS(analyzer_exports);
})();
var SF_ANALYZER = SFBundle.API;
if (typeof self !== 'undefined') self.SF_ANALYZER = SF_ANALYZER;
if (typeof window !== 'undefined') window.SF_ANALYZER = SF_ANALYZER;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_ANALYZER;
