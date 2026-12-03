/*
 * src/entries/analyzer.js —— analyzer 的唯一入口（兼容壳）
 *
 * 原 rules/analyzer.js 一分为三（lists / engine / 数据注入）之后，这里只做装配：
 *   1) 解析内置名单数据（三种上下文：内容脚本 window / SW self / node require）
 *   2) 注入 lists 与 engine
 *   3) 组装对外 API —— 签名一个没变：window.SF_ANALYZER / self.SF_ANALYZER / module.exports
 *
 * 构建：build/build.mjs 打成 iife 输出回 rules/analyzer.js（过渡期落回原路径，
 * manifest 与 31 个测试一行都不用改；P5 迁到 dist/）。
 *
 * 原文件头部的设计说明，原样保留：
 * analyzer.js — SilverFoxBlocker 评分引擎（多维度加权 + 早期退出 + 阈值分层）
 * 
 * 关键设计（吸收自 VirusDetector 开源实现）：
 *  1) 官方早期退出：域名命中 OFFICIAL_DOMAINS（精确/子域）→ 直接判安全，跳过后续所有规则。
 *     这是根治「真官网被拦下载」的根本手段。
 *  2) ICP 备案核查：中国语境站点（.cn / 含中文）无备案号 → 强可疑（仿冒站基本无备案）。
 *  3) 代码工程化 / AI 生成痕迹：DOM 复杂度低 + 无框架 + 外部资源少 + emoji 密度异常 →
 *     抓「批量复制 / AI 写出来的低质量站」。
 *  4) 域名仿冒检测：品牌词段匹配 / 子串 / 堆叠 / 编辑距离 + 去连字符二次检测。
 *  5) 阈值分层：warn（温和提示，不拦）/ danger（警告浮层 + 禁用下载链接）。
 * 
 * 仅做本地可执行的强特征，不依赖外部网络（RDAP 域名年龄等放到后台异步可选，不影响主判定）。
 * /
 */
import {
  LIST_TEXT,
  listReason,
  WILD_POLICY,
  LIST_WILD_POLICY,
  wildPolicyOf,
  isExceptionHost,
  compileWildEntry,
  wildHelpLines,
  isKnownBad,
  isCloudBad,
  isBuiltinBad,
  isBuiltinException,
  isCloudOfficial,
  matchHostList,
  sanitizeCloudDomains,
  matchCloudWhiteUrl,
  isCloudOfficialUrl,
  matchCloudBadUrl,
  isCloudBadUrl,
  registerCloudOfficial,
  registerCloudBad,
  registerCloudException,
  isCloudException,
  matchCloudExceptionUrl,
  isCloudExceptionUrl,
  resolveListTier,
  getCloudBadWild,
  getCloudWhiteWild,
  isOfficialDomain
} from '../domain/lists/index.js';
import {
  resolveCorrectSite,
  resolveCorrectDomain,
  registerCloudCorrect,
  getCloudCorrectSites,
  isTrustedPlatform,
  isBrandSelfSite,
  detectSpoof,
  extractIcp,
  thresholds,
  FEATURE_STRONG,
  stabilizeVerdict,
  analyze,
  CATEGORIES
} from '../domain/engine/index.js';

import {
  SFDT
} from '../i18n/legacy-sfdt.js';
import { narrate, narrateReason, narrateReasons } from '../i18n/narrate.js';
import { FACTS } from '../i18n/catalog/facts.js';
import { DATA as IOCS } from '../kernel/data-source.js';

/**
 * 对外 analyze：领域层只产事实码（ADR-1），这里在**返回前**按当前语言渲染成句子（ADR-2）。
 * 为什么放在入口而不是引擎里：
 *   · 引擎是纯领域逻辑，Node 单测里不该有语言概念；
 *   · 渲染发生在"交出去的那一刻"，所以缓存里存的是语言无关的消息树，
 *     切语言后同一个缓存条目仍可复用 —— 从根上消灭"缓存把语言固化"这一类 bug。
 * 未命中/缺词条时 narrate 返回 [CODE]，界面上看得见，不会静默变空。
 */
// 本包是判定词条表的主人：渲染时把 FACTS 显式交给 narrate（narrate 自己不 import 任何表，
// 否则下载发现层那个包也会被整份塞进 46 KB 的判定词条）。
const RT = (node) => narrate(node, undefined, FACTS);

function renderResult(r) {
  if (!r || typeof r !== 'object') return r;
  const out = Object.assign({}, r);
  if (Array.isArray(r.reasons)) {
    /* 5.31：叙述结果给**当下**用（弹窗、上报、popup），事实树另存一份 rawReasons。
       切语言时按 rawReasons 重画即可（ADR-2：render(lastResult)），不必重跑分析。
       这也顺带修掉一个隐患：stabilizeVerdict 会往 reasons 里 push 事实码，
       没有树的时候那些条目在界面上会是 [object Object]。 */
    out.rawReasons = r.reasons;
    out.reasons = narrateReasons(r.reasons, undefined, FACTS);
  }
  // spoof.detail 也会被上层直接显示（"访问正确页面"的提示），同样要按语言渲染
  if (r.spoof && typeof r.spoof === 'object' && r.spoof.detail !== undefined) {
    out.spoof = Object.assign({}, r.spoof, { detail: RT(r.spoof.detail) });
  }
  return out;
}

function analyzeRendered(data, options) { return renderResult(analyze(data, options)); }

/**
 * 维度元信息（设置页「检测与拦截」用）：领域层给的是 {id, label: M(..), weight, desc}，
 * 这里把 label 渲染成当前语言。desc 仍是领域层的中文（下一增量与事实码一起处理）。
 * 为什么不在领域层渲染：设置页切语言是整页 reload，但 popup 与浮层不 reload —— 渲染必须晚于语言确定。
 */
function categoriesRendered() {
  return CATEGORIES.map((c) => Object.assign({}, c, { label: RT(c.label), desc: RT(c.desc) }));
}

/** detectSpoof 对外同样返回 detail（内容脚本会显示），需要渲染 */
function detectSpoofRendered(host) {
  const s = detectSpoof(host);
  return (s && typeof s === 'object' && s.detail !== undefined)
    ? Object.assign({}, s, { detail: RT(s.detail) })
    : s;
}

const API = {
    analyze: analyzeRendered,
    LIST_TEXT,
    listReason: (k, w) => narrateReason(listReason(k, w), undefined, FACTS),
    isOfficialDomain,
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
    extractIcp,
    classifyLink: IOCS.classifyLink,
    thresholds,
    stabilizeVerdict,
    // 5.31：切语言重画用 —— 把事实树按当前语言重新叙述；pick 用来在内容脚本里造一条「二选一」的事实码
    narrateReason: (r) => narrateReason(r, undefined, FACTS),
    narrateReasons: (list) => narrateReasons(list, undefined, FACTS),
    pick: (zh, en) => ({ $m: 1, code: '@pick', params: { zh: zh, en: en } }),
    // STRONG 特征清单：内容脚本用它判断「等级升级是否由新的强证据引起」，
    // 从而避免同一页面因异步补强的量变而反复跳变（见 content.js 的稳定性护栏）。
    STRONG_FEATURES: FEATURE_STRONG,
    CATEGORIES: categoriesRendered(),
    SFDT
  };

/**
 * 对外只导出 API 对象，**不在源码里写任何全局**（R-7：src/ 不得挂 window/self）。
 * 全局名 SF_ANALYZER 由构建产物的 footer 暴露（见 build/build.mjs）——
 * 这样"兼容壳"这件事只存在于构建配置里，P5/P6 撤掉时源码一行都不用动。
 */
export { API };
