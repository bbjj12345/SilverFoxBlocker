/*
 * src/data/trusted-hosts.js —— UGC 平台白名单 + 可信文件分发平台（下载黑名单护栏）
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 2575-2631 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// ============ UGC 平台白名单（仅跳过「域名仿冒」判定，其余规则照常运行）============
// 合入自 VirusDetector 的 TRUSTED_PLATFORMS（44 个），并补齐我们原有覆盖。
//
// 与 OFFICIAL_DOMAINS 的本质区别：
//   OFFICIAL_DOMAINS   → 完全豁免、早期退出、永不拦截（只放真正的品牌官网本体）
//   TRUSTED_PLATFORMS  → 只跳过「域名仿冒」这一条规则，其余检测（混淆脚本 / 沙箱探测 /
//                        木马安装包 / 双扩展名 / 网盘分发 / 诱饵话术…）全部照常运行
//
// 为什么必须区分：Wiki 农场、代码托管 Pages、静态托管 PaaS、博客平台这类站点，
// 子域由用户自由创建（如 wechat-download.vercel.app），因此
//   ① 子域名里出现品牌词是常态 → 不该判「域名仿冒」，否则海量合法页面误报；
//   ② 但页面内容完全不可信 → 银狐可白嫖免费 HTTPS 托管投递木马，绝不能整体豁免。
const TRUSTED_PLATFORMS = [
  // ---- Wiki 平台 ----
  'fandom.com', 'wikia.com', 'wikimedia.org', 'miraheze.org', 'wiki.gg', 'gamepedia.com',
  // ---- 代码托管 Pages ----
  'github.io', 'gitlab.io', 'bitbucket.io', 'sourceforge.io', 'codeberg.page',
  // ---- PaaS / 静态站点托管 ----
  'netlify.app', 'vercel.app', 'herokuapp.com', 'pages.dev', 'surge.sh', 'glitch.me',
  'onrender.com', 'fly.dev', 'workers.dev', 'deno.dev',
  // ---- 博客与内容平台 ----
  'medium.com', 'wordpress.com', 'blogger.com', 'blogspot.com', 'tumblr.com', 'hatenablog.com',
  'fc2.com', 'livejournal.com', 'typepad.com', 'substack.com', 'ghost.io', 'hashnode.dev', 'dev.to',
  // ---- 文档与知识库 ----
  'readthedocs.io', 'notion.site', 'gitbook.io',
  // ---- 建站 / 个人页 ----
  'weebly.com', 'wixsite.com', 'jimdo.com', 'strikingly.com', 'carrd.co', 'about.me', 'linktr.ee',
  // ---- 本项目补充（原先误放在 OFFICIAL_DOMAINS 的用户内容托管域）----
  'replit.app', 'repl.co', 'firebaseapp.com', 'web.app', 'codesandbox.io', 'stackblitz.com'
];

// ============ 可信文件分发平台（下载黑名单的「护栏」，禁止被自动拉黑）============
// 合入自 VirusDetector 的 TRUSTED_DOWNLOAD_HOSTS。用途与 TRUSTED_PLATFORMS 不同：
// 本表专供「下载黑名单」自动学习时做保护——用户在某个页面手动拦下一次下载后，
// 系统会把下载来源域自动拉黑并跨站复用；若来源恰好是 GitHub Releases / PyPI / 微软 CDN
// 这类共享分发平台，拉黑将连带误伤海量正常下载，因此这些域名一律禁止进入黑名单。
// 注意：这不等于「豁免」——命中这些平台的页面仍照常参与全部评分。
const TRUSTED_DOWNLOAD_HOSTS = [
  // 代码托管 Releases
  'github.com', 'gitlab.com', 'gitee.com', 'bitbucket.org', 'codeberg.org', 'githubusercontent.com',
  // 包管理器
  'npmjs.com', 'pypi.org', 'files.pythonhosted.org',
  // 开源托管
  'sourceforge.net', 'fosshub.com',
  // 大型厂商 CDN / 官方下载
  'microsoft.com', 'google.com', 'apple.com', 'mozilla.org', 'adobe.com', 'oracle.com', 'ibm.com', 'amazon.com',
  // 用户自定义可信域（2026-08-31 加，来自 B站网友反馈 / 同类 AI agent 误报）
  'LHW.pythonanywhere.com', // B站网友自建蓝奏云镜像站
  'lobsterai.youdao.com', // 有道 AI 龙虾（电脑 agent 工具，与 WorkBuddy 同类，误报豁免）
  // 操作系统官方源
  'ubuntu.com', 'debian.org', 'archlinux.org', 'fedoraproject.org', 'centos.org', 'opensuse.org',
  'docker.com', 'appimage.org',
  // 知名开源软件官方
  'videolan.org', 'libreoffice.org', 'gnu.org', 'apache.org', 'python.org', 'nodejs.org',
  'rust-lang.org', 'golang.org', 'nginx.org', 'mysql.com', 'postgresql.org'
];

export { TRUSTED_PLATFORMS, TRUSTED_DOWNLOAD_HOSTS };