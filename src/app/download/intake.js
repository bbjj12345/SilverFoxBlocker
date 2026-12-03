/*
 * src/app/download/intake.js —— 拦截决策的「事实采集」与输入表（5.14）
 *
 * 背景：`downloads.onCreated` 里有一段 20 多行的对象字面量，把 21 个事实拼成 mf
 *   交给 GUARD.judgeMainDownload；拿到 state 后又拼 14 个事实交给 judgeSourceStage。
 *   那段代码没有名字、没有类型，只有一行行「字段: 某个查询调用」——加一个判定条件时，
 *   最容易漏的就是「这个字段从哪来、要不要先算」。
 *
 * 所以这里做两件事，而且**故意放在同一个文件**：
 *   1) MAIN_FACTS / SOURCE_FACTS —— 一份人能读的输入表（字段 → 来源）；
 *   2) collectMain / collectSource —— 实际的采集实现。
 *   两者同源，才不会出现「表上写了、代码没填」和「代码填了、表上没写」。
 *   守护测试（tools/test-download-intake.js）会核对「表键集合 === 采集产物键集合」，
 *   并给 GUARD 传一个记账用的 Proxy，确认领域层读到的每个字段都在表内。
 *
 * 为什么分两段（mf / sf）：见 src/domain/download/main-guard.js 的头注释 ——
 *   白名单命中就不该去读 storage.session，提前读会改变时序。所以 mf 只用内存事实，
 *   sf 才需要 state 派生的事实。这个分界不是性能优化，是语义。
 *
 * 端口注入（本文件零 import、零宿主 API），所有查询都由编排层实现。
 */

/**
 * 第一段事实：只用**内存里已有**的东西，判完能直接出结论或说「要 state」。
 * 键名与 GUARD.judgeMainDownload 读取的字段一一对应，改这里必须同步改 main-guard.js。
 */
export const MAIN_FACTS = {
  enabledGlobal: '设置 · 总开关（storage.sync）。关掉则整条判定立刻 SKIP',
  autoBlockDownloads: '设置 · 「拦截危险下载」。关掉同样 SKIP（分析闸门不受它影响）',
  dangerMalicious: 'Chrome Safe Browsing 的 item.danger（content / url / host 三类任一）',
  host: '下载 URL 的主机名（hostOf）',
  srcHost: '发起下载的页面主机（referer → initiator → 标签页 URL，见 downloadSourceHost）',
  tabId: 'item.tabId。网页 JS 匿名触发 / window.open 时常为 -1',
  tierMain: '下载域在「例外优先矩阵」里的档位：bad / exc / 空（六层名单合成）',
  tierSrc: '来源域在同一矩阵里的档位；没有来源时为空串',
  knownBadFilename: '文件名或 URL 命中已知木马化投递物（IOC）',
  trustedDownloadHost: '下载域是可信下载源（官方 / 内置可信 / 用户白名单）',
  cloudWhiteUrl: '下载 URL 或来源 URL 命中云端路径白名单',
  dlBlacklisted: '自动学习的下载黑名单命中下载域',
  extOther: '由其它扩展发起（byExtensionId 存在且不是本扩展）',
  customWhiteHost: '下载域命中用户白名单（customWhite 通配语义）',
  srcOfficialOrWhite: '来源域是官方域名，或在用户白名单里',
  blProtected: '下载域受保护：可信源 / 官方 / 用户白名单，不允许写进学习黑名单',
  highRisk: '高危后缀（exe / msi / scr …，见 isHighRiskFile）。两段共用，不重算'
};

/**
 * 第二段事实：需要 storage.session 里的「危险页 / 放行记忆」才能算。
 * 注意 customWhiteHost / cloudWhiteUrl / srcOfficialOrWhite / highRisk 是**复用** mf 的值，
 *   不重新查 —— 重查会和第一段的口径漂移（例如名单在两次查询之间被改）。
 */
export const SOURCE_FACTS = {
  host: '下载域（原样复用 mf.host）',
  srcHost: '来源域（原样复用 mf.srcHost）',
  tabId: 'item.tabId（原样）',
  highRisk: '高危后缀（原样复用 mf.highRisk）',
  dangerSrcHost: '「发起下载的页面」被判危险时的那个主机（sourceHostOf，含标签页与跳转链两种来源）',
  dangerSrcTabIds: '与 dangerSrcHost 对应的标签页 id 列表（用于取消/提示定位）',
  tainted: '该标签页是否处于跳转链污染态（isTainted）',
  taintedLinkType: '下载 URL 的链接类型（classifyLink）；只对污染态有意义，但纯函数，直接算',
  customWhiteHost: '复用 mf.customWhiteHost',
  cloudWhiteUrl: '复用 mf.cloudWhiteUrl',
  srcOfficialOrWhite: '复用 mf.srcOfficialOrWhite',
  srcSpoof: '来源域是不是仿冒（先排除官方域名，否则 qq.com / www.moonshot.cn 会被误判）',
  sinceNavMs: '距该标签页本次导航提交过了多久（0 表示拿不到导航时间）',
  autoWindowMs: '「抢跑自动下载」的时间窗（AUTO_WINDOW_MS）'
};

/** 表 → 键数组（守护测试与自检用） */
export function factKeys(table) {
  return Object.keys(table || {});
}

/**
 * @param {object} p 端口
 *   isMaliciousDanger(danger)
 *   downloadSourceHost(item) / downloadSourceUrl(item)
 *   dlListTier(host, url, settings) / isKnownBadFilename(ref)
 *   isTrustedDownloadHost(host, settings) / isCloudWhiteUrl(url)
 *   dlBlacklistHas(host) / hostMatch(host, list, kind) / isOfficialDomain(host)
 *   dlBlProtected(host, settings) / isHighRiskFile(url, item)
 *   sourceHostOf(item, state) / isTainted(state, tabId) / classifyLink(url) / detectSpoof(host)
 *   navTimeOf(tabId) / now() / autoWindowMs
 */
export function createIntake(p) {
  /**
   * 第一段：内存事实。字段顺序与原实现逐字一致（便于差分逐项比对，也便于人对照表读）。
   *
   * host 由调用方传入而不是在这里解析：旧实现是「早退链走完 → 先算 host → 再等四份
   * 异步状态 → 采 mf」。解析放在这里会把它挪到 ready 之后，虽然结果一样，
   * 但调用时序变了；而这条链上「什么时候读」本身就是语义。
   *
   * @param {object} item
   * @param {object} settings
   * @param {string} host 已经算好的下载域（hostOf(item.url)）
   * @returns {object} MAIN_FACTS 的实例
   */
  function collectMain(item, settings, host) {
    const srcHost = p.downloadSourceHost(item);
    // 与旧实现一致：来源 URL 在这里算**一次**，下面 tierSrc 与 cloudWhiteUrl 共用。
    //   多算一次不会出错，但会让「一次下载查了几次来源」变得不可问 —— 差分也就比不出来了。
    const srcUrl = p.downloadSourceUrl(item);
    return {
      enabledGlobal: !!settings.enabledGlobal,
      autoBlockDownloads: !!settings.autoBlockDownloads,
      // 免费加成：Chrome 自带 Safe Browsing 已将该下载标记为恶意
      //   （content=文件已知恶意 / url=网址已知恶意 / host=来源主机已知分发恶意二进制）
      //   此判定常在 onCreated 时仍为 safe，云查完成后经 onChanged 返回，见 onChanged 兜底。
      dangerMalicious: p.isMaliciousDanger(item.danger),
      host: host,
      srcHost: srcHost,
      tabId: item.tabId,
      // 「例外优先矩阵」逐主机判定（云端例外 > 云端黑名单 > 内置例外 > 内置黑名单 >
      //   用户例外 > 用户黑名单）；例外只豁免它自己那一侧，另一侧仍独立判定。
      tierMain: p.dlListTier(host, item.url, settings),
      tierSrc: srcHost ? p.dlListTier(srcHost, srcUrl, settings) : '',
      knownBadFilename: p.isKnownBadFilename(item.filename) || p.isKnownBadFilename(item.url),
      trustedDownloadHost: p.isTrustedDownloadHost(host, settings),
      cloudWhiteUrl: p.isCloudWhiteUrl(item.url) || (!!srcHost && p.isCloudWhiteUrl(srcUrl)),
      dlBlacklisted: p.dlBlacklistHas(host),
      extOther: !!item.byExtensionId,
      customWhiteHost: p.hostMatch(host, settings.allowlist, 'customWhite'),
      srcOfficialOrWhite: !!srcHost
        && (p.isOfficialDomain(srcHost) || p.hostMatch(srcHost, settings.allowlist, 'customWhite')),
      blProtected: p.dlBlProtected(host, settings),
      highRisk: p.isHighRiskFile(item.url, item)
    };
  }

  /**
   * 第二段：需要 state 的事实。mf 传进来复用，不重算。
   * @returns {object} SOURCE_FACTS 的实例
   */
  function collectSource(item, state, mf) {
    const src = p.sourceHostOf(item, state);
    const t0 = (item.tabId && item.tabId >= 0) ? p.navTimeOf(item.tabId) : 0;
    const srcHost = mf.srcHost;
    return {
      host: mf.host,
      srcHost: srcHost,
      tabId: item.tabId,
      highRisk: mf.highRisk,
      dangerSrcHost: src.host,
      dangerSrcTabIds: src.tabIds,
      tainted: p.isTainted(state, item.tabId),
      // 跳转链兜底只在污染态才用得到，但 classifyLink 无副作用，直接算
      taintedLinkType: p.classifyLink(item.url),
      customWhiteHost: mf.customWhiteHost,
      cloudWhiteUrl: mf.cloudWhiteUrl,
      srcOfficialOrWhite: mf.srcOfficialOrWhite,
      // 先排除官方域名，否则 qq.com / www.moonshot.cn 等含品牌词的官网会被误判仿冒而误拦下载
      srcSpoof: !!srcHost && !p.isOfficialDomain(srcHost) && p.detectSpoof(srcHost),
      sinceNavMs: t0 ? (p.now() - t0) : 0,
      autoWindowMs: p.autoWindowMs
    };
  }

  return { collectMain: collectMain, collectSource: collectSource };
}
