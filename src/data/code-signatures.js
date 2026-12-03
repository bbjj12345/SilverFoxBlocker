/*
 * src/data/code-signatures.js —— JS 混淆特征 / 沙箱与虚拟机探测 / 恶意命令片段 / 跳转注入特征
 *
 * 数据层：只放字面量，不放逻辑（ADR-1「领域层只产事实码」的前置条件：
 * 数据可被任意语言阅读，逻辑才需要语言无关的事实码）。
 * · 允许中文（品牌词 / 话术 / 备注），R-1「领域层零 CJK」不适用于 data 层；
 * · 不允许 import 其它模块，也不允许调用函数 —— 一旦这里出现逻辑，它就不是数据了。
 *
 * 来源：原 rules/iocs.js 第 2864-2961 行，逐字搬出（P1 第 2 步 · 1.2 数据下沉）。
 * 维护：新增域名 / 词条只改本文件；派生逻辑在 src/domain/lists/，不要写进来。
 */

// 保留 obfuscator.io 专属的 `_0x` 变量特征（terser/esbuild 等压缩器不会产出，是高置信混淆信号）。
// ⚠️ 2026-08-30 误报治理重构（两条改动）：
//   1) 删除 (unescape|decodeURIComponent) 规则：处理 % 编码是路由解析与参数解码的
//      常规操作，正规站（尤其中文站、SPA、带跳转统计的站点）普遍使用，
//      作为「混淆」特征误报率极高，予以删除。
//   2) atob 长 base64 阈值 300 → 2000：内联 SVG / 图标字体 / 小图 / webpack 内联
//      资源轻松超过 300 字符，原阈值几乎必中；抬到 2000 后命中的基本只剩真实加密载荷。
// 保留项说明：packed 打包器、超长十六进制转义、大量 fromCharCode、_0x 变量数组
// （obfuscator.io 专属）、document.write+unescape、javascript: 伪协议执行
// —— 这些都是高置信的真实混淆特征，正规打包工具不会产出。
const OBFUSCATION_PATTERNS = [
  /eval\s*\(\s*function\s*\([\s\S]{0,40}?\)\s*\{[\s\S]{0,80}?return[\s\S]{0,120}?\}\s*\(\s*\d+\s*,/i, // packed 打包器
  /\\x[0-9a-f]{2}(?:\\x[0-9a-f]{2}){40,}/i, // 超长十六进制转义串（阈值 20→40）
  /(?:fromCharCode|String\.fromCharCode)\s*\((?:0x[0-9a-f]+|\d+)\s*(?:,[^)]{0,200}?){12,}/i, // 大量 fromCharCode（8→12）
  /atob\s*\(\s*['"][A-Za-z0-9+/=]{2000,}/i, // 超长 base64 字面量（120→300→2000，规避内联资源误判）
  /_0x[a-f0-9]{4,}\s*=[\s\S]{0,30}?\[['"][a-z0-9]+['"]\]/, // 典型十六进制变量混淆（obfuscator.io 专属）
  // 经典加密落地：document.write(unescape(...))
  // ⚠️ 2026-08-31 收紧：原规则只要出现 `document.write(unescape(` 即判混淆，
  // 但这正是 **CNZZ / 友盟+ 站长统计的官方标准埋点代码** 写法，国内数百万网站在用：
  //   document.write(unescape("%3Cspan id='cnzz_stat_icon_xxx'%3E%3C/span%3E%3Cscript src='"+p+"'%3E%3C/script%3E"))
  // 实测 www.lanzou.com 即因这段统计代码被判「JS 代码混淆 +30」。
  // 正规用法编码的只是一小段 HTML 标签（零星几个 %XX，且被字符串拼接打断）；
  // 真正的加密落地会把整段脚本全部编码 → 必然出现长串**连续** %XX。
  // 因此改为要求：unescape 调用后 200 字符内出现 ≥40 个连续 %XX 编码。
  /document\.write\s*\(\s*unescape\s*\([\s\S]{0,200}?(?:%[0-9a-f]{2}){40,}/i,
  /var\s+_0x[0-9a-f]+\s*=\s*\[/i, // 混淆变量数组（obfuscator.io 专属）
  /javascript\s*:\s*(?:eval|atob|decodeURIComponent)\s*\(/i
];

// 虚拟机 / 沙箱环境检测（银狐 loader 强特征）
// ⚠️ 只保留「原生系统调用 / 虚拟机厂商 / 反调试 / 显式 VM 探测函数名」这类强特征。
// 已删除 navigator.hardwareConcurrency / navigator.plugins.length / navigator.maxTouchPoints /
// screen.width / window.external / 泛化 debugger 关键字 / wmi|SELECT * FROM 等——这些是几乎所有
// 现代网站（尤其 Vercel/Netlify/GitHub Pages 等海外托管站）都会用到的标准浏览器 API，
// 命中即 +35 强特征直接判 danger，是海外托管/认证平台被误判为银狐的主因。
// ⚠️ 2026-10-27 误报治理（Sangfor / 卡巴中国 / Dr.Web）：
//   原实现把「VirtualBox|VMware|QEMU|Win32_Processor…」这类**产品名/系统类名**当作裸关键词，
//   在整段内联脚本里做正则命中即判「沙箱探测」。
//   但现代站点普遍把 CMS/SEO 数据以 JS 数据字面量内嵌进 <script>（Next.js 的 __NEXT_DATA__、
//   导航树、文章正文），于是「深信服：VMware 替代方案」这类**正文**被当成探测代码，
//   直接 +35 且 vmDetection 属 STRONG（命中即 danger，权重根本不参与判定）。
//   产品名本身不是证据——真正的探测必然伴随「读取 UA / GPU / 硬件指纹」的代码结构。
//   故拆成两组：
//     ① VM_CODE_PATTERNS：自我表明意图的代码串，出现即可判定；
//     ② VM_PROBE_TERMS：产品名/工具名，必须与 VM_PROBE_CONTEXT（探测语境）同处出现才算。
const VM_CODE_PATTERNS = [
  /GetModuleHandle|IsDebuggerPresent|CreateToolhelp32Snapshot/i,
  /anti[_-]?debug|antiDebug|__debugger\b/i,
  /(?:detect[\s_]?vm|\bisVM\b|vmDetect|checkVM|sandboxCheck|antiSandbox)/i
];

// 产品名 / 工具名 / WMI 类名：单独出现毫无判别力（软件下载站的软件清单、
// 安全博客的正文、CMS 导航里都能有），仅在与探测语境同现时计分。
const VM_PROBE_TERMS = /\b(?:virtualbox|vmware|qemu|parallels|hyper-?v|oracle vm|sandboxie|cpuz|speccy|wireshark)\b|win32_(?:processor|bios|computersystem)/gi;

// 探测语境：从代码里读取运行环境指纹的结构（UA / WebGL / 硬件并发 / 屏幕 / 插件 / WMI 查询）。
// 正文一句话里不会同时出现这些取属性/取参数的写法。
const VM_PROBE_CONTEXT = /navigator\s*[.[]|useragent|hardwareconcurrency|devicememory|getparameter|unmasked|webgl|webdriver|screen\s*\.|activexobject|\bwmi\b|select\s+[\s\S]{0,20}from\s+win32_/i;

// 向后兼容：旧调用点若只想知道「是否命中 VM 特征」，仍可用合并后的列表。
const VM_DETECTION_PATTERNS = VM_CODE_PATTERNS;

// 已知恶意脚本片段 / C2 行为特征（通用、低误报）
const KNOWN_BAD_SNIPPETS = [
  /powershell\s+\-nop\s+\-w\s+hidden/i,
  /powershell\s+\-enc\b|powershell\s+\-e\s+[A-Za-z0-9+/=]{20,}|EncodedCommand/i, // PowerShell 编码执行（银狐 loader 常用）
  /iex\s*\(|Invoke-Expression|DownloadString|FromBase64String/i, // PowerShell 下载/解码载荷
  /certutil\s+\-urlcache\s+\-split\s+\-f/i,
  /bitsadmin\s+\/transfer/i,
  /rundll32\s*\(/i,
  /regsvr32\s+\/s\s+/i,
  /WScript\.Shell|wscript\.exe|cscript\.exe|mshta\b|mshta\.exe/i, // 脚本宿主/HTA 落地
  /ShellExecute\s*\(/i,
  /CreateObject\s*\(\s*['"]WScript/i,
  /\\AppData\\Roaming|%AppData%|%Temp%|%TEMP%/i,
  /taskkill\s+\/f\s+\/im/i,
  /netsh\s+firewall|netsh\s+advfirewall/i,
  /schtasks\s+\/create|reg\s+add.*CurrentVersion\\Run|sc\s+create\b|net\s+start\s+\w+/i, // 持久化
  /Set-MpPreference|Add-MpPreference|DisableAntiSpyware|-ExclusionPath|MpPreference/i, // 关闭/排除 Defender（银狐对抗）
  /VirtualAlloc|CreateThread|RtlMoveMemory|WriteProcessMemory/i, // 内存注入/Shellcode 加载（银狐 loader 强特征）
  /CurrentControlSet\\Services/i
];

// 重定向 / 注入检测
const REDIRECT_PATTERNS = [
  /<meta[^>]+http\-equiv\s*=\s*['"]?refresh/i, // meta refresh 跳转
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

export { OBFUSCATION_PATTERNS, VM_CODE_PATTERNS, VM_PROBE_TERMS, VM_PROBE_CONTEXT, VM_DETECTION_PATTERNS, KNOWN_BAD_SNIPPETS, REDIRECT_PATTERNS };