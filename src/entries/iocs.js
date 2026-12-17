/*
 * src/entries/iocs.js —— 内置特征库的唯一入口（兼容壳）
 *
 * 原来 rules/iocs.js 是「数据 + 派生逻辑 + 装配」混在一个 IIFE 里（3070 行）。
 * 1.2 之后职责一分为三：
 *   1) src/data/**            纯数据（域名目录、品牌词、话术词、代码特征）
 *   2) src/domain/lists/**    派生逻辑（目录扁平化、官网映射规范化、链接分类）
 *   3) 本文件                 只做装配：把上面的结果拼成对外 API
 *
 * 对外契约一字未变：全局 SF_IOCS（内容脚本 / SW）+ module.exports（Node 测试）。
 * 全局挂载在 build/build.mjs 的 footer 里，源码不写 window.*（R-7）。
 */
import {
  WHITELIST_CATALOG
} from '../data/whitelist-catalog.js';
import {
  CORRECT_SITE_CATALOG
} from '../data/correct-site-catalog.js';
import {
  BLACKLIST_CATALOG,
  EXCEPTION_DOMAINS
} from '../data/blacklist-catalog.js';
import {
  TRUSTED_PLATFORMS,
  TRUSTED_DOWNLOAD_HOSTS
} from '../data/trusted-hosts.js';
import {
  KNOWN_BAD_FILENAMES,
  SUSPICIOUS_DOWNLOAD_NAME_PATTERNS,
  EXEC_EXTENSIONS,
  ARCHIVE_EXTENSIONS
} from '../data/download-signatures.js';
import {
  BRAND_KEYWORDS,
  BRAND_GENERIC_WORDS,
  // 2026-12-14：品牌词的限定词规则 + 「单一官网」品牌（见 data/brands.js 注释）
  BRAND_QUALIFIER_RULES,
  BRAND_SOLE_DOMAINS,
  FRIENDLY_LINK_BRANDS
} from '../data/brands.js';
import {
  DOWNLOAD_KEYWORDS,
  SOCIAL_ENGINEERING_STRONG,
  SOCIAL_ENGINEERING_WEAK,
  SOCIAL_ENGINEERING,
  FAKE_OFFICIAL,
  LURE_THEMES,
  FAKE_UPDATE_TERMS
} from '../data/terms.js';
import {
  SUSPICIOUS_TLDS,
  CLOUD_DISK_HOSTS
} from '../data/network.js';
import {
  OBFUSCATION_PATTERNS,
  VM_CODE_PATTERNS,
  VM_PROBE_TERMS,
  VM_PROBE_CONTEXT,
  VM_DETECTION_PATTERNS,
  KNOWN_BAD_SNIPPETS,
  REDIRECT_PATTERNS
} from '../data/code-signatures.js';
import {
  _catalogFlatten,
  DOMAIN_CATALOG_INDEX,
  OFFICIAL_DOMAINS,
  KNOWN_BAD_DOMAINS,
  categoryOfDomain
} from '../domain/lists/builtin-catalog.js';
import {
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
} from '../domain/lists/correct-site.js';
import {
  _lastPathSegment,
  _cloudHostInHref,
  classifyLink
} from '../domain/lists/link-classify.js';

export const API = {
  OFFICIAL_DOMAINS,
  WHITELIST_CATALOG,
  // 2026-11-12：「访问正确的页面」官网映射（品牌词 → 官网域名）
  CORRECT_SITE_CATALOG,
  CORRECT_DOMAIN_MAP,
  CORRECT_BRANDS,
  // 2026-11-22：关联品牌词（品牌词 → 关联品牌词数组），analyzer 合并两级数据源后据此追加站点
  CORRECT_SITE_RELATIONS,
  // 2026-11-18：站点规格归一化（多官网 / 链接级官网）。analyzer 与设置页共用同一套校验，
  //   避免「内置表按一套规则收、云端补录按另一套规则收」导致同一个地址两边表现不一致。
  normalizeCorrectSites,
  BLACKLIST_CATALOG,
  categoryOfDomain,
  TRUSTED_PLATFORMS,
  TRUSTED_DOWNLOAD_HOSTS,
  KNOWN_BAD_DOMAINS,
  // 2026-11-23：内置「黑名单例外」（可推翻内置黑名单，不能推翻云端黑名单）
  EXCEPTION_DOMAINS,
  KNOWN_BAD_FILENAMES,
  SUSPICIOUS_DOWNLOAD_NAME_PATTERNS,
  BRAND_KEYWORDS,
  BRAND_GENERIC_WORDS,
  BRAND_QUALIFIER_RULES,
  BRAND_SOLE_DOMAINS,
  FRIENDLY_LINK_BRANDS,
  DOWNLOAD_KEYWORDS,
  SOCIAL_ENGINEERING,
  SOCIAL_ENGINEERING_STRONG,
  SOCIAL_ENGINEERING_WEAK,
  FAKE_OFFICIAL,
  SUSPICIOUS_TLDS,
  CLOUD_DISK_HOSTS,
  EXEC_EXTENSIONS,
  ARCHIVE_EXTENSIONS,
  OBFUSCATION_PATTERNS,
  VM_DETECTION_PATTERNS,
  VM_CODE_PATTERNS,
  VM_PROBE_TERMS,
  VM_PROBE_CONTEXT,
  KNOWN_BAD_SNIPPETS,
  REDIRECT_PATTERNS,
  LURE_THEMES,
  FAKE_UPDATE_TERMS,
  classifyLink
};
