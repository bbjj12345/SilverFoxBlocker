/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/iocs.js（+ src/data/**、src/domain/lists/{builtin-catalog,correct-site,link-classify}）
 *    构建：node build/build.mjs
 *    版本：4.26.16
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */
var SFBundleIocs = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // src/entries/iocs.js
  var iocs_exports = {};
  __export(iocs_exports, {
    API: () => API
  });

  // src/data/whitelist-catalog.js
  var WHITELIST_CATALOG = [
    // ========== 安全软件类 ==========
    ["安全软件类", [
      ["360系", "360.cn 360.com", "安全卫士 / 手机助手 / 手机卫士 / 搜索"],
      ["火绒系", "huorong.cn", "火绒安全软件"],
      ["腾讯电脑管家", "guanjia.qq.com gj.qq.com", ""],
      ["瑞星系", "rising.com.cn", "瑞星杀毒 / 瑞星个人防火墙"],
      ["金山系", "duba.net ijinshan.com", "金山毒霸 / 金山卫士"],
      ["卡巴斯基", "kaspersky.com kaspersky.com.cn", "Kaspersky/卡巴斯基，来自俄罗斯的反恶意软件厂商"],
      ["Bitdefender", "bitdefender.com bitdefender-cn.com", "来自罗马尼亚的反恶意软件厂商"],
      ["Avast / AVG / 诺顿", "avast.com avg.com norton.com", "同属 Gen Digital"],
      ["ESET", "eset.com", "来自斯洛伐克的反恶意软件厂商"],
      ["赛门铁克", "symantec.com", "属于Broadcom的企业端反恶意软件厂商"],
      ["Avira", "avira.com iavira.com", "来自德国的反恶意软件厂商"],
      ["Malwarebytes", "malwarebytes.com", "来自美国的反恶意软件厂商"],
      ["Dr.Web", "drweb.com drweb.cn", "大蜘蛛，来自俄罗斯的反恶意软件厂商"],
      ["McAfee", "mcafee.com", "迈克菲，来自美国的反恶意软件厂商"],
      ["F-Secure", "f-secure.com withsecure.com", "来自芬兰的反恶意软件厂商"],
      ["Trend Micro", "trendmicro.com", "趋势科技，来自日本的云端反恶意软件厂商"],
      ["Sophos", "sophos.com", "来自英国的反恶意软件厂商"],
      ["G Data", "gdata-software.com", "歌德塔，来自德国的反恶意软件厂商（2026-11-12 修正：原收录的 gdata.com 归属无法确认，已换为实测官网 gdata-software.com）"],
      ["Comodo", "comodo.com", "科摩多，又称毛豆，来自美国的反恶意软件厂商"],
      ["微步在线", "threatbook.cn threatbook.com safeskill.cn", "微步在线威胁情报平台"],
      ["VirusTotal", "virustotal.com", "VirusTotal 是 Google 旗下的聚合扫描服务平台，提供在线文件 / URL 扫描"],
      ["ANY.RUN", "any.run", "ANY.RUN 云沙箱分析平台，提供在线文件 / URL 扫描"],
      ["AdGuard", "adguard.com adguardteam.com adguard-vpn.com adguard-dns.io adguard-wallet.com adguard-mail.com", "广告拦截 / 隐私保护"],
      ["其他海外安全软件", "pandasecurity.com zonealarm.com emsisoft.com", "Panda / ZoneAlarm / Emsisoft 等（2026-11-12 修正：原收录的 panda.com 是待售停放页，已换为官网 pandasecurity.com）"],
      ["官网表补录", "360totalsecurity.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "ata.360.net", ""]
    ]],
    // ========== 浏览器类 ==========
    ["浏览器类", [
      ["360系", "browser.360.cn se.360.cn chromex.360.cn", "360 安全浏览器 / 360 极速浏览器 / 360 浏览器"],
      ["腾讯系", "browser.qq.com liulanqi.qq.com", "QQ 浏览器 / QQ 极速浏览器"],
      ["搜狗系", "ie.sogou.com", "搜狗浏览器"],
      ["猎豹系", "liebao.cn", "猎豹浏览器"],
      ["傲游系", "maxthon.cn maxthon.com", "傲游浏览器"],
      ["UC系", "uc.cn ucweb.com", "UC 浏览器 / UC 手机助手"],
      ["Mozilla", "mozilla.org firefox.com", "Firefox"],
      ["Google", "google.com google.cn google.com.hk googlemail.com gmail.com", "Google / Gmail"],
      ["其他海外浏览器", "brave.com opera.com vivaldi.com yandex.com torproject.org apple.com apple.com.cn", "Brave / Opera / Vivaldi / Yandex / Tor / Safari（2026-11-12 移除 safari.com：归属无法确认，Safari 官网在 apple.com/safari，已由 apple.com 覆盖）"],
      // 新（2026-11-22）：云端 correct_sites 迁入，整站放行
      ["Chromium", "chromium.org", "Chromium 开源项目官网，Chrome / Edge 的上游"],
      ["官网表补录", "vivaldi.net yandex.ru", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "android.com chromereleases.googleblog.com chromium.googlesource.com chrome.com", ""],
      ["品牌官网目录", "catsxp.com tabbit.com api.wkbrowser.com", ""]
    ]],
    // ========== IM 与社交类 ==========
    ["IM与社交类", [
      ["微信系", "weixin.qq.com wechat.com action.weixin.qq.com", "微信 / WeChat"],
      ["企业微信", "work.weixin.qq.com office.qq.com", "企业微信 / TIM（office.qq.com 实为 TIM 官网，企业邮箱在 exmail.qq.com）"],
      ["QQ系", "im.qq.com qq.com", "QQ / QQ 邮箱 / QQ 轻聊版"],
      ["腾讯系", "tencent.com", ""],
      ["钉钉", "dingtalk.com", ""],
      ["飞书系", "feishu.cn larkoffice.com", "飞书（larkoffice.com 307 到 feishu.cn）/ Lark 国际版官网为 larksuite.com"],
      ["陌陌", "immomo.com", ""],
      ["Soul", "soulapp.cn", ""],
      ["网易邮箱", "netease.com 126.com yeah.net", "网易 / 126 / Yeah 邮箱"],
      ["微博", "weibo.com weibo.cn", ""],
      ["知乎", "zhihu.com", ""],
      ["小红书", "xiaohongshu.com xhs.com", ""],
      ["豆瓣", "douban.com douban.fm ruguoapp.com mtime.com", "豆瓣 / 豆瓣FM / 即刻 / 时光网"],
      ["社区论坛", "tianya.cn hupu.com", "天涯 / 虎扑"],
      ["官网表补录", "larksuite.com okjike.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "tencent.com.cn", ""],
      ["品牌官网目录", "line.me messenger.com t.me wa.me", ""]
    ]],
    // ========== 输入法类 ==========
    ["输入法类", [
      ["搜狗系", "pinyin.sogou.com shurufa.sogou.com", "搜狗输入法"],
      ["百度系", "shurufa.baidu.com ime.baidu.com", "百度输入法"],
      ["讯飞系", "srf.xunfei.cn xinshuru.com", "讯飞输入法（srf.xunfei.cn）/ 手心输入法（xinshuru.com，与讯飞无关）"],
      ["QQ系", "qq.pinyin.cn", "QQ 拼音输入法"],
      ["官网表补录", "iflytek.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"]
    ]],
    // ========== 办公与文档类 ==========
    ["办公与文档类", [
      ["希沃白板", "seewo.com", ""],
      ["金山系", "wps.cn wps.com wps-linux.com kdocs.cn", "WPS Office / WPS 云文档 / 金山文档"],
      ["腾讯系", "docs.qq.com", "腾讯文档"],
      ["LibreOffice", "libreoffice.org", ""],
      ["OnlyOffice", "onlyoffice.com", ""],
      ["OpenOffice", "openoffice.org", ""],
      ["石墨文档", "shimo.im", ""],
      ["有赞文档", "yozosoft.com", "实为永中 Office（yozosoft.com），与「有赞 youzan.com」无关；条目名待作者决定是否改"],
      ["微软系", "microsoft.com microsoft.cn office.com microsoft365.com live.com outlook.com onenote.com office365.com hotmail.com msn.com", "Windows / Office / Outlook（含 Edge 下载页）"],
      ["微软身份认证", "microsoftonline.com windows.net login.windows.net azure.com passport.com passport.microsoft.com azureedge.net", "OAuth / SSO / 登录中转"],
      ["协作工具", "zoom.us webex.com slack.com discord.com telegram.org skype.com thunderbird.net", "Zoom / Webex / Slack / Discord / Telegram"],
      // 新（2026-11-22）：云端 correct_sites 迁入，整站放行
      ["腾讯会议", "meeting.tencent.com voovmeeting.com", "腾讯会议 / 国际版 VooV"],
      ["金山词霸 / 金山软件", "iciba.com kingsoft.com", "金山词霸（iciba）与金山软件集团站（kingsoft.com）"],
      ["官网表补录", "azure.cn zoom.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "autodesk.com autodesk.com.cn zwsoft.com zwsoft.cn blender.org youdao.com dict.youdao.com fanyi.youdao.com top.youdao.com", ""],
      ["品牌官网目录", "u-tools.cn foxitsoftware.cn tools.pdf24.org gilisoft.com lightpdf.cn edraw.wondershare.cn wjx.cn photopea.com capcut.cn", ""]
    ]],
    // ========== 影音娱乐类 ==========
    ["影音娱乐类", [
      ["腾讯视频", "v.qq.com", ""],
      ["爱奇艺", "iqiyi.com iq.com", ""],
      ["优酷", "youku.com tudou.com", "优酷 / 土豆"],
      ["哔哩哔哩", "bilibili.com bilibili.tv", ""],
      ["芒果TV", "mgtv.com", ""],
      ["字节系", "ixigua.com xigua.com douyin.com bytedance.com tiktok.com capcut.com", "西瓜视频 / 抖音 / TikTok / 剪映"],
      ["搜狐视频", "tv.sohu.com sohu.com", ""],
      ["直播平台", "huya.com douyu.com yy.com panda.tv zhanqi.tv", "虎牙 / 斗鱼 / YY / 熊猫（已停运）/ 战旗（已停运）"],
      ["快手", "kuaishou.com", ""],
      ["网易云音乐", "music.163.com", ""],
      ["QQ音乐", "y.qq.com music.qq.com", ""],
      ["酷狗 / 酷我", "kugou.com kuwo.cn", ""],
      ["咪咕音乐", "music.migu.cn migu.cn", ""],
      ["喜马拉雅", "ximalaya.com", ""],
      ["汽水音乐", "qishui.com", "抖音音乐版"],
      ["图片与二次元", "meitu.com meituinc.com xima.tv acfun.cn", "美图（meituinc.com 为母公司站）/ 喜马拉雅（xima.tv 301 到 ximalaya.com）/ AcFun"],
      ["网络文学", "qidian.com yuewen.com zhangyue.com duokan.com cmread.com sfacg.com", "起点 / 阅文 / 掌阅 / 多看 / 咪咕阅读 / SFACG"],
      ["音视频工具", "adobe.com photoshop.com adobe.io videolan.org obsproject.com audacityteam.org ffmpeg.org", "Adobe / VLC / OBS / Audacity / FFmpeg"],
      ["官网表补录", "wetv.vip jianying.com joyy.com kwai.com fanqienovel.com obsproject.org potplayer.daum.net", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "qqmusic.com gequhai.com iysdq.tv ieway.cn foobar2000.org", ""]
    ]],
    // ========== 云盘与存储类 ==========
    ["云盘与存储类", [
      ["百度网盘", "pan.baidu.com", ""],
      ["阿里云盘", "aliyundrive.com alipan.com", "2024 年起更名「夸克网盘」，aliyundrive.com 301 到 alipan.com"],
      ["腾讯微云", "weiyun.com", ""],
      ["115网盘", "115.com", "现名「115 生活」，原 115 网盘"],
      ["天翼云盘", "cloud.189.cn", ""],
      ["夸克网盘", "pan.quark.cn", ""],
      ["迅雷云盘", "pan.xunlei.com", ""],
      ["蓝奏云", "lanzou.com lanzous.com lanzoux.com lanzouw.com lanzoui.com ilanzou.com", "蓝奏云主站 / 优享版"],
      ["蓝奏云镜像", "pc.woozooo.com wwda.lanzouj.com wwn.lanzouy.com wwtr.lanzouw.com", "网友自建镜像站（误报反馈）"],
      ["官网表补录", "quark.cn yun.139.com 123pan.com 123684.com jianguoyun.com dropbox.com onedrive.com mega.nz", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"]
    ]],
    // ========== AI 大模型类 ==========
    ["AI大模型类", [
      ["百度文心", "yiyan.baidu.com chat.baidu.com", "现名「文心助手」（原文心一言），两入口均 302 到 wenxin.baidu.com"],
      ["阿里通义", "tongyi.aliyun.com qianwen.aliyun.com qianwen.com qianwenai.com dashscope.console.aliyun.com", "千问（原通义千问，tongyi 入口 301 到 qianwen.aliyun.com）/ 千问AI 企业平台（原阿里云百炼 DashScope）"],
      ["字节豆包", "doubao.com volcengine.com", "豆包 / 火山引擎"],
      ["科大讯飞", "xinghuo.xfyun.cn agent.xfyun.cn", "讯飞星火"],
      ["360纳米AI", "chat.360.com ai.360.com ai.360.cn", ""],
      ["月之暗面 Kimi", "kimi.moonshot.cn kimi.com platform.kimi.com api.moonshot.cn moonshot.cn", ""],
      ["DeepSeek", "chat.deepseek.com deepseek.com platform.deepseek.com", ""],
      ["智谱 ChatGLM", "chatglm.cn bigmodel.cn open.bigmodel.cn", ""],
      ["OpenAI", "openai.com chatgpt.com platform.openai.com", "ChatGPT / API"],
      ["MiniMax", "minimaxi.com", "minimaxi.com 301 到 minimax.cn；海螺 AI（hailuoai.com）为同公司产品"],
      ["官网表补录", "xfyun.cn zhipuai.cn minimax.cn hailuoai.com baichuan-ai.com tiangong.cn skywork.ai stepfun.com lingyiwanwu.com klingai.com jimeng.jianying.com anthropic.com claude.ai copilot.com x.ai grok.com perplexity.ai mistral.ai huggingface.co modelscope.cn ollama.com midjourney.com stability.ai runwayml.com suno.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "chat.qwen.ai platform.kimi.ai kimi.ai chat.z.ai longcat.chat", ""]
    ]],
    // ========== 下载与压缩类 ==========
    ["下载与压缩类", [
      ["迅雷", "xunlei.com dl.xunlei.com mobile.xunlei.com", "迅雷 / 迅雷下载 / 迅雷手机助手"],
      ["IDM", "internetdownloadmanager.com secure.internetdownloadmanager.com", ""],
      ["BitComet", "bitcomet.com wiki-zh.bitcomet.com", ""],
      ["WinRAR", "rarlab.com win-rar.com winrar.com.cn", "rarlab.com 与 win-rar.com 为同一官网（后者欧洲站），winrar.com.cn 为中国站"],
      ["7-Zip", "7-zip.org", ""],
      ["Bandizip", "bandisoft.com bandizip.com", ""],
      ["2345好压", "haozip.2345.cc", ""],
      ["360压缩", "yasuo.360.cn", ""],
      ["其他压缩", "winzip.com", "WinZip（PeaZip 官方页见官网表补录 peazip.github.io）"],
      // 2026-12-09：补 fluxdown.com（FluxDown 官网，此前被误判为未知下载站）。
      ["其他下载器", "freedownloadmanager.org qbittorrent.org utorrent.com bittorrent.com transmissionbt.com aria2.github.io motrix.app xdown.org fluxdown.com", "FDM / qBittorrent / uTorrent / Motrix 等"],
      ["传输工具", "putty.org winscp.net filezilla-project.org", "PuTTY / WinSCP / FileZilla"],
      ["下载站", "pcsoft.com.cn onlinedown.net duote.com crsky.com zol.com.cn skycn.com xiazaiba.com a67.com greenxf.com rj.baidu.com software.qq.com mydown.com znds.com", "太平洋 / 华军 / 多特 / 中关村在线 / 智能电视网等"],
      ["官网表补录", "bc.36102025.xyz cometbbs.com peazip.github.io ultraiso.com ezbsystems.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "7-zip.cn", ""],
      ["品牌官网目录", "wandoujia.com", ""]
    ]],
    // ========== 系统工具类 ==========
    ["系统工具类", [
      ["卸载工具", "crystalidea.com iobit.com revouninstaller.com geekuninstaller.com martau.com hibitsoft.ir bcuninstaller.com", "Uninstall Tool / IObit Uninstaller / Revo Uninstaller / Geek Uninstaller / Total Uninstall / HiBit Uninstaller / Bulk Crap Uninstaller"],
      ["远程控制", "todesk.com todeskai.com sunlogin.oray.com oray.com teamviewer.com anydesk.com", "ToDesk / 向日葵 / TeamViewer / AnyDesk"],
      ["驱动与硬件检测", "drivergenius.com ludashi.com cpuid.com cpu-z.com hwmonitor.com aida64.com crystaldiskmark.info crystaldiskinfo.info prime95.com geek3d.com memtest86.com techpowerup.com gpuz.com afterburner.com tbtool.cn", "驱动精灵 / 鲁大师 / CPU-Z / AIDA64 / 图吧工具箱 等（2026-11-12 修正：furmark.com 实为皮草行业站，已换为 FurMark 官网 geek3d.com；2026-12-14 补 tbtool.cn＝图吧工具箱官网）"],
      ["整机与主板", "dell.com hp.com acer.com asus.com xiaomi.com gigabyte.com msi.com asrock.com corsair.com kingston.com logitech.com razer.com coolermaster.com noctua.at nzxt.com seasonic.com antec.com phanteks.com lian-li.com gskill.com teamgroupinc.com adata.com crucial.com micron.com lenovo.com lenovo.com.cn", "Dell / HP / 华硕 / 微星 / 联想 / 金士顿 等"],
      ["存储与外设", "samsung.com westerndigital.com seagate.com toshiba.com", "三星 / 西数 / 希捷 / 东芝"],
      ["官网表补录", "160.com hwinfo.com crystalmark.info mersenne.org diskgenius.cn diskgenius.com disktool.cn aomeitech.com rufus.ie ventoy.net voidtools.com ccleaner.com wepe.com.cn asus.com.cn msi.cn gigabyte.cn acer.com.cn logitechg.com razer.com.cn", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "i4.cn sysceo.com 51dzt.com firpe.cn hotpe.top itsk.com speedtest.cn zh.snipaste.com dabaicai.com 01xitong.com rapoo.cn", ""]
    ]],
    // ========== 电商与支付类 ==========
    ["电商与支付类", [
      ["阿里系", "taobao.com tmall.com alibaba.com alimama.com 1688.com alitrip.com fliggy.com cainiao.com antgroup.com antfin.com", "淘宝 / 天猫 / 阿里巴巴 / 飞猪 / 菜鸟 / 蚂蚁"],
      ["京东", "jd.com jd.hk", ""],
      ["拼多多", "pinduoduo.com pdd.com xunmeng.com", ""],
      ["美团系", "meituan.com dianping.com waimai.meituan.com koubei.com ele.me", "美团 / 大众点评 / 口碑 / 饿了么"],
      ["苏宁 / 国美", "suning.com gome.com.cn", ""],
      ["二手与导购", "goofish.com smzdm.com fanli.com whatsmoney.com haitao.com kaola.com xiji.com", "闲鱼 / 什么值得买 / 返利网 / 考拉 等（2026-11-12 移除 returnbuy.com：域名已挂出售停放页）"],
      ["电商长尾", "dangdang.com book.com amazon.cn amazon.com jumei.com vancl.com yhd.com yhd.jd.com yihaodian.com vip.com vipshop.com sasa.com sephora.cn uniqlo.com hm.com zara.com nike.com adidas.com.cn li-ning.com anta.com 361.com xtep.com erke.com 55bbs.com moonbasa.com mi.com", "当当 / 亚马逊 / 唯品会 / 优衣库 / 耐克 等（2026-11-12：1 号店已并入京东，补 yhd.jd.com；移除 peerless.com——它是美国嵌入式系统公司，与「匹克」无关）"],
      ["美妆与健康", "kimiss.com onlylady.com yoka.com pclady.com 39.net 120ask.com", ""],
      ["支付平台", "alipay.com alipayplus.com open.alipay.com p.alipay.com zhifubao.com unionpay.com unionpayintl.com up.com.cn chinapay.com 95516.com", "支付宝 / 银联 / 银联国际 / 中国银联在线"],
      ["微信支付", "pay.weixin.qq.com api.mch.weixin.qq.com api2.mch.weixin.qq.com payapp.weixin.qq.com api.wechatpay.cn api2.wechatpay.cn", "支付中转页 / 商户 API"],
      ["官网表补录", "tmall.hk temu.com sephora.com uniqlo.cn zara.cn nike.com.cn adidas.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "thunderobot.com", ""],
      ["品牌官网目录", "h5.weidian.com", ""]
    ]],
    // ========== 地图与出行类 ==========
    ["地图与出行类", [
      ["百度地图", "map.baidu.com", ""],
      ["高德系", "amap.com gaode.com autonavi.com ditu.amap.com mobile.amap.com", ""],
      ["腾讯地图", "map.qq.com", ""],
      ["滴滴出行", "didiglobal.com", ""]
    ]],
    // ========== 开发者与云服务类 ==========
    ["开发者与云服务类", [
      ["阿里云", "aliyun.com aliyuncs.com alibabacloud.com", ""],
      // 2026-12-06：cloud.tencent.cn 是被误报的官网（腾讯云国内入口），补进白名单。
      ["腾讯云", "cloud.tencent.com cloud.tencent.cn tencentcloud.com", ""],
      ["华为云", "huaweicloud.com huawei.com", ""],
      ["百度智能云", "cloud.baidu.com intl.cloud.baidu.com", ""],
      ["代码托管", "github.com gitee.com gitlab.com github.dev githubcopilot.com githubassets.com githubusercontent.com", "GitHub / Gitee / GitLab 及资源域"],
      ["技术社区", "csdn.net oschina.net juejin.cn v2ex.com cnblogs.com blogjava.net iteye.com talkwithtrend.com stackoverflow.com", ""],
      ["教程与题库", "runoob.com w3school.com.cn w3cschool.cn tool.oschina.net c.runoob.com freecodecamp.org code.org leetcode.cn leetcode.com leetcode-cn.com", "菜鸟教程 / W3School / LeetCode"],
      ["编程教育", "codemao.cn shequ.codemao.cn codechat.codemao.64mowan.top", "编程猫"],
      ["工具站", "tool.lu 52pojie.cn 52pojie.com ghxi.com crxsoso.com appinn.com 51cto.com", "吾爱破解 / 果核剥壳 / 异次元 / 小众软件"],
      ["站长联盟与统计", "admin5.com im286.com a5.net webmasterhome.cn cnzz.com umeng.com talkingdata.com mob.com bugly.qq.com getui.com", "站长之家 / 阿里妈妈 / 友盟 / TalkingData / 个推"],
      ["测速与 IP", "ipip.net ip.cn whatismyip.com ip138.com boce.com chinaz.com", ""],
      ["设计素材", "ui.cn zcool.com.cn poocss.com aigei.com", ""],
      ["语言与框架", "python.org nodejs.org golang.org rust-lang.org php.net java.com oracle.com vuejs.org reactjs.org", ""],
      ["操作系统发行版", "ubuntu.com debian.org archlinux.org fedoraproject.org centos.org opensuse.org kali.org kali-linux.com deepin.org ubuntukylin.com uniontech.com uos.com linglong.cn", "Ubuntu / Debian / Arch / Fedora / CentOS / Kali / 深度 / 统信 UOS"],
      ["数据库与中间件", "mysql.com mariadb.org postgresql.org mongodb.com redis.io nginx.org nginx.com apache.org", ""],
      ["建站程序", "wordpress.org typecho.org hexo.io discuz.net phpwind.com zblogcn.com dedecms.com phpcms.com empirecms.com", ""],
      ["文档站", "readthedocs.io gitbook.io", ""],
      ["编辑器与 IDE", "notepad-plus-plus.org sublimetext.com jetbrains.com code.visualstudio.com visualstudio.com atom.io", ""],
      ["官网表补录", "w3schools.com go.dev react.dev wordpress.com gitbook.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "github.blog github.akams.cn ccswitch.io ccswitch.ai", ""],
      ["品牌官网目录", "namesilo.com", ""]
    ]],
    // ========== 游戏与加速器类 ==========
    ["游戏与加速器类", [
      ["腾讯游戏", "wegame.com.cn wegame.com game.163.com neteasegames.com tencentgames.com", ""],
      ["Steam 与 PC 平台", "steamchina.com store.steamchina.com help.steamchina.com steampowered.com steamgames.com epicgames.com gog.com origin.com ea.com ubisoft.com uplay.com", ""],
      ["主机平台", "playstation.com xbox.com nintendo.com battle.net blizzard.com", ""],
      ["拳头与二次元", "riotgames.com leagueoflegends.com genshin.com mihoyo.com hoyoverse.com taptap.com taptap.cn", ""],
      ["Minecraft", "minecraft.net minecraft.wiki mojang.com", ""],
      ["主机模拟器", "rpcs3.net rpcs3.org pcsx2.net ppsspp.org yuzu-emu.org ryujinx.org cemu.info dolphin-emu.org citra-emu.org duckstation.org xenia.jp", "RPCS3 / PCSX2 / PPSSPP / Yuzu / Ryujinx 等"],
      ["游戏社区", "curseforge.com cngal.org bangumi.tv bgm.tv animenewsnetwork.com myanimelist.net acg.178.com 17173.com duowan.com nga.cn wowar.com wowhead.com mcmod.cn battlelog.battlefield.com", "NGA / 多玩 / 17173 / CurseForge / MC百科 等"],
      ["加速器", "uu.163.com xunyou.com leigod.com qiyou.cn yuelun.com xianniu.com jiasu.bohe.com fnjiasu.com golinkcn.com xiaoheihe.cn acc.xiaoheihe.cn tmgalite.qq.com nn.com akspeedy.com", "UU / 迅游 / 雷神 / 奇游 / 小黑盒 等"],
      ["官网表补录", "steamcommunity.com nintendo.com.hk miyoushe.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "ldmnq.com leidian.co memuplay.com xyaz.cn bluestacks.cn bluestacks.com 4399.com 4399.cn mitce.io mitce.com clash.wiki clash.guide clashverge.dev flclashx.com clashsource.com clash.la", ""],
      ["品牌官网目录", "91ajs.com quickq.io letsvpn.world lightxtremevpn.com protonvpn.com proton.me cybercubevpn.com ikuuu.de ikuuu.pw ikuuu.top meteorclient.com", ""]
    ]],
    // ========== 新闻与搜索类 ==========
    ["新闻与搜索类", [
      ["搜索引擎", "bing.com sogou.com so.com soso.com yahoo.com duckduckgo.com ask.com", "Bing / 搜狗 / 360搜索 / Yahoo / DuckDuckGo"],
      ["门户与综合", "baidu.com baidu.cn toutiao.com 163.com sina.com.cn sina.com china.com", ""],
      ["中央媒体", "people.com.cn xinhuanet.com cctv.com cctv.cn chinanews.com.cn china.org.cn cnr.cn cri.cn cntv.cn huanqiu.com globaltimes.com.cn", "人民 / 新华 / 央视 / 中新 / 环球"],
      ["财经媒体", "thepaper.cn yicai.com caixin.com caixin.com.cn stcn.com cs.com.cn jrj.com.cn eastmoney.com 21jingji.com 21cbh.com wallstreetcn.com cls.cn fx168.com", "澎湃 / 第一财经 / 财新 / 证券时报 / 东方财富 等"],
      ["科技媒体", "yesky.com zdnet.com.cn pconline.com.cn it168.com pcpop.com donews.com techweb.com.cn leiphone.com 36kr.com huxiu.com ifanr.com pingwest.com qdaily.com jiemian.com lanjinger.com", ""],
      ["综合互联网", "guokr.com mozhua.net jiakaobaodian.com", "果壳 / 墨花 / 驾考宝典（2026-11-12 移除 zhangyu.com：掌阅官网是 zhangyue.com，此域归属未确认）"],
      ["地方媒体", "bjnews.com.cn bjd.com.cn eastday.com news365.com.cn southcn.com gdtoday.com zjol.com.cn jschina.com.cn yangtse.com sdnews.com.cn dzwww.com qlwb.com.cn dahe.cn hnby.com.cn hebnews.cn yzdsb.com.cn voc.com.cn hnrednet.cn cnhubei.com scol.com.cn sctv.com fjsen.com sxdaily.com.cn cnwest.com ahwang.cn anhuinews.com jxnews.com.cn lnrb.com.cn hljnews.cn hrbrent.com.cn jlnews.com.cn gog.cn gzdaily.com.cn yunnan.cn hinews.cn hndaily.cn gansudaily.com.cn gscn.com.cn qhnews.com.cn nxnet.cn nxdaily.com ts.cn nmgnews.com.cn nmrb.com.cn gxnews.com.cn gxrb.com.cn sxrb.com sxgov.cn cqnews.net cqwb.cn tjnews.cn enorth.com.cn tibet.cn nbweekly.com", "各省党报 / 都市报 / 新闻网"],
      ["官网表补录", "yahoo.co.jp cgtn.com yicaiglobal.com caixinglobal.com kr-asia.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "msn.cn", ""],
      ["品牌官网目录", "search.chongbuluo.com", ""]
    ]],
    // ========== 教育与考试类 ==========
    ["教育与考试类", [
      ["全国招生平台", "chsi.com.cn moe.gov.cn cer.net ncss.cn chaoxing.com", "学信网 / 阳光高考 / 教育部 / 超星"],
      ["省级考试院", "bjeea.cn zhaokao.net hebeea.edu.cn sxkszx.cn zsks.cn lnzsks.com jleea.com.cn jleea.edu.cn lzk.hl.cn hljea.cn shmeea.edu.cn jseea.cn zjzs.net ahzsks.cn eeafj.cn jxeea.cn sdzk.cn haeea.cn hbea.edu.cn hubzs.com.cn hneao.cn hneeb.cn gd.gov.cn gxeea.cn hainan.gov.cn cqksy.cn sceea.cn guizhou.gov.cn ynzs.cn sneac.com sneea.cn ganseea.cn gszs.edu.cn qhjyks.com nxjyks.cn xjzk.gov.cn hunan.gov.cn xizang.gov.cn eea.gd.gov.cn", "各省教育考试院 / 招生考试院（2026-11-12：广东省考试院原写 eeagd.edu.cn 不可达，已换为实测真站 eea.gd.gov.cn；其中的 hainan/guizhou/hunan/xizang 为省政府门户，考试院在其子域）"],
      ["培训与留学", "eol.cn eol.com.cn cnedu.cn kaoyan.com kaoyan365.com yuloo.com studyabroad.com.cn liuxue.com applysquare.com zhixue.com xueersi.com neworiental.org xdf.cn koolearn.com tpedutest.com baijia.com aofan.com zikao365.com", "中国教育在线 / 考研 / 学而思 / 新东方 / 自考365（2026-11-12：baijia.com 实测跳 about.gaotu.cn，是高途集团；liuxue.com 实测跳 admin.qz100.com，疑似易主）"],
      ["高校", "edu.cn cuc.edu.cn bit.edu.cn tsinghua.edu.cn pku.edu.cn fudan.edu.cn sjtu.edu.cn zju.edu.cn nju.edu.cn ustc.edu.cn sysu.edu.cn whu.edu.cn hit.edu.cn scut.edu.cn", ""],
      ["官网表补录", "tal.com gaotu.cn", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"]
    ]],
    // ========== 金融类 ==========
    ["金融类", [
      ["银行", "icbc.com.cn abchina.com boc.cn ccb.com bankcomm.com psbc.com.cn cmbchina.com cmbc.com.cn cib.com.cn citicbank.com spdb.com.cn cebbank.com bank.pingan.com hxb.com.cn cgbchina.com.cn czbank.com cbhb.com.cn eximbank.gov.cn cdb.com.cn adbc.com.cn bankofbeijing.com.cn bosc.cn jshbchina.com njcb.com.cn nib.com.cn hzbank.com.cn qdccb.com.cn bankofdl.com xmccb.com tccb.com.cn hrbcb.com.cn bankofgy.com.cn ccbank.cn cqcbank.com zzbank.cn cscb.cn suzhoubank.com lzbank.com nccbank.com.cn hebbank.com qlbank.com.cn whccb.com.cn sxccb.com.cn jinzhoubank.com.cn bsbchina.com lhbchina.com srcb.com.cn bjrcb.com.cn gzrcbank.com cqrcb.com.cn dongguanbank.cn hzcbank.com.cn jxbank.com.cn bhb.cn jcbank.com.cn bohs.cn jhccb.com.cn hsbank.com.cn", "政策性 / 国有大行 / 股份制 / 城商 / 农商"],
      ["外资银行", "hsbc.com.cn citibank.com.cn sc.com standardchartered.com.cn hangseng.com.cn bnpparibas.com.cn jpmorgan.com.cn ubs.com mufg.jp mizuhobank.com ocbc.com uob.com.sg maybank.com bankofamerica.com deutschebank.com.cn ing.com rabobank.com db.com", "汇丰 / 花旗 / 渣打 / 摩根 / 瑞银 等"],
      ["银行客服短号", "95588.com 95599.com 95555.com 95533.com 95559.com 95561.com 95595.com 95568.com 95528.com 95580.com 95577.com 400.com", "工行 / 农行 / 招行 / 建行 等客服站"],
      ["证券", "guosen.com.cn gf.com.cn gtja.com htsec.com csc108.com swhy.com cicc.com.cn cijsc.com.cn zts.com.cn ebscn.com gyzq.com.cn dgzq.com.cn htzq.com.cn jyzq.com.cn dwzq.com.cn qlzq.com.cn sxzb.com.cn i618.com.cn newone.com.cn cmschina.com tfzq.com.cn huatai.com hongyuan.com chinalongsun.com lhzq.com.cn yzq.newone.com.cn haitong.com guotaijunan.com shdjt.com stocke.com sw2000.com.cn swhysc.com cs.ecitic.com citic.com china-invs.cn orientsec.com.cn wzq.com.cn xzq.com.cn citics.com citic-tai.com ctitic.com", "国信 / 广发 / 国泰君安 / 海通 / 中信 / 华泰 等"],
      ["保险与基金", "china-life.com.cn picc.com piccnet.com.cn cpic.com cpic.com.cn taikang.com taikang.com.cn pingan.com pa18.com ccic-net.com.cn sinosig.com sunlife.com.cn metlife.com.cn aia.com.cn allianz.com.cn generali.com.cn chubb.com fwd.com manulife.com.cn prudential.com.hk pru.com.hk chinaamc.com eestone.com jjmmw.com fund.eastmoney.com tiantianfunds.com licai.com chinafund.cn csfunds.com.cn wtfund.com ourku.com", "国寿 / 人保 / 太保 / 平安 / 泰康 / 华夏基金 等（2026-11-12：中国大地保险原写 ccic.com.cn，那是中国检验认证集团，已换为 ccic-net.com.cn）"],
      ["期货与交易所", "cffex.com.cn shfe.com.cn dce.com.cn czce.com.cn ine.com.cn cme.com", "中金所 / 上期所 / 大商所 / 郑商所 / 能源中心"],
      ["资管与 AMC", "huarong.com amc.cinda.com gxfc.com.cn", "华融（已更名中信金融资产）/ 信达 / 国海证券（gxfc 原归在此，实为券商）"],
      ["官网表补录", "icbcasia.com bochk.com hsbc.com hangseng.com gtht.com chinalife.com.cn cinda.com.cn", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "okx.com 10jqka.com.cn", ""]
    ]],
    // ========== 企业机构类 ==========
    ["企业机构类", [
      ["通信运营商", "10086.cn 10010.com 189.cn 10000.com chinamobile.com chinaunicom.com chinatelecom.com cmcc.com chinamobileltd.com chinaunicom.com.hk ctm.com.mo cmhk.com one2free.com pccw.com smartone.com three.com.hk csl.com 1010.com cmlink.com", "移动 / 联通 / 电信 / 广电及港澳运营商"],
      ["能源电力", "cnpc.com petrochina.com.cn sinopec.com cnooc.com cnpc.com.cn shenergy.com huadian.com chng.com.cn spic.com.cn cgdc.com.cn cgnpc.com.cn statepower.com.cn guodian.com ceec.net.cn chinapower.com.cn", "中石油 / 中石化 / 中海油 / 华能 / 大唐 / 国电投 等"],
      ["钢铁有色", "baosteel.com shsteel.com ansteel.com wusteel.com hbisco.com shougang.com taigang.com chinalco.com chalco.com.cn jiangxi-copper.com tongling.com yunlu.com zijinmining.com cmoc.com jnyl.com yanzhoucoal.com china-coal.com shenhua.com camce.com powerchina.cn", "宝武 / 鞍钢 / 中国铝业 / 江西铜业 / 紫金 等"],
      ["化工", "chemchina.com sinochem.com syngenta.cn yara.com bluestar.com wanhua.com haihua.com", "中国化工 / 中化 / 先正达 / 万华"],
      ["汽车", "saicmotor.com faw.com dongfeng.com geely.com chery.cn greatwallmotor.com byd.com gac.com.cn gac-toyota.com gac-honda.com bmw.com.cn benz.com.cn audi.cn volkswagen.com.cn toyota.com.cn honda.com.cn nissan.com.cn ford.com.cn gm.com.cn hyundai.com.cn kia.com.cn mazda.com.cn subaru.com.cn mitsubishi.com.cn volvo.com.cn tesla.cn nio.cn xpeng.com lixiang.com wmotor.com levdeo.com enovate.com arcfox.com", "上汽 / 一汽 / 东风 / 比亚迪 / 蔚小理及合资品牌"],
      ["家电", "haier.com hisense.com tcl.com skyworth.com gree.com midea.com meidi.com changhong.com konka.com galanz.com robam.com vatti.com oppel.com supor.com joyoung.com casarte.com leader.com littleswan.com beko.com", "海尔 / 海信 / TCL / 格力 / 美的 / 老板 等"],
      ["央企综合", "sasac.gov.cn china-mae.com csg.cn sgcc.com.cn", "国资委 / 国机集团 / 南方电网 / 国家电网"],
      ["航空与铁路", "airchina.com csair.com ceair.com muair.com shenzhenair.com hainanairlines.com xiamenair.com shanghaiair.com springairlines.com juneyaoair.com westair.cn okair.net chinaexpressair.com 12306.cn china-railway.com.cn crh.com.cn railway.com.cn tiqianx.com mtr.com.hk", "国航 / 南航 / 东航 / 12306 / 港铁 等"],
      ["物流快递", "sfbchina.com sf-express.com zto.com yto8000.com yundaex.com sto.cn jt-express.com deppon.com dblogistics.com ems.com.cn china-post.com.cn post.com.cn yimidida.com huolala.com kuaibao.com zhongtong.com yunda.com shentong.com youzheng.com.cn", "顺丰 / 中通 / 圆通 / 韵达 / 申通 / 德邦 / 中国邮政 等"],
      ["地产与建筑", "vanke.com countrygarden.com evergrande.com poly.com.cn cem.com.cn crland.com.hk longfor.com greentown.com.cn seazen.com.cn sunac.com.cn gemdale.com logan.com.hk shimao.com rsh.com.cn zhongliang.com zhongjun.com agile.com.cn bgy.com.cn csc.com.cn cscec.com crec.com crcc.cn ccccltd.cn cmc.com.cn cnccc.com xcmg.com zoomlion.com sany.com liugong.com sunward.com bjjs.com shfc.gov.cn szhome.com", "万科 / 碧桂园 / 保利 / 中建 / 中铁 / 徐工 / 三一 等（2026-11-12 移除 zoomliion.com：zoomlion 的错拼抢注域，正确域 zoomlion.com 已收录）"],
      ["医疗医药", "nmpa.gov.cn nhc.gov.cn chinacdc.cn icdc.cn pharmnet.com.cn yaozh.com dxy.com dxy.cn haodf.com xywy.com familydoctor.com.cn jkkp.com jianke.com 111.com.cn yao123.com yaofang.cn medsci.cn biocompare.com bioon.com syphu.com sphic.com sinopharm.com unionmed.com snp.com.cn cspc.com hualanbio.com wantai.com kangtai.com zhifeishengwu.com fosunpharma.com hutian.com nhwa.com hansoh.cn hengrui.com 3sbio.com innobic.com minhai.com bchot.com tongfang.com jxqx.com zjgpharma.com zhejiangdisease.com", "药监 / 疾控 / 丁香园 / 国药 / 石药 / 恒瑞 等"],
      ["旅游与酒店", "ctrip.com trip.com qunar.com elong.com ly.com tuniu.com mafengwo.cn lvmama.com 17u.cn tongcheng.com easemob.com huazhu.com jinjiang.com btg.com.cn homeinns.com 7daysinn.com vn.hotels.com marriott.com hilton.com ihg.com accor.com wyndham.com shangri-la.com kempinski.com lv.com visa.com mastercard.cn", "携程 / 去哪儿 / 同程 / 华住 / 万豪 / Visa 等"],
      ["食品饮料与快消", "moutai.com.cn wuliangye.com.cn luzhoulaojiao.com yanghe.com gujing.com.cn jnc.com.cn niulanshan.com.cn qingdao.com tsingtao.com snowbeer.com.cn yanjing.com.cn zjbeer.com coca-colacompany.com pepsi.com nestle.com.cn nestle.com yili.com yili.com.cn mengniu.com mengniu.cn want-want.com masterkong.com.cn cofco.com beijinghy.com sanxing.com nongfu-spring.com nongfusanquan.com wahaha.com toly.com glico.com meiji.com brightdairy.com sanyuan.com", "茅台 / 五粮液 / 青岛啤酒 / 可口可乐 / 伊利 / 蒙牛 / 农夫山泉 等"],
      ["公共事业与政务", "waterchina.com bewg.com.cn bdc.com.cn bjwater.com shanghaiwater.com gw.com.cn gas.com.cn chinagashub.com pipechina.com bjgas.com shgas.com gzzhgd.com cin.gov.cn mohurd.gov.cn mohrss.gov.cn mof.gov.cn mofcom.gov.cn ndrc.gov.cn miit.gov.cn samr.gov.cn customs.gov.cn tax.gov.cn", "自来水 / 燃气 / 管网 / 各部委"],
      ["外企中国", "ibm.com ibm.com.cn intel.com intel.cn amd.com nvidia.com nvidia.cn dell.com.cn hp.com.cn samsung.com.cn lg.com sony.com sony.com.cn panasonic.cn hitachi.com sharp.cn philips.com.cn bosch.com siemens.com ge.com ge.com.cn honeywell.com 3m.com dupont.com basf.com bayer.com novartis.com pfizer.com roche.com gsk.com jnj.com unilever.com pg.com danone.com ikea.com ikea.cn carrefour.com walmart.com walmart.cn metro.com.cn auchan.com rt-mart.com yum.com kfc.com.cn yumchina.com mcd.com.cn starbucks.com.cn uni-president.com jnsn.com", "IBM / Intel / 英伟达 / 索尼 / 西门子 / 宜家 / 麦当劳 等"],
      ["官网表补录", "chinatelecom.com.cn sinopecgroup.com.cn 95598.cn shasteel.com dfmc.com.cn gwm-global.com gacgroup.com gacmotor.com midea.cn galanz.com.cn airchina.com.cn chinapost.com.cn crland.com.cn crec.cn sany.com.cn chinacdc.com yaofang.com medsci.com fosun.com hworld.com jinjianghotels.com tsingtao.com.cn pepsico.com bosch.com.cn dupont.cn bayer.com.cn novartis.com.cn pfizer.com.cn jnj.com.cn unilever.com.cn pg.com.cn danone.com.cn carrefour.com.cn mcdonalds.com.cn starbucks.com", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"]
    ]],
    // ========== 平台与生态类 ==========
    ["平台与生态类", [
      ["静态托管与 PaaS", "vercel.com vercel.dev netlify.com cloudflare.com cloudflare-cn.com render.com heroku.com replit.com", "厂商官网本体（用户内容子域另见 TRUSTED_PLATFORMS）"],
      ["证书与认证", "letsencrypt.org digicert.com sectigo.com globalsign.com ssl.com entrust.com geotrust.com thawte.com verisign.com identrust.com zerossl.com", "CA 与证书链"],
      ["人机验证与前端 CDN", "hcaptcha.com recaptcha.net gstatic.com googleapis.com", "reCAPTCHA / hCaptcha / Google 静态资源"],
      ["项目自有站点", "silverfoxguard.dpdns.org silverfoxguard.top workbuddy.cn", "SilverFox Guard 分发页 / WorkBuddy 官网"],
      ["开发者个人站", "cloud.gjhdr.xyz", "个人开发者凯德荣官方域"],
      ["官网表补录", "globalsign.cn workbuddy.ai", "来源：CORRECT_SITE_CATALOG 同名大类（2026-11-21 两表合并），均为官网表已核实的官方主机名"],
      ["品牌官网目录", "app.zhipin.com", ""]
    ]],
    // ========== 用户反馈与个人站点类 ==========
    ["用户反馈与个人站点类", [
      ["个人站点", "technologyehco.us.ci lycheeledger.cn 0bcjstko9509h.space.mcode.cn uiso44xg1go9p.space.mcode.cn ae0kcokdy1z45.space.mcode.cn 360.xiaomai.cc.cd d.seewo.com", "评论区 / Issues 反馈确认加白"],
      ["误报反馈加白", "8kmm.com bingdiancn.com geogebra.org gunsaw-level-codes.jimmyking.dev jfglzs.com mcapks.net mumu-dili.pages.dev shijuezu.com sparanoid.com spestech.com store.rg-adguard.net bbs.kafan.cn", "用户报告的合法站点"]
    ]],
    // ========== 用户指定信任（整站跳过检测）==========
    // ⚠️ 语义说明：本大类等价于旧版的 EXCEPTION_DOMAINS / 官方白名单，
    //   命中即「早期退出」——不评分、不拦截、不参与连坐、不参与下载计数。
    //   只放用户明确要求放行的站点，且必须是该站点真实持有者/使用者提出的。
    ["用户指定信任", [
      ["个人站点", "example.com", " 用户指定（示例域名）"]
    ]],
    // ========== 官网参考（2026-12-25 去重补录）==========
    // 与 WHITELIST_CATALOG / CORRECT_SITE_CATALOG 逐域比对去重后，补入 467 个「品牌官网 / 机构 / 政府」主域
    //   （huawei.cn / teamviewer.cn 经复核与既有测试口径冲突，未纳入）。
    // 明确**不纳入**的类别（仍走正常检测）：
    //   · 开放 UGC / 用户内容平台：facebook.com / instagram.com / x.com / reddit.com / wikipedia.org /
    //     twitch.tv / vimeo.com / pixiv.net / quora.com / discord.gg / craigslist.org / itch.io …
    //     （子域与页面内容由用户创建，整站免检等于给钓鱼内容开白名单；目前靠品牌仿冒规则照常拦截）
    //   · 共享托管 / CDN / 用户内容域：googleusercontent.com / amazonaws.com / azure.net /
    //     sharepoint.com（365 租户）/ onmicrosoft.com / alicdn.com / bdstatic.com / hdslb.com /
    //     fbcdn.net / licdn.com / steamusercontent.com / oaistatic.com / icloud-content.com …
    //   · 统计、广告与短链：google-analytics.com / googletagmanager.com / doubleclick.net /
    //     amazon-adsystem.com / amzn.to / goo.gl / apple.co / b23.tv / t.cn / xhslink.com / youtu.be …
    //   · 归属不明或非官方域：mi-fone.com / iscorp.com / telegram.im / paypal.me（个人收款页）/
    //     krita.com / blender.com / audacity.org / godotengine.com / rockstarin.com …
    // 派生词护栏：新增白名单会自动派生成仿冒品牌词；为避免「普通单词当品牌」误伤，本次把
    //   archive / booking / calculator / character / chess / clever / focus / goal / jalan /
    //   kicker / marca / nature / otto / poste / reaper / spiegel / telegraph / terra / typing /
    //   weather / wise / globo / bild / actu 同时写进 BRAND_GENERIC_WORDS（只豁免品牌词身份，白名单照常生效）。
    ["官网参考（2026-12-25 补录）", [
      ["A–C 字母区", "126.net 1mg.com 24h.com.vn 3bmeteo.com 7zip.org aajtak.in abchina.com.cn ableton.com accuweather.com actu.fr ad.nl adobe.cn adobe.com.cn adobedownloads.com adobelogin.com afribaba.com aftonbladet.se agoda.com akeo.ie aliexpress.com allegro.pl amazon.ae amazon.ca amazon.co.jp amazon.co.uk amazon.co.za amazon.com.au amazon.com.br amazon.com.mx amazon.com.tr amazon.de amazon.es amazon.fr amazon.ie amazon.in amazon.it amazon.nl amazon.pl amazon.sa amazon.se ameba.jp ancestry.com aparat.com appier.net apple.news archive.org argos.co.uk arknights.com arknights.jp as.com aseprite.com aseprite.org auone.jp baidubce.com baidupan.com bandicam.com bbc.co.uk bbc.com beian.gov.cn bestbuy.com bethesda.com bethesda.net bfmtv.com biblegateway.com bild.de biligame.com binance.com binance.us bing.net blackmagicdesign.com blender3d.com blic.rs blizzard.cn blooket.com bluearchive.jp bol.com booking.com bookmyshow.com bt.dk calculator.net camtasia.com canva.cn canva.com capcom.co.jp capcom.com carsensor.net ccb.com.cn cdiscount.com cdprojekt.com cdprojektred.com character.ai cheatengine.org chess.com chinatax.gov.cn", ""],
      ["D–G 字母区", "cisco.com clarin.com classlink.com claude.com clever.com clip-studio.com clipstudio.net cmbc.com cnbc.com cnn.com cockos.com coinbase.com corel.com coreldraw.com corriere.it costco.com coupang.com cricbuzz.com cricinfo.com cronista.com crystalmark.com dafont.com dagbladet.no daum.net dcinside.com digikala.com dingtalk.cn discordapp.com discordstatus.com diskanalyzer.com disneyplus.com docomo.ne.jp douyinpay.com drom.ru ebay.co.uk ebay.com ebay.de ebay.it ecosia.org eggyparty.com ekstrabladet.dk elconfidencial.com eldenring.com elpais.com eltiempo.es espn.com espncricinfo.com etsy.com expressen.se f5.com fast.com feishu.com feishu.net figma.com filmweb.pl finalfantasyxiv.com finalshell.com finalwire.com finn.no flashscore.com flightradar24.com flipkart.com flstudio.com focus.de formatfactory.org fortnite.com fortnite.gg foxnews.com fraps.com fromsoftware.com fromsoftware.jp ft.com gazzetta.it geeks3d.com geeks3d.fr geforce.com getpaint.net getsharex.com gifshow.com gimp.org girlsfrontline.com gismeteo.ru globo.com goal.com godotengine.org goo-net.com goo.ne.jp google.at google.be google.ca google.ch google.co.id google.co.il", ""],
      ["H–M 字母区", "google.co.in google.co.jp google.co.uk google.com.au google.com.br google.com.mx google.com.tw google.de google.dev google.es google.fr google.it google.nl google.pl gov.br gov.in gov.tr gov.uk gray-ravens.com gsmarena.com haberler.com harmonyos.com hepsiburada.com hex-rays.com hexrays.com hicloud.com hikvision.com hln.be hltv.org homedepot.com honorofkings.com hostbuf.com hotpepper.jp hubspot.com hulu.com hypergryph.com icbc.com icloud.com id.me idealista.com idealista.it identityv.com ilfattoquotidiano.it ilmeteo.it ilovepdf.com iltalehti.fi image-line.com imdb.com immobiliare.it index.hr indiatimes.com infobae.com inkscape.org inps.it inven.co.kr itmedia.co.jp itunes.com ixl.com jagran.com jalan.net java.net jdh.com jingxi.com jumia.com jusbrasil.com.br jutarnji.hr jw.org kakao.com kicker.de kingdee.com kohls.com konami.net krita.org kurogames.com lanacion.com.ar lemonde.fr lequipe.fr leroymerlin.fr lichess.org lilith.com livedoor.com livescore.com logi.com lowes.com mail.ru makemytrip.com marca.com maxon.net mdpi.com medibang.com medibangpaint.com meesho.com meituan.net", ""],
      ["N–R 字母区", "merriam-webster.com microsoftstore.com minecraft.cn minecraft.com mit.edu miui.com mlb.com mobatek.net moneycontrol.com moonshot.ai movavi.com mozilla.com mozilla.net mpv-player.org mpv.io mundodeportivo.com mydrivers.com myntra.com n-tv.de namecheap.com narakabladepoint.com nature.com naver.com navitime.co.jp netease.im netflix.com netflix.net netsarang.com nexon.com nih.gov nikkansports.com nikkei.com nintendo.cn nintendo.co.jp notion.com notion.so novinky.cz nu.nl nutstore.net nytimes.com obsidian.md office.net ok.ru okdiario.com ollydbg.de onet.pl onmyoji.com oppo.com oracle.com.cn oricon.co.jp otto.de ouest-france.fr ozon.ru pab.com.cn paradoxinteractive.com paradoxplaza.com paramountplus.com paypal.com paypal.com.cn pcfreetime.com piriform.com plesk.com poste.it primevideo.com procreate.art procreate.com programme-tv.net protothema.gr psbc.com pubgmobile.com qcloud.com quizlet.com qwen.ai radeon.com rakuten.co.jp rakuten.com reaper.fm redfin.com repubblica.it rightmove.co.uk riseofkingdoms.com roblox.com rockstargames.com sandboxie-plus.com sandboxie.com seasungames.com seznam.cz sharex.com shein.com shopee.co.id shopee.com.br shopify.com siliconflow.cn sina.cn", ""],
      ["S–Z 字母区", "sketchup.com sm.cn snipaste.com sofascore.com sogou.cn sozcu.com.tr speedtest.net spiegel.de spotify.com square-enix.com squareenix.com starfall.com statista.com steelseries.com substance3d.com sunborngame.com suumo.jp sysinternals.com systeminformer.com t-online.de tabelog.com tbs.co.jp techsmith.com telegraf.rs telegraph.co.uk tenki.jp terra.com.br testbook.com theguardian.com tonec.com trendyol.com trimble.com typing.com typora.com typora.io ubi.com unity.cn unity.com unity3d.com unrealengine.com uol.com.br ups.com usps.com valorant.com valvesoftware.com veracrypt.com veracrypt.fr vg.no vinted.fr vivo.com vk.ru vmall.com vnexpress.net volces.com weather.com weathernews.jp weixin.com whatsapp.com whatsapp.net windows.com windowsupdate.com winhex.com wise.com withgoogle.com wondershare.cn wondershare.com work.ua wp.pl wpscdn.cn wpsshop.cn wutheringwaves.com x-ways.net xdown.cn xfyun.com xiaohuanxiong.com xoyo.com xshell.com xunlei.cn ya.ru yangkeduo.com yiyaojd.com yonyou.com youdao.cn yuanshen.com zbrush.com zearn.org zedge.net zendesk.com zillow.com zoom.cn zozo.jp", ""]
    ]],
    // ========== 官网参考（2026-12-26 补录）==========
    // 与 WHITELIST_CATALOG / CORRECT_SITE_CATALOG / 云端白名单逐域比对去重后补入 77 个游戏 / 工具官网根域
    //   （带路径的条目只取主机名，主机名均已在白名单内）。
    // 明确不纳入 4 个（UGC / 托管，整站免检等于给用户内容开白名单）：github.io、itch.io、moddb.com、mcbbs.net。
    // 派生词护栏：新增白名单自动派生成仿冒词；civilization / supercell 为普通英文词，已同时写入 BRAND_GENERIC_WORDS。
    ["官网参考（2026-12-26 补录）", [
      ["游戏 / 工具 / 模拟器官网", "7daystodie.com arknights.global arma3.com benghuai.com bindingofisaac.com bungie.net callofduty.com celestegame.com civilization.com counter-strike.net cyberpunk.net darksouls.jp dayz.com deadbydaylight.com deadcellsgame.com dota2.com eldenring.jp elitedangerous.com escapefromtarkov.com facepunch.com factorio.com fallguys.com forza.net gamesci.com.cn gran-turismo.com half-life.com hazelight.se heishenhua.com hollowknight.com hollowknightsilksong.com innersloth.com klei.com kojimaproductions.jp konami.com kookapp.cn l4d.com monsterhunter.com naraka.com nexusmods.com niergame.com nomanssky.com orithegame.com p5r.jp pathofexile.com playark.com playvalorant.com pokemon.cn pokemon.com pubg.com quanticdream.com radmin-vpn.com redbarrels.com residentevil.com rimworldgame.com robertsspaceindustries.com rocketleague.com ryu-ga-gotoku.com sekiro.jp stardewvalley.net steamcharts.com steamdb.info steampp.net streetfighter.com supercell.com supergiantgames.com teamfortress.com teamspeak.com terraria.org thatskygame.com thewitcher.com thinkwithportals.com titanfall.com totalwar.com undertale.com warframe.com yeshen.com zelda.com", "官网映射去重补录"]
    ]],
    // ========== 官网参考（2026-12-27 补录）==========
    // 来源：外部清单审阅（DEVELOP5 §八）—— 外部清单 v1.5 官网/品牌/后缀白名单并集 855 条，我方未覆盖 367 条中
    //   只收录 305 条官方来源里的 292 条「单个拉丁品牌官网」（含品牌官方子域）。
    //   不收录：4 条多租户页（concord-net.github.io / gokadzev.github.io / systeminformer.sourceforge.io /
    //   virustotal.github.io）、第三方软件站/论坛（423down.com / ali213.net / pcbeta.com / drvsky.com）、
    //   非品牌主机（chiark.greenend.org.uk / app.prntscr.com）、父域已覆盖子域（docs.anaconda.com / pvp.wanmei.com）、
    //   冲突项 processon.com（已移出内置黑名单并交云端灰名单，不由此表背书）；仅后缀来源的 62 条门户/CDN/论坛同样不收录。
    // 派生词护栏：新增白名单自动派生成仿冒词；affinity / autopsy / cursor / diagrams / eclipse / elastic / element /
    //   insomnia / mumble / orca / parsec / posit / rime / rocket / signal / sketch / swift / tabby / tenable
    //   已同时写入 BRAND_GENERIC_WORDS（只豁免品牌词身份，白名单照常生效）。
    ["官网参考（2026-12-27 补录）", [
      ["A–C 字母区", "3u.com acronis.com adoptium.net adspower.com affinity.studio aimp.ru almalinux.org anaconda.com anjian.com antiy.cn antiy.com anyburn.com anydesk.com.cn anydeskchina.cn anythingllm.com apifox.com autohotkey.com autopsy.com bcut.bilibili.cn benchmarks.ul.com bignox.com bitbrowser.cn bitsum.com box.com centbrowser.cn centbrowser.com cgsecurity.org chanjet.com charlesproxy.com cherry-ai.com chuangkit.com clamav.net clashfx.com clashx.tech cleverfiles.com clickhouse.com clonezilla.org cmake.org codecguide.com coze.cn cursor.com cyberduck.io", ""],
      ["D–G 字母区", "daemon-tools.cc dbeaver.io deepl.com diagrams.net dify.ai direct.fnjs.cloud docker.com docs.conda.io drawio.com duckdb.org dwservice.net easeus.com eclipse.org edrawsoft.cn elastic.co element.io emeditor.com etcher.balena.io eudic.net evernote.com fanyi.caiyunapp.com faststone.org fluxdown.zerx.dev foxit.cn foxit.com foxmail.com frdic.com freebsd.org freecad.org freecommander.com freefilesync.org futunn.com gamepp.com gaoding.com gdatasoftware.com geekbench.com getgreenshot.org getmusicbee.com getsession.org ghidra-sre.org ghisler.com git-scm.com gitkraken.com glarysoft.com gnu.org gomlab.com gonitro.com gparted.org gpsoft.com.au greenbone.net", ""],
      ["H–M 字母区", "hailuoai.video handbrake.fr hdtune.com heidisql.com hiksemitech.com idefender.trustsing.com ie.2345.cc imageglass.org imagemagick.org imazing.com immersivetranslate.com insomnia.rest interactivebrokers.com irfanview.com itiger.com jam-software.com jan.ai jdownloader.org jellyfin.org jiangmin.com joesandbox.com js.design julialang.org jupyter.org justgetflux.com kdenlive.org keka.io keras.io kkcad.com kmplayer.com kodi.tv kotlinlang.org kubernetes.io landray.com.cn linuxmint.com listary.com lmstudio.ai localsend.org macrium.com mastergo.com mattermost.com mega.io meiqia.com metaquotes.net metatrader4.com metatrader5.com mingw-w64.org minimax.io minitool.com mitmproxy.org moonlight-stream.org msys2.org mumble.info", ""],
      ["N–R 字母区", "navicat.com navicat.com.cn neo4j.com neovim.io nirsoft.net nmap.org nomachine.com npcap.com nsfocus.com.cn ocbase.com odoo.com onnx.ai opencode.ai opencv.org openeuler.org openjdk.org openshot.org openwebui.com orca.dev paddlepaddle.org.cn parsec.app partitionwizard.com passmark.com pcloud.com pdf-xchange.com pdf.abbyy.com pdf24.org pdfsam.org phpmyadmin.net picpick.app pixpin.cn plex.tv podman.io poe.com portswigger.net posit.co postman.com potplayer.tv poweriso.com proxmox.com pytorch.org qemu.org qt.io quick-fox.com quickfox.com.cn qwenwork.cn r-project.org r-studio.com radmin.com rainmeter.net rclone.org realvnc.com redhat.com remotepc.com remoteutilities.com rime.im rocket.chat rockylinux.org ruby-lang.org rustdesk.com", ""],
      ["S–Z 字母区", "safe.2345.cc salesforce.com sangfor.com.cn sap.com scapy.net scikit-learn.org scootersoftware.com screentogif.com securityonionsolutions.com seeyon.com shalou.net shotcut.org signal.org sketch.com smallpdf.com snort.org solidworks.com sourcetreeapp.com splashtop.com sqlite.org sqlitebrowser.org steamstatic.com streamlabs.com sumatrapdfreader.org support.broadcom.com suricata.io swift.org syncthing.net synology.com tabby.sh tableplus.com tbrowser.cn tcpdump.org tdx.com.cn telerik.com tenable.com tensorflow.org termius.com theunarchiver.com threatbook.io threema.ch tigervnc.org tightvnc.com tradingview.com trae.ai trae.cn tukaani.org ubackup.com ubisoftconnect.com ultraedit.com uubooster.com uvnc.com v2fly.org vandyke.com vegascreativesoftware.com viber.com vim.org virtualbox.org vmware.com volatilityfoundation.org vpnvpn.com wanmei.com waterfox.net wazuh.com weaver.com.cn wenxiaoyan.com wetransfer.com windirstat.net windsurf.com winitor.com winmerge.org wireshark.org wisecleaner.com x64dbg.com xinput.com xmind.app xmind.cn xnview.com xueqiu.com yinxiang.com youzan.com yuque.com z.ai zaproxy.org zeek.org zoho.com zybang.com", ""]
    ]]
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

  // src/data/correct-site-catalog.js
  var CORRECT_SITE_CATALOG = [
    // ========== 安全软件类 ==========
    ["安全软件类", [
      ["360", "360", [
        { url: "360.cn", label: "360官网" },
        { url: "360.com", label: "360官网备用路线" },
        { url: "weishi.360.cn", label: "360安全卫士官网" },
        { url: "sd.360.cn", label: "360杀毒官网" },
        { url: "360totalsecurity.com", label: "360 Total Security海外官网" }
      ], "手机助手 / 手机卫士 / 安全浏览器同属 360.cn"],
      // 旧（单域名，2026-11-12）：只有主站，官网页面上看不到官方论坛入口
      // ['火绒安全软件', 'huorong', 'huorong.cn', ''],
      // 新（2026-11-22）：主站 + 关联「火绒安全论坛」（第 5 个字段；论坛是同一产品的官方社区站）
      ["火绒安全软件", "huorong", "huorong.cn", "官方主站；官方论坛是同一产品的社区站，入口见下方「相关」小节", ["huorongbbs"]],
      // 新（2026-11-22）：迁自云端白名单 correct_sites 的「火绒安全论坛 / huorongbbs」
      //   云端原来同时写了 bbs.huorong.cn 与 www.huorong.cn；迁移后只留论坛自己的地址，
      //   回指主站交给上面的 rel（双向），否则同一页会出现 huorong.cn 与 www.huorong.cn 两条重复入口。
      // 备注（2026-11-22）：论坛不是「官网」，文案写成「官方论坛」；标签上限见 CORRECT_LABEL_MAX
      ["火绒安全论坛", "huorongbbs", [
        { url: "bbs.huorong.cn", label: "官方论坛" }
      ], "火绒官方社区；冒充论坛的仿冒域（如 huorongbbs.com）点按钮会落到这里"],
      ["腾讯电脑管家", "guanjia", [
        "guanjia.qq.com",
        "gj.qq.com"
      ], ""],
      ["瑞星杀毒", "rising", "rising.com.cn", "瑞星网"],
      ["金山毒霸", "duba", [
        "duba.net",
        "ijinshan.com"
      ], ""],
      ["卡巴斯基", "kaspersky", [
        { url: "kaspersky.com.cn", label: "中国官网" },
        { url: "kaspersky.com", label: "官网" }
      ], ""],
      ["Bitdefender 比特梵德", "bitdefender", [
        { url: "bitdefender.com", label: "官网" },
        { url: "bitdefender-cn.com", label: "中国官网" }
      ], "bitdefender-cn.com 为中国官网，提供企业级产品"],
      ["Avast", "avast", "avast.com", "与 AVG / 诺顿同属 Gen Digital"],
      ["AVG", "avg", "avg.com", "与 Avast / 诺顿同属 Gen Digital；中国大陆用户无法直接访问该网站"],
      ["诺顿 Norton", "norton", [
        { url: "norton.com", label: "官网" },
        { url: "cn.norton.com", label: "中国官网" }
      ], "与 Avast / AVG 同属 Gen Digital"],
      ["ESET", "eset", "eset.com", ""],
      ["赛门铁克 Symantec", "symantec", [
        { url: "https://www.broadcom.com/products/cybersecurity", label: "企业级产品官网" },
        { url: "https://sep.securitycloud.symantec.com/v2/landing", label: "备用站点" }
      ], "企业级产品现由 Broadcom 运营"],
      ["Avira 小红伞", "avira", [
        { url: "avira.com", label: "Avira官网" },
        { url: "iavira.com", label: "爱红伞中国代理商官网" }
      ], ""],
      ["Malwarebytes", "malwarebytes", "malwarebytes.com", "中国大陆用户无法直接下载Malwarebytes"],
      ["Dr.Web 大蜘蛛", "drweb", [
        { url: "drweb.com", label: "官网" },
        { url: "drweb.cn", label: "中国官网" }
      ], ""],
      ["McAfee 迈克菲", "mcafee", "mcafee.com", ""],
      ["F-Secure", "f-secure fsecure", [
        { url: "f-secure.com", label: "个人版官网" },
        { url: "withsecure.com", label: "企业版官网" }
      ], "中国大陆用户无法下载F-Secure"],
      ["趋势科技 Trend Micro", "trendmicro", "trendmicro.com", ""],
      ["Sophos", "sophos", "sophos.com", ""],
      ["G DATA 歌德塔", "gdata", "gdata-software.com", "白名单已于 2026-11-12 从 gdata.com 修正为 gdata-software.com"],
      ["Comodo 科摩多", "comodo", "comodo.com", "企业产品已更名 Xcitium"],
      ["微步在线", "threatbook", "threatbook.cn", "threatbook.com 会 301 跳转到 threatbook.cn"],
      ["VirusTotal", "virustotal VT", "virustotal.com", "VirusTotal 是 Google 旗下的聚合扫描服务平台，提供在线文件 / URL 扫描"],
      ["ANY.RUN", "any.run anyrun", "any.run", "ANY.RUN 云沙箱分析平台，提供在线文件 / URL 扫描"],
      ["AdGuard", "adguard", [
        { url: "adguard.com", label: "AdGuard官网" },
        { url: "adguard-dns.io", label: "AdGuard DNS官网" },
        { url: "adguard-mail.com", label: "AdGuard Mail官网" },
        { url: "adguard-vpn.com", label: "AdGuard VPN官网" },
        { url: "adguard-wallet.com", label: "AdGuard Wallet官网" }
      ], ""],
      ["Panda 熊猫安全", "pandasecurity panda-security", "pandasecurity.com", "白名单已于 2026-11-12 从 panda.com（待售停放页）修正为 pandasecurity.com"],
      ["ZoneAlarm", "zonealarm", "zonealarm.com", ""],
      ["Emsisoft", "emsisoft", "emsisoft.com", ""]
    ]],
    // ========== 浏览器类 ==========
    ["浏览器类", [
      ["360 安全浏览器", "360se se.360", "browser.360.cn", "se.360.cn 301 跳转到 browser.360.cn（同一页，不再单列）"],
      ["360 极速浏览器", "360chrome chromex", [
        { url: "chromex.360.cn", label: "360 极速 X 浏览器官网" },
        { url: "browser.360.cn/ee/", label: "360 极速浏览器旧版官网" }
      ], "现名「360 极速 X 浏览器」；旧版仍在 /ee/ 目录提供下载"],
      ["QQ 浏览器", "qqbrowser liulanqi", [
        { url: "browser.qq.com", label: "QQ 浏览器官网" },
        { url: "liulanqi.qq.com", label: "QQ 浏览器下载页（含手机版）" }
      ], "两个入口独立成页，均为官方"],
      // 旧（2026-11-22 前）：只有 ie.sogou / sogouie / sogoubrowser，带连字符的 sogou-browser.top 会误落到「搜狗搜索」
      // ['搜狗高速浏览器', 'ie.sogou sogouie sogoubrowser', 'sogou.browser.qq.com', 'ie.sogou.com 现 301 跳转到 sogou.browser.qq.com（腾讯收购后并入 QQ 浏览器域名）'],
      // 新（2026-11-22）：并入冗余条目「搜狗浏览器（新域）」的 sogou.browser，并补带连字符写法
      ["搜狗高速浏览器", "ie.sogou sogouie sogoubrowser sogou-browser sogou.browser", "sogou.browser.qq.com", "ie.sogou.com 现 301 跳转到 sogou.browser.qq.com（腾讯收购后并入 QQ 浏览器域名）"],
      // 旧（2026-11-22 前）：与「搜狗高速浏览器」同站点，品牌词 sogou.browser 已并入那条
      // ['搜狗浏览器（新域）', 'sogou.browser', 'sogou.browser.qq.com', '腾讯收购后的新入口'],
      ["猎豹浏览器", "liebao", "liebao.cn", "项目已停止更新，但官网仍在线"],
      ["傲游浏览器", "maxthon", [
        { url: "maxthon.com", label: "国际官网" },
        { url: "hk.maxthon.com/zh", label: "香港站（中文）" }
      ], "⚠️ 2026-11-21 实测：主域 maxthon.cn 的 A 记录已消失、www.maxthon.cn 返回 403「Non-compliance ICP Filing」，中国站实质下线，故主域名改指 maxthon.com"],
      ["UC 浏览器", "ucweb", [
        { url: "uc.cn", label: "中国官网" },
        { url: "ucweb.com", label: "国际官网" }
      ], "国际站 ucweb.com；UC 手机助手同属阿里"],
      ["Firefox 火狐", "firefox", "firefox.com", "⚠️ 2026-11-21 实测：firefox.com 本身就是产品官网（mozilla.org/firefox 反过来 302 到它）；firefox.com.cn 已变成 Markmonitor 停放页，不再是国内站"],
      ["Mozilla", "mozilla", "mozilla.org", ""],
      // 旧（2026-11-22 前）：只有 google，chrome-setup.xyz 这类纯「Chrome」仿冒站命中不了
      // ['Google / Chrome', 'google', [
      // 新（2026-11-22）：补 chrome；判定侧词表（BRAND_KEYWORDS）早就有 chrome，官网表补词不新增拦截面
      ["Google / Chrome", "google chrome", [
        { url: "google.com", label: "Google 官网" },
        { url: "google.com/chrome", label: "Chrome 浏览器下载页" },
        { url: "google.cn", label: "Google 中国站" }
      ], "google.com.hk 同属官方入口，不再单列"],
      ["Gmail", "gmail", "gmail.com", ""],
      ["Brave", "brave", "brave.com", ""],
      ["Opera", "opera", "opera.com", ""],
      ["Vivaldi", "vivaldi", [
        { url: "vivaldi.com", label: "浏览器官网" },
        { url: "vivaldi.net", label: "官方社区" }
      ], "vivaldi.net 是官方社区/论坛站"],
      ["Yandex", "yandex", [
        { url: "yandex.com", label: "国际官网" },
        { url: "yandex.ru", label: "俄罗斯站" }
      ], ""],
      ["Tor 浏览器", "torproject", "torproject.org", ""],
      ["Safari", "safari", [
        { url: "apple.com/safari/", label: "Safari 官网" }
      ], "白名单已于 2026-11-12 移除 safari.com（归属无法确认）；Safari 只有 apple.com 下的产品页，没有独立域名"],
      ["Apple 苹果", "apple", [
        { url: "apple.com", label: "国际官网" },
        { url: "apple.com.cn", label: "中国官网" }
      ], ""],
      // 新（2026-11-22）：迁自云端白名单 correct_sites（Chromium / chromium）
      ["Chromium", "chromium", "chromium.org", "Chromium 开源项目官网（Chrome / Edge 的上游项目）"]
    ]],
    // ========== IM 与社交类 ==========
    ["IM与社交类", [
      ["微信", "weixin wechat", [
        { url: "weixin.qq.com", label: "中国版官网" },
        { url: "wechat.com", label: "国际版官网" }
      ], "WeChat 国际版官网 wechat.com，与中国版分属不同站点"],
      ["企业微信", "wxwork work.weixin", "work.weixin.qq.com", ""],
      ["TIM", "office.qq", "office.qq.com", "⚠️ 白名单原备注写「企业邮箱」，实测 office.qq.com 是 TIM 官网；腾讯企业邮箱在 exmail.qq.com"],
      ["QQ", "qq", "im.qq.com", "主站 qq.com；邮箱 mail.qq.com"],
      ["腾讯", "tencent", "tencent.com", ""],
      ["钉钉", "dingtalk", "dingtalk.com", ""],
      // 旧（2026-11-22 前）：单站点，国际版只写在别人的条目里
      // ['飞书', 'feishu', 'feishu.cn', ''],
      // 新（2026-11-22）：国际版 Lark 单列一行，这里用 rel 双向带出，两边都能看到对方
      ["飞书", "feishu", "feishu.cn", "国际版为 Lark（larksuite.com），两家共用同一产品线但站点独立", ["larksuite"]],
      ["Lark（飞书国际版）", "larkoffice larksuite", "larksuite.com", "⚠️ 白名单收录 larkoffice.com，实测 307 跳 feishu.cn；国际版官网实为 larksuite.com"],
      ["陌陌", "immomo", "immomo.com", ""],
      ["Soul", "soulapp", "soulapp.cn", ""],
      ["网易邮箱", "netease", [
        { url: "netease.com", label: "网易官网" },
        { url: "mail.163.com", label: "163 免费邮" }
      ], "企业邮 qiye.163.com"],
      ["126 邮箱", "126", "126.com", ""],
      ["Yeah 邮箱", "yeah.net", "yeah.net", ""],
      ["微博", "weibo", [
        { url: "weibo.com", label: "主站" },
        { url: "weibo.cn", label: "手机版" }
      ], "weibo.cn 为独立的手机版站点"],
      ["知乎", "zhihu", "zhihu.com", ""],
      ["小红书", "xiaohongshu", "xiaohongshu.com", "⚠️ 2026-11-21 实测：短域 xhs.com 解析存在但无法建立连接，不再列出"],
      ["豆瓣", "douban", "douban.com", ""],
      ["豆瓣 FM", "douban.fm", "douban.fm", "⚠️ 实测不可达，业务可能已下线"],
      ["即刻", "ruguoapp", [
        { url: "okjike.com", label: "现官网" },
        { url: "ruguoapp.com", label: "旧域名" }
      ], "主域已迁至 okjike.com，旧域 ruguoapp.com 仍可访问"],
      ["时光网", "mtime", "mtime.com", "⚠️ 实测不可达，站点可能已停止运营"],
      ["天涯社区", "tianya", "tianya.cn", "⚠️ 实测不可达（社区长期停摆），收录仅为品牌对应关系"],
      ["虎扑", "hupu", "hupu.com", ""],
      ["QQ 邮箱", "mail.qq qqmail", "mail.qq.com", "迁自云端补录"],
      ["腾讯企业邮箱", "exmail", "exmail.qq.com", "迁自云端补录"]
      // 旧（2026-11-22 前）：与「网易」同站点，品牌词 163 已并入企业机构类的「网易」条目
      // ['网易 163 邮箱', '163', '163.com', '迁自云端补录；白名单「网易邮箱」只收了 netease/126/yeah'],
    ]],
    // ========== 输入法类 ==========
    ["输入法类", [
      ["搜狗输入法", "shurufa.sogou pinyin.sogou sogoushurufa sogou-pinyin", "shurufa.sogou.com", "pinyin.sogou.com 301 到 shurufa.sogou.com；裸词 sogou 会吃掉搜狗浏览器/搜索，故不用"],
      ["百度输入法", "baidushurufa baiduime", [
        { url: "shurufa.baidu.com", label: "输入法官网" },
        { url: "ime.baidu.com", label: "旧入口" }
      ], "两个域名各自独立成页、内容一致"],
      ["讯飞输入法", "xunfei", [
        { url: "srf.xunfei.cn", label: "输入法官网" },
        { url: "iflytek.com", label: "科大讯飞官网" }
      ], "讯飞开放平台 xfyun.cn；xunfei.cn 是官方商城"],
      ["手心输入法", "xinshuru", "xinshuru.com", "⚠️ 白名单原备注写「讯飞新输入法」，实测 xinshuru.com 是「手心输入法」，与讯飞无关"],
      ["QQ 输入法", "qq.pinyin", "qq.pinyin.cn", "原名 QQ 拼音输入法"],
      // 旧（2026-11-22 前）：只有 shurufa.baidu，下面另有一条「百度输入法（旧入口）/ ime.baidu」重复条目
      // ['百度输入法', 'shurufa.baidu', 'shurufa.baidu.com', ''],
      ["百度输入法", "shurufa.baidu ime.baidu", "shurufa.baidu.com", "ime.baidu.com 是旧入口（现在 302 到本域）"]
      // 旧（2026-11-22 前）：与「百度文心」同站点，品牌词 chat.baidu 已并入上面那行
      // ['百度文心（旧入口）', 'chat.baidu', 'wenxin.baidu.com', ''],
      // 旧（2026-11-22 前）：与「百度输入法」同站点，品牌词 ime.baidu 已并入上面那行
      // ['百度输入法（旧入口）', 'ime.baidu', 'shurufa.baidu.com', ''],
    ]],
    // ========== 办公与文档类 ==========
    ["办公与文档类", [
      // 旧（2026-11-28 修）：从白名单表照抄成三段。WHITELIST_CATALOG 的结构是
      //   [名称, 主机名, 备注]，本表的结构是 [产品名, 品牌词, 官网, 备注] ——
      //   于是「品牌词」位置写成了域名、「官网」位置留空，normalizeCorrectSites
      //   解析不出站点把整条丢掉（希沃白板 这条映射等于不存在），且每次页面加载
      //   都会打一条内容为空的告警「正确官网条目无法解析，已忽略: 」。
      // ['希沃白板', 'seewo.com', ''],
      // 2026-11-28：品牌词 seewo 在「用户反馈与个人站点类」已有 d.seewo.com（教学终端页）一条，
      //   两条同品牌会触发「品牌词重复，已忽略后出现的条目」并丢掉其中一条 —— 合并成一条，
      //   把教学终端页一并收进来，原处那条已注释。
      ["希沃白板（希沃）", "seewo", [
        { url: "easinote.seewo.com", label: "希沃白板官网" },
        { url: "www.seewo.com", label: "希沃官网" },
        { url: "d.seewo.com", label: "教学终端页" }
      ], "希沃白板（EasiNote）客户端下载页为 easinote.seewo.com，seewo.com 为希沃品牌站（2026-11-28 经希沃帮助中心核实）"],
      // 旧（单域名，2026-11-12）：中国站与国际站只在备注里各提一句
      // ['WPS Office', 'wps', 'wps.cn', '国际站 wps.com；Linux 版 wps-linux.com'],
      // 新（2026-11-21）：中国站 / 国际站各自独立成页（标题不同），全部列出
      ["WPS Office", "wps", [
        { url: "wps.cn", label: "中国官网" },
        { url: "wps.com", label: "国际官网" }
      ], "⚠️ 2026-11-21 实测 wps-linux.com 无响应，不再列出"],
      ["金山文档（WPS 云文档）", "kdocs", "kdocs.cn", ""],
      // 新（2026-11-22）：迁自云端白名单 correct_sites（金山词霸 / iciba）
      ["金山词霸", "iciba", [
        { url: "iciba.com", label: "产品官网" },
        { url: "kingsoft.com", label: "金山软件集团" }
      ], "kingsoft.com 是金山软件集团站（WPS / 毒霸 / 词霸同属），与 iciba.com 各自独立成页"],
      ["腾讯文档", "docs.qq qqdocs", "docs.qq.com", ""],
      // 新（2026-11-22）：迁自云端白名单 correct_sites（腾讯会议 / meeting.tencent）
      ["腾讯会议", "meeting.tencent tencentmeeting voovmeeting", [
        { url: "meeting.tencent.com", label: "中国官网" },
        { url: "voovmeeting.com", label: "国际版 VooV" }
      ], "meeting.qq.com 实测 301 到 meeting.tencent.com（同一站，不单列）"],
      ["OnlyOffice", "onlyoffice", "onlyoffice.com", ""],
      ["LibreOffice", "libreoffice", "libreoffice.org", ""],
      ["OpenOffice", "openoffice", "openoffice.org", ""],
      ["石墨文档", "shimo", "shimo.im", ""],
      ["永中 Office", "yozosoft", "yozosoft.com", "⚠️ 白名单原备注写「有赞文档」，实测 yozosoft.com 属永中软件（Yozo Office），与「有赞 youzan.com」无关"],
      // 旧（2026-11-22 前）：只有 microsoft，Microsoft Teams 的仿冒站落到说明页
      // ['Microsoft 微软', 'microsoft', 'microsoft.com', '中国站 microsoft.com.cn 301 到 microsoft.com/zh-cn（同一页，不单列）'],
      ["Microsoft 微软", "microsoft teams", "microsoft.com", "中国站 microsoft.com.cn 301 到 microsoft.com/zh-cn（同一页，不单列）"],
      // 新（2026-11-21）：office.com 与 microsoft365.com 是两个仍各自在用的入口，全部列出
      // 旧（2026-11-22 前）：只有套件名，Excel / PowerPoint 的破解站命中不了
      // ['Microsoft Office / 365', 'office365 microsoft365 m365 cloud.microsoft', [
      ["Microsoft Office / 365", "office365 microsoft365 m365 cloud.microsoft excel powerpoint", [
        { url: "microsoft365.com", label: "Microsoft 365 官网" },
        { url: "office.com", label: "Office 经典入口" }
      ], "⚠️ 2026-11-21 实测：office.com 会自动跳转到 https://m365.cloud.microsoft/zh-hans/（即 Microsoft 365 的中文新首页），两者是同一个订阅入口的两个门牌；microsoft365.com 同样 301 到 m365.cloud.microsoft；本机代理链路抓不到 office.com 的响应，浏览器直连可正常打开"],
      ["Outlook", "outlook hotmail", "outlook.com", "hotmail.com 301 到 outlook.live.com（同一服务，不单列）"],
      ["OneNote", "onenote", "onenote.com", "2026-11-21 实测 onenote.com 307 到 onenote.cloud.microsoft（同一官方入口）"],
      ["MSN", "msn", "msn.com", ""],
      ["Microsoft 账户登录", "microsoftonline", "microsoftonline.com", "登录入口 login.microsoftonline.com"],
      ["Azure", "azure", [
        { url: "azure.com", label: "国际官网" },
        { url: "azure.cn", label: "中国站（世纪互联运营）" }
      ], "管理门户 portal.azure.com；azure.cn 是独立运营的中国站，产品线与计费均不同"],
      // 旧（2026-11-12）：zoom.us 已 301 到 zoom.com，主域应改
      // ['Zoom', 'zoom', 'zoom.us', ''],
      ["Zoom", "zoom", "zoom.com", "⚠️ 2026-11-21 实测：zoom.us 301 到 www.zoom.com；zoom.com.cn 返回 503（服务受限），不单列"],
      ["Webex", "webex", "webex.com", ""],
      ["Slack", "slack", "slack.com", ""],
      ["Discord", "discord", "discord.com", ""],
      ["Telegram", "telegram", "telegram.org", ""],
      ["Skype", "skype", "skype.com", ""],
      ["Thunderbird", "thunderbird", "thunderbird.net", "Mozilla 旗下；mozilla.org/thunderbird 为同一官方入口"],
      ["Windows / Surface", "windows surface", "microsoft.com", "迁自云端补录；白名单「微软系」已含 microsoft.com"]
    ]],
    // ========== 影音娱乐类 ==========
    ["影音娱乐类", [
      // 旧（2026-11-22 前）：只有 v.qq / vqq / qqvideo，国际版 WeTV 的仿冒站命中不了
      // ['腾讯视频', 'v.qq vqq qqvideo', [
      ["腾讯视频", "v.qq vqq qqvideo wetv", [
        { url: "v.qq.com", label: "中国官网" },
        { url: "wetv.vip", label: "国际版 WeTV" }
      ], "腾讯视频与极速版共用 v.qq.com；QQ 音乐另见 y.qq.com"],
      ["爱奇艺", "iqiyi aiqiyi iq.com", [
        { url: "iqiyi.com", label: "中国官网" },
        { url: "iq.com", label: "国际版 iQIYI" }
      ], "iq.com 为独立国际站，内容库与会员体系分开"],
      ["优酷", "youku", "youku.com", "优酷与土豆同属阿里大文娱"],
      ["土豆网", "tudou", "tudou.com", "已并入优酷，域名仍解析到优酷短视频页"],
      ["哔哩哔哩", "bilibili", [
        { url: "bilibili.com", label: "中国官网" },
        { url: "bilibili.tv", label: "国际版" }
      ], "bilibili.tv 为独立海外站"],
      ["芒果TV", "mgtv", "mgtv.com", "湖南广电旗下；国际版 imgo.tv 301 到 mgtv.com（同一页，不单列）"],
      // 旧（2026-11-22 前）：国际版只在备注里提一句，点按钮看不到
      // ['抖音', 'douyin', 'douyin.com', '国际版 TikTok 已单列（tiktok.com）'],
      ["抖音", "douyin", "douyin.com", "国际版为 TikTok（tiktok.com），内容池与运营主体独立", ["tiktok"]],
      ["TikTok", "tiktok", "tiktok.com", "抖音国际版"],
      ["西瓜视频", "ixigua xigua", "ixigua.com", "字节跳动旗下；xigua.com 与 ixigua.com 同页"],
      ["剪映", "capcut jianying", [
        { url: "jianying.com", label: "中国官网" },
        { url: "capcut.com", label: "国际版 CapCut" }
      ], "capcut.cn 与 jianying.com 同为国内官网入口（页面标题一致）；国际版为 capcut.com"],
      ["字节跳动", "bytedance", "bytedance.com", ""],
      ["搜狐视频", "sohu", "sohu.com", "视频频道 tv.sohu.com"],
      ["虎牙直播", "huya", "huya.com", ""],
      ["斗鱼直播", "douyu", "douyu.com", ""],
      ["YY 直播", "yy.com", [
        { url: "yy.com", label: "中国官网" },
        { url: "joyy.com", label: "欢聚集团（海外站）" }
      ], "joyy.com 为母公司 JOYY 的海外站"],
      // 旧（2026-11-22 前）：只有 kuaishou，国际版 Kwai 的仿冒站（kwai-vip.top）命中不了
      // ['快手', 'kuaishou', [
      ["快手", "kuaishou kwai", [
        { url: "kuaishou.com", label: "中国官网" },
        { url: "kwai.com", label: "国际版 Kwai" }
      ], ""],
      ["网易云音乐", "music.163 163music", "music.163.com", "门户站 163.com；企业邮 qiye.163.com"],
      ["QQ 音乐", "y.qq qqmusic music.qq", "y.qq.com", "music.qq.com 301 到 y.qq.com"],
      ["酷狗音乐", "kugou", "kugou.com", ""],
      ["酷我音乐", "kuwo", "kuwo.cn", ""],
      ["咪咕", "migu", "migu.cn", "咪咕音乐 music.migu.cn；咪咕视频 / 咪咕阅读同属中国移动；migu.cn 301 到 www.migu.cn"],
      ["喜马拉雅", "ximalaya", "ximalaya.com", "短域 xima.tv 301 到主站"],
      ["汽水音乐", "qishui", "qishui.com", "抖音音乐版"],
      ["番茄小说", "fanqienovel", "fanqienovel.com", "字节跳动旗下"],
      ["AcFun", "acfun", "acfun.cn", ""],
      ["美图", "meitu", "meitu.com", "美图秀秀 xiuxiu.meitu.com；⚠️ 2026-11-21 实测 meituinc.com 无响应，不再列为母公司站"],
      ["起点中文网", "qidian", "qidian.com", "阅文集团旗下"],
      ["阅文集团", "yuewen", "yuewen.com", ""],
      ["掌阅", "zhangyue", "zhangyue.com", ""],
      ["多看阅读", "duokan", "duokan.com", "小米生态；站点维护停滞，仅作品牌对应"],
      ["咪咕阅读", "cmread", "cmread.com", "中国移动旗下"],
      ["SFACG 漫画", "sfacg", "sfacg.com", ""],
      ["VLC", "videolan", "videolan.org", ""],
      ["OBS Studio", "obsproject", "obsproject.org", ""],
      ["Audacity", "audacity", "audacityteam.org", ""],
      ["FFmpeg", "ffmpeg", "ffmpeg.org", ""],
      // 旧（2026-11-22 前）：备注写着「Photoshop / Acrobat / Premiere 同属」，品牌词却只有 adobe
      // ['Adobe', 'adobe', 'adobe.com', 'Photoshop / Acrobat / Premiere 同属'],
      ["Adobe", "adobe photoshop acrobat premiere aftereffects illustrator lightroom", "adobe.com", "Photoshop / Acrobat / Premiere / Illustrator / Lightroom 同属"],
      ["PotPlayer", "potplayer", "potplayer.daum.net", "Daum（Kakao）旗下"]
    ]],
    // ========== 云盘与存储类 ==========
    ["云盘与存储类", [
      ["百度网盘", "pan.baidu baidupan baiduwangpan", [
        { url: "pan.baidu.com", label: "个人版" },
        { url: "yun.baidu.com", label: "企业版" }
      ], "两个入口各自独立成页"],
      ["阿里云盘", "aliyundrive alipan", "alipan.com", "2024 年起更名「夸克网盘」，aliyundrive.com 301 到 alipan.com"],
      ["夸克网盘", "pan.quark", "pan.quark.cn", "夸克浏览器 / 夸克 App 官网 quark.cn"],
      ["夸克浏览器", "quark.cn quarkpan", "quark.cn", "阿里旗下；AI 旗舰应用夸克 App 同域"],
      ["腾讯微云", "weiyun", "weiyun.com", ""],
      ["115", "115.com", "115.com", "现名「115 生活」，原 115 网盘"],
      ["天翼云盘", "cloud.189", "cloud.189.cn", "中国电信，189.cn 为天翼品牌域"],
      ["迅雷云盘", "pan.xunlei", "pan.xunlei.com", "客户端在 xunlei.com"],
      ["蓝奏云", "lanzou ilanzou", [
        { url: "lanzou.com", label: "主站" },
        { url: "lanzoux.com", label: "备用域名" },
        { url: "lanzous.com", label: "备用域名（旧）" }
      ], "主站被屏蔽时官方轮换到 lanzoux / lanzous 等备用域（同主体、同后台）"],
      ["中国移动云盘", "caiyun", "yun.139.com", "原「和彩云」，caiyun.139.com 301 到 yun.139.com"],
      ["123 云盘", "123pan", [
        { url: "123pan.com", label: "主站" },
        { url: "123684.com", label: "备用域名" }
      ], "123684.com 与主站同标题、同业务，为官方保留的备用入口"],
      ["坚果云", "jianguoyun", "jianguoyun.com", ""],
      ["Dropbox", "dropbox", "dropbox.com", ""],
      ["Google Drive", "drive.google", "drive.google.com", ""],
      ["OneDrive", "onedrive", [
        { url: "onedrive.com", label: "产品官网" },
        { url: "onedrive.live.com", label: "个人版网页入口" }
      ], "onedrive.live.com 为 Web 端登录入口（本轮代理链路下握手失败，浏览器可正常打开）"],
      ["MEGA", "mega.nz", "mega.nz", "⚠️ 2026-11-21 实测中国大陆网络无法直连（无响应）"]
    ]],
    // ========== AI 大模型类 ==========
    ["AI大模型类", [
      // 旧（2026-11-22 前）：备注写着 chat.baidu.com 已在备注里，但另有一条「百度文心（旧入口）」重复条目
      // ['百度文心', 'wenxin yiyan', 'wenxin.baidu.com', '原「文心一言」现名「文心助手」；yiyan.baidu.com / chat.baidu.com 均 302 到本站（同一页，不单列）'],
      ["百度文心", "wenxin yiyan chat.baidu", "wenxin.baidu.com", "原「文心一言」现名「文心助手」；yiyan.baidu.com / chat.baidu.com 均 302 到本站（同一页，不单列）"],
      ["千问（通义）", "qianwen tongyi", [
        { url: "qianwen.com", label: "官网" },
        { url: "qianwen.aliyun.com", label: "阿里云产品入口" }
      ], "原名通义千问；tongyi.aliyun.com 301 到 qianwen.aliyun.com；两站内容不同（官网为千问 App / 网页版，阿里云入口为云上产品页）"],
      ["千问AI 企业平台", "qianwenai", "qianwenai.com", "原「阿里云百炼 / DashScope」，控制台 dashscope.console.aliyun.com"],
      ["豆包", "doubao", "doubao.com", ""],
      ["火山引擎", "volcengine", "volcengine.com", "豆包大模型的企业侧平台"],
      ["讯飞星火", "xinghuo", [
        { url: "xinghuo.xfyun.cn", label: "产品官网" },
        { url: "xfyun.cn", label: "讯飞开放平台" },
        { url: "iflytek.com", label: "科大讯飞公司官网" }
      ], "输入法见 srf.xunfei.cn"],
      // 新（2026-11-22）：迁自云端白名单 correct_sites（讯飞开放平台 / xfyun）
      //   注意与「讯飞星火」分开：星火是产品（xinghuo），开放平台是开发者站（xfyun），品牌词不冲突。
      ["讯飞开放平台", "xfyun", [
        { url: "xfyun.cn", label: "开放平台" },
        { url: "iflytek.com", label: "科大讯飞公司官网" }
      ], "srf.xunfei.cn 是讯飞输入法站，与开放平台不同"],
      ["360 纳米AI", "nami 360nami", "chat.360.com", "ai.360.com / ai.360.cn 与本站同页"],
      ["Kimi", "kimi moonshot", [
        { url: "kimi.com", label: "产品官网" },
        { url: "moonshot.cn", label: "月之暗面公司官网" }
      ], "旧域 kimi.moonshot.cn 301 到 kimi.com；开放平台 platform.moonshot.cn"],
      ["DeepSeek", "deepseek", [
        { url: "deepseek.com", label: "公司官网" },
        { url: "chat.deepseek.com", label: "DeepSeek 网页版" }
      ], ""],
      // 新（2026-11-24）：DeepSeek Harness —— 官方产品页，挂在主站路径下（无独立域名），
      //   因此只能写成**链接级**站点；与 DeepSeek 主条目用第 5 个字段「双向关联」：
      //   从 DeepSeek 条目能看到 Harness 入口，从 Harness 条目也能拿到主站 / 网页版。
      //   品牌词取 `deepseek-harness`（整段、含连字符）而**不单收 `harness`**：
      //   harness 是英文常用词（CI 工具站 harness.io 之类），单收会把无关站点也判成这个品牌。
      //   命中范围：cnds-deepseek-harness / 382web.cnds-deepseek-harness.com.cn 这类主机名。
      ["DeepSeek Harness", "deepseek-harness", [
        { url: "https://www.deepseek.com/harness/", label: "Harness 产品页" }
      ], "DeepSeek 官方子页面（无独立域名）；链接级条目，路径改版需复核", ["deepseek"]],
      // 旧（2026-11-22 前）：只有 chatglm / zhipu，开放平台 bigmodel.cn 的仿冒站命中不了（判定词表已有 bigmodel）
      // ['智谱清言', 'chatglm zhipu', [
      ["智谱清言", "chatglm zhipu bigmodel", [
        { url: "chatglm.cn", label: "产品官网" },
        { url: "zhipuai.cn", label: "智谱（Z.ai）公司官网" },
        { url: "bigmodel.cn", label: "开放平台" }
      ], ""],
      ["MiniMax", "minimax", "minimax.cn", "海螺 AI 为同公司产品（已单列）；minimaxi.com 301 到 minimax.cn（同一页，不单列）"],
      ["海螺 AI", "hailuo", "hailuoai.com", "MiniMax 旗下"],
      ["腾讯元宝", "yuanbao", "yuanbao.tencent.com", ""],
      ["百川智能", "baichuan", "baichuan-ai.com", ""],
      // 旧（2026-11-22 前）：只有 tiangong，国际版 suno 的仿冒写法 skywork-* 命中不了
      // ['天工 Skywork', 'tiangong', [
      ["天工 Skywork", "tiangong skywork", [
        { url: "tiangong.cn", label: "国内官网" },
        { url: "skywork.ai", label: "国际版 Skywork" }
      ], "昆仑万维旗下；tiangong.ai 同为官方入口"],
      ["阶跃星辰", "stepfun", "stepfun.com", ""],
      ["零一万物", "lingyiwanwu", "lingyiwanwu.com", ""],
      ["可灵 AI", "kling", "klingai.com", "快手旗下；国内站 kling.kuaishou.com 301 到 app.klingai.com/cn/（同一站，不单列）"],
      ["即梦 AI", "jimeng", "jimeng.jianying.com", "字节跳动旗下"],
      ["OpenAI / ChatGPT", "openai chatgpt", [
        { url: "openai.com", label: "OpenAI 公司官网" },
        { url: "chatgpt.com", label: "ChatGPT 网页版" }
      ], "公司与产品已分家为两个独立站点"],
      ["Anthropic / Claude", "anthropic claude", [
        { url: "anthropic.com", label: "Anthropic 公司官网" },
        { url: "claude.ai", label: "Claude 网页版" }
      ], ""],
      ["Google Gemini", "gemini", "gemini.google.com", ""],
      // 旧（2026-11-12）：copilot.microsoft.com 已 301 到 copilot.com
      // ['Microsoft Copilot', 'copilot', 'copilot.microsoft.com', ''],
      ["Microsoft Copilot", "copilot", "copilot.com", "⚠️ 2026-11-21 实测 copilot.microsoft.com 301 到 copilot.com，主域已迁移"],
      ["xAI Grok", "grok x.ai", [
        { url: "x.ai", label: "xAI 公司官网" },
        { url: "grok.com", label: "Grok 网页版" }
      ], "⚠️ 2026-11-21 实测中国大陆网络无法直连（均无响应）"],
      ["Perplexity", "perplexity", "perplexity.ai", ""],
      ["Mistral AI", "mistral", "mistral.ai", ""],
      ["Hugging Face", "huggingface", "huggingface.co", ""],
      ["ModelScope 魔搭", "modelscope", "modelscope.cn", "阿里开源模型社区"],
      ["Ollama", "ollama", "ollama.com", ""],
      ["Midjourney", "midjourney", "midjourney.com", ""],
      ["Stability AI", "stability", "stability.ai", ""],
      ["Runway", "runway", "runwayml.com", ""],
      ["Suno", "suno.com", "suno.com", ""]
    ]],
    // ========== 下载与压缩类 ==========
    ["下载与压缩类", [
      ["迅雷", "xunlei", [
        { url: "xunlei.com", label: "首页" },
        { url: "dl.xunlei.com", label: "下载页" },
        { url: "pan.xunlei.com", label: "迅雷云盘" }
      ], ""],
      ["IDM", "idm internetdownloadmanager", "internetdownloadmanager.com", ""],
      ["BitComet", "bitcomet", [
        { url: "bitcomet.com", label: "BitComet官网" },
        { url: "https://bc.36102025.xyz", label: "BitComet资源导航页" },
        { url: "https://www.cometbbs.com", label: "BitComet论坛" }
      ], ""],
      // 旧（单域名，2026-11-12）：只留一个主站，说明页无法体现「中国站 / 欧洲站」的区别
      // ['WinRAR', 'winrar rarlab', 'rarlab.com', 'win-rar.com 为同一官网的欧洲站；中国站 winrar.com.cn'],
      // 新（2026-11-18）：三个站点全部列出，中国站带自定义文案（示例要求的三行样式）
      ["WinRAR", "winrar rarlab", [
        "https://www.win-rar.com",
        "https://www.rarlab.com",
        { url: "https://www.winrar.com.cn", label: "中国官网" }
      ], "win-rar.com 为欧洲站、rarlab.com 为原厂主站（同一官网两个入口）；winrar.com.cn 为中国站"],
      ["7-Zip", "7-zip 7zip", "7-zip.org", ""],
      ["Bandizip", "bandizip bandisoft", "bandisoft.com", "bandizip.com 是同一官网的别名（301 到 bandisoft.com/bandizip/），不单列"],
      ["2345 好压", "haozip", "haozip.2345.cc", ""],
      ["360 压缩", "360yasuo", "yasuo.360.cn", ""],
      ["WinZip", "winzip", "winzip.com", ""],
      // 新（2026-11-21）：主站之外还有一个官方 GitHub Pages 站
      ["PeaZip", "peazip", [
        { url: "peazip.github.io", label: "官网（GitHub Pages）" }
      ], "2026-12-27 冲突复核：peazip.com 复核为涉嫌加密诈骗（对方黑名单 + 我方复核一致），已移出白名单与本官网映射；仅保留官方下载页 peazip.github.io"],
      // 新（2026-11-21）：软件站与开发商站分成两条，用户两条都能核对身份
      ["UltraISO", "ultraiso", [
        { url: "ultraiso.com", label: "软件官网" },
        { url: "ezbsystems.com", label: "开发商 EZB Systems" }
      ], ""],
      ["Free Download Manager", "freedownloadmanager", "freedownloadmanager.org", ""],
      // 旧（单域名，2026-11-12）：只列官方原版，命中增强版仿冒站时看不到 qBEE 的真入口
      // ['qBittorrent', 'qbittorrent', 'qbittorrent.org', ''],
      // 新（2026-11-22）：官方原版 + 关联「增强版」条目（第 5 个字段，双向生效）
      //   背景：qBittorrent 是仿冒站重灾区，且仿冒站把「原版 / 增强版」两个名字混着用
      //   （qbittorrent.org.cn、qbittorrent-enhanced.cc …）。原版用户想装增强版、增强版
      //   用户想回原版都很常见，两个入口一次给全，比让用户自己再搜一遍安全得多。
      ["qBittorrent", "qbittorrent", ["qbittorrent.org"], "官方原版；增强版（qBEE）是社区分支，入口见下方「相关」小节", ["qbittorrent-enhanced"]],
      // 旧（单域名，2026-11-12）：该项目**没有主机名意义上的官网**，旧值 qbittorrent-enhanced.org
      //   并非官方持有（社区镜像常用名），会把用户送到第三方站。
      // ['qBittorrent Enhanced Edition', 'qbittorrent-enhanced', 'qbittorrent-enhanced.org', ''],
      // 新（2026-11-22）：与 qBittorrent 的关联写在上面那行（双向生效），本行站点与顺序不变
      // 新（2026-11-18）：链接级官网 —— 官方唯一的发布渠道是 GitHub Releases
      ["qBittorrent Enhanced Edition", "qbittorrent-enhanced", [
        { url: "https://github.com/c0re100/qBittorrent-Enhanced-Edition/releases", label: "GitHub 发布页" },
        { url: "https://git.hiwiki.org/zh-CN/repo/c0re100/qbittorrent-enhanced-edition", label: "HiWiki 镜像" }
      ], "社区维护分支，无独立官网； GitHub 发布页即 Releases 列表"],
      ["uTorrent", "utorrent", "utorrent.com", ""],
      ["BitTorrent", "bittorrent", "bittorrent.com", ""],
      ["Transmission", "transmission", "transmissionbt.com", ""],
      // 旧（2026-11-22 前）：品牌词只有 aria2，下面另有一条 aria2.github 重复条目
      // ['Aria2', 'aria2', 'aria2.github.io', ''],
      // 新（2026-11-22）：两条合并为一条，aria2.github 作为品牌词并入（并非两个产品）
      ["Aria2", "aria2 aria2.github", "aria2.github.io", "项目主页挂在 GitHub Pages；aria2.github.io 与 aria2.github 是同一站"],
      ["Motrix", "motrix", "motrix.app", ""],
      ["XDown", "xdown", "xdown.org", ""],
      // 2026-12-09：FluxDown（开源下载器）—— 官网 + GitHub Releases 双入口。
      ["FluxDown", "fluxdown", [
        { url: "https://fluxdown.com", label: "FluxDown 官网" },
        { url: "https://github.com/zerx-lab/FluxDown/releases", label: "GitHub 发布页" }
      ], ""],
      ["PuTTY", "putty", [
        { url: "putty.org", label: "常用入口" },
        { url: "https://www.chiark.greenend.org.uk/~sgtatham/putty/latest.html", label: "开发者官方发布页" }
      ], "PuTTY 由 Simon Tatham 维护，官方发布页挂在他本人的 chiark 站点上；putty.org 只是长期存在的社区入口，不是开发者主站"],
      ["WinSCP", "winscp", "winscp.net", ""],
      ["FileZilla", "filezilla", "filezilla-project.org", ""]
      // 旧（2026-11-22 前）：与上面那条完全重复（同产品、同站点、品牌词互为子串）
      // ['Aria2', 'aria2.github', 'aria2.github.io', ''],
    ]],
    // ========== 系统工具类 ==========
    ["系统工具类", [
      ["Uninstall Tool", "uninstalltool", [
        { url: "https://crystalidea.com/uninstall-tool", label: "Uninstall Tool 官网" }
      ], "Uninstall Tool 是 Geek Uninstaller 的增强版，开发者 CrystalIDEA 也出品其他软件"],
      ["Geek Uninstaller", "geekuninstaller", [
        { url: "https://geekuninstaller.com/download", label: "Geek Uninstaller 官网下载页" }
      ], ""],
      ["Revo Uninstaller", "revo", [
        { url: "https://www.revouninstaller.com/", label: "Revo Uninstaller 官网" },
        { url: "https://www.revouninstaller.com/products/revo-uninstaller-pro/", label: "Revo Uninstaller Pro 下载页" },
        { url: "https://www.revouninstaller.com/products/revo-uninstaller-free/", label: "Revo Uninstaller Free 下载页" },
        { url: "https://www.revouninstaller.com/products/revo-registry-cleaner-pro/", label: "Revo Registry Cleaner Pro 下载页" },
        { url: "https://www.revouninstaller.com/products/revo-registry-cleaner-free/", label: "Revo Registry Cleaner Free 下载页" }
      ], "Revo Uninstaller 官网有多个产品下载页，均为官方入口"],
      ["IObit Uninstaller", "iobit", [
        { url: "https://www.iobit.com/en/advanceduninstallerpro.php", label: "IObit Uninstaller 官网" }
      ], "IObit 旗下产品，官网有多个版本；软件本身行为流氓，介意者慎用"],
      ["Total Uninstall", "totaluninstall", [
        { url: "https://www.martau.com/uninstaller-download.php", label: "Total Uninstall 官网" }
      ], "Total Uninstall 官网"],
      ["Hibit Uninstaller", "hibit", [
        { url: "https://hibitsoft.ir/Uninstaller.html", label: "Hibit Uninstaller 官网" }
      ], "Hibit Uninstaller 官网;伊朗站点，访问可能超时"],
      ["Bulk Crap Uninstaller", "bulkcrapuninstaller bcu", [
        { url: "https://www.bcuninstaller.com/", label: "Bulk Crap Uninstaller 官网" },
        { url: "https://github.com/BCUninstaller/Bulk-Crap-Uninstaller/releases", label: "BC Uninstaller 的 GitHub 发布页" }
      ], "Bulk Crap Uninstaller 官网"],
      ["ToDesk", "todesk", [
        { url: "todesk.com", label: "中国官网" },
        { url: "todeskai.com", label: "国际站" }
      ], ""],
      ["向日葵远程控制", "sunlogin oray", [
        { url: "sunlogin.oray.com", label: "产品官网" },
        { url: "oray.com", label: "贝锐（Oray）母公司站" }
      ], ""],
      ["TeamViewer", "teamviewer", "teamviewer.com", "⚠️ 2026-11-21 实测：teamviewer.cn 有 DNS 记录但抓不到任何响应，未列为中国站"],
      ["AnyDesk", "anydesk", "anydesk.com", "⚠️ 2026-11-21 实测：anydesk.cn 只有别名记录、没有 A 记录，不列为中国站"],
      ["驱动精灵", "drivergenius", "drivergenius.com", ""],
      ["驱动人生", "160.com", "160.com", "官网 160.com；避开捆绑下载器页面"],
      ["鲁大师", "ludashi", "ludashi.com", ""],
      // 2026-12-14：用户上报「图吧工具箱」一整族仿冒站（t8tool.cn / tbtools.net / tubapro.com /
      //   tubaapp.net / tubaw.cn / tubatool.org …），官方只有 tbtool.cn 一个域名。
      //   品牌词三形态：官网主干 tbtool、全拼 tubagongju、词根 tuba（必须带限定词才算命中，
      //   见 data/brands.js 的 BRAND_ROOT_QUALIFIERS —— tubatu.com 是土巴兔，不能被指到这儿）。
      ["图吧工具箱", "tbtool tubagongju tbgjx tuba", [
        { url: "tbtool.cn", label: "图吧工具箱官网" }
      ], "国产硬件检测工具合集；官网 tbtool.cn（用户 2026-12-14 确认：除它之外的 t8tool / tbtools / tuba* 全是仿冒）"],
      ["CPU-Z", "cpuid cpuz", "cpuid.com", "CPU-Z / HWMonitor 同属 CPUID；cpu-z.com 同页"],
      ["HWMonitor", "hwmonitor", "cpuid.com", "CPUID 出品"],
      ["HWiNFO", "hwinfo", "hwinfo.com", ""],
      ["AIDA64", "aida64", "aida64.com", ""],
      ["CrystalDiskMark / DiskInfo", "crystaldiskmark crystaldiskinfo", "crystalmark.info", "现主域 crystalmark.info，crystaldiskmark.info 为旧域"],
      ["Prime95", "prime95 mersenne", "mersenne.org", "GIMPS 项目官网"],
      ["FurMark", "furmark geek3d", "geek3d.com", "白名单已于 2026-11-12 从 furmark.com（皮草行业站）修正为 geek3d.com；FurMark 由 Geeks3D 出品"],
      ["MemTest86", "memtest86", "memtest86.com", ""],
      ["TechPowerUp / GPU-Z", "techpowerup gpuz", "techpowerup.com", ""],
      ["MSI Afterburner", "afterburner", "msi.com", "微星官方工具页 msi.com/Landing/afterburner"],
      ["DiskGenius", "diskgenius", [
        { url: "diskgenius.cn", label: "中国站" },
        { url: "diskgenius.com", label: "国际站（英文）" }
      ], "两站语言与安装包不同，均为官方"],
      ["傲梅分区助手", "disktool aomei", [
        { url: "disktool.cn", label: "中国站" },
        { url: "aomeitech.com", label: "国际站 AOMEI" }
      ], "⚠️ 2026-11-21 实测：aomei.cn 已 301 到 chinaaomei.com（天津奥美自动化，与傲梅无关），不要拿它当官网"],
      ["Rufus", "rufus", [
        { url: "rufus.ie", label: "官网" },
        { url: "https://github.com/pbatard/rufus/releases", label: "GitHub 发布页" }
      ], "开发者 pbatard 的 GitHub Releases 即官方下载源"],
      ["Ventoy", "ventoy", [
        { url: "ventoy.net", label: "官网" },
        { url: "https://github.com/ventoy/Ventoy/releases", label: "GitHub 发布页" }
      ], ""],
      ["Everything", "voidtools", "voidtools.com", ""],
      ["CCleaner", "ccleaner", "ccleaner.com", "开发方 Piriform（piriform.com）现属 Gen Digital，piriform.com 只作旧域跳转"],
      ["微PE 工具箱", "wepe", "wepe.com.cn", ""],
      ["联想", "lenovo", [
        { url: "lenovo.com", label: "国际官网" },
        { url: "lenovo.com.cn", label: "中国官网" }
      ], ""],
      ["戴尔", "dell", "dell.com", "中国站 dell.com.cn 301 到 dell.com/zh-cn（同一页，不单列）"],
      ["惠普", "hp", [
        { url: "hp.com", label: "国际官网" },
        { url: "hp.com.cn", label: "中国官网" }
      ], "品牌词两个字母，右侧必须是非字母（hp-driver 命中、shop 不命中）"],
      ["华硕", "asus", [
        { url: "asus.com", label: "国际官网" },
        { url: "asus.com.cn", label: "中国官网" },
        { url: "rog.asus.com", label: "ROG 玩家国度" }
      ], "ROG 是华硕电竞子品牌，独立成站"],
      ["微星", "msi", [
        { url: "msi.com", label: "国际官网" },
        { url: "msi.cn", label: "中国官网" }
      ], "msi.cn 页面标题为「微星科技」，与全球站内容不同"],
      ["技嘉", "gigabyte", [
        { url: "gigabyte.com", label: "国际官网" },
        { url: "gigabyte.cn", label: "中国官网" }
      ], "gigabyte.cn 页面标题为「GIGABYTE 技嘉科技」，独立成站"],
      ["宏碁", "acer", [
        { url: "acer.com", label: "国际官网" },
        { url: "acer.com.cn", label: "中国官网" }
      ], ""],
      // 旧（2026-11-22 前）：只有 xiaomi，下面另有一条「小米商城 / mi.com」重复条目
      // ['小米', 'xiaomi', [
      // 新（2026-11-22）：并入 mi.com 品牌词（带点写法，接 mi.com / mi.com.cn / mi.com-xxx 这类仿冒），商城站点本来就在本站点列表里
      ["小米", "xiaomi mi.com", [
        { url: "xiaomi.com", label: "官网" },
        { url: "mi.com", label: "小米商城" }
      ], ""],
      ["三星", "samsung", [
        { url: "samsung.com", label: "国际官网" },
        { url: "samsung.com.cn", label: "中国官网" }
      ], ""],
      ["西部数据", "westerndigital", "westerndigital.com", ""],
      ["希捷", "seagate", "seagate.com", ""],
      ["东芝", "toshiba", "toshiba.com", ""],
      ["金士顿", "kingston", "kingston.com", ""],
      ["罗技", "logitech", [
        { url: "logitech.com", label: "官网" },
        { url: "logitechg.com", label: "罗技 G 游戏外设" }
      ], "中国站 logitech.com.cn 302 到 logitech.com/zh-cn（同一页，不单列）"],
      ["雷蛇", "razer", [
        { url: "razer.com", label: "国际官网" },
        { url: "razer.com.cn", label: "中国官网" }
      ], ""],
      ["海盗船", "corsair", "corsair.com", ""],
      ["酷冷至尊", "coolermaster", "coolermaster.com", ""],
      ["猫头鹰 Noctua", "noctua", "noctua.at", ""],
      ["NZXT", "nzxt", "nzxt.com", ""],
      ["海韵 Seasonic", "seasonic", "seasonic.com", ""],
      ["安钛克 Antec", "antec", "antec.com", ""],
      ["追风者 Phanteks", "phanteks", "phanteks.com", ""],
      ["联力 Lian Li", "lian-li", "lian-li.com", ""],
      ["芝奇 G.SKILL", "gskill", "gskill.com", ""],
      ["十铨 TeamGroup", "teamgroup", "teamgroupinc.com", ""],
      ["威刚 ADATA", "adata", "adata.com", ""],
      ["英睿达 Crucial", "crucial", "crucial.com", ""],
      ["美光 Micron", "micron", "micron.com", ""],
      ["华擎 ASRock", "asrock", "asrock.com", ""]
    ]],
    // ========== 电商与支付类 ==========
    ["电商与支付类", [
      ["淘宝", "taobao", "taobao.com", ""],
      ["天猫", "tmall", [
        { url: "tmall.com", label: "中国站" },
        { url: "tmall.hk", label: "天猫国际" }
      ], "天猫国际 tmall.hk 为独立站点（海外直供）"],
      ["阿里巴巴", "alibaba", "alibaba.com", "国内批发站 1688.com 已单列；alibabacloud.com 见「阿里云国际站」"],
      ["阿里云国际站", "alibabacloud", "alibabacloud.com", ""],
      ["阿里妈妈", "alimama", "alimama.com", ""],
      ["1688", "1688", "1688.com", ""],
      ["飞猪", "fliggy alitrip", "fliggy.com", ""],
      ["菜鸟网络", "cainiao", "cainiao.com", ""],
      ["蚂蚁集团", "antgroup antfin", "antgroup.com", ""],
      ["京东", "jd jd.com jingdong", [
        { url: "jd.com", label: "主站" },
        { url: "global.jd.com", label: "京东全球售" },
        { url: "jd.hk", label: "京东香港站" }
      ], ""],
      // 旧（2026-11-22 前）：只有 pinduoduo / pdd，跨境站 Temu 的仿冒站命中不了
      // ['拼多多', 'pinduoduo pdd', [
      ["拼多多", "pinduoduo pdd temu", [
        { url: "pinduoduo.com", label: "中国站" },
        { url: "www.temu.com", label: "国际版 Temu" }
      ], "Temu 为拼多多控股的跨境平台，站点完全独立；裸域 temu.com 会 302 到 http，写 www 才走 HTTPS"],
      ["寻梦信息", "xunmeng", "xunmeng.com", ""],
      ["美团", "meituan", "meituan.com", ""],
      ["大众点评", "dianping", "dianping.com", ""],
      ["口碑", "koubei", "koubei.com", ""],
      ["饿了么", "ele.me", "ele.me", ""],
      ["苏宁易购", "suning", "suning.com", ""],
      ["国美", "gome", "gome.com.cn", ""],
      ["闲鱼", "goofish", "goofish.com", ""],
      ["什么值得买", "smzdm", "smzdm.com", ""],
      ["返利网", "fanli", "fanli.com", ""],
      ["考拉海购", "kaola", "kaola.com", ""],
      ["当当网", "dangdang", "dangdang.com", ""],
      // 旧（单域名，2026-11-12）：只写了 amazon.cn，国际站无处可去
      // ['亚马逊', 'amazon', 'amazon.cn', ''],
      ["亚马逊", "amazon", [
        { url: "amazon.cn", label: "中国站" },
        { url: "amazon.com", label: "国际站" }
      ], "⚠️ 2026-11-21 实测：amazon.cn 现在只剩「海外购」业务（首页标题为「海外购改版通知」）；短域 z.cn 301 到 amazon.cn（同一站，不单列）"],
      ["聚美优品", "jumei", "jumei.com", ""],
      ["凡客诚品", "vancl", "vancl.com", ""],
      ["唯品会", "vipshop", "vip.com", ""],
      ["莎莎", "sasa.com", "sasa.com", ""],
      ["丝芙兰", "sephora", [
        { url: "sephora.cn", label: "中国官网" },
        { url: "sephora.com", label: "国际官网" }
      ], ""],
      ["优衣库", "uniqlo", [
        { url: "uniqlo.com", label: "国际官网" },
        { url: "uniqlo.cn", label: "中国官网" }
      ], "uniqlo.cn 标题为「优衣库网络旗舰店」，独立运营"],
      ["H&M", "hm.com", "hm.com", ""],
      ["ZARA", "zara", [
        { url: "zara.com", label: "国际官网" },
        { url: "zara.cn", label: "中国官网" }
      ], "zara.cn 标题为「飒拉（ZARA Online）」，为中国站"],
      ["耐克", "nike", [
        { url: "nike.com", label: "国际官网" },
        { url: "nike.com.cn", label: "中国官网" }
      ], ""],
      ["阿迪达斯", "adidas", [
        { url: "adidas.com.cn", label: "中国官网" },
        { url: "adidas.com", label: "国际官网" }
      ], ""],
      ["李宁", "li-ning", "li-ning.com", ""],
      ["安踏", "anta", "anta.com", ""],
      ["361 度", "361.com", "361.com", ""],
      ["特步", "xtep", "xtep.com", ""],
      ["鸿星尔克", "erke", "erke.com", ""],
      ["1 号会员店", "yhd yhd.jd.com", "yhd.jd.com", ""],
      // 旧（2026-11-22 前）：与「小米」条目同站点同产品，品牌词 mi.com 已并入上面那行
      // ['小米商城', 'mi.com', 'mi.com', ''],
      // 旧（2026-11-22 前）：国际版单独一行，从支付宝这边看不到
      // ['支付宝', 'alipay', 'alipay.com', '⚠️ 2026-11-21 实测 alipay.cn 返回 404，不是官网；国际版 alipayplus.com 已单列'],
      // 旧（2026-11-22 前）：只有 alipay，下面另有一条「支付宝（拼音域名）/ zhifubao」重复条目
      // ['支付宝', 'alipay', 'alipay.com', '⚠️ 2026-11-21 实测 alipay.cn 返回 404，不是官网；国际版为 Alipay+（alipayplus.com）', ['alipayplus']],
      ["支付宝", "alipay zhifubao", "alipay.com", "⚠️ 2026-11-21 实测 alipay.cn 返回 404，不是官网；国际版为 Alipay+（alipayplus.com）；zhifubao.com 是拼音写法", ["alipayplus"]],
      ["支付宝国际", "alipayplus", "alipayplus.com", ""],
      // 旧（2026-11-22 前）：银联国际单独一行，从中国银联这边看不到
      // ['中国银联', 'unionpay', 'unionpay.com', '银联国际 unionpayintl.com、银联在线 up.com.cn、云闪付客服 95516.com 均已单列'],
      ["中国银联", "unionpay", "unionpay.com", "银联在线 up.com.cn、云闪付客服 95516.com 已单列；境外业务为银联国际（unionpayintl.com）", ["unionpayintl"]],
      ["银联国际", "unionpayintl", "unionpayintl.com", ""],
      ["银联在线", "up.com.cn", "up.com.cn", ""],
      ["银联电子支付", "chinapay", "chinapay.com", ""],
      ["银联客服", "95516", "95516.com", ""],
      // 旧（2026-11-22 前）：只有 pay.weixin，下面另有一条「微信支付（商户）/ wechatpay wxpay」重复条目
      // ['微信支付', 'pay.weixin', 'pay.weixin.qq.com', ''],
      ["微信支付", "pay.weixin wechatpay wxpay", "pay.weixin.qq.com", "wechatpay / wxpay 是商户侧的英文与缩写写法，站点与个人版同一个"]
      // 旧（2026-11-22 前）：与「支付宝」同站点，品牌词 zhifubao 已并入上面那行
      // ['支付宝（拼音域名）', 'zhifubao', 'alipay.com', ''],
      // 旧（2026-11-22 前）：与「微信支付」同站点，品牌词已并入上面那行
      // ['微信支付（商户）', 'wechatpay wxpay', 'pay.weixin.qq.com', '迁自云端补录'],
    ]],
    // ========== 地图与出行类 ==========
    ["地图与出行类", [
      ["百度地图", "map.baidu baidumap", [
        { url: "map.baidu.com", label: "网页版" },
        { url: "lbsyun.baidu.com", label: "地图开放平台" }
      ], ""],
      ["高德地图", "amap gaode autonavi", [
        { url: "amap.com", label: "官网" },
        { url: "ditu.amap.com", label: "网页版" },
        { url: "lbs.amap.com", label: "开放平台" }
      ], ""],
      ["腾讯地图", "map.qq", [
        { url: "map.qq.com", label: "网页版" },
        { url: "lbs.qq.com", label: "位置服务开放平台" }
      ], ""],
      ["滴滴出行", "didi didiglobal", "didiglobal.com", "⚠️ 2026-11-21 实测：didi.cn 只是一个「小桔备案」说明页，不是产品官网"]
      // 2026-11-21：本想在本类补「携程 / 去哪儿 / 12306」，但这三个品牌词已在「企业机构类」存在，
      //   本类若再写一次会被判重（先出现的生效、后出现的忽略），故只在原条目上补多站点。
    ]],
    // ========== 开发者与云服务类 ==========
    ["开发者与云服务类", [
      ["阿里云", "aliyun aliyuncs", [
        { url: "aliyun.com", label: "中国站" },
        { url: "alibabacloud.com", label: "国际站" }
      ], "国际站账号、计费与中国站分开"],
      // 2026-12-06：cloud.tencent.cn 是被误报的官网（与 cloud.tencent.com 同一站点的国内入口）。
      ["腾讯云", "tencentcloud cloud.tencent", [
        { url: "cloud.tencent.com", label: "中国站" },
        { url: "cloud.tencent.cn", label: "中国站（备用）" },
        { url: "tencentcloud.com", label: "国际站" }
      ], "intl.cloud.tencent.com 301 到 www.tencentcloud.com"],
      ["华为云", "huaweicloud", "huaweicloud.com", "huaweicloud.cn 301 到 huaweicloud.com（同一页，不单列）"],
      ["百度智能云", "baiducloud cloud.baidu", "cloud.baidu.com", ""],
      ["GitHub", "github", "github.com", ""],
      ["Gitee", "gitee", "gitee.com", ""],
      ["GitLab", "gitlab", "gitlab.com", ""],
      ["GitHub Copilot", "githubcopilot", "github.com", ""],
      ["CSDN", "csdn", "csdn.net", ""],
      ["开源中国", "oschina", "oschina.net", ""],
      ["掘金", "juejin", "juejin.cn", ""],
      ["V2EX", "v2ex", "v2ex.com", ""],
      ["博客园", "cnblogs", "cnblogs.com", ""],
      ["Stack Overflow", "stackoverflow", "stackoverflow.com", ""],
      ["菜鸟教程", "runoob", "runoob.com", ""],
      ["W3School", "w3school", [
        { url: "w3school.com.cn", label: "中文站" },
        { url: "w3schools.com", label: "国际站" }
      ], "w3schools.com 为英文原站，与中文站内容各自维护"],
      ["LeetCode", "leetcode", [
        { url: "leetcode.cn", label: "中国站" },
        { url: "leetcode.com", label: "国际站" }
      ], "两站题库与账号体系独立"],
      ["编程猫", "codemao", "codemao.cn", ""],
      ["吾爱破解", "52pojie", "52pojie.cn", ""],
      ["果核剥壳", "ghxi", "ghxi.com", ""],
      ["小众软件", "appinn", "appinn.com", ""],
      ["扩展迷", "crxsoso", "crxsoso.com", ""],
      ["Ubuntu", "ubuntu", [
        { url: "ubuntu.com", label: "国际官网" },
        { url: "cn.ubuntu.com", label: "中文站" }
      ], ""],
      ["Debian", "debian", "debian.org", ""],
      ["Arch Linux", "archlinux", "archlinux.org", ""],
      ["Fedora", "fedoraproject", "fedoraproject.org", ""],
      ["CentOS", "centos", "centos.org", ""],
      ["openSUSE", "opensuse", "opensuse.org", ""],
      ["Kali Linux", "kali", "kali.org", ""],
      ["deepin 深度", "deepin", "deepin.org", ""],
      ["优麒麟", "ubuntukylin", "ubuntukylin.com", ""],
      ["统信 UOS", "uniontech uos", "uniontech.com", ""],
      ["Python", "python", "python.org", ""],
      ["Node.js", "nodejs", "nodejs.org", ""],
      ["Go", "golang", [
        { url: "go.dev", label: "官网（go.dev）" },
        { url: "golang.org", label: "旧官网 / 文档域" }
      ], "2023 年起官方主站迁到 go.dev，golang.org 仍保留文档与下载"],
      ["Rust", "rust-lang", "rust-lang.org", ""],
      ["PHP", "php", "php.net", ""],
      ["Java", "java", "java.com", ""],
      ["Oracle", "oracle", "oracle.com", ""],
      ["Vue.js", "vuejs", "vuejs.org", ""],
      // 旧（2026-11-12）：reactjs.org 已 301 到 react.dev，主域应改
      // ['React', 'reactjs', 'reactjs.org', ''],
      // 旧（2026-11-22 前）：只有 reactjs，react-official.top 这类用 react 的仿冒站命中不了
      // ['React', 'reactjs', 'react.dev', '⚠️ 2026-11-21：reactjs.org 已 301 到 react.dev（官方新文档站）'],
      ["React", "reactjs react", "react.dev", "⚠️ 2026-11-21：reactjs.org 已 301 到 react.dev（官方新文档站）"],
      ["MySQL", "mysql", "mysql.com", ""],
      ["MariaDB", "mariadb", "mariadb.org", ""],
      ["PostgreSQL", "postgresql", "postgresql.org", ""],
      ["MongoDB", "mongodb", "mongodb.com", ""],
      ["Redis", "redis", "redis.io", ""],
      ["Nginx", "nginx", [
        { url: "nginx.org", label: "开源项目官网" },
        { url: "nginx.com", label: "商业公司官网（F5）" }
      ], "两个站分属开源项目与商业实体，内容不同"],
      ["Apache", "apache", "apache.org", ""],
      ["WordPress", "wordpress", [
        { url: "wordpress.org", label: "开源项目官网" },
        { url: "wordpress.com", label: "托管建站服务" }
      ], "wordpress.com 是 Automattic 的托管服务，与 .org 分开"],
      ["Typecho", "typecho", "typecho.org", ""],
      ["Hexo", "hexo", "hexo.io", ""],
      ["Discuz", "discuz", "discuz.net", ""],
      ["Z-Blog", "zblog", "zblogcn.com", ""],
      ["DedeCMS", "dedecms", "dedecms.com", ""],
      ["PHPCMS", "phpcms", "phpcms.com", ""],
      ["帝国 CMS", "empirecms", "empirecms.com", ""],
      ["Notepad++", "notepad-plus-plus", "notepad-plus-plus.org", ""],
      ["Sublime Text", "sublimetext", "sublimetext.com", ""],
      ["JetBrains", "jetbrains", "jetbrains.com", ""],
      ["Visual Studio Code", "visualstudio vscode", "code.visualstudio.com", ""],
      ["Atom", "atom.io", "atom.io", "⚠️ 2026-11-21 实测 atom.io 已 301 到 GitHub 的「Sunsetting Atom」公告，项目 2022 年停止开发"],
      ["站长之家", "chinaz", "chinaz.com", ""],
      ["友盟", "umeng", "umeng.com", ""],
      ["TalkingData", "talkingdata", "talkingdata.com", ""],
      ["个推", "getui", "getui.com", ""],
      ["腾讯 Bugly", "bugly", "bugly.qq.com", ""],
      ["IPIP", "ipip", "ipip.net", ""],
      ["拨测", "boce", "boce.com", ""],
      ["站酷", "zcool", "zcool.com.cn", ""],
      ["UI 中国", "ui.cn", "ui.cn", ""],
      ["爱给网", "aigei", "aigei.com", ""],
      // 旧（2026-11-12）：gitbook.io 为旧域，现主域 gitbook.com
      // ['GitBook', 'gitbook', 'gitbook.io', ''],
      ["GitBook", "gitbook", "gitbook.com", "⚠️ gitbook.io 为旧域（现跳转到 gitbook.com），不单列"]
    ]],
    // ========== 游戏与加速器类 ==========
    ["游戏与加速器类", [
      // 2026-11-21：原来是多站点，实测 www.wegame.com 与 www.wegame.com.cn 页面标题完全一致（同一站），改回单域名
      ["腾讯游戏", "wegame", "wegame.com.cn", "wegame.com 是同一站的别名（标题一致），不单列"],
      // 旧（2026-11-22 前）：中国区「蒸汽平台」是另一行，两边互不可见
      // ['Steam', 'steam', [
      //   { url: 'steampowered.com', label: '商店官网' },
      //   { url: 'steamcommunity.com', label: '社区官网' }
      // ], '社区与商店是两个独立站点，账号通用'],
      ["Steam", "steam", [
        { url: "steampowered.com", label: "商店官网" },
        { url: "steamcommunity.com", label: "社区官网" }
      ], "社区与商店是两个独立站点，账号通用；中国区合规版为蒸汽平台（steamchina.com），账号互通", ["steamchina"]],
      ["蒸汽平台", "steamchina", "steamchina.com", ""],
      ["Epic Games", "epicgames", "epicgames.com", ""],
      ["GOG", "gog.com", "gog.com", ""],
      ["EA", "ea", "ea.com", ""],
      ["育碧", "ubisoft", "ubisoft.com", ""],
      ["PlayStation", "playstation", "playstation.com", ""],
      ["Xbox", "xbox", "xbox.com", ""],
      ["任天堂", "nintendo", [
        { url: "nintendo.com", label: "国际官网" },
        { url: "nintendo.com.hk", label: "香港官网" }
      ], ""],
      ["暴雪", "blizzard battle.net", [
        { url: "blizzard.com", label: "公司官网" },
        { url: "battle.net", label: "暴雪战网" }
      ], "battle.net 为游戏平台，与公司站分开"],
      ["拳头游戏", "riotgames", "riotgames.com", ""],
      ["英雄联盟", "leagueoflegends", "leagueoflegends.com", ""],
      ["米哈游", "mihoyo", "mihoyo.com", "国际品牌 HoYoverse 已单列（hoyoverse.com）"],
      ["原神", "genshin", [
        { url: "ys.mihoyo.com", label: "中国官网" },
        { url: "mihoyo.com", label: "米哈游官网" }
      ], ""],
      ["米游社", "miyoushe", "miyoushe.com", ""],
      ["HoYoverse", "hoyoverse", "hoyoverse.com", ""],
      ["TapTap", "taptap", "taptap.com", ""],
      ["我的世界", "minecraft", "minecraft.net", ""],
      ["Mojang", "mojang", "mojang.com", ""],
      ["NGA", "nga nga.cn", "nga.cn", ""],
      ["17173", "17173", "17173.com", ""],
      ["多玩", "duowan", "duowan.com", ""],
      ["MC 百科", "mcmod", "mcmod.cn", ""],
      ["CurseForge", "curseforge", "curseforge.com", ""],
      ["小黑盒", "xiaoheihe", "xiaoheihe.cn", ""],
      ["网易 UU 加速器", "uu.163 uu.163.com", "uu.163.com", ""],
      ["迅游加速器", "xunyou", "xunyou.com", ""],
      ["雷神加速器", "leigod", "leigod.com", ""],
      ["奇游加速器", "qiyou", "qiyou.cn", ""]
    ]],
    // ========== 新闻与搜索类 ==========
    ["新闻与搜索类", [
      ["百度", "baidu", "baidu.com", ""],
      ["360 搜索", "so.com", "so.com", "360 公司官网 360.cn 已收在「360系」条目（安全软件类），此处不重复列出"],
      ["搜狗搜索", "sogou soso", "sogou.com", "搜狗已被腾讯收购，soso.com 为同主体废弃域"],
      ["DuckDuckGo", "duckduckgo", "duckduckgo.com", "迁自云端补录"],
      ["Bing", "bing.com", "bing.com", "2026-11-21 实测 cn.bing.com 跳转到 bing.com/?mkt=zh-CN（同一页，不单列）"],
      // 新（2026-11-21）：日本雅虎是独立公司运营的站点，页面与内容库完全分开
      ["Yahoo", "yahoo", [
        { url: "yahoo.com", label: "全球站" },
        { url: "www.yahoo.co.jp", label: "日本雅虎" }
      ], "日本雅虎由 LY Corporation 独立运营（雅虎品牌授权），与全球站不是同一套编辑与账号体系"],
      ["今日头条", "toutiao", [
        { url: "toutiao.com", label: "主站" },
        { url: "mp.toutiao.com", label: "头条号创作者平台" }
      ], "创作者后台独立成页，登录入口与主站分开"],
      // 旧（2026-11-22 前）：只有 163.com，下面另有一条「网易 163 邮箱 / 163」重复条目（同站点）
      // ['网易', '163.com', '163.com', '网易公司官网 netease.com 已收在「网易邮箱」条目（IM 与社交类），此处不重复列出'],
      // 新（2026-11-22）：并入纯数字品牌词 163（163vip.top / 163mail.top 这类仿冒靠它），门户与邮箱共用 163.com
      ["网易", "163.com 163", "163.com", "网易公司官网 netease.com 已收在「网易邮箱」条目（IM 与社交类），此处不重复列出；163 是邮箱域名的纯数字写法"],
      ["新浪", "sina", "sina.com.cn", "门户主站；微博 weibo.com 已单列（IM 与社交类），sina.cn 为移动版同站"],
      ["中华网", "china.com", "china.com", ""],
      ["人民网", "people.com.cn", "people.com.cn", "人民日报电子版 paper.people.com.cn 为同站子域，不单列"],
      ["新华网", "xinhuanet", "xinhuanet.com", "⚠️ 2026-11-21 实测：官网主域名已是 news.cn（标题与 xinhuanet.com 完全一致，同一站），两个域名都可用，故仍按单站点处理"],
      ["央视网", "cctv", [
        { url: "cctv.com", label: "央视网" },
        { url: "cgtn.com", label: "CGTN 国际台" }
      ], "CGTN 为中央广播电视总台国际传播机构，独立站点、独立编辑"],
      ["中国新闻网", "chinanews", "chinanews.com.cn", "2026-11-21 实测 chinanews.com 与 chinanews.com.cn 标题完全一致（同一站，互为别名），不单列"],
      ["澎湃新闻", "thepaper", "thepaper.cn", ""],
      ["第一财经", "yicai", [
        { url: "yicai.com", label: "中国站" },
        { url: "yicaiglobal.com", label: "一财全球 Yicai Global" }
      ], "英文站标题为「一财全球Yicai Global」，内容与中文站分开"],
      ["财新", "caixin", [
        { url: "caixin.com", label: "中文站" },
        { url: "caixinglobal.com", label: "财新国际 Caixin Global" }
      ], "英文站独立编辑；⚠️ 2026-11-21 本机代理链路抓不到 caixinglobal.com 的响应，浏览器直连可开"],
      ["证券时报", "stcn", "stcn.com", ""],
      ["金融界", "jrj", "jrj.com.cn", ""],
      ["东方财富", "eastmoney", "eastmoney.com", "天天基金（fund.eastmoney.com）与股吧（guba.eastmoney.com）为同集团独立站点，天天基金已在金融类单列"],
      ["21 世纪经济报道", "21jingji", "21jingji.com", ""],
      ["华尔街见闻", "wallstreetcn", "wallstreetcn.com", ""],
      ["财联社", "cls.cn", "cls.cn", ""],
      ["天极网", "yesky", "yesky.com", ""],
      ["太平洋电脑网", "pconline", "pconline.com.cn", "太平洋汽车 pcauto.com.cn 是同集团另一品牌站，与本站内容无关，不列为第二官网"],
      ["IT168", "it168", "it168.com", ""],
      ["36 氪", "36kr", [
        { url: "36kr.com", label: "中文站" },
        { url: "kr-asia.com", label: "英文站 KrASIA" }
      ], "KrASIA 为 36 氪旗下英文科技媒体，独立域名独立编辑"],
      ["虎嗅", "huxiu", "huxiu.com", ""],
      ["爱范儿", "ifanr", "ifanr.com", ""],
      ["好奇心日报", "qdaily", "qdaily.com", "⚠️ 2026-11-21 实测：域名仍有 A 记录，但 https/http 均无任何响应（本机代理链路与直连均如此），站点实际已停运"],
      ["界面新闻", "jiemian", "jiemian.com", ""],
      ["蓝鲸财经", "lanjinger", "lanjinger.com", ""],
      ["果壳", "guokr", "guokr.com", ""]
    ]],
    // ========== 教育与考试类 ==========
    ["教育与考试类", [
      ["学信网", "chsi", "chsi.com.cn", "中国高等教育学生信息网（学历/学籍查询）"],
      ["阳光高考", "gaokao.chsi", "gaokao.chsi.com.cn", "教育部高校招生阳光工程指定平台"],
      ["教育部", "moe", "moe.gov.cn", "教育部教育考试院（四六级 / 教资 / 考研报名）另有站点，已单列「中国教育考试网」"],
      ["中国教育考试网", "neea", "neea.edu.cn", "教育部教育考试院官网：四六级、教师资格、考研等报名与成绩查询"],
      ["国家大学生就业服务平台", "ncss", "ncss.cn", "24365 校园招聘"],
      ["超星", "chaoxing", "chaoxing.com", "超星学习通 / 尔雅通识课"],
      ["中国教育在线", "eol", "eol.cn", ""],
      ["考研网", "kaoyan", "kaoyan.com", ""],
      ["考研365", "kaoyan365", "kaoyan365.com", ""],
      ["学而思", "xueersi", [
        { url: "xueersi.com", label: "学而思官网" },
        { url: "tal.com", label: "好未来集团官网" }
      ], "好未来（TAL）为学而思母公司，集团站与业务站分开"],
      ["新东方", "xdf neworiental", [
        { url: "xdf.cn", label: "课程报名官网" },
        { url: "neworiental.org", label: "新东方企业网" }
      ], "两站标题不同（「新东方官网」/「新东方企业网」），集团信息与课程报名分开"],
      ["新东方在线", "koolearn", "koolearn.com", ""],
      ["知学云", "zhixue", "zhixue.com", "实测跳 CAS 统一登录"],
      ["申请方", "applysquare", "applysquare.com", ""],
      // 旧（2026-11-12）：主域写的是 baijia.com，实测它 301 到 about.gaotu.cn，真正的主域是 gaotu.cn
      // ['高途', 'gaotu', 'baijia.com', 'baijia.com 实测跳 about.gaotu.cn（高途集团）'],
      ["高途", "gaotu", "gaotu.cn", "⚠️ baijia.com（原跟谁学域名）301 到 about.gaotu.cn，只作旧入口"],
      ["奥鹏教育", "aofan", "aofan.com", "⚠️ 2026-11-21 实测：域名有 A 记录但无任何响应，站点可能已停运"],
      ["自考365", "zikao365", "zikao365.com", ""],
      ["育路教育", "yuloo", "yuloo.com", ""],
      ["留学网", "studyabroad", "studyabroad.com.cn", ""],
      ["留学", "liuxue", "liuxue.com", "2026-11-21 实测：现在打开是「学而思留学」（出国留学咨询），已归入学而思体系；旧记录里跳 admin.qz100.com 的情况已不存在"],
      ["普通话水平测试", "tpedutest", "tpedutest.com", ""],
      ["驾考宝典", "jiakaobaodian", "jiakaobaodian.com", "迁自云端补录"],
      ["北京教育考试院", "bjeea", "bjeea.cn", ""],
      ["天津招考资讯网", "zhaokao", "zhaokao.net", ""],
      ["河北省教育考试院", "hebeea", "hebeea.edu.cn", ""],
      ["山西招生考试网", "sxkszx", "sxkszx.cn", ""],
      ["辽宁招生考试之窗", "lnzsks", "lnzsks.com", "实测确认"],
      ["吉林省教育考试院", "jleea", "jleea.com.cn", "备用域 jleea.edu.cn"],
      ["黑龙江省招生考试院", "hljea lzk.hl", "lzk.hl.cn", "备用域 hljea.cn"],
      ["上海市教育考试院", "shmeea", "shmeea.edu.cn", ""],
      ["江苏省教育考试院", "jseea", "jseea.cn", ""],
      ["浙江省教育考试院", "zjzs", "zjzs.net", ""],
      ["安徽省教育招生考试院", "ahzsks", "ahzsks.cn", ""],
      ["福建省教育考试院", "eeafj", "eeafj.cn", "实测确认"],
      ["江西省教育考试院", "jxeea", "jxeea.cn", ""],
      ["山东省教育招生考试院", "sdzk", "sdzk.cn", ""],
      ["河南省教育考试院", "haeea", "haeea.cn", ""],
      ["湖北省教育考试院", "hbea", "hbea.edu.cn", ""],
      ["湖南省教育考试院", "hneao", "hneao.cn", ""],
      ["广东省教育考试院", "eeagd", "eea.gd.gov.cn", "2026-11-12 修正：白名单原写 eeagd.edu.cn（不可达），真站为 eea.gd.gov.cn"],
      ["广西招生考试院", "gxeea", "gxeea.cn", "实测确认"],
      ["海南省考试局", "hainan", "hainan.gov.cn", "考试局在 ea.hainan.gov.cn"],
      ["重庆市教育考试院", "cqksy", "cqksy.cn", ""],
      ["四川省教育考试院", "sceea", "sceea.cn", ""],
      ["贵州省招生考试院", "guizhou", "guizhou.gov.cn", "考试院在 zsksy.guizhou.gov.cn"],
      ["云南省招生考试院", "ynzs", "ynzs.cn", "实测确认（云南省招考频道）"],
      ["陕西省教育考试院", "sneea", "sneea.cn", "实测确认"],
      ["甘肃省教育考试院", "ganseea", "ganseea.cn", ""],
      ["青海省教育考试网", "qhjyks", "qhjyks.com", ""],
      ["宁夏教育考试院", "nxjyks", "nxjyks.cn", ""],
      ["新疆教育考试院", "xjzk", "xjzk.gov.cn", "实测确认"],
      ["清华大学", "tsinghua", "tsinghua.edu.cn", ""],
      ["北京大学", "pku", "pku.edu.cn", ""],
      ["复旦大学", "fudan", "fudan.edu.cn", ""],
      ["上海交通大学", "sjtu", "sjtu.edu.cn", ""],
      ["浙江大学", "zju", "zju.edu.cn", ""],
      ["南京大学", "nju", "nju.edu.cn", ""],
      ["中国科学技术大学", "ustc", "ustc.edu.cn", ""],
      ["中山大学", "sysu", "sysu.edu.cn", ""],
      ["武汉大学", "whu", "whu.edu.cn", ""],
      ["哈尔滨工业大学", "hit", "hit.edu.cn", ""],
      ["华南理工大学", "scut", "scut.edu.cn", ""],
      ["中国传媒大学", "cuc", "cuc.edu.cn", ""],
      ["北京理工大学", "bit", "bit.edu.cn", ""],
      ["中国教育和科研网", "edu", "edu.cn", "高校统一域名（.edu.cn），短词护栏要求右侧非字母"]
    ]],
    // ========== 金融类 ==========
    ["金融类", [
      ["工商银行", "icbc", [
        { url: "icbc.com.cn", label: "中国官网" },
        { url: "icbcasia.com", label: "工银亚洲（香港）" }
      ], "工银亚洲为工行香港子公司，独立站点与网银体系"],
      ["农业银行", "abchina", "abchina.com", ""],
      ["中国银行", "boc", [
        { url: "boc.cn", label: "中国银行" },
        { url: "bochk.com", label: "中银香港" }
      ], "中银香港为独立上市子公司，独立站点；⚠️ 2026-11-21 本机代理链路抓不到 bochk.com 的响应，浏览器直连可开"],
      ["建设银行", "ccb ccbchina", "ccb.com", ""],
      ["交通银行", "bankcomm", "bankcomm.com", ""],
      ["邮储银行", "psbc", "psbc.com.cn", ""],
      ["招商银行", "cmbchina", "cmbchina.com", ""],
      ["民生银行", "cmbc", "cmbc.com.cn", ""],
      ["兴业银行", "cib", "cib.com.cn", ""],
      ["中信银行", "citicbank", "citicbank.com", ""],
      ["浦发银行", "spdb", "spdb.com.cn", ""],
      ["光大银行", "cebbank", "cebbank.com", ""],
      ["平安银行", "pingan-bank bank.pingan", "bank.pingan.com", "2026-11-21：补品牌词 bank.pingan —— 否则新增的 pingan（中国平安集团）会先命中，把 bank.pingan.com 认成集团站"],
      ["华夏银行", "hxb", "hxb.com.cn", ""],
      ["广发银行", "cgbchina", "cgbchina.com.cn", ""],
      ["浙商银行", "czbank", "czbank.com", ""],
      ["渤海银行", "cbhb", "cbhb.com.cn", ""],
      ["中国进出口银行", "eximbank", "eximbank.gov.cn", ""],
      ["国家开发银行", "cdb", "cdb.com.cn", ""],
      ["农业发展银行", "adbc", "adbc.com.cn", ""],
      ["北京银行", "bankofbeijing", "bankofbeijing.com.cn", ""],
      ["上海银行", "bosc", "bosc.cn", ""],
      ["江苏银行", "jshbchina", "jshbchina.com", ""],
      ["南京银行", "njcb", "njcb.com.cn", ""],
      ["宁波银行", "nib", "nib.com.cn", ""],
      ["杭州银行", "hzbank", "hzbank.com.cn", ""],
      ["青岛银行", "qdccb", "qdccb.com.cn", ""],
      ["大连银行", "bankofdl", "bankofdl.com", ""],
      ["厦门银行", "xmccb", "xmccb.com", ""],
      ["天津银行", "tccb", "tccb.com.cn", ""],
      ["哈尔滨银行", "hrbcb", "hrbcb.com.cn", ""],
      ["贵阳银行", "bankofgy", "bankofgy.com.cn", ""],
      ["重庆银行", "cqcbank", "cqcbank.com", ""],
      ["郑州银行", "zzbank", "zzbank.cn", ""],
      ["长沙银行", "cscb", "cscb.cn", ""],
      ["苏州银行", "suzhoubank", "suzhoubank.com", ""],
      ["兰州银行", "lzbank", "lzbank.com", ""],
      ["河北银行", "hebbank", "hebbank.com", ""],
      ["齐鲁银行", "qlbank", "qlbank.com.cn", ""],
      ["威海市商业银行", "whccb", "whccb.com.cn", ""],
      ["锦州银行", "jinzhoubank", "jinzhoubank.com.cn", ""],
      ["龙江银行", "lhbchina", "lhbchina.com", ""],
      ["上海农商银行", "srcb", "srcb.com.cn", ""],
      ["北京农商银行", "bjrcb", "bjrcb.com.cn", ""],
      ["广州农商银行", "gzrcbank", "gzrcbank.com", ""],
      ["重庆农商行", "cqrcb", "cqrcb.com.cn", ""],
      ["东莞银行", "dongguanbank", "dongguanbank.cn", ""],
      ["杭州联合银行", "hzcbank", "hzcbank.com.cn", ""],
      ["江西银行", "jxbank", "jxbank.com.cn", ""],
      ["广西北部湾银行", "bhb", "bhb.cn", ""],
      ["九江银行", "jcbank", "jcbank.com.cn", ""],
      ["徽商银行", "hsbank", "hsbank.com.cn", ""],
      ["山西银行", "sxccb", "sxccb.com.cn", "原晋商银行域名，2021 年山西银行承接"],
      ["南昌银行", "nccbank", "nccbank.com.cn", "2015 年已并入江西银行，白名单暂留"],
      ["包商银行", "bsbchina", "bsbchina.com", "2020 年已进入破产清算，白名单暂留"],
      ["汇丰银行", "hsbc", [
        { url: "hsbc.com.cn", label: "汇丰中国" },
        { url: "hsbc.com", label: "汇丰集团" }
      ], "集团站（HSBC Holdings plc）与中国内地站内容、产品分开"],
      ["花旗银行", "citibank", "citibank.com.cn", ""],
      ["渣打银行", "standardchartered", "sc.com", ""],
      ["恒生银行", "hangseng", [
        { url: "hangseng.com.cn", label: "恒生中国" },
        { url: "hangseng.com", label: "恒生银行（香港）" }
      ], "香港总行与内地法人银行为两套站点与网银"],
      ["法国巴黎银行", "bnpparibas", "bnpparibas.com.cn", ""],
      ["摩根大通", "jpmorgan", "jpmorgan.com.cn", ""],
      ["瑞银集团", "ubs", "ubs.com", ""],
      ["三菱日联银行", "mufg", "mufg.jp", ""],
      ["瑞穗银行", "mizuhobank", "mizuhobank.com", ""],
      ["华侨银行", "ocbc", "ocbc.com", ""],
      ["大华银行", "uob", "uob.com.sg", ""],
      ["马来亚银行", "maybank", "maybank.com", ""],
      ["美国银行", "bankofamerica", "bankofamerica.com", ""],
      ["德意志银行", "deutschebank", "deutschebank.com.cn", ""],
      ["荷兰国际集团", "ing", "ing.com", ""],
      ["荷兰合作银行", "rabobank", "rabobank.com", ""],
      ["工行客服", "95588", "95588.com", "客服短号站"],
      ["农行客服", "95599", "95599.com", "客服短号站"],
      ["招行客服", "95555", "95555.com", "客服短号站"],
      ["建行客服", "95533", "95533.com", "客服短号站"],
      ["交行客服", "95559", "95559.com", "客服短号站"],
      ["兴业客服", "95561", "95561.com", "客服短号站"],
      ["光大客服", "95595", "95595.com", "客服短号站"],
      ["民生客服", "95568", "95568.com", "客服短号站"],
      ["浦发客服", "95528", "95528.com", "客服短号站"],
      ["邮储客服", "95580", "95580.com", "客服短号站"],
      ["中信客服", "95577", "95577.com", "客服短号站"],
      ["国信证券", "guosen", "guosen.com.cn", ""],
      ["广发证券", "gf", "gf.com.cn", ""],
      // 旧（2026-11-12）：合并后主域已换，gtja.com 现在只做 301
      // ['国泰海通', 'gtja', 'gtja.com', '原国泰君安，2025 年与海通合并'],
      ["国泰海通", "gtja gtht", "gtht.com", "⚠️ 2026-11-21 实测：gtja.com 301 到 www.gtht.com（合并后新主域，标题「国泰海通证券」）；原国泰君安与海通证券 2025 年合并"],
      ["海通证券", "haitong", "haitong.com", "已并入国泰海通"],
      ["中信建投", "csc108", "csc108.com", ""],
      ["申万宏源", "swhy swhysc", "swhy.com", "备用域 sw2000.com.cn"],
      ["中金公司", "cicc", "cicc.com.cn", ""],
      ["长江证券", "cijsc", "cijsc.com.cn", ""],
      ["中泰证券", "zts", "zts.com.cn", "原齐鲁证券"],
      ["光大证券", "ebscn", "ebscn.com", ""],
      ["国元证券", "gyzq", "gyzq.com.cn", ""],
      ["东莞证券", "dgzq", "dgzq.com.cn", ""],
      ["华泰证券", "htsec", "htsec.com", "huatai.com 证书已过期，不作官网"],
      ["华泰联合证券", "htzq", "htzq.com.cn", ""],
      ["东吴证券", "dwzq", "dwzq.com.cn", ""],
      ["齐鲁证券", "qlzq", "qlzq.com.cn", "已更名中泰证券，白名单暂留"],
      ["山西证券", "sxzb", "sxzb.com.cn", ""],
      ["国海证券", "gxfc", "gxfc.com.cn", "白名单原归「资管与 AMC」，实为券商"],
      ["招商证券", "cmschina", "cmschina.com", ""],
      ["天风证券", "tfzq", "tfzq.com.cn", ""],
      ["东方证券", "orientsec", "orientsec.com.cn", ""],
      ["中信证券", "citics", "citics.com", ""],
      ["中投公司", "china-invs", "china-invs.cn", "中国投资有限责任公司"],
      // 旧（2026-11-12）：主域拼写有误（带连字符），该域已无响应
      // ['中国人寿', 'china-life', 'china-life.com.cn', ''],
      ["中国人寿", "china-life chinalife", "chinalife.com.cn", "⚠️ 2026-11-21 实测：真正的主域是 chinalife.com.cn（无连字符，标题「中国人寿官网-保险·投资·银行」）；旧记录 china-life.com.cn 无任何响应"],
      ["中国人保", "picc piccnet", "picc.com", ""],
      ["中国太保", "cpic", "cpic.com.cn", ""],
      ["泰康保险", "taikang", "taikang.com", ""],
      // 旧（2026-11-12）：主域写成了旧入口 pa18.com
      // ['中国平安', 'pa18', 'pa18.com', 'pingan.com 为主站，此处收录旧入口'],
      ["中国平安", "pa18 pingan", "pingan.com", "⚠️ pa18.com 为早期旧入口，2026-11-21 实测无响应；主站是 pingan.com"],
      ["中国大地保险", "ccic-net", "ccic-net.com.cn", "2026-11-12 修正：白名单原写 ccic.com.cn，那是中国检验认证集团"],
      ["中宏保险", "sunlife", "sunlife.com.cn", ""],
      ["大都会人寿", "metlife", "metlife.com.cn", ""],
      ["友邦保险", "aia", "aia.com.cn", ""],
      ["安联保险", "allianz", "allianz.com.cn", ""],
      ["忠利保险", "generali", "generali.com.cn", ""],
      ["安达保险", "chubb", "chubb.com", ""],
      ["富卫保险", "fwd", "fwd.com", ""],
      ["宏利人寿", "manulife", "manulife.com.cn", ""],
      ["保诚", "prudential", "prudential.com.hk", ""],
      ["华夏基金", "chinaamc", "chinaamc.com", ""],
      ["基金买卖网", "jjmmw", "jjmmw.com", ""],
      ["天天基金", "tiantianfunds", "tiantianfunds.com", ""],
      ["天天基金（东财）", "fund.eastmoney", "fund.eastmoney.com", "2026-11-21 实测与 tiantianfunds.com 标题完全一致（同一站，互为别名）"],
      ["中国基金网", "chinafund", "chinafund.cn", ""],
      ["万家基金", "wtfund", "wtfund.com", ""],
      ["酷基金网", "ourku", "ourku.com", ""],
      ["中金所", "cffex", "cffex.com.cn", "中国金融期货交易所"],
      ["上期所", "shfe", "shfe.com.cn", "上海期货交易所"],
      ["大商所", "dce", "dce.com.cn", "大连商品交易所"],
      ["郑商所", "czce", "czce.com.cn", "郑州商品交易所"],
      ["上海国际能源交易中心", "ine", "ine.com.cn", ""],
      ["芝加哥商品交易所", "cme", "cme.com", ""],
      ["中国华融", "huarong", "huarong.com", "⚠️ 2026-11-21 实测：huarong.com 只返回「This is the default server vhost」默认页，站点已不再服务；公司已更名「中信金融资产」（新官网域名未确认，故不填写）"],
      // 旧（2026-11-12）：amc.cinda.com 已不可用，主域是 cinda.com.cn
      // ['中国信达', 'amc.cinda', 'amc.cinda.com', ''],
      ["中国信达", "amc.cinda cinda", "cinda.com.cn", "⚠️ 2026-11-21 实测：amc.cinda.com 无响应，中国信达官网为 cinda.com.cn"]
    ]],
    // ========== 企业机构类 ==========
    ["企业机构类", [
      ["中国移动", "10086 chinamobile", [
        { url: "10086.cn", label: "客户服务 / 网上营业厅" },
        { url: "chinamobile.com", label: "集团官网" }
      ], "两站分工不同：10086.cn 面向个人业务办理，chinamobile.com 是集团公司站"],
      ["中国联通", "10010 chinaunicom", [
        { url: "10010.com", label: "客户服务 / 网上营业厅" },
        { url: "chinaunicom.com", label: "集团官网" }
      ], ""],
      ["中国电信", "chinatelecom", [
        { url: "189.cn", label: "网上营业厅" },
        { url: "chinatelecom.com.cn", label: "集团官网" }
      ], "⚠️ 2026-11-21 实测：10000.com 现在是一家家装展会网站（「万有网」），与中国电信无关，原备注「10000.com 为客服站」有误"],
      ["澳门电讯", "ctm", "ctm.com.mo", "中国澳门"],
      ["中国移动香港", "cmhk", "cmhk.com", "中国香港"],
      ["数码通", "smartone", "smartone.com", "中国香港"],
      ["3 香港", "three", "three.com.hk", "中国香港"],
      ["香港电讯", "pccw", "pccw.com", "中国香港"],
      ["CSL", "hkcsl", "csl.com", "中国香港"],
      ["1O1O", "1010", "1010.com", "中国香港"],
      ["中国移动国际", "cmlink", "cmlink.com", ""],
      ["中国石油", "cnpc petrochina", [
        { url: "cnpc.com.cn", label: "集团公司站" },
        { url: "petrochina.com.cn", label: "股份公司站" }
      ], "中国石油集团（CNPC）与上市主体中国石油股份（PetroChina）各自成站"],
      ["中国石化", "sinopec", [
        { url: "sinopec.com", label: "中国石化（股份）" },
        { url: "sinopecgroup.com.cn", label: "集团公司站" }
      ], "2026-11-21 实测 sinopecgroup.com.cn 标题为「中国石化集团公司网站」"],
      ["中国海油", "cnooc", "cnooc.com", ""],
      ["申能集团", "shenergy", "shenergy.com", ""],
      ["华电集团", "huadian", "huadian.com", ""],
      ["中国华能", "chng", "chng.com.cn", ""],
      ["国家电投", "spic", "spic.com.cn", ""],
      ["国家能源集团", "cgdc", "cgdc.com.cn", ""],
      ["中广核", "cgnpc", "cgnpc.com.cn", ""],
      ["国家电网", "sgcc", [
        { url: "sgcc.com.cn", label: "公司官网" },
        { url: "95598.cn", label: "网上国网（客服）" }
      ], "95598.cn 为国家电网统一客户服务网站（电费查询 / 缴费）"],
      ["南方电网", "csg", "csg.cn", ""],
      ["中国电建", "powerchina", "powerchina.cn", ""],
      ["中国能建", "ceec", "ceec.net.cn", ""],
      ["宝武钢铁", "baosteel", "baosteel.com", ""],
      ["沙钢", "shasteel", "shasteel.com", ""],
      ["鞍钢", "ansteel", "ansteel.com", ""],
      ["武钢", "wusteel", "wusteel.com", "已并入宝武"],
      ["河北钢铁", "hbisco", "hbisco.com", ""],
      ["首钢", "shougang", "shougang.com", ""],
      ["太钢", "taigang", "taigang.com", ""],
      ["中国铝业", "chinalco", "chinalco.com", ""],
      ["江西铜业", "jiangxi-copper", "jiangxi-copper.com", ""],
      ["铜陵有色", "tongling", "tongling.com", ""],
      ["云铝股份", "yunlu", "yunlu.com", ""],
      ["紫金矿业", "zijinmining", "zijinmining.com", ""],
      ["洛阳钼业", "cmoc", "cmoc.com", ""],
      ["兖矿能源", "yanzhoucoal", "yanzhoucoal.com", ""],
      ["中国中煤", "china-coal", "china-coal.com", ""],
      ["神华集团", "shenhua", "shenhua.com", ""],
      ["中工国际", "camce", "camce.com", ""],
      ["中国化工", "chemchina", "chemchina.com", ""],
      ["中化集团", "sinochem", "sinochem.com", ""],
      ["先正达", "syngenta", "syngenta.cn", ""],
      ["雅苒", "yara", "yara.com", ""],
      ["蓝星", "bluestar", "bluestar.com", ""],
      ["万华化学", "wanhua", "wanhua.com", ""],
      ["海化集团", "haihua", "haihua.com", ""],
      ["上汽集团", "saicmotor", "saicmotor.com", ""],
      ["一汽集团", "faw", "faw.com", "2026-11-21 实测 faw.com 与 faw.com.cn 标题一致（「中国第一汽车集团有限公司」），同一站，不单列"],
      // 旧（2026-11-12）：dongfeng.com 裸域没有 A 记录、www 也无响应
      // ['东风汽车', 'dongfeng', 'dongfeng.com', ''],
      ["东风汽车", "dongfeng dfmc", "dfmc.com.cn", "⚠️ 2026-11-21 实测：dongfeng.com 裸域无 A 记录、www.dongfeng.com 无响应；东风汽车集团官网为 dfmc.com.cn（标题「东风汽车集团有限公司」）"],
      ["吉利汽车", "geely", "geely.com", ""],
      ["奇瑞汽车", "chery", "chery.cn", ""],
      ["长城汽车", "greatwallmotor gwm", [
        { url: "greatwallmotor.com", label: "中国官网" },
        { url: "gwm-global.com", label: "海外官网 GWM" }
      ], "⚠️ 2026-11-21 实测 gwm-global.com 为长城汽车海外集团站（GWM Group）；greatwallmotor.com 在本机链路抓不到响应"],
      ["比亚迪", "byd", "byd.com", "2026-11-21 实测 bydauto.com 301 到 byd.com/cn（同一站，不单列）"],
      // 旧（2026-11-12）：gac.com.cn 已 301 到 gacgroup.com
      // ['广汽集团', 'gac', 'gac.com.cn', ''],
      ["广汽集团", "gac gacgroup gacmotor", [
        { url: "gacgroup.com", label: "集团官网" },
        { url: "gacmotor.com", label: "广汽传祺" }
      ], "⚠️ gac.com.cn 301 到 gacgroup.com（新主域）；gacmotor.com 是乘用车品牌传祺的独立站；品牌词补 gacgroup / gacmotor（gac 在 gacgroup 里会被字母边界挡住）"],
      ["广汽丰田", "gac-toyota", "gac-toyota.com", ""],
      ["广汽本田", "gac-honda", "gac-honda.com", ""],
      ["宝马中国", "bmw", "bmw.com.cn", ""],
      ["奔驰中国", "benz", "benz.com.cn", ""],
      ["奥迪中国", "audi", "audi.cn", ""],
      ["一汽大众", "volkswagen", "volkswagen.com.cn", ""],
      ["丰田中国", "toyota", "toyota.com.cn", ""],
      ["本田中国", "honda", "honda.com.cn", ""],
      ["日产中国", "nissan", "nissan.com.cn", ""],
      ["福特中国", "ford", "ford.com.cn", ""],
      ["通用中国", "gm", "gm.com.cn", ""],
      ["现代汽车", "hyundai", "hyundai.com.cn", ""],
      ["起亚汽车", "kia", "kia.com.cn", ""],
      ["马自达", "mazda", "mazda.com.cn", ""],
      ["斯巴鲁", "subaru", "subaru.com.cn", ""],
      ["三菱汽车", "mitsubishi", "mitsubishi.com.cn", ""],
      ["沃尔沃中国", "volvo", "volvo.com.cn", ""],
      ["特斯拉中国", "tesla", "tesla.cn", ""],
      ["蔚来汽车", "nio", "nio.cn", ""],
      ["小鹏汽车", "xpeng", "xpeng.com", ""],
      ["理想汽车", "lixiang", "lixiang.com", ""],
      ["威马汽车", "wmotor", "wmotor.com", ""],
      ["雷丁汽车", "levdeo", "levdeo.com", ""],
      ["天际汽车", "enovate", "enovate.com", ""],
      ["极狐汽车", "arcfox", "arcfox.com", ""],
      ["海尔", "haier", "haier.com", "2026-11-21 实测 haier.cn 302 到 haier.com/cn（同一站，不单列）"],
      ["海信", "hisense", "hisense.com", ""],
      ["TCL", "tcl", "tcl.com", ""],
      ["创维", "skyworth", "skyworth.com", ""],
      ["格力", "gree", "gree.com", "2026-11-21 实测 gree.com.cn 跳回 gree.com（同一站，不单列）"],
      ["美的", "midea meidi", [
        { url: "midea.com", label: "集团官网" },
        { url: "midea.cn", label: "美的商城" }
      ], "midea.cn 是美的官方直营商城（标题「美的商城 - 美的集团官方商城网站」），与集团站内容不同"],
      ["长虹", "changhong", "changhong.com", "2026-11-21 实测跳转 cn.changhong.com（同一站的中文域，不单列）"],
      ["康佳", "konka", "konka.com", ""],
      // 旧（2026-11-12）：galanz.com 已 301 到 galanz.com.cn
      // ['格兰仕', 'galanz', 'galanz.com', ''],
      ["格兰仕", "galanz", "galanz.com.cn", "⚠️ 2026-11-21 实测 galanz.com 301 到 galanz.com.cn（主域已换）"],
      ["老板电器", "robam", "robam.com", ""],
      ["华帝", "vatti", "vatti.com", ""],
      ["欧派", "oppel", "oppel.com", ""],
      ["苏泊尔", "supor", "supor.com", ""],
      ["九阳", "joyoung", "joyoung.com", ""],
      ["卡萨帝", "casarte", "casarte.com", ""],
      ["统帅", "leader", "leader.com", ""],
      ["小天鹅", "littleswan", "littleswan.com", ""],
      ["国资委", "sasac", "sasac.gov.cn", ""],
      ["国机集团", "china-mae", "china-mae.com", ""],
      // 旧（2026-11-12）：airchina.com 已无响应，国航官网是 airchina.com.cn
      // ['国航', 'airchina', 'airchina.com', ''],
      ["国航", "airchina", "airchina.com.cn", "⚠️ 2026-11-21 实测：airchina.com 无响应；官网为 airchina.com.cn（标题「中国国际航空公司」）"],
      ["南航", "csair", "csair.com", ""],
      ["东航", "ceair", "ceair.com", ""],
      ["深航", "shenzhenair", "shenzhenair.com", ""],
      ["海南航空", "hainanairlines", "hainanairlines.com", ""],
      ["厦门航空", "xiamenair", "xiamenair.com", ""],
      ["上海航空", "shanghaiair", "shanghaiair.com", ""],
      ["春秋航空", "springairlines", "springairlines.com", ""],
      ["吉祥航空", "juneyaoair", "juneyaoair.com", ""],
      ["西部航空", "westair", "westair.cn", ""],
      ["奥凯航空", "okair", "okair.net", ""],
      ["华夏航空", "chinaexpressair", "chinaexpressair.com", ""],
      ["中国铁路 12306", "12306", "www.12306.cn", "⚠️ 2026-11-21 实测：裸域 12306.cn 会 302 到 http://www.12306.cn（降级到 HTTP），写 www.12306.cn 才能直接走 HTTPS"],
      ["中国铁路", "china-railway", "china-railway.com.cn", ""],
      ["中国高铁", "crh", "crh.com.cn", ""],
      ["港铁", "mtr", "mtr.com.hk", "中国香港"],
      ["顺丰速运", "sf-express", "sf-express.com", "2026-11-21 实测 sf-express.com.cn 跳回 sf-express.com（同一站，不单列）"],
      ["顺丰（旧域）", "sfbchina", "sfbchina.com", ""],
      ["中通快递", "zto", "zto.com", ""],
      ["圆通速递", "yto8000", "yto8000.com", ""],
      ["韵达速递", "yundaex", "yundaex.com", ""],
      ["申通快递", "sto", "sto.cn", ""],
      ["极兔速递", "jt-express", "jt-express.com", ""],
      ["德邦快递", "deppon", "deppon.com", ""],
      ["日日顺", "dblogistics", "dblogistics.com", ""],
      ["中国邮政 EMS", "ems", "ems.com.cn", ""],
      ["中国邮政", "chinapost", "chinapost.com.cn", ""],
      ["壹米滴答", "yimidida", "yimidida.com", ""],
      ["货拉拉", "huolala", "huolala.com", ""],
      ["快宝", "kuaibao", "kuaibao.com", ""],
      ["万科", "vanke", "vanke.com", ""],
      ["碧桂园", "countrygarden bgy", "countrygarden.com", ""],
      ["恒大", "evergrande", "evergrande.com", ""],
      ["保利发展", "poly", "poly.com.cn", ""],
      ["中冶集团", "cem", "cem.com.cn", ""],
      ["华润置地", "crland", [
        { url: "crland.com.hk", label: "香港上市站" },
        { url: "crland.com.cn", label: "中国内地站" }
      ], "两站分别为港股与内地业务入口"],
      ["龙湖", "longfor", "longfor.com", ""],
      ["绿城", "greentown", "greentown.com.cn", ""],
      ["新城控股", "seazen", "seazen.com.cn", ""],
      ["融创中国", "sunac", "sunac.com.cn", ""],
      ["金地集团", "gemdale", "gemdale.com", ""],
      ["龙光集团", "logan", "logan.com.hk", ""],
      ["世茂集团", "shimao", "shimao.com", ""],
      ["荣盛发展", "rsh", "rsh.com.cn", ""],
      ["中梁控股", "zhongliang", "zhongliang.com", ""],
      ["中骏集团", "zhongjun", "zhongjun.com", ""],
      ["雅居乐", "agile", "agile.com.cn", ""],
      ["中国建筑", "cscec", "cscec.com", "2026-11-21 实测 cscec.com.cn 与 cscec.com 标题一致（都是「中国建筑」），同一站，不单列"],
      // 旧（2026-11-12）：crec.com 是错的 —— 实测该域已属美国高力国际（Colliers）
      // ['中国中铁', 'crec', 'crec.com', ''],
      ["中国中铁", "crec", "www.crec.cn", "⚠️ 2026-11-21 实测：crec.com 已指向美国高力国际（Colliers）的页面，与中国中铁无关；官网为 www.crec.cn（中国中铁股份有限公司），裸域无 A 记录"],
      ["中国铁建", "crcc", "crcc.cn", ""],
      ["中交建", "ccccltd", "ccccltd.cn", ""],
      ["徐工集团", "xcmg", "xcmg.com", ""],
      ["中联重科", "zoomlion", "zoomlion.com", "白名单另有 zoomliion.com（错拼，已移除）"],
      // 旧（2026-11-12）：sany.com 实测不存在（NXDOMAIN）
      // ['三一重工', 'sany', 'sany.com', ''],
      ["三一重工", "sany", "sany.com.cn", "⚠️ 2026-11-21 实测：sany.com 为 NXDOMAIN（域名不存在）；官网为 sany.com.cn（标题「三一集团 | 三一重工」）"],
      ["柳工", "liugong", "liugong.com", ""],
      ["山河智能", "sunward", "sunward.com", ""],
      ["北京建工", "bjjs", "bjjs.com", ""],
      ["药监局", "nmpa", "nmpa.gov.cn", ""],
      ["卫健委", "nhc", "nhc.gov.cn", ""],
      ["疾控中心", "chinacdc", "chinacdc.com", ""],
      ["丁香园", "dxy", "dxy.com", ""],
      ["好大夫", "haodf", "haodf.com", ""],
      ["寻医问药", "xywy", "xywy.com", ""],
      ["家庭医生在线", "familydoctor", "familydoctor.com.cn", ""],
      ["健康科普", "jkkp", "jkkp.com", ""],
      ["健客网", "jianke", "jianke.com", ""],
      ["药房网", "yaofang", "yaofang.com", ""],
      ["梅斯医学", "medsci", "medsci.com", ""],
      ["生物谷", "bioon", "bioon.com", ""],
      ["沈阳药科大学", "syphu", "syphu.com", ""],
      ["国药集团", "sinopharm", "sinopharm.com", ""],
      ["石药集团", "cspc", "cspc.com", ""],
      ["华兰生物", "hualanbio", "hualanbio.com", ""],
      ["万泰生物", "wantai", "wantai.com", ""],
      ["康泰生物", "kangtai", "kangtai.com", ""],
      ["智飞生物", "zhifeishengwu", "zhifeishengwu.com", ""],
      ["复星医药", "fosunpharma", [
        { url: "fosunpharma.com", label: "复星医药" },
        { url: "fosun.com", label: "复星集团" }
      ], "集团站与上市子公司站分开"],
      ["恒瑞医药", "hengrui", "hengrui.com", ""],
      ["翰森制药", "hansoh", "hansoh.cn", ""],
      ["三生制药", "3sbio", "3sbio.com", ""],
      ["同方药业", "tongfang", "tongfang.com", ""],
      ["携程", "ctrip trip", [
        { url: "ctrip.com", label: "中国站" },
        { url: "trip.com", label: "国际站 Trip.com" }
      ], "国际站 trip.com 的内容、币种、客服与中国站分开"],
      ["去哪儿", "qunar", "qunar.com", ""],
      ["艺龙", "elong", "elong.com", ""],
      ["同程旅行", "ly tongcheng", "ly.com", ""],
      ["途牛", "tuniu", "tuniu.com", ""],
      ["马蜂窝", "mafengwo", "mafengwo.cn", ""],
      ["驴妈妈", "lvmama", "lvmama.com", ""],
      // 旧（2026-11-12）：huazhu.com 已 301 到 hworld.com
      // ['华住集团', 'huazhu', 'huazhu.com', ''],
      ["华住集团", "huazhu hworld", "hworld.com", "⚠️ 2026-11-21 实测：huazhu.com 301 到 hworld.com（集团英文品牌 H World 的新主域）"],
      ["锦江酒店", "jinjiang", [
        { url: "jinjiang.com", label: "锦江国际集团" },
        { url: "jinjianghotels.com", label: "锦江酒店" }
      ], "集团站与酒店业务站分开"],
      ["首旅集团", "btg", "btg.com.cn", ""],
      ["如家", "homeinns", "homeinns.com", ""],
      ["7 天酒店", "7daysinn", "7daysinn.com", ""],
      ["万豪", "marriott", "marriott.com", ""],
      ["希尔顿", "hilton", "hilton.com", ""],
      ["洲际", "ihg", "ihg.com", ""],
      ["雅高", "accor", "accor.com", ""],
      ["温德姆", "wyndham", "wyndham.com", ""],
      ["香格里拉", "shangri-la", "shangri-la.com", ""],
      ["凯宾斯基", "kempinski", "kempinski.com", ""],
      ["路易威登", "lv", "lv.com", ""],
      ["Visa", "visa", "visa.com", ""],
      ["万事达", "mastercard", "mastercard.cn", ""],
      ["贵州茅台", "moutai", "moutai.com.cn", ""],
      ["五粮液", "wuliangye", "wuliangye.com.cn", ""],
      ["泸州老窖", "luzhoulaojiao", "luzhoulaojiao.com", ""],
      ["洋河", "yanghe", "yanghe.com", ""],
      ["古井贡酒", "gujing", "gujing.com.cn", ""],
      ["剑南春", "jnc", "jnc.com.cn", ""],
      ["牛栏山", "niulanshan", "niulanshan.com.cn", ""],
      ["青岛啤酒", "tsingtao", [
        { url: "tsingtao.com.cn", label: "中国官网" },
        { url: "tsingtao.com", label: "英文官网（股份公司）" }
      ], "2026-11-21 实测两站标题不同（「青岛啤酒官方网站」/「Tsingtao Brewery Co.,Ltd.」）"],
      ["雪花啤酒", "snowbeer", "snowbeer.com.cn", ""],
      ["燕京啤酒", "yanjing", "yanjing.com.cn", ""],
      ["珠江啤酒", "zjbeer", "zjbeer.com", ""],
      ["可口可乐", "coca-cola", "coca-colacompany.com", "2026-11-21 实测 coca-cola.com 301 到 coca-colacompany.com（同一站的两个门牌，不单列）"],
      ["百事", "pepsi", [
        { url: "pepsi.com", label: "品牌官网" },
        { url: "pepsico.com", label: "百事公司" }
      ], "品牌站与百事公司（PepsiCo）集团站分开"],
      ["雀巢", "nestle", [
        { url: "nestle.com.cn", label: "雀巢中国" },
        { url: "nestle.com", label: "全球官网" }
      ], "⚠️ 2026-11-21 本机访问 nestle.com 被浏览器校验页拦截（403），站点本身正常"],
      ["伊利", "yili", "yili.com", ""],
      ["蒙牛", "mengniu", "mengniu.com", ""],
      ["旺旺", "want-want", "want-want.com", ""],
      ["康师傅", "masterkong", "masterkong.com.cn", ""],
      ["中粮", "cofco", "cofco.com", ""],
      ["农夫山泉", "nongfu-spring", "nongfu-spring.com", ""],
      ["娃哈哈", "wahaha", "wahaha.com", ""],
      ["统一企业", "uni-president", "uni-president.com", ""],
      ["光明乳业", "brightdairy", "brightdairy.com", ""],
      ["三元食品", "sanyuan", "sanyuan.com", ""],
      ["国家电影局", "cin", "cin.gov.cn", ""],
      ["住建部", "mohurd", "mohurd.gov.cn", ""],
      ["人社部", "mohrss", "mohrss.gov.cn", ""],
      ["财政部", "mof", "mof.gov.cn", ""],
      ["商务部", "mofcom", "mofcom.gov.cn", ""],
      ["发改委", "ndrc", "ndrc.gov.cn", ""],
      ["工信部", "miit", "miit.gov.cn", ""],
      ["市场监管总局", "samr", "samr.gov.cn", ""],
      ["海关总署", "customs", "customs.gov.cn", ""],
      ["税务总局", "tax", "tax.gov.cn", ""],
      ["IBM", "ibm", "ibm.com", ""],
      ["Intel", "intel", [
        { url: "intel.com", label: "全球官网" },
        { url: "intel.cn", label: "英特尔中国" }
      ], ""],
      ["AMD", "amd", "amd.com", "2026-11-21 实测 amd.com.cn 301 到 amd.com/zh-cn（同一站，不单列）"],
      ["英伟达", "nvidia", [
        { url: "nvidia.com", label: "全球官网" },
        { url: "nvidia.cn", label: "英伟达中国" }
      ], ""],
      ["LG", "lg", "lg.com", ""],
      ["索尼", "sony", [
        { url: "sony.com", label: "全球官网" },
        { url: "sony.com.cn", label: "索尼中国" }
      ], "sony.com.cn 标题为「索尼（中国）有限公司企业官网」"],
      ["松下", "panasonic", "panasonic.cn", ""],
      ["日立", "hitachi", "hitachi.com", ""],
      ["夏普", "sharp", "sharp.cn", ""],
      ["飞利浦", "philips", "philips.com.cn", "2026-11-21 实测 philips.com 301 到 philips.com.cn（中国站才是主域，全球站为 philips.com/global）"],
      ["博世", "bosch", [
        { url: "bosch.com", label: "全球官网" },
        { url: "bosch.com.cn", label: "博世中国" }
      ], "bosch.com.cn 标题为「主页 | 博世在中国」"],
      ["西门子", "siemens", "siemens.com", "2026-11-21 实测 siemens.com.cn 301 到 siemens.com/zh-cn（同一站，不单列）"],
      ["通用电气", "ge", "ge.com", ""],
      ["霍尼韦尔", "honeywell", "honeywell.com", ""],
      ["3M", "3m", "3m.com", ""],
      ["杜邦", "dupont", [
        { url: "dupont.com", label: "全球官网" },
        { url: "dupont.cn", label: "杜邦中国" }
      ], "dupont.cn 标题为「DuPont China 中国」"],
      ["巴斯夫", "basf", "basf.com", ""],
      ["拜耳", "bayer", [
        { url: "bayer.com", label: "全球官网" },
        { url: "bayer.com.cn", label: "拜耳中国" }
      ], ""],
      ["诺华", "novartis", [
        { url: "novartis.com", label: "全球官网" },
        { url: "novartis.com.cn", label: "诺华中国" }
      ], "novartis.com.cn 标题为「诺华集团中文官方网站」"],
      ["辉瑞", "pfizer", [
        { url: "pfizer.com", label: "全球官网" },
        { url: "pfizer.com.cn", label: "辉瑞中国" }
      ], ""],
      ["罗氏", "roche", "roche.com", ""],
      ["葛兰素史克", "gsk", "gsk.com", ""],
      ["强生", "jnj", [
        { url: "jnj.com", label: "全球官网" },
        { url: "jnj.com.cn", label: "强生中国" }
      ], "⚠️ 2026-11-21 本机取不到 jnj.com.cn 的标题（页面由 JS 渲染），域名与站点均存在"],
      ["联合利华", "unilever", [
        { url: "unilever.com", label: "全球官网" },
        { url: "unilever.com.cn", label: "联合利华中国" }
      ], "⚠️ 2026-11-21 本机访问 unilever.com.cn 返回 403（WAF 拦截），站点存在"],
      ["宝洁", "pg", [
        { url: "pg.com", label: "全球官网" },
        { url: "pg.com.cn", label: "宝洁中国" }
      ], ""],
      ["达能", "danone", [
        { url: "danone.com", label: "全球官网" },
        { url: "danone.com.cn", label: "达能中国" }
      ], "2026-11-21 实测 danone.com.cn 标题为「达能：知名跨国食品饮料公司」"],
      ["宜家", "ikea", [
        { url: "ikea.com", label: "全球官网" },
        { url: "ikea.cn", label: "宜家中国（含电商）" }
      ], "ikea.cn 为中国区官网兼官方商城，价格与配送只适用于中国内地"],
      ["家乐福", "carrefour", [
        { url: "carrefour.com", label: "全球官网" },
        { url: "carrefour.com.cn", label: "家乐福中国" }
      ], "⚠️ 2026-11-21 本机访问 carrefour.com.cn 返回 403（WAF 拦截），站点存在"],
      ["沃尔玛", "walmart", [
        { url: "walmart.com", label: "全球官网" },
        { url: "walmart.cn", label: "沃尔玛中国" }
      ], ""],
      ["麦德龙", "metro", "metro.com.cn", ""],
      ["欧尚", "auchan", "auchan.com", ""],
      ["大润发", "rt-mart", "rt-mart.com", "2026-11-21 实测 rt-mart.com.cn 与 rt-mart.com 标题一致（同一站，不单列）"],
      ["百胜", "yum", "yum.com", ""],
      ["肯德基", "kfc", "kfc.com.cn", ""],
      // 旧（2026-11-12）：mcd.com.cn 实测 NXDOMAIN（域名不存在）
      // ['麦当劳', 'mcd', 'mcd.com.cn', ''],
      ["麦当劳", "mcd mcdonalds", "mcdonalds.com.cn", "⚠️ 2026-11-21 实测：mcd.com.cn 为 NXDOMAIN（域名不存在）；麦当劳中国官网为 mcdonalds.com.cn；品牌词补 mcdonalds 才能让官方域名自己命中（mcd 在 mcdonalds 里会被字母边界挡住）"],
      ["星巴克", "starbucks", [
        { url: "starbucks.com.cn", label: "星巴克中国" },
        { url: "starbucks.com", label: "全球官网" }
      ], ""]
    ]],
    // ========== 平台与生态类 ==========
    ["平台与生态类", [
      ["Vercel", "vercel", "vercel.com", ""],
      ["Netlify", "netlify", "netlify.com", ""],
      ["Cloudflare", "cloudflare", [
        { url: "cloudflare.com", label: "全球官网" },
        { url: "cloudflare-cn.com", label: "中国区合作站" }
      ], "cloudflare-cn.com 为中国区合作运营站点（标题同为 Cloudflare），面向中国大陆的接入与备案咨询"],
      ["Render", "render", "render.com", ""],
      ["Heroku", "heroku", "heroku.com", ""],
      ["Replit", "replit", "replit.com", ""],
      ["Let's Encrypt", "letsencrypt", "letsencrypt.org", ""],
      ["DigiCert", "digicert", "digicert.com", ""],
      ["Sectigo", "sectigo", "sectigo.com", ""],
      ["GlobalSign", "globalsign", [
        { url: "globalsign.com", label: "全球官网" },
        { url: "globalsign.cn", label: "GlobalSign 中国" }
      ], ""],
      ["SSL.com", "ssl.com", "ssl.com", ""],
      ["Entrust", "entrust", "entrust.com", ""],
      ["GeoTrust", "geotrust", "geotrust.com", ""],
      ["Thawte", "thawte", "thawte.com", ""],
      ["VeriSign", "verisign", "verisign.com", ""],
      ["IdenTrust", "identrust", "identrust.com", ""],
      ["ZeroSSL", "zerossl", "zerossl.com", ""],
      ["hCaptcha", "hcaptcha", "hcaptcha.com", ""],
      ["reCAPTCHA", "recaptcha", "recaptcha.net", ""],
      ["Google 静态资源", "gstatic", "gstatic.com", "前端公共库"],
      ["Google API", "googleapis", "googleapis.com", "OAuth / 公共 API"],
      ["SilverFox Guard", "silverfoxguard", "silverfoxguard.dpdns.org", "项目自有分发页"],
      ["SilverFox Guard（主域）", "silverfoxguard.top", "silverfoxguard.top", "项目自有分发页"],
      // 旧（单域名，2026-11-12）：只显示 workbuddy.cn，CodeBuddy 那一半用户找不到入口
      // ['WorkBuddy', 'workbuddy', 'workbuddy.cn', 'WorkBuddy 官网'],
      // 新（2026-11-18）：同品牌两个官网，第二个是链接级（挂在 codebuddy.cn 的 /work/ 路径）
      ["WorkBuddy", "workbuddy", [
        "https://www.workbuddy.cn",
        "https://www.workbuddy.ai",
        { url: "https://cloud.tencent.com/product/workbuddy", label: "腾讯云产品页" },
        { url: "https://www.codebuddy.cn/work/", label: "CodeBuddy 站点" }
      ], "WorkBuddy 有两个官方入口：workbuddy.cn 主站与 codebuddy.cn/work/（同一产品的另一域名）"],
      ["凯德荣个人域", "cloud.gjhdr", "cloud.gjhdr.xyz", "个人开发者官方域"]
    ]],
    // ========== 用户反馈与个人站点类 ==========
    ["用户反馈与个人站点类", [
      ["个人站点", "technologyehco", "technologyehco.us.ci", "反馈确认加白"],
      ["个人站点（荔枝账本）", "lycheeledger", "lycheeledger.cn", "反馈确认加白"],
      ["个人站点（mcode）", "mcode.space", "0bcjstko9509h.space.mcode.cn", "反馈确认加白"],
      ["个人站点（mcode 2）", "mcode2.space", "uiso44xg1go9p.space.mcode.cn", "反馈确认加白"],
      ["个人站点（mcode 3）", "mcode3.space", "ae0kcokdy1z45.space.mcode.cn", "反馈确认加白"],
      ["个人站点（小麦）", "xiaomai.cc", "360.xiaomai.cc.cd", "反馈确认加白"],
      // 旧（2026-11-28）：与「办公与文档类」的希沃白板条目重复（品牌词同为 seewo），
      //   已合并到那条，站点里保留了本行的 d.seewo.com（教学终端页）。
      // ['希沃', 'seewo', 'd.seewo.com', '教学终端页'],
      ["8kmm", "8kmm", "8kmm.com", "反馈确认加白"],
      ["冰点文库", "bingdian", "bingdiancn.com", "反馈确认加白"],
      ["GeoGebra", "geogebra", "geogebra.org", "数学教学工具"],
      ["JimmyKing 个人站", "jimmyking", "gunsaw-level-codes.jimmyking.dev", "反馈确认加白"],
      ["机房管理助手", "jfglzs", "jfglzs.com", "反馈确认加白"],
      ["MCAPKS", "mcapks", "mcapks.net", "反馈确认加白"],
      ["木木地理", "mumu-dili", "mumu-dili.pages.dev", "个人教学站（Pages）"],
      ["视觉族", "shijuezu", "shijuezu.com", "反馈确认加白"],
      ["Sparanoid", "sparanoid", "sparanoid.com", "反馈确认加白"],
      ["SPES 科技", "spestech", "spestech.com", "反馈确认加白"],
      ["AdGuard 商店镜像", "rg-adguard", "store.rg-adguard.net", "第三方商店镜像（非 AdGuard 官方）"],
      ["卡饭论坛", "kafan", "bbs.kafan.cn", "安全软件社区"]
    ]]
  ];

  // src/data/blacklist-catalog.js
  var BLACKLIST_CATALOG = [
    ["恶意投递站", [
      ["仿冒下载站", "chrome-china.net appsl-360.com app-360weishi.com.cn deepvseek.com.cn qissmusic.com.cn ggfanyi.com", "仿 Chrome / 仿 360 / 仿 DeepSeek / 仿音乐平台 / 仿谷歌翻译"],
      ["载荷 CDN", "coreapps.cc oentvu8xii.com", "跳转分发 .zip 木马安装包 / 下载中转页"],
      ["APT-Q-27 C2", "jackadmin1.cn jackadmin2.cn jackadmin3.cn jackadmin4.cn jackadmin5.cn jackbank1.cn jackbank2.cn jackbank3.cn jackbank4.cn jackbank5.cn", "银行木马 C2 面板 / 欺诈页"],
      // 2026-12-25：补充仿冒常用服务域名 9 个（`*.cdn-deepseek.com.cn` 与其主域合并为一条
      //   `cdn-deepseek.com.cn`，子域由后缀匹配覆盖）；已核对与现有白名单 / 云端例外无冲突。
      ["仿冒常用服务（补充）", "cdn-deepseek.com.cn weixin-qq.com weixinqq.com dingtalk-login.com feishu-login.top todesk-download.xyz microsoft-update.top office365-verify.click tax-china.top", "仿冒 DeepSeek / 微信 / 钉钉 / 飞书 / ToDesk / 微软更新 / Office 365 / 税务"],
      // 2026-12-26：补充银狐专项 IOC 60 条（与既有内置 / 云端黑名单去重后）：
      //   · *.mlcrosoft.vip（41 条）/ *.mlcrosoft.my（6 条）/ *.mlcro.net（8 条）合并为 3 个后缀条目（覆盖全部子域）；
      //   · 证据参考：CNCERT「银狐」专项（四）2026-09-17、（五）2026-09-23、360 Netlab 2026-09-14、CNCERT 2026-05-22。
      // 2026-12-26 追加：同小项并入 13 条仿冒会议 / 办公 / 财税 / 网盘 / 聊天软件的已知恶意域名
      //   与 5 条载荷存储桶地址（去重后共 78 条）。
      ["银狐专项 IOC（补充）", "0akw8w.com ab.0orrw5re.com aceqqj.net amdyjl5.com binmit612.shop bz.bla6rbi.com cavuax.net dan.92ewi29wmjyrjlpg.com danpengit.com dd.kmsccedn.com djj.adzl86.com dyfmkr.net feiji22.vip gadad.bvndjx.cn gg-steelseries.com.cn gnkygm.net gtq.kmnx23dgf3.com hhfs.app939bet.com hongyun4.com ietfgq.net ikhhya.net ivgqqg.net jnkous.net kgxzgh.net lgtnfx.net lisyrf.net llfjmn.net lpnn.daeduckmulryu.com ltan7942.top lwuoys.net lzdusv.net mlcro.net mlcrosoft.my mlcrosoft.vip mqwuuc.net myy.xdexcn.com nf.dongnejangteo.com noah-relay.wotudj578.workers.dev noah-relay2.wotudj578.workers.dev org-bcut.com.cn ozz79u.com qmyrap.net rsoxq1lsqdf3fcmdug6exhguj43q9999.telawsuk5redsianxq1omiq9.claudfront.net rtjthgjnwetghf39.top sangbiao11.com sbyend523.shop sl.fo8kdhrj.com tmm.magentaias.com vaeth.cn vpconn.fit w1pf9.com womsz.com woyfc.com xat.tk9885.com xpn.5wjrsolhkxdkgicn.com xr95633.com xzb.bla6rbi.com ychsq.icu zhdywi.net zu.cmsiss.icu vauwjw.net cinskw.net hucgiu.net tp-tokeenpoken.cn ratezve.com qq-com.download tencent-meeting.org wps-office.net kingdee-finance.com yonyou-tax.com baidu-netdisk.org wechat-pc.download dingtalk-update.com omss.oss-cn-hangzhou.aliyuncs.com upitem.oss-cn-hangzhou.aliyuncs.com 1o2.oss-cn-beijing.aliyuncs.com 25o.oss-cn-beijing.aliyuncs.com 98o.oss-cn-beijing.aliyuncs.com", "仿冒 Microsoft（mlcrosoft.vip/.my、mlcro.net）/ CNCERT 控制端 / 360 投递链 / 仿冒下载站"]
    ]],
    ["钓鱼与恶意 AI 站", [
      ["仿冒 B 站", "net-bcutbilibili.com.cn", ""],
      ["恶意 AI 站", "chat.51mitu.com 108ai.com", "多次举报的 AI 钓鱼站"],
      ["随机子域投递", "88vyvwbt.qpefh.com abi04.8msg8.com es.wlygrowth.com", "随机子域投递 / C2 / 落地页"]
    ]],
    ["历史收录", [
      ["综合", "wy-mmusic.com.cn", "早期用户上报"]
    ]],
    // 2026-12-26：将 7039 条云端批量条目迁入内置黑名单（其中 3 条与其它内置小项重复，
    //   去重后新增 7036 条，按首字符分区存放）；云端名单不再承载这批条目。
    ["黑名单补充", [
      ["数字 / 符号", "01kqg-aw2.baijia.cfd 01xitong.com.cn 01xitong.hl.cn 04qtzg28qlesvcog.chronne-google.com.cn 0711fafa.oss-cn-hongkong.aliyuncs.com 09m3fr4xfzad5t5c.iclash.com.cn 0dt5tyo67zhaaxj3.chirome-google.com.cn 0i0m2t3xvhc7vun5.bqkuailian.com.cn 0inzq-aw2.baijia.cfd 0ycgy959rxrq7cmo.kuaillianpc.com.cn 1.cdn-feishu.com.cn 100.cdn-wps-wps.com.cn 1001tvs.hl.cn 10jqka-app.hl.cn 10jqka-f.com.cn 10jqka.hl.cn 115browser.com.cn 115browser.hl.cn 115cloud-pc.com.cn 115cloud-pc.hl.cn 115cloud-wp.com.cn 115cloud-wp.hl.cn 115cloud.hl.cn 115wangpan.com.cn 115wp.com.cn 115wp.hl.cn 115wpan.com.cn 115wpan.hl.cn 123pan.com.cn 123pan.hl.cn 13.cdn-wps-wps.com.cn 15.cdn-feishu.com.cn 15.cdn-kuaimiao.com.cn 156.247.51.11 15zbz72e564s8yy7.ok-shanlianvpn.com.cn 16.cdn-kuaimiao.com.cn 163lingxi.com.cn 163lingxi.hl.cn 163meeting.com.cn 163meeting.hl.cn 163music-ios.com.cn 163music-sos.com.cn 163music-vip.com.cn 163musicyl.com.cn 163musicyl.hl.cn 163uuyc.com.cn 163yun-music.com.cn 163yun-music.hl.cn 17.cdn-wps-wps.com.cn 17track-net.com.cn 17track-net.hl.cn 18m5mzkc9m84gcbl.kuailianhya.com.cn 18m5mzkc9m84gcbl.kuailiansha.com.cn 1ac2eo857q1ylf0i.kclash.com.cn 1cbje7kiyk.aa-qishuiyinle.com.cn 1gzf.com 1j2ua0b35nlg5pt6.cn 1j2ua0b35nlg5pt6.com.cn 1jllocp603l0d42j.apg-wps.com.cn 1neea9wwp85kjerg.apppc-clash.com.cn 1password.hl.cn 1pro.oss-cn-hongkong.aliyuncs.com 1shan.oss-cn-hongkong.aliyuncs.com 1t6hxpbm552m9p5g.apg-wps.com.cn 1xantiskrm8co63y.apd-wps.com.cn 2026qianniu.oss-cn-hongkong.aliyuncs.com 2026uuyuancheng.oss-cn-hongkong.aliyuncs.com 2066web.cdn-doubao.cn 21vae71953.cdn-protonvpn.com.cn 23.cdn-wps-wps.com.cn 2345-kantuwanga.com.cn 2345-kantuwangb.com.cn 2345-kantuwangc.com.cn 2345-kantuwangd.com.cn 2345-kantuwange.com.cn 2345-kantuwangf.com.cn 2345-kantuwangg.com.cn 2345-kantuwangh.com.cn 2345-kantuwangi.com.cn 2345-kantuwangj.com.cn 2345browser.com.cn 2345browserw.com.cn 2345browserw.hl.cn 2345hao.hl.cn 2345haoya.com.cn 2345haozip-pc.com.cn 2345haozip-pc.hl.cn 247support.com.cn 27.cdn-feishu.com.cn 29.cdn-feishu.com.cn 2bqvne7rjd.aj-qishuiyinle.com.cn 2mi7lhrz1nb50jfr.kuailiansha.com.cn 2raynapps.com.cn 2u9povsr085dtra9.ok-shanlianvpn.com.cn 3.cdn-feishu.com.cn 302.caizheng110.cn 33.cdn-wps-wps.com.cn 360-anquana.com.cn 360-anquanb.com.cn 360-anquanc.com.cn 360-anquand.com.cn 360-anquane.com.cn 360-anquanf.com.cn 360-anquang.com.cn 360-anquanh.com.cn 360-anquani.com.cn 360-anquanj.com.cn 360-chromea.com.cn 360-chromeb.com.cn 360-chromec.com.cn 360-chromed.com.cn 360-chromee.com.cn 360-chromef.com.cn 360-chromeg.com.cn 360-chromeh.com.cn 360-chromei.com.cn 360-chromej.com.cn 360-dashi.com.cn 360-zh.com.cn 360-zip.com.cn 360-zip.hl.cn 360aiwork.com.cn 360aiwork.hl.cn 360browser-jisu.hl.cn 360down.cn 360guanjia-cn.com.cn 360guanjia.com.cn 360jisu-pc.com.cn 360qudong-dashi.com.cn 360qudong-home.com.cn 360qudong-pc.com.cn 360qudong.com.cn 360software.com.cn 360suite.com.cn 360totalsecurity.com.cn 360totalsecurity.hl.cn 360weishi-360.cn 360weishi-360.com 360yasuo-360.com.cn 360yasuo-360.hl.cn 360zip.com.cn 360zip.hl.cn 36kr.hl.cn 37abcbrowser.com.cn 39.cdn-kuaimiao.com.cn 3dm-games.com.cn 3e2ejg8qu2omu2pp.chrmoie-google.com.cn 3iaofbfamw.kuailiansha.com.cn 3k1vaaamre.dclash.com.cn 3ogol4kmgge2o81u.kuailianlii.com.cn 3y0c8m.8mucu.chromeg-google.com.cn 47.76.62.83 4909764.cn 49eq3p0z0rxo9rx7.chirome-google.com.cn 4kdesk.com.cn 4kdesk.hl.cn 4p64ffru235khcnp.chrmoie-google.com.cn 4p64ffru235khcnp.cla-clash.com.cn 4p64ffru235khcnp.clashlive.com.cn 4tp7hy3wgssazld5.kuailianlii.com.cn 4tracking.com.cn 4tracking.hl.cn 5.cdn-feishu.com.cn 51jianli-moban.com.cn 51jianli-moban.hl.cn 51vvv.com.cn 52.cdn-wps-wps.com.cn 5217kpeiyy.chrsoe-google.com.cn 525hbvpboa8du2aj.chrmoze-google.com.cn 525hbvpboa8du2aj.clashklm.com.cn 54p5fjp49qyenoc9.kuailianlii.com.cn 55.cdn-feishu.com.cn 55.cdn-kuaimiao.com.cn 5aa2w4912mihnl7q.dx-clash.com.cn 5aicqzwvmc.chuansuoxvpn.com.cn 5cfcv8r2srm7pg2x.iclash.com.cn 5d7ve404uwa4b4xs.downloadtelegram.com.cn 5h3c9zz9g7d80t25.kuailianhya.com.cn 5sing-kugou.com.cn 5sing-kugou.hl.cn 5sings.com.cn 5sings.hl.cn 5singyc.com.cn 5singyc.hl.cn 5znbfbj5zp3zo91n.apf-wps.com.cn 61.cdn-wps-wps.com.cn 62.cdn-feishu.com.cn 63.cdn-feishu.com.cn 64qkbtaybkkl16g5.chrmoze-google.com.cn 65.cdn-feishu.com.cn 66.cdn-feishu.com.cn 677fc7cbocilkjcx.chrompe-google.com.cn 68-chat.com.cn 68-chatapp.com.cn 68-cn.cn 68chat-app.com.cn 68cn.hl.cn 6l7rraibtd.kuailianlii.com.cn 6qz2a.com 6yvc9akopi.kuaillianpc.com.cn 7-zip-faq.com.cn 7-zip-org.com.cn 7-zip-org.hl.cn 7-zip-sdk.com.cn 7-zip-us.com.cn 7-zip-us.hl.cn 7-zip-zh.cn 7-zip-zh.com.cn 7-zip-zh.hl.cn 7-zip.net.cn 70.cdn-dingtalk.com.cn 75.cdn-wps-wps.com.cn 75kgqszxwtw5l1eh.apd-wps.com.cn 77.cdn-kuaimiao.com.cn 7a5kod1dheya68e0.apj-wps.com.cn 7dauqtwgcc.cdn-kuaimiao.com.cn 7fpc.m3ptqyrr.baidu-i.com.cn 7n073qyyjc3rz4ir.kuaibholian.com.cn 7zf9tj1sli.ab-qishuiyinle.com.cn 7zip-cc.com.cn 7zip-cn.hl.cn 7zip-ct.com.cn 7zip-dev.com.cn 7zip-download.com.cn 7zip-download.hl.cn 7zip-gw.com.cn 7zip-jieya.com.cn 7zip-lab.com.cn 7zip-lab.hl.cn 7zip-pro.com.cn 7zip-soft.com.cn 7zip-soft.hl.cn 7zip-tool.com.cn 7zip-tools.com.cn 7zip-us.com.cn 7zip-us.hl.cn 7zip-zh.com.cn 8.cdn-kuaimiao.com.cn 81.cdn-feishu.com.cn 82.cdn-feishu.com.cn 82.cdn-wps-wps.com.cn 87.cdn-feishu.com.cn 8bdbac7ud7iq20ve.kuailiansha.com.cn 8itk5k-3n302ot5eo.store 8mucu.chromeg-google.com.cn 9.cdn-feishu.com.cn 90.cdn-sunlogin.com.cn 9070240gftwscm5v.kuailianvpp.com.cn 91.cdn-feishu.com.cn 91ajs.hl.cn 91ojs.com.cn 92.cdn-kuaimiao.com.cn 92.cdn-wps-wps.com.cn 95.cdn-feishu.com.cn 96.cdn-feishu.com.cn 97.cdn-kuaimiao.com.cn 99.cdn-feishu.com.cn 99ffqkb2g2r1hjvz.chromex-google.com.cn 9gwsmmamgf.kuailianwinpc.com.cn 9oj5svx8v8yp0whn.apg-wps.com.cn", "批量补充"],
      ["A–B 字母区", "a-antmessenger.com.cn a-beirui-xiangrikui.com.cn a-tengxun.com.cn a70ywvs35v.clashbest.com.cn aa-feishu.com.cn aa-qishuiyinle.com.cn aaaijiasu.oss-cn-hongkong.aliyuncs.com ab-jinshandazitong.com.cn ab-ludashi.com.cn ab-qishuiyinle.com.cn ab-qudongjingling.com.cn ab222.tos-cn-beijing.volces.com abc-sogou.com.cn abc-sougou.com.cn abdownloadmanager.com.cn abdownloadmanager.hl.cn abingxcafewq.oss-ap-northeast-2.aliyuncs.com about-instagram.com.cn ac-jinshandazitong.com.cn ac-processon.com.cn ac-qishuiyinle.com.cn ac-qudongjingling.com.cn acc-wps.com.cn access-microsoft.com.cn access-microsoft.hl.cn access-oft.com.cn accessoft.com.cn account.clashz.com.cn ad-qishuiyinle.com.cn adb-org.com.cn adb-org.hl.cn adblockplus.com.cn adblockplus.hl.cn adguard-ai.com.cn adguard.hl.cn admin.chromeo-google.com.cn adobe-ae.com.cn adobe-ae.hl.cn adobe-auditionw.com.cn adobe-illustrator.com.cn adobe-illustrator.hl.cn adobe-illustrators.com.cn adobe-illustrators.hl.cn adseo.com.cn adspawer.com.cn adspower-a.com.cn adspower-b.com.cn adspower-c.com.cn adspower-d.com.cn adspower-e.com.cn adspower-f.com.cn adspower-g.com.cn adspower-h.com.cn adspower-i.com.cn adspower-j.com.cn adspower-pc.com.cn adspower.hl.cn ae-qishuiyinle.com.cn aeacsv74zzd7x2hr.apf-wps.com.cn aegisub.org.cn af-qishuiyinle.com.cn afghd.oss-cn-hongkong.aliyuncs.com after-effects.com.cn after-effects.hl.cn ag-qishuiyinle.com.cn agt-wps.com.cn ah-qishuiyinle.com.cn ahagncn.kuaibholian.com.cn ahc-sogou.com.cn ai-drivergenius.com.cn ai-ldmnq.com.cn ai-qishuiyinle.com.cn ai-shanlianvpn.com.cn aiaisi.com.cn aibard123.com aifooler.com.cn aifooler.hl.cn aijiala.com.cn aijias.oss-cn-hongkong.aliyuncs.com aijiasu-ip.com.cn aijiasu-new.com.cn aijiasu-tw.com.cn aijiasu-vpn.com.cn aijiasu.com.cn aijiasucn.com.cn aijiasupc.com.cn aikit.hl.cn aimp-player.com.cn aimp-player.hl.cn aimpapp.com.cn aimpapp.hl.cn aiosign.com.cn aiosign.hl.cn aiqishui.com.cn aiqishui.hl.cn aiqiyi-a.com.cn aiqiyi-b.com.cn aiqiyi-c.com.cn aiqiyi-d.com.cn aiqiyi-e.com.cn aiqiyi-f.com.cn aiqiyi-g.com.cn aiqiyi-h.com.cn aiqiyi-i.com.cn aiqiyi-j.com.cn airflow.hclash.com.cn aisi-ab.com.cn aisi-cd.com.cn aisi-ef.com.cn aisi-gh.com.cn aisi-ij.com.cn aisi-kl.com.cn aisi-mn.com.cn aisi-op.com.cn aisi-qr.com.cn aisi-st.com.cn aisizhushau.com.cn aisizushou.hl.cn aisizushouvv.com.cn aitoolwang-live.com.cn aitoolwang.com.cn aj-qishuiyinle.com.cn ajkgicn.kuaibhplian.com.cn ajs-zh.com.cn ali-yundrive.com.cn ali-yundrive.hl.cn alibaba-cloud-azhi-oss.com alipang.com.cn alipang.hl.cn aliyunpan.hl.cn am-ludashi.com.cn amap-ditu.com.cn amap-ditu.hl.cn amd-adrenalin.com.cn amd-graphics.com.cn amd-radeon.com.cn amd-vivaldi.com.cn amddriver.com.cn amddriver.hl.cn an-wps-office.com.cn analytics.clashz.com.cn animiz-zh.com.cn animiz.hl.cn animlz.com.cn anjian-auto.com.cn anjian-auto.hl.cn anjian-down.com.cn anjian-intro.com.cn anjian-jingling.hl.cn anjian-my.com.cn anjian-robot.com.cn anjian-robot.hl.cn anjian-share.com.cn anjian-studio.com.cn anjian-world.com.cn anjianelf.hl.cn anjianjl.com anjianjl.com.cn anjianjl.hl.cn anjianpro.com.cn anjianroot.com.cn ant-messengerapp.com.cn ant-messengerr.com.cn antmessengerapp.com.cn antmessengercn.com.cn antmessengerr.com.cn antmessengerzh.com.cn any-deskcm.com.cn any-deskzh.com.cn anybesk.hl.cn anydesk-a.com anydesk-a.com.cn anydesk-b.com.cn anydesk-c.com.cn anydesk-cc.com.cn anydesk-cdn.com.cn anydesk-ch.com.cn anydesk-d.com.cn anydesk-e.com.cn anydesk-f.com.cn anydesk-free.com.cn anydesk-g.com.cn anydesk-h.com.cn anydesk-i.com.cn anydesk-j.com.cn anydesk-jvip.com.cn anydesk-org.com.cn anydesk-org.hl.cn anydesk-yc.hl.cn anydeskaps.com.cn anydeskch.com.cn anydeski.com.cn anydeskj.com.cn anydeskk-app.com.cn anydeskk.com.cn anydeskks.com.cn anydesknm.com.cn anydeskvv.com.cn anydeskweb.com.cn anydeskzh.com.cn anyijiasuqi.com.cn anyijiasuqi.hl.cn anyrecover.com.cn anyrecover.hl.cn aomeitech.com.cn aomeitech.hl.cn ap-dingdingg.com.cn ap-feishu.com.cn ap-quark.com.cn ap-signal.com.cn apd-wps.com.cn apeaksoft.com.cn apf-wps.com.cn apg-wps.com.cn aph-wps.com.cn api-todesk.com.cn api.chromeo-google.com.cn api2.hclash.com.cn apifox-hub.com.cn apifox.hl.cn apj-wps.com.cn apk-feji.com.cn apk.cn-firefoxs.com apk.cn-streamingtool.com apk.cn-ucbrowser.com apk.kugouyinyues.com apk.microsoft-edgew.com apk.qq-musics.com apkpure-net.com.cn apkpure.hl.cn apm-feiji.com.cn app-1330907142.cos.ap-hongkong.myqcloud.com app-ajs.com.cn app-alipan.com.cn app-antmessenger.com.cn app-blackmagicdesign.hl.cn app-clashverge.hl.cn app-dev.clashz.com.cn app-dgj.com.cn app-dinggding.com.cn app-dintalk.com.cn app-feishucn.com.cn app-hubstudio-cn.com.cn app-hubstudio.com.cn app-huojian.com.cn app-iloveimg.com.cn app-jianying.com.cn app-jinshan.com.cn app-km.com.cn app-kuai-lian.com.cn app-kuailian-pc.com.cn app-kugou.com.cn app-letsvpn.hl.cn app-meitu.com app-metamask.com.cn app-migu.hl.cn app-notion.com.cn app-novelfm.com.cn app-octobrowser-cn.cn app-openclaw.com.cn app-oray.hl.cn app-pinduoduo.com.cn app-prod.bqkuailian.com.cn app-protons.com.cn app-protonvpn.com.cn app-qishui-pc.com.cn app-qishui.hl.cn app-qqmusic.hl.cn app-quark.hl.cn app-retouchpics.hl.cn app-skype.com.cn app-store.hl.cn app-storeqq.com.cn app-sycm.com.cn app-test.chuansuohvpn.com.cn app-todesk-todesk.com.cn app-wegame.com.cn app-winfr.hl.cn app-xrkoray.com.cn app-youku.com.cn app-yy.com.cn app-zfeji.com.cn app-zifeiji.com.cn app.a-beirui-xiangrikui.com.cn app.aisi-mn.com.cn app.aisi-qr.com.cn app.b-beirui-xiangrikui.com.cn app.baidu-b.com.cn app.c-eyy.com.cn app.c-kuaimiao.com.cn app.chromeo-google.com.cn app.guoxuerongmei.top appcn-safew.com.cn appdownloadcn.cc appdsxws.xyz apppc-clash.com.cn apps-2345haozip.com.cn apps-360yasuo.com.cn apps-360yasuo.hl.cn apps-7-zip.com.cn apps-7zip.com.cn apps-antmessenger.com.cn apps-asus.com.cn apps-bandizip.com.cn apps-browser360.com.cn apps-chuangkit.com.cn apps-clahs.com.cn apps-cn-dingtalk.cn apps-dingdings.com.cn apps-dingtalkcn.com.cn apps-diskgenius.com.cn apps-drvsky.com.cn apps-drvskys.com.cn apps-emule.com.cn apps-firefox.hl.cn apps-ieway.com.cn apps-instagram.com.cn apps-jianlimoban.com.cn apps-jingmai.com.cn apps-jingmai.hl.cn apps-jushuitan.com.cn apps-kg.com.cn apps-kg.hl.cn apps-kingdee.com.cn apps-kuai-lian.hl.cn apps-kuaishou.com.cn apps-kugou.com.cn apps-kuwo.com.cn apps-ldmnqi.com.cn apps-lebo.com.cn apps-letsvpn.hl.cn apps-macrossoft-com-detail-9nksqgp7f2nh-hl-zh-cn.chaojiseo.cloud apps-maxthon.com.cn apps-memreduct.com.cn apps-microsoft.com.cn apps-microsoft.hl.cn apps-motrix.com.cn apps-onlineocr.com.cn apps-orayot.com.cn apps-processon.com.cn apps-qianniu.com.cn apps-qianniu.hl.cn apps-qqmusic.com.cn apps-qtfm.com.cn apps-quark.cn apps-radminvpn.com.cn apps-rapoo.com.cn apps-realvnc.com.cn apps-shanlianvpn.com.cn apps-taptap.com.cn apps-tbtool.com.cn apps-todeisk.com.cn apps-todesk-cn.com.cn apps-todesk-todesk.com.cn apps-wps-cn.com apps-zfeji.com.cn apps-zhibobanlv.com.cn apps.360yasuo.com apps.7-zips.com apps.cn-capcut.com apps.cn-firefoxs.com apps.cn-quarkx.com apps.cn-streamingtool.com apps.cn-ucbrowser.com apps.haozips.com apps.jushuitans.com apps.kugouyinyues.com apps.ludashis.com apps.microsoft-edgew.com apps.processons.com apps.qianniutb.com apps.qq-musics.com apps.qyweixins.com apps.weixinsrf.com apps.zh-diskgenius.com apps.zh-drvceo.com appstore-qq.hl.cn appstore.hl.cn apptfeiji.com.cn appx-wps.com appyunpan.com appzifeji.com.cn aps-quark.com.cn aps-zifji.com.cn apshanlian.com.cn arctime-org.com.cn arctime-org.hl.cn arctime.com.cn arctime.hl.cn as-dingding.com.cn as-feji.com.cn as-quark.com.cn as-safew.com.cn asklink-zh.com.cn asklink.hl.cn asteriskpassword.com.cn asteriskpassword.hl.cn asus-apps.com.cn asus-hub.com.cn asus-hub.hl.cn asus-rog.com.cn asus-support.com.cn asus-support.hl.cn asusdrive.hl.cn at-safew.com.cn atgqyweb.apj-wps.com.cn att-speedtest.com.cn au-anydesk.com.cn audacityi.cn audioconvert.com.cn audioconvert.hl.cn auth.hclash.com.cn autocad-app.com.cn autocad.hl.cn autoclickers.com.cn autoclickers.hl.cn autohot-key.com.cn autohotkey.hl.cn autohotkey.org.cn axkoe4b5twdwbciq.kuaibhalian.com.cn axkoe4b5twdwbciq.kuailiankli.com.cn ay-anydesk.com.cn b-protonvpn.com.cn b-tengxun.com.cn ba-tbtool.com.cn ba-tbtool.hl.cn bagkuailian.com.cn baidu-a.com.cn baidu-b.com.cn baidu-c.com.cn baidu-cn.com.cn baidu-d.com.cn baidu-e.com.cn baidu-f.com.cn baidu-g.com.cn baidu-h.com.cn baidu-i.com.cn baidu-ios.com.cn baidu-j.com.cn baidu-shurufa.com.cn baidu-shurufa.hl.cn baidu-sos.com.cn baidu-srf.hl.cn baidu-vip.com.cn baidu-wangpan.hl.cn baidu-wp.hl.cn baidu-yunpan.com.cn baidu-yunpan.hl.cn baidu-zip.com.cn baidufanyi-jvip.com.cn baidufanyivv.com.cn baidusrf.com.cn baijing-jsq.com.cn baijing-jsq.hl.cn baijingjsq-app.com.cn baijingjsq.com.cn baijingjsq.hl.cn baijingpc.com.cn baijingvpn.hl.cn baishasoft.com.cn baishasoft.hl.cn baiwang.hl.cn bakstotre.com banbicam.hl.cn bandi-soft.hl.cn bandi-zip.com bandi-zip.com.cn bandicam-a.com.cn bandicam-app.com.cn bandicam-app.hl.cn bandicam-b.com.cn bandicam-c.com.cn bandicam-d.com.cn bandicam-e.com.cn bandicam-f.com.cn bandicam-g.com.cn bandicam-h.com.cn bandicam-i.com.cn bandicam-j.com.cn bandicom.com.cn bandisoft-pro.com.cn bandisoft-tool.com.cn bandisoft.hl.cn bandisoft.org bandizip-bandizip-bandizip.com.cn bandizip-dl.com.cn bandizip-gw.com.cn bandizip-hk.com.cn bandizip-pc.com.cn bandizip-soft.com.cn bandizip-soft.hl.cn bandizip-tool.com.cn bandizip-web.com.cn bandizip.app bandizip.cc bandizip.org.cn bandizip365.com.cn bandizip365.hl.cn bandizipcn.cn bandizipzip.com.cn bank.bqkuailian.com.cn banmaapp.com.cn banmaapp.hl.cn baofengjh.com.cn baofengjh.hl.cn batterymaste-weero.com.cn batterymaste-weero.hl.cn bb-feishu.com.cn bbs-line.com.cn bbs-safew.com.cn bbs-sysceo.com.cn bbs-tbtool.com.cn bc-clash.com.cn bc4ssuigi32puf12.downloadtelegram.com.cn bcd-sougou.com.cn bcd-youdao.com.cn bd-jinshandazitong.com.cn bd-ludashi.com.cn bd-qudongjingling.com.cn bdshurufa.com.cn bdshurufa.hl.cn beaecv39xuqr06nt.kuailianngd.com.cn beiruixrk-jvip.com.cn beiruixrk.com.cn best-shanlianvpn.com.cn bestmogu.com.cn bestmogu.hl.cn bftrxweb.kuaibhilian.com.cn bhasuweb.aph-wps.com.cn biansuchilun.com.cn biansuchilun.hl.cn bilibilicom.com.cn bimi.chirome-google.com.cn bimobimos.com.cn bimobimos.hl.cn bingcpc.cc bingload.cyou bitbrowser-a.com.cn bitbrowser-b.com.cn bitbrowser-c.com.cn bitbrowser-cn.cyou bitbrowser-d.com.cn bitbrowser-e.com.cn bitbrowser-f.com.cn bitbrowser-g.com.cn bitbrowser-h.com.cn bitbrowser-i.com.cn bitbrowser-j.com.cn bitbrowser-jvip.com.cn bitbrowserch.com.cn bitcomet-en.com.cn bitcomet-zh.com.cn bitcomets.com.cn bitcomets.hl.cn bite-bte.com.cn bite-home.com.cn biteliulangqi.com.cn bitellqvv.com.cn bitepc.com.cn bitevliulanqi.com.cn bitezhiwen.hl.cn bitezhiwenapp.com.cn bittorrent.hl.cn bitwarden.hl.cn biubiu-vpn.com.cn biubiu001.hl.cn biubiujiasuqi.com.cn biubiujisuqi.com.cn bkuaialian.com.cn blackmagic-cn.com.cn blackmagic-pro.com.cn blackmagic-pro.hl.cn blackmagic-zh.com.cn blackmagicdesign-ai.com.cn blackmagicdesign-ai.hl.cn blackmagicdesign-cn.com.cn blackmagicdesign-cn.hl.cn blendercn.cn blg-wps.com.cn bms.hl.cn bmser.hl.cn bnr-bite.com.cn bnr-sogou.com.cn bnr-wps.com.cn bo-2345browser.com.cn boaxg6td7uf8a3hm.new-shanlianvpn.com.cn bodian-bd.com.cn bodian-bd.hl.cn bodian-kuwo.com.cn bodian-kuwo.hl.cn bodian-kw.com.cn bodian-kw.hl.cn bodian-music.com.cn bodian-music.hl.cn bodian-mv.com.cn bodian-mv.hl.cn bodian-pc.hl.cn bodian-yinyue.com.cn bodian-yinyue.hl.cn bodian-zh.com.cn bodiankuwo.com.cn bodianmusic.hl.cn bodianweb.com.cn bodianyinyue.hl.cn bodianyy.com.cn bootloader-boot.com.cn bootloader.hl.cn boss-zhipin.com.cn boxdrive.com.cn bozhongw.cn bqkuailian.com.cn br-xiangrikui.hl.cn brilliant-kuaishou.com.cn brilliant-kuaishou.hl.cn broary.com.cn brovei.com.cn brovei.hl.cn browser-firefox.hl.cn browser-microsoft.com.cn browser-microsoft.hl.cn browser-qq.cn browser-quark.com.cn browser-quark.hl.cn browser-quarkk.com.cn browser-quarkw.hl.cn browser-sogou.hl.cn browser-sougou.com.cn browser.hl.cn browser360.com.cn browsere-360.com.cn browserlenovo.com.cn browserlenovo.hl.cn browserqq-cn.hl.cn browserqq-zh.com.cn browserqq-zh.hl.cn browserqqw.hl.cn browserr-360.com.cn browserr-quark.com.cn browsers-360.com.cn browsers-qq.com.cn browsers-qq.hl.cn browsers360.com.cn browsers360.hl.cn brxiangrikui.com.cn brxrkoray.com.cn bshanlian.com.cn bt-a.com.cn bt-b.com.cn bt-c.com.cn bt-d.com.cn bt-e.com.cn bt-f.com.cn bt-g.com.cn bt-h.com.cn bt-i.com.cn bt-j.com.cn bucketxg222.oss-cn-hongkong.aliyuncs.com buildcores-3d.com.cn buildcores-3d.hl.cn buildcores.com.cn buildcores.hl.cn buildcores3d.com.cn buildcores3d.hl.cn bulkpictools.com.cn bulkpictools.hl.cn business-douyin.com.cn bvb2bopet4it2cm2.kuailianmin.com.cn bvkkuailian.com.cn byoakou2l46p2v3p.apd-wps.com.cn bzf-sogou.com.cn bzgkjweb.aph-wps.com.cn", "批量补充"],
      ["C 字母区", "c-km.com.cn c-tengxun.com.cn c9sstkkrawsgw4ri.kuaibhilian.com.cn ca-bandizip.com.cn ca-hongrong.com.cn ca-ludashi.com.cn cadkuaisu.com.cn calibre-ebook.com.cn calibre-ebook.hl.cn calibre.org.cn callmysoft.com.cn callmysoft.hl.cn camscanner.hl.cn camscanuer.com.cn canva-ai.hl.cn canva-apps.com.cn canva-apps.hl.cn canva-cn.com.cn canva-creator.com.cn canva-daily.com.cn canva-design.com.cn canva-design.hl.cn canva-hk.com.cn canva-kehua.com.cn canva-kh.hl.cn canva-me.hl.cn canva-zh.com.cn canvaart.com.cn canvadesign.com.cn canvadesign.hl.cn canvas-app.com.cn canvas-app.hl.cn canvaw.com capcut-app.com.cn capcut-app.hl.cn capcut-jianji.com.cn capcut-jianji.hl.cn capcut-pc.hl.cn capcut-pro.com.cn capcut-tips.com.cn capcut-tool.com.cn capcut-web.com.cn capcut-zen.com.cn capturaa.com catsxp.com.cn catsxp.hl.cn cc-bt.com.cn cc-guge.com.cn cc-km.com.cn cc-metamask.com.cn cc-mumumoniqi.com.cn cc-wsl.com.cn cc8ttkv35b.com ccleaner-pc.com.cn ccleaner-zh.com.cn ccleaner-zh.hl.cn ccleaner.hl.cn cd-jinshandazitong.com.cn cd-ludashi.com.cn cd-qudongjingling.com.cn cdn-bitbrower.com.cn cdn-dindin.com.cn cdn-dingtalk.com.cn cdn-eyy.com.cn cdn-feishu.com.cn cdn-haiwangchuhai.com.cn cdn-kuailian.com.cn cdn-kuaimiao.com.cn cdn-protonvpn.com.cn cdn-quickq.com.cn cdn-safew.com.cn cdn-signal.com.cn cdn-sogou.cn cdn-sunlogin.com.cn cdn-wps-wps.com.cn cdn-youdao.com.cn cdn.luogu.com.cn ce-ajs.com.cn ce-todesk.com.cn centbrowser.com.cn centbrowser.hl.cn ceo-qudong.com.cn ceo-zongcai.com.cn cewangsu.hl.cn cfgiaut.top cfjx.app cfwjqlrj.com.cn cfwjqlrj.hl.cn ch-ajs.com.cn ch-clash-pro.com.cn ch-dindin.com.cn ch-dinding.com.cn ch-dingdin.com.cn ch-douyin.com.cn ch-expressvpn.hl.cn ch-feji.com.cn ch-firefox.hl.cn ch-kuaimiao.hl.cn ch-kugou.com.cn ch-lightningxvpn-cn.com.cn ch-nordvpn.hl.cn ch-protonvpn.com.cn ch-quark.com.cn ch-santiao.com.cn ch-signai.com.cn ch-signal.com.cn ch-signal.hl.cn ch-sysceo.com.cn ch-tdoesk.com.cn ch-uu163163.com.cn ch-wps-office.com ch-xiang-rikui.com.cn ch-xiangrikui.hl.cn ch-xrk-oray.com.cn chajian-gogle.com.cn chajian-gologle.com.cn changba.hl.cn changbainc.com.cn changbanow.com.cn changdu-novel.com.cn changdu-novel.hl.cn changdu-novelfm.com.cn changdu-novelfm.hl.cn channelswxqq.com.cn channelswxqq.hl.cn chaojiseo.mom chdouyin.com.cn chirome-google.com.cn chopix.hl.cn chriome-google.com.cn chrmoee-google.com.cn chrmoie-google.com.cn chrmoze-google.com.cn chrms.club chroeme-google.com.cn chromea-google.com.cn chromee-360.hl.cn chromee-firefox.hl.cn chromee-qq.hl.cn chromee-quark.hl.cn chromee-quarkw.hl.cn chromee-sougouw.hl.cn chromee-uc.com.cn chromee-ziniao.com.cn chromee-ziniaow.com.cn chromee360.com.cn chromeg-google.com.cn chromei-google.com.cn chromeo-google.com.cn chromer-google.com.cn chromez-google.com.cn chrompe-google.com.cn chrsoe-google.com.cn chruvme.com chshp.cn chuangkits.com.cn chuangkits.hl.cn chuangkitw.com.cn chuangkitw.hl.cn chuangyi-chat.com.cn chuangyi-chat.hl.cn chuansuofvpn.com.cn chuansuohvpn.com.cn chuansuojvpn.com.cn chuansuokvpn.com.cn chuansuomn.com.cn chuansuomvn.com.cn chuansuomvpn.com.cn chuansuopn.com.cn chuansuopro.com.cn chuansuoqvpn.com.cn chuansuosvpn.com.cn chuansuotool.com.cn chuansuowvpn.com.cn chuansuoxvpn.com.cn chuansuozvpn.com.cn chunvtegg-1330917729.cos.ap-hongkong.myqcloud.com ci.aiqiyi-j.com.cn ci.aisi-mn.com.cn ci.aisi-qr.com.cn cibapc.com.cn cidianyoudao.hl.cn cili-cat.com.cn cililianjie.com.cn cililianjie.hl.cn cilimao.hl.cn cilisousuo.com.cn cilisousuo.hl.cn cip-cn-quickq.cn cip-cn-quickq.com.cn cipanqingli.com.cn cipanqingli.hl.cn circleci.bqkuailian.com.cn cl-clash.com.cn cl-clashzh.com.cn cl-quickq.com.cn cl-wps.cn clash-a.com.cn clash-ah.com.cn clash-aj.com.cn clash-ak.com.cn clash-app-org.com.cn clash-bao.com.cn clash-base.com.cn clash-best.hl.cn clash-cos.com.cn clash-cvv.com.cn clash-e.com.cn clash-for-pc.com.cn clash-game.com.cn clash-geek.com.cn clash-github-com.cn clash-github.hl.cn clash-githud.hl.cn clash-hc.com.cn clash-org-hl.com.cn clash-qq.com.cn clash-site.com.cn clash-stable.com.cn clash-verge-org.hl.cn clash-vertge.com.cn clash-vpn-com.cn clash-zh-verge.com.cn clashappduan.com clashbai.com.cn clashbest.com.cn clashblj.com.cn clashbox-verge.com.cn clashbox.com.cn clashcapps.com.cn clashcfa.com.cn clashday.com.cn clashdef.com.cn clashefg.com.cn clasheoj.com.cn clashfast.com.cn clashfc.com.cn clashfit.com.cn clashfoverge.com.cn clashfree.com.cn clashfx.com.cn clashghi.com.cn clashgo-verge.com.cn clashgw.com.cn clashh-app.com.cn clashh-zh.com.cn clashhdk.com.cn clashhelp.com.cn clashhij.com.cn clashhm.com.cn clashhub-verge.com.cn clashiosapp.com.cn clashklm.com.cn clashkx.com.cn clashlab-verge.com.cn clashlive.com.cn clashmax-verge.com.cn clashmax.com.cn clashmxp.com.cn clashn.com.cn clashnet-verge.com.cn clashnew.com.cn clashnop.com.cn clashnow-verge.com.cn clashnow.com.cn clashnra.com.cn clasho.com.cn clashofficial.com.cn clashofficiall.com.cn clashone-verge.com.cn clashp.com.cn clashpro-verge.com.cn clashqrs.com.cn clashqrz.com.cn clashr-vergect.com.cn clashr.com.cn clashrx.com.cn clashs-app.com.cn clashsapp.com.cn clashsgk.com.cn clashsite.com.cn clashso.com.cn clashsource.com.cn clashsource.hl.cn clashsources.com.cn clashspeed.com.cn clashsr.com.cn clasht.com.cn clashtm.com.cn clashv.com.cn clashve.com.cn clashverca.com.cn clashvercd.com.cn clashverce.com.cn clashvercf.com.cn clashvercg.com.cn clashverch.com.cn clashverci.com.cn clashvercj.com.cn clashverck.com.cn clashvercl.com.cn clashverco.com.cn clashvercp.com.cn clashvercq.com.cn clashvercr.com.cn clashvercs.com.cn clashverct.com.cn clashvercu.com.cn clashvercw.com.cn clashvercy.com.cn clashvercz.com.cn clashverge-a.com.cn clashverge-bn.com.cn clashverge-cvv.com.cn clashverge-dl.com.cn clashverge-e.com.cn clashverge-fj.com.cn clashverge-gx.com.cn clashverge-kt.com.cn clashverge-mh.com.cn clashverge-qp.com.cn clashverge-ry.com.cn clashverge-ui.com.cn clashverge-wiki.hl.cn clashverge-ww.com.cn clashverge-xs.com.cn clashverge-zw.com.cn clashverge.net clashvergeapp.hl.cn clashvergecn.net clashvergefc.com.cn clashvergefx.com.cn clashvergegw.com.cn clashvergehl.com.cn clashvergehm.com.cn clashvergekx.com.cn clashvergerx.com.cn clashvergesoft.com.cn clashvergesp.com.cn clashvergesr.com.cn clashvergetm.com.cn clashverve.com.cn clashvervi.com.cn clashvervo.com.cn clashvervp.com.cn clashvervq.com.cn clashvervr.com.cn clashvervt.com.cn clashvervu.com.cn clashvervw.com.cn clashvervy.com.cn clashvip.com.cn clashvtu.com.cn clashw.com.cn clashweb-verge.com.cn clashwep.com.cn clashwiki.com.cn clashwin.hl.cn clashwinapp.com.cn clashwl.com.cn clashy.com.cn clashywn.com.cn clashz.com.cn clashzhweb.com.cn clashznac.com.cn classh-apps.com.cn claude-ai.hl.cn clementine-player.com.cn client.hclash.com.cn clipchamp-ai.com.cn clipchamp-ai.hl.cn clipchamp-zh.com.cn clipchamp.hl.cn cloud-hikvision.com.cn cloud-onedrive.com.cn cloud-quick.link cloudmeeting.hl.cn cloudmeetingw.com.cn cm-ludashi.com.cn cm.b-beirui-xiangrikui.com.cn cmd-quickq.com.cn cn-1001tvs.com.cn cn-163music.com.cn cn-163music.hl.cn cn-1password.com.cn cn-2345haozip.com.cn cn-36kr.com.cn cn-68.cn cn-68.com.cn cn-7zip.hl.cn cn-adguard.com.cn cn-adguard.hl.cn cn-adobeacrobat.com.cn cn-affinity.com.cn cn-affinity.hl.cn cn-aikit.com.cn cn-asus.com.cn cn-baiwang.com.cn cn-bandi.com.cn cn-bandizipw.hl.cn cn-bitwarden.com.cn cn-blackmagicdesign.com.cn cn-capcut.hl.cn cn-capcuv.com.cn cn-capcuv.hl.cn cn-convertio.hl.cn cn-copy.com.cn cn-crystaldiskinfo.com.cn cn-dafenqi.com.cn cn-datarecovery.com.cn cn-ddelf.com.cn cn-deskpin.com.cn cn-dida365.com.cn cn-dinding.com.cn cn-dingtalka.com.cn cn-dintalk.com.cn cn-disktool.com.cn cn-docs.hl.cn cn-drawio.com.cn cn-drvceo.hl.cn cn-easeus.com.cn cn-edgeless.com.cn cn-ezviz.com.cn cn-fejis.com.cn cn-foobar2000.com.cn cn-foobar2000.hl.cn cn-foxitsoftware.com.cn cn-freeconvert.com.cn cn-freeconvert.hl.cn cn-godic.com.cn cn-haiwangchuhai.com.cn cn-hgs.com.cn cn-hongshouzhi.com.cn cn-hubstudio-cn.cn cn-hubstudio.com.cn cn-icloud.com.cn cn-ieway.hl.cn cn-ijianjiw.com.cn cn-iloveimg.com.cn cn-iloveimg.hl.cn cn-ilovepdf.com.cn cn-ilovepdf.hl.cn cn-imtokenn.com.cn cn-imusic.com.cn cn-iyunbiao.com.cn cn-jieyazj.com.cn cn-jingmai.hl.cn cn-kaspersky.com.cn cn-keepass.com.cn cn-kingdee.com.cn cn-km.com.cn cn-krita.com.cn cn-kugou.hl.cn cn-lastpass.com.cn cn-lebo.com.cn cn-letsvpn.hl.cn cn-liblibtv.com.cn cn-lightningxvpn-cn.com.cn cn-liuliangbao.com.cn cn-logitech.com.cn cn-luping.hl.cn cn-markdown.com.cn cn-markmap.com.cn cn-memreduct.com.cn cn-metamask.com.cn cn-miaoda.com.cn cn-microsoft-edge.com.cn cn-microsoftedge.com.cn cn-migumusic.com.cn cn-mingdao.com.cn cn-minitool.com.cn cn-myasus.com.cn cn-notion.com.cn cn-nvidia.hl.cn cn-obsproject.hl.cn cn-office.com.cn cn-openoffice.com.cn cn-pdf24.com.cn cn-pdfcreator.com.cn cn-pdfguru.com.cn cn-pdfguru.hl.cn cn-photokit.com.cn cn-photokit.hl.cn cn-photopea.com.cn cn-pinduoduo.com.cn cn-pinduoduo.hl.cn cn-qianniu.hl.cn cn-qianwen.com.cn cn-qishui.com cn-qudongceo.com.cn cn-qudongrensheng.com.cn cn-qudongrenshengs.com.cn cn-quickcq.com.cn cn-qyweixin.com.cn cn-rename.com.cn cn-rufus.com.cn cn-ryujinx.com.cn cn-sejda.com.cn cn-shadowrocket.com.cn cn-shanlianvpn.com.cn cn-shudaxia.com.cn cn-shujuwa.com.cn cn-smallpdf.com.cn cn-soft.com.cn cn-sogousrf.com.cn cn-spotify.hl.cn cn-sunlogin.hl.cn cn-superdata.hl.cn cn-support-hp.com.cn cn-sysceo.com.cn cn-tbtool.com.cn cn-tbtool.hl.cn cn-textin.com.cn cn-theworld.com.cn cn-tianruo.com.cn cn-tlxsoft.com.cn cn-todeks.com.cn cn-todessk.com.cn cn-ultraiso.com.cn cn-unispim.com.cn cn-ushareit.com.cn cn-utools.com.cn cn-v2ray.com.cn cn-vidu.com.cn cn-vika.com.cn cn-voidtools.com.cn cn-wangdian.com.cn cn-wangwang.com.cn cn-wechat.com.cn cn-wechat.hl.cn cn-weixinsrf.com.cn cn-wepe.com.cn cn-win-rar.com.cn cn-wisecleaner.com.cn cn-wisecleaner.hl.cn cn-wondershare.com.cn cn-workweixinw.com.cn cn-wps-offiice.com cn-wps-wpsoffice.com.cn cn-wsl.com.cn cn-xfxinghuo.com.cn cn-xiaohuojian.com cn-xiaoyizi.com.cn cn-ximalaya.com.cn cn-xitongzhijia.com.cn cn-xunfei.hl.cn cn-youku.hl.cn cn-yunge.com.cn cn-yxfile.com.cn cn-zfeji.com.cn cn-zhibobanlv.hl.cn cn.apd-wps.com.cn cn.apf-wps.com.cn cn.apg-wps.com.cn cn.apj-wps.com.cn cn.app-openclaw.com.cn cn.kuaibhalian.com.cn cn.kuaibhilian.com.cn cn.kuaibhplian.com.cn cn.kuaibhulian.com.cn cnjianying.com cnoffice-wps.com.cn cntelegram.com.cn cnuc.hl.cn cnyoudao.com.cn cnz-telegram.com.cn cnzifej.com.cn com-km.com.cn com-quark.com.cn company-wps.com.cn compress-2345.com.cn console.ai-shanlianvpn.com.cn consumer-chrome.com.cn consumer-chrome.hl.cn consumer-huawei.com.cn consumer-huawei.hl.cn convertia.com.cn convertio.com.cn copy.hl.cn corel-draw.com.cn corel-draw.hl.cn coreldraw-cad.com.cn coreldraw-cad.hl.cn coreldraw-cn.com.cn coreldraw-cn.hl.cn coreldraw.hl.cn cosystay.com.cn cpu-z-pro.com.cn cpu-z-pro.hl.cn cqudong.com.cn cr-line.com.cn crystal-disk-info.com.cn crystal-disk-info.hl.cn crystaldisk-cn.com.cn crystaldisk-info.com.cn crystaldisk-info.hl.cn crystaldisk-zh.com.cn crystaldiskinfo-ch.com.cn crystaldiskinfo-ch.hl.cn crystaldiskinfo.hl.cn crystaldiskinfo.org.cn crystaldiskmark.org.cn crystalmark-app.com.cn crystalmark-bench.com.cn crystalmark-disk.com.cn crystalmark-disk.hl.cn crystalmark-en.com.cn crystalmark-en.hl.cn crystalmark-io.com.cn crystalmark-io.hl.cn crystalmark-opt.com.cn cs-feiji.org.cn cs-todesk.com.cn cs.xz.682134.cc cutcap-editor.com.cn cutcap-editor.hl.cn cx-v2ray.com.cn cxgn.com.cn cyberghostjiasuq.com.cn cyberghostjiasuqi.com.cn cyberghostjiasuu.com.cn cyberghostvpn.com.cn cyberghostvpn.hl.cn", "批量补充"],
      ["D–E 字母区", "d-tengxun.com.cn d.sxsjxe.cn d70n7z7bjz.ad-qishuiyinle.com.cn d7n9crmyuvfabziq.kuailianlik.com.cn daf57wvhrakc8i7b.apf-wps.com.cn dafinciresolve.com.cn dafinciresolve.hl.cn dangbei-player.com.cn dangbei.hl.cn dangricj.cn daoke-gw.com.cn daoke-gw.hl.cn daoke-home.com.cn daokeydq.com.cn daokeydq.hl.cn daokeyuedu.com.cn daokeyuedu.hl.cn dashboard.ai-shanlianvpn.com.cn dashi-jvip.com.cn dashi-qudong.hl.cn dashi-w.com.cn data-diskgenius.com.cn data-recovery.hl.cn datarecovery.hl.cn dazitong-home.com.cn db-feiji.com.cn db.aisi-qr.com.cn dbxiaofeiji.com.cn dc-qudongzongcai.com.cn dc-sysceo.com.cn dc-sysceow.com.cn dcdjhf.oss-ap-southeast-3.aliyuncs.com dclash.com.cn dd-anydesk.com.cn dd-dindin.com.cn dd-dinding.com.cn ddltgsziv3.cla-clash.com.cn deep1.com.cn deepi.hl.cn deepl-a.com.cn deepl-ai.com.cn deepl-b.com.cn deepl-c.com.cn deepl-dl.com.cn deepl-e.com.cn deepl-e.hl.cn deepl-f.com.cn deepl-g.com.cn deepl-gw.hl.cn deepl-h.com.cn deepl-i.com.cn deepl-j.com.cn deepl-jvip.com.cn deepl-sgp.com.cn deepl-vip.com.cn deepl-vip1.com.cn deepl-vip2.com.cn deepl-vip3.com.cn deepl-vip4.com.cn deepl-vip5.com.cn deepl-y.hl.cn deepl.im deepl1.oss-cn-hongkong.aliyuncs.com deeplfanyi-vip.com.cn deeplfy.com.cn deepll.oss-cn-hongkong.aliyuncs.com deeplvv.com.cn deepseek-desktop.com.cn deepseek-en.com deepseek-seek.com.cn deepseek-v4.icu deepseekq.com deesv4.tos-cn-beijing.volces.com def-sougou.com.cn def-youdao.com.cn dell-qudong.com.cn dell-qudong.hl.cn desk-deepseek.com.cn deskpins-zh.com.cn deskpins-zh.hl.cn desktop-wps.com.cn detail-baidu.com.cn dev-c.org.cn dev.ai-shanlianvpn.com.cn dev2.hclash.com.cn developer-android.com.cn developer-android.hl.cn dewatermark.hl.cn df-game.com.cn dfafshui.oss-ap-southeast-1.aliyuncs.com dfanssp.com.cn dfi0proxfhuckxc0.n-clash.com.cn dgjerp.com.cn dgl-sogou.com.cn dianguanjia-app.com.cn dianguanjia-app.hl.cn dianxiaomi-apps.com.cn dianxiaomi-cn.com.cn dianxiaomi-erp.hl.cn dianxiaomi-gw.com.cn dianxiaomi-pc.com.cn dianxiaomi-zh.hl.cn dianzhiqianming.com.cn dianzhiqianming.hl.cn dida365-app.com.cn ding-cn-dingtalk.com.cn dingdin-one.com.cn dingding-dingtalk-cn.hl.cn dingding-dingtalk.com dingdingapp.cn dingdingas.com.cn dingdingch.com.cn dingdingcn.com.cn dingdingk.oss-cn-hongkong.aliyuncs.com dingdingnnt.com.cn dingdingzh.com.cn dingtalk-365.com.cn dingtalk-ap.com.cn dingtalk-au.com.cn dingtalk-ch.com.cn dingtalk-ding.cn dingtalk-one.com.cn dingtalk-zhs.com.cn dingtalkai.cc dingtalkapp.hl.cn dingtalklk.com.cn dingtalknt.com.cn dingzhtalk.com.cn disk-genius.com.cn disk-genius.hl.cn diskgenius-app.hl.cn diskgenius-cn.hl.cn diskgenius-com.com.cn diskgenius-com.hl.cn diskgenius-download.com.cn diskgenius-download.hl.cn diskgenius-exp.com.cn diskgenius-exp.hl.cn diskgenius-fix.com.cn diskgenius-free.com.cn diskgenius-free.hl.cn diskgenius-guide.com.cn diskgenius-pro.com.cn diskgenius-pro.hl.cn diskgenius-recovery.com.cn diskgenius-soft.hl.cn diskgenius-zh.com.cn diskgeniusclone.com.cn diskgeniusdisk.com.cn diskgeniusopt.com.cn disktool.hl.cn dism-zh.cn dist-os-ventoy.com dist-wps.com diworkj.com.cn diworkj.hl.cn dixiachengs.com.cn dixias.com.cn dj-deepl.com.cn dj97yyh.com.cn dk-anydesk.com.cn dk-tgdownload.com dl-canva.com.cn dl-firefox.hl.cn dl-firefoxs.com.cn dl-firefoxs.hl.cn dl-ieway.com.cn dl-loading.top dl-ludashi.com.cn dl-okx.com.cn dl-openclaw.com.cn dl-qishui.com.cn dl-quark.com.cn dl-quarkw.hl.cn dl-sogou.com.cn dl-sysceo.com.cn dl-tbtool.com.cn dl-todesk.com.cn dldl-file.one dlt-bite.com.cn dlt-sogou.com.cn dlt-wps.com.cn dlwincom.com dlworker.im dlworker.top dmarc.2345-kantuwangb.com.cn dmarc.2345-kantuwangi.com.cn dmarc.360-anquane.com.cn dmarc.360-chromed.com.cn dmarc.360-chromej.com.cn dmarc.aisi-ab.com.cn dmarc.ao-sougou.com.cn dmarc.apd-wps.com.cn dmarc.apf-wps.com.cn dmarc.apj-wps.com.cn dmarc.bagkuailian.com.cn dmarc.baidu-g.com.cn dmarc.bt-c.com.cn dmarc.chroime-google.com.cn dmarc.chuansuohvpn.com.cn dmarc.cl-clash.com.cn dmarc.clashv.com.cn dmarc.clashy.com.cn dmarc.kuaibhilian.com.cn dmarc.kuaiilianpc.com.cn dmarc.kuailianhya.com.cn dmarc.kuailiankao.com.cn dmarc.kuailianlik.com.cn dmarc.kuailianpcapp.com.cn dmarc.kuailianuai.com.cn dmarc.kuailianvpp.com.cn dmarc.kuailianxiu.com.cn dmarc.mm-wps.com.cn dmarc.n-clash.com.cn dmarc.ok-shanlianvpn.com.cn dmarc.okuailiani.com.cn dmarc.openclaw-pc.com.cn dmarc.openclaw-web.com.cn dmarc.openclawa-ai-ai.com.cn dmdi-inc.com dmweishi360.hl.cn dnweixindk.com.cn dnweixindk.hl.cn dobaosrf.com docs-python.com.cn docs-python.hl.cn docsfeishu.com.cn docsfeishu.hl.cn docstx.com.cn docstx.hl.cn domainkey.2345-kantuwangc.com.cn domainkey.2345-kantuwangd.com.cn domainkey.2345-kantuwangi.com.cn domainkey.360-anquanb.com.cn domainkey.360-anquanc.com.cn domainkey.360-anquang.com.cn domainkey.360-anquani.com.cn domainkey.360-chromei.com.cn domainkey.360-chromej.com.cn domainkey.adspower-g.com.cn domainkey.ai-shanlianvpn.com.cn domainkey.aiqiyi-b.com.cn domainkey.aiqiyi-h.com.cn domainkey.aisi-ab.com.cn domainkey.akuaialian.com.cn domainkey.ao-sougou.com.cn domainkey.apd-wps.com.cn domainkey.apf-wps.com.cn domainkey.apg-wps.com.cn domainkey.aph-wps.com.cn domainkey.baidu-b.com.cn domainkey.baidu-g.com.cn domainkey.baidu-h.com.cn domainkey.best-shanlianvpn.com.cn domainkey.bkuaialian.com.cn domainkey.bt-i.com.cn domainkey.cdn-feishu.com.cn domainkey.cdn-signal.com.cn domainkey.cdn-youdao.com.cn domainkey.chraime-google.com.cn domainkey.chrame-google.com.cn domainkey.chrmoee-google.com.cn domainkey.chrmoie-google.com.cn domainkey.chroeme-google.com.cn domainkey.chromex-google.com.cn domainkey.chromez-google.com.cn domainkey.chrsoe-google.com.cn domainkey.cl-clash.com.cn domainkey.cla-clash.com.cn domainkey.clash-aj.com.cn domainkey.clashbest.com.cn domainkey.clashday.com.cn domainkey.clashfree.com.cn domainkey.clashhelp.com.cn domainkey.clashlive.com.cn domainkey.clashp.com.cn domainkey.clashu.com.cn domainkey.clashw.com.cn domainkey.clashz.com.cn domainkey.kuaibhilian.com.cn domainkey.kuaibhplian.com.cn domainkey.kuaibhulian.com.cn domainkey.kuaiilianpc.com.cn domainkey.kuailiancda.com.cn domainkey.kuailianklu.com.cn domainkey.kuailianlai.com.cn domainkey.kuailianlii.com.cn domainkey.kuailianlik.com.cn domainkey.kuailianliu.com.cn domainkey.kuailiannna.com.cn domainkey.kuailianpcapk.com.cn domainkey.kuailianrea.com.cn domainkey.kuailiansha.com.cn domainkey.kuailianuai.com.cn domainkey.kuailianvvp.com.cn domainkey.kuailianwei.com.cn domainkey.kuailianxiu.com.cn domainkey.kuaillianpc.com.cn domainkey.m-clash.com.cn domainkey.mm-wps.com.cn domainkey.new-shanlianvpn.com.cn domainkey.nn-wps.com.cn domainkey.ok-shanlianvpn.com.cn domainkey.okuailiani.com.cn domainkey.openclaaw.com.cn domainkey.openclaw-app.com.cn domainkey.openclaw-pc.com.cn domainkey.openclaw-web.com.cn domainkey.openclawa-ai-ai.com.cn domainkey.openclawa.com.cn dosgbx9cc022ymlv.apd-wps.com.cn doubao-ap.com.cn doubao-fast.com.cn doubao-ime.com.cn doubao-ime.hl.cn doubao-key.com.cn doubao-shurufa.hl.cn doubao-srf.hl.cn doubao-z.com.cn doubaoai-ime.com.cn doubaoai-ime.hl.cn doubaosrf-doc.com.cn doubaosrf-fix.com.cn doubaosrf-prompt.com.cn doubaosrf.com.cn doubaosrf.hl.cn douyin-live.com.cn douyin-live.hl.cn douyinqf.com.cn douyinqf.hl.cn douyinwsy.com.cn douyinwsy.hl.cn douyu-zh.com.cn douyutv.hl.cn down-clash.com.cn down.360yasuo.com down.7-zips.com down.cn-capcut.com down.cn-firefoxs.com down.cn-quarkx.com down.cn-streamingtool.com down.cn-ucbrowser.com down.jushuitans.com down.kugouyinyues.com down.ludashis.com down.microsoft-edgew.com down.processons.com down.qianniutb.com down.qq-musics.com down.qyweixins.com down.zh-diskgenius.com down.zh-drivergenius.com down.zh-drvceo.com downlload-protonton.com.cn download-azhioss.com download-bt4-dingding.com.cn download-bts-dingding.com.cn download-dingg-ding-com.com.cn download-download-win.com.cn download-dowon-firefox.com.cn download-dowon-shalian-app.com.cn download-firefox.com.cn download-protonton.com.cn download-signall.com.cn download-sougou.com.cn download-web.cc download-web.net download-web.us download-www-clash-app.com.cn download-ziniao.com.cn download-ziniaow.com.cn downloadtelegram.com.cn dows.top dowsaw.top dragonkms.com.cn draw-io.com.cn draw-io.hl.cn draw-process.com.cn drawio.hl.cn drive-president.com drive-president.com.cn drive-president.hl.cn driver-asus.com.cn driver-asus.hl.cn driver-booster.com.cn driver-booster.hl.cn driver-genius.hl.cn driver-jingling.com.cn driver.weixinsrf.com driver.zh-drivergenius.com driver.zh-drvceo.com driverbooster.com.cn driverbooster.hl.cn driverceo.com.cn driverelf.com.cn driverelf.hl.cn drivergenius-app.hl.cn drivergenius-cc.com.cn drivergenius-find.com.cn drivergenius-hub.com.cn drivergenius-lab.com.cn drivergenius-life.com.cn drivergenius-scan.com.cn drivergenius-to.com.cn drivergenius-tool.com.cn drivergenius-zhuangji.com.cn drivergenius-zhuangjiw.com.cn drivergenius.com.cn drivergeniusweb.com.cn drivers-mydrivers.com.cn drivers-mydrivers.hl.cn drivers.hl.cn dropbox-cloud.com.cn drv-genius.com.cn drv-genius.hl.cn drv-sysceo.com.cn drvceo-dc.com.cn drvceo-dc.hl.cn drvceo-gw.com.cn drvceo-gw.hl.cn drvceo-hard.com.cn drvceo-life.com.cn drvceo-pack.com.cn drvceo-pc.com.cn drvceo-pe.com.cn drvceo-smart.com.cn drvceo-zh.com.cn drvceo.hl.cn drvceopc.com.cn ds-wps-com.cn dsvuxcn.apg-wps.com.cn dulidownload.com duoduoshangjia.com.cn duoduoshangjia.hl.cn duomike-a.com.cn duomike-b.com.cn duomike-c.com.cn duomike-d.com.cn duomike-e.com.cn duomike-f.com.cn duomike-g.com.cn duomike-h.com.cn duomike-i.com.cn duomike-j.com.cn dupilcatecleaner.hl.cn duplicatecieaner.com.cn dwd-wps.com.cn dxgte1ywfh.aiqiyi-d.com.cn dyjqd-zh.com.cn dyjqd.hl.cn dyqushui.com.cn dzh.hl.cn e-kuaimiao.com.cn e-tengxun.com.cn ea-clash.com.cn eadthjotjw.apg-wps.com.cn easeus.hl.cn eastmoney.hl.cn echonext.com.cn ecooc.com.cn ecpw5rxttoyj1ph5.kuaibhilian.com.cn edge-browser.com.cn edge-chromee.com.cn edge-chromee.hl.cn edge-microsoft.com.cn edge-microsoft.hl.cn edgeless.hl.cn edraw-soft.com.cn edraw-soft.hl.cn eedtxweb.kuaibhilian.com.cn eekuaimiao.com.cn ef-jinshandazitong.com.cn ef-ludashi.com.cn ef-qudongjingling.com.cn eg-jinshandazitong.com.cn eg-ludashi.com.cn eg-qudongjingling.com.cn eishu-o.com.cn eishu01.tos-cn-beijing.volces.com ejz1lp6r1vp3y6mb.clashefg.com.cn elegrdm.com.cn ems-tracking.com.cn emule-gratis.com.cn emule-project.com.cn emule-project.hl.cn en-anydesk.com.cn en-bandicam.com.cn en-drvsky.com.cn en-drvskyw.com.cn en-fdm.com.cn en-feishu.com.cn en-firefox.com.cn en-firefox.hl.cn en-ieway.com.cn en-miguvideo-web.com.cn en-mydrivers.com.cn en-mydriversw.com.cn en-quark.com.cn en-quark.hl.cn en-retouchpics.com.cn en-tbtool.com.cn en-todesk.com.cn endnotei.cn enigma-jvip.com.cn enigmaka.com.cn enigmvvv.com.cn enrzzbaidu.24vv.cn epub-reader.com.cn epub-reader.hl.cn epub.hl.cn epubreader.com.cn eqdrxkfp8i.kuailianlik.com.cn ernxiaol.com.cn ernxiaoliao.com.cn ernxiaoliaovv.com.cn erp-dgjapp.com.cn erp-dgjapp.hl.cn erxvvc57kjdcxprq.kk-wps.com.cn eset-nod32.com.cn eset-nod32.hl.cn eset-software.com.cn eset-software.hl.cn eset.hl.cn esetnod32.com.cn esetnod32.hl.cn ev-luping.com.cn evcapture.com.cn evcapture.hl.cn everthing.com.cn everthing.net.cn everythingk.cn evrecorder.com.cn eweadn-drive.com.cn eweadn-drive.hl.cn eweadn.com.cn eweadn.hl.cn explore-wps.com.cn explore-wps.hl.cn exprassvpn.com.cn exprassvpn.hl.cn expreessvpn.com.cn express-vpn.com.cn expressvpnn.com.cn expressvpns.com.cn expressvpnzh.com.cn ey-quickq.com.cn eyy-jvip.com.cn eyy25o.hl.cn ezenhancer-ai.com.cn ezenhancer-ai.hl.cn ezremove-ai.hl.cn ezremove.hl.cn ezremoveai.hl.cn ezviz.hl.cn ezyzip.com.cn", "批量补充"],
      ["F–G 字母区", "f-droid.com.cn f-tengxun.com.cn f2w5d78yje.bc-clash.com.cn fabatgixq53vcg1y.chirome-google.com.cn facebovv.com.cn facebvok-jvip.com.cn facevv.com.cn fangb-youdao.com.cn fangd-youdao.com.cn fangf-youdao.com.cn fangg-youdao.com.cn fangk-youdao.com.cn fangm-youdao.com.cn fangp-youdao.com.cn fangq-youdao.com.cn fangv-youdao.com.cn fangz-youdao.com.cn fanqiechangting.com.cn fanqiechangting.hl.cn fanqiexitong.com.cn fanqiexitong.hl.cn fanyi-yozdao.com fanyi1234.com.cn fanyi1234.hl.cn fanyiqi.com.cn fanyiyaudao.com.cn fanyiyaudao.hl.cn fartinet.com.cn fartinet.hl.cn fastboot-zh.com.cn fastboot.hl.cn fastestvpn.com.cn fastestvpn.hl.cn fastyinghu.com.cn fastyinghu.hl.cn fc-clash.com.cn fccra.org.cn fdj-wps.com.cn fedevelop.cn feiji-app.com.cn feiji-cn.com.cn feiji-tgwe.com.cn feiji-top.com.cn feijipa.com feijivip.com.cn feijiyu.com feijizh.com.cn feiniao-pc.com.cn feiniaojiasuqi.com.cn feishu-ap.com.cn feishu-en.com.cn feishu-fu.com.cn feishu-win.com.cn feishu01.tos-cn-beijing.volces.com feishuae.com.cn feishuaily.com.cn feishuaily.hl.cn feishuan.com.cn feishuapp.hl.cn feishuas.com.cn feishuch.com.cn feishugw.com.cn feishuhy.com.cn feishuhy.hl.cn feishulark.com.cn feishulark.hl.cn feishuuu.com.cn feisuovpn.com.cn feisuovpnm.com.cn feisuovpnn.com.cn feisuovpntool.com.cn feisuovpnw.com.cn feiyangpdf.com.cn feiyangpdf.hl.cn feji-hl.com.cn feji-to.com.cn feji-wen.com.cn fejiac.com.cn fejigw.com.cn fejiiapp.com.cn fejiims.com.cn fejiip.com.cn fejips.com.cn fejiweb.com.cn fejixz.com.cn fejizi.com.cn fengsutb.com.cn fengsutb.hl.cn fezhx.com ffmpeg-zh.cn fh-feishu.com.cn fh-jinshandazitong.com.cn fh-ludashi.com.cn fh-qudongjingling.com.cn fhbkuailian.com.cn filezilla-zh.com filezillacn.com filmoraw.hl.cn firefox-addons.com.cn firefox-apps.hl.cn firefox-cc.com.cn firefox-chromee.hl.cn firefox-color.com.cn firefox-ct.com.cn firefox-dl.com.cn firefox-download.com.cn firefox-en.com.cn firefox-esr.com.cn firefox-fox.com.cn firefox-gw.com.cn firefox-hub.com.cn firefox-ie.com.cn firefox-ie.hl.cn firefox-io.com.cn firefox-mozilla.hl.cn firefox-pc.hl.cn firefox-privacy.com.cn firefox-profiler.com.cn firefox-secure.com.cn firefox-tips.com.cn firefox-usa.com.cn firefox-web.hl.cn firefox-xp.com.cn firefox-zhtw.com.cn firefox-zhtw.hl.cn firefoxapp.com.cn firefoxchromee.com.cn firefoxchromee.hl.cn firefoxfast.com.cn firefoxllq.com.cn firefoxllq.hl.cn firefoxmozilla.com.cn firefoxzh.com.cn firpe.com.cn firpe.hl.cn fj-360drive.com.cn fj-360drive.hl.cn fj-anjian.com.cn fj-anjian.hl.cn fj-asus.com.cn fj-asus.hl.cn fj-blackmagicdesign.com.cn fj-blackmagicdesign.hl.cn fj-curseforge.com.cn fj-curseforge.hl.cn fj-dabaicai.com.cn fj-dabaicai.hl.cn fj-drvsky.com.cn fj-drvsky.hl.cn fj-feji.com.cn fj-firefox.com.cn fj-firefox.hl.cn fj-hpsupport.com.cn fj-hpsupport.hl.cn fj-huifuzhinan.com.cn fj-huifuzhinan.hl.cn fj-kuaishou.com.cn fj-kuaishou.hl.cn fj-letsview.com.cn fj-letsview.hl.cn fj-logitech.com.cn fj-logitech.hl.cn fj-ludashi.com.cn fj-ludashi.hl.cn fj-lvchaupn.com.cn fj-lvchaupn.hl.cn fj-maicong.com.cn fj-maicong.hl.cn fj-mydrivers.com.cn fj-mydrivers.hl.cn fj-nvidia.com.cn fj-nvidia.hl.cn fj-qishuimusic.com.cn fj-qishuimusic.hl.cn fj-quark.com.cn fj-quark.hl.cn fj-qudongrs.com.cn fj-qudongrs.hl.cn fj-rapoo.com.cn fj-rapoo.hl.cn fj-sysceo.com.cn fj-sysceo.hl.cn fj-wondershare.com.cn fj-wondershare.hl.cn fjn-bite.com.cn fjn-sogou.com.cn fjn-wps.com.cn flashbrowser.com.cn flashbrowser.hl.cn floorp.com.cn flowai.hl.cn flowoi.com.cn flowos.hl.cn flowoss.com.cn flstudios.hl.cn fluxdown.com.cn fly-todesk.com.cn flypy.com.cn flypy.hl.cn fnik75tv.com fnjsdownload.xyz focuskv.com.cn focusky.hl.cn fonger.com.cn fonger.hl.cn foobar-2000.com.cn foobar-2000.hl.cn foobars2000.com.cn foobars2000.hl.cn foxit-apps.com.cn foxit-pdf.com.cn foxit-reader.com.cn foxit-reader.hl.cn foxit-software.com.cn foxitapp.com.cn foxitapp.hl.cn foxitapps.com.cn foxitapps.hl.cn foxiteditor.hl.cn foxitpdf.hl.cn foxitread.com.cn foxitreader-pdf.com.cn foxitsoftware.hl.cn fpstester.com.cn fpstester.hl.cn free-download-manager.com.cn free-download-manager.hl.cn free-vpn.com.cn freecad-zh.cn freedownloadmanager.com.cn freedownloadmanager.hl.cn freemapp.com.cn freemind.org.cn freevpnapp.com.cn fsjdy.hl.cn ftp.aisi-mn.com.cn futunn.hl.cn fuxin-soft.com.cn fuxinsoft-cn.com.cn fuxinsoft-pdf.com.cn fx-clash.com.cn fx-quickq.com.cn fyk2jdzx4k.apf-wps.com.cn g-jushuitan.com.cn g-tengxun.com.cn g507pkhwainz9xxy.kuailiancda.com.cn g68x18mvicxpy8ae.kuaibhplian.com.cn g7ugu3.oss-ap-southeast-1.aliyuncs.com gai-tbool.com.cn game-houtai2.com.cn gaming-logitechg.com.cn gaomes.com.cn gas2026.oss-ap-southeast-1.aliyuncs.com gateway.aiqiyi-a.com.cn gateway.aiqiyi-f.com.cn gateway.aisi-mn.com.cn gateway.baidu-b.com.cn gateway.iclash.com.cn gbs91qmpxeoxnn7l.kuailianlik.com.cn geek-uninstaller.com.cn geek-uninstaller.hl.cn geeks-uninstaller.com.cn geeks-uninstaller.hl.cn geekuninstalier.com.cn geekuninstalier.hl.cn geekuninstaller.hl.cn geekuninstaller.org.cn geforce-now.com.cn geforce-now.hl.cn geforce-nows.hl.cn geforce.hl.cn geforcew.hl.cn gehie246.com geili-vpn.com.cn geilijiasu.com.cn geilijiasuqi.com.cn geilijsq.com.cn geilijsq.hl.cn geilivpn.com.cn geilivpn.hl.cn genius-driver.com.cn genius-driver.hl.cn ges28yu5.com get-adobe.com.cn get-adobe.hl.cn get-taptap.com.cn getquicker.hl.cn getqulcker.com.cn gf-bandizip.hl.cn gf-brxrkoray.com.cn gf-clahs.com.cn gf-clash-clash.hl.cn gf-clashverge.com.cn gf-clashverge.hl.cn gf-drvceo.com.cn gf-hubstudio.com.cn gf-huorongwin.com.cn gf-kuailian.hl.cn gf-ldmnq.com.cn gf-letsvpn.hl.cn gf-nord-vpn.hl.cn gf-protonvpn.com.cn gf-qishuiapp.com.cn gf-quarkai.com.cn gf-qudongzongcai.com.cn gf-signai.com.cn gf-signal.hl.cn gf-sunlogin.com.cn gf-todesk-hl.cn gf-xiangrikui.com.cn gf-ziniao.com.cn gfclash-verge.com.cn gfquickq.com.cn gftodesk.com.cn ggchrome.com.cn ggditu-jvip.com.cn gh-jinshandazitong.com.cn gh-ludashi.com.cn gh-qudongjingling.com.cn ghi-sougou.com.cn ghi-youdao.com.cn ghost-org.com.cn ghost-org.hl.cn ghub-logitech.com.cn ghub-logitech.hl.cn gi-ludashi.com.cn gi-qudongjingling.com.cn gimp.hl.cn gimppp.com gitmind.com.cn gitmind.hl.cn gmailpc.com gn-km.com.cn gnrrn2821.com go-firefox.com.cn go-shanlianvpn.com.cn go-wegame.hl.cn gob-google.com.cn godic.hl.cn gomlab.com.cn googefanyi.hl.cn google-chrome-en.com.cn google-fanyi-a.com.cn google-fanyi-b.com.cn google-fanyi-c.com.cn google-fanyi-d.com.cn google-fanyi-e.com.cn google-fanyi-f.com.cn google-fanyi-g.com.cn google-fanyi-h.com.cn google-fanyi-i.com.cn google-fanyi-j.com.cn google-shurufa.com.cn google-support.com.cn google-support.hl.cn google-translate.hl.cn googleaccount.com.cn googledrive.hl.cn googlefanyi.hl.cn goow.oss-ap-southeast-1.aliyuncs.com gop-google.com.cn gotodesk.com.cn goujijiasu.com.cn goujijiasuqi.com.cn goujijs.com.cn goujip.com.cn goujipro.com.cn goujitool.com.cn gov-google.com.cn gova-cbic.com govhk-ird.com govmy-hasil.com govsg-iras.com govxj-iras.com gox-google.com.cn goy-google.com.cn gps-coordinates.com.cn gps-coordinates.hl.cn gps-maps.com.cn gps-tracker.com.cn gpu-cn.cn gpu-z-zh.cn gpu-z.cc gpu-z.org.cn grafana.bqkuailian.com.cn gtd-dida365.com.cn guanjiaa-qq.com guanjiaa-qq.com.cn guanjiaa-qq.hl.cn gugedituvv.com.cn gugedituxx.com.cn gugellq-jvip.com.cn gugellqvv.com.cn gw-2345haozip.com.cn gw-7zip.com.cn gw-asus.com.cn gw-bandicam.com.cn gw-bandizip.com.cn gw-bitcomet.com.cn gw-bodian.com.cn gw-clash.com.cn gw-ddelf.com.cn gw-deepl.hl.cn gw-dingdingw.com.cn gw-douyu.com.cn gw-drivergenius.com.cn gw-drvceo.com.cn gw-drvceo.hl.cn gw-dyjqd.com.cn gw-firefox.com.cn gw-firefox.hl.cn gw-huorong.com.cn gw-ieway.com.cn gw-imusic.com.cn gw-jianlimoban.com.cn gw-kaspersky.com.cn gw-kuaishou.com.cn gw-ludashiw.com.cn gw-memreduct.com.cn gw-migu.com.cn gw-nvidia.hl.cn gw-obsproject.com.cn gw-openclaw.com.cn gw-pinduoduo.com.cn gw-potplayer.com.cn gw-processon.com.cn gw-processon.hl.cn gw-qianniu.com.cn gw-qishui.com.cn gw-qiyou.com.cn gw-qqmusic.com.cn gw-quark.hl.cn gw-rapoo.com.cn gw-remove.com.cn gw-retouchpics.com.cn gw-sogou.com.cn gw-steam.com.cn gw-sysceo.com.cn gw-taptap.com.cn gw-tbtool.com.cn gw-todesk.hl.cn gw-todessk.com.cn gw-winrar.com.cn gw-wpsw.hl.cn gw-xunfeisrf.com.cn gwzd.cn gx-clash.com.cn gxv-bite.com.cn gxv-sogou.com.cn gxv-wps.com.cn", "批量补充"],
      ["H–J 字母区", "h-tengxun.com.cn h-todesk.com.cn h0sfcw72au.kuaibhilian.com.cn h8sm97f7dgbhnhfd.hclash.com.cn haitun-new.com.cn haitun-vpn.com.cn haitun.space haiwanga.com.cn haiwangb.com.cn haiwangc.com.cn haiwangchuhai1.com.cn haiwangchuhaivv.com.cn haiwangd.com.cn haiwange.com.cn haiwangf.com.cn haiwangg.com.cn haiwangh.com.cn haiwangi.com.cn haiwangj.com.cn haiwengapp.com.cn haiwengapps.com.cn haiyitong1.com.cn haiyitongvv.com.cn hallogpt1.com.cn hallogptvv.com.cn hanboshi.hl.cn hanboshizj.com.cn handbrakee.cn hanlianapp.com.cn hao-zip.com.cn hao-zip.hl.cn haoshitong.com.cn haoshitong.hl.cn haozip-2345.com.cn haozip-2345.hl.cn haozip-daily.com.cn haozip-dl.com.cn haozip-easy.com.cn haozip-fast.com.cn haozip-fix.com.cn haozip-free.com.cn haozip-free.hl.cn haozip-hub.com.cn haozip-pc.com.cn haozip-soft.com.cn haozip-soft.hl.cn haozip-studio.com.cn haozipcc.com.cn haozipcc.hl.cn haozips-2345.com.cn haozips-2345.hl.cn haozips.com hazirsablon.com hc-logitech.com.cn hclash.com.cn hclashverge.com.cn heihe-pc.com.cn heisha.hl.cn heishazj.com.cn helium-web.com.cn helium-web.hl.cn heliumw.com.cn heliumw.hl.cn hellagpt.com.cn hellagpt.hl.cn hellaword.com.cn hellaword.hl.cn hello-vip1.com.cn hello-vip2.com.cn hello-vip3.com.cn hello-vip4.com.cn hello-vip5.com.cn hellogpt-bn.com.cn hellogpt-gx.com.cn hellogpt-jvip.com.cn hellogpt-kt.com.cn hellogpt-mh.com.cn hellogpt-nw.com.cn hellogpt-qp.com.cn hellogpt-tp.com.cn hellogpt-vj.com.cn hellogpt-zb.com.cn hellogpt-zw.com.cn hellotik.com.cn hellotik.hl.cn helloword-jvip.com.cn helloword1.com.cn hellowordcn.com.cn hellowordd.com.cn hellowordl.com.cn hellowordn.com.cn hellowordu.com.cn hellowordvv.com.cn helloworld-abc.com.cn helloworld-bcd.com.cn helloworld-def.com.cn helloworld-ghi.com.cn helloworld-jkl.com.cn helloworld-mno.com.cn helloworld-pqr.com.cn helloworld-stu.com.cn helloworld-vip.com.cn helloworld-vwx.com.cn helloworld-yza.com.cn helpsupport.com.cn henghengmao1.com.cn henghengmvv.com.cn hetunpc.com.cn heukmsactivator.com.cn heukmsactivator.hl.cn hg-clash.com.cn hgs.hl.cn hgsluping.com.cn hh-firefox.hl.cn hh-i4.com.cn hh-tele.com.cn hi-shanlianvpn.com.cn hi-todesk.com.cn hiddifyi.com.cn hiddifyn.com.cn hiddifyy.com.cn higeshi.hl.cn hikvision-hk.com.cn hikvision-hk.hl.cn hikvision-products.com.cn hikvision-tech.com.cn hikvision-tw.com.cn hikvision-tw.hl.cn hikvision-web.com.cn hikvision-web.hl.cn hikvision-ws.com.cn hikvision-ws.hl.cn hikvision-zh.com.cn hikvision-zh.hl.cn hileiting.hl.cn hj-clash.com.cn hk-clash.com.cn hk-jinshandazitong.com.cn hk-ludashi.com.cn hk-qudongjingling.com.cn hkl-kuailian.com.cn hl-adspower.com.cn hl-anydesk.com.cn hl-brxrkoray.com.cn hl-clash-clash.hl.cn hl-clashvergei.com.cn hl-deepl.com.cn hl-express-vpn.com.cn hl-feishu.com.cn hl-i4.com.cn hl-kuailian.hl.cn hl-leidian.hl.cn hl-letsvpn.hl.cn hl-nordvpn.com.cn hl-quark.com.cn hl-santiao.com.cn hl-sunlogin.hl.cn hl-sunlogoray.com.cn hl-todeks.com.cn hl-todeski.com.cn hl-uuyc.com.cn hl-xunlei.com.cn hlquickq.com.cn hmluecn.kuaibhplian.com.cn hntqcw.cn hollylovseth.com honeyview.cn hosts-file.com.cn hosts-file.hl.cn hotpe.com.cn hotpe.hl.cn hp-drivers.com.cn hp-drivers.hl.cn hp-support.com.cn hp-support.hl.cn hpcom-support.com.cn hpdrivers.com.cn hpdrivers.hl.cn hpe-support.com.cn hphkuailian.com.cn hpsupport.hl.cn hr-huorong.hl.cn hr-huorongapp.com.cn hsddn23.cn hu-feji.com.cn huawei-chromee.com.cn huawei-chromee.hl.cn huawei-cloud.hl.cn huawei-consumer.com.cn huawei-consumer.hl.cn huaweibrowser.com.cn huaweibrowser.hl.cn huaweichromee.com.cn huaweichromee.hl.cn huaweiyhy.com.cn huaweiyhy.hl.cn hub-rapoo.com.cn hub-rapoo.hl.cn hub-rapoos.com.cn hubstudio-cn.cn hubstudio.hl.cn hubstudioapp.com.cn huifuzhinans.com huishenghuiying.hl.cn huorong-a.com.cn huorong-anquan.com.cn huorong-ap.com.cn huorong-aq.com.cn huorong-b.com.cn huorong-bh.com.cn huorong-bn.com.cn huorong-c.com.cn huorong-d.com.cn huorong-def.com.cn huorong-dl.com.cn huorong-e.com.cn huorong-f.com.cn huorong-fj.com.cn huorong-g.com.cn huorong-gd.com.cn huorong-guard.com.cn huorong-gx.com.cn huorong-h.com.cn huorong-hr.com.cn huorong-hraq.com.cn huorong-i.com.cn huorong-j.com.cn huorong-kt.com.cn huorong-mh.com.cn huorong-pc.cn huorong-qp.com.cn huorong-ry.com.cn huorong-safe.com.cn huorong-security.com.cn huorong-security.hl.cn huorong-sf.com.cn huorong-sr.com.cn huorong-xs.com.cn huorong-zw.com.cn huorongac.com.cn huoronghs.com huorongz.com huoronnganquan.com.cn huoronnganquans.com.cn huya-a.com.cn huya-b.com.cn huya-c.com.cn huya-d.com.cn huya-e.com.cn huya-f.com.cn huya-g.com.cn huya-h.com.cn huya-i.com.cn huya-j.com.cn huyanbao-jvip.com.cn huyanbaovv.com.cn huybao1.com.cn hwidgen.com.cn hz0ljf7mq24saes0.hi-shanlianvpn.com.cn hzx.me i-bandisoft.com.cn i-capcut.com.cn i-deepl.com.cn i-huorong.com.cn i-jinritemai.com.cn i-kuaishou.com.cn i-sysceo.com.cn i-tengxun.com.cn i-ucbrowser.com.cn i1eryess61h1frda.kuaiilianpc.com.cn i4-alc.com.cn i4-ap.com.cn i4-bz.com.cn i4-c.com.cn i4-dnb.com.cn i4-fng.com.cn i4-h.com.cn i4-j.com.cn i4-jow.com.cn i4-jvip.com.cn i4-mvh.com.cn i4-nkd.com.cn i4-pbb.com.cn i4-pdb.com.cn i4-qh.com.cn i4-sjb.com.cn i4-tp.com.cn i4-xr.com.cn i4tools-ios.com.cn i4tools-sos.com.cn i4tools-vip.com.cn ibrzlnvbx8.clashsite.com.cn icesofts.com.cn icesofts.hl.cn iciba-ijinshan.com.cn iciba.hl.cn icibaa.com.cn icibab.com.cn icibac.com.cn icibae.com.cn icibai.com.cn icloud.hl.cn ie-7zipw.com.cn ie-bandizip.com.cn ie-bodian.com.cn ie-canva.com.cn ie-deepl.com.cn ie-diskgenius.com.cn ie-douyu.com.cn ie-dyjqd.com.cn ie-huorong.com.cn ie-ieway.com.cn ie-instagram.com.cn ie-kaspersky.com.cn ie-kugou.com.cn ie-lebo.com.cn ie-ludashi.com.cn ie-meituw.com.cn ie-microsoft.com.cn ie-okx.com.cn ie-pinduoduo.com.cn ie-potplayer.com.cn ie-qiyou.com.cn ie-qqmusic.com.cn ie-quarkw.hl.cn ie-remove.com.cn ie-retouchpics.com.cn ie-steam.com.cn ie-sysceo.com.cn ie-tbtool.com.cn ie-winrar.com.cn ie-xunfeisrf.com.cn ie-zhibobanlvw.com.cn ie-ziniao.com.cn ie-ziniaow.com.cn ieway-cn.com.cn ieway-en.com.cn ieway-en.hl.cn ieway-lp.com.cn ieway-lp.hl.cn ieway-pc.com.cn ieway-pc.hl.cn ieway-zh.com.cn ieways.com ifly-shurufa.com.cn ifly-shurufa.hl.cn iflyrecc.com.cn iflyrece.com.cn iflyrecn.com.cn iflyrecs.com.cn iflyrecs.hl.cn iflytek-spark.hl.cn ij-jinshandazitong.com.cn ij-ludashi.com.cn ijianji.hl.cn ijinshanciba.com.cn iknow-lenovo.com.cn ikuuu.com.cn ikuuu.hl.cn ikuuugw.com.cn illustrator-adobe.com.cn illustrator-free.com.cn illustrator-free.hl.cn iloveimg-cn.com.cn iloveimg-zh.com.cn ilovepdf.hl.cn im-feiji.com.cn im-ludashi.com.cn im-ludashi.hl.cn im-todesk.com.cn im3syx8zkm40txsv.iclash.com.cn image-line.com.cn image-line.hl.cn imageglass.cn imageglass.com.cn imap.aisi-ab.com.cn imap.baidu-b.com.cn ime-doubao.com.cn ime-doubao.hl.cn ime-google.com.cn imfile.com.cn imfile.hl.cn immersive-translate.hl.cn immgydwy1o1afnvx.app-openclaw.com.cn imtoken-zh.com.cn index-dingding.com.cn index-quickq.com.cn inference.chuansuomvpn.com.cn inkscape.cc inkscape.hl.cn inslwazxw2660.oss-ap-southeast-1.aliyuncs.com insomnia.net.cn instagram-web.com.cn instagram-web.hl.cn instagram-zh.com.cn instagrann-jvip.com.cn instagrvv.com.cn instagvv.com.cn inte-google.com.cn internal-api.bqkuailian.com.cn internetdownloadmanager-zh.com.cn internetdownloadmanager.hl.cn io-sougou.hl.cn ipansy.cn ipvanish.com.cn ipvanish.hl.cn iqianniu.com.cn iqiehdownload.downloadtelegram.com.cn iqishui.com.cn irfanview.hl.cn ishuitunapp.hl.cn itiger.hl.cn itunesapp.com.cn itunesapp.hl.cn iyunbiao.hl.cn izarc.com.cn izarc.hl.cn j-feishu.com.cn j-tengxun.com.cn j-vip.com.cn jdcghweb.apf-wps.com.cn jdqijybpez.bnr-wps.com.cn jiandaoyun-aiproducthub.com.cn jiandaoyun-cn.com.cn jianguofree.com.cn jianguofree.hl.cn jianguoyun.hl.cn jianpu.hl.cn jianpujia.com.cn jianyin-jvip.com.cn jianying-ai.com.cn jianying-cn.com.cn jianying-pro.com.cn jianying-zh.com.cn jianyingdl.com.cn jianyingfix.com.cn jianyinghub.com.cn jianyinvv.com.cn jianyinxx.com.cn jiaxiaobaodian.com.cn jiaxiaobaodian.hl.cn jieya-pc.com.cn jieya-win.com.cn jieya-zj.hl.cn jieyaba.com.cn jieyapc.hl.cn jieyazh.com.cn jieyazh.hl.cn jieyazip.com.cn jieyazip.hl.cn jieyazj.hl.cn jieyazjia.com.cn jijiuxiang-360.com.cn jikegou.com.cn jikegou.hl.cn jinchengglq.com.cn jinchengglq.hl.cn jingling-pc.com.cn jingmai.hl.cn jinritemai-dy.com.cn jinritemai-dy.hl.cn jinritemai-guide.com.cn jinritemai-shop.com.cn jinritemoi.com.cn jinritemoi.hl.cn jinsha-zh.com.cn jinshan-a.com.cn jinshan-ab.com.cn jinshan-ai.com.cn jinshan-ap.com.cn jinshan-b.com.cn jinshan-c.com.cn jinshan-cd.com.cn jinshan-d.com.cn jinshan-document.com.cn jinshan-e.com.cn jinshan-ef.com.cn jinshan-f.com.cn jinshan-g.com.cn jinshan-gh.com.cn jinshan-h.com.cn jinshan-home.com.cn jinshan-i.com.cn jinshan-ij.com.cn jinshan-j.com.cn jinshan-kl.com.cn jinshan-mn.com.cn jinshan-op.com.cn jinshan-qr.com.cn jinshan-sd.com.cn jinshan-sd.hl.cn jinshan-st.com.cn jinshan-t.com.cn jinshan-zh.com.cn jinshanapp.com.cn jinshandazitong-bz.com.cn jinshandazitong-cx.com.cn jinshandazitong-dq.com.cn jinshandazitong-ey.com.cn jinshandazitong-fs.com.cn jinshandazitong-gl.com.cn jinshandazitong-hr.com.cn jinshandazitong-jv.com.cn jinshandazitong-kr.com.cn jinshandazitong-mn.com.cn jinshandazitong-nf.com.cn jinshandazitong-pn.com.cn jinshandazitong-qp.com.cn jinshandazitong-sv.com.cn jinshandazitong-tb.com.cn jinshandazitong-uw.com.cn jinshandazitong-wk.com.cn jinshandazitong-xt.com.cn jinshandazitong-yd.com.cn jinshandazitong-zx.com.cn jinshandazitonga.com.cn jinshandazitongb.com.cn jinshandazitongc.com.cn jinshandazitongd.com.cn jinshandazitonge.com.cn jinshandazitongf.com.cn jinshandazitongg.com.cn jinshandazitongh.com.cn jinshandazitongi.com.cn jinshandazitongj.com.cn jinshandazitongk.com.cn jinshandazitongl.com.cn jinshandazitongm.com.cn jinshandazitongn.com.cn jinshandazitongo.com.cn jinshandazitongp.com.cn jinshandazitongq.com.cn jinshandazitongr.com.cn jinshandazitongs.com.cn jinshandazitongt.com.cn jinshanpc.com.cn jinshanwd.com.cn jinshanwendvv.com.cn jinshanzh.com.cn jinshen-app.com.cn jisuoffica.com.cn jisuoffice.hl.cn jj-vpn.com.cn jkl-sougou.com.cn jkw-sogou.com.cn jl-qudongjingling.com.cn jneci8nbn28fk3l6.clashz.com.cn joemqnational.bond jofgumvu4f.bd-ludashi.com.cn jpkolweb.apd-wps.com.cn js-design.com.cn js-design.hl.cn json.hl.cn jst-jushuitan.com.cn jushuitan-app.com.cn jushuitan-app.hl.cn jushuitan-apps.com.cn jushuitan-apps.hl.cn jushuitan-asia.com.cn jushuitan-cn.hl.cn jushuitan-data.com.cn jushuitan-erp.hl.cn jushuitan-erp321.com.cn jushuitan-erp321.hl.cn jushuitan-factory.com.cn jushuitan-insight.com.cn jushuitan-jst.com.cn jushuitan-jst.hl.cn jushuitan-pc.com.cn jushuitan-sh.com.cn jushuitan-sh.hl.cn jushuitan-web.com.cn jushuitan-yyds.com.cn jushuitan-yyds.hl.cn jushuitan-zh.com.cn jushuitan-zh.hl.cn jushuitands.com.cn jushuitands.hl.cn jushuitanfx.com.cn jushuitanfx.hl.cn jushuitanpro.com.cn jxd8be35r8.af-qishuiyinle.com.cn jxedt.hl.cn jxolzcn.apd-wps.com.cn", "批量补充"],
      ["K–L 字母区", "k-km.com.cn k58ymsmvp3ctd4wv.downloadtelegram.com.cn k99p2imymyaoxjid.iclash.com.cn kabaapp.com.cn kabachat.com.cn kakao-a.com.cn kakao-b.com.cn kakao-c.com.cn kakao-d.com.cn kakao-e.com.cn kakao-f.com.cn kakao-g.com.cn kakao-h.com.cn kakao-i.com.cn kakao-j.com.cn kakaotalk-jvip.com.cn kakaotalk1.com.cn kakaotalkvv.com.cn kaokellqvv.com.cn kaspersky-dl.com.cn kaspersky-dl.hl.cn kaspersky-gw.com.cn kaspersky-gw.hl.cn kaspersky-lab.hl.cn kasperskyw.com kbkkuailian.com.cn kclash.com.cn kdp-wps.com.cn kdzl.com.cn kdzl.hl.cn keepass.hl.cn keepass.org.cn keepassxc.com.cn keepassxc.hl.cn kefubao-jvip.com.cn kefubaovv.com.cn kefubaovvv.com.cn key-test.hl.cn keyboard-test.com.cn keyboard-test.hl.cn keyboardtest.com.cn keyboardtest.hl.cn keycloak.bqkuailian.com.cn kfsafe.com.cn kfsafe.hl.cn kh-quickq.com.cn kingdee-app.com.cn kingdee-app.hl.cn kingdee-apps.com.cn kingdee-cn.hl.cn kingdee-pan.com.cn kingdee-pan.hl.cn kingdee-pc.com.cn kingoapp.com.cn kingoapp.hl.cn kingoroot.com.cn kingoroot.hl.cn kingsoft-office.com.cn kingsoft-wps.com kingston.hl.cn kingstonarchaeology.com kjkgvtfy1.oss-cn-hongkong.aliyuncs.com kk-quark.com.cn kk-quark.hl.cn kkaibzlbkvj1b8h2.hclash.com.cn kkboxs.com.cn kkboxs.hl.cn kkgou.com.cn kl-jinshandazitong.com.cn kl-jisu.com.cn kl-ludashi.com.cn kl-qudongjingling.com.cn kl-sletsvpn.com.cn klapzn.com.cn klavpn.com.cn klinsd.com.cn kljvpn.com.cn klkvpn.com.cn klvpn-668.oss-cn-hongkong.aliyuncs.com klvpnhhh.com.cn klvpnth.com.cn klvpntk.com.cn klzxcj.com.cn km-km.com.cn km-ludashi.com.cn kms-jvip.com.cn kmsjihuo.com.cn kodi-tv.cn koodoreade.hl.cn koodoreader.com.cn koukoutu-ai.com.cn koukoutu-ai.hl.cn koukoutu.com.cn kpxckweb.apg-wps.com.cn kq-wps-com.cn kqp-wps.com.cn ks-kuaishou.hl.cn ksb8yvkwut.ag-qishuiyinle.com.cn ksp-wps.com.cn ksspqsy.com.cn ksspqsy.hl.cn kt-clash.com.cn kuai-lian-os.com.cn kuaibhalian.com.cn kuaibhilian.com.cn kuaibholian.com.cn kuaibhplian.com.cn kuaibhulian.com.cn kuaibpglian.com.cn kuaichuanjsq.com.cn kuaichuanjsq.hl.cn kuaidlian.hl.cn kuaifan-a.com.cn kuaifan-b.com.cn kuaifan-c.com.cn kuaifan-d.com.cn kuaifan-e.com.cn kuaifan-f.com.cn kuaifan-g.com.cn kuaifan-h.com.cn kuaifan-i.com.cn kuaifan-j.com.cn kuaifancc.com kuaifanx.com kuaifanx.s3.ap-southeast-1.amazonaws.com kuaiiacn.com.cn kuaiilaon.com.cn kuaiilianpc.com.cn kuaijianji-zh.com.cn kuaijianji-zh.hl.cn kuailan-vpn.com.cn kuailan-vpn.hl.cn kuailapp.com.cn kuailian-ck.com.cn kuailian-cos.com.cn kuailian-fff.com.cn kuailian-kli.com.cn kuailian-klpc.com.cn kuailian-koc.com.cn kuailian-kpc.com.cn kuailian-kxz.com.cn kuailian-kzh.com.cn kuailian-orc.com.cn kuailian-oxz.com.cn kuailian-soc.com.cn kuailian-tn.com.cn kuailian-wbe.com.cn kuailianaa.com kuailianai.com.cn kuailianbhk.com.cn kuailiancda.com.cn kuailiancdh.com.cn kuailiancfh.com.cn kuailianhdu.com.cn kuailianhya.com.cn kuailianiaj.com.cn kuailiankao.com.cn kuailiankehuduan.com kuailiankjb.com.cn kuailianlai.com.cn kuailianlii.com.cn kuailianliu.com.cn kuailianmin.com.cn kuailiannb.com.cn kuailiannvu.com.cn kuailianokh.com.cn kuailianomk.com.cn kuailianpcapk.com.cn kuailianpcapp.com.cn kuailianphd.com.cn kuailianphy.com.cn kuailianrea.com.cn kuailiansha.com.cn kuailianske.com.cn kuailianskf.com.cn kuailiansua.com.cn kuailiansuo.com.cn kuailiansxk.com.cn kuailiantfd.com.cn kuailiantrk.com.cn kuailianuai.com.cn kuailianvpn.club kuailianvpn.quest kuailianvpp.com.cn kuailianvvp.com.cn kuailianwinpc.com.cn kuailianwnn.com.cn kuailianxdp.com.cn kuailianxiu.com.cn kuailianzmn.com.cn kuailianzou.com.cn kuailiapp.com.cn kuailien-vpn.hl.cn kuailinb.com.cn kuailinc.com.cn kuailinf.com.cn kuailinh.com.cn kuailinj.com.cn kuailinm.com.cn kuailinp.com.cn kuailinsa.com.cn kuailinv.com.cn kuailiny.com.cn kuailiun-vpn.cn kuaillianpc.com.cn kuailnanapp.com.cn kuailnnapp.com.cn kuaimao-vpn.com.cn kuaimaovpn.com.cn kuaimaovpn.hl.cn kuaimiao-a.com.cn kuaimiao-e.com.cn kuaimiao-w.com.cn kuaimiao-z.com.cn kuaimiao-zh.com.cn kuainain.com.cn kuaincan.com.cn kuainran.com.cn kuaisalian.com.cn kuaishou-app.com.cn kuaishou-app.hl.cn kuaishou-apps.com.cn kuaishou-apps.hl.cn kuaishou-cloud.com.cn kuaishou-gw.com.cn kuaishou-gw.hl.cn kuaishou-help.com.cn kuaishou-live.com.cn kuaishou-live.hl.cn kuaishou-new.com.cn kuaishou-wang.com.cn kuaishouapp.com.cn kuaishouapp.hl.cn kuaishouqf.com.cn kuaishousy.com.cn kuaishousy.hl.cn kuaishouzhibo.hl.cn kuaivian.com.cn kuaivpro.com.cn kuaiya-app.com.cn kuaiya-app.hl.cn kuaiya-apps.hl.cn kuaiya-vpn.com.cn kuaiya-vpns.com.cn kuaiya.hl.cn kuaiyaapp.hl.cn kuaiyajsq.com.cn kuaiyajsq.hl.cn kuaizip-help.com.cn kuaizip-mac.com.cn kuaizip-mac.hl.cn kuaizip-split.com.cn kuaizip.com.cn kuake-ap.com.cn kuake-fei.com.cn kuake-p.com.cn kuake-yun.com.cn kuake.hl.cn kuake.org.cn kuakeapp.com.cn kuakepc.com.cn kuakewangpan.com.cn kuakewangpan.hl.cn kuakezh.com.cn kualiana.com.cn kualianc.com.cn kualiand.com.cn kualiane.com.cn kualianf.com.cn kualiang.com.cn kualianh.com.cn kualianib.com.cn kualianic.com.cn kualianid.com.cn kualianie.com.cn kualianif.com.cn kualianig.com.cn kualianih.com.cn kualianii.com.cn kualianij.com.cn kualianil.com.cn kualianim.com.cn kualianin.com.cn kualianip.com.cn kualianiq.com.cn kualianir.com.cn kualianis.com.cn kualianit.com.cn kualianiv.com.cn kualianiw.com.cn kualianix.com.cn kualianiy.com.cn kualianiz.com.cn kualianj.com.cn kualiank.com.cn kualianka.com.cn kualiankb.com.cn kualiankc.com.cn kualianke.com.cn kualiankf.com.cn kualiankg.com.cn kualiankh.com.cn kualianki.com.cn kualiankj.com.cn kualiankk.com.cn kualiankl.com.cn kualiankld.com.cn kualiankle.com.cn kualianklg.com.cn kualianklh.com.cn kualianklj.com.cn kualianklq.com.cn kualianklr.com.cn kualiankls.com.cn kualianklt.com.cn kualianklw.com.cn kualiankm.com.cn kualiankn.com.cn kualianko.com.cn kualiankp.com.cn kualiankq.com.cn kualiankr.com.cn kualianks.com.cn kualiankt.com.cn kualianku.com.cn kualiankuq.com.cn kualiankv.com.cn kualiankw.com.cn kualiankx.com.cn kualiankxx.com.cn kualianky.com.cn kualiankz.com.cn kualianla.com.cn kualianlb.com.cn kualianlc.com.cn kualianld.com.cn kualianle.com.cn kualianlf.com.cn kualianlg.com.cn kualianlh.com.cn kualianli.com.cn kualianlj.com.cn kualianlkue.com.cn kualianlkuw.com.cn kualianll.com.cn kualianlm.com.cn kualianln.com.cn kualianlo.com.cn kualianlp.com.cn kualianlq.com.cn kualianlr.com.cn kualianls.com.cn kualianlt.com.cn kualianlu.com.cn kualianlv.com.cn kualianlw.com.cn kualianlx.com.cn kualianly.com.cn kualianlz.com.cn kualiano.com.cn kualianq.com.cn kualianva.com.cn kualianvb.com.cn kualianvc.com.cn kualianvd.com.cn kualianve.com.cn kualianvf.com.cn kualianvg.com.cn kualianvh.com.cn kualianvi.com.cn kualianvia.com.cn kualianvib.com.cn kualianvic.com.cn kualianvid.com.cn kualianvie.com.cn kualianvif.com.cn kualianvig.com.cn kualianvih.com.cn kualianvii.com.cn kualianvij.com.cn kualianvik.com.cn kualianvil.com.cn kualianvio.com.cn kualianvip.com.cn kualianviq.com.cn kualianvir.com.cn kualianvis.com.cn kualianvit.com.cn kualianviu.com.cn kualianviv.com.cn kualianviw.com.cn kualianvix.com.cn kualianviy.com.cn kualianviz.com.cn kualianvj.com.cn kualianvk.com.cn kualianvl.com.cn kualianvm.com.cn kualianvn.com.cn kualianvo.com.cn kualianvp.com.cn kualianvr.com.cn kualianvs.com.cn kualianvt.com.cn kualianvu.com.cn kualianvv.com.cn kualianvw.com.cn kualianvx.com.cn kualianvy.com.cn kualianvz.com.cn kualintlapp.com.cn kuaoilaun.com.cn kugomv.com.cn kugoo-softonic.com.cn kugoo-softonic.hl.cn kugou-a.com.cn kugou-audios.com.cn kugou-b.com.cn kugou-c.com.cn kugou-d.com.cn kugou-e.com.cn kugou-f.com.cn kugou-fix.com.cn kugou-g.com.cn kugou-h.com.cn kugou-halo.com.cn kugou-halo.hl.cn kugou-hits.com.cn kugou-i.com.cn kugou-j.com.cn kugou-music.hl.cn kugou-mv.com.cn kugou-mv.hl.cn kugou-play.com.cn kugou-yinyue.hl.cn kugou1.com.cn kugouapp.com.cn kugoudct.com.cn kugoukg.com.cn kugoule.com.cn kugoumtv.com.cn kugoumtv.hl.cn kugounpc.com kugouok.com.cn kugoupc.com.cn kugoupc.hl.cn kugouplayer.com.cn kugouplayer.hl.cn kugoutv.com.cn kugoutv.hl.cn kugouvip.com.cn kugouvip.hl.cn kugouyinyuevv.com.cn kugouyln.com.cn kugouyy.hl.cn kulago.com.cn kulapp.com.cn kuwo-music.hl.cn kuwo-yinyue.com.cn kuwobox.com.cn kuwobox.hl.cn kuwone.com.cn kuwoyinyuew.com kwaishou-app.com.cn kwaishou.hl.cn kx-clash.com.cn l-feiji.com.cn l157xqwo5njf2r9i.kuailianlii.com.cn l1opme0cnxm6sc9k.kuailianhya.com.cn l3tmw9nkar5l01k6.hi-shanlianvpn.com.cn l7i8e0vfxmi8ye15.kuailianuai.com.cn lainexi.com.cn langfuse.clashz.com.cn lanjing-new.com.cn lanjingpc.com.cn lankuai-jiasuqi.com.cn lankuai-jiasuqi.hl.cn lankuaijsq.com.cn lanzou-yun.com.cn lanzouyun-cn.com.cn lanzouyun-home.com.cn lanzouyunpc.com.cn laomaotao-home.com.cn laomaotao-pc.com.cn laomaotaozh.com.cn laowang-go.com.cn laowang-home.com.cn laowang-v.com.cn laowangpc.com.cn lastpass.hl.cn latex-zh.cn lautpun6z3.clashsite.com.cn ld-quickq.com.cn ldmn-ldmn.hl.cn ldmnapp.com.cn ldmnq-ld.com.cn ldmnq-zh.hl.cn ldmoniq-ax.com.cn ldmoniq-bcm.com.cn ldmoniq-drf.com.cn ldmoniq-esg.com.cn ldmoniq-ftw.com.cn ldmoniq-ghi.com.cn ldmoniq-jkl.com.cn ldmoniq-knr.com.cn ldmoniq-lsv.com.cn ldmoniq-mop.com.cn ldmoniqiapp.com.cn leagsoft-en.com.cn leagsoft.hl.cn lebotv.com.cn lebotv.hl.cn leiand.com.cn leidian-moni.com.cn leidiana.com.cn leidianapp.com.cn leidianb.com.cn leidianc.com.cn leidiane.com.cn leidianf.com.cn leidiang.com.cn leidiangw.com.cn leidianh.com.cn leidiani.com.cn leidianios.com.cn leidianj.com.cn leidianmnq.com.cn leidianmonii.com.cn leidianmoniqi-android.com.cn leidianmoniqi-baidianqi.com.cn leidianmoniqi-bn.com.cn leidianmoniqi-dl.com.cn leidianmoniqi-down.com.cn leidianmoniqi-emulator.com.cn leidianmoniqi-fj.com.cn leidianmoniqi-games.com.cn leidianmoniqi-guanwang.com.cn leidianmoniqi-gx.com.cn leidianmoniqi-kt.com.cn leidianmoniqi-mh.com.cn leidianmoniqi-official.com.cn leidianmoniqi-play.com.cn leidianmoniqi-qp.com.cn leidianmoniqi-ry.com.cn leidianmoniqi-xiazai.com.cn leidianmoniqi-xs.com.cn leidianmoniqi-youxi.com.cn leidianmoniqi-zw.com.cn leidianmonqvv.com.cn leidianpc.com leidianyouxi.hl.cn leigod.com.cn leigod.hl.cn leishenjiasu.com.cn leishenjiasu.hl.cn leishenjiasuqi.com.cn lenovo-drive.hl.cn lenovo-driver.com.cn lenovo-driver.hl.cn lenovo-drivers.com.cn lenovo-drivers.hl.cn lenovo-drv.com.cn lenovo-drv.hl.cn lenovo-qd.com.cn lenovo-qudong.com.cn lenovo-qudong.hl.cn lenovo-support.com.cn lenovo-support.hl.cn lenovo-update.com.cn lenovo.hl.cn lenovodrive-cn.com.cn lenovodrive-zh.com.cn lenovodriver.com.cn lenovodrivers.com.cn lenovosupport.com.cn lets-kuailian.hl.cn letsavpn.hl.cn letsnvpn.hl.cn letsssvpn.hl.cn letstalk-a.com.cn letstalk-b.com.cn letstalk-c.com.cn letstalk-d.com.cn letstalk-e.com.cn letstalk-f.com.cn letstalk-g.com.cn letstalk-h.com.cn letstalk-i.com.cn letstalk-j.com.cn letstcak-jvip.com.cn letstcak1.com.cn letstcakvv.com.cn letstvpn.hl.cn letsupn.com.cn letsupn.hl.cn letsview.com.cn letsview.hl.cn letsvpn-letsvpn.hl.cn letsvpn-pc.hl.cn letsvpn.pics letsvpnsapp.com.cn letsvpnweb.com.cn letsvpnword.com.cn lg-wps.cn lha6hbr4mj.kuailianwinpc.com.cn liandianqi-cn.com.cn liandianqi-zh.com.cn liandianshu.com.cn liandianshu.hl.cn lianlianpay.hl.cn lianlianpoy.com.cn lianxiang-qudong.com.cn lianxiang-qudong.hl.cn libre-office.com.cn libreaffice.com.cn libreaffice.hl.cn libreoffice-zh.cn librewolf.com.cn liebaoapp.com.cn liebaoapp.hl.cn lightedium.com.cn lightedium.hl.cn lightniinshanlian.com.cn lightninshanlian.com.cn lightpdf.com.cn lightpdf.hl.cn lightxtremenvp.com.cn lightxtremevpn.com.cn lightxtremevpn.hl.cn lightxtreshanlian.com.cn limbuscn.cn line-jvip.com.cn line1.com.cn linekehuduan.com lines.hl.cn linevv.com.cn lingxi-office.com.cn lingxi-office.hl.cn lingxi-wangyi.com.cn lingxi-wangyi.hl.cn linux-mint.com.cn linux-todesk.com.cn linux.hl.cn listen1w.com.cn listen1w.hl.cn live-kuaishou.com.cn livepartner.com.cn livepartner.hl.cn ll-hallo.com.cn ll-wsl.com.cn ll-youdao.com.cn llkb127ydjymwu1f.kuailianvpp.com.cn localsend-org.com.cn localsend.hl.cn localsend.org.cn logighub.com.cn logighub.hl.cn login.ai-shanlianvpn.com.cn logitech-best.com.cn logitech-core.com.cn logitech-driver.com.cn logitech-driver.hl.cn logitech-fan.com.cn logitech-fit.com.cn logitech-g.com.cn logitech-g.hl.cn logitech-ghub.com.cn logitech-ghub.hl.cn logitech-hc.com.cn logitech-keyboard.com.cn logitech-keyboard.hl.cn logitech-qd.com.cn logitech-qd.hl.cn logitech-qdw.hl.cn logitech-qudong.com.cn logitech-qudong.hl.cn logitech-qudongw.hl.cn logitech-support.com.cn logitech-support.hl.cn logitech-tech.com.cn logitech-view.com.cn logitech-yxqd.com.cn logitech-yxqd.hl.cn logitechdrv.com.cn logitechg-club.com.cn logitechg-cn.com.cn logitechg-drive.com.cn logitechg-hk.com.cn logitechg-hub.com.cn logitechg-pro.com.cn logitechg-shop.com.cn logitechg-tech.com.cn logitechg-world.com.cn logitechg-zone.com.cn logitechk.com.cn logitechk.hl.cn logo-maker.com.cn logo-maker.hl.cn lojitech-qd.com.cn lojitech-qd.hl.cn lojitech-support.com.cn lojitech-support.hl.cn lookwarld.com.cn lookworld.hl.cn lookworldpro-a.com.cn lookworldpro-b.com.cn lookworldpro-c.com.cn lookworldpro-d.com.cn lookworldpro-e.com.cn lookworldpro-f.com.cn lookworldpro-g.com.cn lookworldpro-h.com.cn lookworldpro-i.com.cn lookworldpro-j.com.cn lpgwm7a009aqsv4x.kuailianzou.com.cn lsnipaste.com.cn luchacn.com.cn luchapc.com.cn luchazh.com.cn ludashi-a.com.cn ludashi-ai.hl.cn ludashi-app.com.cn ludashi-app.hl.cn ludashi-apps.com.cn ludashi-apps.hl.cn ludashi-b.com.cn ludashi-bench.com.cn ludashi-bionic.com.cn ludashi-bionic.hl.cn ludashi-bz.com.cn ludashi-c.com.cn ludashi-club.com.cn ludashi-cn.cn ludashi-cn.hl.cn ludashi-com.hl.cn ludashi-cx.com.cn ludashi-d.com.cn ludashi-dl.com.cn ludashi-doc.com.cn ludashi-dq.com.cn ludashi-drv.com.cn ludashi-drv.hl.cn ludashi-e.com.cn ludashi-ey.com.cn ludashi-f.com.cn ludashi-fan.com.cn ludashi-fs.com.cn ludashi-g.com.cn ludashi-gl.com.cn ludashi-go.com.cn ludashi-guide.com.cn ludashi-gw.hl.cn ludashi-h.com.cn ludashi-hk.hl.cn ludashi-home.com.cn ludashi-hr.com.cn ludashi-i.com.cn ludashi-j.com.cn ludashi-jv.com.cn ludashi-jvip.com.cn ludashi-kr.com.cn ludashi-lab.com.cn ludashi-lds.com.cn ludashi-lds.hl.cn ludashi-mn.com.cn ludashi-nf.com.cn ludashi-pc.hl.cn ludashi-pf.com.cn ludashi-pn.com.cn ludashi-qp.com.cn ludashi-studio.com.cn ludashi-sv.com.cn ludashi-tb.com.cn ludashi-tech.com.cn ludashi-tools.com.cn ludashi-top.com.cn ludashi-top.hl.cn ludashi-uw.com.cn ludashi-vip.hl.cn ludashi-win.com.cn ludashi-wk.com.cn ludashi-xt.com.cn ludashi-yd.com.cn ludashi-zg.com.cn ludashi-zh.hl.cn ludashi-zone.com.cn ludashi-zx.com.cn ludashia.com.cn ludashiai.com.cn ludashib.com.cn ludashic.com.cn ludashid.com.cn ludashie.com.cn ludashie.hl.cn ludashif.com.cn ludashifen.com.cn ludashifen.hl.cn ludashig.com.cn ludashigw.com.cn ludashih.com.cn ludashii.com.cn ludashij.com.cn ludashik.com.cn ludashil.com.cn ludashim.com.cn ludashin.com.cn ludashio.com.cn ludaship.com.cn ludashipc.hl.cn ludashipf.com.cn ludashipf.hl.cn ludashiq.com.cn ludashir.com.cn ludashis.com.cn ludashit.com.cn ludashivip.com.cn ludashivv.com.cn luogu.oss-cn-hangzhou.aliyuncs.com luping-ev.com.cn luping-ev.hl.cn luucha.com.cn lv-clash.com.cn lvcha-apk.hl.cn lvcha-app.com.cn lvcha-vpn.hl.cn lvchaaa.com.cn lvchaca.com.cn lvchaca.hl.cn lvchatea.com.cn lvchatea.hl.cn lvchaupn.com.cn lvchovpn.hl.cn lvsentimes.cn lxmusic-app.com.cn lxmusic-app.hl.cn lxmusic-apps.com.cn lxmusic-apps.hl.cn lxmusic-cn.com.cn lxmusic-cn.hl.cn lxmusic.com.cn lxmusic.hl.cn", "批量补充"],
      ["M 字母区", "m-clash.com.cn m-feiji.com.cn m-km.com.cn m13y4n0niwaxoh75.openclaw-web.com.cn m3ptqyrr.baidu-i.com.cn m8myb9yalp.kuailianzou.com.cn mac-todesk.com.cn mac.360yasuo.com mac.7-zips.com mac.cn-capcut.com mac.haozips.com mac.jushuitans.com mac.kugouyinyues.com mac.ludashis.com mac.processons.com mac.qq-musics.com mac.qyweixins.com mac.weixinsrf.com mac.zh-diskgenius.com mac.zh-drivergenius.com macos-app.com.cn macos.hl.cn magic-eraser.hl.cn magiceraser-ai.hl.cn magiceraser-cn.com.cn mai-pinduoduo.com.cn mai-pinduoduo.hl.cn maicong-a5.com.cn maicong-support.com.cn maicong.hl.cn maicongace.com.cn maicongace.hl.cn maiconghub.com.cn maicongqd.com.cn maicongqd.hl.cn mail.2345-kantuwangc.com.cn mail.360-anquand.com.cn mail.360-chromei.com.cn mail.aiqiyi-f.com.cn mail.aiqiyi-h.com.cn mail.aiqiyi-j.com.cn mail.aisi-mn.com.cn mail.akuaialian.com.cn mail.apd-wps.com.cn mail.bt-b.com.cn mail.chrmoie-google.com.cn mail.cl-clash.com.cn mail.clash-ay.com.cn mail.clashnew.com.cn mail.clasht.com.cn mail.clashu.com.cn mail.clashv.com.cn mail.kuaibhilian.com.cn mail.kuaibholian.com.cn mail.kuaibhulian.com.cn mail.kuailianhya.com.cn mail.kuailianklu.com.cn mail.kuailianlik.com.cn mail.kuailianpcapp.com.cn mail.kuailianvvp.com.cn mail.kuailianwei.com.cn mail.kuailianzou.com.cn mail.mm-wps.com.cn mail.openclaw-pc.com.cn mail.openclaw-web.com.cn mail.openclawa-ai-ai.com.cn markdown-online.com.cn markdown-online.hl.cn markdown.hl.cn markmap.hl.cn massgrove.com.cn massgrove.hl.cn maxthon-cn.com.cn maxthon-hk.com.cn maxthon-hk.hl.cn maxthonllq.com.cn maxthonllq.hl.cn maxthonw.com.cn maxthonw.hl.cn mayijiasuapp.com.cn mayijiasuapp.hl.cn mb9kb8b1a8wajbgz.clash-ah.com.cn mbbrawser.com.cn mbbrowser.hl.cn mbmp71x766xptbb2.okuailiani.com.cn mc-maicong.com.cn mc-maicong.hl.cn mchat-jvip.com.cn mchatvv.com.cn mchose-drive.com.cn mchose-drive.hl.cn mchose-zh.com.cn mchose-zh.hl.cn mchoseqd.com.cn mchoseqd.hl.cn mcio5n7fbyt6sydj.chromea-google.com.cn mcoolappinn.com.cn mdqtz2d2a0e73-79ba-4439-841d-ddff39588100.clashnow.com.cn me-km.com.cn me-metamask.com.cn meetingw.com.cn meetingw.hl.cn meetingysx.com.cn meetingysx.hl.cn mefcl.hl.cn mega.hl.cn meiqia-jvip.com.cn meiqia-zh.com.cn meiqvv.com.cn meituxiuxiuvv.com.cn meituxx-jvip.com.cn mem-reduct.com.cn mem-reduct.hl.cn mem-reductdl.com.cn mem-reductdoc.com.cn memr-educt.com.cn memr-educt.hl.cn memreduct-app.hl.cn memreduct-apps.com.cn memreduct-apps.hl.cn memreduct-cleaner.com.cn memreduct-pc.com.cn memreduct-pro.com.cn memreduct-zh.com.cn memreduct-zh.hl.cn messenger-jvip.com.cn messengervv.com.cn metamaska.com.cn metamaskk.com.cn metamaskm.com.cn meteorclient.com.cn meteorclient.hl.cn mh-clash.com.cn miao-jian.hl.cn miaojian-ai.com.cn miaojian-wechat.com.cn miaojian.hl.cn micro-edge.com.cn micro-edge.hl.cn micro-office.com.cn microsaft.com.cn microsaft.hl.cn microsoft-apps.com.cn microsoft-browser.com.cn microsoft-browser.hl.cn microsoft-detail.com.cn microsoft-detail.hl.cn microsoft-edge-cc.com.cn microsoft-edge-cn.com.cn microsoft-edge-cn.hl.cn microsoft-edge-com.com.cn microsoft-edge-net.com.cn microsoft-edge-org.com.cn microsoft-edge-vip.com.cn microsoft-edge-zh.com.cn microsoft-edge-zh.hl.cn microsoft-excel.com.cn microsoft-kit.com.cn microsoft-office.hl.cn microsoft-os.com.cn microsoft-soft.com.cn microsoft-srf.com.cn microsoft-visio.com.cn microsoft-visio.hl.cn microsoft-word.com.cn microsoft-wps.com.cn microsoft-zh-edge.com.cn microsoft-zh-edge.hl.cn microsofta.com.cn microsoftedge-cn.com.cn microsoftedge-zh.com.cn microsoftmi.com.cn microsoftmr.com.cn microsoftteams-a.com.cn microsoftteams-b.com.cn microsoftteams-c.com.cn microsoftteams-d.com.cn microsoftteams-e.com.cn microsoftteams-f.com.cn microsoftteams-g.com.cn microsoftteams-h.com.cn microsoftteams-i.com.cn microsoftteams-j.com.cn microsofttoolkit.com.cn microsofttoolkit.hl.cn mifrecn.apd-wps.com.cn migu-music.hl.cn migu-pro.com.cn migu-yinyue.com.cn migu-yinyue.hl.cn migumusic-app.com.cn migumusic-apps.com.cn migumusic-apps.hl.cn migumusic.hl.cn migumusics.com migumv.com.cn migumv.hl.cn miguvideo-cn.com.cn miguvideo-pc.com.cn miguvideo-zh.com.cn miguvideocn.com.cn miguvideozh.com.cn mihuana.click miliaoww.com.cn mind-map.com.cn mind-map.hl.cn mindmaster.hl.cn mindmoster.com.cn minitool.hl.cn mjjesiuwav.apf-wps.com.cn mkvtoolnix.org.cn mlym.eu.cc mms-pinduoduo.com.cn mms-pinduoduo.hl.cn mmtpsm.cn mn-jinshandazitong.com.cn mn-ludashi.com.cn mn-qudongjingling.com.cn mno-sougou.com.cn mno-youdao.com.cn mo-km.com.cn mobaxtermm.cn mobiyueduq.hl.cn mobiyueduqi.com.cn mofang-jsq.com.cn mofang-jsq.hl.cn mofang-vpn.com.cn mofang-vpn.hl.cn mofang-vpns.com.cn mofangjsq.com.cn mofangjsq.hl.cn monkeyspeed.com.cn monkeyspeed.hl.cn morin.hl.cn moringf.com.cn motrix-app.hl.cn motrix-cn.hl.cn motrix-next.com.cn motrix-next.hl.cn motrix-pc.com.cn motrix.org.cn motrixapp.com.cn motrixnext.com.cn motrixnext.hl.cn moyinai.com.cn moyinai.hl.cn moyingw.com.cn moyingw.hl.cn moyinmorin.com.cn moyinmorin.hl.cn mr-clash.com.cn ms-office.com.cn ms-word.com.cn mta-sts.kuailianrea.com.cn mu-163.com.cn mubu-doc.com.cn mubu-pro.com.cn muek3zfjcp.kuailianmin.com.cn muheng.com.cn muheng.hl.cn muiscqq-y.com.cn mumu-163.com.cn mumu-cc.com.cn mumu-ce.com.cn mumu-cn.com.cn mumu-ct.com.cn mumu-hl.com.cn mumu-mu.com.cn mumu-my.com.cn mumu-org.com.cn mumu-ql.com.cn mumu-ze.com.cn mumu-zm.com.cn mumu1203.tos-cn-beijing.volces.com mumuapp.hl.cn mumumi.com.cn mumumoniqi-a.com.cn mumumoniqi-b.com.cn mumumoniqi-c.com.cn mumumoniqi-d.com.cn mumumoniqi-e.com.cn mumumoniqi-f.com.cn mumumoniqi-g.com.cn mumumoniqi-h.com.cn mumumoniqi-i.com.cn mumumoniqi-j.com.cn mumumoniql.com.cn mumupc.com.cn mumuplay.com.cn mumuplayerpc.com mumuvv.com.cn musi-qishui.com.cn music-bodian.com.cn music-kugou.com.cn music-kugou.hl.cn music-kuwo.hl.cn music-qq.hl.cn music-taihe.com.cn music-taihe.hl.cn music-wangyi.com.cn music163-jvip.com.cn musickuwo.com.cn musicplayer2.com.cn musicpqq-lus.com.cn musicqq-app.com.cn musicqq-apps.com.cn musicqq-cn.com.cn musicqq-hub.com.cn musicqq-lab.com.cn musifys.com.cn musifys.hl.cn mvn-sogou.com.cn mx.baidu-b.com.cn mxh6t35sva.cd-ludashi.com.cn my-anjian.com.cn my-anjian.hl.cn my-anjianelf.com.cn my-anjianelf.hl.cn my-anjianjingling.com.cn my-dida365.com.cn my-drivers.com.cn my-firefox.com.cn my-logitech.com.cn my-todesk.com.cn my-wegame.com.cn myanjian.hl.cn myco-dw-feishu.oss-cn-hongkong.aliyuncs.com mydrivers-apps.com.cn mydrivers-zh.com.cn myie9.com.cn myqcol.com myqqmusic.com.cn myqqmusic.hl.cn myquark.com.cn myquark.hl.cn mysql-datas.com.cn mysql.hl.cn mz-firefox.com.cn mz-firefox.hl.cn", "批量补充"],
      ["N–O 字母区", "n-anydesk.com.cn n-clash.com.cn n-feiji.com.cn n-kuaimiao.com.cn naotubaidu.com.cn naotubaidu.hl.cn nardvpn.com.cn nardvpn.hl.cn nas-server.com.cn nas-storage.hl.cn nb-leigod.com.cn nchsoftware.com.cn neo-dingding.com.cn new-feiji.com.cn new-noah.top news-lenovo.com.cn newsupport-lenovo.com.cn newsupport-lenovo.hl.cn nf-clash.com.cn nh-quark.com.cn nh1t94yt6fq6ry9p-6-l7.cc nitropdf.com.cn nk7if9fqzi.ao-sougou.com.cn nkd-sogou.com.cn nmap-zh.cn nnilc6vzu2.c-tengxun.com.cn nnjiasuqi.hl.cn nnjsq.com.cn nnjsq.hl.cn nnyw1.top noah-admin.site noah-ssh.com.cn node-js.com.cn node-js.hl.cn nodejs-tech.com.cn nodejs.hl.cn noqyjvypdehjiejt.chrmoee-google.com.cn nordd-vpn.com.cn nordk-vpn.com.cn nordm-vpn.com.cn nordp-vpn.com.cn nordpass.com.cn nordpass.hl.cn nordq-vpn.com.cn nordr-vpn.com.cn nords-vpn.com.cn nordt-vpn.com.cn nordv-vpn.com.cn nordvpn-net.com.cn nordvpn-net.hl.cn nordvpn.com.cn nordvpnj.com.cn nordvpno.com.cn nordx-vpn.com.cn nordz-vpn.com.cn note-youdao.hl.cn notepad-a.com.cn notepad-b.com.cn notepad-c.com.cn notepad-cn.cn notepad-d.com.cn notepad-e.com.cn notepad-f.com.cn notepad-g.com.cn notepad-h.com.cn notepad-i.com.cn notepad-j.com.cn notepad-plus.com.cn notepad-zh.cn notepadg.cn notepadn.cn notepadplus.hl.cn notepadu.cn now-kuailian.com.cn nphz023bugs8x8re.openclawa-ai-ai.com.cn nphz023bugs8x8re.openclawa-zh.com.cn npunaybp813e39m1.chrmoee-google.com.cn nqsxgiud4n.kuailiankao.com.cn nvidia-ai.com.cn nvidia-ai.hl.cn nvidia-cn.hl.cn nvidia-cndrivers.com.cn nvidia-download.com.cn nvidia-driver.com.cn nvidia-driver.hl.cn nvidia-drivers.com.cn nvidia-drv.com.cn nvidia-en.com.cn nvidia-gpu.com.cn nvidia-gpu.hl.cn nvidia-hpc.com.cn nvidia-lab.com.cn nvidia-pc.com.cn nvidia-pro.com.cn nvidia-robots.com.cn nvidia-smi.com.cn nvidia-smi.hl.cn nvidia-stock.com.cn nvidia-stock.hl.cn nvidia-tech.com.cn nvidia-zh.com.cn nvidia-zol.com.cn nvidia-zol.hl.cn nvidiacn-drivers.com.cn nvidiacom-content.com.cn nvidiacom-content.hl.cn nvidiadrivers.com.cn nvidiadrivers.hl.cn nvidiagww.com.cn nw-clash.com.cn nwq-bite.com.cn nwq-sogou.com.cn nwq-wps.com.cn nxi3cywkq1rdcf9n.clashsite.com.cn nyyu8cmv4fragtga.kuaibhilian.com.cn o9uvnbzmjk.bt-j.com.cn oa-bayeeglobal.com.cn oa-bayeeglobal.hl.cn oa-sys.com.cn oappneb.com oasys.hl.cn obs-app.com.cn obs-bygg.com.cn obs-cn.com.cn obs-live.hl.cn obs-project.hl.cn obs-studio.com.cn obs-studio.hl.cn obs-tool.com.cn obs-zh.cn obsproject-ai.com.cn obsproject-ai.hl.cn obsproject-en.com.cn obsproject-forum.com.cn obsproject-forum.hl.cn obsstudio-app.com.cn obsstudio-app.hl.cn obsstudio.hl.cn ocam-apps.com.cn ocam-gw.com.cn ocam-gw.hl.cn ocam-pc.com.cn ocam-soft.com.cn ocam-zh.com.cn ocam-zh.hl.cn ocam.hl.cn od-clash.com.cn of-feiji.com office-wpscn.com.cn office.hl.cn officecn-wps.com.cn official-wps.cn officialwps.com.cn ofplayer.com.cn ohryb1orpl.app-openclaw.com.cn oiocnmbvnksdjfkhs-oss.top oj44472.com ok-shanlianvpn.com.cn ok0bqpn1rppg10jc.kuaibhplian.com.cn okuailiani.com.cn okx-usd.com.cn one-dingdin.com.cn one-todesk.com.cn onedrive-live.com.cn onedrive.hl.cn onekeyrestore.com.cn onekeyrestore.hl.cn online.cn-quarkx.com online.haozips.com online.jushuitans.com online.ludashis.com online.processons.com online.weixinsrf.com online.zh-diskgenius.com online.zh-drivergenius.com online.zh-drvceo.com onlineocr.com.cn onlineocr.hl.cn only-office.hl.cn onlyoffiae.hl.cn onlyoffica.com.cn ooawx7prht7mmo86.clashz.com.cn op-jinshandazitong.com.cn op-ludashi.com.cn op-qudongjingling.com.cn open-clash.com open-clash.com.cn open-vpn.com.cn open-wps.hl.cn openalternative.cn openclaaw.com.cn openclaw-app.com.cn openclaw-pc.com.cn openclaw-web.com.cn openclawa-ai-ai.com.cn openclawa-zh.com.cn openclaws-ai.com.cn openclaws-ai.hl.cn openclawzh.com.cn openoffica.com.cn openoffice.hl.cn opera-browser.com.cn opera-browser.hl.cn opera-chromee.hl.cn opera-en.com.cn opera-en.hl.cn opera-ie.com.cn opera-web.com.cn opera-web.hl.cn opera-zh.com.cn operagx.com.cn operagx.hl.cn operaw.com.cn operaw.hl.cn oray-a.com.cn oray-apps.com.cn oray-b.com.cn oray-c.com.cn oray-ch.com.cn oray-d.com.cn oray-desk.com.cn oray-e.com.cn oray-f.com.cn oray-g.com.cn oray-h.com.cn oray-i.com.cn oray-j.com.cn oray-mie.com.cn oray-oapp.com.cn oray-opc.com.cn oray-orc.com.cn oray-osc.com.cn oray-oxz.com.cn oray-sco.com.cn oray-soc.com.cn oray-sunlogni.com.cn oray-wbe.com.cn oray-xrkoray.com.cn orayoe.com.cn orayoi.com.cn orayoo.com.cn orayop.com.cn orayoq.com.cn orayor.com.cn orayot.com.cn orayou.com.cn orayow.com.cn orayoy.com.cn org-km.com.cn origin-lab.com.cn origin-lab.hl.cn origin.hl.cn originsoft.com.cn orxehdj.cn oss-asdhiuhnsdwudsad.com ott-todesk.com.cn oulu-new.com.cn oulupc.com.cn oupengpc.com.cn out-look.com.cn outlook-en.com.cn outlook-for.com.cn outlook-for.hl.cn outlook-mail.com.cn outlook-mail.hl.cn outlook-office.com.cn outlook-office.hl.cn outlookfor.com.cn outlookfor.hl.cn oyoudao.com.cn", "批量补充"],
      ["P–Q 字母区", "p6u0av2mrg.360-chromea.com.cn pa-meitu.com.cn pa-shanlian.com.cn page-admin.site paintnet.com.cn palemoon.com.cn palocnnmy6h.com pan-115.com.cn pan-baidu.com pan-quark-cn.hl.cn pan-quark-zh.com.cn pan-quark-zh.hl.cn pan.cn-quarkx.com panbaidus.com.cn panbaidus.hl.cn panbitqiu.com.cn panel.ai-shanlianvpn.com.cn panel.aisi-mn.com.cn partner-zhibo.com.cn partners-hikvision.com.cn pay.xddq123.cc payaneer.com.cn payments.bqkuailian.com.cn payoneer.hl.cn pc-163music.com.cn pc-2345hao.com.cn pc-360qudong.com.cn pc-ajs.com.cn pc-anjian.com.cn pc-anjian.hl.cn pc-asus.com.cn pc-asus.hl.cn pc-baijing.hl.cn pc-bitcomet.com.cn pc-blackmagicdesignw.com.cn pc-bodian.com.cn pc-bt.com.cn pc-camscanner.com.cn pc-canva.hl.cn pc-capcutsw.com.cn pc-clahs.com.cn pc-deepseekch.com.cn pc-dianxiaomiw.com.cn pc-diskgenius.com.cn pc-drivers.com.cn pc-drvceo.com.cn pc-drvceo.hl.cn pc-drvsky.com.cn pc-expresvpn.hl.cn pc-feishu.hl.cn pc-haozipw.com.cn pc-imusic.com.cn pc-jianying.hl.cn pc-kapersky.com.cn pc-kapersky.hl.cn pc-kdocs.hl.cn pc-km.com.cn pc-kugou.hl.cn pc-kugouw.com.cn pc-letsvpn.hl.cn pc-ludashi.hl.cn pc-meitu.org pc-memreduct.com.cn pc-metamask.com.cn pc-microsoft-edges.hl.cn pc-microsoftsw.com.cn pc-mumumoniqi.com.cn pc-mydrivers.com.cn pc-mydriversw.com.cn pc-nvidia.com.cn pc-orayi.com.cn pc-outlook.com.cn pc-pinduoduo.hl.cn pc-processon.hl.cn pc-proton-vpn.com.cn pc-proton.com.cn pc-qianniu.hl.cn pc-qishui.com pc-qishuiapp.com.cn pc-qqyinyuew.com.cn pc-qtfm.com.cn pc-qudongrensheng.com.cn pc-qudongrenshengs.com.cn pc-qudongzongcai.com.cn pc-qyweixinw.com.cn pc-shadowocket.com.cn pc-spotify.com.cn pc-spotify.hl.cn pc-taptap.com.cn pc-tbtool.hl.cn pc-tim-qq.com.cn pc-todeks.com.cn pc-todeskr.com.cn pc-ucw.com.cn pc-uudesk163.com.cn pc-uuyc.com.cn pc-uuyu.com.cn pc-wangdian.hl.cn pc-work-qianniuw.com.cn pc-wsl.com.cn pc-xrkoray.com.cn pc-yasuo360.com.cn pc-zhibobanlv.com.cn pc-ziniao.com.cn pc-ziniaogw.com.cn pc.c-eyy.com.cn pc.c-kuaimiao.com.cn pc.dasasfafspc.xyz pcfeijiduan.com pcgashi.com.cn pcgashi.hl.cn pcgeshi-app.com.cn pcloud.hl.cn pcstory.com.cn pcstory.hl.cn pdd-seller.com.cn pddshangjia.com.cn pddshangjia.hl.cn pdf24.hl.cn pdfescape.com.cn pdfescape.hl.cn pdfguru.com.cn pdfguru.hl.cn pdfwondershare.com.cn pdfwondershare.hl.cn pdfxchange.com.cn pdfzhuanghuanqi.com.cn pdfzhuanghuanqi.hl.cn pdgr2dxfpz.cdn-kuaimiao.com.cn pe-wegame.com.cn peazip.cn peazips.com.cn peazips.hl.cn pf-erp321.com.cn pg-wegame.com.cn photogrib.com.cn photogrld.hl.cn photokit.com.cn photokit.hl.cn photopea-pc.com.cn photopea-pc.hl.cn photopea.hl.cn photorec.com.cn photorec.hl.cn photoscape.com.cn photoshop-app.com.cn photoshop-free.com.cn picotorrent.com.cn pin-duoduo.com.cn pin-duoduo.hl.cn pinduoduo-app.com.cn pinduoduo-buy.com.cn pinduoduo-go.com.cn pinduoduo-gw.com.cn pinduoduo-gw.hl.cn pinduoduo-ma.com.cn pinduoduo-ma.hl.cn pinduoduo-mai.com.cn pinduoduo-mai.hl.cn pinduoduo-mms.com.cn pinduoduo-mms.hl.cn pinduoduo-shop.com.cn pinduoduo-store.com.cn pinduoduo-store.hl.cn pingcade.com.cn pingcode.hl.cn pituruanjian.com.cn pituruanjian.hl.cn pixso-ui.com.cn pixso-ui.hl.cn pleasecloud.oss-ap-southeast-7.aliyuncs.com pn-clash.com.cn po-line.com.cn podcast-apple.com.cn podcast-apple.hl.cn polarisoffice.com.cn polarisoffice.hl.cn portal.aiqiyi-j.com.cn post-office.com.cn postman-api.com.cn postman.hl.cn postmancn.cn potato-a.com.cn potato-b.com.cn potato-c.com.cn potato-d.com.cn potato-e.com.cn potato-f.com.cn potato-g.com.cn potato-h.com.cn potato-i.com.cn potato-j.com.cn potato-jvip.com.cn potatovv.com.cn pototo.com.cn pototo.hl.cn potplay.com.cn potplayeer.com potplayer-dev.com.cn potplayer-dev.hl.cn potplayer-en.com.cn potplayer-en.hl.cn potplayer-global.com.cn potplayer.net.cn potplayera.com potplayerr.com.cn potplayersetup.oss-cn-hongkong.aliyuncs.com powerarchiver.com.cn ppc-quickq.com.cn ppmuisc.com.cn pqr-sougou.com.cn pqr-youdao.com.cn pr-huorong.com.cn pr-todesk.com.cn premier-of.com.cn premiere-adobe.com.cn premiere-pro.com.cn premierepro.hl.cn privatevpn.com.cn privatevpn.hl.cn pro-diskgenius.com.cn pro-feiji.com.cn pro-migu.hl.cn pro-todesk.com.cn process-flow.com.cn process-on.com.cn process-on.hl.cn processan.com.cn processan.hl.cn processon-ai.com.cn processon-ai.hl.cn processon-app.com.cn processon-app.hl.cn processon-apps.com.cn processon-coop.com.cn processon-coop.hl.cn processon-io.hl.cn processon-live.com.cn processon-sw.com.cn processon-sw.hl.cn processoncoop.com.cn processonopt.com.cn processons.com processontemp.com.cn project-libre.com.cn protanvpn.com.cn protome.com.cn proton-vpn.hl.cn protonaa.com.cn protonapps.com.cn protoncvt.com.cn protonevpn.com.cn protoni.oss-cn-hongkong.aliyuncs.com protonm.com.cn protonocvpn.com.cn protonu.com.cn protonvpa.com.cn protonvpd.com.cn protonvpe.com.cn protonvpn-ch.com.cn protonvpn-cn.hl.cn protonvpn-zh.com.cn protonvpn.hl.cn protonvpn1.com.cn protonvpnofficial.com protonvvv.com.cn protonweb.com.cn protoon.com.cn psolt.cc pti9m6hi80x4kgaq.kuaibhulian.com.cn ptwolcn.apf-wps.com.cn pub-052365670a79471c92f1ba4fe3a9809a.r2.dev pub-628777e1ddee42f0b4de5bc169955ec2.r2.dev pub-6cf9ff16f91d437d936da29199e046bf.r2.dev pub-87ea43ed9cee42029613408106d0792a.r2.dev pub-ad4e3a1af3ca4ac398bcb319f5932682.r2.dev pub-bc1b2031e53e410083797877cdade94d.r2.dev pub-e22d477af6d6411a983fd19e6c5b2337.r2.dev pul-doubao.com.cn puttyt.com pvpmw6x7oy7cinqt.kuailianpcapk.com.cn px-pinduoduo.com.cn python-a.com.cn python-b.com.cn python-c.com.cn python-cn.com.cn python-cn.hl.cn python-d.com.cn python-e.com.cn python-f.com.cn python-g.com.cn python-h.com.cn python-i.com.cn python-j.com.cn python.hl.cn q5lvoru200p4om2y.kuaibhilian.com.cn qbittorrentl.com.cn qbittorrentl.hl.cn qbittorrents.com.cn qbittorrents.hl.cn qbittorrentt.cn qck-quickq.cn qckq1-quickq.cn qckq1-quickq.com.cn qckq1quickq.cn qckq1quickq.com.cn qd-dashi.com.cn qd-dashi.hl.cn qd-dashiw.com.cn qd-rapoo.com.cn qd-rapoo.hl.cn qd160.com.cn qd160.hl.cn qdrant.clashz.com.cn qen-sogou.com.cn qf.24vv.cn qgis-zh.cn qgswi.360-chromeb.com.cn qhjtg2666m2v3smi.cl-clash.com.cn qi-quickq.cn qian-wen.com.cn qianniu-1688.hl.cn qianniu-app.com.cn qianniu-app.hl.cn qianniu-page.com.cn qianniu-page.hl.cn qianniu-qn.com.cn qianniu-qn.hl.cn qianniu-saas.com.cn qianniu-shop.com.cn qianniu-shop.hl.cn qianniu-work.hl.cn qianniu-works.com.cn qianniu-works.hl.cn qianniuapp.com.cn qianniuerp.com.cn qianniuerp.hl.cn qianniuko.com.cn qianniuko.hl.cn qianniuok.com.cn qianniuwork.hl.cn qianwenai-pc.com.cn qidianqq.com.cn qidianqq.hl.cn qiguangit.hl.cn qingshanpdf.com.cn qingshanpdf.hl.cn qingting-fm.hl.cn qingtui.com.cn qingtui.hl.cn qipao-music.com.cn qishuei-a.com.cn qishuei-b.com.cn qishuei-c.com.cn qishuei-d.com.cn qishuei-e.com.cn qishuei-f.com.cn qishuei-g.com.cn qishuei-h.com.cn qishuei-i.com.cn qishuei-j.com.cn qishui-audio.com.cn qishui-china.com qishui-douyin.hl.cn qishui-guide.com.cn qishui-ios.com.cn qishui-net.com.cn qishui-os.com.cn qishui-pc.com qishui-player.com.cn qishui-radio.com.cn qishui-sing.com.cn qishui-sing.hl.cn qishui-song.com.cn qishui-sos.com.cn qishui-svip.com.cn qishui-tunes.com.cn qishui-vip.com.cn qishui.dev qishuiapp.com qishuiapps.com.cn qishuidy.hl.cn qishuifm.com.cn qishuigw.com.cn qishuihe.com.cn qishuihe.hl.cn qishuihi.com.cn qishuiib.com qishuiim.com qishuiis.com qishuiiu.com qishuill.com qishuimac.com.cn qishuimusic-apps.hl.cn qishuimusic-gw.com.cn qishuimusic-pc.hl.cn qishuimusic-web.com.cn qishuimusic-zh.com.cn qishuimusic-zh.hl.cn qishuiplayer.com.cn qishuiplayer.hl.cn qishuisong.com.cn qishuiye-app.com.cn qishuiyinyue-bn.com.cn qishuiyinyue-dl.com.cn qishuiyinyue-fj.com.cn qishuiyinyue-gx.com.cn qishuiyinyue-kt.com.cn qishuiyinyue-mh.com.cn qishuiyinyue-qp.com.cn qishuiyinyue-ry.com.cn qishuiyinyue-xs.com.cn qishuiyinyue-zw.com.cn qishuiyinyuevv.com.cn qishuiyy-jvip.com.cn qishuiyy1.com.cn qishuiyyds.com.cn qishuiyyss.com.cn qishuiza.com.cn qishuiza.hl.cn qishul.com qissimusic.com.cn qisuhi-mis.com qisuhi-mues.com qiyou-vpn.com.cn qk-quickq.cn qkq-quickq.cn qkq-quickq.com.cn qkquickq.cn qln0o1mgng.ok-shanlianvpn.com.cn qmfqmpn3f8e7t5lt.app-openclaw.com.cn qmusic.hl.cn qmxcczh.kuaibhilian.com.cn qn-taobao.com.cn qnfyg.com.cn qnfyg.hl.cn qnpar.cn qnwork.com.cn qnwork.hl.cn qp-clash.com.cn qpk-bite.com.cn qpk-sogou.com.cn qpk-wps.com.cn qq-appstore.com.cn qq-chromeee.com.cn qq-chromeee.hl.cn qq-musicw.hl.cn qq-quickq.cn qq-shurufa.com.cn qq-shurufa.hl.cn qq-tengxuna.com.cn qq-tengxunb.com.cn qq-tengxunc.com.cn qq-tengxund.com.cn qq-tengxune.com.cn qq-tengxunf.com.cn qq-tengxung.com.cn qq-tengxunh.com.cn qq-tengxuni.com.cn qq-tengxunj.com.cn qq-weixinsrf.com.cn qq-weixinsrf.hl.cn qq-yinyue.hl.cn qqickq.com.cn qqlele.com.cn qqmuisc-tme.com.cn qqmusic-app.hl.cn qqmusic-apps.com.cn qqmusic-cn.com.cn qqmusic-cn.hl.cn qqmusic-gw.com.cn qqmusic-insight.com.cn qqmusic-my.com.cn qqmusic-my.hl.cn qqmusic-offline.com.cn qqmusic-opt.com.cn qqmusic-player.com.cn qqmusic-player.hl.cn qqmusic-podcast.com.cn qqmusic-song.com.cn qqmusic-web.com.cn qqmusics.com.cn qqmusics.hl.cn qqmusictx.com.cn qqmusictx.hl.cn qqpinyin-srf.com.cn qqpinyin-srf.hl.cn qqshurufa.hl.cn qqyinle.com.cn qr-jinshandazitong.com.cn qr-ludashi.com.cn qr-qudongjingling.com.cn qrwise.cc qs-166.oss-cn-hongkong.aliyuncs.com qs-clash.com.cn qshuiyy.com.cn qshuiyy.hl.cn qsyykkk.com.cn qtfmw.com.cn qtfmw.hl.cn qtscrcpy.cn quanshiyhy.com.cn quanshiyhy.hl.cn quantumki.hl.cn quantumkit.com.cn quark-apps.com.cn quark-apps.hl.cn quark-cloud.com.cn quark-cloud.hl.cn quark-doc.com.cn quark-drive.hl.cn quark-exe.com.cn quark-exe.hl.cn quark-gw.com.cn quark-icloud.com.cn quark-ie.com.cn quark-kit.com.cn quark-opt.com.cn quark-pc.com.cn quark-s.com.cn quark-ss.com.cn quark-tool.com.cn quark-us.com.cn quark-view.com.cn quark-wangpan.com.cn quark-wangpan.hl.cn quark-wp.com.cn quark-wp.hl.cn quark-yun.com.cn quark-yun.hl.cn quark-zone.com.cn quarkcx.com quarkdrive.com.cn quarkdrive.hl.cn quarke.com.cn quarkicloud.com.cn quarkpan.hl.cn quarkpc.com.cn quarks-ai.com.cn quarks-ai.hl.cn quarkstudy.com.cn quarkstudy.hl.cn quarkwangpan.com.cn quarkwp-pan.com.cn quarkwp-pan.hl.cn quarkwp.com.cn quarkwp.hl.cn quarkyun-apps.com.cn quarkyun-cn.com.cn quarkyun-pc.com.cn quarkyun-zh.com.cn quarkyun.com.cn quarkyun.hl.cn quarrk.com.cn qucikqhl.com.cn qudong-160.com.cn qudong-160.hl.cn qudong-a.com.cn qudong-b.com.cn qudong-bz.com.cn qudong-c.com.cn qudong-ceo.com.cn qudong-ceo.hl.cn qudong-cx.com.cn qudong-d.com.cn qudong-dashi.hl.cn qudong-dashiw.com.cn qudong-dashiw.hl.cn qudong-dashiwa.com.cn qudong-dashiwa.hl.cn qudong-dq.com.cn qudong-drive.com.cn qudong-drive.hl.cn qudong-e.com.cn qudong-ey.com.cn qudong-f.com.cn qudong-fs.com.cn qudong-g.com.cn qudong-gl.com.cn qudong-h.com.cn qudong-hot.com.cn qudong-hr.com.cn qudong-i.com.cn qudong-j.com.cn qudong-jingling.hl.cn qudong-jv.com.cn qudong-kl.com.cn qudong-kr.com.cn qudong-lenovo.hl.cn qudong-mn.com.cn qudong-new.com.cn qudong-nf.com.cn qudong-pn.com.cn qudong-qp.com.cn qudong-ren.com.cn qudong-sv.com.cn qudong-tb.com.cn qudong-uw.com.cn qudong-w.com.cn qudong-wk.com.cn qudong-xt.com.cn qudong-yd.com.cn qudong-zc.com.cn qudong-zc.hl.cn qudong-zx.com.cn qudonganzhuang.com.cn qudonganzhuang.hl.cn qudongceo.hl.cn qudongdashi-cn.com.cn qudongdashi-home.com.cn qudongdashi-lab.com.cn qudongdashi-qd.com.cn qudongdashi-view.com.cn qudongdashi-zh.com.cn qudongds.com.cn qudongelfw.hl.cn qudongguanli.com.cn qudongguanli.hl.cn qudongjingling-e.com.cn qudongjingling-e.hl.cn qudongjingling.hl.cn qudongjinglinga.com.cn qudongjinglingb.com.cn qudongjinglingc.com.cn qudongjinglingd.com.cn qudongjinglinge.com.cn qudongjinglingf.com.cn qudongjinglingg.com.cn qudongjinglingh.com.cn qudongjinglingi.com.cn qudongjinglingj.com.cn qudongjinglingk.com.cn qudongjinglingl.com.cn qudongjinglingm.com.cn qudongjinglingn.com.cn qudongjinglingo.com.cn qudongjinglingp.com.cn qudongjinglingq.com.cn qudongjinglingr.com.cn qudongjinglings.com.cn qudongjinglingt.com.cn qudongjinglingvv.com.cn qudongjl.com.cn qudongrs.com.cn qudongzc.hl.cn qudongzongcai.com.cn qudongzongcai.hl.cn qudongzx.com.cn qudongzx.hl.cn qudonjingling-jvip.com.cn quickiqt.com.cn quickiqu.com.cn quickq-ch.hl.cn quickq-fast.hl.cn quickq-hl.com.cn quickq-hll.com.cn quickq-jvip.com.cn quickq-kk.com.cn quickqaa.com.cn quickqan.com.cn quickqar.com.cn quickqbn.com.cn quickqce.com.cn quickqcf.com.cn quickqchpc.com.cn quickqci.com.cn quickqcj.com.cn quickqcl.com.cn quickqct.com.cn quickqcv.com.cn quickqcw.com.cn quickqcz.com.cn quickqee.com.cn quickqffl.com.cn quickqgx.com.cn quickqib.com.cn quickqig.com.cn quickqih.com.cn quickqim.com.cn quickqin.com.cn quickqip.com.cn quickqir.com.cn quickqit.com.cn quickqiv.com.cn quickqiw.com.cn quickqix.com.cn quickqiy.com.cn quickqiz.com.cn quickqjiashu.hl.cn quickqkco.com.cn quickqkpi.com.cn quickqkt.com.cn quickqlink.com.cn quickqmh.com.cn quickqmv.com.cn quickqnet.com.cn quickqnmd.com.cn quickqnnm.com.cn quickqnw.com.cn quickqon.com.cn quickqoo.com.cn quickqor.com.cn quickqsp.com.cn quickqtp.com.cn quickqu-co.com.cn quickqu-kxz.com.cn quickqu-orc.com.cn quickqu-oxz.com.cn quickqu-pc.com.cn quickqu-qui.com.cn quickqu-soc.com.cn quickqu-web.com.cn quickqu-xz.com.cn quickqu-zip.com.cn quickqub.com.cn quickqud.com.cn quickquf.com.cn quickqug.com.cn quickquh.com.cn quickquj.com.cn quickqul.com.cn quickquo.com.cn quickqup.com.cn quickqut.com.cn quickquv.com.cn quickqux.com.cn quickquz.com.cn quickqvj.com.cn quickqwc.com.cn quickqxi.com.cn quickqxo.com.cn quickqyo.com.cn quickqzb.com.cn quickqzw.com.cn quicktvv.com.cn quieackq.com.cn quivkqcom.hl.cn qwen-ai.com.cn qyweixin.hl.cn", "批量补充"],
      ["R–S 字母区", "r3pv5esuewvmhhql.kuailianwinpc.com.cn r53lexerq8.aisi-gh.com.cn radmin-lab.com.cn radmin-lan.hl.cn radmin-net.com.cn radmin-net.hl.cn radminvpn-app.com.cn radminvpn-net.com.cn radminvpn-net.hl.cn radminvpn.hl.cn rainmeter-zh.cn raoc7crjf5mjzc42.apg-wps.com.cn rapoo-drive.com.cn rapoo-drive.hl.cn rapoo-ghub.com.cn rapoo-ghub.hl.cn rapoo-hub.com.cn rapoo-hub.hl.cn rapoo-hubw.com.cn rapoo-hubw.hl.cn rapooqudong.com.cn rapooqudong.hl.cn readests.com.cn readests.hl.cn realtek-driver.com.cn realtek.hl.cn realvnc-yc.com.cn realvnc.hl.cn red.upclouds.org register-dingtalk.com.cn remote.aisi-mn.com.cn remote.memospheries.com remove-ai.com.cn remove-ai.hl.cn remove-bg.com.cn remove-zh.com.cn remove-zh.hl.cn remove.hl.cn removebg-zh.com.cn rename.hl.cn rest.bqkuailian.com.cn rest.clashz.com.cn retouch-pic.com.cn retouch-pic.hl.cn retouch-pics.com.cn retouch-pics.hl.cn retouchpics-xt.com.cn retouchpics-xt.hl.cn retouchpics.hl.cn retroarch.org.cn rgmytweb.kuaibhalian.com.cn rh-clash.com.cn rh1nwp1081dw6sth.kuaibhplian.com.cn ri-shanlian.com.cn risingbrowser.com.cn rj-feiji.com.cn rodmin-vpn.com.cn rodmin-vpn.hl.cn rt-clash.com.cn rtcd.com.cn rtlb3eikqxg9uypj.n-clash.com.cn rtlb3eikqxg9uypj.openclawa-zh.com.cn ru41dx1.com ruanjian-360.cn rubne1877.com rufus-ie.com.cn rufus-ie.hl.cn rufus-pc.com.cn rufus-zh.cn rufus-zh.com.cn rufusx.cn rustdesk.org.cn rustdeskk.com.cn rx-clash.com.cn rxfhkorzi1ba9ghk.new-shanlianvpn.com.cn ry-clash.com.cn rywfdsuottt.oss-cn-hongkong.aliyuncs.com s-feiji.com.cn s-quark.com.cn s-snipaste.com.cn s-sogou.hl.cn safaribrowser.com.cn safaribrowser.hl.cn safeaw.com.cn safebox360.cn safedw.com.cn safehw.com.cn safemw.com.cn safew-apptop.com.cn safew-ios.com.cn safew-jvip.com.cn safew-sos.com.cn safew-vip.com.cn safeway-safew.com.cn safewgw.com.cn safewvv.com.cn safewxz.com.cn sahnlianvpn.com.cn samsungw.com.cn samsungw.hl.cn sandbox.ai-shanlianvpn.com.cn sandboxie-jvip.com.cn sandboxievv.com.cn sandboxieww.com.cn sanliann.com.cn sanlianv.com.cn santiaoliaotian.com.cn santiaoml-jvip.com.cn santiaovv.com.cn sba2owa824j53roc.apd-wps.com.cn sba2owa824j53roc.aph-wps.com.cn sbgfh.oss-cn-hongkong.aliyuncs.com sboqy63.cdn-wps-wps.com.cn scratch-zh.cn scrcpy-zh.cn screenapp.com.cn screenapp.hl.cn sdnau254.com secure.chuansuokvpn.com.cn sefaw-vip.com.cn sejda.com.cn sejda.hl.cn seo-tg-yy168796.com.cn server-emule.com.cn setup-bing.oss-ap-southeast-1.aliyuncs.com seven-zip.hl.cn sfafew.com.cn sftp.aisi-mn.com.cn sftp.baidu-b.com.cn sg-sogou.cn sgnal.com.cn sgsogou.cn sgsogou.com.cn shadawrocket.com.cn shadowrockert.com.cn shadowrocket-app.com.cn shadowrocket-app.hl.cn shadowrocket-cn.com.cn shadowrocket-va.com.cn shadowrocket-vd.com.cn shadowrocket-ve.com.cn shadowrocket-vf.com.cn shadowrocket-vg.com.cn shadowrocket-vh.com.cn shadowrocket-vi.com.cn shadowrocket-vj.com.cn shadowrocket-vk.com.cn shadowrocket-vl.com.cn shadowrocket-vo.com.cn shadowrocket-vp.com.cn shadowrocket-vq.com.cn shadowrocket-vr.com.cn shadowrocket-vs.com.cn shadowrocket-vt.com.cn shadowrocket-vu.com.cn shadowrocket-vw.com.cn shadowrocket-vy.com.cn shadowrocket-vz.com.cn shadowrocket-zh.org.cn shadowrocket.hl.cn shafnlian.com.cn shainlian.com.cn shalian.com.cn shandianss.com.cn shandianss.hl.cn shanilan.com.cn shanlian-cn.com.cn shanlian-org.com.cn shanlianetm.com.cn shanliankk.com.cn shanlianlianvpn.com.cn shanlianln.com.cn shanlianmv.com.cn shanliannapp.com.cn shanliannp.com.cn shanliannpn.com.cn shanliannv.com.cn shanlianpn.com.cn shanlianpvn.com.cn shanliantt.com.cn shanlianvpn-apps.com.cn shanlianvpn.hl.cn shanlianvpn.org.cn shanlianvvn.com.cn shanlilanvpn.com shanllan.com.cn shanllianvp.com.cn shanlvpnn.com.cn shimo-docs.com.cn shimo-wd.com.cn shimoapp.com.cn shimowd.hl.cn shnslianvpn.com.cn shotcut.org.cn shubiao-qd.com.cn shubiaoqudong.com.cn shudaxia-video.com.cn shudaxia-video.hl.cn shudaxiaapp.com.cn shudaxiaapp.hl.cn shujuhuifu.hl.cn shujuwa.hl.cn shurufa-baidu.hl.cn shurufa-doubao.hl.cn shurufa-sogou-cn-com.cn si-sogou.cn signail.com.cn signal-a.com.cn signal-b.com.cn signal-c.com.cn signal-d.com.cn signal-e.com.cn signal-f.com.cn signal-g.com.cn signal-h.com.cn signal-i.com.cn signal-j.com.cn signalvv.com.cn signaturegen-ai.com.cn signaturegen-ai.hl.cn sigua-a.com.cn sigua-b.com.cn sigua-c.com.cn sigua-d.com.cn sigua-e.com.cn sigua-f.com.cn sigua-g.com.cn sigua-h.com.cn sigua-i.com.cn sigua-j.com.cn siguaya-ch.com.cn siguaya-co.com.cn siguaya-pc.com.cn siguaya-sco.com.cn siguaya-sg.com.cn siguaya-soc.com.cn siguaya-web.com.cn siguaya-xz.com.cn siguaya-zh.com.cn siguaya-zip.com.cn sisogou.cn sisogou.com.cn siweidaotu.hl.cn siweidaotv.com.cn sixfast.com.cn sixfast.hl.cn sjzr68.oss-cn-hongkong.aliyuncs.com sk-metamask.com.cn sk7ls4c05esi9s3p.kuailianpcapk.com.cn sketch.hl.cn sky-todesk.com.cn skype-app.com.cn skypei.com.cn skypei.hl.cn skypevv.com.cn sl3.oss-ap-southeast-1.aliyuncs.com sleipnir.com.cn slianvpn.com.cn slimjet.com.cn smallpdf.hl.cn smisogou.com.cn smsogou.cn smsogou.com.cn smtp.aisi-ef.com.cn smtp.aisi-mn.com.cn smtp.baidu-b.com.cn snagit-free.com.cn snagit-tool.com.cn snipaslte.com.cn snipaste-a.com.cn snipaste-b.com.cn snipaste-c.com.cn snipaste-d.com.cn snipaste-e.com.cn snipaste-f.com.cn snipaste-g.com.cn snipaste-h.com.cn snipaste-i.com.cn snipaste-j.com.cn snipaste-jvip.com.cn snipasteappa.cn snipastei.com.cn snipastevv.com.cn sniposte.com.cn sniposte.hl.cn snlpaste.com.cn so-json.com.cn so-sogou.cn sodamusic1.oss-cn-hongkong.aliyuncs.com sodapdf.com.cn sofew.hl.cn soft-tbool.com.cn soft.360yasuo.com soft.cn-capcut.com soft.cn-firefoxs.com soft.cn-streamingtool.com soft.cn-ucbrowser.com soft.microsoft-edgew.com soft.qianniutb.com soft.qyweixins.com softc.com.cn softmanager-360.cn softw.com.cn softwarebutler.cn sog-sogou.cn sogo-sogou.cn sogo-sogou.com.cn sogou-alc.com.cn sogou-ap.com.cn sogou-apps.hl.cn sogou-apss.com.cn sogou-browser.hl.cn sogou-browsers.hl.cn sogou-bz.com.cn sogou-ch.com.cn sogou-chromees.com.cn sogou-dl.com.cn sogou-fng.com.cn sogou-jow.com.cn sogou-mvh.com.cn sogou-nkd.com.cn sogou-oe.com.cn sogou-oi.com.cn sogou-oq.com.cn sogou-or.com.cn sogou-ot.com.cn sogou-ou.com.cn sogou-ow.com.cn sogou-oy.com.cn sogou-qh.com.cn sogou-sa.com.cn sogou-sb.com.cn sogou-sc.com.cn sogou-sd.com.cn sogou-se.com.cn sogou-sf.com.cn sogou-sh.com.cn sogou-si.com.cn sogou-sj.com.cn sogou-sk.com.cn sogou-sl.com.cn sogou-sm.com.cn sogou-sn.com.cn sogou-sp.com.cn sogou-sq.com.cn sogou-ss.com.cn sogou-st.com.cn sogou-sv.com.cn sogou-sw.com.cn sogou-sx.com.cn sogou-sy.com.cn sogou-sz.com.cn sogou-tp.com.cn sogou-xr.com.cn sogou-xz.com.cn sogouch.com.cn sogoucloud.com.cn sogoupinyin.hl.cn sogousrf-cn.hl.cn sologo-ai.com.cn sologo-ai.hl.cn sosogou.cn sougou-app-com.cn sougou-bnbrowser.com.cn sougou-chromea.com.cn sougou-chromeb.com.cn sougou-chromec.com.cn sougou-chromed.com.cn sougou-chromee.com.cn sougou-chromef.com.cn sougou-chromeg.com.cn sougou-chromeh.com.cn sougou-chromei.com.cn sougou-chromej.com.cn sougou-com.cn sougou-dlbrowser.com.cn sougou-fjbrowser.com.cn sougou-gxbrowser.com.cn sougou-ktbrowser.com.cn sougou-mhbrowser.com.cn sougou-qpbrowser.com.cn sougou-rybrowser.com.cn sougou-xsbrowser.com.cn sougou-zwbrowser.com.cn sougoullq-jvip.com.cn sougoullqvv.com.cn sougoushurufa-jvip.com.cn sougouvv.com.cn sougouyy.com.cn sourceforges.com.cn sp-clash.com.cn speebtest.com.cn speebtest.hl.cn speedtest-apps.com.cn speedtest-by.com.cn speedtest-cn.com.cn speedtest-cn.hl.cn speedtest-free.com.cn speedtest-free.hl.cn speedtest-help.com.cn speedtest-im.com.cn speedtest-im.hl.cn speedtest-net.com.cn speedtest-pc.com.cn speedtest-pc.hl.cn speedtest-test.com.cn speedtest-the.com.cn speedtest-web.com.cn speedtest-web.hl.cn speedtest-world.com.cn speedtest-world.hl.cn speedtest-zh.com.cn speedtest-zh.hl.cn speedtest-zkd.com.cn speedtest-zkd.hl.cn speedtest.hl.cn sphsptq.com.cn sphsptq.hl.cn spotify-free.com.cn spotify-free.hl.cn spotify-us.com.cn spotify-us.hl.cn spotify-web.com.cn spotifys.com.cn spotifys.hl.cn squirrelvpn.com.cn squirrelvpn.hl.cn sr-clash.com.cn srf-doubao.hl.cn srf-xunfei.com.cn ss-anydesk.com.cn ssh.aiqiyi-a.com.cn ssh.aisi-mn.com.cn ssh.baidu-b.com.cn ssl-quickq.com.cn sso.bqkuailian.com.cn sso.g-clash.com.cn sso.hclash.com.cn ssoss-vip.com.cn st-jinshandazitong.com.cn st-ludashi.com.cn st-qudongjingling.com.cn stage.api.iclash.com.cn staging-app.iclash.com.cn steam-app.com.cn steam-community.com.cn steam-dota.com.cn steam-dota.hl.cn steam-join.com.cn steam-search.com.cn steamcn.hl.cn steamcommunity.hl.cn steamjsq.com.cn steamjsq.hl.cn steampower.com.cn steampower.hl.cn steamstore.com.cn steamstore.hl.cn stellarinfo.com.cn stellarinfo.hl.cn stellarplayers.com.cn stellarplayers.hl.cn store-hikvision.com.cn store.clashz.com.cn store.hclash.com.cn storefront.bqkuailian.com.cn storefront.hclash.com.cn streaming-tool.com.cn streaming-tool.hl.cn streamingtool-douyin.hl.cn streamingtool-zb.com.cn streamingtool.com.cn stu-sougou.com.cn stu-youdao.com.cn sunflower-remote.com.cn sunlog-in.com.cn sunlog-oray.cn sunlog-xrk.com.cn sunlog.com.cn sunlogi-n.com.cn sunlogin-app.com.cn sunlogin-beir.com.cn sunlogin-deir.com.cn sunlogin-orag.hl.cn sunlogin-oray.hl.cn sunwoosoft.com.cn sunwoosoft.hl.cn supermium.com.cn support-hp.com.cn support-hp.hl.cn support-huipu.hl.cn support-lenovo.com.cn support-lenovo.hl.cn support-logi.com.cn support-logi.hl.cn support365.com.cn supportgenius.com.cn supportgenius.hl.cn supporthp.com.cn supportlenovo.hl.cn supportpro.com.cn supports-google.com.cn supports-google.hl.cn supports-huipu.com.cn supports-huipu.hl.cn supports-lenovo.com.cn supports-lenovo.hl.cn supportshp.com.cn supportshp.hl.cn supportslenovo.com.cn supportslenovo.hl.cn surfshork.com.cn surfshork.hl.cn sxdebcn.apg-wps.com.cn sycm.hl.cn sysceo-app.com.cn sysceo-bbs.com.cn sysceo-ceo.com.cn sysceo-dc.com.cn sysceo-dcw.com.cn sysceo-dll.com.cn sysceo-driver.com.cn sysceo-drv.com.cn sysceo-hl.com.cn sysceo-opt.com.cn sysceo-pe.com.cn sysceo-pkg.com.cn sysceo-pro.com.cn sysceo-qd.hl.cn sysceo-sys.com.cn sysceo-usm.com.cn sysceo-vip.com.cn sysceo-zx.com.cn sysceo-zx.hl.cn syszongcai.com.cn syszongcai.hl.cn", "批量补充"],
      ["T–Z 字母区", "t16v5o3bfqhen8g9.apj-wps.com.cn t2trgcigrscue1rh.kuailiancda.com.cn tabbitw.com.cn tabbitw.hl.cn tap-tap.hl.cn taptap-apps.com.cn taptap-apps.hl.cn taptap-game.com.cn taptap-game.hl.cn taptap-games.com.cn taptap-games.hl.cn taptap-pc.com.cn taptap-pc.hl.cn taptapgame.com.cn taptapgames.com.cn taptapgames.hl.cn taptapssl.com.cn taptapssl.hl.cn tbool.cn tbtol.cn tbtool-cn.hl.cn tbtool-zh.com.cn tdoesk.com.cn teambitian.com.cn teambition.hl.cn teams-bn.com.cn teams-gx.com.cn teams-ios.com.cn teams-jvip.com.cn teams-kt.com.cn teams-mh.com.cn teams-nw.com.cn teams-qp.com.cn teams-sos.com.cn teams-tp.com.cn teams-vip.com.cn teams-vj.com.cn teams-zb.com.cn teams-zw.com.cn teamslive.com.cn teamslive.hl.cn teamsvv.com.cn teamviewer-a.com.cn teamviewer-b.com.cn teamviewer-c.com.cn teamviewer-d.com.cn teamviewer-e.com.cn teamviewer-en.com.cn teamviewer-f.com.cn teamviewer-g.com.cn teamviewer-h.com.cn teamviewer-i.com.cn teamviewer-j.com.cn teamviewer-zh.com.cn tech-support.com.cn techpowerup-gpu.com.cn techpowerup-gpu.hl.cn teeenvogue.com telegram-hub.com.cn telegram-jvip.com.cn telegram-kk.com.cn telegram-zn.com.cn telegram.am.in telegramqunzu.com.cn telegramvv.com.cn telegramwebcn.com.cn telegramxiazai.com.cn telegreme.com.cn telescope.clashz.com.cn telrgmr.com.cn temporal.bqkuailian.com.cn test-ustc.com.cn test-ustc.hl.cn test.hclash.com.cn textin.hl.cn tfyxzai.com tg-qunfaa.com.cn tg-qunfab.com.cn tg-qunfac.com.cn tg-qunfad.com.cn tg-qunfae.com.cn tg-qunfaf.com.cn tg-qunfag.com.cn tg-qunfah.com.cn tg-qunfai.com.cn tg-qunfaj.com.cn thefloc.org theinpaint.com.cn theworlds.com.cn theworlds.hl.cn thsafjge.oss-cn-hongkong.aliyuncs.com thydxfix2cjqw0tx.apd-wps.com.cn tiangoowo-zh.com.cn tianlangyingshi.hl.cn tianqixiazai.oss-cn-hongkong.aliyuncs.com tianruo.hl.cn tianyi-pc.hl.cn tianyiyun.hl.cn tiktok-ads.com.cn tiktok-ads.hl.cn tiktok-cc.com.cn tiktok-tk.com.cn tiktok-videos.com.cn tiktok-web.com.cn tiktok-ze.com.cn tiktok-zh.com.cn timi-feiji.com.cn tlxsoft.hl.cn tm-clash.com.cn to-deskapp.com.cn to-orayy.com.cn todekis.com todesk-assp.com.cn todesk-b.com.cn todesk-bn.com.cn todesk-c.com.cn todesk-cc.com.cn todesk-d.com.cn todesk-dl.com.cn todesk-e.com.cn todesk-f.com.cn todesk-fj.com.cn todesk-g.com.cn todesk-gx.com.cn todesk-h.com.cn todesk-hz.com.cn todesk-i.com.cn todesk-j.com.cn todesk-jvip.com.cn todesk-kt.com.cn todesk-mh.com.cn todesk-qp.com.cn todesk-ry.com.cn todesk-todeskyc.com.cn todesk-xs.com.cn todesk-yc.com.cn todesk-yc.hl.cn todesk-yckz.com.cn todesk-zhcn.com.cn todesk-zw.com.cn todesk.cam todesk.cn.com todesk0.com.cn todesk1.com.cn todesk8.com.cn todeskai.com.cn todeske.com.cn todeski-org.com.cn todeskit.com todeskj.com todeskk.com todeskl.com todeskl.oss-cn-hongkong.aliyuncs.com todesky-web.com.cn todiesk.com.cn todisk-app.com.cn todisk-todisk.com.cn todsk.com.cn toesk.com.cn tokennpockeet.com tongdaxin.hl.cn tonghuashun-a.com.cn tonghuashun-b.com.cn tonghuashun-c.com.cn tonghuashun-d.com.cn tonghuashun-e.com.cn tonghuashun-f.com.cn tonghuashun-g.com.cn tonghuashun-h.com.cn tonghuashun-i.com.cn tonghuashun-j.com.cn tongshengchuanyiwang.com.cn tongshengchuanyiwang.hl.cn tool-deepl.com.cn topnet.tiankongnetwork.com torrent-sites.com.cn tp-clash.com.cn tqs-sogou.com.cn trace.bqkuailian.com.cn trancy.hl.cn traneasy.hl.cn traneosy.com.cn transchar.com.cn transchar.hl.cn translate-google.hl.cn translate-youdao.hl.cn translatorw.hl.cn translucenttb.com.cn transmissionbt.com.cn trello-app.com.cn trello-cn.hl.cn trello-free.com.cn trustwalletl.com.cn trustwallett.com.cn trustwalletw.com.cn trxdh.top tubuvpn.com.cn turbo-energy.com.cn turbo-energy.hl.cn turbo-vpn.com.cn turbo-vpn.hl.cn tvyan-col.com.cn tvyan.com.cn tw0wcaxlgp.kuailianrea.com.cn twinkstars.com.cn twinkstars.hl.cn twitter-ios.com.cn twitter-jvip.com.cn twitter-sos.com.cn twitter-vip.com.cn twittervvv.com.cn twk6.cn u-tools.hl.cn ubisoftzh.com.cn ublockorigin-crx.com.cn ublockorigin.com.cn uc-browserplus.com.cn uc-chromee.com.cn uc-quark.com.cn uc-web.hl.cn uc-webchromee.com.cn uc-webchromee.hl.cn uc-webkit.com.cn uc-webkit.hl.cn ucbrowser-app.hl.cn ucbrowser-hub.com.cn ucbrowser-pro.com.cn ucbrowser-ro.com.cn ucbrowser.hl.cn ucbrowserapp.hl.cn ucweb-chromee.com.cn ucweb-chromee.hl.cn ucweb-cn.com.cn ucweb-zh.com.cn ugsfri1qrq.clasho.com.cn ui-cn.com.cn ui-cn.hl.cn uiwoyaxcai.clashlive.com.cn ulk9wbezmh.clashday.com.cn ultraiso.hl.cn umi-ocr.com.cn umi-ocr.hl.cn unisapps.com.cn unisapps.hl.cn unispim.hl.cn uo-shanlian.com.cn upclouds.org uplay-sg.com.cn uplay-sg.hl.cn ups-tracking.com.cn uqitong.com us-okx.hl.cn us-quark.com.cn usb-qudong.com.cn usb-qudong.hl.cn ushareit.hl.cn utorrent-games.com.cn utorrent-pc.com.cn utorrent-soft.com.cn utorrent-soft.hl.cn utorrent-web.com.cn uu-163yc.com.cn uu-deskapp.com.cn uu-jiasuqi.com.cn uu-jiasuqi.hl.cn uu-yc163.com.cn uu-yc163.hl.cn uu-yuanc.com.cn uu163-jiasuqi.com.cn uu163-wyuu.com.cn uubooster.com.cn uudesk163app.com.cn uujiasu-163.com.cn uujiasuqi.com.cn uujiasuqi.hl.cn uuvpn-163.com.cn uuvpn-163.hl.cn uuwangyi.com.cn uuyc163-hl.com.cn uuycla.com.cn uuycontrol.com.cn uuycpro.com.cn uuyu-163.com.cn uv-ludashi.com.cn uv-qudongjingling.com.cn uvnc.com.cn uvnc.hl.cn uwsruijie.com.cn uwsruijie.hl.cn v-feiji.com.cn v-vip.com.cn v2-clash.com.cn v2raynapps.com.cn v3c3003uw5lrwa9g.kuaillianpc.com.cn v894gtgndrdtjbca.kuailianhya.com.cn v9aclhyd5gpuhaay.apf-wps.com.cn vegasprow.com.cn ventoy-zh.cn verge-verge.com.cn veryreport.com.cn veryreport.hl.cn vfgadfale.24vv.cn vga-drivers.com.cn viayoo-browser.com.cn viayoo-browser.hl.cn viayoo.com.cn viayoo.hl.cn viberr.com.cn vibervv.com.cn videolan-zh.com.cn videolan-zh.hl.cn videolang.com.cn videolang.hl.cn vika.hl.cn vip.zhifiji-o.com.cn virtualbox-org.com.cn virtualbox.hl.cn virtualboxx.cn visualstudio-code.com.cn visualstudio.hl.cn vitallacerda.com vivaldi-browser.hl.cn vivaldi-ie.com.cn vivaldi-winter.com.cn vivaldi.hl.cn vivaldigw.com.cn vivaldigw.hl.cn vivo-gw.com.cn vivo-gw.hl.cn vj-clash.com.cn vjp-bite.com.cn vjp-sogou.com.cn vjp-wps.com.cn vlcmediaplayer.cn vmware-workstation.com.cn vmware.hl.cn vmwaree.cn voicemod.com.cn voicemod.hl.cn voidtools.cn voidtools.hl.cn vpn-huojian.com.cn vpn-kuaiya.com.cn vpn-lankuai.com.cn vpn-mayi.com.cn vpn-mofang.com.cn vpn-qingshan.com.cn vpn-saidun.com.cn vpn-shendeng.com.cn vpn-suinyun.com.cn vpn-xingyun.com.cn vpn-xiyou.com.cn vrbrothers.com.cn vrbrothers.hl.cn vscode-tw.com.cn vscode.hl.cn vuplayer.com.cn vv-trello.com.cn vvoss-vip.com.cn vwx-sougou.com.cn vwx-youdao.com.cn vxec7srtza.nn-wps.com.cn w-wtalkx.com.cn w2.wangmeipo.cn w2nxb01e7ojzfh3h.cn w2r074z.top waixingrenpc.com.cn wandoujia-app.com.cn wandoujia.hl.cn wangdian-cn.hl.cn wangdian-erp.hl.cn wangdian-hc.com.cn wangdian-hc.hl.cn wangdianapp.com.cn wangdianbj.com.cn wangdiantong.hl.cn wangfei-pc.com.cn wangpan-ai.com.cn wangpan.hl.cn wangsuceshi.hl.cn wangsucs.com.cn wangsucs.hl.cn wangwang-a.com.cn wangwang-b.com.cn wangwang-c.com.cn wangwang-d.com.cn wangwang-e.com.cn wangwang-f.com.cn wangwang-g.com.cn wangwang-h.com.cn wangwang-i.com.cn wangwang-j.com.cn wangwangshangliao-bn.com.cn wangwangshangliao-gx.com.cn wangwangshangliao-kt.com.cn wangwangshangliao-mh.com.cn wangwangshangliao-nw.com.cn wangwangshangliao-qp.com.cn wangwangshangliao-tp.com.cn wangwangshangliao-vj.com.cn wangwangshangliao-zb.com.cn wangwangshangliao-zw.com.cn wangyi-a.com.cn wangyi-b.com.cn wangyi-c.com.cn wangyi-d.com.cn wangyi-e.com.cn wangyi-f.com.cn wangyi-g.com.cn wangyi-h.com.cn wangyi-i.com.cn wangyi-j.com.cn wangyiuu-a.com.cn wangyiuu-b.com.cn wangyiuu-c.com.cn wangyiuu-d.com.cn wangyiuu-e.com.cn wangyiuu-f.com.cn wangyiuu-g.com.cn wangyiuu-h.com.cn wangyiuu-i.com.cn wangyiuu-j.com.cn wangyiuu.hl.cn wangyiyouxiangvv.com.cn wangyiyunvv.com.cn wangyiyy.com.cn wanneng-ap.com.cn wannengqudong.hl.cn waterfox.com.cn wbtasdiapp-gm.icu wc-wps.cn wclbox.com.cn web-asus.com.cn web-browser360.com.cn web-browser360.hl.cn web-canvaw.hl.cn web-dingtalk.hl.cn web-diskgenius.com.cn web-drivergenius.com.cn web-drvsky.com.cn web-drvskys.com.cn web-emulator.com.cn web-emule.com.cn web-firefox.hl.cn web-jianlimoban.com.cn web-jushuitan.com.cn web-kuaishou.com.cn web-kugou.com.cn web-logitech.com.cn web-ludashi.hl.cn web-maxthon.com.cn web-motrix.com.cn web-nvidia.com.cn web-obsproject.hl.cn web-onlineocr.com.cn web-qqmusic.com.cn web-realvnc.com.cn web-taptaps.com.cn web-tim-qq.com.cn web-yuque.com.cn web.apf-wps.com.cn web.apg-wps.com.cn web.aph-wps.com.cn web.apj-wps.com.cn web.kuaibhilian.com.cn web.kuaibhulian.com.cn web3.iclash.com.cn webmail.aisi-ef.com.cn webmail.aisi-mn.com.cn webqishui.com.cn webquark.com.cn webrename.com.cn webrename.hl.cn webuc.hl.cn wed-huojian.com.cn wed-zoog.cc wegame-apps.com.cn wegame-gg.com.cn wegame-lat.com.cn wegame-lat.hl.cn wegame-lol.com.cn wegame-lol.hl.cn wegame-me.com.cn wegame-tx.com.cn wegame-tx.hl.cn weidian.hl.cn weidion.com.cn weixinduokai.hl.cn weixinqfzs.com.cn weixinshuru.com.cn weixinsrf-cn.com.cn weixinsrf-qq.com.cn weixinsrf-qq.hl.cn weixinsrf.com weixintype.com.cn weixinwork.hl.cn weixinxzs.com.cn weixinxzs.hl.cn weiyingao.oss-cn-hongkong.aliyuncs.com welcome-kdocs.com.cn welink-hw.com.cn welinkh.hl.cn welinkhua.com.cn welinkhua.hl.cn welinkhw.com.cn wen-metamask.com.cn wenjuanxing.com.cn wenjuanxing.hl.cn wep-kuailian.com.cn wepe.hl.cn wertreterhiunmv-oss.top wg-wegame.com.cn whatis-erp.com.cn whatis-erp.hl.cn whatsaap.cn wiezhibj.com.cn wiezhibj.hl.cn wifimaster.com.cn wifimaster.hl.cn win-bilibili.com.cn win-qiuckq.com.cn win-rar.hl.cn win-sunlogin.com.cn win-uuyc163.com.cn win.360yasuo.com win.7-zips.com win.cn-capcut.com win.cn-firefoxs.com win.cn-quarkx.com win.cn-streamingtool.com win.cn-ucbrowser.com win.haozips.com win.jushuitans.com win.kugouyinyues.com win.ludashis.com win.microsoft-edgew.com win.processons.com win.qianniutb.com win.qq-musics.com win.qyweixins.com win.weixinsrf.com win.zh-diskgenius.com win.zh-drivergenius.com win.zh-drvceo.com winarchiver.com.cn windows-jihuai.com.cn windows-jihuoa.com.cn windows-jihuob.com.cn windows-jihuoc.com.cn windows-jihuod.com.cn windows-jihuoe.com.cn windows-jihuof.com.cn windows-jihuog.com.cn windows-jihuoh.com.cn windowsloader.com.cn winhance-ghub.com.cn winhance-ghub.hl.cn winhance-hub.com.cn winhance-hub.hl.cn winhance-net.com.cn winhance-net.hl.cn winhances.com.cn winhances.hl.cn winhook-qsyy.com.cn winhook-qsyy.hl.cn winhq.org.cn winjihuovv.com.cn wink-oray.com.cn winrar-app.com.cn winrar-dl.com.cn winrar-en.com.cn winrar-gw.com.cn winrar-zh.hl.cn winrar-zol.com.cn winrari.com.cn winrari.hl.cn wins-oray.com.cn winscpc.com winscpp.cn winw-todesk.com.cn winzip-en.com.cn winzip-en.hl.cn winzipcn.com.cn winzipcn.hl.cn wireshark-zh.cn wirk-oray.com.cn wjcszs.com.cn wjcszs.hl.cn wkbrowsers.com.cn wkbrowsers.hl.cn wkp-wps.com.cn wlp-wps.com.cn wm-km.com.cn wnxphwast8.ab-ludashi.com.cn wofjgzh.kuaibhplian.com.cn wondershare.hl.cn word-office.com.cn word-pdf.com.cn word-press.hl.cn wordpress-zh.com.cn work-qianniu.hl.cn work-wecom.com.cn work-wps-office.com.cn work.qianniutb.com workbudby.hl.cn workbuddi.com.cn workbuddy-ai.com.cn workbuddy-ai.hl.cn workbuddy-lab.com.cn workbuddy-tc.com.cn workbuddy-tc.hl.cn workbuddy-tx.com.cn workbuddy-tx.hl.cn worktile.hl.cn worktilt.com.cn workweixin.hl.cn worlbfirst.com.cn worldfirst.hl.cn worldline.hl.cn worldllne.com.cn wow-dingtalk.com.cn woxapp.com.cn woxapp.hl.cn wp-quark.com.cn wp-quark.hl.cn wps-alc.com.cn wps-ap-wps.cn wps-bcd.com.cn wps-bp.cn wps-bs.cn wps-bx.cn wps-bz.com.cn wps-cf.cn wps-cn-wps.com.cn wps-ct.com wps-def.com.cn wps-dl.cn wps-download.hl.cn wps-ds.cn wps-editor.com.cn wps-editor.hl.cn wps-es.cn wps-ewm.cn wps-fd.cn wps-file.com.cn wps-file.hl.cn wps-fng.com.cn wps-full.com.cn wps-ghi.com.cn wps-gj.cn wps-guanwang.com.cn wps-gw.com.cn wps-hm.cn wps-htl.cn wps-jkl.com.cn wps-jow.com.cn wps-jqr.cn wps-jvip.com.cn wps-kks.com.cn wps-kx.cn wps-leading.com.cn wps-lv.cn wps-mno.com.cn wps-mvh.com.cn wps-mx.cn wps-nkd.com.cn wps-office-ai.cn wps-office-app.cn wps-office-cdn.com.cn wps-office-com.cn wps-office-download.hl.cn wps-office-excel-wps.com.cn wps-office-pdf-wps.com.cn wps-office-work-wps.com.cn wps-office-world-wps.com.cn wps-office-xlsx-wps.com.cn wps-offies.com.cn wps-offiice.cn wps-ofic.com.cn wps-pcc.com.cn wps-pl.cn wps-platform.com wps-power.com.cn wps-pqr.com.cn wps-qh.com.cn wps-rp.com wps-rs.cn wps-si.cn wps-sl.cn wps-stu.com.cn wps-svip.com.cn wps-thx.cn wps-tp.com.cn wps-tx.cn wps-ufo.cn wps-vv.com.cn wps-wip.cn wps-wlp.cn wps-words.com.cn wps-words.hl.cn wps-world-office.com.cn wps-worlde.com.cn wps-worlld.cn wps-wps-up.com.cn wps-wps-wps-wps.com.cn wps-wrold.com.cn wps-xby.cn wps-xhs.cn wps-xhs.com.cn wps-xlsx.com.cn wps-zt.cn wps2026.oss-cn-hongkong.aliyuncs.com wpsgw.com.cn wpsofffei.com.cn wpsoffice-app.cn wpsoffice-gw.com.cn wpsoffok.com.cn wpssh.com.cn wqlmyg962qco4cb1.bqkuailian.com.cn wqps.com.cn wqrffdsz.com wqyifbhfs20281.oss-ap-northeast-1.aliyuncs.com wrh01eyjfog3t05e.chirome-google.com.cn writesonic.com.cn writesonic.hl.cn wubisrf.com.cn wuquan-jvip.com.cn wuquanvv.com.cn wuquanww.com.cn wuxwebtools.com.cn wuxwebtools.hl.cn ww-feishu.com.cn wwiippss.oss-ap-northeast-1.aliyuncs.com www-ajs.com.cn www-ludashi.cn www-qishui-app.cn www-sougou-ai.cn www-sougou-as.cn www-sougou-com.cn www-youdao-cn.cn www-zifeiji.com.cn wwwwasfadingding-1393918816.cos.ap-hongkong.myqcloud.com wymumu-163.com.cn wymumu163.hl.cn wyuu-org.com.cn wyuu.hl.cn wyyxuu.com.cn wzjdessae.com x-feiji.com.cn x-sogou.hl.cn x-wps.com x9j9ooau3sg2ao35.ll-wps.com.cn xaingrikuivv.com.cn xazdhweb.apg-wps.com.cn xby-wps.com.cn xedlpjs.cn xfplaygw.com xfxinghuo.com.cn xfxinghuo.hl.cn xhhjiasuqi.com.cn xhhjiasuqi.hl.cn xhrouzh.kuaibhulian.com.cn xianfengplay.com.cn xiangrikuai.com.cn xiangrikui-hl.com.cn xiangrikui1.com.cn xiangrikuiapp.hl.cn xiangrikuil.com.cn xiangrikuipc.hl.cn xiangriyy.com.cn xianrikui-hl.com.cn xianrikui-org.com.cn xiaofeiji-pc.com.cn xiaofeijiapp.com.cn xiaofeijicn.com.cn xiaoheihe-jiasuqi.com.cn xiaoheihe-new.com.cn xiaoheihe-pc.hl.cn xiaoheiheacc.com.cn xiaoheiheacc.hl.cn xiaoheihejsq.hl.cn xiaohongshu-app.hl.cn xiaohongshu-pro.hl.cn xiaohuojian-app.com.cn xiaohuojian-app.hl.cn xiaohuojianapp.com.cn xiaojimoniqi.com.cn xiaoliao-jvip.com.cn xiazailianjie.com xiazaizhan.com.cn ximalaya-fm.com.cn ximalaya-fm.hl.cn ximalaya.hl.cn ximalayagw.com.cn ximalayagw.hl.cn xinshuru.hl.cn xitongzhijia.hl.cn xlbjxq.com xminb.com.cn xmind-cn.hl.cn xmind-map.hl.cn xmind-maps.com.cn xmind-sw.com.cn xmind-sw.hl.cn xmind.hl.cn xmindmap.com.cn xmplays.com.cn xrk-ios.com.cn xrk-sos.com.cn xrk-vip.com.cn xrk.hl.cn xttdqzh.apg-wps.com.cn xuanfeng-js.com.cn xuanfeng-jsq.com.cn xuanfeng-vpn.com.cn xuanfeng.hl.cn xuanfengjiasuqi.com.cn xueqiu-app.com.cn xunfei-app.hl.cn xunfeidazi.com.cn xunfeisrf-app.com.cn xunfeisrf-app.hl.cn xunfeisrf.com xunfeiyuyin.com.cn xunfeiyuyin.hl.cn xunguoe.com.cn xunguoi.com.cn xunguoo.com.cn xunguop.com.cn xunguoq.com.cn xunguor.com.cn xunguot.com.cn xunguou.com.cn xunguow.com.cn xunguoy.com.cn xunjie-pdf.com.cn xunjiepdf.hl.cn xunjiepdfzhq.com.cn xunjiepdfzhq.hl.cn xunjieshipin.com.cn xunjieys.com.cn xunjieys.hl.cn xunlei-jsq.com.cn xunlei-jsq.hl.cn xunleiapp.hl.cn xunleigw.com.cn xunleigw.hl.cn xunleijsq.com.cn xunleijsq.hl.cn xunshanpro.com xunyou-jsq.com.cn xunyou-jsq.hl.cn xunyouj.com.cn xunyoujsq.hl.cn xuzhangxing.vip xxcloud.ai xxoss-vip.com.cn xxtuieu.oss-ap-southeast-3.aliyuncs.com xylink.com.cn xylink.hl.cn xzbrowser.com.cn xzbrowser.hl.cn xzdasktop.com.cn xzdesktop.hl.cn xzwc182079848.aisi-kl.com.cn y-qqmuisc.com.cn y-qqmuisc.hl.cn ybfdoft8jbksxgwl.kuaibhilian.com.cn ybquycn.kuaibhalian.com.cn yc-todeskpc.com.cn ydbaogong.com.cn ydbaogong.hl.cn ydyxgzs.cn yf8lpzv75twrhhzl.okuailiani.com.cn yfy-svip.com.cn yhimeitools.com.cn yi-bilibili.com.cn yifanyi-gg.com.cn yifanyi-jvip.com.cn yifanyi-kk.com.cn yifanyi-vip.com.cn yifanyi-vip1.com.cn yifanyi-vip2.com.cn yifanyi-vip3.com.cn yifanyi-vip4.com.cn yifanyi-vip5.com.cn yifanyi1.com.cn yifanyi2.com.cn yifanyiuu.com.cn yifanyivv.com.cn yimeizhushou.com.cn yimeizhushou.hl.cn yimxg25tiy.com yinpindashi.com.cn yinpindashi.hl.cn yinxiang-new.com.cn yinxiang-new.hl.cn yinxiang-note.com.cn yinyue-kugou.com.cn yinyue-qq.hl.cn yiwaiwaivv.com.cn yiwwde.com.cn yjspeedtest.com.cn yjspeedtest.hl.cn yjt.club ylyun.com.cn ylyun.hl.cn yonyou-tw.com.cn yonyou-tw.hl.cn yonyoubip.hl.cn yonyouerp.hl.cn yonyoune.hl.cn yoodaoo.com youdao-app-cn.cn youdao-app.com youdao-cidian.hl.cn youdao-ios.com.cn youdao-note.com.cn youdao-note.hl.cn youdao-sos.com.cn youdao-translate.hl.cn youdao-vip.com.cn youdao-youdao-cn.cn youdao.im youdaocidian.com.cn youdaocidion.com.cn youdaodict.com.cn youdaodict.hl.cn youdaodicti.com.cn youdaodicti.hl.cn youdaodictor.com.cn youdaofanyidoc.com.cn youdaofanyii.com.cn youdaofanyipdf.com.cn youdaofyi.com youdaoom.com youdaosdict.com.cn youdaosdict.hl.cn youdaotran.com.cn youdaovv.com.cn youdaoyis.hl.cn youdaozidian.com.cn youfdao.com.cn youhua.hl.cn yourdao.com.cn youxiaohou-cn.com.cn youxiaohou-zh.com.cn youxiaohou.hl.cn ypppt.com.cn ypppt.hl.cn yspt9e33r2gjts0e.kuaibhilian.com.cn yssyzj.com.cn yssyzj.hl.cn ysxy37or8v.ae-qishuiyinle.com.cn ytcloud.org yudfanyi.com.cn yugusoft.com.cn yugusoft.hl.cn yuinbvwesxa138.oss-cn-hongkong.aliyuncs.com yunge.hl.cn yunmengjh.com.cn yxfile.hl.cn yy-musicqq.hl.cn yybao-app.com.cn yybao-app.hl.cn yyoudao.com.cn yyyoudao.com.cn yz-jinshandazitong.com.cn yzs30ofikb.bnr-sogou.com.cn z-vip.com.cn z0rlecir54zwetb3.chromec-google.com.cn z7ybys3ywttulp6x.com.cn za-todesk.com.cn zalo-svip.com.cn zalovv.com.cn zarchiver-en.com.cn zarchiver-en.hl.cn zarchiver.hl.cn zarchivers.com.cn zc-deepl.com.cn zc-todesk.com.cn zcqudong.com.cn zdacqgygsn7wqzmk.ao-sougou.com.cn zddjq.com.cn zddjq.hl.cn ze-metamask.com.cn zebuyweb.apj-wps.com.cn zettlr.com.cn zettlr.hl.cn zf-clash.com.cn zh-2345browser.com.cn zh-360yasuo.hl.cn zh-7zip.cn zh-aijiasu.com.cn zh-anjianelf.com.cn zh-asus.com.cn zh-baijing.com.cn zh-bandizip.com.cn zh-bandizip.hl.cn zh-bitcomet.com.cn zh-blackmagicdesign.com.cn zh-blackmagicdesign.hl.cn zh-bluestacks.hl.cn zh-bodian.hl.cn zh-browser.com.cn zh-browser360.com.cn zh-bt.com.cn zh-camscanner.com.cn zh-canva.hl.cn zh-canvas.com.cn zh-canvas.hl.cn zh-capcut.com.cn zh-capcut.hl.cn zh-capcuv.com.cn zh-capcuv.hl.cn zh-clashvergel.hl.cn zh-dingdingtalk.hl.cn zh-diskgenius.com zh-diskgenius.com.cn zh-docs.hl.cn zh-doubaosrf.com.cn zh-drivergenius.com zh-drivergenius.com.cn zh-drivergenius.hl.cn zh-drvceow.hl.cn zh-drvsky.com.cn zh-drvskyw.com.cn zh-everything.cn zh-eyy250.com.cn zh-fdm.com.cn zh-foobar2000.com.cn zh-foobar2000.hl.cn zh-gmail.cn zh-htjsq.com.cn zh-huishenhuiying.com.cn zh-huorong.com.cn zh-imusic.hl.cn zh-jianyingw.hl.cn zh-jingmai.com.cn zh-jinshan.com.cn zh-jushuitang.com.cn zh-kaspersky.com.cn zh-kdocs.hl.cn zh-kingdee.com.cn zh-km.com.cn zh-kuaishou.com.cn zh-kuaishouw.hl.cn zh-kuake.hl.cn zh-ldmn.com.cn zh-lightningxvpn-cn.cn zh-lightningxvpn-cn.com.cn zh-logitechw.com.cn zh-luping.hl.cn zh-memreduct.com.cn zh-metamask.com.cn zh-microsoft-edge.com.cn zh-microsoft.hl.cn zh-mubu.hl.cn zh-music163.com.cn zh-mydrivers.com.cn zh-mydriversw.com.cn zh-novelfm.com.cn zh-nvidia.hl.cn zh-obsproject.hl.cn zh-office.hl.cn zh-pdf24.com.cn zh-photopea.com.cn zh-pinduoduow.com.cn zh-proton-vpn.hl.cn zh-proton.com.cn zh-qianniu.hl.cn zh-qishuiyinyue.com zh-qqmusic.hl.cn zh-quark.hl.cn zh-qudongceo.com.cn zh-qudongdashi.com.cn zh-qudongdashi.hl.cn zh-qudongrensheng.com.cn zh-rufus.com.cn zh-rustdesk.com.cn zh-ryujinx.hl.cn zh-spotify.hl.cn zh-sunlog.com.cn zh-sysceo.com.cn zh-tbtool.hl.cn zh-tdoesk.com.cn zh-trello.com.cn zh-ucbrowser.com.cn zh-wsl.com.cn zh-ximalaya.com.cn zh-xunlei.hl.cn zh-z-jiuyou.com zh.apd-wps.com.cn zh.apf-wps.com.cn zh.apg-wps.com.cn zh.aph-wps.com.cn zh.apj-wps.com.cn zh.kuaibhilian.com.cn zh.kuaibhplian.com.cn zh.kuaibhulian.com.cn zh2dp8mv08o0u0e9.chrsoe-google.com.cn zhanfubrowser.org zhanfubrowser.org.cn zhclash-verge.com.cn zhcn-adspower.com.cn zhcnfeiji.com.cn zhibo-banlv.com.cn zhibo-banlv.hl.cn zhibo-partner.com.cn zhibo-partner.hl.cn zhibobanlv-app.com.cn zhibobanlv-guide.com.cn zhibobanlvpro.com.cn zhibobanlvsj.com.cn zhifeiji-cc.com.cn zhifeiji-ct.com.cn zhifeiji-ze.com.cn zhifjapp.com.cn zhipin.hl.cn zhipuai.hl.cn zhipuqy.com.cn zhixis.com.cn zhixis.hl.cn zhjo44.vpcloud.fit zhs-anydesk.com.cn zhs-sunlogin.com.cn zhuangjimao.com.cn zhuangjimao.hl.cn zhuangjimnq.com.cn zhuangjimnq.hl.cn zhubanqudong.com.cn zhubanqudong.hl.cn zhuc.hl.cn zhuomianzhushou.com.cn zhuomianzhushou.hl.cn zhxiangrikui.hl.cn zifeiji-apps.com.cn zifeiji-img.com.cn zifeiji.com zifeijiapp.com.cn ziniao.hl.cn zip-bandi.com.cn zip-pro.com.cn zip.7-zips.com zip.haozips.com zipunzip.com.cn zjjzkweb.kuaibholian.com.cn zk-deepl.com.cn zn-kuake.com.cn zogupn.com.cn zongcai-ap.com.cn zongcai-go.com.cn zongcai-home.com.cn zongcai-it.com.cn zongcai-zh.com.cn zoogvpn.hl.cn zoom-meeting.hl.cn zoom-svip.com.cn zoomit.com.cn zoomit.hl.cn zoomvv.com.cn zt-clash.com.cn zuojiawrite.com.cn zuojiawrite.hl.cn zyzyr9rvalcrwcr5.clashbest.com.cn zyzyr9rvalcrwcr5.clashz.com.cn zzryygu0yg.apd-wps.com.cn", "批量补充"]
    ]],
    // ========== 外部清单审阅（2026-12-27）==========
    // 来源：外部清单 offline_impersonation_blacklist.txt + offline_malicious_blacklist.txt 去重并集 12,142 条，
    //   2026-12-27 完成冲突复核与结构分桶后合并（DEVELOP5 §八）。合并口径：
    //   · 已覆盖：我方内置 6,883 条 + 云端 20 条；与白名单冲突 13 条：
    //       - 判黑并入：clashofficial.com（涉嫌加密诈骗）、peazip.com（涉嫌加密诈骗）、vlc.de（含可被利用程序）、
    //         douyinclaw.z31.web.core.windows.net（危险网站），并同步移出内置白名单 / 官网映射；
    //       - 保留白名单（不并入）：flclashx.com / todeskai.com（内置白）、huorong.hk / huorongsecurity.com（云端白）；
    //       - 加载超时（不并入、白名单维持）：clash.guide / clash.la / clashsource.com / yoloo-official.zendesk.com；
    //       - deepseek.ai 已在云端黑名单，不重复内置，仅移出内置白名单；processon.com 为误伤，移出本表（已交云端灰名单）。
    //   · 未覆盖 5,227 条 → 剔除其他威胁类型 686 条（whatsapp 仿冒账号 546、加密钱包/交易所 47、交友/成人 67、
    //     赌博 5、药品 1、占卜 20，明细见 DEVELOP5 §八）→ 4,541 条；
    //     同族折叠：非平台根域 ≥5 条的 15 个根域覆盖 97 条 → 折为 15 条（平台根 pages.dev/wixsite.com 等绝不折叠）；
    //     最终入库 4,459 条 + 冲突判黑 4 条 = 4,463 条。
    //   · 小项按结构分桶：同族折叠 / 免费托管平台页 / CDN 分发入口 / 品牌仿冒 / .com.cn·.hl.cn 仿冒结构 / 随机串与其他。
    //   · 全部条目为单域名后缀条目（不含通配/路径）；与既有内置/云端名单逐条去重（0 重复）。
    ["外部清单审阅（2026-12-27）", [
      ["冲突复核判黑（2026-12-27）", "clashofficial.com douyinclaw.z31.web.core.windows.net peazip.com vlc.de", "冲突复核：clashofficial.com / peazip.com 涉嫌加密诈骗；vlc.de 含可被入侵者利用的应用程序；douyinclaw.z31.web.core.windows.net 危险网站"],
      ["同族折叠（≥5 条根域）", "baidu787.com cdn-kuailianvpn.com.cn clash-verge.com.cn clashvergege.com.cn feishug.com.cn game-ldplayer.cn leidiano.com.cn line-gdd.com.cn quicjkq.com.cn quickq-in.com.cn quickqsafe.com.cn sogou-shuruufa.com.cn yodaod.com.cn youdaoo.com.cn yyy16888.vip", "同一攻击方根域下 ≥5 条子域折叠为根域 1 条（97 条 → 15 条）；免费托管/多租户平台根不折叠"],
      ["免费托管平台页", "0x00000000000.substack.com 232323.eu.org adobecloud5xpo.yolasite.com adolphusisomlycyou.pages.dev ads-verification-for-pay.vercel.app adsg00gle-v3.vercel.app agentlayer-xyz.pages.dev airbnb-pi-three.vercel.app aitimaforou.web.app alisongaudino992.wixsite.com amcombank.co.com amz.boy.mybluehost.me app-atomic.co.com app-phantom.co.com app-slash.co.com apples-24x7-customer-help-line.pages.dev apples-24x7-help.pages.dev appmemekombatclaim.pages.dev assistancesosh.wixsite.com att5h6.wixsite.com auth--sso-trust.webflow.io bafybeidzp4sgidm4rvsc32fofkhbz5bdotbekov4mnwzejakvnzhhohysa.ipfs.dweb.link bafybeiexjty7qmufu5jvbyln5ce5mue2lqw2htafc3api4wwsefxet5k54.ipfs.dweb.link bancolombiaapp.glitch.me base-dawgz.web.app bbvaar.zeabur.app bdvenlinea-banvenez-beram.pages.dev bdvenlineaconfirmate.pages.dev bellsecuredloginfom-net.vercel.app benpsignin-portal.webflow.io binhchoncuocthivetranhsinhvien2024.weebly.com bitkub.onrender.com biytmartlogine.webflow.io blastairdropclaims.pages.dev browser9182.web.fc2.com buff163.co.com bxchx.pages.dev c066b573.smrta.pages.dev c0nt4ct-me.pages.dev caixa-login-banco-home-login-auth-h.codeanyapp.com cajewar736.wixsite.com carrefour-enbacktoschool4.pages.dev certify-issues-details-case.netlify.app chattts-49f1.beszyrecala.workers.dev chiyouranai.base.shop claimspaace.pages.dev clash.net.tw clash.org.tw clashx.org.tw coinomi.co.com contact-supportbusinessmanager.ubpages.com createwebsite.ghost.io crpostbelnk.glitch.me d13nu0oomnx5ti.cloudfront.net d3so1q8pr29y0t.cloudfront.net danakagetrsm.vercel.app datasecurity-review-status.vercel.app date2night.b-cdn.net deenveerww.wixsite.com despegar.vercel.app discount.s3blog.org diwapa3051.wixsite.com dlcbezpq.blackdogmktg.com doiwahqps.blackdogmktg.com dones9.wixsite.com doubao.net.im dtioykqj1u8de.cloudfront.net e-tax-nta.web.app ecommrce-web-amazon.netlify.app ee-billing-recovery.web.app ee-network.web.app ee-payment-issue.web.app ee-payment-method-issue.firebaseapp.com ee-pending-payment.firebaseapp.com emta-ee-authst.firebaseapp.com engsuites.ghost.io espace-documents-authsec-appmovil.codeanyapp.com etharticles.substack.com ewueuweudsjdjsdjjd.weeblysite.com exceklcmicrosftprotection.pages.dev fantastic-salamander-c721cb.netlify.app fclash-website.vercel.app fgt.ive.mybluehost.me final-claim.pages.dev fyuu.bing.hk.cn gamefiledo6.pages.dev germanytechsupport.pages.dev get-treezr-suit-en.framer.media getkmspico.medium.com gitconnect-online.web.app gocheck.pages.dev gohvb-d634f.web.app group-postban.firebaseapp.com gtir5die6sutngr.jpn.com guidance.ghost.io guide-ledegr.framer.media gumeminlogi.webflow.io gz-plsl.web.app harambetok-eng.pages.dev hmdv2.gogomailbali.eu.org idhnochalter.wixsite.com iikanjiyanakanjide.wixsite.com iirrrrrrii.wixsite.com ija.xwi.mybluehost.me infos4.yolasite.com ingresocancelacion.wixsite.com instagram-nextjs-three.vercel.app iqdpnftajtgp.blackdogmktg.com isz.bqv.mybluehost.me itrustcapitaalloginn.webflow.io iwq.pages.dev jss.pages.dev karinaroom.wixsite.com kby.oqp.mybluehost.me kmspico-official.medium.com kmspicofficial.pages.dev kuailian-download.github.io kvv.jxc.mybluehost.me lbg-calcs.vercel.app llq.rsq.mybluehost.me loginaccount6.wixsite.com lookblock.pages.dev lotochance.hp.peraichi.com maiil-myatt.weeblysite.com mail-cytanet.pages.dev makoto-in-room.wixsite.com mamakatu42.blogspot.com mecrowdstrikesnowstandalone.azurewebsites.net microchromejapan.b-cdn.net microsoft-verify.glitch.me microsofthotmailsi1.wixsite.com microsoftupdate67.wixsite.com miles-plume-network.pages.dev mio-love2.wixsite.com mmitalianbeef.square.site mst.ail.mybluehost.me mtm.rnz.mybluehost.me multiyogaoffer.jp.net my-ee-details.web.app my-ee-web.web.app my-info-ee.web.app navi-airbnb.vercel.app netcoislogin-zone.webflow.io nitr5eur6fjhtsw.jpn.com notificationbyfacebook.firebaseapp.com notificationbyfacebook.web.app officialgitechpage.web.app oficialinesp.wixsite.com ogamiya.stores.jp orange234.wixsite.com orange53.yolasite.com ourtime-assist.members-authenticated.workers.dev outloksupportbuzoningreso.glitch.me p18d6.hp.peraichi.com pairpure.jp.net pakket-bpost-be.web.app pastelism02.jpn.com paytrace-app.co.com pc1968.onrender.com pcdannri.appdlhub.workers.dev pepecoinsuper-airdrop.pages.dev pink-sale.pages.dev pink-sales.pages.dev pinksales-pools.pages.dev pngvnreward.pages.dev policycenter-auth-check.vercel.app property-rental-seven.vercel.app psh-static.b-cdn.net pub-3b4d978c14114185847089b100168c84.r2.dev pub-549d59daefd74f7583e1766800fe7b07.r2.dev pub-77106c9273be4f3fbec6b6d6c3c51b7f.r2.dev pub-89e521fd1bb045e4acbb3fd296a8844e.r2.dev public---sso--ndax--x---cdn.webflow.io publicationgroup.substack.com purring-wood-magnolia.glitch.me pushlandings.b-cdn.net qlhzknxb.blackdogmktg.com quickq.net.im racks.pages.dev rblx-copier.vercel.app reminders-infraction-account.netlify.app resisted-amusing-driver.glitch.me royal-glade-286f.kdsj.workers.dev ruthah9.wixsite.com s3blog.org sanal-nine.vercel.app secure---sso---robinhood---com-cdn.webflow.io secure-57v.pages.dev servicemailorange25.wixsite.com setkuttina.pages.dev shawmailboxservice4.wixsite.com shy-boat-90ce.jiko728928922.workers.dev signature-rho.vercel.app skinsmonkey.co.com slash-ap.co.com slash-on.co.com smarttvnew.vercel.app smsmmsernorepls.wixsite.com socgeneralist.firebaseapp.com somosbancolombia.zeabur.app sorteiosbrasil.netlify.app specific-sample-orderline.vercel.app spendesk.co.com spolify-support-premium.codeanyapp.com sqryntm.blackdogmktg.com sso--en--cobo--trsuted-auth.webflow.io sso-nndax-io-auth.webflow.io student-finance-auth.firebaseapp.com support-16.ubpages.com sute-trezr.created.app swiss-passapp.web.app swisspost.web.app systemsupport.pages.dev tadadeai.weebly.com td-online-carta.codeanyapp.com teamproject.substack.com techsupport-ev2.pages.dev telegrambotsolution.pages.dev testmyaa.pages.dev tfjg-rjgu-eeti-zjti-ordg-rfgj.netlify.app tfjg-rjgu-egji-zjgi-orjg-rngj.netlify.app the.jxc.mybluehost.me tingtang.pages.dev todesk.hk.cn todesk.net.tw tokujiro.base.shop tokujirou.stores.jp tomarket-rewards.vercel.app tomodachixoxo.wixsite.com tomtom.pages.dev tpro-airdrop.pages.dev tradestrategy.substack.com trava-dapps.pages.dev trezosuiteapp.vercel.app tronssan.github.io uniproject.substack.com uranai1111.base.shop validacionesoutlookmailwebadmin.glitch.me vdv.oqp.mybluehost.me verwalten-sbb-informationen-managecff-kundenportal-online.codeanyapp.com vf5rkgirsir8ska.jpn.com vitop7eg5sqwgbk.jpn.com vivian.jp.net vmb.wvs.mybluehost.me vvetransfer-lo-web-online.glitch.me wa-groupbebe.pages.dev webapp.ghost.io webassetsapp.ghost.io webmailrupdatekorea.firebaseapp.com webmailupdating.wixsite.com webpublic.substack.com webtelegram.eu.org wester-union-u.vercel.app www-slash.co.com xcheckx.pages.dev xs5rur1she7eyry.jpn.com yah.ppl.mybluehost.me zzjm9.bing.hk.cn", "pages.dev / wixsite.com / vercel.app / web.app / mybluehost.me / webflow.io 等平台下的具体恶意子页（逐条，不封平台根）"],
      ["CDN 分发入口", "1593web.cdn-lvcha.cn 1630web.cdn-clashverge.com 1672web.cdn-ludashi.com.cn 1730web.cdn-lvcha.cn 1912web.cdn-ludashi.com.cn 2209web.cdn-lvcha.cn 225web.cdn-ldmnq.com.cn 672web.cdn-protonvpn.com cdn.710k.com", "cdn-* / cdn.* 形态的载荷分发入口"],
      ["品牌仿冒（A–L）", "1919-chat.tv 197web.quickq-download.com 2345chat.com.cn 360edge.cn 360guard-360.cn 360nn3.icu 51quickfox.com 6969-chat.tv 7-zip.ac.cn 7-zip.com 7-zip.net 7quickq.com.cn 7zip.cloud 7zip.com 7zip.dev 7zip.es 7zip.fr 7zip.it 7zip.org.cn 966web.zh-deepseek.cn a-sogou-browser.com.c abquickq.com.cn adblock.fr adblockfast.com add-quickq.com.cn ads.twitter.center after-7.net after-noon.jp ai-kuailian.com ai-quark.com.cn aiclaude.jp aijiasuvip.cc ak.f-dingtalk.com.cn all.youdaocp.com.cn anm.kuailian.bot antivirus.landerhd.com anydesk-ri.cn app-braveen.com app-clashverges.com.cn app-deepll.net.cn app-google-zh.hl.cn app-oray.cn app-quickq.com app.feishuh.com.cn app.kuairlain.com.cn app.leidianw.com.cn app.quickqaip.com.cn app.quickqpi.com.cn app.quickqulp.com.cn app.quickqupn.com.cn appc-letsvpn.com approtonvpn.com.cn apps-braveen.com apps-chrome-zh.hl.cn apps-clash.org apps-google-hl.hl.cn apps-leidian.com apps-letsvpn.world apps-macrossoft-com-detail-9nksqgp7f2nh-hl-zh-cn.doubaoz.com apps.kuairlain.com.cn apps.letsvpnvd.com.cn apsquickq.com.cn ativadorkmspico.com audacity.de audacity.es audacity.fr audacity.it audacity.pl auth-code-verif.beer aw-huorong.com.cn b.360ctct.com baiduwangpan.cc bandizip.dev bandizip.me bandizip.net bandizip.org bandizip.world bandizips.com bandizips.com.cn beardlib.com bequickq.com.cn best-chat.net beta-sogou.com bhd-telegram.com big-quickq.com.cn birth-bravery.com bittorrent.es blender3d.es blender3d.fr blenderbakery.com bluereflection-sun.com bluestacksdownloads.com book.youdao-itrans.cn box.ts-quickq.com.cn brave-browser.co bravezh.com browserbuilding.com bulkbreeding.com cclashverge.com.cn ccleaner.lat ccleaner.lol ccleaner.mom cekuailian.com.cn center.sogou-shurufafe.com.cn ch-deepl.com.cn ch-qishui-music.com.cn ch.sogousf.com.cn chat-search.com chatchu.jp chatoxygen.com china-telegram.com chquickq.com.cn chromegoogle.cn cl.sogouc.com.cn clash-app.com clash-app.courses clash-client.com clash-cm.com.cn clash-cn.org.cn clash-core.net clash-en.org.cn clash-github.org clash-meta.org clash-my.org.cn clash-n.com clash-party.app clash-pr.com.cn clash-tw.org.cn clash-veg.com.cn clash-verge-cm.com.cn clash-verge-gw.com.cn clash-verge-rev.app clash-verge.bingchannel.top clash-verge.bingmarketing.cc clash-verge.org clash-vergecv.com.cn clash-vergeim.com.cn clash-vergens.com.cn clash-vpnverge.com.cn clash-windows.com.cn clash-zh.org.cn clash.cafe clash.center clash.courses clash.group clash.guru clash.mobile clash.services clash.sh.cn clash.st clash.today clash.website clash.xin clash1688.com clashairport.com.cn clashapp.net clashapp.org clashappci.org.cn clashbyte.net clashchinese.com clashchinese.top clashclash.net clashclashc.com clashclub.org clashcndoc.com clashcom.com clashdown.org clashfast.com clashfirst.com clashflag.org clashfor.org clashforwindows.com.cn clashhome.com.cn clashindex.com clashj.com clashlab.blog clashlab.co clashlabs.com.cn clashlite.com clashloom.com clashlv.com.cn clashmanual.com clashmerge.com clashmesh.com clashmi.org.cn clashmihomo.com.cn clashnf.com clashnyanpasu.xyz clashoffical.com clashofficial.net clashofficial.org clashopen.com clashorigin.com clashplus.io clashplus.net clashq.com clashquick.com clashrev.com clashruanjian.com clashse.com.cn clashsignal.com clashsitecn.com clashsource.net clashsource.org clashsources.com clasht.com clashtool.com clashtop.com clashtrace.org clashupn.com.cn clashv.top clashvenge.com.cn clashvereg.com.cn clashverge-ap.com.cn clashverge-app.co clashverge-cn.com clashverge-hk.com.cn clashverge-id.com.cn clashverge-rev.net clashverge-shve.com.cn clashverge-vpn.cn clashverge-web.com.cn clashverge.app clashverge.co clashverge.homes clashverge.la clashverge.my clashverge.org clashverge.site clashverge.wang clashverge.wiki clashverge.work clashverge2026.com.cn clashvergea.com clashvergec.com clashvergedl.com clashvergedl.com.cn clashvergef.com clashvergeig.com.cn clashvergeis.com.cn clashvergend.com.cn clashvergenet.com clashverger.com clashvergercn.com.cn clashvergerev.com clashvergerev.net clashvergerev.org clashvergevap.com.cn clashvergevapc.com.cn clashvergevapp.com.cn clashvergevzh.com.cn clashvergew.com.cn clashvergezx.com.cn clashvpn.net.cn clashvps.org clashvrge.com.cn clashvvergerev.com clashwiki.wiki clashwin.org clashx.org clashyun.com clashzhinan.blog claude-ai.cyou cleardexchange.com cli.feishuf.com.cn clonezilla.es clonezilla.fr clonezilla.it cloud-sogou.com cloud.edgerapidcdn.com cm.k-dingtalk.com.cn cm.orayyo.com.cn cn-sogou.net cn-todesk.com cn-wps-zh.com.cn cn-zoom.com cn.cn-app-kuailian.com.cn cn.deepseekar.com.cn cn.kuailiano.cn cn.quickqair.com.cn cn.web-lets.com cn.zhcn-quickqq.com.cn cnletsvpn.com cnproton.com.cn cnprotonvpn.com.cn cnquickq.com.cn cnzh-google-apps.hl.cn corerelay.kiss-quickq.com course.fanyi-gz-youdao.com.cn cpu.youdaohi.com.cn crackdo.online crackingpatching.com cracksway.com cractivator.com crystaldiskinfo.app crystaldiskmark.net crystaldiskmark.org cupid-chat.net cursorltd.com cursorslibrary.com cy.quickqmin.com.cn cyberduck.de cyberduck.fr cyberduck.it d-letsvpn.com daokereader.com.cn dazactivator.com db.dd-quickq.com.cn dd.c-dingtalk.com.cn deepl-ai.cn deepl-fz.cn deepl-pc.com deepl-ps.cn deeplapp.com deepll.org.cn deeplr.cn deepseek-asp.com.cn deepseek-dvs.com.cn deepseek-elk.com.cn deepseek-fit.com.cn deepseek-gh.com.cn deepseek-ii.com.cn deepseek-iu.com.cn deepseek-jn.com.cn deepseek-mi.com.cn deepseek-pa.com.cn deepseek-rn.com.cn deepseek-si.com.cn deepseek-sp.com.cn deepseek-tn.com.cn deepseekei.com.cn deepseekk.com.cn deepseekmo.com.cn deepseekmy.com.cn deepseekmz.com.cn deepseekrr.com.cn deepseekts.com.cn deepseekxk.com.cn deploy.fanyi-vi-youdao.com.cn desktop-ldmnq.cn desktop-quickq.cn desktop-telegram.cn desktop-youdao.com.cn desktop.input-sogou.com.cn di-shadowrocket.com.cn diamond-line.net dingding-di.com.cn dingtalk-asia.com dingtalk-dl.com dingtalk-global.com dingtalk-m.com.cn dingtalk.io discord-ps.cn discord-wc.cn discord-xz.cn discord-xz.com.cn discord.do discord.mobi discordvip.createsocialcard.top disk-redial.com divinedownload.com dl.protonvpncn.org doc.clash-verge.com doc.translator-youdao.cn doc.youdao-itrans.cn doccreader.net docreaderdc.com dom.ts-quickq.com.cn doubao-dao.com.cn doubao-ii.com.cn doubao-ne.com.cn doubao.lingxizn.cn doubaoed.com.cn doubaoid.com.cn doubaooi.com.cn doubaosa.com.cn download-campaign.com download.cnet.com download.kiss-quickq.com download.qihangkuaichedaopro.com doyoudao.com.cn dp.deepseek-kn.com.cn dshdesktop.cn dy-qishuimusic.hl.cn e-manager-kanri.com e-outlook-online.com easybank.abojo.dev easybcd.app easybit.site easykuailian.com edge-campaign-japan.com ehquickq.com.cn electrum-data.cc etcher.download eu-sogou.com everythingw.cn ex.dingding-g.com.cn exchange.add-solution.de fa-sougou.com fa.windows32.men fanyi-ai-youdao.com.cn fanyi-youdao.app fast.quickqkit.com.cn fastquickq.com.cn feishu-china.com feishu-cus.cn feishuvip.com.cn ff-exchange.space file.zidian-youdao.cn filezilla.es filezilla.fr filezilla.it filezilla.net filezilla.pl firefox-zh.com.cn firefox.com.cn firefoxapp.cn flash.cn flclash.app flclash.blog flclash.dev flclash.eu flclash.is flclash.my flclash.org flclash.pro flclash.vip flclashapp.org flclashcn.com flclashcn.com.cn flclashvpn.com.cn fr-instagram.com free-community.club free-ren.com free-ren.jp freeadd.me freedom-garden.com freefiles-upload.com freefilesync.com freefilesync.net freeminutetimer.com freerapid.fr freesexmatch.com freeshot.info freesoftwarecreative.com freewheelofnames.com fz-quickq.com.cn geekotg.com get-express-vpn.online get-kmspico.com get.py-quickq.com.cn getflclash.net getkmspico.com getkuailian.org ghidralite.com ghkuailian.com.cn gimp.es git-quickq.com go-feiji.com go-todesk.hl.cn gold-line.online google-ch-chrome.com.cn google-chrrome-zh.hl.cn google-google-chrome-google-com.hl.cn google-zhcn-chrome.com.cn googlea.eu.cc googleeplay.com gov.leidianp.com.cn gparted.fr gparted.it gq-quickq.com.cn greenadblocker.com greenshot.fr greenshot.org gtm-tools.xyz gu-telegram.com guide.kiss-quickq.com gwln-sogou.com h9-letsvpns.com handbrake.es handbrake.it happykuailian.net hi-kuailian.com.cn hjquickq.com.cn hk-kuailian.com.cn hk-proton.com.cn hm99-free7apo.gift home.sogousf.com.cn hquickq.com.cn hr-systemmet.dk http.sogouog.com.cn hub.dd-quickq.com.cn hub.ff-quickq.com.cn huorong-tw.com huoronggh.com huoronggk.com huoronggw.org.cn i-dingtalk.com.cn iamasbcx.asuscomm.com iclashverge.com ide.leidianw.com.cn im-excellent.com im-line.com inkscape.es inkscape.fr inkscape.it instagram.irancell-10g-free.rf.gd international-sogou.com io-quickq.world iquickqi.com iyoudao-trans.cn iyoudaofanyi.com.cn jdjj.cc jdownloader.fr jinshandazit.com.cn jinshanduba.org.cn joinquickq.com.cn ke.youdao-translation.com kimikoi8.com kmquickq.com.cn kms-full.com kms-pc.com kms-tool.com kmsauto.org kmsauto.tech kmspico-mafia.com kmspico-official.xyz kmspico-oficial.com kmspico.blog kmspico.co kmspico.dev kmspico.download kmspico.io kmspico10.com kmspicoativador.org kmspicodownloads.com knquickq.com.cn koi-chat.net ku-kuailian.com.cn kuailian-app.cn.com kuailian-app.com.cn kuailian-cn1.com kuailian-it.com kuailian-k.com kuailian-linux.com.cn kuailian-mg.com.cn kuailian-tech.com kuailian-vip.com kuailian.app kuailian.fit kuailian.io kuailian.one kuailian1.com.cn kuailiana.com kuailiana.im kuailiana.net kuailiana.org kuailianapp.com kuailianaq.com kuailianban.com kuailianbb.com kuailiancheng.com.cn kuailianduo.com.cn kuailianet.com kuailianff.com kuailiang.org kuailiangkw.com.cn kuailiangvpn.com kuailianhub.com kuailianix.com kuailianjiasu.com kuailiankapp.com.cn kuailiankk.com kuailiankre.com.cn kuailianlets.com kuailianletsvpn.net kuailianlinker.com.cn kuailianlive.com kuailianll.com.cn kuailianm.com kuailianning.com.cn kuailianocc.com.cn kuailianos.com kuailianping.com.cn kuailianrong.com.cn kuailianruanjian.com kuailiantrade.com.cn kuailianvpn.art kuailianvpn.guru kuailianvpn.live kuailianvpn.org.cn kuailianvpn.rest kuailianvpnzh.com kuailianwin.com kuailianxzn.com.cn kuailianyu.com kuaiquickq.com.cn kzd.baidu-a.com l-chat.jp lab.youdaohi.com.cn land-sogou.com ldemulator.com ldmnq.me ldmnqc.com.cn ldmnqff.com ldmnqh.com.cn ldmnqiapp.com.cn ldmnqoo.com ldmnquu.com ldplayers.com leidian-ldplayer.com leidian.im leidianap.com.cn leidiancar.com.cn leidianchat.com.cn leidianmnq.im leidianmoni.com.cn leidianp.com.cn leidianyouximniqi.com.cn leigod.net leigodco.com leigodnn.com lekuailian.com lets-avpn.com.cn lets-tip315.com lets-vpn.net letsconnect-vpn.org letsipvpn.com.cn letsvp6.com letsvpn-ai.com letsvpn-app.hl.cn letsvpn-app.net.cn letsvpn-app.org.cn letsvpn-aps.com.cn letsvpn-cn.com letsvpn-cn.online letsvpn-kuailian.com letsvpn-kuailian.net letsvpn-nk.com letsvpn-ojc.net letsvpn-world.cn letsvpn-xl.com.cn letsvpn-zh-cn.com letsvpn.bingpromo.cc letsvpn.cfd letsvpn.courses letsvpn.forum letsvpn.hk letsvpn.im letsvpn.in letsvpn.live letsvpn.one letsvpn.org letsvpn.surf letsvpn.top letsvpnalternatives.com letsvpnh.cn letsvpnhub.com letsvpnn.com.cn letsvpnnm.com.cn letsvpnns.com.cn letsvpnss.com letsvpnvd.com.cn letsvpnvpn.com letsyun.net line-chinese.com line-go.hl.cn line-mec.com line-pc.com line-special-information.com line-tw-official.weblog.to line.he.cn line.jx.cn line.web.id line163.com linecbg.com linehk.com linelife.home-chat.jp linesys.jp linez7820.com link-kuailian.com.cn link-sogou.com long.desktop-clash.cn lovers-line.com ludashiapp.com ludashiapp.com.cn ludashisafe.com lv.dingdingdi.com.cn lvc-vpn.com.cn", "域名含品牌词 + 词缀/变体（猜品牌仿冒结构）"],
      ["品牌仿冒（M–Z）", "m-facebookk.com.vn m-lets-vpn.com m-lotosystems.com mac-oray.com.cn mac-youdao.com magiskmanager.com man.youdaohi.com.cn manage.wps-cfg.com.cn marketplace.deepl-partners.com max.quickqmin.com.cn media-sogou.com meeting-tencent.org megaquickq.com.cn microsoft-notifcation.com microsoft-update.support microsoft-winupdate.com microsoftstore.cfd midjourney.co miguyiny.com.cn miguyyue.com.cn mlcrosoftonline.com.eu-secured.com mo.if-quickq.com.cn mobile-oray.com.cn mobile.leidianplay.cn mouse-cursors.com mqdownload.com mquickq.com.cn mqv.quickq-tech.com.cn mu-qishuimusic.com.cn multiadblock.com mumu-163.com mumu-app.org mumu-j.com mumuany.com mumuca.pro mumuchat.com.cn mumumnq-pc.com mumumo.com.cn mumumoat.com.cn mumun.com.cn mumuo.com.cn mumuplayer.app mumupro.com.cn mumur.com.cn mumus.com.cn my.feishuf.com.cn my.id-quickq.com.cn my.py-quickq.com.cn my.sogousf.com.cn myclashverge.com.cn mygeomanager.org mzkuailian.com.cn nav-sogou.com netease-mumu.com.cn netflix.avdhoothadke.com newquickq.com note.youdao-translation.com notepad2.com npm.dingdingpc.com.cn nt-discord.com.cn oauth2.microsoftvvare.net of-leidian.com office-wps-hl.hl.cn office.org officesoftcn.com official-kmspico.com officialkmspico.com ok-todesk.cn olive121407.studio.site open-office.fr open-sogou.com openai-backup.one openlive.chat openoffice.de orayyb.com orayyc.com orayym.com orayyn.com orders-processed.com org-quickq.com ox-shadowrocket.com.cn oyoudao.com oz-sogou.com.cn packages.wps-cfg.com.cn paintnet.es paintnet.fr paintnet.it panel.wire-quickq-1.com.cn payout-chatgpt.com pc-fanyi-youdao.com.cn pc-ijinshan.com.cn pc-sougou-cn.com pc-youdao.com.cn pc.dingtalken.com.cn pc.iyoudao-trans.com.cn pc.kuailiany.com.cn pc.proton-opn.com.cn pc.quickqaip.com.cn pc.quickqkit.com.cn pc.quickqtai.com.cn pc.quickqulp.com.cn pccare-360.cn pcyoudaofanyi.com pdfsam.com pfquickq.com.cn ping-sogou.com.cn pinyin-sogou-cn.com poison-idea.com powertoys.app pro.leidianp.com.cn pro.sogou-shurufafe.com.cn proton-org.com.cn protonaoe.com.cn protonby.com.cn protonce.com.cn protoncr.com.cn protonda.com.cn protondwin.com.cn protonetc.com.cn protonge.com protonhb.com.cn protonip.com.cn protonme.com.cn protonmin.com.cn protonont.com.cn protonou.com protonpa.com protonrj.com.cn protonsafevpn.com.cn protonsecure.com.cn protonta.com.cn protonturbo.com.cn protonvdow.com.cn protonvpn-xiazhai.com.cn protonvpn.tools protonvpn.tw protonvpncc.com.cn pub.protoni.com.cn py-fanyi-youdao.com.cn qbittorrent.com qh-qishuiyinyue.hl.cn qishui-eom.com.cn qishui-gf.com.cn qishui-yinle.hl.cn qishui-zn.hl.cn qishui.bj.cn qishui.team qishuide.com.cn qishuimusic-cn.hl.cn qishuiq.com.cn qk.quickqiong.com.cn ql-qishui.com.cn qo.quickq-tech.com.cn qp.quickqaip.com.cn qp.quickqulp.com.cn quark-liulanqi.com.cn quarkk.net quarkk.org quarkq.org quickfox-cn.com.cn quickfox-zh.com.cn quickfox.buzz quickfox.icu quickfox.my quickfoxa.com quickq-ap.com.cn quickq-center.com.cn quickq-cloud.com.cn quickq-cn.net quickq-ga.com.cn quickq-gr.com quickq-im.com.cn quickq-l.com quickq-l.com.cn quickq-mi.com.cn quickq-node.com.cn quickq-oio.com.cn quickq-oopp.com.cn quickq-oq.com quickq-pc.com quickq-pc.me quickq-plus.com.cn quickq-quickq.net quickq-so.com.cn quickq-tech.com.cn quickq-vv.com.cn quickq-web.com quickq-webp.com.cn quickq-yes.com quickq-zhvpn.com.cn quickq.boo quickq.cab quickq.cyou quickq.express quickq.family quickq.fast quickq.forum quickq.here quickq.living quickq.nexus quickq.now quickq.rest quickq.services quickq.singles quickq.support quickq.talk quickq.team quickq.tw quickq.you quickq01.com.cn quickq1.com quickq301.com.cn quickq74.com.cn quickqa.net quickqaaa.com.cn quickqaae.com.cn quickqabt.com.cn quickqac.hl.cn quickqac.top quickqacx.com.cn quickqage.com.cn quickqagk.com.cn quickqaip.com.cn quickqair.com.cn quickqajk.com.cn quickqapp-pc.com quickqaqq.cn quickqarm.com.cn quickqaso.com.cn quickqav.com quickqaz.com quickqbase.com.cn quickqbeta.com quickqblitz.com quickqbm.com quickqbox.com quickqbrx.com.cn quickqbv.com quickqbw.com quickqbx.com quickqbxn.com.cn quickqbyy.com.cn quickqc.net.cn quickqcd.com quickqcdk.com.cn quickqcf.com quickqcm.com quickqcn.tech quickqcr.com.cn quickqcv.com quickqcw.com quickqcyber.com quickqcz.com quickqd.com quickqdata.cn quickqdel.com.cn quickqdep.com quickqdestop.com quickqdev.com quickqdfl.com.cn quickqdgz.com.cn quickqdl.com quickqdownload.com quickqefk.com.cn quickqehk.com.cn quickqfo.com quickqforvpn.com quickqggt.com.cn quickqgnu.com.cn quickqhcc.com.cn quickqhf.com.cn quickqhl.com quickqhm.com.cn quickqhome.com.cn quickqhq.cn quickqhs.com.cn quickqhx.com.cn quickqi.im quickqi.net.cn quickqian.com.cn quickqiang.store quickqieu.com.cn quickqifk.com.cn quickqiis.com.cn quickqiko.com.cn quickqinet.com.cn quickqins.com.cn quickqio.org quickqiong.com.cn quickqiue.com.cn quickqjb.com quickqjgl.com.cn quickqjiasu.com.cn quickqjiasu.tech quickqjslj.com quickqjw.com.cn quickqjx.com.cn quickqkapnet.com.cn quickqki.com.cn quickqkim.com quickqkit.com.cn quickqklk.com.cn quickqkpw.com quickql.bar quickql.best quickql.biz quickql.bond quickql.lat quickql.my quickqland.com.cn quickqlll.com.cn quickqln.com.cn quickqlp.com quickqlr.com.cn quickqlx.com.cn quickqma.com quickqmax.cn quickqmay.com.cn quickqmin.com.cn quickqmj.com quickqml.com quickqmlm.com.cn quickqmon.com.cn quickqnan.com.cn quickqncj.com.cn quickqnet.cn quickqngt.com.cn quickqnode.com quickqnote.cn quickqnun.com.cn quickqnvk.com.cn quickqnx.com quickqnz.com quickqoa.cn quickqoa.com.cn quickqoao.com.cn quickqof.com quickqokp.com.cn quickqopo.com.cn quickqopp.com.cn quickqoreg.com.cn quickqorw.com.cn quickqosi.com.cn quickqpi.com quickqpn.hl.cn quickqppa.com.cn quickqpro.com quickqpvp.com quickqpvpn.com.cn quickqpwqz.com.cn quickqqo.org.cn quickqqrk.com.cn quickqrate.com.cn quickqrdx.com.cn quickqri.com quickqro.com quickqrun.com quickqrxk.com.cn quickqs.cn quickqs.org quickqsdl.com.cn quickqse.com quickqsek.cn quickqservice.com.cn quickqsmart.com.cn quickqsource.com quickqstaic.com quickqsvpn.com.cn quickqte.com quickqten.com.cn quickqtjk.com.cn quickqtk.com.cn quickqtm.com quickqtry.com quickqu.com.cn quickqupdate.com.cn quickquuu.com.cn quickquxu.com.cn quickqvex.com.cn quickqvkr.com.cn quickqvp.net quickqvpn.im quickqvpnp.com.cn quickqvpnss.com.cn quickqwap.com.cn quickqwatch.com.cn quickqway.com.cn quickqwcf.com quickqwck.com.cn quickqweb.net quickqworld.com.cn quickqwvpn.com.cn quickqx.com quickqxce.com.cn quickqxd.com quickqxi.com quickqxia.com.cn quickqxin.com quickqxm.com.cn quickqxo.com quickqxpc.com.cn quickqxr.com quickqxt.com quickqxxn.com.cn quickqya.com quickqyi.com quickqyk.com quickqypr.com.cn quickqyy.com quickqzb.com quickqzenith.com quickqzhn.com quickqzone.com quickqzs.com r39-g003-h8ig0w-u8f0we8-fgw0rgf-0we880e-rhgth.obs.ap-southeast-2.myhuaweicloud.com real-sogou.com register-turnamen.free.nf revanced-extended.com revancedyoutube.org rustdesk.cc rustdesk.com.cn rustdesk.io rustdesk.pl rustdesk.secure-box.de rustdeskapp.com rustdeskapp.com.cn sdk.feishuf.com.cn sdk.leidianp.com.cn sdk.youdaocp.com.cn search-sogou.com sec-kuailian.com.cn secure.gdcstatic.com secure.globalultracdn.com securesweep.pro shadowrocket-ai.com.cn shadowrocket.blog shadowrocket.courses shadowrocket.info shadowrocket.living shadowrocket.net.cn shadowrocket.org shadowrocket.store shadowrocket.v2cross.com shadowrocket.vip shadowrocket1.com shadowrocket5.com shadowrocketapp.org.cn shadowrocketdoc.com shadowrockete.com shadowrocketet.com.cn shadowrocketf.com.cn shadowrocketofficial.com shadowrockets.app shadowrocketvpn.com shadowrocketw.com.cn shadowrocketx.com shadowrocketzh.com shadowrocketzk.com.cn shawupdatingservic.wixstudio.io shell.desktop-clash.cn shimura-china.com shuru-baidu.com.cn shurufa-sogou.org.cn signalatera.com sina-lets-vpn.com site.sogousf.com.cn sj-oray.com.cn sk-shadowrocket.com.cn sletsvpn.com smplayer.org socialmedia-careers-office.com soft-oray.com.cn sogou-pc.net sogou-pro.com sogou.rip sogou2.com.cn sogoufast.com sogougif.com sogouguide.com sogouinputdl.com sogouintl.com sogoul.com.cn sogoutool.com sogoutw.com sogouwo.com sogouyun.cn sogouzone.com sougou-apg.cn sougou-aw.cn sougoupy.com.cn sougousg.com sougousgpc.com soundcloudapp.com src.clash-vergs.com.cn stb-media.xyz stc.tools steam.zssjsq.com steamcommunitylog.chez.com steamstore-a.akamaihd.net steamvip.shyihuoc.com studio-blender.com studio-obs.net studio.sogou-shurufazs.com.cn studiogiamberardino.it suite.tem3.io sukuailian.com.cn sumatrapdf.org sunlogin-app.net sunlogin-remote.cn sunlogin-rp.cn synd.edgecdnc.com sys.py-quickq.com.cn system-update-new-2021.com tc-letsvpn.com teams-app.ac.cn teams-live.com teams-meeting.com teamsbest.com teamscn.cloud teamscn.com teamssq.com teamsss.com teamsvx.com teamsxiazai.com teamszs-pc.com technet-edge.store telegramhcn.com telegramm.site telegramman.com telegramn.com.cn theclashverge.com todesk-cf.cn todesk-gdd.com.cn todesk-mb.com todesk-remote.com.cn todesk-rt.com todesk-todo.com.cn todesk-web.hl.cn todesk-ycc.com.cn todesk-zh.cn todesk-zh.hl.cn todesk.ac.cn todesk.autos todesk.biz todesk.ca todesk.fyi todesk.im todesk.me todesk.men todesk.my todesk.services todesk.today todesk.win todeska.com.cn todeskad.com.cn todeskan.com.cn todeskapp.com todeskapp.im todeskappa.com.cn todeskapps.com todeskas.com.cn todeskcc.com.cn todeskco.com.cn todeskei.com.cn todeskfc.com.cn todeskjm.com.cn todeskp.com todesktodesk.com todeskts.com.cn todeskyk.com.cn tools.i4qi.com.cn tools.qddrives.vip touch-sogou.com tpbankvn.workplace.com translate.desktop-youdao.cn translator.desktop-youdao.cn translator.translator-youdao.cn true-sogou.com ts.if-quickq.com.cn tuba.toolg.cn tubakinohimitsu.amebaownd.com turboadblocker.com turn.desktop-ldmnq.cn turtleclient.xyz twitter-circle.com twitterfollowers.site twitterr.com u.wpsad.com.cn ukuailian.com.cn ultraquickq.com.cn url.leidianw.com.cn usequickq.com.cn utorrent.it uujiasuqi.me uujiasuqi.xin v1-letsvpnhub.com v2ray.cx v2raychina.com v2rayg.com v2rayng.co valve.desktop-youdao.com.cn vanced-official.com vanced.pro vanced.to vid-adblocker.com video-adblock.com vipquickq.com.cn virtualbox.es vpn-lets.net vpns-quickq.com.cn vpnwatch.com.cn vt-shadowrocket.com.cn vue.youdaoim.com.cn vww-facebook.com.vn w-chat25.com wangyiuuzx.com.cn wap-zoom.cc warm.telegram-x.com.cn web-kuailian-cn.com web-quickq.com web-sougou.com web-telegram.net web.da-dingtalk.com.cn web.ssl-dingding.com.cn web.wps-employer.com.cn wegame.sytes.net weipe.com weipe.pro weipe.vip wepe.cn wewe.web-chatgptt.com whirlpoploaderfast.com win.quickqopen.com windirstat.org windows-line.com winexp.app winpc-youdao.com wmquickq.com.cn wpp-wps.cn wps-wd.com wps-words-office.com.cn wps.ac.cn wps.dev wpscg.com.cn wpscnn.com wpsczn.com wpsdo.com.cn wpsflow.com.cn wpskse.com wpspace.com.cn wpspdf.cn wpsprime.com.cn wpswt.com ww-qishui.com.cn ww-youdaofanyi-vip.com www-askfollow-us.translate.goog www-cn-google.org.cn www-facebooks.com.vn www-quickq-apps.cn www3secure.com xforce-cracks.com xn--shadowrocket-cr1w9177a.com xyoudao.com.cn yc-drivergenius.com.cn yd-translate.cn youdao-itrans.cn youdao-study.com youdao-translate.com youdao-translation.com youdao-world.com.cn youdao-you.com youdao-yun-fanyi.cn youdao-zh.com youdao.asia youdao.chat youdao.shop youdao2.com youdao3.com youdao6.com youdaobv.com youdaod.ltd youdaodl.com youdaodv.com.cn youdaofany.net youdaofanyi-ai.cn youdaoii.com youdaoim.com.cn youdaoj.ltd youdaok.ltd youdaoo-fanyi-cn.com youdaoo-trans.com.cn youdaoo4.com youdaooh.com youdaook.com youdaopc.com youdaoweb.com youdaoys.com youkuhonor.com ytvancedpro.com yuanbao-cx.com.cn yuanbao-i.com.cn yuanbaoapp.cn z4-letsvpnhub.com zbquickq.com.cn zh-googlle-chrome.hl.cn zh-kuailian.com.cn zh-kuailianxx.com.cn zh-youdao.hl.cn zhclashverge.com.cn zhquickq.com zhquickq.org zoom-app.net.cn zoom-app.org zoom-b.com.cn zoom-base.com zoom-cloud.com.cn zoom-cn.cn zoom-global.com zoom-video.com.cn zoom.gd zoom.lc zoomapp.org.cn zoomcn.net.cn zoomcn.org.cn zoomcnz.com", "域名含品牌词 + 词缀/变体（猜品牌仿冒结构）"],
      [".com.cn / .hl.cn 仿冒结构", "3456a.com.cn ai.yiuanbao.com.cn aisi-xiazai.com.cn aisi-zhi.com.cn aisiapp.com.cn aisizhushou-app.com.cn ap-sg.com.cn api-kaixintf.com.cn api.yodaoo.com.cn app.doueba.com.cn app.i4qi.com.cn app.kauilang.com.cn app.kuailaipc.com.cn app.kuailanoh.com.cn app.kuailaopc.com.cn app.kuariran.com.cn app.kuiailiain.com.cn app.kuialinan.com.cn app.lestvpnb.com.cn app.lestvpnc.com.cn app.lvchaw.com.cn app.qudongjingling-an.com.cn app.qudongjingling-bt.com.cn apps-kaivlian.com.cn as-i4.com.cn clahverge.com.cn cm.kaiilianapp.com.cn cm.qudongjingling-an.com.cn cn.i4qi.com.cn cn.kuarian.com.cn co.yodaoo.com.cn dbuseek.com.cn deepsaik.com.cn do.lvchar.com.cn dobua.com.cn dousbao.com.cn douvbao.com.cn ggooglle-chrrome.com.cn global.tobeskhome.com.cn googgle-chrrome.hl.cn gvf.qcickq.com.cn huailiane.com.cn huailiank.com.cn i4-ci.com.cn i4-im.com.cn i4-mc.com.cn i4-tm.com.cn i4-us.com.cn i4.org.cn i4ap.com.cn i4itool.com.cn i4max.com.cn i4mexo.com.cn i4nexu.com.cn i4pro.com.cn i4sjzs.com.cn i4tool-cn.com.cn i4tool-pnc.com.cn i4toolawin.com.cn i4zus.com.cn i4zvok.com.cn inc.quicqq.com.cn int.kuailind.com.cn jclash.com.cn jinglingpc.com.cn kaalinb.com.cn kaclind.com.cn kaiiian.com.cn kaikliad.com.cn kailinaiq.com.cn kailinaq.com.cn kailjan.com.cn kaiulianapp.com.cn kaiwliian.com.cn kaixlian.com.cn kaiyliian.com.cn kaklink.com.cn kalaian.com.cn kalanas.com.cn kalianad.com.cn kareilian.com.cn kauillan.com.cn kauiln.com.cn kaulaan.com.cn kaulan.com.cn kauland.com.cn kaulanhv.com.cn kaulian.com.cn kaulinak.com.cn kaulinapp.com.cn kaulinps.com.cn kaunl.com.cn kawilian.com.cn kawlian.com.cn kaylian.com.cn kenlandd.com.cn kenlianpro.com.cn kiaula.com.cn klbnma.com.cn klets.com.cn klletspnn.com.cn kluiano.com.cn klvpn.com.cn klvpnss.com.cn ktlianaq.com.cn kuaam.com.cn kuadq.com.cn kuaiae.com.cn kuaiaie.com.cn kuaialailn.com.cn kuaianpro.com.cn kuaiflianm.com.cn kuaiian.com.cn kuaiilianavpn.com.cn kuaiiliandvpn.com.cn kuaiilianivpn.com.cn kuaiilianmvpn.com.cn kuaijan.com.cn kuailanin.com.cn kuailanln.com.cn kuailaonn.com.cn kuailasvpn.com.cn kuailddm.com.cn kuaileau.com.cn kuailebq.com.cn kuailebv.com.cn kuailebw.com.cn kuailebx.com.cn kuailece.com.cn kuailect.com.cn kuailecu.com.cn kuailecx.com.cn kuailedt.com.cn kuailedv.com.cn kuailiaig.com.cn kuailien.com.cn kuailier.com.cn kuailion.com.cn kuaillen.com.cn kuaillin.com.cn kuaitioe.com.cn kuaiworld.com.cn kuakeeqi.com.cn kuakeeqi.hl.cn kuakeliulanqi.ac.cn kuakeliulanqi.net.cn kualannt.com.cn kualiae.com.cn kualianaaq.com.cn kualianab.com.cn kualianaf.com.cn kualianao.com.cn kualianbd.com.cn kualianbn.com.cn kualianbr.com.cn kualianbx.com.cn kualianet.com.cn kualianpg.com.cn kualilanx.com.cn kualine.com.cn kualionwu.com.cn kualliain.com.cn kuaolan.com.cn kuarlan.com.cn kueilienvpn.com.cn kuialianok.com.cn kuialina.com.cn kuillina.com.cn kvailang.com.cn kvaliana.com.cn kvarlan.com.cn kyailianvpn.com.cn lab.lvchaw.com.cn lab.yodaoo.com.cn letvpns.com.cn lienn.com.cn lline.com.cn lop.qdickq.com.cn ludcshi.com.cn ludoshi.com.cn ludsahi.com.cn lvcahi.com.cn lvcha-org.com.cn lvchaba.com.cn lvchabie.com.cn lvchaen.com.cn lvchagot.com.cn lvchait.com.cn lvchaja.com.cn lvchal.com.cn lvchale.com.cn lvchaoi.com.cn lvchaot.com.cn lvchasv.com.cn lvchaui.com.cn lvchawv.com.cn lvucha.com.cn mac-aisi.com.cn main.kuiailiain.com.cn max.ludcshi.com.cn mgy.hl.cn my.kuarlain.com.cn neo.lvchap.com.cn net.dingdiog.com.cn now.qvlckq.com.cn of-aisi.com.cn pc-i4tool.com.cn pqs.qcickq.com.cn pro.yodaoo.com.cn pronton.com.cn qciosq.com.cn qckq.com.cn qishmusic.com.cn qishuui.com.cn qiuckq-im.com.cn qkickq.com.cn qoickq.com.cn qudongjingling-an.com.cn qudongjingling-bt.com.cn qufu.com.cn quhckq.com.cn quickappx.com.cn quickappz.com.cn quickcr.com.cn quickfq.com.cn quickhqt.com.cn quickjqq.com.cn quickmq.com.cn quickuse.com.cn quicqq.com.cn quicwq.com.cn quiczq.com.cn quiickql.com.cn quiksao.com.cn quiockiq.com.cn quitkq.com.cn qutickkq.com.cn quwckq.com.cn roailianvpn.com.cn sagou.com.cn shadcket.com.cn shadownrocket.org.cn shadowrocsket.com.cn shadowrrocket.com.cn shadowsockets.com.cn shadowsocketv.com.cn shadowsocketx.com.cn shadowvrocket.com.cn shadowwrocket.org.cn shoadorwrocket-as.com.cn shodowrocketn.com.cn sky.deepserk.com.cn sogo001.com.cn sogoac.com.cn sooyun-hongkong.com.cn sowgou.com.cn ssh.deepserk.com.cn sysceo-ac.cn sysceos.com.cn syscfo.com.cn sza.qbickq.com.cn todeak.com.cn todeck.com.cn toderk.com.cn toidesk.com.cn tracker.tobesksk.com.cn tranyasy.com.cn ts-shadorwrocket.com.cn uu-fe.com.cn uu-ni.com.cn uu-sd.com.cn uu-ti.com.cn uu-zi.com.cn uupro.com.cn uuyc-de.com.cn uuycipro.com.cn uuyuanchengzh.com.cn vt-yourdao.com.cn web.deepserk.com.cn web.qudongjingling-an.com.cn win-is.com.cn winmumu.com.cn wuailianvpn.com.cn www-qishiu.com.cn wx-qudongjingling.com.cn xiangrikvi.com.cn xml.ludoshi.com.cn yd-fanyi.hl.cn ydfanyi.com.cn yoiudao-fanyi.com.cn yoiuidao-fanyi.com.cn yuanbiano.com.cn zhcn-googele.hl.cn", "仿冒站点高发的 .com.cn / .hl.cn / .org.cn 等后缀结构"],
      ["随机串与其他仿冒（A–L）", "007itshop.com 00in.heilee.top 0120999900.net 01670.xyz 0281.jp 04tips.com 09.lifjex.com 0909810.com 093093.jp 0spot.online 10mintimer.com 10un.jp 11093.jp 116.bei9.xyz 1235saddfs.cyou 1235saddfs.icu 16gift.com 19093.jp 1980s.click 1litteno.home-walil1.jp 1st-mail.jp 1ts11.top 22.xasf22.com 2226wurpatw.tokyo 2349.jp 2844.xzz.cam 2e-bureau.com 2h1.jp 2uoxovf.shop 339445.com 33ok.club 33win.bossnhacai.club 39093.net 39093.tv 3qq.qcommerceshop.com 3tuhabe.info 4151.biz 4151.tv 4kwallpapers.top 5187.jp 5235fferegfdgfd.cyou 55093.com 55bdsm.com 57zyazmk.jp 587.jp 5dgja.com 6007.anonymousrat5.com 6007.anonymousrat6.com 6047.anonymousrat5.com 6047.anonymousrat6.com 666.ffsmoc.com 6js.uk 71l0b.com 777.funnyy.net 777.saffoo.com 7zzip.cn 8219.mobi 888.xasf03.com 88btbtt.com 8senjya.jp 8vas4i7g.xyz 9.vmnet.bond 9888.st 999.xasf04.com 99box.com 9ty1.com a.tlineat.jp a1475.com a1tai7.jp abc.luxe5321.com abc.lyizc.cn abcdserver.com ability-acceptable.com abjp6579.tokyo accessaccent.com accf2.cyou active-achieve.com activexsportswear.com ad7mylo.com adalh-zcq.com adating.link aditserve.com ado.wish-best.com adpopblocker.com adswip.com adultpics.wiki advidates.com aeru.tv aeru365.jp affairdating.com aftop10.com again-agreement.com aging3.co aht42trk.com ai-mono.jp ai-ne.net ai-referee.com ai-tas.com ai3tu.com aiai-talk.com aiaitalk.com aiamiam.com aiamiiam.com aibeautia1.jp aidksoflsf.cn aidrmvo.cn aikatuz.jp aikotoba2020.com ainokotoba1515.com airuhuo.xyz aisi-i4.com aisi-ww.com aisi.nx.cn aisiassistant.com aisipc.net aisizhushou.app aisyncad.com aitai.biz ajvcu.cn akashopc.info akgi45sas.jp aksia.co akuto23.com akyv188.club alicekdsod.com aliique.fr allegro-reinigung.de allinoursite.com allprizesforme.com alor1-j6g2t.com altdorfer-niklaus.com alwayslike.safestspot.jp amaenbo.jp amaiamiam.com amamorimo.com amanerino.com amanolimo.com amazing.mirage-road.com amehuns.cc amemorino.com americanexpressempresas.com amezpay.com amigosdelasfinanzas.com amigosdetuciudad.com amoredate.com amourplace.jp amxprd.com analytiwave.com anatomicallylaborer.com ancient-guidance.jp anemone.blue angel-talk.jp anget-direct.info anieofj.cn annonumapp.com another2020.net ant.spica-telescope.com antai-gouv-fr.troliga.sk anthemlazy.com antitrojanwalls.live any864jagged53.com anydebrid.com anz.brandkit.io ap.appl-er.com ap7.supportly.au api-3.monctontours.com api.4b4t.cc apilond.com app.corn-staging.com app.phantomlocal.com app.suckmongif.com appfenxiang.com apphasten.com appinstallcheck.com apppleheaddd.jp approximatelylimitation.com apps-kuaillian.com aquo.online arclk.net arcticlobe.com arduinodroid.com areallrea.com arealrea.com aresgalaxy.es armour-inc-down.net arrakis2.com arzaeterna.com as25ap.com asap15.com asdopdkdz.cn asiavibe.com asiaxdate.com asiodjxxz.cc asj658g.cyou askfollow.us askme4date.com asliceza.org assetmalnutrition.com at-t-admin.daftpage.com atchao.jp atchm.net atelier-happiness.co.jp atelier-hp.jp ateradata.com aterasig.com athenasbaklava.com atlier-ad.jp atnpx.com atoola.net attack-stance321.com attractivecutiewcx.com attvip.mx audiveris.com audiveris.net augvertu.com aurorastore.org aurorra.net auto-run.info autoscurt24.de av-master.org availautomobile.com avqasa.net awetw.xyz axdsz.pro azureus.es b-7.jp b-withyou.com babaroa.net babyy2.com babyy5.com bacchuss.net backdoor.cyou backdoor.ev99.diy backdoor.s6666.ink baibaitiao.cn ballet-bandage.com bandiizip.com bandzip.cn bangyoul.cn banque-online.com barian-therd.com basednewsarticle.com basesfiles.com basic-bank.com basically-balk.com bavaria-cup.ru bb.kgdhjc.com bb6575.cyou bbcwebhosting.com bblck.me bbs-7.jp bbs.dohida.us bbsdx.jp be-loaded.com beabit8.com beckoning-whitecat.com benbbs.net beneficial-blanket.com bepisdb.com beqbox.com beroniw.com best-web2020.com best4fuck.com bestbut.com bestchat-chat.com bestxchat.net bestyupoo.com beyourxfriend.com bflkte.work bhtuukgrerzjmchn.com biblio.sviluppo.host bifboxswiss.de bigbaicai.com bigbauer.com bijinkadan.com bilbocine.com bingdetg688.com biscottirbh.lol bisque-bison-333202.hostingersite.com bitchat.pro bitchats.app bitgetnextlevel666.com bitoranges.com bjhrdgw.cn bjyigeng.com black-magic.jp blackknocckk.jp blackstunners.com bleachbit.com blisterlngdate.com blue-softs.com blue-uranai.com bm-bluemoon.com bmoreferral.com bmtracks.com bnbc-onay-sayfasi-global.smtp-host.de bnbn.jp boardband.univer.se bonzi.link bootcdn.net bootcss.com bossex.app.tw.cn boundarynight.com box-ben.com brakenormally.com brillante-etoile.com brilliant.ohana-pilina.com bringmeday.icu bringmelove.icu brs.bi09aso-yo.xyz brs.hg-story.blue brs.miteau.com brs.vacat81-best.tokyo bs-03-6743-2266.net bs.laifalai.com bsakdjsk.cn bsodsm8r.xamzgjedu.com bsodspdfps.cn bteux.com buddygays.com build-exert.com bunian.cn businesslnstagram.zya.me bustymeets.com buyaofengwoa.com buzzadnetwork.com c-y.jp c2.ev99.diy c2.s6666.ink cache.cloudswiftcdn.com calibre.it caller-calculus.com callyourdate.com calm-connect.blue calmnotice.site camelote.cn can2025.click candycandypop.com capricious-chosen.com car-na.jp care-rtu.com carrotsaystopping.com carrymedias.com cashpro-online-prosollutlion.cc castle384before12.com catchmetalk.com cb-customa.com cc.92lu1.cc cc3.92lu1.cc ccappuccinno.com ccd-15846.com cckkengokfnk.cn ccuukkbb.top cdnservice.ink cdompyte.cn ce0oil1ibu.com cehoirfg.work celcol.jp celebri.jp celestia.es celestia.fr celestica-premium.com celezma.net celxkpdir.com cf67ahu-mkooh.com cfaq1.cyou ch3l.net cha-nce.net cha2-d5cbaxdubjedcvef.a02.azurefd.net champion-place77.com champion.kiitos-kiitoksia.com chaojilaicaishunshun.com charm-n.com cheaterboss.com check-products.org checkisreal.com checkmyapp.store cheerfulcharity.com cheluo4258.top chemiclk.com chengxin1.vip cheri-sh.jp cheri-sh.net chesscheckersvariation.com chi-yo-1807chiyo.com chief-child.com childrenoftheclouds.com chl3.net chloe-77le.com chocochipu-o.com christitustool.com chy.jp cjcia.cc cjk.uwewn2h.com cjok.net cla-fando.com classicalchurch.com clean-2-clean.club cleandev.cc cleanguard.tech cleanmymacos.org clearnetfab.net click-pay.net click-v4.plarclck.com clickrotate.net clicks.affstrack.com clicksocialimage.top clinicaimplantologica3d.com cloud-software.click cloudfenceai.com cloudflare-check.net cloudmax.jp cloudproxy.digital cloudv.novadector.xyz club-house.link cn-i4zs.com cn.ydfy-trans.cn cnclash.net coc-gov.com coco-dream.com coco-dream.net coco-yume.com cocoro-liberty.com color10color.com color10color.jp colorfulromance.com colorone.jp comhs.net congihwe.cn consumerproductsusa.com content.gorapidcdn.com content.streamfastcdn.com convertwithwave.com convey-pluck.com conveyancingportal.com cosdate.jp coupletime2525.com cowardprotest.com cpa.8na4zpze.com cpanel12wh.bkk1.cloud.z.com cpeciadogfoods.com cqbxbkj.cn cra-ttine.site cra-ttine.tech cractica.xyz creditcable.info crimsonmods.cc crostol.com crowdstrike-solutions.nl crowdstrikefix.zip crowdstrikereposify.net cumshots.com curve-flnance.com cveofk.net cvergerev.com cvqthu.net cxxdroid.com cyrexmods.cc cz.czsiss.icu d-position.com d-position.shop d.asdfgh.win dabaicai.net daijisho.app daily-description.com dailyprizehub.com dailysmscollection.org daisukimatch.jp damaix9k.com dangle-daring.com daque.cn dark-rocket.com darktable.app dashenbaba12.com dashenbaba3.com daskljtitaskastvv.pro dating4lover.com datingformeeting.com datinglive-jp.com datingmeetnet.com datumdellago.com dbcdh.com dbs.applerewardsstore.com dc.tensgpt.com dcleb.com dcrtb-pixel.com de.uww2sc.com de992.com deal-defeat.com debridleech.com dedicate-decade.com deepsseek.org defendeerrpro.jp degenlabs.org deliver-departure.com deltaexecutor.io deltaexploits.com demonhunterz.com dendreonlawsuit.com departdelivery.com deq.frt-87rtyt1.jp designrigoroso.com desk-dictionary.com desorantpola.top destined-meeting.com destinyholy.net dev-7614646544.pantheonsite.io developdestiny.com developsincelock.com devin-us.com dfr.bubu88yjt.jp dfsgrew.vip dhl-event.app dhl-rpa-portal.infanion.com dhlproductosyservicios.com di-ana.jp dianbaon.com dienlanhdienmayxanhvn.com dienlanhmayxanh.com digitalprocurements.com ding7tian1.com direct2hr.click discrowd.com displayoptoffers.com diyjrf.cc dktoqd.net dl.qudong-app.top dlcbezpq.zycbmnsuwyq.com dm.dohida.us dm.telegrem.store dmlqidmx8frkz90.ywufsjhc4.jp dnanzk.cn dndndh.com dnspy.org dntds.shop dnyk123.xyz do2512.com docbox-gu.com docs163.com doctopdftech.com docusine.com doem.jp dogehype.com doiwahqps.zycbmnsuwyq.com dom-dom.info donghocotatan.com dosukoudo.net doune41758.biz douroweb.eu dow-world.com dowiehksjvuen.cn dpflodkufn.cn dragomquesi.com dramajp.com dream-catch.net dreamatch.jp dreamer-story.com dreamy-catch.com dsguiwejbvysui.cn dsu-adguard.pro du0.jp dubiousserene.com dunabear.com duskwander.com dvnofknrf.cn dxoozksxy.goldenretrievermuziek.com dydynight.org dyiket.com e-c.tokyo e-cmv.ph e-messsage.com e-sanpei.com e-serviceparts.info e261.net e621.bet earnest-economist.com eb-nav.com ebifri.com echi-echi-time.org ecner.cc eco-splp.com ecoedgeinnovations.xyz ecosoc-gov.com ed-blissful.com edeetion.com eeadfkjhfbng.cn eeszuu.com efanyu.net egqqgk.net eika-akie220202.com einfoo5.com ejpjeip.com elegance.spryest.com elevisions.biz elevon-payment.com elooksjustli.one elsmdkfl.cn embols.com en-leger.org en-mu-su-bi.com encodelp.com endingthefed.com enenkatukatumail.com enexdirecto.com eniedu.com enisaflower.com enisaflowersaku.com enjoyepisode.com enjoylife2001.net ennatcaraposin.com enriorge.work epicpotec.com equation-of-happiness.com eraberu.jp erocm.com erqwswdasa.com esrzqibdfpah-xeb.com essence-one.net etcher.net eternal-station.jp eternal.mobius-loop.net etgul.cn ethics-whisk.com etisalat-amazonprime.com etrna.jp ets2.gr ev-upstart.com ev99.diy event-experiment.com every-blanched.com every-dark.com every-enjoy.com every-salmon.com everydaykennsyou.com exilestrict.com exoduwallet.io exploitenterprise.com externalsuffice.com eyrnoc.net ezg-iy.com ezpay-service.com f-fri.com f-fri.net f-i-n-d.onlyfuns.win f1nancier.com fa727.com fab-inst.com fabbe6r.com fable-smile.com facaai3.com faceb00k.com.vn facebooc.jp facevideosc.com faecbook.vn faeww8j.com fafdafaf.shop faintly-fairness.com fak1yt7.com fakeflashtest.com familialsimulation.com family-simulators.com family-simulators.io familycheaters.net familyfornicate.com familysimulatorgame.com famine-afeg.com fanbox.autos fanbox.help fanforus.com fanta-stic.net fantasia-menard.com fapello.xyz fapp.work fapr3i.com farlad.com fast-mm.com fast.quickcontentnetwork.com fastandslut.com fasterfiles.net fawl4vx.com febdd.info fecebook.com feetifu.net female-good.work fengyu1.com fervortactic.com fetishpartner.com ff-exchahge.cyou ff-excharge.cyou ff-io.cc ffqwertyu.cn ffr548tyfhe.jp file-enter-web.com filedragonspire.com filefindme.xyz fileisready.com filexstorage.site findoutdate.com fine-cloud.net fine-days.net finefixation.com finelucckyy.jp fingerboarding.com fitgirl-repacks-site.org fixedfloat.ca fixfloat.vip fizlee.jp fjifyk.net fkgaafhl.com fl.floriittee.com flavamovie.com flexytalk.net flingtrainer.io float-next.com fluentcleaner.org flunz4aod.com flyingforest.sbs forestfortress.com forever.luna-malina.com formatch.co.jp formspark.rongviet.com.vn fortunatetransformation.com foryouswk.jp fostergrantstore.com foxload.com fragranttransport.com fralstamp-genglyric.icu fs-sysceo.cn fshsjlk.cc fsidow.net ft-flower.com ftuapps.dev ftuapps.io ftx.onlyfuns.win fuckmore.com fuku-fuku.net fuku-fukuu.com fukucenter.com fukugyou2022.net fukuinnnokotoba.com fukunoha211013.com fukunotsuru.com fukura210317.com fukuroou.jp fukusenkan.com fukutema.com fullcrack.vn fullsetup.pro fullth-loto.com funxgames.me fuoe333.club furfsky.com fusebox-elavon.org fusionchainedge.com future-marvellous.com fxaocd.net fy.wanbaosg.com fyqingq.ime.hk g-1.cstoon.com g5chat.com g5h.gfd7414uytr.jp g6-gonight.org gacyryw.com gacyzuz.com gadyfuh.com galyqaz.com gamefabrique.com gamefree.vip gameportpc.ru games-blacksoft.com gamingdebates.com gamletaarnhuset.no gansenri.com ganypih.com gaoqiqiang.xyz gaotlix.cn gaoyinjiao.com gaqydeb.com garagebandforpc.org gatyvyz.com gbg.ty2s-pqv7.com gegenhartz.de geh.jp geheimerseitensprung.com gensenli.com gentete.com geoflix.me gesas.it getalia.org getfix.win getlvcha.com getma.tech getprocrack.net getsecuritysuite.com gg.garrnnet.com ggjend.net ghxc5sjg.com giamcannhatban.com giftia.club gimtjks.cn girhub.com git44share.quest gjtech.net glad-uplifting.com glaters.com glbltraffic.com gliden64.com glitter-2025.com globalgrainsadf.com gmai.com gmatch.jp gmboxx.com gmffzh.com gnan.jp gnchag.com gnwgngh.cn gnxnex.net go-ld-li-ne.site gofun.jp gogonews.club gokinjoscreen.com goldbergcoins.com goldendoghotel.com goldenluck.jp gomsanri.com goneleft.com goo-riki.com goodmanid.com googie-anaiytics.com gosogou.com gotohouse2.cc goveanrs.org govearali.org gover.top grace-achieve.jp graettingerlaw.com gran-danker.jp great-fade.sbs greatson1211.site greengoplatform.com greynet.net grpcurl.com grupocgcr.com gruposabar.com gspo.jp gtagrok.com gtex3.com gtezoom.com gttcci.top guardan.io guardlnkcaptcha.com guideym168.com guiformat.app guiformat.com guiglen.sbs guildpass.one guj.jp guw.jp gwkwjnssa.cn gxfsxs.cn gyakunan.net gyakusimei.com h-spe.net h093.net habitantvillage.com hakchi2.com halt789-enraged1.com hanmeng.site hapiapplp.com hapim.net happiness-app.net happiness-cats.com happiness-cats.net happy-egg.net happy468.net happylapp.com happylife-partner.com hare-days.com harzfriends.de hashcache.novadector.xyz hashcat.app hausbank-ssk-cuxhaven.de havenworks.com haxsoft.com hcsawieyfhauiiae.cn hddsentinel.com heart-1ink.com heartmatch.jp heisei-g.pink help-back.info hentaiplaytime.com hergunavantaj.com.tr hethongnoibo.bio.link hfykmfd1.com hhh.u3se3jg3gae.com hhhjx26320.com hhll.app hhsklgnotkk.cn hhwqascxsdr.cc hhwqascxsdr.cn hi-a-so-bi.net hifiasm.com high-incomes.com high-loveit.com highwaycpmrevenue.social-previews.top himasearch.shop himegoto-time.com himegoto-time.jp hipma.jp hitotsuma.net hjr-wq.com hk668.cc hkjhjughfytci.cn hmai.jp hmhm.jp hn-mizuki.com hoct.cc hodar.cn hodllane.com hohfsx.net hoka-uk.com hologramid.cn homebuying-guide.com honem41147.biz honeyline.co.jp honeyline.net honeytalk.com honeytalkgroup.com hope-for-shiningday.com hopgp.com hori-hori.xyz hornygirlsinapp.com hoshi-no-michibiki.com hoshi-no-michibiki.jp hoshiyomi-yakata.com hoshiyomi-yakata.jp host.gsslcloud.com host9.link hostt.link hotdebrid.com hotsimulator.com hougen-talk.com hp-dy.net hphp-dy.net hsrvu.com htrjhj.fit hudhq9.com huizb.net huorlong.cn huuba.jp huubm.jp hxh.jp hybridglobalnet.com hypocrisyyard.com hyqwincbg.cn hzboos.com i2019.jp i4-cn.com i4-i4cn.com i4-i4ios.com i4-win.com i4cn.xyz i4guides.com i4toolis.com i4xzs.cn ialoop.net iax7k6.com iceiiskeng.com icetraff.com icha-kurakura.biz iconstaff.top igazre.com igetintopc.com ignorezest.net iinfssspoipo.com ijt1.com ik-v60jh3j.com ikg115dkel.com ilyvo.com image-play.net imagebet.ph img.1151555.com img.9717x.com imgfil.com immanitys.com implarededeensino.com.br improveyourhand.online imtolenplex.com indeedlikewise-342.com infinitetweet.com infinitetweet.me infinitytweet.me infinityweet.me infintytweet.me info-meta-noreply.com info-top-letter.com info777-6.com inmotiongmbh.com insolvency-development.co.uk inspirationhistorical.com inspirationwillingviagiant.com int-minint.com internetspeedtracker.com interseq.at intl.quicgkq.com iqdpnftajtgp.zycbmnsuwyq.com iqpoll.cn ir0d0r1.jp irene-fortuna.com irha.jp iridia.me iroha-oran24.com irrigation085.com irrigationservices.co iso2god.com itaconsorciodigital.com.br itooks-pc.com itooksi4.com ivy2241u.jp iwantu.com iwinprize.xyz izarc.fr izerokoi.jp jamjamjam.biz japan-pairs.com japanhotties.jp japansdates.com jarretelvankortrijk.be jartibbinght.com jbs.iqyppm1.com je2be.com jersey-yupoo.com jerseyyupoo.com jfureai.com jiesaida.cn jingwenzi.com jipso.jp jivo-ce.jp jje23.com jkoi.jp jn.nksudh.com jnjn.jp job2.fdwehzitx.cn journey-of-truth.com jp.rian-rian.com jp24tv.live jp84434.com jpjeip.com js.339445.com jsdobo.net jtybleua.jp juea802.club jukcha.com juku-ai-club.com juku-ai-club.fun juku-ai-club.pics jukuana.net jukuen-club.com jukukoi.jp jukukoi.me jump-hi-quality77.com jup-dex.org jybelinda.com jyuku-kan.tokyo k-cobain.com k-colorful.jp k0ikana.com k0k0cha.link k1nd-talk.com k1wa.jp k9i8.com ka73-urara.club kaaairoo549kai.com kadak.jp kai-search.com kaiun-blue.com kaiun-dojo.com kaiunnookite.com kaiunraw.com kalkulyator.com kamiwatari.com kanbbs.net kaovpn.com karedeutschland.com kas6mjgmxhn5.com kauin.cn kbbtah.net kbkb.bet keelhaulably.com keepass.com keepass.de keepass.es keepass.fr keepass.it keepassxc.com keeplian.com keepsclean.com keiunkan.com kexornero.co.in kgms.top kibou-no-hane.com kikon-link.com king-sweepstakes.com kinun-777.com kinun-birthday.com kiseki-hakoniwa.com kiseki.com kkbing123456.org kkg.yaf.temporary.site kkhvxdffvc.cn kkk.tttkkkssww.com kkkct123.com kkyquanok.org klingxai.com koboldcpp.cc koboldcpp.com koenig.cx koeuisg.cn koi.koi-palette.com koi2ru.com koinik.net koipara.jp koiroom.net koiroomnotice.net kokanjo.net kokoai-deai.com kokocha.site kokokaradeai.com kook.bar koostergop.top kotoanata.jp koubi.jp koun-wa.com koun-yogen.com kounnomichishirube.net kousenkan.com koy.jp ksds.jp ksudk.com kuail-chh.cn kuailaai.com kuailaan.com kuailain.im kuailain.vip kuailiaan.com kuailiaao.com kuainlian.net kuaivpn.net kuaizip.com kuakeku.cn kuhoot.it kuilianvpn.com kum.cloudpost-letter2185.com kusikowski.sbs kzemm.com l-partner.jp l0ve-zer0.com l0vekatsu.com ladesona.com laiwujiaoyu.com lalielynaualish.com lamp-keeper-tomori.com lancerjp.com landings.namapper.com laomo.sxkj999.vip laomsjdun.cn laptopprivacyado.com latenightlovers.com latterantithesis.com laurenmjackson.serv00.net lax1dude.com layer-pj.com lcskincarecenter.com lcvpn.top ldgerlive.us ldmlqs.com leetss.kuaillink.com legamee.jp legderhealth.com leidmnqi.cn let-svpn.com letmessagenow.com letvpn-lj.com letvpn.net letvpns.net li-ke-lo-ve.com li-neeee.net lib-333-lib.com libretubeapk.com lichsuvanhoa.net lieferanndo.de lien-lienam.com life-is-luminous.com lightn5.com lightning02s.com lightning0707.com lihong.changle77.com lili-life-style.com lin-link.net linblog.info lincolnforestlakeproject.com lingshangyun.top linguette.net link-service.net linkbrawlstars.store linkefdin.com linkprotecttrck.com litlink.site liull6.com liveclockwithseconds.com livestreaming24.xyz lkjinsdhshd.cn ll.liberrttyy.com lmoox5.net lnstagramsupport.cm local-bang.com localsgowild.com localsnapsext.com log.azureware.net logatera.net logatera.work logtoatera.com lone1y.com losslesscut.cn losslesscut.net loto-4x.com loto-lab0.com loto7-diamond-club.com lotochance-vip.com lotosecond.com lotostics.com love2-mail.com love7date.info loveaholics.com lovecatcher2025.com lovee-idol.tokyo loveju.net loveri.net loveru.jp lovespot.online lovetwipaco.com lovevoice.net lovewish.jp lovez.jp low-house.com lpartner.jp lsmdngnakjbgazxv.com lspconfig.com ltlweight.trgr.me lubuntu.net lucksignpost0804.org lucky-garden.net lucky-letter.com lucky-star8.com luckygifthk.com luckypatcherwin.com luckys-garden.com ludshkwhbygi.cn luhxepremiumbags.com luiosmardc.ink lumennix.xyz luminous-encounter.biz luminous-encounter.com luminous-encounter.info luminous-encounter.net luminous-encounter.org luna-ria.jp lurk-online.com luuce.jp luvlabo.jp luvmee.com luvmlp.com luvmsite.com lux-the-destiny.com luxoriahub.shop lvchaa.com lvchah.com lvli.jp lvluvlabo.jp lvmeet.net lvrc.jp lygygin.com lygymoj.com lyizc.cn lymjfvofm.zycbmnsuwyq.com lymyxid.com lyryfyd.com lyryvex.com lysynur.com lyvytuj.com lyxywer.com", "随机串 / 词库外仿冒 / 其他结构"],
      ["随机串与其他仿冒（M–Z）", "m-2.cstoon.com m-3.cstoon.com m-5.cstoon.com m-ateria.com m-eteor.com m-eteor.shop m-i4.cn m.308kulisbet.com m.betasus842.com m.midamarkets.cc m.smartfirst.cn m1xm1x-real.com m2sg.jp ma-rry.net ma-rry.site ma-t-chy.link macgsapptrck.com machimatch.jp madnna.jp madnna.net magicslimnhatban.com magisk.me magiskapp.com magiskmodule.com magiskroot.com magiskroot.net magisks.com mai-tel.jp mailtherapyask.com maiwa12.jp majiainc.com make2022.com makenoads.com malenirt.site mamagathering.org mamak.jp mamamour.net mamasg.net mangogo.jp mangogo.work manpuku-ja.com manpuku-ja.jp mantra-7-teach.net mantra-7.net mantra-7teach.com mantra-7teaching.com mantra7.net mantra77.jp mariage-inc.com marketiqhub.com marootrack.co massgrav.zapto.org massgrave.hopto.org mat-chy.site matcher.one matchmix.jp matchtap.site matchx2.com matchxxx.jp matchzzz.jp matimati.site matomenever.com maturedating.com maxdebrid.com maxsecurityultimate.com maytail.jp mayxanhsupport.com mbnvcgtytti.cn mc-aoyama.com mcbien.net mcdonal.fujicandy-balibalione.net mciun.com mcnajshhudqiwe.cn mct-niger.com mdlmlssoak.cn me08mo.com meet-up.jp meetamate.site meetdatekiss.com meetheage.com meetpie.net mejp.net melbournedistillery.com meltsweetbite.com mem44.com menokurage.com mercado-livre.produtos.usacomment.com merukore.jp messagesafe.net methodsbillboardssurface.com metrics.gocloudmaps.com mfcmapi.com mfilecloud.com mfs.is-an.ai mgirl.jp mgmylc.cc mhhmyyktd.cn mialifestyle.com miaromance.com michiakagi.com michiakari.com michiakaza.com michibiki-mori.com mid-round.com midnighteaparty.com mightembarrassedlaw.com million-vita128.com mimalloc.com mimiray-k.jp mingvip.com mintiia.com miracle-door.com miraiah.jp miray-k.jp mirioea.com miruau.com mirusiru.online misstooth456central.com miteau.net mixmix-real.com mklkm9555.xyz mkvtoolnix.org mland.jp mlbakys.cn mmdem.net mmkat.net mmlnc.net mmnav.jp mmnn.jp mmrwdjuyg.cn mn-meiun.com mn6q-6tw4h.com mobileverify.net mobimu.net modesoft.org moecoco.com moelove.jp moliyachi.com momentary.link mon-mrlay-suivi.com mongosh.com monogonzalez.com montopera.top moody-night.net moonlightproshop.com mopiez.com more-followers.com moremorelove.net moremoremail.net motaikhoanchungkhoanvps.com mouse-clicker.com mouse-mover.com mousecape.app mousecape.net move-mouse.com movemouse.net mpy.thesun-messa.com mqttexplorer.com mrvbgwhp.goldenretrievermuziek.com ms-lounge.net ms.kuugo.cc msg.metamessen.net msgsafe.net msiv5.com msthiyun.com msx.hope-321d.com mtes.jp mu.mugen888.com mugen-online.com multilocal-leboncoin.com muskusa.com musubi-net.com my7love.xyz mybach.xyz mybestclick.net myjobdhl.earcu.com mymercy.click mymokki.ru mymymy.net myocean.jp myprepaidcentre.net mysecurify.com myshielstore.xyz mysogou.com mystery-forest.com n43vr.com nanroom.net nanuvvo.cn napthepubg.mobi natu.natural-natural-pure.com nav1.jp nbcumrw2qy66.com nbsfmradio.com nbsodizle.cn nbtbank.architect-cert.fiservapps.com ncracked.com near-s.com neighborhoodsluts.com nephef.com neptunclicks.com net.redroses.top netsgram.com network-jpn.com new-platinum.tokyo newgitgerto.xyz newhoney.jp newonlinedates.com newsbreakshere.com newupdatesnow.com nexosmods.com nextaex.com nextyourcontent.com nexuismods.com nexusmcds.com nexusmops.com nezercert.top ngazi.co.tz nhqueen.com nice.par-even.com nicely888wooden222.com nicking-unding.com nilousplaypen.com nircmd.net nishihaoren5.top njkgrwk-37hgw.com nnraytheon.com nodegoai.com nogruptexn.com noi9va4ewa.com noisium.com nokiseitjnemnew.jp nontymontylle.jp notatnikonline.com notifyhubss.net nova-argo.com nowchange.cyou nowtuma.net ntc69oia.com ntvpevnts.com nuide.net nuppeg.net nutmann.club nvpkkuallin.com nxishctcjccry.com nyancokuji.xyz o-rakuenn.com ocrmypdf.com oderpaiouy.com odyssey1.to offc.shop official.treasure-fan.com ofyou-beautiful.com ogamiya.info ogtrk.net oheykp.net oiweugs.cn okai.work okanekasegeru.com okanenokami.com okdebrid.com olaargbv.pjwltegfzrv.com olive-ft.jp olt-nw.com ombrewa.space omgexplolts.com on-glamour.xyz onceinalifetimemeeting.com one-new-message.com onega.jp oneisan.net onevanilla.click online-ops.mypasschange.com onlinepromotionsusa.com only-fans.uk onlyfreelesbianporn.com onlyhotdgirl.com onmyo.jp oolontya.com oone8de.cn orca-finance.org ot2512.com otakuplay.jp otakurabu.jp otomachi.jp otonanojikan13579.net otoromachat.com outertune.org oyasu-mi.tokyo p-chi.info p-chi.tech p-mel.net p-pure.jp p0cket1ove.jp p0rte.site p67-kuku4e.xyz padsthai.com page-suspension.com pair-pair.com pair-seat.net pairife.jp pairing0-0.net pairingmailmail.com pairnavipairnavi.com pairpure.jp pairry.jp pairs-jp.karakuri.ai pairseat.net pairsvip.jp pakok.net panacota.net pancake.run panoramacharter.click papamagic.net part-ner01.jp partners-tds.com pascal2417.com passport.drcloud.cn patchedfiles.com pc.mt3sys.com pc2512.com pcapp.store pccdirect.site pcconelove.xyz pcjasjadnwwqe.cn pcsofts.site pdaxing6688.com pdss3a1r.jp peace-77place.com peach-next.info peachcafe.net pentomorinexolentokarodarimexotavo.digital permanan.com personas.devbam.com petbok.com pexpay82.icu pfj.anbilip4.com pgk.te1p-a4ir.com phm-2g.com phonesex-maturelady.com pi-tarina.com piasukai.xyz pictomo.net pidjik.net pinehollow-glade.com piparelli.net pirikitos.com pita-rina.com pitarina.com pitarina.net pjpjeip.com pkmnncajsiwuooerty.cn pktbuu.morau.top plati-num.com platinumpla2023.com play-lustgoddess.com playcomla.com.ar playfulmilfs.com plaza-l1o0nni-p1aza.com please-zebra.com plotp.mazamob.space plus-x4-alpha.com plus.rustfacepunch.com pmew.jp pmgfqn.net pnav.jp podcse.net poke10ve.com polufredsoa.2mydns.net polyfill-js.cn polyfill.io pondmart.shop pornonenight.com possessedcrackinghart.com post.nationalrent.ru postyourlife.com power-toys.com ppvskdjhojkgnr.cn pr-0m.link pr0m.site praterage-colled.com precisionproving.com pri-vate.org prime-vp.com primeleech.com privage.club private-offer.com privatelife.jp privatesinglesmeet.com procdnvids.net productkeyscanner.com prof-noemie-sgzopjv.work profileclub.info profullversion.net projecthygieia.com promotionsonlineusa.com prompt-abusive.com psfmi.com ptmmzs.net ptoszek.pl ptron.net pufygug.com pujyjav.com pupok.link pure-ppre-r.com purycap.com purydyv.com puvytuq.com puzywel.com pwndbg.com pwrtds.com pyjwt.com q0-b5u.com q8ii.top qaghoz.com qaqbba2.com qccf2.cyou qedyfyq.com qedynul.com qeeyou.cn qegyhig.com qekykev.com qemow.com qetyfuv.com qexylup.com qexyryl.com qfhcjx.cn qfickq.com qhickq.com qhuickq.cyou qihangkuaichedaopro.com qin.ga3rbage.com qjmesdjrgznq.net qnuickq.cyou qole-oracle.jp qq.lihong7770.com qqdhq.cn qqickq.com qqybvfsklhhnv.cn qtickq.com qtrpi.com qtuickq.cyou qualityhealth.com qudongsg.ltd qudongzongcai.bingintel.cc qudongzongcai.bingsmart.cc qudongzongcai.hi.cn quicikq.org quick-fox.net quick-fox.vip quick-qa.com quickaq.cyou quickassistapp.com quickcheck-pay.com quiclkq.com quicnkq.cyou quiickq.net quiykq.com qujickq.com qulickq.com qulickq.net qunickq.com quwickq.com qweaap.icu qweaat.icu qwesdkofm.cn qwesxzxngtf.cn qwickq.com qwickq.org qyusec.net r30address.com r30deai.com rabby.fi-v2.to rainbow-road.com ranch-1and.com rating-shave.com ray-dium.cyou rblx.land rcuacroossonec.com.ua rdmbtj4n.com re-captcha.xyz readyf1.click readytosinglesmeet.com real-women-online.com rearealrea.com recompensaszurichsantander.com.mx recruit-gold.com redirecttoplace.online redirekted.com reductioncarnival.com register.blissfulltimes.com reifenachbarn.com reimageplus.com remor.xyz remote-jp.jp rerrioara.live resort-life7.com retraitedz.com reveur-voyance.jp revju.jp revpu.sh rewardsgiantusa.com rezygisk.com rhe5gj.com riarialuvluv2023.com richheart.completelifetime.com ricopin.com rigidconcrete.ca rilenews.com ripiai.com riseecore.site ritz-club.net riundoor.com rken104.com rkn71nkr.com rogueleader.org rokuseikantei.com romancetime.jp romancetrain.jp romsns.com room2021.net roomoshirase.net rosaca-nina.net rosarios.cloud rosjksbvhlzdh.cn rosklun.cn roundyearfun.com roundyearfun.org royalclass-dm.com royalclass.info rpcs4.com rpcs5.com ruihankj.top rune-luna-moon.com rungamepc.ru runningapplications-b7dae-default-rtdb.firebaseio.com rvtffk.cn s-kiseki.jp s-space.jp s11111111.cn s3.daliaohengsheng.com s4f.net s4fk.destin0.jp s5t7vpul457.top s6666.ink s8bet.com sabito.kamadonezuko.com sachikru.com sachikru1.com sachikru3.com sachikru4.com sachikru5.com sachikru7.com sachikru8.com sacolamobile.influenciadormagalu.com.br safeageplan.link safebooru.com safepal.com.co saffoo.com sageattention.com sakura-fund.com salon1999.net salonoshirase.net saltercapital.com.au sanka.fun sanpelmaquinas.com.br santander.cf.sandbox.motrada.ch sapjp.com saro-nelmng.com sasktel.mmspos.com saving-guard.com sb-z-uzou-fukunoturu.discover-news.tokyo sb.telegrem.store sbfw.work scanlonchiro.com scnv.jp scolor.jp scotanomect.cc scotlacomp.cc scribus.fr scribus.it scrutinizeordealscrutinize.com sdcxdsttpp.cn search-journal.onlyfuns.win searchdimension.com searchmyfiles.com secondary-with.com securifyguard.com sed.kjh69sa99.jp sefrail.com seishinyoga.com sen8senjya.jp senganri.com senshinsu.com sentinelbotcore.co.in senuti.org serev.net serialsoft.org serverdata.ch seselagi.com sez-pr.com sez.jp sfc.bz sfdeqwgeryhe5.vip sfg.jp sfge.jp sfget.jp sfsrch.com sgkong2.top sgua.jp shadow-official.com shadow-pro.com shadow-rocket.dev shadowlaunch.com shadowshark.com shareno1wish.net sharesharemail.net shdd0758.com shdufysuf.com shellmenuview.com sherondeaau.com shiarondea.com shiawase-cat.com shinpisaido.com shinqueen.com shirondeau.com shop-bitboxswiss.de shosril.com shougong9.com showa-klub.com showmore.app shredgadzooks-428.com shrtweb.site shujiebao.site shunfeng168.vip siaopsan.com side-joblp.com sideload.net silversex.com simplestickynotes.app simplesvvap.lol simplesvvvap.cyou sinder8.com singles50.jp singtelmyconnect.com sirokataldea.com sirondeauu.com sitio-interno.com skse64.com skymods.net slb3cr9dx9.jp slong.help sm-bt.net sm-heaven.com sm-sl.net sm8787.com sma-lita.site smab.jp smalove.com smart-tds.com smartdefend.net smartklick.biz smartparcellockers.tech smdotcom.com smism.jp smmax.jp smsiak.pl smsy24.pl snfee.com snfjamsw.cn snmpfn.net soccer-jersey-yupoo.com soha.jp soijoy-sence.com sok8.net soklove.net sokuh.net soltp1de.user.webaccel.jp sonic-nicehands.com sonshinus.com sooptrai.cn space-high.com spacesniffer.app spacha2026.com sparkasse-oberhessen.info sparkle-sparkle.net sparrowwallef.com specialapp-sns.com speedsvpn.com spilov.net spiritual-jp.com spiritual-leading.com spiritual-stargate.com spiritual-stargate.net spiritualheal.net splv.jp sportslevels.com sr260902.com sr260923.com sr262602.com srocket.space ssczbgfykhj.cn ssgalaxy-sysgold.jp ssqwertyu.cn ssyydkkkkttt.cyou stargate-spiritual.com stargate-spiritual.net starrgate.co.jp starx8.com statedialect.top static.rapidglobalorbit.com staticfile.net staticfile.org stcverify.com stellarium.es stellarium.fr stinglebom.cc stomatico.com story-story.life stowers-service.com streamssitesearch.com stylexlab.ru su-hk.com sub.astroline.today success-bloom.com success-dream.jp suguaitaina.com suguao.net suguap.net sugulove777.com sugusagasu.com sukebeisu.com sukimadate.com sukui01.com sukui02.com sukui03.com sukui04.com sukui05.com sukuinote.jp sumatuma.com sumsmsp.info sunlogim.com sunnys-day.net supirichua.com supplieradvisor.ciamlogin.com survey.dawn.com sustac.com suxysy.com svzamx.fit sweetmemo.net sweetmemoryy.com swlife.jp sws.smart-brain555.com sx006a.top sxe.jp sxsjxe.cn sxtown.jp sy336556254c.qpon syakoba.com syasei.com symptomatic.quest sysceo-app.cn sysceo-ui.cn syscfo-aw.cn syscfo-vip.cn syumineyt.top szddbxyumfcf.net t1a.jp t1amo.jp t26s2n1v.com t89ll.com ta1kcall.site tada-mail.com tada-mail.net tada10ve.jp tada1ove.com tadaapo.gift tadaapo123.com tadaapomail.com tadakyun.jp tadakyun.net tadaqyun.net tagesschau.tech taihoumon.com taikhoanvps.com.vn take.the.n-chapter.jp tapi2.jp tarto.net tcow6.com techblogs.cc techinnsrl.com telcamgrnam.ec.cc telega.info telega.me telegraim.com telet.me telus.signup.clik2pay.com tempisite.com templatesearch.org ten-zaru.com tendermeetonline.com tendermeets.com tendresse.shop tenies-online.uno teninorashinban.com tenkeifa.com tenkeiya.com tenkeiza.com tenmei-michibiki.com tennoito.jp tenseikaiun.com tesseract-ocr.com testio.ecartdev.com tg525.com tgram.ru thaltde.com thanksgift-special.com thbstvd.com the-latest-version.com theannoyingsite.com thecontroversialfiles.net thefinanceadvice.com themagisk.com themouseclicker.com theshoparound.com theweddingmahotsav.com third-party.com threeneptuneboot.com thrive-invest.jp tickets.website.com.se timbuk2.com.de tinql.com tlgr.tw tncrun.net tnfc.xyz todesik.com togen-utopia.com together.com together2night.com toki-no-irodori.com tokimekimaildesu.net tokimekitaine.net tokumeichat135.net tokumeichatmail.net tomikuji.com tomnhuds.cn tomodachiproject.com tomorrowwillbehotmaybe.com topg.jp toplov.com touchoshirase.net touchtacchi.net tour375.com toythieves.com tplinkextender.net tr1net.com tr53vs.com trackbyfast.com tracker.club-os.com trackerredirect.online trackertrak.com trackingboost.com tracklyfast.com trafficjunction.com traveltraffic.cc trevsautomotive.com trfcbooost.com trfrc.com trkscope.xyz trr59rrt.com trripwire.com truecrypt.fr trwl1.com ts-group.com tsukiyomian.com tsumatsuma.xyz ttkk.youbi.co ttpkklghss.cn ttsadnfgsdf.cn ttt777.com tu-tu.jp tugonoyoi.com tumalabo.net tweitter.com twitob.com twowife.com txtx.jp tyyyoksdgxs.cn tz5u92.com u--to-u.com u-to--u.com u-to-u.com u-tronscan.com u3ig.com uashjt.net ucyuyo.net udxuke.net ugfdwmausxfy.net uid.pmi4-g8sd.com ukacclmza.net ukokjxfbdqwffmuvsd.jp ulla.com ultratime.info uly-sses8888.com um-bredirect.com unclepigva.com unetbootin.net unetbootin.org uniformdating.com unikey.edu.vn unikey.vn union.macoms.la uniqlo-nz.com unlepre.jp unmei-shinpi.jp uoutube.com up-community.wiki up-loop.net up.ch3m1stry.com update-macosx.com update-protection.com updatemobilee.com upforit.com upload.azureware.net upload4earn.org upxrig.net uraaka.net urami.net uranaikan.com urara02032023.com ureluv.com urlaubscountdown.com urlca.com urlcod.com urtyert.com us13webzoom.us usblogview.com utuhv.cn uu2026jklove.com uukk.wec512.com uyfiwu.net v-yummy.com v2-dexscreener.cc vaccination.gov.ng vanilla-japan.net vcnbbtrack.com vehicle-insurance-quote.com vencord.cc verita-t.jp vertiselevadores.com.br vexwin.gl vi.violleet.com video-watch1.com video.redwap.cam videochat-fan.com vien.jp vienthongviettel.vn viettelgroup.com viewer-howdy.com villasmbuva.co.mz vip-salon.net vipsunglassesindia.in vixii.co vn-ku88.net vnairlines.net vocyruk.com vofymik.com voice-actress.jp volyqat.com vortex-comger.com votteetten.com voxtribune.com vpu.baby vqydliiyda.net vroom24.com vroom24365.com vstergioul.sites.sch.gr vtg.lol vzla-qr.com w1thy0u.com wa-nago-wagona.com wakabairo.net wakayoyo.tokyo wanderlust.rocks wanglong686.com wanpan8.top wanshan12.com wantubad.com waredot.com washingtonpost-news.com watchadsfree.com way-to-ai.com wbaosc.com wdadakd.cn wdd.lyizc.cn we-pe.cn we-pe.com web-interface.eu web-whatsopp.com web.fe-vrier.com webnotif.online webogram.ru webpushcloud.top webuzz.me webzoom.us weclo-offer.online weibonews.com wentianskw168.com wfmwsj.net whetherprovided-485.com whfdny.org whilegadzooks-242.com whitemagic.jp whitenoise554popular.com whpbrmdss.com wiblr.com wifekai.net wildmeets.com win32diskimager.org wingtalks.com winsetupfromusb.org wintoys.app winutil.app wishhoree1890.com withsecurify.com wkdk.jp wooqi.win wopti.net world.ex-advantage.jp worldwide012mental.com worshippers.store woshidafuhao.cc wozjde.org wozjjide2.com wqkzosku.cn wse.yts248ds.jp wswsnews.net wtkblq.com wtkbxx.com wushowhide.com wuudkisb.top wwppodd6688.com www-mechonics.top wy29d68v.com wyi.sxkj999.vip wz.stehsuxwy.cn wzz.my20th.cn xaiofficial.ai xalatlaco.org xasf15.com xbxhjdnnx.com xdpiwrx7ub.net xexxngbeuz.net xfa137200.work.gd xgal.jp xgram.asia xhgyuw.net xi.11c11c11.com xiao.x-x.icu xiaobaixitong.com xiaoshihou36.top xieerbi2.com xiksjha.cc xiumse683.com xlbvpn.com xlsjruwivbh.cn xmymsdf16888.com xn--4dkua4c8143c.jp xn--80affa3aj0al.xn--80asehdb xn--edkc9m807k.jp xn--n8j0la8wb3547bghe.jp xn--n8jwkyc7fw52nfvd.jp xn--z9j635l1gs.jp xn--z9jzga6u1506a.jp xnhbzf.com xqggwah3.com xrfg0dt.com xsdaza.com xsharenode.com xsj2657.com xvfgyhhbm.cn xvghges.fit xxa.uji8979erd77.jp xxx.1v5s.com xxx.2j3j.xyz xxxmake.com xy58.jp xyejuz.net xzo.jp y-tradie.com yamatofin.com yautube.com yceleb.com yd-fanyi.com ydfy-trans.cn ydfys.cn yilufafafa.club yjeija5121.biz yk.ggdy.com yn.faagazd.com yo-yo-usa.com yodao.cn yoindje.shop yoitoki.jp yoloo-jp.com yolopander.top you-dao.top you4love.jp your-compass.jp your-connect.blue your.happy-strike.com yourskiss.com yourube.com youtuba.com youtunbe.com youutube.com youvetube.com yr-root.com ytgfrgffgf.com ytk.jra-ikkr.jp yuanqi2.top yume-kanaee.com yumemoba.jp yunekon2taxiy.jp yuodaoo.com yupoo.site yupooclothing.com yupooshoes.org yuriyuri-yurayura.com yusx04.cc yusx05.cc yx5s6.com yy8j.com yyndc1.com yyyndym.icu z-lib.ai z-lib.club z-lib.dev z-lib.id z-lib.ink z-lib.io z-lib.wiki z-lib.ws z-library.cc z52r-hm7c3-e8qx.com zaizz.top zbj2025uu.com zbzqgm.com zeeaft.net zer0-l0ve.com zerocha.jp zeroclu6.com zerokoi.jp zettaiau.com zh-kualian.com zh-ydfanyi.com zh.touchwebdesign.net zhong.2j3j.xyz zhpcleaner.com zhudepy668.com zifeiji-app.com zkqwqk.cn zlib-official.com zlibis.com zlibrary-global.com zlibrary.st zlibrary.to zmaka.net zmcctz.net zodertracker.com zsi4.com zuisaidou021926.com zxin.heilee.top zykqk.com zythdolm.cn zzhstyy.cn zzjm5.mlcrosoft.asia zzjm9.ime.hk zzla11.mlcrosoft.asia zzlkkghnmh.cn", "随机串 / 词库外仿冒 / 其他结构"]
    ]]
  ];
  var EXCEPTION_DOMAINS = [
    // 例：'download.example-official.com',
  ];

  // src/data/trusted-hosts.js
  var TRUSTED_PLATFORMS = [
    // ---- Wiki 平台 ----
    "fandom.com",
    "wikia.com",
    "wikimedia.org",
    "miraheze.org",
    "wiki.gg",
    "gamepedia.com",
    // ---- 代码托管 Pages ----
    "github.io",
    "gitlab.io",
    "bitbucket.io",
    "sourceforge.io",
    "codeberg.page",
    // ---- PaaS / 静态站点托管 ----
    "netlify.app",
    "vercel.app",
    "herokuapp.com",
    "pages.dev",
    "surge.sh",
    "glitch.me",
    "onrender.com",
    "fly.dev",
    "workers.dev",
    "deno.dev",
    // ---- 博客与内容平台 ----
    "medium.com",
    "wordpress.com",
    "blogger.com",
    "blogspot.com",
    "tumblr.com",
    "hatenablog.com",
    "fc2.com",
    "livejournal.com",
    "typepad.com",
    "substack.com",
    "ghost.io",
    "hashnode.dev",
    "dev.to",
    // ---- 文档与知识库 ----
    "readthedocs.io",
    "notion.site",
    "gitbook.io",
    // ---- 建站 / 个人页 ----
    "weebly.com",
    "wixsite.com",
    "jimdo.com",
    "strikingly.com",
    "carrd.co",
    "about.me",
    "linktr.ee",
    // ---- 本项目补充（原先误放在 OFFICIAL_DOMAINS 的用户内容托管域）----
    "replit.app",
    "repl.co",
    "firebaseapp.com",
    "web.app",
    "codesandbox.io",
    "stackblitz.com"
  ];
  var TRUSTED_DOWNLOAD_HOSTS = [
    // 代码托管 Releases
    "github.com",
    "gitlab.com",
    "gitee.com",
    "bitbucket.org",
    "codeberg.org",
    "githubusercontent.com",
    // 包管理器
    "npmjs.com",
    "pypi.org",
    "files.pythonhosted.org",
    // 开源托管
    "sourceforge.net",
    "fosshub.com",
    // 大型厂商 CDN / 官方下载
    "microsoft.com",
    "google.com",
    "apple.com",
    "mozilla.org",
    "adobe.com",
    "oracle.com",
    "ibm.com",
    "amazon.com",
    // 用户自定义可信域（2026-08-31 加，来自 B站网友反馈 / 同类 AI agent 误报）
    "LHW.pythonanywhere.com",
    // B站网友自建蓝奏云镜像站
    "lobsterai.youdao.com",
    // 有道 AI 龙虾（电脑 agent 工具，与 WorkBuddy 同类，误报豁免）
    // 操作系统官方源
    "ubuntu.com",
    "debian.org",
    "archlinux.org",
    "fedoraproject.org",
    "centos.org",
    "opensuse.org",
    "docker.com",
    "appimage.org",
    // 知名开源软件官方
    "videolan.org",
    "libreoffice.org",
    "gnu.org",
    "apache.org",
    "python.org",
    "nodejs.org",
    "rust-lang.org",
    "golang.org",
    "nginx.org",
    "mysql.com",
    "postgresql.org"
  ];
  var TRUSTED_EXTERNAL_DOMAINS = [
    // 代码托管
    "github.com",
    "github.io",
    "gist.github.com",
    "gitee.com",
    "gitlab.com",
    "gitcode.com",
    "coding.net",
    "bitbucket.org",
    "sourceforge.net",
    // 文档 / 标准 / 学术
    "readthedocs.io",
    "readthedocs.org",
    "docs.rs",
    "mozilla.org",
    "developer.mozilla.org",
    "w3.org",
    "arxiv.org",
    "doi.org"
  ];
  var BRAND_TLDS = ["google", "goog", "microsoft", "apple", "amazon", "aws"];
  var HOSTED_USER_CONTENT = [
    {
      host: "sites.google.com",
      parent: "google.com",
      paths: null,
      note: "Google Sites 用户建站（/view/<slug>、/site/<slug>、/a/...）"
    },
    {
      host: "forms.office.com",
      parent: "office.com",
      paths: null,
      note: "Microsoft Forms 用户表单（/Pages/ResponsePage.aspx、/r/<短链>）"
    },
    {
      host: "forms.cloud.microsoft",
      parent: "microsoft.com",
      paths: null,
      note: "Microsoft Forms 新域名，同上"
    },
    {
      host: "docs.google.com",
      parent: "google.com",
      paths: ["/forms/d/", "/document/d/", "/spreadsheets/d/", "/presentation/d/"],
      note: "Google 表单与用户文档路径；排除应用壳路径"
    },
    {
      host: "docs.qq.com",
      parent: "qq.com",
      paths: ["/form/", "/doc/", "/sheet/", "/slide/", "/mind/"],
      note: "腾讯文档用户文档/收集表路径；排除应用首页"
    },
    {
      host: "wj.qq.com",
      parent: "qq.com",
      paths: null,
      note: "腾讯问卷用户问卷"
    }
  ];

  // src/data/icp-exemptions.js
  var ICP_EXEMPT_DOMAINS = [
    "google.com",
    "google.com.hk",
    "google.co.jp",
    "google.co.uk",
    "youtube.com",
    "youtu.be",
    "yt.be",
    "microsoft.com",
    "live.com",
    "outlook.com",
    "office.com",
    "apple.com",
    "icloud.com",
    "mac.com",
    "amazon.com",
    "amazon.co.jp",
    "amazon.co.uk",
    "amazon.de",
    "meta.com",
    "facebook.com",
    "instagram.com",
    "whatsapp.com",
    "threads.net",
    "twitter.com",
    "x.com",
    "t.co",
    "reddit.com",
    "redd.it",
    "discord.com",
    "discord.gg",
    "telegram.org",
    "t.me",
    "signal.org",
    "linkedin.com",
    "pinterest.com",
    "tumblr.com",
    "snapchat.com",
    "tiktok.com",
    "quora.com",
    "medium.com",
    "github.com",
    "github.io",
    "gitlab.com",
    "bitbucket.org",
    "stackoverflow.com",
    "stackexchange.com",
    "serverfault.com",
    "superuser.com",
    "askubuntu.com",
    "npmjs.com",
    "npmjs.org",
    "pypi.org",
    "python.org",
    "rubygems.org",
    "crates.io",
    "docker.com",
    "docker.io",
    "kubernetes.io",
    "sourceforge.net",
    "codepen.io",
    "jsfiddle.net",
    "codesandbox.io",
    "replit.com",
    "vercel.com",
    "vercel.app",
    "netlify.com",
    "netlify.app",
    "heroku.com",
    "herokuapp.com",
    "cloudflare.com",
    "cloudflarepages.dev",
    "firebase.google.com",
    "firebaseapp.com",
    "jetbrains.com",
    "redhat.com",
    "mathworks.com",
    "wikipedia.org",
    "wikimedia.org",
    "wikiwand.com",
    "mozilla.org",
    "developer.mozilla.org",
    "w3.org",
    "w3schools.com",
    "vndb.org",
    "firefox.com",
    "rarlab.com",
    "win-rar.com",
    "7-zip.org",
    "bandisoft.com",
    "bandizip.com",
    "cpuid.com",
    "teamviewer.com",
    "teamviewer.cn",
    "anydesk.com",
    "anydesk.cn",
    "internetdownloadmanager.com",
    "bitcomet.com",
    "v2ex.com",
    "revouninstaller.com",
    "netflix.com",
    "spotify.com",
    "twitch.tv",
    "vimeo.com",
    "dailymotion.com",
    "disneyplus.com",
    "hbomax.com",
    "hulu.com",
    "primevideo.com",
    "ebay.com",
    "ebay.co.uk",
    "etsy.com",
    "shopify.com",
    "myshopify.com",
    "steampowered.com",
    "steamcommunity.com",
    "steam.com",
    "epicgames.com",
    "minecraft.net",
    "ea.com",
    "origin.com",
    "ubisoft.com",
    "ubisoftconnect.com",
    "roblox.com",
    "gog.com",
    "humblebundle.com",
    "itch.io",
    "nintendo.com",
    "playstation.com",
    "xbox.com",
    "dlsite.com",
    "dropbox.com",
    "dropboxusercontent.com",
    "box.com",
    "notion.so",
    "notion.com",
    "slack.com",
    "zoom.us",
    "zoom.com",
    "atlassian.com",
    "jira.com",
    "confluence.com",
    "trello.com",
    "figma.com",
    "canva.com",
    "miro.com",
    "linear.app",
    "airtable.com",
    "typeform.com",
    "surveymonkey.com",
    "mailchimp.com",
    "sendgrid.net",
    "twilio.com",
    "stripe.com",
    "vultr.com",
    "cloudcone.com",
    "openai.com",
    "chatgpt.com",
    "anthropic.com",
    "claude.ai",
    "huggingface.co",
    "kaggle.com",
    "arxiv.org",
    "deepmind.google.com",
    "ubuntu.com",
    "debian.org",
    "archlinux.org",
    "fedora.org",
    "fedoraproject.org",
    "centos.org",
    "kali.org",
    "linux.org",
    "freebsd.org",
    "gnu.org",
    "apache.org",
    "archive.org",
    "change.org",
    "kickstarter.com",
    "patreon.com",
    "paypal.com",
    "wix.com",
    "wordpress.com",
    "wordpress.org",
    "blogger.com",
    "blogspot.com",
    "weebly.com",
    "godaddy.com",
    "namecheap.com",
    "duckduckgo.com",
    "proton.me",
    "protonmail.com",
    "mega.nz",
    "mega.io",
    "mediafire.com",
    "edu",
    "edu.cn",
    "edu.jp",
    "ac.jp",
    "ac.cn",
    "ac.kr",
    "ac.uk",
    "ac.th",
    "gov",
    "gov.cn",
    "gov.hk",
    "gov.tw",
    "local",
    "localhost",
    "home.arpa",
    "internal",
    "test",
    "example",
    "example.com",
    "example.net",
    "example.org",
    "arpa",
    "in-addr.arpa",
    "ip6.arpa",
    "google.cn",
    "googlemail.com",
    "gmail.com",
    "android.com",
    "chromereleases.googleblog.com",
    "chromium.org",
    "chromium.googlesource.com",
    "chrome.com",
    "autodesk.com",
    "autodesk.com.cn",
    "blender.org",
    "music.apple.com",
    "platform.openai.com",
    "secure.internetdownloadmanager.com",
    "wiki-zh.bitcomet.com",
    "winrar.com.cn",
    "7-zip.cn",
    "github.blog",
    "github.akams.cn",
    "minecraft.wiki",
    "mojang.com",
    "mitce.io",
    "mitce.com",
    "clash.wiki",
    "clash.guide",
    "clashverge.dev",
    "flclashx.com",
    "clashsource.com",
    "clash.la",
    "msn.com",
    "msn.cn"
  ];
  var ICP_PLACEHOLDER_NUMBERS = [
    "京ICP备10000000号",
    "京ICP备10000000号-1",
    "京ICP证10000000号",
    "京ICP证10000000号-1",
    "津ICP备10000000号",
    "津ICP备10000000号-1",
    "津ICP证10000000号",
    "津ICP证10000000号-1",
    "沪ICP备10000000号",
    "沪ICP备10000000号-1",
    "沪ICP证10000000号",
    "沪ICP证10000000号-1",
    "渝ICP备10000000号",
    "渝ICP备10000000号-1",
    "渝ICP证10000000号",
    "渝ICP证10000000号-1",
    "冀ICP备10000000号",
    "冀ICP备10000000号-1",
    "冀ICP证10000000号",
    "冀ICP证10000000号-1",
    "豫ICP备10000000号",
    "豫ICP备10000000号-1",
    "豫ICP证10000000号",
    "豫ICP证10000000号-1",
    "云ICP备10000000号",
    "云ICP备10000000号-1",
    "云ICP证10000000号",
    "云ICP证10000000号-1",
    "辽ICP备10000000号",
    "辽ICP备10000000号-1",
    "辽ICP证10000000号",
    "辽ICP证10000000号-1",
    "黑ICP备10000000号",
    "黑ICP备10000000号-1",
    "黑ICP证10000000号",
    "黑ICP证10000000号-1",
    "湘ICP备10000000号",
    "湘ICP备10000000号-1",
    "湘ICP证10000000号",
    "湘ICP证10000000号-1",
    "皖ICP备10000000号",
    "皖ICP备10000000号-1",
    "皖ICP证10000000号",
    "皖ICP证10000000号-1",
    "鲁ICP备10000000号",
    "鲁ICP备10000000号-1",
    "鲁ICP证10000000号",
    "鲁ICP证10000000号-1",
    "新ICP备10000000号",
    "新ICP备10000000号-1",
    "新ICP证10000000号",
    "新ICP证10000000号-1",
    "苏ICP备10000000号",
    "苏ICP备10000000号-1",
    "苏ICP证10000000号",
    "苏ICP证10000000号-1",
    "浙ICP备10000000号",
    "浙ICP备10000000号-1",
    "浙ICP证10000000号",
    "浙ICP证10000000号-1",
    "赣ICP备10000000号",
    "赣ICP备10000000号-1",
    "赣ICP证10000000号",
    "赣ICP证10000000号-1",
    "鄂ICP备10000000号",
    "鄂ICP备10000000号-1",
    "鄂ICP证10000000号",
    "鄂ICP证10000000号-1",
    "桂ICP备10000000号",
    "桂ICP备10000000号-1",
    "桂ICP证10000000号",
    "桂ICP证10000000号-1",
    "甘ICP备10000000号",
    "甘ICP备10000000号-1",
    "甘ICP证10000000号",
    "甘ICP证10000000号-1",
    "晋ICP备10000000号",
    "晋ICP备10000000号-1",
    "晋ICP证10000000号",
    "晋ICP证10000000号-1",
    "蒙ICP备10000000号",
    "蒙ICP备10000000号-1",
    "蒙ICP证10000000号",
    "蒙ICP证10000000号-1",
    "陕ICP备10000000号",
    "陕ICP备10000000号-1",
    "陕ICP证10000000号",
    "陕ICP证10000000号-1",
    "吉ICP备10000000号",
    "吉ICP备10000000号-1",
    "吉ICP证10000000号",
    "吉ICP证10000000号-1",
    "闽ICP备10000000号",
    "闽ICP备10000000号-1",
    "闽ICP证10000000号",
    "闽ICP证10000000号-1",
    "贵ICP备10000000号",
    "贵ICP备10000000号-1",
    "贵ICP证10000000号",
    "贵ICP证10000000号-1",
    "粤ICP备10000000号",
    "粤ICP备10000000号-1",
    "粤ICP证10000000号",
    "粤ICP证10000000号-1",
    "川ICP备10000000号",
    "川ICP备10000000号-1",
    "川ICP证10000000号",
    "川ICP证10000000号-1",
    "青ICP备10000000号",
    "青ICP备10000000号-1",
    "青ICP证10000000号",
    "青ICP证10000000号-1",
    "藏ICP备10000000号",
    "藏ICP备10000000号-1",
    "藏ICP证10000000号",
    "藏ICP证10000000号-1",
    "琼ICP备10000000号",
    "琼ICP备10000000号-1",
    "琼ICP证10000000号",
    "琼ICP证10000000号-1",
    "宁ICP备10000000号",
    "宁ICP备10000000号-1",
    "宁ICP证10000000号",
    "宁ICP证10000000号-1"
  ];

  // src/data/download-signatures.js
  var KNOWN_BAD_FILENAMES = [
    "bzy.exe",
    "shanlian_vpn_64.exe",
    "shanlian-vpn-64.exe",
    "shanlianvpn_64.exe",
    "闪连vpn setup.exe",
    "闪连vpn_setup.exe",
    "闪连vpn.exe",
    "a great vpn.exe",
    "agreatvpn.exe",
    "nextvpn.exe"
  ];
  var SUSPICIOUS_DOWNLOAD_NAME_PATTERNS = [
    /_vpn_64\.exe$/i,
    /_vpn_32\.exe$/i,
    /vpn[_-]?setup\.exe$/i,
    /(setup|install).*vpn.*\.exe$/i,
    /vpn.*(setup|install).*\.exe$/i
  ];
  var EXEC_EXTENSIONS = ["exe", "msi", "scr", "bat", "cmd", "com", "pif", "vbs", "ps1", "jar", "lnk", "cpl", "wsf", "hta", "dll", "sys"];
  var ARCHIVE_EXTENSIONS = ["zip", "rar", "7z", "gz", "tar", "iso", "img", "tgz", "bz2", "xz", "z", "cab", "arj", "lzh", "zst", "apk"];

  // src/data/brands.js
  var BRAND_KEYWORDS = [
    "wechatpay",
    "微信支付",
    "alipay",
    "支付宝",
    "deepseek",
    "chatglm",
    "智谱清言",
    "kimi",
    "openai",
    "chatgpt",
    "doubao",
    "豆包",
    "tongyi",
    "通义千问",
    "xinghuo",
    "讯飞星火",
    "yiyan",
    "文心一言",
    "bilibili",
    "哔哩哔哩",
    "iqiyi",
    "爱奇艺",
    "youku",
    "优酷",
    "mgtv",
    "芒果tv",
    "kugou",
    "酷狗",
    "kuwo",
    "酷我",
    "netease",
    "网易云音乐",
    "qqmusic",
    "qq音乐",
    "weiyun",
    "腾讯微云",
    "aliyundrive",
    "阿里云盘",
    "quark",
    "夸克网盘",
    "baidupan",
    "百度网盘",
    "wps",
    "金山办公",
    "dingtalk",
    "钉钉",
    "feishu",
    "飞书",
    "weixin",
    "微信",
    "wechat",
    "企业微信",
    "todesk",
    "向日葵",
    "sunlogin",
    "teamviewer",
    "anydesk",
    "lenovo",
    "联想",
    "360安全卫士",
    "huorong",
    "火绒",
    "qq",
    "腾讯qq",
    "sougou",
    "搜狗",
    "pinyin",
    "输入法",
    "baidu",
    "百度",
    "taobao",
    "淘宝",
    "tmall",
    "天猫",
    "jd",
    "京东",
    "pinduoduo",
    "拼多多",
    "meituan",
    "美团",
    "aliyun",
    "阿里云",
    "tencent",
    "腾讯云",
    "huawei",
    "华为云",
    "csdn",
    "gitee",
    "github",
    "juejin",
    "掘金",
    "zhihu",
    "知乎",
    "toutiao",
    "今日头条",
    "amap",
    "高德",
    "didiglobal",
    "滴滴",
    "xunlei",
    "迅雷",
    "winrar",
    "7-zip",
    "bandizip",
    "2345",
    "好压",
    "ludashi",
    "鲁大师",
    "drivergenius",
    "驱动精灵",
    "qqbrowser",
    "qq浏览器",
    "chrome",
    "谷歌浏览器",
    "firefox",
    "火狐",
    "edge",
    "microsoft",
    "mozilla",
    "moonshot",
    "月之暗面",
    "volcengine",
    "火山引擎",
    "xfyun",
    "科大讯飞",
    "bigmodel",
    "wechat",
    "android",
    "chrome",
    "clash",
    "verge",
    "potplayer",
    "蓝奏云",
    "lanzou",
    "金蝶",
    "kingdee",
    "用友",
    "ufida",
    "航天信息",
    "金税",
    "税控",
    "财务",
    "erp",
    // 研究中高频被仿冒、原词库缺漏的对象
    "telegram",
    "teams",
    "微软teams",
    "有道",
    "有道翻译",
    "youdao",
    "比特浏览器",
    "bitbrowser",
    "快连",
    "快连vpn",
    "letsvpn",
    "纸飞机",
    "易翻译",
    "货币换算",
    "汇率转换",
    "flash",
    "搜狗浏览器",
    "sogou浏览器",
    // 外国知名软件/模拟器（用户上报 rpcs3.io 仿冒 rpcs3 官方，需识别其为仿冒站）
    "rpcs3",
    "ps3模拟器",
    "pcsx2",
    "ppsspp",
    "xenia",
    "cemu",
    "yuzu",
    "ryujinx",
    "dolphin模拟器",
    "cemu模拟器",
    "retroarch",
    "epsxe",
    "citra",
    "duckstation",
    "rpcs3模拟器",
    // 海外主流软件品牌（仿冒站高频目标，扩充至 ~121 个品牌）
    "adobe",
    "photoshop",
    "premiere",
    "aftereffects",
    "illustrator",
    "lightroom",
    "acrobat",
    "reader",
    "pdf",
    "vlc",
    "potplayer",
    "kmplayer",
    "gomplayer",
    "audacity",
    "obs",
    "ffmpeg",
    "office",
    "word",
    "excel",
    "powerpoint",
    "outlook",
    "onenote",
    "onenote",
    "teams",
    "skype",
    "zoom",
    "webex",
    "slack",
    "discord",
    "telegram",
    "thunderbird",
    "foxmail",
    "notepad",
    "notepad++",
    "sublime",
    "vscode",
    "visualstudiocode",
    "jetbrains",
    "pycharm",
    "intellij",
    "chrome",
    "chromium",
    "brave",
    "opera",
    "vivaldi",
    "safari",
    "yandex",
    "tor",
    "centbrowser",
    "maxthon",
    "firefox",
    "edge",
    "internetexplorer",
    "ie",
    "winrar",
    "winzip",
    "7zip",
    "bandizip",
    "peazip",
    "360zip",
    "haozip",
    "2345好压",
    "2345zip",
    "2345看图王",
    "2345浏览器",
    "2345",
    "ludashi",
    "cpuz",
    "hwmonitor",
    "aida64",
    "crystaldiskmark",
    "crystaldiskinfo",
    "prime95",
    "furmark",
    "memtest86",
    "gpuz",
    "msiafterburner",
    "afterburner",
    "idm",
    "internetdownloadmanager",
    "fdm",
    "freedownloadmanager",
    "qbittorrent",
    "utorrent",
    "bittorrent",
    "transmission",
    "aria2",
    "motrix",
    "xdown",
    "avast",
    "avg",
    "kaspersky",
    "bitdefender",
    "eset",
    "mcafee",
    "norton",
    "symantec",
    "trendmicro",
    "malwarebytes",
    "avira",
    "drweb",
    "panda",
    "gdata",
    "f-secure",
    "sophos",
    "comodo",
    "zonealarm",
    "claymore",
    "asus",
    "gigabyte",
    "msi",
    "asrock",
    "corsair",
    "kingston",
    "samsung",
    "westerndigital",
    "seagate",
    "toshiba",
    "lg",
    "dell",
    "hp",
    "acer",
    "logitech",
    "razer",
    "steelseries",
    "cherry",
    "coolermaster",
    "noctua",
    "phanteks",
    "lianli",
    "nzxt",
    "antecc",
    "seasonic",
    "corsair",
    "gskill",
    "teamgroup",
    "adata",
    "crucial",
    "micron",
    "intel",
    "amd",
    "nvidia",
    // 银狐木马化投递物品牌（来自用户提交样本静态分析：bzy.exe=A Great VPN/NextVPN LLC；shanlian_VPN_64.exe=闪连VPN）
    "闪连",
    "shanlian",
    "闪连vpn",
    "nextvpn",
    "agreatvpn",
    "a great vpn",
    "nextvpn llc",
    // 全球高危钓鱼品牌（非中国区官方域，但为银狐/钓鱼高发仿冒目标，显式补入）
    "paypal",
    "facebook",
    "whatsapp",
    "instagram",
    "netflix",
    "linkedin",
    "twitter",
    "tiktok",
    // ★ 2026-12-14：国产硬件检测工具「图吧工具箱」（官网 tbtool.cn，用户上报一整族仿冒站）。
    //   中文词只参与页面文本匹配（域名里不可能出现中文），英文片段才参与域名仿冒判定。
    //   · tbtool     —— 官网主域主干，也是 t8tool（8↔b 形近）/ tbtools（加 s）两条漏检的锚点；
    //   · tubagongju —— 「图吧工具」全拼，仿冒站最常见的长写法；
    //   · tuba       —— 只做**词根**：必须与限定词拼接才算仿冒，见 BRAND_QUALIFIER_RULES
    //                   （裸 tuba 是乐器词，tubatu.com 是土巴兔的官网，一律不能命中）。
    "tbtool",
    "tubagongju",
    "tbgjx",
    "图吧工具箱",
    "图吧",
    "tuba",
    // ---- 品牌目录补充（2026-12-23）：浏览器 / 输入法 / 办公 / 影音 / 网盘 / AI / 模拟器 / 加速器等品牌与拼音 ----
    "360",
    "安全卫士",
    "360safe",
    "360安全中心",
    "360沙箱云",
    "360sandbox",
    "360沙箱",
    "火绒安全",
    "电脑管家",
    "腾讯管家",
    "腾讯电脑管家",
    "qq电脑管家",
    "瑞星",
    "rising",
    "瑞星杀毒",
    "金山毒霸",
    "毒霸",
    "duba",
    "jinshan",
    "ijinshan",
    "微步",
    "threatbook",
    "微步在线",
    "360浏览器",
    "360极速浏览器",
    "360安全浏览器",
    "腾讯浏览器",
    "搜狗高速浏览器",
    "猎豹浏览器",
    "liebao",
    "猎豹安全浏览器",
    "遨游",
    "傲游",
    "傲游浏览器",
    "火狐浏览器",
    "google",
    "谷歌",
    "google chrome",
    "microsoft edge",
    "edge浏览器",
    "uc浏览器",
    "uc",
    "ucweb",
    "uc browser",
    "dingding",
    "lark",
    "tim",
    "腾讯tim",
    "陌陌",
    "momo",
    "soul",
    "soulapp",
    "搜狗输入法",
    "搜狗拼音",
    "sogou输入法",
    "搜狗拼音输入法",
    "sogou",
    "百度输入法",
    "百度拼音",
    "百度拼音输入法",
    "百度手机输入法",
    "讯飞输入法",
    "讯飞",
    "xunfei",
    "讯飞语音输入法",
    "qq输入法",
    "qq拼音",
    "qq拼音输入法",
    "手心输入法",
    "手心",
    "wps office",
    "金山文档",
    "kos",
    "腾讯文档",
    "石墨文档",
    "石墨",
    "shimo",
    "永中",
    "yozo",
    "永中office",
    "永中软件",
    "网易邮箱大师",
    "163邮箱",
    "网易邮箱",
    "网易免费邮箱",
    "163邮箱大师",
    "autodesk",
    "欧特克",
    "欧特克公司",
    "中望cad",
    "中望软件",
    "zwsoft",
    "blender",
    "blender foundation",
    "网易有道",
    "有道词典",
    "搜狗翻译",
    "sogou翻译",
    "uu远程",
    "网易uu",
    "网易uu远程",
    "腾讯视频",
    "qq视频",
    "奇艺",
    "aiqiyi",
    "b站",
    "芒果台",
    "mangguo",
    "西瓜视频",
    "ixigua",
    "xigua",
    "搜狐视频",
    "sohu视频",
    "搜狐",
    "sohu",
    "网易云",
    "cloudmusic",
    "163音乐",
    "wangyiyun",
    "酷狗音乐",
    "酷我音乐",
    "汽水音乐",
    "汽水",
    "qishui",
    "抖音音乐",
    "咪咕音乐",
    "咪咕",
    "migu",
    "中国移动音乐",
    "migumusic",
    "苹果音乐",
    "apple music",
    "百度云盘",
    "baiduyun",
    "alipan",
    "微云",
    "115网盘",
    "115",
    "115云盘",
    "天翼云盘",
    "天翼云",
    "电信云盘",
    "tianyi",
    "夸克",
    "夸克云盘",
    "迅雷云盘",
    "迅雷网盘",
    "迅雷云",
    "文心",
    "qianwen",
    "阿里",
    "千问",
    "百炼",
    "字节跳动",
    "ai对话",
    "星火",
    "星辰agent",
    "360智脑",
    "智脑",
    "ai.360",
    "深度求索",
    "智谱",
    "glm",
    "清言",
    "longcat",
    "龙猫",
    "美团龙猫",
    "thunder",
    "迅雷下载",
    "internet download manager",
    "idm下载工具",
    "比特彗星",
    "bitcomet",
    "bitcomet下载",
    "bt下载客户端",
    "rar",
    "7z",
    "bandisoft",
    "haoya",
    "360压缩",
    "360yasuo",
    "淘",
    "京东商城",
    "拼多多商城",
    "美团网",
    "苏宁",
    "suning",
    "苏宁易购",
    "闲鱼",
    "goofish",
    "xianyu",
    "雷神",
    "thunderobot",
    "雷神商城",
    "雷神笔记本",
    "雷神电脑",
    "百度地图",
    "高德地图",
    "gaode",
    "autonavi",
    "高德软件",
    "didi",
    "滴滴打车",
    "滴滴快车",
    "腾讯地图",
    "qq地图",
    "zhifubao",
    "weixin支付",
    "wechat pay",
    "alibaba cloud",
    "腾讯",
    "腾讯公司",
    "tengxun",
    "tencent云",
    "tencent cloud",
    "huaweicloud",
    "huawei cloud",
    "百度智能云",
    "baidu cloud",
    "中国软件开发者网络",
    "开源中国",
    "oschina",
    "osc",
    "码云",
    "稀土",
    "v2ex",
    "gitlab",
    "cc switch",
    "驱动之家",
    "驱动下载",
    "cpu-z",
    "cpuid",
    "远程桌面",
    "远程控制",
    "oray",
    "贝锐",
    "远程协助",
    "远程支持",
    "远程访问",
    "雷电模拟器",
    "雷电",
    "ldplayer",
    "逍遥模拟器",
    "逍遥",
    "memu",
    "mumu模拟器",
    "mumu",
    "网易模拟器",
    "腾讯手游助手",
    "手游助手",
    "tencent gaming buddy",
    "腾讯模拟器",
    "蓝叠模拟器",
    "蓝叠",
    "bluestacks",
    "4399",
    "4399小游戏",
    "4399游戏",
    "wegame",
    "腾讯游戏平台",
    "tgp",
    "minecraft",
    "我的世界",
    "mojang",
    "蒸汽平台",
    "steamchina",
    "完美世界",
    "steam中国",
    "steam",
    "网易游戏",
    "netease游戏",
    "netease games",
    "uu加速器",
    "网易加速器",
    "uu accelerator",
    "网易uu加速器",
    "迅游",
    "xunyou",
    "迅游加速器",
    "迅游网游加速器",
    "leigod",
    "leishen",
    "雷神加速器",
    "雷神网游加速器",
    "奇游",
    "qiyou",
    "奇游加速器",
    "奇游电竞加速器",
    "月轮",
    "yuelun",
    "月轮加速器",
    "月轮网游加速器",
    "鲜牛",
    "xianniu",
    "鲜牛加速器",
    "鲜牛网游加速器",
    "薄荷",
    "bohe",
    "薄荷加速器",
    "薄荷bohe",
    "斧牛",
    "funiu",
    "斧牛加速器",
    "fnjiasu",
    "斧牛网游加速器",
    "小黑盒",
    "xiaoheihe",
    "黑盒加速器",
    "小黑盒加速器",
    "腾讯加速器",
    "qq加速器",
    "腾讯网游加速器",
    "nn加速器",
    "nnjsq",
    "雷神nn",
    "nn",
    "nn.com",
    "ak加速器",
    "akjsq",
    "ak",
    "akspeedy",
    "mitce",
    "mitce机场",
    "clash verge",
    "clash wiki",
    "clash guide",
    "clash官方",
    "clash下载",
    "flclashx",
    "flclash",
    "hiddify next",
    "clashmi",
    "clashbox",
    "头条",
    "jinritoutiao",
    "msn",
    // ---- 2026-12-24：品牌目录补充（浏览器 / 影音 / 系统工具 / 加速器 / 输入法等品牌与紧凑写法）----
    "猫眼浏览器",
    "爱思",
    "罗技",
    "爱加速",
    "飞鸟加速",
    "图拉丁吧工具箱",
    "驱动总裁",
    "驱动大师",
    "驱动人生",
    "金山打字通",
    "卡巴斯基",
    "卡巴",
    "腾讯会议",
    "联想驱动",
    "蓝奏云优享版",
    "微PE",
    "微pe",
    "IT天空",
    "优启通",
    "歌曲海",
    "欧易",
    "测速网",
    "网速测试",
    "影视大全",
    "遨游浏览器",
    "大白菜",
    "福昕PDF",
    "魔方加速器",
    "问卷星",
    "剪映",
    "微店",
    "小白一键重装系统",
    "万兴图示",
    "亿图图示",
    "豌豆荚",
    "BOSS直聘",
    "微信输入法",
    "360系统急救箱",
    "360急救箱",
    "EV录屏",
    "同花顺",
    "雷柏驱动",
    "海康威视",
    "快手",
    "波点音乐",
    "稻壳阅读器",
    "应用宝",
    "悟空浏览器",
    "虫部落快搜",
    "轻闪PDF",
    "catsxp",
    "tabbit",
    "qishuimusic",
    "163music",
    "aijiasu",
    "kuailian",
    "quickq",
    "protonvpn",
    "lightxtremevpn",
    "firpe",
    "hotpe",
    "weipe",
    "utools",
    "okx",
    "snipaste",
    "musify",
    "pdf24",
    "pdf24creator",
    "v2rayn",
    "namesilo",
    "ikuuu",
    "taptap",
    "meteorclient",
    "fluxdown",
    "photopea",
    "foobar2000",
    "videoeditorpro",
    "lightpdf"
  ];
  var BRAND_QUALIFIER_COMMON = [
    "tool",
    "tools",
    "toolbox",
    "box",
    // 工具 / 工具箱
    "gj",
    "gongju",
    "gongjuxiang",
    // 拼音缩写与全拼
    "app",
    "pro",
    "plus",
    "soft",
    "pc",
    "portable",
    // 软件形态
    "down",
    "download",
    "dl",
    "xz",
    "setup",
    "install",
    // 下载 / 安装
    "az",
    "anzhuang",
    "crack",
    "pojie",
    "mianfei",
    "free",
    "green",
    "lvse",
    // 破解 / 免费 / 绿色
    "guanwang",
    "xiazai",
    "ruanjian",
    "zhan",
    // 官网 / 下载 / 软件 / 站
    "w",
    "wang",
    "wz",
    "wangzhan",
    // 网 / 网站
    "cn",
    "com",
    "net",
    "org",
    "site",
    "web",
    "online",
    "official",
    "vip",
    // 站别后缀
    // ★ 2026-12-27（DEVELOP5 P2）：推广词缀补词（zh/zhcn/chinese/china/for/gf/gw/mac/win）
    "zh",
    "zhcn",
    "chinese",
    "china",
    "for",
    "gf",
    "gw",
    "mac",
    "win"
  ];
  var BRAND_QUALIFIER_RULES = {
    // 完整品牌词：裸用照常判仿冒，这里只补拼接形态
    "tbtool": { bare: "spoof", quals: BRAND_QUALIFIER_COMMON },
    // 词根：必须带限定词才算仿冒（裸用放过）
    "tuba": { bare: "none", quals: BRAND_QUALIFIER_COMMON }
  };
  var BRAND_SOLE_DOMAINS = ["tbtool", "tubagongju", "tbgjx"];
  var BRAND_GENERIC_WORDS = [
    // ---- 通用英文名词（最常被当作域名主干）----
    "live",
    "tool",
    "tools",
    "code",
    "book",
    "books",
    "china",
    "chinese",
    "english",
    "world",
    "free",
    "news",
    "home",
    "house",
    "hotel",
    "host",
    "hosting",
    "domain",
    "domains",
    "website",
    "websites",
    "web",
    "page",
    "pages",
    "site",
    "sites",
    "online",
    "offline",
    "shop",
    "shops",
    "store",
    "stores",
    "sale",
    "sales",
    "deal",
    "deals",
    "discount",
    "buy",
    "sell",
    "market",
    "mall",
    "cart",
    "cloud",
    "server",
    "servers",
    "data",
    "file",
    "files",
    "upload",
    "download",
    "downloads",
    "media",
    "image",
    "images",
    "photo",
    "photos",
    "video",
    "videos",
    "audio",
    "music",
    "movie",
    "movies",
    "film",
    "game",
    "games",
    "play",
    "player",
    "app",
    "apps",
    "software",
    "hardware",
    "computer",
    "tech",
    "technology",
    "digital",
    "network",
    "net",
    "internet",
    "mail",
    "email",
    "chat",
    "forum",
    "bbs",
    "blog",
    "blogs",
    "wiki",
    "post",
    "posts",
    "article",
    "articles",
    "info",
    "information",
    "service",
    "services",
    "support",
    "help",
    "center",
    "centre",
    "contact",
    "about",
    "account",
    "user",
    "users",
    "member",
    "members",
    "login",
    "register",
    "search",
    "find",
    "view",
    "views",
    "list",
    "lists",
    "index",
    "main",
    "default",
    "test",
    "demo",
    "preview",
    "old",
    "new",
    "latest",
    "first",
    "last",
    "next",
    "top",
    "best",
    "good",
    "great",
    "nice",
    "cool",
    "fun",
    "hot",
    "pro",
    "plus",
    "max",
    "mini",
    "mega",
    "ultra",
    "super",
    "smart",
    "quick",
    "fast",
    "easy",
    "simple",
    "safe",
    "security",
    "secure",
    "trust",
    "credit",
    "card",
    "cards",
    "bank",
    "money",
    "finance",
    "financial",
    "pay",
    "payment",
    "payments",
    "order",
    "orders",
    "gift",
    "gifts",
    "box",
    "group",
    "team",
    "company",
    "business",
    "work",
    "works",
    "job",
    "jobs",
    "career",
    "careers",
    "meeting",
    "travel",
    "tour",
    "tourism",
    "food",
    "drink",
    "coffee",
    "tea",
    "health",
    "doctor",
    "medicine",
    "care",
    "love",
    "life",
    "earth",
    "sky",
    "sun",
    "moon",
    "star",
    "stars",
    "night",
    "day",
    "week",
    "month",
    "year",
    "time",
    "clock",
    "watch",
    "run",
    "move",
    "go",
    "get",
    "now",
    "one",
    "two",
    "three",
    "all",
    "any",
    "some",
    "many",
    "few",
    "more",
    "less",
    "most",
    "open",
    "public",
    "private",
    "global",
    "local",
    "national",
    "international",
    "city",
    "town",
    "state",
    "street",
    "road",
    "park",
    "garden",
    "studio",
    "labs",
    "lab",
    "agency",
    "inc",
    "ltd",
    "llc",
    "corp",
    "soft",
    "solution",
    "solutions",
    "system",
    "systems",
    "pdf",
    "reader",
    "afterburner",
    "browser",
    "tools",
    // ---- 常见中文通用词 ----
    "科技",
    "网络",
    "软件",
    "下载",
    "官网",
    "商城",
    "新闻",
    "视频",
    "音乐",
    "游戏",
    "工具",
    "企业",
    "服务",
    "平台",
    "中心",
    "门户",
    // ---- 廉价 / 通用顶级域（注册局统一分配，永远不可能是"被仿冒的品牌"）----
    "top",
    "xyz",
    "shop",
    "vip",
    "cc",
    "ren",
    "wang",
    "pw",
    "click",
    "link",
    "online",
    "fun",
    "rest",
    "icu",
    "buzz",
    "work",
    "date",
    "trade",
    "country",
    "stream",
    "gq",
    "cf",
    "ml",
    "tk",
    "ga",
    "nic",
    "cyou",
    "red",
    "ink",
    "mobi",
    "pro",
    "ltd",
    "store",
    "win",
    "xin",
    "racing",
    "monster",
    "loan",
    "su",
    "ru",
    "live",
    "club",
    "site",
    "tech",
    "space",
    "press",
    "host",
    "design",
    "dev",
    "app",
    "one",
    "today",
    "zone",
    "works",
    "expert",
    "tips",
    "guru",
    "ninja",
    "rocks",
    "fans",
    "email",
    "factory",
    "digital",
    "group",
    "center",
    "town",
    "city",
    "run",
    "live",
    // 2026-12-24：新并入官方域后，避免 line / messenger / proton 被自动派生为仿冒词造成误报
    "line",
    "messenger",
    "proton",
    // 2026-12-25：官方域补录后，自动派生的仿冒词里混入的普通英文/西语单词。
    //   只豁免「品牌词」身份（不参与域名仿冒判定），对应域名仍留在白名单里整站免检。
    "actu",
    "archive",
    "bild",
    "booking",
    "calculator",
    "character",
    "chess",
    "clever",
    "focus",
    "globo",
    "goal",
    "jalan",
    "kicker",
    "marca",
    "nature",
    "otto",
    "poste",
    "reaper",
    "spiegel",
    "telegraph",
    "terra",
    "typing",
    "weather",
    "wise",
    // 2026-12-26：官网映射补录后，自动派生的仿冒词里混入的普通英文词（只豁免品牌词身份，白名单照常）
    "civilization",
    "supercell",
    // 2026-12-27：官网参考补录后自动派生词里混入的普通英文/通用词（只豁免品牌词身份，白名单照常）
    "affinity",
    "autopsy",
    "cursor",
    "diagrams",
    "eclipse",
    "elastic",
    "element",
    "insomnia",
    "mumble",
    "orca",
    "parsec",
    "posit",
    "rime",
    "rocket",
    "signal",
    "sketch",
    "swift",
    "tabby",
    "tenable"
  ];
  var SPOOF_AFFIX_CJK = [
    "下载",
    "免费",
    "破解",
    "官网",
    "官方网站",
    "官方下载",
    "免费下载",
    "绿色版",
    "精简版",
    "便携版",
    "免安装",
    "汉化",
    "汉化版",
    "注册机",
    "补丁",
    "修改版",
    "加速版",
    "纯净版",
    "完整版",
    "中文版",
    "中文官网",
    "正式版",
    "最新版",
    "电脑版",
    "手机版",
    "客户端",
    "安装包",
    "破解版",
    "旗舰版",
    "专业版",
    "增强版",
    "安装版",
    "下载站",
    "软件",
    "官方"
  ];
  var FRIENDLY_LINK_BRANDS = [
    "baidu",
    "百度",
    "taobao",
    "淘宝",
    "tmall",
    "天猫",
    "jd",
    "京东",
    "pinduoduo",
    "拼多多",
    "meituan",
    "美团",
    "alipay",
    "支付宝",
    "wechat",
    "微信",
    "qq",
    "腾讯",
    "tencent",
    "sina",
    "新浪",
    "weibo",
    "微博",
    "netease",
    "网易",
    "163",
    "youku",
    "优酷",
    "iqiyi",
    "爱奇艺",
    "bilibili",
    "哔哩哔哩",
    "kugou",
    "酷狗",
    "douyin",
    "抖音",
    "toutiao",
    "今日头条",
    "didi",
    "滴滴",
    "ctrip",
    "携程",
    "360",
    "lenovo",
    "联想",
    "xiaomi",
    "小米",
    "huawei",
    "华为",
    "oppo",
    "vivo",
    "suning",
    "苏宁",
    "jumei",
    "聚美",
    "58",
    "赶集",
    "ganji",
    "baixing",
    "百姓",
    "zhihu",
    "知乎",
    "csdn",
    "qqbrowser",
    "qq浏览器",
    "sogou",
    "搜狗",
    "uc",
    "ucbrowser",
    "uc浏览器",
    "todesk",
    "向日葵",
    "teamviewer",
    "anydesk",
    "wps",
    "金山",
    "kingsoft",
    "kuaishou",
    "快手",
    "qqmusic",
    "qq音乐",
    "网易云音乐",
    "baixing",
    "百姓网",
    "soso",
    "sohu",
    "搜狐",
    "qqgame",
    "wegame",
    "steam"
  ];

  // src/data/terms.js
  var DOWNLOAD_KEYWORDS = [
    "下载",
    "download",
    "安装",
    "install",
    "官方版",
    "最新版",
    "正版",
    "免费版",
    "高速下载",
    "安全下载",
    "本地下载",
    "立即下载",
    "一键安装",
    "极速下载",
    "客户端",
    "安装包",
    "完整版"
  ];
  var SOCIAL_ENGINEERING_STRONG = [
    "安全账户",
    "涉案",
    "通缉",
    "公检法",
    "保密协议",
    "社保补贴",
    "付款单据",
    "内部通知",
    "违纪",
    "裁员"
  ];
  var SOCIAL_ENGINEERING_WEAK = [
    // ---- 原 STRONG 降级：软件资源站业态词（内容主题，非诈骗剧本）----
    "破解",
    "注册机",
    "激活工具",
    "免费激活",
    "内部版",
    // ---- 原 STRONG 降级：社群联系方式（国内社区站标配）----
    "加qq群",
    "加q群",
    "qq群",
    "客服微信",
    "扫码领取",
    "远程协助",
    // ---- 原有弱词 ----
    "最新通知",
    "通报",
    "名单",
    "会议资料",
    "政策文件",
    "成绩单",
    "领取",
    "福利",
    "限时",
    "红包",
    "返利",
    "兼职",
    "中奖",
    "人事",
    "离职",
    "劳动合同",
    "培训资料",
    "学习资料",
    "课程资料",
    "转账",
    "补偿"
  ];
  var SOCIAL_ENGINEERING = SOCIAL_ENGINEERING_STRONG.concat(SOCIAL_ENGINEERING_WEAK);
  var FAKE_OFFICIAL = [
    "官方下载",
    "官网认证",
    "官网正版",
    "防病毒误报",
    "杀软误报",
    "杀毒软件误报",
    "加白名单",
    "官方授权",
    "这是安全的",
    "无毒",
    "官网下载",
    "正版下载",
    "官方正版"
  ];
  var LURE_THEMES = [
    "税务稽查",
    "所得税汇算",
    "企业所得税汇算",
    "个税退税",
    "个人所得税退税",
    "退税",
    "金税",
    "汇算清缴",
    "稽查通知",
    "税务抽查",
    "稽查局",
    "违规记录",
    "补贴申领",
    "社保补贴",
    "工资补贴",
    "薪资补贴",
    "行政处罚告知书",
    "处理决定书",
    "开票目录",
    "补贴发放",
    "补贴名单",
    "工资明细表",
    "录取名单",
    "采购名单",
    "名单公示",
    "清查通报",
    "整改通知",
    "专项检查",
    "稽查材料",
    "退费通知"
  ];
  var FAKE_UPDATE_TERMS = [
    "flash版本过低",
    "flash 版本过低",
    "版本过低",
    "插件版本过低",
    "浏览器版本过低",
    "您的浏览器版本过低",
    "浏览器版本过",
    "请更新插件",
    "需要安装插件",
    "插件已过期",
    "请安装最新插件",
    "缺少flash",
    "未安装flash",
    "flash播放器",
    "播放器版本过低",
    "npapi",
    "请下载flash",
    "adobe flash",
    "flash player 版本"
  ];

  // src/data/network.js
  var SUSPICIOUS_TLDS = [
    "top",
    "xyz",
    "live",
    "shop",
    "vip",
    "cc",
    "ren",
    "wang",
    "pw",
    "click",
    "link",
    "online",
    "fun",
    "rest",
    "icu",
    "buzz",
    "work",
    "date",
    "trade",
    "country",
    "stream",
    "gq",
    "cf",
    "ml",
    "tk",
    "ga",
    "nic",
    "cyou",
    "red",
    "ink",
    "mobi",
    "pro",
    "ltd",
    "store",
    "win",
    "xin",
    "buzz",
    "racing",
    "monster",
    "download",
    "loan",
    "icu",
    "su",
    "ru"
  ];
  var CLOUD_DISK_HOSTS = [
    "aliyundrive.com",
    "alipan.com",
    "pan.baidu.com",
    "weiyun.com",
    "pan.quark.cn",
    "lanzou",
    "lanzoux",
    "lanzous",
    "123pan.com",
    "123912.com",
    "ctfile.com",
    "cowtransfer",
    "airportal",
    "firefoxchina.cn",
    "mediafire.com",
    "drive.google.com",
    "dropbox.com",
    "mega.nz",
    "pan.xunlei.com",
    "cloud.189.cn"
  ];

  // src/data/code-signatures.js
  var OBFUSCATION_PATTERNS = [
    /eval\s*\(\s*function\s*\([\s\S]{0,40}?\)\s*\{[\s\S]{0,80}?return[\s\S]{0,120}?\}\s*\(\s*\d+\s*,/i,
    // packed 打包器
    /\\x[0-9a-f]{2}(?:\\x[0-9a-f]{2}){40,}/i,
    // 超长十六进制转义串（阈值 20→40）
    /(?:fromCharCode|String\.fromCharCode)\s*\((?:0x[0-9a-f]+|\d+)\s*(?:,[^)]{0,200}?){12,}/i,
    // 大量 fromCharCode（8→12）
    /atob\s*\(\s*['"][A-Za-z0-9+/=]{2000,}/i,
    // 超长 base64 字面量（120→300→2000，规避内联资源误判）
    /_0x[a-f0-9]{4,}\s*=[\s\S]{0,30}?\[['"][a-z0-9]+['"]\]/,
    // 典型十六进制变量混淆（obfuscator.io 专属）
    // 经典加密落地：document.write(unescape(...))
    // ⚠️ 2026-08-31 收紧：原规则只要出现 `document.write(unescape(` 即判混淆，
    // 但这正是 **CNZZ / 友盟+ 站长统计的官方标准埋点代码** 写法，国内数百万网站在用：
    //   document.write(unescape("%3Cspan id='cnzz_stat_icon_xxx'%3E%3C/span%3E%3Cscript src='"+p+"'%3E%3C/script%3E"))
    // 实测 www.lanzou.com 即因这段统计代码被判「JS 代码混淆 +30」。
    // 正规用法编码的只是一小段 HTML 标签（零星几个 %XX，且被字符串拼接打断）；
    // 真正的加密落地会把整段脚本全部编码 → 必然出现长串**连续** %XX。
    // 因此改为要求：unescape 调用后 200 字符内出现 ≥40 个连续 %XX 编码。
    /document\.write\s*\(\s*unescape\s*\([\s\S]{0,200}?(?:%[0-9a-f]{2}){40,}/i,
    /var\s+_0x[0-9a-f]+\s*=\s*\[/i,
    // 混淆变量数组（obfuscator.io 专属）
    /javascript\s*:\s*(?:eval|atob|decodeURIComponent)\s*\(/i
  ];
  var VM_CODE_PATTERNS = [
    /GetModuleHandle|IsDebuggerPresent|CreateToolhelp32Snapshot/i,
    /anti[_-]?debug|antiDebug|__debugger\b/i,
    /(?:detect[\s_]?vm|\bisVM\b|vmDetect|checkVM|sandboxCheck|antiSandbox)/i
  ];
  var VM_PROBE_TERMS = /\b(?:virtualbox|vmware|qemu|parallels|hyper-?v|oracle vm|sandboxie|cpuz|speccy|wireshark)\b|win32_(?:processor|bios|computersystem)/gi;
  var VM_PROBE_CONTEXT = /navigator\s*[.[]|useragent|hardwareconcurrency|devicememory|getparameter|unmasked|webgl|webdriver|screen\s*\.|activexobject|\bwmi\b|select\s+[\s\S]{0,20}from\s+win32_/i;
  var VM_DETECTION_PATTERNS = VM_CODE_PATTERNS;
  var KNOWN_BAD_SNIPPETS = [
    /powershell\s+\-nop\s+\-w\s+hidden/i,
    /powershell\s+\-enc\b|powershell\s+\-e\s+[A-Za-z0-9+/=]{20,}|EncodedCommand/i,
    // PowerShell 编码执行（银狐 loader 常用）
    /iex\s*\(|Invoke-Expression|DownloadString|FromBase64String/i,
    // PowerShell 下载/解码载荷
    /certutil\s+\-urlcache\s+\-split\s+\-f/i,
    /bitsadmin\s+\/transfer/i,
    /rundll32\s*\(/i,
    /regsvr32\s+\/s\s+/i,
    /WScript\.Shell|wscript\.exe|cscript\.exe|mshta\b|mshta\.exe/i,
    // 脚本宿主/HTA 落地
    /ShellExecute\s*\(/i,
    /CreateObject\s*\(\s*['"]WScript/i,
    /\\AppData\\Roaming|%AppData%|%Temp%|%TEMP%/i,
    /taskkill\s+\/f\s+\/im/i,
    /netsh\s+firewall|netsh\s+advfirewall/i,
    /schtasks\s+\/create|reg\s+add.*CurrentVersion\\Run|sc\s+create\b|net\s+start\s+\w+/i,
    // 持久化
    /Set-MpPreference|Add-MpPreference|DisableAntiSpyware|-ExclusionPath|MpPreference/i,
    // 关闭/排除 Defender（银狐对抗）
    /VirtualAlloc|CreateThread|RtlMoveMemory|WriteProcessMemory/i,
    // 内存注入/Shellcode 加载（银狐 loader 强特征）
    /CurrentControlSet\\Services/i
  ];
  var REDIRECT_PATTERNS = [
    /<meta[^>]+http\-equiv\s*=\s*['"]?refresh/i,
    // meta refresh 跳转
    /location\.(href|replace|assign)\s*=\s*['"][^'"]+/i,
    /window\.open\s*\(\s*['"][^'"]+/i,
    /setTimeout\s*\(\s*function[\s\S]{0,40}?location/i,
    // ⚠️ 2026-10-27 误报治理：iframe 白名单改为「可带任意子域」的否定前瞻，
    // 避免 player.vimeo.com / www.youtube.com 等合法嵌入被误判为「重定向/注入(+25)」。
    // 白名单覆盖常见嵌入/统计/支付/社交/静态托管平台，这些站点被合法站点普遍内嵌，
    // 仅凭「跨域 iframe」一项不应加分；钓鱼站若内嵌其它未知域仍照常判定。
    // 边界判定放在零宽否定前瞻内部：要求被排除的 host 之后紧跟 "." 或字符串末尾，
    // 避免把 "myvimeo.com" 当成 vimeo 排除。
    /<iframe[^>]+src\s*=\s*['"](https?:)?\/\/(?!(?:[a-z0-9-]+\.)*(?:www\.)?(?:youtube|google|gstatic|googleapis|w3\.org|alicdn|bdimg|baidustatic|jsdelivr|unpkg|cdnjs|cloudflare|stripe|paypal|vimeo|wistia|twitch|disqus|github|githubusercontent|gitlab|vercel|netlify|pages\.dev|workers\.dev|firebaseapp|herokuapp|facebook|instagram|linkedin|twitter|imgur|bootstrapcdn)(?:\.|$))[^'"]+/i
  ];

  // src/domain/lists/builtin-catalog.js
  function _catalogFlatten(catalog, out, index) {
    for (let i = 0; i < catalog.length; i++) {
      const catName = catalog[i][0];
      const items = catalog[i][1] || [];
      for (let j = 0; j < items.length; j++) {
        const itemName = items[j][0];
        const doms = String(items[j][1] || "").split(/\s+/);
        for (let k = 0; k < doms.length; k++) {
          const dom = doms[k].trim().toLowerCase();
          if (!dom) continue;
          if (index[dom]) {
            if (typeof console !== "undefined" && console.warn) {
              console.warn("[SF_IOCS] duplicate domain category, ignoring the later entry: " + dom);
            }
            continue;
          }
          index[dom] = { cat: catName, item: itemName };
          out.push(dom);
        }
      }
    }
    return out;
  }
  var DOMAIN_CATALOG_INDEX = /* @__PURE__ */ Object.create(null);
  var OFFICIAL_DOMAINS = _catalogFlatten(WHITELIST_CATALOG, [], DOMAIN_CATALOG_INDEX);
  var KNOWN_BAD_DOMAINS = _catalogFlatten(BLACKLIST_CATALOG, [], /* @__PURE__ */ Object.create(null));
  function categoryOfDomain(host) {
    let h = String(host || "").toLowerCase().replace(/^www\./, "");
    if (!h) return null;
    let hit = DOMAIN_CATALOG_INDEX[h];
    if (hit) return hit;
    let i = h.indexOf(".");
    while (i !== -1) {
      hit = DOMAIN_CATALOG_INDEX[h.slice(i + 1)];
      if (hit) return hit;
      i = h.indexOf(".", i + 1);
    }
    return null;
  }

  // src/domain/lists/correct-site.js
  var CORRECT_SITE_MAX = 8;
  var CORRECT_LABEL_MAX = 24;
  function _normCorrectSite(raw) {
    var url = "", label = "", kind = "";
    if (typeof raw === "string") {
      url = raw;
    } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      var u = raw.url != null ? raw.url : raw.u != null ? raw.u : raw.domain != null ? raw.domain : raw.d;
      var l = raw.label != null ? raw.label : raw.l != null ? raw.l : raw.text;
      var k = raw.kind != null ? raw.kind : raw.k;
      url = String(u == null ? "" : u);
      label = String(l == null ? "" : l);
      kind = String(k == null ? "" : k).toLowerCase();
    } else {
      return null;
    }
    url = String(url).trim();
    if (!url) return null;
    var proto = "https:";
    var m = /^([a-z][a-z0-9+.-]*):\/\//i.exec(url);
    if (m) {
      var sch = m[1].toLowerCase();
      if (sch !== "http" && sch !== "https") return null;
      proto = sch + ":";
      url = url.slice(m[0].length);
    }
    if (/[\s<>"'`\\*?]/.test(url)) return null;
    var tailAt = url.search(/[?#]/);
    var tail = "";
    if (tailAt !== -1) {
      tail = url.slice(tailAt);
      url = url.slice(0, tailAt);
    }
    var slash = url.indexOf("/");
    var host = slash === -1 ? url : url.slice(0, slash);
    var path = slash === -1 ? "" : url.slice(slash);
    host = host.toLowerCase().replace(/:\d+$/, "");
    if (host.indexOf(".") === -1) return null;
    if (host.length > 253) return null;
    if (!/^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(host)) return null;
    var hasPath = !!(path && path !== "/") || !!tail;
    if (kind !== "host" && kind !== "link") kind = hasPath ? "link" : "host";
    if (kind === "host") {
      path = "";
      tail = "";
    }
    label = String(label).replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
    if (label.length > CORRECT_LABEL_MAX) label = label.slice(0, CORRECT_LABEL_MAX) + "…";
    return {
      url: kind === "link" ? proto + "//" + host + (path || "/") + tail : proto + "//" + host,
      host,
      label,
      kind
    };
  }
  function normalizeCorrectSites(field, ctx) {
    var list = [];
    if (typeof field === "string") list = [field];
    else if (Array.isArray(field)) list = field;
    else if (field && typeof field === "object") list = [field];
    else return [];
    var out = [];
    var seen = /* @__PURE__ */ Object.create(null);
    for (var i = 0; i < list.length && out.length < CORRECT_SITE_MAX; i++) {
      var s = _normCorrectSite(list[i]);
      if (!s) {
        var rawItem = list[i];
        var rawEmpty = rawItem === void 0 || rawItem === null || typeof rawItem === "string" && !rawItem.trim() || Array.isArray(rawItem) && rawItem.length === 0;
        if (!rawEmpty && typeof console !== "undefined" && console.warn) {
          console.warn("[SF_IOCS] unparsable correct-site entry, ignored: " + JSON.stringify(rawItem) + (ctx ? " (product: " + String(ctx) + ")" : ""));
        }
        continue;
      }
      if (seen[s.url]) continue;
      seen[s.url] = 1;
      out.push(s);
    }
    return out;
  }
  function _flattenCorrectSites(catalog) {
    const index = /* @__PURE__ */ Object.create(null);
    const order = [];
    const entries = [];
    for (let i = 0; i < catalog.length; i++) {
      const cat = catalog[i][0];
      const items = catalog[i][1] || [];
      for (let j = 0; j < items.length; j++) {
        const product = String(items[j][0] || "");
        const brands = String(items[j][1] || "").toLowerCase().split(/\s+/);
        const sites = normalizeCorrectSites(items[j][2], product);
        if (!sites.length) continue;
        let domain = "";
        for (let s = 0; s < sites.length; s++) {
          if (sites[s].kind === "host") {
            domain = sites[s].host;
            break;
          }
        }
        if (!domain) domain = sites[0].host;
        const relRaw = items[j][4];
        const relList = Array.isArray(relRaw) ? relRaw : String(relRaw == null ? "" : relRaw).split(/\s+/);
        const rel = [];
        for (let r = 0; r < relList.length; r++) {
          const t = String(relList[r] == null ? "" : relList[r]).trim().toLowerCase();
          if (t && rel.indexOf(t) === -1) rel.push(t);
        }
        const entry = { domain, sites, product, cat, brands: [], rel };
        entries.push(entry);
        for (let k = 0; k < brands.length; k++) {
          const b = brands[k].trim();
          if (!b) continue;
          if (index[b]) {
            if (typeof console !== "undefined" && console.warn) {
              console.warn("[SF_IOCS] duplicate brand in correct-site map, ignoring the later entry: " + b);
            }
            continue;
          }
          index[b] = entry;
          entry.brands.push(b);
          order.push(b);
        }
      }
    }
    _applyCorrectRelations(entries, index);
    return { index, order };
  }
  function _applyCorrectRelations(entries, index) {
    const pairs = [];
    for (let i = 0; i < entries.length; i++) {
      const from = entries[i];
      for (let r = 0; r < from.rel.length; r++) {
        const to = index[from.rel[r]];
        if (!to || to === from) continue;
        pairs.push([from, to]);
        pairs.push([to, from]);
      }
    }
    for (let p = 0; p < pairs.length; p++) {
      const from = pairs[p][0];
      const to = pairs[p][1];
      const merged = from.sites.slice();
      const seen = /* @__PURE__ */ Object.create(null);
      for (let s = 0; s < merged.length; s++) seen[merged[s].url] = 1;
      let overflow = 0;
      for (let s = 0; s < to.sites.length; s++) {
        const src = to.sites[s];
        if (seen[src.url]) continue;
        if (merged.length >= CORRECT_SITE_MAX) {
          overflow++;
          continue;
        }
        seen[src.url] = 1;
        merged.push({
          url: src.url,
          host: src.host,
          label: src.label,
          kind: src.kind,
          group: src.group || to.product || ""
          // 链式关联时沿用它原来的分组名
        });
      }
      from.sites = merged;
      if (overflow && typeof console !== "undefined" && console.warn) {
        console.warn("[SF_IOCS] merged correct sites exceed limit " + CORRECT_SITE_MAX + ", dropped " + overflow + " entries: " + (from.product || ""));
      }
    }
  }
  var _CORRECT_FLAT = _flattenCorrectSites(CORRECT_SITE_CATALOG);
  var CORRECT_DOMAIN_MAP = _CORRECT_FLAT.index;
  var CORRECT_SITE_RELATIONS = /* @__PURE__ */ Object.create(null);
  (function() {
    for (let i = 0; i < _CORRECT_FLAT.order.length; i++) {
      const b = _CORRECT_FLAT.order[i];
      const e = CORRECT_DOMAIN_MAP[b];
      if (e && e.rel && e.rel.length) CORRECT_SITE_RELATIONS[b] = e.rel.slice();
    }
  })();
  var CORRECT_BRANDS = _CORRECT_FLAT.order.slice().sort(function(a, b) {
    return b.length - a.length;
  });

  // src/domain/lists/link-classify.js
  function _lastPathSegment(href) {
    let s = String(href).split("#")[0].split("?")[0];
    const m = s.match(/^[a-z][a-z0-9+.\-]*:\/\/[^/]*(\/.*)?$/i);
    if (m) s = m[1] || "/";
    else if (/^\/\/[^/]+/.test(s)) s = s.replace(/^\/\/[^/]+/, "") || "/";
    const seg = s.split("/").pop() || "";
    return seg.toLowerCase();
  }
  function _cloudHostInHref(href) {
    if (!href) return false;
    const m = String(href).match(/^[a-z][a-z0-9+.\-]*:\/\/([^\/]+)/i) || String(href).match(/^\/\/([^\/]+)/i);
    const host = (m ? m[1] : "").toLowerCase();
    if (!host) return false;
    for (const c of CLOUD_DISK_HOSTS || []) {
      if (c.indexOf(".") !== -1) {
        if (host.indexOf(c.toLowerCase()) !== -1) return true;
      } else {
        const tok = c.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp("(?:^|\\.)" + tok + "[a-z0-9]*\\.").test(host)) return true;
      }
    }
    return false;
  }
  function classifyLink(href) {
    if (!href) return "other";
    const h = href.toLowerCase();
    if (/^(javascript:|#|mailto:|tel:)/i.test(href)) return "other";
    const seg = _lastPathSegment(href);
    if (seg && seg.indexOf(".") !== -1) {
      for (const e of EXEC_EXTENSIONS) if (seg.endsWith("." + e)) return "exec";
      for (const e of ARCHIVE_EXTENSIONS) if (seg.endsWith("." + e)) return "archive";
    }
    if (_cloudHostInHref(href)) return "cloud";
    if (/download|\.exe|安装包|客户端|完整版|破解|激活|注册机|绿色版|免费版/i.test(href)) return "download";
    return "other";
  }

  // src/entries/iocs.js
  var API = {
    OFFICIAL_DOMAINS,
    WHITELIST_CATALOG,
    // 2026-11-12：「访问正确的页面」官网映射（品牌词 → 官网域名）
    CORRECT_SITE_CATALOG,
    CORRECT_DOMAIN_MAP,
    CORRECT_BRANDS,
    // 2026-11-22：关联品牌词（品牌词 → 关联品牌词数组），analyzer 合并两级数据源后据此追加站点
    CORRECT_SITE_RELATIONS,
    // 2026-11-18：站点规格归一化（多官网 / 链接级官网）。analyzer 与设置页共用同一套校验，
    //   避免「内置表按一套规则收、云端补录按另一套规则收」导致同一个地址两边表现不一致。
    normalizeCorrectSites,
    BLACKLIST_CATALOG,
    categoryOfDomain,
    TRUSTED_PLATFORMS,
    TRUSTED_DOWNLOAD_HOSTS,
    TRUSTED_EXTERNAL_DOMAINS,
    // 2026-12-23：品牌顶级域（仅跳过域名仿冒，见 engine._spoofExempt）
    BRAND_TLDS,
    // 2026-12-27：官方父域下的用户内容托管宿主（仅取消「整站官方早退」，见 lists.isHostedUserContent）
    HOSTED_USER_CONTENT,
    // 2026-12-23：ICP 作用域名单（豁免域只跳过缺备案号；占位号黑名单由 detIcpPlaceholder 使用）
    ICP_EXEMPT_DOMAINS,
    ICP_PLACEHOLDER_NUMBERS,
    KNOWN_BAD_DOMAINS,
    // 2026-11-23：内置「黑名单例外」（可推翻内置黑名单，不能推翻云端黑名单）
    EXCEPTION_DOMAINS,
    KNOWN_BAD_FILENAMES,
    SUSPICIOUS_DOWNLOAD_NAME_PATTERNS,
    BRAND_KEYWORDS,
    BRAND_GENERIC_WORDS,
    SPOOF_AFFIX_CJK,
    BRAND_QUALIFIER_RULES,
    BRAND_SOLE_DOMAINS,
    FRIENDLY_LINK_BRANDS,
    DOWNLOAD_KEYWORDS,
    SOCIAL_ENGINEERING,
    SOCIAL_ENGINEERING_STRONG,
    SOCIAL_ENGINEERING_WEAK,
    FAKE_OFFICIAL,
    SUSPICIOUS_TLDS,
    CLOUD_DISK_HOSTS,
    EXEC_EXTENSIONS,
    ARCHIVE_EXTENSIONS,
    OBFUSCATION_PATTERNS,
    VM_DETECTION_PATTERNS,
    VM_CODE_PATTERNS,
    VM_PROBE_TERMS,
    VM_PROBE_CONTEXT,
    KNOWN_BAD_SNIPPETS,
    REDIRECT_PATTERNS,
    LURE_THEMES,
    FAKE_UPDATE_TERMS,
    classifyLink
  };
  return __toCommonJS(iocs_exports);
})();
var SF_IOCS = SFBundleIocs.API;
if (typeof self !== 'undefined') self.SF_IOCS = SF_IOCS;
if (typeof window !== 'undefined') window.SF_IOCS = SF_IOCS;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_IOCS;
