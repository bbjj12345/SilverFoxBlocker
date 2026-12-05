/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/ui.js（+ src/ui/components/**、src/i18n/{message,narrate,catalog/ui}、src/kernel/html.js）
 *    构建：node build/build.mjs
 *    版本：2.19.12
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleUI = (() => {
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

  // src/entries/ui.js
  var ui_exports = {};
  __export(ui_exports, {
    API: () => API
  });

  // src/kernel/html.js
  var MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => MAP[c]);
  }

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

  // src/i18n/message.js
  function M(code, params) {
    return { $m: 1, code: String(code), params: params || {} };
  }

  // src/i18n/catalog/ui.js
  var UI_TEXT = {
    // ── 主拦截浮层（danger） ──
    UI_WARN_TITLE: { zh_CN: "检测到高风险站点", en_US: "High-risk site detected" },
    UI_WARN_SUB: {
      zh_CN: (p) => "当前站点 <b>" + p.host + "</b> 命中 " + p.n + " 项风险特征（风险分 " + p.score + " / 阈值 " + p.threshold + "）。<br>为了保障您的安全，已自动禁用本页所有下载入口。",
      en_US: (p) => "This site <b>" + p.host + "</b> matched " + p.n + " risk signals (risk score " + p.score + " / threshold " + p.threshold + ").<br>For your safety, every download entry on this page has been disabled."
    },
    UI_WARN_ADD_BLACKLIST: { zh_CN: "添加到自定义恶意域名黑名单", en_US: "Add to custom malicious-domain blocklist" },
    UI_WARN_LEAVE: { zh_CN: "离开此网站", en_US: "Leave this site" },
    // 「（不推荐）」单独成行：卡片宽度随视口变化，自然折行可能把它和「继续」挤在同一行
    UI_WARN_CONTINUE: { zh_CN: "（不推荐）<br>继续访问，仍拦截下载", en_US: "(not recommended)<br>Continue anyway (downloads stay blocked)" },
    UI_WARN_CORRECT: { zh_CN: "访问正确的页面", en_US: "Open the correct page" },
    UI_WARN_FOOT: {
      zh_CN: "银狐木马及流氓软件常通过仿冒官网分发加载器，请勿轻易放行下载。<br>若已安装 IDM、迅雷等第三方下载器，请临时关闭其对浏览器下载功能的接管，以免其绕过扩展拦截，直接抓取链接并开始下载。",
      en_US: "Silver Fox trojans and unwanted software are often spread through fake official sites. Do not allow downloads casually.<br>If a third-party downloader such as IDM or Xunlei is installed, temporarily turn off its takeover of browser downloads — otherwise it grabs the link and starts downloading without passing through the extension's block."
    },
    // ── 二次确认（点「继续访问」之后） ──
    UI_CC_TITLE: { zh_CN: "二次确认", en_US: "Confirm again" },
    UI_CC_SUB: {
      zh_CN: (p) => "你确定要访问 <b>" + p.host + "</b> 吗？<br>该站点已被判定为高风险站点。关闭警告后我们仍会拦截下载，但页面本身可能包含钓鱼表单或恶意脚本。",
      en_US: (p) => "Are you sure you want to visit <b>" + p.host + "</b>?<br>This site is rated high-risk. Downloads stay blocked after you close this warning, but the page itself may contain phishing forms or malicious scripts."
    },
    UI_CC_BACK: { zh_CN: "返回", en_US: "Back" },
    UI_CC_GO: { zh_CN: "仍然继续", en_US: "Continue anyway" },
    UI_CC_FOOT: {
      zh_CN: "强烈建议点击「离开此网站」返回安全页面。如确需访问，请务必不要在此页面输入任何账号密码或下载文件。",
      en_US: "We strongly recommend clicking Leave this site to go back to a safe page. If you really must continue, do not enter any password or download anything here."
    },
    // ── 顶部横幅（已禁用 N 个入口 / 完全放行） ──
    UI_BANNER_TEXT: { zh_CN: (p) => '🛡 SilverFoxBlocker：已禁用本页 <b id="sf-bcount">' + p.n + "</b> 个下载/跳转入口", en_US: (p) => '🛡 SilverFoxBlocker: disabled <b id="sf-bcount">' + p.n + "</b> download / link entries on this page" },
    UI_BANNER_RELEASE: { zh_CN: "我已知晓风险，完全放行", en_US: "I understand the risk — allow everything" },
    UI_BANNER_CLOSE: { zh_CN: "✕", en_US: "✕" },
    UI_RELEASE_CONFIRM_TEXT: {
      zh_CN: "⚠️ 确认完全放行？放行后本页所有下载入口将不再受 SilverFoxBlocker 保护。",
      en_US: "⚠️ Allow everything? After that, no download entry on this page is protected by SilverFoxBlocker."
    },
    UI_RELEASE_CONFIRM_OK: { zh_CN: "确认放行", en_US: "Allow everything" },
    UI_RELEASE_CONFIRM_CANCEL: { zh_CN: "再想想", en_US: "Not now" },
    // ── 下载被拦弹窗（overlay-download） ──
    UI_DL_TITLE: { zh_CN: "下载已被拦截", en_US: "Download blocked" },
    UI_DL_SUB: {
      zh_CN: (p) => "SilverFoxBlocker 已阻止来自 <b>" + p.host + "</b> 的可疑下载文件。该站点被判定为高风险站点，下载此文件可能使您的设备暴露在风险中。",
      en_US: (p) => "SilverFoxBlocker blocked a suspicious download from <b>" + p.host + "</b>. This site is rated high-risk; downloading this file may expose your device to risk."
    },
    UI_DL_KEEP: { zh_CN: "保持拦截", en_US: "Keep blocked" },
    UI_DL_ALLOW: { zh_CN: "仍要下载", en_US: "Download anyway" },
    UI_DL_FOOT: { zh_CN: "仅当您明确信任该文件来源时才选择「仍要下载」。", en_US: "Only choose Download anyway if you explicitly trust the source of the file." },
    UI_DL_FOOT_WARN: {
      zh_CN: "若已安装第三方下载器，请优先在下载器中取消该任务；若点击「仍要下载（继续下载）」，则浏览器接管下载任务，会导致本次下载两个相同文件。",
      en_US: "If a third-party downloader is installed, cancel the task there first. Clicking Download anyway / Resume hands the task to the browser and you will end up with two copies of the same file."
    },
    UI_DL_FOOT_MGR: {
      zh_CN: "IDM / 迅雷 / NDM / FDM 等会在点击瞬间就抓取链接并由原生进程下载，本扩展拦不住它们；「保持拦截」只阻止浏览器这一路。",
      en_US: "IDM / Xunlei / NDM / FDM grab the link the moment you click and download in a native process; the extension cannot stop them, and Keep blocked only covers the browser's own path."
    },
    // ── 下载器扩展绕过浏览器时的询问 ──
    UI_EXT_TITLE: { zh_CN: "已拦截可疑下载（下载器扩展）", en_US: "Suspicious download blocked (downloader extension)" },
    UI_EXT_SUB: {
      zh_CN: (p) => "检测到已安装的下载器扩展（如迅雷 / IDM 等）试图绕过浏览器，直接抓取来自 <b>" + (p.host || "未知站点") + "</b> 的 " + (p.fn ? "<b>" + p.fn + "</b>" : "一个可执行/压缩文件") + "。<br>此类“绕过浏览器”的下载不受浏览器安全机制约束，SilverFoxBlocker 已将其拦截。",
      en_US: (p) => "A downloader extension (Xunlei / IDM etc.) tried to bypass the browser and grab " + (p.fn ? "<b>" + p.fn + "</b>" : "an executable or archive file") + " from <b>" + (p.host || "unknown site") + "</b>.<br>Downloads that bypass the browser are not covered by the browser's safety checks, so SilverFoxBlocker blocked it."
    },
    UI_EXT_KEEP: { zh_CN: "保持拦截", en_US: "Keep blocked" },
    UI_EXT_ALLOW: { zh_CN: "我信任此文件，放行", en_US: "I trust this file — allow it" },
    UI_EXT_FOOT: { zh_CN: "仅当您明确信任该文件来源时才放行；放行后本次下载将重新发起。", en_US: "Only allow this if you explicitly trust the source of the file; the download will be restarted." },
    // ── 系统通知（交给后台创建原生 toast，文案在页面侧生成） ──
    UI_NOTIFY_TITLE: { zh_CN: "⚠️ SilverFoxBlocker：发现高风险站点", en_US: "⚠️ SilverFoxBlocker: high-risk site found" },
    UI_NOTIFY_MSG: {
      zh_CN: (p) => "检测到 " + p.host + " 为高风险站点，疑似钓鱼或流量落地页，已弹出页面警告并禁用下载/跳转链接。",
      en_US: (p) => "Detected that " + p.host + " is a high-risk site, likely a phishing or traffic-landing page. A warning was shown and download / link entries were disabled."
    },
    // ── 情报横幅（intel-banner） ──
    // 这三组原来靠「逐段过 __sfT」拼英文，结果是 `VT rated This URL Rated malicious or risky`
    // 这类半英半拼的中式英文；改成整句模板后语序由各语言自己决定。
    UI_IB_TARGET_URL: { zh_CN: "该网址", en_US: "this URL" },
    UI_IB_TARGET_HOST: { zh_CN: "该域名", en_US: "this domain" },
    UI_IB_MAL: {
      zh_CN: (p) => p.name + "已将" + p.target + "判定为恶意或存在风险",
      en_US: (p) => p.name + " rated " + p.target + " as malicious or risky"
    },
    // 软判定源（如 Google Safe Browsing）必须用「疑似/可能」限定词，不得断言不安全
    UI_IB_SOFT: {
      zh_CN: (p) => p.name + "疑似将" + p.target + "标记为存在风险（仅供参考）",
      en_US: (p) => p.name + " may have flagged " + p.target + " as risky (for reference only)"
    },
    UI_IB_SCORE: {
      zh_CN: (p) => p.base + "，评分 " + p.score + "/" + p.max,
      en_US: (p) => p.base + " (score " + p.score + "/" + p.max + ")"
    },
    UI_IB_KNOW: { zh_CN: "知道了", en_US: "Got it" },
    UI_IB_DETAIL: { zh_CN: "详情", en_US: "Details" },
    UI_IB_COLLAPSE: { zh_CN: "收起", en_US: "Hide" },
    UI_IB_ADVICE: { zh_CN: "请保持谨慎，不要点击来路不明的链接", en_US: "Stay careful and do not click links from unknown sources" },
    UI_IB_GSB_NOTE: {
      zh_CN: "数据由 Google Safe Browsing 提供，Google 不保证该判定的可靠性与准确性，本扩展亦无法保证，请自行判断。",
      en_US: "This verdict comes from Google Safe Browsing. Google does not guarantee its reliability or accuracy, and neither can this extension — use your own judgement."
    },
    // VT 引擎明细：引擎名 + 等级 + 类别，例「Kaspersky 顶级引擎 Phishing」
    UI_VT_TIER_TOP: { zh_CN: "顶级引擎", en_US: "Top engine" },
    UI_VT_TIER_SECOND: { zh_CN: "二级引擎", en_US: "Second-tier engine" },
    UI_VT_TIER_NICHE: { zh_CN: "小众引擎", en_US: "Niche engine" },
    UI_VT_TIER_OTHER: { zh_CN: "未分级引擎", en_US: "Unrated engine" },
    UI_VT_CAT_MALICIOUS: { zh_CN: "恶意", en_US: "Malicious" },
    UI_VT_CAT_SUSPICIOUS: { zh_CN: "可疑", en_US: "Suspicious" },
    UI_VT_CAT_DETECTED: { zh_CN: "检出", en_US: "detected" },
    UI_VT_ENGINE_UNKNOWN: { zh_CN: "未知引擎", en_US: "Unknown engine" },
    // ── 页面内提示条（hint-bar） ──
    UI_HINT_WARN: {
      zh_CN: (p) => "🛡 SilverFoxBlocker 提示：当前站点 <b>" + p.host + "</b> 存在可疑特征（风险分 " + p.score + "），请谨慎点击任何下载链接。",
      en_US: (p) => "🛡 SilverFoxBlocker: this site <b>" + p.host + "</b> shows suspicious traits (risk score " + p.score + "); be careful with any download link."
    },
    UI_HINT_CLOSE: { zh_CN: "知道了", en_US: "Got it" },
    UI_AZ_T1: {
      zh_CN: "为了您的安全，在分析结束前，我们默认不信任该页面。",
      en_US: "For your safety this page is untrusted until the analysis finishes."
    },
    UI_AZ_T2: {
      zh_CN: "分析期间本页的下载一律先被拦截（不依赖「自动拦截下载」开关）。分析通常 1–3 秒完成（最长约 10 秒）；判定安全后横幅自动消失、下载入口恢复，但刚才被拦下的下载不会自动重试，请重新点击一次；判定有风险则继续拦截并弹窗说明原因。",
      en_US: "While the page is being analysed, every download here is blocked first (regardless of the auto-block setting). Analysis usually takes 1–3 seconds (about 10 at most). If the page is clean, the banner disappears and the download entries are restored, but a download that was already blocked is not retried automatically — click it once more. If the page is risky, blocking continues and a dialog explains why."
    }
  };

  // src/ui/kit/icons.js
  var SHIELD_SVG = '<svg class="sf-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z" fill="rgba(255,90,90,.16)" stroke="#ff7a7a" stroke-width="1.4"/><path d="M12 8v5" stroke="#ffd36e" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.4" r="1.25" fill="#ffd36e"/></svg>';

  // src/ui/components/overlay-warning/render.js
  var R = (code, params) => narrate(M(code, params), void 0, UI_TEXT);
  function renderWarningHtml(vm) {
    const v = vm || {};
    const reasons = Array.isArray(v.reasons) ? v.reasons : [];
    const reasonsHtml = reasons.map(
      (r) => '<li><span class="sf-dot"></span><span><b>' + escapeHtml(r && r.label) + "</b><br>" + escapeHtml(r && r.detail || "") + "</span></li>"
    ).join("");
    const subText = R("UI_WARN_SUB", {
      host: escapeHtml(v.host),
      n: reasons.length,
      score: v.score || 0,
      threshold: v.threshold || 0
    });
    return SHIELD_SVG + '<h2 class="sf-title">' + R("UI_WARN_TITLE") + '</h2><p class="sf-sub">' + subText + '</p><ul class="sf-reasons">' + reasonsHtml + '</ul><div class="sf-actions sf-actions-stack"><button class="sf-btn sf-btn-blocklist" id="sf-blocklist" data-sf-act="add-blacklist" type="button">' + R("UI_WARN_ADD_BLACKLIST") + '</button></div><div class="sf-actions"><button class="sf-btn sf-btn-leave" id="sf-leave" data-sf-act="leave" type="button">' + R("UI_WARN_LEAVE") + '</button><button class="sf-btn sf-btn-continue" id="sf-continue" data-sf-act="continue" type="button">' + R("UI_WARN_CONTINUE") + '</button></div><div class="sf-actions sf-actions-correct"><button class="sf-btn sf-btn-correct" id="sf-correct-site" data-sf-act="open-correct" type="button">' + R("UI_WARN_CORRECT") + '</button></div><p class="sf-foot">' + R("UI_WARN_FOOT") + "</p>";
  }
  function renderContinueHtml(vm) {
    const v = vm || {};
    return SHIELD_SVG + '<h2 class="sf-title">' + R("UI_CC_TITLE") + '</h2><p class="sf-sub">' + R("UI_CC_SUB", { host: escapeHtml(v.host) }) + '</p><div class="sf-actions"><button class="sf-btn sf-btn-leave" id="sf-cc-back" data-sf-act="cc-back" type="button">' + R("UI_CC_BACK") + '</button><button class="sf-btn sf-btn-continue" id="sf-cc-go" data-sf-act="cc-go" type="button">' + R("UI_CC_GO") + '</button></div><p class="sf-foot">' + R("UI_CC_FOOT") + "</p>";
  }

  // src/ui/components/banner/render.js
  var R2 = (code, params) => narrate(M(code, params), void 0, UI_TEXT);
  function renderBannerHtml(vm) {
    const n = vm && vm.count || 0;
    return '<div class="sf-btext">' + R2("UI_BANNER_TEXT", { n }) + '</div><div class="sf-bbtns"><button id="sf-release" data-sf-act="release" type="button">' + R2("UI_BANNER_RELEASE") + '</button><button id="sf-bclose" data-sf-act="bclose" type="button">' + R2("UI_BANNER_CLOSE") + "</button></div>";
  }
  function renderReleaseConfirmHtml() {
    return '<div class="sf-btext">' + R2("UI_RELEASE_CONFIRM_TEXT") + '</div><div class="sf-bbtns sf-confirm-row"><button id="sf-release-confirm" data-sf-act="release-confirm" class="sf-btn-danger" type="button">' + R2("UI_RELEASE_CONFIRM_OK") + '</button><button id="sf-release-cancel" data-sf-act="release-cancel" type="button">' + R2("UI_RELEASE_CONFIRM_CANCEL") + "</button></div>";
  }

  // src/ui/components/overlay-download/render.js
  var R3 = (code, params) => narrate(M(code, params), void 0, UI_TEXT);
  function downloadBlockedHtml(vm) {
    const v = vm || {};
    return '<div class="sf-card">' + SHIELD_SVG + '<h2 class="sf-title">' + R3("UI_DL_TITLE") + '</h2><p class="sf-sub">' + R3("UI_DL_SUB", { host: escapeHtml(v.host) }) + '</p><div class="sf-actions"><button class="sf-btn sf-btn-leave" id="sf-dl-keep" data-sf-act="dl-keep" type="button">' + R3("UI_DL_KEEP") + '</button><button class="sf-btn sf-btn-continue" id="sf-dl-allow" data-sf-act="dl-allow" type="button">' + R3("UI_DL_ALLOW") + '</button></div><p class="sf-foot">' + R3("UI_DL_FOOT") + '</p><p class="sf-foot sf-foot-warn">' + R3("UI_DL_FOOT_WARN") + "</p>" + (v.dlMgrNoticeOn ? '<p class="sf-foot">' + R3("UI_DL_FOOT_MGR") + "</p>" : "") + "</div>";
  }
  function extDownloadHtml(vm) {
    const v = vm || {};
    const fn = v.filename ? escapeHtml(String(v.filename).slice(0, 120)) : "";
    return '<div class="sf-card">' + SHIELD_SVG + '<h2 class="sf-title">' + R3("UI_EXT_TITLE") + '</h2><p class="sf-sub">' + R3("UI_EXT_SUB", { host: escapeHtml(String(v.host || "")), fn }) + '</p><div class="sf-actions"><button class="sf-btn sf-btn-leave" id="sf-dl-ext-keep" data-sf-act="dl-ext-keep" type="button">' + R3("UI_EXT_KEEP") + '</button><button class="sf-btn sf-btn-continue" id="sf-dl-ext-allow" data-sf-act="dl-ext-allow" type="button">' + R3("UI_EXT_ALLOW") + '</button></div><p class="sf-foot">' + R3("UI_EXT_FOOT") + "</p></div>";
  }

  // src/ui/components/intel-banner/render.js
  var R4 = (code, params) => narrate(M(code, params), void 0, UI_TEXT);
  var VT_TIER = {
    top: "UI_VT_TIER_TOP",
    second: "UI_VT_TIER_SECOND",
    niche: "UI_VT_TIER_NICHE",
    other: "UI_VT_TIER_OTHER"
  };
  var VT_CAT = { malicious: "UI_VT_CAT_MALICIOUS", suspicious: "UI_VT_CAT_SUSPICIOUS" };
  function targetOf(r) {
    return r && (r.src === "网址" || r.src === "URL") ? R4("UI_IB_TARGET_URL") : R4("UI_IB_TARGET_HOST");
  }
  function engineLine(e) {
    const tier = R4(VT_TIER[e && e.t || ""] || "UI_VT_TIER_OTHER");
    let kind = String(e && e.r || "").trim();
    if (kind) {
      kind = kind.charAt(0).toUpperCase() + kind.slice(1);
    } else {
      kind = R4(VT_CAT[e && e.c || ""] || "UI_VT_CAT_DETECTED");
    }
    const name = e && e.n ? String(e.n) : R4("UI_VT_ENGINE_UNKNOWN");
    return name + " " + tier + " " + kind;
  }
  function detailRows(r) {
    if (Array.isArray(r.engines) && r.engines.length) return r.engines.map(engineLine);
    if (Array.isArray(r.facts) && r.facts.length) return r.facts.filter(Boolean);
    return null;
  }
  function bannerText(r) {
    if (r.verdictText) return String(r.verdictText);
    const target = targetOf(r);
    const base = r.soft ? R4("UI_IB_SOFT", { name: String(r.name || ""), target }) : R4("UI_IB_MAL", { name: String(r.name || ""), target });
    return r.hasScore ? R4("UI_IB_SCORE", { base, score: String(r.score), max: String(r.scoreMax) }) : base;
  }
  function intelBannerHtml(r) {
    const res = r || {};
    const textStr = bannerText(res);
    const advice = R4("UI_IB_ADVICE");
    const rows = detailRows(res);
    let html = '<div class="sf-ib-text">' + escapeHtml(textStr) + "</div>";
    if (res.detail) html += '<div class="sf-ib-sub">' + escapeHtml(res.detail) + "</div>";
    if (rows) html += '<button type="button" class="sf-ib-detail-btn" data-sf-ib-detail="1" aria-expanded="false">' + escapeHtml(R4("UI_IB_DETAIL")) + "</button>";
    html += '<button type="button" class="sf-ib-close" data-sf-ib-close="1">' + escapeHtml(R4("UI_IB_KNOW")) + "</button>";
    if (rows) {
      html += '<div class="sf-ib-detail" data-sf-ib-detail-panel="1" role="region">' + rows.map((line) => '<div class="sf-ib-detail-row">' + escapeHtml(line) + "</div>").join("") + "</div>";
    }
    if (!(res.verdictText && res.verdictText.indexOf(advice) >= 0)) {
      html += '<div class="sf-ib-tip">' + escapeHtml(advice) + "</div>";
    }
    if (res.soft) html += '<div class="sf-ib-note">' + escapeHtml(R4("UI_IB_GSB_NOTE")) + "</div>";
    return html;
  }
  function simpleBannerHtml(textStr) {
    return '<div class="sf-ib-text">' + escapeHtml(textStr) + '</div><button type="button" class="sf-ib-close" data-sf-ib-close="1">' + escapeHtml(R4("UI_IB_KNOW")) + '</button><div class="sf-ib-tip">' + escapeHtml(R4("UI_IB_ADVICE")) + "</div>";
  }
  function detailToggleLabel(open) {
    return open ? R4("UI_IB_COLLAPSE") : R4("UI_IB_DETAIL");
  }

  // src/ui/components/hint-bar/render.js
  var R5 = (code, params) => narrate(M(code, params), void 0, UI_TEXT);
  function warnHintHtml(vm) {
    const v = vm || {};
    return R5("UI_HINT_WARN", { host: escapeHtml(v.host), score: String(v.score || 0) }) + '<button id="sf-hclose" data-sf-act="hclose" type="button">' + R5("UI_HINT_CLOSE") + "</button>";
  }
  function analyzingHintParts() {
    return [
      { cls: "sf-az-t", text: R5("UI_AZ_T1") },
      { cls: "sf-az-d", text: R5("UI_AZ_T2") }
    ];
  }

  // src/entries/ui.js
  var R6 = (code, params) => narrate(M(code, params), void 0, UI_TEXT);
  var API = {
    warningHtml: renderWarningHtml,
    continueHtml: renderContinueHtml,
    bannerHtml: renderBannerHtml,
    releaseConfirmHtml: renderReleaseConfirmHtml,
    downloadBlockedHtml,
    extDownloadHtml,
    intelBannerHtml,
    intelBannerText: bannerText,
    simpleBannerHtml,
    detailToggleLabel,
    warnHintHtml,
    analyzingHintParts,
    // 后台只负责原样创建通知，文案在这里按当前语言生成
    notifyText(host) {
      return {
        title: R6("UI_NOTIFY_TITLE"),
        message: R6("UI_NOTIFY_MSG", { host: String(host || "") })
      };
    }
  };
  return __toCommonJS(ui_exports);
})();
var SF_UI = SFBundleUI.API;
if (typeof self !== 'undefined') self.SF_UI = SF_UI;
if (typeof window !== 'undefined') window.SF_UI = SF_UI;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_UI;
