/*
 * ui/options/rescue/tools.js —— 「急救与工具」两屏的工具清单（纯数据，零逻辑）
 *
 * 2026-12-05 从 ui/options.js 的壳里搬出：URL 常量 + SF_RESCUE_TOOLS 表只被
 *   createRescue 消费，放在救援模块目录里，壳只 import 一次（外壳行数预算
 *   2200 也不该为「产品清单」付账）。
 * 改动方式没变：加一件工具 = 本表加一行 + 在 ui/options.html 放同 id 的节点，
 *   其余代码不用动；官网只给下载页的工具用外链，不进本表。
 */

// 360 系统急救箱官方下载直链。现为「备用直链」：点击按钮时会自动抓取
// 官网/软件宝库的最新 64 位独立版直链；仅当自动抓取失败时才回退到此处。
const RESCUE_DOWNLOAD_URL = 'https://dl.360safe.com/360c0mpkill_5.1.64.1289-0701.zip';

// 360 系统急救箱 WinPE 版（64 位）官方直链：与 KVRT / AdwCleaner 一样是「固定文件名地址」，
// 360 更新时原地替换文件，所以这条本身永远指向最新版，不需要探测版本号（官网 guide 页给的
// 就是这一条：down.360safe.com/SuperKillerWinPE64.zip；32 位版是 SuperKillerWinPE.zip）。
// 用途：系统已被破坏到无法正常启动时，在 WinPE 环境里解压运行 SuperKillerWinPE.exe 查杀。
export const RESCUE_360_PE_URL = 'https://down.360safe.com/SuperKillerWinPE64.zip';

// 火绒专杀工具（无签名版）官方下载直链（备用种子）。点击按钮时会自动探测火绒 CDN 的最新无签名版；
// 该工具可解除银狐木马对常规杀毒软件的打开限制；因无签名，Windows Defender 与安全下载检测会拦截——属正常现象，用户放行即可。
// 有签名版同样会被银狐类病毒拦截，故只提供无签名版。自动抓取失败时才回退到此种子直链。
const HRKILL_DOWNLOAD_URL = 'https://down7.huorong.cn/hrkill/hrkill_unsign-1.0.0.200.exe';

// Kaspersky Virus Removal Tool（KVRT）官方直链：固定地址、始终指向最新版，
// 所以不需要像 360 / 火绒那样去探测版本号（桌面 KVRT 目录里的 update_by_aria2.bat
// 抓的也是这一条）。每次点击都是「重新下载最新版」。
const KVRT_DOWNLOAD_URL = 'https://devbuilds.s.kaspersky-labs.com/kvrt/latest/full/kvrt.exe';

// AdwCleaner 官方 release 直链：与 KVRT 一样是「固定地址、始终指向最新版」，
// 所以不需要探测版本号，每次点击都是重新下载最新版。该地址取自
// D:\Users\18926\Desktop\AdwCleaner\update_by_aria2.bat 的 DOWNLOAD_URL。
// ⚠️ URL 末段是 "adwcleaner?channel=release"，不能直接拿来当文件名：
//    必须用 filename:'adwcleaner.exe'（脚本里 aria2 的 -o 参数也是这个名字）。
const ADWCLEANER_DOWNLOAD_URL = 'https://adwcleaner.malwarebytes.com/adwcleaner?channel=release';

// Microsoft Safety Scanner（msert.exe）：微软只给「下载页 + fwlink」，真正的文件在
// definitionupdates.microsoft.com 上，地址带版本号（…/msert.exe?packageType=Scanner&packageVersion=1.465.39.0&arch=amd64）。
// 2026-12-11 修正：**不再让浏览器去下 fwlink** —— 那次 302 在部分网络（代理 / 下载器接管）下
// 直接「点了没反应」，浏览器与 IDM 都不动。现在改成后台先把 fwlink 跟到底、拿到带版本号的
// CDN 直链，再按直链下载；下面这条就是「解析失败时」的兜底直链（32 位由 arch=x86 得到）。
// 注意：msert.exe 下载后 10 天失效，每次都该重新下载（见卡片说明）。
// 这套流程与桌面脚本 D:\Users\18926\Desktop\1\update_msert.py 一致（它也是先抓页面再取地址）。
const MSERT_DIRECT_FALLBACK = 'https://definitionupdates.microsoft.com/packages/content/msert.exe?packageType=Scanner&packageVersion=1.465.39.0&arch=amd64';
const MSERT_DIRECT_FALLBACK_X86 = 'https://definitionupdates.microsoft.com/packages/content/msert.exe?packageType=Scanner&packageVersion=1.465.39.0&arch=x86';

// Trellix Stinger：官方把「同意条款 → 下载」包在 www.trellix.com/downloads/free-tools/terms-of-use/?url=…
// 后面，但 downloadcenter.trellix.com 上的 stinger64.exe / stinger32.exe 本身就是公开的固定文件地址，
// 所以 2026-12-11 起按「固定直链」处理（点按钮直接下载），条款页只作为明文链接留在卡片里。
const STINGER_64_URL = 'https://downloadcenter.trellix.com/products/mcafee-avert/Stinger/stinger64.exe';
const STINGER_32_URL = 'https://downloadcenter.trellix.com/products/mcafee-avert/Stinger/stinger32.exe';

// 急救 / 清除工具的 DOM 映射，供下载与复制直链共用。
// direct:true = 直链固定，点按钮直接下载，不经后台探测（见 sfRescueDownload）。
// filename（可选）= chrome.downloads 保存时使用的文件名，URL 末段不是文件名时必须指定。
// ★ 2026-12-05：「其他急救工具」子页复用**本表**与 createRescue 的整套逻辑；下一轮加一件工具
//   ＝本表加一行 + 在 #mertools 里放同 id 的节点，本文件其它地方不用改。
//   mt* 七件都是「官方直接给文件地址」的（direct：地址本身就是最新版，没有版本号可探测）；
//   2026-12-11 起多一件需要探测的（MSS，direct:false）——见文件末尾 mtMsert 那一行的注释。
//   Ventoy / FirPE / Dr.Web CureIt! 只有下载页，不进本表 —— 它们的右侧是普通外链，点了开官网，
//   扩展侧既不发请求也不下载 HTML。
export const SF_RESCUE_TOOLS = {
  '360': { btn: 'rescueBtn', url: 'rescueUrl', fallback: RESCUE_DOWNLOAD_URL, store: 'rescue360Url', direct: false },
  hrkill: { btn: 'hrkillBtn', url: 'hrkillUrl', fallback: HRKILL_DOWNLOAD_URL, store: 'hrkillUrl', direct: false },
  kvrt: { btn: 'kvrtBtn', url: 'kvrtUrl', fallback: KVRT_DOWNLOAD_URL, store: 'kvrtUrl', direct: true },
  adwcleaner: { btn: 'adwBtn', url: 'adwUrl', fallback: ADWCLEANER_DOWNLOAD_URL, store: 'adwcleanerUrl', direct: true, filename: 'adwcleaner.exe' },
  // 「其他急救工具」七件：官方直接给文件地址，属固定直链，点按钮即下载。
  // 官网只给下载页的三件（Ventoy / FirPE / Dr.Web CureIt!）不进本表 —— 它们用普通外链。
  mtKrd: { btn: 'mtKrdBtn', url: 'mtKrdUrl', fallback: 'https://rescuedisk.s.kaspersky-labs.com/latest/krd.iso', store: 'mtKrdUrl', direct: true },
  mtLiveDisk: { btn: 'mtLiveDiskBtn', url: 'mtLiveDiskUrl', fallback: 'https://cdn-download.drweb.com/pub/drweb/livedisk/drweb-livedisk-900-cd.iso', store: 'mtLiveDiskUrl', direct: true },
  mtQax: { btn: 'mtQaxBtn', url: 'mtQaxUrl', fallback: 'https://dl.qianxin.com/tools/QaxVirusRemoval2X.zip', store: 'mtQaxUrl', direct: true },
  mtEset: { btn: 'mtEsetBtn', url: 'mtEsetUrl', fallback: 'https://download.eset.com/com/eset/tools/online_scanner/latest/esetonlinescanner.exe', store: 'mtEsetUrl', direct: true },
  mtFsecure: { btn: 'mtFsecureBtn', url: 'mtFsecureUrl', fallback: 'https://download.sp.f-secure.com/tools/F-SecureOnlineScanner.exe', store: 'mtFsecureUrl', direct: true },
  mtHitman: { btn: 'mtHitmanBtn', url: 'mtHitmanUrl', fallback: 'https://download.sophos.com/endpoint/clients/HitmanPro_x64.exe', store: 'mtHitmanUrl', direct: true },
  // 2026-12-05：Emsisoft Emergency Kit（EEK）—— 官方给的是固定文件名地址，属固定直链。
  // 注意它是**便携版安装包**（不是杀毒软件安装程序），解压即用，故仍按「按需扫描器」归类。
  mtEek: { btn: 'mtEekBtn', url: 'mtEekUrl', fallback: 'https://dl.emsisoft.com/EmsisoftEmergencyKit.exe', store: 'mtEekUrl', direct: true },
  // 2026-12-11：Microsoft Safety Scanner —— direct:false（要点一次后台抓取：页面 → fwlink → 跟到 CDN 直链）。
  // filename 必须显式给：直链末段是 "msert.exe?packageType=…"，不能直接当文件名。
  // mtMsert32 只是「明文显示 / 点击复制」的 32 位直链，没有按钮（btn 留空 → 不绑点击）。
  mtMsert: { btn: 'mtMsertBtn', url: 'mtMsertUrl', fallback: MSERT_DIRECT_FALLBACK, store: 'mtMsertUrl', direct: false, filename: 'msert.exe' },
  mtMsert32: { btn: '', url: 'mtMsert32Url', fallback: MSERT_DIRECT_FALLBACK_X86, store: 'mtMsert32Url', direct: true, filename: 'msert.exe' },
  // 2026-12-11：Trellix Stinger —— 官方的 downloadcenter 直链是固定文件名地址，按 direct 处理（点按钮直接下载）。
  mtStinger: { btn: 'mtStingerBtn', url: 'mtStingerUrl', fallback: STINGER_64_URL, store: 'mtStingerUrl', direct: true, filename: 'stinger64.exe' },
  mtStinger32: { btn: '', url: 'mtStinger32Url', fallback: STINGER_32_URL, store: 'mtStinger32Url', direct: true, filename: 'stinger32.exe' },
  // 2026-12-20：Gridinsoft Trojan Killer —— 官方固定安装包直链（中文安装包），按钮直接下载，直链明文显示可复制。
  mtGridinsoft: { btn: 'mtGridinsoftBtn', url: 'mtGridinsoftUrl', fallback: 'https://gridinsoft.com/api/download/GTKSetup-zh.exe', store: 'mtGridinsoftUrl', direct: true, filename: 'GTKSetup-zh.exe' }
};
