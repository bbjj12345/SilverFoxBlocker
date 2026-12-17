/*
 * src/data/correct-site-catalog.js —— 「访问正确的页面」官网映射目录（CORRECT_DOMAIN_MAP 的唯一来源）
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 381-2202 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// ============ 「访问正确的页面」官网映射（2026-11-12）============
// 用途：拦截浮层上的「访问正确的页面」按钮，把用户送到被仿冒品牌的**真实官网**。
//   被拦的是仿冒域（huorongsafe.com.cn 这类），它永远不在白名单里，因此不能用白名单反查；
//   只能反过来做「品牌词 → 官网」的映射：从被拦主机名里认出品牌，再给出该品牌的官网。
//
// 结构：CORRECT_SITE_CATALOG = [ [大类, [ [产品名, 品牌词, 正确域名, 备注], … ]], … ]
//   · 产品名  —— 只给人看（说明页标题用它，用于维护与排查）
//   · 品牌词  —— 空格分隔，可多个；**小写 ASCII 片段**，命中主机名即认为「这是该品牌」
//   · 正确域名 —— 必须是一个真实可达的官网主机名（不带协议 / 路径）
//   · 备注    —— 同品牌的其它官方域名、验证结论、⚠️ 存疑项（存疑项同时记在 rules/.README.md）
//
// ★ 2026-11-18：第三个字段升级为「可写多个站点」，三种写法都合法（旧写法行为不变）：
//   'huorong.cn'                                    ← 单站点，主机名级（旧写法，兼容）
//   ['win-rar.com', 'rarlab.com']                   ← 多站点，全部主机名级
//   ['win-rar.com', { url: 'http://www.winrar.com.cn', label: '中国官网' }]
//   站点规格（数组元素）两种形态：
//     · 字符串：'example.com' 或 'https://example.com/download'
//         —— 不带路径 = 主机名级；带路径 / 查询串 = 链接级（如 GitHub Releases 页面）
//     · 对象：{ url, label, kind }
//         url   必填，可省略协议（默认补 https://），只允许 http / https
//         label 可选，自定义文案（如「中国官网」「GitHub 发布页」）；留空时由说明页自动编号
//         kind  可选，'host' | 'link'；留空时按 url 有没有路径自动判断
//   ⚠️ **不支持** [url, label] 这种两元素数组简写：`['a.com','b.com']` 到底是两个站点还是
//      「站点 + 文案」无法区分，容易把官网写成标签。要文案请用对象形态。
//   ⚠️ 主机名级只保证「这是官网域名」；链接级必须自己确认路径仍然有效（站点改版会 404）。
//   两个字段最终都会进 CORRECT_DOMAIN_MAP[品牌词].sites，顺序即说明页展示顺序；
//   `.domain` 仍保留为「第一个主机名级站点」，供只需要一个域名的旧调用方使用。
//
// ★ 2026-11-22：新增**可选的第 5 个字段「关联品牌词」**（rel）—— 一个品牌词带出同一产品的其他版本：
//   ['qBittorrent', 'qbittorrent', ['qbittorrent.org'], '…', ['qbittorrent-enhanced']]
//   合并时会把对方条目**自己的**站点追加到本条目末尾，并打上 group（对方产品名）；说明页据此
//   渲染成「相关：qBittorrent Enhanced Edition」小节，标题仍是本条目产品名。
//   · 双向生效：A 写了 B，B 也自动认 A —— 只补一边不会出现「点 A 看得到 B、点 B 看不到 A」。
//   · 去重与上限不变：按 url 去重，合并后仍受 8 条上限，自己条目的站点永远排在前面。
//   · 跨数据源（2026-11-22 方案二）：iocs 里的合并只发生在「内置表内部」；analyzer 拿到
//     「内置 + 云端」合并表后会**再跑一遍**同一套规则（读 IOCS.CORRECT_SITE_RELATIONS），
//     因此 rel 也能连到只存在于云端补录里的条目。两边都跑是幂等的（按 url 去重）。
//   · 用途边界：只连「同一产品的不同发行版 / 官方分支」。同公司不同产品（如 uTorrent 与
//     BitTorrent）不要连 —— 那会让页面标题和列表自相矛盾，用户反而更容易点错。
//   · 2026-11-22 第十一轮扩围：除「发行版 / 官方分支」外，也连「同一产品的区域版 / 国际版」——
//     飞书 ↔ Lark、Steam ↔ 蒸汽平台、抖音 ↔ TikTok、支付宝 ↔ 支付宝国际、银联 ↔ 银联国际。
//     判据：两者是**同一个产品**的两套站点（共用账号体系 / 同一品牌授权 / 表里已自称「国际版」），
//     用户被拦在任一方的仿冒站上时，看到对方的官网是有用的。
//     同公司但不同产品（微信 ↔ QQ、淘宝 ↔ 天猫、百度 ↔ 百度网盘、阿里云 ↔ 阿里云盘、
//     360 安全卫士 ↔ 360 极速浏览器）仍然不连。
//
// 品牌词匹配规则（analyzer.js 的 resolveCorrectDomain 实现）：
//   1) 主机名小写、去掉前导 www. 后，逐个品牌词做**子串查找**；
//   2) 品牌词左侧必须是「标签边界」（开头 / `.` / `-` / `_`），避免 myhuorong.com 这类前缀粘连；
//      右侧不限（huorongsafe / huorong-safe / huorong1 都能命中，仿冒站正是在品牌词后加后缀）；
//   3) 长度 ≤ 3 且不含数字的品牌词额外要求右侧是非字母（`qq` 命中 qq.com / qq2013.com，但不命中 qqq.com；
//      `360` 这类含数字的品牌词不受此限，否则 360safe.com 会漏）；
//   4) 多个品牌词同时命中时**取最长的那一个**（sogoubrowser 优先于 sogou），再按本表顺序取先出现的；
//   5) 同一品牌词在本表里出现多次时，只有第一次生效（重复项仅作文档，不会覆盖）。
//   ⚠️ 品牌词不要写 `com` `cn` `www` `mail` `office` 这类通名：会把无关站点错指到某品牌官网。
//   ⚠️ 通配符（`*` `?`）在品牌词里没有意义，会按字面处理，不会命中任何真实主机名。
//
// 与白名单的关系：本表**不参与**任何放行/拦截判定，只服务这一个按钮。
//   白名单（WHITELIST_CATALOG）决定「谁不用检测」，本表决定「被拦之后该去哪儿」。
//   两者数据源相同但用途不同，故意分开维护：白名单要求「整站可信」，本表只要「官网能用」。
//
// 收录范围：安全软件类 / 浏览器类 / IM 与社交类 / 输入法类 / 办公与文档类（第一轮）；
//   影音娱乐类 / 云盘与存储类 / AI 大模型类 / 下载与压缩类 / 系统工具类（第二轮）。
//   其余大类（电商、出行、金融、政务…）下一轮再补，不影响本表按大类追加。
//
// ★ 2026-11-21（第二轮）：办公与文档类 / 影音娱乐类 / 云盘与存储类 / AI 大模型类
//   已逐条判定「是否存在不止一个官网」，存在多个的已拆成多站点。
//   判定标准：主域或子域**各自独立成页**（标题 / 内容 / 会员体系不同）才算第二个官网；
//   纯 301 跳到同一页的只当别名，写进备注而不单列（如 hotmail.com、imgo.tv、yiyan.baidu.com）。
//   「国际版 / 中国站 / 开放平台 / 公司官网」都算独立站点 —— 用户点进去看到的是不同页面。
//
// ★ 2026-11-21（第三轮）：下载与压缩类 / 系统工具类 / 地图与出行类（跳过电商与支付类）。
//   同一轮把 Microsoft 365 的 office.com → m365.cloud.microsoft 跳转写进备注，
//   并给该条补了两个品牌词 `m365` / `cloud.microsoft`（品牌词总数 1052 → 1054）。
//   新增条目前务必先查重 —— 携程 / 去哪儿 / 12306 已在「企业机构类」注册过，
//   在别的大类再写一次会被判重忽略（控制台会打印「品牌词重复」），只能在原条目上补站点。

// ★ 2026-11-21（第四轮）：电商与支付类 / 开发者与云服务类 / 游戏与加速器类。
//   本轮只改已有条目的站点，不新增品牌词（条目数 968、品牌词 1054 均未变）。
//   顺手修正两个过时主域：React reactjs.org → react.dev、GitBook gitbook.io → gitbook.com。
//   多站点判定同前：标题 / 内容不同才算第二个站；wegame.com 与 wegame.com.cn 标题一致，仍算别名。
//
// ★ 2026-11-21（第五轮）：新闻与搜索类 / 教育与考试类 / 金融类。
//   条目 968 → 969（新增「中国教育考试网」），品牌词 1054 → 1060（含 bank.pingan 这条防抢注词）。
//   新增品牌词：chinalife（中国人寿主域无连字符）/ cinda（中国信达）/ pingan（中国平安）/
//     gtht（国泰海通合并后新域）/ neea（中国教育考试网）—— 这几个都是「主域换了，
//     旧品牌词匹配不到新域名」，不补就会让正确官网自己都查不到映射。
//   主域修正：高途 baijia.com → gaotu.cn、国泰海通 gtja.com → gtht.com、
//     中国人寿 china-life.com.cn → chinalife.com.cn、中国信达 amc.cinda.com → cinda.com.cn、
//     中国平安 pa18.com → pingan.com（旧值均注释保留）。
//   已复核「同标题 = 同一站」，因此不单列：news.cn / xinhuanet.com、chinanews.com(.cn)、
//     tiantianfunds.com / fund.eastmoney.com、cn.bing.com、paper.people.com.cn。
//   跨条目指路（避免重复展示）：360.cn 在「360系」、netease.com 在「网易邮箱」、微博单独成条。
//
// ★ 2026-11-21（第六轮）：企业机构类 / 平台与生态类 + 云端 correct_sites。
//   条目数不变（969），品牌词 1060 → 1066：dfmc / hworld / mcdonalds / gacgroup / gacmotor / gwm。
//   多站点条目：企业机构类 1 → 32 条、平台与生态类 1 → 3 条，全部先实测标题再拆。
//   ★ 本轮抓到三个「域名已不属于原公司」的硬错误（都是原数据，已改）：
//     crec.com  → 美国高力国际 Colliers（中国中铁真站是 www.crec.cn）
//     mcd.com.cn → NXDOMAIN（麦当劳中国真站是 mcdonalds.com.cn）
//     sany.com  → NXDOMAIN（三一真站是 sany.com.cn）
//   另修 4 处主域迁移：东风 dongfeng.com → dfmc.com.cn、广汽 gac.com.cn → gacgroup.com、
//     格兰仕 galanz.com → galanz.com.cn、国航 airchina.com → airchina.com.cn、
//     华住 huazhu.com → hworld.com、中国石油 cnpc.com → cnpc.com.cn。
//   经验：新增品牌词若与官网域名不是「整段相等」（如 pingan / mcd / gac / gwm），
//     边界校验会让官网自己都匹配不到，必须同时补全域名里真正出现的那一段。
// =====================================================================
const CORRECT_SITE_CATALOG = [
  // ========== 安全软件类 ==========
  ['安全软件类', [
    ['360', '360', [
      { url: '360.cn', label: '360官网' },
      { url: '360.com', label: '360官网备用路线' },
      { url: 'weishi.360.cn', label: '360安全卫士官网' },
      { url: 'sd.360.cn', label: '360杀毒官网' },
      { url: '360totalsecurity.com', label: '360 Total Security海外官网' }
    ], '手机助手 / 手机卫士 / 安全浏览器同属 360.cn'],
    // 旧（单域名，2026-11-12）：只有主站，官网页面上看不到官方论坛入口
    // ['火绒安全软件', 'huorong', 'huorong.cn', ''],
    // 新（2026-11-22）：主站 + 关联「火绒安全论坛」（第 5 个字段；论坛是同一产品的官方社区站）
    ['火绒安全软件', 'huorong', 'huorong.cn', '官方主站；官方论坛是同一产品的社区站，入口见下方「相关」小节', ['huorongbbs']],
    // 新（2026-11-22）：迁自云端白名单 correct_sites 的「火绒安全论坛 / huorongbbs」
    //   云端原来同时写了 bbs.huorong.cn 与 www.huorong.cn；迁移后只留论坛自己的地址，
    //   回指主站交给上面的 rel（双向），否则同一页会出现 huorong.cn 与 www.huorong.cn 两条重复入口。
    // 备注（2026-11-22）：论坛不是「官网」，文案写成「官方论坛」；标签上限见 CORRECT_LABEL_MAX
    ['火绒安全论坛', 'huorongbbs', [
      { url: 'bbs.huorong.cn', label: '官方论坛' }
    ], '火绒官方社区；冒充论坛的仿冒域（如 huorongbbs.com）点按钮会落到这里'],
    ['腾讯电脑管家', 'guanjia', [
      'guanjia.qq.com',
      'gj.qq.com'
    ], ''],
    ['瑞星杀毒', 'rising', 'rising.com.cn', '瑞星网'],
    ['金山毒霸', 'duba', [
      'duba.net',
      'ijinshan.com'
    ], ''],
    ['卡巴斯基', 'kaspersky', [
      { url: 'kaspersky.com.cn', label: '中国官网' },
      { url: 'kaspersky.com', label: '官网' }
    ], ''],
    ['Bitdefender 比特梵德', 'bitdefender', [
      { url: 'bitdefender.com', label: '官网' },
      { url: 'bitdefender-cn.com', label: '中国官网' }
    ], 'bitdefender-cn.com 为中国官网，提供企业级产品'],
    ['Avast', 'avast', 'avast.com', '与 AVG / 诺顿同属 Gen Digital'],
    ['AVG', 'avg', 'avg.com', '与 Avast / 诺顿同属 Gen Digital；中国大陆用户无法直接访问该网站'],
    ['诺顿 Norton', 'norton', [
      { url: 'norton.com', label: '官网' },
      { url: 'cn.norton.com', label: '中国官网' }
    ], '与 Avast / AVG 同属 Gen Digital'],
    ['ESET', 'eset', 'eset.com', ''],
    ['赛门铁克 Symantec', 'symantec', [
      { url: 'https://www.broadcom.com/products/cybersecurity', label: '企业级产品官网' },
      { url: 'https://sep.securitycloud.symantec.com/v2/landing', label: '备用站点' }
    ], '企业级产品现由 Broadcom 运营'],
    ['Avira 小红伞', 'avira', [
      { url: 'avira.com', label: 'Avira官网' },
      { url: 'iavira.com', label: '爱红伞中国代理商官网' }
    ], ''],
    ['Malwarebytes', 'malwarebytes', 'malwarebytes.com', '中国大陆用户无法直接下载Malwarebytes'],
    ['Dr.Web 大蜘蛛', 'drweb', [
      { url: 'drweb.com', label: '官网' },
      { url: 'drweb.cn', label: '中国官网' }
    ], ''],
    ['McAfee 迈克菲', 'mcafee', 'mcafee.com', ''],
    ['F-Secure', 'f-secure fsecure', [
      { url: 'f-secure.com', label: '个人版官网' },
      { url: 'withsecure.com', label: '企业版官网' }
    ], '中国大陆用户无法下载F-Secure'],
    ['趋势科技 Trend Micro', 'trendmicro', 'trendmicro.com', ''],
    ['Sophos', 'sophos', 'sophos.com', ''],
    ['G DATA 歌德塔', 'gdata', 'gdata-software.com', '白名单已于 2026-11-12 从 gdata.com 修正为 gdata-software.com'],
    ['Comodo 科摩多', 'comodo', 'comodo.com', '企业产品已更名 Xcitium'],
    ['微步在线', 'threatbook', 'threatbook.cn', 'threatbook.com 会 301 跳转到 threatbook.cn'],
    ['VirusTotal', 'virustotal VT', 'virustotal.com', 'VirusTotal 是 Google 旗下的聚合扫描服务平台，提供在线文件 / URL 扫描'],
    ['ANY.RUN', 'any.run anyrun', 'any.run', 'ANY.RUN 云沙箱分析平台，提供在线文件 / URL 扫描'],
    ['AdGuard', 'adguard', [
      { url: 'adguard.com', label: 'AdGuard官网' },
      { url: 'adguard-dns.io', label: 'AdGuard DNS官网' },
      { url: 'adguard-mail.com', label: 'AdGuard Mail官网' },
      { url: 'adguard-vpn.com', label: 'AdGuard VPN官网' },
      { url: 'adguard-wallet.com', label: 'AdGuard Wallet官网' }
    ], ''],
    ['Panda 熊猫安全', 'pandasecurity panda-security', 'pandasecurity.com', '白名单已于 2026-11-12 从 panda.com（待售停放页）修正为 pandasecurity.com'],
    ['ZoneAlarm', 'zonealarm', 'zonealarm.com', ''],
    ['Emsisoft', 'emsisoft', 'emsisoft.com', ''],
  ]],

  // ========== 浏览器类 ==========
  ['浏览器类', [
    ['360 安全浏览器', '360se se.360', 'browser.360.cn', 'se.360.cn 301 跳转到 browser.360.cn（同一页，不再单列）'],
    ['360 极速浏览器', '360chrome chromex', [
      { url: 'chromex.360.cn', label: '360 极速 X 浏览器官网' },
      { url: 'browser.360.cn/ee/', label: '360 极速浏览器旧版官网' }
    ], '现名「360 极速 X 浏览器」；旧版仍在 /ee/ 目录提供下载'],
    ['QQ 浏览器', 'qqbrowser liulanqi', [
      { url: 'browser.qq.com', label: 'QQ 浏览器官网' },
      { url: 'liulanqi.qq.com', label: 'QQ 浏览器下载页（含手机版）' }
    ], '两个入口独立成页，均为官方'],
    // 旧（2026-11-22 前）：只有 ie.sogou / sogouie / sogoubrowser，带连字符的 sogou-browser.top 会误落到「搜狗搜索」
    // ['搜狗高速浏览器', 'ie.sogou sogouie sogoubrowser', 'sogou.browser.qq.com', 'ie.sogou.com 现 301 跳转到 sogou.browser.qq.com（腾讯收购后并入 QQ 浏览器域名）'],
    // 新（2026-11-22）：并入冗余条目「搜狗浏览器（新域）」的 sogou.browser，并补带连字符写法
    ['搜狗高速浏览器', 'ie.sogou sogouie sogoubrowser sogou-browser sogou.browser', 'sogou.browser.qq.com', 'ie.sogou.com 现 301 跳转到 sogou.browser.qq.com（腾讯收购后并入 QQ 浏览器域名）'],
    // 旧（2026-11-22 前）：与「搜狗高速浏览器」同站点，品牌词 sogou.browser 已并入那条
    // ['搜狗浏览器（新域）', 'sogou.browser', 'sogou.browser.qq.com', '腾讯收购后的新入口'],
    ['猎豹浏览器', 'liebao', 'liebao.cn', '项目已停止更新，但官网仍在线'],
    ['傲游浏览器', 'maxthon', [
      { url: 'maxthon.com', label: '国际官网' },
      { url: 'hk.maxthon.com/zh', label: '香港站（中文）' }
    ], '⚠️ 2026-11-21 实测：主域 maxthon.cn 的 A 记录已消失、www.maxthon.cn 返回 403「Non-compliance ICP Filing」，中国站实质下线，故主域名改指 maxthon.com'],
    ['UC 浏览器', 'ucweb', [
      { url: 'uc.cn', label: '中国官网' },
      { url: 'ucweb.com', label: '国际官网' }
    ], '国际站 ucweb.com；UC 手机助手同属阿里'],
    ['Firefox 火狐', 'firefox', 'firefox.com', '⚠️ 2026-11-21 实测：firefox.com 本身就是产品官网（mozilla.org/firefox 反过来 302 到它）；firefox.com.cn 已变成 Markmonitor 停放页，不再是国内站'],
    ['Mozilla', 'mozilla', 'mozilla.org', ''],
    // 旧（2026-11-22 前）：只有 google，chrome-setup.xyz 这类纯「Chrome」仿冒站命中不了
    // ['Google / Chrome', 'google', [
    // 新（2026-11-22）：补 chrome；判定侧词表（BRAND_KEYWORDS）早就有 chrome，官网表补词不新增拦截面
    ['Google / Chrome', 'google chrome', [
      { url: 'google.com', label: 'Google 官网' },
      { url: 'google.com/chrome', label: 'Chrome 浏览器下载页' },
      { url: 'google.cn', label: 'Google 中国站' }
    ], 'google.com.hk 同属官方入口，不再单列'],
    ['Gmail', 'gmail', 'gmail.com', ''],
    ['Brave', 'brave', 'brave.com', ''],
    ['Opera', 'opera', 'opera.com', ''],
    ['Vivaldi', 'vivaldi', [
      { url: 'vivaldi.com', label: '浏览器官网' },
      { url: 'vivaldi.net', label: '官方社区' }
    ], 'vivaldi.net 是官方社区/论坛站'],
    ['Yandex', 'yandex', [
      { url: 'yandex.com', label: '国际官网' },
      { url: 'yandex.ru', label: '俄罗斯站' }
    ], ''],
    ['Tor 浏览器', 'torproject', 'torproject.org', ''],
    ['Safari', 'safari', [
      { url: 'apple.com/safari/', label: 'Safari 官网' }
    ], '白名单已于 2026-11-12 移除 safari.com（归属无法确认）；Safari 只有 apple.com 下的产品页，没有独立域名'],
    ['Apple 苹果', 'apple', [
      { url: 'apple.com', label: '国际官网' },
      { url: 'apple.com.cn', label: '中国官网' }
    ], ''],
    // 新（2026-11-22）：迁自云端白名单 correct_sites（Chromium / chromium）
    ['Chromium', 'chromium', 'chromium.org', 'Chromium 开源项目官网（Chrome / Edge 的上游项目）'],
  ]],

  // ========== IM 与社交类 ==========
  ['IM与社交类', [
    ['微信', 'weixin wechat', [
      { url: 'weixin.qq.com', label: '中国版官网' },
      { url: 'wechat.com', label: '国际版官网' }
    ], 'WeChat 国际版官网 wechat.com，与中国版分属不同站点'],
    ['企业微信', 'wxwork work.weixin', 'work.weixin.qq.com', ''],
    ['TIM', 'office.qq', 'office.qq.com', '⚠️ 白名单原备注写「企业邮箱」，实测 office.qq.com 是 TIM 官网；腾讯企业邮箱在 exmail.qq.com'],
    ['QQ', 'qq', 'im.qq.com', '主站 qq.com；邮箱 mail.qq.com'],
    ['腾讯', 'tencent', 'tencent.com', ''],
    ['钉钉', 'dingtalk', 'dingtalk.com', ''],
    // 旧（2026-11-22 前）：单站点，国际版只写在别人的条目里
    // ['飞书', 'feishu', 'feishu.cn', ''],
    // 新（2026-11-22）：国际版 Lark 单列一行，这里用 rel 双向带出，两边都能看到对方
    ['飞书', 'feishu', 'feishu.cn', '国际版为 Lark（larksuite.com），两家共用同一产品线但站点独立', ['larksuite']],
    ['Lark（飞书国际版）', 'larkoffice larksuite', 'larksuite.com', '⚠️ 白名单收录 larkoffice.com，实测 307 跳 feishu.cn；国际版官网实为 larksuite.com'],
    ['陌陌', 'immomo', 'immomo.com', ''],
    ['Soul', 'soulapp', 'soulapp.cn', ''],
    ['网易邮箱', 'netease', [
      { url: 'netease.com', label: '网易官网' },
      { url: 'mail.163.com', label: '163 免费邮' }
    ], '企业邮 qiye.163.com'],
    ['126 邮箱', '126', '126.com', ''],
    ['Yeah 邮箱', 'yeah.net', 'yeah.net', ''],
    ['微博', 'weibo', [
      { url: 'weibo.com', label: '主站' },
      { url: 'weibo.cn', label: '手机版' }
    ], 'weibo.cn 为独立的手机版站点'],
    ['知乎', 'zhihu', 'zhihu.com', ''],
    ['小红书', 'xiaohongshu', 'xiaohongshu.com', '⚠️ 2026-11-21 实测：短域 xhs.com 解析存在但无法建立连接，不再列出'],
    ['豆瓣', 'douban', 'douban.com', ''],
    ['豆瓣 FM', 'douban.fm', 'douban.fm', '⚠️ 实测不可达，业务可能已下线'],
    ['即刻', 'ruguoapp', [
      { url: 'okjike.com', label: '现官网' },
      { url: 'ruguoapp.com', label: '旧域名' }
    ], '主域已迁至 okjike.com，旧域 ruguoapp.com 仍可访问'],
    ['时光网', 'mtime', 'mtime.com', '⚠️ 实测不可达，站点可能已停止运营'],
    ['天涯社区', 'tianya', 'tianya.cn', '⚠️ 实测不可达（社区长期停摆），收录仅为品牌对应关系'],
    ['虎扑', 'hupu', 'hupu.com', ''],
    ['QQ 邮箱', 'mail.qq qqmail', 'mail.qq.com', '迁自云端补录'],
    ['腾讯企业邮箱', 'exmail', 'exmail.qq.com', '迁自云端补录'],
    // 旧（2026-11-22 前）：与「网易」同站点，品牌词 163 已并入企业机构类的「网易」条目
    // ['网易 163 邮箱', '163', '163.com', '迁自云端补录；白名单「网易邮箱」只收了 netease/126/yeah'],
  ]],

  // ========== 输入法类 ==========
  ['输入法类', [
    ['搜狗输入法', 'shurufa.sogou pinyin.sogou sogoushurufa sogou-pinyin', 'shurufa.sogou.com', 'pinyin.sogou.com 301 到 shurufa.sogou.com；裸词 sogou 会吃掉搜狗浏览器/搜索，故不用'],
    ['百度输入法', 'baidushurufa baiduime', [
      { url: 'shurufa.baidu.com', label: '输入法官网' },
      { url: 'ime.baidu.com', label: '旧入口' }
    ], '两个域名各自独立成页、内容一致'],
    ['讯飞输入法', 'xunfei', [
      { url: 'srf.xunfei.cn', label: '输入法官网' },
      { url: 'iflytek.com', label: '科大讯飞官网' }
    ], '讯飞开放平台 xfyun.cn；xunfei.cn 是官方商城'],
    ['手心输入法', 'xinshuru', 'xinshuru.com', '⚠️ 白名单原备注写「讯飞新输入法」，实测 xinshuru.com 是「手心输入法」，与讯飞无关'],
    ['QQ 输入法', 'qq.pinyin', 'qq.pinyin.cn', '原名 QQ 拼音输入法'],
    // 旧（2026-11-22 前）：只有 shurufa.baidu，下面另有一条「百度输入法（旧入口）/ ime.baidu」重复条目
    // ['百度输入法', 'shurufa.baidu', 'shurufa.baidu.com', ''],
    ['百度输入法', 'shurufa.baidu ime.baidu', 'shurufa.baidu.com', 'ime.baidu.com 是旧入口（现在 302 到本域）'],
    // 旧（2026-11-22 前）：与「百度文心」同站点，品牌词 chat.baidu 已并入上面那行
    // ['百度文心（旧入口）', 'chat.baidu', 'wenxin.baidu.com', ''],
    // 旧（2026-11-22 前）：与「百度输入法」同站点，品牌词 ime.baidu 已并入上面那行
    // ['百度输入法（旧入口）', 'ime.baidu', 'shurufa.baidu.com', ''],
  ]],

  // ========== 办公与文档类 ==========
  ['办公与文档类', [
    // 旧（2026-11-28 修）：从白名单表照抄成三段。WHITELIST_CATALOG 的结构是
    //   [名称, 主机名, 备注]，本表的结构是 [产品名, 品牌词, 官网, 备注] ——
    //   于是「品牌词」位置写成了域名、「官网」位置留空，normalizeCorrectSites
    //   解析不出站点把整条丢掉（希沃白板 这条映射等于不存在），且每次页面加载
    //   都会打一条内容为空的告警「正确官网条目无法解析，已忽略: 」。
    // ['希沃白板', 'seewo.com', ''],
    // 2026-11-28：品牌词 seewo 在「用户反馈与个人站点类」已有 d.seewo.com（教学终端页）一条，
    //   两条同品牌会触发「品牌词重复，已忽略后出现的条目」并丢掉其中一条 —— 合并成一条，
    //   把教学终端页一并收进来，原处那条已注释。
    ['希沃白板（希沃）', 'seewo', [
      { url: 'easinote.seewo.com', label: '希沃白板官网' },
      { url: 'www.seewo.com', label: '希沃官网' },
      { url: 'd.seewo.com', label: '教学终端页' }
    ], '希沃白板（EasiNote）客户端下载页为 easinote.seewo.com，seewo.com 为希沃品牌站（2026-11-28 经希沃帮助中心核实）'],
    // 旧（单域名，2026-11-12）：中国站与国际站只在备注里各提一句
    // ['WPS Office', 'wps', 'wps.cn', '国际站 wps.com；Linux 版 wps-linux.com'],
    // 新（2026-11-21）：中国站 / 国际站各自独立成页（标题不同），全部列出
    ['WPS Office', 'wps', [
      { url: 'wps.cn', label: '中国官网' },
      { url: 'wps.com', label: '国际官网' }
    ], '⚠️ 2026-11-21 实测 wps-linux.com 无响应，不再列出'],
    ['金山文档（WPS 云文档）', 'kdocs', 'kdocs.cn', ''],
    // 新（2026-11-22）：迁自云端白名单 correct_sites（金山词霸 / iciba）
    ['金山词霸', 'iciba', [
      { url: 'iciba.com', label: '产品官网' },
      { url: 'kingsoft.com', label: '金山软件集团' }
    ], 'kingsoft.com 是金山软件集团站（WPS / 毒霸 / 词霸同属），与 iciba.com 各自独立成页'],
    ['腾讯文档', 'docs.qq qqdocs', 'docs.qq.com', ''],
    // 新（2026-11-22）：迁自云端白名单 correct_sites（腾讯会议 / meeting.tencent）
    ['腾讯会议', 'meeting.tencent tencentmeeting voovmeeting', [
      { url: 'meeting.tencent.com', label: '中国官网' },
      { url: 'voovmeeting.com', label: '国际版 VooV' }
    ], 'meeting.qq.com 实测 301 到 meeting.tencent.com（同一站，不单列）'],
    ['OnlyOffice', 'onlyoffice', 'onlyoffice.com', ''],
    ['LibreOffice', 'libreoffice', 'libreoffice.org', ''],
    ['OpenOffice', 'openoffice', 'openoffice.org', ''],
    ['石墨文档', 'shimo', 'shimo.im', ''],
    ['永中 Office', 'yozosoft', 'yozosoft.com', '⚠️ 白名单原备注写「有赞文档」，实测 yozosoft.com 属永中软件（Yozo Office），与「有赞 youzan.com」无关'],
    // 旧（2026-11-22 前）：只有 microsoft，Microsoft Teams 的仿冒站落到说明页
    // ['Microsoft 微软', 'microsoft', 'microsoft.com', '中国站 microsoft.com.cn 301 到 microsoft.com/zh-cn（同一页，不单列）'],
    ['Microsoft 微软', 'microsoft teams', 'microsoft.com', '中国站 microsoft.com.cn 301 到 microsoft.com/zh-cn（同一页，不单列）'],
    // 新（2026-11-21）：office.com 与 microsoft365.com 是两个仍各自在用的入口，全部列出
    // 旧（2026-11-22 前）：只有套件名，Excel / PowerPoint 的破解站命中不了
    // ['Microsoft Office / 365', 'office365 microsoft365 m365 cloud.microsoft', [
    ['Microsoft Office / 365', 'office365 microsoft365 m365 cloud.microsoft excel powerpoint', [
      { url: 'microsoft365.com', label: 'Microsoft 365 官网' },
      { url: 'office.com', label: 'Office 经典入口' }
    ], '⚠️ 2026-11-21 实测：office.com 会自动跳转到 https://m365.cloud.microsoft/zh-hans/（即 Microsoft 365 的中文新首页），两者是同一个订阅入口的两个门牌；microsoft365.com 同样 301 到 m365.cloud.microsoft；本机代理链路抓不到 office.com 的响应，浏览器直连可正常打开'],
    ['Outlook', 'outlook hotmail', 'outlook.com', 'hotmail.com 301 到 outlook.live.com（同一服务，不单列）'],
    ['OneNote', 'onenote', 'onenote.com', '2026-11-21 实测 onenote.com 307 到 onenote.cloud.microsoft（同一官方入口）'],
    ['MSN', 'msn', 'msn.com', ''],
    ['Microsoft 账户登录', 'microsoftonline', 'microsoftonline.com', '登录入口 login.microsoftonline.com'],
    ['Azure', 'azure', [
      { url: 'azure.com', label: '国际官网' },
      { url: 'azure.cn', label: '中国站（世纪互联运营）' }
    ], '管理门户 portal.azure.com；azure.cn 是独立运营的中国站，产品线与计费均不同'],
    // 旧（2026-11-12）：zoom.us 已 301 到 zoom.com，主域应改
    // ['Zoom', 'zoom', 'zoom.us', ''],
    ['Zoom', 'zoom', 'zoom.com', '⚠️ 2026-11-21 实测：zoom.us 301 到 www.zoom.com；zoom.com.cn 返回 503（服务受限），不单列'],
    ['Webex', 'webex', 'webex.com', ''],
    ['Slack', 'slack', 'slack.com', ''],
    ['Discord', 'discord', 'discord.com', ''],
    ['Telegram', 'telegram', 'telegram.org', ''],
    ['Skype', 'skype', 'skype.com', ''],
    ['Thunderbird', 'thunderbird', 'thunderbird.net', 'Mozilla 旗下；mozilla.org/thunderbird 为同一官方入口'],
    ['Windows / Surface', 'windows surface', 'microsoft.com', '迁自云端补录；白名单「微软系」已含 microsoft.com'],
  ]],
  // ========== 影音娱乐类 ==========
  ['影音娱乐类', [
    // 旧（2026-11-22 前）：只有 v.qq / vqq / qqvideo，国际版 WeTV 的仿冒站命中不了
    // ['腾讯视频', 'v.qq vqq qqvideo', [
    ['腾讯视频', 'v.qq vqq qqvideo wetv', [
      { url: 'v.qq.com', label: '中国官网' },
      { url: 'wetv.vip', label: '国际版 WeTV' }
    ], '腾讯视频与极速版共用 v.qq.com；QQ 音乐另见 y.qq.com'],
    ['爱奇艺', 'iqiyi aiqiyi iq.com', [
      { url: 'iqiyi.com', label: '中国官网' },
      { url: 'iq.com', label: '国际版 iQIYI' }
    ], 'iq.com 为独立国际站，内容库与会员体系分开'],
    ['优酷', 'youku', 'youku.com', '优酷与土豆同属阿里大文娱'],
    ['土豆网', 'tudou', 'tudou.com', '已并入优酷，域名仍解析到优酷短视频页'],
    ['哔哩哔哩', 'bilibili', [
      { url: 'bilibili.com', label: '中国官网' },
      { url: 'bilibili.tv', label: '国际版' }
    ], 'bilibili.tv 为独立海外站'],
    ['芒果TV', 'mgtv', 'mgtv.com', '湖南广电旗下；国际版 imgo.tv 301 到 mgtv.com（同一页，不单列）'],
    // 旧（2026-11-22 前）：国际版只在备注里提一句，点按钮看不到
    // ['抖音', 'douyin', 'douyin.com', '国际版 TikTok 已单列（tiktok.com）'],
    ['抖音', 'douyin', 'douyin.com', '国际版为 TikTok（tiktok.com），内容池与运营主体独立', ['tiktok']],
    ['TikTok', 'tiktok', 'tiktok.com', '抖音国际版'],
    ['西瓜视频', 'ixigua xigua', 'ixigua.com', '字节跳动旗下；xigua.com 与 ixigua.com 同页'],
    ['剪映', 'capcut jianying', [
      { url: 'jianying.com', label: '中国官网' },
      { url: 'capcut.com', label: '国际版 CapCut' }
    ], 'capcut.cn 与 jianying.com 同为国内官网入口（页面标题一致）；国际版为 capcut.com'],
    ['字节跳动', 'bytedance', 'bytedance.com', ''],
    ['搜狐视频', 'sohu', 'sohu.com', '视频频道 tv.sohu.com'],
    ['虎牙直播', 'huya', 'huya.com', ''],
    ['斗鱼直播', 'douyu', 'douyu.com', ''],
    ['YY 直播', 'yy.com', [
      { url: 'yy.com', label: '中国官网' },
      { url: 'joyy.com', label: '欢聚集团（海外站）' }
    ], 'joyy.com 为母公司 JOYY 的海外站'],
    // 旧（2026-11-22 前）：只有 kuaishou，国际版 Kwai 的仿冒站（kwai-vip.top）命中不了
    // ['快手', 'kuaishou', [
    ['快手', 'kuaishou kwai', [
      { url: 'kuaishou.com', label: '中国官网' },
      { url: 'kwai.com', label: '国际版 Kwai' }
    ], ''],
    ['网易云音乐', 'music.163 163music', 'music.163.com', '门户站 163.com；企业邮 qiye.163.com'],
    ['QQ 音乐', 'y.qq qqmusic music.qq', 'y.qq.com', 'music.qq.com 301 到 y.qq.com'],
    ['酷狗音乐', 'kugou', 'kugou.com', ''],
    ['酷我音乐', 'kuwo', 'kuwo.cn', ''],
    ['咪咕', 'migu', 'migu.cn', '咪咕音乐 music.migu.cn；咪咕视频 / 咪咕阅读同属中国移动；migu.cn 301 到 www.migu.cn'],
    ['喜马拉雅', 'ximalaya', 'ximalaya.com', '短域 xima.tv 301 到主站'],
    ['汽水音乐', 'qishui', 'qishui.com', '抖音音乐版'],
    ['番茄小说', 'fanqienovel', 'fanqienovel.com', '字节跳动旗下'],
    ['AcFun', 'acfun', 'acfun.cn', ''],
    ['美图', 'meitu', 'meitu.com', '美图秀秀 xiuxiu.meitu.com；⚠️ 2026-11-21 实测 meituinc.com 无响应，不再列为母公司站'],
    ['起点中文网', 'qidian', 'qidian.com', '阅文集团旗下'],
    ['阅文集团', 'yuewen', 'yuewen.com', ''],
    ['掌阅', 'zhangyue', 'zhangyue.com', ''],
    ['多看阅读', 'duokan', 'duokan.com', '小米生态；站点维护停滞，仅作品牌对应'],
    ['咪咕阅读', 'cmread', 'cmread.com', '中国移动旗下'],
    ['SFACG 漫画', 'sfacg', 'sfacg.com', ''],
    ['VLC', 'videolan', 'videolan.org', ''],
    ['OBS Studio', 'obsproject', 'obsproject.org', ''],
    ['Audacity', 'audacity', 'audacityteam.org', ''],
    ['FFmpeg', 'ffmpeg', 'ffmpeg.org', ''],
    // 旧（2026-11-22 前）：备注写着「Photoshop / Acrobat / Premiere 同属」，品牌词却只有 adobe
    // ['Adobe', 'adobe', 'adobe.com', 'Photoshop / Acrobat / Premiere 同属'],
    ['Adobe', 'adobe photoshop acrobat premiere aftereffects illustrator lightroom', 'adobe.com', 'Photoshop / Acrobat / Premiere / Illustrator / Lightroom 同属'],
    ['PotPlayer', 'potplayer', 'potplayer.daum.net', 'Daum（Kakao）旗下'],
  ]],

  // ========== 云盘与存储类 ==========
  ['云盘与存储类', [
    ['百度网盘', 'pan.baidu baidupan baiduwangpan', [
      { url: 'pan.baidu.com', label: '个人版' },
      { url: 'yun.baidu.com', label: '企业版' }
    ], '两个入口各自独立成页'],
    ['阿里云盘', 'aliyundrive alipan', 'alipan.com', '2024 年起更名「夸克网盘」，aliyundrive.com 301 到 alipan.com'],
    ['夸克网盘', 'pan.quark', 'pan.quark.cn', '夸克浏览器 / 夸克 App 官网 quark.cn'],
    ['夸克浏览器', 'quark.cn quarkpan', 'quark.cn', '阿里旗下；AI 旗舰应用夸克 App 同域'],
    ['腾讯微云', 'weiyun', 'weiyun.com', ''],
    ['115', '115.com', '115.com', '现名「115 生活」，原 115 网盘'],
    ['天翼云盘', 'cloud.189', 'cloud.189.cn', '中国电信，189.cn 为天翼品牌域'],
    ['迅雷云盘', 'pan.xunlei', 'pan.xunlei.com', '客户端在 xunlei.com'],
    ['蓝奏云', 'lanzou ilanzou', [
      { url: 'lanzou.com', label: '主站' },
      { url: 'lanzoux.com', label: '备用域名' },
      { url: 'lanzous.com', label: '备用域名（旧）' }
    ], '主站被屏蔽时官方轮换到 lanzoux / lanzous 等备用域（同主体、同后台）'],
    ['中国移动云盘', 'caiyun', 'yun.139.com', '原「和彩云」，caiyun.139.com 301 到 yun.139.com'],
    ['123 云盘', '123pan', [
      { url: '123pan.com', label: '主站' },
      { url: '123684.com', label: '备用域名' }
    ], '123684.com 与主站同标题、同业务，为官方保留的备用入口'],
    ['坚果云', 'jianguoyun', 'jianguoyun.com', ''],
    ['Dropbox', 'dropbox', 'dropbox.com', ''],
    ['Google Drive', 'drive.google', 'drive.google.com', ''],
    ['OneDrive', 'onedrive', [
      { url: 'onedrive.com', label: '产品官网' },
      { url: 'onedrive.live.com', label: '个人版网页入口' }
    ], 'onedrive.live.com 为 Web 端登录入口（本轮代理链路下握手失败，浏览器可正常打开）'],
    ['MEGA', 'mega.nz', 'mega.nz', '⚠️ 2026-11-21 实测中国大陆网络无法直连（无响应）'],
  ]],

  // ========== AI 大模型类 ==========
  ['AI大模型类', [
    // 旧（2026-11-22 前）：备注写着 chat.baidu.com 已在备注里，但另有一条「百度文心（旧入口）」重复条目
    // ['百度文心', 'wenxin yiyan', 'wenxin.baidu.com', '原「文心一言」现名「文心助手」；yiyan.baidu.com / chat.baidu.com 均 302 到本站（同一页，不单列）'],
    ['百度文心', 'wenxin yiyan chat.baidu', 'wenxin.baidu.com', '原「文心一言」现名「文心助手」；yiyan.baidu.com / chat.baidu.com 均 302 到本站（同一页，不单列）'],
    ['千问（通义）', 'qianwen tongyi', [
      { url: 'qianwen.com', label: '官网' },
      { url: 'qianwen.aliyun.com', label: '阿里云产品入口' }
    ], '原名通义千问；tongyi.aliyun.com 301 到 qianwen.aliyun.com；两站内容不同（官网为千问 App / 网页版，阿里云入口为云上产品页）'],
    ['千问AI 企业平台', 'qianwenai', 'qianwenai.com', '原「阿里云百炼 / DashScope」，控制台 dashscope.console.aliyun.com'],
    ['豆包', 'doubao', 'doubao.com', ''],
    ['火山引擎', 'volcengine', 'volcengine.com', '豆包大模型的企业侧平台'],
    ['讯飞星火', 'xinghuo', [
      { url: 'xinghuo.xfyun.cn', label: '产品官网' },
      { url: 'xfyun.cn', label: '讯飞开放平台' },
      { url: 'iflytek.com', label: '科大讯飞公司官网' }
    ], '输入法见 srf.xunfei.cn'],
    // 新（2026-11-22）：迁自云端白名单 correct_sites（讯飞开放平台 / xfyun）
    //   注意与「讯飞星火」分开：星火是产品（xinghuo），开放平台是开发者站（xfyun），品牌词不冲突。
    ['讯飞开放平台', 'xfyun', [
      { url: 'xfyun.cn', label: '开放平台' },
      { url: 'iflytek.com', label: '科大讯飞公司官网' }
    ], 'srf.xunfei.cn 是讯飞输入法站，与开放平台不同'],
    ['360 纳米AI', 'nami 360nami', 'chat.360.com', 'ai.360.com / ai.360.cn 与本站同页'],
    ['Kimi', 'kimi moonshot', [
      { url: 'kimi.com', label: '产品官网' },
      { url: 'moonshot.cn', label: '月之暗面公司官网' }
    ], '旧域 kimi.moonshot.cn 301 到 kimi.com；开放平台 platform.moonshot.cn'],
    ['DeepSeek', 'deepseek', [
      { url: 'deepseek.com', label: '公司官网' },
      { url: 'chat.deepseek.com', label: 'DeepSeek 网页版' }
    ], ''],
    // 新（2026-11-24）：DeepSeek Harness —— 官方产品页，挂在主站路径下（无独立域名），
    //   因此只能写成**链接级**站点；与 DeepSeek 主条目用第 5 个字段「双向关联」：
    //   从 DeepSeek 条目能看到 Harness 入口，从 Harness 条目也能拿到主站 / 网页版。
    //   品牌词取 `deepseek-harness`（整段、含连字符）而**不单收 `harness`**：
    //   harness 是英文常用词（CI 工具站 harness.io 之类），单收会把无关站点也判成这个品牌。
    //   命中范围：cnds-deepseek-harness / 382web.cnds-deepseek-harness.com.cn 这类主机名。
    ['DeepSeek Harness', 'deepseek-harness', [
      { url: 'https://www.deepseek.com/harness/', label: 'Harness 产品页' }
    ], 'DeepSeek 官方子页面（无独立域名）；链接级条目，路径改版需复核', ['deepseek']],
    // 旧（2026-11-22 前）：只有 chatglm / zhipu，开放平台 bigmodel.cn 的仿冒站命中不了（判定词表已有 bigmodel）
    // ['智谱清言', 'chatglm zhipu', [
    ['智谱清言', 'chatglm zhipu bigmodel', [
      { url: 'chatglm.cn', label: '产品官网' },
      { url: 'zhipuai.cn', label: '智谱（Z.ai）公司官网' },
      { url: 'bigmodel.cn', label: '开放平台' }
    ], ''],
    ['MiniMax', 'minimax', 'minimax.cn', '海螺 AI 为同公司产品（已单列）；minimaxi.com 301 到 minimax.cn（同一页，不单列）'],
    ['海螺 AI', 'hailuo', 'hailuoai.com', 'MiniMax 旗下'],
    ['腾讯元宝', 'yuanbao', 'yuanbao.tencent.com', ''],
    ['百川智能', 'baichuan', 'baichuan-ai.com', ''],
    // 旧（2026-11-22 前）：只有 tiangong，国际版 suno 的仿冒写法 skywork-* 命中不了
    // ['天工 Skywork', 'tiangong', [
    ['天工 Skywork', 'tiangong skywork', [
      { url: 'tiangong.cn', label: '国内官网' },
      { url: 'skywork.ai', label: '国际版 Skywork' }
    ], '昆仑万维旗下；tiangong.ai 同为官方入口'],
    ['阶跃星辰', 'stepfun', 'stepfun.com', ''],
    ['零一万物', 'lingyiwanwu', 'lingyiwanwu.com', ''],
    ['可灵 AI', 'kling', 'klingai.com', '快手旗下；国内站 kling.kuaishou.com 301 到 app.klingai.com/cn/（同一站，不单列）'],
    ['即梦 AI', 'jimeng', 'jimeng.jianying.com', '字节跳动旗下'],
    ['OpenAI / ChatGPT', 'openai chatgpt', [
      { url: 'openai.com', label: 'OpenAI 公司官网' },
      { url: 'chatgpt.com', label: 'ChatGPT 网页版' }
    ], '公司与产品已分家为两个独立站点'],
    ['Anthropic / Claude', 'anthropic claude', [
      { url: 'anthropic.com', label: 'Anthropic 公司官网' },
      { url: 'claude.ai', label: 'Claude 网页版' }
    ], ''],
    ['Google Gemini', 'gemini', 'gemini.google.com', ''],
    // 旧（2026-11-12）：copilot.microsoft.com 已 301 到 copilot.com
    // ['Microsoft Copilot', 'copilot', 'copilot.microsoft.com', ''],
    ['Microsoft Copilot', 'copilot', 'copilot.com', '⚠️ 2026-11-21 实测 copilot.microsoft.com 301 到 copilot.com，主域已迁移'],
    ['xAI Grok', 'grok x.ai', [
      { url: 'x.ai', label: 'xAI 公司官网' },
      { url: 'grok.com', label: 'Grok 网页版' }
    ], '⚠️ 2026-11-21 实测中国大陆网络无法直连（均无响应）'],
    ['Perplexity', 'perplexity', 'perplexity.ai', ''],
    ['Mistral AI', 'mistral', 'mistral.ai', ''],
    ['Hugging Face', 'huggingface', 'huggingface.co', ''],
    ['ModelScope 魔搭', 'modelscope', 'modelscope.cn', '阿里开源模型社区'],
    ['Ollama', 'ollama', 'ollama.com', ''],
    ['Midjourney', 'midjourney', 'midjourney.com', ''],
    ['Stability AI', 'stability', 'stability.ai', ''],
    ['Runway', 'runway', 'runwayml.com', ''],
    ['Suno', 'suno.com', 'suno.com', ''],
  ]],

  // ========== 下载与压缩类 ==========
  ['下载与压缩类', [
    ['迅雷', 'xunlei', [
      { url: 'xunlei.com', label: '首页' },
      { url: 'dl.xunlei.com', label: '下载页' },
      { url: 'pan.xunlei.com', label: '迅雷云盘' }
    ], ''],
    ['IDM', 'idm internetdownloadmanager', 'internetdownloadmanager.com', ''],
    ['BitComet', 'bitcomet', [
      { url: 'bitcomet.com', label: 'BitComet官网' },
      { url: 'https://bc.36102025.xyz', label: 'BitComet资源导航页' },
      {url: 'https://www.cometbbs.com', label: 'BitComet论坛' }
    ], ''],
    // 旧（单域名，2026-11-12）：只留一个主站，说明页无法体现「中国站 / 欧洲站」的区别
    // ['WinRAR', 'winrar rarlab', 'rarlab.com', 'win-rar.com 为同一官网的欧洲站；中国站 winrar.com.cn'],
    // 新（2026-11-18）：三个站点全部列出，中国站带自定义文案（示例要求的三行样式）
    ['WinRAR', 'winrar rarlab', [
      'https://www.win-rar.com',
      'https://www.rarlab.com',
      { url: 'https://www.winrar.com.cn', label: '中国官网' }
    ], 'win-rar.com 为欧洲站、rarlab.com 为原厂主站（同一官网两个入口）；winrar.com.cn 为中国站'],
    ['7-Zip', '7-zip 7zip', '7-zip.org', ''],
    ['Bandizip', 'bandizip bandisoft', 'bandisoft.com', 'bandizip.com 是同一官网的别名（301 到 bandisoft.com/bandizip/），不单列'],
    ['2345 好压', 'haozip', 'haozip.2345.cc', ''],
    ['360 压缩', '360yasuo', 'yasuo.360.cn', ''],
    ['WinZip', 'winzip', 'winzip.com', ''],
    // 新（2026-11-21）：主站之外还有一个官方 GitHub Pages 站
    ['PeaZip', 'peazip', [
      { url: 'peazip.com', label: '官网' },
      { url: 'peazip.github.io', label: '官方下载页（GitHub Pages）' }
    ], '⚠️ 2026-11-21 实测：peazip.github.io 可访问且有官方下载链接；peazip.com 解析正常但本机抓不到响应'],
    // 新（2026-11-21）：软件站与开发商站分成两条，用户两条都能核对身份
    ['UltraISO', 'ultraiso', [
      { url: 'ultraiso.com', label: '软件官网' },
      { url: 'ezbsystems.com', label: '开发商 EZB Systems' }
    ], ''],
    ['Free Download Manager', 'freedownloadmanager', 'freedownloadmanager.org', ''],
    // 旧（单域名，2026-11-12）：只列官方原版，命中增强版仿冒站时看不到 qBEE 的真入口
    // ['qBittorrent', 'qbittorrent', 'qbittorrent.org', ''],
    // 新（2026-11-22）：官方原版 + 关联「增强版」条目（第 5 个字段，双向生效）
    //   背景：qBittorrent 是仿冒站重灾区，且仿冒站把「原版 / 增强版」两个名字混着用
    //   （qbittorrent.org.cn、qbittorrent-enhanced.cc …）。原版用户想装增强版、增强版
    //   用户想回原版都很常见，两个入口一次给全，比让用户自己再搜一遍安全得多。
    ['qBittorrent', 'qbittorrent', ['qbittorrent.org'], '官方原版；增强版（qBEE）是社区分支，入口见下方「相关」小节', ['qbittorrent-enhanced']],
    // 旧（单域名，2026-11-12）：该项目**没有主机名意义上的官网**，旧值 qbittorrent-enhanced.org
    //   并非官方持有（社区镜像常用名），会把用户送到第三方站。
    // ['qBittorrent Enhanced Edition', 'qbittorrent-enhanced', 'qbittorrent-enhanced.org', ''],
    // 新（2026-11-22）：与 qBittorrent 的关联写在上面那行（双向生效），本行站点与顺序不变
    // 新（2026-11-18）：链接级官网 —— 官方唯一的发布渠道是 GitHub Releases
    ['qBittorrent Enhanced Edition', 'qbittorrent-enhanced', [
      { url: 'https://github.com/c0re100/qBittorrent-Enhanced-Edition/releases', label: 'GitHub 发布页' },
      { url: 'https://git.hiwiki.org/zh-CN/repo/c0re100/qbittorrent-enhanced-edition', label: 'HiWiki 镜像' }
    ], '社区维护分支，无独立官网； GitHub 发布页即 Releases 列表'],
    ['uTorrent', 'utorrent', 'utorrent.com', ''],
    ['BitTorrent', 'bittorrent', 'bittorrent.com', ''],
    ['Transmission', 'transmission', 'transmissionbt.com', ''],
    // 旧（2026-11-22 前）：品牌词只有 aria2，下面另有一条 aria2.github 重复条目
    // ['Aria2', 'aria2', 'aria2.github.io', ''],
    // 新（2026-11-22）：两条合并为一条，aria2.github 作为品牌词并入（并非两个产品）
    ['Aria2', 'aria2 aria2.github', 'aria2.github.io', '项目主页挂在 GitHub Pages；aria2.github.io 与 aria2.github 是同一站'],
    ['Motrix', 'motrix', 'motrix.app', ''],
    ['XDown', 'xdown', 'xdown.org', ''],
    // 2026-12-09：FluxDown（开源下载器）—— 官网 + GitHub Releases 双入口。
    ['FluxDown', 'fluxdown', [
      { url: 'https://fluxdown.com', label: 'FluxDown 官网' },
      { url: 'https://github.com/zerx-lab/FluxDown/releases', label: 'GitHub 发布页' }
    ], ''],
    ['PuTTY', 'putty', [
      { url: 'putty.org', label: '常用入口' },
      { url: 'https://www.chiark.greenend.org.uk/~sgtatham/putty/latest.html', label: '开发者官方发布页' }
    ], 'PuTTY 由 Simon Tatham 维护，官方发布页挂在他本人的 chiark 站点上；putty.org 只是长期存在的社区入口，不是开发者主站'],
    ['WinSCP', 'winscp', 'winscp.net', ''],
    ['FileZilla', 'filezilla', 'filezilla-project.org', ''],
    // 旧（2026-11-22 前）：与上面那条完全重复（同产品、同站点、品牌词互为子串）
    // ['Aria2', 'aria2.github', 'aria2.github.io', ''],
  ]],

  // ========== 系统工具类 ==========
  ['系统工具类', [
    ['Uninstall Tool', 'uninstalltool', [
      { url: 'https://crystalidea.com/uninstall-tool', label: 'Uninstall Tool 官网' }
    ], 'Uninstall Tool 是 Geek Uninstaller 的增强版，开发者 CrystalIDEA 也出品其他软件'],
    ['Geek Uninstaller', 'geekuninstaller', [
      { url: 'https://geekuninstaller.com/download', label: 'Geek Uninstaller 官网下载页' }
    ], ''],
    ['Revo Uninstaller', 'revo', [
      { url: 'https://www.revouninstaller.com/', label: 'Revo Uninstaller 官网' },
      { url: 'https://www.revouninstaller.com/products/revo-uninstaller-pro/', label: 'Revo Uninstaller Pro 下载页' },
      { url: 'https://www.revouninstaller.com/products/revo-uninstaller-free/', label: 'Revo Uninstaller Free 下载页' },
      { url: 'https://www.revouninstaller.com/products/revo-registry-cleaner-pro/', label: 'Revo Registry Cleaner Pro 下载页' },
      { url: 'https://www.revouninstaller.com/products/revo-registry-cleaner-free/', label: 'Revo Registry Cleaner Free 下载页' }
    ], 'Revo Uninstaller 官网有多个产品下载页，均为官方入口'],
    ['IObit Uninstaller', 'iobit', [
      { url: 'https://www.iobit.com/en/advanceduninstallerpro.php', label: 'IObit Uninstaller 官网' }
    ], 'IObit 旗下产品，官网有多个版本；软件本身行为流氓，介意者慎用'],
    ['Total Uninstall', 'totaluninstall', [
      { url: 'https://www.martau.com/uninstaller-download.php', label: 'Total Uninstall 官网' }
    ], 'Total Uninstall 官网'],
    ['Hibit Uninstaller', 'hibit', [
      { url: 'https://hibitsoft.ir/Uninstaller.html', label: 'Hibit Uninstaller 官网' }
    ], 'Hibit Uninstaller 官网;伊朗站点，访问可能超时'],
    ['Bulk Crap Uninstaller', 'bulkcrapuninstaller bcu', [
      { url: 'https://www.bcuninstaller.com/', label: 'Bulk Crap Uninstaller 官网' },
      { url: 'https://github.com/BCUninstaller/Bulk-Crap-Uninstaller/releases', label: 'BC Uninstaller 的 GitHub 发布页' }
    ], 'Bulk Crap Uninstaller 官网'],
    ['ToDesk', 'todesk', [
      { url: 'todesk.com', label: '中国官网' },
      { url: 'todeskai.com', label: '国际站' }
    ], ''],
    ['向日葵远程控制', 'sunlogin oray', [
      { url: 'sunlogin.oray.com', label: '产品官网' },
      { url: 'oray.com', label: '贝锐（Oray）母公司站' }
    ], ''],
    ['TeamViewer', 'teamviewer', 'teamviewer.com', '⚠️ 2026-11-21 实测：teamviewer.cn 有 DNS 记录但抓不到任何响应，未列为中国站'],
    ['AnyDesk', 'anydesk', 'anydesk.com', '⚠️ 2026-11-21 实测：anydesk.cn 只有别名记录、没有 A 记录，不列为中国站'],
    ['驱动精灵', 'drivergenius', 'drivergenius.com', ''],
    ['驱动人生', '160.com', '160.com', '官网 160.com；避开捆绑下载器页面'],
    ['鲁大师', 'ludashi', 'ludashi.com', ''],
    // 2026-12-14：用户上报「图吧工具箱」一整族仿冒站（t8tool.cn / tbtools.net / tubapro.com /
    //   tubaapp.net / tubaw.cn / tubatool.org …），官方只有 tbtool.cn 一个域名。
    //   品牌词三形态：官网主干 tbtool、全拼 tubagongju、词根 tuba（必须带限定词才算命中，
    //   见 data/brands.js 的 BRAND_ROOT_QUALIFIERS —— tubatu.com 是土巴兔，不能被指到这儿）。
    ['图吧工具箱', 'tbtool tubagongju tbgjx tuba', [
      { url: 'tbtool.cn', label: '图吧工具箱官网' }
    ], '国产硬件检测工具合集；官网 tbtool.cn（用户 2026-12-14 确认：除它之外的 t8tool / tbtools / tuba* 全是仿冒）'],
    ['CPU-Z', 'cpuid cpuz', 'cpuid.com', 'CPU-Z / HWMonitor 同属 CPUID；cpu-z.com 同页'],
    ['HWMonitor', 'hwmonitor', 'cpuid.com', 'CPUID 出品'],
    ['HWiNFO', 'hwinfo', 'hwinfo.com', ''],
    ['AIDA64', 'aida64', 'aida64.com', ''],
    ['CrystalDiskMark / DiskInfo', 'crystaldiskmark crystaldiskinfo', 'crystalmark.info', '现主域 crystalmark.info，crystaldiskmark.info 为旧域'],
    ['Prime95', 'prime95 mersenne', 'mersenne.org', 'GIMPS 项目官网'],
    ['FurMark', 'furmark geek3d', 'geek3d.com', '白名单已于 2026-11-12 从 furmark.com（皮草行业站）修正为 geek3d.com；FurMark 由 Geeks3D 出品'],
    ['MemTest86', 'memtest86', 'memtest86.com', ''],
    ['TechPowerUp / GPU-Z', 'techpowerup gpuz', 'techpowerup.com', ''],
    ['MSI Afterburner', 'afterburner', 'msi.com', '微星官方工具页 msi.com/Landing/afterburner'],
    ['DiskGenius', 'diskgenius', [
      { url: 'diskgenius.cn', label: '中国站' },
      { url: 'diskgenius.com', label: '国际站（英文）' }
    ], '两站语言与安装包不同，均为官方'],
    ['傲梅分区助手', 'disktool aomei', [
      { url: 'disktool.cn', label: '中国站' },
      { url: 'aomeitech.com', label: '国际站 AOMEI' }
    ], '⚠️ 2026-11-21 实测：aomei.cn 已 301 到 chinaaomei.com（天津奥美自动化，与傲梅无关），不要拿它当官网'],
    ['Rufus', 'rufus', [
      { url: 'rufus.ie', label: '官网' },
      { url: 'https://github.com/pbatard/rufus/releases', label: 'GitHub 发布页' }
    ], '开发者 pbatard 的 GitHub Releases 即官方下载源'],
    ['Ventoy', 'ventoy', [
      { url: 'ventoy.net', label: '官网' },
      { url: 'https://github.com/ventoy/Ventoy/releases', label: 'GitHub 发布页' }
    ], ''],
    ['Everything', 'voidtools', 'voidtools.com', ''],
    ['CCleaner', 'ccleaner', 'ccleaner.com', '开发方 Piriform（piriform.com）现属 Gen Digital，piriform.com 只作旧域跳转'],
    ['微PE 工具箱', 'wepe', 'wepe.com.cn', ''],
    ['联想', 'lenovo', [
      { url: 'lenovo.com', label: '国际官网' },
      { url: 'lenovo.com.cn', label: '中国官网' }
    ], ''],
    ['戴尔', 'dell', 'dell.com', '中国站 dell.com.cn 301 到 dell.com/zh-cn（同一页，不单列）'],
    ['惠普', 'hp', [
      { url: 'hp.com', label: '国际官网' },
      { url: 'hp.com.cn', label: '中国官网' }
    ], '品牌词两个字母，右侧必须是非字母（hp-driver 命中、shop 不命中）'],
    ['华硕', 'asus', [
      { url: 'asus.com', label: '国际官网' },
      { url: 'asus.com.cn', label: '中国官网' },
      { url: 'rog.asus.com', label: 'ROG 玩家国度' }
    ], 'ROG 是华硕电竞子品牌，独立成站'],
    ['微星', 'msi', [
      { url: 'msi.com', label: '国际官网' },
      { url: 'msi.cn', label: '中国官网' }
    ], 'msi.cn 页面标题为「微星科技」，与全球站内容不同'],
    ['技嘉', 'gigabyte', [
      { url: 'gigabyte.com', label: '国际官网' },
      { url: 'gigabyte.cn', label: '中国官网' }
    ], 'gigabyte.cn 页面标题为「GIGABYTE 技嘉科技」，独立成站'],
    ['宏碁', 'acer', [
      { url: 'acer.com', label: '国际官网' },
      { url: 'acer.com.cn', label: '中国官网' }
    ], ''],
    // 旧（2026-11-22 前）：只有 xiaomi，下面另有一条「小米商城 / mi.com」重复条目
    // ['小米', 'xiaomi', [
    // 新（2026-11-22）：并入 mi.com 品牌词（带点写法，接 mi.com / mi.com.cn / mi.com-xxx 这类仿冒），商城站点本来就在本站点列表里
    ['小米', 'xiaomi mi.com', [
      { url: 'xiaomi.com', label: '官网' },
      { url: 'mi.com', label: '小米商城' }
    ], ''],
    ['三星', 'samsung', [
      { url: 'samsung.com', label: '国际官网' },
      { url: 'samsung.com.cn', label: '中国官网' }
    ], ''],
    ['西部数据', 'westerndigital', 'westerndigital.com', ''],
    ['希捷', 'seagate', 'seagate.com', ''],
    ['东芝', 'toshiba', 'toshiba.com', ''],
    ['金士顿', 'kingston', 'kingston.com', ''],
    ['罗技', 'logitech', [
      { url: 'logitech.com', label: '官网' },
      { url: 'logitechg.com', label: '罗技 G 游戏外设' }
    ], '中国站 logitech.com.cn 302 到 logitech.com/zh-cn（同一页，不单列）'],
    ['雷蛇', 'razer', [
      { url: 'razer.com', label: '国际官网' },
      { url: 'razer.com.cn', label: '中国官网' }
    ], ''],
    ['海盗船', 'corsair', 'corsair.com', ''],
    ['酷冷至尊', 'coolermaster', 'coolermaster.com', ''],
    ['猫头鹰 Noctua', 'noctua', 'noctua.at', ''],
    ['NZXT', 'nzxt', 'nzxt.com', ''],
    ['海韵 Seasonic', 'seasonic', 'seasonic.com', ''],
    ['安钛克 Antec', 'antec', 'antec.com', ''],
    ['追风者 Phanteks', 'phanteks', 'phanteks.com', ''],
    ['联力 Lian Li', 'lian-li', 'lian-li.com', ''],
    ['芝奇 G.SKILL', 'gskill', 'gskill.com', ''],
    ['十铨 TeamGroup', 'teamgroup', 'teamgroupinc.com', ''],
    ['威刚 ADATA', 'adata', 'adata.com', ''],
    ['英睿达 Crucial', 'crucial', 'crucial.com', ''],
    ['美光 Micron', 'micron', 'micron.com', ''],
    ['华擎 ASRock', 'asrock', 'asrock.com', ''],
  ]],
  // ========== 电商与支付类 ==========
  ['电商与支付类', [
    ['淘宝', 'taobao', 'taobao.com', ''],
    ['天猫', 'tmall', [
      { url: 'tmall.com', label: '中国站' },
      { url: 'tmall.hk', label: '天猫国际' }
    ], '天猫国际 tmall.hk 为独立站点（海外直供）'],
    ['阿里巴巴', 'alibaba', 'alibaba.com', '国内批发站 1688.com 已单列；alibabacloud.com 见「阿里云国际站」'],
    ['阿里云国际站', 'alibabacloud', 'alibabacloud.com', ''],
    ['阿里妈妈', 'alimama', 'alimama.com', ''],
    ['1688', '1688', '1688.com', ''],
    ['飞猪', 'fliggy alitrip', 'fliggy.com', ''],
    ['菜鸟网络', 'cainiao', 'cainiao.com', ''],
    ['蚂蚁集团', 'antgroup antfin', 'antgroup.com', ''],
    ['京东', 'jd jd.com jingdong', [
      { url: 'jd.com', label: '主站' },
      { url: 'global.jd.com', label: '京东全球售' },
      { url: 'jd.hk', label: '京东香港站' }
    ], ''],
    // 旧（2026-11-22 前）：只有 pinduoduo / pdd，跨境站 Temu 的仿冒站命中不了
    // ['拼多多', 'pinduoduo pdd', [
    ['拼多多', 'pinduoduo pdd temu', [
      { url: 'pinduoduo.com', label: '中国站' },
      { url: 'www.temu.com', label: '国际版 Temu' }
    ], 'Temu 为拼多多控股的跨境平台，站点完全独立；裸域 temu.com 会 302 到 http，写 www 才走 HTTPS'],
    ['寻梦信息', 'xunmeng', 'xunmeng.com', ''],
    ['美团', 'meituan', 'meituan.com', ''],
    ['大众点评', 'dianping', 'dianping.com', ''],
    ['口碑', 'koubei', 'koubei.com', ''],
    ['饿了么', 'ele.me', 'ele.me', ''],
    ['苏宁易购', 'suning', 'suning.com', ''],
    ['国美', 'gome', 'gome.com.cn', ''],
    ['闲鱼', 'goofish', 'goofish.com', ''],
    ['什么值得买', 'smzdm', 'smzdm.com', ''],
    ['返利网', 'fanli', 'fanli.com', ''],
    ['考拉海购', 'kaola', 'kaola.com', ''],
    ['当当网', 'dangdang', 'dangdang.com', ''],
    // 旧（单域名，2026-11-12）：只写了 amazon.cn，国际站无处可去
    // ['亚马逊', 'amazon', 'amazon.cn', ''],
    ['亚马逊', 'amazon', [
      { url: 'amazon.cn', label: '中国站' },
      { url: 'amazon.com', label: '国际站' }
    ], '⚠️ 2026-11-21 实测：amazon.cn 现在只剩「海外购」业务（首页标题为「海外购改版通知」）；短域 z.cn 301 到 amazon.cn（同一站，不单列）'],
    ['聚美优品', 'jumei', 'jumei.com', ''],
    ['凡客诚品', 'vancl', 'vancl.com', ''],
    ['唯品会', 'vipshop', 'vip.com', ''],
    ['莎莎', 'sasa.com', 'sasa.com', ''],
    ['丝芙兰', 'sephora', [
      { url: 'sephora.cn', label: '中国官网' },
      { url: 'sephora.com', label: '国际官网' }
    ], ''],
    ['优衣库', 'uniqlo', [
      { url: 'uniqlo.com', label: '国际官网' },
      { url: 'uniqlo.cn', label: '中国官网' }
    ], 'uniqlo.cn 标题为「优衣库网络旗舰店」，独立运营'],
    ['H&M', 'hm.com', 'hm.com', ''],
    ['ZARA', 'zara', [
      { url: 'zara.com', label: '国际官网' },
      { url: 'zara.cn', label: '中国官网' }
    ], 'zara.cn 标题为「飒拉（ZARA Online）」，为中国站'],
    ['耐克', 'nike', [
      { url: 'nike.com', label: '国际官网' },
      { url: 'nike.com.cn', label: '中国官网' }
    ], ''],
    ['阿迪达斯', 'adidas', [
      { url: 'adidas.com.cn', label: '中国官网' },
      { url: 'adidas.com', label: '国际官网' }
    ], ''],
    ['李宁', 'li-ning', 'li-ning.com', ''],
    ['安踏', 'anta', 'anta.com', ''],
    ['361 度', '361.com', '361.com', ''],
    ['特步', 'xtep', 'xtep.com', ''],
    ['鸿星尔克', 'erke', 'erke.com', ''],
    ['1 号会员店', 'yhd yhd.jd.com', 'yhd.jd.com', ''],
    // 旧（2026-11-22 前）：与「小米」条目同站点同产品，品牌词 mi.com 已并入上面那行
    // ['小米商城', 'mi.com', 'mi.com', ''],
    // 旧（2026-11-22 前）：国际版单独一行，从支付宝这边看不到
    // ['支付宝', 'alipay', 'alipay.com', '⚠️ 2026-11-21 实测 alipay.cn 返回 404，不是官网；国际版 alipayplus.com 已单列'],
    // 旧（2026-11-22 前）：只有 alipay，下面另有一条「支付宝（拼音域名）/ zhifubao」重复条目
    // ['支付宝', 'alipay', 'alipay.com', '⚠️ 2026-11-21 实测 alipay.cn 返回 404，不是官网；国际版为 Alipay+（alipayplus.com）', ['alipayplus']],
    ['支付宝', 'alipay zhifubao', 'alipay.com', '⚠️ 2026-11-21 实测 alipay.cn 返回 404，不是官网；国际版为 Alipay+（alipayplus.com）；zhifubao.com 是拼音写法', ['alipayplus']],
    ['支付宝国际', 'alipayplus', 'alipayplus.com', ''],
    // 旧（2026-11-22 前）：银联国际单独一行，从中国银联这边看不到
    // ['中国银联', 'unionpay', 'unionpay.com', '银联国际 unionpayintl.com、银联在线 up.com.cn、云闪付客服 95516.com 均已单列'],
    ['中国银联', 'unionpay', 'unionpay.com', '银联在线 up.com.cn、云闪付客服 95516.com 已单列；境外业务为银联国际（unionpayintl.com）', ['unionpayintl']],
    ['银联国际', 'unionpayintl', 'unionpayintl.com', ''],
    ['银联在线', 'up.com.cn', 'up.com.cn', ''],
    ['银联电子支付', 'chinapay', 'chinapay.com', ''],
    ['银联客服', '95516', '95516.com', ''],
    // 旧（2026-11-22 前）：只有 pay.weixin，下面另有一条「微信支付（商户）/ wechatpay wxpay」重复条目
    // ['微信支付', 'pay.weixin', 'pay.weixin.qq.com', ''],
    ['微信支付', 'pay.weixin wechatpay wxpay', 'pay.weixin.qq.com', 'wechatpay / wxpay 是商户侧的英文与缩写写法，站点与个人版同一个'],
    // 旧（2026-11-22 前）：与「支付宝」同站点，品牌词 zhifubao 已并入上面那行
    // ['支付宝（拼音域名）', 'zhifubao', 'alipay.com', ''],
    // 旧（2026-11-22 前）：与「微信支付」同站点，品牌词已并入上面那行
    // ['微信支付（商户）', 'wechatpay wxpay', 'pay.weixin.qq.com', '迁自云端补录'],
  ]],

  // ========== 地图与出行类 ==========
  ['地图与出行类', [
    ['百度地图', 'map.baidu baidumap', [
      { url: 'map.baidu.com', label: '网页版' },
      { url: 'lbsyun.baidu.com', label: '地图开放平台' }
    ], ''],
    ['高德地图', 'amap gaode autonavi', [
      { url: 'amap.com', label: '官网' },
      { url: 'ditu.amap.com', label: '网页版' },
      { url: 'lbs.amap.com', label: '开放平台' }
    ], ''],
    ['腾讯地图', 'map.qq', [
      { url: 'map.qq.com', label: '网页版' },
      { url: 'lbs.qq.com', label: '位置服务开放平台' }
    ], ''],
    ['滴滴出行', 'didi didiglobal', 'didiglobal.com', '⚠️ 2026-11-21 实测：didi.cn 只是一个「小桔备案」说明页，不是产品官网'],
    // 2026-11-21：本想在本类补「携程 / 去哪儿 / 12306」，但这三个品牌词已在「企业机构类」存在，
    //   本类若再写一次会被判重（先出现的生效、后出现的忽略），故只在原条目上补多站点。
  ]],

  // ========== 开发者与云服务类 ==========
  ['开发者与云服务类', [
    ['阿里云', 'aliyun aliyuncs', [
      { url: 'aliyun.com', label: '中国站' },
      { url: 'alibabacloud.com', label: '国际站' }
    ], '国际站账号、计费与中国站分开'],
    // 2026-12-06：cloud.tencent.cn 是被误报的官网（与 cloud.tencent.com 同一站点的国内入口）。
    ['腾讯云', 'tencentcloud cloud.tencent', [
      { url: 'cloud.tencent.com', label: '中国站' },
      { url: 'cloud.tencent.cn', label: '中国站（备用）' },
      { url: 'tencentcloud.com', label: '国际站' }
    ], 'intl.cloud.tencent.com 301 到 www.tencentcloud.com'],
    ['华为云', 'huaweicloud', 'huaweicloud.com', 'huaweicloud.cn 301 到 huaweicloud.com（同一页，不单列）'],
    ['百度智能云', 'baiducloud cloud.baidu', 'cloud.baidu.com', ''],
    ['GitHub', 'github', 'github.com', ''],
    ['Gitee', 'gitee', 'gitee.com', ''],
    ['GitLab', 'gitlab', 'gitlab.com', ''],
    ['GitHub Copilot', 'githubcopilot', 'github.com', ''],
    ['CSDN', 'csdn', 'csdn.net', ''],
    ['开源中国', 'oschina', 'oschina.net', ''],
    ['掘金', 'juejin', 'juejin.cn', ''],
    ['V2EX', 'v2ex', 'v2ex.com', ''],
    ['博客园', 'cnblogs', 'cnblogs.com', ''],
    ['Stack Overflow', 'stackoverflow', 'stackoverflow.com', ''],
    ['菜鸟教程', 'runoob', 'runoob.com', ''],
    ['W3School', 'w3school', [
      { url: 'w3school.com.cn', label: '中文站' },
      { url: 'w3schools.com', label: '国际站' }
    ], 'w3schools.com 为英文原站，与中文站内容各自维护'],
    ['LeetCode', 'leetcode', [
      { url: 'leetcode.cn', label: '中国站' },
      { url: 'leetcode.com', label: '国际站' }
    ], '两站题库与账号体系独立'],
    ['编程猫', 'codemao', 'codemao.cn', ''],
    ['吾爱破解', '52pojie', '52pojie.cn', ''],
    ['果核剥壳', 'ghxi', 'ghxi.com', ''],
    ['小众软件', 'appinn', 'appinn.com', ''],
    ['扩展迷', 'crxsoso', 'crxsoso.com', ''],
    ['Ubuntu', 'ubuntu', [
      { url: 'ubuntu.com', label: '国际官网' },
      { url: 'cn.ubuntu.com', label: '中文站' }
    ], ''],
    ['Debian', 'debian', 'debian.org', ''],
    ['Arch Linux', 'archlinux', 'archlinux.org', ''],
    ['Fedora', 'fedoraproject', 'fedoraproject.org', ''],
    ['CentOS', 'centos', 'centos.org', ''],
    ['openSUSE', 'opensuse', 'opensuse.org', ''],
    ['Kali Linux', 'kali', 'kali.org', ''],
    ['deepin 深度', 'deepin', 'deepin.org', ''],
    ['优麒麟', 'ubuntukylin', 'ubuntukylin.com', ''],
    ['统信 UOS', 'uniontech uos', 'uniontech.com', ''],
    ['Python', 'python', 'python.org', ''],
    ['Node.js', 'nodejs', 'nodejs.org', ''],
    ['Go', 'golang', [
      { url: 'go.dev', label: '官网（go.dev）' },
      { url: 'golang.org', label: '旧官网 / 文档域' }
    ], '2023 年起官方主站迁到 go.dev，golang.org 仍保留文档与下载'],
    ['Rust', 'rust-lang', 'rust-lang.org', ''],
    ['PHP', 'php', 'php.net', ''],
    ['Java', 'java', 'java.com', ''],
    ['Oracle', 'oracle', 'oracle.com', ''],
    ['Vue.js', 'vuejs', 'vuejs.org', ''],
    // 旧（2026-11-12）：reactjs.org 已 301 到 react.dev，主域应改
    // ['React', 'reactjs', 'reactjs.org', ''],
    // 旧（2026-11-22 前）：只有 reactjs，react-official.top 这类用 react 的仿冒站命中不了
    // ['React', 'reactjs', 'react.dev', '⚠️ 2026-11-21：reactjs.org 已 301 到 react.dev（官方新文档站）'],
    ['React', 'reactjs react', 'react.dev', '⚠️ 2026-11-21：reactjs.org 已 301 到 react.dev（官方新文档站）'],
    ['MySQL', 'mysql', 'mysql.com', ''],
    ['MariaDB', 'mariadb', 'mariadb.org', ''],
    ['PostgreSQL', 'postgresql', 'postgresql.org', ''],
    ['MongoDB', 'mongodb', 'mongodb.com', ''],
    ['Redis', 'redis', 'redis.io', ''],
    ['Nginx', 'nginx', [
      { url: 'nginx.org', label: '开源项目官网' },
      { url: 'nginx.com', label: '商业公司官网（F5）' }
    ], '两个站分属开源项目与商业实体，内容不同'],
    ['Apache', 'apache', 'apache.org', ''],
    ['WordPress', 'wordpress', [
      { url: 'wordpress.org', label: '开源项目官网' },
      { url: 'wordpress.com', label: '托管建站服务' }
    ], 'wordpress.com 是 Automattic 的托管服务，与 .org 分开'],
    ['Typecho', 'typecho', 'typecho.org', ''],
    ['Hexo', 'hexo', 'hexo.io', ''],
    ['Discuz', 'discuz', 'discuz.net', ''],
    ['Z-Blog', 'zblog', 'zblogcn.com', ''],
    ['DedeCMS', 'dedecms', 'dedecms.com', ''],
    ['PHPCMS', 'phpcms', 'phpcms.com', ''],
    ['帝国 CMS', 'empirecms', 'empirecms.com', ''],
    ['Notepad++', 'notepad-plus-plus', 'notepad-plus-plus.org', ''],
    ['Sublime Text', 'sublimetext', 'sublimetext.com', ''],
    ['JetBrains', 'jetbrains', 'jetbrains.com', ''],
    ['Visual Studio Code', 'visualstudio vscode', 'code.visualstudio.com', ''],
    ['Atom', 'atom.io', 'atom.io', '⚠️ 2026-11-21 实测 atom.io 已 301 到 GitHub 的「Sunsetting Atom」公告，项目 2022 年停止开发'],
    ['站长之家', 'chinaz', 'chinaz.com', ''],
    ['友盟', 'umeng', 'umeng.com', ''],
    ['TalkingData', 'talkingdata', 'talkingdata.com', ''],
    ['个推', 'getui', 'getui.com', ''],
    ['腾讯 Bugly', 'bugly', 'bugly.qq.com', ''],
    ['IPIP', 'ipip', 'ipip.net', ''],
    ['拨测', 'boce', 'boce.com', ''],
    ['站酷', 'zcool', 'zcool.com.cn', ''],
    ['UI 中国', 'ui.cn', 'ui.cn', ''],
    ['爱给网', 'aigei', 'aigei.com', ''],
    // 旧（2026-11-12）：gitbook.io 为旧域，现主域 gitbook.com
    // ['GitBook', 'gitbook', 'gitbook.io', ''],
    ['GitBook', 'gitbook', 'gitbook.com', '⚠️ gitbook.io 为旧域（现跳转到 gitbook.com），不单列'],
  ]],

  // ========== 游戏与加速器类 ==========
  ['游戏与加速器类', [
    // 2026-11-21：原来是多站点，实测 www.wegame.com 与 www.wegame.com.cn 页面标题完全一致（同一站），改回单域名
    ['腾讯游戏', 'wegame', 'wegame.com.cn', 'wegame.com 是同一站的别名（标题一致），不单列'],
    // 旧（2026-11-22 前）：中国区「蒸汽平台」是另一行，两边互不可见
    // ['Steam', 'steam', [
    //   { url: 'steampowered.com', label: '商店官网' },
    //   { url: 'steamcommunity.com', label: '社区官网' }
    // ], '社区与商店是两个独立站点，账号通用'],
    ['Steam', 'steam', [
      { url: 'steampowered.com', label: '商店官网' },
      { url: 'steamcommunity.com', label: '社区官网' }
    ], '社区与商店是两个独立站点，账号通用；中国区合规版为蒸汽平台（steamchina.com），账号互通', ['steamchina']],
    ['蒸汽平台', 'steamchina', 'steamchina.com', ''],
    ['Epic Games', 'epicgames', 'epicgames.com', ''],
    ['GOG', 'gog.com', 'gog.com', ''],
    ['EA', 'ea', 'ea.com', ''],
    ['育碧', 'ubisoft', 'ubisoft.com', ''],
    ['PlayStation', 'playstation', 'playstation.com', ''],
    ['Xbox', 'xbox', 'xbox.com', ''],
    ['任天堂', 'nintendo', [
      { url: 'nintendo.com', label: '国际官网' },
      { url: 'nintendo.com.hk', label: '香港官网' }
    ], ''],
    ['暴雪', 'blizzard battle.net', [
      { url: 'blizzard.com', label: '公司官网' },
      { url: 'battle.net', label: '暴雪战网' }
    ], 'battle.net 为游戏平台，与公司站分开'],
    ['拳头游戏', 'riotgames', 'riotgames.com', ''],
    ['英雄联盟', 'leagueoflegends', 'leagueoflegends.com', ''],
    ['米哈游', 'mihoyo', 'mihoyo.com', '国际品牌 HoYoverse 已单列（hoyoverse.com）'],
    ['原神', 'genshin', [
      { url: 'ys.mihoyo.com', label: '中国官网' },
      { url: 'mihoyo.com', label: '米哈游官网' }
    ], ''],
    ['米游社', 'miyoushe', 'miyoushe.com', ''],
    ['HoYoverse', 'hoyoverse', 'hoyoverse.com', ''],
    ['TapTap', 'taptap', 'taptap.com', ''],
    ['我的世界', 'minecraft', 'minecraft.net', ''],
    ['Mojang', 'mojang', 'mojang.com', ''],
    ['NGA', 'nga nga.cn', 'nga.cn', ''],
    ['17173', '17173', '17173.com', ''],
    ['多玩', 'duowan', 'duowan.com', ''],
    ['MC 百科', 'mcmod', 'mcmod.cn', ''],
    ['CurseForge', 'curseforge', 'curseforge.com', ''],
    ['小黑盒', 'xiaoheihe', 'xiaoheihe.cn', ''],
    ['网易 UU 加速器', 'uu.163 uu.163.com', 'uu.163.com', ''],
    ['迅游加速器', 'xunyou', 'xunyou.com', ''],
    ['雷神加速器', 'leigod', 'leigod.com', ''],
    ['奇游加速器', 'qiyou', 'qiyou.cn', ''],
  ]],

  // ========== 新闻与搜索类 ==========
  ['新闻与搜索类', [
    ['百度', 'baidu', 'baidu.com', ''],
    ['360 搜索', 'so.com', 'so.com', '360 公司官网 360.cn 已收在「360系」条目（安全软件类），此处不重复列出'],
    ['搜狗搜索', 'sogou soso', 'sogou.com', '搜狗已被腾讯收购，soso.com 为同主体废弃域'],
    ['DuckDuckGo', 'duckduckgo', 'duckduckgo.com', '迁自云端补录'],
    ['Bing', 'bing.com', 'bing.com', '2026-11-21 实测 cn.bing.com 跳转到 bing.com/?mkt=zh-CN（同一页，不单列）'],
    // 新（2026-11-21）：日本雅虎是独立公司运营的站点，页面与内容库完全分开
    ['Yahoo', 'yahoo', [
      { url: 'yahoo.com', label: '全球站' },
      { url: 'www.yahoo.co.jp', label: '日本雅虎' }
    ], '日本雅虎由 LY Corporation 独立运营（雅虎品牌授权），与全球站不是同一套编辑与账号体系'],
    ['今日头条', 'toutiao', [
      { url: 'toutiao.com', label: '主站' },
      { url: 'mp.toutiao.com', label: '头条号创作者平台' }
    ], '创作者后台独立成页，登录入口与主站分开'],
    // 旧（2026-11-22 前）：只有 163.com，下面另有一条「网易 163 邮箱 / 163」重复条目（同站点）
    // ['网易', '163.com', '163.com', '网易公司官网 netease.com 已收在「网易邮箱」条目（IM 与社交类），此处不重复列出'],
    // 新（2026-11-22）：并入纯数字品牌词 163（163vip.top / 163mail.top 这类仿冒靠它），门户与邮箱共用 163.com
    ['网易', '163.com 163', '163.com', '网易公司官网 netease.com 已收在「网易邮箱」条目（IM 与社交类），此处不重复列出；163 是邮箱域名的纯数字写法'],
    ['新浪', 'sina', 'sina.com.cn', '门户主站；微博 weibo.com 已单列（IM 与社交类），sina.cn 为移动版同站'],
    ['中华网', 'china.com', 'china.com', ''],
    ['人民网', 'people.com.cn', 'people.com.cn', '人民日报电子版 paper.people.com.cn 为同站子域，不单列'],
    ['新华网', 'xinhuanet', 'xinhuanet.com', '⚠️ 2026-11-21 实测：官网主域名已是 news.cn（标题与 xinhuanet.com 完全一致，同一站），两个域名都可用，故仍按单站点处理'],
    ['央视网', 'cctv', [
      { url: 'cctv.com', label: '央视网' },
      { url: 'cgtn.com', label: 'CGTN 国际台' }
    ], 'CGTN 为中央广播电视总台国际传播机构，独立站点、独立编辑'],
    ['中国新闻网', 'chinanews', 'chinanews.com.cn', '2026-11-21 实测 chinanews.com 与 chinanews.com.cn 标题完全一致（同一站，互为别名），不单列'],
    ['澎湃新闻', 'thepaper', 'thepaper.cn', ''],
    ['第一财经', 'yicai', [
      { url: 'yicai.com', label: '中国站' },
      { url: 'yicaiglobal.com', label: '一财全球 Yicai Global' }
    ], '英文站标题为「一财全球Yicai Global」，内容与中文站分开'],
    ['财新', 'caixin', [
      { url: 'caixin.com', label: '中文站' },
      { url: 'caixinglobal.com', label: '财新国际 Caixin Global' }
    ], '英文站独立编辑；⚠️ 2026-11-21 本机代理链路抓不到 caixinglobal.com 的响应，浏览器直连可开'],
    ['证券时报', 'stcn', 'stcn.com', ''],
    ['金融界', 'jrj', 'jrj.com.cn', ''],
    ['东方财富', 'eastmoney', 'eastmoney.com', '天天基金（fund.eastmoney.com）与股吧（guba.eastmoney.com）为同集团独立站点，天天基金已在金融类单列'],
    ['21 世纪经济报道', '21jingji', '21jingji.com', ''],
    ['华尔街见闻', 'wallstreetcn', 'wallstreetcn.com', ''],
    ['财联社', 'cls.cn', 'cls.cn', ''],
    ['天极网', 'yesky', 'yesky.com', ''],
    ['太平洋电脑网', 'pconline', 'pconline.com.cn', '太平洋汽车 pcauto.com.cn 是同集团另一品牌站，与本站内容无关，不列为第二官网'],
    ['IT168', 'it168', 'it168.com', ''],
    ['36 氪', '36kr', [
      { url: '36kr.com', label: '中文站' },
      { url: 'kr-asia.com', label: '英文站 KrASIA' }
    ], 'KrASIA 为 36 氪旗下英文科技媒体，独立域名独立编辑'],
    ['虎嗅', 'huxiu', 'huxiu.com', ''],
    ['爱范儿', 'ifanr', 'ifanr.com', ''],
    ['好奇心日报', 'qdaily', 'qdaily.com', '⚠️ 2026-11-21 实测：域名仍有 A 记录，但 https/http 均无任何响应（本机代理链路与直连均如此），站点实际已停运'],
    ['界面新闻', 'jiemian', 'jiemian.com', ''],
    ['蓝鲸财经', 'lanjinger', 'lanjinger.com', ''],
    ['果壳', 'guokr', 'guokr.com', ''],
  ]],

  // ========== 教育与考试类 ==========
  ['教育与考试类', [
    ['学信网', 'chsi', 'chsi.com.cn', '中国高等教育学生信息网（学历/学籍查询）'],
    ['阳光高考', 'gaokao.chsi', 'gaokao.chsi.com.cn', '教育部高校招生阳光工程指定平台'],
    ['教育部', 'moe', 'moe.gov.cn', '教育部教育考试院（四六级 / 教资 / 考研报名）另有站点，已单列「中国教育考试网」'],
    ['中国教育考试网', 'neea', 'neea.edu.cn', '教育部教育考试院官网：四六级、教师资格、考研等报名与成绩查询'],
    ['国家大学生就业服务平台', 'ncss', 'ncss.cn', '24365 校园招聘'],
    ['超星', 'chaoxing', 'chaoxing.com', '超星学习通 / 尔雅通识课'],
    ['中国教育在线', 'eol', 'eol.cn', ''],
    ['考研网', 'kaoyan', 'kaoyan.com', ''],
    ['考研365', 'kaoyan365', 'kaoyan365.com', ''],
    ['学而思', 'xueersi', [
      { url: 'xueersi.com', label: '学而思官网' },
      { url: 'tal.com', label: '好未来集团官网' }
    ], '好未来（TAL）为学而思母公司，集团站与业务站分开'],
    ['新东方', 'xdf neworiental', [
      { url: 'xdf.cn', label: '课程报名官网' },
      { url: 'neworiental.org', label: '新东方企业网' }
    ], '两站标题不同（「新东方官网」/「新东方企业网」），集团信息与课程报名分开'],
    ['新东方在线', 'koolearn', 'koolearn.com', ''],
    ['知学云', 'zhixue', 'zhixue.com', '实测跳 CAS 统一登录'],
    ['申请方', 'applysquare', 'applysquare.com', ''],
    // 旧（2026-11-12）：主域写的是 baijia.com，实测它 301 到 about.gaotu.cn，真正的主域是 gaotu.cn
    // ['高途', 'gaotu', 'baijia.com', 'baijia.com 实测跳 about.gaotu.cn（高途集团）'],
    ['高途', 'gaotu', 'gaotu.cn', '⚠️ baijia.com（原跟谁学域名）301 到 about.gaotu.cn，只作旧入口'],
    ['奥鹏教育', 'aofan', 'aofan.com', '⚠️ 2026-11-21 实测：域名有 A 记录但无任何响应，站点可能已停运'],
    ['自考365', 'zikao365', 'zikao365.com', ''],
    ['育路教育', 'yuloo', 'yuloo.com', ''],
    ['留学网', 'studyabroad', 'studyabroad.com.cn', ''],
    ['留学', 'liuxue', 'liuxue.com', '2026-11-21 实测：现在打开是「学而思留学」（出国留学咨询），已归入学而思体系；旧记录里跳 admin.qz100.com 的情况已不存在'],
    ['普通话水平测试', 'tpedutest', 'tpedutest.com', ''],
    ['驾考宝典', 'jiakaobaodian', 'jiakaobaodian.com', '迁自云端补录'],
    ['北京教育考试院', 'bjeea', 'bjeea.cn', ''],
    ['天津招考资讯网', 'zhaokao', 'zhaokao.net', ''],
    ['河北省教育考试院', 'hebeea', 'hebeea.edu.cn', ''],
    ['山西招生考试网', 'sxkszx', 'sxkszx.cn', ''],
    ['辽宁招生考试之窗', 'lnzsks', 'lnzsks.com', '实测确认'],
    ['吉林省教育考试院', 'jleea', 'jleea.com.cn', '备用域 jleea.edu.cn'],
    ['黑龙江省招生考试院', 'hljea lzk.hl', 'lzk.hl.cn', '备用域 hljea.cn'],
    ['上海市教育考试院', 'shmeea', 'shmeea.edu.cn', ''],
    ['江苏省教育考试院', 'jseea', 'jseea.cn', ''],
    ['浙江省教育考试院', 'zjzs', 'zjzs.net', ''],
    ['安徽省教育招生考试院', 'ahzsks', 'ahzsks.cn', ''],
    ['福建省教育考试院', 'eeafj', 'eeafj.cn', '实测确认'],
    ['江西省教育考试院', 'jxeea', 'jxeea.cn', ''],
    ['山东省教育招生考试院', 'sdzk', 'sdzk.cn', ''],
    ['河南省教育考试院', 'haeea', 'haeea.cn', ''],
    ['湖北省教育考试院', 'hbea', 'hbea.edu.cn', ''],
    ['湖南省教育考试院', 'hneao', 'hneao.cn', ''],
    ['广东省教育考试院', 'eeagd', 'eea.gd.gov.cn', '2026-11-12 修正：白名单原写 eeagd.edu.cn（不可达），真站为 eea.gd.gov.cn'],
    ['广西招生考试院', 'gxeea', 'gxeea.cn', '实测确认'],
    ['海南省考试局', 'hainan', 'hainan.gov.cn', '考试局在 ea.hainan.gov.cn'],
    ['重庆市教育考试院', 'cqksy', 'cqksy.cn', ''],
    ['四川省教育考试院', 'sceea', 'sceea.cn', ''],
    ['贵州省招生考试院', 'guizhou', 'guizhou.gov.cn', '考试院在 zsksy.guizhou.gov.cn'],
    ['云南省招生考试院', 'ynzs', 'ynzs.cn', '实测确认（云南省招考频道）'],
    ['陕西省教育考试院', 'sneea', 'sneea.cn', '实测确认'],
    ['甘肃省教育考试院', 'ganseea', 'ganseea.cn', ''],
    ['青海省教育考试网', 'qhjyks', 'qhjyks.com', ''],
    ['宁夏教育考试院', 'nxjyks', 'nxjyks.cn', ''],
    ['新疆教育考试院', 'xjzk', 'xjzk.gov.cn', '实测确认'],
    ['清华大学', 'tsinghua', 'tsinghua.edu.cn', ''],
    ['北京大学', 'pku', 'pku.edu.cn', ''],
    ['复旦大学', 'fudan', 'fudan.edu.cn', ''],
    ['上海交通大学', 'sjtu', 'sjtu.edu.cn', ''],
    ['浙江大学', 'zju', 'zju.edu.cn', ''],
    ['南京大学', 'nju', 'nju.edu.cn', ''],
    ['中国科学技术大学', 'ustc', 'ustc.edu.cn', ''],
    ['中山大学', 'sysu', 'sysu.edu.cn', ''],
    ['武汉大学', 'whu', 'whu.edu.cn', ''],
    ['哈尔滨工业大学', 'hit', 'hit.edu.cn', ''],
    ['华南理工大学', 'scut', 'scut.edu.cn', ''],
    ['中国传媒大学', 'cuc', 'cuc.edu.cn', ''],
    ['北京理工大学', 'bit', 'bit.edu.cn', ''],
    ['中国教育和科研网', 'edu', 'edu.cn', '高校统一域名（.edu.cn），短词护栏要求右侧非字母'],
  ]],

  // ========== 金融类 ==========
  ['金融类', [
    ['工商银行', 'icbc', [
      { url: 'icbc.com.cn', label: '中国官网' },
      { url: 'icbcasia.com', label: '工银亚洲（香港）' }
    ], '工银亚洲为工行香港子公司，独立站点与网银体系'],
    ['农业银行', 'abchina', 'abchina.com', ''],
    ['中国银行', 'boc', [
      { url: 'boc.cn', label: '中国银行' },
      { url: 'bochk.com', label: '中银香港' }
    ], '中银香港为独立上市子公司，独立站点；⚠️ 2026-11-21 本机代理链路抓不到 bochk.com 的响应，浏览器直连可开'],
    ['建设银行', 'ccb ccbchina', 'ccb.com', ''],
    ['交通银行', 'bankcomm', 'bankcomm.com', ''],
    ['邮储银行', 'psbc', 'psbc.com.cn', ''],
    ['招商银行', 'cmbchina', 'cmbchina.com', ''],
    ['民生银行', 'cmbc', 'cmbc.com.cn', ''],
    ['兴业银行', 'cib', 'cib.com.cn', ''],
    ['中信银行', 'citicbank', 'citicbank.com', ''],
    ['浦发银行', 'spdb', 'spdb.com.cn', ''],
    ['光大银行', 'cebbank', 'cebbank.com', ''],
    ['平安银行', 'pingan-bank bank.pingan', 'bank.pingan.com', '2026-11-21：补品牌词 bank.pingan —— 否则新增的 pingan（中国平安集团）会先命中，把 bank.pingan.com 认成集团站'],
    ['华夏银行', 'hxb', 'hxb.com.cn', ''],
    ['广发银行', 'cgbchina', 'cgbchina.com.cn', ''],
    ['浙商银行', 'czbank', 'czbank.com', ''],
    ['渤海银行', 'cbhb', 'cbhb.com.cn', ''],
    ['中国进出口银行', 'eximbank', 'eximbank.gov.cn', ''],
    ['国家开发银行', 'cdb', 'cdb.com.cn', ''],
    ['农业发展银行', 'adbc', 'adbc.com.cn', ''],
    ['北京银行', 'bankofbeijing', 'bankofbeijing.com.cn', ''],
    ['上海银行', 'bosc', 'bosc.cn', ''],
    ['江苏银行', 'jshbchina', 'jshbchina.com', ''],
    ['南京银行', 'njcb', 'njcb.com.cn', ''],
    ['宁波银行', 'nib', 'nib.com.cn', ''],
    ['杭州银行', 'hzbank', 'hzbank.com.cn', ''],
    ['青岛银行', 'qdccb', 'qdccb.com.cn', ''],
    ['大连银行', 'bankofdl', 'bankofdl.com', ''],
    ['厦门银行', 'xmccb', 'xmccb.com', ''],
    ['天津银行', 'tccb', 'tccb.com.cn', ''],
    ['哈尔滨银行', 'hrbcb', 'hrbcb.com.cn', ''],
    ['贵阳银行', 'bankofgy', 'bankofgy.com.cn', ''],
    ['重庆银行', 'cqcbank', 'cqcbank.com', ''],
    ['郑州银行', 'zzbank', 'zzbank.cn', ''],
    ['长沙银行', 'cscb', 'cscb.cn', ''],
    ['苏州银行', 'suzhoubank', 'suzhoubank.com', ''],
    ['兰州银行', 'lzbank', 'lzbank.com', ''],
    ['河北银行', 'hebbank', 'hebbank.com', ''],
    ['齐鲁银行', 'qlbank', 'qlbank.com.cn', ''],
    ['威海市商业银行', 'whccb', 'whccb.com.cn', ''],
    ['锦州银行', 'jinzhoubank', 'jinzhoubank.com.cn', ''],
    ['龙江银行', 'lhbchina', 'lhbchina.com', ''],
    ['上海农商银行', 'srcb', 'srcb.com.cn', ''],
    ['北京农商银行', 'bjrcb', 'bjrcb.com.cn', ''],
    ['广州农商银行', 'gzrcbank', 'gzrcbank.com', ''],
    ['重庆农商行', 'cqrcb', 'cqrcb.com.cn', ''],
    ['东莞银行', 'dongguanbank', 'dongguanbank.cn', ''],
    ['杭州联合银行', 'hzcbank', 'hzcbank.com.cn', ''],
    ['江西银行', 'jxbank', 'jxbank.com.cn', ''],
    ['广西北部湾银行', 'bhb', 'bhb.cn', ''],
    ['九江银行', 'jcbank', 'jcbank.com.cn', ''],
    ['徽商银行', 'hsbank', 'hsbank.com.cn', ''],
    ['山西银行', 'sxccb', 'sxccb.com.cn', '原晋商银行域名，2021 年山西银行承接'],
    ['南昌银行', 'nccbank', 'nccbank.com.cn', '2015 年已并入江西银行，白名单暂留'],
    ['包商银行', 'bsbchina', 'bsbchina.com', '2020 年已进入破产清算，白名单暂留'],
    ['汇丰银行', 'hsbc', [
      { url: 'hsbc.com.cn', label: '汇丰中国' },
      { url: 'hsbc.com', label: '汇丰集团' }
    ], '集团站（HSBC Holdings plc）与中国内地站内容、产品分开'],
    ['花旗银行', 'citibank', 'citibank.com.cn', ''],
    ['渣打银行', 'standardchartered', 'sc.com', ''],
    ['恒生银行', 'hangseng', [
      { url: 'hangseng.com.cn', label: '恒生中国' },
      { url: 'hangseng.com', label: '恒生银行（香港）' }
    ], '香港总行与内地法人银行为两套站点与网银'],
    ['法国巴黎银行', 'bnpparibas', 'bnpparibas.com.cn', ''],
    ['摩根大通', 'jpmorgan', 'jpmorgan.com.cn', ''],
    ['瑞银集团', 'ubs', 'ubs.com', ''],
    ['三菱日联银行', 'mufg', 'mufg.jp', ''],
    ['瑞穗银行', 'mizuhobank', 'mizuhobank.com', ''],
    ['华侨银行', 'ocbc', 'ocbc.com', ''],
    ['大华银行', 'uob', 'uob.com.sg', ''],
    ['马来亚银行', 'maybank', 'maybank.com', ''],
    ['美国银行', 'bankofamerica', 'bankofamerica.com', ''],
    ['德意志银行', 'deutschebank', 'deutschebank.com.cn', ''],
    ['荷兰国际集团', 'ing', 'ing.com', ''],
    ['荷兰合作银行', 'rabobank', 'rabobank.com', ''],
    ['工行客服', '95588', '95588.com', '客服短号站'],
    ['农行客服', '95599', '95599.com', '客服短号站'],
    ['招行客服', '95555', '95555.com', '客服短号站'],
    ['建行客服', '95533', '95533.com', '客服短号站'],
    ['交行客服', '95559', '95559.com', '客服短号站'],
    ['兴业客服', '95561', '95561.com', '客服短号站'],
    ['光大客服', '95595', '95595.com', '客服短号站'],
    ['民生客服', '95568', '95568.com', '客服短号站'],
    ['浦发客服', '95528', '95528.com', '客服短号站'],
    ['邮储客服', '95580', '95580.com', '客服短号站'],
    ['中信客服', '95577', '95577.com', '客服短号站'],
    ['国信证券', 'guosen', 'guosen.com.cn', ''],
    ['广发证券', 'gf', 'gf.com.cn', ''],
    // 旧（2026-11-12）：合并后主域已换，gtja.com 现在只做 301
    // ['国泰海通', 'gtja', 'gtja.com', '原国泰君安，2025 年与海通合并'],
    ['国泰海通', 'gtja gtht', 'gtht.com', '⚠️ 2026-11-21 实测：gtja.com 301 到 www.gtht.com（合并后新主域，标题「国泰海通证券」）；原国泰君安与海通证券 2025 年合并'],
    ['海通证券', 'haitong', 'haitong.com', '已并入国泰海通'],
    ['中信建投', 'csc108', 'csc108.com', ''],
    ['申万宏源', 'swhy swhysc', 'swhy.com', '备用域 sw2000.com.cn'],
    ['中金公司', 'cicc', 'cicc.com.cn', ''],
    ['长江证券', 'cijsc', 'cijsc.com.cn', ''],
    ['中泰证券', 'zts', 'zts.com.cn', '原齐鲁证券'],
    ['光大证券', 'ebscn', 'ebscn.com', ''],
    ['国元证券', 'gyzq', 'gyzq.com.cn', ''],
    ['东莞证券', 'dgzq', 'dgzq.com.cn', ''],
    ['华泰证券', 'htsec', 'htsec.com', 'huatai.com 证书已过期，不作官网'],
    ['华泰联合证券', 'htzq', 'htzq.com.cn', ''],
    ['东吴证券', 'dwzq', 'dwzq.com.cn', ''],
    ['齐鲁证券', 'qlzq', 'qlzq.com.cn', '已更名中泰证券，白名单暂留'],
    ['山西证券', 'sxzb', 'sxzb.com.cn', ''],
    ['国海证券', 'gxfc', 'gxfc.com.cn', '白名单原归「资管与 AMC」，实为券商'],
    ['招商证券', 'cmschina', 'cmschina.com', ''],
    ['天风证券', 'tfzq', 'tfzq.com.cn', ''],
    ['东方证券', 'orientsec', 'orientsec.com.cn', ''],
    ['中信证券', 'citics', 'citics.com', ''],
    ['中投公司', 'china-invs', 'china-invs.cn', '中国投资有限责任公司'],
    // 旧（2026-11-12）：主域拼写有误（带连字符），该域已无响应
    // ['中国人寿', 'china-life', 'china-life.com.cn', ''],
    ['中国人寿', 'china-life chinalife', 'chinalife.com.cn', '⚠️ 2026-11-21 实测：真正的主域是 chinalife.com.cn（无连字符，标题「中国人寿官网-保险·投资·银行」）；旧记录 china-life.com.cn 无任何响应'],
    ['中国人保', 'picc piccnet', 'picc.com', ''],
    ['中国太保', 'cpic', 'cpic.com.cn', ''],
    ['泰康保险', 'taikang', 'taikang.com', ''],
    // 旧（2026-11-12）：主域写成了旧入口 pa18.com
    // ['中国平安', 'pa18', 'pa18.com', 'pingan.com 为主站，此处收录旧入口'],
    ['中国平安', 'pa18 pingan', 'pingan.com', '⚠️ pa18.com 为早期旧入口，2026-11-21 实测无响应；主站是 pingan.com'],
    ['中国大地保险', 'ccic-net', 'ccic-net.com.cn', '2026-11-12 修正：白名单原写 ccic.com.cn，那是中国检验认证集团'],
    ['中宏保险', 'sunlife', 'sunlife.com.cn', ''],
    ['大都会人寿', 'metlife', 'metlife.com.cn', ''],
    ['友邦保险', 'aia', 'aia.com.cn', ''],
    ['安联保险', 'allianz', 'allianz.com.cn', ''],
    ['忠利保险', 'generali', 'generali.com.cn', ''],
    ['安达保险', 'chubb', 'chubb.com', ''],
    ['富卫保险', 'fwd', 'fwd.com', ''],
    ['宏利人寿', 'manulife', 'manulife.com.cn', ''],
    ['保诚', 'prudential', 'prudential.com.hk', ''],
    ['华夏基金', 'chinaamc', 'chinaamc.com', ''],
    ['基金买卖网', 'jjmmw', 'jjmmw.com', ''],
    ['天天基金', 'tiantianfunds', 'tiantianfunds.com', ''],
    ['天天基金（东财）', 'fund.eastmoney', 'fund.eastmoney.com', '2026-11-21 实测与 tiantianfunds.com 标题完全一致（同一站，互为别名）'],
    ['中国基金网', 'chinafund', 'chinafund.cn', ''],
    ['万家基金', 'wtfund', 'wtfund.com', ''],
    ['酷基金网', 'ourku', 'ourku.com', ''],
    ['中金所', 'cffex', 'cffex.com.cn', '中国金融期货交易所'],
    ['上期所', 'shfe', 'shfe.com.cn', '上海期货交易所'],
    ['大商所', 'dce', 'dce.com.cn', '大连商品交易所'],
    ['郑商所', 'czce', 'czce.com.cn', '郑州商品交易所'],
    ['上海国际能源交易中心', 'ine', 'ine.com.cn', ''],
    ['芝加哥商品交易所', 'cme', 'cme.com', ''],
    ['中国华融', 'huarong', 'huarong.com', '⚠️ 2026-11-21 实测：huarong.com 只返回「This is the default server vhost」默认页，站点已不再服务；公司已更名「中信金融资产」（新官网域名未确认，故不填写）'],
    // 旧（2026-11-12）：amc.cinda.com 已不可用，主域是 cinda.com.cn
    // ['中国信达', 'amc.cinda', 'amc.cinda.com', ''],
    ['中国信达', 'amc.cinda cinda', 'cinda.com.cn', '⚠️ 2026-11-21 实测：amc.cinda.com 无响应，中国信达官网为 cinda.com.cn'],
  ]],

  // ========== 企业机构类 ==========
  ['企业机构类', [
    ['中国移动', '10086 chinamobile', [
      { url: '10086.cn', label: '客户服务 / 网上营业厅' },
      { url: 'chinamobile.com', label: '集团官网' }
    ], '两站分工不同：10086.cn 面向个人业务办理，chinamobile.com 是集团公司站'],
    ['中国联通', '10010 chinaunicom', [
      { url: '10010.com', label: '客户服务 / 网上营业厅' },
      { url: 'chinaunicom.com', label: '集团官网' }
    ], ''],
    ['中国电信', 'chinatelecom', [
      { url: '189.cn', label: '网上营业厅' },
      { url: 'chinatelecom.com.cn', label: '集团官网' }
    ], '⚠️ 2026-11-21 实测：10000.com 现在是一家家装展会网站（「万有网」），与中国电信无关，原备注「10000.com 为客服站」有误'],
    ['澳门电讯', 'ctm', 'ctm.com.mo', '中国澳门'],
    ['中国移动香港', 'cmhk', 'cmhk.com', '中国香港'],
    ['数码通', 'smartone', 'smartone.com', '中国香港'],
    ['3 香港', 'three', 'three.com.hk', '中国香港'],
    ['香港电讯', 'pccw', 'pccw.com', '中国香港'],
    ['CSL', 'hkcsl', 'csl.com', '中国香港'],
    ['1O1O', '1010', '1010.com', '中国香港'],
    ['中国移动国际', 'cmlink', 'cmlink.com', ''],
    ['中国石油', 'cnpc petrochina', [
      { url: 'cnpc.com.cn', label: '集团公司站' },
      { url: 'petrochina.com.cn', label: '股份公司站' }
    ], '中国石油集团（CNPC）与上市主体中国石油股份（PetroChina）各自成站'],
    ['中国石化', 'sinopec', [
      { url: 'sinopec.com', label: '中国石化（股份）' },
      { url: 'sinopecgroup.com.cn', label: '集团公司站' }
    ], '2026-11-21 实测 sinopecgroup.com.cn 标题为「中国石化集团公司网站」'],
    ['中国海油', 'cnooc', 'cnooc.com', ''],
    ['申能集团', 'shenergy', 'shenergy.com', ''],
    ['华电集团', 'huadian', 'huadian.com', ''],
    ['中国华能', 'chng', 'chng.com.cn', ''],
    ['国家电投', 'spic', 'spic.com.cn', ''],
    ['国家能源集团', 'cgdc', 'cgdc.com.cn', ''],
    ['中广核', 'cgnpc', 'cgnpc.com.cn', ''],
    ['国家电网', 'sgcc', [
      { url: 'sgcc.com.cn', label: '公司官网' },
      { url: '95598.cn', label: '网上国网（客服）' }
    ], '95598.cn 为国家电网统一客户服务网站（电费查询 / 缴费）'],
    ['南方电网', 'csg', 'csg.cn', ''],
    ['中国电建', 'powerchina', 'powerchina.cn', ''],
    ['中国能建', 'ceec', 'ceec.net.cn', ''],
    ['宝武钢铁', 'baosteel', 'baosteel.com', ''],
    ['沙钢', 'shasteel', 'shasteel.com', ''],
    ['鞍钢', 'ansteel', 'ansteel.com', ''],
    ['武钢', 'wusteel', 'wusteel.com', '已并入宝武'],
    ['河北钢铁', 'hbisco', 'hbisco.com', ''],
    ['首钢', 'shougang', 'shougang.com', ''],
    ['太钢', 'taigang', 'taigang.com', ''],
    ['中国铝业', 'chinalco', 'chinalco.com', ''],
    ['江西铜业', 'jiangxi-copper', 'jiangxi-copper.com', ''],
    ['铜陵有色', 'tongling', 'tongling.com', ''],
    ['云铝股份', 'yunlu', 'yunlu.com', ''],
    ['紫金矿业', 'zijinmining', 'zijinmining.com', ''],
    ['洛阳钼业', 'cmoc', 'cmoc.com', ''],
    ['兖矿能源', 'yanzhoucoal', 'yanzhoucoal.com', ''],
    ['中国中煤', 'china-coal', 'china-coal.com', ''],
    ['神华集团', 'shenhua', 'shenhua.com', ''],
    ['中工国际', 'camce', 'camce.com', ''],
    ['中国化工', 'chemchina', 'chemchina.com', ''],
    ['中化集团', 'sinochem', 'sinochem.com', ''],
    ['先正达', 'syngenta', 'syngenta.cn', ''],
    ['雅苒', 'yara', 'yara.com', ''],
    ['蓝星', 'bluestar', 'bluestar.com', ''],
    ['万华化学', 'wanhua', 'wanhua.com', ''],
    ['海化集团', 'haihua', 'haihua.com', ''],
    ['上汽集团', 'saicmotor', 'saicmotor.com', ''],
    ['一汽集团', 'faw', 'faw.com', '2026-11-21 实测 faw.com 与 faw.com.cn 标题一致（「中国第一汽车集团有限公司」），同一站，不单列'],
    // 旧（2026-11-12）：dongfeng.com 裸域没有 A 记录、www 也无响应
    // ['东风汽车', 'dongfeng', 'dongfeng.com', ''],
    ['东风汽车', 'dongfeng dfmc', 'dfmc.com.cn', '⚠️ 2026-11-21 实测：dongfeng.com 裸域无 A 记录、www.dongfeng.com 无响应；东风汽车集团官网为 dfmc.com.cn（标题「东风汽车集团有限公司」）'],
    ['吉利汽车', 'geely', 'geely.com', ''],
    ['奇瑞汽车', 'chery', 'chery.cn', ''],
    ['长城汽车', 'greatwallmotor gwm', [
      { url: 'greatwallmotor.com', label: '中国官网' },
      { url: 'gwm-global.com', label: '海外官网 GWM' }
    ], '⚠️ 2026-11-21 实测 gwm-global.com 为长城汽车海外集团站（GWM Group）；greatwallmotor.com 在本机链路抓不到响应'],
    ['比亚迪', 'byd', 'byd.com', '2026-11-21 实测 bydauto.com 301 到 byd.com/cn（同一站，不单列）'],
    // 旧（2026-11-12）：gac.com.cn 已 301 到 gacgroup.com
    // ['广汽集团', 'gac', 'gac.com.cn', ''],
    ['广汽集团', 'gac gacgroup gacmotor', [
      { url: 'gacgroup.com', label: '集团官网' },
      { url: 'gacmotor.com', label: '广汽传祺' }
    ], '⚠️ gac.com.cn 301 到 gacgroup.com（新主域）；gacmotor.com 是乘用车品牌传祺的独立站；品牌词补 gacgroup / gacmotor（gac 在 gacgroup 里会被字母边界挡住）'],
    ['广汽丰田', 'gac-toyota', 'gac-toyota.com', ''],
    ['广汽本田', 'gac-honda', 'gac-honda.com', ''],
    ['宝马中国', 'bmw', 'bmw.com.cn', ''],
    ['奔驰中国', 'benz', 'benz.com.cn', ''],
    ['奥迪中国', 'audi', 'audi.cn', ''],
    ['一汽大众', 'volkswagen', 'volkswagen.com.cn', ''],
    ['丰田中国', 'toyota', 'toyota.com.cn', ''],
    ['本田中国', 'honda', 'honda.com.cn', ''],
    ['日产中国', 'nissan', 'nissan.com.cn', ''],
    ['福特中国', 'ford', 'ford.com.cn', ''],
    ['通用中国', 'gm', 'gm.com.cn', ''],
    ['现代汽车', 'hyundai', 'hyundai.com.cn', ''],
    ['起亚汽车', 'kia', 'kia.com.cn', ''],
    ['马自达', 'mazda', 'mazda.com.cn', ''],
    ['斯巴鲁', 'subaru', 'subaru.com.cn', ''],
    ['三菱汽车', 'mitsubishi', 'mitsubishi.com.cn', ''],
    ['沃尔沃中国', 'volvo', 'volvo.com.cn', ''],
    ['特斯拉中国', 'tesla', 'tesla.cn', ''],
    ['蔚来汽车', 'nio', 'nio.cn', ''],
    ['小鹏汽车', 'xpeng', 'xpeng.com', ''],
    ['理想汽车', 'lixiang', 'lixiang.com', ''],
    ['威马汽车', 'wmotor', 'wmotor.com', ''],
    ['雷丁汽车', 'levdeo', 'levdeo.com', ''],
    ['天际汽车', 'enovate', 'enovate.com', ''],
    ['极狐汽车', 'arcfox', 'arcfox.com', ''],
    ['海尔', 'haier', 'haier.com', '2026-11-21 实测 haier.cn 302 到 haier.com/cn（同一站，不单列）'],
    ['海信', 'hisense', 'hisense.com', ''],
    ['TCL', 'tcl', 'tcl.com', ''],
    ['创维', 'skyworth', 'skyworth.com', ''],
    ['格力', 'gree', 'gree.com', '2026-11-21 实测 gree.com.cn 跳回 gree.com（同一站，不单列）'],
    ['美的', 'midea meidi', [
      { url: 'midea.com', label: '集团官网' },
      { url: 'midea.cn', label: '美的商城' }
    ], 'midea.cn 是美的官方直营商城（标题「美的商城 - 美的集团官方商城网站」），与集团站内容不同'],
    ['长虹', 'changhong', 'changhong.com', '2026-11-21 实测跳转 cn.changhong.com（同一站的中文域，不单列）'],
    ['康佳', 'konka', 'konka.com', ''],
    // 旧（2026-11-12）：galanz.com 已 301 到 galanz.com.cn
    // ['格兰仕', 'galanz', 'galanz.com', ''],
    ['格兰仕', 'galanz', 'galanz.com.cn', '⚠️ 2026-11-21 实测 galanz.com 301 到 galanz.com.cn（主域已换）'],
    ['老板电器', 'robam', 'robam.com', ''],
    ['华帝', 'vatti', 'vatti.com', ''],
    ['欧派', 'oppel', 'oppel.com', ''],
    ['苏泊尔', 'supor', 'supor.com', ''],
    ['九阳', 'joyoung', 'joyoung.com', ''],
    ['卡萨帝', 'casarte', 'casarte.com', ''],
    ['统帅', 'leader', 'leader.com', ''],
    ['小天鹅', 'littleswan', 'littleswan.com', ''],
    ['国资委', 'sasac', 'sasac.gov.cn', ''],
    ['国机集团', 'china-mae', 'china-mae.com', ''],
    // 旧（2026-11-12）：airchina.com 已无响应，国航官网是 airchina.com.cn
    // ['国航', 'airchina', 'airchina.com', ''],
    ['国航', 'airchina', 'airchina.com.cn', '⚠️ 2026-11-21 实测：airchina.com 无响应；官网为 airchina.com.cn（标题「中国国际航空公司」）'],
    ['南航', 'csair', 'csair.com', ''],
    ['东航', 'ceair', 'ceair.com', ''],
    ['深航', 'shenzhenair', 'shenzhenair.com', ''],
    ['海南航空', 'hainanairlines', 'hainanairlines.com', ''],
    ['厦门航空', 'xiamenair', 'xiamenair.com', ''],
    ['上海航空', 'shanghaiair', 'shanghaiair.com', ''],
    ['春秋航空', 'springairlines', 'springairlines.com', ''],
    ['吉祥航空', 'juneyaoair', 'juneyaoair.com', ''],
    ['西部航空', 'westair', 'westair.cn', ''],
    ['奥凯航空', 'okair', 'okair.net', ''],
    ['华夏航空', 'chinaexpressair', 'chinaexpressair.com', ''],
    ['中国铁路 12306', '12306', 'www.12306.cn', '⚠️ 2026-11-21 实测：裸域 12306.cn 会 302 到 http://www.12306.cn（降级到 HTTP），写 www.12306.cn 才能直接走 HTTPS'],
    ['中国铁路', 'china-railway', 'china-railway.com.cn', ''],
    ['中国高铁', 'crh', 'crh.com.cn', ''],
    ['港铁', 'mtr', 'mtr.com.hk', '中国香港'],
    ['顺丰速运', 'sf-express', 'sf-express.com', '2026-11-21 实测 sf-express.com.cn 跳回 sf-express.com（同一站，不单列）'],
    ['顺丰（旧域）', 'sfbchina', 'sfbchina.com', ''],
    ['中通快递', 'zto', 'zto.com', ''],
    ['圆通速递', 'yto8000', 'yto8000.com', ''],
    ['韵达速递', 'yundaex', 'yundaex.com', ''],
    ['申通快递', 'sto', 'sto.cn', ''],
    ['极兔速递', 'jt-express', 'jt-express.com', ''],
    ['德邦快递', 'deppon', 'deppon.com', ''],
    ['日日顺', 'dblogistics', 'dblogistics.com', ''],
    ['中国邮政 EMS', 'ems', 'ems.com.cn', ''],
    ['中国邮政', 'chinapost', 'chinapost.com.cn', ''],
    ['壹米滴答', 'yimidida', 'yimidida.com', ''],
    ['货拉拉', 'huolala', 'huolala.com', ''],
    ['快宝', 'kuaibao', 'kuaibao.com', ''],
    ['万科', 'vanke', 'vanke.com', ''],
    ['碧桂园', 'countrygarden bgy', 'countrygarden.com', ''],
    ['恒大', 'evergrande', 'evergrande.com', ''],
    ['保利发展', 'poly', 'poly.com.cn', ''],
    ['中冶集团', 'cem', 'cem.com.cn', ''],
    ['华润置地', 'crland', [
      { url: 'crland.com.hk', label: '香港上市站' },
      { url: 'crland.com.cn', label: '中国内地站' }
    ], '两站分别为港股与内地业务入口'],
    ['龙湖', 'longfor', 'longfor.com', ''],
    ['绿城', 'greentown', 'greentown.com.cn', ''],
    ['新城控股', 'seazen', 'seazen.com.cn', ''],
    ['融创中国', 'sunac', 'sunac.com.cn', ''],
    ['金地集团', 'gemdale', 'gemdale.com', ''],
    ['龙光集团', 'logan', 'logan.com.hk', ''],
    ['世茂集团', 'shimao', 'shimao.com', ''],
    ['荣盛发展', 'rsh', 'rsh.com.cn', ''],
    ['中梁控股', 'zhongliang', 'zhongliang.com', ''],
    ['中骏集团', 'zhongjun', 'zhongjun.com', ''],
    ['雅居乐', 'agile', 'agile.com.cn', ''],
    ['中国建筑', 'cscec', 'cscec.com', '2026-11-21 实测 cscec.com.cn 与 cscec.com 标题一致（都是「中国建筑」），同一站，不单列'],
    // 旧（2026-11-12）：crec.com 是错的 —— 实测该域已属美国高力国际（Colliers）
    // ['中国中铁', 'crec', 'crec.com', ''],
    ['中国中铁', 'crec', 'www.crec.cn', '⚠️ 2026-11-21 实测：crec.com 已指向美国高力国际（Colliers）的页面，与中国中铁无关；官网为 www.crec.cn（中国中铁股份有限公司），裸域无 A 记录'],
    ['中国铁建', 'crcc', 'crcc.cn', ''],
    ['中交建', 'ccccltd', 'ccccltd.cn', ''],
    ['徐工集团', 'xcmg', 'xcmg.com', ''],
    ['中联重科', 'zoomlion', 'zoomlion.com', '白名单另有 zoomliion.com（错拼，已移除）'],
    // 旧（2026-11-12）：sany.com 实测不存在（NXDOMAIN）
    // ['三一重工', 'sany', 'sany.com', ''],
    ['三一重工', 'sany', 'sany.com.cn', '⚠️ 2026-11-21 实测：sany.com 为 NXDOMAIN（域名不存在）；官网为 sany.com.cn（标题「三一集团 | 三一重工」）'],
    ['柳工', 'liugong', 'liugong.com', ''],
    ['山河智能', 'sunward', 'sunward.com', ''],
    ['北京建工', 'bjjs', 'bjjs.com', ''],
    ['药监局', 'nmpa', 'nmpa.gov.cn', ''],
    ['卫健委', 'nhc', 'nhc.gov.cn', ''],
    ['疾控中心', 'chinacdc', 'chinacdc.com', ''],
    ['丁香园', 'dxy', 'dxy.com', ''],
    ['好大夫', 'haodf', 'haodf.com', ''],
    ['寻医问药', 'xywy', 'xywy.com', ''],
    ['家庭医生在线', 'familydoctor', 'familydoctor.com.cn', ''],
    ['健康科普', 'jkkp', 'jkkp.com', ''],
    ['健客网', 'jianke', 'jianke.com', ''],
    ['药房网', 'yaofang', 'yaofang.com', ''],
    ['梅斯医学', 'medsci', 'medsci.com', ''],
    ['生物谷', 'bioon', 'bioon.com', ''],
    ['沈阳药科大学', 'syphu', 'syphu.com', ''],
    ['国药集团', 'sinopharm', 'sinopharm.com', ''],
    ['石药集团', 'cspc', 'cspc.com', ''],
    ['华兰生物', 'hualanbio', 'hualanbio.com', ''],
    ['万泰生物', 'wantai', 'wantai.com', ''],
    ['康泰生物', 'kangtai', 'kangtai.com', ''],
    ['智飞生物', 'zhifeishengwu', 'zhifeishengwu.com', ''],
    ['复星医药', 'fosunpharma', [
      { url: 'fosunpharma.com', label: '复星医药' },
      { url: 'fosun.com', label: '复星集团' }
    ], '集团站与上市子公司站分开'],
    ['恒瑞医药', 'hengrui', 'hengrui.com', ''],
    ['翰森制药', 'hansoh', 'hansoh.cn', ''],
    ['三生制药', '3sbio', '3sbio.com', ''],
    ['同方药业', 'tongfang', 'tongfang.com', ''],
    ['携程', 'ctrip trip', [
      { url: 'ctrip.com', label: '中国站' },
      { url: 'trip.com', label: '国际站 Trip.com' }
    ], '国际站 trip.com 的内容、币种、客服与中国站分开'],
    ['去哪儿', 'qunar', 'qunar.com', ''],
    ['艺龙', 'elong', 'elong.com', ''],
    ['同程旅行', 'ly tongcheng', 'ly.com', ''],
    ['途牛', 'tuniu', 'tuniu.com', ''],
    ['马蜂窝', 'mafengwo', 'mafengwo.cn', ''],
    ['驴妈妈', 'lvmama', 'lvmama.com', ''],
    // 旧（2026-11-12）：huazhu.com 已 301 到 hworld.com
    // ['华住集团', 'huazhu', 'huazhu.com', ''],
    ['华住集团', 'huazhu hworld', 'hworld.com', '⚠️ 2026-11-21 实测：huazhu.com 301 到 hworld.com（集团英文品牌 H World 的新主域）'],
    ['锦江酒店', 'jinjiang', [
      { url: 'jinjiang.com', label: '锦江国际集团' },
      { url: 'jinjianghotels.com', label: '锦江酒店' }
    ], '集团站与酒店业务站分开'],
    ['首旅集团', 'btg', 'btg.com.cn', ''],
    ['如家', 'homeinns', 'homeinns.com', ''],
    ['7 天酒店', '7daysinn', '7daysinn.com', ''],
    ['万豪', 'marriott', 'marriott.com', ''],
    ['希尔顿', 'hilton', 'hilton.com', ''],
    ['洲际', 'ihg', 'ihg.com', ''],
    ['雅高', 'accor', 'accor.com', ''],
    ['温德姆', 'wyndham', 'wyndham.com', ''],
    ['香格里拉', 'shangri-la', 'shangri-la.com', ''],
    ['凯宾斯基', 'kempinski', 'kempinski.com', ''],
    ['路易威登', 'lv', 'lv.com', ''],
    ['Visa', 'visa', 'visa.com', ''],
    ['万事达', 'mastercard', 'mastercard.cn', ''],
    ['贵州茅台', 'moutai', 'moutai.com.cn', ''],
    ['五粮液', 'wuliangye', 'wuliangye.com.cn', ''],
    ['泸州老窖', 'luzhoulaojiao', 'luzhoulaojiao.com', ''],
    ['洋河', 'yanghe', 'yanghe.com', ''],
    ['古井贡酒', 'gujing', 'gujing.com.cn', ''],
    ['剑南春', 'jnc', 'jnc.com.cn', ''],
    ['牛栏山', 'niulanshan', 'niulanshan.com.cn', ''],
    ['青岛啤酒', 'tsingtao', [
      { url: 'tsingtao.com.cn', label: '中国官网' },
      { url: 'tsingtao.com', label: '英文官网（股份公司）' }
    ], '2026-11-21 实测两站标题不同（「青岛啤酒官方网站」/「Tsingtao Brewery Co.,Ltd.」）'],
    ['雪花啤酒', 'snowbeer', 'snowbeer.com.cn', ''],
    ['燕京啤酒', 'yanjing', 'yanjing.com.cn', ''],
    ['珠江啤酒', 'zjbeer', 'zjbeer.com', ''],
    ['可口可乐', 'coca-cola', 'coca-colacompany.com', '2026-11-21 实测 coca-cola.com 301 到 coca-colacompany.com（同一站的两个门牌，不单列）'],
    ['百事', 'pepsi', [
      { url: 'pepsi.com', label: '品牌官网' },
      { url: 'pepsico.com', label: '百事公司' }
    ], '品牌站与百事公司（PepsiCo）集团站分开'],
    ['雀巢', 'nestle', [
      { url: 'nestle.com.cn', label: '雀巢中国' },
      { url: 'nestle.com', label: '全球官网' }
    ], '⚠️ 2026-11-21 本机访问 nestle.com 被浏览器校验页拦截（403），站点本身正常'],
    ['伊利', 'yili', 'yili.com', ''],
    ['蒙牛', 'mengniu', 'mengniu.com', ''],
    ['旺旺', 'want-want', 'want-want.com', ''],
    ['康师傅', 'masterkong', 'masterkong.com.cn', ''],
    ['中粮', 'cofco', 'cofco.com', ''],
    ['农夫山泉', 'nongfu-spring', 'nongfu-spring.com', ''],
    ['娃哈哈', 'wahaha', 'wahaha.com', ''],
    ['统一企业', 'uni-president', 'uni-president.com', ''],
    ['光明乳业', 'brightdairy', 'brightdairy.com', ''],
    ['三元食品', 'sanyuan', 'sanyuan.com', ''],
    ['国家电影局', 'cin', 'cin.gov.cn', ''],
    ['住建部', 'mohurd', 'mohurd.gov.cn', ''],
    ['人社部', 'mohrss', 'mohrss.gov.cn', ''],
    ['财政部', 'mof', 'mof.gov.cn', ''],
    ['商务部', 'mofcom', 'mofcom.gov.cn', ''],
    ['发改委', 'ndrc', 'ndrc.gov.cn', ''],
    ['工信部', 'miit', 'miit.gov.cn', ''],
    ['市场监管总局', 'samr', 'samr.gov.cn', ''],
    ['海关总署', 'customs', 'customs.gov.cn', ''],
    ['税务总局', 'tax', 'tax.gov.cn', ''],
    ['IBM', 'ibm', 'ibm.com', ''],
    ['Intel', 'intel', [
      { url: 'intel.com', label: '全球官网' },
      { url: 'intel.cn', label: '英特尔中国' }
    ], ''],
    ['AMD', 'amd', 'amd.com', '2026-11-21 实测 amd.com.cn 301 到 amd.com/zh-cn（同一站，不单列）'],
    ['英伟达', 'nvidia', [
      { url: 'nvidia.com', label: '全球官网' },
      { url: 'nvidia.cn', label: '英伟达中国' }
    ], ''],
    ['LG', 'lg', 'lg.com', ''],
    ['索尼', 'sony', [
      { url: 'sony.com', label: '全球官网' },
      { url: 'sony.com.cn', label: '索尼中国' }
    ], 'sony.com.cn 标题为「索尼（中国）有限公司企业官网」'],
    ['松下', 'panasonic', 'panasonic.cn', ''],
    ['日立', 'hitachi', 'hitachi.com', ''],
    ['夏普', 'sharp', 'sharp.cn', ''],
    ['飞利浦', 'philips', 'philips.com.cn', '2026-11-21 实测 philips.com 301 到 philips.com.cn（中国站才是主域，全球站为 philips.com/global）'],
    ['博世', 'bosch', [
      { url: 'bosch.com', label: '全球官网' },
      { url: 'bosch.com.cn', label: '博世中国' }
    ], 'bosch.com.cn 标题为「主页 | 博世在中国」'],
    ['西门子', 'siemens', 'siemens.com', '2026-11-21 实测 siemens.com.cn 301 到 siemens.com/zh-cn（同一站，不单列）'],
    ['通用电气', 'ge', 'ge.com', ''],
    ['霍尼韦尔', 'honeywell', 'honeywell.com', ''],
    ['3M', '3m', '3m.com', ''],
    ['杜邦', 'dupont', [
      { url: 'dupont.com', label: '全球官网' },
      { url: 'dupont.cn', label: '杜邦中国' }
    ], 'dupont.cn 标题为「DuPont China 中国」'],
    ['巴斯夫', 'basf', 'basf.com', ''],
    ['拜耳', 'bayer', [
      { url: 'bayer.com', label: '全球官网' },
      { url: 'bayer.com.cn', label: '拜耳中国' }
    ], ''],
    ['诺华', 'novartis', [
      { url: 'novartis.com', label: '全球官网' },
      { url: 'novartis.com.cn', label: '诺华中国' }
    ], 'novartis.com.cn 标题为「诺华集团中文官方网站」'],
    ['辉瑞', 'pfizer', [
      { url: 'pfizer.com', label: '全球官网' },
      { url: 'pfizer.com.cn', label: '辉瑞中国' }
    ], ''],
    ['罗氏', 'roche', 'roche.com', ''],
    ['葛兰素史克', 'gsk', 'gsk.com', ''],
    ['强生', 'jnj', [
      { url: 'jnj.com', label: '全球官网' },
      { url: 'jnj.com.cn', label: '强生中国' }
    ], '⚠️ 2026-11-21 本机取不到 jnj.com.cn 的标题（页面由 JS 渲染），域名与站点均存在'],
    ['联合利华', 'unilever', [
      { url: 'unilever.com', label: '全球官网' },
      { url: 'unilever.com.cn', label: '联合利华中国' }
    ], '⚠️ 2026-11-21 本机访问 unilever.com.cn 返回 403（WAF 拦截），站点存在'],
    ['宝洁', 'pg', [
      { url: 'pg.com', label: '全球官网' },
      { url: 'pg.com.cn', label: '宝洁中国' }
    ], ''],
    ['达能', 'danone', [
      { url: 'danone.com', label: '全球官网' },
      { url: 'danone.com.cn', label: '达能中国' }
    ], '2026-11-21 实测 danone.com.cn 标题为「达能：知名跨国食品饮料公司」'],
    ['宜家', 'ikea', [
      { url: 'ikea.com', label: '全球官网' },
      { url: 'ikea.cn', label: '宜家中国（含电商）' }
    ], 'ikea.cn 为中国区官网兼官方商城，价格与配送只适用于中国内地'],
    ['家乐福', 'carrefour', [
      { url: 'carrefour.com', label: '全球官网' },
      { url: 'carrefour.com.cn', label: '家乐福中国' }
    ], '⚠️ 2026-11-21 本机访问 carrefour.com.cn 返回 403（WAF 拦截），站点存在'],
    ['沃尔玛', 'walmart', [
      { url: 'walmart.com', label: '全球官网' },
      { url: 'walmart.cn', label: '沃尔玛中国' }
    ], ''],
    ['麦德龙', 'metro', 'metro.com.cn', ''],
    ['欧尚', 'auchan', 'auchan.com', ''],
    ['大润发', 'rt-mart', 'rt-mart.com', '2026-11-21 实测 rt-mart.com.cn 与 rt-mart.com 标题一致（同一站，不单列）'],
    ['百胜', 'yum', 'yum.com', ''],
    ['肯德基', 'kfc', 'kfc.com.cn', ''],
    // 旧（2026-11-12）：mcd.com.cn 实测 NXDOMAIN（域名不存在）
    // ['麦当劳', 'mcd', 'mcd.com.cn', ''],
    ['麦当劳', 'mcd mcdonalds', 'mcdonalds.com.cn', '⚠️ 2026-11-21 实测：mcd.com.cn 为 NXDOMAIN（域名不存在）；麦当劳中国官网为 mcdonalds.com.cn；品牌词补 mcdonalds 才能让官方域名自己命中（mcd 在 mcdonalds 里会被字母边界挡住）'],
    ['星巴克', 'starbucks', [
      { url: 'starbucks.com.cn', label: '星巴克中国' },
      { url: 'starbucks.com', label: '全球官网' }
    ], ''],
  ]],

  // ========== 平台与生态类 ==========
  ['平台与生态类', [
    ['Vercel', 'vercel', 'vercel.com', ''],
    ['Netlify', 'netlify', 'netlify.com', ''],
    ['Cloudflare', 'cloudflare', [
      { url: 'cloudflare.com', label: '全球官网' },
      { url: 'cloudflare-cn.com', label: '中国区合作站' }
    ], 'cloudflare-cn.com 为中国区合作运营站点（标题同为 Cloudflare），面向中国大陆的接入与备案咨询'],
    ['Render', 'render', 'render.com', ''],
    ['Heroku', 'heroku', 'heroku.com', ''],
    ['Replit', 'replit', 'replit.com', ''],
    ['Let\'s Encrypt', 'letsencrypt', 'letsencrypt.org', ''],
    ['DigiCert', 'digicert', 'digicert.com', ''],
    ['Sectigo', 'sectigo', 'sectigo.com', ''],
    ['GlobalSign', 'globalsign', [
      { url: 'globalsign.com', label: '全球官网' },
      { url: 'globalsign.cn', label: 'GlobalSign 中国' }
    ], ''],
    ['SSL.com', 'ssl.com', 'ssl.com', ''],
    ['Entrust', 'entrust', 'entrust.com', ''],
    ['GeoTrust', 'geotrust', 'geotrust.com', ''],
    ['Thawte', 'thawte', 'thawte.com', ''],
    ['VeriSign', 'verisign', 'verisign.com', ''],
    ['IdenTrust', 'identrust', 'identrust.com', ''],
    ['ZeroSSL', 'zerossl', 'zerossl.com', ''],
    ['hCaptcha', 'hcaptcha', 'hcaptcha.com', ''],
    ['reCAPTCHA', 'recaptcha', 'recaptcha.net', ''],
    ['Google 静态资源', 'gstatic', 'gstatic.com', '前端公共库'],
    ['Google API', 'googleapis', 'googleapis.com', 'OAuth / 公共 API'],
    ['SilverFox Guard', 'silverfoxguard', 'silverfoxguard.dpdns.org', '项目自有分发页'],
    ['SilverFox Guard（主域）', 'silverfoxguard.top', 'silverfoxguard.top', '项目自有分发页'],
    // 旧（单域名，2026-11-12）：只显示 workbuddy.cn，CodeBuddy 那一半用户找不到入口
    // ['WorkBuddy', 'workbuddy', 'workbuddy.cn', 'WorkBuddy 官网'],
    // 新（2026-11-18）：同品牌两个官网，第二个是链接级（挂在 codebuddy.cn 的 /work/ 路径）
    ['WorkBuddy', 'workbuddy', [
      'https://www.workbuddy.cn',
      'https://www.workbuddy.ai',
      { url: 'https://cloud.tencent.com/product/workbuddy', label: '腾讯云产品页' },
      { url: 'https://www.codebuddy.cn/work/', label: 'CodeBuddy 站点' }
    ], 'WorkBuddy 有两个官方入口：workbuddy.cn 主站与 codebuddy.cn/work/（同一产品的另一域名）'],
    ['凯德荣个人域', 'cloud.gjhdr', 'cloud.gjhdr.xyz', '个人开发者官方域'],
  ]],

  // ========== 用户反馈与个人站点类 ==========
  ['用户反馈与个人站点类', [
    ['个人站点', 'technologyehco', 'technologyehco.us.ci', '反馈确认加白'],
    ['个人站点（荔枝账本）', 'lycheeledger', 'lycheeledger.cn', '反馈确认加白'],
    ['个人站点（mcode）', 'mcode.space', '0bcjstko9509h.space.mcode.cn', '反馈确认加白'],
    ['个人站点（mcode 2）', 'mcode2.space', 'uiso44xg1go9p.space.mcode.cn', '反馈确认加白'],
    ['个人站点（mcode 3）', 'mcode3.space', 'ae0kcokdy1z45.space.mcode.cn', '反馈确认加白'],
    ['个人站点（小麦）', 'xiaomai.cc', '360.xiaomai.cc.cd', '反馈确认加白'],
    // 旧（2026-11-28）：与「办公与文档类」的希沃白板条目重复（品牌词同为 seewo），
    //   已合并到那条，站点里保留了本行的 d.seewo.com（教学终端页）。
    // ['希沃', 'seewo', 'd.seewo.com', '教学终端页'],
    ['8kmm', '8kmm', '8kmm.com', '反馈确认加白'],
    ['冰点文库', 'bingdian', 'bingdiancn.com', '反馈确认加白'],
    ['GeoGebra', 'geogebra', 'geogebra.org', '数学教学工具'],
    ['JimmyKing 个人站', 'jimmyking', 'gunsaw-level-codes.jimmyking.dev', '反馈确认加白'],
    ['机房管理助手', 'jfglzs', 'jfglzs.com', '反馈确认加白'],
    ['MCAPKS', 'mcapks', 'mcapks.net', '反馈确认加白'],
    ['木木地理', 'mumu-dili', 'mumu-dili.pages.dev', '个人教学站（Pages）'],
    ['视觉族', 'shijuezu', 'shijuezu.com', '反馈确认加白'],
    ['Sparanoid', 'sparanoid', 'sparanoid.com', '反馈确认加白'],
    ['SPES 科技', 'spestech', 'spestech.com', '反馈确认加白'],
    ['AdGuard 商店镜像', 'rg-adguard', 'store.rg-adguard.net', '第三方商店镜像（非 AdGuard 官方）'],
    ['卡饭论坛', 'kafan', 'bbs.kafan.cn', '安全软件社区'],
  ]],

];

// ★ 2026-11-18：站点规格归一化（支持「多官网」与「链接级官网」）
//   背景：一个品牌常有不止一个官网（WorkBuddy 有 workbuddy.cn 与 codebuddy.cn/work/），
//   也有软件根本没有「主机名意义上的官网」（qBittorrent-Enhanced-Edition 只发 GitHub Releases）。
//   旧的「一个品牌 → 一个主机名」表达不了这两种情况，于是在**数据层**加一层归一化，
//   analyzer / 说明页 / 云端补录三处共用同一个函数，避免各写一套校验。
//   返回统一结构 { url, host, label, kind }：
//     url   —— 带协议的完整地址（主机名级固定为 https://host，链接级保留原协议与路径）
//     host  —— 主机名（小写、去端口），供「同注册域」判定与 .domain 兼容字段使用
//     label —— 自定义文案，空串表示「由说明页自动编号（官网1 / 官网2 …）」
//     kind  —— 'host' 主机名级 / 'link' 链接级
//   校验刻意保守：只收 http(s)、必须有点号分隔的域名、不允许空白 / 引号 / 反斜杠 / 通配符。
//   宁可让一条脏数据被丢弃并在控制台告警，也不要把 `javascript:` 或半截说明文字塞进 href。

export { CORRECT_SITE_CATALOG };