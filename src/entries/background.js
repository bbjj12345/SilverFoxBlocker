/*
 * src/entries/background.js —— 后台装配入口（第 5 步的构建通道）
 *
 * 为什么需要这一层：
 *   background.js 仍要 importScripts() 加载 rules/iocs.js / analyzer.js / liststore.js /
 *   platform.js / crypto-helper.js / background-i18n.js —— 这些是**运行期全局数据源**，
 *   不能打进 bundle（190 KB 特征库会变成第二份互不相干的内存副本）。
 *   所以本入口被打包成 bg/background-main.js，作为 importScripts 列表的**最后一项**加载；
 *   此时前面所有全局都已就绪，模块顶层不读任何 self.*，顺序风险为零。
 *
 * 职责边界：这里只做「把三块能力暴露成一张 API 表」，不注册事件、不读设置、不碰宿主。
 *   注册与接线全在 background.js（编排者）里 —— 谁被谁调用，只有一个答案。
 */
import {
  createDownloadPolicy, createAnalysisGate, originOfUrl, fileOfUrl,
  // 2026-12-15：低危静态资源判定（图片/音视频/字体），只服务「非高危不参与无手势判定」这一个出口
  isLowRiskAsset,
  judgeAutoDownload, judgeMainDownload, judgeSourceStage, AUTO_ACTION, MAIN_ACTION,
  STRONG_MATCH_MS, STRONG_RECENT_MS, STRONG_MAX,
  GESTURE_FRESH_MS, GESTURE_ANALYSIS_MS,
  AUTH_GESTURE_TTL_MS, NAV_INTENT_MS, GRACE_MS, GRACE_MAX,
  GESTURE_KEEP_MS, GRANT_KEEP_MS, PENDING_KEEP_MS, AUTH_PASS_TTL_MS,
  SITE_FIRST_MAX, SITE_FIRST_TTL
} from '../domain/download/index.js';
/* 5.4：标签页域。授权生命周期 + 状态清理两个工厂，彼此零 import。 */
import * as TABS from '../app/tabs/index.js';
import {
  INBOUND, OUTBOUND, ALL, BY_TYPE, INBOUND_TYPES, OUTBOUND_TYPES,
  HANDLERS as HANDLER_GROUPS, BY_HANDLER,
  createMessageRouter, createDebouncedBroadcast
} from '../app/background/index.js';
/* 5.3：自动更新域。领域纯逻辑 + app 编排工厂都从各自 index.js 取（R-11）。
   本入口只做「暴露成 API 表」，装配与事件注册仍由 background.js 完成。 */
// 旧：import { normTag, cmpVersion, extractDomains, sameList, normalizeCorrectSites } from '../domain/autoupdate/index.js';
import {
  normTag, cmpVersion, extractDomains, sameList, normalizeCorrectSites,
  cloudDateOf, cloudVersionOf, cloudVersionOlder, cloudStoredVersion
} from '../domain/autoupdate/index.js';
import * as AUTO from '../app/autoupdate/index.js';
/* 5.4：闹钟域（registry / schedule）与通知域（desktop / actions / router），
   同层兄弟彼此零 import，装配全在 background.js。 */
import * as ALARMS from '../app/alarms/index.js';
import * as NOTIFY from '../app/notify/index.js';
/* 5.5：情报源域（四个本地名单，彼此零 import）+ 布隆位图用的 IndexedDB 端口 */
import * as INTEL from '../app/intel/index.js';
/* 5.7：拦截「动作」（取消 / 暂停 / 擦除 / 提示 / 记账 / 统计）。七个工厂彼此零 import，
   全部靠注入端口组合；判定在 domain 层，两批模块互不认识。 */
import * as DLACT from '../app/download/index.js';
/* 5.8：自动学习的下载黑名单。纯计算（抠 URL / 解 token / 记账键 / 淘汰）在 domain，
   编排（日志 / 存储 / 跟随 / 入库 / 嗅探）在 app，五个工厂彼此零 import。 */
import * as DLBL from '../app/dl-learn/index.js';
import {
  urlsInText, urlsFromB64, b64Urls,
  looksRedirectEndpoint, decodeRedirectTarget, redirectLearnCandidate,
  isSharedStorageHost, keyFor,
  DL_BL_TTL, DL_BL_MAX, pruneBlacklist
} from '../domain/dl-learn/index.js';
import { createIdbStore } from '../platform/idb.js';
/* 5.9：ICP 备案核验域。协议适配 / 缓存新鲜度 / 令牌桶判定在 domain，
   缓存容器 / 限流状态 / 对冲编排在 app，四个工厂彼此零 import。 */
import * as ICP from '../app/icp/index.js';
import {
  ICP_PROVIDERS, ICP_TTL_OK, ICP_TTL_FAIL, ICP_CACHE_MAX,
  isFresh, evictionKey, admit
} from '../domain/icp/index.js';
/* 5.9：统计域。去重 / 计数 / 可疑列表维护是纯函数，读写出口在 app。 */
import * as STATS from '../app/stats/index.js';
import { applyDetected, bumpBlocks } from '../domain/stats/index.js';
/* 5.10：会话状态域（dangerTabs / releasedHosts）。判定与状态转移在 domain，
   storage.session 读写 + 「完全放行」同步镜像在 app。 */
/* 5.13：返回来源页域（对照表 + 关自己并激活来源页）。规则在 domain/tabreturn。 */
import * as TABRETURN from '../app/tabreturn/index.js';
/* 5.13：主机名归一（hostOf / stripWww / registrableDomain）。纯函数，无 app 层。
   domain/download 的 hostOf 已改为 re-export 这里，所以 entries 只从这里取一次。 */
import { hostOf, stripWww, registrableDomain } from '../domain/net/index.js';
import * as TABSTATE from '../app/tabstate/index.js';
import {
  normalizeState, isTainted,
  setDanger, markTainted, release, clearChain, dropTab, chainTo, dropIfHostChanged,
  sourceHostOf
} from '../domain/tabstate/index.js';
/* 5.10：域名年龄（RDAP）。解析在 domain，缓存与查询编排在 app。 */
import * as RDAP from '../app/rdap/index.js';
import { daysFromRdap } from '../domain/rdap/index.js';
/* 5.11：设置域。默认值是数据（src/data/settings-defaults.js），合并规则与失效判据在 domain，
   storage.sync 读取 + 进程内缓存在 app。 */
import * as SETTINGS from '../app/settings/index.js';
import { DEFAULTS } from '../data/settings-defaults.js';
import { mergeSettings, applyLists, LOCAL_SETTING_KEYS, shouldInvalidate } from '../domain/settings/index.js';
/* 5.12：消息处理组（按 BY_HANDLER 分组逐段搬出 if/else 长链），各组彼此零 import。 */
import * as HANDLERS from '../app/handlers/index.js';
/* 5.17：后台语言层（通知文案 / 情报横幅结论句）。原先是一个经典脚本
   background-i18n.js（self.SFBG 全局挂载，只有 storage.sync.uiLang 这一份状态），
   现在并进 bundle：端口（storage.sync / onChanged）由装配层注入，模块零 import。 */
import { createBgI18n } from '../app/bg-i18n/index.js';
/* 5.18：威胁情报 provider 域（VirusTotal / URLhaus / NetAPI / Google Safe Browsing）。
   判定（引擎分档 / 时间串 / VT 的 URL id）在 domain，请求编排与双语文案在 app；
   四个源彼此零 import，删掉任意一个其余三个与公共字段表都不改。 */
import * as INTEL_THREAT from '../app/intel-threat/index.js';
/* 5.20：急救工具（360 / 火绒）直链抓取。解析在 domain/rescue（纯），
   抓页面与下载在 app/rescue（端口注入 fetch / downloads）。 */
import * as RESCUE from '../app/rescue/index.js';
/* 5.20：解析器跟随（开隐身标签观察跳转，找出隐藏的载荷域）。
   判定在 domain/resolver，编排在 app/resolver；四个观察器由 install() 同步注册。 */
import * as RESOLVER from '../app/resolver/index.js';
import { looksLikePayload, isSameSite } from '../domain/resolver/index.js';
import { parseHrkillVersion, parse360Name, decode360Budata, parseMsertUrl } from '../domain/rescue/index.js';
import { classifyEngines, fmtIntelDate, urlIdOf, vtNormEngine } from '../domain/intel-threat/index.js';

export const API = {
  /* 4.2：下载判定的三个纯策略模型 + 补齐的闸门状态机 */
  createDownloadPolicy: createDownloadPolicy,
  createAnalysisGate: createAnalysisGate,
  url: { hostOf: hostOf, originOfUrl: originOfUrl, fileOfUrl: fileOfUrl, isLowRiskAsset: isLowRiskAsset },
  limits: {
    STRONG_MATCH_MS: STRONG_MATCH_MS, STRONG_RECENT_MS: STRONG_RECENT_MS, STRONG_MAX: STRONG_MAX,
    GESTURE_FRESH_MS: GESTURE_FRESH_MS, GESTURE_ANALYSIS_MS: GESTURE_ANALYSIS_MS,
    AUTH_GESTURE_TTL_MS: AUTH_GESTURE_TTL_MS, NAV_INTENT_MS: NAV_INTENT_MS,
    GRACE_MS: GRACE_MS, GRACE_MAX: GRACE_MAX,
    GESTURE_KEEP_MS: GESTURE_KEEP_MS, GRANT_KEEP_MS: GRANT_KEEP_MS,
    PENDING_KEEP_MS: PENDING_KEEP_MS, AUTH_PASS_TTL_MS: AUTH_PASS_TTL_MS,
    SITE_FIRST_MAX: SITE_FIRST_MAX, SITE_FIRST_TTL: SITE_FIRST_TTL
  },
  /* 5.6：拦截「决策」（纯判决）。动作仍在 background.js —— 这里只给判定，不动手。 */
  GUARD: {
    judgeAutoDownload: judgeAutoDownload,
    judgeMainDownload: judgeMainDownload,
    judgeSourceStage: judgeSourceStage,
    AUTO_ACTION: AUTO_ACTION,
    MAIN_ACTION: MAIN_ACTION
  },
  /* 5.4：标签页域（授权生命周期 / 状态清理） */
  TABS: TABS,
  /* 5.1 / 5.2：消息 Schema 与单一路由器 */
  MSG: {
    INBOUND: INBOUND, OUTBOUND: OUTBOUND, ALL: ALL, BY_TYPE: BY_TYPE,
    INBOUND_TYPES: INBOUND_TYPES, OUTBOUND_TYPES: OUTBOUND_TYPES,
    HANDLERS: HANDLER_GROUPS, BY_HANDLER: BY_HANDLER
  },
  createMessageRouter: createMessageRouter,
  /* 5.12：消息处理组工厂（一组一个文件，彼此零 import） */
  HANDLERS: HANDLERS,
  /* 5.17：后台语言层工厂（storage.sync.uiLang → 通知 / 横幅文案） */
  createBgI18n: createBgI18n,
  /* 5.18：威胁情报 provider 域（四源装配 + 纯判定） */
  INTEL_THREAT: INTEL_THREAT,
  INTEL_THREAT_PURE: {
    classifyEngines: classifyEngines, fmtIntelDate: fmtIntelDate,
    urlIdOf: urlIdOf, vtNormEngine: vtNormEngine
  },
  /* 5.20：急救工具直链（360 页面解析 + 火绒二分） */
  RESCUE: RESCUE,
  RESCUE_PURE: {
    parseHrkillVersion: parseHrkillVersion,
    parse360Name: parse360Name,
    decode360Budata: decode360Budata,
    parseMsertUrl: parseMsertUrl
  },
  /* 5.20：解析器跟随（纯判定 + 编排工厂） */
  RESOLVER: RESOLVER,
  RESOLVER_PURE: { looksLikePayload: looksLikePayload, isSameSite: isSameSite },
  createDebouncedBroadcast: createDebouncedBroadcast,
  /* 5.3：自动更新域（版本比较 / 名单识别是纯逻辑；其余是 app 编排工厂） */
  AUTO_VERSION: { normTag: normTag, cmpVersion: cmpVersion },
  // 旧：AUTO_CLOUD_PURE: { extractDomains: extractDomains, sameList: sameList, normalizeCorrectSites: normalizeCorrectSites },
  AUTO_CLOUD_PURE: {
    extractDomains: extractDomains, sameList: sameList, normalizeCorrectSites: normalizeCorrectSites,
    cloudDateOf: cloudDateOf, cloudVersionOf: cloudVersionOf,
    cloudVersionOlder: cloudVersionOlder, cloudStoredVersion: cloudStoredVersion
  },
  AUTO: AUTO,
  /* 5.4：闹钟域 + 通知域 */
  ALARMS: ALARMS,
  NOTIFY: NOTIFY,
  /* 5.5：情报源域 + 布隆位图的 IndexedDB 端口 */
  INTEL: INTEL,
  /* 5.7：拦截动作（只动手，不判该不该拦） */
  DLACT: DLACT,
  /* 5.8：自动学习的下载黑名单（纯计算在 domain，编排在 app） */
  DLBL: DLBL,
  DLBL_PURE: {
    urlsInText: urlsInText, urlsFromB64: urlsFromB64, b64Urls: b64Urls,
    looksRedirectEndpoint: looksRedirectEndpoint,
    decodeRedirectTarget: decodeRedirectTarget,
    redirectLearnCandidate: redirectLearnCandidate,
    isSharedStorageHost: isSharedStorageHost,
    keyFor: keyFor,
    DL_BL_TTL: DL_BL_TTL, DL_BL_MAX: DL_BL_MAX,
    pruneBlacklist: pruneBlacklist
  },
  /* 5.9：ICP 备案核验（协议表 + 缓存/限流判定 + 对冲编排） */
  ICP: ICP,
  ICP_PURE: {
    ICP_PROVIDERS: ICP_PROVIDERS,
    ICP_TTL_OK: ICP_TTL_OK, ICP_TTL_FAIL: ICP_TTL_FAIL, ICP_CACHE_MAX: ICP_CACHE_MAX,
    isFresh: isFresh, evictionKey: evictionKey,
    admit: admit
  },
  /* 5.9：统计域（纯计算 + 唯一读写出口） */
  STATS: STATS,
  STATS_PURE: {
    applyDetected: applyDetected, bumpBlocks: bumpBlocks
  },
  /* 5.10：会话状态域（纯判定 / 状态转移 + storage.session 读写出口） */
  TABSTATE: TABSTATE,
  TABSTATE_PURE: {
    normalizeState: normalizeState, isTainted: isTainted,
    setDanger: setDanger, markTainted: markTainted, release: release,
    clearChain: clearChain, dropTab: dropTab,
    chainTo: chainTo, dropIfHostChanged: dropIfHostChanged,
    sourceHostOf: sourceHostOf
  },
  /* 5.13：返回来源页域（唯一对照表出口 + 关闭编排） */
  TABRETURN: TABRETURN,
  /* 5.13：主机名归一（与 download/RDAP/ICP 共用同一份实现） */
  NET_PURE: {
    hostOf: hostOf, stripWww: stripWww, registrableDomain: registrableDomain
  },
  /* 5.10：域名年龄（RDAP 解析 + 缓存 / 查询） */
  RDAP: RDAP,
  RDAP_PURE: { daysFromRdap: daysFromRdap },
  /* 5.11：设置域（默认值 + 合并 / 失效判据 + 唯一读出口） */
  SETTINGS: SETTINGS,
  SETTINGS_PURE: {
    DEFAULTS: DEFAULTS,
    mergeSettings: mergeSettings, applyLists: applyLists,
    LOCAL_SETTING_KEYS: LOCAL_SETTING_KEYS, shouldInvalidate: shouldInvalidate
  },
  createIdbStore: createIdbStore
};
