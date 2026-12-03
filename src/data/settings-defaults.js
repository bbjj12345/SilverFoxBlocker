/*
 * src/data/settings-defaults.js —— 扩展设置的默认值（storage.sync 的一份完整快照）
 *
 * 数据层：只放字面量，不放逻辑。允许中文（注释里全是取值范围与历史取舍）。
 *
 * 为什么整份默认值要放在这一处：
 *   ① 旧实现把它写在 background.js 里，安装时写一次、后台读一次、设置页再读一次，
 *      三处各有一份「缺省应该是什么」的理解，漏改一个键就会出现「设置页显示开、后台按关处理」；
 *   ② 合并规则是**顶层浅合并**（Object.assign）——嵌套对象（enabled / threatIntel /
 *      communityLists / 各名单）整体覆盖，不做深合并。规则在 src/domain/settings/merge.js，
 *      这里只提供「完整的一份默认值」。
 *
 * 新增设置项：只改本文件（并同步设置页控件与 content 侧的默认值）。
 */

const DEFAULTS = {
  enabledGlobal: true, showWarning: true, autoBlockDownloads: true, notify: true,
  // ★ 2026-11-23：增强版「自动下载拦截」——没有用户手势却自己开始的下载，永久拦截（不限分析期）。
  //   默认开启；只在「高危文件类型 + 无近期手势 + 非可信/官方/白名单主机」时才拦，避免误伤。
  autoDownloadGuard: true,
  // ★ 2026-11-23：拦截/询问下载时是否附一行「IDM/迅雷 可能已接管」的静态提示（内容脚本读取）。
  dlManagerNotice: true,
  // ★ 2026-11-23：运行时取链探测（解析器跟随）。已判危页面上，用一个不激活的后台标签页
  //   重跑该页自己的同源跳转端点，看载荷最终落在哪个域名。这是唯一会主动开标签页的行为，
  //   因此给一个显式开关（默认开，内容脚本与后台各判一次）。
  resolverFollow: true,
  // 敏感度：设置页已无对应控件（2026-11-11），恒为 'medium'；引擎侧依赖此值给阈值与组合升级分档
  sensitivity: 'medium',
  aiPersona: 'balanced',   // AI 助手性格档：'balanced' 均衡 | 'efficient' 高效 | 'gentle' 温柔 | 'pro' 严谨 | 'humorous' 幽默
  remindMode: 'normal',    // 扩展整体报毒识别/提醒偏好：'normal' 正常（危险告警 + 适度主动提示）| 'quiet' 安静（仅危险告警，不弹软提示/主动建议）
  // ICP 备案权威核验总开关：关闭后完全不向第三方备案接口发起任何请求，
  // 备案判定退回「仅扫描页面文本」的旧行为（判定更保守，但零外部请求）。
  icpApiVerify: true,
  enabled: {
    knownIoc: true, vmDetection: true, domainImpersonation: true, execDownload: true,
    cloudDiskDist: true, obfuscatedJs: true, fakeOfficial: true,
    socialEngineering: true, domainStructure: true, redirectIframe: true
  },
  allowlist: [], customKeywords: [], customBadDomains: [],
  // ★ 2026-11-23：用户自定义「黑名单例外」（可推翻自定义黑名单，不能推翻云端/内置黑名单）
  exceptionDomains: [],
  // 威胁情报 API（可选）：默认关闭；启用后扩展用用户自有 Key 实时查询当前域名在第三方情报库的判定。
  // 框架化设计：providers 下可动态增加更多情报源；VT / GSB 两个需 Key 的源均以密文存储。
  threatIntel: {
    enabled: false,
    providers: {
      // 两个 Key 都只以 AES-GCM 密文落盘（crypto-helper 加解密），明文仅在后台 SW 内短暂存在。
      // 兼容：旧版明文 VT Key 由 handler 直接使用，设置页打开时自动迁移为密文。
      virustotal: { enabled: false, apiKey: '' },
      googlesafebrowsing: { enabled: false, apiKey: '' },
      // 银狐防护云端名单（FoxAPI）：合作者维护的云端官网/信任名单。
      // 与其它情报源不同，它**不渲染横幅**，只作为本地评分的一个补充判据（见 content.js）。
      // Key 同样以 AES-GCM 密文落盘，且仅在后台 SW 内解密使用。
      foxapi: { enabled: false, apiKey: '' }
    }
  },
  // 社区维护的本地黑名单总开关（默认关闭）：关闭时三个名单既不加载、不自动更新，也不参与比对。
  // 开启后各名单再按自己的 enabled 开关决定是否参与。后续新增名单沿用同一结构即可。
  communityLists: { enabled: false },
  // OpenPhish 本地钓鱼黑名单：免费 feed.txt（无需 API Key），默认每天自动更新一次，
  // 名单保存在 chrome.storage.local；访问网站时与本地静态名单（域名集合）比对，命中即渲染横幅。
  openphish: { enabled: false, lastUpdated: 0 },
  // PhishDestroy 本地钓鱼黑名单：与 OpenPhish 并列的第二个静态名单源（约 14 万条裸域名），
  // 同样是「每日自动更新 + 手动更新 → 落盘 storage.local → 启动即载入内存常驻」。
  phishdestroy: { enabled: false, lastUpdated: 0 },
  // HaGeZi's Threat Intelligence Feeds（TIF）：AdBlock 语法，量级最大，机制同上但改用布隆位图
  hagezi: { enabled: false, lastUpdated: 0, variant: 'full' },
  // 2026-11-11 新增：两份「社区 AdBlock 风险名单」，结构同 TIF（布隆位图 + IndexedDB），
  // 但从 AdBlock 语法里**只提取整站域名规则** ||host^，IP / 路径 / 正则 / 例外 / TLD 规则全部丢弃。
  // badware = uBlock Origin - Badware risks；dsam = Dandelion Sprout's Anti-Malware List
  badware: { enabled: false, lastUpdated: 0 },
  dsam: { enabled: false, lastUpdated: 0 }
};

export { DEFAULTS };
