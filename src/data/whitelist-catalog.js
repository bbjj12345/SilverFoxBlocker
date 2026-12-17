/*
 * src/data/whitelist-catalog.js —— 内置白名单目录（OFFICIAL_DOMAINS 的唯一来源）
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 9-380 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// ============ 本地名单目录（大类 → 小项 → 域名）============
// 结构：CATALOG = [ [大类, [ [小项, '域名 域名 …', '备注'], … ]], … ]
//  · 大类 = 业务领域（安全软件类 / 浏览器类 / 金融类 …）
//  · 小项 = 该领域下的品牌系或机构子类（360系 / 腾讯系 / 银行 / 证券 …）
//  · 域名一律小写、空格分隔；同一域名只允许出现在一个小项里（首次出现生效，重复会被丢弃并告警）
//  · 条目可含 `*` / `?` 通配（写法与护栏见下方「通配符写法」）
// 下方 OFFICIAL_DOMAINS / KNOWN_BAD_DOMAINS 全部由目录派生，判定逻辑（analyzer.js）无需改动。
// 维护方式：只改本目录，不要再单独往扁平数组里塞域名——扁平数组是派生产物。
//
// 判定语义（与派生前完全一致）：
//   WHITELIST_CATALOG → OFFICIAL_DOMAINS → 精确 + 子域后缀命中即「早期退出」判安全，永不拦截
//   BLACKLIST_CATALOG → KNOWN_BAD_DOMAINS → 命中即判 danger，永不豁免
//   EXCEPTION_DOMAINS → 内置「黑名单例外」→ 可推翻内置黑名单，不能推翻云端黑名单（2026-11-23）
//
// ============ 通配符写法（2026-11-11 新增）============
// 两个目录的域名串里都可以直接写通配，由 analyzer.js 的 _splitBuiltinList 编译成主机名正则：
//   `*`  匹配**同一个域名标签内**的任意字符（不跨 `.`）
//   `?`  匹配单个非点字符
//   例：'*bot.qpefh.com'      → 命中 7f3abot.qpefh.com / xbot.qpefh.com
//       'abi0?.8msg8.com'    → 命中 abi04.8msg8.com / abi0x.8msg8.com
//       '*.cdn-bad.top'      → 归一为后缀条目 cdn-bad.top（覆盖全部子域），与直接写域名等价
//   护栏：TLD 位禁通配（`*.com` / `foo.*` / 裸 `*` 会被丢弃），条目必须 ≥2 个标签、长度 4–253；
//        被拒条目只进诊断，不报错、不影响其余条目。
// 2026-11-12：取消「每条名单最多 400 条通配」的上限——通配改为按尾部标签分桶查找，
//   条数只影响内存，不影响单个页面判定的耗时，因此不再需要截断（截断＝静默失效）。
// ⚠️ 写通配时不要做任何「清洗」：`?` 是通配符不是 query 起点，`*` 也不能被 split/replace 掉。
//   目录串按空白分词、整串小写化后原样传给编译器，中间不做 URL 解析或解码，故不会被截断。
// ⚠️ 通配只参与「主机名命中」判定，**不参与**品牌词派生（从官方域自动抽取品牌词时只认精确条目），
//   所以往白名单里加 `*media.foo.com` 不会让 `*media` 变成一个仿冒品牌词。

// ---------- 白名单目录 ----------
const WHITELIST_CATALOG = [
  // ========== 安全软件类 ==========
  ['安全软件类', [
    ['360系', '360.cn 360.com', '安全卫士 / 手机助手 / 手机卫士 / 搜索'],
    ['火绒系', 'huorong.cn', '火绒安全软件'],
    ['腾讯电脑管家', 'guanjia.qq.com gj.qq.com', ''],
    ['瑞星系', 'rising.com.cn', '瑞星杀毒 / 瑞星个人防火墙'],
    ['金山系', 'duba.net ijinshan.com', '金山毒霸 / 金山卫士'],
    ['卡巴斯基', 'kaspersky.com kaspersky.com.cn', 'Kaspersky/卡巴斯基，来自俄罗斯的反恶意软件厂商'],
    ['Bitdefender', 'bitdefender.com bitdefender-cn.com', '来自罗马尼亚的反恶意软件厂商'],
    ['Avast / AVG / 诺顿', 'avast.com avg.com norton.com', '同属 Gen Digital'],
    ['ESET', 'eset.com', '来自斯洛伐克的反恶意软件厂商'],
    ['赛门铁克', 'symantec.com', '属于Broadcom的企业端反恶意软件厂商'],
    ['Avira', 'avira.com iavira.com', '来自德国的反恶意软件厂商'],
    ['Malwarebytes', 'malwarebytes.com', '来自美国的反恶意软件厂商'],
    ['Dr.Web', 'drweb.com drweb.cn', '大蜘蛛，来自俄罗斯的反恶意软件厂商'],
    ['McAfee', 'mcafee.com', '迈克菲，来自美国的反恶意软件厂商'],
    ['F-Secure', 'f-secure.com withsecure.com', '来自芬兰的反恶意软件厂商'],
    ['Trend Micro', 'trendmicro.com', '趋势科技，来自日本的云端反恶意软件厂商'],
    ['Sophos', 'sophos.com', '来自英国的反恶意软件厂商'],
    ['G Data', 'gdata-software.com', '歌德塔，来自德国的反恶意软件厂商（2026-11-12 修正：原收录的 gdata.com 归属无法确认，已换为实测官网 gdata-software.com）'],
    ['Comodo', 'comodo.com', '科摩多，又称毛豆，来自美国的反恶意软件厂商'],
    ['微步在线', 'threatbook.cn threatbook.com safeskill.cn', '微步在线威胁情报平台'],
    ['VirusTotal', 'virustotal.com', 'VirusTotal 是 Google 旗下的聚合扫描服务平台，提供在线文件 / URL 扫描'],
    ['ANY.RUN', 'any.run', 'ANY.RUN 云沙箱分析平台，提供在线文件 / URL 扫描'],
    ['AdGuard', 'adguard.com adguardteam.com adguard-vpn.com adguard-dns.io adguard-wallet.com adguard-mail.com', '广告拦截 / 隐私保护'],
    ['其他海外安全软件', 'pandasecurity.com zonealarm.com emsisoft.com', 'Panda / ZoneAlarm / Emsisoft 等（2026-11-12 修正：原收录的 panda.com 是待售停放页，已换为官网 pandasecurity.com）'],
    ['官网表补录', '360totalsecurity.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 浏览器类 ==========
  ['浏览器类', [
    ['360系', 'browser.360.cn se.360.cn chromex.360.cn', '360 安全浏览器 / 360 极速浏览器 / 360 浏览器'],
    ['腾讯系', 'browser.qq.com liulanqi.qq.com', 'QQ 浏览器 / QQ 极速浏览器'],
    ['搜狗系', 'ie.sogou.com', '搜狗浏览器'],
    ['猎豹系', 'liebao.cn', '猎豹浏览器'],
    ['傲游系', 'maxthon.cn maxthon.com', '傲游浏览器'],
    ['UC系', 'uc.cn ucweb.com', 'UC 浏览器 / UC 手机助手'],
    ['Mozilla', 'mozilla.org firefox.com', 'Firefox'],
    ['Google', 'google.com google.cn google.com.hk googlemail.com gmail.com', 'Google / Gmail'],
    ['其他海外浏览器', 'brave.com opera.com vivaldi.com yandex.com torproject.org apple.com apple.com.cn', 'Brave / Opera / Vivaldi / Yandex / Tor / Safari（2026-11-12 移除 safari.com：归属无法确认，Safari 官网在 apple.com/safari，已由 apple.com 覆盖）'],
    // 新（2026-11-22）：云端 correct_sites 迁入，整站放行
    ['Chromium', 'chromium.org', 'Chromium 开源项目官网，Chrome / Edge 的上游'],
    ['官网表补录', 'vivaldi.net yandex.ru', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== IM 与社交类 ==========
  ['IM与社交类', [
    ['微信系', 'weixin.qq.com wechat.com action.weixin.qq.com', '微信 / WeChat'],
    ['企业微信', 'work.weixin.qq.com office.qq.com', '企业微信 / TIM（office.qq.com 实为 TIM 官网，企业邮箱在 exmail.qq.com）'],
    ['QQ系', 'im.qq.com qq.com', 'QQ / QQ 邮箱 / QQ 轻聊版'],
    ['腾讯系', 'tencent.com', ''],
    ['钉钉', 'dingtalk.com', ''],
    ['飞书系', 'feishu.cn larkoffice.com', '飞书（larkoffice.com 307 到 feishu.cn）/ Lark 国际版官网为 larksuite.com'],
    ['陌陌', 'immomo.com', ''],
    ['Soul', 'soulapp.cn', ''],
    ['网易邮箱', 'netease.com 126.com yeah.net', '网易 / 126 / Yeah 邮箱'],
    ['微博', 'weibo.com weibo.cn', ''],
    ['知乎', 'zhihu.com', ''],
    ['小红书', 'xiaohongshu.com xhs.com', ''],
    ['豆瓣', 'douban.com douban.fm ruguoapp.com mtime.com', '豆瓣 / 豆瓣FM / 即刻 / 时光网'],
    ['社区论坛', 'tianya.cn hupu.com', '天涯 / 虎扑'],
    ['官网表补录', 'larksuite.com okjike.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 输入法类 ==========
  ['输入法类', [
    ['搜狗系', 'pinyin.sogou.com shurufa.sogou.com', '搜狗输入法'],
    ['百度系', 'shurufa.baidu.com ime.baidu.com', '百度输入法'],
    ['讯飞系', 'srf.xunfei.cn xinshuru.com', '讯飞输入法（srf.xunfei.cn）/ 手心输入法（xinshuru.com，与讯飞无关）'],
    ['QQ系', 'qq.pinyin.cn', 'QQ 拼音输入法'],
    ['官网表补录', 'iflytek.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 办公与文档类 ==========
  ['办公与文档类', [
    ['希沃白板', 'seewo.com', ''],
    ['金山系', 'wps.cn wps.com wps-linux.com kdocs.cn', 'WPS Office / WPS 云文档 / 金山文档'],
    ['腾讯系', 'docs.qq.com', '腾讯文档'],
    ['LibreOffice', 'libreoffice.org', ''],
    ['OnlyOffice', 'onlyoffice.com', ''],
    ['OpenOffice', 'openoffice.org', ''],
    ['石墨文档', 'shimo.im', ''],
    ['有赞文档', 'yozosoft.com', '实为永中 Office（yozosoft.com），与「有赞 youzan.com」无关；条目名待作者决定是否改'],
    ['微软系', 'microsoft.com microsoft.cn office.com microsoft365.com live.com outlook.com onenote.com office365.com hotmail.com msn.com', 'Windows / Office / Outlook（含 Edge 下载页）'],
    ['微软身份认证', 'microsoftonline.com windows.net login.windows.net azure.com passport.com passport.microsoft.com azureedge.net', 'OAuth / SSO / 登录中转'],
    ['协作工具', 'zoom.us webex.com slack.com discord.com telegram.org skype.com thunderbird.net', 'Zoom / Webex / Slack / Discord / Telegram'],
    // 新（2026-11-22）：云端 correct_sites 迁入，整站放行
    ['腾讯会议', 'meeting.tencent.com voovmeeting.com', '腾讯会议 / 国际版 VooV'],
    ['金山词霸 / 金山软件', 'iciba.com kingsoft.com', '金山词霸（iciba）与金山软件集团站（kingsoft.com）'],
    ['官网表补录', 'azure.cn zoom.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 影音娱乐类 ==========
  ['影音娱乐类', [
    ['腾讯视频', 'v.qq.com', ''],
    ['爱奇艺', 'iqiyi.com iq.com', ''],
    ['优酷', 'youku.com tudou.com', '优酷 / 土豆'],
    ['哔哩哔哩', 'bilibili.com bilibili.tv', ''],
    ['芒果TV', 'mgtv.com', ''],
    ['字节系', 'ixigua.com xigua.com douyin.com bytedance.com tiktok.com capcut.com', '西瓜视频 / 抖音 / TikTok / 剪映'],
    ['搜狐视频', 'tv.sohu.com sohu.com', ''],
    ['直播平台', 'huya.com douyu.com yy.com panda.tv zhanqi.tv', '虎牙 / 斗鱼 / YY / 熊猫（已停运）/ 战旗（已停运）'],
    ['快手', 'kuaishou.com', ''],
    ['网易云音乐', 'music.163.com', ''],
    ['QQ音乐', 'y.qq.com music.qq.com', ''],
    ['酷狗 / 酷我', 'kugou.com kuwo.cn', ''],
    ['咪咕音乐', 'music.migu.cn migu.cn', ''],
    ['喜马拉雅', 'ximalaya.com', ''],
    ['汽水音乐', 'qishui.com', '抖音音乐版'],
    ['图片与二次元', 'meitu.com meituinc.com xima.tv acfun.cn', '美图（meituinc.com 为母公司站）/ 喜马拉雅（xima.tv 301 到 ximalaya.com）/ AcFun'],
    ['网络文学', 'qidian.com yuewen.com zhangyue.com duokan.com cmread.com sfacg.com', '起点 / 阅文 / 掌阅 / 多看 / 咪咕阅读 / SFACG'],
    ['音视频工具', 'adobe.com photoshop.com adobe.io videolan.org obsproject.com audacityteam.org ffmpeg.org', 'Adobe / VLC / OBS / Audacity / FFmpeg'],
    ['官网表补录', 'wetv.vip jianying.com joyy.com kwai.com fanqienovel.com obsproject.org potplayer.daum.net', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 云盘与存储类 ==========
  ['云盘与存储类', [
    ['百度网盘', 'pan.baidu.com', ''],
    ['阿里云盘', 'aliyundrive.com alipan.com', '2024 年起更名「夸克网盘」，aliyundrive.com 301 到 alipan.com'],
    ['腾讯微云', 'weiyun.com', ''],
    ['115网盘', '115.com', '现名「115 生活」，原 115 网盘'],
    ['天翼云盘', 'cloud.189.cn', ''],
    ['夸克网盘', 'pan.quark.cn', ''],
    ['迅雷云盘', 'pan.xunlei.com', ''],
    ['蓝奏云', 'lanzou.com lanzous.com lanzoux.com lanzouw.com lanzoui.com ilanzou.com', '蓝奏云主站 / 优享版'],
    ['蓝奏云镜像', 'pc.woozooo.com wwda.lanzouj.com wwn.lanzouy.com wwtr.lanzouw.com', '网友自建镜像站（误报反馈）'],
    ['官网表补录', 'quark.cn yun.139.com 123pan.com 123684.com jianguoyun.com dropbox.com onedrive.com mega.nz', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== AI 大模型类 ==========
  ['AI大模型类', [
    ['百度文心', 'yiyan.baidu.com chat.baidu.com', '现名「文心助手」（原文心一言），两入口均 302 到 wenxin.baidu.com'],
    ['阿里通义', 'tongyi.aliyun.com qianwen.aliyun.com qianwen.com qianwenai.com dashscope.console.aliyun.com', '千问（原通义千问，tongyi 入口 301 到 qianwen.aliyun.com）/ 千问AI 企业平台（原阿里云百炼 DashScope）'],
    ['字节豆包', 'doubao.com volcengine.com', '豆包 / 火山引擎'],
    ['科大讯飞', 'xinghuo.xfyun.cn agent.xfyun.cn', '讯飞星火'],
    ['360纳米AI', 'chat.360.com ai.360.com ai.360.cn', ''],
    ['月之暗面 Kimi', 'kimi.moonshot.cn kimi.com platform.kimi.com api.moonshot.cn moonshot.cn', ''],
    ['DeepSeek', 'chat.deepseek.com deepseek.com platform.deepseek.com', ''],
    ['智谱 ChatGLM', 'chatglm.cn bigmodel.cn open.bigmodel.cn', ''],
    ['OpenAI', 'openai.com chatgpt.com platform.openai.com', 'ChatGPT / API'],
    ['MiniMax', 'minimaxi.com', 'minimaxi.com 301 到 minimax.cn；海螺 AI（hailuoai.com）为同公司产品'],
    ['官网表补录', 'xfyun.cn zhipuai.cn minimax.cn hailuoai.com baichuan-ai.com tiangong.cn skywork.ai stepfun.com lingyiwanwu.com klingai.com jimeng.jianying.com anthropic.com claude.ai copilot.com x.ai grok.com perplexity.ai mistral.ai huggingface.co modelscope.cn ollama.com midjourney.com stability.ai runwayml.com suno.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 下载与压缩类 ==========
  ['下载与压缩类', [
    ['迅雷', 'xunlei.com dl.xunlei.com mobile.xunlei.com', '迅雷 / 迅雷下载 / 迅雷手机助手'],
    ['IDM', 'internetdownloadmanager.com secure.internetdownloadmanager.com', ''],
    ['BitComet', 'bitcomet.com wiki-zh.bitcomet.com', ''],
    ['WinRAR', 'rarlab.com win-rar.com winrar.com.cn', 'rarlab.com 与 win-rar.com 为同一官网（后者欧洲站），winrar.com.cn 为中国站'],
    ['7-Zip', '7-zip.org', ''],
    ['Bandizip', 'bandisoft.com bandizip.com', ''],
    ['2345好压', 'haozip.2345.cc', ''],
    ['360压缩', 'yasuo.360.cn', ''],
    ['其他压缩', 'winzip.com peazip.com', 'WinZip / PeaZip'],
    // 2026-12-09：补 fluxdown.com（FluxDown 官网，此前被误判为未知下载站）。
    ['其他下载器', 'freedownloadmanager.org qbittorrent.org utorrent.com bittorrent.com transmissionbt.com aria2.github.io motrix.app xdown.org fluxdown.com', 'FDM / qBittorrent / uTorrent / Motrix 等'],
    ['传输工具', 'putty.org winscp.net filezilla-project.org', 'PuTTY / WinSCP / FileZilla'],
    ['下载站', 'pcsoft.com.cn onlinedown.net duote.com crsky.com zol.com.cn skycn.com xiazaiba.com a67.com greenxf.com rj.baidu.com software.qq.com mydown.com znds.com', '太平洋 / 华军 / 多特 / 中关村在线 / 智能电视网等'],
    ['官网表补录', 'bc.36102025.xyz cometbbs.com peazip.github.io ultraiso.com ezbsystems.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 系统工具类 ==========
  ['系统工具类', [
    ['卸载工具', 'crystalidea.com iobit.com revouninstaller.com geekuninstaller.com martau.com hibitsoft.ir bcuninstaller.com', 'Uninstall Tool / IObit Uninstaller / Revo Uninstaller / Geek Uninstaller / Total Uninstall / HiBit Uninstaller / Bulk Crap Uninstaller'],
    ['远程控制', 'todesk.com todeskai.com sunlogin.oray.com oray.com teamviewer.com anydesk.com', 'ToDesk / 向日葵 / TeamViewer / AnyDesk'],
    ['驱动与硬件检测', 'drivergenius.com ludashi.com cpuid.com cpu-z.com hwmonitor.com aida64.com crystaldiskmark.info crystaldiskinfo.info prime95.com geek3d.com memtest86.com techpowerup.com gpuz.com afterburner.com tbtool.cn', '驱动精灵 / 鲁大师 / CPU-Z / AIDA64 / 图吧工具箱 等（2026-11-12 修正：furmark.com 实为皮草行业站，已换为 FurMark 官网 geek3d.com；2026-12-14 补 tbtool.cn＝图吧工具箱官网）'],
    ['整机与主板', 'dell.com hp.com acer.com asus.com xiaomi.com gigabyte.com msi.com asrock.com corsair.com kingston.com logitech.com razer.com coolermaster.com noctua.at nzxt.com seasonic.com antec.com phanteks.com lian-li.com gskill.com teamgroupinc.com adata.com crucial.com micron.com lenovo.com lenovo.com.cn', 'Dell / HP / 华硕 / 微星 / 联想 / 金士顿 等'],
    ['存储与外设', 'samsung.com westerndigital.com seagate.com toshiba.com', '三星 / 西数 / 希捷 / 东芝'],
    ['官网表补录', '160.com hwinfo.com crystalmark.info mersenne.org diskgenius.cn diskgenius.com disktool.cn aomeitech.com rufus.ie ventoy.net voidtools.com ccleaner.com wepe.com.cn asus.com.cn msi.cn gigabyte.cn acer.com.cn logitechg.com razer.com.cn', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 电商与支付类 ==========
  ['电商与支付类', [
    ['阿里系', 'taobao.com tmall.com alibaba.com alimama.com 1688.com alitrip.com fliggy.com cainiao.com antgroup.com antfin.com', '淘宝 / 天猫 / 阿里巴巴 / 飞猪 / 菜鸟 / 蚂蚁'],
    ['京东', 'jd.com jd.hk', ''],
    ['拼多多', 'pinduoduo.com pdd.com xunmeng.com', ''],
    ['美团系', 'meituan.com dianping.com waimai.meituan.com koubei.com ele.me', '美团 / 大众点评 / 口碑 / 饿了么'],
    ['苏宁 / 国美', 'suning.com gome.com.cn', ''],
    ['二手与导购', 'goofish.com smzdm.com fanli.com whatsmoney.com haitao.com kaola.com xiji.com', '闲鱼 / 什么值得买 / 返利网 / 考拉 等（2026-11-12 移除 returnbuy.com：域名已挂出售停放页）'],
    ['电商长尾', 'dangdang.com book.com amazon.cn amazon.com jumei.com vancl.com yhd.com yhd.jd.com yihaodian.com vip.com vipshop.com sasa.com sephora.cn uniqlo.com hm.com zara.com nike.com adidas.com.cn li-ning.com anta.com 361.com xtep.com erke.com 55bbs.com moonbasa.com mi.com', '当当 / 亚马逊 / 唯品会 / 优衣库 / 耐克 等（2026-11-12：1 号店已并入京东，补 yhd.jd.com；移除 peerless.com——它是美国嵌入式系统公司，与「匹克」无关）'],
    ['美妆与健康', 'kimiss.com onlylady.com yoka.com pclady.com 39.net 120ask.com', ''],
    ['支付平台', 'alipay.com alipayplus.com open.alipay.com p.alipay.com zhifubao.com unionpay.com unionpayintl.com up.com.cn chinapay.com 95516.com', '支付宝 / 银联 / 银联国际 / 中国银联在线'],
    ['微信支付', 'pay.weixin.qq.com api.mch.weixin.qq.com api2.mch.weixin.qq.com payapp.weixin.qq.com api.wechatpay.cn api2.wechatpay.cn', '支付中转页 / 商户 API'],
    ['官网表补录', 'tmall.hk temu.com sephora.com uniqlo.cn zara.cn nike.com.cn adidas.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 地图与出行类 ==========
  ['地图与出行类', [
    ['百度地图', 'map.baidu.com', ''],
    ['高德系', 'amap.com gaode.com autonavi.com ditu.amap.com mobile.amap.com', ''],
    ['腾讯地图', 'map.qq.com', ''],
    ['滴滴出行', 'didiglobal.com', ''],
  ]],

  // ========== 开发者与云服务类 ==========
  ['开发者与云服务类', [
    ['阿里云', 'aliyun.com aliyuncs.com alibabacloud.com', ''],
    // 2026-12-06：cloud.tencent.cn 是被误报的官网（腾讯云国内入口），补进白名单。
    ['腾讯云', 'cloud.tencent.com cloud.tencent.cn tencentcloud.com', ''],
    ['华为云', 'huaweicloud.com huawei.com', ''],
    ['百度智能云', 'cloud.baidu.com intl.cloud.baidu.com', ''],
    ['代码托管', 'github.com gitee.com gitlab.com github.dev githubcopilot.com githubassets.com githubusercontent.com', 'GitHub / Gitee / GitLab 及资源域'],
    ['技术社区', 'csdn.net oschina.net juejin.cn v2ex.com cnblogs.com blogjava.net iteye.com talkwithtrend.com stackoverflow.com', ''],
    ['教程与题库', 'runoob.com w3school.com.cn w3cschool.cn tool.oschina.net c.runoob.com freecodecamp.org code.org leetcode.cn leetcode.com leetcode-cn.com', '菜鸟教程 / W3School / LeetCode'],
    ['编程教育', 'codemao.cn shequ.codemao.cn codechat.codemao.64mowan.top', '编程猫'],
    ['工具站', 'tool.lu 52pojie.cn 52pojie.com ghxi.com crxsoso.com appinn.com 51cto.com', '吾爱破解 / 果核剥壳 / 异次元 / 小众软件'],
    ['站长联盟与统计', 'admin5.com im286.com a5.net webmasterhome.cn cnzz.com umeng.com talkingdata.com mob.com bugly.qq.com getui.com', '站长之家 / 阿里妈妈 / 友盟 / TalkingData / 个推'],
    ['测速与 IP', 'ipip.net ip.cn whatismyip.com ip138.com boce.com chinaz.com', ''],
    ['设计素材', 'ui.cn zcool.com.cn poocss.com aigei.com', ''],
    ['语言与框架', 'python.org nodejs.org golang.org rust-lang.org php.net java.com oracle.com vuejs.org reactjs.org', ''],
    ['操作系统发行版', 'ubuntu.com debian.org archlinux.org fedoraproject.org centos.org opensuse.org kali.org kali-linux.com deepin.org ubuntukylin.com uniontech.com uos.com linglong.cn', 'Ubuntu / Debian / Arch / Fedora / CentOS / Kali / 深度 / 统信 UOS'],
    ['数据库与中间件', 'mysql.com mariadb.org postgresql.org mongodb.com redis.io nginx.org nginx.com apache.org', ''],
    ['建站程序', 'wordpress.org typecho.org hexo.io discuz.net phpwind.com zblogcn.com dedecms.com phpcms.com empirecms.com', ''],
    ['文档站', 'readthedocs.io gitbook.io', ''],
    ['编辑器与 IDE', 'notepad-plus-plus.org sublimetext.com jetbrains.com code.visualstudio.com visualstudio.com atom.io', ''],
    ['官网表补录', 'w3schools.com go.dev react.dev wordpress.com gitbook.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 游戏与加速器类 ==========
  ['游戏与加速器类', [
    ['腾讯游戏', 'wegame.com.cn wegame.com game.163.com neteasegames.com tencentgames.com', ''],
    ['Steam 与 PC 平台', 'steamchina.com store.steamchina.com help.steamchina.com steampowered.com steamgames.com epicgames.com gog.com origin.com ea.com ubisoft.com uplay.com', ''],
    ['主机平台', 'playstation.com xbox.com nintendo.com battle.net blizzard.com', ''],
    ['拳头与二次元', 'riotgames.com leagueoflegends.com genshin.com mihoyo.com hoyoverse.com taptap.com taptap.cn', ''],
    ['Minecraft', 'minecraft.net minecraft.wiki mojang.com', ''],
    ['主机模拟器', 'rpcs3.net rpcs3.org pcsx2.net ppsspp.org yuzu-emu.org ryujinx.org cemu.info dolphin-emu.org citra-emu.org duckstation.org xenia.jp', 'RPCS3 / PCSX2 / PPSSPP / Yuzu / Ryujinx 等'],
    ['游戏社区', 'curseforge.com cngal.org bangumi.tv bgm.tv animenewsnetwork.com myanimelist.net acg.178.com 17173.com duowan.com nga.cn wowar.com wowhead.com mcmod.cn battlelog.battlefield.com', 'NGA / 多玩 / 17173 / CurseForge / MC百科 等'],
    ['加速器', 'uu.163.com xunyou.com leigod.com qiyou.cn yuelun.com xianniu.com jiasu.bohe.com fnjiasu.com golinkcn.com xiaoheihe.cn acc.xiaoheihe.cn tmgalite.qq.com nn.com akspeedy.com', 'UU / 迅游 / 雷神 / 奇游 / 小黑盒 等'],
    ['官网表补录', 'steamcommunity.com nintendo.com.hk miyoushe.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 新闻与搜索类 ==========
  ['新闻与搜索类', [
    ['搜索引擎', 'bing.com sogou.com so.com soso.com yahoo.com duckduckgo.com ask.com', 'Bing / 搜狗 / 360搜索 / Yahoo / DuckDuckGo'],
    ['门户与综合', 'baidu.com baidu.cn toutiao.com 163.com sina.com.cn sina.com china.com', ''],
    ['中央媒体', 'people.com.cn xinhuanet.com cctv.com cctv.cn chinanews.com.cn china.org.cn cnr.cn cri.cn cntv.cn huanqiu.com globaltimes.com.cn', '人民 / 新华 / 央视 / 中新 / 环球'],
    ['财经媒体', 'thepaper.cn yicai.com caixin.com caixin.com.cn stcn.com cs.com.cn jrj.com.cn eastmoney.com 21jingji.com 21cbh.com wallstreetcn.com cls.cn fx168.com', '澎湃 / 第一财经 / 财新 / 证券时报 / 东方财富 等'],
    ['科技媒体', 'yesky.com zdnet.com.cn pconline.com.cn it168.com pcpop.com donews.com techweb.com.cn leiphone.com 36kr.com huxiu.com ifanr.com pingwest.com qdaily.com jiemian.com lanjinger.com', ''],
    ['综合互联网', 'guokr.com mozhua.net jiakaobaodian.com', '果壳 / 墨花 / 驾考宝典（2026-11-12 移除 zhangyu.com：掌阅官网是 zhangyue.com，此域归属未确认）'],
    ['地方媒体', 'bjnews.com.cn bjd.com.cn eastday.com news365.com.cn southcn.com gdtoday.com zjol.com.cn jschina.com.cn yangtse.com sdnews.com.cn dzwww.com qlwb.com.cn dahe.cn hnby.com.cn hebnews.cn yzdsb.com.cn voc.com.cn hnrednet.cn cnhubei.com scol.com.cn sctv.com fjsen.com sxdaily.com.cn cnwest.com ahwang.cn anhuinews.com jxnews.com.cn lnrb.com.cn hljnews.cn hrbrent.com.cn jlnews.com.cn gog.cn gzdaily.com.cn yunnan.cn hinews.cn hndaily.cn gansudaily.com.cn gscn.com.cn qhnews.com.cn nxnet.cn nxdaily.com ts.cn nmgnews.com.cn nmrb.com.cn gxnews.com.cn gxrb.com.cn sxrb.com sxgov.cn cqnews.net cqwb.cn tjnews.cn enorth.com.cn tibet.cn nbweekly.com', '各省党报 / 都市报 / 新闻网'],
    ['官网表补录', 'yahoo.co.jp cgtn.com yicaiglobal.com caixinglobal.com kr-asia.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 教育与考试类 ==========
  ['教育与考试类', [
    ['全国招生平台', 'chsi.com.cn moe.gov.cn cer.net ncss.cn chaoxing.com', '学信网 / 阳光高考 / 教育部 / 超星'],
    ['省级考试院', 'bjeea.cn zhaokao.net hebeea.edu.cn sxkszx.cn zsks.cn lnzsks.com jleea.com.cn jleea.edu.cn lzk.hl.cn hljea.cn shmeea.edu.cn jseea.cn zjzs.net ahzsks.cn eeafj.cn jxeea.cn sdzk.cn haeea.cn hbea.edu.cn hubzs.com.cn hneao.cn hneeb.cn gd.gov.cn gxeea.cn hainan.gov.cn cqksy.cn sceea.cn guizhou.gov.cn ynzs.cn sneac.com sneea.cn ganseea.cn gszs.edu.cn qhjyks.com nxjyks.cn xjzk.gov.cn hunan.gov.cn xizang.gov.cn eea.gd.gov.cn', '各省教育考试院 / 招生考试院（2026-11-12：广东省考试院原写 eeagd.edu.cn 不可达，已换为实测真站 eea.gd.gov.cn；其中的 hainan/guizhou/hunan/xizang 为省政府门户，考试院在其子域）'],
    ['培训与留学', 'eol.cn eol.com.cn cnedu.cn kaoyan.com kaoyan365.com yuloo.com studyabroad.com.cn liuxue.com applysquare.com zhixue.com xueersi.com neworiental.org xdf.cn koolearn.com tpedutest.com baijia.com aofan.com zikao365.com', '中国教育在线 / 考研 / 学而思 / 新东方 / 自考365（2026-11-12：baijia.com 实测跳 about.gaotu.cn，是高途集团；liuxue.com 实测跳 admin.qz100.com，疑似易主）'],
    ['高校', 'edu.cn cuc.edu.cn bit.edu.cn tsinghua.edu.cn pku.edu.cn fudan.edu.cn sjtu.edu.cn zju.edu.cn nju.edu.cn ustc.edu.cn sysu.edu.cn whu.edu.cn hit.edu.cn scut.edu.cn', ''],
    ['官网表补录', 'tal.com gaotu.cn', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 金融类 ==========
  ['金融类', [
    ['银行', 'icbc.com.cn abchina.com boc.cn ccb.com bankcomm.com psbc.com.cn cmbchina.com cmbc.com.cn cib.com.cn citicbank.com spdb.com.cn cebbank.com bank.pingan.com hxb.com.cn cgbchina.com.cn czbank.com cbhb.com.cn eximbank.gov.cn cdb.com.cn adbc.com.cn bankofbeijing.com.cn bosc.cn jshbchina.com njcb.com.cn nib.com.cn hzbank.com.cn qdccb.com.cn bankofdl.com xmccb.com tccb.com.cn hrbcb.com.cn bankofgy.com.cn ccbank.cn cqcbank.com zzbank.cn cscb.cn suzhoubank.com lzbank.com nccbank.com.cn hebbank.com qlbank.com.cn whccb.com.cn sxccb.com.cn jinzhoubank.com.cn bsbchina.com lhbchina.com srcb.com.cn bjrcb.com.cn gzrcbank.com cqrcb.com.cn dongguanbank.cn hzcbank.com.cn jxbank.com.cn bhb.cn jcbank.com.cn bohs.cn jhccb.com.cn hsbank.com.cn', '政策性 / 国有大行 / 股份制 / 城商 / 农商'],
    ['外资银行', 'hsbc.com.cn citibank.com.cn sc.com standardchartered.com.cn hangseng.com.cn bnpparibas.com.cn jpmorgan.com.cn ubs.com mufg.jp mizuhobank.com ocbc.com uob.com.sg maybank.com bankofamerica.com deutschebank.com.cn ing.com rabobank.com db.com', '汇丰 / 花旗 / 渣打 / 摩根 / 瑞银 等'],
    ['银行客服短号', '95588.com 95599.com 95555.com 95533.com 95559.com 95561.com 95595.com 95568.com 95528.com 95580.com 95577.com 400.com', '工行 / 农行 / 招行 / 建行 等客服站'],
    ['证券', 'guosen.com.cn gf.com.cn gtja.com htsec.com csc108.com swhy.com cicc.com.cn cijsc.com.cn zts.com.cn ebscn.com gyzq.com.cn dgzq.com.cn htzq.com.cn jyzq.com.cn dwzq.com.cn qlzq.com.cn sxzb.com.cn i618.com.cn newone.com.cn cmschina.com tfzq.com.cn huatai.com hongyuan.com chinalongsun.com lhzq.com.cn yzq.newone.com.cn haitong.com guotaijunan.com shdjt.com stocke.com sw2000.com.cn swhysc.com cs.ecitic.com citic.com china-invs.cn orientsec.com.cn wzq.com.cn xzq.com.cn citics.com citic-tai.com ctitic.com', '国信 / 广发 / 国泰君安 / 海通 / 中信 / 华泰 等'],
    ['保险与基金', 'china-life.com.cn picc.com piccnet.com.cn cpic.com cpic.com.cn taikang.com taikang.com.cn pingan.com pa18.com ccic-net.com.cn sinosig.com sunlife.com.cn metlife.com.cn aia.com.cn allianz.com.cn generali.com.cn chubb.com fwd.com manulife.com.cn prudential.com.hk pru.com.hk chinaamc.com eestone.com jjmmw.com fund.eastmoney.com tiantianfunds.com licai.com chinafund.cn csfunds.com.cn wtfund.com ourku.com', '国寿 / 人保 / 太保 / 平安 / 泰康 / 华夏基金 等（2026-11-12：中国大地保险原写 ccic.com.cn，那是中国检验认证集团，已换为 ccic-net.com.cn）'],
    ['期货与交易所', 'cffex.com.cn shfe.com.cn dce.com.cn czce.com.cn ine.com.cn cme.com', '中金所 / 上期所 / 大商所 / 郑商所 / 能源中心'],
    ['资管与 AMC', 'huarong.com amc.cinda.com gxfc.com.cn', '华融（已更名中信金融资产）/ 信达 / 国海证券（gxfc 原归在此，实为券商）'],
    ['官网表补录', 'icbcasia.com bochk.com hsbc.com hangseng.com gtht.com chinalife.com.cn cinda.com.cn', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 企业机构类 ==========
  ['企业机构类', [
    ['通信运营商', '10086.cn 10010.com 189.cn 10000.com chinamobile.com chinaunicom.com chinatelecom.com cmcc.com chinamobileltd.com chinaunicom.com.hk ctm.com.mo cmhk.com one2free.com pccw.com smartone.com three.com.hk csl.com 1010.com cmlink.com', '移动 / 联通 / 电信 / 广电及港澳运营商'],
    ['能源电力', 'cnpc.com petrochina.com.cn sinopec.com cnooc.com cnpc.com.cn shenergy.com huadian.com chng.com.cn spic.com.cn cgdc.com.cn cgnpc.com.cn statepower.com.cn guodian.com ceec.net.cn chinapower.com.cn', '中石油 / 中石化 / 中海油 / 华能 / 大唐 / 国电投 等'],
    ['钢铁有色', 'baosteel.com shsteel.com ansteel.com wusteel.com hbisco.com shougang.com taigang.com chinalco.com chalco.com.cn jiangxi-copper.com tongling.com yunlu.com zijinmining.com cmoc.com jnyl.com yanzhoucoal.com china-coal.com shenhua.com camce.com powerchina.cn', '宝武 / 鞍钢 / 中国铝业 / 江西铜业 / 紫金 等'],
    ['化工', 'chemchina.com sinochem.com syngenta.cn yara.com bluestar.com wanhua.com haihua.com', '中国化工 / 中化 / 先正达 / 万华'],
    ['汽车', 'saicmotor.com faw.com dongfeng.com geely.com chery.cn greatwallmotor.com byd.com gac.com.cn gac-toyota.com gac-honda.com bmw.com.cn benz.com.cn audi.cn volkswagen.com.cn toyota.com.cn honda.com.cn nissan.com.cn ford.com.cn gm.com.cn hyundai.com.cn kia.com.cn mazda.com.cn subaru.com.cn mitsubishi.com.cn volvo.com.cn tesla.cn nio.cn xpeng.com lixiang.com wmotor.com levdeo.com enovate.com arcfox.com', '上汽 / 一汽 / 东风 / 比亚迪 / 蔚小理及合资品牌'],
    ['家电', 'haier.com hisense.com tcl.com skyworth.com gree.com midea.com meidi.com changhong.com konka.com galanz.com robam.com vatti.com oppel.com supor.com joyoung.com casarte.com leader.com littleswan.com beko.com', '海尔 / 海信 / TCL / 格力 / 美的 / 老板 等'],
    ['央企综合', 'sasac.gov.cn china-mae.com csg.cn sgcc.com.cn', '国资委 / 国机集团 / 南方电网 / 国家电网'],
    ['航空与铁路', 'airchina.com csair.com ceair.com muair.com shenzhenair.com hainanairlines.com xiamenair.com shanghaiair.com springairlines.com juneyaoair.com westair.cn okair.net chinaexpressair.com 12306.cn china-railway.com.cn crh.com.cn railway.com.cn tiqianx.com mtr.com.hk', '国航 / 南航 / 东航 / 12306 / 港铁 等'],
    ['物流快递', 'sfbchina.com sf-express.com zto.com yto8000.com yundaex.com sto.cn jt-express.com deppon.com dblogistics.com ems.com.cn china-post.com.cn post.com.cn yimidida.com huolala.com kuaibao.com zhongtong.com yunda.com shentong.com youzheng.com.cn', '顺丰 / 中通 / 圆通 / 韵达 / 申通 / 德邦 / 中国邮政 等'],
    ['地产与建筑', 'vanke.com countrygarden.com evergrande.com poly.com.cn cem.com.cn crland.com.hk longfor.com greentown.com.cn seazen.com.cn sunac.com.cn gemdale.com logan.com.hk shimao.com rsh.com.cn zhongliang.com zhongjun.com agile.com.cn bgy.com.cn csc.com.cn cscec.com crec.com crcc.cn ccccltd.cn cmc.com.cn cnccc.com xcmg.com zoomlion.com sany.com liugong.com sunward.com bjjs.com shfc.gov.cn szhome.com', '万科 / 碧桂园 / 保利 / 中建 / 中铁 / 徐工 / 三一 等（2026-11-12 移除 zoomliion.com：zoomlion 的错拼抢注域，正确域 zoomlion.com 已收录）'],
    ['医疗医药', 'nmpa.gov.cn nhc.gov.cn chinacdc.cn icdc.cn pharmnet.com.cn yaozh.com dxy.com dxy.cn haodf.com xywy.com familydoctor.com.cn jkkp.com jianke.com 111.com.cn yao123.com yaofang.cn medsci.cn biocompare.com bioon.com syphu.com sphic.com sinopharm.com unionmed.com snp.com.cn cspc.com hualanbio.com wantai.com kangtai.com zhifeishengwu.com fosunpharma.com hutian.com nhwa.com hansoh.cn hengrui.com 3sbio.com innobic.com minhai.com bchot.com tongfang.com jxqx.com zjgpharma.com zhejiangdisease.com', '药监 / 疾控 / 丁香园 / 国药 / 石药 / 恒瑞 等'],
    ['旅游与酒店', 'ctrip.com trip.com qunar.com elong.com ly.com tuniu.com mafengwo.cn lvmama.com 17u.cn tongcheng.com easemob.com huazhu.com jinjiang.com btg.com.cn homeinns.com 7daysinn.com vn.hotels.com marriott.com hilton.com ihg.com accor.com wyndham.com shangri-la.com kempinski.com lv.com visa.com mastercard.cn', '携程 / 去哪儿 / 同程 / 华住 / 万豪 / Visa 等'],
    ['食品饮料与快消', 'moutai.com.cn wuliangye.com.cn luzhoulaojiao.com yanghe.com gujing.com.cn jnc.com.cn niulanshan.com.cn qingdao.com tsingtao.com snowbeer.com.cn yanjing.com.cn zjbeer.com coca-colacompany.com pepsi.com nestle.com.cn nestle.com yili.com yili.com.cn mengniu.com mengniu.cn want-want.com masterkong.com.cn cofco.com beijinghy.com sanxing.com nongfu-spring.com nongfusanquan.com wahaha.com toly.com glico.com meiji.com brightdairy.com sanyuan.com', '茅台 / 五粮液 / 青岛啤酒 / 可口可乐 / 伊利 / 蒙牛 / 农夫山泉 等'],
    ['公共事业与政务', 'waterchina.com bewg.com.cn bdc.com.cn bjwater.com shanghaiwater.com gw.com.cn gas.com.cn chinagashub.com pipechina.com bjgas.com shgas.com gzzhgd.com cin.gov.cn mohurd.gov.cn mohrss.gov.cn mof.gov.cn mofcom.gov.cn ndrc.gov.cn miit.gov.cn samr.gov.cn customs.gov.cn tax.gov.cn', '自来水 / 燃气 / 管网 / 各部委'],
    ['外企中国', 'ibm.com ibm.com.cn intel.com intel.cn amd.com nvidia.com nvidia.cn dell.com.cn hp.com.cn samsung.com.cn lg.com sony.com sony.com.cn panasonic.cn hitachi.com sharp.cn philips.com.cn bosch.com siemens.com ge.com ge.com.cn honeywell.com 3m.com dupont.com basf.com bayer.com novartis.com pfizer.com roche.com gsk.com jnj.com unilever.com pg.com danone.com ikea.com ikea.cn carrefour.com walmart.com walmart.cn metro.com.cn auchan.com rt-mart.com yum.com kfc.com.cn yumchina.com mcd.com.cn starbucks.com.cn uni-president.com jnsn.com', 'IBM / Intel / 英伟达 / 索尼 / 西门子 / 宜家 / 麦当劳 等'],
    ['官网表补录', 'chinatelecom.com.cn sinopecgroup.com.cn 95598.cn shasteel.com dfmc.com.cn gwm-global.com gacgroup.com gacmotor.com midea.cn galanz.com.cn airchina.com.cn chinapost.com.cn crland.com.cn crec.cn sany.com.cn chinacdc.com yaofang.com medsci.com fosun.com hworld.com jinjianghotels.com tsingtao.com.cn pepsico.com bosch.com.cn dupont.cn bayer.com.cn novartis.com.cn pfizer.com.cn jnj.com.cn unilever.com.cn pg.com.cn danone.com.cn carrefour.com.cn mcdonalds.com.cn starbucks.com', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 平台与生态类 ==========
  ['平台与生态类', [
    ['静态托管与 PaaS', 'vercel.com vercel.dev netlify.com cloudflare.com cloudflare-cn.com render.com heroku.com replit.com', '厂商官网本体（用户内容子域另见 TRUSTED_PLATFORMS）'],
    ['证书与认证', 'letsencrypt.org digicert.com sectigo.com globalsign.com ssl.com entrust.com geotrust.com thawte.com verisign.com identrust.com zerossl.com', 'CA 与证书链'],
    ['人机验证与前端 CDN', 'hcaptcha.com recaptcha.net gstatic.com googleapis.com', 'reCAPTCHA / hCaptcha / Google 静态资源'],
    ['项目自有站点', 'silverfoxguard.dpdns.org silverfoxguard.top workbuddy.cn', 'SilverFox Guard 分发页 / WorkBuddy 官网'],
    ['开发者个人站', 'cloud.gjhdr.xyz', '个人开发者凯德荣官方域'],
    ['官网表补录', 'globalsign.cn workbuddy.ai', '来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名'],
  ]],

  // ========== 用户反馈与个人站点类 ==========
  ['用户反馈与个人站点类', [
    ['个人站点', 'technologyehco.us.ci lycheeledger.cn 0bcjstko9509h.space.mcode.cn uiso44xg1go9p.space.mcode.cn ae0kcokdy1z45.space.mcode.cn 360.xiaomai.cc.cd d.seewo.com', '评论区 / Issues 反馈确认加白'],
    ['误报反馈加白', '8kmm.com bingdiancn.com geogebra.org gunsaw-level-codes.jimmyking.dev jfglzs.com mcapks.net mumu-dili.pages.dev shijuezu.com sparanoid.com spestech.com store.rg-adguard.net bbs.kafan.cn', '用户报告的合法站点'],
  ]],

  // ========== 用户指定信任（整站跳过检测）==========
  // ⚠️ 语义说明：本大类等价于旧版的 EXCEPTION_DOMAINS / 官方白名单，
  //   命中即「早期退出」——不评分、不拦截、不参与连坐、不参与下载计数。
  //   只放用户明确要求放行的站点，且必须是该站点真实持有者/使用者提出的。
  ['用户指定信任', [
    ['个人站点', 'example.com', ' 用户指定（示例域名）'],
  ]],

  // ========== 与「访问正确的页面」官网表（CORRECT_SITE_CATALOG）的合并（2026-11-21）==========
  // 背景：两张表长期各自维护，官网表 20 个大类、1115 个主机名级站点，白名单却只覆盖其中一部分，
  //   结果「官网表说这是官网、白名单却当陌生站检测」——两份数据自相矛盾。
  // 本轮做了**单向合并**：官网表里有、白名单里没有的主机名级站点，按同名大类补进本表，
  //   每个大类末尾新增一行 `['官网表补录', '域名…', '来源：…']`，共 18 个大类 138 个主机名
  //   （白名单主机名 1347 → 1485）。用户反馈与个人站点类两表本来就一致，没有补录行。
  // 合并规则（以后同步时照此执行，避免把两表又改歪）：
  //   · 只搬**主机名级**站点（不带路径的域名）；主机名统一小写并去掉前导 `www.`
  //     —— 白名单按「精确 + 标签对齐后缀」匹配，查询侧也会先去掉 www.，写 `www.temu.com`
  //     只会放行 www.temu.com 这一个写法、放不过 temu.com，统一写成 `temu.com`。
  //   · 已经能被白名单现有条目覆盖的主机名（自身或父域在表里）不重复写，否则控制台会刷
  //     「域名重复归类」告警，且首次出现生效的语义会让重复项静默失效。
  //   · 反向不搬：白名单里那些「只信任、不对外称官网」的站点（社区反馈、镜像、个人站）
  //     没有品牌词可映射，写进官网表只会污染按钮的候选列表。
  // ★ **链接级官网一律不复制**（本轮 13 条全部跳过）。原因：白名单是主机名粒度的
  //   「整站免检」，表达不了路径；把 `https://github.com/pbatard/rufus/releases` 这种条目
  //   降级成主机名 `github.com` 塞进来，等于放行 GitHub 上**任何人**的仓库与用户页，
  //   正是钓鱼站最爱蹭的托管域，绝不能整站免检。
  //   这 13 条的落点分两类：
  //     · 主机名本来就在白名单里（github.com / google.com / apple.com / browser.360.cn /
  //       cloud.tencent.com / sep.securitycloud.symantec.com / hk.maxthon.com）——无需处理，
  //       按钮直接打开具体路径，白名单按主机名照常命中；
  //     · 主机名不在白名单里（broadcom.com、git.hiwiki.org、chiark.greenend.org.uk、
  //       codebuddy.cn）——**故意不加**，其中 broadcom.com 是赛门铁克被收购后的企业站入口、
  //       codebuddy.cn 是 WorkBuddy 的下载路径，整站放进白名单的收益远小于「多一个可被托管
  //       任意内容的大域免检」的风险；这几个入口只通过「访问正确的页面」按钮到达，
  //       用户手动访问主站时照常走检测（正常企业站本来也不会被拦）。
  //   · 副作用备忘：白名单域名会自动派生成仿冒词（取紧邻 TLD 的标签、长度 ≥4 且非通用词），
  //     所以本轮补进来的 temu / grok / suno / mega / dropbox 等会成为新的仿冒词，
  //     `temu-shop.top` 这类域名从此能命中「域名段精确匹配品牌词」。这是预期收益；
  //     短标签（x.ai 的 x、pg.com.cn 的 pg、jnj.com.cn 的 jnj）不足 4 字符，不会进仿冒词库。
];

export { WHITELIST_CATALOG };