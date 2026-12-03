/*
 * src/data/blacklist-catalog.js —— 内置黑名单目录 + 内置「黑名单例外」
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 2495-2511 / 2544-2560 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// ---------- 黑名单目录 ----------
const BLACKLIST_CATALOG = [
  ['恶意投递站', [
    ['仿冒下载站', 'chrome-china.net appsl-360.com app-360weishi.com.cn deepvseek.com.cn qissmusic.com.cn ggfanyi.com', '仿 Chrome / 仿 360 / 仿 DeepSeek / 仿音乐平台 / 仿谷歌翻译'],
    ['载荷 CDN', 'coreapps.cc oentvu8xii.com', '跳转分发 .zip 木马安装包 / 下载中转页'],
    ['APT-Q-27 C2', 'jackadmin1.cn jackadmin2.cn jackadmin3.cn jackadmin4.cn jackadmin5.cn jackbank1.cn jackbank2.cn jackbank3.cn jackbank4.cn jackbank5.cn', '银行木马 C2 面板 / 欺诈页'],
  ]],
  ['钓鱼与恶意 AI 站', [
    ['仿冒 B 站', 'net-bcutbilibili.com.cn', ''],
    ['恶意 AI 站', 'chat.51mitu.com 108ai.com', '多次举报的 AI 钓鱼站'],
    ['随机子域投递', '88vyvwbt.qpefh.com abi04.8msg8.com es.wlygrowth.com', '随机子域投递 / C2 / 落地页'],
  ]],
  ['历史收录', [
    ['综合', 'wy-mmusic.com.cn', '早期用户上报'],
  ]],
];

// ---------- 内置「黑名单例外」（2026-11-23）----------
// 三层例外中的第二层，判定优先级（自高到低）：
//   ① 云端例外  ② 云端黑名单  ③ 内置例外  ④ 内置黑名单  ⑤ 用户例外  ⑥ 用户自定义黑名单
// 语义：命中本表的主机名，即便同时命中**内置黑名单**也放行；但**不能**推翻云端黑名单
//   （云端黑名单是远端可变数据，优先级更高；要推翻它只能用云端例外，由作者在云端下发）。
// 用途：内置黑名单（BLACKLIST_CATALOG）里出现「误伤已知正规站」的硬冲突时，把它写在这里，
//   随发版一起生效，不必等云端下发。日常为空数组即为「当前没有已知冲突」。
// 写法与内置白名单一致：精确主机名或子域后缀；可写 `*` / `?`（护栏同 builtinWhite）：
//   `*` 只吃同一标签内的字符，`?` 吃单个非点字符，`*.foo.com` 归一为后缀条目，
//   TLD 位禁通配（`*.com` 不生效）。条目会在 analyzer 里编译成与黑名单同构的匹配表。
const EXCEPTION_DOMAINS = [
  // 例：'download.example-official.com',
];

// 域名 → { cat, item }（精确或父域命中）；未收录返回 null。
// ⚠️ 通配条目在本索引里只是一个字面 key，实际命中的子域查不到分类（返回 null）。
//   这是有意的：分类只用于设置页展示与误报排查，通配条目本身没有「唯一品牌归属」。

export { BLACKLIST_CATALOG, EXCEPTION_DOMAINS };