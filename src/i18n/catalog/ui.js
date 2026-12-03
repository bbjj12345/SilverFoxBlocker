/*
 * src/i18n/catalog/ui.js —— 页面内浮层 / 横幅的界面文案（UI_*）
 *
 * 与 catalog/facts.js 的区别：
 *   facts.js 是**判定依据**（领域层产出的事实码，随评分逻辑变）；
 *   本表是**界面文案**（浮层标题、按钮、脚注，随版式变）。两者生命周期不同，
 *   混在一张表里会让「改一次按钮文案」看起来像「动了判定逻辑」。
 *
 * 与 ui/i18n-en.js 的关系：
 *   那份表是「中文原句 → 英文」的**事后翻译字典**（DOM 遍历替换）。
 *   ADR-2 判定那条路是病灶（拼好的串永远匹配不到，带变量的句子一定漏翻）。
 *   本表把同一批句子的两种语言**并列存放**，渲染时一次性生成正确语言，
 *   英文值逐字取自那份字典，所以切到英文后的界面文字与原来一致。
 *
 * 值可以是字符串（无变量）或函数 (p) => string（有变量）。
 * 函数模板收到的 p 已经过 narrate 递归求值，外部可控的值由调用方先 escapeHtml。
 */

export const UI_TEXT = {
  // ── 主拦截浮层（danger） ──
  UI_WARN_TITLE: { zh_CN: '检测到高风险站点', en_US: 'High-risk site detected' },
  UI_WARN_SUB: {
    zh_CN: (p) => '当前站点 <b>' + p.host + '</b> 命中 ' + p.n + ' 项风险特征（风险分 ' + p.score + ' / 阈值 ' + p.threshold + '）。' +
      '<br>为了保障您的安全，已自动禁用本页所有下载入口。',
    en_US: (p) => 'This site <b>' + p.host + '</b> matched ' + p.n + ' risk signals (risk score ' + p.score + ' / threshold ' + p.threshold + ').' +
      '<br>For your safety, every download entry on this page has been disabled.'
  },
  UI_WARN_ADD_BLACKLIST: { zh_CN: '添加到自定义恶意域名黑名单', en_US: 'Add to custom malicious-domain blocklist' },
  UI_WARN_LEAVE: { zh_CN: '离开此网站', en_US: 'Leave this site' },
  // 「（不推荐）」单独成行：卡片宽度随视口变化，自然折行可能把它和「继续」挤在同一行
  UI_WARN_CONTINUE: { zh_CN: '（不推荐）<br>继续访问，仍拦截下载', en_US: '(not recommended)<br>Continue anyway (downloads stay blocked)' },
  UI_WARN_CORRECT: { zh_CN: '访问正确的页面', en_US: 'Open the correct page' },
  UI_WARN_FOOT: {
    zh_CN: '银狐木马及流氓软件常通过仿冒官网分发加载器，请勿轻易放行下载。' +
      '<br>若已安装 IDM、迅雷等第三方下载器，请临时关闭其对浏览器下载功能的接管，以免其绕过扩展拦截，直接抓取链接并开始下载。',
    en_US: 'Silver Fox trojans and unwanted software are often spread through fake official sites. Do not allow downloads casually.' +
      '<br>If a third-party downloader such as IDM or Xunlei is installed, temporarily turn off its takeover of browser downloads — otherwise it grabs the link and starts downloading without passing through the extension\'s block.'
  },

  // ── 二次确认（点「继续访问」之后） ──
  UI_CC_TITLE: { zh_CN: '二次确认', en_US: 'Confirm again' },
  UI_CC_SUB: {
    zh_CN: (p) => '你确定要访问 <b>' + p.host + '</b> 吗？<br>该站点已被判定为高风险站点。关闭警告后我们仍会拦截下载，但页面本身可能包含钓鱼表单或恶意脚本。',
    en_US: (p) => 'Are you sure you want to visit <b>' + p.host + '</b>?<br>This site is rated high-risk. Downloads stay blocked after you close this warning, but the page itself may contain phishing forms or malicious scripts.'
  },
  UI_CC_BACK: { zh_CN: '返回', en_US: 'Back' },
  UI_CC_GO: { zh_CN: '仍然继续', en_US: 'Continue anyway' },
  UI_CC_FOOT: {
    zh_CN: '强烈建议点击「离开此网站」返回安全页面。如确需访问，请务必不要在此页面输入任何账号密码或下载文件。',
    en_US: 'We strongly recommend clicking Leave this site to go back to a safe page. If you really must continue, do not enter any password or download anything here.'
  },

  // ── 顶部横幅（已禁用 N 个入口 / 完全放行） ──
  UI_BANNER_TEXT: { zh_CN: (p) => '🛡 SilverFoxBlocker：已禁用本页 <b id="sf-bcount">' + p.n + '</b> 个下载/跳转入口', en_US: (p) => '🛡 SilverFoxBlocker: disabled <b id="sf-bcount">' + p.n + '</b> download / link entries on this page' },
  UI_BANNER_RELEASE: { zh_CN: '我已知晓风险，完全放行', en_US: 'I understand the risk — allow everything' },
  UI_BANNER_CLOSE: { zh_CN: '✕', en_US: '✕' },
  UI_RELEASE_CONFIRM_TEXT: {
    zh_CN: '⚠️ 确认完全放行？放行后本页所有下载入口将不再受 SilverFoxBlocker 保护。',
    en_US: '⚠️ Allow everything? After that, no download entry on this page is protected by SilverFoxBlocker.'
  },
  UI_RELEASE_CONFIRM_OK: { zh_CN: '确认放行', en_US: 'Allow everything' },
  UI_RELEASE_CONFIRM_CANCEL: { zh_CN: '再想想', en_US: 'Not now' },
  // ── 下载被拦弹窗（overlay-download） ──
  UI_DL_TITLE: { zh_CN: '下载已被拦截', en_US: 'Download blocked' },
  UI_DL_SUB: {
    zh_CN: (p) => 'SilverFoxBlocker 已阻止来自 <b>' + p.host + '</b> 的可疑下载文件。该站点被判定为高风险站点，下载此文件可能使您的设备暴露在风险中。',
    en_US: (p) => 'SilverFoxBlocker blocked a suspicious download from <b>' + p.host + '</b>. This site is rated high-risk; downloading this file may expose your device to risk.'
  },
  UI_DL_KEEP: { zh_CN: '保持拦截', en_US: 'Keep blocked' },
  UI_DL_ALLOW: { zh_CN: '仍要下载', en_US: 'Download anyway' },
  UI_DL_FOOT: { zh_CN: '仅当您明确信任该文件来源时才选择「仍要下载」。', en_US: 'Only choose Download anyway if you explicitly trust the source of the file.' },
  UI_DL_FOOT_WARN: {
    zh_CN: '若已安装第三方下载器，请优先在下载器中取消该任务；若点击「仍要下载（继续下载）」，则浏览器接管下载任务，会导致本次下载两个相同文件。',
    en_US: 'If a third-party downloader is installed, cancel the task there first. Clicking Download anyway / Resume hands the task to the browser and you will end up with two copies of the same file.'
  },
  UI_DL_FOOT_MGR: {
    zh_CN: 'IDM / 迅雷 / NDM / FDM 等会在点击瞬间就抓取链接并由原生进程下载，本扩展拦不住它们；「保持拦截」只阻止浏览器这一路。',
    en_US: 'IDM / Xunlei / NDM / FDM grab the link the moment you click and download in a native process; the extension cannot stop them, and Keep blocked only covers the browser\'s own path.'
  },

  // ── 下载器扩展绕过浏览器时的询问 ──
  UI_EXT_TITLE: { zh_CN: '已拦截可疑下载（下载器扩展）', en_US: 'Suspicious download blocked (downloader extension)' },
  UI_EXT_SUB: {
    zh_CN: (p) => '检测到已安装的下载器扩展（如迅雷 / IDM 等）试图绕过浏览器，直接抓取来自 <b>' + (p.host || '未知站点') + '</b> 的 ' +
      (p.fn ? '<b>' + p.fn + '</b>' : '一个可执行/压缩文件') +
      '。<br>此类“绕过浏览器”的下载不受浏览器安全机制约束，SilverFoxBlocker 已将其拦截。',
    en_US: (p) => 'A downloader extension (Xunlei / IDM etc.) tried to bypass the browser and grab ' +
      (p.fn ? '<b>' + p.fn + '</b>' : 'an executable or archive file') +
      ' from <b>' + (p.host || 'unknown site') + '</b>.<br>Downloads that bypass the browser are not covered by the browser\'s safety checks, so SilverFoxBlocker blocked it.'
  },
  UI_EXT_KEEP: { zh_CN: '保持拦截', en_US: 'Keep blocked' },
  UI_EXT_ALLOW: { zh_CN: '我信任此文件，放行', en_US: 'I trust this file — allow it' },
  UI_EXT_FOOT: { zh_CN: '仅当您明确信任该文件来源时才放行；放行后本次下载将重新发起。', en_US: 'Only allow this if you explicitly trust the source of the file; the download will be restarted.' },

  // ── 系统通知（交给后台创建原生 toast，文案在页面侧生成） ──
  UI_NOTIFY_TITLE: { zh_CN: '⚠️ SilverFoxBlocker：发现高风险站点', en_US: '⚠️ SilverFoxBlocker: high-risk site found' },
  UI_NOTIFY_MSG: {
    zh_CN: (p) => '检测到 ' + p.host + ' 为高风险站点，疑似钓鱼或流量落地页，已弹出页面警告并禁用下载/跳转链接。',
    en_US: (p) => 'Detected that ' + p.host + ' is a high-risk site, likely a phishing or traffic-landing page. A warning was shown and download / link entries were disabled.'
  },
  // ── 情报横幅（intel-banner） ──
  // 这三组原来靠「逐段过 __sfT」拼英文，结果是 `VT rated This URL Rated malicious or risky`
  // 这类半英半拼的中式英文；改成整句模板后语序由各语言自己决定。
  UI_IB_TARGET_URL: { zh_CN: '该网址', en_US: 'this URL' },
  UI_IB_TARGET_HOST: { zh_CN: '该域名', en_US: 'this domain' },
  UI_IB_MAL: {
    zh_CN: (p) => p.name + '已将' + p.target + '判定为恶意或存在风险',
    en_US: (p) => p.name + ' rated ' + p.target + ' as malicious or risky'
  },
  // 软判定源（如 Google Safe Browsing）必须用「疑似/可能」限定词，不得断言不安全
  UI_IB_SOFT: {
    zh_CN: (p) => p.name + '疑似将' + p.target + '标记为存在风险（仅供参考）',
    en_US: (p) => p.name + ' may have flagged ' + p.target + ' as risky (for reference only)'
  },
  UI_IB_SCORE: {
    zh_CN: (p) => p.base + '，评分 ' + p.score + '/' + p.max,
    en_US: (p) => p.base + ' (score ' + p.score + '/' + p.max + ')'
  },
  UI_IB_KNOW: { zh_CN: '知道了', en_US: 'Got it' },
  UI_IB_DETAIL: { zh_CN: '详情', en_US: 'Details' },
  UI_IB_COLLAPSE: { zh_CN: '收起', en_US: 'Hide' },
  UI_IB_ADVICE: { zh_CN: '请保持谨慎，不要点击来路不明的链接', en_US: 'Stay careful and do not click links from unknown sources' },
  UI_IB_GSB_NOTE: {
    zh_CN: '数据由 Google Safe Browsing 提供，Google 不保证该判定的可靠性与准确性，本扩展亦无法保证，请自行判断。',
    en_US: 'This verdict comes from Google Safe Browsing. Google does not guarantee its reliability or accuracy, and neither can this extension — use your own judgement.'
  },
  // VT 引擎明细：引擎名 + 等级 + 类别，例「Kaspersky 顶级引擎 Phishing」
  UI_VT_TIER_TOP: { zh_CN: '顶级引擎', en_US: 'Top engine' },
  UI_VT_TIER_SECOND: { zh_CN: '二级引擎', en_US: 'Second-tier engine' },
  UI_VT_TIER_NICHE: { zh_CN: '小众引擎', en_US: 'Niche engine' },
  UI_VT_TIER_OTHER: { zh_CN: '未分级引擎', en_US: 'Unrated engine' },
  UI_VT_CAT_MALICIOUS: { zh_CN: '恶意', en_US: 'Malicious' },
  UI_VT_CAT_SUSPICIOUS: { zh_CN: '可疑', en_US: 'Suspicious' },
  UI_VT_CAT_DETECTED: { zh_CN: '检出', en_US: 'detected' },
  UI_VT_ENGINE_UNKNOWN: { zh_CN: '未知引擎', en_US: 'Unknown engine' },
  // ── 页面内提示条（hint-bar） ──
  UI_HINT_WARN: {
    zh_CN: (p) => '🛡 SilverFoxBlocker 提示：当前站点 <b>' + p.host + '</b> 存在可疑特征（风险分 ' + p.score + '），请谨慎点击任何下载链接。',
    en_US: (p) => '🛡 SilverFoxBlocker: this site <b>' + p.host + '</b> shows suspicious traits (risk score ' + p.score + '); be careful with any download link.'
  },
  UI_HINT_CLOSE: { zh_CN: '知道了', en_US: 'Got it' },
  UI_AZ_T1: {
    zh_CN: '为了您的安全，在分析结束前，我们默认不信任该页面。',
    en_US: 'For your safety this page is untrusted until the analysis finishes.'
  },
  UI_AZ_T2: {
    zh_CN: '分析期间本页的下载一律先被拦截（不依赖「自动拦截下载」开关）。分析通常 1–3 秒完成（最长约 10 秒）；判定安全后横幅自动消失、下载入口恢复，但刚才被拦下的下载不会自动重试，请重新点击一次；判定有风险则继续拦截并弹窗说明原因。',
    en_US: 'While the page is being analysed, every download here is blocked first (regardless of the auto-block setting). Analysis usually takes 1–3 seconds (about 10 at most). If the page is clean, the banner disappears and the download entries are restored, but a download that was already blocked is not retried automatically — click it once more. If the page is risky, blocking continues and a dialog explains why.'
  }
};
