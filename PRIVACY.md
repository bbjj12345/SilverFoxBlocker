# 隐私政策 / Privacy Policy

> 🌐 **English:** a complete English version of this policy is provided at the end of this document — [English Version (full policy)](#english-version-full-policy). That is the text referenced by the Chrome Web Store listing and it is self-contained; the Chinese text below is the primary record and adds the release-by-release change notes.

**SilverFoxBlocker**（以下简称「本扩展」）

生效日期：2026-12-30　|　适用版本：v4.28.16（**v4.28.16 数据面说明**：**本版隐私面补充（v4.28.16 起）**：本版新增**可选的自动上报**（默认关闭，需在「检测拦截」页底部开启「自动上报可疑站点（脱敏指纹）」）。开启后，候选页判定完成时把本地明细（主机、落地路径（不含查询串）、品牌 / 厂商标识、下载目标主机与 `sf-auto-1` 载荷）合并进本机 `storage.local.sfAutoReportStore`（按主机 + 指纹 digest 聚合，最多 300 主机 × 每主机 5 个指纹；明细 14 天、发送收据 7 天；开关存 `storage.sync.autoReport.enabled`，默认 `false`）；每天最多发送一个批次（24 小时 + 0~3 小时抖动；积压 ≥80 条且距上次 ≥1 小时可提前；失败退避 1h/6h/24h，最多 3 次），也可在设置页点「立即上报一次」，以 HMAC-SHA256（`X-SF-Ts` / `X-SF-Sig`，复用 `SECRET_DATA`，签名含路径）POST 到 `api.silverfoxblocker.dpdns.org/auto-report`（既有 Worker 的同域新路径）。批次 `sf-auto-batch-1`（每次 ≤30 条 / ≤256 KB）只由三态策略 `sf-rp-1` 的 1/2 态字段组成：**0 态字段永不离机**（`host` / `landing` / `brands` / `vendors` / `structuredData.publishers` / `fingerprint.generator`）；1 态原样（判定 / 分数 / 理由码、结构指纹与模板哈希、CMS / 框架 / 品牌槽位布尔、token 集合、文件名仅 ext / 长度桶 / 随机段、入口与行为计数等）；2 态（入口主机、下载目标主机、脚本 / 接口 / 跳转 / CDN / 资源域列表）改为逐项 64-bit 不可逆哈希列表（每组 ≤24 项）。Worker 拒收任何含 0 态键名的批次（`400 FORBIDDEN_FIELD`；仅按完整路径豁免 1 态计数 `fingerprint.counts.brands`），通过后原样存入 Cloudflare KV（`AUTO_REPORT_KV` 优先，回退既有 KV）保留 90 天，按 IP 每日最多 10 批（24 小时计数），**不发邮件、不调用 Brevo、不写数据库**；Cloudflare 调用日志可见来源 IP。另：修复设置页与内容脚本本地 `DEFAULTS` 漏 `autoReport` 键、Worker 误拒 `fingerprint.counts.brands`、`ejinshan.net` 分析卡死（`_makeTemplateReport` 作用域）与 bear20 下载按钮未区分（仅本地逻辑 / 文案）。**不新增权限（仍 7 项 API + `<all_urls>`）、不新增第三方、不新增请求目标主机（仅既有 Worker 的同域新路径）；新增 2 个本地存储键（`sfAutoReportStore` / `autoReport.enabled`）；自动上报默认关闭，不开启则既不记录也不发请求**。）。**上一版说明**：v4.27.16（**v4.27.16 数据面说明**：本版的数据面变化：① 手动上报分级（`danger` 页「上报疑似误报」/ `safe` 弱信号候选页「上报疑似漏报」/ `warn` 页「上报此站点」）——仅在用户于弹窗点击对应按钮、预览并再次确认后，才经既有反馈 Worker `/send` 发送；正文新增「上报类型」行，疑似漏报附弱信号码 `brand_claim`、`download_entry`；并沿用手动上报的结构指纹摘要（`sf-fp-4`：骨架/DOM/class 哈希、generator/模板特征（CMS/framework 布尔与品牌槽位布尔）、脚本与接口路径模板（文件名 hash 段归一为 :hex）、脚本/接口/下载入口 token 集合、文件名仅 ext/长度桶/随机段模式、跳转形态、CDN/资源域、入口审计计数与证据码、规则事实码、JSON-LD 摘要、行为计数）；仍不包含标题、HTML、正文、查询串值、Cookie、文件名或持久标识，不自动发送。② 反馈正文上限 2000 → 3000 字（关于页反馈、弹窗与搜索结果徽章上报共用，服务端同步为 3000 字）。③ 云端灰名单仅本地同步与显示（`sfCloudGray`，经既有 `/list?type=gray` 与加密镜像；不新增请求目标），设置页状态行与「建议重判」横幅统一按「黑名单 → 灰名单 → 白名单」展示。④ 其余为本地修复：解除合作者官网名单 +45 的总分 100 封顶（逐条相加 == 总分）、修复分析期间置灰被页面 clone 继承后的残留（纯本地样式，不改数据）。**不新增权限（仍 7 项 API + `<all_urls>`）、不新增第三方、不新增请求目标、不新增本地存储键、不新增自动联网/自动上报行为**。）。**上一版说明**：v4.26.16（**v4.26.16 数据面说明**：本版只扩充本地判定规则与内置名单：官方域名下的免费托管页（Google Sites、Microsoft Forms、腾讯问卷整主机，Google 文档 / 腾讯文档的用户内容路径）不再随父域整站提前放行，标题冒用其他品牌时在域名仿冒维度计弱信号；新增 JSON-LD 结构化信息交叉核对、公网 IP 下载链接、外站安装包滥用、综合软件目录反误报闸门、`spst2.com` 弱指纹、品牌推广词缀补词与 BEH_STRUCT_RISK 影子观测（只观测不计分）；下载侧新增文件名信号（含 Unicode 双向控制字符的文件名一律按高危暂停确认；诱饵主题词仅本地影子观测、不改变判决）、确认条 30 秒未选择自动取消，以及暂停结果三态（已完成 / 已中断 / 未能暂停）提示；内置黑名单 7,148 → 11,610 条、内置白名单 2,140 → 2,432 条、ICP 豁免 249 → 248 条，并移除冲突项。**不新增权限（仍 7 项 API + `<all_urls>`）、不新增第三方、不新增请求目标、不新增上送字段、不新增本地存储键、不新增联网行为**；既有本地诊断键 `storage.local.sfDlSaveProbe`（仅本机、最多 20 条、同 URL 60 秒节流）在原有字段上新增 `bidiName` / `lureName` / `nameSignal` 三个布尔标记，不读取文件内容、不上传、不参与判定（`lureName` 仅供误报校准）。）。**上一版说明**：v4.25.16（**v4.25.16 数据面说明**：新增被动行为引擎（Phase 0/1）：内容脚本只读采集点击 / DOM 变更聚合 / 资源时序 / 显隐与提交事件，本地纯判定产出活跃行为证据与影子观测事实；**不新增权限、不新增第三方、不新增请求目标、不新增上送字段、不新增联网行为**。本地新增只读诊断键 `storage.local.sfBehaviorProbe`（默认零写入，仅影子命中 / 采集降级 / 截断时写入，最多 20 条影子记录：事实 id、去 www 主机（≤80 字符）、计数与首末时间戳；不含 URL 路径 / query / 标题 / 表单值；`sfBehaviorProbeOn` 可开启每页性能采样）与按 tab 的内存导航短链（最多 5 跳 / 60 秒，不落盘、不上传）。）。**上一版说明**：v3.24.16（**v3.24.16 的数据面变化**：**合作者名单（本地官网快照）改为每 15 天在线更新一次**（2026-12-25；默认开启：后台每日检查，距上次成功满 15 天才向 `https://site-directory-cache.pages.dev/official-domains.json` 发一次普通 GET 读取公开名单 JSON，不带 Cookie / 任何本地数据或标识；校验日期 / 非空 / 作用域闸门且拒绝版本回退，失败保留上一份可用名单（30 分钟冷却）；设置页卡片新增「立即更新」按钮强制抓取与状态行；新增本机小对象 `storage.local.sfPartnerOfficialMeta` 仅存更新时间 / 名单版本 / 条数 / 最近错误与尝试时间；关闭「本地官网快照」开关后自动更新不发请求；查询与三闸判定不变）；搜索结果页徽章修复重复显示与点击无响应（徽章仍在已收录引擎的结果页本地读取结果链接与标题判级，不落盘、不上传；徽章面板的 RDAP / ICP 查询与「上报此站点」发送字段沿用上一版说明，不新增字段）；**不新增权限、不新增上送字段；唯一的请求目标变化是合作者名单更新源 `site-directory-cache.pages.dev`（见 §3.1⑥），唯一的本地键变化是 `sfPartnerOfficialMeta`**）。**上一版说明**：v3.23.16（**v3.23.16 的数据面变化**：随扩展打包只读的合作者官网名单快照 `partner/official-domains.json`（不联网）；新增设置布尔项 `partnerSnapshot.enabled`（默认开启）；本地查询不发送任何数据；唯一新增本地键 `storage.local.sfPartnerOfficial` 只在（当前尚未启用的）镜像刷新校验通过时写入，内容为同结构名单 JSON；会联网的 FoxAPI 仍在用户开启并配置 Key 后才把域名发给原有接口（与之前一致）；弹窗「第三方官网名单（参考）」说明全部由本地计算。另新增一次只读的「压缩包文件头探测」——仅对页面自身**直链压缩包**（跳过网盘与内网地址，每页最多 3 个），由后台向该地址发一次带 `Range: bytes=0-511` 的 GET（不带 Cookie、不带 Referer、1.2 秒超时，读到 512 字节即取消剩余响应体，不整包下载、不落盘、不上传），仅用于本机判断压缩格式与加密标志；新增第 40 个评分维度「第三方下载器代装」与下载入口**按钮级审计**（仅在本机读取当前页 DOM 并显示徽标 / 点击确认，结果只留在本次分析的内存里，不写入存储、不上传）；新增本机灰名单键 `storage.local.sfBrandPool`（同一注册域近 30 天宣称 ≥2 个不同厂商品牌且页面有下载入口时，只记注册域 + 品牌/厂商标识 + 时间；30 天过期、上限 300 主机，不存 URL / 标题 / 文案，不联网不上传；仅作 warn 级提示，不写域名级连坐、不进自动学习下载黑名单）；随包附带只读的灰名单快照 `gray/template-sites.json`（人工确认后的模板站 / 流量池域名，命中仅作 warn 级提示，不硬拦、不连坐、不写存储）；云端灰名单经同一条 `/list?type=gray` 同步（Worker 超时 / 失败时回退到公开加密镜像 `Cloud/graylist.json.enc`，本机解密），结果写入本机 `storage.local.sfCloudGray`（仅域名数组 + 分发版本 + 来源 + 同步时间，只读本地、不上传）；弹窗新增**手动**「上报此站点」（原「上报此模板站」）入口：仅在用户点「上报此站点」→ 预览字段 → 点「确认上报」后，才把主机、规范化路径（不含查询串）、品牌/厂商标识与下载入口审计计数经现有反馈 Worker（同一 `/send` 接口）发到作者邮箱，不自动发送、不新增权限 / 第三方 / 请求目标；新增**搜索结果页站点徽章**（`src/data/serp-labels-config.js`、`src/domain/serp-labels/`、`src/app/content/serp-labels/`）：仅在已收录搜索引擎的结果页本地读取结果链接与标题文本，按本地名单 / 域名仿冒 / 标题是否声称官网给出只读徽章（不打开结果页、不落盘、不上传）；点徽章上的「上报此站点」才对该结果主机触发一次既有 RDAP / ICP 查询（同第 2 项，可在设置关闭），并须在面板内**再次**点「上报此站点」才经同一反馈 Worker `/send` 发送注册域、落地页路径（不含查询串）、信号类别、品牌标识与上述查询结果（不含标题、摘要、HTML、Cookie）；维度重排、三组共享评分上限、判据与设置页文案、自动学习下载黑名单的文件名解码与保留扩展名截断修正、条目中新增的来源落地页路径（仅主机与路径，不含查询串 / hash，最多 120 字符，只作本机展示、不参与匹配）只改本地评分与本地记录显示。**不新增权限（仍 7 项 API 与 `<all_urls>`）、不新增第三方、不新增上送字段、不新增本地存储键**。）。**上一版说明**：v3.22.16（**v3.22.16 无隐私面变化**：本版只扩充随扩展打包的内置名单与本地评分维度——ICP 豁免域名、占位假备案号黑名单、品牌官网与关键词；全部在本机比对，不新增权限、不新增第三方、不新增网络请求、不新增上送字段，也不新增或改动本地存储。）。**上一版说明**：v3.21.16（**v3.21.16 的隐私面变化**：新增本地诊断键 `storage.local.sfOssUnlistedProbe`（仅存清单外 OSS 风格主机名与 Endpoint，最多 30 条，不含完整 URL/路径/query/token，不上传、不参与评分与拦截）；设置新增布尔项 `dlLearnHardBlock`（默认 false，控制自动学习名单中「页面嗅探」低置信条目是否直接硬拦）；共享对象存储桶级条目的自动学习名单过期时间改为 14 天（普通域名仍 90 天）；新增「临时对象存储桶」评分维度，只读取当前页已有的链接/脚本/iframe/meta 地址并在本机解析。**不新增权限、不新增第三方、不新增网络请求、不新增上送字段**。）。**上一版说明**：v3.20.16（**v3.20.16 无隐私面变化**：本版仅调整本机评分规则（规则分值、中档可疑 40 / 危险 80 阈值、可信档案减半向上取整、可信域跳过与组合升级），不新增权限、不新增第三方、不新增网络请求、不新增上送字段，也不新增或改动本地存储。以下为上一版说明：v2.20.16（**v2.20.16 无隐私面变化**：只把「其他卸载工具」改名为「其他清理工具」并新增 4 款工具卡（Glary Utilities 6 Free、Wise Care 365 Free、LightC、Dism++），补充中英双语文案；不新增权限、不新增第三方、不新增网络请求、不新增上送字段，也不新增本地存储。以下为上一版说明：v2.20.15（**v2.20.15 仍不涉及浏览内容**：新增的本地数据只有界面明暗镜像 `localStorage.sfColorResolved`（light / dark）与方案页开关改为标签页级 `sessionStorage.sfPlansTheme`；云端名单元数据增加分发日期 `meta.white.version` / `meta.black.version` / `meta.dist`，同步时读取 `X-List-Version` / `X-Data-Stale` 等响应头（只读响应，不上送任何内容）。**不新增权限、不新增第三方、不新增网络请求、不新增上送字段**。以下为上一版说明：v2.20.14（**v2.20.14 的数据面变化只有两处，且都不涉及浏览内容**：① 新增一个**会话级**本地键 `sfDlHolds`（`chrome.storage.session`），只存「被暂停的下载 id、到期时刻、来源域名与文件名」，用于「30 秒没选择就自动取消」，关浏览器即失效；② 网络请求**只减不增** —— 「缺备案号」收窄为只对 .cn 判定后，境外站点不再把注册域发给公开备案查询接口。**不新增权限、不新增第三方、不新增上送字段**。）
））

**2026-12-28 补充（手动上报的指纹摘要）**：弹窗「上报此站点」在用户预览并再次确认后，除原有主机 / 规范化路径 / 品牌与厂商标识 / 入口审计计数外，还会附带：**下载入口目标主机名（仅主机名，不含路径与查询串）、入口证据码与入口文案类别（仅类别计数）、判定命中的内部规则事实码、JSON-LD 结构化数据的类型 / 发布者与作者声称 / 下载目标主机 / 评分数字、被动行为计数摘要（事件数、DOM 新增计数、基线链接与下载入口数、是否截断或降级）**，以及一段**本地生成的归一化结构指纹摘要**（schema `sf-fp-4`：骨架标签序列哈希、DOM 节点数/最大深度/标签直方图、class token 哈希、meta generator（存在性与哈希、CMS/framework 布尔标记）、品牌槽位布尔（标题/标题级标签/LOGO/按钮/JSON-LD 中是否出现品牌名，仅布尔不含品牌名）、脚本路径模板（文件名 hash 段归一为 :hex）、接口路径模板、脚本/接口/下载入口 token 集合（规范化语义 token，每组上限 32）、下载文件名仅保留 ext/长度桶/随机段模式（不含真实文件名）、下载跳转形态、CDN/静态主机集合、资源域分类（仅主机名）与重定向跳数、结构计数）。这些字段全部来自当次判定的内存数据，**不包含**标题、HTML、正文、内联脚本原文、查询串值、Cookie、文件名或任何个人标识；不自动发送、不新增权限 / 第三方 / 请求目标 / 本地存储键；仍只在用户点击「确认上报」后经既有反馈 Worker `/send` 发出。

**2026-12-29 补充（分级手动上报）**：弹窗「上报此站点」按页面判定分级显示——`danger` 页为「上报疑似误报」、`safe` 页仅在「品牌声称 + 下载入口」弱信号候选页为「上报疑似漏报」、`warn` 页沿用「上报此站点」；报表正文新增「上报类型」行，疑似漏报附弱信号码 `brand_claim`、`download_entry`。仍只在用户预览并再次确认后经同一反馈 Worker `/send` 发出，不自动发送、不新增权限 / 第三方 / 请求目标 / 本地存储键。

**2026-11-29 补充**：关于页新增第三枚开关「**检查到更新时发送系统通知**」（**默认关闭**，`storage.sync.notifyOnUpdate`）。它只控制本机的一条系统提醒（`chrome.notifications`，用的是原本就有的 `notifications` 权限），**不发起任何请求、不上送任何字段、不新增权限、不新增第三方**；同一版本只提醒一次（`storage.local.sfNotifiedVersion`），点通知只打开本机「关于」页。同日还修了一处**纯本地**的显示问题：扩展重载 / 浏览器重启后，工具栏的「新」字红点会按 `sfAutoUpdate` 里缓存的版本号自动还原（只读本地，不联网）。详见 §4.4 与 §5。

**2026-11-29 晚：端点跟随兜底**：下载 token 出现两段式（`payload.signature`）后，本地解码可能失效，因此「解析器跟随」在**原已声明的行为**上补了一条等效实现：当页面上的下载地址只是跳转端点、且本地解不出目标时，扩展会在后台对**该端点 URL** 发起一次 GET（`credentials: 'omit'`，不带 Cookie，6 秒超时，同一 URL 60 秒内只一次），只读取重定向后的最终地址（`response.url`），拿到响应即取消响应体，**不下载、不保存、不解析任何文件内容**。该行为受设置项「运行时取链探测（解析器跟随）」控制，关闭后不会发出任何此类请求。**权限（仍是 7 项 API ＋ `<all_urls>`）、第三方、上送字段均无变化**；写入本地黑名单的仍只是域名。
**2026-11-29 晚：自动学习统一入口**：把「自动学习的下载黑名单」的四条写入路径合并为一个入口，新增**纯本地**的 URL 参数解码（`?url=` / `?u=` 与 base64 token），用于识别「同源跳转端点背后真正的分发域」。解码只针对**已经出现在页面或下载项里的地址**，不发起任何请求、不连接任何服务器；写入的仍只是域名。**权限（仍是 7 项 API ＋ `<all_urls>`）、第三方、请求目标、上送字段均无变化**；拦截与放行判定不变。本地新增一个自我诊断用的 `storage.local.sf_dl_learn_log`（最近 40 条「学了什么／为什么没学」，不上传、可随时清除）。
**2026-11-29 晚（v1.16.12）跳转探测修复**：只改动本机「危险页跳转端点跟随」的判定细节 —— 新增 `webRequest.onBeforeRedirect` 观察（读 302 的 `redirectUrl`）、同注册域命中不计入载荷、探测标签的下载项优先读 `finalUrl`。**不新增权限（仍是 7 项 API ＋ `<all_urls>`）、不新增第三方、不新增请求目标、不上送任何字段**；`onBeforeRedirect` 只取跳转目标地址，不读取、不记录任何响应头或响应体。行为上只影响「自动学习的下载黑名单」记哪个域名（从「落地页自己」改为「真实载荷域」），拦截与放行判定本身不变。
**2026-11-29 晚（v1.16.11）反馈渠道标识**：邮件反馈的请求体新增两个结构化字段 `client`（本线为 `chromium`）与 `clientVersion`，并在正文末尾自动追加 4 行「渠道 / 扩展版本 / 判据」。用途只有一个：两条产品线共用同一个 Worker 与同一个收件邮箱，作者收到反馈时需要知道该去哪条线复现。三项都是**扩展自身的构建信息** —— 渠道来自本仓库源码常量并经 `runtime.getURL` 前缀与 `manifest.background` 形态交叉校验，版本取自本机 `manifest.json` —— **不含浏览器版本、操作系统、语言或 UA，也不含任何网页内容**。它不改输入框里的文字（只在发出的请求体末尾追加）、界面不可见、没有开关、不读任何设置；不愿附带这份标识的唯一做法是不点「发送」。**权限（仍是 7 项 API ＋ `<all_urls>`）、第三方、请求目标、拦截判定与本地存储键全部没有变化。**
**2026-11-29（v1.16.10）双线拆分**：本仓库（Chromium：Chrome / Edge）自本版起与 Firefox 线（独立仓库 `SilverFoxBlocker_for_FireFox`）硬隔离、各自维护。**数据面没有任何变化**：没有新增权限（仍是 7 项 API ＋ `<all_urls>`）、没有新增第三方、没有新增请求目标、没有新增上送字段。本线**保留** v1.15.10 的全部网络兜底 —— 社区名单的 `gh-proxy.com` 等镜像、云端名单的 6 个公共反代、`apihz` 备案备用源、检查更新的反代一级；只有 Firefox 线因 AMO 政策停用了它们，两条线的上架文案与本政策各自只描述「自己实际会走的通道」。唯一功能改动是一处**纯本机 UI 注入加固**：自定义主题卡片的主题名改为 `escapeHtml()`、强调色只接受合法 `hex` / `rgb(a)` / 命名色（`sfSafeCssColor()`），不涉及任何网络请求与数据收集。

---
## 一、概述

本扩展的**检测、评分、名单比对与拦截全部在你的设备上完成**；不建立账号、不收集浏览历史、不向分析平台上报数据。默认开启的 RDAP / ICP 辅助核验只发送**域名**；「解析器跟随」只在**已被判危**的页面上、在后台用只读请求跟随该页自己的跳转端点（不打开标签页、不触发下载，见 3.1④）。除此之外，只有你**主动开启**的威胁情报源 / 社区名单、**主动点击**的云端名单同步、工具下载、反馈与名单上报，才会产生对应的外部请求。

**请特别注意用户主动提交的数据（「名单上报」自 v1.6.1 起提供，未改动其数据范围）**：点击「发送反馈到作者邮箱」或「发送白/黑名单到作者邮箱」时，你填写的文字会发送到作者自建的后端并通过邮件送达作者，邮件中会包含来源 IP；不点击不会自动发送。完整的请求目标与内容见下文。

---

## 二、本地完成的部分

以下能力运行时**不产生任何外部请求**：

- 页面结构、下载入口、话术特征的采集与加权评分（`rules/analyzer.js`）；
- 官方域名表、恶意域名、可疑 TLD、话术词表等内置特征库（`rules/iocs.js`）；
- **六类名单的查表比对**（云端 / 扩展内置 / 自定义，各有黑、白两份）——包括优先级判断、域名后缀回溯、通配符与「主机名/路径」匹配。云端名单同步是一次性 GET，同步之后的判定全在本地；
- **三层「例外」的查表比对**（2026-11-23 起：云端 / 扩展内置 / 自定义）——用来把被名单误伤的站点放回来，规则同样是纯字符串、纯本地比对。自定义例外只写在本机（`storage.local` 的 `exceptionDomains`），云端例外随 `whitelist.json` 的 `exceptions` 字段一次取回（见 §3.3），内置例外随扩展打包；
- 下载拦截、跳转链追踪、拦截浮层与提示；
- **下载授权与「用户手势」判定**（2026-11-23 起）：内容脚本在你真实点击 / 回车时向本扩展后台发一条消息（只含「发生了一次点击」的时间戳，以及被点元素上的链接地址、主机名、文件名——用于判断这次下载是不是你点的），后台只在内存 / `storage.session` 里做比对，**不写日志、不上传、不落盘**；页面脚本用 `a.click()` 合成的事件不算手势；
- **「每站首次确认」名单**（2026-11-23 起）：只在本机记「哪些站点的第一次可执行文件下载已经问过」，见第五节；
- 判定为「用户意图」而放行时的左下角轻提示（纯本地 UI，10 秒自动关闭）；
- 社区黑名单的比对（名单下载是一次性的 GET，比对本身全在本地）；
- 防护统计、界面设置、配置导入导出；
- 情报查询结果与评分结果的短期内存缓存（10 分钟）；
- API Key 的 AES-GCM 加密 / 解密（`crypto-helper.js`）：在扩展页面与后台 SW 内完成，不联网；三个需 Key 的情报源（VirusTotal / Google Safe Browsing / FoxAPI）现在都只以密文落盘。

---

## 三、自动发出的网络请求

### 3.1 默认开启（可在设置页关闭）

**① 域名年龄查询（RDAP）**
为判断站点是否新注册（银狐常用新域名投递），扩展只把**注册域名**（例如 `example.com`，不含路径、参数、页面内容）发给公共 RDAP 服务（`rdap.org` 及各注册局）。不携带任何个人信息。

**② ICP 备案核验**
当页面存在可疑信号、需要判断「是否国内备案站」时，扩展把**域名**发给公开的备案查询接口（`uapis.cn`、`cn.apihz.cn`）。该功能可在「设置 → 检测维度」中关闭，关闭后不会有任何请求。

**③ 页面自身的资源解析**
为识别脚本跳转、内嵌直链、`.txt` 隐藏地址、meta refresh 等伪装投递，扩展会在**你所访问页面的上下文内**，对该页面已引用的资源发起有限的读取（同源或该页面原本就会访问的地址）。这类请求：只用于本地判定；不发往本扩展的运营方；跨域时不携带 Cookie / 登录凭据；不收集、不上传任何信息。

**④ 解析器跟随（「运行时取链探测」，2026-11-20 起，仅对已判危页面，可在设置中关闭）**
银狐常见的投递方式是「同源跳转端点」：页面上的下载按钮指向本站一个 `/go/`、`download.php?id=…` 之类的地址，真正的载荷域藏在它的 302 跳转里，DOM 上看不到、hover 也看不到。为验证这类端点，扩展会在**已判定为危险、且下载入口已被禁用**的页面上，在后台对该端点发起一次**只读 fetch 请求**（`credentials: 'omit'`、`redirect: 'follow'`；每页最多 2 个、6 秒超时、同一地址 1 分钟内只探一次），**不打开任何标签页、不导航、不把响应体写入磁盘**（拿到响应头即取消响应体并中止），只读取重定向后的最终域名，命中后写入本机「自动学习下载黑名单」。

- **没有新增任何第三方**：请求发往的仍是**该页面自己（同注册域）**的地址；若它跳转到别的域名，那个域名收到的也只是一次只读请求，扩展不额外附带参数、标识或本地数据（不带 Cookie / 登录凭据）。
- **扩展不上传任何东西**：结果只写进本机 `chrome.storage.local`，不发给作者，也不进任何请求体。
- **可关闭**：在「设置 → 拦截行为」关掉「运行时取链探测」后，不再发起任何跟随请求、不打开任何标签页（内容脚本与后台各判一次该开关）。

**⑤ 压缩包文件头探测（2026-12-24 起）**
为核实页面上的「加密压缩包」是否真的是带密码的压缩包（不再仅凭整页「解压密码 / 提取码」文字判断），扩展只对页面自身**直链**指向的压缩包（跳过网盘与内网 / 本机地址，每页最多 3 个）由后台向该地址发一次**带 `Range: bytes=0-511` 的 GET**：不带 Cookie / 登录凭据、不带 Referer、1.2 秒超时，读到前 512 字节即取消剩余响应体；**不下载整包、不写磁盘、不上传**，只在内存里读取 ZIP / RAR / 7z / GZIP 文件头与加密标志用于本机判定。返回的不是压缩包（魔数不符）即不命中。

> 命中任意一份名单时会直接短路判定，上述 RDAP / ICP 请求**不会发生**；④ 只在页面**已判危**之后才触发，关掉「运行时取链探测」开关即完全停止。

**⑥ 合作者官网名单在线更新（2026-12-25 新增，默认开启，可在设置页关闭）**

「本地官网快照（合作者名单）」此前只随扩展版本更新；现改为每 15 天在后台自动在线刷新一次：后台每天检查一次，距上次成功更新满 15 天才真正发起一次 **GET** `https://site-directory-cache.pages.dev/official-domains.json`（公开 JSON 名单，约 3.9 MB；仅请求该文件，**不带 Cookie / 登录凭据 / 任何本地数据或标识符**，服务端可见你的 IP 与常规 HTTP 请求头）。响应只在本机校验日期格式、条目非空、作用域闸门与版本不早于当前名单后，写入 `storage.local.sfPartnerOfficial`，并更新 `sfPartnerOfficialMeta`（上次成功时间、名单版本、条数、最近错误与最近尝试时间）；任一步失败都保留上一份可用名单，30 分钟内自动更新不重试。在「设置 → 规则与名单」把「本地官网快照」开关关掉后，自动更新不再发起；点该卡片的「立即更新」会先保存开关，再强制抓取一次（不受 15 天周期限制，失败仍保留旧名单）。

### 3.2 默认关闭（需要手动开启）

| 情报源 | 发出的数据 | 说明 |
|---|---|---|
| VirusTotal（`www.virustotal.com`） | 域名的 base64url 或 URL 的 base64url（作为查询 ID） | 使用你自己的 API Key；不上传页面内容或文件 |
| Google Safe Browsing（`safebrowsing.googleapis.com`） | **完整页面 URL**（v4 Lookup API 的查询方式） | 使用你自己的 API Key；命中只作「疑似」提示 |
| URLhaus（`urlhaus-api.abuse.ch`） | 域名、当前页面 URL | 公开接口，无需 Key |
| NetAPI（`netapi.com`） | 域名 | 公开接口，无需 Key |
| 银狐防护云端名单（FoxAPI，`api.silverfoxguard.dpdns.org`） | 域名（`/v1/domain/lookup`） | 使用你自己的 API Key；合作者 Yinbo 维护的云端官网/信任名单。**不显示横幅**，只用于本地评分：`official:false` 时 +45 分，`official:true` 时不影响本地判断。扩展侧每秒最多 1 次、单域名缓存 10 分钟，只取回 `official / matched / source` |

> 提示：上述服务由各自厂商运营，其数据处理受其隐私政策约束。若你极度在意 URL 外泄会导致隐私泄露，请勿开启 Google Safe Browsing，也请注意 URLhaus 会收到当前页面 URL。

**社区黑名单更新（默认关闭，需先开总开关）**
开启后，扩展会按天（或手动点击「立即更新」时）从 jsDelivr / fastly / gcore / testingcf / raw.githubusercontent.com / gh-proxy.com 等镜像**下载**公开名单文件（OpenPhish、PhishDestroy、HaGeZi's TIF、uBlock Origin - Badware risks、Dandelion Sprout's Anti-Malware List）。这是单向 GET，**不上传任何内容**，也不包含你的访问记录。

点击某份名单的「立即更新」时，扩展会**先**把本区块的开关状态（总开关 + 五份名单子开关 + HaGeZi 名单版本共 6 个键）写入 `chrome.storage.sync`，再发起下载——等价于点一次「保存设置」，但只写这 6 个键，不触碰白名单、自定义名单、权重与外观，也不会因此产生任何额外请求。

### 3.3 云端黑 / 白名单同步（手动点击，或由「自动更新云端名单」每日一次）

这是由作者维护的名单（v1.6.1 起提供，v1.7.2 增加 Gitee 兜底通道），作者会不定时更新。触发方式有**两种**，发出的是**同一组请求**：① 在「关于」页点击「从云端更新名单」；② 「关于」页的「**自动更新**」开关（**默认开启**，每 24 小时一次，详见 §4.4）。两种方式都会并行发起两次 GET：

> 〔口径更正，2026-11-30〕本节原文为「**但浏览器扩展端不会自动定时同步**：只有在『关于』页点击『从云端更新名单』时，扩展才会并行发起两次 GET」。这句话在 2026-11-28 增加「自动更新」开关（默认开启、`chrome.alarms` 每 24 小时调度）之后**已经不成立**，且与本文件 §4.4、§7、§8.1 自相矛盾，现予更正。

```
https://api.silverfoxblocker.dpdns.org/list?type=white&_=<时间戳>
https://api.silverfoxblocker.dpdns.org/list?type=black&_=<时间戳>
https://api.silverfoxblocker.dpdns.org/list?type=gray&_=<时间戳>
```

- **发出什么**：只有查询参数 `type`、缓存规避用的时间戳，以及一个随扩展分发的只读 `X-API-Key`（用于接口鉴权，**不是你的身份标识**）。**不发送你的浏览记录、本地名单、设置、设备标识或任何个人信息**。
- **收到什么**：作者维护的域名清单（纯数据，不含代码）。自 2026-11-12 起，白名单文件还可附带一份「品牌词 → 正确官网」映射（`correct_sites`），同样是纯数据，仅用于拦截浮层的「访问正确的页面」按钮，不参与放行 / 拦截判定；自 2026-11-23 起，白名单文件还可附带一份 exceptions（云端例外：可推翻云端黑名单的放行规则），同样是纯域名数据，在本地参与放行判定。Worker 实时从作者的私有 GitHub 仓库读取后转发；GitHub 不可达时改从作者的私有 Gitee 镜像仓库读取同一份文件（此过程完全发生在服务端，你的浏览器不直接访问 Gitee）。响应经清洗校验后整体覆盖写入本机 `storage.local`，任一份失败则两份都不写入。
- **日志**：该 Worker 开启了 Cloudflare 调用日志，因此服务端可能记录请求时间、来源 IP 与请求路径；日志中不含有你填写的内容。
- **备用通道（仅当上述接口不通时）**：会改为从公开仓库（GitHub 的 `raw.githubusercontent.com` 及其公共反代；都失败时再改用 `gitee.com` 上的同一份文件）GET 一份**加密快照**（`Cloud/*.json.enc`），顺序上始终是「GitHub 优先、Gitee 兜底」。文件本身是密文，只有扩展用内置口令在本机解密后才能得到名单；此请求**不带 `X-API-Key`、不带任何本地数据**，但第三方反代能看到请求方 IP 与所取文件名。解密失败（口令不符 / 文件被篡改）时同步中止，不会把名单清空。

早期上游版本的第三方「云端官方域名库」（`site-directory-cache.pages.dev`）已于 2026-11-01 完整移除；2026-12-25 起该地址仅用于「本地官网快照（合作者名单）」的每 15 天在线更新（见 §3.1⑥，只 GET 公开 JSON 名单）。当前版本的云端黑 / 白名单与灰名单仍是作者自行维护的，不是第三方官方站点整库，也不含任何可执行内容。

---

### 3.4 「访问正确的页面」按钮（点击后也不联网）

拦截浮层上的「访问正确的页面」按钮**不发起任何网络请求**：扩展在本机用「品牌词 → 官网」映射表（内置 `rules/iocs.js` 的 `CORRECT_SITE_CATALOG`，加上云端白名单同步下来的 `correct_sites`）从被拦主机名推断品牌，然后**打开扩展自带的说明页**（`ui/no-correct-site.html`），在页面上列出该品牌全部已收录的官方入口（自 2026-11-18 起不再直接跳转：一个品牌常有多个官网，直接挑一个跳等于替用户做选择；说明页读到的是同一份本地数据，同样不联网）；一条都没收录时，说明页显示「暂未收录」与反馈入口。整个判断在本地完成，不向作者、也不向任何第三方发送被拦域名或其它数据——之后发生的只是你浏览一个普通网页，与直接输入网址没有区别。

---

## 四、由你主动触发的请求

### 4.1 反馈与建议（三个通道）

**① GitHub Issue**：点击「发送反馈到 GitHub Issue」会在新标签页打开项目 Issues 新建页，并把问题类型与正文预填进 URL 的查询参数。这些文字会出现在浏览器地址栏、浏览器历史以及公开的 GitHub Issue 中；请在提交前自行确认内容，不要写账号密码等敏感信息。为防预填参数被浏览器或平台拦掉时丢内容，扩展在点击的同一瞬间把这段文字写入**本机剪贴板**——这是本地操作，不上传、不落盘、不读取剪贴板里的任何旧内容；提示语会告诉你「若标题/正文为空，直接粘贴即可」。扩展本身不向第三方表单服务提交数据。

**①b Gitee Issue（2026-11-28 新增）**：点击「发送反馈到 Gitee Issue」会在新标签页打开 Gitee 上同名仓库的 Issues 新建页，同样把问题类型与正文预填进 URL 的查询参数。Gitee 的新建页要求登录，未登录会先跳到登录页、登录后再跳回；剪贴板兜底与 ① 完全相同（点击时把标题与正文写入本机剪贴板，不上传、不落盘、不回读）。提交后内容会公开在 Gitee Issue 中，同样会留在地址栏与浏览器历史里。

**② 邮件反馈**：点击「发送反馈到作者邮箱」（以及弹窗「上报此站点」→「确认上报」，或搜索结果徽章「上报此站点」→ 面板内二次「上报此站点」）会把 `{ message, contact, client, clientVersion }` POST 到作者自建的 Cloudflare Worker（`api.silverfoxblocker.dpdns.org`）；站点上报的 `message` 只含站点与判定相关字段——弹窗模板站上报为主机、规范化路径（不含查询串）、品牌/厂商标识与下载入口审计计数，搜索结果徽章上报为注册域、落地页路径（不含查询串）、信号类别、品牌标识与域名年龄 / 备案查询结果——不含标题、摘要、HTML、Cookie 或任何个人标识，且必须先经用户预览并确认：

- `message`：问题类型 + 你输入的正文，上限 3000 字符；
- `contact`：你**选填**的联系方式，留空则 Worker 记为「未提供」；
- **构建标识（2026-11-29 起，自动附加、不可关闭）**：`message` 末尾会自动追加 4 行「渠道 / 扩展版本 / 判据」——渠道写明这条反馈来自 **Firefox 线**还是 **Chromium 线（Chrome / Edge）**，版本取自本机 `manifest.json`，判据是运行时读到的扩展地址前缀（`moz-extension:` / `chrome-extension:`）与后台声明形态。三项都是**扩展自身的构建信息**：不含浏览器版本、操作系统、语言或 UA，也不含任何浏览内容。同一份短标识另以 `client` / `clientVersion` 两个字段上送，便于服务端分拣。它不改你输入框里的文字（只在发出的请求体末尾追加）、没有开关、也不读任何设置——点发送就会带上；不愿附带这份标识的唯一做法是不点发送。
- Worker 通过 Brevo（`api.brevo.com`）把正文、联系方式与**来源 IP**（`CF-Connecting-IP`）写进邮件，发往 `feedback@silverfoxblocker.dpdns.org`，再经邮件路由转交作者。邮件会被邮件服务商与作者邮箱留存；
- Worker 用 Cloudflare KV 保存 `rate_limit_{IP}_{日期}` 的提交次数用于限流（每 IP 每天 60 次，24 小时过期），**不把反馈正文存入数据库**。不填联系方式时内容仍是匿名的，但网络层的 IP 依然会出现在邮件与限流键中。
- **人机验证（v1.14.9 起，服务端开启时）**：发送前会先在你点击的位置嵌一张由 Worker 提供的验证页（`GET /challenge`），页面只加载 Cloudflare Turnstile 的官方组件。你在组件里完成的验证由 Cloudflare 判定，它能看到你的 IP 与常规请求头，但**看不到你填写的正文与联系方式**（这些要等验证通过后才由扩展单独发出）。验证凭据（token）随反馈提交给 Worker 并由 Worker 调 `siteverify` 核对，**单次有效、5 分钟后过期**，不写入数据库、不进入邮件正文。验证页在完成或失败后立即从页面移除；不点发送就不会创建它。服务端未开启时这一步完全不存在。
- **失败诊断（只在发送失败后发生）**：POST 失败时，先对**同一个**接口做一次 `no-cors` 的 `HEAD` 探测（无请求体、不新增目标主机），用于区分「网络不可达」与「被 CORS 拒绝」；若这次探测也不通，最多再发**一次**公共 DNS-over-HTTPS 查询（`dns.alidns.com`，不通退 `cloudflare-dns.com`，各 2.5 秒），查询对象**只有反馈接口自己的域名**。不带 Cookie、不带标识、不带任何页面数据，结果只显示在设置页上、不落盘。

### 4.2 名单上报（v1.6.1 起提供）

在「规则与名单 → 自定义信任域名白名单 / 自定义恶意域名黑名单」页各有一个「发送白/黑名单到作者邮箱」按钮。点击后会：

- **只读取该文本框里的域名**，逐行去空、去重、剥离协议、统一小写，前面加一行「问题类型：自定义白名单 / 自定义黑名单」；
- POST 到与 4.1② 相同的 Worker，复用 `{ message, contact }` 契约，`contact` 为空字符串；
- **不发送**浏览记录、页面 URL、其它设置项、统计、Key 或设备信息；域名过多导致正文超过 3000 字符时会提示分批，不会静默截断；
- 经作者人工复核后，才可能择优并入云端名单；上报不等于立即生效。

> 这些域名是你自己填写的，可能间接反映你常访问或关注的站点。若你不想让作者看到这份清单，**不要点击这两个按钮**——除此之外，本地名单永远不会上传。名单上报与邮件反馈都会在作者侧附带来源 IP。
> 作者不收集、不保存任何浏览历史，也不为此建立画像。**邮件反馈与名单上报会附带发送方 IP**（任何邮件服务器都会记录发信主机，见 4.1 / 4.2 与 7），该 IP 只用于限流与排查滥用，不与任何浏览记录关联，也不用于识别你的身份；若这仍不可接受，请改用公开 Issue 或不要点击发送。作者希望你能把日常遇到的误报、漏报定期反馈，这有助于改进检测规则、维护黑 / 白名单。

### 4.3 工具下载与更新源

全部为**用户点击才发生**，扩展不会自动下载或执行任何文件：

- 360 系统急救箱：先读取 `weishi.360.cn` / `baoku.360.cn` 页面探测最新直链，再由浏览器下载 API 从 `dl.360safe.com` 取回；WinPE 版（系统已无法启动时使用）取自 `down.360safe.com`；失败时回退到内置备用直链。
- 火绒专杀（无签名版）：在 `down3 / down7 / update / down2 / down-tencent.huorong.cn` 间用 HEAD / Range 探测版本号，再从对应 CDN 下载。
- KVRT：`devbuilds.s.kaspersky-labs.com` 官方固定直链，始终指向最新版。
- AdwCleaner：`adwcleaner.malwarebytes.com` 官方 release 直链，保存为 `adwcleaner.exe`。
- 其他急救工具（12 件，2026-12-05 起；2026-12-11 补入 Microsoft Safety Scanner 与 Trellix Stinger）：7 件有官方**固定文件直链**，点按钮就从对应域名下载 —— Kaspersky Rescue Disk（`rescuedisk.s.kaspersky-labs.com`）、Dr.Web LiveDisk（`cdn-download.drweb.com`）、奇安信顽固病毒专杀（`dl.qianxin.com`）、ESET Online Scanner（`download.eset.com`）、F-Secure Online Scanner（`download.sp.f-secure.com`）、HitmanPro（`download.sophos.com`）、Emsisoft Emergency Kit（`dl.emsisoft.com`）；**Microsoft Safety Scanner** 点按钮时由后台先读微软的下载说明页（`learn.microsoft.com`）、再把页面给的 LinkId 跳转（`go.microsoft.com`）跟到底，取到带版本号的文件地址后**从 `definitionupdates.microsoft.com` 下载**（32 位是同版本换 `arch=x86`，两条直链都明文显示、可一键复制）——只读那一页与那一次跳转的响应头，不解析你的任何浏览内容；**Trellix Stinger** 直接下载 `downloadcenter.trellix.com` 上的固定文件（64 位为默认，32 位同样明文显示），条款页只作为明文链接；另外 3 件官方只给下载页，点按钮只是**在新标签页打开官网**（Ventoy `www.ventoy.net`、FirPE `firpe.cn`、Dr.Web CureIt! `free.drweb.cn`），扩展不下载任何文件、也不读取页面内容。
- **「在线分析平台」与「反勒索平台」两页（2026-12-05 起，共 22 个站点；2026-12-06 补入 BrewTotal，2026-12-11 补入 Bitdefender 免费解密工具博客页，现为 23 个）只有外链**：点卡片右侧的「打开官网」只是在新标签页打开对应站点（扩展不注入参数、不带 Cookie、不读取页面内容、也不代表扩展向它发起请求）。你在那些站点里上传的样本、填写的邮箱等，均按各站自己的隐私政策处理，与本扩展无关。
- 上述请求不含个人信息；扩展**不会执行、解压或读取**下载到的文件内容。

**普通外链跳转**（扩展只调用 `chrome.tabs.create` 或 `<a target="_blank" rel="noreferrer">`，不注入参数、不读取目标页内容）：
- 蓝奏云版本更新镜像 `wwavz.lanzout.com/b01gigjayb`（点击时把提取码 `2hxh` 复制到剪贴板）
- Gitee 版本更新镜像 `gitee.com/bbjj12345/SilverFoxBlocker/releases/latest`（国内直连）
- Gitee 仓库镜像 `gitee.com/bbjj12345/SilverFoxBlocker`（「关于」页的隐私政策与项目仓库两行各附一条，内容与 GitHub 相同、仅域名不同）
- SoftcnKiller 蓝奏云分享页 `free.lanzoux.com`
- 123 云盘 / 迅雷光鸭云盘工具目录
- GitHub 仓库、GitHub Issues、Gitee 仓库与 Gitee Issues
- 爱发电赞助页
- 这些站点有自己的隐私政策与 Cookie；点击后你在其中的行为与本扩展无关。

**「检查更新」按钮（关于页版本行）**：只在点击时发一次请求，不打开任何标签页：

- 优先直连 `https://github.com/bbjj12345/SilverFoxBlocker/releases/latest`（先 HEAD，失败再 GET），从 GitHub 301 后跳转到的 `/releases/tag/vX.Y.Z` 地址里读取版本号；
- 直连不通时改问 `api.github.com` 的 `releases/latest`（公开 JSON）；
- 仍不通时经 `gh-proxy.com` 反代读取同一个公开 JSON；
- 以上都不通时，改为向 `gitee.com` 查询同一发布信息：先读 OpenAPI `api/v5/repos/bbjj12345/SilverFoxBlocker/releases/latest`，失败再读 `…/releases/latest` 的 302 落点地址。Gitee 是国内站点，该请求**不带任何键值、不带任何本地数据**，但 Gitee 侧可能记录请求 IP 与时间。
- 四级通道都只读取**公开的版本号**，不下载安装包、不发送任何本地数据；查询结果仅用于在你本机比对版本，不写入存储、不上报。四级都失败时只提示「查询失败」，不会谎称「无可用更新」。

> 下拉菜单里的「一键上报网站」只是快捷打开「关于」页，本身不发送任何数据。

### 4.4 自动检查更新 / 自动更新云端名单（2026-11-28 新增；系统通知开关 2026-11-29 新增；**2026-12-04 起「自动检查更新」默认关闭，并按三条发布通道各拆一枚**）

这是本扩展**唯一会不等你点击、自己发起的周期性请求**，因此在「关于」页给了两枚开关（都可以随时关掉，关掉后只剩上面那些手动按钮的行为）：

- **自动检查更新**（「版本」行里**每条通道各一枚**：GitHub / Microsoft Edge Add-ons / Chrome Web Store；**六枚全部默认关闭**，开启后每 6 小时查一次对应通道）：**问谁取决于这个扩展是怎么装上的** —— ① 商店版（manifest 带 `update_url`，或扩展 ID 就是商店条目 ID）调本机的 `chrome.runtime.requestUpdateCheck`，由**浏览器自己**向它所属的商店（Edge Add-ons 或 Chrome Web Store）查询，扩展侧不发任何网络请求、也不接触 GitHub；② 「开发人员模式」加载的版本调 `GET https://api.github.com/repos/bbjj12345/SilverFoxBlocker/releases/latest` 读公开的 `tag_name`，与本机 `manifest.json` 的版本号比对。**只读取公开版本号**：不上传任何本地数据、不带任何键值、不下载安装包。GitHub 侧能看到你的 IP 与请求时间。发现新版本时，仅在工具栏图标上显示一个「新」字并更新图标提示文字，同时在 `chrome.storage.local.sfAutoUpdate` 记一条 `{时间, 最新版本号, 本机版本号, 是否更新}`，供「关于」页显示一行提示并弹出「发现新版本」窗（与手动「检查更新」共用同一个窗）；按「稍后」**不写任何存储**（2026-11-29 晚起改为仅本次页面加载内记忆，刷新即忘；此前写入的 `sfUpdatePopupDismissed` 旧值不再被读取，也不影响判定）。不会自动安装、不会打开任何页面。**浏览器启动时若距上次成功检查已超过周期的 90%，会先补跑一次**（`chrome.runtime.onStartup` / `onInstalled` 触发，目标、内容与周期内那次完全相同，失败则下个周期继续补）。**打开设置页时**，页面会向后台问一句「到点了没」（内部消息，不联网）：没到点直接跳过，到点才走上面这次请求 —— 因此多开几个设置页不会增加请求次数。页面同时会显示约 0.5~2.2 秒的「正在检查更新……」提示条与一层只拦截鼠标的透明挡板，纯本地渲染，不上送任何内容。
- **检查到更新时发送系统通知**（开关名「检查到更新时发送系统通知」，**默认关闭**，2026-11-29 新增）：这是一个纯本地的提醒开关，**不发起任何请求、不增加任何上送字段**。打开后，只要查到比当前更新的版本（后台自动检查那一轮，或你手动点「检查更新」），就由 `chrome.notifications` 在本机弹一条 Windows 系统通知（标题为最新版本号、正文为当前版本号，带一个「查看更新」按钮）；点通知或按钮只会打开本机的「关于」页并高亮「版本更新」一行，不联网、不跳转第三方。**同一版本只提醒一次**：已提醒过的版本号记在 `chrome.storage.local.sfNotifiedVersion` 里，之后每 6 小时的检查不会重复打扰你；装上该版本后这条记录自然失效。关掉开关后一条通知都不会弹，也不读写 `sfNotifiedVersion`。
- **自动更新云端名单**（开关名「自动更新」，默认开，每 24 小时一次）：用 `GET https://api.silverfoxblocker.dpdns.org/list?type=white|black|gray` 拉取与手动同步**完全相同**的两份公开名单（请求头带内置的 `X-API-Key`，与手动同步同一把密钥，随扩展包分发、不含任何用户信息），写入 `chrome.storage.local` 的 `sfCloudWhite` / `sfCloudBlack` / `sfCloudCorrect` / `sfCloudException` 与同步元数据 `sfCloudListMeta`（多一个 `auto: true` 标记）。请求经 Cloudflare，因此 Cloudflare 调用日志里会有来源 IP，与手动同步时完全一样；名单本身是公开数据，不含任何关于你的信息。**失败就整轮跳过**（两份名单同时成功才写盘，不会出现半新半旧），下个周期再试。
- 开关的状态存在 `chrome.storage.sync` 的布尔键里：`autoCheckGithub` / `autoCheckEdge` / `autoCheckChrome`（三枚「自动检查更新」）、`notifyGithub` / `notifyEdge` / `notifyChrome`（三枚「检查到更新时发送系统通知」）、`autoCloudUpdate`（云端名单）。**前六枚默认 `false`，只有云端那枚默认 `true`**；老版本升级后没有对应键时按默认值处理（旧键 `autoCheckUpdate` / `notifyOnUpdate` 不再读写）。「关于」页的「检查环境」按钮只读 `manifest.update_url`、扩展 ID 与 UA，判断「商店安装还是开发人员模式」「Chrome 还是 Edge」，**只打开与当前装法匹配的那一枚**「自动检查更新」（商店版对应它所属商店那一枚，开发人员模式对应 GitHub 那一枚），三枚通知开关一律不动。关掉开关时后台闹钟只是空转一次就返回，不产生任何网络请求，也没有残留的定时任务被删除——重新打开即刻恢复。**工具栏「新」字徽标**在扩展重载 / 浏览器重启后会自动按 `sfAutoUpdate` 里缓存的版本号重新点亮（纯本地读取，不联网）。
- 这两个周期都从扩展安装 / 浏览器启动后开始计时（分别延迟 2 分钟与 5 分钟首次执行），周期本身写在 `chrome.alarms` 里，由浏览器调度；浏览器关闭时不运行。手动点「从 GitHub 检查更新」「从云端更新名单」以及两条商店检查按钮的行为、请求目标与频率都不受这两个开关影响；商店检查按钮同样只调用 `chrome.runtime.requestUpdateCheck`，不经过任何第三方。

---

### 4.5 搜索结果页站点徽章与「上报此站点」（2026-12-25 新增）

- **只在本地判定**：扩展在已收录搜索引擎的结果页（Bing / Google / 百度 / 搜狗 / 360 搜索 / DuckDuckGo / Yandex / Yahoo / Ecosia / Startpage / Brave）读取结果条目的链接、展示 URL 与标题文本（不打开结果页、不抓取结果站点），按「本地名单 / 域名强仿冒 / 标题声称官网但主机非该品牌官网」给出只读徽章；白名单 / 黑名单 / 强证据之外的结果不显示徽章。读取的标题与链接只用于本次页面内的判定与展示，不写入存储、不上传。
- **徽章上的「上报此站点」**：第一次点击只展开本页面板，并对**该条结果的主机**自动发起一次既有的域名年龄（RDAP）与 ICP 备案查询（与 §3.1 同一接口、同一开关；只发送该结果的主机名 / 注册域，11 秒超时，不发送当前搜索词、标题或页面内容）。
- **二次点击才发送**：在面板里再次点「上报此站点」后，才把以下纯文本经与 §4.1② 相同的 Worker `/send`（同一 HMAC 签名与可选人机验证）发给作者：注册域、落地页路径（不含查询串 / hash）、信号结论（存在风险信号 / 存在可疑信号 / 暂未发现异常信号，不含内部名单键或事实码）、声称品牌（仅按本地官网映射表与内置品牌词表从结果标题匹配到的品牌 / 产品名，原始标题不保存、不上传）、域名年龄与备案查询结果（备案号与备案主体名称）；**不含**搜索结果标题、摘要、HTML、Cookie 或任何个人标识。不点第二次不会发送任何上报内容。
- **不新增**：无新增权限、无新增第三方、无新增请求目标、无新增本地存储键；结果标题与 URL 不落盘。

### 4.6 自动上报可疑站点（脱敏指纹，2026-12-29 新增；默认关闭）

- **默认关闭**：只有你在「检测拦截」页底部打开「自动上报可疑站点（脱敏指纹）」并保存设置后，扩展才会在候选页（带 `templateReport` 的页面）判定完成时把本地明细合并进本机 `storage.local.sfAutoReportStore`，并发送批次；关闭开关或点「清空本地记录」即停止并清除本机记录（已送达云端的批次不受影响）。
- **本地记录**：主机、落地路径（不含查询串）、品牌 / 厂商标识、下载目标主机，以及脱敏载荷 `sf-auto-1`；按主机 + 指纹 digest 聚合，最多 300 主机 × 每主机 5 个指纹，明细 14 天过期、发送收据 7 天，只存本机 `storage.local`。这些明细**不会原样上传**。
- **发送时机**：每天最多一个批次（24 小时 + 0~3 小时随机抖动；积压 ≥80 条且距上次 ≥1 小时可提前；失败按 1h / 6h / 24h 退避、最多 3 次），或你在「规则与名单 → 自动上报（本地记录）」点「立即上报一次」。
- **发什么（三态策略 `sf-rp-1` → `sf-auto-batch-1`，≤30 条 / ≤256 KB）**：只包含白名单中的 1 态与 2 态字段。**0 态永不离机**：`host`、`landing`、`brands`、`vendors`、`structuredData.publishers`、`fingerprint.generator`；1 态原样：上报类型、判定 / 分数 / 弱信号 / 理由码、结构指纹与模板哈希、CMS / 框架 / 品牌槽位布尔、token 集合、下载文件名模式（仅 ext / 长度桶 / 随机段）、入口审计计数与证据码计数、JSON-LD 类型 / 评分数、行为计数等；2 态（`entryAudit.hosts`、`structuredData.downloadHosts`、`scriptPaths` / `apiTemplates` / `redirectShape` 条目、`cdnSet.hosts`、`net.hosts`）改为逐项 64-bit 不可逆哈希列表（每组 ≤24 项），原值不上传；未登记字段默认按 0 态处理。批次另带扩展版本、日期、随机 `batchNonce` 与策略版本号。
- **传输与留存**：`POST https://api.silverfoxblocker.dpdns.org/auto-report`（既有 Worker 的同域新路径，不新增主机），复用反馈通道的 HMAC 密钥 `SECRET_DATA` 签名（`X-SF-Ts` / `X-SF-Sig`，签名串含路径），不发送 `X-API-Key`，不经过 Turnstile。Worker 递归检查，出现 0 态键名整批 `400 FORBIDDEN_FIELD` 拒收（仅按完整路径放行 1 态计数 `fingerprint.counts.brands`），通过后把批次原文写入 Cloudflare KV（`AUTO_REPORT_KV` 优先，回退 `RATE_LIMIT_KV` / `HEALTH` / `LIST_CACHE`）保留 90 天；按 IP 每日最多 10 批（`auto_rate_*` 24 小时过期）。**不发邮件、不调用 Brevo、不写数据库**；Cloudflare 调用日志记录请求时间、路径与来源 IP。

## 五、本地存储了什么

| 位置 | 内容 | 说明 |
|---|---|---|
| `chrome.storage.sync` | 开关、权重、灵敏度、自定义关键词、界面偏好、情报源配置 | 由**浏览器账号**同步机制决定是否跨设备同步，**不经过作者服务器**；卸载扩展后本机副本被清除 |
| `chrome.storage.sync` | VirusTotal / Google Safe Browsing / FoxAPI 的 API Key（均为 **AES-GCM 密文**，含随机 salt 与 IV） | 明文只在后台 Service Worker 内短暂解密，内容脚本拿不到；设置页只显示圆点掩码，不回显明文或密文。v1.6.1 及更早版本明文保存的 VT Key 会在打开一次设置页时自动加密迁移（迁移前后台仍兼容明文查询）。三者都只用于向对应服务鉴权，绝不发给作者 |
| `chrome.storage.local` | 防护统计（拦截/告警计数、近期记录）、OpenPhish 域名数组、PhishDestroy 域名文本、社区名单元数据、自动学习的下载黑名单（含在已判危页面上静态嗅探到的载荷域；共享对象存储只记桶级主机名）、连坐域名集合、自定义例外名单（exceptionDomains） | 仅本机 |
| `chrome.storage.local` | `sfBrandPool`：模板站 / 流量池灰名单（同域近 30 天宣称的互不相关品牌聚类） | 仅本机、**只存注册域 + 品牌/厂商标识 + 时间戳**（不含 URL / 路径 / 标题 / 文案）、不联网不上传、不参与域名级连坐与下载黑名单；30 天过期、上限 300 主机 |
| `chrome.storage.local` | `sfPartnerOfficial`（在线更新后的合作者官网名单）与 `sfPartnerOfficialMeta`（上次成功时间、名单版本、条数、最近错误与最近尝试时间） | 仅本机、不上传；名单来源为公开 JSON（域名数组）及随包快照；写入前经过日期 / 非空 / 作用域闸门与版本不降级校验，失败保留旧名单；关掉「本地官网快照」开关后自动更新不再抓取 |
| `chrome.storage.sync` | `autoReport.enabled`：可选自动上报开关（2026-12-29 起，默认 `false`） | 仅一个布尔值；关闭时不记录、不发请求 |
| `chrome.storage.local` | `sfAutoReportStore`：自动上报本地明细（主机、落地路径（不含查询串）、品牌 / 厂商标识、下载目标主机与 `sf-auto-1` 载荷；按主机 + 指纹 digest 聚合） | 仅在开启自动上报后写入；仅本机，**≤300 主机 × 每主机 5 个指纹**，明细 14 天过期、发送收据 7 天；批次只上传 1/2 态脱敏字段（见 §4.6），0 态字段永不离机；可随时「清空本地记录」 |
| 随包文件 `gray/template-sites.json` | 人工确认后的模板站 / 流量池灰名单（域名 + 版本日期） | 随扩展版本分发、只读本地；不联网拉取、不上传、不写存储，命中只作 warn 级提示 |
| `chrome.storage.local` | `sfDlUnattributed`：未被任何规则接住的高危下载诊断记录（URL、载荷主机、来源、判定等级、发起者扩展 id） | 仅本机、**最多 20 条**、不上传、不参与任何判定；用于事后定位「为什么没拦住」，随「清空统计」一并清除 |
| `chrome.storage.local` | 「每站首次确认」名单 `sfSiteFirstSeen`：注册域名 + 最近一次确认时间 | 仅本机。只用来决定「该站这次下载是否要先问一次」，**不含链接、文件名或访问记录**；180 天未再确认自动失效，最多保留 2000 条 |
| `chrome.storage.session` | 页面级下载授权、「强手势」时间戳（最多 12 条、只留 10 秒内的）、待确认下载队列（含那条下载的数字 id，用于「继续下载」时续传同一条）、本会话的危险标签页 | 存在浏览器的**会话存储**里，关闭浏览器即清空，不落盘、不跨设备、不上传 |
| `chrome.storage.local` | 自定义信任域名白名单 / 自定义恶意域名黑名单（2026-11-12 起以本地为准） | `storage.sync` 单键上限 8KB（约 550 个域名），超出会**静默写入失败**，故名单改存本地；体积小于 8KB 时仍镜像一份到 sync 以保留跨设备同步，超过则只存本机 |
| `chrome.storage.local` | `sfCloudWhite` / `sfCloudBlack`（云端名单快照）、`sfCloudListMeta`（同步时间、条数、被丢弃条目及原因）、自定义主题与背景 | 仅本机；由你手动同步产生，云端名单不含任何关于你的信息 |
| `chrome.storage.local` | `sfUpdatePopupDismissed`：旧版「稍后」记录（2026-11-29 起写入，同日晚起**不再写入也不再读取**） | 仅本机、只是一个版本字符串；旧值可留可删，不参与任何判定，不含时间、URL 或任何浏览信息 |
| `chrome.storage.local` | `sfAutoLastRunVer` / `sfAutoLastRunCloud`：上一轮自动检查 / 自动同步**成功**的毫秒时间戳（2026-11-29 晚起） | 仅本机两个数字；用于「浏览器启动时是否该补跑一次」的判断，不含任何浏览信息 |
| `chrome.storage.sync` | `notifyOnUpdate`：「检查到更新时发送系统通知」开关（2026-11-29 起，默认 `false`） | 仅一个布尔值；纯本地提醒，不发起任何请求 |
| `chrome.storage.local` | `sfNotifiedVersion`：已经弹过系统通知的版本号（2026-11-29 起） | 仅本机一个版本字符串；唯一用途是「同一版本不重复打扰」，不上传、不参与任何判定 |
| `chrome.storage.local` | `sfBehaviorProbe`：被动行为引擎的本地只读诊断（影子事实 id、去 `www.` 主机（≤80 字符）、计数、首末时间戳与采集统计：事件数 / 耗时 / 降级 / 截断）与可选 `sfBehaviorProbeOn` 采样开关 | 仅本机、**默认零写入**（仅出现影子命中 / 采集降级 / 截断时写入，最多 20 条影子记录、同签名 8 秒节流）；**不含 URL 路径 / query / 标题 / 表单值 / 正文**，不上传、不参与评分；开关为 true 时每页判定额外写一条性能采样 |
| IndexedDB（`sfLocalLists`） | 三份布隆过滤器位图：HaGeZi TIF（约 4.8 MB）、uBlock Badware（约 7 KB）、Dandelion Sprout（约 24 KB） | 仅本机；不含明文域名，离线无法还原名单 |
| 剪贴板 | 点击蓝奏云更新按钮时写入提取码 `2hxh`；点击「发送反馈到 GitHub Issue」/「发送反馈到 Gitee Issue」时写入该条反馈的标题与正文 | 由浏览器接管，扩展不回读 |
| 内存 | 名单 Set / 位图、评分缓存、情报查询缓存（10 分钟） | 关闭浏览器或 SW 回收即消失 |

**除第四节所述的用户主动提交外，我们收集什么：无。** 不收集浏览历史、书签、Cookie、表单输入、账号凭据，也不收集姓名、邮箱、电话等信息（联系方式一栏完全由你选填）。**唯一的例外是 IP**：点击反馈 / 名单上报时会随邮件与限流计数到达作者侧，云端名单同步与所有 Worker 请求也会在 Cloudflare 调用日志中留下来源 IP；详见第三、四、六节。

---

## 六、远程代码与服务端链路

本扩展**不加载任何远程脚本**。所有检测逻辑、规则与评分引擎都随安装包发布；网络请求只用于取回**数据**（域名清单、情报查询结果、RDAP / ICP 响应），不会 `eval` 或注入远程代码。云端名单在写入前会经过格式清洗（黑白名单都允许通配，但 `*` 不跨标签、TLD 位禁通配；通配与路径条目均不设条数上限），被丢弃的条目与原因在设置页可见。

`manifest.json` 的 CSP 为 `script-src 'self'; object-src 'self'; connect-src 'self' https:; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'`。**需要如实说明**：`connect-src` 允许连接任意 HTTPS 主机，并**没有**做域名级白名单；实际请求目标由代码内的固定清单决定，且默认关闭的项在未开启前不会请求。

服务端链路（由作者侧 Worker 发起）：
`api.github.com`（读取私有仓库的名单 JSON）、`gitee.com/api/v5`（GitHub 不可达时的私有镜像备源）、`api.brevo.com`（代发邮件）、Cloudflare KV（限流计数）与 Cloudflare 调用日志。Worker 不把反馈正文写入数据库；名单文件会在 KV 里缓存最多 24 小时（v1.14.9 起，仅为减少对上游的重复拉取，内容就是那份公开名单本身）。自动上报开启后，Worker 还会把收到的 `sf-auto-batch-1` 批次原样存入 Cloudflare KV（`AUTO_REPORT_KV` 优先，回退 `RATE_LIMIT_KV` / `HEALTH` / `LIST_CACHE`）保留 90 天，并写按 IP 的每日批次计数 `auto_rate_{IP}_{日期}`（24 小时过期），供后续离线聚类取用；不调用 Brevo、不写邮件、不进入数据库。这些内容会留存在邮件服务商与作者邮箱中。

---

## 七、第三方清单

| 第三方 | 用途 | 默认 |
|---|---|---|
| RDAP 注册局 / `rdap.org` | 域名年龄 | 开 |
| `uapis.cn`、`cn.apihz.cn` | ICP 备案核验 | 开（可关） |
| `site-directory-cache.pages.dev` | 合作者官网名单（本地官网快照）在线更新：每 15 天 GET 一次公开名单 JSON，不带任何本地数据 | 开（可在设置页关闭「本地官网快照」） |
| VirusTotal | 域名/URL 信誉 | 关 |
| abuse.ch（URLhaus） | 恶意 URL 情报 | 关 |
| NetAPI | 失陷情报 | 关 |
| Google Safe Browsing | 安全浏览判定 | 关 |
| 银狐防护云端名单（FoxAPI） | 云端官网/信任名单判据（不成横幅，只影响评分） | 关 |
| jsDelivr / GitHub Raw / gh-proxy 等镜像 | 社区名单分发 | 关 |
| Cloudflare（Worker） | 云端名单转发、反馈/名单上报邮件、可选自动上报批次接收与存储（KV 90 天）、限流与日志 | 自动上报需在设置中开启（默认关闭，见 §4.6）；其余为手动点击，**或每日自动同步一次**（「自动更新」开关，默认开启，可随时关闭；见 §4.4） |
| Cloudflare Turnstile（`challenges.cloudflare.com`） | 反馈/名单上报前的人机验证：挑战页加载其验证组件，Worker 调 `siteverify` 核对凭据。**只在你点击发送后发生，且不携带你填写的任何内容**；Cloudflare 会看到你的 IP 与常规请求头 | 服务端开启时生效（作者可关，关掉即退回纯签名） |
| GitHub（私有仓库 / Issues） | 云端名单内容源、公开反馈 | 需点击 |
| `kkgithub.com` / `bgithub.xyz` / `gh-proxy.com`（GitHub 镜像与反代） | 直连 `github.com` 不通时打开同一更新页；点「检查更新」时作为兜底通道读取版本号 | 需点击 |
| `gitee.com`（版本更新镜像、公开仓库加密快照） | 「前往 Gitee 查看更新」跳转；「检查更新」在前几级都不通时读取公开版本号；「从云端更新名单」在 GitHub 与公共反代全部失败时取 `Cloud/*.json.enc` 密文（仅本机解密） | 需点击 |
| Brevo | 代发反馈邮件 | 需点击 |
| Kaspersky / Malwarebytes / Dr.Web / 奇安信 / ESET / F-Secure / Sophos / Emsisoft / Microsoft / Trellix | 「银狐急救」与「其他急救工具」里的官方直链（KVRT / AdwCleaner / KRD / LiveDisk / 奇安信专杀 / ESET / F-Secure / HitmanPro / Emsisoft Emergency Kit / Microsoft Safety Scanner）；Microsoft Safety Scanner 会先读 `learn.microsoft.com` 的下载说明页取 64 位入口，Trellix Stinger 只在点击时打开 `www.trellix.com` 的条款页 | 需点击 |
| 360 / 火绒官方域名 | 急救工具版本探测与下载 | 需点击 |
| `www.ventoy.net` / `firpe.cn` / `free.drweb.cn` | 只给下载页的工具：点了在新标签页打开官网（扩展不下载文件） | 需点击（外链） |
| 蓝奏云 / 123 云盘 / 光牙盘 | 版本更新镜像、工具分享页 | 需点击（外链） |
| 爱发电 | 赞助入口 | 需点击（外链） |
| `dns.alidns.com` / `cloudflare-dns.com`（公共 DoH） | 反馈发送**失败后**的诊断：只查询反馈接口自己的域名是否可解析 | 需点击（仅失败路径） |

**不接入**任何广告、统计（Analytics）、崩溃上报、热更新、用户画像或遥测服务。

---

## 八、权限与用途

本扩展只申请 **7 项 API 权限 + 1 项主机权限**。原则很简单：**每一项权限都对应一个你能直接看到的功能，移除任何一项，对应的功能就会消失**；没有「先申请着、以后可能用」的权限。

### 8.1 API 权限

| 权限 | 用来做什么 | 为什么必须 | 不授予会怎样 |
|---|---|---|---|
| `storage` | `storage.sync`：设置、权重、自定义关键词、三个情报源 API Key（VirusTotal / GSB / FoxAPI，**AES-GCM 密文**）；`storage.local`：自定义黑白名单（默认本地，小体积镜像回 sync）、防护统计、云端名单快照、社区名单、下载黑名单、可选自动上报本地明细（`sfAutoReportStore`，仅开启后写入，见 §4.6）；`storage.sync` 另存 `autoReport.enabled`（默认 `false`）；`storage.session`：本会话内的危险标签页、页面级下载授权、「强手势」时间戳与待确认下载队列（关闭浏览器即清空） | MV3 的 Service Worker 空闲 30 秒即被回收，所有状态必须落到 storage；否则「记住你的每一次开关」无从实现 | 重启即恢复默认，名单与统计全部丢失 |
| `unlimitedStorage` | 云端名单镜像、社区名单（PhishDestroy 域名表、HaGeZi 布隆位图、uBlock / Dandelion 位图）、自定义背景 | 这些数据超过扩展默认配额；超限时 `storage.local.set` 会**静默失败**，用户会看到「同步成功但名单没变」 | 开启社区名单后可能写盘失败 |
| `downloads` | ① 命中黑名单 / 载荷特征时 `chrome.downloads.cancel` 真正阻断下载；② 命中分析闸门 / 每站首次确认时 `pause` 暂停、`resume` 续传**同一条**下载（v1.13.8 起，不再取消后重下）；③ 「银狐急救」中你点击工具时发起下载并指定文件名 | 仅靠页面提示拦不住已经开始的高危下载；急救工具也需要可信下载入口 | 只能提示、不能阻断；急救工具需自行去官网找 |
| `webNavigation` | 只在顶层框架 `onCommitted` 记录时序：页面开始加载即进入「检测中」，并把「危险页 → 新域名」串成跳转链 | 银狐常见「落地页再跳一次才自动下载」，只有导航事件能追上；等到 DOM 就绪已经晚了 | 瞬间自动下载漏拦、跳转链断裂 |
| `notifications` | 高风险网站 / 下载被拦时发系统原生通知 | 页面被立刻关闭、或命中发生在后台标签页时，页面内横幅看不到 | 只在页面内提示 |
| `alarms` | ① 四组每日更新任务（OpenPhish / PhishDestroy / HaGeZi / uBlock 与 Dandelion 两份 AdBlock 格式名单共用一组，合计覆盖 **5 份**社区黑名单）；② 「自动更新」云端名单的每 24 小时同步（默认开启，见 §4.4）；③ 「立即更新」的一次性任务 | MV3 不允许常驻定时器，`setInterval` 在 SW 回收后失效 | 社区名单无法自动更新，只能手动刷新 |
| `webRequest` | **只读、非阻塞**地监听真实导航的 302 跳转（`onBeforeRedirect`）做被动提前学习，以及被动兜底学习跳转端点；**不阻断、不改写、不注入请求头**（因此不需要 `webRequestBlocking`）；不再打开探测标签页 | 「同源跳转端点」的真实跳转目标要靠请求本身才能看到：`webNavigation` 只给顶层导航 | 「运行时取链」维度失效，端点后面的载荷域只能等它真正落地后才看得见 |

### 8.2 主机权限、可访问资源与 CSP

| 项目 | 用途 | 为什么必须 | 说明 |
|---|---|---|---|
| `host_permissions: <all_urls>` | ① 内容脚本在 `document_start` 注入所有 http / https 页面做实时检测与下载拦截；② 后台请求 RDAP / ICP / 情报源 / 名单 CDN / 工具官网；③ 扩展页面直接读取名单镜像（Gitee 的 raw 响应不带 CORS 头，靠主机权限才可读） | 银狐投放站每天更换域名，无法预先枚举；检测必须在**任意**站点现场完成，否则防护无意义 | 该权限本身**不产生任何请求**；所有外部请求的目标都在代码的固定清单里（见第七节），不会因为权限宽就四处连接 |
| `web_accessible_resources` | 页面内拦截浮层加载打包字体 `fonts/SmileySans-Oblique.woff2`；搜索结果页折叠条加载打包图标 `icons/icon48.png`；「关于」页读取 `sponsors.json` 鸣谢名单 | 浮层渲染在第三方页面里，字体必须允许该页面请求 | 只暴露打包内的静态文件，其中**不含任何用户数据** |
| `content_security_policy`（`extension_pages`） | `script-src 'self'`、`object-src 'self'`：禁止远程脚本与插件对象；`connect-src 'self' https:`：允许连接 HTTPS 接口 | 前者让「不执行远程代码」成为浏览器强制约束，而不只是口头承诺；后者是跨域读取公开接口所必需 | `connect-src` **未做域名白名单**，实际目标由代码固定清单决定；默认关闭的项在开启前一次都不会请求 |

### 8.3 未申请的敏感权限

`tabs`（`tabs.create` / `tabs.sendMessage` 不需要该权限，读取标签页 URL 由主机权限覆盖）、`cookies`、`history`、`bookmarks`、`declarativeNetRequest` / `webRequestBlocking`（不做全量网络拦截、不阻断或改写任何请求；`webRequest` 已申请，但只作**非阻塞**观察）、`scripting`（内容脚本由 manifest 静态声明）、`nativeMessaging`、`identity`、`management`、`clipboardRead`、`clipboardWrite`（复制提取码走 `navigator.clipboard.writeText`，扩展页面自带该能力）、`geolocation`、`downloads.open`、`proxy`。

### 8.4 数据分类声明（商店「是否收集用户数据」表单逐项）

| 数据类别 | 是否收集 | 说明 |
|---|---|---|
| 个人身份信息（姓名、邮箱、地址、电话） | **否** | 不建账号；只有你主动点「发送反馈到作者邮箱」时才可**自愿**填写一个联系方式，它随邮件发给作者，不进入任何数据库，也无从关联到你 |
| 健康 / 财务 / 支付信息 | **否** | 不涉及 |
| 身份验证信息（密码、凭据、Cookie） | **否** | 不读取、不存储、不上传；未申请 `cookies` 权限 |
| 个人通信（邮件、短信、聊天内容） | **否** | 不读取页面内的私信、邮件正文 |
| 位置信息 | **否** | 不申请地理定位；不使用 IP 反查位置 |
| 网页浏览历史 | **是（仅本机处理，不上传、不落盘）** | 只有读取**当前这一页**的 URL 与导航时序，才能判断它是不是「刚换域名就跑」的仿冒站；扩展**不写历史记录、不保存访问列表**，也不上传（RDAP / ICP 只发送当前页面的**域名**；VirusTotal / URLhaus / NetAPI / Google Safe Browsing / FoxAPI 发送当前页面的域名或 URL，且默认关闭）。商店表单勾选此项是在如实声明**访问范围**，与「是否外传」是两件事 |
| 用户活动（点击、滚动、鼠标轨迹） | **否** | 不埋点、不统计交互 |
| 网站内容（页面正文、超链接、内联脚本） | **是（仅本机处理，读完即弃）** | 评分需要读当前页的 DOM（下载入口、话术文本、内联脚本）；结果只留在内存，页面内容不进任何请求体、不落盘。**表单里输入的内容从不读取**（不申请 `clipboardRead`，也不监听输入事件取值） |
| 设备标识符 | **否** | 不生成、不读取设备指纹 |

**关于可选自动上报（默认关闭）**：开启后扩展按天发送的批次只含 §4.6 所述 1/2 态字段——不含 `host` / `landing` / `brands` / `vendors` / `structuredData.publishers` / `fingerprint.generator` 原文；2 态的主机 / 路径列表改为逐项 64-bit 不可逆哈希（不可还原）。上传的判定 / 分数 / 计数 / 哈希与布尔特征属于「网站内容 / 浏览历史」的本机派生特征，目的仅限安全检测与误报校准（Security / Fraud detection），不出售、不用于广告。不开启时无任何记录与请求。

**其余承诺**：不售卖、不出租、不共享用户数据；不用于广告、信贷、保险或信用评估；不接入任何第三方分析 / 崩溃上报 SDK。

### 8.5 商店审核用权限理由（可直接粘贴）

| Permission | Justification | 中文 |
|---|---|---|
| `storage` | Persists user settings, custom allow/block lists, statistics, the cloud-list snapshot, and the per-site first-download confirmation list (registrable domain + timestamp only); per-page download grants, gesture timestamps and pending downloads live in session storage and are cleared when the browser closes. MV3 service workers are terminated when idle, so state cannot live in memory. No personal data is stored off-device. | 保存设置、自定义名单、统计、云端名单快照与「每站首次确认」名单（仅注册域名 + 时间戳）；页面授权 / 手势 / 待确认下载存会话存储，关浏览器即清（MV3 后台会被回收，状态必须落盘） |
| `unlimitedStorage` | Blocklist data (≈140k domains plus a ~4.8 MB Bloom-filter bitmap) exceeds the default storage quota; without it, writes fail silently. | 社区黑名单体积超过默认配额，超限会静默写入失败 |
| `downloads` | Cancels high-risk downloads (`.exe`/`.msi` payloads) after local detection, and downloads cleanup tools from official vendor domains only when the user clicks. | 取消高危下载；仅在用户点击时从官方域名下载查杀工具 |
| `webNavigation` | Reads top-level navigation timing to detect a page as soon as it starts loading and to follow redirect chains; used only for local decisions. | 读取顶级导航时序，页面开始加载即检测并追踪跳转链，仅用于本地判定 |
| `notifications` | Shows a native warning when a risky page or download is blocked, in case the tab is closed or in the background. | 风险页 / 下载被拦时发系统通知，防止标签页已关闭或处于后台 |
| `alarms` | Schedules the daily refresh of the 5 optional community blocklists (4 alarm groups) and the 24-hour cloud-list sync (the "auto update" switch, on by default); MV3 service workers cannot keep timers. | 为可选的社区名单与云端名单安排每日更新（MV3 无法常驻定时器） |
| `webRequest` | Read-only, **non-blocking** observation (`onBeforeRequest`, no `webRequestBlocking`) of the single hidden probe tab the extension opens on an already-blocked page, to see which domain a same-origin download redirect endpoint finally lands on. It never blocks, rewrites, or injects headers, and no third-party request is added: the probe loads the page own endpoint, exactly as if the user had clicked it. Can be disabled entirely in Settings → Behavior. | 只读、非阻塞地观察扩展自己开的取链探测标签页，看同源跳转端点最终落到哪个域名；不阻断、不改写、不注入请求头，也不新增第三方 |
| `host_permissions: <all_urls>` | The content script must analyze any http(s) page the user opens, because phishing domains rotate daily and cannot be enumerated in advance. The permission also lets the extension read public blocklist endpoints that do not send CORS headers. No requests are made because of the permission alone. | 内容脚本需在任意页面实时检测（投放域名每天更换、无法预先枚举），并读取不带 CORS 头的公开名单；权限本身不产生任何请求 |
| `web_accessible_resources` | Exposes a bundled font (used by the in-page warning overlay), a bundled icon (used by the folded search-result row) and a static credits JSON to pages; no user data. | 仅暴露打包内的字体与静态鸣谢文件，不含用户数据 |
| `content_security_policy` | Enforces `script-src 'self'` / `object-src 'self'` (no remote code) and allows HTTPS connections required by the documented endpoints. | 强制不加载远程代码，并允许访问文档中列出的 HTTPS 接口 |

### 8.6 商店「Privacy practices」问卷口径（与本文逐项对应）

后台问卷与隐私政策页会被交叉核对，两边必须说的是同一件事。下表就是本文推导出的答案，未来任何一项发生变化，先改这里再改后台。

| 问卷项 | 应填 | 依据 |
|---|---|---|
| Single purpose（单一用途） | 拦截银狐投放站及其下载入口：本地启发式评分 + 名单比对 | 全文 |
| 是否使用 / 收集 **Web history** | **是** —— 用途 Security / Fraud detection；仅本机处理，不出售、不用于其他用途 | 3.1、8.4 |
| 是否使用 / 收集 **Website content** | **是** —— 用途 Security / Fraud detection；本机读取、评分后丢弃 | 二、8.4 |
| 其余类别（身份、健康、财务、鉴权、通信、位置、用户活动、设备标识） | **否** | 8.4 |
| 是否**出售**给第三方 | **否**，从不出售、出租或为对价共享 | 8.4、七 |
| 是否为**与单一用途无关**的目的转交第三方 | **否** —— 只限 3.2 / 3.3 / 七 列出的查询，其目的只有「给当前页打分」或「取名单」，且多项默认关闭 | 三、七 |
| 是否用于判定**信用/放贷** | **否** | 8.4 |
| 是否用于广告、画像、统计 | **否**，未集成任何广告 / 分析 / 遥测 / 崩溃上报 | 一、七 |
| Remote code（远程代码） | **否** —— 不加载、不执行任何远程脚本，`script-src 'self'` 由浏览器强制；网络响应只有名单数据与查询结果。Turnstile 验证页是它自己源里的普通网页，扩展只通过 `postMessage` 收到一个 token 字符串 | 六 |
| 主机权限理由 | `<all_urls>`：投放域名每天更换、无法预先枚举；该权限本身不产生任何请求 | 8.2、8.5 |
| 逐项权限理由 | 直接粘贴 8.5 表格，一项一行 | 8.5 |
| 可选自动上报（默认关） | 用户开启后每天最多 1 个脱敏批次到既有 Worker 的 `/auto-report`（仅 1/2 态字段，0 态域名 / 路径 / 品牌 / 厂商 / 发布者 / generator 原文不离机；2 态主机 / 路径为逐项哈希；KV 90 天） | §4.6、§5、七 |

两点必须主动向审核说明，因为它们是「口径不一致」最常见的触发点：

- 扩展**确实**会向第三方发起请求，这些请求**确实**会带上当前页面的域名或 URL —— 3.1、3.2、七 与本节都写明了。它**没有**做的是：建立画像、保存访问列表、或发送页面正文 / Cookie / 表单内容 / 任何标识符。
- 一边跑全站内容脚本、一边在表单里声明「不收集任何数据」，正是被判定为虚假陈述的组合。本文按「访问了哪两类、为什么必须访问」如实声明，并在 8.4 说明「访问」与「收集留存」的区别。


---

## 九、你的控制权

- 随时用工具栏弹窗关闭整体防护；「检测维度」里单独关闭 ICP 核验等会联网的检测项。
- 威胁情报 API 与社区黑名单默认关闭，不开启即不会产生对应请求；社区名单还有一道总开关，关闭后后台不加载、不更新、不比对并释放内存。
- **云端名单：手动点击，或由默认开启的每日同步**。「关于」页的「自动更新」开关默认开启，每 24 小时同步一次（§4.4）；**把它关掉**，就变成只有你点「从云端更新名单」时才会同步。已同步的快照可随卸载扩展一并清除。
- **名单上报与反馈都是手动按钮**：不会主动上传任何文字；反馈可不填联系方式，也可改用公开的 GitHub Issue。
- 清空本地统计、删除白名单/黑名单、卸载扩展即清空本机数据；`storage.sync` 的跨设备副本由你的浏览器账号管理。
- 工具下载与网盘外链均需要主动点击。
- **自动上报默认关闭**：在「检测拦截」页底部开关随时可关；「规则与名单 → 自动上报（本地记录）」可查看待发数量、点「立即上报一次」或「清空本地记录」。关闭后不再记录、不再发请求。

---

## 十、儿童

本扩展不面向儿童，也不会收集儿童信息。

---

## 十一、政策变更

功能（尤其是联网功能）变化时会同步更新本文件与 `README.md` 的「网络请求清单」。重大变更会在扩展「关于」页与本文件中标注生效日期与适用版本。

---

## English Summary

**SilverFoxBlocker v4.28.16** adds optional automatic reporting (off by default). When you enable "Auto-report suspicious sites (sanitized fingerprint)" at the bottom of Detection and blocking, candidate pages keep local details in `storage.local.sfAutoReportStore` (host, landing path without query, brands/vendors, target hosts and the sanitized `sf-auto-1` payload; aggregated by host + fingerprint digest, ≤300 hosts × 5 fingerprints, 14-day record expiry, 7-day send receipts) and at most one batch per day (24 h + 0–3 h jitter, early flush at ≥80 pending items and ≥1 h since the last send, retries after 1/6/24 h up to 3 attempts; "Report now" sends immediately) is POSTed to the existing Worker on the same host at `/auto-report`, HMAC-SHA256 signed with the same `SECRET_DATA` (signature includes the path). Batches (`sf-auto-batch-1`, ≤30 items / ≤256 KB) are built only from state-1/2 fields of policy `sf-rp-1`: state-0 fields (`host`, `landing`, `brands`, `vendors`, `structuredData.publishers`, `fingerprint.generator`) never leave the device; state-2 host/path lists become per-item 64-bit one-way hash lists (≤24 per group); state-1 carries verdict/score/reason codes, fingerprint and template hashes, CMS/framework/brand-slot booleans, token sets, filename pattern (ext / length bucket / random segment only), entry and behaviour counts. The Worker rejects any state-0 key with `400 FORBIDDEN_FIELD` (exempting only the state-1 count `fingerprint.counts.brands` by full path), stores accepted batches in Cloudflare KV (`AUTO_REPORT_KV` first, else existing KV) for 90 days with ≤10 batches per IP per day, and sends no e-mail (no Brevo, no database). Also fixes: the options/content `DEFAULTS` key whitelists missing `autoReport` (switch reset after reload and no records), the false `FORBIDDEN_FIELD` rejection, the `ejinshan.net` "Analyzing" hang caused by a block-scoped `_makeTemplateReport`, and bear20's indistinguishable download buttons. No new permissions (still 7 APIs + `<all_urls>`), no new third parties, no new request-target host; two local storage keys are added (`sfAutoReportStore`, `autoReport.enabled`); nothing is recorded or sent unless you enable it.

**v4.27.16** adds structural fingerprints and tiered manual reports: the `sf-fp-4` fingerprint now folds DOM / class / generator / template (CMS/framework and brand-slot booleans) / resource-network / entry-audit components into its digest, and the popup site report adds entry target hostnames (hosts only), entry evidence-code and label-category counts, rule fact codes, a JSON-LD summary, a behaviour counter summary and the fingerprint summary; the report label follows the verdict (danger → "Report suspected false positive", safe weak-signal candidates with brand claim + download entry → "Report suspected missed detection" with weak-signal codes, warn → "Report this site") and is still sent only after preview and an explicit second confirmation. Feedback bodies are capped at 3000 characters; cloud gray-list counts/versions are included in the options status line and re-check banner in blocklist → gray list → allowlist order. It fixes the 100-point total cap when the partner list adds +45 (reason weights now always add up to the score) and clears dimming styles copied by page `clone()` (e.g. 91danji high-speed download copies). No new permissions (still 7 APIs + `<all_urls>`), third parties, request targets, local storage keys or automatic reporting/network behaviour; manual reports (through the existing feedback Worker `/send`) add the fields above and never include titles, HTML, body text, query values, cookies, file names or persistent identifiers.
The previous release (2.19.13) was a UI-only release: a note beside every row of "Rescue & tools", the "Emergency playbooks" note moved between the box and the card, the rescue cards back in their original order, and playbook pages that now follow the extension's light/dark setting. The new `ui/plans/theme.js` ships inside the package and only reads `localStorage`; the toggle on those pages writes a page-local `localStorage` key and never changes the extension setting. **No new permission, third party, network request, uploaded field or stored key** beyond that page-local key.

**SilverFoxBlocker v4.28.16** runs all detection, scoring, list matching and blocking **on your device**. There are no accounts, no analytics, no telemetry, and no upload of browsing history, cookies, credentials or page content.

**Built-in list data fix (v1.14.10):** one entry in the built-in "correct official site" table (Seewo / EasiNote) had its columns misaligned (a domain written into the brand-word column, the site column left empty), so it was dropped at load and the console showed an empty warning on every page. It is now merged with the existing Seewo entry (three sites) and empty values are skipped silently instead of being logged. Local list data and one console message only: **no permission, third-party, request, uploaded field or storage key is added or changed**, and detection results are unchanged.
**Version alignment (v1.14.9):** that release only aligned the version number with `manifest.json` (`1.13.15` → `1.14.9`). Permissions, third parties, network requests, uploaded fields and stored keys are unchanged.

**Download-gate hardening (v1.13.9):** the allow-list entry created when you press \"continue\" is no longer keyed by the full URL for the whole session; it is normalized to `host + path`, expires after 10 minutes, and is bound to the tab that approved it (in-memory only, never persisted). Downloads whose URL is a `blob:` / `data:` URI are now classified by MIME type and suggested filename as well, so a `fetch → blob → a.click()` package can no longer lose its "high-risk" status; no file content is read. After cancelling, the entry state is re-checked, and if a native download manager already grabbed it the UI no longer claims it was blocked. One new local key, `sfDlUnattributed`, stores up to 20 diagnostic records of high-risk downloads that no rule caught (URL, payload host, source, verdict level, initiator extension id) — local only, never uploaded, never used for any decision, cleared together with the counters.. Three local scoring false positives were also fixed (the `.msi` file extension being read as a brand word, the path segment `android` being read as a brand word, and the generic noun `office` taking part in the "brand + filler" concatenation test); these only change local decision rules — no new data collection, request or storage; and a failed "send feedback by email / report list" now performs one extra `HEAD` probe to the same endpoint (to tell "network unreachable" apart from "blocked by CORS"), which only happens after a failure, carries no body and targets no new host. The failure message shows your local extension ID on the settings page only - it is never sent anywhere. **Soft fallback (v1.14.9):** if the human-check widget cannot load (e.g. your network cannot reach `challenges.cloudflare.com`), feedback can still be sent through a degraded channel limited to 3 submissions per IP per day (configurable by the maintainer, max 60). No new request, no new data field: the only difference is a boolean `turnstileFallback: true` in the request body, and the server logs that the fallback was used. The maintainer can switch back to strict mode (`TURNSTILE_ENFORCE = "strict"`), in which case such submissions are rejected as before. **Human check (Turnstile, v1.14.9):** when the maintainer enables it server-side, "send feedback / report list" now requires a Cloudflare Turnstile challenge. After you click send, the extension first tries the normal signed request; if the Worker answers `TURNSTILE_REQUIRED`, it embeds a tiny page served by the Worker itself (`GET /challenge`, same origin as the feedback endpoint) in an iframe. That page loads Cloudflare's official widget and, once you pass it, hands a one-time token back via `postMessage`; the extension then adds that token to the request body and signs it again. Cloudflare therefore sees your IP and ordinary request headers (exactly as on any Turnstile-protected site) but **never the text you typed** - the feedback body is only sent afterwards, by the extension, directly to the Worker. The token is single-use, expires after 5 minutes, is not stored, and never appears in the email body or logs. The challenge page is created only after you click send and is removed as soon as it succeeds or fails; if the maintainer does not configure it, this step does not exist at all. **Feedback authentication (v1.14.9):** the feedback endpoint no longer identifies the extension by Origin / extension ID; each request carries an HMAC-SHA256 signature (`X-SF-Sig`) over "path + timestamp + body" plus the timestamp itself (`X-SF-Ts`), and the Worker verifies it against `SECRET_DATA`, a server-side Cloudflare Secret, within a ±5 minute window. The shared key ships inside the extension package and is readable by anyone who unzips it (same nature as the bundled cloud-list API key) - it contains no user data and is not a secret you need to guard; it only prevents scripts and web pages that lack the key from calling the endpoint. What is sent, when it is sent, and where it goes are all unchanged. **Failure-diagnostic copy (v1.14.9):** the failure message of "send feedback / report list" now follows a fixed layout (four lines for network failures, two for HTTP errors, including your local extension ID, shown on the settings page only). On the same failure path, at most one public DNS-over-HTTPS lookup (`dns.alidns.com`, falling back to `cloudflare-dns.com`, 2.5 s each) is performed to tell "DNS resolution failed" apart from "resolved but the connection is blocked"; it is sent **only after the main request failed and a same-origin `HEAD` probe also failed**, it queries **only the feedback endpoint's own hostname** (never any site you visit), carries no cookies and no identifier, and is never stored. The server-side CORS allow-list (Cloudflare Worker, not the extension) now supports `*` wildcards and allows any `chrome-extension://` origin by default; rejected 403 responses echo `Access-Control-Allow-Origin` (plus `Vary`) but still return no list data.

**Download gating (v1.13.8):** when a download is held by the analysis gate or by the first-executable-per-site confirmation, the extension now **pauses that very download** with `chrome.downloads.pause()` and resumes it with `resume()` when you press "continue" — it no longer cancels and re-issues the request through `chrome.downloads.download()`. This only flips a state bit on an existing entry in the browser's download list: no file content is read, no new file is written, and no new request is made. The pending-confirmation queue (session storage, cleared when the browser closes) additionally records the numeric download id of that entry — same key as before, no new storage item. Two new in-page notices ("already taken over by a download manager", "check passed, download resumed") and two buttons on the system notification are generated locally and never leave the device. No permission, no third party and no new network request was added.

**Community blocklists (v1.13.7):** the five "update now" buttons in Settings → Community-maintained local blocklists now first persist the toggles of that very section (master switch + five per-list switches + the HaGeZi variant — six keys that already exist in your settings) into `chrome.storage.sync`, then start the fetch. It is the same write as pressing "Save settings", but limited to those six keys: allowlists, custom lists, scoring weights and appearance are untouched, nothing new is stored, nothing is uploaded, and no request is made unless you press one of those buttons.

**Automatic requests (on by default, disableable):** registrable domain → public RDAP servers (domain age); domain → public ICP lookup services (`uapis.cn`, `cn.apihz.cn`); limited reads of resources already referenced by the page you are visiting for download discovery. Any list hit short-circuits these lookups. The partner official-domain list (local partner snapshot) refreshes itself every 15 days from `site-directory-cache.pages.dev/official-domains.json` with a plain GET — no cookies, local data or identifiers are attached; any failure keeps the previous list; switchable off in Settings.

**Download handling (v1.10.x, updated v1.13.8):** high-risk files (`.exe`/`.msi`/`.zip`/`.dmg` and cloud-disk share links) are **not** exempted by allowlists any more. A download that starts without a matching user gesture is paused and a small non-blocking bar offers "keep blocked / continue"; one confirmation authorizes the rest of that page (revoked on navigation or reload), and the **first** executable download from each site must be confirmed once (registrable domain + timestamp kept locally, 180-day expiry, ≤2,000 entries, never uploaded; declining does not record it). Page grants, gesture timestamps and pending downloads live in `chrome.storage.session` and are cleared when the browser closes. When a download is allowed as user intent, a 10-second dismissible notice appears in the bottom-left corner. After a **safe** verdict, previously held downloads are **resumed in place** (the same entry continues downloading; nothing is re-requested); if the verdict is `danger` they are cancelled and erased; if the check times out they stay paused so you can resume or delete them yourself in the download list. Since v1.13.8 the hold is a pause, not a cancel — see the paragraph above. The resolver-follow probe (dangerous pages only) now has an explicit on/off switch (Settings → Behavior, on by default).

**Domain-spoofing scoring (v1.13.6):** spoof detection now runs two independent lines — exact matching (segment / substring / edit distance / de-hyphenation) and a variant line (letter-set anagrams, brand word plus 2–3 non-affix letters, brand split by hyphens and re-joined), the higher-scoring line wins and the other is skipped. A digit-lookalike rule treats digits in a hostname as alternative readings of letters (`1` → `l` or `i`, `5` → `s`, `3` → `e`, …) and only fires when the label has the same length as the brand word and every non-digit position matches exactly. Four existing defects were fixed along the way (homoglyph folding swallowing digits, a strict comparison when stripping affixes, edit-distance guards that dropped 23% of one-character variants, and token-joining false positives on "brand + site-nature word" hosts). Everything reads only the hostname and page data the content script already collects — no new request, no new storage key, no new permission. A generic-abbreviation rule now exempts bare hostnames that consist solely of an industry abbreviation (e.g. erp.com). The ICP lookup parser was also adapted to an upstream API change ("no record" now comes back as HTTP 404 instead of a 200 message) and to very different response times (about 200 ms when a record exists, 8-10 s when it does not): the two existing endpoints are now queried concurrently and an authoritative answer may arrive after the first verdict. It still talks to the same two public endpoints and stores nothing new.

**Detection scoring (v1.12.6, unchanged):** eight additional local heuristics target lure-download and greyware-promotion pages — placeholder "download" buttons, a single scripted download endpoint reused by every button, one archive offered as the "Windows / Mac / Android" build, `href` values rewritten at runtime, a spoofed brand claiming to be "official", a malformed ICP licence number shown in the footer, references to known blackhat infrastructure, and anti-devtools scripts. All of them read only what the content script already collects from the page you are on (DOM, anchor `href` and text, inline script text, the licence string displayed in the footer). No new request, no new storage key, no new permission.

**Lists and exceptions (v1.11.6, unchanged in v1.12.6):** beyond the six local lists (cloud / builtin / custom, each with a block and an allow side), three "exception" layers can override blocklists: **cloud exceptions** arrive as the `exceptions` field inside the same `whitelist.json` you already fetch only when you click "update from cloud" (plain domain strings, no new request), **builtin exceptions** ship inside the extension, and **your own exceptions** are typed into the options page and kept in `chrome.storage.local` (`exceptionDomains`) — never uploaded. Your own exceptions override only your own blocklist, never the cloud or builtin ones. No new permissions, no new network requests, no new data collection.

**Optional requests (off by default):** VirusTotal receives base64url domain/URL IDs; Google Safe Browsing receives the **full page URL** (v4 Lookup); FoxAPI receives the **domain**. All three use your own API key, stored **only as AES-GCM ciphertext** (`v1.salt.iv.ciphertext`); plaintext exists only briefly inside the background service worker, never in storage or page scripts. FoxAPI results never render a banner — they only adjust the local score (`official:false` adds 45 points), and calls are throttled to 1/second with a 10-minute per-domain cache. URLhaus receives domain + page URL; NetAPI receives the domain; community blocklists (OpenPhish, PhishDestroy, HaGeZi TIF, uBlock Origin Badware risks, Dandelion Sprout Anti-Malware) are downloaded as one-way GETs from jsDelivr/GitHub mirrors; the two AdBlock-format lists are reduced to `||domain^` host rules only — IPs, paths, regexes, cosmetic and exception rules are discarded and never executed. VT keys saved as plaintext by older versions are automatically re-encrypted once you open the options page; until then the background still accepts them.

**Author-maintained cloud allow/block lists:** two triggers, one request set — clicking "从云端更新名单", or the About-page "auto update" switch (ON by default, every 24 hours; section 4.4). Either way, three GETs are sent to our Cloudflare Worker (`api.silverfoxblocker.dpdns.org/list?type=white|black|gray`) with a bundled read-only `X-API-Key`. Nothing about you or your device is uploaded. The Worker reads `whitelist.json` / `blacklist.json` from a private GitHub repository (falling back to a private Gitee mirror if GitHub is unreachable, server-side only) and returns plain domain strings, which are validated and stored locally in `chrome.storage.local` (`sfCloudWhite`, `sfCloudBlack`, `sfCloudGray`, `sfCloudListMeta`).

**User-initiated uploads:** posting feedback, or clicking "发送白/黑名单到作者邮箱", sends only the text you typed (feedback body + optional contact, or just your domain list; 3000-character cap) to the same Worker, which emails it to the author via Brevo. Those emails include the source **IP**; a Cloudflare KV key (`rate_limit_{IP}_{date}`, 60/day, 24h TTL) is used for rate limiting. Feedback text is not stored in a database, but it is retained by the mail provider and the author's mailbox. Browsing history, page URLs, settings, API keys and statistics are never included. Site reports ("Report this site" in the popup, or on a search-result badge after opening its panel and clicking a second time) send only the site fields described in 4.1 / 4.4 — never search-result titles, snippets, HTML or cookies. The popup chooses the report label from the page verdict: "Report suspected false positive" on danger pages, "Report suspected missed detection" only on safe weak-signal candidate pages (brand claim + download entry), and "Report this site" on warn pages; the report text starts with a "Report type" line and suspected missed-detection reports add the weak-signal codes brand_claim / download_entry. The manual site report from the popup (only after preview and an explicit second confirmation) additionally includes: download-entry target hostnames (hosts only, no paths or query strings), entry evidence-code and entry-label category counts, internal rule fact codes that fired, a JSON-LD structured-data summary (types, publisher/author claims, download target hosts, rating count), a passive behaviour counter summary (event count, DOM-added count, baseline links and download entries, truncated/degraded flags), and a locally derived structural fingerprint summary (schema sf-fp-4: DOM skeleton tag-sequence hash, DOM node count/max depth/tag histogram, hashed class tokens, meta generator (presence/hash, CMS/framework boolean flags), brand-slot booleans (whether the brand name appears in title/heading/logo/button/JSON-LD; booleans only, never the brand name), normalised script and API path templates (hash segments in file names normalised to :hex), normalised semantic token sets for scripts / API / download entries (max 32 each), download file-name patterns only (ext / length bucket / random-segment flag; never the real file name), downloader redirect shape, CDN/static host set, resource-host categories (hostnames only) with server redirect count, and structural counts). All of it comes from in-memory data of that page analysis; it contains no title, HTML, body text, inline script source, query values, cookies, file names or personal identifiers, is never sent automatically, and adds no permission, third party, request target or local storage key. Do not click these buttons if you do not want to share that content.

**Automatic requests since 2026-11-28 (revised 2026-12-04):** the About page now has **one switch per release channel** — auto check and notify, for GitHub, Microsoft Edge Add-ons and Chrome Web Store (six switches, all **OFF by default**) — plus the cloud allow/block list sync switch, which is **ON by default** (every 24 hours). When enabled, the update check asks the channel this copy was installed from: a store build (manifest carries `update_url`, or the extension ID is the store listing ID) calls the browser-native `chrome.runtime.requestUpdateCheck`, so the browser itself asks its own store and the extension sends no request at all; a developer-mode build reads the public release tag from `api.github.com` every 6 hours. "Auto check for updates" reads the public release tag from `api.github.com` every 6 hours (no payload, no local data, no installer download; a "新" badge on the toolbar icon, one line on the About page, and an in-page "new version" dialog shared with the manual check button when a newer tag exists; dismissing it now stores nothing — the dismissal is kept in memory for the current page load only, so a refresh or a newly opened settings tab will offer the update again until you actually update); on browser startup a catch-up run happens when the last successful check is older than 90% of the period, and opening the settings page sends an internal "is it due?" message to the same gate (no network request unless due) while showing a short local "checking for updates…" bar with a mouse-only shield. "Auto update cloud lists" pulls the same two public lists from `api.silverfoxblocker.dpdns.org/list` every 24 hours and stores them locally (the built-in list API key is sent, no user data; both lists must succeed or nothing is written). Turning either switch off stops its requests immediately; the boolean flags live in `chrome.storage.sync` as `autoCheckUpdate` / `autoCloudUpdate`. **A third, OFF-by-default switch since 2026-11-29** ("send a system notification when an update is found", `storage.sync.notifyOnUpdate`) only controls a local `chrome.notifications` toast — no request, no upload, no new permission; the same version is announced at most once (`storage.local.sfNotifiedVersion`), and clicking it merely opens the local About page.

**Other user-initiated requests:** the version-row "从 GitHub 检查更新" button reads only the public latest tag — first from `github.com/…/releases/latest` (via the post-redirect URL), then `api.github.com`, then the `gh-proxy.com` mirror — and compares it locally; nothing is uploaded and no installer is downloaded. Also rescue-tool downloads from 360 / Huorong / Kaspersky / Malwarebytes / Dr.Web / Qianxin / ESET / F-Secure / Sophos / Emsisoft official hosts (the twelve-tool "other rescue tools" page uses fixed official links for eight of them — the Microsoft Safety Scanner entry is first read from `learn.microsoft.com` and its `go.microsoft.com` LinkId redirect is followed, so the file itself comes from `definitionupdates.microsoft.com` (the 32-bit link is the same version with `arch=x86`), and Trellix Stinger downloads straight from `downloadcenter.trellix.com`; Ventoy, FirPE and Dr.Web CureIt! only offer a download page, so clicking opens their site in a new tab and the extension downloads nothing), plus ordinary external links (Lanzou update mirror with a clipboard-copied extraction code, SoftcnKiller share page, SilverFoxCleaner share page, 123pan, GitHub, GitHub Issues, Afdian) opened in new tabs without injected parameters.

**Local storage:** settings and custom lists in `chrome.storage.sync` (browser-account sync only, never via our servers), including the three API keys (VirusTotal, Google Safe Browsing, FoxAPI) as AES-GCM ciphertext; statistics, downloaded lists, cloud-list snapshot and metadata, the optional partner-list snapshot cache (`sfPartnerOfficial`), its update-status object (`sfPartnerOfficialMeta`), plus the per-site first-download confirmation list and the zero-write-by-default behavior diagnostic (`sfBehaviorProbe` + optional `sfBehaviorProbeOn` sampling flag), in `chrome.storage.local`; HaGeZi's Bloom-filter bitmap (~4.8 MB) plus two much smaller bitmaps for the uBlock and Dandelion lists in IndexedDB. No remote code is loaded; the MV3 CSP is `script-src 'self'; object-src 'self'; connect-src 'self' https:` — note that `connect-src` **allows any HTTPS host** rather than a domain allowlist, so actual destinations are governed by the fixed list in code.

**Permissions.** The extension requests only `storage`, `unlimitedStorage`, `downloads`, `webNavigation`, `notifications`, `alarms`, `webRequest` (read-only, non-blocking observation of the extension own probe tab) and `<all_urls>` — nothing else (no `cookies`, `history`, `tabs`, `bookmarks`, `declarativeNetRequest`/`webRequestBlocking`, `scripting`, `nativeMessaging`). Each permission maps to a user-visible feature: persisting settings and lists; storing blocklists that exceed the default quota; cancelling malicious downloads and pausing/resuming the same entry while a verdict is pending; reading top-level navigation timing; showing a native warning; scheduling the daily community-list refresh and the 24-hour cloud-list sync; and injecting the detection content script into any http(s) page (required because phishing domains are rotated daily). A ready-to-paste justification for every permission is in section 8.5 above.

**Data categories.** Nothing is transmitted off the device except the documented lookups. Because the content script does read the current page URL, its navigation timing and its DOM in order to score it, the store form discloses **Web history** and **Website content** as processed locally (never stored as a history list, never uploaded, discarded right after scoring). The extension does **not** collect personal identity, health, financial, authentication, communications, location, user activity or device identifiers; it does not sell, rent or share data, and does not use it for advertising, credit or insurance. The only user-supplied content is text you explicitly submit via the feedback / list-report buttons, which is emailed to the author and not stored in a database. No ads, analytics, crash reporting or telemetry.

For questions, use the in-extension feedback form or open an issue on GitHub or Gitee.

---

# English Version (full policy)

**SilverFoxBlocker v4.28.16**

Effective date: 2026-12-30 · v4.28.16 adds optional automatic reporting (off by default): enabling "Auto-report suspicious sites (sanitized fingerprint)" keeps local candidate records in `storage.local.sfAutoReportStore` (host, landing path without query, brands/vendors, target hosts and the sanitized `sf-auto-1` payload; up to 300 hosts × 5 fingerprints; 14-day records, 7-day receipts; switch `storage.sync.autoReport.enabled`, default `false`) and sends at most one batch per day (24 h + 0–3 h jitter; early flush with ≥80 pending items and ≥1 h since the last send; retries 1/6/24 h, max 3; or "Report now") to the existing Worker on the same host at `/auto-report`, HMAC-SHA256 signed with `SECRET_DATA` (no `X-API-Key`, no Turnstile). Batches (`sf-auto-batch-1`, ≤30 items / ≤256 KB) contain only state-1/2 fields of policy `sf-rp-1`: state-0 `host` / `landing` / `brands` / `vendors` / `structuredData.publishers` / `fingerprint.generator` never leave the device; state-2 host/path lists are replaced by per-item 64-bit one-way hashes (≤24 per group); state 1 carries verdict/score/reason codes, fingerprint and template hashes, CMS/framework/brand-slot booleans, token sets, filename pattern and counts. The Worker rejects any state-0 key (`400 FORBIDDEN_FIELD`, exempting only state-1 `fingerprint.counts.brands` by full path), stores accepted batches in Cloudflare KV for 90 days (≤10 batches/day/IP, `auto_rate_*` 24 h), and sends no e-mail (no Brevo, no database). Also fixes the options/content `DEFAULTS` key whitelist missing `autoReport`, the false `FORBIDDEN_FIELD`, the `ejinshan.net` analysis hang and bear20's download-button classification. No new permissions (still 7 APIs + `<all_urls>`), no new third parties or request-target hosts; two local storage keys added (`sfAutoReportStore`, `autoReport.enabled`). Previous: v4.27.16 adds structural fingerprints and tiered manual reports: `sf-fp-4` folds DOM / class / generator / template (CMS/framework and brand-slot booleans) / resource-network / entry-audit components into its digest, and the popup site report adds entry target hostnames (hosts only), entry evidence-code and label-category counts, rule fact codes, a JSON-LD summary, a behaviour counter summary and the fingerprint summary; the report label follows the verdict (danger → "Report suspected false positive"; safe weak-signal candidates with brand claim + download entry → "Report suspected missed detection" with weak-signal codes; warn → "Report this site"), always after preview and an explicit second confirmation. Feedback bodies are capped at 3000 characters; cloud gray-list counts/versions appear in the options status line and re-check banner in blocklist → gray list → allowlist order. It fixes the 100-point total cap for the partner-list +45 penalty (reason weights add up to the score) and clears dimming styles copied by page `clone()`. No new permissions (still 7 APIs + `<all_urls>`), third parties, request targets, local storage keys or automatic reporting/network behaviour; manual reports add the fields above and never include titles, HTML, body text, query values, cookies, file names or persistent identifiers.
The previous release (2.19.13) was a UI-only release (a note beside every row of "Rescue & tools", the playbook note moved between the box and the card, reordered rescue cards, and playbooks that follow the extension's light/dark setting — the new `ui/plans/theme.js` ships in the package, only reads `localStorage` and makes no request). **No new permission, third party, network request or stored key** beyond the page-local `sfPlansTheme`. Previous note: it adds an Emsisoft Emergency Kit card to “Other rescue tools” and English editions of every playbook under “Emergency playbooks”. The only new request target is `dl.emsisoft.com`, and only when you click “Download tool”; the two new link-only pages (“Online analysis” with 14 multi-engine / sandbox services, BrewTotal included and “Ransomware help” with 9 family lookups and decryptor libraries, Bitdefender Labs included) open the vendor site in a new tab when you press the button, injecting nothing and reading nothing, so they add no request target either; the English playbook pages and their translations are local files shipped inside the extension — they make no request and read no browsing history. **No new permission, third party, uploaded field, storage key or request target** beyond that single download host. The previous change note (v2.18.12) is kept in the Chinese part of this file.
Published by the SilverFoxBlocker project (bbjj12345). Contact: the in-extension feedback form, or an issue on GitHub / Gitee.

This document is the self-contained English policy referenced by the Chrome Web Store listing. It describes every piece of data the extension touches, where it goes, and what you can switch off.

## 1. Summary

- Detection, scoring, list matching and blocking are performed **on your device**. **No online service is required for the extension to work**: it is fully functional with the network cut off, and every network feature is a look-up that adds one signal to the local score or fetches list data. What leaves the device, when, and to whom is listed in sections 3, 4 and 7.
- There is **no account, no analytics, no telemetry, no crash reporting and no advertising**. The extension never sells, rents or shares user data.
- Browsing history, cookies, credentials, form input and page content are never uploaded and never written to disk as a history list. The **current** page URL is read locally in order to score that page — section 8.4 discloses this as "Web history: processed locally only".
- Network features fall into three groups: **default-on verification look-ups that send only the registrable domain** (RDAP, ICP); features **off by default** that send the domain or URL of the page you are on (VirusTotal, Google Safe Browsing, URLhaus, NetAPI, FoxAPI, community lists); and **two maintenance jobs with their own switches** (update check, cloud-list sync). Anything off by default makes no request until you enable it, and turning a switch off stops its requests immediately.
- Look-ups are limited to a **domain or URL**. Page text, DOM content, cookies, form input, file names, history and any generated identifier are never part of a request body — see the "Data sent" columns in 3.2 and the table in 7.
- The data that reaches the **developer** is only what you actively submit through the feedback or list-report buttons, and those messages carry the sending IP, as any e-mail does. **Third-party** look-ups you enable (VirusTotal, Safe Browsing, URLhaus, NetAPI, FoxAPI) receive the domain or URL of the current page and, like any web request, reveal your IP to that vendor.

## 2. What is processed locally (no network)

- Page structure, download entry points and social-engineering wording are collected and weighted in `rules/analyzer.js`. The result is a score and a verdict (safe / suspicious / dangerous).
- Built-in indicator libraries (`rules/iocs.js`): official domains, malicious domains, suspicious TLDs, wording lists.
- Matching against six lists (cloud / built-in / custom, each with an allow and a block version), including suffix walk-up, wildcards and `domain/path` entries.
- Download decisions: blacklist hits, payload signatures, the analysis gate, per-page grants and the per-site first-executable confirmation.
- Interface state, statistics and the recent-event log.

None of this leaves the device. Downloaded list files are pure data; no file content is ever read, unpacked or executed.

## 3. Requests the extension makes on its own

### 3.1 On by default, can be switched off

1. **Domain age (RDAP).** Only the registrable domain (e.g. `example.com`) is sent to `rdap.org` and the relevant registry. No path, no query, no page content, no identifier.
2. **ICP filing check.** The domain is sent to the public endpoints `uapis.cn` and `cn.apihz.cn` only when the check can change the verdict: the page shows a filing number that needs verification, the site is a `.cn` domain with no filing marker, or a `.cn` site is judged an impersonation. Overseas (non-`.cn`) domains are never sent — they are not required to hold a mainland filing. Switchable in Settings → Detection.
3. **Resources the page already references.** To detect script redirects, inline direct links, addresses hidden in `.txt` files and meta refresh, the extension reads resources **inside the context of the page you are viewing** — same-origin, or addresses the page would have requested anyway. These reads are used only for the local verdict. They never go to the developer, carry no cross-site cookies, and are not collected or uploaded.
4. **Resolver follow ("runtime link probing"), only on pages already judged dangerous.** A Silver Fox page often points its download button at a same-origin endpoint (`/go/…`, `download.php?id=…`) and hides the real payload domain behind its 302. On a page that has **already been judged dangerous and whose download entries are disabled**, the extension re-opens that endpoint in a single **inactive background tab** (at most two per page, 5 s timeout, one probe per address per minute) and observes where it lands. Consequences:
   - **No new third party.** The request targets the page's own address — the same request your own click would have made. If it redirects, the destination sees one ordinary page/file request with no extra parameters, identifiers or local data.
   - **Nothing is uploaded.** The result is written to local storage only.
   - **Switchable.** Turning off "Runtime link probing" in Settings → Behavior stops it completely — no background tab is created.
   - If any list already matches, the verdict short-circuits and none of the requests above happen.

5. **Archive header probe (since 2026-12-24).** To confirm that a page's "encrypted archive" really is a password-protected archive — instead of trusting whole-page "extraction password / code" text — the background sends **one `Range: bytes=0-511` GET** to a page's own **direct** archive links only (netdisk and private / local addresses skipped, at most three per page): no cookies or credentials, no Referer, 1.2 s timeout; the rest of the response body is cancelled after the first 512 bytes, and **nothing is downloaded in full, written to disk or uploaded**. Only the ZIP / RAR / 7z / GZIP header and encryption flag are read in memory for the local verdict; a response that is not an archive (wrong magic bytes) simply does not match.

6. **Partner official-domain list update (added 2026-12-25, on by default, switchable off).** The "Local partner snapshot" list used to ship with extension releases only; it now refreshes online every 15 days. A daily background alarm checks, and only when 15 days have passed since the last success does it send **one plain GET** to `https://site-directory-cache.pages.dev/official-domains.json` (a public JSON list, about 3.9 MB). The request carries **no cookies, credentials, local data or identifiers**; the server sees your IP address and ordinary HTTP headers. The response is validated locally (date format, non-empty entries, scope gate, version not older than the current list) before being written to `storage.local.sfPartnerOfficial`; `sfPartnerOfficialMeta` records the last success time, list version, entry count, last error and last attempt. Any failure keeps the previous list and pauses automatic retries for 30 minutes. Turning off the "Local partner snapshot" switch in Settings stops automatic updates; pressing "Update now" on that card saves the switch first and forces one fetch (ignoring the 15-day cycle, still keeping the old list on failure).

### 3.2 Off by default (you must enable them)

| Source | Data sent | Notes |
|---|---|---|
| VirusTotal (`www.virustotal.com`) | base64url of the domain or URL (used as the lookup id) | your own API key; no page content, no files |
| Google Safe Browsing (`safebrowsing.googleapis.com`) | the **full page URL** (v4 Lookup API) | your own API key; a hit is treated as "suspicious", never an automatic block |
| URLhaus (`urlhaus-api.abuse.ch`) | domain, current page URL | public endpoint, no key |
| NetAPI (`netapi.com`) | domain | public endpoint, no key |
| FoxAPI (`api.silverfoxguard.dpdns.org`) | domain (`/v1/domain/lookup`) | your own API key; trust list maintained by the project's collaborator Yinbo; no banner, scoring only — `official:false` adds 45 points, `official:true` changes nothing; at most one request per second, cached 10 minutes per domain, only `official / matched / source` is returned |

These services are operated by their own vendors and are governed by their own privacy policies. If you consider leaking a URL to be unacceptable, do not enable Google Safe Browsing, and note that URLhaus receives the current page URL.

**Community blocklists (off by default, behind a master switch).** When enabled, the extension downloads public list files (OpenPhish, PhishDestroy, HaGeZi's TIF, uBlock Origin – Badware risks, Dandelion Sprout) from jsDelivr, fastly, gcore, testingcf, `raw.githubusercontent.com` or `gh-proxy.com`, once a day or when you press "update now". These are one-way GETs of public files: nothing is uploaded and no browsing record is included.

### 3.3 Cloud allow/block list — manual by default

The author-maintained list is updated at the author's discretion, but the extension does **not** poll it silently by default. Pressing "Sync list from cloud" on the About page issues two GETs to `api.silverfoxblocker.dpdns.org/list?type=white|black|gray`.

- **Sent:** the `type` parameter, a cache-busting timestamp and a shared read-only `X-API-Key` that ships with the package (an interface key, **not an identifier of you**). No history, no local lists, no settings, no device identifier.
- **Received:** a domain list (pure data, no code), optionally a brand-word → official-site map used only by the "go to the correct site" button, and optionally cloud exceptions that can override cloud blocklist entries. The Worker reads the author's private repository and forwards the file; if GitHub is unreachable it reads the same file from the author's private Gitee mirror — entirely server-side, your browser does not contact Gitee for this.
- **Logging:** the Worker runs with Cloudflare request logging, so request time, source IP and path may be recorded. Message bodies are never logged.
- **Fallback route:** if the API is unreachable, the extension fetches an **encrypted snapshot** (`Cloud/*.json.enc`) from the public repository (GitHub raw, then public mirrors, then Gitee). The file is ciphertext and is decrypted locally with a key built into the extension; the request carries no API key and no local data, but the mirror operator can see the requesting IP and the file name. If decryption fails, the sync aborts and the existing list is kept.
- An optional switch syncs the same two files once every 24 hours. Turning it off leaves only the manual button.

## 4. Requests you trigger yourself

### 4.1 Feedback

1. **GitHub / Gitee issue.** Opens the new-issue page with the issue type and body prefilled in the URL. That text therefore appears in the address bar, in browser history and in a public issue. The extension writes the same text to the local clipboard at the moment of the click, so a platform that strips long query strings does not lose it; the extension never reads the clipboard back. Nothing is submitted by the extension itself.
2. **E-mail feedback.** POSTs `{ message, contact, client, clientVersion }` to the author's Cloudflare Worker at `api.silverfoxblocker.dpdns.org`:
   - `message` — issue type plus your text, at most 3000 characters. A four-line build tag (product line / extension version / how it was determined) is appended automatically. It contains **only the extension's own build information** — no browser version, OS, language, user agent or page content — and there is no switch to remove it; the only way not to include it is not to press Send.
   - `contact` — optional. Empty means the Worker records "not provided".
   - The Worker relays the message through Brevo (`api.brevo.com`) to `feedback@silverfoxblocker.dpdns.org`, adding the **source IP** (`CF-Connecting-IP`). The message is retained by the mail provider and in the author's mailbox.
   - Rate limiting uses a Cloudflare KV counter keyed `rate_limit_{IP}_{date}`, 60 per IP per day, expiring after 24 hours. **Feedback bodies are not stored in a database.**
   - **Human check (when enabled server-side).** Before sending, the extension embeds a challenge page served by the Worker, which loads Cloudflare Turnstile. Cloudflare sees your IP and ordinary request headers but **never the text or contact you typed** — those are sent separately, only after the check passes. The token is single-use, expires after 5 minutes, is verified by the Worker via `siteverify`, and is not stored or put into the mail body.
   - **Failure diagnosis (only after a failed send).** When the POST fails, one `no-cors` `HEAD` probe goes to the **same** endpoint (no body, no new host) to tell "network unreachable" apart from "refused by CORS". If that probe also fails, **at most one** public DNS-over-HTTPS query is made — `dns.alidns.com`, falling back to `cloudflare-dns.com`, 2.5 s each — for **the feedback endpoint's own hostname only**. No cookie, no identifier, no page data; the result is displayed on the settings page and not stored.
   - **Site reports from a popup or a search-result badge.** The popup's "Report this site" (formerly "Report this template site") previews the fields and, after you confirm, sends the host, normalized path (no query string), brand/vendor ids, download-entry audit counts (including destination hostnames only, evidence-code counts, internal rule fact codes, a JSON-LD summary of types/publisher claims/download hosts/rating count, and passive behaviour counters) and a locally derived structural fingerprint summary (schema sf-fp-4: DOM skeleton tag-sequence hash, DOM node count/max depth/tag histogram, hashed class tokens, meta generator (presence/hash, CMS/framework boolean flags), brand-slot booleans (whether the brand name appears in title/heading/logo/button/JSON-LD; booleans only, never the brand name), normalized script and API path templates (hash segments in file names normalised to :hex), normalised semantic token sets for scripts / API / download entries (max 32 each), download file-name patterns only (ext / length bucket / random-segment flag; never the real file name), downloader redirect shape, CDN/static host set, resource-host categories (hostnames only) with server redirect count, and structural counts; the preview shows all of it, and it contains no title, HTML, body text, inline script source, query values, cookies, file names or personal identifiers). A search-result badge's first "Report this site" click only opens a panel and runs one RDAP and one ICP lookup for that result host (section 3.1); a second click inside the panel sends only the registrable domain, landing path (no query or hash), signal class, brand id and those lookup results. Neither ever includes the search-result title, snippet, HTML, cookies or any personal identifier, and neither is automatic.

### 4.2 List reports

The allowlist and blocklist pages each have a "send list to the author" button. It reads **only the domains in that text box** (trimmed, de-duplicated, protocol stripped, lower-cased), prepends one line naming the list, and POSTs to the same Worker with the same contract. Browsing records, page URLs, other settings, statistics and keys are **not** sent. Domains you typed may indirectly reveal sites you care about — do not press these buttons if that matters to you.

### 4.3 Tool downloads and external links

Rescue-tool downloads happen only on click: 360 System Rescue (`weishi.360.cn` / `baoku.360.cn` to read the current version, then `dl.360safe.com`, plus the WinPE build on `down.360safe.com`), Huorong (`down*.huorong.cn`), Kaspersky KVRT (`devbuilds.s.kaspersky-labs.com`), AdwCleaner (`adwcleaner.malwarebytes.com`), and the twelve-tool "other rescue tools" page — Kaspersky Rescue Disk (`rescuedisk.s.kaspersky-labs.com`), Dr.Web LiveDisk (`cdn-download.drweb.com`), Qianxin (`dl.qianxin.com`), ESET (`download.eset.com`), F-Secure (`download.sp.f-secure.com`), HitmanPro (`download.sophos.com`) Emsisoft Emergency Kit (`dl.emsisoft.com`) and Trellix Stinger (`downloadcenter.trellix.com`, 64-bit and 32-bit), all fixed official links; Microsoft Safety Scanner is the exception — `learn.microsoft.com` is read on click, its `go.microsoft.com` LinkId redirect is followed, and the file is downloaded from `definitionupdates.microsoft.com`; the “Online analysis” page (14 services) and the “Ransomware help” page (9 sites, Bitdefender Labs included) are link-only — pressing their button opens the vendor site in a new tab, with no injected parameters, no Cookie and no page content read, and no request made by the extension itself; Ventoy (`www.ventoy.net`), FirPE (`firpe.cn`) and Dr.Web CureIt! (`free.drweb.cn`) only offer a download page, so those buttons just open the vendor site in a new tab and the extension downloads nothing. The 360 and Huorong links are read from the vendor's own page first, so the file name is always current; nothing is requested until you press the button. The extension **never executes, unpacks or reads** the downloaded files. Other links (GitHub, Gitee, Lanzou, 123pan, Afdian, and the GitHub mirrors used when `github.com` is unreachable) are opened with `tabs.create` or a plain `rel="noreferrer"` anchor; no parameters are injected and no target page is read.

**Update check.** One request when you press the button: GitHub `releases/latest` (HEAD, then GET, reading the version from the 301 target), then `api.github.com`, then a public mirror, then Gitee. Only the public version number is read; nothing local is sent; the result is compared locally and not stored. An optional switch repeats this every 6 hours and, when a newer version exists, adds a "new" badge on the toolbar icon and an optional system notification (off by default, one reminder per version). Both jobs are scheduled with `alarms`, start 2 and 5 minutes after install/browser start, and stop when the browser closes.

### 4.4 Search-result badges and site reports (added 2026-12-25)

- **Judged locally only.** On the result pages of listed search engines (Bing / Google / Baidu / Sogou / 360 Search / DuckDuckGo / Yandex / Yahoo / Ecosia / Startpage / Brave) the extension reads each result's link, displayed URL and title text — it never opens the result or fetches the result host — and shows a read-only badge based on local lists, strong host impersonation, or a title claiming an official site on a host that is not that brand's official domain. Results outside those strong signals (including legitimate download sites and unlisted sites) get no badge. Titles and links are used only for the in-page decision and display; they are not stored or uploaded.
- **"Report this site" on a badge.** The first click only opens an in-page panel and runs one domain-age (RDAP) and one ICP lookup for that result's host through the existing endpoints and switches of section 3.1 (only the host / registrable domain is sent; 11 s timeout; no search terms, titles or page content).
- **A second click sends.** Only after clicking "Report this site" again inside the panel is plain text sent through the same Worker `/send` as section 4.1② (same HMAC signature and optional human check): registrable domain, landing path (no query or hash), signal label (risk / suspicious / no abnormal signals found yet — no internal list keys or fact codes), claimed brand (matched locally from the result title against the bundled official-site map and brand keyword list; the raw title is never stored or uploaded) and the domain-age / ICP lookup results (filing number and entity name). The search-result title, snippet, HTML, cookies and any personal identifier are **not** included.
- **Nothing new is added**: no new permission, third party, request target or local storage key; titles and URLs are not persisted.

### 4.5 Optional automatic reporting of sanitized fingerprints (added 2026-12-29; off by default)

- **Off by default.** Only after you enable "Auto-report suspicious sites (sanitized fingerprint)" at the bottom of Detection and blocking does the extension merge local candidate records into `storage.local.sfAutoReportStore` when a candidate page (one with a `templateReport`) finishes analysis, and send batches. Switching it off or pressing "Clear local records" stops recording and clears local records (batches already received by the server are unaffected).
- **Local records:** host, landing path (no query string), brand / vendor ids, download target hosts and the sanitized `sf-auto-1` payload; aggregated by host + fingerprint digest, at most 300 hosts × 5 fingerprints per host, records expire after 14 days and send receipts after 7; local only, never uploaded as-is.
- **When it is sent:** at most one batch per day (24 h + 0–3 h random jitter; early flush when ≥80 items are pending and ≥1 h has passed since the last send; failed sends back off 1 h / 6 h / 24 h, at most 3 attempts), or immediately when you press "Report now" in Rules and lists → Auto-report (local records).
- **What is sent (three-state policy `sf-rp-1` → `sf-auto-batch-1`, ≤30 items / ≤256 KB):** a whitelist of state-1 and state-2 fields only. **State-0 never leaves the device:** `host`, `landing`, `brands`, `vendors`, `structuredData.publishers`, `fingerprint.generator`. State 1 as-is: report type, verdict / score / weak signals / reason codes, structural and template hashes, CMS / framework / brand-slot booleans, token sets, download filename pattern (ext / length bucket / random segment only), entry-audit and evidence-code counts, JSON-LD types / rating count, behaviour counters. State 2 (`entryAudit.hosts`, `structuredData.downloadHosts`, `scriptPaths` / `apiTemplates` / `redirectShape` items, `cdnSet.hosts`, `net.hosts`) becomes a per-item 64-bit one-way hash list (≤24 per group); original values are never sent. Unlisted fields default to state 0. The batch also carries the extension version, date, a random `batchNonce` and the policy version.
- **Transport and retention:** `POST https://api.silverfoxblocker.dpdns.org/auto-report` (a new path on the existing Worker host, no new host), signed with the same HMAC secret `SECRET_DATA` (`X-SF-Ts` / `X-SF-Sig`, path included), no `X-API-Key`, no Turnstile. The Worker checks recursively and rejects the whole batch with `400 FORBIDDEN_FIELD` if any state-0 key appears (only the state-1 count `fingerprint.counts.brands` is exempted by full path); accepted raw batches are stored in Cloudflare KV (`AUTO_REPORT_KV` first, else `RATE_LIMIT_KV` / `HEALTH` / `LIST_CACHE`) for 90 days, with at most 10 batches per IP per day (`auto_rate_*`, 24 h expiry). **No e-mail, no Brevo call, no database**; Cloudflare request logs record time, path and source IP.

## 5. What is stored locally

| Where | What | Notes |
|---|---|---|
| `storage.sync` | switches, weights, sensitivity, custom keywords, interface preferences, intelligence-source configuration | cross-device sync, if any, is performed by your browser account — **never through the developer's server** |
| `storage.sync` | VirusTotal / Google Safe Browsing / FoxAPI keys, **AES-GCM encrypted** with a random salt and IV | decrypted only briefly inside the service worker; the options page shows a dot mask and never echoes plaintext or ciphertext; keys are used only to authenticate to the respective service and are never sent to the developer |
| `storage.local` | protection counters, recent events, community list data, learned download blocklist (including payload domains sniffed on dangerous pages; shared object storage is recorded at bucket level only), custom exception list | local only |
| `storage.local` | `sfDlUnattributed` — up to 20 diagnostic records of high-risk downloads that no rule caught (URL, payload host, source, verdict level, initiator extension id) | local only, never uploaded, never used for a decision; cleared with "clear statistics" |
| `storage.local` | `sfSiteFirstSeen` — registrable domain plus last confirmation time for the first-executable-per-site rule | local only; no links, file names or visit records; expires after 180 days; at most 2000 entries |
| `storage.local` | `sfCloudWhite` / `sfCloudBlack` / `sfCloudCorrect` / `sfCloudException`, `sfCloudListMeta`, custom theme and background | produced by your manual or scheduled sync; the cloud data contains nothing about you |
| `storage.local` | `sfPartnerOfficial` (the online-updated partner official-domain list) and `sfPartnerOfficialMeta` (last success time, list version, count, last error and last attempt) | local only, never uploaded; validated before writing (date / non-empty / scope gate / no version downgrade); a failure keeps the previous list; switchable off in Settings |
| `storage.sync` | `autoReport.enabled` — optional auto-report switch (since 2026-12-29, default `false`) | a single boolean; when off nothing is recorded or sent |
| `storage.local` | `sfAutoReportStore` — local auto-report records (host, landing path without query, brand/vendor ids, download target hosts and the `sf-auto-1` payload, aggregated by host + fingerprint digest) | written only after you enable auto-report; local only, at most 300 hosts × 5 fingerprints, records expire after 14 days, send receipts after 7; batches upload only state-1/2 sanitized fields (section 4.5); clearable at any time |
| `storage.local` | `sfAutoLastRunVer` / `sfAutoLastRunCloud` (last successful run timestamps), `sfNotifiedVersion` (last notified version), `sf_dl_learn_log` (last 40 local auto-learning decisions) | local timestamps and strings only |
| `storage.session` | per-tab danger marks, per-page download grants, real-click timestamps, the pending-download queue (including that download's numeric id) | cleared when the browser closes; never persisted, never synced |
| IndexedDB | three Bloom-filter bitmaps for the optional community lists (about 4.8 MB, 7 KB and 24 KB) | no plaintext domains; the lists cannot be reconstructed offline |
| Clipboard | the Lanzou extraction code, or the feedback title/body at the moment you click the issue button | written only, never read back |
| Memory | list sets, bitmaps, score and lookup caches | gone when the browser closes or the worker is reclaimed |

**What the developer collects: nothing.** No profile, database or analytics record is built, and nothing about you reaches the developer except what you actively submit in section 4. Look-ups that leave the device go to the third party named in 3.2 / 7 and are received by that party, not by the developer; the developer runs only the Worker that serves the public list and relays those two user-initiated messages. The single unavoidable item is the **IP address**, which reaches the mail provider and the author when you press Send, and appears in Cloudflare logs for the Worker and the sync endpoints.

## 6. Remote code and server-side chain

The extension **loads no remote scripts and executes no remote code**. All logic, rules and scoring ship inside the package; network requests only retrieve **data** (domain lists, lookup results, RDAP/ICP responses). List data is sanitised before use: wildcards are allowed but `*` never spans a label and is rejected at the TLD position; discarded entries and the reasons are visible in the options page.

The CSP is `script-src 'self'; object-src 'self'; connect-src 'self' https:; img-src 'self' data: https:; style-src 'self' 'unsafe-inline'`. To be accurate: `connect-src` allows any HTTPS host and does **not** maintain a domain allowlist. The actual set of targets is a fixed list in the source, and anything off by default makes no request until you enable it.

Server-side, the author's Worker talks to `api.github.com` (private list repository), `gitee.com/api/v5` (fallback mirror), `api.brevo.com` (mail relay), Cloudflare KV (rate-limit counters) and Cloudflare request logs. It does not store feedback bodies; list files may be cached in KV for up to 24 hours, and that cache holds the public list file itself. When optional auto-report is enabled, the Worker also stores received `sf-auto-batch-1` batches in Cloudflare KV (90 days) and an IP-keyed daily batch counter `auto_rate_{IP}_{date}` (24 h expiry); it does not call Brevo or send mail.

## 7. Third parties

| Third party | Purpose | Default |
|---|---|---|
| RDAP registries / `rdap.org` | domain age | on |
| `uapis.cn`, `cn.apihz.cn` | ICP filing check | on, switchable |
| `site-directory-cache.pages.dev` | partner official-domain list update — one GET of a public JSON list every 15 days, no local data attached | on, switchable |
| VirusTotal | domain / URL reputation | off |
| URLhaus (abuse.ch) | malicious URL intelligence | off |
| NetAPI | compromise intelligence | off |
| Google Safe Browsing | safe-browsing verdict | off |
| FoxAPI trust list | trust signal for scoring, no banner | off |
| jsDelivr / GitHub raw / gh-proxy and other mirrors | community list distribution | off |
| Cloudflare (Worker) | list relay, feedback mail, optional auto-report batch storage (KV, 90 days), rate limiting, logs | auto-report is opt-in (off by default, section 4.5); everything else click, or the daily switch |
| Cloudflare Turnstile | human check before feedback, no user text involved | when enabled server-side |
| GitHub / Gitee | list source, public issues, version check | click |
| Brevo | feedback mail relay | click |
| Kaspersky / Malwarebytes / Dr.Web / Qianxin / ESET / F-Secure / Sophos | official tool downloads (fixed links) | click |
| 360 / Huorong | version probing and official tool downloads | click |
| Ventoy / FirPE / Dr.Web CureIt! | download page only — opens the vendor site, no file fetched by the extension | click (external link) |
| Lanzou / 123pan / Guangya | update mirror, tool share pages | click (external link) |
| Afdian | optional donation page | click (external link) |
| `dns.alidns.com` / `cloudflare-dns.com` | resolver reachability check after a **failed** feedback send — the feedback endpoint's own hostname only | click, failure path only |

Host names for every row above are given in 3.2 (intelligence sources), 3.3 (list endpoints), 4.1–4.3 (click-triggered) and the CSP note in section 6. **No** advertising, analytics, crash-reporting, hot-update, profiling or telemetry service is integrated.

## 8. Permissions and their purpose

The extension requests **7 API permissions plus host access to all sites**. The principle: each permission maps to a feature you can see; remove one and the feature disappears.

### 8.1 API permissions

| Permission | Used for | Why it is required | If not granted |
|---|---|---|---|
| `storage` | settings, weights, custom keywords, three encrypted API keys; local lists, counters, cloud snapshot, community lists, download blocklist, optional auto-report records (`sfAutoReportStore`, written only when enabled, section 4.5) and its switch (`autoReport.enabled`, off by default); session danger marks and pending downloads | an MV3 service worker is reclaimed when idle, so state must be persisted | everything resets, lists and counters are lost |
| `unlimitedStorage` | cloud list mirror, community lists (approx. 140k domains plus a ~4.8 MB bitmap), custom background | above the default quota `storage.local.set` fails **silently** | enabling community lists can fail to persist |
| `downloads` | cancel dangerous downloads; pause and resume the same entry during the gate or a confirmation; fetch rescue tools on click | an in-page warning cannot stop a download that already started | warning only, no blocking |
| `webNavigation` | top-level `onCommitted` timing, so a page is marked "analysing" on load and redirect chains can be linked | Silver Fox landing pages redirect once more before downloading; DOM-ready is too late | instant auto-downloads are missed |
| `notifications` | native warning for a dangerous page or a blocked download | the tab may be closed or in the background | in-page banner only |
| `alarms` | four daily refresh groups covering five optional community lists, plus one-off jobs | MV3 forbids persistent timers | community lists cannot refresh automatically |
| `webRequest` | read-only, non-blocking observation of the extension's own probe tab; never blocks, rewrites or injects headers, which is why `webRequestBlocking` is not requested | `webNavigation` cannot see the resolver's own XHR / fetch | the runtime-link dimension stops working |

### 8.2 Host access, web-accessible resources, CSP

- `<all_urls>` — content script at `document_start` on every http(s) page; background access to RDAP / ICP / intelligence / list endpoints; reading public list mirrors that do not send CORS headers. Delivery domains rotate daily and cannot be enumerated, so a fixed host list would provide no protection. **The permission itself produces no request**; every target is a fixed list in the source.
- `web_accessible_resources` — the bundled overlay font, the fold-bar icon and the static credits JSON. Packaged assets only, no user data.
- `content_security_policy` — `script-src 'self'` and `object-src 'self'` make "no remote code" a browser-enforced constraint rather than a promise.

### 8.3 Sensitive permissions deliberately not requested

`tabs`, `cookies`, `history`, `bookmarks`, `scripting`, `declarativeNetRequest`, `webRequestBlocking`, `nativeMessaging`, `identity`, `management`, `clipboardRead`, `clipboardWrite`, `geolocation`, `downloads.open`, `proxy`.

### 8.4 Data categories, as asked by the store form

| Category | Collected? | Explanation |
|---|---|---|
| Personally identifiable information (name, e-mail, address, phone) | **No** | no accounts; a contact is optional and voluntary, sent by mail only, never stored in a database |
| Health, financial or payment information | **No** | not applicable |
| Authentication information (passwords, credentials, cookies) | **No** | never read, stored or transmitted; `cookies` is not requested |
| Personal communications | **No** | private messages and mail bodies inside pages are not read |
| Location | **No** | no geolocation permission; no IP-to-location lookup |
| Web history | **Yes — processed locally; sent only to a source you enable** | the **current** page URL and its navigation timing are read in order to score that page. No history file, no visit list and no cross-site record is built, and nothing is stored as a history. RDAP / ICP receive the registrable **domain** only. VirusTotal / Google Safe Browsing / URLhaus / NetAPI / FoxAPI receive the domain or URL of the current page **only if you enable that source** (all are off by default, section 3.2). |
| User activity (clicks, scroll, mouse path) | **No** | no interaction analytics; click timestamps are kept in session memory only, to distinguish real clicks from synthetic ones |
| Website content (text, links, inline scripts) | **Yes — processed locally, discarded after scoring** | the DOM is read to score the page; results stay in memory, page content never enters a request body and is never written to disk; form input is never read |
| Device identifiers | **No** | no fingerprinting, no generated identifiers |

**About optional auto-report (off by default):** the daily batch contains only the state-1/2 fields described in section 4.5 — never the original `host` / `landing` / `brands` / `vendors` / `structuredData.publishers` / `fingerprint.generator`; state-2 host/path lists become per-item 64-bit one-way hashes. The verdict / score / count / hash / boolean features derived from page content and browsing history are used only for security detection and false-positive calibration (Security / Fraud detection), never sold or used for advertising. Nothing is recorded or sent unless you enable it.

**How this maps onto the store form.** The Chrome Web Store asks two separate questions, and they are answered separately: "what data does the extension access or collect" and "where does it go". Because the content script genuinely reads the current page, the form declares **Web history** and **Website content** as processed — with the purpose Security / Fraud detection and the storage/transfer qualifiers below. It does **not** claim "no data" while shipping an all-sites content script; that combination is what reviewers read as an inaccurate declaration. Conversely, nothing is declared that is not in this document:

- **Purpose of use:** Security / Fraud detection only. Never advertising, analytics, personalisation, credit or insurance.
- **Transfer to third parties:** disclosed for exactly the five optional sources in section 3.2 plus the mirrors in 3.3 and 7, and only after you enable them. RDAP / ICP (default on) receive the registrable domain only. Nothing is sold, and no data is transferred for any purpose other than the look-up itself.
- **Storage:** the read page data is never persisted; lists and counters are local only (section 5).
- **The remaining categories** — personal identity, health, financial and payment, authentication, personal communications, location, user activity, device identifiers — are **not collected** and are declared as such.

In short: two categories are declared as accessed, none as collected and retained, and the one unavoidable outbound item is the IP address attached to any request.

**Further commitments:** no sale, rental or sharing of user data; no use for advertising, credit, insurance or creditworthiness; no third-party analytics or crash-reporting SDK. Data is used only to provide the single purpose described in the store listing (blocking malicious download sites). This is a Limited Use declaration: data is not transferred to third parties except as needed for the documented features, is not used for purposes unrelated to that feature, and is not used to determine creditworthiness.

### 8.5 Paste-ready permission justifications

| Permission | Justification |
|---|---|
| `storage` | Persists settings, custom lists, counters, the cloud-list snapshot and the per-site first-download confirmation list (registrable domain plus timestamp only); per-page grants and pending downloads live in session storage and are cleared when the browser closes. MV3 service workers are terminated when idle, so state cannot live in memory. |
| `unlimitedStorage` | Community blocklist data (about 140,000 domains plus a ~4.8 MB bitmap) exceeds the default quota; without it writes fail silently. |
| `downloads` | Cancels high-risk downloads after a local verdict, pauses and resumes the same entry while a verdict is pending, and downloads cleanup tools from official vendor domains only on click. No file content is read. |
| `webNavigation` | Reads top-level navigation timing to analyse a page as soon as it starts loading and to follow redirect chains; used only for local decisions. |
| `notifications` | Shows a native warning when a risky page or download is blocked, in case the tab is closed or in the background. |
| `alarms` | Schedules the daily refresh of five optional community blocklists and the 24-hour cloud-list sync; MV3 cannot keep timers. |
| `webRequest` | Read-only, **non-blocking** observation (no `webRequestBlocking`) of the single hidden probe tab opened on an already-blocked page, to see which domain a same-origin download endpoint lands on. It never blocks, rewrites or injects headers, adds no third-party request, and can be disabled in Settings. |
| `host_permissions: <all_urls>` | The content script must analyse any http(s) page because delivery domains rotate daily and cannot be enumerated; the permission also allows reading public list endpoints without CORS headers. The permission alone makes no request. |
| `web_accessible_resources` | Exposes a bundled font (in-page warning overlay), a bundled icon (search-result fold row) and a static credits file; no user data. |
| `content_security_policy` | Enforces `script-src 'self'` and `object-src 'self'` (no remote code) and allows the documented HTTPS endpoints. |

### 8.6 Store "Privacy practices" form — the answers this policy supports

The dashboard questionnaire and this page are checked against each other, so both must say the same thing. The rows below are the answers that follow from sections 2–7; if a future version changes any of them, this section changes first.

| Form question | Answer | Basis |
|---|---|---|
| Single purpose | Blocks Silver Fox phishing / trojan delivery pages and the downloads they serve, using a local heuristic score plus lists | whole document |
| Does it collect or use **Web history**? | **Yes** — purpose Security / Fraud detection; processed locally, not sold, not used for anything else | 3.1, 8.4 |
| Does it collect or use **Website content**? | **Yes** — purpose Security / Fraud detection; read locally, discarded after scoring | 2, 8.4 |
| Any other category (identity, health, financial, authentication, communications, location, user activity, device identifiers) | **No** | 8.4 |
| Is data **sold** to third parties? | **No** — never sold, rented or shared for value | 8.4, 7 |
| Is data transferred to third parties for purposes **unrelated** to the single purpose? | **No** — transfers are limited to the look-ups in 3.2 / 3.3 / 7, which exist only to score a page or fetch a list; several are off by default | 3, 7 |
| Is data used to determine **creditworthiness** or for lending? | **No** | 8.4 |
| Is data used for **advertising, profiling or analytics**? | **No** — no advertising, analytics, telemetry or crash-reporting service is integrated | 1, 7 |
| Remote code | **No** — no remote script is loaded or executed; `script-src 'self'` enforces it; network responses are list data / look-up results only. The Turnstile challenge page is an ordinary page in its own origin, and only a token string is received back via `postMessage` | 6 |
| Host permission justification | `<all_urls>` because delivery domains rotate daily and cannot be enumerated; the permission alone issues no request | 8.2, 8.5 |
| Per-permission justifications | Paste the 8.5 table, one row per permission | 8.5 |
| Optional auto-report (off by default) | When enabled, at most one sanitized batch per day to the existing Worker path `/auto-report` (state-1/2 fields only; state-0 host/landing/brand/vendor/publisher/generator never leave the device; state-2 host/path lists as per-item hashes; KV 90 days) | 4.5, 5, 7 |

Two points worth stating explicitly to a reviewer, because they are the usual source of a mismatch flag:

- The extension **does** make third-party requests, and those requests **do** carry the domain or URL of the page you are on. It says so in 3.1, 3.2, 7 and here. What it does **not** do is build a profile, keep a visit list, or send page content, cookies, form input or identifiers.
- Declaring "no data collected" while shipping an all-sites content script is the combination that gets rejected. This policy declares the two accessed categories and explains why each is needed.

## 9. Your controls

- Turn the whole protection off from the toolbar popup; disable individual networked detectors (for example ICP) under Detection.
- Threat-intelligence sources and community lists are off by default; the community lists also have a master switch that unloads them and frees memory.
- The cloud list is manual by default; the optional daily sync has its own switch.
- Feedback and list reports are manual buttons. A contact field is optional, and you can use a public issue instead.
- Clear statistics, delete the lists, or uninstall the extension to remove local data. Any `storage.sync` copy is managed by your browser account.
- Tool downloads and external links require an explicit click.
- **Auto-report is off by default.** The switch at the bottom of Detection and blocking can be turned off at any time; Rules and lists → Auto-report (local records) shows pending items and offers "Report now" / "Clear local records". Once off, nothing is recorded or sent.

## 10. Children

The extension is not directed at children and does not collect information from them.

## 11. Changes

This document and the request table in `README.md` are updated whenever functionality — especially networked functionality — changes. Material changes carry an effective date and the applicable version, both here and on the extension's About page.

## 12. Contact

Use the in-extension feedback form (GitHub issue, Gitee issue or e-mail) or open an issue at https://github.com/bbjj12345/SilverFoxBlocker/issues.
