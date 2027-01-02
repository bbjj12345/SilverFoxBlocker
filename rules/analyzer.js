/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/analyzer.js（+ src/domain/{lists,engine}、src/kernel、src/i18n/legacy-sfdt）
 *    构建：node build/build.mjs
 *    版本：4.31.16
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
      const builtinBad = _suffixHit(BAD_SET, h) || // 2026-11-11：内置黑名单通配条目（云端通配在前，两者语义一致，来源不同）
      _wildListHit(BAD_WILD, h.replace(WWW_RE, ""));
      if (isCloudException(h) && !builtinBad) return false;
      if (_suffixHit(EXTRA_BAD_SET, h) || _wildBadHit(h.replace(WWW_RE, ""))) return true;
      if (isBuiltinException(h)) return false;
      return builtinBad;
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
    const _cloudExc = !!url && !!matchCloudExceptionUrl(url) || isCloudException(rawHost);
    if (_cloudExc && !isBuiltinBad(h) && !matchHostList(h, s.customBadDomains, "customBlack")) {
      return { kind: "exc", key: "cloudException" };
    }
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

  // src/domain/engine/text-guard.js
  var NEG_WINDOW = 24;
  var NEG_RE = /不要|切勿|请勿|勿要|别轻信|别点|不要信|谨防|警惕|防范|防止|避免|识别|辨别|分辨|识破|揭穿|揭秘|辟谣|假冒|冒充|仿冒|山寨|虚假|钓鱼|骗局|骗术|套路|陷阱|安全提示|风险提示|提醒|don['’]?t|do\s+not|never|avoid|beware|warning|scam|fake|phishing|fraud/i;
  var SENT_BREAK_CODES = [12290, 65281, 65311, 33, 63, 59, 10, 13];
  function isNegatedAt(text, idx, win) {
    const s = String(text || "");
    const w = win == null ? NEG_WINDOW : win;
    const seg = s.slice(Math.max(0, idx - w), idx);
    let cut = 0;
    for (let i = seg.length - 1; i >= 0; i--) {
      if (SENT_BREAK_CODES.indexOf(seg.charCodeAt(i)) !== -1) {
        cut = i + 1;
        break;
      }
    }
    const tail = seg.slice(cut);
    if (!tail) return false;
    return NEG_RE.test(tail);
  }
  function countPositive(text, keywords, win) {
    const s = String(text || "").toLowerCase();
    const list = Array.isArray(keywords) ? keywords : [];
    let count = 0;
    for (let i = 0; i < list.length; i++) {
      const kw = String(list[i] == null ? "" : list[i]).toLowerCase();
      if (!kw) continue;
      let from = 0;
      while (true) {
        const at = s.indexOf(kw, from);
        if (at === -1) break;
        if (!isNegatedAt(s, at, win)) {
          count++;
          break;
        }
        from = at + kw.length;
      }
    }
    return count;
  }
  function firstPositive(text, keywords, win) {
    const s = String(text || "").toLowerCase();
    const list = Array.isArray(keywords) ? keywords : [];
    let best = null;
    for (let i = 0; i < list.length; i++) {
      const kw = String(list[i] == null ? "" : list[i]).toLowerCase();
      if (!kw) continue;
      let from = 0;
      while (true) {
        const at = s.indexOf(kw, from);
        if (at === -1) break;
        if (!isNegatedAt(s, at, win)) {
          if (!best || at < best.at) best = { at, raw: String(list[i]) };
          break;
        }
        from = at + kw.length;
      }
    }
    return best ? { index: best.at, raw: best.raw } : null;
  }
  var EDU_QUESTION_RE = /如何|怎么|怎样|什么是|是什么|为什么|区别|差异|对比|测评|评测|教程|攻略|指南|方法|技巧|科普|详解|解析|辟谣|揭秘|识别|辨别|分辨|防范|警惕|提醒|警示|避坑|注意事项|常见问题|问答|how\s+to|what\s+is|guide|tutorial|review|comparison|beware|avoid|spot/i;
  var EDU_TOPIC_RE = /诈骗|骗子|骗局|骗术|钓鱼|仿冒|假冒|冒充|虚假|山寨|恶意|木马|病毒|风险|安全|隐私|欺诈|套路|陷阱|scam|fraud|phishing|fake|malware|virus|security|privacy/i;
  function isEduTitle(title) {
    const t = String(title || "").trim();
    if (!t || t.length > 160) return false;
    return EDU_QUESTION_RE.test(t) && EDU_TOPIC_RE.test(t);
  }

  // src/domain/engine/brand-claim.js
  var MENTION_BEFORE_RE = /(?:支持|兼容|适配|使用|通过|利用|借助|配合|关于|如何|怎么|怎样|教你|评测|测评|对比|区别|类似|替代|取代|仿冒|冒充|假冒|虚假|山寨|警惕|防范|识别|辨别|分辨|避坑|下载|安装|打开|登录|登陆|注册|绑定|扫码|关注|推荐|选择|第三方|非官方|破解|激活|教程|攻略|指南|合集|盘点|有哪些|哪个|用什么|how\s+to|supports?|supported|compatible\s+with|using|use|via|with|download|install|login|sign\s*in|about|review|vs\.?|alternative\s+to|like)\s*['"“”‘’「」【】\[(（:：\-]*$/i;
  var MENTION_AFTER_RE = /^\s*(?:(?:教程|攻略|用法|技巧|怎么|如何|登录不了|登不上|无法登录|登录失败|下载安装教程|使用教程|tutorial|guide|tips|login\s+failed|cannot\s+log\s*in)|的(?:教程|攻略|用法|技巧|下载|安装|使用|登录|设置|功能|常见问题|评测|下载与安装))/i;
  function _isWordChar(c) {
    if (!c) return false;
    const code = c.charCodeAt(0);
    return code >= 97 && code <= 122 || code >= 48 && code <= 57;
  }
  function titleSelfClaimsTerm(title, term) {
    const t = String(title || "").toLowerCase();
    const k = String(term || "").toLowerCase().trim();
    if (!t || !k) return false;
    const ascii = /^[\x21-\x7e]+$/.test(k);
    let from = 0;
    while (true) {
      const i = t.indexOf(k, from);
      if (i === -1) return false;
      if (ascii) {
        const b = i > 0 ? t.charAt(i - 1) : "";
        const a = t.charAt(i + k.length);
        if (_isWordChar(b) || _isWordChar(a)) {
          from = i + 1;
          continue;
        }
      }
      const before = t.slice(Math.max(0, i - 24), i);
      const after = t.slice(i + k.length, i + k.length + 12);
      if (!MENTION_BEFORE_RE.test(before) && !MENTION_AFTER_RE.test(after)) return true;
      from = i + k.length;
    }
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

  // src/data/psl.js
  var PSL_RULES = "!city.kawasaki.jp !city.kitakyushu.jp !city.kobe.jp !city.nagoya.jp !city.sapporo.jp !city.sendai.jp !city.yokohama.jp !www.ck *.001.test.code-builder-stg.platform.salesforce.com *.0e.vc *.0emm.com *.2na.am *.aa.crm.dev *.ab.crm.dev *.ac.crm.dev *.ad.crm.dev *.advisor.ws *.ae.crm.dev *.af-south-1.airflow.amazonaws.com *.af-south-1.rds.amazonaws.com *.af.crm.dev *.airflow.af-south-1.on.aws *.airflow.ap-east-1.on.aws *.airflow.ap-northeast-1.on.aws *.airflow.ap-northeast-2.on.aws *.airflow.ap-northeast-3.on.aws *.airflow.ap-south-1.on.aws *.airflow.ap-south-2.on.aws *.airflow.ap-southeast-1.on.aws *.airflow.ap-southeast-2.on.aws *.airflow.ap-southeast-3.on.aws *.airflow.ap-southeast-4.on.aws *.airflow.ap-southeast-5.on.aws *.airflow.ap-southeast-7.on.aws *.airflow.ca-central-1.on.aws *.airflow.ca-west-1.on.aws *.airflow.cn-north-1.on.amazonwebservices.com.cn *.airflow.cn-northwest-1.on.amazonwebservices.com.cn *.airflow.eu-central-1.on.aws *.airflow.eu-central-2.on.aws *.airflow.eu-north-1.on.aws *.airflow.eu-south-1.on.aws *.airflow.eu-south-2.on.aws *.airflow.eu-west-1.on.aws *.airflow.eu-west-2.on.aws *.airflow.eu-west-3.on.aws *.airflow.il-central-1.on.aws *.airflow.me-central-1.on.aws *.airflow.me-south-1.on.aws *.airflow.sa-east-1.on.aws *.airflow.us-east-1.on.aws *.airflow.us-east-2.on.aws *.airflow.us-west-1.on.aws *.airflow.us-west-2.on.aws *.airoapp.ai *.aivencloud.com *.alces.network *.ap-east-1.airflow.amazonaws.com *.ap-east-1.cs.amazonlightsail.com *.ap-east-1.rds.amazonaws.com *.ap-east-2.rds.amazonaws.com *.ap-north-1.r.cloud.int.apple *.ap-northeast-1.airflow.amazonaws.com *.ap-northeast-1.cs.amazonlightsail.com *.ap-northeast-1.rds.amazonaws.com *.ap-northeast-2.airflow.amazonaws.com *.ap-northeast-2.cs.amazonlightsail.com *.ap-northeast-2.rds.amazonaws.com *.ap-northeast-3.airflow.amazonaws.com *.ap-northeast-3.rds.amazonaws.com *.ap-south-1.airflow.amazonaws.com *.ap-south-1.cs.amazonlightsail.com *.ap-south-1.r.cloud.int.apple *.ap-south-1.rds.amazonaws.com *.ap-south-2.airflow.amazonaws.com *.ap-south-2.r.cloud.int.apple *.ap-south-2.rds.amazonaws.com *.ap-southeast-1.airflow.amazonaws.com *.ap-southeast-1.cs.amazonlightsail.com *.ap-southeast-1.rds.amazonaws.com *.ap-southeast-2.airflow.amazonaws.com *.ap-southeast-2.cs.amazonlightsail.com *.ap-southeast-2.rds.amazonaws.com *.ap-southeast-3.airflow.amazonaws.com *.ap-southeast-3.cs.amazonlightsail.com *.ap-southeast-3.rds.amazonaws.com *.ap-southeast-4.airflow.amazonaws.com *.ap-southeast-4.rds.amazonaws.com *.ap-southeast-5.airflow.amazonaws.com *.ap-southeast-5.cs.amazonlightsail.com *.ap-southeast-5.rds.amazonaws.com *.ap-southeast-6.rds.amazonaws.com *.ap-southeast-7.airflow.amazonaws.com *.ap-southeast-7.rds.amazonaws.com *.apps.grok.bot *.appwrite.run *.at.playit.plus *.at.ply.gg *.atlassian-3p-us-gov-mod.com *.atlassian-3p.com *.atlassian-isolated-3p.com *.auiusercontent.com *.awdev.ca *.awsapprunner.com *.azure.databricksapps.com *.azurecontainer.io *.beget.app *.begetcdn.cloud *.build.run *.builder.code.com *.builtwithrocket.new *.bwcloud-os-instance.de *.c.ts.net *.ca-central-1.airflow.amazonaws.com *.ca-central-1.cs.amazonlightsail.com *.ca-central-1.rds.amazonaws.com *.ca-west-1.airflow.amazonaws.com *.ca-west-1.rds.amazonaws.com *.ci.crm.dev *.ck *.cloud.int.apple *.cloud.metacentrum.cz *.cloudera.site *.clusters.rdpa.co *.cn-north-1.airflow.amazonaws.com.cn *.cn-northwest-1.airflow.amazonaws.com.cn *.cn.st *.code.run *.compute-1.amazonaws.com *.compute.amazonaws.com *.compute.amazonaws.com.cn *.compute.estate *.compute.herokuapp.com *.cursorusercontent.com *.customer-oci.com *.d.crm.dev *.database.run *.dev-builder.code.com *.dev.adobeaemcloud.com *.developer.app *.devinapps.com *.digitaloceanspaces.com *.dweb.link *.elb.amazonaws.com *.elb.amazonaws.com.cn *.er *.eth.limo *.eth.link *.eu-central-1.airflow.amazonaws.com *.eu-central-1.cs.amazonlightsail.com *.eu-central-1.r.cloud.int.apple *.eu-central-1.rds.amazonaws.com *.eu-central-2.airflow.amazonaws.com *.eu-central-2.rds.amazonaws.com *.eu-north-1.airflow.amazonaws.com *.eu-north-1.cs.amazonlightsail.com *.eu-north-1.r.cloud.int.apple *.eu-south-1.airflow.amazonaws.com *.eu-south-2.airflow.amazonaws.com *.eu-south-2.cs.amazonlightsail.com *.eu-west-1.airflow.amazonaws.com *.eu-west-1.cs.amazonlightsail.com *.eu-west-1.rds.amazonaws.com *.eu-west-2.airflow.amazonaws.com *.eu-west-2.cs.amazonlightsail.com *.eu-west-2.rds.amazonaws.com *.eu-west-3.airflow.amazonaws.com *.eu-west-3.cs.amazonlightsail.com *.eu-west-3.rds.amazonaws.com *.ewp.live *.ex.futurecms.at *.ex.ortsinfo.at *.experiments.sagemaker.aws *.firenet.ch *.fk *.frusky.de *.futurecms.at *.gateway.dev *.hercules.cloud *.host.cloud *.hosted.app *.hosting.myjino.ru *.hosting.ovh.net *.icp.net *.id.pub *.il-central-1.airflow.amazonaws.com *.il-central-1.rds.amazonaws.com *.in.futurecms.at *.inbrowser.dev *.inbrowser.link *.jm *.kawasaki.jp *.kin.one *.kin.pub *.kitakyushu.jp *.kobe.jp *.kunden.ortsinfo.at *.landing.myjino.ru *.lcl.dev *.lclstage.dev *.linodeobjects.com *.litng.ai *.localto.net *.loop32.app *.lutrausercontent.com *.magentosite.cloud *.me-central-1.airflow.amazonaws.com *.me-central-1.rds.amazonaws.com *.me-south-1.airflow.amazonaws.com *.me-south-1.rds.amazonaws.com *.metaaiusercontent.com *.migration.run *.mm *.moonscale.io *.mtls.run.app *.mx-central-1.rds.amazonaws.com *.nagoya.jp *.nodebalancer.linode.com *.nom.br *.northflank.app *.np *.nxa.eu *.oaiusercontent.com *.oci.customer-oci.com *.ocp.customer-oci.com *.ocs.customer-oci.com *.on-k3s.io *.on-rancher.cloud *.on-rio.io *.oraclecloudapps.com *.oraclegovcloudapps.com *.oraclegovcloudapps.uk *.otap.co *.owo.codes *.p.azurewebsites.net *.pa.crm.dev *.pages.grok.bot *.paywhirl.com *.pb.crm.dev *.pc.crm.dev *.pd.crm.dev *.pe.crm.dev *.pf.crm.dev *.pg *.platformsh.site *.prairielearn-user-content.com *.private.repost.aws *.privatelink.snowflake.app *.qualyhqpartner.com *.qualyhqportal.com *.quipelements.com *.r.appspot.com *.r.cloud.int.apple *.raw.icp0.io *.raw.icp1.io *.rds.cn-north-1.amazonaws.com.cn *.rds.cn-northwest-1.amazonaws.com.cn *.replit.dev *.run.app *.s.brave.app *.s.brave.dev *.s.brave.io *.sa-east-1.airflow.amazonaws.com *.sa-east-1.cs.amazonlightsail.com *.sa-east-1.rds.amazonaws.com *.sapporo.jp *.sbox.sh *.sch.uk *.sendai.jp *.services.clever-cloud.com *.shared.atlassian-3p-us-gov-mod.com *.shared.atlassian-3p.com *.shared.atlassian-isolated-3p.com *.snowflake.app *.spectrum.myjino.ru *.srvrless.rdpa.co *.statics.cloud *.stg-builder.code.com *.stg.dev *.stgstage.dev *.stolos.io *.strw.app *.svc.firenet.ch *.sys.qcx.io *.teams.replit.dev *.telebit.xyz *.transurl.be *.transurl.eu *.transurl.nl *.triton.zone *.tst.site *.upsun.app *.us-central-1.r.cloud.int.apple *.us-central-2.r.cloud.int.apple *.us-east-1.airflow.amazonaws.com *.us-east-1.cs.amazonlightsail.com *.us-east-1.r.cloud.int.apple *.us-east-1.rds.amazonaws.com *.us-east-2.airflow.amazonaws.com *.us-east-2.cs.amazonlightsail.com *.us-east-2.r.cloud.int.apple *.us-east-2.rds.amazonaws.com *.us-gov-east-1.rds.amazonaws.com *.us-gov-west-1.rds.amazonaws.com *.us-northeast-1.rds.amazonaws.com *.us-west-1.airflow.amazonaws.com *.us-west-1.r.cloud.int.apple *.us-west-1.rds.amazonaws.com *.us-west-2.airflow.amazonaws.com *.us-west-2.cs.amazonlightsail.com *.us-west-2.r.cloud.int.apple *.us-west-2.rds.amazonaws.com *.us-west-3.r.cloud.int.apple *.user.fm *.user.localcert.dev *.usercontent.goog *.vps.myjino.ru *.vultrobjects.com *.w.crm.dev *.wa.crm.dev *.wadl.top *.wb.crm.dev *.wc.crm.dev *.wd.crm.dev *.we.crm.dev *.webhare.dev *.webpaas.ovh.net *.wf.crm.dev *.xenonconnect.de *.xver.run *.yokohama.jp *.zerops.app *.zerops.zone *.ztna-dingtalk.com 0.bg 000webhostapp.com 0am.jp 0g0.jp 0j0.jp 0t0.jp 1.azurestaticapps.net 1.bg 123hjemmeside.dk 123hjemmeside.no 123homepage.it 123kotisivu.fi 123minsida.se 123miweb.es 123paginaweb.pt 123siteweb.fr 123webseite.at 123webseite.de 123website.be 123website.ch 123website.lu 123website.nl 12hp.at 12hp.ch 12hp.de 1337.pictures 16-b.it 180r.com 1cooldns.com 1sol.pk 2-d.jp 2.azurestaticapps.net 2.bg 2000.hu 2038.io 2ix.at 2ix.ch 2ix.de 3.azurestaticapps.net 3.bg 32-b.it 3utilities.com 4.at 4.azurestaticapps.net 4.bg 4lima.at 4lima.ch 4lima.de 4u.com 5.azurestaticapps.net 5.bg 5g.in 6.azurestaticapps.net 6.bg 611.to 64-b.it 6g.in 7.azurestaticapps.net 7.bg 8.bg 9.bg 9guacu.br a.bg a.prod.fastly.net a.se a.ssl.fastly.net a2hosted.com aa.no aaa.pro aarborte.no ab.ca abashiri.hokkaido.jp abasthan.app abc.br abeno.osaka.jp aberdeen.wa.us abg.ec abiko.chiba.jp abira.hokkaido.jp abkhazia.su abo.pa abr.it abrdns.com abruzzo.it abu.yamaguchi.jp abyme.dev ac.ae ac.at ac.bd ac.be ac.bw ac.ci ac.cn ac.cr ac.cy ac.eg ac.fj ac.gn ac.gov.br ac.id ac.il ac.im ac.in ac.ir ac.jp ac.ke ac.kr ac.leg.br ac.lk ac.ls ac.ma ac.me ac.ml ac.mu ac.mw ac.mz ac.ni ac.nz ac.pa ac.pk ac.pr ac.rs ac.ru ac.rw ac.se ac.sz ac.th ac.tz ac.ug ac.uk ac.vn ac.za ac.zm ac.zw aca.pro academia.bo accesscam.org accident-investigation.aero accident-prevention.aero acct.pro achi.nagano.jp act.au act.edu.au activetrail.biz ad.jp ad.vn adachi.tokyo.jp adm.br adm.ec adobeaemcloud.com adobeaemcloud.net adobeio-static.net adobeioruntime.net adult.ht adv.br adv.mz adygeya.ru adygeya.su ae.kg ae.org aejrie.no aem.live aem.network aem.page aem.reviews aero.in aero.mv aerobatic.aero aeroclub.aero aerodrome.aero aeroport.fr af-south-1.elasticbeanstalk.com affinitylottery.org.uk afjord.no africa.bj africa.com ag.it aga.niigata.jp agano.niigata.jp agdenes.no agematsu.nagano.jp agent37.app agental.site agents.aero agilevibes.app agr.br agrar.hu agri.jo agric.bw agric.za agrigento.it agro.bj agro.bo agro.pl agron.ec aguni.okinawa.jp ah.cn ah.no ai.bd ai.id ai.in ai.jo ai.kr ai.studio ai.vn aibetsu.hokkaido.jp aichi.jp aid.pl aikawa.kanagawa.jp ainan.ehime.jp aioi.hyogo.jp aip.ee air-surveillance.aero air-traffic-control.aero aircraft.aero airline.aero airport.aero airtraffic.aero aisai.aichi.jp aisho.shiga.jp aiven.app aiwebinfra.app aizubange.fukushima.jp aizumi.tokushima.jp aizumisato.fukushima.jp aizuwakamatsu.fukushima.jp aju.br ak.us akabira.hokkaido.jp akadns.net akagi.shimane.jp akaiwa.okayama.jp akamai-staging.net akamai.net akamaiedge-staging.net akamaiedge.net akamaihd-staging.net akamaihd.net akamaiorigin-staging.net akamaiorigin.net akamaized-staging.net akamaized.net akashi.hyogo.jp aki.kochi.jp akiruno.tokyo.jp akishima.tokyo.jp akita.akita.jp akita.jp akkeshi.hokkaido.jp aknoluokta.no ako.hyogo.jp akrehamn.no aktyubinsk.su akune.kagoshima.jp al.eu.org al.gov.br al.it al.leg.br al.no al.us alaheadju.no aland.fi alessandria.it alesund.no algard.no alibabacloudcs.com alp1.ae.flow.ch alstahaug.no alt.na alt.za alta.no altervista.org alto-adige.it altoadige.it alumni.in alvdal.no alwaysdata.net am.br am.gov.br am.in am.leg.br ama.aichi.jp ama.shimane.jp amagasaki.hyogo.jp amakusa.kumamoto.jp amami.kagoshima.jp amazonaws.com amazonlightsail.com ambulance.aero ami.ibaraki.jp amli.no amot.no amp.pr amplifyapp.com ams.scw.site an.it analytics-gateway.ap-northeast-1.amazonaws.com analytics-gateway.ap-northeast-2.amazonaws.com analytics-gateway.ap-south-1.amazonaws.com analytics-gateway.ap-southeast-1.amazonaws.com analytics-gateway.ap-southeast-2.amazonaws.com analytics-gateway.eu-central-1.amazonaws.com analytics-gateway.eu-west-1.amazonaws.com analytics-gateway.us-east-1.amazonaws.com analytics-gateway.us-east-2.amazonaws.com analytics-gateway.us-west-2.amazonaws.com anamizu.ishikawa.jp anan.nagano.jp anan.tokushima.jp anani.br ancona.it andasuolo.no andebu.no ando.nara.jp andoy.no andria-barletta-trani.it andria-trani-barletta.it andriabarlettatrani.it andriatranibarletta.it angiang.vn angry.jp anjo.aichi.jp ann-arbor.mi.us annaka.gunma.jp anpachi.gifu.jp antagonist.cloud ao.it aogaki.hyogo.jp aogashima.tokyo.jp aoki.nagano.jp aomori.aomori.jp aomori.jp aosta-valley.it aosta.it aostavalley.it aoste.it ap-east-1.elasticbeanstalk.com ap-northeast-1.elasticbeanstalk.com ap-northeast-2.elasticbeanstalk.com ap-northeast-3.elasticbeanstalk.com ap-south-1.elasticbeanstalk.com ap-south-2.elasticbeanstalk.com ap-southeast-1.elasticbeanstalk.com ap-southeast-2.convex.cloud ap-southeast-2.convex.site ap-southeast-2.elasticbeanstalk.com ap-southeast-3.elasticbeanstalk.com ap-southeast-4.elasticbeanstalk.com ap-southeast-5.elasticbeanstalk.com ap-southeast-6.elasticbeanstalk.com ap-southeast-7.elasticbeanstalk.com ap.gov.br ap.gov.pl ap.it ap.leg.br ap.ngrok.io ap.vn apac.smithbox.dev aparecida.br api.br api.gov.uk api.lp.dev api.myxclade.com apigee.io app-ionos.space app.amba.host app.br app.layerbase.tech app.os.fedoraproject.org app.os.stg.fedoraproject.org app.render.com appengine.flow.ch applippli.site appmedo.com apps-1and1.com apps-1and1.net apps.aos.qa.quanticxusercontent.com apps.aos.quanticxusercontent.com apps.arraylake.app apps.devs.ai apps.fbsbx.com apps.lair.io apps.mistral.run apps.redo.cloud appspacehosted.com appspaceusercontent.com appspot.com appudo.net appwrite.global appwrite.network aq.it ar.it ar.us arai.shizuoka.jp arakawa.saitama.jp arakawa.tokyo.jp arao.kumamoto.jp architectes.bj ardal.no aremark.no arendal.no arezzo.it ariake.saga.jp arida.wakayama.jp aridagawa.wakayama.jp arita.saga.jp arkhangelsk.su armenia.su arna.no arq.br arqt.ec art.br art.do art.dz art.ec art.ht art.ml art.pl art.sn arte.bo artifen.site arts.nf arts.ro arts.ve arvanedge.ir arvo.network as.sh.cn as.us asago.hyogo.jp asahi.chiba.jp asahi.ibaraki.jp asahi.mie.jp asahi.nagano.jp asahi.toyama.jp asahi.yamagata.jp asahikawa.hokkaido.jp asaka.saitama.jp asakawa.fukushima.jp asakuchi.okayama.jp asaminami.hiroshima.jp ascoli-piceno.it ascolipiceno.it aseral.no ashgabad.su ashibetsu.hokkaido.jp ashikaga.tochigi.jp ashiya.fukuoka.jp ashiya.hyogo.jp ashoro.hokkaido.jp asker.no askim.no askoy.no askvoll.no asn.au asn.lv asnes.no aso.kumamoto.jp ass.km assabu.hokkaido.jp assessments.cx assn.lk asso.ci asso.dz asso.eu.org asso.fr asso.gp asso.ht asso.km asso.mc asso.ml asso.nc asso.re association.aero assur.bj asti.it asuke.aichi.jp at-band-camp.net at.emf.camp at.eu.org at.it atami.shizuoka.jp ath.cx atl.jelastic.vps-host.net atm.pl atmeta.com ato.br atoms.world atsugi.kanagawa.jp atsuma.hokkaido.jp au.eu.org au.ngrok.io audnedal.no augustow.pl aukra.no aure.no aurland.no aurskog-holand.no aus.basketball austevoll.no australiacentral-01.azurewebsites.net australiacentral2-01.azurewebsites.net australiaeast-01.azurewebsites.net australiasoutheast-01.azurewebsites.net austrheim.no austriaeast-01.azurewebsites.net auth-fips.us-east-1.amazoncognito.com auth-fips.us-east-2.amazoncognito.com auth-fips.us-gov-east-1.amazoncognito.com auth-fips.us-gov-west-1.amazoncognito.com auth-fips.us-west-1.amazoncognito.com auth-fips.us-west-2.amazoncognito.com auth.af-south-1.amazoncognito.com auth.ap-east-1.amazoncognito.com auth.ap-east-2.amazoncognito.com auth.ap-northeast-1.amazoncognito.com auth.ap-northeast-2.amazoncognito.com auth.ap-northeast-3.amazoncognito.com auth.ap-south-1.amazoncognito.com auth.ap-south-2.amazoncognito.com auth.ap-southeast-1.amazoncognito.com auth.ap-southeast-2.amazoncognito.com auth.ap-southeast-3.amazoncognito.com auth.ap-southeast-4.amazoncognito.com auth.ap-southeast-5.amazoncognito.com auth.ap-southeast-6.amazoncognito.com auth.ap-southeast-7.amazoncognito.com auth.ca-central-1.amazoncognito.com auth.ca-west-1.amazoncognito.com auth.cognito-idp.eusc-de-east-1.on.amazonwebservices.eu auth.eu-central-1.amazoncognito.com auth.eu-central-2.amazoncognito.com auth.eu-north-1.amazoncognito.com auth.eu-south-1.amazoncognito.com auth.eu-south-2.amazoncognito.com auth.eu-west-1.amazoncognito.com auth.eu-west-2.amazoncognito.com auth.eu-west-3.amazoncognito.com auth.il-central-1.amazoncognito.com auth.lovable.app auth.me-central-1.amazoncognito.com auth.me-south-1.amazoncognito.com auth.mx-central-1.amazoncognito.com auth.sa-east-1.amazoncognito.com auth.us-east-1.amazoncognito.com auth.us-east-2.amazoncognito.com auth.us-west-1.amazoncognito.com auth.us-west-2.amazoncognito.com authgear-staging.com authgearapps.com author.aero auto.pl av.it av.tr avellino.it averoy.no avocat.fr avocat.pro avocats.bj avoues.fr awaji.hyogo.jp aws-gov.databricksapps.us aws.databricksapps.com aws.smithbox.dev awsapps.com awsglobalaccelerator.com aya.miyazaki.jp ayabe.kyoto.jp ayagawa.kagawa.jp ayase.kanagawa.jp az.us azerbaijan.su azimuth.network azumino.nagano.jp azure-api.net azure-api.us azure-mobile.net azure.smithbox.dev azureedge.net azurefd.net azurestaticapps.net azurewebsites.net azurewebsites.us b-data.io b.bg b.br b.se b.ssl.fastly.net ba.gov.br ba.it ba.leg.br babia-gora.pl babyblue.jp babymilk.jp bacgiang.vn backan.vn backdrop.jp baclieu.vn bacninh.vn badaddja.no bahcavuotna.no bahccavuotna.no baidar.no bainbridge-isl.wa.us bajddar.no balashov.su balat.no balena-devices.com balestrand.no ballangen.no ballooning.aero balsan-sudtirol.it balsan-suedtirol.it balsan.it balsfjord.no bambina.jp bamble.no bandai.fukushima.jp bando.ibaraki.jp bank.in bar.ec bar.pro bardu.no bari.it baria-vungtau.vn barletta-trani-andria.it barlettatraniandria.it barrel-of-knowledge.info barrell-of-knowledge.info barsy.bg barsy.ca barsy.club barsy.co.uk barsy.de barsy.dev barsy.eu barsy.gr barsy.in barsy.info barsy.io barsy.me barsy.menu barsy.mobi barsy.net barsy.online barsy.org barsy.pro barsy.pub barsy.ro barsy.rs barsy.shop barsy.site barsy.store barsy.support barsy.uk barsycenter.com barsyonline.co.uk barsyonline.com barsyonline.menu barsyonline.shop barueri.br barum.no bas.it base.ec base.shop base44-sandbox.com base44.app bashkiria.ru bashkiria.su basicserver.io basilicata.it bato.tochigi.jp batsfjord.no bbroot.com bbs.tr bc.ca bd.se be.eu.org beagleboard.io bearalvahki.no bearblog.dev beardu.no bearly.sh bedzin.pl beep.pl beiarn.no bel.tr belem.br belgiumcentral-01.azurewebsites.net bellevue.wa.us belluno.it benevento.it bentre.vn beppu.oita.jp berg.no bergamo.it bergen.no berlevag.no beskidy.pl bet.ar bet.br beta.wmcloud.org better-than.tv bg.eu.org bg.it bg5.net bhz.br bi.it bialowieza.pl bialystok.pl bib.br bib.ve bibai.hokkaido.jp biei.hokkaido.jp bielawa.pl biella.it bielsko.pl bieszczady.pl bievat.no bifuka.hokkaido.jp bigscoots-staging.com bihar.in bihoro.hokkaido.jp bindal.no binhdinh.vn binhduong.vn binhphuoc.vn binhthuan.vn bio.br bir.ru biratori.hokkaido.jp birkenes.no bitbucket.io bitter.jp biz.az biz.bb biz.cy biz.dk biz.et biz.fj biz.gh biz.id biz.in biz.ki biz.ls biz.mv biz.mw biz.my biz.ng biz.ni biz.nr biz.pk biz.pl biz.pr biz.ss biz.tj biz.tr biz.tt biz.ua biz.vn biz.wf biz.zm bizen.okayama.jp bj.cn bjerkreim.no bjugn.no bkk1.xverstorage.com bl.it blackbaudcdn.net blacktops.app blacktops.page blob.core.usgovcloudapi.net blob.core.windows.net blog.bo blog.br blogdns.com blogdns.net blogdns.org blogsite.org blogspot.co.uk blogspot.com blogspot.com.br blogspot.de blogspot.fr blogspot.in blogsyte.com bluebite.io blush.jp bmd.br bmoattachments.org bn.it bnr.la bo.it bo.nordland.no bo.telemark.no boavista.br bodo.no bokn.no boldlygoingnowhere.org boleslawiec.pl bolivia.bo bologna.it bolt.host bolt.hu bolzano-altoadige.it bolzano.it bomlo.no bona.jp bonto.page boo.jp book.online boomla.net bot.cd botda.sh botdash.app botdash.dev botdash.gg botdash.net botdash.xyz bounceme.net boutir.com box.ca boxfuse.io boy.jp boyfriend.jp bozen-sudtirol.it bozen-suedtirol.it bozen.it bplaced.com bplaced.de bplaced.net br.com br.it brainerce.app brand.se brasilia.me brave.app brave.dev brave.io brazilsouth-01.azurewebsites.net brazilsoutheast-01.azurewebsites.net bremanger.no bremerton.wa.us brescia.it brindisi.it broke-it.net broker.aero bronnoy.no bronnoysund.no browsersafetymark.io brumunddal.no bryansk.su bryne.no bs.it bsb.br bss.design bt.it bu.no bubbleapps.io budejju.no builtwithdark.com bukhara.su bulsan-sudtirol.it bulsan-suedtirol.it bulsan.it bumbleshrimp.com bungoono.oita.jp bungotakada.oita.jp bunkyo.tokyo.jp busan.kr business.in but.jp buyshop.jp buyshouses.net buzen.fukuoka.jp bydgoszcz.pl byen.site bygland.no bykle.no bytom.pl bz.it c-om.kr c-om.us c.bg c.cdn77.org c.se c01.kr c66.me ca-central-1.convex.cloud ca-central-1.convex.site ca-central-1.elasticbeanstalk.com ca-west-1.elasticbeanstalk.com ca.eu.org ca.in ca.it ca.reclaim.cloud ca.us caa.aero cable-modem.org caffeine.site caffeine.xyz cafjs.com cagliari.it cahcesuolo.no cal.it calabria.it calculators.cx caltanissetta.it cam.it camau.vn camdvr.org campaign.gov.uk campania.it campidano-medio.it campidanomedio.it campinagrande.br campinas.br campobasso.it can.re canadacentral-01.azurewebsites.net canadaeast-01.azurewebsites.net candypop.jp cans.page cantho.vn canva-apps.cn canva-apps.com canva-code.cn canva-hosted-embed.com canva.link canva.run canvacode.com caobang.vn capoo.jp caracal.mythic-beasts.com carbonia-iglesias.it carboniaiglesias.it cargo.aero carrara-massa.it carraramassa.it carrd.co casacam.net caserta.it casino.hu catania.it catanzaro.it catering.aero catfood.jp catholic.edu.au caxias.br cb.it cbg.ru cc.ak.us cc.al.us cc.ar.us cc.as.us cc.az.us cc.ca.us cc.cd cc.co.us cc.ct.us cc.dc.us cc.de.us cc.fl.us cc.ga.us cc.gu.us cc.hi.us cc.ia.us cc.id.us cc.il.us cc.in.us cc.ks.us cc.ky.us cc.la.us cc.ma.us cc.md.us cc.me.us cc.mi.us cc.mn.us cc.mo.us cc.ms.us cc.mt.us cc.nc.us cc.ne.us cc.nh.us cc.nj.us cc.nm.us cc.nv.us cc.ny.us cc.oh.us cc.ok.us cc.or.us cc.pa.us cc.pr.us cc.ri.us cc.sc.us cc.sd.us cc.tn.us cc.tx.us cc.ua cc.ut.us cc.va.us cc.vi.us cc.vt.us cc.wa.us cc.wi.us cc.wv.us cc.wy.us cci.fr ccwu.cc cd.eu.org cdn-edges.net cdn.amba.host cdn.bubble.io cdn.cloudflare.net cdn.cloudflareanycast.net cdn.cloudflarecn.net cdn.cloudflareglobal.net cdn.prod.atlassian-dev.net cdn77-ssl.net cdn77-storage.com ce.gov.br ce.it ce.leg.br cechire.com ceero.site centralia.wa.us centralindia-01.azurewebsites.net centralus-01.azurewebsites.net centralus.azurestaticapps.net centraluseuap-01.azurewebsites.net certification.aero cesena-forli.it cesenaforli.it cf-ipfs.com cfolks.pl ch.eu.org ch.it ch.trendhosting.cloud chambagri.fr championship.aero channelsdvr.net charter.aero chatgpt.site cheap.jp chef.ec chehalis.wa.us cherkassy.ua cherkasy.ua chernigov.ua chernihiv.ua chernivtsi.ua chernovtsy.ua chiba.jp chicappa.jp chichibu.saitama.jp chieti.it chigasaki.kanagawa.jp chihayaakasaka.osaka.jp chijiwa.nagasaki.jp chikugo.fukuoka.jp chikuho.fukuoka.jp chikuhoku.nagano.jp chikujo.fukuoka.jp chikuma.nagano.jp chikusei.ibaraki.jp chikushino.fukuoka.jp chikuzen.fukuoka.jp chilecentral-01.azurewebsites.net chillout.jp chimkent.su chino.nagano.jp chippubetsu.hokkaido.jp chips.jp chirurgiens-dentistes-en-france.fr chirurgiens-dentistes.fr chiryu.aichi.jp chita.aichi.jp chitose.hokkaido.jp chiyoda.gunma.jp chiyoda.tokyo.jp chizu.tottori.jp chofu.tokyo.jp chonan.chiba.jp chosei.chiba.jp choshi.chiba.jp chowder.jp choyo.kumamoto.jp chtr.k12.ma.us chu.jp chungbuk.kr chungnam.kr chuo.chiba.jp chuo.fukuoka.jp chuo.osaka.jp chuo.tokyo.jp chuo.yamanashi.jp ci.it ciao.jp ciencia.bo cieszyn.pl cim.br ciscofreak.com cistron.nl city.hu civilaviation.aero ck.ua cl.it clan.rip claude.app claudeusercontent.com clerk.app clerkstage.app cleverapps.cc cleverapps.io cleverapps.tech clickrising.net client.scrypted.io cloud-ip.biz cloud-ip.cc cloud.fedoraproject.org cloud.goog cloud.interhostsolutions.be cloud.mistral.run cloud.modelence.app cloud.nospamproxy.com cloud.run cloud66.ws cloudaccess.host cloudaccess.net cloudapp.net cloudbeesusercontent.io cloudflare-ipfs.com cloudflare.app cloudflare.net cloudfront.net cloudfunctions.net cloudjiffy.net cloudns.asia cloudns.be cloudns.biz cloudns.cc cloudns.ch cloudns.cl cloudns.club cloudns.cx cloudns.eu cloudns.in cloudns.info cloudns.nz cloudns.org cloudns.ph cloudns.pro cloudns.pw cloudns.us cloudsite.builders cloudycluster.net cloudzyro.app club.aero club.tw clusterz.app cn-north-1.eb.amazonaws.com.cn cn-northwest-1.eb.amazonaws.com.cn cn.com cn.eu.org cn.in cn.it cn.ua cng.br cnpy.gdn cnt.br co.ae co.ag co.am co.ao co.at co.az co.bb co.bd co.bi co.biz.ng co.bj co.bn co.business co.bw co.bz co.ca co.ci co.cl co.cm co.com co.cr co.cv co.cz co.de co.dk co.dm co.education co.events co.financial co.fo co.gg co.gl co.gy co.hu co.id co.il co.im co.in co.io co.ir co.it co.je co.jp co.ke co.kr co.krd co.lc co.ls co.ma co.me co.mg co.mu co.mw co.mz co.na co.network co.ni co.nl co.no co.nz co.om co.pl co.place co.pn co.ro co.rs co.rw co.scot co.site co.ss co.st co.sz co.technology co.th co.tj co.tm co.tt co.tz co.ua co.ug co.uk co.us co.uz co.ve co.vi co.za co.zm co.zw cockpit.fr-par.scw.cloud cockpit.nl-ams.scw.cloud cockpit.pl-waw.scw.cloud cocotte.jp codara.cloud codeberg.page codepen.app codepen.dev codespot.com codigate.app cog.mi.us col.ng collegefan.org com.ac com.af com.ag com.ai com.al com.am com.ar com.au com.aw com.az com.ba com.bb com.bd com.bh com.bi com.bj com.bm com.bn com.bo com.br com.bs com.bt com.by com.bz com.ci com.cm com.cn com.co com.cu com.cv com.cw com.cy com.de com.dm com.do com.dz com.ec com.ee com.eg com.es com.et com.fj com.fm com.fo com.fr com.ge com.gh com.gi com.gl com.gn com.gp com.gr com.gt com.gu com.gy com.hk com.hn com.hr com.ht com.im com.in com.io com.iq com.jo com.kg com.kh com.ki com.km com.kp com.kw com.ky com.kz com.la com.lb com.lc com.lk com.lr com.lv com.ly com.mg com.mk com.ml com.mo com.ms com.mt com.mu com.mv com.mw com.mx com.my com.na com.nf com.ng com.ni com.nr com.om com.pa com.pe com.pf com.ph com.pk com.pl com.pr com.ps com.pt com.py com.qa com.re com.ro com.ru com.sa com.sb com.sc com.sd com.se com.sg com.sh com.sl com.sn com.so com.ss com.st com.sv com.sy com.tj com.tm com.tn com.to com.tr com.tt com.tw com.ua com.ug com.uy com.uz com.vc com.ve com.vi com.vn com.vu com.ws com.ye com.zm commune.am community-pro.de community-pro.net como.it conf.au conf.lv conference.aero conn.uk consent-portal.bedrock-agentcore.ap-northeast-1.amazonaws.com consent-portal.bedrock-agentcore.ap-northeast-2.amazonaws.com consent-portal.bedrock-agentcore.ap-south-1.amazonaws.com consent-portal.bedrock-agentcore.ap-south-2.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-1.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-2.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-5.amazonaws.com consent-portal.bedrock-agentcore.ap-southeast-7.amazonaws.com consent-portal.bedrock-agentcore.ca-central-1.amazonaws.com consent-portal.bedrock-agentcore.eu-central-1.amazonaws.com consent-portal.bedrock-agentcore.eu-north-1.amazonaws.com consent-portal.bedrock-agentcore.eu-south-1.amazonaws.com consent-portal.bedrock-agentcore.eu-south-2.amazonaws.com consent-portal.bedrock-agentcore.eu-west-1.amazonaws.com consent-portal.bedrock-agentcore.eu-west-2.amazonaws.com consent-portal.bedrock-agentcore.eu-west-3.amazonaws.com consent-portal.bedrock-agentcore.sa-east-1.amazonaws.com consent-portal.bedrock-agentcore.us-east-1.amazonaws.com consent-portal.bedrock-agentcore.us-east-2.amazonaws.com consent-portal.bedrock-agentcore.us-gov-west-1.amazonaws.com consent-portal.bedrock-agentcore.us-west-1.amazonaws.com consent-portal.bedrock-agentcore.us-west-2.amazonaws.com consulado.st consultant.aero consulting.aero cont.ec contagem.br control.aero convex.app convex.cloud convex.site coolblog.jp coop.ar coop.br coop.ht coop.in coop.km coop.mv coop.mw coop.py coop.rw cooperativa.bo copro.uk corespeed.app cosenza.it couchpotatofries.org council.aero coz.br cpa.ec cpa.pro cpanel.site cprapid.com cpserver.com cq.cn cr.it cr.ua craft.me cranky.jp crap.jp crbts.app crd.co cremona.it crew.aero cri.br cri.nz crimea.ua crotone.it cs.in cs.it cs.keliweb.cloud csb.app csx.cc ct.it ct.us ctfcloud.net ctfd.io cue.ec cuiaba.br cuneo.it curitiba.br cust.cloudscale.ch cust.dev.thingdust.io cust.disrec.thingdust.io cust.prod.thingdust.io cust.retrosnub.co.uk cust.testing.thingdust.io custom.metacentrum.cz customer.mythic-beasts.com customer.speedpartner.de cutegirl.jp cutveysites.com cv.ua cx.ua cy.eu.org cyb.ge cyon.link cyon.site cz.eu.org cz.it czeladz.pl czest.pl d.bg d.gv.vc d.se d6.ply.gg daa.jp daegu.kr daejeon.kr daemon.asia daemon.panel.gg dagestan.ru dagestan.su daigo.ibaraki.jp daisen.akita.jp daito.osaka.jp daiwa.hiroshima.jp daklak.vn daknong.vn damnserver.com danang.vn darklang.io date.fukushima.jp date.hokkaido.jp dattolocal.com dattolocal.net dattorelay.com dattoweb.com davvenjarga.no davvesiida.no daynight.jp dazaifu.fukuoka.jp dc.us ddl.fr-par.scw.cloud ddl.nl-ams.scw.cloud ddl.pl-waw.scw.cloud ddns-ip.net ddns.berlin ddns.ge ddns.me ddns.net ddns.wtf ddnsfree.com ddnsgeek.com ddnsguru.com ddnsking.com ddnss.de ddnss.org ddnssec.de de.com de.cool de.eu.org de.object.ncloudstorage.com de.trendhosting.cloud de.us de5.net deatnu.no debian.net deca.jp deci.jp dedibox.fr dedyn.io deed.page deepdynamic.space def.br definima.io definima.net delhi.in dell-ogliastra.it dellogliastra.it demo.datadetect.com demo.jelastic.com democracia.bo demon.nl denmarkeast-01.azurewebsites.net deno-staging.dev deno.dev deno.net dent.ec dep.no deployagent.com deployagent.space deporte.bo des.br desa.id design.aero det.br deus-canvas.com deuxfleurs.eu deuxfleurs.page dev.br dev.cv dev.project-study.com development.run devices.resinstaging.io df.gov.br df.leg.br dfirma.pl dgca.aero dgn.ec dielddanuorri.no dienbien.vn digick.jp digicompute.dev direct.quickconnect.cn direct.quickconnect.to directwp.eu disco.ec discordsays.com discordsez.com discourse.diy discourse.group discourse.team diskstation.me diskussionsbereich.de ditchyourip.com divtasvuodna.no divttasvuotna.no dix.asia dk.eu.org dkonto.pl dl.biz.ng dlugoleka.pl dn.ua dnepropetrovsk.ua dni.us dnipropetrovsk.ua dns-cloud.net dns-dynamic.net dns.army dns.navy dnsabr.com dnsalias.com dnsalias.net dnsalias.org dnsdojo.com dnsdojo.net dnsdojo.org dnsfor.me dnshome.at dnshome.cloud dnshome.de dnshome.eu dnshome.it dnsiskinky.com dnsking.ch dnsup.net dnsupdate.info dnsupdater.de doc.ec docsflowy.site does-it.net doesntexist.com doesntexist.org dojin.com donetsk.ua dongnai.vn dongthap.vn donna.no dontexist.com dontexist.net dontexist.org doomdns.com doomdns.org dopaas.com doshi.yamanashi.jp dovre.no dp.ua dpdns.org dr.in dr.tr draftbit.dev draftbit.page drammen.no drangedal.no drayddns.com dreamhosters.com drive-platform.com drive-platform.io drobak.no drr.ac dscloud.biz dscloud.me dscloud.mobi dsmynas.com dsmynas.net dsmynas.org dst.mi.us dtwh.fr-par.scw.cloud dtwh.nl-ams.scw.cloud dtwh.pl-waw.scw.cloud duckdns.org durumis.com dvrcam.info dvrdns.org dy.fi dyn-berlin.de dyn-ip24.de dyn-o-saur.com dyn.addr.tools dyn.cosidns.de dyn.ddnss.de dyn.home-webserver.de dyn.ninja dyn.now dynalias.com dynalias.net dynalias.org dynamic-dns.info dynamisches-dns.de dynathome.net dyndns-at-home.com dyndns-at-work.com dyndns-blog.com dyndns-free.com dyndns-home.com dyndns-ip.com dyndns-mail.com dyndns-office.com dyndns-pics.com dyndns-remote.com dyndns-server.com dyndns-web.com dyndns-wiki.com dyndns-work.com dyndns.biz dyndns.dappnode.io dyndns.ddnss.de dyndns.info dyndns.org dyndns.tv dyndns.ws dyndns1.de dyndnssec.de dynns.com dynserv.org dynu.net dynuddns.com dynuddns.net dynuhosting.com dynv6.net dyroy.no e.bg e.id e.se e12.ve e164.arpa e2b.app e4.cz east-kazakhstan.su eastasia-01.azurewebsites.net eastasia.azurestaticapps.net eastasiastage-01.azurewebsites.net eastus-01.azurewebsites.net eastus2-01.azurewebsites.net eastus2.azurestaticapps.net eastus2euap-01.azurewebsites.net eastus3-01.azurewebsites.net easypanel.app easypanel.host eating-organic.net eaton.mi.us ebetsu.hokkaido.jp ebina.kanagawa.jp ebino.miyazaki.jp ebiz.tw ec.cc echizen.fukui.jp ecn.br eco.bj eco.br ecologia.bo ecommerce-shop.pl econo.bj economia.bo ed.ao ed.ci ed.cr ed.jp edgecompute.app edgekey-staging.net edgekey.net edgestack.me edgesuite-staging.net edgesuite.net editor-canvas-dev.weweb.app editor-canvas.weweb.app editorx.io edogawa.tokyo.jp edu.ac edu.af edu.al edu.ao edu.ar edu.au edu.az edu.ba edu.bb edu.bd edu.bh edu.bi edu.bj edu.bm edu.bn edu.bo edu.br edu.bs edu.bt edu.bz edu.ci edu.cn edu.co edu.cu edu.cv edu.cw edu.dm edu.do edu.dz edu.ec edu.ee edu.eg edu.es edu.et edu.eu.org edu.fj edu.fm edu.gd edu.ge edu.gh edu.gi edu.gl edu.gn edu.gp edu.gr edu.gt edu.gu edu.gy edu.hk edu.hn edu.ht edu.in edu.io edu.iq edu.it edu.jo edu.kg edu.kh edu.ki edu.km edu.kn edu.kp edu.krd edu.kw edu.ky edu.kz edu.la edu.lb edu.lc edu.lk edu.lr edu.ls edu.lv edu.ly edu.me edu.mg edu.mk edu.ml edu.mn edu.mo edu.ms edu.mt edu.mv edu.mw edu.mx edu.my edu.mz edu.ng edu.ni edu.nr edu.om edu.pa edu.pe edu.pf edu.ph edu.pk edu.pl edu.pn edu.pr edu.ps edu.pt edu.py edu.qa edu.rs edu.ru edu.sa edu.sb edu.sc edu.sd edu.sg edu.sl edu.sn edu.so edu.ss edu.st edu.sv edu.sy edu.tj edu.tm edu.to edu.tr edu.tt edu.tw edu.ua edu.ug edu.uy edu.vc edu.ve edu.vg edu.vn edu.vu edu.ws edu.ye edu.za edu.zm educator.aero edugit.io ee.cd ee.eu.org eek.jp eero-stage.online eero.online egersund.no egoism.jp ehime.jp eid.no eidfjord.no eidsberg.no eidskog.no eidsvoll.no eigersund.no eiheiji.fukui.jp ekloges.cy elastic.k2.cloud elasticbeanstalk.com elblag.pl elementor.cloud elementor.cool elf.site eliv-api.kr eliv-cdn.kr eliv-dns.kr elk.pl elverum.no emb.kw embaixada.st embetsu.hokkaido.jp emergency.aero emergent.cloud emergent.host emilia-romagna.it emiliaromagna.it emp.br emprende.ve empresa.bo emr.it emrappui-prod.af-south-1.amazonaws.com emrappui-prod.ap-east-1.amazonaws.com emrappui-prod.ap-northeast-1.amazonaws.com emrappui-prod.ap-northeast-2.amazonaws.com emrappui-prod.ap-northeast-3.amazonaws.com emrappui-prod.ap-south-1.amazonaws.com emrappui-prod.ap-south-2.amazonaws.com emrappui-prod.ap-southeast-1.amazonaws.com emrappui-prod.ap-southeast-2.amazonaws.com emrappui-prod.ap-southeast-3.amazonaws.com emrappui-prod.ap-southeast-4.amazonaws.com emrappui-prod.ca-central-1.amazonaws.com emrappui-prod.ca-west-1.amazonaws.com emrappui-prod.cn-north-1.amazonaws.com.cn emrappui-prod.cn-northwest-1.amazonaws.com.cn emrappui-prod.eu-central-1.amazonaws.com emrappui-prod.eu-central-2.amazonaws.com emrappui-prod.eu-north-1.amazonaws.com emrappui-prod.eu-south-1.amazonaws.com emrappui-prod.eu-south-2.amazonaws.com emrappui-prod.eu-west-1.amazonaws.com emrappui-prod.eu-west-2.amazonaws.com emrappui-prod.eu-west-3.amazonaws.com emrappui-prod.il-central-1.amazonaws.com emrappui-prod.me-central-1.amazonaws.com emrappui-prod.me-south-1.amazonaws.com emrappui-prod.sa-east-1.amazonaws.com emrappui-prod.us-east-1.amazonaws.com emrappui-prod.us-east-2.amazonaws.com emrappui-prod.us-gov-east-1.amazonaws.com emrappui-prod.us-gov-west-1.amazonaws.com emrappui-prod.us-west-1.amazonaws.com emrappui-prod.us-west-2.amazonaws.com emrnotebooks-prod.af-south-1.amazonaws.com emrnotebooks-prod.ap-east-1.amazonaws.com emrnotebooks-prod.ap-northeast-1.amazonaws.com emrnotebooks-prod.ap-northeast-2.amazonaws.com emrnotebooks-prod.ap-northeast-3.amazonaws.com emrnotebooks-prod.ap-south-1.amazonaws.com emrnotebooks-prod.ap-south-2.amazonaws.com emrnotebooks-prod.ap-southeast-1.amazonaws.com emrnotebooks-prod.ap-southeast-2.amazonaws.com emrnotebooks-prod.ap-southeast-3.amazonaws.com emrnotebooks-prod.ap-southeast-4.amazonaws.com emrnotebooks-prod.ca-central-1.amazonaws.com emrnotebooks-prod.ca-west-1.amazonaws.com emrnotebooks-prod.cn-north-1.amazonaws.com.cn emrnotebooks-prod.cn-northwest-1.amazonaws.com.cn emrnotebooks-prod.eu-central-1.amazonaws.com emrnotebooks-prod.eu-central-2.amazonaws.com emrnotebooks-prod.eu-north-1.amazonaws.com emrnotebooks-prod.eu-south-1.amazonaws.com emrnotebooks-prod.eu-south-2.amazonaws.com emrnotebooks-prod.eu-west-1.amazonaws.com emrnotebooks-prod.eu-west-2.amazonaws.com emrnotebooks-prod.eu-west-3.amazonaws.com emrnotebooks-prod.il-central-1.amazonaws.com emrnotebooks-prod.me-central-1.amazonaws.com emrnotebooks-prod.me-south-1.amazonaws.com emrnotebooks-prod.sa-east-1.amazonaws.com emrnotebooks-prod.us-east-1.amazonaws.com emrnotebooks-prod.us-east-2.amazonaws.com emrnotebooks-prod.us-gov-east-1.amazonaws.com emrnotebooks-prod.us-gov-west-1.amazonaws.com emrnotebooks-prod.us-west-1.amazonaws.com emrnotebooks-prod.us-west-2.amazonaws.com emrstudio-prod.af-south-1.amazonaws.com emrstudio-prod.ap-east-1.amazonaws.com emrstudio-prod.ap-northeast-1.amazonaws.com emrstudio-prod.ap-northeast-2.amazonaws.com emrstudio-prod.ap-northeast-3.amazonaws.com emrstudio-prod.ap-south-1.amazonaws.com emrstudio-prod.ap-south-2.amazonaws.com emrstudio-prod.ap-southeast-1.amazonaws.com emrstudio-prod.ap-southeast-2.amazonaws.com emrstudio-prod.ap-southeast-3.amazonaws.com emrstudio-prod.ap-southeast-4.amazonaws.com emrstudio-prod.ca-central-1.amazonaws.com emrstudio-prod.ca-west-1.amazonaws.com emrstudio-prod.cn-north-1.amazonaws.com.cn emrstudio-prod.cn-northwest-1.amazonaws.com.cn emrstudio-prod.eu-central-1.amazonaws.com emrstudio-prod.eu-central-2.amazonaws.com emrstudio-prod.eu-north-1.amazonaws.com emrstudio-prod.eu-south-1.amazonaws.com emrstudio-prod.eu-south-2.amazonaws.com emrstudio-prod.eu-west-1.amazonaws.com emrstudio-prod.eu-west-2.amazonaws.com emrstudio-prod.eu-west-3.amazonaws.com emrstudio-prod.il-central-1.amazonaws.com emrstudio-prod.me-central-1.amazonaws.com emrstudio-prod.me-south-1.amazonaws.com emrstudio-prod.sa-east-1.amazonaws.com emrstudio-prod.us-east-1.amazonaws.com emrstudio-prod.us-east-2.amazonaws.com emrstudio-prod.us-gov-east-1.amazonaws.com emrstudio-prod.us-gov-west-1.amazonaws.com emrstudio-prod.us-west-1.amazonaws.com emrstudio-prod.us-west-2.amazonaws.com en.it ena.gifu.jp encoreapi.com encr.app endofinternet.net endofinternet.org endoftheinternet.org enebakk.no enf.br eng.br eng.ec eng.jo eng.pro engerdal.no engine.aero engineer.aero eniwa.hokkaido.jp enna.it ens.tn enscaled.sg ent.platform.sh enterprisecloud.nu entertainment.aero entrypages.net equipment.aero er.in erimo.hokkaido.jp erotica.hu erotika.hu erp.dev es-1.axarnet.cloud es.eu.org es.gov.br es.kr es.leg.br esan.hokkaido.jp esashi.hokkaido.jp esm.ec esp.br est-a-la-maison.com est-a-la-masion.com est-le-patron.com est-mon-blogueur.com est.pr etajima.hiroshima.jp etc.br eti.br etne.no etnedal.no eu-1.evennode.com eu-2.evennode.com eu-3.evennode.com eu-4.evennode.com eu-central-1.elasticbeanstalk.com eu-central-2.elasticbeanstalk.com eu-north-1.elasticbeanstalk.com eu-south-1.elasticbeanstalk.com eu-south-2.elasticbeanstalk.com eu-west-1.convex.cloud eu-west-1.convex.site eu-west-1.elasticbeanstalk.com eu-west-2.elasticbeanstalk.com eu-west-3.elasticbeanstalk.com eu.cc eu.com eu.encoway.cloud eu.int eu.meteorapp.com eu.ngrok.io eu.org eu.platform.sh eu.pythonanywhere.com eu.smithbox.dev eu.vesence.app eu1-plenit.com eun.eg eureka.zone eurodir.ru evenassi.no evenes.no evje-og-hornnes.no exchange.aero exe.xyz execute-api.af-south-1.amazonaws.com execute-api.ap-east-1.amazonaws.com execute-api.ap-northeast-1.amazonaws.com execute-api.ap-northeast-2.amazonaws.com execute-api.ap-northeast-3.amazonaws.com execute-api.ap-south-1.amazonaws.com execute-api.ap-south-2.amazonaws.com execute-api.ap-southeast-1.amazonaws.com execute-api.ap-southeast-2.amazonaws.com execute-api.ap-southeast-3.amazonaws.com execute-api.ap-southeast-4.amazonaws.com execute-api.ap-southeast-5.amazonaws.com execute-api.ca-central-1.amazonaws.com execute-api.ca-west-1.amazonaws.com execute-api.cn-north-1.amazonaws.com.cn execute-api.cn-northwest-1.amazonaws.com.cn execute-api.eu-central-1.amazonaws.com execute-api.eu-central-2.amazonaws.com execute-api.eu-north-1.amazonaws.com execute-api.eu-south-1.amazonaws.com execute-api.eu-south-2.amazonaws.com execute-api.eu-west-1.amazonaws.com execute-api.eu-west-2.amazonaws.com execute-api.eu-west-3.amazonaws.com execute-api.il-central-1.amazonaws.com execute-api.me-central-1.amazonaws.com execute-api.me-south-1.amazonaws.com execute-api.sa-east-1.amazonaws.com execute-api.us-east-1.amazonaws.com execute-api.us-east-2.amazonaws.com execute-api.us-gov-east-1.amazonaws.com execute-api.us-gov-west-1.amazonaws.com execute-api.us-west-1.amazonaws.com execute-api.us-west-2.amazonaws.com exnet.su experts-comptables.fr expo.app express.aero ezproxy.kuleuven.be f.bg f.se f5.si faable.link fakefur.jp fam.pk familyds.com familyds.net familyds.org fantasyleague.cc far.br farsund.no fashionstore.jp fastedge.app fastly-edge.com fastly-terrarium.com fastlylb.net fastvps-server.com fastvps.host fastvps.site fauske.no fbx-os.fr fbxos.fr fc.it fe.it federation.aero fedje.no fedorainfracloud.org fedorapeople.org feedback.ac feira.br fem.jp fentiger.mythic-beasts.com fermo.it ferrara.it ferrite.run feste-ip.net fet.no fetsund.no fg.it fh-muenster.io fh.se fhs.no fhsk.se fhv.se fi.cloudplatform.fi fi.cr fi.eu.org fi.it fie.ee figma-gov.site figma.site file.core.usgovcloudapi.net file.core.windows.net filegear-sg.me filegear.me film.hu fin.ec fin.in fin.tn finnoy.no firebaseapp.com firenze.it firewall-gateway.com firewall-gateway.de firewall-gateway.net firewalledreplit.co firm.dk firm.ht firm.in firm.nf firm.ng firm.ro firm.ve fitjar.no fj.cn fj.kg fjaler.no fjell.no fl.us fla.no flakstad.no flatanger.no fldrv.com flekkefjord.no flesberg.no flier.jp flight.aero flog.br flop.jp floppy.jp flora.no florence.it floripa.br floro.no flt.cloud.muni.cz flutterflow.app fly.dev flypod.page fm.br fm.it fm.jo fm.no fn.amba.host fnc.fr-par.scw.cloud fnd.br foggia.it folkebibl.no folldal.no fool.jp for-better.biz for-more.biz for-our.info for-some.biz for-the.biz forde.no forgeblocks.com forgot.her.name forgot.his.name forks.wa.us forli-cesena.it forlicesena.it forms.ac forsand.no fortal.br forum.hu forumz.info fosnes.no fot.br fot.ec foundable.app foz.br fr-1.paas.massivegrid.net fr-par-1.baremetal.scw.cloud fr-par-2.baremetal.scw.cloud fr.eu.org fr.it fra1-de.cloudjiffy.net frame.awenusercontent.com frame.claudeusercontent.com framer.ai framer.app framer.media framer.photos framer.website framer.wiki framercanvas.com framersandbox.com frana.no francecentral-01.azurewebsites.net francesouth-01.azurewebsites.net fredrikstad.no freebox-os.com freebox-os.fr freeboxos.com freeboxos.fr freeddns.org freeddns.us freedesktop.org freemyip.com freesite.host freetls.fastly.net freight.aero frenchkiss.jp freshasite.com friuli-v-giulia.it friuli-ve-giulia.it friuli-vegiulia.it friuli-venezia-giulia.it friuli-veneziagiulia.it friuli-vgiulia.it friuliv-giulia.it friulive-giulia.it friulivegiulia.it friulivenezia-giulia.it friuliveneziagiulia.it friulivgiulia.it frmr.app frmr.build frmr.link frmr.run frogn.no froland.no from-ak.com from-al.com from-ar.com from-az.net from-ca.com from-co.net from-ct.com from-dc.com from-de.com from-fl.com from-ga.com from-hi.com from-ia.com from-id.com from-il.com from-in.com from-ks.com from-ky.com from-la.net from-ma.com from-md.com from-me.org from-mi.com from-mn.com from-mo.com from-ms.com from-mt.com from-nc.com from-nd.com from-ne.com from-nh.com from-nj.com from-nm.com from-nv.com from-ny.net from-oh.com from-ok.com from-or.com from-pa.com from-pr.com from-ri.com from-sc.com from-sd.com from-tn.com from-tx.com from-ut.com from-va.com from-vt.com from-wa.com from-wi.com from-wv.com from-wy.com from.hr from.tv frontend.encr.app frosinone.it frosta.no froya.no fs.kg fspages.org fst.br ftpaccess.cc fuchu.hiroshima.jp fuchu.tokyo.jp fuchu.toyama.jp fudai.iwate.jp fuefuki.yamanashi.jp fuel.aero fuettertdasnetz.de fuji.shizuoka.jp fujieda.shizuoka.jp fujiidera.osaka.jp fujikawa.shizuoka.jp fujikawa.yamanashi.jp fujikawaguchiko.yamanashi.jp fujimi.nagano.jp fujimi.saitama.jp fujimino.saitama.jp fujinomiya.shizuoka.jp fujioka.gunma.jp fujisato.akita.jp fujisawa.iwate.jp fujisawa.kanagawa.jp fujishiro.ibaraki.jp fujiyoshida.yamanashi.jp fukagawa.hokkaido.jp fukaya.saitama.jp fukuchi.fukuoka.jp fukuchiyama.kyoto.jp fukudomi.saga.jp fukui.fukui.jp fukui.jp fukumitsu.toyama.jp fukuoka.jp fukuroi.shizuoka.jp fukusaki.hyogo.jp fukushima.fukushima.jp fukushima.hokkaido.jp fukushima.jp fukuyama.hiroshima.jp funabashi.chiba.jp funagata.yamagata.jp funahashi.toyama.jp functions.fnc.fr-par.scw.cloud funnels.cx fuoisku.no fuossko.no furano.hokkaido.jp furry.biz furubira.hokkaido.jp furudono.fukushima.jp furukawa.miyagi.jp fusa.no fusebase.site fuso.aichi.jp fussa.tokyo.jp futaba.fukushima.jp futsu.nagasaki.jp futtsu.chiba.jp futurehosting.at futuremailing.at fvg.it fylkesbibl.no fyresdal.no g.bg g.se g12.br ga.us gadget.app gadget.host gaivuotna.no gal.ec galsa.no gamagori.aichi.jp game-host.org game-server.cc game.tw games.hu gamo.shiga.jp gamvik.no gangaviika.no gangwon.kr gaular.no gausdal.no gb.net gc.ca gcorecdn.com gcp.databricksapps.com gd.cn gda.pl gdansk.pl gdynia.pl ge.it geek.nz geekgalaxy.com gehirn.ne.jp geisei.kochi.jp gen.in gen.mi.us gen.ng gen.nz gen.tr genkai.saga.jp genoa.it genova.it gentapps.com gentlentapis.com geo.br georgia.su germanynorth-01.azurewebsites.net germanywestcentral-01.azurewebsites.net getadri.app getmyip.com gets-it.net ggf.br ggff.net gh.srv.us gialai.vn giehtavuoatna.no gielda.no gifu.gifu.jp gifu.jp gig-harbor.wa.us giize.com gildeskal.no ginan.gifu.jp ginowan.okinawa.jp ginoza.okinawa.jp ginta.page girlfriend.jp girly.jp giske.no git-pages.rit.edu git-repos.de gitbook.io github.app github.io githubpreview.dev githubusercontent.com gitlab.io gitmoap.page gitpage.si gjemnes.no gjerdrum.no gjerstad.no gjesdal.no gjovik.no gkp.pk gl.srv.us gleeze.com glideos.app gliding.aero glitch.me gliwice.pl global.prod.fastly.net global.ssl.fastly.net glogow.pl gloomy.jp gloppen.no glug.org.uk gmina.pl gniezno.pl go.amba.host go.biz.ng go.ci go.cr go.dyndns.org go.gov.br go.id go.it go.jp go.ke go.kr go.leg.br go.th go.tj go.tz go.ug gob.ar gob.bo gob.cl gob.cu gob.do gob.ec gob.es gob.gt gob.hn gob.mx gob.ni gob.pa gob.pe gob.pk gob.sv gob.ve gobo.wakayama.jp godaddysites.com godo.gifu.jp gog.pk goiania.br goip.de gojome.akita.jp gok.pk gokase.miyazaki.jp gol.no golffan.us gonna.jp gonohe.aomori.jp googleapis.com googlecode.com gop.pk gorizia.it gorlice.pl gos.pk gose.nara.jp gosen.niigata.jp goshiki.hyogo.jp gotdns.ch gotdns.com gotdns.org gotemba.shizuoka.jp goto.nagasaki.jp gotpantheon.com gotsu.shimane.jp goupile.fr gouv.ci gouv.fr gouv.ht gouv.km gouv.ml gouv.sn gov.ac gov.ae gov.af gov.al gov.ao gov.ar gov.as gov.au gov.az gov.ba gov.bb gov.bd gov.bf gov.bh gov.bm gov.bn gov.br gov.bs gov.bt gov.bw gov.by gov.bz gov.cd gov.cl gov.cm gov.cn gov.co gov.cx gov.cy gov.cz gov.de gov.dm gov.do gov.dz gov.ec gov.ee gov.eg gov.et gov.fj gov.gd gov.ge gov.gh gov.gi gov.gn gov.gr gov.gu gov.gy gov.hk gov.ie gov.il gov.in gov.io gov.iq gov.ir gov.it gov.jo gov.kg gov.kh gov.ki gov.km gov.kn gov.kp gov.kw gov.kz gov.la gov.lb gov.lc gov.lk gov.lr gov.ls gov.lt gov.lv gov.ly gov.ma gov.me gov.mg gov.mk gov.ml gov.mn gov.mo gov.mr gov.ms gov.mu gov.mv gov.mw gov.my gov.mz gov.na gov.nc.tr gov.ng gov.nl gov.nr gov.om gov.ph gov.pk gov.pl gov.pn gov.pr gov.ps gov.pt gov.pw gov.py gov.qa gov.rs gov.ru gov.rw gov.sa gov.sb gov.sc gov.scot gov.sd gov.sg gov.sh gov.sl gov.so gov.ss gov.sx gov.sy gov.tj gov.tl gov.tm gov.tn gov.to gov.tr gov.tt gov.tw gov.ua gov.ug gov.uk gov.vc gov.ve gov.vn gov.ws gov.ye gov.za gov.zm gov.zw government.aero govt.nz gr.com gr.eu.org gr.it gr.jp grafana-dev.net grajewo.pl gran.no grane.no granvin.no graphic.design gratangen.no grayjayleagues.com greater.jp grebedoc.dev greta.fr greybull.site grimstad.no griw.gov.pl grok.me groks-the.info groks-this.info grondar.za grong.no grosseto.it groundhandling.aero group.aero grozny.ru grozny.su grp.lk gru.br grue.no gs.aa.no gs.ah.no gs.bu.no gs.cn gs.fm.no gs.hl.no gs.hm.no gs.jan-mayen.no gs.mr.no gs.nl.no gs.nt.no gs.of.no gs.ol.no gs.oslo.no gs.rl.no gs.sf.no gs.st.no gs.svalbard.no gs.tm.no gs.tr.no gs.va.no gs.vf.no gsj.bz gsm.pl gu.cc gu.us guam.gu gub.uy gujarat.in gujo.gifu.jp gulen.no gunma.jp guovdageaidnu.no gushikami.okinawa.jp gv.ao gv.at gv.uy gv.vc gwangju.kr gx.cn gye.ec gyeongbuk.kr gyeonggi.kr gyeongnam.kr gyokuto.kumamoto.jp gz.cn h.bg h.se ha.cn ha.no habikino.osaka.jp habmer.no haboro.hokkaido.jp hacca.jp hachijo.tokyo.jp hachinohe.aomori.jp hachioji.tokyo.jp hachirogata.akita.jp hackclub.app hadano.kanagawa.jp hadsel.no haebaru.okinawa.jp haga.tochigi.jp hagebostad.no hagi.yamaguchi.jp hagiang.vn haibara.shizuoka.jp haiduong.vn haiphong.vn hakata.fukuoka.jp hakodate.hokkaido.jp hakone.kanagawa.jp hakuba.nagano.jp hakui.ishikawa.jp hakusan.ishikawa.jp halden.no half.host halfmoon.jp halsa.no ham-radio-op.net hamada.shimane.jp hamamatsu.shizuoka.jp hamar.no hamaroy.no hamatama.saga.jp hamatonbetsu.hokkaido.jp hammarfeasta.no hammerfest.no hamura.tokyo.jp hanam.vn hanamaki.iwate.jp hanamigawa.chiba.jp hanawa.fukushima.jp handa.aichi.jp handcrafted.jp hanggliding.aero hannan.osaka.jp hanno.saitama.jp hanoi.vn hanyu.saitama.jp hapmir.no happou.akita.jp hara.nagano.jp haram.no hareid.no harima.hyogo.jp harstad.no hasama.oita.jp hasami.nagasaki.jp hashbang.sh hashikami.aomori.jp hashima.gifu.jp hashimoto.wakayama.jp hasuda.saitama.jp hasura-app.io hasura.app hasvik.no hateblo.jp hatenablog.com hatenablog.jp hatenadiary.com hatenadiary.jp hatenadiary.org hatinh.vn hatogaya.saitama.jp hatoyama.saitama.jp hatsukaichi.hiroshima.jp hattfjelldal.no haugesund.no haugiang.vn hayakawa.yamanashi.jp hayashima.okayama.jp hazu.aichi.jp hb.cldmail.ru hb.cn he.cn health-carereform.com health.nz health.vn heavy.jp heguri.nara.jp heimdns.de heimdns.online heiyu.space hekinan.aichi.jp helioho.st heliohost.us hemne.no hemnes.no hemsedal.no hepforge.org her.jp herad.no hercules-dev.com here-apps.io here-for-more.info here.now herokuapp.com heroy.more-og-romsdal.no heroy.nordland.no heteml.net heyflow.page heyflow.site hf.space hi.cn hi.us hicam.net hichiso.gifu.jp hida.gifu.jp hidaka.hokkaido.jp hidaka.kochi.jp hidaka.saitama.jp hidaka.wakayama.jp hidns.cc hidns.co hidns.vip higashi.fukuoka.jp higashi.fukushima.jp higashi.okinawa.jp higashiagatsuma.gunma.jp higashichichibu.saitama.jp higashihiroshima.hiroshima.jp higashiizu.shizuoka.jp higashiizumo.shimane.jp higashikagawa.kagawa.jp higashikagura.hokkaido.jp higashikawa.hokkaido.jp higashikurume.tokyo.jp higashimatsushima.miyagi.jp higashimatsuyama.saitama.jp higashimurayama.tokyo.jp higashinaruse.akita.jp higashine.yamagata.jp higashiomi.shiga.jp higashiosaka.osaka.jp higashishirakawa.gifu.jp higashisumiyoshi.osaka.jp higashitsuno.kochi.jp higashiura.aichi.jp higashiyama.kyoto.jp higashiyamato.tokyo.jp higashiyodogawa.osaka.jp higashiyoshino.nara.jp hiho.jp hiji.oita.jp hikari.yamaguchi.jp hikawa.shimane.jp hikimi.shimane.jp hikone.shiga.jp himeji.hyogo.jp himeshima.oita.jp himi.toyama.jp hino.tokyo.jp hino.tottori.jp hinode.tokyo.jp hinohara.tokyo.jp hioki.kagoshima.jp hippy.jp hirado.nagasaki.jp hiraizumi.iwate.jp hirakata.osaka.jp hiranai.aomori.jp hirara.okinawa.jp hirata.fukushima.jp hiratsuka.kanagawa.jp hiraya.nagano.jp hirogawa.wakayama.jp hirokawa.fukuoka.jp hirono.fukushima.jp hirono.iwate.jp hiroo.hokkaido.jp hirosaki.aomori.jp hiroshima.jp hisayama.fukuoka.jp hita.oita.jp hitachi.ibaraki.jp hitachinaka.ibaraki.jp hitachiomiya.ibaraki.jp hitachiota.ibaraki.jp hitra.no hizen.saga.jp hjartdal.no hjelmeland.no hk.cn hk.com hk.org hl.cn hl.no hlx.live hlx.page hm.no hn.cn hoabinh.vn hobby-site.com hobby-site.org hobol.no hof.no hofu.yamaguchi.jp hokkaido.jp hokksund.no hokuryu.hokkaido.jp hokuto.hokkaido.jp hokuto.yamanashi.jp hol.no hole.no holmestrand.no holtalen.no holy.jp home-webserver.de home.arpa home.dyndns.org home64.de homebuilt.aero homedns.org homeftp.net homeftp.org homeip.net homelinux.com homelinux.net homelinux.org homesecuritymac.com homesecuritypc.com homesklep.pl homeunix.com homeunix.net homeunix.org honai.ehime.jp honbetsu.hokkaido.jp honefoss.no hongo.hiroshima.jp honjo.akita.jp honjo.saitama.jp honjyo.akita.jp hoplix.shop hopto.me hopto.org hoquiam.wa.us hornindal.no horokanai.hokkaido.jp horonobe.hokkaido.jp horten.no hosp.uk hosted-by-files.com hostedpi.com hostilo.page hosting-cluster.nl hosting.agentlab.page hosting.agentlab.run hostney.app hostney.cloud hostyhosting.io hotel.hu hotel.lk hotel.tz hotelwithflight.com hoyanger.no hoylandet.no hr.eu.org hra.health hrsn.dev hs.kr hstgr.cloud html2site.com httpbin.org hu.eu.org hu.net hue.vn huissier-justice.fr hungry.jp hungyen.vn hurdal.no hurum.no hvaler.no hyllestad.no hyogo.jp hypernode.io hyuga.miyazaki.jp i.bg i.ng i.ph i.se i234.me ia.bo ia.br ia.us ia.ve iamallama.com ibara.okayama.jp ibaraki.ibaraki.jp ibaraki.jp ibaraki.osaka.jp ibestad.no ibigawa.gifu.jp ibr.ec ibxos.it ic.gov.pl ichiba.tokushima.jp ichihara.chiba.jp ichikai.tochigi.jp ichikawa.chiba.jp ichikawa.hyogo.jp ichikawamisato.yamanashi.jp ichinohe.iwate.jp ichinomiya.aichi.jp ichinomiya.chiba.jp ichinoseki.iwate.jp icp0.io icp1.io icurus.jp id.au id.bd id.cv id.firewalledreplit.co id.fj id.forgerock.io id.ir id.lv id.ly id.repl.co id.replit.app id.us id.vn ide.kyoto.jp idf.il idrett.no idv.hk idv.tw ie.eu.org if.ua ifr.fr-par.scw.cloud ifr.nl-ams.scw.cloud ifr.pl-waw.scw.cloud iglesias-carbonia.it iglesiascarbonia.it iheya.okinawa.jp iida.nagano.jp iide.yamagata.jp iijima.nagano.jp iitate.fukushima.jp iiyama.nagano.jp iizuka.fukuoka.jp iizuna.nagano.jp ikaruga.nara.jp ikata.ehime.jp ikawa.akita.jp ikeda.fukui.jp ikeda.gifu.jp ikeda.hokkaido.jp ikeda.nagano.jp ikeda.osaka.jp iki.fi iki.nagasaki.jp ikoma.nara.jp ikusaka.nagano.jp il-central-1.elasticbeanstalk.com il.eu.org il.us ilawa.pl iliadboxos.it ilovecollege.info im.it imabari.ehime.jp imakane.hokkaido.jp imari.saga.jp imb.br imizu.toyama.jp imperia.it in-addr.arpa in-berlin.de in-brb.de in-butter.de in-dsl.de in-dsl.net in-dsl.org in-the-band.net in-vpn.de in-vpn.net in-vpn.org in.eu.org in.net in.ngrok.io in.ni in.rs in.th in.ua in.us ina.ibaraki.jp ina.nagano.jp ina.saitama.jp inabe.mie.jp inagawa.hyogo.jp inagi.tokyo.jp inami.toyama.jp inami.wakayama.jp inashiki.ibaraki.jp inatsuki.fukuoka.jp inawashiro.fukushima.jp inazawa.aichi.jp inc.hk incheon.kr ind.br ind.gt ind.in ind.kw ind.tn independent-commission.uk independent-inquest.uk independent-inquiry.uk independent-panel.uk independent-review.uk inderoy.no indevs.in indiasouthcentral-01.azurewebsites.net indigena.bo indonesiacentral-01.azurewebsites.net industria.bo ine.kyoto.jp inf.br inf.cu inf.mk inf.ua info.az info.bb info.bd info.bj info.bo info.cx info.ec info.eg info.et info.fj info.gu info.ht info.hu info.in info.ke info.ki info.la info.ls info.ml info.mv info.nf info.ni info.nr info.pl info.pr info.ro info.sd info.tn info.tr info.tt info.tz info.ve info.vn info.zm infusion-ai.cloud ing.pa ingatlan.hu ino.kochi.jp inst.ml instance.datadetect.com instances.spawn.cc insurance.aero int.apple int.ar int.az int.bo int.ci int.cv int.eu.org int.in int.la int.lk int.mv int.mw int.ni int.pt int.ru int.tj int.ve int.vn int.yt internet-dns.de internet.in intl.tn intouch.email inuyama.aichi.jp inzai.chiba.jp io.in io.kr io.noc.ruhr-uni-bochum.de io.vn iobb.net iopsys.se ip-ddns.com ip-dynamic.org ip.linodeusercontent.com ip6.arpa ipdisk.co.kr ipfs.io ipfs.nftstorage.link ipfs.storacha.link ipfs.w3s.link ipifony.net iptime.org ipv64.de ipv64.net iqhs.pl ir.md iran.liara.run iris.arpa iruma.saitama.jp is-a-anarchist.com is-a-blogger.com is-a-bookkeeper.com is-a-bruinsfan.org is-a-bulls-fan.com is-a-candidate.org is-a-caterer.com is-a-celticsfan.org is-a-chef.com is-a-chef.net is-a-chef.org is-a-conservative.com is-a-cpa.com is-a-cubicle-slave.com is-a-democrat.com is-a-designer.com is-a-doctor.com is-a-financialadvisor.com is-a-fullstack.dev is-a-geek.com is-a-geek.net is-a-geek.org is-a-good.dev is-a-green.com is-a-guru.com is-a-hard-worker.com is-a-hunter.com is-a-knight.org is-a-landscaper.com is-a-lawyer.com is-a-liberal.com is-a-libertarian.com is-a-linux-user.org is-a-llama.com is-a-musician.com is-a-nascarfan.com is-a-nurse.com is-a-painter.com is-a-patsfan.org is-a-personaltrainer.com is-a-photographer.com is-a-player.com is-a-republican.com is-a-rockstar.com is-a-socialist.com is-a-soxfan.org is-a-student.com is-a-teacher.com is-a-techie.com is-a-therapist.com is-a.dev is-a.si is-an-accountant.com is-an-actor.com is-an-actress.com is-an-anarchist.com is-an-artist.com is-an-engineer.com is-an-entertainer.com is-by.us is-certified.com is-cool.dev is-found.org is-gone.com is-into-anime.com is-into-cars.com is-into-cartoons.com is-into-games.com is-leet.com is-local.org is-lost.org is-not-a.dev is-not-certified.com is-saved.org is-slick.com is-uberleet.com is-very-bad.org is-very-evil.org is-very-good.org is-very-nice.org is-very-sweet.org is-with-theband.com is.eu.org is.gov.pl is.here.io is.it isa-geek.com isa-geek.net isa-geek.org isa-hockeynut.com isa.kagoshima.jp isa.us isahaya.nagasaki.jp ise.mie.jp isehara.kanagawa.jp isen.kagoshima.jp isernia.it iserv.dev iserv.host iservschule.de isesaki.gunma.jp ishigaki.okinawa.jp ishikari.hokkaido.jp ishikawa.fukushima.jp ishikawa.jp ishikawa.okinawa.jp ishinomaki.miyagi.jp isla.pr ispmanager.name israelcentral-01.azurewebsites.net israelnorthwest-01.azurewebsites.net isshiki.aichi.jp issmarterthanyou.com isteingeek.de istmein.de isumi.chiba.jp it.ao it.bd it.com it.eu.org it.kr it1.eur.aruba.jenv-aruba.cloud it1.jenv-aruba.cloud itabashi.tokyo.jp itako.ibaraki.jp itakura.gunma.jp italynorth-01.azurewebsites.net itami.hyogo.jp itano.tokushima.jp itayanagi.aomori.jp itcouldbewor.se itigo.jp ito.shizuoka.jp itoigawa.niigata.jp itoman.okinawa.jp its.me ivano-frankivsk.ua ivanovo.su iveland.no ivgu.no ivory.ne.jp iwade.wakayama.jp iwafune.tochigi.jp iwaizumi.iwate.jp iwaki.fukushima.jp iwakuni.yamaguchi.jp iwakura.aichi.jp iwama.ibaraki.jp iwamizawa.hokkaido.jp iwanai.hokkaido.jp iwanuma.miyagi.jp iwata.shizuoka.jp iwate.iwate.jp iwate.jp iwatsuki.saitama.jp iwi.nz iyo.ehime.jp iz.hr izena.okinawa.jp izu.shizuoka.jp izumi.kagoshima.jp izumi.osaka.jp izumiotsu.osaka.jp izumisano.osaka.jp izumizaki.fukushima.jp izumo.shimane.jp izumozaki.niigata.jp izunokuni.shizuoka.jp j.bg j.layershift.co.uk j.scaleforce.com.cy j.scaleforce.net jab.br jambyl.su jampa.br jan-mayen.no japaneast-01.azurewebsites.net japanwest-01.azurewebsites.net jaworzno.pl jc.neen.it jcloud-ver-jpc.ik-server.com jcloud.ik-server.com jcloud.kz jdevcloud.com jdf.br jed.wafaicloud.com jeez.jp jeju.kr jelastic.dogado.eu jelastic.saveincloud.net jelastic.team jele.cloud jele.club jele.host jele.io jele.site jelenia-gora.pl jellybean.jp jeonbuk.kr jeonnam.kr jessheim.no jevnaker.no jgora.pl jinsekikogen.hiroshima.jp jioindiacentral-01.azurewebsites.net jioindiawest-01.azurewebsites.net jl.cn jls-sto1.elastx.net jls-sto2.elastx.net jls-sto3.elastx.net joboji.iwate.jp joetsu.niigata.jp jogasz.hu johana.toyama.jp joinmc.link joinville.br jolster.no jondal.no jor.br jorpeland.no joso.ibaraki.jp jote.cloud jotelulu.cloud journal.aero journalist.aero jouwweb.site joyo.kyoto.jp jozi.biz jp.eu.org jp.jp4.object.ncpstorage.com jp.jp4.object.private.ncpstorage.com jp.jp5.object.ncpstorage.com jp.jp5.object.private.ncpstorage.com jp.net jp.ngrok.io jp.object.ncpstorage.com jp.object.private.ncpstorage.com jpn.com jpn.org js.cn js.org js.wpenginepowered.com ju.mp jur.pro jus.br jx.cn k.bg k.se k12.ak.us k12.al.us k12.ar.us k12.as.us k12.az.us k12.ca.us k12.co.us k12.ct.us k12.dc.us k12.ec k12.fl.us k12.ga.us k12.gu.us k12.ia.us k12.id.us k12.il k12.il.us k12.in.us k12.ks.us k12.ky.us k12.la.us k12.ma.us k12.md.us k12.me.us k12.mi.us k12.mn.us k12.mo.us k12.ms.us k12.mt.us k12.nc.us k12.ne.us k12.nh.us k12.nj.us k12.nm.us k12.nv.us k12.ny.us k12.oh.us k12.ok.us k12.or.us k12.pa.us k12.pr.us k12.sc.us k12.tn.us k12.tr k12.tx.us k12.ut.us k12.va.us k12.vi k12.vi.us k12.vt.us k12.wa.us k12.wi.us k12.wy.us k8s.fr-par.scw.cloud k8s.nl-ams.scw.cloud k8s.pl-waw.scw.cloud k8s.scw.cloud kaas.gg kadena.okinawa.jp kadogawa.miyazaki.jp kadoma.osaka.jp kafjord.no kafk.fr-par.scw.cloud kafk.nl-ams.scw.cloud kafk.pl-waw.scw.cloud kaga.ishikawa.jp kagami.kochi.jp kagamiishi.fukushima.jp kagamino.okayama.jp kagawa.jp kagoshima.jp kagoshima.kagoshima.jp kaho.fukuoka.jp kahoku.ishikawa.jp kahoku.yamagata.jp kai.yamanashi.jp kainan.tokushima.jp kainan.wakayama.jp kaisei.kanagawa.jp kaita.hiroshima.jp kaizuka.osaka.jp kakamigahara.gifu.jp kakegawa.shizuoka.jp kakinoki.shimane.jp kakogawa.hyogo.jp kakuda.miyagi.jp kalisz.pl kalmykia.ru kalmykia.su kaluga.su kamagaya.chiba.jp kamaishi.iwate.jp kamakura.kanagawa.jp kameoka.kyoto.jp kameyama.mie.jp kami.kochi.jp kami.miyagi.jp kamiamakusa.kumamoto.jp kamifurano.hokkaido.jp kamigori.hyogo.jp kamiichi.toyama.jp kamiizumi.saitama.jp kamijima.ehime.jp kamikawa.hokkaido.jp kamikawa.hyogo.jp kamikawa.saitama.jp kamikitayama.nara.jp kamikoani.akita.jp kamimine.saga.jp kaminokawa.tochigi.jp kaminoyama.yamagata.jp kamioka.akita.jp kamisato.saitama.jp kamishihoro.hokkaido.jp kamisu.ibaraki.jp kamisunagawa.hokkaido.jp kamitonda.wakayama.jp kamitsue.oita.jp kamo.kyoto.jp kamo.niigata.jp kamoenai.hokkaido.jp kamogawa.chiba.jp kanagawa.jp kanan.osaka.jp kanazawa.ishikawa.jp kanegasaki.iwate.jp kaneyama.fukushima.jp kaneyama.yamagata.jp kani.gifu.jp kanie.aichi.jp kanmaki.nara.jp kanna.gunma.jp kannami.shizuoka.jp kanonji.kagawa.jp kanoya.kagoshima.jp kanra.gunma.jp kanuma.tochigi.jp kanzaki.saga.jp kapsi.fi karacol.su karaganda.su karasjohka.no karasjok.no karasuyama.tochigi.jp karatsu.saga.jp karelia.su kariwa.niigata.jp kariya.aichi.jp karlsoy.no karmoy.no karpacz.pl kartuzy.pl karuizawa.nagano.jp karumai.iwate.jp kasahara.gifu.jp kasai.hyogo.jp kasama.ibaraki.jp kasamatsu.gifu.jp kasaoka.okayama.jp kashiba.nara.jp kashihara.nara.jp kashima.ibaraki.jp kashima.saga.jp kashiwa.chiba.jp kashiwara.osaka.jp kashiwazaki.niigata.jp kasserver.com kasuga.fukuoka.jp kasuga.hyogo.jp kasugai.aichi.jp kasukabe.saitama.jp kasumigaura.ibaraki.jp kasuya.fukuoka.jp kaszuby.pl katagami.akita.jp katano.osaka.jp katashina.gunma.jp katori.chiba.jp katowice.pl katsuragi.nara.jp katsuragi.wakayama.jp katsushika.tokyo.jp katsuura.chiba.jp katsuyama.fukui.jp kautokeino.no kawaba.gunma.jp kawachinagano.osaka.jp kawagoe.mie.jp kawagoe.saitama.jp kawaguchi.saitama.jp kawahara.tottori.jp kawai.iwate.jp kawai.nara.jp kawaiishop.jp kawajima.saitama.jp kawakami.nagano.jp kawakami.nara.jp kawakita.ishikawa.jp kawamata.fukushima.jp kawaminami.miyazaki.jp kawanabe.kagoshima.jp kawanehon.shizuoka.jp kawanishi.hyogo.jp kawanishi.nara.jp kawanishi.yamagata.jp kawara.fukuoka.jp kawasaki.miyagi.jp kawatana.nagasaki.jp kawaue.gifu.jp kawazu.shizuoka.jp kayabe.hokkaido.jp kazimierz-dolny.pl kazo.saitama.jp kazuno.akita.jp kdns.fr keenetic.io keenetic.link keenetic.name keenetic.pro keisen.fukuoka.jp keliweb.cloud kembuchi.hokkaido.jp kep.tr kepno.pl ketrzyn.pl keymachine.de keyport.wa.us keyword-on.net kg.kr kgdrop.com kh.ua khakassia.su khanhhoa.vn kharkiv.ua kharkov.ua kherson.ua khmelnitskiy.ua khmelnytskyi.ua khplay.nl khsj.cn kibichuo.okayama.jp kicks-ass.net kicks-ass.org kiengiang.vn kiev.ua kiho.mie.jp kihoku.ehime.jp kijo.miyazaki.jp kikirara.jp kikonai.hokkaido.jp kikuchi.kumamoto.jp kikugawa.shizuoka.jp kill.jp kilo.jp kiloapps.ai kiloapps.io kimino.wakayama.jp kimitsu.chiba.jp kimobetsu.hokkaido.jp kin.okinawa.jp kinghost.net kingston.wa.us kinko.kagoshima.jp kinokawa.wakayama.jp kira.aichi.jp kirara.st kirkenes.no kirovograd.ua kiryu.gunma.jp kisarazu.chiba.jp kishiwada.osaka.jp kiso.nagano.jp kisofukushima.nagano.jp kisosaki.mie.jp kita.kyoto.jp kita.osaka.jp kita.tokyo.jp kitaaiki.nagano.jp kitaakita.akita.jp kitadaito.okinawa.jp kitagata.gifu.jp kitagata.saga.jp kitagawa.kochi.jp kitagawa.miyazaki.jp kitahata.saga.jp kitahiroshima.hokkaido.jp kitakami.iwate.jp kitakata.fukushima.jp kitakata.miyazaki.jp kitami.hokkaido.jp kitamoto.saitama.jp kitanakagusuku.okinawa.jp kitashiobara.fukushima.jp kitaura.miyazaki.jp kitayama.wakayama.jp kiwa.mie.jp kiwi.nz kiyama.saga.jp kiyokawa.kanagawa.jp kiyosato.hokkaido.jp kiyose.tokyo.jp kiyosu.aichi.jp kizu.kyoto.jp kk5.uk klabu.no kleap.io klepp.no kliv.site klodzko.pl km.ua kmpsp.gov.pl knowsitall.info knx-server.net kobayashi.miyazaki.jp kobierzyce.pl kochi.jp kochi.kochi.jp kodaira.tokyo.jp kofu.yamanashi.jp koga.fukuoka.jp koga.ibaraki.jp koganei.tokyo.jp koge.tottori.jp koka.shiga.jp kokonoe.oita.jp kokubunji.tokyo.jp kolobrzeg.pl komae.tokyo.jp komagane.nagano.jp komaki.aichi.jp komatsu.ishikawa.jp komatsushima.tokushima.jp komforb.se kommunalforbund.se kommune.no komono.mie.jp komoro.nagano.jp komvux.se konan.aichi.jp konan.shiga.jp kongsberg.no kongsvinger.no konin.pl konskowola.pl konsulat.gov.pl kontum.vn konyvelo.hu koobin.events koori.fukushima.jp kop.id kopervik.no koreacentral-01.azurewebsites.net koreasouth-01.azurewebsites.net koriyama.fukushima.jp koryo.nara.jp kosai.shizuoka.jp kosaka.akita.jp kosei.shiga.jp koshigaya.saitama.jp koshimizu.hokkaido.jp koshu.yamanashi.jp kosuge.yamanashi.jp kota.aichi.jp koto.shiga.jp koto.tokyo.jp kotohira.kagawa.jp kotoura.tottori.jp kouhoku.saga.jp kounosu.saitama.jp kouyama.kagoshima.jp kouzushima.tokyo.jp koya.wakayama.jp koza.wakayama.jp kozagawa.wakayama.jp kozaki.chiba.jp kozow.com kppsp.gov.pl kr-naver-dev.ncloudstorage.com kr-naver-dev.website.ncloudstorage.com kr-naver.ncloudstorage.com kr-naver.website.ncloudstorage.com kr-private.gov-ncloudstorage.com kr-private.ncloudstorage.com kr.eu.org kr.gov-ncloudstorage.com kr.it kr.ncloudstorage.com kr.object.fin-ncloudstorage.com kr.object.gov-ncloudstorage.com kr.object.ncloudstorage.com kr.object.ncpstorage.com kr.object.private.fin-ncloudstorage.com kr.object.private.gov-ncloudstorage.com kr.object.private.ncloudstorage.com kr.object.private.ncpstorage.com kr.objectstorage.ncloud.com kr.ua kr.website.ncloudstorage.com kraanghke.no kragero.no krakow.pl krasnik.pl krasnodar.su krellian.net kristiansand.no kristiansund.no krodsherad.no krokstadelva.no kropyvnytskyi.ua krs.object.gov-ncloudstorage.com krs.object.private.gov-ncloudstorage.com krym.ua ks.ua ks.us kuchinotsu.nagasaki.jp kudamatsu.yamaguchi.jp kudoyama.wakayama.jp kui.hiroshima.jp kuji.iwate.jp kuju.oita.jp kujukuri.chiba.jp kuki.saitama.jp kuleuven.cloud kumagaya.saitama.jp kumakogen.ehime.jp kumamoto.jp kumamoto.kumamoto.jp kumano.hiroshima.jp kumano.mie.jp kumatori.osaka.jp kumejima.okinawa.jp kumenan.okayama.jp kumiyama.kyoto.jp kunigami.okinawa.jp kunimi.fukushima.jp kunisaki.oita.jp kunitachi.tokyo.jp kunitomi.miyazaki.jp kunneppu.hokkaido.jp kunohe.iwate.jp kurashiki.okayama.jp kurate.fukuoka.jp kure.hiroshima.jp kurgan.su kuriyama.hokkaido.jp kurobe.toyama.jp kurogi.fukuoka.jp kuroishi.aomori.jp kuroiso.tochigi.jp kuromatsunai.hokkaido.jp kuron.jp kurotaki.nara.jp kurume.fukuoka.jp kusatsu.gunma.jp kusatsu.shiga.jp kushima.miyazaki.jp kushimoto.wakayama.jp kushiro.hokkaido.jp kustanai.ru kustanai.su kusu.oita.jp kutchan.hokkaido.jp kutno.pl kuwana.mie.jp kuzumaki.iwate.jp kv.ua kvafjord.no kvalsund.no kvam.no kvanangen.no kvinesdal.no kvinnherad.no kviteseid.no kvitsoy.no kwp.gov.pl kwpsp.gov.pl ky.us kyiv.ua kyonan.chiba.jp kyotamba.kyoto.jp kyotanabe.kyoto.jp kyotango.kyoto.jp kyoto.jp kyowa.akita.jp kyowa.hokkaido.jp kyuragi.saga.jp kz.ci l-o-g-i-n.de l.bg l.cd l.se la-spezia.it la.us la1-plenit.com laakesvuemie.no labeling.ap-northeast-1.sagemaker.aws labeling.ap-northeast-2.sagemaker.aws labeling.ap-south-1.sagemaker.aws labeling.ap-southeast-1.sagemaker.aws labeling.ap-southeast-2.sagemaker.aws labeling.ca-central-1.sagemaker.aws labeling.eu-central-1.sagemaker.aws labeling.eu-west-1.sagemaker.aws labeling.eu-west-2.sagemaker.aws labeling.us-east-1.sagemaker.aws labeling.us-east-2.sagemaker.aws labeling.us-west-2.sagemaker.aws ladesk.com lahppi.no laichau.vn lakas.hu lambda-url.af-south-1.on.aws lambda-url.ap-east-1.on.aws lambda-url.ap-northeast-1.on.aws lambda-url.ap-northeast-2.on.aws lambda-url.ap-northeast-3.on.aws lambda-url.ap-south-1.on.aws lambda-url.ap-southeast-1.on.aws lambda-url.ap-southeast-2.on.aws lambda-url.ap-southeast-3.on.aws lambda-url.ca-central-1.on.aws lambda-url.eu-central-1.on.aws lambda-url.eu-north-1.on.aws lambda-url.eu-south-1.on.aws lambda-url.eu-west-1.on.aws lambda-url.eu-west-2.on.aws lambda-url.eu-west-3.on.aws lambda-url.me-south-1.on.aws lambda-url.sa-east-1.on.aws lambda-url.us-east-1.on.aws lambda-url.us-east-2.on.aws lambda-url.us-west-1.on.aws lambda-url.us-west-2.on.aws lambforge.app lamdong.vn lanbib.se lancert.dev land-4-sale.us langevag.no langson.vn laocai.vn lapy.pl laquila.it laravel.cloud lardal.no larvik.no laspezia.it lat.ec latina.it lavagis.no lavangen.no law.pro law.za layerbase.tech laz.it lazio.it lb.ru-msk.k2.cloud lb.ru-spb.k2.cloud lc.it lcube-server.de le.it leadpages.co leangaviika.no leasing.aero lebesby.no lebork.pl lebtimnetz.de lecce.it lecco.it leczna.pl leg.br legnica.pl leikanger.no leilao.br leirfjord.no leirvik.no leitungsen.de leka.no leksvik.no lel.br lenug.su lenvik.no lerdal.no lesja.no levanger.no lezajsk.pl lg.biz.ng lg.jp lg.ua li.it liara.run lib.ak.us lib.al.us lib.ar.us lib.as.us lib.az.us lib.ca.us lib.co.us lib.ct.us lib.dc.us lib.ee lib.fl.us lib.ga.us lib.gu.us lib.hi.us lib.ia.us lib.id.us lib.il.us lib.in.us lib.ks.us lib.ky.us lib.la.us lib.ma.us lib.md.us lib.me.us lib.mi.us lib.mn.us lib.mo.us lib.mt.us lib.nc.us lib.ne.us lib.nh.us lib.nj.us lib.nm.us lib.nv.us lib.ny.us lib.oh.us lib.ok.us lib.or.us lib.pa.us lib.pr.us lib.ri.us lib.sc.us lib.sd.us lib.tn.us lib.tx.us lib.ut.us lib.va.us lib.vi.us lib.vt.us lib.wa.us lib.wi.us lib.wy.us libp2p.direct lier.no lierne.no lifedb.host lig.it liguria.it likes-pie.com likescandy.com lillehammer.no lillesand.no lima-city.at lima-city.ch lima-city.de lima-city.rocks lima.zone limanowa.pl lindas.no lindesnes.no linkyard-cloud.ch linkyard.cloud linkyhost.page littlestar.jp live-on.net live-website.com liveme.page livorno.it llc.ge ln.cn lo.it loabat.no loc.cc loca.lt localcert.net localhost.cc localplayer.dev localtonet.com lodi.it lodingen.no lodz.pl log.br loginline.app loginline.dev loginline.io loginline.services loginline.site loginto.me logistics.aero logoip.com logoip.de lohmus.me loisirs.bj loj.ec lolipop.io lolipopmc.jp lolitapunk.jp lom.it lom.no lombardia.it lombardy.it lomo.jp lomza.pl lon-1.paas.massivegrid.net lon-2.paas.massivegrid.net londrina.br longan.vn loppa.no lorenskog.no loseyourip.com loten.no louped.dev louped.page lovable.app lovable.run lovable.sh lovableproject.com lovepop.jp lovesick.jp lowicz.pl lp.dev lpages.co lpg.objectstorage.ch lpusercontent.com lt.eu.org lt.it lt.ua ltd.co.im ltd.cy ltd.gi ltd.hk ltd.lk ltd.ng ltd.ua ltd.uk lu.eu.org lu.it lubartow.pl lubin.pl lublin.pl lucania.it lucca.it lug.org.uk lugansk.ua lugs.org.uk luhansk.ua lukow.pl lumi.ing lund.no lunner.no luroy.no luster.no lutsk.ua luyani.app luyani.net lv.eu.org lv.ua lviv.ua lyngdal.no lyngen.no lynx.mythic-beasts.com m.bg m.se ma.gov.br ma.leg.br ma.us macapa.br maceio.br macerata.it machida.tokyo.jp madethis.site maebashi.gunma.jp mafelo.net magazine.aero magicpatterns.app magicpatternsapp.com maibara.shiga.jp mail-box.ne.jp mail.pl mailerpage.io main.jp maintenance.aero maizuru.kyoto.jp makinohara.shizuoka.jp makurazaki.kagoshima.jp malatvuopmi.no malaysiawest-01.azurewebsites.net malbork.pl malopolska.pl malselv.no malvik.no mamurogawa.yamagata.jp manaus.br mandal.no mangyshlak.su maniwa.okayama.jp manno.kagawa.jp mantova.it manus.space maori.nz map.fastly.net map.fastlylb.net mar.it marche.it marine.ru maringa.br marker.no marketplace.aero marnardal.no marugame.kagawa.jp marumori.miyagi.jp masaki.ehime.jp masfjorden.no mashike.hokkaido.jp mashiki.kumamoto.jp mashiko.tochigi.jp masoy.no massa-carrara.it massacarrara.it masuda.shimane.jp mat.br matera.it matlab.cloud matrix.jp matsubara.osaka.jp matsubushi.saitama.jp matsuda.kanagawa.jp matsudo.chiba.jp matsue.shimane.jp matsukawa.nagano.jp matsumae.hokkaido.jp matsumoto.kagoshima.jp matsumoto.nagano.jp matsuno.ehime.jp matsusaka.mie.jp matsushige.tokushima.jp matsushima.miyagi.jp matsuura.nagasaki.jp matsuyama.ehime.jp matsuzaki.shizuoka.jp matta-varjjat.no mayfirst.info mazeusercontent.co mazowsze.pl mazury.pl mb.ca mb.it mc.it mcdir.me mcdir.ru mcpre.ru md.us me-central-1.elasticbeanstalk.com me-south-1.elasticbeanstalk.com me.bw me.eg me.eu.org me.in me.it me.ke me.kr me.scot me.so me.ss me.tz me.uk me.us med.br med.ec med.ee med.ht med.ly med.om med.pa med.pl med.pro med.sa med.sd medecin.fr medecin.km media.aero media.hu media.pl media.strapiapp.com mediatech.by mediatech.dev medicina.bo medio-campidano.it mediocampidano.it medusajs.app medusajs.site meetsurge.page meguro.tokyo.jp mein-iserv.de meinforum.net meiwa.gunma.jp meiwa.mie.jp mel.cloudlets.com.au meland.no meldal.no melhus.no meloy.no members.linode.com memset.net meraker.no merka.space merseine.nu messerli.app messina.it messwithdns.com meteorapp.com meticulous-preview.app mex.com mexicocentral-01.azurewebsites.net mg.gov.br mg.leg.br mgdb.fr-par.scw.cloud mgdb.nl-ams.scw.cloud mgdb.pl-waw.scw.cloud mi.it mi.th mi.us miasa.nagano.jp miasta.pl mibu.tochigi.jp microlight.aero midori.chiba.jp midori.gunma.jp midsund.no midtre-gauldal.no mie.jp mielec.pl mielno.pl mifune.kumamoto.jp mihama.aichi.jp mihama.chiba.jp mihama.fukui.jp mihama.mie.jp mihama.wakayama.jp mihara.hiroshima.jp mihara.kochi.jp miharu.fukushima.jp miho.ibaraki.jp mikasa.hokkaido.jp mikawa.yamagata.jp miki.hyogo.jp mil.ac mil.ae mil.al mil.ar mil.az mil.ba mil.bd mil.bo mil.br mil.by mil.cl mil.cn mil.co mil.cy mil.do mil.ec mil.eg mil.fj mil.gh mil.gt mil.hn mil.id mil.in mil.io mil.iq mil.jo mil.kg mil.km mil.kr mil.kz mil.lv mil.mg mil.mv mil.my mil.mz mil.ng mil.ni mil.no mil.nz mil.pe mil.ph mil.pl mil.py mil.qa mil.ru mil.rw mil.sh mil.st mil.sy mil.tj mil.tm mil.to mil.tr mil.tt mil.tw mil.tz mil.ug mil.uy mil.vc mil.ve mil.ye mil.za mil.zm mil.zw milan.it milano.it mima.tokushima.jp mimata.miyazaki.jp mimoza.jp minakami.gunma.jp minamata.kumamoto.jp minami-alps.yamanashi.jp minami.fukuoka.jp minami.kyoto.jp minami.tokushima.jp minamiaiki.nagano.jp minamiashigara.kanagawa.jp minamiawaji.hyogo.jp minamiboso.chiba.jp minamidaito.okinawa.jp minamiechizen.fukui.jp minamifurano.hokkaido.jp minamiise.mie.jp minamiizu.shizuoka.jp minamimaki.nagano.jp minamiminowa.nagano.jp minamioguni.kumamoto.jp minamisanriku.miyagi.jp minamitane.kagoshima.jp minamiuonuma.niigata.jp minamiyamashiro.kyoto.jp minano.saitama.jp minato.osaka.jp minato.tokyo.jp mincom.tn mine.nu miniserver.com minisite.ms mino.gifu.jp minobu.yamanashi.jp minoh.osaka.jp minokamo.gifu.jp minowa.nagano.jp mints.ne.jp miovisionusercontent.com miren.app miren.systems misaki.okayama.jp misaki.osaka.jp misasa.tottori.jp misato.akita.jp misato.miyagi.jp misato.saitama.jp misato.shimane.jp misato.wakayama.jp misawa.aomori.jp misconfused.org mishima.fukushima.jp mishima.shizuoka.jp misugi.mie.jp mitaka.tokyo.jp mitake.gifu.jp mitane.akita.jp mito.ibaraki.jp mitou.yamaguchi.jp mitoyo.kagawa.jp mitsue.nara.jp mitsuke.niigata.jp mittwald.info mittwaldserver.info miura.kanagawa.jp miyada.nagano.jp miyagi.jp miyake.nara.jp miyako.fukuoka.jp miyako.iwate.jp miyakonojo.miyazaki.jp miyama.fukuoka.jp miyama.mie.jp miyashiro.saitama.jp miyawaka.fukuoka.jp miyazaki.jp miyazaki.miyazaki.jp miyazu.kyoto.jp miyoshi.aichi.jp miyoshi.hiroshima.jp miyoshi.saitama.jp miyoshi.tokushima.jp miyota.nagano.jp mizuho.tokyo.jp mizumaki.fukuoka.jp mizunami.gifu.jp mizusawa.iwate.jp mjondalen.no mk.eu.org mk.ua mkm.fan mktg.ec mlbfan.org mmafan.biz mmv.kr mn.it mn.us mo-i-rana.no mo-siemens.io mo.cn mo.it mo.us moareke.no mobara.chiba.jp mobi.gp mobi.ke mobi.ng mobi.tz mocha-sandbox.dev mocha.app mochausercontent.com mochizuki.nagano.jp mock.pstmn.io mod.gi modalen.no modelence.app modelling.aero modelscape.com modena.it mods.jp modum.no modx.dev moka.tochigi.jp mokuren.ne.jp mol.it molde.no molise.it mombetsu.hokkaido.jp mon.ec mond.jp money.bj mongolian.jp monza-brianza.it monza-e-della-brianza.it monza.it monzabrianza.it monzaebrianza.it monzaedellabrianza.it moo.jp moonscale.net mordovia.ru mordovia.su morena.br moriguchi.osaka.jp morimachi.shizuoka.jp morioka.iwate.jp moriya.ibaraki.jp moriyama.shiga.jp moriyoshi.akita.jp morotsuka.miyazaki.jp moroyama.saitama.jp moseushi.hokkaido.jp mosjoen.no moskenes.no moss.no motegi.tochigi.jp motobu.okinawa.jp motosu.gifu.jp motoyama.kochi.jp movimiento.bo mp.br mr.no mragowo.pl mrap.accesspoint.s3-global.amazonaws.com ms.fun ms.gov.br ms.it ms.kr ms.leg.br ms.show ms.us msk.ru msk.su mt.eu.org mt.gov.br mt.it mt.leg.br mt.us mugi.tokushima.jp muika.niigata.jp mukawa.hokkaido.jp muko.kyoto.jp munakata.fukuoka.jp muni.il muosat.no mup.gov.pl murakami.niigata.jp murata.miyagi.jp murayama.yamagata.jp murmansk.su muroran.hokkaido.jp muroto.kochi.jp mus.br mus.mi.us musashimurayama.tokyo.jp musashino.tokyo.jp museum.mv museum.no museum.om musica.ar musica.bo musician.io mutsu.aomori.jp mutsuzawa.chiba.jp mutual.ar mw.gov.pl mwcloudnonprod.com my-firewall.org my-gateway.de my-router.de my.at my.be my.canva.site my.canvasite.cn my.de my.eu.org my.id myactivedirectory.com myaddr.dev myaddr.io myaddr.tools myamaze.net myasustor.com mybox.company mybox.me mybox.page mycloudnas.com mydatto.com mydatto.net mydbserver.com myddns.rocks mydissent.net mydns.bz mydns.jp mydns.tw mydns.vc mydobiss.com mydoo.page myds.me myeffect.net myfast.host myfast.space myfirewall.org myforum.community myfritz.link myfritz.net myftp.biz myftp.org mygov.scot myhome-server.de myiphost.com myjino.ru mykolaiv.ua mymagic.page mymailer.com.tw mymediapc.net mynascloud.com myoko.niigata.jp myoxypages.com mypep.link mypets.ws myphotos.cc mypi.co mypsx.net myqnapcloud.cn myqnapcloud.com myradweb.net myrdbx.io mysecuritycamera.com mysecuritycamera.net mysecuritycamera.org myshopblocks.com myshopify.com mysoftr.app myspreadshop.at myspreadshop.be myspreadshop.ca myspreadshop.ch myspreadshop.co.uk myspreadshop.com myspreadshop.com.au myspreadshop.de myspreadshop.dk myspreadshop.es myspreadshop.fi myspreadshop.fr myspreadshop.ie myspreadshop.it myspreadshop.net myspreadshop.nl myspreadshop.no myspreadshop.pl myspreadshop.se mystrikingly.com mysynology.net mytabit.co.il mytabit.com mythex.app mytis.ru mytuleap.com myvnc.com mywire.org myxclade.com n.bg n.se na.it na4u.ru naamesjevuemie.no nabari.mie.jp nachikatsuura.wakayama.jp nagahama.shiga.jp nagai.yamagata.jp nagano.jp nagano.nagano.jp naganohara.gunma.jp nagaoka.niigata.jp nagaokakyo.kyoto.jp nagara.chiba.jp nagareyama.chiba.jp nagasaki.jp nagasaki.nagasaki.jp nagasu.kumamoto.jp nagato.yamaguchi.jp nagatoro.saitama.jp nagawa.nagano.jp nagi.okayama.jp nagiso.nagano.jp nago.okinawa.jp naha.okinawa.jp nahari.kochi.jp naie.hokkaido.jp naka.hiroshima.jp naka.ibaraki.jp nakadomari.aomori.jp nakagawa.fukuoka.jp nakagawa.hokkaido.jp nakagawa.nagano.jp nakagawa.tokushima.jp nakagusuku.okinawa.jp nakagyo.kyoto.jp nakai.kanagawa.jp nakama.fukuoka.jp nakamichi.yamanashi.jp nakamura.kochi.jp nakaniikawa.toyama.jp nakano.nagano.jp nakano.tokyo.jp nakanojo.gunma.jp nakanoto.ishikawa.jp nakasatsunai.hokkaido.jp nakatane.kagoshima.jp nakatombetsu.hokkaido.jp nakatsugawa.gifu.jp nakayama.yamagata.jp nakijin.okinawa.jp naklo.pl nalchik.ru nalchik.su namaste.jp namdalseid.no namdinh.vn name.az name.eg name.et name.fj name.hr name.mk name.mv name.my name.ng name.pm name.pr name.qa name.tj name.tr name.tt name.vn namegata.ibaraki.jp namegawa.saitama.jp namerikawa.toyama.jp namie.fukushima.jp namikata.ehime.jp namsos.no namsskogan.no nanae.hokkaido.jp nanao.ishikawa.jp nanbu.tottori.jp nanbu.yamanashi.jp nango.fukushima.jp nanjo.okinawa.jp nankoku.kochi.jp nanmoku.gunma.jp nannestad.no nanou.page nanporo.hokkaido.jp nantan.kyoto.jp nanto.toyama.jp nanyo.yamagata.jp naoshima.kagawa.jp naples.it napoli.it nara.jp nara.nara.jp narashino.chiba.jp narita.chiba.jp naroy.no narusawa.yamanashi.jp naruto.tokushima.jp narviika.no narvik.no nasu.tochigi.jp nasushiobara.tochigi.jp nat.cu nat.tn natal.br natori.miyagi.jp natural.bo naturbruksgymn.se naustdal.no navigation.aero navoi.su navuotna.no nayoro.hokkaido.jp nb.ca nc.tr nc.us nd.us ndjp.net ne.jp ne.ke ne.kr ne.tz ne.ug ne.us neat-url.com nedre-eiker.no needle.run nemuro.hokkaido.jp neolo.app nerdpol.ovh nerima.tokyo.jp nes.akershus.no nes.buskerud.no nesna.no nesodden.no nesoddtangen.no nesseby.no nesset.no net-freaks.com net.ac net.ae net.af net.ag net.ai net.al net.am net.ar net.au net.az net.ba net.bb net.bd net.bh net.bj net.bm net.bn net.bo net.br net.bs net.bt net.bw net.bz net.ci net.cm net.cn net.co net.cu net.cv net.cw net.cy net.dm net.do net.dz net.ec net.eg net.et net.eu.org net.fj net.fm net.ge net.gg net.gh net.gl net.gn net.gp net.gr net.gt net.gu net.gy net.hk net.hn net.ht net.id net.il net.im net.in net.io net.iq net.ir net.je net.jo net.kg net.kh net.ki net.kn net.kw net.ky net.kz net.la net.lb net.lc net.lk net.lr net.ls net.lv net.ly net.ma net.me net.mk net.ml net.mo net.ms net.mt net.mu net.mv net.mw net.mx net.my net.mz net.na net.nf net.ng net.ni net.nr net.nz net.om net.pa net.pe net.ph net.pk net.pl net.pn net.pr net.ps net.pt net.py net.qa net.ru net.rw net.sa net.sb net.sc net.sd net.sg net.sh net.sl net.so net.ss net.st net.sy net.th net.tj net.tm net.tn net.to net.tr net.tt net.tw net.ua net.uk net.uy net.uz net.vc net.ve net.vi net.vn net.vu net.ws net.ye net.za net.zm netgamers.jp netlib.re netlify.app news.hu newzealandnorth-01.azurewebsites.net neyagawa.osaka.jp nf.ca nflfan.org nfshost.com ng.eu.org nghean.vn ngo.lk ngo.ng ngo.ph ngo.us ngo.za ngrok-free.app ngrok-free.dev ngrok.app ngrok.dev ngrok.io ngrok.pizza ngrok.pro nh-serv.co.uk nh.us nhlfan.net nhs.uk nic.in nic.tj nic.za nichinan.miyazaki.jp nichinan.tottori.jp nieruchomosci.pl niigata.jp niigata.niigata.jp niihama.ehime.jp niikappu.hokkaido.jp niimi.okayama.jp niiza.saitama.jp nikaho.akita.jp niki.hokkaido.jp nikita.jp nikko.tochigi.jp nikolaev.ua nimsite.uk ninhbinh.vn ninhthuan.vn ninjaneer-sites.com ninohe.iwate.jp ninomiya.kanagawa.jp nippy.site nirasaki.yamanashi.jp nis.za nishi.fukuoka.jp nishi.osaka.jp nishiaizu.fukushima.jp nishiarita.saga.jp nishiawakura.okayama.jp nishiazai.shiga.jp nishigo.fukushima.jp nishihara.kumamoto.jp nishihara.okinawa.jp nishiizu.shizuoka.jp nishikata.tochigi.jp nishikatsura.yamanashi.jp nishikawa.yamagata.jp nishimera.miyazaki.jp nishinomiya.hyogo.jp nishinoomote.kagoshima.jp nishinoshima.shimane.jp nishio.aichi.jp nishiokoppe.hokkaido.jp nishitosa.kochi.jp nishiwaki.hyogo.jp nissedal.no nisshin.aichi.jp niteroi.br nittedal.no niyodogawa.kochi.jp nj.us njs.jelastic.vps-host.net nl-ams-1.baremetal.scw.cloud nl.ca nl.eu.org nl.no nl0.net nm.cn nm.us no-ip.biz no-ip.ca no-ip.co.uk no-ip.info no-ip.net no-ip.org no.eu.org no.it nobeoka.miyazaki.jp noboribetsu.hokkaido.jp nobushi.jp noda.chiba.jp noda.iwate.jp nodes.k8s.fr-par.scw.cloud nodes.k8s.nl-ams.scw.cloud nodes.k8s.pl-waw.scw.cloud nog.community nogata.fukuoka.jp nogi.tochigi.jp noheji.aomori.jp noho.st nohost.me noip.me noip.us nom.ag nom.co nom.es nom.fr nom.io nom.km nom.mg nom.nc nom.ni nom.pa nom.pe nom.pl nom.ro nom.tm nom.ve nom.za nombre.bo nome.cv nome.pt nomi.ishikawa.jp nonoichi.ishikawa.jp noop.app noor.jp nord-aurdal.no nord-fron.no nord-odal.no norddal.no nordeste-idc.saveincloud.net nordkapp.no nordre-land.no nordreisa.no nore-og-uvdal.no north-kazakhstan.su northcentralus-01.azurewebsites.net northcentralusstage-01.azurewebsites.net northeastus5-01.azurewebsites.net northeurope-01.azurewebsites.net norwayeast-01.azurewebsites.net norwaywest-01.azurewebsites.net nose.osaka.jp nosegawa.nara.jp noshiro.akita.jp not.br notaires.fr notaires.km notebook-fips.ca-central-1.sagemaker.aws notebook-fips.ca-west-1.sagemaker.aws notebook-fips.us-east-1.sagemaker.aws notebook-fips.us-east-2.sagemaker.aws notebook-fips.us-gov-east-1.sagemaker.aws notebook-fips.us-gov-west-1.sagemaker.aws notebook-fips.us-west-1.sagemaker.aws notebook-fips.us-west-2.sagemaker.aws notebook.af-south-1.sagemaker.aws notebook.ap-east-1.sagemaker.aws notebook.ap-northeast-1.sagemaker.aws notebook.ap-northeast-2.sagemaker.aws notebook.ap-northeast-3.sagemaker.aws notebook.ap-south-1.sagemaker.aws notebook.ap-south-2.sagemaker.aws notebook.ap-southeast-1.sagemaker.aws notebook.ap-southeast-2.sagemaker.aws notebook.ap-southeast-3.sagemaker.aws notebook.ap-southeast-4.sagemaker.aws notebook.ca-central-1.sagemaker.aws notebook.ca-west-1.sagemaker.aws notebook.cn-north-1.sagemaker.com.cn notebook.cn-northwest-1.sagemaker.com.cn notebook.eu-central-1.sagemaker.aws notebook.eu-central-2.sagemaker.aws notebook.eu-north-1.sagemaker.aws notebook.eu-south-1.sagemaker.aws notebook.eu-south-2.sagemaker.aws notebook.eu-west-1.sagemaker.aws notebook.eu-west-2.sagemaker.aws notebook.eu-west-3.sagemaker.aws notebook.il-central-1.sagemaker.aws notebook.me-central-1.sagemaker.aws notebook.me-south-1.sagemaker.aws notebook.sa-east-1.sagemaker.aws notebook.us-east-1.sagemaker.aws notebook.us-east-2.sagemaker.aws notebook.us-gov-east-1.sagemaker.aws notebook.us-gov-west-1.sagemaker.aws notebook.us-west-1.sagemaker.aws notebook.us-west-2.sagemaker.aws noticeable.news noticias.bo notion.site noto.ishikawa.jp notodden.no notogawa.shiga.jp notteroy.no nov.ru nov.su novara.it novecore.site now-dns.net now-dns.org now.sh nowaruda.pl nozawaonsen.nagano.jp ns.ca nsn.us nsupdate.info nsw.au nsw.edu.au nt.au nt.ca nt.edu.au nt.no nt.ro ntr.br ntr.ec nu.ca nu.it numata.gunma.jp numata.hokkaido.jp numazu.shizuoka.jp nuoro.it nv.us nx.cn nx.gw ny-1.paas.massivegrid.net ny-2.paas.massivegrid.net ny.us nyanta.jp nyat.app nyc.mn nysa.pl nyuzen.toyama.jp nz.basketball nz.eu.org o.bg o.se o0o0.jp o365.cloud.nospamproxy.com oamishirasato.chiba.jp oarai.ibaraki.jp obama.fukui.jp obama.nagasaki.jp obanazawa.yamagata.jp obihiro.hokkaido.jp obira.hokkaido.jp obj.ag objects.lp.dev objects.lpg.cloudscale.ch objects.rma.cloudscale.ch obninsk.su observablehq.cloud obu.aichi.jp obuse.nagano.jp ocelot.mythic-beasts.com ochi.kochi.jp od.ua odate.akita.jp odawara.kanagawa.jp odda.no odesa.ua odessa.ua odo.br odont.ec oe.yamagata.jp of.by of.je of.no off.ai office-on-the.net official.academy official.ec ofunato.iwate.jp og.ao og.it oga.akita.jp ogaki.gifu.jp ogano.saitama.jp ogasawara.tokyo.jp ogata.akita.jp ogawa.ibaraki.jp ogawa.nagano.jp ogawa.saitama.jp ogawara.miyagi.jp ogi.saga.jp ogimi.okinawa.jp ogliastra.it ogori.fukuoka.jp ogose.saitama.jp oguchi.aichi.jp oguni.kumamoto.jp oguni.yamagata.jp oh.us oharu.aichi.jp ohda.shimane.jp ohi.fukui.jp ohira.miyagi.jp ohira.tochigi.jp ohkura.yamagata.jp ohtawara.tochigi.jp oi.kanagawa.jp oia.gov.pl oirase.aomori.jp oirm.gov.pl oishida.yamagata.jp oiso.kanagawa.jp oita.jp oita.oita.jp oizumi.gunma.jp oji.nara.jp ojiya.niigata.jp ok.us okagaki.fukuoka.jp okawa.fukuoka.jp okawa.kochi.jp okaya.nagano.jp okayama.jp okayama.okayama.jp okazaki.aichi.jp oke.gov.pl okegawa.saitama.jp oketo.hokkaido.jp oki.fukuoka.jp okinawa.jp okinawa.okinawa.jp okinoshima.shimane.jp okoppe.hokkaido.jp oksnes.no okuizumo.shimane.jp okuma.fukushima.jp okutama.tokyo.jp ol.no olawa.pl olbia-tempio.it olbiatempio.it olecko.pl olkusz.pl olsztyn.pl olympia.wa.us omachi.nagano.jp omachi.saga.jp omaezaki.shizuoka.jp omasvuotna.no ome.tokyo.jp omg.lol omgs.page omi.nagano.jp omi.niigata.jp omigawa.chiba.jp omihachiman.shiga.jp omitama.ibaraki.jp omiya.saitama.jp omniwe.site omotego.fukushima.jp omura.nagasaki.jp omuta.fukuoka.jp on-aptible.com on-fleek.app on-forge.com on-the-web.tv on-vapor.com on-web.fr on.biz.ng on.ca on.expo.app on.spaceapp.dev on.staging.expo.app on.vn onagawa.miyagi.jp onakuru.app onamp.dev oncilla.mythic-beasts.com ondigitalocean.app one9x.app ong.br onga.fukuoka.jp onhercules.app onhomemade.com onid.ca oninferno.net onjuku.chiba.jp online-server.cloud online.ge online.th onmajoriso.com onna.okinawa.jp ono.fukui.jp ono.fukushima.jp ono.hyogo.jp onojo.fukuoka.jp onomichi.hiroshima.jp onporter.run onrender.com onstacks.site onthewifi.com onza.mythic-beasts.com ooguy.com ookuwa.nagano.jp oops.jp ooshika.nagano.jp oow.gov.pl opal.ne.jp opencloud.me opencraft.hosting opensocial.site opentunnel.xyz operaunite.com opik.net opoczno.pl opole.pl oppdal.no oppegard.no or.at or.bi or.ci or.cr or.id or.it or.jp or.ke or.kr or.mu or.th or.tz or.ug or.us ora.gunma.jp orangecloud.tn org.ac org.ae org.af org.ag org.ai org.al org.am org.ao org.ar org.au org.az org.ba org.bb org.bd org.bh org.bi org.bj org.bm org.bn org.bo org.br org.bs org.bt org.bw org.bz org.ci org.cn org.co org.cu org.cv org.cw org.cy org.dm org.do org.dz org.ec org.ee org.eg org.es org.et org.fj org.fm org.ge org.gg org.gh org.gi org.gl org.gn org.gp org.gr org.gt org.gu org.gy org.hk org.hn org.ht org.hu org.il org.im org.in org.io org.iq org.ir org.je org.jo org.kg org.kh org.ki org.km org.kn org.kp org.kw org.ky org.kz org.la org.lb org.lc org.lk org.lr org.ls org.lv org.ly org.ma org.me org.mg org.mk org.ml org.mn org.mo org.ms org.mt org.mu org.mv org.mw org.mx org.my org.mz org.na org.ng org.ni org.nr org.nz org.om org.pa org.pe org.pf org.ph org.pk org.pl org.pn org.pr org.ps org.pt org.py org.qa org.ro org.rs org.ru org.rw org.sa org.sb org.sc org.scot org.sd org.se org.sg org.sh org.sk org.sl org.sn org.so org.ss org.st org.sv org.sy org.sz org.tj org.tm org.tn org.to org.tr org.tt org.tw org.ua org.ug org.uk org.uy org.uz org.vc org.ve org.vi org.vn org.vu org.ws org.ye org.yt org.za org.zm org.zw oristano.it orkanger.no orkdal.no orland.no orsites.com orskog.no orsta.no orx.biz os.hedmark.no os.hordaland.no osaka.jp osakasayama.osaka.jp osaki.miyagi.jp osakikamijima.hiroshima.jp osasco.br oschr.gov.pl osen.no oseto.nagasaki.jp oshima.tokyo.jp oshima.yamaguchi.jp oshino.yamanashi.jp oshu.iwate.jp oslo.no osoyro.no osteroy.no ostre-toten.no ostroda.pl ostroleka.pl ostrowiec.pl ostrowwlkp.pl ot.it ota.gunma.jp ota.tokyo.jp otake.hiroshima.jp otaki.chiba.jp otaki.nagano.jp otaki.saitama.jp otama.fukushima.jp otari.nagano.jp otaru.hokkaido.jp ote.bj other.nf oto.fukuoka.jp otobe.hokkaido.jp otofuke.hokkaido.jp otoineppu.hokkaido.jp otoyo.kochi.jp otsu.shiga.jp otsuchi.iwate.jp otsuki.kochi.jp otsuki.yamanashi.jp ouchi.saga.jp ouda.nara.jp oum.gov.pl oumu.hokkaido.jp outsystemscloud.com overhalla.no ovre-eiker.no owani.aomori.jp owariasahi.aichi.jp own.pm ownip.net ownprovider.com ox.rs oxa.cloud oy.lc oyabe.toyama.jp oyama.tochigi.jp oyamazaki.kyoto.jp oyer.no oygarden.no oyodo.nara.jp oystre-slidre.no oz.au ozora.hokkaido.jp ozu.ehime.jp ozu.kumamoto.jp p.bg p.se p.tawk.email p.tawkto.email pa.gov.br pa.gov.pl pa.it pa.leg.br pa.us paas.beebyte.io paas.hosted-by-previder.com paas.massivegrid.com pabianice.pl padova.it padua.it pagelemon.dev pages-research.it.hs-heilbronn.de pages.dev pages.gay pages.it.hs-heilbronn.de pages.torproject.net pages.wiardweb.com pagespeedmobilizer.com palermo.it palmas.br panel.dev panel.gg pantheonsite.io parachuting.aero paragliding.aero parallel.jp parasite.jp parliament.nz parma.it paroch.k12.ma.us parti.se passenger-association.aero path.build patria.bo pavia.it payload.dev paynow.cx pb.ao pb.gov.br pb.leg.br pc.it pc.pl pd.it pdaspace.cz pdns.page pe.ca pe.gov.br pe.it pe.kr pe.leg.br pecori.jp peewee.jp penne.jp penza.su pepper.jp per.jo per.la per.nf perma.jp perso.ht perso.tn perugia.it pesaro-urbino.it pesarourbino.it pescara.it pg.in pg.it pgafan.net pgfog.com pgw.jp pharmacien.fr pharmaciens.km phd.jo phronsandbox.com phronusercontent.com phutho.vn phuyen.vn phx.enscaled.us pi.gov.br pi.it pi.leg.br piacenza.it piebox.site piedmont.it piemonte.it pigboat.jp pila.pl pilot.aero pimienta.org pinb.gov.pl pinoko.jp pippu.hokkaido.jp pisa.it pistoia.it pisz.pl pivohosting.com piw.gov.pl pixolino.com pl.eu.org pl.ua platter-app.dev playcode.site playit.plus playstation-cloud.com plc.co.im plc.ly plc.ng plc.uk plesk.page pleskns.com pley.games plo.ps plock.pl plurabase.app plurinacional.bo pmn.it pn.it po.gov.pl po.it poa.br podhale.pl podlasie.pl podzone.net podzone.org poehali.ws point2this.com pointto.us poivron.org pokrovsk.su pol.dz pol.ht pol.tr polandcentral-01.azurewebsites.net police.uk politica.bo polkowice.pl poltava.ua polyspace.com pomorskie.pl pomorze.pl poniatowa.pl ponpes.id pordenone.it porsanger.no porsangu.no porsgrunn.no port-angeles.wa.us port-ludlow.wa.us port-orchard.wa.us port-townsend.wa.us port.fr post.in postman-echo.com potager.org potenza.it poulsbo.wa.us powiat.pl poznan.pl pp.az pp.ru pp.se pp.ua ppg.br pplx.app pr.gov.br pr.gov.pl pr.it pr.leg.br pr.ml pr.us prato.it prd.fr prd.km prd.mg prequalifyme.today press.aero press.cy press.ma press.se presse.km presse.ml preview.csb.app preview.emergentagent.com preview.site preview.vekrunapp.com preview.xmit.co previewship.net prg1-zerops.zone pri.ee pride.moe primetel.cloud principe.st priv.at priv.hu priv.instances.scw.cloud priv.me priv.no priv.pl privatizehealthinsurance.net pro.az pro.br pro.cy pro.ec pro.fj pro.ht pro.in pro.mv pro.om pro.pr pro.tt pro.typeform.com pro.vn prochowice.pl prod.enter.pro prod.page production.aero production.weweb.app prof.ec prof.pr profesional.bo project.space pruszkow.pl prvcy.page prvw.eu przeworsk.pl psc.br psi.br psic.ec psiq.ec psp.gov.pl psse.gov.pl pstmn.io pt.eu.org pt.it pu.it pub.atoms.world pub.ec pub.instances.scw.cloud pub.sa publ.cv publ.pt public-inquiry.uk pubtls.org pueblo.bo pug.it puglia.it pulawy.pl punyu.jp pup.gov.pl pupu.jp pussycat.jp puter.app puter.site puter.work pv.it pvf.cc pvh.br pvt.ge pvt.k12.ma.us pya.jp pyatigorsk.ru pymaia.app pymnt.uk pythonanywhere.com pz.it q.bg qa2.com qatarcentral-01.azurewebsites.net qbuser.com qc.ca qcx.io qh.cn qld.au qld.edu.au qld.gov.au qoto.io qsl.br qualifioapp.com quangbinh.vn quangnam.vn quangngai.vn quangninh.vn quangtri.vn quicksytes.com quizzes.cx qzz.io r.bg r.cdn77.net r.se r2.dev ra.it rackmaze.com rackmaze.net rade.no radio.am radio.br radio.fm radom.pl radoy.no raffleentry.org.uk rag-cloud-ch.hosteur.com rag-cloud.hosteur.com ragusa.it rahkkeravju.no raholt.no raindrop.jp raisa.no rakkestad.no ralingen.no rana.no randaberg.no rankoshi.hokkaido.jp ranzan.saitama.jp rar.ve ras.ru rauma.no ravendb.cloud ravendb.community ravendb.run ravenna.it ravpage.co.il rawa-maz.pl rc.it rdb.fr-par.scw.cloud rdb.nl-ams.scw.cloud rdb.pl-waw.scw.cloud rdy.jp re.it re.kr re.no read-books.org readmyblog.org readthedocs-hosted.com readthedocs.io readymade.jp realestate.pl realm.cz realtime.supabase.co rebun.hokkaido.jp rec.br rec.nf rec.ro rec.ve recht.pro recife.br recreation.aero red.sv redirectme.net redmond.wa.us reg.dk reggio-calabria.it reggio-emilia.it reggiocalabria.it reggioemilia.it reklam.hu rel.ht rel.pl relay.evervault.app relay.evervault.dev reliantlabs.dev reliantpreview.dev relumesite.ai remotewd.com rendalen.no rennebu.no rennesoy.no renton.wa.us rep.br rep.kp repbody.aero repl.co repl.run replit.app res.aero res.in research.aero researched.cx reservd.com reservd.dev.thingdust.io reservd.disrec.thingdust.io reservd.testing.thingdust.io reserve-online.net resindevice.io resolve.bar restaurant.bj resto.bj retool.app revista.bo rg.it rgr.jp rhcloud.com ri.it ri.us ribeirao.br ric.jelastic.vps-host.net rice-labs.com rieti.it rifu.miyagi.jp rigaway.app riik.ee rikubetsu.hokkaido.jp rikuzentakata.iwate.jp rimini.it rindal.no ringebu.no ringerike.no ringsaker.no rio.br rio.ec riobranco.br riopreto.br rishiri.hokkaido.jp rishirifuji.hokkaido.jp risor.no rissa.no ritto.shiga.jp rivne.ua rj.gov.br rj.leg.br rl.no rm.it rma.objectstorage.ch rn.gov.br rn.it rn.leg.br ro.eu.org ro.gov.br ro.it ro.leg.br roan.no rocketpreview.app rocky.page rodoy.no rokunohe.aomori.jp rollag.no roma.it rome.it romsa.no romskog.no roros.no rost.no rotorcraft.aero routingthecloud.com routingthecloud.net routingthecloud.org rovigo.it rovno.ua roxa.org royal-commission.uk royken.no royrvik.no rr.gov.br rr.leg.br rrpp.ec rs.ba rs.gov.br rs.leg.br rs.webaccel.jp rsc.cdn77.org rsc.contentproxy9.cz rt.ht ru.com ru.eu.org ru.net rub.de ruhr-uni-bochum.de rulez.jp runable.site runable.tech runcontainers.dev runkeg.dev runs.onstackit.cloud ruovat.no rv.ua rwx.run rybnik.pl ryd.wafaicloud.com rygge.no ryokami.saitama.jp ryugasaki.ibaraki.jp ryuoh.shiga.jp rzeszow.pl rzgw.gov.pl s.bg s.se s3-1.amazonaws.com s3-accesspoint-fips.ca-central-1.amazonaws.com s3-accesspoint-fips.ca-west-1.amazonaws.com s3-accesspoint-fips.dualstack.ca-central-1.amazonaws.com s3-accesspoint-fips.dualstack.ca-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-east-1.amazonaws.com s3-accesspoint-fips.dualstack.us-east-2.amazonaws.com s3-accesspoint-fips.dualstack.us-gov-east-1.amazonaws.com s3-accesspoint-fips.dualstack.us-gov-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-west-1.amazonaws.com s3-accesspoint-fips.dualstack.us-west-2.amazonaws.com s3-accesspoint-fips.us-east-1.amazonaws.com s3-accesspoint-fips.us-east-2.amazonaws.com s3-accesspoint-fips.us-gov-east-1.amazonaws.com s3-accesspoint-fips.us-gov-west-1.amazonaws.com s3-accesspoint-fips.us-west-1.amazonaws.com s3-accesspoint-fips.us-west-2.amazonaws.com s3-accesspoint.af-south-1.amazonaws.com s3-accesspoint.ap-east-1.amazonaws.com s3-accesspoint.ap-northeast-1.amazonaws.com s3-accesspoint.ap-northeast-2.amazonaws.com s3-accesspoint.ap-northeast-3.amazonaws.com s3-accesspoint.ap-south-1.amazonaws.com s3-accesspoint.ap-south-2.amazonaws.com s3-accesspoint.ap-southeast-1.amazonaws.com s3-accesspoint.ap-southeast-2.amazonaws.com s3-accesspoint.ap-southeast-3.amazonaws.com s3-accesspoint.ap-southeast-4.amazonaws.com s3-accesspoint.ap-southeast-5.amazonaws.com s3-accesspoint.ca-central-1.amazonaws.com s3-accesspoint.ca-west-1.amazonaws.com s3-accesspoint.cn-north-1.amazonaws.com.cn s3-accesspoint.cn-northwest-1.amazonaws.com.cn s3-accesspoint.dualstack.af-south-1.amazonaws.com s3-accesspoint.dualstack.ap-east-1.amazonaws.com s3-accesspoint.dualstack.ap-northeast-1.amazonaws.com s3-accesspoint.dualstack.ap-northeast-2.amazonaws.com s3-accesspoint.dualstack.ap-northeast-3.amazonaws.com s3-accesspoint.dualstack.ap-south-1.amazonaws.com s3-accesspoint.dualstack.ap-south-2.amazonaws.com s3-accesspoint.dualstack.ap-southeast-1.amazonaws.com s3-accesspoint.dualstack.ap-southeast-2.amazonaws.com s3-accesspoint.dualstack.ap-southeast-3.amazonaws.com s3-accesspoint.dualstack.ap-southeast-4.amazonaws.com s3-accesspoint.dualstack.ap-southeast-5.amazonaws.com s3-accesspoint.dualstack.ca-central-1.amazonaws.com s3-accesspoint.dualstack.ca-west-1.amazonaws.com s3-accesspoint.dualstack.cn-north-1.amazonaws.com.cn s3-accesspoint.dualstack.cn-northwest-1.amazonaws.com.cn s3-accesspoint.dualstack.eu-central-1.amazonaws.com s3-accesspoint.dualstack.eu-central-2.amazonaws.com s3-accesspoint.dualstack.eu-north-1.amazonaws.com s3-accesspoint.dualstack.eu-south-1.amazonaws.com s3-accesspoint.dualstack.eu-south-2.amazonaws.com s3-accesspoint.dualstack.eu-west-1.amazonaws.com s3-accesspoint.dualstack.eu-west-2.amazonaws.com s3-accesspoint.dualstack.eu-west-3.amazonaws.com s3-accesspoint.dualstack.il-central-1.amazonaws.com s3-accesspoint.dualstack.me-central-1.amazonaws.com s3-accesspoint.dualstack.me-south-1.amazonaws.com s3-accesspoint.dualstack.sa-east-1.amazonaws.com s3-accesspoint.dualstack.us-east-1.amazonaws.com s3-accesspoint.dualstack.us-east-2.amazonaws.com s3-accesspoint.dualstack.us-gov-east-1.amazonaws.com s3-accesspoint.dualstack.us-gov-west-1.amazonaws.com s3-accesspoint.dualstack.us-west-1.amazonaws.com s3-accesspoint.dualstack.us-west-2.amazonaws.com s3-accesspoint.eu-central-1.amazonaws.com s3-accesspoint.eu-central-2.amazonaws.com s3-accesspoint.eu-north-1.amazonaws.com s3-accesspoint.eu-south-1.amazonaws.com s3-accesspoint.eu-south-2.amazonaws.com s3-accesspoint.eu-west-1.amazonaws.com s3-accesspoint.eu-west-2.amazonaws.com s3-accesspoint.eu-west-3.amazonaws.com s3-accesspoint.il-central-1.amazonaws.com s3-accesspoint.me-central-1.amazonaws.com s3-accesspoint.me-south-1.amazonaws.com s3-accesspoint.sa-east-1.amazonaws.com s3-accesspoint.us-east-1.amazonaws.com s3-accesspoint.us-east-2.amazonaws.com s3-accesspoint.us-gov-east-1.amazonaws.com s3-accesspoint.us-gov-west-1.amazonaws.com s3-accesspoint.us-west-1.amazonaws.com s3-accesspoint.us-west-2.amazonaws.com s3-ap-east-1.amazonaws.com s3-ap-northeast-1.amazonaws.com s3-ap-northeast-2.amazonaws.com s3-ap-northeast-3.amazonaws.com s3-ap-south-1.amazonaws.com s3-ap-southeast-1.amazonaws.com s3-ap-southeast-2.amazonaws.com s3-ca-central-1.amazonaws.com s3-deprecated.ap-southeast-5.amazonaws.com s3-deprecated.cn-north-1.amazonaws.com.cn s3-deprecated.eu-west-1.amazonaws.com s3-deprecated.us-east-1.amazonaws.com s3-deprecated.us-east-2.amazonaws.com s3-deprecated.us-west-2.amazonaws.com s3-eu-central-1.amazonaws.com s3-eu-north-1.amazonaws.com s3-eu-west-1.amazonaws.com s3-eu-west-2.amazonaws.com s3-eu-west-3.amazonaws.com s3-external-1.amazonaws.com s3-fips-us-gov-east-1.amazonaws.com s3-fips-us-gov-west-1.amazonaws.com s3-fips.ca-central-1.amazonaws.com s3-fips.ca-west-1.amazonaws.com s3-fips.dualstack.ca-central-1.amazonaws.com s3-fips.dualstack.ca-west-1.amazonaws.com s3-fips.dualstack.us-east-1.amazonaws.com s3-fips.dualstack.us-east-2.amazonaws.com s3-fips.dualstack.us-gov-east-1.amazonaws.com s3-fips.dualstack.us-gov-west-1.amazonaws.com s3-fips.dualstack.us-west-1.amazonaws.com s3-fips.dualstack.us-west-2.amazonaws.com s3-fips.us-east-1.amazonaws.com s3-fips.us-east-2.amazonaws.com s3-fips.us-gov-east-1.amazonaws.com s3-fips.us-gov-west-1.amazonaws.com s3-fips.us-west-1.amazonaws.com s3-fips.us-west-2.amazonaws.com s3-me-south-1.amazonaws.com s3-object-lambda.af-south-1.amazonaws.com s3-object-lambda.ap-east-1.amazonaws.com s3-object-lambda.ap-northeast-1.amazonaws.com s3-object-lambda.ap-northeast-2.amazonaws.com s3-object-lambda.ap-northeast-3.amazonaws.com s3-object-lambda.ap-south-1.amazonaws.com s3-object-lambda.ap-south-2.amazonaws.com s3-object-lambda.ap-southeast-1.amazonaws.com s3-object-lambda.ap-southeast-2.amazonaws.com s3-object-lambda.ap-southeast-3.amazonaws.com s3-object-lambda.ap-southeast-4.amazonaws.com s3-object-lambda.ap-southeast-5.amazonaws.com s3-object-lambda.ca-central-1.amazonaws.com s3-object-lambda.ca-west-1.amazonaws.com s3-object-lambda.cn-north-1.amazonaws.com.cn s3-object-lambda.cn-northwest-1.amazonaws.com.cn s3-object-lambda.eu-central-1.amazonaws.com s3-object-lambda.eu-central-2.amazonaws.com s3-object-lambda.eu-north-1.amazonaws.com s3-object-lambda.eu-south-1.amazonaws.com s3-object-lambda.eu-south-2.amazonaws.com s3-object-lambda.eu-west-1.amazonaws.com s3-object-lambda.eu-west-2.amazonaws.com s3-object-lambda.eu-west-3.amazonaws.com s3-object-lambda.il-central-1.amazonaws.com s3-object-lambda.me-central-1.amazonaws.com s3-object-lambda.me-south-1.amazonaws.com s3-object-lambda.sa-east-1.amazonaws.com s3-object-lambda.us-east-1.amazonaws.com s3-object-lambda.us-east-2.amazonaws.com s3-object-lambda.us-gov-east-1.amazonaws.com s3-object-lambda.us-gov-west-1.amazonaws.com s3-object-lambda.us-west-1.amazonaws.com s3-object-lambda.us-west-2.amazonaws.com s3-sa-east-1.amazonaws.com s3-us-east-2.amazonaws.com s3-us-gov-east-1.amazonaws.com s3-us-gov-west-1.amazonaws.com s3-us-west-1.amazonaws.com s3-us-west-2.amazonaws.com s3-website-ap-northeast-1.amazonaws.com s3-website-ap-southeast-1.amazonaws.com s3-website-ap-southeast-2.amazonaws.com s3-website-eu-west-1.amazonaws.com s3-website-jp.object.ncpstorage.com s3-website-sa-east-1.amazonaws.com s3-website-us-east-1.amazonaws.com s3-website-us-gov-west-1.amazonaws.com s3-website-us-west-1.amazonaws.com s3-website-us-west-2.amazonaws.com s3-website.af-south-1.amazonaws.com s3-website.ap-east-1.amazonaws.com s3-website.ap-northeast-1.amazonaws.com s3-website.ap-northeast-2.amazonaws.com s3-website.ap-northeast-3.amazonaws.com s3-website.ap-south-1.amazonaws.com s3-website.ap-south-2.amazonaws.com s3-website.ap-southeast-1.amazonaws.com s3-website.ap-southeast-2.amazonaws.com s3-website.ap-southeast-3.amazonaws.com s3-website.ap-southeast-4.amazonaws.com s3-website.ap-southeast-5.amazonaws.com s3-website.ca-central-1.amazonaws.com s3-website.ca-west-1.amazonaws.com s3-website.cn-north-1.amazonaws.com.cn s3-website.cn-northwest-1.amazonaws.com.cn s3-website.de.object.ncloudstorage.com s3-website.dualstack.af-south-1.amazonaws.com s3-website.dualstack.ap-northeast-1.amazonaws.com s3-website.dualstack.ap-northeast-2.amazonaws.com s3-website.dualstack.ap-northeast-3.amazonaws.com s3-website.dualstack.ap-south-1.amazonaws.com s3-website.dualstack.ap-south-2.amazonaws.com s3-website.dualstack.ap-southeast-1.amazonaws.com s3-website.dualstack.ap-southeast-2.amazonaws.com s3-website.dualstack.ap-southeast-3.amazonaws.com s3-website.dualstack.ap-southeast-4.amazonaws.com s3-website.dualstack.ap-southeast-5.amazonaws.com s3-website.dualstack.ca-central-1.amazonaws.com s3-website.dualstack.ca-west-1.amazonaws.com s3-website.dualstack.cn-north-1.amazonaws.com.cn s3-website.dualstack.eu-central-1.amazonaws.com s3-website.dualstack.eu-central-2.amazonaws.com s3-website.dualstack.eu-south-1.amazonaws.com s3-website.dualstack.eu-south-2.amazonaws.com s3-website.dualstack.eu-west-1.amazonaws.com s3-website.dualstack.eu-west-3.amazonaws.com s3-website.dualstack.il-central-1.amazonaws.com s3-website.dualstack.me-central-1.amazonaws.com s3-website.dualstack.sa-east-1.amazonaws.com s3-website.dualstack.us-east-1.amazonaws.com s3-website.dualstack.us-east-2.amazonaws.com s3-website.dualstack.us-gov-east-1.amazonaws.com s3-website.dualstack.us-gov-west-1.amazonaws.com s3-website.dualstack.us-west-1.amazonaws.com s3-website.dualstack.us-west-2.amazonaws.com s3-website.eu-central-1.amazonaws.com s3-website.eu-central-2.amazonaws.com s3-website.eu-north-1.amazonaws.com s3-website.eu-south-1.amazonaws.com s3-website.eu-south-2.amazonaws.com s3-website.eu-west-1.amazonaws.com s3-website.eu-west-2.amazonaws.com s3-website.eu-west-3.amazonaws.com s3-website.fr-par.scw.cloud s3-website.il-central-1.amazonaws.com s3-website.kr.object.fin-ncloudstorage.com s3-website.kr.object.gov-ncloudstorage.com s3-website.kr.object.ncloudstorage.com s3-website.krs.object.gov-ncloudstorage.com s3-website.me-central-1.amazonaws.com s3-website.me-south-1.amazonaws.com s3-website.nl-ams.scw.cloud s3-website.pl-waw.scw.cloud s3-website.sa-east-1.amazonaws.com s3-website.sg.object.ncloudstorage.com s3-website.us-east-1.amazonaws.com s3-website.us-east-2.amazonaws.com s3-website.us-gov-east-1.amazonaws.com s3-website.us-gov-west-1.amazonaws.com s3-website.us-west-1.amazonaws.com s3-website.us-west-2.amazonaws.com s3-website.us.object.ncloudstorage.com s3.af-south-1.amazonaws.com s3.amazonaws.com s3.ap-east-1.amazonaws.com s3.ap-northeast-1.amazonaws.com s3.ap-northeast-2.amazonaws.com s3.ap-northeast-3.amazonaws.com s3.ap-south-1.amazonaws.com s3.ap-south-2.amazonaws.com s3.ap-southeast-1.amazonaws.com s3.ap-southeast-2.amazonaws.com s3.ap-southeast-3.amazonaws.com s3.ap-southeast-4.amazonaws.com s3.ap-southeast-5.amazonaws.com s3.ca-central-1.amazonaws.com s3.ca-west-1.amazonaws.com s3.cn-north-1.amazonaws.com.cn s3.cn-northwest-1.amazonaws.com.cn s3.dualstack.af-south-1.amazonaws.com s3.dualstack.ap-east-1.amazonaws.com s3.dualstack.ap-northeast-1.amazonaws.com s3.dualstack.ap-northeast-2.amazonaws.com s3.dualstack.ap-northeast-3.amazonaws.com s3.dualstack.ap-south-1.amazonaws.com s3.dualstack.ap-south-2.amazonaws.com s3.dualstack.ap-southeast-1.amazonaws.com s3.dualstack.ap-southeast-2.amazonaws.com s3.dualstack.ap-southeast-3.amazonaws.com s3.dualstack.ap-southeast-4.amazonaws.com s3.dualstack.ap-southeast-5.amazonaws.com s3.dualstack.ca-central-1.amazonaws.com s3.dualstack.ca-west-1.amazonaws.com s3.dualstack.cn-north-1.amazonaws.com.cn s3.dualstack.cn-northwest-1.amazonaws.com.cn s3.dualstack.eu-central-1.amazonaws.com s3.dualstack.eu-central-2.amazonaws.com s3.dualstack.eu-north-1.amazonaws.com s3.dualstack.eu-south-1.amazonaws.com s3.dualstack.eu-south-2.amazonaws.com s3.dualstack.eu-west-1.amazonaws.com s3.dualstack.eu-west-2.amazonaws.com s3.dualstack.eu-west-3.amazonaws.com s3.dualstack.il-central-1.amazonaws.com s3.dualstack.me-central-1.amazonaws.com s3.dualstack.me-south-1.amazonaws.com s3.dualstack.sa-east-1.amazonaws.com s3.dualstack.us-east-1.amazonaws.com s3.dualstack.us-east-2.amazonaws.com s3.dualstack.us-gov-east-1.amazonaws.com s3.dualstack.us-gov-west-1.amazonaws.com s3.dualstack.us-west-1.amazonaws.com s3.dualstack.us-west-2.amazonaws.com s3.eu-central-1.amazonaws.com s3.eu-central-2.amazonaws.com s3.eu-north-1.amazonaws.com s3.eu-south-1.amazonaws.com s3.eu-south-2.amazonaws.com s3.eu-west-1.amazonaws.com s3.eu-west-2.amazonaws.com s3.eu-west-3.amazonaws.com s3.fr-par.scw.cloud s3.il-central-1.amazonaws.com s3.isk01.sakurastorage.jp s3.isk02.sakurastorage.jp s3.k2.cloud s3.me-central-1.amazonaws.com s3.me-south-1.amazonaws.com s3.nl-ams.scw.cloud s3.pl-waw.scw.cloud s3.ru-msk.k2.cloud s3.ru-spb.k2.cloud s3.sa-east-1.amazonaws.com s3.teckids.org s3.us-east-1.amazonaws.com s3.us-east-2.amazonaws.com s3.us-gov-east-1.amazonaws.com s3.us-gov-west-1.amazonaws.com s3.us-west-1.amazonaws.com s3.us-west-2.amazonaws.com sa-east-1.elasticbeanstalk.com sa.au sa.com sa.cr sa.edu.au sa.gov.au sa.gov.pl sa.it sa.ngrok.io sabae.fukui.jp sadist.jp sado.niigata.jp safety.aero saga.jp saga.saga.jp sagae.yamagata.jp sagamihara.kanagawa.jp saigawa.fukuoka.jp saijo.ehime.jp saikai.nagasaki.jp saiki.oita.jp sail.box saitama.jp saitama.saitama.jp saito.miyazaki.jp saka.hiroshima.jp sakado.saitama.jp sakae.chiba.jp sakae.nagano.jp sakahogi.gifu.jp sakai.fukui.jp sakai.ibaraki.jp sakai.osaka.jp sakaiminato.tottori.jp sakaki.nagano.jp sakata.yamagata.jp sakawa.kochi.jp sakegawa.yamagata.jp saku.nagano.jp sakuho.nagano.jp sakura.chiba.jp sakura.ne.jp sakura.tochigi.jp sakura.tv sakuragawa.ibaraki.jp sakurai.nara.jp sakuratan.com sakuraweb.com sakyo.kyoto.jp sal.ec salangen.no salat.no salerno.it saloon.jp saltdal.no salud.bo salvador.br same-app.com same-preview.com samegawa.fukushima.jp samnanger.no sampa.br samukawa.kanagawa.jp sanagochi.tokushima.jp sanda.hyogo.jp sandbox.deno.net sandbox.modelence.app sandcats.io sande.more-og-romsdal.no sande.vestfold.no sande.xn--mre-og-romsdal-qqb.no sandefjord.no sandnes.no sandnessjoen.no sandoy.no sango.nara.jp sanity.run sanity.studio sanjo.niigata.jp sannan.hyogo.jp sannohe.aomori.jp sano.tochigi.jp sanok.pl santamaria.br santoandre.br sanuki.kagawa.jp saobernardo.br saogonca.br saotome.st sar.it sardegna.it sardinia.it saroma.hokkaido.jp sarpsborg.no sarufutsu.hokkaido.jp sasaguri.fukuoka.jp sasayama.hyogo.jp sasebo.nagasaki.jp sassari.it satosho.okayama.jp satsumasendai.kagoshima.jp satte.saitama.jp sauda.no sauherad.no sav.case saves-the-whales.com savona.it sayama.osaka.jp sayama.saitama.jp sayo.hyogo.jp sb.ua sblo.jp sc.cn sc.gov.br sc.ke sc.kr sc.leg.br sc.ls sc.tz sc.ug sc.us scalebook.scw.cloud scbl.fr-par.scw.cloud scbl.nl-ams.scw.cloud scbl.pl-waw.scw.cloud sch.ac sch.ae sch.bd sch.id sch.ir sch.jo sch.lk sch.ly sch.ng sch.qa sch.sa sch.ss sch.tf sch.wf sch.zm schokokeks.net school.ge school.in school.nz school.za schoolbus.jp schuldock.de schulplattform.de schulserver.de sci.eg scientist.aero scrapper-site.net scrapping.cc scw.site sd.cn sd.us sdn.gov.pl sdscloud.pl se.eu.org se.gov.br se.leg.br se.net sea.wa.us seattle.wa.us sebastopol.ua sec.ps secret.jp securitytactics.com seg.ar seg.br seidat.net seihi.nagasaki.jp seika.kyoto.jp seiro.niigata.jp seirou.niigata.jp seiyo.ehime.jp sejny.pl sekd1.beebyteapp.io seki.gifu.jp sekigahara.gifu.jp sekikawa.niigata.jp sel.no selbu.no selfip.biz selfip.com selfip.info selfip.net selfip.org selje.no seljord.no sellfy.store sells-for-less.com sells-for-u.com sells-it.net sellsyourhome.org semboku.akita.jp semine.miyagi.jp senasa.ar sennan.osaka.jp senseering.net seoul.kr seprox.hooc.me sequim.wa.us sera.hiroshima.jp seranishi.hiroshima.jp servebbs.com servebbs.net servebbs.org servebeer.com serveblog.net servebolt.cloud servecounterstrike.com serveexchange.com serveftp.com serveftp.net serveftp.org servegame.com servegame.org servehalflife.com servehttp.com servehumour.com serveirc.com serveminecraft.net servemp3.com serveo.net servep2p.com servepics.com servequake.com server-on.net servername.us servesarcasm.com service.gov.scot service.gov.uk service.one servicebus.usgovcloudapi.net servicebus.windows.net services.aero setagaya.tokyo.jp seto.aichi.jp setouchi.okayama.jp settsu.osaka.jp sevastopol.ua sex.hu sex.pl sf.no sg-1.paas.massivegrid.net sg.object.ncloudstorage.com sg.object.private.ncloudstorage.com sg.objectstorage.ncloud.com sh.cn shacknet.nu shakotan.hokkaido.jp shari.hokkaido.jp sheezy.games shelton.wa.us shibata.miyagi.jp shibata.niigata.jp shibecha.hokkaido.jp shibetsu.hokkaido.jp shibukawa.gunma.jp shibuya.tokyo.jp shichikashuku.miyagi.jp shichinohe.aomori.jp shiga.jp shiiba.miyazaki.jp shijonawate.osaka.jp shika.ishikawa.jp shikabe.hokkaido.jp shikama.miyagi.jp shikaoi.hokkaido.jp shikatsu.aichi.jp shiki.saitama.jp shikokuchuo.ehime.jp shima.mie.jp shimabara.nagasaki.jp shimada.shizuoka.jp shimamaki.hokkaido.jp shimamoto.osaka.jp shimane.jp shimane.shimane.jp shimizu.hokkaido.jp shimizu.shizuoka.jp shimoda.shizuoka.jp shimodate.ibaraki.jp shimofusa.chiba.jp shimogo.fukushima.jp shimoichi.nara.jp shimoji.okinawa.jp shimokawa.hokkaido.jp shimokitayama.nara.jp shimonita.gunma.jp shimonoseki.yamaguchi.jp shimosuwa.nagano.jp shimotsuke.tochigi.jp shimotsuma.ibaraki.jp shinagawa.tokyo.jp shinanomachi.nagano.jp shingo.aomori.jp shingu.fukuoka.jp shingu.hyogo.jp shingu.wakayama.jp shinichi.hiroshima.jp shinjo.nara.jp shinjo.okayama.jp shinjo.yamagata.jp shinjuku.tokyo.jp shinkamigoto.nagasaki.jp shinonsen.hyogo.jp shinshinotsu.hokkaido.jp shinshiro.aichi.jp shinto.gunma.jp shintoku.hokkaido.jp shintomi.miyazaki.jp shinyoshitomi.fukuoka.jp shiogama.miyagi.jp shiojiri.nagano.jp shioya.tochigi.jp ship.place shipo.dev shipstatic.com shiptoday.app shiptoday.build shirahama.wakayama.jp shirakawa.fukushima.jp shirakawa.gifu.jp shirako.chiba.jp shiranuka.hokkaido.jp shiraoi.hokkaido.jp shiraoka.saitama.jp shirataka.yamagata.jp shiriuchi.hokkaido.jp shiroi.chiba.jp shiroishi.miyagi.jp shiroishi.saga.jp shirosato.ibaraki.jp shishikui.tokushima.jp shiso.hyogo.jp shisui.chiba.jp shitara.aichi.jp shiwa.iwate.jp shizukuishi.iwate.jp shizuoka.jp shizuoka.shizuoka.jp shobara.hiroshima.jp shonai.fukuoka.jp shonai.yamagata.jp shoo.okayama.jp shop.brendly.ba shop.brendly.hr shop.brendly.rs shop.bw shop.ht shop.hu shop.pl shop.ro shop.th shoparena.pl shopitsite.com shopselect.net shopware.shop shopware.store show.aero showa.fukushima.jp showa.gunma.jp showa.yamanashi.jp shunan.yamaguchi.jp si.eu.org si.it sic.it sicilia.it sicily.it siellak.no siena.it sieradz.pl sigdal.no siiites.com siljan.no silverdale.wa.us simple-url.com simplesite.com simplesite.com.br simplesite.gr simplesite.pl simularbox.app siracusa.it sirdal.no site.hosting-cluster.nl site.rb-hosting.io site.tb-hosting.com site.transip.me site.webhosting.be siteleaf.net sites.aspirethemes.com sites.reliantlabs.dev sjc.br sk.ca sk.eu.org skanit.no skanland.no skaun.no skedsmo.no skedsmokorset.no ski.no skien.no skierniewice.pl skierva.no skiptvet.no skjak.no skjervoy.no sklep.pl sko.gov.pl skoczow.pl skodje.no skr.jp skydiving.aero skyscribe.site slask.pl slattum.no sld.do sld.pa slg.br sliplane.app slupsk.pl slz.br sm.run sm.ua small-web.org smartlabeling.scw.cloud smithbox.dev smola.no smushcdn.com sn.cn sn.mynetname.net snaase.no snasa.no snillfjord.no snoasa.no so.gov.pl so.it sobetsu.hokkaido.jp soc.dz soc.lk soc.srcf.net sochi.su social.br soctrang.vn sodegaura.chiba.jp soeda.fukuoka.jp softr.app software.aero sogndal.no sogne.no soja.okayama.jp soka.saitama.jp sokndal.no sol.site sola.no solidres.page solund.no soma.fukushima.jp somna.no sondre-land.no sondrio.it songdalen.no soni.nara.jp sonla.vn soo.kagoshima.jp sopot.pl sor-aurdal.no sor-fron.no sor-odal.no sor-varanger.no sorfold.no sorocaba.br sorreisa.no sortland.no sorum.no sos.pl sosa.chiba.jp sosnowiec.pl soundcast.me sourcecraft.site southafricanorth-01.azurewebsites.net southafricawest-01.azurewebsites.net southcentralus-01.azurewebsites.net southcentralus2-01.azurewebsites.net southeastasia-01.azurewebsites.net southeastus5-01.azurewebsites.net southindia-01.azurewebsites.net sowa.ibaraki.jp sp.gov.br sp.it sp.leg.br space-to-rent.com space.fast spaincentral-01.azurewebsites.net spawnbase.app spb.ru spb.su spdns.de spdns.eu spdns.org spheron.live sphinx.mythic-beasts.com spjelkavik.no sport.eg sport.hu sprites.app spryt.net spydeberg.no square.site square7.ch square7.de square7.net squares.net sr.gov.pl sr.it srht.site srv.br srv.us srvdns.de sryze.cc ss.it ssl.origin.cdn77-secure.org st.no staba.jp stackhero-network.com stackit.gg stackit.rocks stackit.run stackit.zone stage.nodeart.io staging.expo.app staging.weweb.app staging.wordsmithmcpcontent.com stalowa-wola.pl stange.no starachowice.pl stargard.pl starostwo.gov.pl stat.no stathelle.no static-access.net static.hf.space static.observableusercontent.com statichost.page staticrun.app statikcms.app stavanger.no stavern.no steigen.no steinkjer.no sth.ac.at stjordal.no stjordalshalsen.no stokke.no stor-elvdal.no storage.googleapis.com storage.supabase.co storage.yandexcloud.net stord.no stordal.no store.bb store.cv store.dk store.nf store.ro store.st store.ve storebase.store storfjord.no strand.no stranda.no strapiapp.com streak-link.com streaklinks.com streakusercontent.com streamlit.app streamlitapp.com stripper.jp stryn.no student.aero studio-fips.us-gov-east-1.sagemaker.aws studio-fips.us-gov-west-1.sagemaker.aws studio.af-south-1.sagemaker.aws studio.ap-east-1.sagemaker.aws studio.ap-northeast-1.sagemaker.aws studio.ap-northeast-2.sagemaker.aws studio.ap-northeast-3.sagemaker.aws studio.ap-south-1.sagemaker.aws studio.ap-southeast-1.sagemaker.aws studio.ap-southeast-2.sagemaker.aws studio.ap-southeast-3.sagemaker.aws studio.ca-central-1.sagemaker.aws studio.cn-north-1.sagemaker.com.cn studio.cn-northwest-1.sagemaker.com.cn studio.eu-central-1.sagemaker.aws studio.eu-central-2.sagemaker.aws studio.eu-north-1.sagemaker.aws studio.eu-south-1.sagemaker.aws studio.eu-south-2.sagemaker.aws studio.eu-west-1.sagemaker.aws studio.eu-west-2.sagemaker.aws studio.eu-west-3.sagemaker.aws studio.il-central-1.sagemaker.aws studio.me-central-1.sagemaker.aws studio.me-south-1.sagemaker.aws studio.sa-east-1.sagemaker.aws studio.us-east-1.sagemaker.aws studio.us-east-2.sagemaker.aws studio.us-gov-east-1.sagemaker.aws studio.us-gov-west-1.sagemaker.aws studio.us-west-1.sagemaker.aws studio.us-west-2.sagemaker.aws stuff-4-sale.org stuff-4-sale.us stufftoread.com su.it sub.jp subsc-pay.com subsc-pay.net subscribepage.io sud-sardegna.it suddn.page sudsardegna.it sue.fukuoka.jp suedtirol.it suginami.tokyo.jp sugito.saitama.jp suifu.ibaraki.jp suita.osaka.jp sukagawa.fukushima.jp sukumo.kochi.jp sula.no suldal.no suli.hu sumida.tokyo.jp sumita.iwate.jp sumomo.ne.jp sumoto.hyogo.jp sumoto.kumamoto.jp sumy.ua sunagawa.hokkaido.jp sund.no sunndal.no sunnyday.jp suohkan.no supabase.co supabase.in supabase.net supersale.jp support.site surge.sh surnadal.no surveys.so susaki.kochi.jp susono.shizuoka.jp suwa.nagano.jp suwalki.pl suzaka.nagano.jp suzu.ishikawa.jp suzuka.mie.jp sv.it svalbard.no sveio.no svelvik.no svn-repos.de swedencentral-01.azurewebsites.net swedensouth-01.azurewebsites.net sweetpepper.org swidnica.pl swidnik.pl swiebodzin.pl swinoujscie.pl switzerlandnorth-01.azurewebsites.net switzerlandwest-01.azurewebsites.net sx.cn sykkylven.no syncloud.it synology.me sytes.net szczecin.pl szczytno.pl szex.hu szkola.pl t.bg t.se t3.storage.dev t3.storageapi.dev ta.it taa.it tabayama.yamanashi.jp tabitorder.co.il tabuse.yamaguchi.jp tachiarai.fukuoka.jp tachikawa.tokyo.jp tadaoka.osaka.jp tado.mie.jp tadotsu.kagawa.jp tagajo.miyagi.jp tagami.niigata.jp tagawa.fukuoka.jp tahara.aichi.jp taifun-dns.de taiji.wakayama.jp taiki.hokkaido.jp taiki.mie.jp tainai.niigata.jp taira.toyama.jp taishi.hyogo.jp taishi.osaka.jp taishin.fukushima.jp taito.tokyo.jp taiwa.miyagi.jp taiwannorth-01.azurewebsites.net taiwannorthwest-01.azurewebsites.net tajimi.gifu.jp tajiri.osaka.jp taka.hyogo.jp takagi.nagano.jp takahagi.ibaraki.jp takahama.aichi.jp takahama.fukui.jp takaharu.miyazaki.jp takahashi.okayama.jp takahata.yamagata.jp takaishi.osaka.jp takamatsu.kagawa.jp takamori.kumamoto.jp takamori.nagano.jp takanabe.miyazaki.jp takanezawa.tochigi.jp takaoka.toyama.jp takarazuka.hyogo.jp takasago.hyogo.jp takasaki.gunma.jp takashima.shiga.jp takasu.hokkaido.jp takata.fukuoka.jp takatori.nara.jp takatsuki.osaka.jp takatsuki.shiga.jp takayama.gifu.jp takayama.gunma.jp takayama.nagano.jp takazaki.miyazaki.jp takehara.hiroshima.jp taketa.oita.jp taketomi.okinawa.jp taki.mie.jp takikawa.hokkaido.jp takino.hyogo.jp takinoue.hokkaido.jp takko.aomori.jp tako.chiba.jp taku.saga.jp tama.tokyo.jp tamakawa.fukushima.jp tamaki.mie.jp tamamura.gunma.jp tamano.okayama.jp tamatsukuri.ibaraki.jp tamayu.shimane.jp tamba.hyogo.jp tana.no tanabe.kyoto.jp tanabe.wakayama.jp tanagura.fukushima.jp tananger.no tank.jp tanohata.iwate.jp tara.saga.jp tarama.okinawa.jp taranto.it targi.pl tarnobrzeg.pl tarui.gifu.jp tarumizu.kagoshima.jp tas.au tas.edu.au tas.gov.au tashkent.su tatebayashi.gunma.jp tateshina.nagano.jp tateyama.chiba.jp tateyama.toyama.jp tatsuno.hyogo.jp tatsuno.nagano.jp taveusercontent.com tawaramoto.nara.jp taxi.aero taxi.br tayninh.vn tc.br tche.br tcp4.me te.it te.ua teaches-yoga.com tec.br tec.mi.us tec.ve tech.ec tech.orange tecnologia.bo tel.tr telebit.app telebit.io teleport.sh temp-dns.com tempio-olbia.it tempioolbia.it tempurl.host tendo.yamagata.jp tenei.fukushima.jp tenkawa.nara.jp tenri.nara.jp teo.br teramo.it termez.su terni.it ternopil.ua terramind.io teshikaga.hokkaido.jp test-iserv.de test.tj tests.cx tgory.pl thaibinh.vn thainguyen.vn thanhhoa.vn thanhphohochiminh.vn the.br thefusebase.app theshop.jp theworkpc.com thick.jp thingdustdata.com threadedstack.dev thruhere.net thuathienhue.vn tickets.io tiengiang.vn time.no tingvoll.no tinn.no tj.cn tjeldsund.no tjielte.no tjome.no tksat.bo tlon.network tm.cy tm.dz tm.fr tm.hu tm.km tm.mc tm.no tm.pl tm.ro tm.se tm.za tmp.br tmp.now tn.it tn.oxa.cloud tn.us tnas.online tnx.ge to.gov.br to.it to.leg.br toba.mie.jp tobe.ehime.jp tobetsu.hokkaido.jp tobishima.aichi.jp tochigi.jp tochigi.tochigi.jp tochio.niigata.jp toda.saitama.jp toei.aichi.jp toga.toyama.jp togakushi.nagano.jp togane.chiba.jp togitsu.nagasaki.jp togliatti.su togo.aichi.jp togura.nagano.jp tohma.hokkaido.jp tohnosho.chiba.jp toho.fukuoka.jp tokai.aichi.jp tokai.ibaraki.jp tokamachi.niigata.jp tokashiki.okinawa.jp toki.gifu.jp tokigawa.saitama.jp tokke.no tokoname.aichi.jp tokorozawa.saitama.jp tokushima.jp tokushima.tokushima.jp tokuyama.yamaguchi.jp tokyo.jp tolga.no tomakomai.hokkaido.jp tomari.hokkaido.jp tome.miyagi.jp tomi.nagano.jp tomigusuku.okinawa.jp tomika.gifu.jp tomioka.gunma.jp tomisato.chiba.jp tomiya.miyagi.jp tomobe.ibaraki.jp tonaki.okinawa.jp tonami.toyama.jp tondabayashi.osaka.jp tone.ibaraki.jp tonkotsu.jp tono.iwate.jp tonosho.kagawa.jp tonsberg.no toolforge.org toon.ehime.jp topaz.ne.jp torahime.shiga.jp toride.ibaraki.jp torino.it torproject.net torsken.no torun.pl tos.it tosa.kochi.jp tosashimizu.kochi.jp toscana.it toshima.tokyo.jp tosu.saga.jp tottori.jp tottori.tottori.jp tourism.bj tourism.pl tourism.tn towada.aomori.jp townnews-staging.com toya.hokkaido.jp toyako.hokkaido.jp toyama.jp toyama.toyama.jp toyo.kochi.jp toyoake.aichi.jp toyohashi.aichi.jp toyokawa.aichi.jp toyonaka.osaka.jp toyone.aichi.jp toyono.osaka.jp toyooka.hyogo.jp toyosato.shiga.jp toyota.aichi.jp toyota.yamaguchi.jp toyotomi.hokkaido.jp toyotsu.fukuoka.jp toyoura.hokkaido.jp tozawa.yamagata.jp tozsde.hu tp.it tr.eu.org tr.it tr.no tra.kp trader.aero trading.aero traeumtgerade.de trafficmanager.net trafficplex.cloud trainer.aero trana.no tranby.no trani-andria-barletta.it trani-barletta-andria.it traniandriabarletta.it tranibarlettaandria.it tranoy.no transfer-webapp-fips.us-gov-east-1.on.aws transfer-webapp-fips.us-gov-west-1.on.aws transfer-webapp.af-south-1.on.aws transfer-webapp.ap-east-1.on.aws transfer-webapp.ap-east-2.on.aws transfer-webapp.ap-northeast-1.on.aws transfer-webapp.ap-northeast-2.on.aws transfer-webapp.ap-northeast-3.on.aws transfer-webapp.ap-south-1.on.aws transfer-webapp.ap-south-2.on.aws transfer-webapp.ap-southeast-1.on.aws transfer-webapp.ap-southeast-2.on.aws transfer-webapp.ap-southeast-3.on.aws transfer-webapp.ap-southeast-4.on.aws transfer-webapp.ap-southeast-5.on.aws transfer-webapp.ap-southeast-6.on.aws transfer-webapp.ap-southeast-7.on.aws transfer-webapp.ca-central-1.on.aws transfer-webapp.ca-west-1.on.aws transfer-webapp.cn-north-1.on.amazonwebservices.com.cn transfer-webapp.cn-northwest-1.on.amazonwebservices.com.cn transfer-webapp.eu-central-1.on.aws transfer-webapp.eu-central-2.on.aws transfer-webapp.eu-north-1.on.aws transfer-webapp.eu-south-1.on.aws transfer-webapp.eu-south-2.on.aws transfer-webapp.eu-west-1.on.aws transfer-webapp.eu-west-2.on.aws transfer-webapp.eu-west-3.on.aws transfer-webapp.eusc-de-east-1.on.amazonwebservices.eu transfer-webapp.il-central-1.on.aws transfer-webapp.me-central-1.on.aws transfer-webapp.me-south-1.on.aws transfer-webapp.mx-central-1.on.aws transfer-webapp.sa-east-1.on.aws transfer-webapp.us-east-1.on.aws transfer-webapp.us-east-2.on.aws transfer-webapp.us-gov-east-1.on.aws transfer-webapp.us-gov-west-1.on.aws transfer-webapp.us-west-1.on.aws transfer-webapp.us-west-2.on.aws translate.goog transporte.bo trapani.it travel.in travel.pl travinh.vn trd.br trentin-sud-tirol.it trentin-sudtirol.it trentin-sued-tirol.it trentin-suedtirol.it trentino-a-adige.it trentino-aadige.it trentino-alto-adige.it trentino-altoadige.it trentino-s-tirol.it trentino-stirol.it trentino-sud-tirol.it trentino-sudtirol.it trentino-sued-tirol.it trentino-suedtirol.it trentino.it trentinoa-adige.it trentinoaadige.it trentinoalto-adige.it trentinoaltoadige.it trentinos-tirol.it trentinostirol.it trentinosud-tirol.it trentinosued-tirol.it trentinosuedtirol.it trentinsud-tirol.it trentinsudtirol.it trentinsued-tirol.it trentinsuedtirol.it trento.it treviso.it trieste.it troandin.no trogstad.no troitsk.su tromsa.no tromso.no trondheim.no try-snowplow.com trycloudflare.com trysil.no ts.it ts.net tselinograd.su tsk.tr tsu.mie.jp tsubame.niigata.jp tsubata.ishikawa.jp tsubetsu.hokkaido.jp tsuchiura.ibaraki.jp tsuga.tochigi.jp tsugaru.aomori.jp tsuiki.fukuoka.jp tsukigata.hokkaido.jp tsukiyono.gunma.jp tsukuba.ibaraki.jp tsukui.kanagawa.jp tsukumi.oita.jp tsumagoi.gunma.jp tsunan.niigata.jp tsuno.kochi.jp tsuno.miyazaki.jp tsuru.yamanashi.jp tsuruga.fukui.jp tsurugashima.saitama.jp tsurugi.ishikawa.jp tsuruoka.yamagata.jp tsuruta.aomori.jp tsushima.aichi.jp tsushima.nagasaki.jp tsuwano.shimane.jp tsuyama.okayama.jp tt.im tul.ec tula.su tuleap-partners.com tun.unrent.page tunk.org tunnelmole.net tur.ar tur.br tur.ec turek.pl turin.it turystyka.pl tuscany.it tuva.su tuxfamily.org tuyenquang.vn tv.bb tv.bd tv.bo tv.br tv.eg tv.im tv.in tv.it tv.jo tv.sd tv.tr tv.tz tvedestrand.no tw.cn twmail.cc twmail.net twmail.org tx.us tychy.pl tydal.no tynset.no typedream.app typo3server.info tysfjord.no tysnes.no tysvar.no tz.kg u.bg u.channelsdvr.net u.se uaecentral-01.azurewebsites.net uaenorth-01.azurewebsites.net ub.in ube.yamaguchi.jp uber.space uchihara.ibaraki.jp uchiko.ehime.jp uchinada.ishikawa.jp uchinomi.kagawa.jp ud.it uda.nara.jp udi.br udine.it udono.mie.jp ueda.nagano.jp ueno.gunma.jp uenohara.yamanashi.jp uenorge.no ufcfan.org ug.gov.pl ugim.gov.pl uh-oh.jp ui.nabu.casa uio.ec uji.kyoto.jp ujiie.tochigi.jp ujitawara.kyoto.jp uk.app uk.cc uk.com uk.eu.org uk.in uk.net uk.oxa.cloud uk.primetel.cloud uk.reclaim.cloud uki.kumamoto.jp ukiha.fukuoka.jp uksouth-01.azurewebsites.net ukwest-01.azurewebsites.net ullensaker.no ullensvang.no ulsan.kr ulstein.no ulvik.no um.gov.pl umaji.kochi.jp umb.it umbria.it umi.fukuoka.jp umig.gov.pl umso.co unazuki.toyama.jp uncld.dev under.jp undo.jp uni5.net unicloud.pl union.aero unison-services.cloud univ.bj univ.sn unjarga.no unnan.shimane.jp unrent.page unusualperson.com unzen.nagasaki.jp uonuma.niigata.jp uozu.toyama.jp up.in up.railway.app upow.gov.pl upper.jp uppo.gov.pl upsunapp.com urakawa.hokkaido.jp urasoe.okinawa.jp urausu.hokkaido.jp urawa.saitama.jp urayasu.chiba.jp urbino-pesaro.it urbinopesaro.it ureshino.mie.jp uri.arpa url.tw urn.arpa urown.cloud uruma.okinawa.jp uryu.hokkaido.jp us-1.evennode.com us-2.evennode.com us-3.evennode.com us-4.evennode.com us-east-1.amazonaws.com us-east-1.convex.cloud us-east-1.convex.site us-east-1.elasticbeanstalk.com us-east-2.elasticbeanstalk.com us-gov-east-1.elasticbeanstalk.com us-gov-west-1.elasticbeanstalk.com us-west-1.elasticbeanstalk.com us-west-2.elasticbeanstalk.com us.cc us.ci us.com us.eu.org us.gov.pl us.in us.kg us.ngrok.io us.object.ncloudstorage.com us.org us.platform.sh us.reclaim.cloud us.ug us.vesence.app us1-plenit.com usa.oita.jp user.aseinet.ne.jp user.party.eus user.srcf.net user.webaccel.jp usercontent.jp usercontent.me usgovcloudapp.net usgovtrafficmanager.net ushiku.ibaraki.jp usr.cloud.muni.cz ustka.pl usui.fukuoka.jp usuki.oita.jp ut.us utashinai.hokkaido.jp utazas.hu utazu.kagawa.jp uto.kumamoto.jp utsira.no utsunomiya.tochigi.jp utwente.io uw.gov.pl uwajima.ehime.jp uwu.ai uz.ua uzhgorod.ua uzhhorod.ua uzs.gov.pl v-info.info v.bg v.ua v0.build v6.army v6.navy v6.rocks va.it va.no va.us vaapste.no vadso.no vaga.no vagan.no vagsoy.no vaksdal.no val-d-aosta.it val-daosta.it val.run vald-aosta.it valer.hedmark.no valer.ostfold.no valle-aosta.it valle-d-aosta.it valle-daosta.it valle.no valleaosta.it valled-aosta.it valledaosta.it vallee-aoste.it vallee-d-aoste.it valleeaoste.it valleedaoste.it vang.no vanylven.no vao.it vapor.cloud vaporcloud.io var.re vardo.no varese.it varggat.no varoy.no vb.it vc.it vda.it ve.it vefsn.no vega.no vegarshei.no velvet.jp ven.it veneto.it venezia.it venice.it vennesla.no verbania.it verbano-cusio-ossola.it vercel.app vercel.dev vercel.run vercelli.it verdal.no verona.it verran.no verse.jp versus.jp vesence.app vestby.no vestnes.no vestre-slidre.no vestre-toten.no vestvagoy.no vet.br vet.ec veterinaire.fr veterinaire.km vevelstad.no vf.no vfs.cloud9.af-south-1.amazonaws.com vfs.cloud9.ap-east-1.amazonaws.com vfs.cloud9.ap-northeast-1.amazonaws.com vfs.cloud9.ap-northeast-2.amazonaws.com vfs.cloud9.ap-northeast-3.amazonaws.com vfs.cloud9.ap-south-1.amazonaws.com vfs.cloud9.ap-southeast-1.amazonaws.com vfs.cloud9.ap-southeast-2.amazonaws.com vfs.cloud9.ca-central-1.amazonaws.com vfs.cloud9.eu-central-1.amazonaws.com vfs.cloud9.eu-north-1.amazonaws.com vfs.cloud9.eu-south-1.amazonaws.com vfs.cloud9.eu-west-1.amazonaws.com vfs.cloud9.eu-west-2.amazonaws.com vfs.cloud9.eu-west-3.amazonaws.com vfs.cloud9.il-central-1.amazonaws.com vfs.cloud9.me-south-1.amazonaws.com vfs.cloud9.sa-east-1.amazonaws.com vfs.cloud9.us-east-1.amazonaws.com vfs.cloud9.us-east-2.amazonaws.com vfs.cloud9.us-west-1.amazonaws.com vfs.cloud9.us-west-2.amazonaws.com vgs.no vi.it vi.us vibehost.space vibekit.page vibo-valentia.it vibovalentia.it vic.au vic.edu.au vic.gov.au vicenza.it vicp.fun video.hu view.fast vik.no vikna.no vindafjord.no vinhlong.vn vinhphuc.vn vinnica.ua vinnytsia.ua vip.jelastic.cloud virtual-user.de virtualserver.io virtualuser.de visordeploy.com vistablog.ir viterbo.it vivenushop.com vivenushop.dev vivian.jp vix.br vki.kr vladikavkaz.ru vladikavkaz.su vladimir.ru vladimir.su vlog.br vn.ua voagat.no voati.host volda.no vologda.su volyn.ua voorloper.cloud voss.no vossevangen.no vp4.me vpndns.net vpnplus.to vps-host.net vps.hrsn.net vps.mcdir.ru vr.it vs.it vs.mythic-beasts.com vt.it vt.us vusercontent.net vv.it w-corp-staticblitz.com w-credentialless-staticblitz.com w-staticblitz.com w.bg w.se wa.au wa.edu.au wa.gov.au wa.us wada.nagano.jp wajiki.tokushima.jp wajima.ishikawa.jp wakasa.fukui.jp wakasa.tottori.jp wakayama.jp wakayama.wakayama.jp wake.okayama.jp wakkanai.hokkaido.jp wakuya.miyagi.jp wal.app walbrzych.pl wanouchi.gifu.jp warabi.saitama.jp warmia.pl warszawa.pl washtenaw.mi.us wasmer.app wassamu.hokkaido.jp watarai.mie.jp watari.miyagi.jp watson.jp waw.pl waw.scw.site wazuka.kyoto.jp we.bs web.app web.bo web.core.usgovcloudapi.net web.core.windows.net web.do web.erp.dev web.gu web.id web.in web.lk web.nf web.ni web.pk web.tj web.tr web.val.run web.ve web.za webadorsite.com webflow.io webflowtest.io webhop.biz webhop.info webhop.me webhop.net webhop.org webhosting.be weblike.jp webredirect.org website.k2.cloud website.one website.ru-msk.k2.cloud website.ru-spb.k2.cloud website.yandexcloud.net websitebuilder.online websozai.jp webspace-host.com webspace.rocks webspaceconfig.de webthings.io webview-assets.aws-cloud9.af-south-1.amazonaws.com webview-assets.aws-cloud9.ap-east-1.amazonaws.com webview-assets.aws-cloud9.ap-northeast-1.amazonaws.com webview-assets.aws-cloud9.ap-northeast-2.amazonaws.com webview-assets.aws-cloud9.ap-northeast-3.amazonaws.com webview-assets.aws-cloud9.ap-south-1.amazonaws.com webview-assets.aws-cloud9.ap-southeast-1.amazonaws.com webview-assets.aws-cloud9.ap-southeast-2.amazonaws.com webview-assets.aws-cloud9.ca-central-1.amazonaws.com webview-assets.aws-cloud9.eu-central-1.amazonaws.com webview-assets.aws-cloud9.eu-north-1.amazonaws.com webview-assets.aws-cloud9.eu-south-1.amazonaws.com webview-assets.aws-cloud9.eu-west-1.amazonaws.com webview-assets.aws-cloud9.eu-west-2.amazonaws.com webview-assets.aws-cloud9.eu-west-3.amazonaws.com webview-assets.aws-cloud9.il-central-1.amazonaws.com webview-assets.aws-cloud9.me-south-1.amazonaws.com webview-assets.aws-cloud9.sa-east-1.amazonaws.com webview-assets.aws-cloud9.us-east-1.amazonaws.com webview-assets.aws-cloud9.us-east-2.amazonaws.com webview-assets.aws-cloud9.us-west-1.amazonaws.com webview-assets.aws-cloud9.us-west-2.amazonaws.com webview-assets.cloud9.af-south-1.amazonaws.com webview-assets.cloud9.ap-east-1.amazonaws.com webview-assets.cloud9.ap-northeast-1.amazonaws.com webview-assets.cloud9.ap-northeast-2.amazonaws.com webview-assets.cloud9.ap-northeast-3.amazonaws.com webview-assets.cloud9.ap-south-1.amazonaws.com webview-assets.cloud9.ap-southeast-1.amazonaws.com webview-assets.cloud9.ap-southeast-2.amazonaws.com webview-assets.cloud9.ca-central-1.amazonaws.com webview-assets.cloud9.eu-central-1.amazonaws.com webview-assets.cloud9.eu-north-1.amazonaws.com webview-assets.cloud9.eu-south-1.amazonaws.com webview-assets.cloud9.eu-west-1.amazonaws.com webview-assets.cloud9.eu-west-2.amazonaws.com webview-assets.cloud9.eu-west-3.amazonaws.com webview-assets.cloud9.me-south-1.amazonaws.com webview-assets.cloud9.sa-east-1.amazonaws.com webview-assets.cloud9.us-east-1.amazonaws.com webview-assets.cloud9.us-east-2.amazonaws.com webview-assets.cloud9.us-west-1.amazonaws.com webview-assets.cloud9.us-west-2.amazonaws.com weebly.com weeklylottery.org.uk wegrow.pl west1-us.cloudjiffy.net westcentralus-01.azurewebsites.net westeurope-01.azurewebsites.net westeurope.azurestaticapps.net westindia-01.azurewebsites.net westus-01.azurewebsites.net westus2-01.azurewebsites.net westus2.azurestaticapps.net westus3-01.azurewebsites.net whitesnow.jp whm.fr-par.scw.cloud whm.nl-ams.scw.cloud wi.us wielun.pl wien.funkfeuer.at wif.gov.pl wiih.gov.pl wiki.bo wiki.br winb.gov.pl windsurf.app windsurf.build wios.gov.pl wirechunk.site wiredbladehosting.com witd.gov.pl with.playit.plus withamp.app withgoogle.com withyoutube.com wiw.gov.pl wix.run wixsite.com wixstudio.com wixstudio.io wjg.jp wkz.gov.pl wlocl.pl wloclawek.pl wmcloud.org wmflabs.org wnext.app wodzislaw.pl wolkie.dev wolomin.pl woltlab-demo.com wordpress.com wordsmithmcpcontent.com workers.dev workinggroup.aero workisboring.com works.aero worse-than.tv wp2.host wpdevcloud.com wpenginepowered.com wphostedmail.com wpmucdn.com wpmudev.host wpsquared.site writesthisblog.com wroc.pl wroclaw.pl wsa.gov.pl wskr.gov.pl wsse.gov.pl wuoz.gov.pl wv.us www.ro wwxx.uk wy.us wz.io wz.org wzmiuw.gov.pl x.bg x.mythic-beasts.com x.se x0.com x0.to x443.pw xen.prgmr.com xii.jp xj.cn xmit.dev xn--0trq7p7nn.jp xn--12c1fe0br.xn--o3cw4h xn--12cfi8ixb8l.xn--o3cw4h xn--12co0c3b4eva.xn--o3cw4h xn--1ctwo.jp xn--1lqs03n.jp xn--1lqs71d.jp xn--2m4a15e.jp xn--32vp30h.jp xn--41a.xn--p1acf xn--4dbgdty6c.xn--4dbrk0ce xn--4it168d.jp xn--4it797k.jp xn--4pvxs.jp xn--55qx5d.cn xn--55qx5d.hk xn--55qx5d.xn--j6w193g xn--5dbhl8d.xn--4dbrk0ce xn--5js045d.jp xn--5rtp49c.jp xn--5rtq34k.jp xn--6btw5a.jp xn--6orx2r.jp xn--7t0a264c.jp xn--80aaa0cvac.xn--p1acf xn--80au.xn--90a3ac xn--8dbq2a.xn--4dbrk0ce xn--8ltr62k.jp xn--8pvr4u.jp xn--90a1af.xn--p1acf xn--90amc.xn--p1acf xn--90azh.xn--90a3ac xn--9tfky.id xn--andy-ira.no xn--aroport-bya.ci xn--asky-ira.no xn--aurskog-hland-jnb.no xn--avery-yua.no xn--b-5ga.nordland.no xn--b-5ga.telemark.no xn--balsan-sdtirol-nsb.it xn--bdddj-mrabd.no xn--bearalvhki-y4a.no xn--berlevg-jxa.no xn--bhcavuotna-s4a.no xn--bhccavuotna-k7a.no xn--bidr-5nac.no xn--bievt-0qa.no xn--bjddar-pta.no xn--blt-elab.no xn--bmlo-gra.no xn--bod-2na.no xn--bozen-sdtirol-2ob.it xn--brnny-wuac.no xn--brnnysund-m8ac.no xn--brum-voa.no xn--btsfjord-9za.no xn--bulsan-sdtirol-nsb.it xn--c1avg.xn--90a3ac xn--c1avg.xn--p1acf xn--c3s14m.jp xn--cesena-forl-mcb.it xn--cesenaforl-i8a.it xn--ciqpn.hk xn--d1at.xn--90a3ac xn--d5qv7z876c.jp xn--davvenjrga-y4a.no xn--djrs72d6uy.jp xn--djty4k.jp xn--dnna-gra.no xn--drbak-wua.no xn--dyry-ira.no xn--efvn9s.jp xn--ehqz56n.jp xn--elqq16h.jp xn--eveni-0qa01ga.no xn--f6qx53a.jp xn--finny-yua.no xn--fjord-lra.no xn--fl-zia.no xn--flor-jra.no xn--forl-cesena-fcb.it xn--forlcesena-c8a.it xn--frde-gra.no xn--frna-woa.no xn--frya-hra.no xn--ggaviika-8ya47h.no xn--gildeskl-g0a.no xn--givuotna-8ya.no xn--gjvik-wua.no xn--gls-elac.no xn--gmq050i.hk xn--gmqw5a.hk xn--gmqw5a.xn--j6w193g xn--gnstigbestellen-zvb.de xn--gnstigliefern-wob.de xn--h-2fa.no xn--h1ahn.xn--p1acf xn--h1aliz.xn--p1acf xn--h3cuzk1di.xn--o3cw4h xn--hamary-fya.no xn--hbmer-xqa.no xn--hcesuolo-7ya35b.no xn--hebda8b.xn--4dbrk0ce xn--hery-ira.nordland.no xn--hery-ira.xn--mre-og-romsdal-qqb.no xn--hgebostad-g3a.no xn--hkkinen-5wa.fi xn--hmmrfeasta-s4ac.no xn--hnefoss-q1a.no xn--hobl-ira.no xn--holtlen-hxa.no xn--hpmir-xqa.no xn--hyanger-q1a.no xn--hylandet-54a.no xn--indery-fya.no xn--io0a7i.cn xn--io0a7i.hk xn--j1adp.xn--p1acf xn--j1aef.xn--p1acf xn--j1ael8b.xn--p1acf xn--jlster-bya.no xn--jrpeland-54a.no xn--k7yn95e.jp xn--karlsy-fya.no xn--karmy-yua.no xn--kbrq7o.jp xn--kfjord-iua.no xn--klbu-woa.no xn--klt787d.jp xn--kltp7d.jp xn--kltx9a.jp xn--klty5x.jp xn--koluokta-7ya57h.no xn--krager-gya.no xn--kranghke-b0a.no xn--krdsherad-m8a.no xn--krehamn-dxa.no xn--krjohka-hwab49j.no xn--ksnes-uua.no xn--kvfjord-nxa.no xn--kvitsy-fya.no xn--kvnangen-k0a.no xn--l-1fa.no xn--laheadju-7ya.no xn--langevg-jxa.no xn--lcvr32d.hk xn--ldingen-q1a.no xn--leagaviika-52b.no xn--lesund-hua.no xn--lgrd-poac.no xn--lhppi-xqa.no xn--linds-pra.no xn--loabt-0qa.no xn--lrdal-sra.no xn--lrenskog-54a.no xn--lt-liac.no xn--lten-gra.no xn--lury-ira.no xn--m3ch0j3a.xn--o3cw4h xn--mely-ira.no xn--merker-kua.no xn--mgba3a4f16a.ir xn--mgba3a4fra.ir xn--mjndalen-64a.no xn--mk0axi.hk xn--mkru45i.jp xn--mlatvuopmi-s4a.no xn--mli-tla.no xn--mlselv-iua.no xn--moreke-jua.no xn--mori-qsa.nz xn--mosjen-eya.no xn--mot-tla.no xn--msy-ula0h.no xn--mtta-vrjjat-k7af.no xn--muost-0qa.no xn--mxtq1m.hk xn--mxtq1m.xn--j6w193g xn--nit225k.jp xn--nmesjevuemie-tcba.no xn--nry-yla5g.no xn--ntso0iqx3a.jp xn--ntsq17g.jp xn--nttery-byae.no xn--nvuotna-hwa.no xn--o1ac.xn--90a3ac xn--o1ach.xn--90a3ac xn--o3cyx2a.xn--o3cw4h xn--od0alg.cn xn--od0alg.hk xn--od0alg.xn--j6w193g xn--od0aq3b.hk xn--oppegrd-ixa.no xn--ostery-fya.no xn--osyro-wua.no xn--porsgu-sta26f.no xn--pssu33l.jp xn--qqqt11m.jp xn--rady-ira.no xn--rdal-poa.no xn--rde-ula.no xn--rdy-0nab.no xn--rennesy-v1a.no xn--rhkkervju-01af.no xn--rholt-mra.no xn--rht27z.jp xn--rht3d.jp xn--rht61e.jp xn--risa-5na.no xn--risr-ira.no xn--rland-uua.no xn--rlingen-mxa.no xn--rmskog-bya.no xn--rny31h.jp xn--rros-gra.no xn--rskog-uua.no xn--rst-0na.no xn--rsta-fra.no xn--ryken-vua.no xn--ryrvik-bya.no xn--s-1fa.no xn--sandnessjen-ogb.no xn--sandy-yua.no xn--sdtirol-n2a.it xn--seral-lra.no xn--sgne-gra.no xn--skierv-uta.no xn--skjervy-v1a.no xn--skjk-soa.no xn--sknit-yqa.no xn--sknland-fxa.no xn--slat-5na.no xn--slt-elab.no xn--smla-hra.no xn--smna-gra.no xn--snase-nra.no xn--sndre-land-0cb.no xn--snes-poa.no xn--snsa-roa.no xn--sr-aurdal-l8a.no xn--sr-fron-q1a.no xn--sr-odal-q1a.no xn--sr-varanger-ggb.no xn--srfold-bya.no xn--srreisa-q1a.no xn--srum-gra.no xn--stjrdal-s1a.no xn--stjrdalshalsen-sqb.no xn--stre-toten-zcb.no xn--tjme-hra.no xn--tn0ag.hk xn--tnsberg-q1a.no xn--tor131o.jp xn--trany-yua.no xn--trentin-sd-tirol-rzb.it xn--trentin-sdtirol-7vb.it xn--trentino-sd-tirol-c3b.it xn--trentino-sdtirol-szb.it xn--trentinosd-tirol-rzb.it xn--trentinosdtirol-7vb.it xn--trentinsd-tirol-6vb.it xn--trentinsdtirol-nsb.it xn--trgstad-r1a.no xn--trna-woa.no xn--troms-zua.no xn--tysvr-vra.no xn--uc0atv.hk xn--uc0atv.xn--j6w193g xn--uc0ay4a.hk xn--uist22h.jp xn--uisz3g.jp xn--unjrga-rta.no xn--uuwu58a.jp xn--vads-jra.no xn--valle-aoste-ebb.it xn--valle-d-aoste-ehb.it xn--valleaoste-e7a.it xn--valledaoste-ebb.it xn--vard-jra.no xn--vegrshei-c0a.no xn--vestvgy-ixa6o.no xn--vg-yiab.no xn--vgan-qoa.no xn--vgsy-qoa0j.no xn--vgu402c.jp xn--vler-qoa.hedmark.no xn--vler-qoa.xn--stfold-9xa.no xn--vre-eiker-k8a.no xn--vrggt-xqad.no xn--vry-yla5g.no xn--wcvs22d.hk xn--wcvs22d.xn--j6w193g xn--yer-zna.no xn--ygarden-p1a.no xn--ystre-slidre-ujb.no xn--zbx025d.jp xn--zf0avx.hk xport.free xport.host xport.sh xs4all.space xtooldevice.com xwx.me xx.kg xxx.ec xyz.br xyz.ci xz.cn y.bg y.se yabu.hyogo.jp yabuki.fukushima.jp yachimata.chiba.jp yachiyo.chiba.jp yachiyo.ibaraki.jp yaese.okinawa.jp yahaba.iwate.jp yahiko.niigata.jp yaita.tochigi.jp yaizu.shizuoka.jp yakage.okayama.jp yakumo.hokkaido.jp yakumo.shimane.jp yali.mythic-beasts.com yalta.ua yamada.fukuoka.jp yamada.iwate.jp yamada.toyama.jp yamaga.kumamoto.jp yamagata.gifu.jp yamagata.ibaraki.jp yamagata.jp yamagata.nagano.jp yamagata.yamagata.jp yamaguchi.jp yamakita.kanagawa.jp yamamoto.miyagi.jp yamanakako.yamanashi.jp yamanashi.jp yamanashi.yamanashi.jp yamanobe.yamagata.jp yamanouchi.nagano.jp yamashina.kyoto.jp yamato.fukushima.jp yamato.kanagawa.jp yamato.kumamoto.jp yamatokoriyama.nara.jp yamatotakada.nara.jp yamatsuri.fukushima.jp yamazoe.nara.jp yame.fukuoka.jp yanagawa.fukuoka.jp yanaizu.fukushima.jp yandexcloud.net yao.osaka.jp yaotsu.gifu.jp yarrow-point.wa.us yasaka.nagano.jp yashio.saitama.jp yashiro.hyogo.jp yasu.shiga.jp yasuda.kochi.jp yasugi.shimane.jp yasuoka.nagano.jp yatomi.aichi.jp yatsuka.shimane.jp yatsushiro.kumamoto.jp yawara.ibaraki.jp yawata.kyoto.jp yawatahama.ehime.jp yazu.tottori.jp yenbai.vn yicp.fun yk.ca yn.cn ynh.fr yoichi.hokkaido.jp yoita.niigata.jp yoka.hyogo.jp yokaichiba.chiba.jp yokawa.hyogo.jp yokkaichi.mie.jp yokoshibahikari.chiba.jp yokosuka.kanagawa.jp yokote.akita.jp yokoze.saitama.jp yolasite.com yomitan.okinawa.jp yonabaru.okinawa.jp yonago.tottori.jp yonaguni.okinawa.jp yonezawa.yamagata.jp yono.saitama.jp yorii.saitama.jp yoro.gifu.jp yoshida.saitama.jp yoshida.shizuoka.jp yoshikawa.saitama.jp yoshimi.saitama.jp yoshino.nara.jp yoshinogari.saga.jp yoshioka.gunma.jp yotsukaido.chiba.jp you2.pl yuasa.wakayama.jp yufu.oita.jp yugawa.fukushima.jp yugawara.kanagawa.jp yuki.ibaraki.jp yukuhashi.fukuoka.jp yura.wakayama.jp yurihonjo.akita.jp yusuhara.kochi.jp yusui.kagoshima.jp yuu.yamaguchi.jp yuza.yamagata.jp yuzawa.niigata.jp z.bg z.se za.bz za.com za.net za.org zabc.net zachpomor.pl zagan.pl zakarpattia.ua zakopane.pl zama.kanagawa.jp zamami.okinawa.jp zao.miyagi.jp zap.cloud zaporizhzhe.ua zaporizhzhia.ua zapto.org zarow.pl zeabur.app zentsuji.kagawa.jp zgierz.pl zgora.pl zgorzelec.pl zhitomir.ua zhytomyr.ua zicp.fun zite.so zj.cn zlg.br zombie.jp zone.id zp.gov.pl zp.ua zpisdn.gov.pl zt.ua zushi.kanagawa.jp zz.ac zzo.kr";
  var PSL_EXTRA = ["weebly.com", "wordpress.com", "glitch.me", "surge.sh", "amazonaws.com", "storage.googleapis.com", "ipfs.io", "000webhostapp.com", "godaddysites.com", "mystrikingly.com", "loca.lt", "serveo.net", "blogspot.co.uk", "blogspot.de", "blogspot.fr", "blogspot.in", "blogspot.com.br"];

  // src/domain/net/host.js
  function stripWww(host) {
    return String(host || "").replace(/^www\./, "");
  }
  var _PSL = new Set((PSL_RULES + " " + (PSL_EXTRA || []).join(" ")).split(/\s+/).filter(Boolean));
  function registrableDomain(host) {
    if (!host) return "";
    const h = stripWww(String(host).toLowerCase());
    if (!h) return "";
    const labels = h.split(".");
    if (labels.length <= 2) return h;
    for (let i = 0; i < labels.length; i++) {
      const cand = labels.slice(i).join(".");
      if (_PSL.has("!" + cand)) return cand;
      const next = i + 1 < labels.length ? labels.slice(i + 1).join(".") : "";
      if (_PSL.has(cand) || next && _PSL.has("*." + next)) {
        return i === 0 ? h : labels.slice(i - 1).join(".");
      }
    }
    return labels.slice(-2).join(".");
  }
  function isPublicSuffix(host) {
    const h = stripWww(String(host || "").toLowerCase()).replace(/\.$/, "");
    if (!h) return false;
    if (_PSL.has(h) || _PSL.has("!" + h)) return true;
    const at = h.indexOf(".");
    return at !== -1 && _PSL.has("*." + h.slice(at + 1));
  }

  // src/data/safe-bloom.js
  var SAFE_BLOOM = {
    schema: "sf-safe-bloom-1",
    source: "tranco-top-1m",
    limit: 1e5,
    count: 99998,
    m: 958487,
    k: 7,
    seed: 1,
    bits: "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"
  };

  // src/domain/net/safe-bloom.js
  var _bits = null;
  var _B64_ALPHA = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  var _B64_MAP = (function() {
    const m = /* @__PURE__ */ Object.create(null);
    for (let i = 0; i < _B64_ALPHA.length; i++) m[_B64_ALPHA.charAt(i)] = i;
    m["-"] = 62;
    m["_"] = 63;
    return m;
  })();
  function _decode(b64) {
    const s = String(b64 || "");
    const out = [];
    let buf = 0, bits = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.charAt(i);
      if (c === "=") break;
      const v = _B64_MAP[c];
      if (v === void 0) continue;
      buf = (buf << 6 | v) & 16777215;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push(buf >> bits & 255);
      }
    }
    return Uint8Array.from(out);
  }
  function _fnv1a(str, seed) {
    let h = seed >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function _has(reg) {
    if (!_bits) _bits = _decode(SAFE_BLOOM.bits);
    const m = SAFE_BLOOM.m, k = SAFE_BLOOM.k, seed = SAFE_BLOOM.seed;
    const h1 = _fnv1a(reg, (2166136261 ^ seed) >>> 0);
    const h2 = _fnv1a(reg, 16777619 + seed >>> 0);
    for (let i = 0; i < k; i++) {
      const bit = (h1 + Math.imul(i, h2) >>> 0) % m;
      if (!(_bits[bit >> 3] & 1 << (bit & 7))) return false;
    }
    return true;
  }
  function isKnownLegitDomain(host) {
    const reg = registrableDomain(host);
    if (!reg || reg.indexOf(".") === -1) return false;
    return _has(reg);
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
      r = detectSpoof(h, { verifiedIcp: false, skipSafeBloom: true });
    } catch (e2) {
      return null;
    }
    let brand = r && r.brand || "";
    let mt = r && r.matchType || "";
    if (!brand) {
      let v = null;
      try {
        v = detectBrandVariantCached(h, true);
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
      r = detectSpoof(h, { verifiedIcp: false, skipSafeBloom: true });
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
  function getRegistrableDomain(host) {
    return registrableDomain(host);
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
    if (!(opts && opts.skipSafeBloom) && isKnownLegitDomain(hostname)) return null;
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
  function detectBrandVariant(hostname, opts) {
    if (!(opts && opts.skipSafeBloom) && isKnownLegitDomain(hostname)) return null;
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
  function detectBrandVariantCached(hostname, skipSafeBloom) {
    const h = (hostname || "").toLowerCase();
    const k = h + (skipSafeBloom ? "|sb" : "") + _langTag();
    const got = _lruGet(_brandVariantCache, k);
    if (got !== _CACHE_MISS) return got;
    const r = detectBrandVariant(h, skipSafeBloom ? { skipSafeBloom: true } : void 0);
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
    if (!blobHasBrand(t)) return false;
    for (const b of _asciiBrands) if (brandHit(t, b) && titleSelfClaimsTerm(t, b)) return true;
    for (const b of _cjkBrands) if (t.indexOf(b) !== -1 && titleSelfClaimsTerm(t, b)) return true;
    return false;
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
    if (titleSelfClaimsTerm(title, brand)) return true;
    try {
      const e = _correctTables().map.get(brand);
      if (e && e.product && titleSelfClaimsTerm(title, String(e.product))) return true;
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
    if (isEduTitle(t)) return null;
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
    if (isEduTitle(title)) return null;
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
    return countPositive(t, LURE_THEMES_LOWER) > 0;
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
    if (!isEduTitle(data.title)) {
      strong = countPositive(text, SOCIAL_STRONG_LOWER);
      weak = countPositive(text, SOCIAL_WEAK_LOWER);
    }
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
    let n = isEduTitle(data.title) ? 0 : countPositive(text, FAKE_OFFICIAL_LOWER);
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
    if (isEduTitle(data.title)) return mk(false, 0, M("LBL_LURE_THEME"), "");
    const text = data._titleHtmlLower;
    const n = countPositive(text, LURE_THEMES_LOWER);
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
    if (isEduTitle(data.title)) return mk(false, 0, M("LBL_FAKE_UPDATE"), "");
    let hit = false, kw = "";
    const fp = firstPositive(text, FAKE_UPDATE_LOWER);
    if (fp) {
      const idx = FAKE_UPDATE_LOWER.indexOf(fp.raw.toLowerCase());
      if (idx !== -1) {
        hit = true;
        kw = FAKE_UPDATE_ORIG[idx];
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
    if (isCloudException(data.hostname) && !isBuiltinBad(data.hostname)) {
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
    if (isPublicSuffix(h) || isPublicSuffix(reg)) return false;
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
