/*
 * src/i18n/catalog/facts.js —— 事实码词条表（领域层只产码，这里给每种语言的句子）
 *
 * 由 P1 事实码化迁移生成：每条对应原本 engine 里的一处 SFDT(zh, en)。
 * 码名 = <前缀>_<检测器>_<序号>，前缀沿用 DEVELOP 4.7 D-5 的分组：
 *   SPOOF 域名仿冒 / ICP 备案 / DL 下载载荷 / DOM 代码与页面 / SCAM 话术 /
 *   INTEL 情报基建 / REDIR 跳转投递 / CERT 域名资质
 *
 * 加语言：给每条加一个同名字段（如 zh_TW），逻辑代码一行不改（D-3）。
 * 改文案：只改这里。不要在领域层拼句子 —— 那会让缓存与语言重新纠缠（ADR-1/2）。
 */

export const FACTS = {
  // ── CERT ──
  CERT_DOMAIN_AGE_01: {
    zh_CN: (p) => `域名已注册 ${p.p0} 天，风险下调`,
    en_US: (p) => `Registered ${p.p0} days ago — risk lowered`,
  },
  CERT_DOMAIN_AGE_02: {
    zh_CN: (p) => `域名注册时间不足 30 天（${p.p0} 天），新注册域名是银狐/钓鱼网站的高频特征`,
    en_US: (p) => `Registered less than 30 days ago (${p.p0} days); newly registered domains are a common trait of Silver Fox / phishing sites`,
  },
  // ── DL ──
  DL_HREF_REWRITE_01: {
    zh_CN: (p) => `${p.p0} 个「下载」链接的 href 在页面加载后被脚本从占位值改写为真实地址（点击前才确定投递目标）`,
    en_US: (p) => `The href of ${p.p0} "download" link(s) is rewritten from a placeholder to the real address after page load (the delivery target is only decided at click time)`,
  },
  DL_SHARED_PACKAGE_02: {
    zh_CN: (p) => `${p.p0} 个不同平台的 ${p.p1} 个下载按钮指向同一个安装包「${p.p2}」（正规分发不会用一个包冒充多平台）`,
    en_US: (p) => `${p.p1} download buttons across ${p.p0} platforms all point to the same installer "${p.p2}" (legitimate distribution does not pass one package off as several platforms)`,
  },
  DL_SCRIPTED_DOWNLOAD_03: {
    zh_CN: (p) => `脚本内集中定义了下载地址「${p.p0}」，页面各按钮共用这一个不带文件名的端点（真实载荷由服务端按参数投递，静态扫描看不到）`,
    en_US: (p) => `The script centrally defines the download address "${p.p0}", and every button shares this one filename-less endpoint (the server picks the payload by parameter, so static scanning sees nothing)`,
  },
  DL_JS_VOID_DOWNLOAD_04: {
    zh_CN: (p) => `${p.p0} 个「下载」按钮使用 javascript:void(0)/# 占位，真实下载地址由脚本在运行时写入（点击前无法看到投递目标）`,
    en_US: (p) => `${p.p0} "download" button(s) use a javascript:void(0)/# placeholder; the real address is written at runtime (the delivery target is invisible before clicking)`,
  },
  DL_DOUBLE_EXT_05: {
    zh_CN: (p) => `下载链接「${p.p0}」使用双扩展名伪装（银狐常用文档/压缩包外衣藏可执行）`,
    en_US: (p) => `Download link "${p.p0}" uses a double extension (Silver Fox hides executables behind document / archive names)`,
  },
  DL_PASSWORD_ARCHIVE_06: { zh_CN: '压缩包/网盘分发并附「解压密码」，银狐常用加密压缩包规避杀软查杀', en_US: 'Archive / cloud-drive distribution with an "unzip password"; Silver Fox often uses encrypted archives to evade antivirus' },
  DL_PAYLOAD_NAME_PATTERN_07: {
    zh_CN: (p) => ` 等 ${p.p0} 个`,
    en_US: (p) => ` and ${p.p0} in total`,
  },
  DL_PAYLOAD_NAME_PATTERN_08: { zh_CN: '中文诱饵命名', en_US: 'Chinese lure name' },
  DL_PAYLOAD_NAME_PATTERN_09: { zh_CN: '纯随机串命名', en_US: 'random-string name' },
  DL_PAYLOAD_NAME_PATTERN_10: { zh_CN: '双扩展名伪装', en_US: 'double-extension disguise' },
  DL_PAYLOAD_NAME_PATTERN_11: { zh_CN: '与 Windows 系统进程同名', en_US: 'same name as a Windows system process' },
  DL_BAD_PAYLOAD_NAME_12: {
    zh_CN: (p) => `下载链接文件名「${p.p0}」符合银狐木马化安装包命名规律（如 仿冒VPN/加速器安装包） 等`,
    en_US: (p) => `Download filename "${p.p0}" follows the naming pattern of Silver Fox trojanised installers (e.g. fake VPN / accelerator installers)`,
  },
  DL_BAD_PAYLOAD_NAME_13: {
    zh_CN: (p) => `下载链接指向已知银狐木马化安装包「${p.p0}」（样本静态分析确认的投递物文件名）`,
    en_US: (p) => `A download link points to a known Silver Fox trojanised installer "${p.p0}" (filename confirmed by static sample analysis)`,
  },
  DL_CLOUD_DISK_14: { zh_CN: '页面脚本将下载地址重定向到网盘域名', en_US: 'Page scripts redirect the download address to a cloud-drive domain' },
  DL_CLOUD_DISK_15: {
    zh_CN: (p) => `检测到 ${p.p0} 个网盘跳转链接`,
    en_US: (p) => `${p.p0} cloud-drive redirect link(s) detected`,
  },
  DL_DIRECT_EXEC_16: {
    zh_CN: (p) => `发现 ${p.p0} 个压缩包直链`,
    en_US: (p) => `${p.p0} direct archive link(s)`,
  },
  DL_DIRECT_EXEC_17: {
    zh_CN: (p) => `，另有 ${p.p0} 个指向可信分发平台已豁免`,
    en_US: (p) => `; another ${p.p0} point to trusted distribution platforms and are exempted`,
  },
  DL_DIRECT_EXEC_18: { zh_CN: '（含下载话术）', en_US: ' (with download wording)' },
  DL_DIRECT_EXEC_19: {
    zh_CN: (p) => `发现 ${p.p0} 个 .exe 直链`,
    en_US: (p) => `${p.p0} .exe direct link(s)`,
  },
  DL_DIRECT_EXEC_20: { zh_CN: '页面内容近乎为空，却只提供一个 .exe 直链（空壳投递页典型形态）', en_US: 'The page is almost empty yet offers a single .exe direct link (a typical shell delivery page)' },
  DL_DIRECT_EXEC_21: {
    zh_CN: (p) => `发现 ${p.p0} 个具备投递特征的可执行文件直链（已跳过全部豁免）`,
    en_US: (p) => `${p.p0} executable direct link(s) with delivery traits (all exemptions skipped)`,
  },
  DL_CROSS_DOMAIN_DOWNLOAD_23: {
    zh_CN: (p) => `发现 ${p.p0} 个第三方域名承载下载/可执行入口`,
    en_US: (p) => `${p.p0} third-party domain(s) serve download / executable entries`,
  },
  DL_LINK_ANALYSIS_24: { zh_CN: '；', en_US: '; ' },
  DL_LINK_ANALYSIS_25: {
    zh_CN: (p) => `外链分散到 ${p.p0} 个外部域名（交付页特征）`,
    en_US: (p) => `outbound links spread across ${p.p0} external domains (typical of delivery pages)`,
  },
  DL_LINK_ANALYSIS_26: {
    zh_CN: (p) => `下载/可执行入口 ${p.p0} 个，占本站链接 ${p.p1}%`,
    en_US: (p) => `${p.p0} download / executable entries, ${p.p1}% of this site's links`,
  },
  // ── DOM ──
  DOM_SUSPICIOUS_TLD_01: { zh_CN: '同时使用假冒官方话术与社工话术，判定为具有较高风险', en_US: 'fake-official wording combined with social-engineering wording; rated high risk' },
  DOM_SUSPICIOUS_TLD_02: { zh_CN: '存在下载分发入口且页面含社工/假冒/诱饵话术，判定为具有较高风险', en_US: 'download delivery entries plus social-engineering / fake-official / bait wording; rated high risk' },
  DOM_SUSPICIOUS_TLD_03: { zh_CN: '国内无备案且多项弱可疑特征叠加，判定为具有较高风险', en_US: 'no ICP filing plus several weak suspicious features; rated high risk' },
  DOM_SUSPICIOUS_TLD_04: {
    zh_CN: (p) => `多项弱可疑特征叠加（${p.p0}），判定为具有较高风险`,
    en_US: (p) => `several weak suspicious features combined (${p.p0}); rated high risk`,
  },
  DOM_SUSPICIOUS_TLD_05: {
    zh_CN: (p) => `多项中风险特征叠加（${p.p0}），判定为具有较高风险`,
    en_US: (p) => `several medium-risk features combined (${p.p0}); rated high risk`,
  },
  DOM_SUSPICIOUS_TLD_06: {
    zh_CN: (p) => `强特征（${p.p0}）叠加其他可疑信号，判定为具有较高风险`,
    en_US: (p) => `strong features (${p.p0}) combined with other suspicious signals; rated high risk`,
  },
  DOM_SUSPICIOUS_TLD_07: {
    zh_CN: (p) => `命中银狐强特征（${p.p0}），判定为具有较高风险`,
    en_US: (p) => `matched Silver Fox strong features (${p.p0}); rated high risk`,
  },
  DOM_SUSPICIOUS_TLD_08: {
    zh_CN: (p) => `域名注册年限较长，但本页已命中 ${p.p0} 项高置信恶意特征与 ${p.p1} 项中风险特征 —— 老域名不作为信任依据（长期投递站 / 被接管老站 / 过期抢注域名均属常见）`,
    en_US: (p) => `The domain is old, but this page matches ${p.p0} high-confidence malicious feature(s) and ${p.p1} medium-risk feature(s) — domain age is not a reason to trust it (long-running delivery sites, hijacked old sites and expired-then-snapped domains are all common)`,
  },
  DOM_SUSPICIOUS_TLD_09: { zh_CN: 'localhost / 127.0.0.1 本地回环地址，跳过银狐检测', en_US: 'localhost / 127.0.0.1 loopback address; Silver Fox checks skipped' },
  DOM_SUSPICIOUS_TLD_10: {
    zh_CN: (p) => `非 http(s) 协议（${p.p0}），跳过银狐检测`,
    en_US: (p) => `non-http(s) protocol (${p.p0}); Silver Fox checks skipped`,
  },
  DOM_SUSPICIOUS_TLD_11: {
    zh_CN: (p) => `补强后分值由 ${p.p0} 变为 ${p.p1}（${p.p2}${p.p3}），属同类证据的量变而非新证据，沿用首次判定「${p.p4}」`,
    en_US: (p) => `After enrichment the score moved from ${p.p0} to ${p.p1} (${p.p2}${p.p3}); this is more of the same evidence rather than new evidence, so the first verdict "${p.p4}" stands`,
  },
  DOM_SUSPICIOUS_TLD_12: { zh_CN: '域名含无语义随机字符串段', en_US: 'Domain contains a meaningless random string segment' },
  DOM_SUSPICIOUS_TLD_13: {
    zh_CN: (p) => `域名使用廉价/免费 TLD(.${p.p0})`,
    en_US: (p) => `Domain uses a cheap / free TLD (.${p.p0})`,
  },
  DOM_ANTI_DEVELOPER_14: { zh_CN: '、', en_US: ', ' },
  DOM_ANTI_DEVELOPER_16: { zh_CN: '拦截 F12', en_US: 'F12 blocked' },
  DOM_ANTI_DEVELOPER_17: { zh_CN: '禁用右键菜单', en_US: 'right-click menu disabled' },
  DOM_ANTI_DEVELOPER_18: { zh_CN: 'debugger 死循环', en_US: 'infinite debugger loop' },
  DOM_FRIENDLY_LINKS_19: {
    zh_CN: (p) => `页脚「友情链接」区块含 ${p.p0} 个与本站品牌无关的大牌外链（${p.p1}），疑似批量模板站/钓鱼伪装`,
    en_US: (p) => `The footer "friendly links" block holds ${p.p0} big-brand outbound links unrelated to this site (${p.p1}) — likely a mass-produced template site or phishing disguise`,
  },
  DOM_VM_20: {
    zh_CN: (p) => `内联脚本在读取运行环境指纹的同时判断「${p.p0}」（虚拟机/沙箱探测，银狐 loader 强特征）`,
    en_US: (p) => `Inline script reads runtime fingerprints while probing for "${p.p0}" (VM / sandbox detection, a strong Silver Fox loader trait)`,
  },
  DOM_VM_21: { zh_CN: '内联脚本含虚拟机/沙箱探测代码（银狐 loader 强特征）', en_US: 'Inline script contains VM / sandbox detection code (a strong Silver Fox loader trait)' },
  DOM_VM_22: { zh_CN: '内联脚本含已知恶意/落地载荷特征', en_US: 'Inline script contains known malicious / payload traits' },
  DOM_OBFUSCATION_23: { zh_CN: '内联脚本含 JS 混淆/打包特征', en_US: 'Inline script contains JS obfuscation / packing traits' },
  DOM_CODE_ENGINEERING_24: { zh_CN: '；', en_US: '; ' },
  DOM_CODE_ENGINEERING_25: {
    zh_CN: (p) => `含 ${p.p0} 个 iframe 但 DOM 简单`,
    en_US: (p) => `contains ${p.p0} iframe(s) but the DOM is simple`,
  },
  DOM_CODE_ENGINEERING_26: { zh_CN: 'JS 已命中混淆特征', en_US: 'the JS already matches obfuscation patterns' },
  DOM_CODE_ENGINEERING_27: { zh_CN: '全部逻辑塞入单个超大内联脚本且无外部脚本分离（打包/混淆迹象）', en_US: 'all logic crammed into one oversized inline script with no external files (packed / obfuscated)' },
  DOM_CODE_ENGINEERING_28: { zh_CN: '全为内联脚本（无外部脚本分离）', en_US: 'all scripts are inline, nothing separated into external files' },
  DOM_CODE_ENGINEERING_29: {
    zh_CN: (p) => `资源引用极少(${p.p0}个)且页面结构简单`,
    en_US: (p) => `very few resource references (${p.p0}) with a simple page structure`,
  },
  DOM_CODE_ENGINEERING_30: { zh_CN: '页面结构极简且几乎无脚本', en_US: 'extremely simple page structure with almost no scripts' },
  DOM_CODE_ENGINEERING_31: {
    zh_CN: (p) => `DOM 极简(${p.p0})且无主流框架`,
    en_US: (p) => `minimal DOM (${p.p0}) with no mainstream framework`,
  },
  DOM_LOW_QUALITY_32: { zh_CN: '；', en_US: '; ' },
  DOM_LOW_QUALITY_33: { zh_CN: '页面几乎无任何资源引用却直推可执行下载', en_US: 'almost no resource references, yet an executable download is pushed directly' },
  DOM_LOW_QUALITY_34: { zh_CN: '极简页面却包含下载/跳转链接', en_US: 'a minimal page that still contains download / redirect links' },
  DOM_LOW_QUALITY_35: {
    zh_CN: (p) => `emoji 密度异常(${p.p0}‰)且正文短`,
    en_US: (p) => `abnormal emoji density (${p.p0}‰) with short body text`,
  },
  DOM_LOW_QUALITY_36: { zh_CN: '结构简单且未使用主流前端框架', en_US: 'simple structure with no mainstream front-end framework' },
  DOM_LOW_QUALITY_37: {
    zh_CN: (p) => `页面元素极少(${p.p0})且几乎无任何资源引用`,
    en_US: (p) => `very few elements (${p.p0}) and almost no resource references`,
  },
  // ── ICP ──
  ICP_ICP_FORMAT_01: { zh_CN: '数字为连号顺子', en_US: 'the digits are a consecutive run' },
  ICP_ICP_FORMAT_02: { zh_CN: '数字全部相同', en_US: 'all digits are identical' },
  ICP_ICP_FORMAT_03: {
    zh_CN: (p) => `备案流水号仅 ${p.p0} 位（法定为 8~10 位）`,
    en_US: (p) => `the filing serial has only ${p.p0} digits (8–10 required)`,
  },
  ICP_ICP_FORMAT_04: { zh_CN: '省份/行业缩写不在已知范围内', en_US: 'the province / industry prefix is not a known one' },
  ICP_ICP_STOLEN_05: {
    zh_CN: (p) => `页面展示备案号「${p.p0}」，但权威备案库查询显示本域名并无任何备案记录 —— 该备案号不属于本站，属盗用他人备案伪装合规（钓鱼站典型手法）`,
    en_US: (p) => `The page shows the ICP number "${p.p0}", but the authoritative registry has no record for this domain — that number belongs to someone else, borrowed to fake compliance (a typical phishing trick)`,
  },
  ICP_ICP_STOLEN_06: { zh_CN: '（页脚挂官方备案查询入口，声明已备案）', en_US: '(the footer links to the official ICP lookup, claiming registration)' },
  /* 2026-12-14：旧文案是「该站点疑似面向国内用户…」——但代码里从来没有判断过「面向谁」，
     真正的判据只有「域名以 .cn 结尾」。对全英文的境外站套这句话是事实错误，已改口径。 */
  ICP_ICP_MISSING_07: {
    zh_CN: '域名以 .cn 结尾（境内注册域名依法需要备案），但页面未找到 ICP 备案号；备案信息也可能由 JS 异步渲染或放在子页',
    en_US: 'The domain ends in .cn (mainland-registered domains are required to file), but no ICP filing number was found on the page; the details may be rendered by JavaScript or kept on a subpage',
  },
  // ── INTEL ──
  INTEL_BLACKHAT_FINGERPRINT_01: { zh_CN: '、', en_US: ', ' },
  INTEL_BLACKHAT_FINGERPRINT_03: { zh_CN: 'noah 域名的 /api.php（银狐系取链后端）', en_US: '/api.php on a noah domain (a Silver Fox link-fetching backend)' },
  INTEL_BLACKHAT_FINGERPRINT_04: { zh_CN: 'adseo.com.cn（黑产 SEO 站群服务）', en_US: 'adseo.com.cn (black-hat SEO network service)' },
  INTEL_NOAH_KIT_05: { zh_CN: '内联脚本含 NOAH 下载投递组件特征（运行时从多中继后端动态拉取 download_link 再触发下载，刻意规避静态 URL 检测）', en_US: 'Inline script contains the NOAH download-delivery component (it pulls download_link from multiple relay backends at runtime and then triggers the download, deliberately evading static URL checks)' },
  // ── REDIR ──
  REDIR_DOWNLOAD_REDIRECTOR_01: { zh_CN: '页面近乎空白却用 JS/meta 自跳转到下载参数地址（服务端直接吐二进制附件），属银狐「瞬间下载」中转页手法', en_US: 'The page is nearly blank but self-redirects via JS/meta to a download-parameter URL (the server returns a binary attachment directly) — a Silver Fox "instant download" relay page' },
  REDIR_RUNTIME_DOWNLOAD_02: { zh_CN: '内联脚本在运行时从外部中继/配置动态取得下载链接，并创建隐藏锚点触发下载（规避静态 URL 特征检测），属银狐一类「运行时取链」投递手法', en_US: 'Inline script obtains the download link from an external relay or config at runtime, then creates a hidden anchor to trigger the download (evading static URL checks) — a Silver Fox style runtime link-fetching delivery' },
  REDIR_REDIRECT_03: { zh_CN: '检测到跨域 iframe 嵌套', en_US: 'Cross-origin iframe embedding detected' },
  REDIR_REDIRECT_04: { zh_CN: '脚本将页面跳转到外部域名（疑似重定向注入）', en_US: 'A script redirects the page to an external domain (possible redirect injection)' },
  REDIR_REDIRECT_05: { zh_CN: '页面 meta refresh 自动跳转到外部域名（疑似重定向注入）', en_US: 'Meta refresh auto-redirects to an external domain (possible redirect injection)' },
  // ── SCAM ──
  SCAM_FAKE_UPDATE_01: {
    zh_CN: (p) => `页面含「${p.p0}」提示，疑似伪造更新诱导下载（银狐常用手法）`,
    en_US: (p) => `The page shows a "${p.p0}" prompt, likely a fake update lure to trigger a download (a common Silver Fox trick)`,
  },
  SCAM_LURE_THEME_02: {
    zh_CN: (p) => `命中 ${p.p0} 处银狐高频投递主题（税务/稽查/补贴等），且页面含下载入口`,
    en_US: (p) => `${p.p0} high-frequency Silver Fox lure theme(s) matched (tax / audit / subsidy, etc.) and the page has download entries`,
  },
  SCAM_FAKE_OFFICIAL_03: {
    zh_CN: (p) => `非官方域名却使用「${p.p0}」处官方话术`,
    en_US: (p) => `A non-official domain uses official-sounding wording ${p.p0} time(s)`,
  },
  SCAM_SOCIAL_04: { zh_CN: '（非交付页，弱词不计分）', en_US: ' (not a delivery page, so weak terms are not scored)' },
  SCAM_SOCIAL_05: {
    zh_CN: (p) => `命中强诱导话术 ${p.p0} 处、一般可疑词 ${p.p1} 处`,
    en_US: (p) => `${p.p0} strong lure phrase(s) and ${p.p1} mildly suspicious term(s) matched`,
  },
  // ── SPOOF ──
  SPOOF_BRAND_OFFICIAL_CLAIM_01: { zh_CN: '；页面同时以「官方」身份自居', en_US: '; the page also presents itself as "official"' },
  SPOOF_ECT_BRAND_VARIANT_02: {
    zh_CN: (p) => `域名「${p.p0}」与品牌词「${p.p1}」编辑距离 ${p.p2}（首尾分别保留 ${p.p3}/${p.p4} 个字符，中间被替换或调换），疑似拼写变体仿冒`,
    en_US: (p) => `Domain "${p.p0}" is edit-distance ${p.p2} from the brand keyword "${p.p1}" (first ${p.p3} and last ${p.p4} characters kept, middle replaced or transposed) — likely a spelling variant`,
  },
  SPOOF_ECT_BRAND_VARIANT_03: {
    zh_CN: (p) => `域名「${p.p0}」= 品牌词「${p.p1}」插入「${p.p2}」且不属于英文构词词缀，疑似字母插入式仿冒`,
    en_US: (p) => `Domain "${p.p0}" = brand keyword "${p.p1}" with "${p.p2}" inserted, which is not an English affix — likely letter-insertion impersonation`,
  },
  SPOOF_ECT_BRAND_VARIANT_04: {
    zh_CN: (p) => `域名「${p.p0}」= 品牌词「${p.p1}」+「${p.p2}」（站点性质词），更像粉丝站/工具站，仅作弱信号`,
    en_US: (p) => `Domain "${p.p0}" = brand keyword "${p.p1}" + "${p.p2}" (a site-type word); this looks more like a fan or tool site, so it counts as a weak signal only`,
  },
  SPOOF_ECT_BRAND_VARIANT_05: {
    zh_CN: (p) => `域名「${p.p0}」与品牌词「${p.p1}」由完全相同的字母重排而成（仅顺序不同），疑似重排式仿冒`,
    en_US: (p) => `Domain "${p.p0}" is an anagram of the brand keyword "${p.p1}" (same letters, different order) — likely anagram-style impersonation`,
  },
  SPOOF_ECT_BRAND_VARIANT_06: {
    zh_CN: (p) => `域名分片拼接后与品牌词「${p.p0}」完全一致（品牌词被连字符/数字拆开书写，分片式仿冒）`,
    en_US: (p) => `Joined fragments equal the brand keyword "${p.p0}" exactly (the keyword was split with hyphens or digits — fragment-style impersonation)`,
  },
  SPOOF_ECT_BRAND_VARIANT_07: {
    zh_CN: (p) => `域名分片拼接后与品牌词「${p.p0}」一致，但品牌词之外只剩站点性质词（${p.p1}），更像粉丝站/工具站而非仿冒，仅作弱信号`,
    en_US: (p) => `After joining the fragments the domain equals the brand keyword "${p.p0}", but only site-type words remain outside it (${p.p1}); this looks more like a fan or tool site than impersonation, so it counts as a weak signal only`,
  },
  SPOOF_ECT_SPOOF_08: {
    zh_CN: (p) => `去连字符后「${p.p0}」含品牌词「${p.p1}」`,
    en_US: (p) => `After removing hyphens, "${p.p0}" contains the brand keyword "${p.p1}"`,
  },
  SPOOF_ECT_SPOOF_09: {
    zh_CN: (p) => `域名「${p.p0}」把品牌词「${p.p1}」中的 ${p.p2} 个字母写成数字（形近读法），疑似仿冒`,
    en_US: (p) => `Domain "${p.p0}" writes ${p.p2} letter(s) of the brand keyword "${p.p1}" as look-alike digits (likely impersonation)`,
  },
  SPOOF_ECT_SPOOF_10: {
    zh_CN: (p) => `域名「${p.p0}」与品牌词「${p.p1}」编辑距离 ${p.p2}（疑似 typo 仿冒）`,
    en_US: (p) => `Domain "${p.p0}" is edit-distance ${p.p2} from the brand keyword "${p.p1}" (likely a typosquat)`,
  },
  SPOOF_ECT_SPOOF_11: {
    zh_CN: (p) => `品牌词「${p.p0}」在域名中重复出现 ${p.p1} 次`,
    en_US: (p) => `The brand keyword "${p.p0}" repeats ${p.p1} times in the domain`,
  },
  SPOOF_ECT_SPOOF_12: {
    zh_CN: (p) => `域名标签「${p.p0}」包含品牌词「${p.p1}」`,
    en_US: (p) => `The domain label "${p.p0}" contains the brand keyword "${p.p1}"`,
  },
  SPOOF_ECT_SPOOF_13: {
    zh_CN: (p) => `域名内嵌官方域「${p.p0}」且其后仍挂独立域名段（疑似仿冒）`,
    en_US: (p) => `The domain embeds the official domain "${p.p0}" and carries another domain segment after it (possible impersonation)`,
  },
  SPOOF_ECT_SPOOF_14: {
    zh_CN: (p) => `域名主干「${p.p0}」等于品牌词，但「${p.p0}.${p.p1}」既不在官方域名表中、也查不到 ICP 备案 —— ${p.p1} 与品牌方官网分属不同注册局，任何人都可注册该同名域名（仿冒站典型形态）`,
    en_US: (p) => `The registrable label "${p.p0}" is the brand name itself, but "${p.p0}.${p.p1}" is neither in the official-domain table nor ICP-registered — the "${p.p1}" registry is different from the brand's own, so anyone could register this exact name (a classic impersonation pattern).`,
  },
  // ── 手工补充（自动生成覆盖不到：分隔符、可空片段、拼接式句子） ──
  SEP_NONE: { zh_CN: '', en_US: '' },
  SEP_SEMI: { zh_CN: '；', en_US: '; ' },
  SEP_LIST: { zh_CN: '、', en_US: ', ' },
  LBL_NONE: { zh_CN: '无', en_US: 'none' },
  LBL_KNOWN_SOFT: { zh_CN: '知名软件', en_US: 'a well-known app' },
  DL_KIND_EXEC: { zh_CN: '可执行', en_US: 'an executable' },
  DL_KIND_ARCHIVE: { zh_CN: '压缩包', en_US: 'an archive' },
  DL_ETC: { zh_CN: ' 等', en_US: ' and others' },
  /* 2026-12-14：非 .cn 的仿冒站不再单列「缺备案号」一条理由，改为在仿冒依据后面带一句说明
     （它的 18 分已经并进仿冒权重，见 engine 的 _spoofBaseWeight）。 */
  SPOOF_NOICP_SUFFIX: {
    zh_CN: '（该域名未找到 ICP 备案佐证）',
    en_US: ' (no ICP filing corroboration for this domain)',
  },
  SPOOF_SPOOF_EXACT: {
    zh_CN: (p) => `域名段「${p.p0}」精确匹配品牌词「${p.p0}」`,
    en_US: (p) => `A domain segment is exactly the brand keyword "${p.p0}"`,
  },
  SPOOF_VARIANT_EMBED: {
    zh_CN: (p) => `域名「${p.p0}」中嵌有品牌词「${p.p1}」（前缀「${p.p2}」/ 后缀「${p.p3}」均为填充片段），疑似拼接式仿冒`,
    en_US: (p) => `Domain "${p.p0}" embeds the brand keyword "${p.p1}" (prefix "${p.p2}" / suffix "${p.p3}" are filler fragments) — likely concatenation-style impersonation`,
  },
  DL_BLACKLISTED_PAYLOAD_MAIN: {
    zh_CN: (p) => `本页下载链接指向 ${p.p0}${p.p1} —— 该域名此前已因投递可疑文件被本扩展拦截过，属跨站复用的载荷分发域名`,
    en_US: (p) => `Download links on this page point to ${p.p0}${p.p1} — this domain was already blocked by this extension for delivering suspicious files, a payload host reused across sites`,
  },
  DL_BRANDED_EXE_MAIN: {
    zh_CN: (p) => `下载链接「${p.p0}」含品牌词「${p.p1}」且为${p.p2}文件（银狐常用木马化正版软件投递）`,
    en_US: (p) => `Download link "${p.p0}" contains the brand keyword "${p.p1}" and is ${p.p2} (Silver Fox commonly trojanises legitimate software)`,
  },
  DL_BRANDED_SOFT_MAIN: {
    zh_CN: (p) => `站点以「${p.p0}」软件名义提供下载（软件目录站常态，仅作辅助信号）`,
    en_US: (p) => `The site offers downloads under the name of "${p.p0}" (normal for software directories; auxiliary signal only)`,
  },
  DL_PAYLOAD_NAME_MAIN: {
    zh_CN: (p) => `下载链接文件名具备木马投递特征（${p.p0}）：${p.p1}${p.p2}`,
    en_US: (p) => `Download filenames show trojan delivery traits (${p.p0}): ${p.p1}${p.p2}`,
  },
  ICP_ICP_FORMAT_MAIN: {
    zh_CN: (p) => `页面展示的备案号「${p.p0}」不符合法定格式（${p.p1}），疑似伪造/占位`,
    en_US: (p) => `The ICP number shown, "${p.p0}", is not in the legal format (${p.p1}) — likely forged or a placeholder`,
  },
  INTEL_BLACKHAT_MAIN: {
    zh_CN: (p) => `页面引用已知黑产基础设施：${p.p0}`,
    en_US: (p) => `The page references known black-hat infrastructure: ${p.p0}`,
  },
  DOM_ANTI_DEVELOPER_MAIN: {
    zh_CN: (p) => `页面脚本针对审计操作设置障碍：${p.p0}`,
    en_US: (p) => `Page scripts obstruct inspection: ${p.p0}`,
  },
  // ── 判定理由的标题（LBL_*）：设置页与浮层共用 ──
  LBL_SPOOF: { zh_CN: '域名仿冒官方品牌', en_US: 'Domain impersonates an official brand' },
  LBL_SPOOF_VARIANT: { zh_CN: '域名仿冒官方品牌（拼写变体）', en_US: 'Domain impersonates an official brand (spelling variant)' },
  LBL_ICP_MISSING: { zh_CN: '缺备案号(ICP)', en_US: 'Missing ICP filing' },
  LBL_ICP_STOLEN: { zh_CN: '盗用他人备案号', en_US: 'Stolen ICP filing number' },
  LBL_LOW_QUALITY: { zh_CN: '低质量/AI生成痕迹', en_US: 'Low-quality / AI-generated' },
  LBL_CODE_ENGINEERING: { zh_CN: '代码工程化低', en_US: 'Low engineering effort' },
  LBL_LINK_ANALYSIS: { zh_CN: '链接分析异常', en_US: 'Suspicious link profile' },
  LBL_CROSS_DOMAIN_DOWNLOAD: { zh_CN: '下载链接跨域', en_US: 'Download link on another domain' },
  LBL_BLACKLISTED_PAYLOAD: { zh_CN: '指向已拦截的投递域名', en_US: 'Points to an already blocked delivery domain' },
  LBL_DOMAIN_AGE: { zh_CN: '域名年龄', en_US: 'Domain age' },
  LBL_NEW_DOMAIN: { zh_CN: '新注册域名', en_US: 'Newly registered domain' },
  LBL_AGE_DISCOUNT: { zh_CN: '老域名减分', en_US: 'Old-domain bonus' },
  LBL_EXEC_DOWNLOAD: { zh_CN: '直链可执行文件', en_US: 'Direct executable link' },
  LBL_DIRECT_ARCHIVE: { zh_CN: '直链压缩包', en_US: 'Direct archive link' },
  LBL_CLOUD_DISK: { zh_CN: '网盘/云盘分发', en_US: 'Netdisk distribution' },
  LBL_OBFUSCATED_JS: { zh_CN: 'JS 代码混淆', en_US: 'Obfuscated JavaScript' },
  LBL_VM_DETECTION: { zh_CN: '沙箱探测/恶意代码', en_US: 'Sandbox probing / malicious code' },
  LBL_SOCIAL: { zh_CN: '钓鱼诱导话术', en_US: 'Phishing script wording' },
  LBL_FAKE_OFFICIAL: { zh_CN: '假冒官方话术', en_US: 'Fake-official wording' },
  LBL_REDIRECT: { zh_CN: '重定向/注入', en_US: 'Redirect / injection' },
  LBL_NOAH_KIT: { zh_CN: 'NOAH 投递组件', en_US: 'NOAH delivery component' },
  LBL_RUNTIME_DOWNLOAD: { zh_CN: '运行时取链投递', en_US: 'Runtime link fetching' },
  LBL_DOWNLOAD_REDIRECTOR: { zh_CN: '极简自跳转下载页', en_US: 'Minimal self-redirecting download page' },
  LBL_BRANDED_EXE: { zh_CN: '品牌仿冒安装包', en_US: 'Brand-impersonating installer' },
  LBL_BRANDED_SOFT_SITE: { zh_CN: '品牌软件下载站', en_US: 'Brand software download site' },
  LBL_BAD_PAYLOAD_NAME: { zh_CN: '已知木马化投递物', en_US: 'Known trojanised payload' },
  LBL_SUSPICIOUS_INSTALLER_NAME: { zh_CN: '可疑安装包文件名', en_US: 'Suspicious installer filename' },
  LBL_PAYLOAD_NAME_PATTERN: { zh_CN: '可疑载荷文件名', en_US: 'Suspicious payload filename' },
  LBL_PASSWORD_ARCHIVE: { zh_CN: '密码压缩包', en_US: 'Password-protected archive' },
  LBL_PASSWORD_ARCHIVE_DIST: { zh_CN: '带密码的压缩包分发', en_US: 'Password-protected archive distribution' },
  LBL_PASSWORD_ARCHIVE_B: { zh_CN: '带密码压缩包', en_US: 'Password-protected archive' },
  LBL_LURE_THEME: { zh_CN: '银狐诱饵主题', en_US: 'Silver Fox lure theme' },
  LBL_FAKE_UPDATE: { zh_CN: '伪造更新提示', en_US: 'Fake update prompt' },
  LBL_FRIENDLY_LINKS: { zh_CN: '友情链接异常', en_US: 'Unusual footer links' },
  LBL_DOUBLE_EXT: { zh_CN: '双扩展名伪装', en_US: 'Double-extension disguise' },
  LBL_JS_VOID_DOWNLOAD: { zh_CN: '占位下载按钮', en_US: 'Placeholder download buttons' },
  LBL_SCRIPTED_DOWNLOAD: { zh_CN: '脚本集中下载地址', en_US: 'Central download URL in script' },
  LBL_SHARED_PACKAGE: { zh_CN: '多平台共用同一安装包', en_US: 'One installer for several platforms' },
  LBL_HREF_REWRITE: { zh_CN: '下载链接运行时改写', en_US: 'Download links rewritten at runtime' },
  LBL_BRAND_OFFICIAL_CLAIM: { zh_CN: '品牌冒充并声明官方身份', en_US: 'Brand impersonation with official claims' },
  LBL_ICP_FORMAT: { zh_CN: '备案号格式可疑', en_US: 'Suspicious ICP number format' },
  LBL_BLACKHAT_FINGERPRINT: { zh_CN: '黑产基础设施指纹', en_US: 'Grey-market infrastructure fingerprint' },
  LBL_ANTI_DEVELOPER: { zh_CN: '反开发者/反审查', en_US: 'Anti-devtools / anti-review' },
  LBL_DOMAIN_STRUCTURE: { zh_CN: '可疑域名结构', en_US: 'Suspicious domain structure' },
  LBL_VERDICT_HELD: { zh_CN: '等级保持稳定', en_US: 'Verdict held steady' },
  LBL_LOCAL_PAGE: { zh_CN: '本地/内部页面', en_US: 'Local / internal page' },
  LBL_LOCAL_DEV: { zh_CN: '本地开发地址', en_US: 'Local development address' },
  LBL_AGE_DISCOUNT_VOID: { zh_CN: '老域名减分已作废', en_US: 'Old-domain bonus retired' },
  LBL_COMBO_ESCALATED: { zh_CN: '组合信号升级', en_US: 'Combined signals escalated' },
  // 下载发现层的来源短标签（LBL_SRC_*）不在本表：它只被 entries/resolver.js 用，
  // 放进本表会让 46 KB 词条表被整份打进 resolver 包（每个页面多解析 44 KB，纯浪费）。
  // 见 src/i18n/catalog/src-labels.js。
  // ── 维度说明（DSC_*）：只出现在设置页「检测与拦截」 ──
  DSC_DOMAIN_IMPERSONATION: { zh_CN: '域名含品牌词/编辑距离近似，命中任意一个品牌词即加 60 分；非 .cn 站点若同时查不到备案佐证，按 78 分计（原本由「缺备案号」另计的 18 分并入，总分不变）', en_US: 'The domain contains a brand word or is close in edit distance; any brand-word hit adds 60. On non-.cn sites with no filing corroboration it counts as 78 — the 18 points that used to come from a separate “missing ICP” item, merged so the total stays the same' },
  DSC_ICP_MISSING: { zh_CN: '仅对 .cn 域名判断：.cn 属境内注册、依法需要备案，页面却找不到备案号（弱信号，权重 18）。境外域名本来就不需要中国备案，不参与此项', en_US: 'Only applies to .cn domains: .cn is a mainland registration and filing is required by law, yet no filing number was found (a weak signal, weight 18). Overseas domains need no mainland filing and are not scored here' },
  DSC_ICP_STOLEN: { zh_CN: '页面展示备案号但权威备案库查无此域名记录，属盗用他人备案伪装合规', en_US: 'The page shows an ICP number, but the authoritative registry has no record for this domain — a borrowed filing number used to look legitimate' },
  DSC_CODE_ENGINEERING: { zh_CN: 'DOM 极简、无主流框架、外部资源极少、脚本打包异常，疑似手搓/模板站（前端渲染未完成的页面已豁免）', en_US: 'Minimal DOM, no mainstream framework, almost no external assets and oddly bundled scripts — looks hand-rolled or templated (pages still being rendered client-side are exempt)' },
  /* 2026-12-14：旧文案写「封顶 50 分」，而检测器自 2026-10-27 重写后就封顶 24（占比 +16，外链分散再 +8）。
     设置页显示的上限同步改成 24，说明改成讲清这两档怎么来的。
     旧：{ zh_CN: '外链/下载链接/重复链接/跨域分发等维度综合评分，封顶 50 分（#4 重构后链接来源增多，已下调以防误报）', en_US: 'Scored across outbound, download, duplicate and cross-domain links, capped at 50 (lowered after the #4 refactor added more link sources, to avoid false positives)' }, */
  DSC_LINK_ANALYSIS: {
    zh_CN: '按「下载入口占比」与「外链分散度」合成：占比 ≥30% 时 +16 分，外链域名 ≥6 个再 +8 分，最多 +24 分（「权重」= 这项的上限）',
    en_US: 'Combined from the share of download links (+16 when ≥30%) and link spread (+8 when ≥6 domains), capped at +24 (the "weight" shown is this cap)',
  },
  // 2026-12-14：补上单价/上限，与 DSC_FAKE_OFFICIAL 同口径（「权重」= 上限，按比例缩放单价）
  DSC_CROSS_DOMAIN_DOWNLOAD: {
    zh_CN: '下载/可执行链接指向与页面不同的域名：每条 +10 分，最多 +20 分（「权重」= 这项的上限）',
    en_US: 'A download or executable link points to a different domain than the page: +10 each, capped at +20 (the "weight" shown is this cap)',
  },
  DSC_BLACKLISTED_PAYLOAD: { zh_CN: '下载链接指向此前已被拦截过的载荷域名，银狐换落地页不换载荷 CDN 的典型复用特征', en_US: 'The download link points to a payload domain that was blocked before — Silver Fox swaps landing pages but reuses the same payload CDN' },
  DSC_DOMAIN_AGE: { zh_CN: '新注册域名 +60 分（异步 WHOIS），老域名 -20 分', en_US: 'A newly registered domain adds 60 (async WHOIS); an old domain subtracts 20' },
  DSC_LOW_QUALITY: { zh_CN: 'DOM 极简、emoji 异常，疑似批量复制/AI 生成站（前端渲染未完成的页面已豁免）', en_US: 'Minimal DOM and unusual emoji use — looks bulk-copied or AI-generated (pages still being rendered client-side are exempt)' },
  DSC_EXEC_DOWNLOAD: { zh_CN: '页面存在 .exe/.msi 直链（指向 GitHub/官方 CDN 等可信分发平台、以及内容型大站的少量安装包已豁免）', en_US: 'The page links straight to .exe/.msi files (exempt when hosted on trusted distribution platforms such as GitHub or official CDNs, and for the few installers offered by large content sites)' },
  DSC_CLOUD_DISK_DIST: { zh_CN: '通过阿里云盘/百度网盘等网盘跳转分发安装包（网盘平台本体已整体豁免）', en_US: 'Installers are distributed through netdisks such as Aliyun Drive or Baidu Netdisk (the netdisk sites themselves are fully exempt)' },
  DSC_OBFUSCATED_JS: { zh_CN: '内联脚本存在打包/编码混淆', en_US: 'Inline scripts are bundled or obfuscated' },
  DSC_VM_DETECTION: { zh_CN: '脚本探测虚拟机/沙箱，或含已知落地载荷特征', en_US: 'Scripts probe for virtual machines or sandboxes, or carry known payload signatures' },
  DSC_SOCIAL_ENGINEERING: { zh_CN: '出现「公检法/涉案/安全账户/内部通知」等诈骗剧本话术（软件站业态词与 QQ 群等社群词已降级为弱信号）', en_US: 'Uses scam script lines such as “police / case involved / safe account / internal notice” (software-site and community terms were downgraded to weak signals)' },
  /* 2026-12-14：旧文案只写「使用官方话术」，用户看到设置页「权重 16」就以为命中一次加 16 分，
     实际是每处 +4、最多 +16（1 处 → 4 分）。现在把计分方式写进说明，并把「权重」的含义说清：
     它是**上限**，改动按比例同时缩放单价与上限。
     旧：{ zh_CN: '非官方域名却使用"官方下载/安全下载"等话术', en_US: 'A non-official domain uses wording such as "official download / safe download"' }, */
  DSC_FAKE_OFFICIAL: {
    zh_CN: '非官方域名却使用「官方下载/安全下载」等话术：按出现处数累加，每处 +4 分、最多 +16 分（设置里的「权重」= 这项的上限；调它按比例同时缩放单价与上限）',
    en_US: 'A non-official domain uses wording such as "official download / safe download": +4 per occurrence, capped at +16 (the "weight" shown is this cap; changing it scales both the per-hit value and the cap)',
  },
  DSC_REDIRECT_IFRAME: { zh_CN: '存在外部 iframe 嵌套或 meta refresh 自动跳转（权重已下调：第三方跨域 iframe 在正规站极常见，仅作辅助信号）', en_US: 'External iframes or meta-refresh redirects are present (weight lowered: third-party cross-domain iframes are very common on legitimate sites, so this is only a supporting signal)' },
  DSC_NOAH_KIT: { zh_CN: '内联脚本含 NOAH 运行时取链投递组件（多中继动态拉取 download_link，规避静态 URL 检测）', en_US: 'Inline scripts contain the NOAH runtime link fetcher (it pulls download_link through several relays to dodge static URL checks)' },
  DSC_DOWNLOAD_REDIRECTOR: { zh_CN: '空白页用 JS/meta 自跳转下载参数地址、服务端直接分发二进制附件，属于银狐木马的「瞬间下载」中转页', en_US: 'A blank page that redirects itself to a parameterised download URL via JS or meta refresh, or a server that pushes a binary attachment directly — the Silver Fox “instant download” hop page' },
  DSC_RUNTIME_DOWNLOAD: { zh_CN: '内联脚本运行时从外部中继/配置动态拉取下载链接并创建隐藏锚点触发下载，与组件名/落地域名无关，通用识别此类投递手法', en_US: 'Inline scripts fetch the download link from an external relay or config at runtime and trigger a download from a hidden anchor; this is detected generically, regardless of the component name or landing domain' },
  DSC_DOMAIN_STRUCTURE: { zh_CN: '使用高风险后缀或含无语义随机字符串段', en_US: 'Uses a high-risk suffix or contains a random, meaningless label' },
  DSC_BRANDED_EXE: { zh_CN: '下载链接文件名含品牌词且为可执行/压缩包，银狐木马化正版软件投递', en_US: 'The downloaded filename contains a brand word and is an executable or archive — Silver Fox trojanising legitimate software' },
  DSC_BRANDED_SOFT_SITE: { zh_CN: '页面以某品牌软件名义提供下载。软件目录站/工具站的正常业态，仅作堆叠时的辅助弱信号', en_US: 'The page offers downloads under a branded product\'s name. Normal for software catalogues and tool sites; only a weak supporting signal when stacked' },
  DSC_BAD_PAYLOAD_NAME: { zh_CN: '下载链接文件名命中已知银狐木马化安装包、或样本静态分析确认的 IOC', en_US: 'The downloaded filename matches a known Silver Fox trojanised installer, or an IOC confirmed by static sample analysis' },
  DSC_PAYLOAD_NAME_PATTERN: { zh_CN: '下载文件名与 Windows 系统进程同名、双扩展名伪装、纯随机串或中文诱饵命名（正规站不会出现的命名形态）', en_US: 'The filename mimics a Windows system process, hides a double extension, is a random string or uses a Chinese lure name — naming that legitimate sites never ship' },
  DSC_PASSWORD_ARCHIVE: { zh_CN: '网盘/压缩包分发并附解压密码，规避杀软查杀', en_US: 'Distributed through a netdisk or archive with an unzip password to slip past antivirus' },
  DSC_LURE_THEME: { zh_CN: '页面含税务稽查/补贴/违规记录等银狐高频投递主题，且含下载入口', en_US: 'The page uses frequent Silver Fox lures (tax audit, subsidies, violation records) and offers a download entry' },
  DSC_FAKE_UPDATE: { zh_CN: '页面含"版本过低/请更新插件"等伪造更新诱导，疑似银狐手法', en_US: 'The page shows fake update lures such as "your version is outdated / please update the plugin" — a likely Silver Fox trick' },
  DSC_FRIENDLY_LINKS: { zh_CN: '页脚友情链接区块含≥3个与本站品牌无关的大牌外链，疑似批量模板站/钓鱼伪装', en_US: 'The footer link block holds three or more big-brand links unrelated to this site — likely a bulk template site or a phishing disguise' },
  DSC_DOUBLE_EXT: { zh_CN: '下载链接使用 .pdf.exe 等双扩展名伪装成文档/压缩包', en_US: 'The download link uses a double extension such as .pdf.exe to look like a document or archive' },
  DSC_JS_VOID_DOWNLOAD: { zh_CN: '≥2 个「下载」按钮用 javascript:void(0)/# 占位，真实地址运行时才写入；需叠加脚本集中下载地址/运行时取链/域名仿冒才计分', en_US: 'Two or more “download” buttons use javascript:void(0) or # placeholders and the real URL is written at runtime; scored only together with a central download URL, runtime link fetching or domain impersonation' },
  DSC_SCRIPTED_DOWNLOAD: { zh_CN: '脚本内定义全局下载地址变量（GLOBAL_DOWNLOAD_URL 等），全站按钮共用一个不带文件名的下载端点', en_US: 'Scripts define a global download URL (GLOBAL_DOWNLOAD_URL and the like) so every button on the site shares one endpoint with no filename' },
  DSC_SHARED_PACKAGE: { zh_CN: '同一个 .zip/.exe 被 ≥3 个不同平台标签的下载按钮指向，正规分发不会用同一个包冒充多个平台的产品', en_US: 'The same .zip/.exe is offered by three or more platform-labelled buttons; legitimate distribution never ships one package as several platforms\' product' },
  DSC_HREF_REWRITE: { zh_CN: '≥2 个「下载」链接的 href 在加载后被脚本从占位值改写为真实地址（点击前才确定投递目标）', en_US: 'Two or more download hrefs are rewritten from placeholders to real addresses after load, so the target is only decided at click time' },
  DSC_BRAND_OFFICIAL_CLAIM: { zh_CN: '域名仿冒某品牌，且页面同时以「官方网站/官方下载」身份自居', en_US: 'The domain impersonates a brand while the page presents itself as the official site or official download' },
  DSC_ICP_FORMAT: { zh_CN: '页面展示的备案号不符合法定格式（省份缩写非法、流水号过短、全同数字或顺子），疑似伪造/占位（权威库确认有备案时不判）', en_US: 'The ICP number shown does not follow the legal format (invalid province code, too-short serial, all-same or sequential digits) — likely forged or a placeholder (not flagged when the authoritative registry confirms a filing)' },
  DSC_BLACKHAT_FINGERPRINT: { zh_CN: '页面引用 adseo.com.cn（黑产 SEO 站群）或 noah 域名的 /api.php（银狐系取链后端）等已知灰产基础设施', en_US: 'The page references known grey-market infrastructure such as adseo.com.cn (an SEO spam network) or /api.php on noah domains (the Silver Fox link-fetching backend)' },
  DSC_ANTI_DEVELOPER: { zh_CN: 'debugger 死循环、禁用右键、拦截 F12 等阻止用户审查页面的脚本；需本页有下载入口或域名仿冒才计分', en_US: 'Scripts that fight inspection (debugger loops, blocked context menu, F12 interception); scored only when the page offers a download entry or impersonates a domain' },
  // ── 名单判定（LIST_*）：六类名单 + 三层例外 ──
  LBL_LIST_CLOUD_BLACK: { zh_CN: '云端黑名单', en_US: 'Cloud blocklist' },
  LIST_CLOUD_BLACK_DETAIL: { zh_CN: '该域名在云端恶意域名黑名单中，已强制判定为危险并拦截。', en_US: 'This domain is on the cloud malicious-domain blacklist. It has been forced to "danger" and blocked.' },
  LBL_LIST_BUILTIN_BLACK: { zh_CN: '扩展内置黑名单', en_US: 'Built-in blocklist' },
  LIST_BUILTIN_BLACK_DETAIL: { zh_CN: '该域名在扩展内置的恶意域名黑名单中，已强制判定为危险并拦截。', en_US: 'This domain is on the extension\'s built-in malicious-domain blacklist. It has been forced to "danger" and blocked.' },
  LBL_LIST_CUSTOM_BLACK: { zh_CN: '自定义黑名单', en_US: 'Custom blocklist' },
  LIST_CUSTOM_BLACK_DETAIL: { zh_CN: '该域名在自定义恶意域名黑名单中，已强制判定为危险并拦截。', en_US: 'This domain is on your custom malicious-domain blacklist. It has been forced to "danger" and blocked.' },
  LBL_LIST_CLOUD_WHITE: { zh_CN: '云端白名单', en_US: 'Cloud allowlist' },
  LIST_CLOUD_WHITE_DETAIL: { zh_CN: '该域名在云端信任域名白名单中，未进入评分引擎。', en_US: 'This domain is on the cloud trusted-domain whitelist. It never enters the scoring engine.' },
  LBL_LIST_BUILTIN_WHITE: { zh_CN: '扩展内置白名单', en_US: 'Built-in allowlist' },
  LIST_BUILTIN_WHITE_DETAIL: { zh_CN: '该域名在扩展内置的信任域名白名单中，未进入评分引擎。', en_US: 'This domain is on the extension\'s built-in trusted-domain whitelist. It never enters the scoring engine.' },
  LBL_LIST_CUSTOM_WHITE: { zh_CN: '自定义白名单', en_US: 'Custom allowlist' },
  LIST_CUSTOM_WHITE_DETAIL: { zh_CN: '该域名在自定义信任域名白名单中，未进入评分引擎。', en_US: 'This domain is on your custom trusted-domain whitelist. It never enters the scoring engine.' },
  LBL_LIST_CLOUD_BLACK_PATH: { zh_CN: '云端黑名单（链接级）', en_US: 'Cloud blocklist (link level)' },
  LIST_CLOUD_BLACK_PATH_DETAIL: { zh_CN: '该页面链接命中云端黑名单的路径条目，已强制判定为危险并拦截。', en_US: 'This page\'s link matches a path entry on the cloud blacklist. It has been forced to "danger" and blocked.' },
  LBL_LIST_CLOUD_WHITE_PATH: { zh_CN: '云端白名单（链接级）', en_US: 'Cloud allowlist (link level)' },
  LIST_CLOUD_WHITE_PATH_DETAIL: { zh_CN: '该页面链接命中云端白名单的路径条目，未进入评分引擎（同站其它链接照常检测）。', en_US: 'This page\'s link matches a path entry on the cloud whitelist. It never enters the scoring engine (other links on the same site are still checked).' },
  LBL_LIST_CLOUD_EXCEPTION: { zh_CN: '云端例外', en_US: 'Cloud exception' },
  LIST_CLOUD_EXCEPTION_DETAIL: { zh_CN: '该域名命中云端下发的例外规则，已跳过拦截（即使同时命中云端黑名单）。', en_US: 'This domain matches an exception rule published by the cloud service, so blocking was skipped (even if it is also on the cloud blacklist).' },
  LBL_LIST_BUILTIN_EXCEPTION: { zh_CN: '扩展内置例外', en_US: 'Built-in exception' },
  LIST_BUILTIN_EXCEPTION_DETAIL: { zh_CN: '该域名在扩展内置的例外名单中，已跳过拦截（可推翻扩展内置黑名单，但云端黑名单仍然优先）。', en_US: 'This domain is on the extension\'s built-in exception list, so blocking was skipped (this overrides the built-in blacklist, but the cloud blacklist still takes priority).' },
  LBL_LIST_CUSTOM_EXCEPTION: { zh_CN: '自定义例外', en_US: 'Custom exception' },
  LIST_CUSTOM_EXCEPTION_DETAIL: { zh_CN: '该域名在自定义例外名单中，已跳过拦截（可推翻自定义黑名单，但云端与内置黑名单仍然优先）。', en_US: 'This domain is on your custom exception list, so blocking was skipped (this overrides your custom blacklist, but the cloud and built-in blacklists still take priority).' },
  // ── 通配写法说明（WILD_*）：设置页「关于 → 通配支持」 ──
  WILD_01: { zh_CN: '* 匹配同一级域名内的任意字符（不跨 .），? 匹配单个字符；`*.foo.com` 等价于 `foo.com`。', en_US: '* matches any characters within one domain label (it does not cross “.”), ? matches a single character; `*.foo.com` is equivalent to `foo.com`.' },
  WILD_02A: { zh_CN: '前导 `*.` 可与其它通配混用：`*.ab?.foo.com` = 「ab? 的任意子域」（含 ab1.foo.com 与 x.ab1.foo.com）。', en_US: 'A leading `*.` may be mixed with other wildcards: `*.ab?.foo.com` = “any subdomain of ab?” (including ab1.foo.com and x.ab1.foo.com).' },
  WILD_02B: { zh_CN: '前导 `*.` 后面不允许再出现通配符，此类条目会被丢弃。', en_US: 'A leading `*.` may not be followed by another wildcard; such entries are discarded.' },
  WILD_03A: {
    zh_CN: (p) => `顶级域可通配（\`*-brand-*.*\`），但除 TLD 外至少有一个标签需保留 ${p.p0} 个字面字符，否则丢弃。`,
    en_US: (p) => `Top-level wildcards are allowed (\`*-brand-*.*\`), but at least one label other than the TLD must keep ${p.p0} literal characters, otherwise the entry is discarded.`,
  },
  WILD_03B: { zh_CN: '顶级域不可通配：`foo.*`、`*.*`、`*-brand-*.*` 一律丢弃（需要按 TLD 逐条写）。', en_US: 'Top-level wildcards are not allowed: `foo.*`, `*.*` and `*-brand-*.*` are all discarded (write them per TLD instead).' },
  WILD_04: { zh_CN: 'TLD 位的 `*` 还包含多级后缀（`com.cn` / `co.uk` / `com.hk`），所以 `*.*deepseek-*.*` 能覆盖 `app.vip-deepseek-offical.com.cn`；其它位置的 `*` 仍不跨 `.`。', en_US: 'A `*` in the TLD position also covers multi-level suffixes (`com.cn` / `co.uk` / `com.hk`), so `*.*deepseek-*.*` covers `app.vip-deepseek-offical.com.cn`; `*` elsewhere still does not cross “.”.' },
  WILD_05A: { zh_CN: '`*` 可跨标签匹配（等价 `.*`）。', en_US: '`*` may cross labels (equivalent to `.*`).' },
  WILD_05B: { zh_CN: '`*` 不跨标签，跨级要显式多写一段。', en_US: '`*` does not cross labels; write one more segment explicitly to cross levels.' },
};
