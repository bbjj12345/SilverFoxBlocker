/**
 * 主拦截链判定（原 background.js 里 onCreated 内联的那一大段）
 *
 * 两段式，因为中间夹了一次异步读（storage.session 里的 dangerTabs / releasedHosts）：
 *   - judgeMainDownload：只用「已在内存里的事实」，判完能直接出结论，或返回 DEFER 说「要 state」。
 *   - judgeSourceStage：拿到 state 派生的事实（来源页是否判危 / 是否跳转链污染）后再判。
 *
 * 为什么要拆成「两级事实」而不是一次性算完：原来的短路是有语义的 ——
 *   白名单命中就 return，根本不去读 state。提前读会多一次 storage 往返，也改变时序。
 *
 * 本文件只产出判决，不动手：取消下载、标记污染链、留未归因记录都是编排层的动作。
 * 判决里的 taint 字段是「执行顺序」的一部分（先标记污染链，再取消），编排层必须照此顺序。
 */

/** 判决类型 */
export const MAIN_ACTION = {
  /** 放行，什么都不做 */
  SKIP: 'skip',
  /** 取消下载 */
  BLOCK: 'block',
  /** 取消下载 + 弹「询问放行」窗（对其它扩展的分发做兜底） */
  BLOCK_ASK: 'blockAsk',
  /** 需要 state 才能判，交给 judgeSourceStage */
  DEFER: 'defer'
};

function tabIdsOf(tabId) {
  return (tabId != null && tabId >= 0) ? [tabId] : [];
}

/**
 * 第一段：只看内存事实。
 * @param {object} f
 *   enabledGlobal / autoBlockDownloads  两个总开关
 *   dangerMalicious                     Chrome Safe Browsing 已判恶意
 *   host                                载荷主机名
 *   srcHost                             来源页主机名
 *   tabId
 *   tierMain / tierSrc                  「例外优先矩阵」的判定结果 'bad' | 'exc' | ''
 *   knownBadFilename                    文件名 IOC 命中
 *   trustedDownloadHost                 可信下载源（用户白名单 / 官方域名）
 *   cloudWhiteUrl                       下载地址或来源页命中路径白名单
 *   dlBlacklisted                       自动学习的下载黑名单命中
 *   extOther                            由其它扩展发起（byExtensionId 且非本扩展）
 *   customWhiteHost                     载荷主机在用户白名单里
 *   srcOfficialOrWhite                  来源页是官方域名或用户白名单
 *   blProtected                         载荷主机受保护（可信下载源 / 官方 / 用户白名单）
 *   highRisk
 * @returns {{action:string, reason:string, host:string, tabIds:number[], ask:boolean}}
 */
export function judgeMainDownload(f) {
  const host = f.host || '';
  const srcHost = f.srcHost || '';
  const none = { host: '', tabIds: [], ask: false };

  if (!f.enabledGlobal || !f.autoBlockDownloads) {
    return { action: MAIN_ACTION.SKIP, reason: 'guard-off', ...none };
  }

  // Chrome 自带 Safe Browsing 已将该下载标记为恶意（免费加成）
  if (f.dangerMalicious) {
    return { action: MAIN_ACTION.BLOCK, reason: 'safebrowsing', host: host, tabIds: tabIdsOf(f.tabId), ask: false };
  }

  // 名单判定顺序：任意黑名单 > 任意白名单；例外只豁免它自己那一侧
  if (f.tierMain === 'bad' || f.tierSrc === 'bad') {
    return {
      action: MAIN_ACTION.BLOCK, reason: 'list', ask: false, tabIds: tabIdsOf(f.tabId),
      host: (f.tierMain === 'bad') ? host : srcHost
    };
  }

  // 已知木马化投递物文件名：命中即强拦，且排在白名单之前
  if (f.knownBadFilename) {
    return { action: MAIN_ACTION.BLOCK, reason: 'filename', host: host || srcHost, tabIds: tabIdsOf(f.tabId), ask: false };
  }

  // 白名单放行：只有黑名单全不命中后才看
  if (f.trustedDownloadHost) return { action: MAIN_ACTION.SKIP, reason: 'trusted', ...none };
  if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: 'white-url', ...none };

  // 下载黑名单跨站复用：该载荷域名此前已因投递木马被拦过
  if (f.dlBlacklisted) {
    return { action: MAIN_ACTION.BLOCK, reason: 'learned', host: host, tabIds: tabIdsOf(f.tabId), ask: false };
  }

  // 下载器 / 接管类扩展发起的下载：白名单照常放行，其余高危文件一律拦并弹询问窗
  if (f.extOther) {
    if (f.customWhiteHost) return { action: MAIN_ACTION.SKIP, reason: 'ext-white', ...none };
    if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: 'ext-white-url', ...none };
    if (f.srcOfficialOrWhite) return { action: MAIN_ACTION.SKIP, reason: 'ext-src-trusted', ...none };
    if (f.blProtected) return { action: MAIN_ACTION.SKIP, reason: 'ext-protected', ...none };
    if (f.highRisk) {
      return { action: MAIN_ACTION.BLOCK_ASK, reason: 'ext-highrisk', host: host || srcHost, tabIds: tabIdsOf(f.tabId), ask: true };
    }
    // 非高危文件（视频/图片等）：交给下载器接管，不打扰
    return { action: MAIN_ACTION.SKIP, reason: 'ext-benign', ...none };
  }

  return { action: MAIN_ACTION.DEFER, reason: 'need-state', ...none };
}

/**
 * 第二段：需要 dangerTabs / releasedHosts。
 * @param {object} f
 *   host / srcHost / tabId / highRisk
 *   dangerSrcHost / dangerSrcTabIds    sourceHostOf() 的结果
 *   tainted                            该标签页处于「跳转链污染」
 *   taintedLinkType                    classifyLink(item.url) 的结果
 *   customWhiteHost / cloudWhiteUrl / srcOfficialOrWhite
 *   srcSpoof                           来源页像品牌仿冒（已排除官方域名）
 *   sinceNavMs                         距该标签最近一次顶级导航的毫秒数（0 = 无记录）
 *   autoWindowMs                       抢跑窗口
 * @returns {{action:string, reason:string, host:string, tabIds:number[], taint:boolean}}
 */
export function judgeSourceStage(f) {
  const host = f.host || '';
  const srcHost = f.srcHost || '';
  const tabIds = [f.tabId];

  // ① 发起页面被判危险且未放行
  if (f.dangerSrcHost) {
    return { action: MAIN_ACTION.BLOCK, reason: 'source-danger', host: f.dangerSrcHost, tabIds: f.dangerSrcTabIds || [], taint: false };
  }

  // ② 跳转链兜底：本标签页曾由危险站跳转而来，且本次下载是可执行/网盘类
  if (f.tainted) {
    const t = f.taintedLinkType;
    if (t === 'exec' || t === 'cloud' || t === 'archive' || t === 'download') {
      return { action: MAIN_ACTION.BLOCK, reason: 'tainted', host: host, tabIds: tabIds, taint: false };
    }
  }

  // ③ 自动下载兜底：判定→标记危险之前就已触发（点进网站就下载 / Content-Disposition 强推）
  if (f.customWhiteHost) return { action: MAIN_ACTION.SKIP, reason: 'custom-white', host: '', tabIds: [], taint: false };
  if (f.cloudWhiteUrl) return { action: MAIN_ACTION.SKIP, reason: 'white-url', host: '', tabIds: [], taint: false };
  if (f.srcOfficialOrWhite) return { action: MAIN_ACTION.SKIP, reason: 'src-trusted', host: '', tabIds: [], taint: false };

  if (f.highRisk) {
    // 1) 来源域名自身像品牌仿冒（非官方）→ 直接拦，不依赖内容脚本判定
    if (f.srcSpoof) {
      return { action: MAIN_ACTION.BLOCK, reason: 'spoof', host: srcHost, tabIds: tabIds, taint: true };
    }
    // 2) 页面刚载入（≤ 窗口期）就自动下高危文件 → 视为「自动下载」
    if (f.sinceNavMs && f.sinceNavMs <= f.autoWindowMs) {
      return { action: MAIN_ACTION.BLOCK, reason: 'auto-window', host: srcHost || host, tabIds: tabIds, taint: true };
    }
  }

  // 没有任何分支接住 → 留一条本地记录（只对高危后缀生效）
  return { action: MAIN_ACTION.SKIP, reason: 'unattributed', host: '', tabIds: [], taint: false };
}
