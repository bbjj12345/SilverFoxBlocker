/*
 * src/data/brands.js —— 品牌关键词 / 非品牌通用词 / 友情链接大牌库
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 2667-2754 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// ============ 品牌关键词（用于域名仿冒检测：段匹配 / 子串 / 堆叠 / 编辑距离；命中但非官方域 → 仿冒）============
const BRAND_KEYWORDS = [
  'wechatpay','微信支付','alipay','支付宝','deepseek','chatglm','智谱清言','kimi','openai','chatgpt','doubao','豆包','tongyi','通义千问','xinghuo','讯飞星火','yiyan','文心一言',
  'bilibili','哔哩哔哩','iqiyi','爱奇艺','youku','优酷','mgtv','芒果tv','kugou','酷狗','kuwo','酷我','netease','网易云音乐','qqmusic','qq音乐','weiyun','腾讯微云','aliyundrive','阿里云盘',
  'quark','夸克网盘','baidupan','百度网盘','wps','金山办公','dingtalk','钉钉','feishu','飞书','weixin','微信','wechat','企业微信','todesk','向日葵',
  'sunlogin','teamviewer','anydesk','lenovo','联想','360安全卫士','huorong','火绒','qq','腾讯qq','sougou','搜狗','pinyin','输入法','baidu','百度','taobao','淘宝','tmall','天猫','jd','京东',
  'pinduoduo','拼多多','meituan','美团','aliyun','阿里云','tencent','腾讯云','huawei','华为云','csdn','gitee','github','juejin','掘金','zhihu','知乎','toutiao','今日头条','amap','高德','didiglobal','滴滴',
  'xunlei','迅雷','winrar','7-zip','bandizip','2345','好压','ludashi','鲁大师','drivergenius','驱动精灵','qqbrowser','qq浏览器','chrome','谷歌浏览器','firefox','火狐','edge','microsoft','mozilla',
  'moonshot','月之暗面','volcengine','火山引擎','xfyun','科大讯飞','bigmodel','wechat','android','chrome','clash','verge','potplayer','蓝奏云','lanzou','金蝶','kingdee','用友','ufida','航天信息','金税','税控','财务','erp',
  // 研究中高频被仿冒、原词库缺漏的对象
  'telegram','teams','微软teams','有道','有道翻译','youdao','比特浏览器','bitbrowser','快连','快连vpn','letsvpn','纸飞机','易翻译','货币换算','汇率转换','flash','搜狗浏览器','sogou浏览器',
  // 外国知名软件/模拟器（用户上报 rpcs3.io 仿冒 rpcs3 官方，需识别其为仿冒站）
  'rpcs3','ps3模拟器','pcsx2','ppsspp','xenia','cemu','yuzu','ryujinx','dolphin模拟器','cemu模拟器','retroarch','epsxe','citra','duckstation','rpcs3模拟器',
  // 海外主流软件品牌（仿冒站高频目标，扩充至 ~121 个品牌）
  'adobe','photoshop','premiere','aftereffects','illustrator','lightroom','acrobat','reader','pdf','vlc','potplayer','kmplayer','gomplayer','audacity','obs','ffmpeg',
  'office','word','excel','powerpoint','outlook','onenote','onenote','teams','skype','zoom','webex','slack','discord','telegram','thunderbird','foxmail','notepad','notepad++','sublime','vscode','visualstudiocode','jetbrains','pycharm','intellij',
  'chrome','chromium','brave','opera','vivaldi','safari','yandex','tor','centbrowser','maxthon','firefox','edge','internetexplorer','ie',
  'winrar','winzip','7zip','bandizip','peazip','360zip','haozip','2345好压','2345zip','2345看图王','2345浏览器','2345','ludashi','cpuz','hwmonitor','aida64','crystaldiskmark','crystaldiskinfo','prime95','furmark','memtest86','gpuz','msiafterburner','afterburner',
  'idm','internetdownloadmanager','fdm','freedownloadmanager','qbittorrent','utorrent','bittorrent','transmission','aria2','motrix','xdown',
  'avast','avg','kaspersky','bitdefender','eset','mcafee','norton','symantec','trendmicro','malwarebytes','avira','drweb','panda','gdata','f-secure','sophos','comodo','zonealarm','claymore',
  'asus','gigabyte','msi','asrock','corsair','kingston','samsung','westerndigital','seagate','toshiba','lg','dell','hp','acer','logitech','razer','steelseries','cherry','coolermaster','noctua','phanteks','lianli','nzxt','antecc','seasonic','corsair','gskill','teamgroup','adata','crucial','micron',    'intel','amd','nvidia',
  // 银狐木马化投递物品牌（来自用户提交样本静态分析：bzy.exe=A Great VPN/NextVPN LLC；shanlian_VPN_64.exe=闪连VPN）
  '闪连','shanlian','闪连vpn','nextvpn','agreatvpn','a great vpn','nextvpn llc',
  // 全球高危钓鱼品牌（非中国区官方域，但为银狐/钓鱼高发仿冒目标，显式补入）
  'paypal','facebook','whatsapp','instagram','netflix','linkedin','twitter','tiktok',
  // ★ 2026-12-14：国产硬件检测工具「图吧工具箱」（官网 tbtool.cn，用户上报一整族仿冒站）。
  //   中文词只参与页面文本匹配（域名里不可能出现中文），英文片段才参与域名仿冒判定。
  //   · tbtool     —— 官网主域主干，也是 t8tool（8↔b 形近）/ tbtools（加 s）两条漏检的锚点；
  //   · tubagongju —— 「图吧工具」全拼，仿冒站最常见的长写法；
  //   · tuba       —— 只做**词根**：必须与限定词拼接才算仿冒，见 BRAND_QUALIFIER_RULES
  //                   （裸 tuba 是乐器词，tubatu.com 是土巴兔的官网，一律不能命中）。
  'tbtool','tubagongju','tbgjx','图吧工具箱','tuba'
];

// ============ 品牌词的「限定词规则」（2026-12-14）============
// 一条数据，两种语义，由 bare 字段区分：
//   bare:'none'  —— **词根**：单独出现不构成「这是该品牌」的证据（裸 tuba.com 是乐器站，
//                   tubatu.com 是土巴兔官网，tubemate.net 是 TubeMate），
//                   只有「词根 + 限定词」才算仿冒（tubapro / tubaapp / tubatool / tubaw）。
//                   段精确匹配 / 编辑距离 / 数字形近三条分支一律不使用这些词。
//   bare:'spoof' —— **完整品牌词**：裸用本身就是抢注（tbtool.com 是仿冒），
//                   本表只额外放行「品牌 + 限定词」这一种拼接形态，用来补上
//                   「去掉品牌词后剩下的既不是数字、也不在通用词缀表里」的漏检
//                   （tbtoolbox / tbtoolxz / tbtool-download）。
// 拼接判定：标签以品牌词开头（或 -/_ 分隔）→ 去掉品牌词与数字后，剩余必须能被本表限定词
//   完整切分（最长优先，可叠加：gongjuxiang = gongju + xiang；toolbox = tool + box）。
//   切不动的剩余（tubatu 的 tu、tubemate 的 mate）一律放过 —— 宁可漏，不误伤。
// 维护：新增条目只改这里；判定逻辑在 src/domain/engine/index.js（_rootQualifiedOK / _kwSubstrOK）。
const BRAND_QUALIFIER_COMMON = [
  'tool', 'tools', 'toolbox', 'box',                    // 工具 / 工具箱
  'gj', 'gongju', 'gongjuxiang',                        // 拼音缩写与全拼
  'app', 'pro', 'plus', 'soft', 'pc', 'portable',       // 软件形态
  'down', 'download', 'dl', 'xz', 'setup', 'install',   // 下载 / 安装
  'az', 'anzhuang', 'crack', 'pojie', 'mianfei', 'free', 'green', 'lvse', // 破解 / 免费 / 绿色
  'guanwang', 'xiazai', 'ruanjian', 'zhan',              // 官网 / 下载 / 软件 / 站
  'w', 'wang', 'wz', 'wangzhan',                         // 网 / 网站
  'cn', 'com', 'net', 'org', 'site', 'web', 'online', 'official', 'vip' // 站别后缀
];
const BRAND_QUALIFIER_RULES = {
  // 完整品牌词：裸用照常判仿冒，这里只补拼接形态
  'tbtool': { bare: 'spoof', quals: BRAND_QUALIFIER_COMMON },
  // 词根：必须带限定词才算仿冒（裸用放过）
  'tuba': { bare: 'none', quals: BRAND_QUALIFIER_COMMON }
};

// ============ 「单一官网」品牌：不要用「同 SLD」当所有权证据（2026-12-14）============
// analyzer 的 _brandSelfVerdict 默认认定「注册域主干恰好等于品牌词」＝品牌方自有站点
// （adguard.info / kaspersky.io 确实如此，那是防止把品牌方的备用域判成仿冒）。
// 但这条前提对小厂/国产工具不成立：tbtool.com / tbtool.net / tbtool.org 全是抢注，
// 官方只有 tbtool.cn 一个域名（用户 2026-12-14 确认）。
// 列进本表的品牌：同 SLD 的其它后缀**不再**自动豁免，照常走品牌仿冒判定
// （官方域名本身仍由白名单 OFFICIAL_DOMAINS 豁免，不受影响）。
// 收录门槛：必须核实「官方只持有一个域名」。不确定就别写进来 —— 写错会把品牌方的
//   真实地区站/备用域判成仿冒（这正是该豁免当初存在的理由）。
const BRAND_SOLE_DOMAINS = ['tbtool', 'tubagongju', 'tbgjx'];

// ============ 通用词 / 非品牌词（域名仿冒判定专用）============
// ⚠️ 2026-10-29 实测误报（btsow.live 被判「域名仿冒官方品牌」，STRONG +60）：
//   命中的"品牌词"并不是本表维护的品牌，而是**从 OFFICIAL_DOMAINS 自动派生**出来的：
//     live  ← live.com  （Microsoft Live 服务）
//     tool  ← tool.lu   （吾爱破解工具站）
//     code  ← code.org
//     book  ← book.com
//     china ← china.com
//   这些都是**普通英文名词 / 行业通用词**，任何人都能拿来做域名主干；
//   一旦进入品牌词表，`xxx.live` / `tool.xxx` / `code.top` 这类正常域名
//   就会命中「域名段精确匹配品牌词」而被判仿冒 —— 这就是"字段乱匹配"：
//   把**通用词字段**（甚至**后缀字段**）当成了**品牌名字段**。
//
// 本表 = 品牌词的「专有性闸门」：凡在此表中的词，一律不得充当品牌名
//        参与域名仿冒判定（analyzer.js 的 SPOOF_KEYWORDS / 派生词表均按此过滤）。
// 注意：像 office / edge / teams 这类**产品名**不在表内 —— 它们确实是可被仿冒的品牌。
const BRAND_GENERIC_WORDS = [
  // ---- 通用英文名词（最常被当作域名主干）----
  'live','tool','tools','code','book','books','china','chinese','english','world','free','news',
  'home','house','hotel','host','hosting','domain','domains','website','websites','web','page','pages',
  'site','sites','online','offline','shop','shops','store','stores','sale','sales','deal','deals',
  'discount','buy','sell','market','mall','cart','cloud','server','servers','data','file','files',
  'upload','download','downloads','media','image','images','photo','photos','video','videos','audio',
  'music','movie','movies','film','game','games','play','player','app','apps','software','hardware',
  'computer','tech','technology','digital','network','net','internet','mail','email','chat','forum',
  'bbs','blog','blogs','wiki','post','posts','article','articles','info','information','service',
  'services','support','help','center','centre','contact','about','account','user','users','member',
  'members','login','register','search','find','view','views','list','lists','index','main','default',
  'test','demo','preview','old','new','latest','first','last','next','top','best','good','great',
  'nice','cool','fun','hot','pro','plus','max','mini','mega','ultra','super','smart','quick','fast',
  'easy','simple','safe','security','secure','trust','credit','card','cards','bank','money','finance',
  'financial','pay','payment','payments','order','orders','gift','gifts','box','group','team',
  'company','business','work','works','job','jobs','career','careers','meeting','travel','tour',
  'tourism','food','drink','coffee','tea','health','doctor','medicine','care','love','life','earth',
  'sky','sun','moon','star','stars','night','day','week','month','year','time','clock','watch','run',
  'move','go','get','now','one','two','three','all','any','some','many','few','more','less','most',
  'open','public','private','global','local','national','international','city','town','state',
  'street','road','park','garden','studio','labs','lab','agency','inc','ltd','llc','corp','soft',
  'solution','solutions','system','systems','pdf','reader','afterburner','browser','tools',
  // ---- 常见中文通用词 ----
  '科技','网络','软件','下载','官网','商城','新闻','视频','音乐','游戏','工具','企业','服务','平台','中心','门户',
  // ---- 廉价 / 通用顶级域（注册局统一分配，永远不可能是"被仿冒的品牌"）----
  'top','xyz','shop','vip','cc','ren','wang','pw','click','link','online','fun','rest','icu','buzz',
  'work','date','trade','country','stream','gq','cf','ml','tk','ga','nic','cyou','red','ink','mobi',
  'pro','ltd','store','win','xin','racing','monster','loan','su','ru','live','club','site','tech',
  'space','press','host','design','dev','app','one','today','zone','works','expert','tips','guru',
  'ninja','rocks','fans','email','factory','digital','group','center','town','city','run','live'
];

// 友情链接区块「指向无关大牌」检测专用品牌库：银狐伪官方下载站模板常在页脚「友情链接」里
// 塞一堆百度/淘宝/QQ/微信等大牌外链来显得正规。命中这些大牌且非本站品牌才算「无关」。
const FRIENDLY_LINK_BRANDS = [
  'baidu','百度','taobao','淘宝','tmall','天猫','jd','京东','pinduoduo','拼多多','meituan','美团','alipay','支付宝',
  'wechat','微信','qq','腾讯','tencent','sina','新浪','weibo','微博','netease','网易','163','youku','优酷','iqiyi','爱奇艺',
  'bilibili','哔哩哔哩','kugou','酷狗','douyin','抖音','toutiao','今日头条','didi','滴滴','ctrip','携程','360','lenovo','联想',
  'xiaomi','小米','huawei','华为','oppo','vivo','suning','苏宁','jumei','聚美','58','赶集','ganji','baixing','百姓','zhihu','知乎',
  'csdn','qqbrowser','qq浏览器','sogou','搜狗','uc','ucbrowser','uc浏览器','todesk','向日葵','teamviewer','anydesk','wps','金山','kingsoft',
  'kuaishou','快手','qqmusic','qq音乐','网易云音乐','baixing','百姓网','soso','sohu','搜狐','qqgame','wegame','steam'
];

// 与"下载 / 安装"相关的上下文词

export { BRAND_KEYWORDS, BRAND_GENERIC_WORDS, BRAND_QUALIFIER_RULES, BRAND_SOLE_DOMAINS, FRIENDLY_LINK_BRANDS };