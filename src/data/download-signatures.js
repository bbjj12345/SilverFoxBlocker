/*
 * src/data/download-signatures.js —— 木马化投递物文件名 / 可疑命名模式 / 可执行与压缩包扩展名
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 2637-2666 / 2856-2863 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// ============ 已知银狐「木马化投递物」文件名（硬编码：命中即强风险）============
// 来源：用户提交的银狐样本「只读静态分析」（未执行，仅提取字符串级 IOC）。
//   bzy.exe            → 内嵌 ProductName="A Great VPN" / CompanyName="NextVPN LLC"（假冒 A Great VPN 客户端木马）
//   shanlian_VPN_64.exe → 内嵌 FileDescription="闪连VPN Setup" / CompanyName="闪连VPN"（假冒「闪连 VPN」木马）
// 两者均为银狐（游蛇）典型的「木马化正版/诱导软件」投递：把流行工具（VPN/加速器/办公）重打包成带毒安装包，
// 经仿冒下载站或群聊话术分发。MV3 扩展无法读取下载字节，故以「文件名」这一稳定可观测特征作为拦截锚点。
// ⚠️ 仅比对小写规范化后的文件名；下载 URL 的查询串/片段已被剥离，避免误匹配路径。
const KNOWN_BAD_FILENAMES = [
  'bzy.exe',
  'shanlian_vpn_64.exe',
  'shanlian-vpn-64.exe',
  'shanlianvpn_64.exe',
  '闪连vpn setup.exe',
  '闪连vpn_setup.exe',
  '闪连vpn.exe',
  'a great vpn.exe',
  'agreatvpn.exe',
  'nextvpn.exe'
];

// 可疑下载文件名模式（仅作「中风险」提示，不直接强拦，避免误伤正常 VPN 官网）
// 锚定银狐「随机/仿冒品牌 + VPN/加速器」安装包命名规律，阈值收紧（必须含 vpn + setup/install 且为 exe）。
const SUSPICIOUS_DOWNLOAD_NAME_PATTERNS = [
  /_vpn_64\.exe$/i,
  /_vpn_32\.exe$/i,
  /vpn[_-]?setup\.exe$/i,
  /(setup|install).*vpn.*\.exe$/i,
  /vpn.*(setup|install).*\.exe$/i
];

// 强可疑可执行文件扩展名（一旦下载基本就是木马载体）
const EXEC_EXTENSIONS = ['exe', 'msi', 'scr', 'bat', 'cmd', 'com', 'pif', 'vbs', 'ps1', 'jar', 'lnk', 'cpl', 'wsf', 'hta', 'dll', 'sys'];
// 中风险压缩包扩展名（需结合其它信号才判危）
const ARCHIVE_EXTENSIONS = ['zip', 'rar', '7z', 'gz', 'tar', 'iso', 'img', 'tgz', 'bz2', 'xz', 'z', 'cab', 'arj', 'lzh', 'zst', 'apk'];

// JS 混淆 / 打包特征（基于网页代码分析）
// ⚠️ 通用规则（超长 hex 转义 / 大量 fromCharCode / 超长 atob base64）阈值已上调，
// 避免误伤 Vercel/Netlify/Next.js 等现代化站点压缩后的生产 JS、内联字体/图片/sourcemap。

export { KNOWN_BAD_FILENAMES, SUSPICIOUS_DOWNLOAD_NAME_PATTERNS, EXEC_EXTENSIONS, ARCHIVE_EXTENSIONS };