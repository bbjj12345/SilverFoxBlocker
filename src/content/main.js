/*
 * src/content/main.js —— 内容脚本的主体（编排层）
 *
 * 本文件就是原来手写的 content/content.js：整段从 5068 行的单文件搬来，
 * 结构上仍然是**一个 IIFE**，一行逻辑都没重排 —— 这一轮只做两件事：
 *
 *   1) 让它成为构建产物（entry: src/content/main.js → content/content.js），
 *      于是它可以 import 模块，后续的块才能一块一块往下拆。
 *      刻意保留 IIFE：esbuild 不会 tree-shake 函数作用域里的东西，
 *      搬完能保证「函数一个不少、顺序一点没变」。
 *
 *   2) 宿主调用统一走 src/platform/browser.js：文件里不再有 `chrome.` / `browser.`。
 *      做法是把 `chrome.` 逐字换成 `HOST.`（同一对象引用，不走包装），
 *      所以 lastError 的实时读取、onMessage 的原生 addListener 语义、
 *      storage 回调的时序全都与旧实现一致。
 *
 * ⚠️ 这是构建产物 content/content.js 的源码，**不要直接改产物**。
 *    旧的手写原件见 .bak/20261202_2340_step5_21_content/content/content.js。
 *
 * 后续拆分计划（每一块都能单独删掉而不影响别的块）：
 *   下载拦截 UI / 硬拦截钩子 / 威胁情报横幅 / 云端名单 / SPA 路由重判。
 */
import * as HOST from '../platform/browser.js';
/* 5.21：内容脚本的功能块开始外移。每个块自成目录、只依赖注入的端口，
   删掉它时本文件只是少一次调用。第一个：手势信标（只上报「用户点了哪里」）。 */
import { createGestureBeacon } from '../app/gesture/index.js';
/* 5.22：横幅三件 —— 共用容器（banner-stack）+ 两个并列的横幅功能
   （威胁情报 intel-banner、云端名单更新提示 cloud-update）。
   后两者互不 import，都只依赖 banner-stack。 */
import { createBannerStack } from '../app/content/banner-stack/index.js';
import { createIntelBanner } from '../app/content/intel-banner/index.js';
import { createCloudUpdateNotice } from '../app/content/cloud-update/index.js';
/* 5.23：下载入口的识别与灰化。识别（纯判定）与灰化（有副作用）同目录两文件，
   识别单独可复用 —— 手势信标判「点的是不是下载入口」用的是同一套判据。 */
import { createDlEntryGuard } from '../app/content/dl-entry/index.js';
/* 5.25：内容侧剩下四块 —— 云端名单（注入 + 版本自查）、SPA 换路由的发现与等稳定、
   语言切换的触发条件、抢在站点脚本之前的硬拦截钩子。四者互不 import。 */
import { createCloudListStore, createCloudRevWatch } from '../app/content/cloud-lists/index.js';
import { createRouteWatch } from '../app/content/route-watch/index.js';
import { createLangSwitchWatch } from '../app/content/lang-switch/index.js';
import { createHardGuards } from '../app/content/hard-guards/index.js';
/* 5.26：弹窗族（toast / 暂停询问条 / 放行提示）与观察器族（跳转端点探测 / 载荷静态嗅探）。
   两个目录各自成族：同族内文件互不 import，跨族更不 import。 */
import { createNotices } from '../app/content/notices/index.js';
import { createResolverProbe, createPayloadHarvest } from '../app/content/observers/index.js';
/* 5.27：消息收件箱（16 个消息类型 → 一张表）。它只把消息翻译成端口调用，
   弹什么、弹在哪仍由本文件注入的函数决定。 */
import { createInbox } from '../app/content/inbox/index.js';
/* 5.28：判危后的「页面总闸」（七条下载通道一次性上锁）。
   判定端口由本文件注入，模块只负责「怎么堵」。 */
import { createLockdown } from '../app/content/lockdown/index.js';
/* 5.30：页面内告警 UI（拦截浮层/二次确认/横幅/温和提示）的装配搬到这里。
   判定与「按钮做什么」仍在本文件，模块只管「弹成什么样、怎么挂、怎么保证点得动」。 */
import { createWarnOverlay } from '../app/content/warn-overlay/index.js';
/* 5.31：两个「下载被拦」弹窗（保持拦截 / 仍要下载、下载器扩展绕过）搬到这里。
   放行窗口、入口重放、拦截计数仍在 main.js —— 模块只负责「弹成什么样、按钮怎么收尾」。 */
import { createDownloadDialogs } from '../app/content/dl-dialogs/index.js';
/* 5.31：切语言时「这份结论该画哪个视图」的判定（danger / 横幅 / 提示 / 不画）。
   它只回答画哪一个，不碰 DOM —— 怎么画仍在 warn-overlay。 */
import { createVerdictRender } from '../app/content/verdict-render/index.js';
/* 5.24：域名级联动（子域连坐）与「加入自定义黑名单」的落盘。
   前者是纯状态机 + storage；后者只管「算域名 / 收候选 / 写名单」，UI 留在本文件。 */
import { createHostInherit } from '../app/content/host-inherit/index.js';
import { createBlocklist } from '../app/content/blocklist/index.js';
/* 注册域（eTLD+1）只有一份实现：与后台 ICP / RDAP 共用，两端查的必须是同一个域。 */
import { registrableDomain } from '../domain/net/host.js';
/* 5.29：语言代号归一（zh/en → zh_CN/en_US）只有一份实现，内容脚本也不写 `=== 'en'`。 */
import { isEnglish } from '../i18n/lang.js';

(function () {
  'use strict';

  const SF = window.SF_ANALYZER;

  // ★ 2026-11-30：内容脚本里「自己拼出来的整句」按语言现拼。
  //   下载暂停卡 / 放行轻提示的句子都带变量（域名、文件名），词典里没有整串可查，
  //   又不能靠 later 的 __sfLocalize 补救（拼好的串永远匹配不到）。
  //   语言取自 content/i18n-content-engine.js 暴露的 __sfLang()；读不到时按中文。
  function SFBI(zh, en) {
    try {
      if (typeof window.__sfLang === 'function' && isEnglish(window.__sfLang())) return en;
    } catch (e) {}
    return zh;
  }

  // 性能优化：模块级复用正则与闭包，避免每次调用 / 循环重新编译
  const ABS_URL_RE = /^(https?:)?\/\//i;
  const DLINK_URL_RE = /https?:\/\/[^\s"'<>（）()【】\[\]{}|\\^`]+/gi;
  const TXT_EXT_RE = /\.txt(?:[?#]|$)/i;
  // ===== 采集层（P2 已迁出）=====
  // 源码 src/platform/collect/**，产物 content/collect.js（manifest 里排在 analyzer 之后）。
  // 这里只做转发：调用点一行不改、行为逐字不变；旧实现按规矩注释保留在下方原位，便于逐行对照。
  const _COLLECT = window.SF_COLLECT;
  // 渲染层（P2 已迁出）：源码 src/ui/components/**，产物 content/ui.js（manifest 里排在 content.js 之前）。
  // 这里只取 HTML 字符串 —— 「画到哪个节点、按钮点了做什么」仍在本文件的编排处。
  const _UI = window.SF_UI;
  function isDlLink(u) { return _COLLECT ? _COLLECT.isDownloadLink(u) : false; }

  // function isDlLink(u) {
  //   const t = SF.classifyLink(u);
  //   return t === 'exec' || t === 'archive' || t === 'cloud' || t === 'download';
  // }
  // 
  // 只把「真正的 JS 脚本」当作代码扫描对象（旧实现见下方注释；现由采集层持有）。
  function isExecutableScript(s) { return _COLLECT ? _COLLECT.isExecutableScript(s) : true; }

  // // ⚠️ 2026-10-27 误报治理：仅把「真正的 JS 脚本」当作代码扫描对象。
  // // 此前 collectCore 把 <script type="application/ld+json">、<script type="application/json">
  // // 等结构化数据块也当成内联脚本文本交给 VM/混淆检测，导致深信服博客等技术文章正文里
  // // 提到「VMware / 沙箱 / 虚拟机」时（出现在 JSON-LD 或 __NEXT_DATA__ 数据块中）被误判为
  // // 「沙箱探测/恶意代码 +35」。这里显式排除非 JS 类型的脚本。
  // function isExecutableScript(s) {
  //   const t = (s && s.getAttribute && (s.getAttribute('type') || '')) || '';
  //   const lt = t.toLowerCase().trim();
  //   if (!lt) return true; // 无 type 默认 text/javascript
  //   return /^(text\/javascript|application\/javascript|module)$/.test(lt);
  // }
  // 
  const DEFAULTS = {
    enabledGlobal: true,
    showWarning: true,
    autoBlockDownloads: true,
    notify: true,
    // 敏感度：设置页已无对应控件（2026-11-11），此值恒为 'medium'；保留 key 是因为
    // 评分引擎仍读它（阈值 35/70、组合升级 3 项中风险），删掉会退化成同一默认值但失去显式语义。
    sensitivity: 'medium',
    enabled: {
      domainImpersonation: true, icpMissing: true, lowQuality: true,
      execDownload: true, cloudDiskDist: true, obfuscatedJs: true, vmDetection: true,
      socialEngineering: true, fakeOfficial: true, redirectIframe: true, domainStructure: true,
      brandedExe: true, passwordArchive: true
    },
    allowlist: [],
    customKeywords: [],
    customBadDomains: [],
    // ★ 2026-11-23：用户自定义「黑名单例外」（可推翻自定义黑名单，不能推翻云端/内置黑名单）
    exceptionDomains: [],
    fontMode: 'system',   // 'system' | 'smiley'
    theme: 'dark',        // 'dark' | 'light'
    fontScale: 1,         // 0.85 ~ 1.40，界面字号缩放系数
    // 威胁情报 API（可选）：默认关闭；启用后扩展实时查询当前域名在第三方情报库的判定。
    // VirusTotal 需用户自有 Key；URLhaus / NetAPI 无需 Key（免费公开接口）。
    threatIntel: {
      enabled: false,
      providers: { virustotal: { enabled: false, apiKey: '' }, urlhaus: { enabled: false }, netapi: { enabled: false },       googlesafebrowsing: { enabled: false, apiKey: '' }, foxapi: { enabled: false, apiKey: '' } }
    },
    // 社区维护的本地黑名单总开关（默认关）：关着时五个名单一律不查询、不渲染横幅
    communityLists: { enabled: false },
    // OpenPhish 本地钓鱼黑名单：启用后与本地静态域名名单比对，命中即渲染横幅
    openphish: { enabled: false, lastUpdated: 0 },
    // PhishDestroy 本地钓鱼黑名单：同上的第二个静态名单源（独立横幅、独立开关）
    phishdestroy: { enabled: false, lastUpdated: 0 },
    // HaGeZi's Threat Intelligence Feeds：第三个静态名单源（独立横幅、独立开关）
    hagezi: { enabled: false, lastUpdated: 0, variant: 'full' },
    // 第四 / 第五个静态名单源（AdBlock 语法，只收录整站域名规则）
    badware: { enabled: false, lastUpdated: 0 },
    dsam: { enabled: false, lastUpdated: 0 }
  };

  let lastResult = { analyzed: false };
  // ★ 5.23：blockedCount 已归 DL_ENTRY 持有（灰化时 +1、整页恢复时清零），
  //   这里读 DL_ENTRY.count()。旧变量按规矩注释保留：
  // let blockedCount = 0;
  let unblocked = false;
  // 5.28：MutationObserver 句柄随「页面总闸」搬进 src/app/content/lockdown/（本文件不再持有）。
  // let observer = null;
  let dangerActive = false;       // 本页已被判危 → 启用硬拦截钩子
  let navBlock = false;           // 仅在高置信木马信号（STRONG 类）判危时才拦「一切程序化导航」
  let fullLockdown = false;       // 高置信木马信号命中也进入「全面锁定」：判危页所有交互型 CTA 入口（不论显示什么文字）一律灰化 + 拦截点击，覆盖伪装成「开始对话」「API 开放平台」的投递按钮
  // 5.25：hardGuardsInstalled 已归 HARD_GUARDS 内部（install() 自己防重入）
  // let hardGuardsInstalled = false;
  let dangerReported = false;     // 防「报毒」重复上报：同一页面仅向后台/系统通知上报一次 danger
  let dangerAcknowledged = false; // 用户已点「仍然继续」确认进入 → 本页不再重复弹 danger 浮层（拦截仍生效）
  let revoked = false;            // 云端官网库命中 → 已撤销 danger 判定（本页不再拦截，且不被 establishedDanger 重新拉起）
  let didRun = false;             // 防 run() 因 DOMContentLoaded + setTimeout 兜底被重复触发（导致二次分析/双记录）

  // ★ 2026-11-11 SPA 支持：run() 的「代数」。pushState 换路由时 ++runGen，
  //   上一轮 run()（可能还在等 waitPageSettled / ICP / 域名年龄）的迟到结论会因代数不匹配被整段丢弃。
  //   必须做这层，否则旧路由的结论会写到新路由上 —— reportVerdict 取的是「调用时」的 location.hostname，
  //   错标之后后台 dangerTabs、统计、下载归属会全部跟着错。
  let runGen = 0;
  // 5.25：spaHooked / lastRouteUrl / routeSettleCancel 已归 ROUTE_WATCH 内部
  // let spaHooked = false;
  // let lastRouteUrl = (typeof location !== 'undefined' && location ? location.href : '');
  // let routeSettleCancel = null;   // 见 ROUTE_WATCH.cancel()
  // ★ 2026-11-11 SPA 一致性：换路由时排除「上一路由残留的 iframe」——
  //   实测同一 URL（Evernote /download）：站内点进 61 分，直接冷启动访问 36 分，
  //   差值 25 正好是 detRedirectIframe 的「跨域 iframe 嵌套」。实现见 _snapshotFramesBeforeRoute。
  // ★ 上一轮判定的真实耗时：用来决定 SPA 重判时「要不要立即弹横幅」——
  //   上一轮慢（要等 RDAP 域名年龄等联网补强）说明本站判定大概率也慢，必须立即告知；
  //   上一轮 <1s（命中缓存）则本站通常是快判，保持 450ms 延迟，避免跟随手点击闪屏。
  let lastAnalysisMs = 0;
  let lastRunT0 = 0;

  // ★ 判定总预算（2026-11-09）：从 run() 进入起算，「等页面就绪 + 联网补强 + 判定」必须在此时间内出结论。
  //   需求是「页面加载完成后 5s 内完成判定」；run() 由 DOMContentLoaded 触发（页面已可用，通常紧接 load），
  //   取 5000ms 作为硬上限，超时即用现有数据判定（ICP/年龄只是加分项，缺了引擎会优雅跳过）。
  const JUDGE_BUDGET_MS = 5000;

  // ===== 5.30：定时器端口「包一层」再注入（Illegal invocation 的唯一防线）=====
  // 为什么不能直接写 `setTimeout: setTimeout`：
  //   消费方都是按属性调用的（`env.setTimeout(fn, 2500)`），这时 this 就是那个端口对象。
  //   Chrome 把 setTimeout / clearTimeout 挂在 WindowOrWorkerGlobalScope 上，收到普通对象当
  //   this 会直接抛 **TypeError: Illegal invocation**。
  //   这不是理论问题：5.30 之前 lockdown 的 2.5s 补扫就是这么炸的 —— engage() 抛错 →
  //   blockAllDownloadEntries() 中断 → 同一分支后面的 showWarning() 根本没被调用，
  //   于是 todesk-cf.cn 那种「判危但不弹浮层」的表象出现了。
  //   包一层之后，无论按属性调用、还是先 `const t = env.setTimeout` 再调用，this 都不会被改写。
  const PORT_TIMEOUT = function (fn, ms) { return setTimeout(fn, ms); };
  const PORT_CLEAR_TIMEOUT = function (id) { clearTimeout(id); };
  const PORT_INTERVAL = function (fn, ms) { return setInterval(fn, ms); };
  const PORT_CLEAR_INTERVAL = function (id) { clearInterval(id); };

  // ===== 原生 API 快照（防止页面改写原型来对抗扩展 UI）=====
  // ⚠️ 2026-10-29：content.js 以 document_start 注入，此时页面脚本通常尚未执行，
  //   此刻抓一份原生引用快照，后续扩展 UI 的关键操作全部走这份快照。
  //   动机：恶意页会用 `EventTarget.prototype.addEventListener = ...` /
  //   `Document.prototype.getElementById = ...` 之类的手段定向让**扩展浮层**
  //   绑不上事件、也找不到自己的节点 —— 表现出来就是"整屏黑屏 + 按钮点不动"。
  const NATIVE = (function () {
    const grab = (obj, name) => { try { return obj ? obj[name] : undefined; } catch (e) { return undefined; } };
    const ET = grab(window, 'EventTarget') && EventTarget.prototype;
    const DP = grab(window, 'Document') && Document.prototype;
    const EP = grab(window, 'Element') && Element.prototype;
    const NP = grab(window, 'Node') && Node.prototype;
    return {
      addEventListener: grab(ET, 'addEventListener'),
      removeEventListener: grab(ET, 'removeEventListener'),
      getElementById: grab(DP, 'getElementById'),
      createElement: grab(DP, 'createElement'),
      querySelector: grab(EP, 'querySelector'),
      querySelectorAll: grab(EP, 'querySelectorAll'),
      // Document 侧的同类方法：document 不是 Element，必须分开取，否则 Illegal invocation
      querySelectorDoc: grab(DP, 'querySelector'),
      querySelectorAllDoc: grab(DP, 'querySelectorAll'),
      closest: grab(EP, 'closest'),
      setAttribute: grab(EP, 'setAttribute'),
      getAttribute: grab(EP, 'getAttribute'),
      remove: grab(EP, 'remove'),
      appendChild: grab(NP, 'appendChild'),
      // 以原生实现调用（this 固定为指定宿主），绕开页面可能的覆写
      on: function (el, type, fn, opts) {
        if (!el || typeof this.addEventListener !== 'function') return false;
        try { this.addEventListener.call(el, type, fn, opts); return true; } catch (e) { return false; }
      },
      byId: function (id) {
        if (typeof this.getElementById !== 'function') return null;
        try { return this.getElementById.call(document, id); } catch (e) { return null; }
      },
      mk: function (tag) {
        if (typeof this.createElement !== 'function') return null;
        try { return this.createElement.call(document, tag); } catch (e) { return null; }
      },
      qs: function (root, sel) {
        if (!root) return null;
        try {
          const isDoc = (typeof Document !== 'undefined' && root instanceof Document) || root === document;
          const fn = isDoc ? this.querySelectorDoc : this.querySelector;
          if (typeof fn === 'function') return fn.call(root, sel);
        } catch (e) {}
        try { return root.querySelector(sel); } catch (e) {}   // 兜底：退回（可能被改写过的）成员方法
        return null;
      },
      // ⚠️ 2026-10-30 修复「放行后页面变白、点不动」：
      //   document 是 Document 实例，不是 Element。用 Element.prototype.querySelectorAll
      //   以 document 为 this 调用会抛 **Illegal invocation**；原实现把异常吞掉返回 null，
      //   于是 doRelease/revokeWarningIfShown 里的「恢复被禁用入口」循环被静默跳过 ——
      //   被 neutralize 灰化 + pointer-events:none 的元素**永远恢复不了**，
      //   大容器被灰化时整页看起来就是"发白且点不动"。
      //   修法：① 按宿主类型选用 Document/Element 的原型方法；② 失败再退回成员方法。
      qsAll: function (root, sel) {
        if (!root) return null;
        try {
          const isDoc = (typeof Document !== 'undefined' && root instanceof Document) || root === document;
          const fn = isDoc ? this.querySelectorAllDoc : this.querySelectorAll;
          if (typeof fn === 'function') return fn.call(root, sel);
        } catch (e) {}
        try { return root.querySelectorAll(sel); } catch (e) {}
        return null;
      },
      attr: function (el, name) {
        if (!el || typeof this.getAttribute !== 'function') return null;
        try { return this.getAttribute.call(el, name); } catch (e) { return null; }
      },
      rm: function (el) {
        if (!el) return false;
        try {
          if (typeof this.remove === 'function') { this.remove.call(el); return true; }
          if (el.parentNode) el.parentNode.removeChild(el);
          return true;
        } catch (e) { return false; }
      },
      put: function (parent, child) {
        if (!parent || !child) return false;
        try { this.appendChild.call(parent, child); return true; } catch (e) { return false; }
      }
    };
  })();

  // 高置信木马信号：命中这些之一即判危时，除禁用下载入口外，还要拦截本页一切程序化导航
  // （location 跳转 / 锚点 .click / window.open），以堵死「同源带参跳转」「运行时中继取链」这类
  // 服务端吐二进制附件、内容脚本看不到响应体的下载手法。普通 medium 组合误判的页不拦导航，避免误伤。
  const NAV_BLOCK_FEATURES = ['domainImpersonation', 'obfuscatedJs', 'vmDetection', 'brandedExe', 'doubleExt', 'icpStolen', 'noahKit', 'downloadRedirector', 'runtimeDownload'];

  // 用户在「大弹窗」里点「仍要下载」后的短时放行窗口（ms）
  let nextAllowedUntil = 0;
  function isNextAllowed() { return Date.now() < nextAllowedUntil; }
  function allowNextAction(ms) { nextAllowedUntil = Date.now() + (ms || 500); }

  // 字体偏好：用户「切换字体」设置，供网页内横幅跟随（设置页/弹窗已各自处理）
  let currentFontMode = 'system';
  let fontFaceInjected = false;
  let currentScale = 1;

  // ===== 5.25：云端名单注入 → src/app/content/cloud-lists/store.js =====
  // 原先这里 43 行：读 storage.local 的四份名单 + meta，整体覆盖注册进判定引擎。
  // 为什么内容脚本自己要注入一遍：analyzer 的名单集合是**每个 JS 上下文各一份**，
  //   后台注入只影响后台，页面判定用的是内容脚本自己这份。
  // 为什么用 local 不用 sync：sync 单键 8192 bytes ≈ 550 个域名，上千条必然静默写失败。
  // 「注入的是哪个版本」也归模块（rev），因为版本号只对注入这件事有意义。
  // 旧实现原文见 .bak/20261203_0045_step5_25_content_rest/content/content.js 的 271-313 行。
  const CLOUD_STORE = createCloudListStore({
    storageLocal: HOST.storage && HOST.storage.local,
    runtime: HOST.runtime,
    // 注册函数从 SF 上现取（不缓存引用）：SF_ANALYZER 由 rules/analyzer.js 挂到 self.SF，
    //   加载顺序上它早于本脚本，但现取总不会错，且缺了也只是「不注入」，不会崩。
    register: {
      official: function (arr, o) { if (SF && SF.registerCloudOfficial) SF.registerCloudOfficial(arr, o); },
      bad: function (arr, o) { if (SF && SF.registerCloudBad) SF.registerCloudBad(arr, o); },
      exception: function (arr, o) { if (SF && SF.registerCloudException) SF.registerCloudException(arr, o); },
      correct: function (arr) { if (SF && SF.registerCloudCorrect) SF.registerCloudCorrect(arr); }
    }
  });
  function ensureCloudLists() { return CLOUD_STORE.ensure(); }
  // 旧变量按规矩注释保留（它们已归模块持有）：
  // let _cloudListsPromise = null;
  // let _cloudAuthRev = 0;
  // let _cloudListsLoaded = false;
  // let _cloudPendingUpdate = null;
  // let _cloudRevCheckedAt = 0;
  // let _cloudLazyHooked = false;

  function getSettings() {
    return new Promise((resolve) => {
      try {
        HOST.storage.sync.get(DEFAULTS, (s) => {
          const merged = Object.assign({}, DEFAULTS, s || {});
          const finish = function () {
            // 先保证云端名单已注入，再交回设置：否则首屏分析会以「未注入」的名单判定，
            // 出现「刚同步的域名第一次打开仍被判危、刷新后才正常」的怪现象。
            ensureCloudLists().then(() => resolve(merged), () => resolve(merged));
          };
          // ★ 2026-11-12：自定义名单以 storage.local 为准（sync 单键 8KB ≈ 550 条会静默失败）。
          //   liststore 会在 local 缺失时把 sync 里的旧名单迁移过来，因此老用户无需任何操作。
          try {
            if (typeof SFListStore !== 'undefined' && SFListStore.read) {
              SFListStore.read(function (lists) {
                Object.keys(lists || {}).forEach(function (k) { merged[k] = lists[k]; });
                finish();
              });
              return;
            }
          } catch (e) {}
          finish();
        });
      } catch (e) { resolve(DEFAULTS); }
    });
  }

  // 包装 chrome.runtime.sendMessage，返回 Promise（用于需要响应的消息：sf-check-chain / sf-domain-age）
  function sendMsg(msg) {
    return new Promise((resolve) => {
      try { HOST.runtime.sendMessage(msg, (r) => resolve(r)); } catch (e) { resolve(null); }
    });
  }

  // 2026-11-11：自定义白名单改由 analyzer 的 matchHostList 统一匹配 —— 现在支持 `*` / `?` 通配
  //   （语义与内置/云端白名单一致：`*` 不跨标签、`*.foo.com` 归一为后缀、TLD 位禁通配）。
  //   原先这里只做「精确 + 子域」比较，用户写通配等于写了一条永不命中的死条目。
  //   下面的 else 分支就是改前的原实现（精确 + 子域），仅在 analyzer 尚未就绪时使用。
  function isAllowlisted(hostname, allowlist) {
    try {
      if (SF && typeof SF.matchHostList === 'function') return SF.matchHostList(hostname, allowlist, 'customWhite');
    } catch (e) {}
    // 旧实现（原样保留作回退，无通配）：
    hostname = (hostname || '').toLowerCase();
    return (allowlist || []).some((d) => {
      d = (d || '').trim().toLowerCase();
      return d && (hostname === d || hostname.endsWith('.' + d));
    });
  }

  // ===== 可信分发域名（内容侧分析豁免）=====
  // 网盘、GitHub 官方及镜像等站点的下载（含 .zip/.msi/任意文件）都是合法内容，
  // 分析引擎不应将其判为银狐木马投递站——否则进入即弹「危险网站」警告，并 disable 全部下载入口（变灰不可点）。
  // 与后台背景豁免列表保持同源。
  const TRUSTED_DISPATCH = [
    // 网盘类
    '123pan.com', '123pan.cn',                          // 一二三云盘（分享域名 123pan.cn，如 *.share.123pan.cn）
    'pan.baidu.com', 'wap.baidu.com', 'eyun.baidu.com', // 百度网盘
    'aliyundrive.com',                                  // 阿里云盘
    'weiyun.com',                                       // 腾讯微云
    'lanzou.com', 'lanzous.com', 'lanzoux.com', 'lanzoui.com', // 蓝奏云（lanzoui.com 官网，避免被误判为投递站而拦截下载）
    'pan.quark.cn',                                     // 夸克网盘
    'cloud.189.cn',                                     // 天翼云盘
    '115.com', '115cache.com',                          // 115 网盘
    'ctfile.com',                                       // 城通网盘
    'cowtransfer.com',                                  // 奶牛快传
    'wenshushu.cn',                                     // 文叔叔
    'ys168.com',                                        // 永硕网盘
    'jianguoyun.com',                                   // 坚果云
    'quqi.com',                                         // 曲奇云盘
    'caiyun.139.com',                                   // 和彩云（移动）
    'fangcloud.com',                                    // 亿方云
    // GitHub 官方
    'github.com', 'github.io', 'github.dev', 'githubusercontent.com',
    'githubassets.com', 'github.community', 'githubstatus.com', 'github.blog',
    // GitHub 镜像
    'ghproxy.com', 'mirror.ghproxy.com', 'ghproxy.net', 'ghproxy.cfd',
    'kgithub.com', 'github.moeyy.xyz', 'github.bibaiyu.com', 'githubproxy.com',
    'gitclone.com', 'hub.gitmirror.com', 'github.coolapk.com', 'hub.fastgit.xyz',
    'fastgit.org', 'gh.api.99988866.xyz',
    // 项目官方站点（扩展分发页，永不拦截）
    'silverfoxguard.dpdns.org',
    'silverfoxguard.top'      // 新主域名（2026-10-11 接入，避免官网被误报）
  ];
  function isTrustedDispatch(hostname) {
    hostname = (hostname || '').toLowerCase();
    return TRUSTED_DISPATCH.some(function (d) {
      d = String(d).trim().toLowerCase();
      return d && (hostname === d || hostname.endsWith('.' + d));
    });
  }

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
    ));
  }

  // ===== 5.26：页面轻提示三件套 → src/app/content/notices/ =====
  // 原先这里 288 行：toast（1.5s 去抖）、高危文件「先暂停再问」确认条、放行提示条。
  // 三者都是「浮在页面上、到点自己收」的小表面，共用一套宿主端口；彼此不 import，
  // 唯一的联动（确认条要弹 toast）走注入的函数 —— 所以删掉 toast，确认条只是少一句提示。
  // 旧实现原文见 .bak/20261203_0053_step5_26_dialogs_observers/content/content.js 的 405-692 行。
  //
  // ★ dlMgrNoticeOn 留在这里，没搬进模块：「被拦下载的大弹窗」渲染 HTML 时也要用它
  //   （_UI.downloadBlockedHtml({ dlMgrNoticeOn })）。搬到模块里就会变成两处各读一遍 storage，
  //   而「下载器接管提示」这个开关只是文案补充，不值得为它造第二个真源。
  let dlMgrNoticeOn = true;
  try {
    HOST.storage.sync.get({ dlManagerNotice: true }, function (s) {
      if (s && s.dlManagerNotice === false) dlMgrNoticeOn = false;
    });
  } catch (e) {}

  const NOTICES = createNotices({
    doc: document,
    native: NATIVE,
    t: SFBI,
    fontMode: function () { return currentFontMode; },
    // toast 的文案是运行时拼的整句，交给内容脚本词典的「整串 + 规则 + 片段」三层解析
    translate: function (m) { return window.__sfT ? window.__sfT(m) : m; },
    setTimeout: PORT_TIMEOUT,
    clearTimeout: PORT_CLEAR_TIMEOUT,
    setInterval: PORT_INTERVAL,
    clearInterval: PORT_CLEAR_INTERVAL,
    now: function () { return Date.now(); },
    // 所有往后台发的消息都吞掉 lastError（后台可能已经睡了，读一下避免控制台噪音）
    send: function (payload, cb) {
      try {
        HOST.runtime.sendMessage(payload, function (resp) {
          try { void HOST.runtime.lastError; } catch (e) {}
          if (typeof cb === 'function') cb(resp);
        });
      } catch (e) {}
    },
    origin: function () { return location.origin; },
    allowNextAction: allowNextAction,
    noticeOn: function () { return dlMgrNoticeOn; }
  });

  /* 薄壳：showToast 30 处、showExeConfirmBar / showAllowNote 各 1 处调用点，以及测试锚点，全部不动。
     注意 showToast 不 return（旧实现返回 undefined）—— 返回值一改就会有人拿它当「弹出去了吗」用。 */
  function showToast(msg, force) { NOTICES.toast(msg, force); }
  function showExeConfirmBar(info) { NOTICES.exeConfirm(info); }
  function showAllowNote(info) { NOTICES.allowNote(info); }

  // ===== 「分析中默认不信任」状态 + 轻提示横幅 =====
  // 设计取舍（2026-11-11，v2）：
  //   · 仍不做全屏蒙版 —— 会挡住首屏阅读，收益只是「告知」；
  //   · 横幅改为「分析期间常驻」：进入分析即排定显示（延迟 450ms 起，避免白名单/缓存命中的快页面闪一下），
  //     判定一结束（reportVerdict，含 safe/warn/danger 与各白名单/异常早退）立即收起；
  //   · 用户提前点击下载入口 → 立刻显示（不等 450ms），并拦下这一次点击；
  //   · 最短展示 1.2s（避免判定太快时一闪而过），最长 12s 强制解除（内容脚本异常兜底）。
  //   · 这套「点击拦截 + 常驻横幅」只依赖 analyzing 状态，**不读 autoBlockDownloads**：
  //     「自动拦截下载」开关管的是「判危后是否继续禁用页面下载」，不该影响「判定前的默认拒绝」。
  //   ⚠️ 与后台「分析闸门」分工：后台拦的是已经进入 chrome.downloads 的下载（会静默重下），
  //      这里拦的是「点击阶段」——避免用户点了没反应、也避免第三方下载器在判定前抢走链接。
  let analyzing = true;               // document_start 起即视为「分析中」：默认不信任
  let analyzingHintEl = null;
  let analyzingHintAt = 0;
  let analyzingHintTimer = null;      // 收起（最短展示）计时
  let analyzingGuardTimer = null;     // 硬兜底计时
  let analyzingShowTimer = null;      // 常驻横幅的延迟显示计时
  const ANALYZING_HINT_MIN_MS = 1200;
  const ANALYZING_HINT_DELAY_MS = 450;  // 快速判定（白名单/本地命中）不闪横幅
  // ★ SPA 换路由「立即显示」时的最短展示：此时横幅是「告知已重新判定」，
  //   不需要像首屏那样展示满 1.2s，600ms 足够被看见又不会拖慢阅读。
  const ANALYZING_HINT_SPA_MIN_MS = 600;
  let analyzingHintMinMs = ANALYZING_HINT_MIN_MS;   // 本轮的「最短展示」取值
  const ANALYZING_MAX_MS = 12000;       // 硬兜底上限：后台闸门 11s 先失效开放，这里再兜一次

  // 分析期间常驻：排定一次「若无结论就显示横幅」。重复调用无副作用。
  function scheduleAnalyzingHint() {
    if (!analyzing || analyzingHintEl) return;
    if (analyzingShowTimer) return;
    analyzingShowTimer = setTimeout(function () {
      analyzingShowTimer = null;
      if (analyzing) showAnalyzingHint();
    }, ANALYZING_HINT_DELAY_MS);
  }

  function showAnalyzingHint() {
    if (!analyzing) return;
    // 判重走 NATIVE.byId，避免页面改写 document.getElementById 后重复插入
    if (NATIVE.byId('sf-analyzing')) return;
    try {
      const bar = NATIVE.mk('div') || document.createElement('div');
      if (!bar) return;
      bar.id = 'sf-analyzing';
      bar.className = 'sf-analyzing' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : '');
      // 文案与顺序由渲染层给，节点仍用原生 API 快照创建
      // （这段代码是故意绕开页面可改写的 createElement/appendChild 的，不能改成 innerHTML）
      const parts = _UI ? _UI.analyzingHintParts() : [];
      const nodes = parts.map(function (p) {
        const el = NATIVE.mk('div') || document.createElement('div');
        el.className = p.cls;
        el.textContent = p.text;
        return el;
      });
  //     const t1 = NATIVE.mk('div') || document.createElement('div');
  //     t1.className = 'sf-az-t';
  //     t1.textContent = '为了您的安全，在分析结束前，我们默认不信任该页面。';
  //     const t2 = NATIVE.mk('div') || document.createElement('div');
  //     t2.className = 'sf-az-d';
  //     // t2.textContent = '分析期间本页的下载与下载跳转一律先被阻止（不依赖「自动拦截下载」开关）。分析通常 1–3 秒完成（最长约 10 秒）；判定安全后横幅自动消失、下载入口恢复，重新点击即可；判定有风险则继续拦截并弹窗说明原因。';
  //     // ★ 2026-11-22：明确说明「被取消的下载不会自动重来」，避免用户以为关掉横幅文件就会自己下来。
  //     t2.textContent = '分析期间本页的下载一律先被拦截（不依赖「自动拦截下载」开关）。分析通常 1–3 秒完成（最长约 10 秒）；判定安全后横幅自动消失、下载入口恢复，但刚才被拦下的下载不会自动重试，请重新点击一次；判定有风险则继续拦截并弹窗说明原因。';
      const put = NATIVE.appendChild;
      if (put) { nodes.forEach(function (n) { put.call(bar, n); }); }
      else { nodes.forEach(function (n) { bar.appendChild(n); }); }
  //     if (put) { put.call(bar, t1); put.call(bar, t2); }

      (document.body || document.documentElement).appendChild(bar);
      // ★ 2026-11-30：横幅两段文案是这里写死的，渲染完必须过一次语言层
      //   （原来没调，英文界面下整条横幅一直是中文）。
      if (typeof window.__sfLocalize === 'function') window.__sfLocalize(bar);
      analyzingHintEl = bar;
      analyzingHintAt = Date.now();
    } catch (e) {}
  }

  function hideAnalyzingHint() {
    const el = analyzingHintEl;
    if (!el) return;
    analyzingHintEl = null;
    const wait = Math.max(0, analyzingHintMinMs - (Date.now() - analyzingHintAt));
    if (analyzingHintTimer) clearTimeout(analyzingHintTimer);
    analyzingHintTimer = setTimeout(function () {
      try { NATIVE.rm(el); } catch (e) { try { el.remove(); } catch (e2) {} }
    }, wait);
  }

  // ===== 分析期间「下载入口置灰」（2026-11-23）=====
  // 目的：这段时间点击本来就会被 globalClickGuard 拦下并弹横幅，但按钮看起来「很鲜艳、能点」，
  //   用户手快就会反复点、以为扩展坏了。这里只做视觉层（不摘 href、不禁用事件），
  //   判定结束就原样撤回 —— 真正的安全边界仍是点击拦截 + 后台下载闸门。
  // 只作用在 isDownloadEntry() 认得出的入口上，避免把整页链接都灰掉。
  const _dimEls = [];
  let _dimTimer = null;
  let _dimObs = null;
  const DIM_MAX = 200;

  function _dimOne(el) {
    try {
      if (!el || el.nodeType !== 1) return;
      if (el.dataset && (el.dataset.sfDimmed || el.dataset.sfBlocked)) return;
      if (isSfUiElement(el)) return;
      if (!isDownloadEntry(el) && !findDownloadAncestor(el)) return;
      el.dataset.sfDimmed = '1';
      el.style.opacity = '0.42';
      el.style.filter = 'grayscale(0.9)';
      el.style.cursor = 'not-allowed';
      _dimEls.push(el);
    } catch (e) {}
  }
  function dimDownloadEntries() {
    if (!analyzing) return;
    try {
      if (_dimEls.length >= DIM_MAX) return;
      const els = NATIVE.qsAll(document, 'a[href], button, [role="button"], input[type="button"], input[type="submit"]');
      for (let i = 0; i < els.length && _dimEls.length < DIM_MAX; i++) _dimOne(els[i]);
      // 进度条/下载图标这类非 a/button 的容器：只扫带下载语义的小范围类名，避免全页遍历
      const more = NATIVE.qsAll(document, '[class*="download"], [id*="download"], [data-download]');
      for (let i = 0; i < more.length && _dimEls.length < DIM_MAX; i++) _dimOne(more[i]);
    } catch (e) {}
  }
  function _scheduleDim() {
    if (_dimTimer) return;
    _dimTimer = setTimeout(function () { _dimTimer = null; dimDownloadEntries(); }, 250);
  }
  function startAnalyzingDim() {
    if (_dimObs) return;
    try {
      // DOM 可能还没建好：readyState 未完成时等 DOMContentLoaded 再扫
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () { if (analyzing) dimDownloadEntries(); }, { once: true });
      } else {
        dimDownloadEntries();
      }
      _dimObs = new MutationObserver(function () { if (analyzing) _scheduleDim(); });
      _dimObs.observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
  }
  function stopAnalyzingDim() {
    if (_dimObs) { try { _dimObs.disconnect(); } catch (e) {} _dimObs = null; }
    if (_dimTimer) { clearTimeout(_dimTimer); _dimTimer = null; }
    for (let i = _dimEls.length - 1; i >= 0; i--) {
      const el = _dimEls[i];
      try {
        el.style.opacity = '';
        el.style.filter = '';
        el.style.cursor = '';
        if (el.dataset) delete el.dataset.sfDimmed;
      } catch (e) {}
    }
    _dimEls.length = 0;
  }

  function setAnalyzing(v) {
    analyzing = !!v;
    if (!analyzing) {
      if (analyzingGuardTimer) { clearTimeout(analyzingGuardTimer); analyzingGuardTimer = null; }
      if (analyzingShowTimer) { clearTimeout(analyzingShowTimer); analyzingShowTimer = null; }
      hideAnalyzingHint();
      // ★ 2026-11-23：判定结束 → 撤掉置灰，入口恢复常态
      stopAnalyzingDim();
    } else {
      // ★ 2026-11-23：重新进入分析中 → 立刻置灰（DOM 还没好时由 MutationObserver 补）
      startAnalyzingDim();
    }
  }

  // ★ 2026-11-11：重新进入「分析中」（SPA 换路由时用）。
  //   与初始启动的区别：需要清掉上一轮的硬兜底计时与横幅排定，否则旧的 12s 计时到点会把
  //   新一轮的 analyzing 误置为 false（新路由刚加载就被判「已分析完」）。
  function beginAnalyzing() {
    analyzing = true;
    startAnalyzingDim();   // ★ 2026-11-23：SPA 重新进入分析中时同样置灰
    if (analyzingGuardTimer) { clearTimeout(analyzingGuardTimer); analyzingGuardTimer = null; }
    if (analyzingShowTimer) { clearTimeout(analyzingShowTimer); analyzingShowTimer = null; }
    try { analyzingGuardTimer = setTimeout(function () { setAnalyzing(false); }, ANALYZING_MAX_MS); } catch (e) {}
    // ★ 2026-11-11 SPA 一致性：横幅「出现与否」不能再取决于判定快慢（缓存命中就 100ms 出结论，
    //   450ms 延迟还没到就被 setAnalyzing(false) 取消了 → 表现为「站内跳转没有横幅」）。
    //   规则改为按「该站上一轮的判定耗时」预判：
    //     · 上一轮 ≥1s（要等域名年龄/ICP 等联网补强）→ 本轮立即显示，最短 600ms；
    //     · 上一轮 <1s（缓存已热）→ 仍是快站，保持 450ms 延迟，避免每次点导航都闪一下（如视频站）。
    if (lastAnalysisMs >= 1000) {
      analyzingHintMinMs = ANALYZING_HINT_SPA_MIN_MS;
      showAnalyzingHint();
    } else {
      analyzingHintMinMs = ANALYZING_HINT_MIN_MS;
      scheduleAnalyzingHint();
    }
  }

  // 兜底：run() 抛错 / 页面卡死 / 内容脚本被禁用时，也必须解除「默认不信任」
  try { analyzingGuardTimer = setTimeout(function () { setAnalyzing(false); }, ANALYZING_MAX_MS); } catch (e) {}

  // ★ 分析期间常驻横幅：document_start 即排定，判定出来才收起（reportVerdict → setAnalyzing(false)）。
  //   非 http(s)/本机的页面会在 run() 早退里显式 setAnalyzing(false)，不会留下横幅。
  try { scheduleAnalyzingHint(); } catch (e) {}

  // ★ 强制扩展 UI 文本为白色（行内 !important，不被任何页面级 CSS 压过）。
  //   仅当 content.css 的 !important 仍被极端页面覆盖（如祖先 filter invert、内联样式）时兜底。
  // ===== 5.30：告警 UI 的「装配层」→ src/app/content/warn-overlay/mount.js =====
  // 原先这里 234 行：window 捕获阶段的事件分发、Esc 出口、保底出口横条、看门狗、
  //   统一 mount（建节点 → 装动作表 → 渲染 → 保底条 → 挂 DOM → 看门狗）、forceWhiteText、closeEl。
  // 这些规则全都是「宁可漏弹，不可黑屏」这一个目标的产物，与页面判定无关；
  // 下载弹窗也复用同一套（所以它们没有第二份看门狗）。
  // 判定、文案、按钮该做什么，全都不在这一层。
  // 旧实现原文见 .bak/20261203_1156_step5_30_warn_overlay/src/content/main.js 的 664-911 行。
  const WARN = createWarnOverlay({
    doc: document,
    win: window,
    native: NATIVE,
    ui: _UI,
    MutationObserver: MutationObserver,
    hostname: function () { return location.hostname; },
    fontMode: function () { return currentFontMode; },
    t: SFBI,
    toast: showToast,
    localize: function (el, watch) { try { if (window.__sfLocalize) window.__sfLocalize(el, watch); } catch (e) {} },
    acknowledged: function () { return dangerAcknowledged; },
    markAcknowledged: function () { dangerAcknowledged = true; },
    onContinue: function (result) { showBanner(result); },
    countBlocked: function () { return DL_ENTRY.count(); },
    syncBlacklistButton: function (card) { syncBlacklistButton(card); },
    /* 主卡上除了「继续访问」（视图切换，在模块里）之外的动作，全部属于编排：
       离开站点 / 拉黑 / 打开说明页 —— 它们要碰判定状态、存储与后台消息。 */
    actionsFor: function (card, result) {
      return {
        leave: function () { leaveSite(); },
        // ★ 用户主动拉黑：判危不再自动写入自定义恶意域名黑名单，避免误报无法复查；只有点这个按钮才永久拉黑
        // ★ 2026-11-19：若本页能找到第三方下载域名，先弹确认页（当前页固定加入 + 勾选载荷域）；
        //   找不到时行为与旧版完全一致 —— 直接写入当前 host，不多一步确认。
        'add-blacklist': function (e, el) {
          try {
            const hosts = collectThirdPartyDownloadHosts();
            if (hosts && hosts.length) { showBlacklistConfirm(card, result, hosts); return; }
          } catch (err) {}
          addHostToGlobalBlacklist(el);
        },
        // ★ 2026-11-12：访问被仿冒网站对应的正确官网（见 openCorrectSite）
        'open-correct': function () { openCorrectSite(); },
        __escape: function () { leaveSite(); }
      };
    },
    /* 放行横幅上的动作：放行/关闭/确认放行/再想想 —— 放行要改判定状态并恢复页面，属编排。 */
    bannerActions: function () {
      return {
        release: function () { requestRelease(); },
        bclose: function () { const b = NATIVE.byId('sf-banner'); if (b) WARN.close(b); },
        'release-confirm': function () { doRelease(); },
        'release-cancel': function () { WARN.rerenderBanner(lastResult); }
      };
    }
  });

  /* 薄壳：下载弹窗与判定分支仍按老名字调用，测试锚点也不用改。 */
  function sfMountOverlay(opts) { return WARN.mount(opts); }
  function sfBindUiActions(root, map) { return WARN.bind(root, map); }
  function sfFinishOverlay(fb) { WARN.finish(fb); }
  function sfRevealFallback(bar) { WARN.revealFallback(bar); }
  function forceWhiteText(root, keepTitleGradient) { WARN.forceWhiteText(root, keepTitleGradient); }
  function closeEl(el) { WARN.close(el); }
  // ===== 采集页面代码 + 工程化指标 + ICP =====
  // 工程化指标：实现已迁到 src/platform/collect/metrics.js
  function collectMetrics() { return _COLLECT ? _COLLECT.collectMetrics() : {}; }

  // function collectMetrics() {
  //   let domElementCount = 0;
  //   try { domElementCount = document.getElementsByTagName('*').length; } catch (e) {}
  //   // ⚠️ extRes 只统计【跨域绝对 URL】资源。它衡量的是「用了多少第三方 CDN」，
  //   // 并不等于「页面工程化程度」——把 CSS/JS/图片全部同域自托管的站点（蓝奏云、
  //   // 大量政企与自建站）extRes 恒为 0，却被下游检测器当成「页面简陋」的证据。
  //   // 因此额外统计 resourceCount：不区分同域/跨域的资源引用总数，作为工程化程度的
  //   // 真实度量；extRes 保留原语义供第三方依赖分析使用。
  //   let extRes = 0, resourceCount = 0;
  //   let scriptCount = 0, inlineScriptCount = 0, externalScriptCount = 0, iframeCount = 0;
  //   try {
  //     document.querySelectorAll('script').forEach((s) => {
  //       scriptCount++;
  //       const src = s.getAttribute('src') || '';
  //       if (src) {
  //         externalScriptCount++;
  //         resourceCount++;
  //         if (ABS_URL_RE.test(src) && src.indexOf(location.hostname) === -1) extRes++;
  //       } else if (isExecutableScript(s)) { inlineScriptCount++; }
  //     });
  //   } catch (e) {}
  //   try {
  //     document.querySelectorAll('img[src],img[data-src],link[href],iframe[src],source[src],video[src],audio[src],object[data],embed[src]')
  //       .forEach((el) => {
  //         const a = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('data-src') || el.getAttribute('data') || '';
  //         if (!a || /^(?:data:|javascript:|#)/i.test(a)) return;
  //         resourceCount++;
  //         if (ABS_URL_RE.test(a) && a.indexOf(location.hostname) === -1) extRes++;
  //       });
  //   } catch (e) {}
  //   // iframeCount 同样排除上一路由残留（否则「含 N 个 iframe 但 DOM 简单」会被残留框架顶起来）
  //   try {
  //     let _n = 0;
  //     document.querySelectorAll('iframe').forEach((f) => { if (!_isStaleFrame(f)) _n++; });
  //     iframeCount = _n;
  //   } catch (e) {}
  //   let framework = null;
  //   try {
  //     if (window.React || window.__REACT_DEVTOOLS_GLOBAL_HOOK) framework = 'react';
  //     else if (window.Vue || window.__VUE__) framework = 'vue';
  //     else if (window.angular) framework = 'angular';
  //     else if (window.jQuery || (window.$ && window.$.fn)) framework = 'jquery';
  //     else if (document.querySelector('next-route-announcer,[data-nextjs]')) framework = 'next';
  //   } catch (e) {}
  //   let bodyText = '';
  //   try { bodyText = document.body ? document.body.innerText || '' : ''; } catch (e) {}
  //   const textLength = bodyText.length;
  //   // 性能优化：CJK / emoji 统计仅采样前 4000 码元。这二者只是粗粒度启发式信号，
  //   // 全量遍历长页面（innerText 可达数万字符）开销大，采样对判定无实质影响。
  //   const _sampleLen = Math.min(bodyText.length, 4000);
  //   let cjk = 0;
  //   for (let i = 0; i < _sampleLen; i++) {
  //     const cp = bodyText.codePointAt(i);
  //     if ((cp >= 0x4E00 && cp <= 0x9FFF) || (cp >= 0x3400 && cp <= 0x4DBF)) cjk++;
  //     if (cp > 0xFFFF) i++;
  //   }
  //   const _sampleText = bodyText.slice(0, _sampleLen);
  //   const hasCJK = (_sampleLen > 0 && (cjk / _sampleLen) >= 0.08) || cjk >= 500;
  //   let emojiCount = 0;
  //   try { emojiCount = (_sampleText.match(/\p{Emoji_Presentation}|\p{Emoji}/gu) || []).length; } catch (e) {}
  //   const emojiDensity = _sampleLen > 0 ? (emojiCount / _sampleLen) * 1000 : 0;
  //   return {
  //     domElementCount, externalResourceCount: extRes, resourceCount, framework,
  //     textLength, cjkCount: cjk, cjkRatio: textLength ? cjk / textLength : 0,
  //     hasCJK, emojiCount, emojiDensity: Math.round(emojiDensity * 100) / 100,
  //     scriptCount, inlineScriptCount, externalScriptCount, iframeCount
  //   };
  // }
  // 
  // ===== 「上一路由残留的嵌入框架」识别（2026-11-11 SPA 一致性）=====
  //   SPA 换路由不换文档 → 首页注入的第三方 iframe（同意管理 / 视频 / 客服）可能仍留在 DOM 里。
  //   它对新路由毫无证据价值，却会被 detRedirectIframe 当成「跨域 iframe 嵌套」记 25 分并参与组合升级，
  //   结果同一个 URL 因「从哪条路径进来」得到不同分数。
  //   做法分两步，避免「把新路由刚挂载的框架误判成残留」：
  //     ① 上一轮判定结束时（_rememberRouteFrames）记下当时的框架元素与 src；
  //     ② 换路由的瞬间（_snapshotFramesBeforeRoute）只把「记过 且 src 没变」的框架标为残留。
  //   新路由自己挂载的新元素、或 src 被改写的旧元素，都不在标记之列 → 照常计入证据。
  // 上一路由残留框架：状态与判定都在 src/platform/collect/frames.js，这里只转发时机。
  function _rememberRouteFrames() { if (_COLLECT) _COLLECT.rememberRouteFrames(); }
  function _snapshotFramesBeforeRoute() { if (_COLLECT) _COLLECT.snapshotFramesBeforeRoute(); }
  function _isStaleFrame(f) { return _COLLECT ? _COLLECT.isStaleFrame(f) : false; }

  // let _prevRouteFrameSrc = new WeakMap();   // 上一轮判定时见过的框架 → src
  // const _staleFrames = new WeakMap();       // 已确认属于上一路由的框架 → src
  // function _frameSrcOf(f) {
  //   try { return f.getAttribute('src') || f.getAttribute('data-src') || ''; } catch (e) { return ''; }
  // }
  // // 判定结束时记住当前框架集合，作为「下一路由的上一路由基线」
  // function _rememberRouteFrames() {
  //   const m = new WeakMap();
  //   try {
  //     document.querySelectorAll('iframe,frame,object,embed').forEach(function (f) {
  //       if (f && f.nodeType === 1) m.set(f, _frameSrcOf(f));
  //     });
  //   } catch (e) {}
  //   _prevRouteFrameSrc = m;
  // }
  // // 换路由瞬间：把「上一轮见过、且此刻 src 未变、且仍挂在文档里」的框架标为残留
  // function _snapshotFramesBeforeRoute() {
  //   try {
  //     document.querySelectorAll('iframe,frame,object,embed').forEach(function (f) {
  //       if (!f || f.nodeType !== 1 || _staleFrames.has(f)) return;
  //       if (!_prevRouteFrameSrc.has(f)) return;                  // 本路由新挂载的框架 → 不算残留
  //       const src = _frameSrcOf(f);
  //       if (_prevRouteFrameSrc.get(f) !== src) return;           // src 换过 → 属于新路由
  //       _staleFrames.set(f, src);
  //     });
  //   } catch (e) {}
  // }
  // function _isStaleFrame(f) {
  //   try {
  //     if (!f || !_staleFrames.has(f)) return false;
  //     // src 又被改写过 → 该框架已成为本路由的内容，重新计入
  //     return _staleFrames.get(f) === _frameSrcOf(f);
  //   } catch (e) { return false; }
  // }
  // 
  // 同步主采集：基础 DOM + 页面文本内嵌下载直链扫描（不含 .txt 异步解析）。
  // 必须同步、快速返回，以便 run() 在页面被 meta refresh 秒跳走之前完成判定。
  // 「下载链接运行时改写」观测：实现已迁到 src/platform/collect/href-watch.js
  function installDownloadHrefWatch() { if (_COLLECT) _COLLECT.installHrefWatch(); }

  // // ★ 2026-11-24：「下载链接运行时改写」观测。
  // //   吸收自同类扩展的 href 变化统计：按钮 href 先是 javascript:void(0)/#，
  // //   页面加载后由脚本改成真实下载地址 —— 诱导下载站的标准做法，静态 HTML 看不到投递目标。
  // //   成本控制：只观察 href 属性、只认「占位 → 真实地址」且文案含「下载」的改写、
  // //   同一元素只计一次、上限 20（评分维度只判断 ≥2，更多次数没有额外信息价值）。
  // let _dlHrefRewrites = 0;
  // const _dlRewrittenEls = new Set();
  // let _dlHrefWatchOn = false;
  // function _isPlaceholderHref(v) {
  //   const s = String(v == null ? '' : v).trim().toLowerCase().replace(/;$/, '');
  //   return s === '' || s === '#' || s === 'javascript:;' || s === 'javascript:void(0)';
  // }
  // function installDownloadHrefWatch() {
  //   if (_dlHrefWatchOn) return;
  //   _dlHrefWatchOn = true;
  //   try {
  //     const mo = new MutationObserver(function (records) {
  //       for (const r of records) {
  //         if (_dlHrefRewrites >= 20) return;
  //         if (r.type !== 'attributes' || r.attributeName !== 'href') continue;
  //         const el = r.target;
  //         if (!el || el.nodeType !== 1 || _dlRewrittenEls.has(el)) continue;
  //         const nowHref = el.getAttribute('href') || '';
  //         if (_isPlaceholderHref(nowHref)) continue;          // 仍是占位 → 不是改写
  //         if (!_isPlaceholderHref(r.oldValue)) continue;      // 原值不是占位 → 不是「隐藏投递目标」
  //         if (!/^https?:\/\//i.test(nowHref) && nowHref.charAt(0) !== '/') continue;
  //         const t = String(el.innerText || el.textContent || '');
  //         if (!/下载|download|安装|获取/i.test(t)) continue;
  //         _dlRewrittenEls.add(el);
  //         _dlHrefRewrites++;
  //       }
  //     });
  //     mo.observe(document.documentElement || document, {
  //       subtree: true, attributes: true, attributeFilter: ['href'], attributeOldValue: true
  //     });
  //   } catch (e) {}
  // }
  // 
  // 同步主采集：实现已迁到 src/platform/collect/core.js
  function collectCore() { return _COLLECT ? _COLLECT.collectCore() : { links: [], scripts: [], iframeSrcs: [], metaRefreshUrls: [], hostname: location.hostname, title: document.title || '', html: '', _seen: new Set(), hrefRewrites: 0 }; }

  // function collectCore() {
  //   const hostname = location.hostname;
  //   const scripts = [];
  //   try {
  //     document.querySelectorAll('script').forEach((s) => {
  //       if (!isExecutableScript(s)) return; // 排除 JSON-LD / 结构化数据等非 JS 脚本
  //       const t = s.textContent || s.innerText || '';
  //       if (t && t.length > 30) scripts.push(t);
  //     });
  //   } catch (e) {}
  //   const links = [];
  //   try {
  //     document.querySelectorAll('a[href]').forEach((a) => {
  //       links.push({ href: a.getAttribute('href'), text: (a.innerText || a.textContent || '').trim().slice(0, 40) });
  //     });
  //   } catch (e) {}
  //   const iframeSrcs = [];
  //   try {
  //     document.querySelectorAll('iframe,frame,object,embed').forEach((f) => {
  //       if (_isStaleFrame(f)) return;   // 上一路由残留的框架不算本页证据（见 _snapshotFramesBeforeRoute）
  //       const s = f.getAttribute('src') || f.getAttribute('data-src') || '';
  //       if (s) iframeSrcs.push(s);
  //     });
  //   } catch (e) {}
  //   // meta refresh 跳转（#4 资源解析器用作种子）：提取 url 与延时
  //   const metaRefreshUrls = [];
  //   try {
  //     document.querySelectorAll('meta[http-equiv]').forEach((m) => {
  //       const he = (m.getAttribute('http-equiv') || '').toLowerCase();
  //       if (he !== 'refresh') return;
  //       const c = m.getAttribute('content') || '';
  //       const um = c.match(/url\s*=\s*['"]?\s*([^'"\s]+)/i);
  //       if (!um || !um[1]) return;
  //       const dm = c.match(/^\s*(\d+)\s*;/);
  //       metaRefreshUrls.push({ url: um[1], delay: dm ? parseInt(dm[1], 10) : 0, originalContent: c });
  //     });
  //   } catch (e) {}
  //   let html = '';
  //   try { html = document.documentElement.outerHTML || ''; } catch (e) {}
  // 
  //   // 同步增强：扫描正文/HTML 文本中内嵌的下载直链（如 meta refresh 指向的 .zip 真实地址）。
  //   // 同步执行、不阻塞主判定；保守：只增强「检测」，不主动 block。
  //   const seen = new Set(links.map((l) => l.href));
  //   let bodyText = '';
  //   try { bodyText = (document.body && document.body.innerText) || ''; } catch (e) {}
  //   const textHtml = (html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
  //   const combinedText = bodyText + '\n' + textHtml;
  //   DLINK_URL_RE.lastIndex = 0;
  //   let mm;
  //   while ((mm = DLINK_URL_RE.exec(combinedText)) !== null) {
  //     const u = mm[0];
  //     if (isDlLink(u) && !seen.has(u)) { seen.add(u); links.push({ href: u, text: '(页面文本内嵌下载链接)' }); }
  //   }
  // 
  //   return { hostname, title: document.title || '', html, scripts, links, iframeSrcs, metaRefreshUrls, _seen: seen,
  //     // ★ 2026-11-24：供「下载链接运行时改写」维度使用（见 installDownloadHrefWatch）
  //     hrefRewrites: _dlHrefRewrites };
  // }
  // 
  // ★ ICP 权威核验的「值得查」门控（隐私优先）。
  // 核验请求会把本站注册域名发给第三方备案查询接口，因此绝不能对所有站点无脑查询。
  // 仅在以下三种「核验结果确实会改变判定」的场景才发起，其余一律只用页面文本扫描：
  //   ① 页面展示了备案号 → 需要验真伪，才能揪出「盗用他人备案号」的钓鱼站（#3）；
  //   ② .cn 域名但页面找不到任何备案标识 → 可能只是没在页面展示，查一次避免「缺备案号」误扣；
  //   ③ .cn **且**已判定域名仿冒 → 若权威库确认确有备案，则跳过仿冒判定（#2），根治境内品牌站误伤。
  // ★ 2026-12-14：③ 加了「且是 .cn」。境外品牌站的注册域发给国内备案接口必然查无记录，
  //   等 8–10 秒白跑一趟，还把域名白白发给第三方；而它的判定已不再依赖备案（见 engine 的
  //   detIcpMissing / _spoofBaseWeight）。
  function needIcpVerify(settings, data) {
    if (!settings || settings.icpApiVerify === false) return false;
    if (lastResult && (lastResult.allowlisted || lastResult.disabled)) return false; // 白名单/停用站不查
    const icp = data.icp || {};
    if (icp.hasIcpNumber) return true;                                   // ① 验真伪
    const isCn = (location.hostname || '').toLowerCase().endsWith('.cn');
    if (isCn && !icp.hasGovIcp) return true;                             // ② 防误扣
    /* ③ 防误伤品牌站 —— 只对 .cn 有意义（旧：if (lastResult && lastResult.spoof) return true;） */
    if (isCn && lastResult && lastResult.spoof) return true;
    return false;
  }

  // 本页是否存在指向「下载黑名单」域名的链接（按注册域名逐级后缀匹配，覆盖换子域的载荷桶）
  function anyLinkInBlacklist(data, domains) {
    const set = new Set(domains);
    for (const l of (data.links || [])) {
      const href = (l && l.href) || '';
      if (!href) continue;
      let h = '';
      try { h = new URL(href, location.href).hostname.toLowerCase().replace(/^www\./, ''); } catch (e) { continue; }
      if (!h) continue;
      if (set.has(h)) return true;
      const parts = h.split('.');
      for (let i = 1; i < parts.length - 1; i++) {
        if (set.has(parts.slice(i).join('.'))) return true;
      }
    }
    return false;
  }

  // 等待页面加载到 complete（图片/子帧加载完），最多等 timeoutMs 兜底，避免「页脚备案号尚未渲染」就判定。
  function waitPageSettled(timeoutMs) {
    return new Promise((resolve) => {
      if (document.readyState === 'complete') return resolve();
      const start = Date.now();
      const iv = setInterval(() => {
        if (document.readyState === 'complete' || (Date.now() - start) >= timeoutMs) {
          clearInterval(iv);
          resolve();
        }
      }, 200);
    });
  }

  // 关键异步补强（必须在主判定之前 await 完成）：ICP 权威核验 + 域名年龄 + 下载黑名单。
  // 这些项会改变判定（尤其 ICP 核验决定「是否扣缺备案号 18 分」），若像旧逻辑那样「先判定、后补强」，
  // 就会出现「首屏 70 分（缺备案）→ 补强后 52 分」的评分跳变与重复记录。
  // ★ 2026-11-09：三项补强改为**并行**。它们彼此不依赖，原先却是三次串行 await，
  //   于是弹窗时间 = ICP 超时 + 本地读 + RDAP 超时 的**累加**（.cn 站最坏 8+0+6 ≈ 14s）。
  //   并行后只取决于最慢的一项，且由调用方传入剩余预算（budgetMs）做硬截止。
  // 入参 budgetMs：距判定总截止还剩多少毫秒（见 run() 里的 JUDGE_BUDGET_MS）。
  async function collectCriticalEnrichments(settings, data, budgetMs, onLateIcp) {
    // 原作者的「云端官网库」查询步骤已于 2026-11-01 移除。
    // 移除原因：源由第三方控制且无签名校验，命中即撤销告警，存在漏放风险。
    // 原文备份：.bak_20261101010207_remove-cloud/content.js
    // 日后若改用自有名单，在此恢复查询步骤，并配合 background.js 的「我的云端库」模板启用。
    const jobs = [];
    // 1) ICP 权威核验（三态：确有备案 / 确认无备案 / 查询失败）。失败时后台返回 {queried:false}，引擎回退页面文本扫描。
    if (needIcpVerify(settings, data)) {
      jobs.push(sendMsg({ type: 'sf-icp-verify', hostname: location.hostname })
        // 旧：.then((ra) => { if (ra && ra.queried) data.icpAuth = ra; })
        // ★ 2026-11-24：慢结论不再阻塞判定，改为「先判定、后补强」——
        //   实测 uapis 对**无备案**域名要 8~10s 才回 404（有备案只要 70~200ms），
        //   而本函数最多等 budgetMs（≈2.2s）。以前等不到就永远丢掉结论：
        //   页面明明展示了备案号、权威库也查实"本域名无记录"，却因为「没等到」而不判
        //   「盗用他人备案号」55 分（ai.deekseep-e.com.cn 因此长期停在 45 分）。
        //   现在：判定前拿到 → 照旧走正常路径；判定后才拿到 → 只要它会让结论变严，就重判一次。
        .then((ra) => {
          if (!ra || !ra.queried) return;
          data.icpAuth = ra;
          if (!data._judged) return;        // 判定前拿到，正常路径已经用上，不必重判
          if (data._lateIcpDone) return;
          const icp = data.icp || {};
          // 只处理「会让判定变严」的一种组合：页面展示了备案号（或挂了官方备案查询入口），
          // 权威库却确认本域名无记录 → 引擎判「盗用他人备案号」55 分。
          // 反向（迟到确认"确有备案"→ 少扣「缺备案号」18 分）**故意不重判**：那只会让分数
          // 往下跳（先报危、后变安全），既无安全收益，又制造判定抖动与重复记录。
          if (ra.hasIcp || !(icp.hasIcpNumber || icp.hasBeianLink)) return;
          data._lateIcpDone = true;
          if (typeof onLateIcp === 'function') onLateIcp(ra);
        })
        .catch(() => {}));
    }
    // 2) 下载黑名单（纯本地读）：只有本页确实存在指向黑名单域名的链接时才注入（供评分加分 + 页面级拦截提示）。
    jobs.push(sendMsg({ type: 'sf-dl-blacklist' })
      .then((rb) => {
        const domains = (rb && rb.domains) || [];
        if (domains.length) data.dlBlacklist = domains;
      })
      .catch(() => {}));
    // 3) 域名年龄（RDAP，查不到则保持 undefined，引擎优雅跳过）。
    jobs.push(sendMsg({ type: 'sf-domain-age', hostname: location.hostname })
      .then((r) => { if (r && typeof r.days === 'number') data.domainAgeDays = r.days; })
      .catch(() => {}));
    // 4) 银狐防护云端名单（FoxAPI）：不显示横幅，只取回「是否在合作者云端信任名单中」，
    //    供主判定里作为 +45 分的补充判据。未启用时一次请求都不发。
    const _fxOn = !!(settings && settings.threatIntel && settings.threatIntel.enabled &&
      settings.threatIntel.providers && settings.threatIntel.providers.foxapi &&
      settings.threatIntel.providers.foxapi.enabled);
    if (_fxOn) {
      jobs.push(sendMsg({ type: 'sf-foxapi-lookup', hostname: location.hostname })
        .then((r) => { if (r && r.ok) data.foxapi = r; })
        .catch(() => {}));
    }
    // ★ 总预算：即使某个第三方接口卡在后台超时边缘，也不能让"弹窗"无限期等下去。
    //   到点就用现有数据先判定（后台对同一 tab 的深度补强仍可能再重判一次，去重逻辑照旧）。
    //   budgetMs 由 run() 按「5s 总预算 - 已用时间」算出；不传时退回 4500ms（老调用点兼容）。
    const budget = (typeof budgetMs === 'number' && isFinite(budgetMs))
      ? Math.max(0, Math.min(4500, budgetMs))
      : 4500;
    if (budget <= 0) return;   // 预算已耗尽：不再等，直接让调用方用现有数据判定
    let timer = null;
    const timeout = new Promise((resolve) => { timer = setTimeout(resolve, budget); });
    try {
      await Promise.race([Promise.all(jobs), timeout]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  // 深度异步补强：同域 .txt 内嵌下载链接 + BFS 资源下挖（耗时可达 10s）。
  // 仅当确实补到「新」下载入口时才重判一次；后台按 tabId 去重，不会重复计数 / 重复记录。
  // 注意：此处不再做 ICP 核验 / 域名年龄 / 黑名单 —— 那些已在 collectCriticalEnrichments 完成，
  // 否则再次设置 data.icpAuth 等会触发「结果变更」假阳性，造成无谓的重判与跳变。
  // ★ 2026-11-11：新增 gen（沿用调用方 run() 的代数），用于在换路由后丢弃迟到的重判。
  async function enrichDeepAsync(settings, chained, data, gen) {
    // 换路由后没必要再下挖旧页面的 .txt / 脚本（既浪费流量也会把旧页链接塞进新路由的判定）
    if (gen != null && gen !== runGen) return;
    if (!settings || !settings.enabledGlobal) return;
    let changed = false;

    // 1) 同域 .txt 文件解析，提取隐藏的压缩包/网盘直链（银狐常用 .txt 藏真实下载地址）
    const seen = data._seen || new Set(data.links.map((l) => l.href));
    const txtHrefs = data.links
      .map((l) => l.href)
      .filter((h) => TXT_EXT_RE.test(h || ''))
      .filter((h) => { try { return new URL(h, location.href).hostname === location.hostname; } catch (e) { return false; } })
      .slice(0, 3);
    for (const href of txtHrefs) {
      try {
        const ctrl = new AbortController();
        const timer = setTimeout(() => { try { ctrl.abort(); } catch (e) {} }, 5000);
        const rr = await fetch(href, { cache: 'no-store', signal: ctrl.signal });
        clearTimeout(timer);
        if (!rr.ok) continue;
        const txt = await rr.text();
        DLINK_URL_RE.lastIndex = 0;
        const localSeen = new Set();
        let m2;
        while ((m2 = DLINK_URL_RE.exec(txt)) !== null) {
          const u = m2[0];
          if (isDlLink(u) && !seen.has(u) && !localSeen.has(u)) {
            seen.add(u); localSeen.add(u);
            data.links.push({ href: u, text: '(.txt 文件内嵌下载链接)' });
            changed = true;
          }
        }
      } catch (e) { /* 跨域/超时/404 等，静默忽略 */ }
    }
    // 2) BFS 资源解析器：异步下挖脚本内直链 / 重定向链 / 同域 .txt 递归 / iframe。
    try {
      if (typeof SF_RESOLVER !== 'undefined' && SF_RESOLVER.resolve) {
        const pageUrl = location.href;
        const initialData = {
          inlineScripts: (data.scripts || []).map((t) => ({ text: t })),
          metaRefreshUrls: data.metaRefreshUrls || [],
          iframeSrcs: data.iframeSrcs || [],
          links: data.links,
          pageText: (data.html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ')
        };
        const graph = await SF_RESOLVER.resolve(pageUrl, initialData, {
          maxDepth: 3, maxTotalResources: 20, perResourceTimeout: 2000,
          totalTimeout: 5000, maxRedirects: 5, maxTxtRecursion: 2
        });
        for (const d of (graph.downloadLinks || [])) {
          const href = d.href;
          if (href && !seen.has(href)) { seen.add(href); data.links.push({ href: href, text: d.text || '(.txt 内嵌)' }); changed = true; }
        }
      }
    } catch (e) { /* 解析器异常不影响主判定 */ }

    // 仅当真正补到新下载入口时才重判一次（且 analyzeAndAct 内部 danger 已去重上报）。
    if (changed) analyzeAndAct(settings, chained, data, gen);
  }

  // 备案号识别：实现已迁到 src/platform/collect/icp.js
  function extractIcp() { return _COLLECT ? _COLLECT.extractIcp() : { hasIcpNumber: false, hasGovIcp: false, hasBeianLink: false, icpNumber: null }; }

  // // ⚠️ 2026-08-31 加固：原实现只读 document.body.innerText，取不到三类常见写法 ——
  // //   ① 备案号写在被 CSS 折叠/隐藏的页脚容器里（innerText 跳过不可见文本）；
  // //   ② 备案号只作为 <a title="..."> / alt 属性存在；
  // //   ③ 页脚仅放一个指向 beian.miit.gov.cn 的官方备案查询链接。
  // // 采集不到就会被「缺备案号」维度扣分，实测 www.52pojie.cn / www.lanzou.com 均因此误报。
  // // 现改为 innerText → textContent → innerHTML 三级兜底，并额外识别官方备案查询链接。
  // function extractIcp() {
  //   let hasIcpNumber = false, hasGovIcp = false, hasBeianLink = false, icpNumber = null;
  //   try {
  //     const body = document.body;
  //     const t = (body && (body.innerText || body.textContent)) || '';
  //     const raw = (body && body.innerHTML) || '';
  //     const scan = t + '\n' + raw;
  //     const m = scan.match(/[\u4e00-\u9fa5]?ICP备[\s]*[A-Za-z0-9]+号?-?\d*/i) ||
  //               scan.match(/ICP备案号[\s]*[：:]?[\s]*[A-Za-z0-9]+号?/i) ||
  //               scan.match(/[\u4e00-\u9fa5]?ICP证\s*\d+号/i);
  //     if (m) { hasIcpNumber = true; icpNumber = m[0].trim(); }
  //     if (/公网安备\s*\d+号?|网安备|联网备案/i.test(scan)) hasGovIcp = true;
  //     // 官方备案查询入口：工信部 / 全国互联网安全管理服务平台
  //     if (/beian\.miit\.gov\.cn|beian\.gov\.cn|tsm\.miit\.gov\.cn/i.test(raw)) hasBeianLink = true;
  //   } catch (e) {}
  //   return { hasIcpNumber, hasGovIcp, hasBeianLink, icpNumber };
  // }
  // 
  // ===== 5.23：下载入口识别与禁用 → src/app/content/dl-entry/ =====
  // 原先这里约 330 行。按「纯判定 / 有副作用」拆成同一个目录的两个文件：
  //   identify.js —— 只读 DOM 的判定：URL 像不像下载物、元素像不像入口、从入口抠地址
  //   guard.js    —— 灰化 + 账本 + 恢复 + 点击拦截（有副作用，全局只此一份）
  // 识别之所以要单独可复用：手势信标判「点的是不是下载入口」也用它 —— 两边判据必须是同一套，
  //   否则会出现「界面把按钮灰了（认作入口），信标却说是弱手势」，后台不给这次下载背书。
  //
  // ⚠️ blockAllDownloadEntries 仍留在本文件：它是「装一整套拦截钩子」的**编排**
  //   （window.open / a.click 原型 / 全局点击守卫 / 表单提交 / MutationObserver /
  //    探测器 / 载荷嗅探），要碰 observer、probeHiddenDownloadResolvers 等主流程状态。
  // 旧实现原文见 .bak/20261203_0023_step5_23_dl_entry/content/content.js 的 1566-1894 行。
  const DL_ENTRY = createDlEntryGuard({
    doc: document,
    loc: location,
    // 分类能力来自判定引擎（SF_ANALYZER）；它缺失时 isDownloadUrl 只剩 blob:/data: 两条硬判据
    classifyLink: function (u) { return (SF && typeof SF.classifyLink === 'function') ? SF.classifyLink(u) : ''; },
    // 下面四个是主流程的开关量，必须**调用时**再读（它们是 let，会被反复改写）
    isUnblocked: function () { return unblocked; },
    isDangerActive: function () { return dangerActive; },
    isFullLockdown: function () { return fullLockdown; },
    isNextAllowed: isNextAllowed,
    // 弹「下载已被拦截」的大弹窗（本文件里定义，函数声明已提升）
    showDownloadBlocked: showDownloadBlocked
  });

  /* 薄壳：调用点（isDownloadEntry 15 处、neutralize 13 处…）与测试锚点全部不动。 */
  function isDownloadUrl(url) { return DL_ENTRY.isDownloadUrl(url); }
  function elementText(el) { return DL_ENTRY.elementText(el); }
  function isSfUiElement(el) { return DL_ENTRY.isSfUiElement(el); }
  function isDownloadEntry(el) { return DL_ENTRY.isDownloadEntry(el); }
  function findDownloadAncestor(el) { return DL_ENTRY.findDownloadAncestor(el); }
  function getEntryDownloadUrl(el) { return DL_ENTRY.getEntryDownloadUrl(el); }
  function neutralize(el) { DL_ENTRY.neutralize(el); }
  function restoreEntryHandlers(el) { DL_ENTRY.restoreEntryHandlers(el); }
  function restoreBlockedEntries() { DL_ENTRY.restoreBlockedEntries(); }
  function blockHandler(e) { return DL_ENTRY.blockHandler(e); }

  // 账本（被灰化的元素列表 + 计数）现在由 guard 持有，这里只留两个只读出口。
  // 旧实现是本文件的 `const _blockedEls = []` 与 `let blockedCount = 0`（见 125 行）。

  // ===== 5.28：判危后的「页面总闸」→ src/app/content/lockdown/ =====
  // 原先这里 113 行，把七条能触发下载的通道一次性堵上：
  //   灰化入口 / 劫持 window.open / 劫持 a.click / location 守卫 /
  //   click·mousedown·pointerdown 捕获 / 表单 submit / MutationObserver，
  //   再启动两个「找隐藏分发域」的观察器。
  // 现在整块在 app 层（七条通道各自独立，删一条不影响其余），本文件只注入判定端口。
  // 判定必须**调用时求值**：unblocked / dangerActive / analyzing / navBlock 都是 let，
  //   装配时取值会冻住它们（旧实现踩过：用户放行后仍然拦）。
  // 旧实现原文见 .bak/20261203_1011_step5_28_foxapi/src/content/main.js 的 1375-1486 行。
  const LOCKDOWN = createLockdown({
    doc: document,
    win: window,
    MutationObserver: MutationObserver,
    setTimeout: PORT_TIMEOUT,
    hostname: function () { return location.hostname; },
    byId: function (id) { return NATIVE.byId(id); },
    isUnblocked: function () { return unblocked; },
    isNextAllowed: isNextAllowed,
    isNavBlock: function () { return navBlock; },
    isDangerActive: function () { return dangerActive; },
    isAnalyzing: function () { return analyzing; },
    isDownloadUrl: isDownloadUrl,
    isDownloadEntry: isDownloadEntry,
    neutralize: neutralize,
    dangerNavBlocked: dangerNavBlocked,
    installLocationGuard: installLocationGuard,
    globalClickGuard: globalClickGuard,
    showDownloadBlocked: showDownloadBlocked,
    showAnalyzingHint: showAnalyzingHint,
    scheduleHarvestPayloads: scheduleHarvestPayloads,
    harvestPayloadTargets: harvestPayloadTargets,
    probeHiddenDownloadResolvers: probeHiddenDownloadResolvers
  });
  /* 薄壳：启动处的调用与测试锚点不动。 */
  function blockAllDownloadEntries() { LOCKDOWN.engage(); }

  // ===== 5.26：观察器族 → src/app/content/observers/ =====
  // 原先这里 176 行两块：
  //   · 跳转端点探测 —— 判危后跟最多两个**同源**端点，把藏在跳转后面的分发域找出来；
  //   · 载荷链接静态嗅探 —— 判危后静态扫 DOM（href / data-* / meta refresh / 内联脚本），
  //     把「写死在页面里、但没人点所以永远学不到」的载荷域记下来。
  // 两者都只「读 DOM + 往后台送一条消息」：不改页面、不碰主流程标志，delete 掉不影响判定与拦截。
  // 「运行时取链探测」的开关归探测模块自己 —— 它是唯一会**主动开后台标签页**的行为。
  // 旧实现原文见 .bak/20261203_0053_step5_26_dialogs_observers/content/content.js 的 1722-1897 行。
  const PROBE = createResolverProbe({
    storageSync: HOST.storage && HOST.storage.sync,
    entries: function () { return DL_ENTRY.els(); },
    regDomain: regDomainOf,
    absolutize: absolutizeUrl,
    hostname: function () { return location.hostname; },
    send: function (payload) {
      try {
        HOST.runtime.sendMessage(payload, function () { try { void HOST.runtime.lastError; } catch (e) {} });
      } catch (e) {}
    },
    log: function (m) { try { console.log(m); } catch (e) {} }
  });

  const PAYLOAD = createPayloadHarvest({
    doc: document,
    entries: function () { return DL_ENTRY.els(); },
    regDomain: regDomainOf,
    absolutize: absolutizeUrl,
    hostname: function () { return location.hostname; },
    // 两个只读开关量，调用时求值
    isBlocked: function () { return unblocked; },
    isDanger: function () { return dangerActive; },
    send: function (payload) {
      try {
        HOST.runtime.sendMessage(payload, function () { try { void HOST.runtime.lastError; } catch (e) {} });
      } catch (e) {}
    },
    now: function () { return Date.now(); },
    setTimeout: PORT_TIMEOUT,
    clearTimeout: PORT_CLEAR_TIMEOUT
  });

  /* 薄壳：调用点（analysis 完成后、DOMContentLoaded/load/2.5s 补扫、载荷嗅探的几处）与测试锚点不动 */
  function probeHiddenDownloadResolvers() { return PROBE.run(); }
  function scheduleHarvestPayloads(delay, force) { PAYLOAD.schedule(delay, force); }
  function harvestPayloadTargets(force) { return PAYLOAD.run(force); }

  // ===== 5.25：dangerNavBlocked / installLocationGuard / globalClickGuard =====
  // 三个实现已搬进 src/app/content/hard-guards/index.js（与 installHardGuards 同一个模块 ——
  //   它们只被那套装钩子的流程调用，分开就要互传一堆判定端口）。
  // 留薄壳是因为调用点分散在 blockAllDownloadEntries 与两处 addEventListener ——
  //   名字一动就要满文件改，而壳的函数体只有一条转发。
  // 旧实现原文见 .bak/20261203_0045_step5_25_content_rest/content/content.js 的 1907-1991 行。
  function dangerNavBlocked(url) { return HARD_GUARDS.dangerNavBlocked(url); }
  function installLocationGuard() { HARD_GUARDS.installLocationGuard(); }
  function globalClickGuard(e) { return HARD_GUARDS.globalClickGuard(e); }

  // ===== 警告浮层 =====
  const SHIELD_SVG = '<svg class="sf-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z" fill="rgba(255,90,90,.16)" stroke="#ff7a7a" stroke-width="1.4"/>' +
    '<path d="M12 8v5" stroke="#ffd36e" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="12" cy="16.4" r="1.25" fill="#ffd36e"/></svg>';

  // 主拦截浮层当前所在的根节点（供二次确认等子视图更新动作表）
  // 5.30：根节点由 warn-overlay 模块持有（WARN.root()），本文件不再保留第二份引用。
  // let warningOverlay = null;

  // 黑名单条目归一化：允许用户粘贴带协议/路径的地址
  function normBlackDomain(d) {
    return String(d || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  }
  // 当前站点是否已命中自定义恶意域名黑名单（含父域匹配）
  // 2026-11-11：改由 analyzer 的 matchHostList 统一匹配，自定义黑名单现在也支持 `*` / `?` 通配；
  //   旧实现保留为回退分支（normBlackDomain + 精确/子域比较）。
  function isHostBlacklisted(host, list) {
    try {
      if (SF && typeof SF.matchHostList === 'function') return SF.matchHostList(host, list, 'customBlack');
    } catch (e) {}
    const h = String(host || '').toLowerCase().replace(/^www\./, '');
    if (!h) return false;
    return (Array.isArray(list) ? list : []).some(function (d) {
      d = normBlackDomain(d);
      return d && (h === d || h.endsWith('.' + d));
    });
  }

  // ★ 2026-11-23：用户自定义「黑名单例外」。
  //   与自定义白名单共用同一套通配护栏（customException 策略当前与 customWhite 逐位相同：
  //   `*` 不跨标签、`?.foo.com` 归一为后缀、TLD 位禁通配），所以直接复用 matchHostList。
  function isUserException(host, list) {
    try {
      if (SF && typeof SF.matchHostList === 'function') return SF.matchHostList(host, list, 'customException');
    } catch (e) {}
    const h = String(host || '').toLowerCase().replace(/^www\./, '');
    if (!h) return false;
    return (Array.isArray(list) ? list : []).some(function (d) {
      const v = normBlackDomain(d);
      return v && (h === v || h.endsWith('.' + v));
    });
  }

  // ★ 2026-11-23：**三层「例外」优先矩阵**（页面判定与快速通道共用）。
  //   真正的实现已收进 analyzer（SF.resolveListTier），此处只做一次薄包装：
  //     · 内容脚本多一份「可信分发域名」名单（isTrustedDispatch），analyzer 不认识它，
  //       因此以 extraOfficial 参数传进去，保证「内置白名单」那一档与旧版完全等价；
  //     · analyzer 未加载（极早期）时返回空结论，等同旧版的「都没命中」，不会误拦也不会误放。
  //   顺序（自高到低，与设置页说明、README 完全一致）：
  //     ① 云端例外（含路径级） ② 云端黑名单（含路径级） ③ 内置例外 ④ 内置黑名单
  //     ⑤ 用户例外 ⑥ 用户自定义黑名单 ⑦ 云端白名单（路径级→整站）→ 内置白名单 → 用户白名单
  // 旧实现（2026-11-23 首次落地时的内联版本，保留作对照）：
  /*
  function resolveListTier(settings, host, href) {
    const h = (host || '').toLowerCase();
    const s = settings || {};
    if (SF.isCloudExceptionUrl && SF.isCloudExceptionUrl(href)) return { kind: 'exc', key: 'cloudException' };
    if (SF.isCloudException && SF.isCloudException(h)) return { kind: 'exc', key: 'cloudException' };
    if (SF.matchCloudBadUrl && SF.matchCloudBadUrl(href)) return { kind: 'bad', key: 'cloudBlackPath' };
    if (SF.isCloudBad && SF.isCloudBad(h)) return { kind: 'bad', key: 'cloudBlack' };
    if (SF.isBuiltinException && SF.isBuiltinException(h)) return { kind: 'exc', key: 'builtinException' };
    if (SF.isBuiltinBad && SF.isBuiltinBad(h)) return { kind: 'bad', key: 'builtinBlack' };
    if (isUserException(h, s.exceptionDomains)) return { kind: 'exc', key: 'customException' };
    if (isHostBlacklisted(h, s.customBadDomains)) return { kind: 'bad', key: 'customBlack' };
    if (SF.matchCloudWhiteUrl && SF.matchCloudWhiteUrl(href)) return { kind: 'white', key: 'cloudWhitePath' };
    if (SF.isCloudOfficial && SF.isCloudOfficial(h)) return { kind: 'white', key: 'cloudWhite' };
    if ((SF.isOfficialDomain && SF.isOfficialDomain(h)) || isTrustedDispatch(h)) return { kind: 'white', key: 'builtinWhite' };
    if (isAllowlisted(h, s.allowlist)) return { kind: 'white', key: 'customWhite' };
    return { kind: '', key: '' };
  }
  */
  function resolveListTier(settings, host, href) {
    try {
      if (SF && typeof SF.resolveListTier === 'function') {
        return SF.resolveListTier(host, href, settings, isTrustedDispatch(host));
      }
    } catch (e) {}
    return { kind: '', key: '' };
  }
  // 已拉黑时把按钮直接置为「已完成」态，避免用户重复点击
  function syncBlacklistButton(card) {
    if (!card) return;
    try {
      // 旧：chrome.storage.sync.get({ customBadDomains: [] }, function (s) { … });
      // ★ 2026-11-12：名单以 storage.local 为准，直接读 sync 会把「已拉黑」显示成未拉黑。
      const readList = (typeof SFListStore !== 'undefined' && SFListStore.read)
        ? SFListStore.read
        : function (cb) { HOST.storage.sync.get({ customBadDomains: [] }, cb); };
      readList(function (s) {
        if (!isHostBlacklisted(location.hostname, s && s.customBadDomains)) return;
        let btn = null;
        try { btn = card.querySelector('.sf-btn-blocklist') || document.getElementById('sf-blocklist'); } catch (e) {}
        if (!btn) return;
        try {
          btn.textContent = '✓ 已在自定义恶意域名黑名单';
          btn.disabled = true;
          btn.classList.add('sf-btn-done');
        } catch (e) {}
      });
    } catch (e) {}
  }

  // ===== 5.24：黑名单写入 → src/app/content/blocklist/ =====
  // 原先这里约 80 行：注册域提取、第三方下载域收集、两套写入。
  // 现在「怎么算域名 / 怎么收候选 / 怎么落盘」都在 app 层；
  // 本文件只保留「确认页怎么画、按钮怎么变」——UI 与落盘是两个变更原因。
  //
  // 注册域算法不再在本文件留第二份：直接用 domain/net/host.js 的 registrableDomain
  //   （与后台 ICP / RDAP 查的是同一个 eTLD+1；两份实现各有自己的后缀表，迟早漂移）。
  //   合并前逐用例验过 18 组输入（含畸形）输出完全一致。
  const BLOCKLIST = createBlocklist({
    loc: location,
    queryAll: function (sel) { return NATIVE.qsAll(document, sel); },
    classifyLink: function (u) { return (SF && typeof SF.classifyLink === 'function') ? SF.classifyLink(u) : ''; },
    // 与灰化判定共用同一张「像下载」的词表与同一个 elementText —— 两边各写一份就会漂移
    elementText: elementText,
    downloadTexts: DL_ENTRY.DOWNLOAD_TEXT,
    registrableDomain: registrableDomain,
    getStore: function () { return (typeof SFListStore !== 'undefined') ? SFListStore : null; },
    sync: HOST.storage.sync,
    isHostBlacklisted: isHostBlacklisted,
    t: SFBI
  });

  /* 薄壳：调用点（探测 / 嗅探 / 确认页）与测试锚点不动 */
  function regDomainOf(host) { return registrableDomain(host); }
  function collectThirdPartyDownloadHosts() { return BLOCKLIST.collectThirdPartyDownloadHosts(); }
  function addHostsToGlobalBlacklist(hosts, onDone) { BLOCKLIST.addHosts(hosts, onDone); }

  // 「添加到自定义恶意域名黑名单」的确认页：当前页固定加入，第三方下载域由用户勾选。
  function showBlacklistConfirm(card, result, hosts) {
    const pageHost = String(location.hostname || '').toLowerCase().replace(/^www\./, '');
    const rows = hosts.map(function (h) {
      return '<label class="sf-bl-row"><input type="checkbox" data-bl-host="' + escapeHtml(h) + '" checked>' +
             '<span>' + escapeHtml(h) + '</span></label>';
    }).join('');
    card.innerHTML =
      SHIELD_SVG +
      '<h2 class="sf-title">加入黑名单</h2>' +
      '<p class="sf-sub">当前页面 <b>' + escapeHtml(pageHost) + '</b> 会加入自定义恶意域名黑名单。<br>' +
      '下面是从本页找出的第三方下载域名（银狐常换落地页、复用同一个投递域名，拉黑它更有价值），勾选后一并加入：</p>' +
      '<div class="sf-bl-list">' + rows + '</div>' +
      '<div class="sf-actions">' +
      '<button class="sf-btn sf-btn-leave" id="sf-bl-cancel" data-sf-act="bl-cancel" type="button">返回</button>' +
      '<button class="sf-btn sf-btn-continue" id="sf-bl-commit" data-sf-act="bl-commit" type="button">加入选中</button>' +
      '</div>' +
      '<p class="sf-foot">不确定来源是否恶意时请不要勾选：误加会连坐影响后续访问，可在设置页逐条删除。</p>';
    const root = WARN.root() || card;
    const acts = sfMainActions(card, result);
    acts['bl-cancel'] = function () { try { sfRenderMainCard(root, card, result); } catch (e) {} };
    acts['bl-commit'] = function () {
      const picked = [];
      try {
        const boxes = NATIVE.qsAll(card, 'input[data-bl-host]');
        for (let i = 0; i < boxes.length; i++) {
          if (boxes[i].checked) picked.push(boxes[i].getAttribute('data-bl-host'));
        }
      } catch (e) {}
      addHostsToGlobalBlacklist([pageHost].concat(picked), function (ok, added) {
        try {
          // ★ 2026-11-30：英文里不该出现中文顿号「、」，分隔符随语言
          if (ok) showToast(added.length ? ('已加入黑名单：' + added.join(SFBI('、', ', '))) : '这些域名已在黑名单中');
          else showToast('加入自定义恶意域名黑名单失败，请重试');
        } catch (e) {}
        try { sfRenderMainCard(root, card, result); } catch (e) {}
        try { syncBlacklistButton(card); } catch (e) {}
      });
    };
    sfBindUiActions(root, acts);
  }

  // ★ 用户主动「添加到自定义恶意域名黑名单」：写入 customBadDomains（storage.local，跨站点永久生效；
  //   2026-11-12 起由 SFListStore 落盘，small 名单仍会镜像回 sync 以保留跨设备同步）。
  //   设计变更（2026-11-03）：判危本身**不再自动拉黑**（原逻辑会把 84 分的页面自动记入
  //   sfBlockedHosts，导致二次访问被连坐判 100 分，误报无法复查）。现在只有用户点这个按钮才拉黑。
  // 5.24：读写名单与提示文案都搬到 src/app/content/blocklist/。
  // 这里只剩「把结果体现到按钮上」——「怎么写页面」和「怎么落盘」是两个变更原因，
  // 混在一处时，改个文案要重新审一遍存储逻辑（这个项目已经为此吃过几次亏）。
  function addHostToGlobalBlacklist(btn) {
    BLOCKLIST.addCurrentHost(function (ok, msg) {
      if (!btn) return;
      try {
        if (ok) {
          btn.textContent = '✓ 已加入自定义恶意域名黑名单';
          btn.disabled = true;
          btn.classList.add('sf-btn-done');
        } else {
          btn.textContent = '加入失败，请重试';
        }
      } catch (e) {}
      if (msg) { try { showToast(msg); } catch (e) {} }
    });
  }

  // ★ 2026-11-12：拦截弹窗「访问正确的页面」——从被拦主机名推断品牌，打开该品牌的真实官网。
  //   ⚠️ 以下 1)~4) 描述的是 **2026-11-18 之前**的行为，保留作为改动依据；现行流程见下方 11-18 注释。
  //
  //   数据链路（全部本地，无网络请求）：
  //     1) analyzer.resolveCorrectSite(host)：内置表（rules/iocs.js 的 CORRECT_SITE_CATALOG）
  //        → 云端补录（whitelist.json 的 correct_sites，由设置页同步后写入 storage.local）；
  //     2) 字面查表落空时，再由 analyzer 复用检测链路（detectSpoof）的结论推一次：
  //        typo（huorlong.cn → huorong.cn）/ branddomain（todesk.com.cn → todesk.com）；
  //     3) 命中：新标签页打开 https://<官网>/；
  //     4) 仍未命中：新标签页打开说明页 ui/no-correct-site.html?host=…，
  //        文案为「你访问的页面暂时没有已被收录的正确域名，或已被作者证实为应被拦截的页面。
  //                如果你认为这是一个错误，请在扩展的反馈页面向作者发送反馈。」
  //
  //   为什么统一走后台开标签页：内容脚本没有 tabs 权限，window.open 又会被本页的
  //   弹窗策略（部分仿冒站会重写 window.open）拦掉，按钮就成了「点了没反应」。
  //   后台 chrome.tabs.create 不受页面策略影响，失败时才退回 window.open 兜底。
  // ★ 2026-11-18：改为**无条件**打开说明页，由说明页列出全部已收录官网（支持多官网 / 链接级官网）。
  //   旧实现（下面注释保留）是「命中一个官网就直接跳过去」；问题有三：
  //     ① 一个品牌常有多个官网（WorkBuddy：workbuddy.cn 与 codebuddy.cn/work/），
  //        替用户挑一个，等于把另一个入口藏起来了；
  //     ② 有些软件没有主机名意义上的官网（qBittorrent Enhanced Edition 只发 GitHub Releases），
  //        「主机名」模型表达不了，旧逻辑只能落到「暂未收录」；
  //     ③ 直接跳转会立刻离开扩展能解释的上下文 —— 用户看不到「为什么把你送到这里」。
  //   现在统一先到说明页：有官网就逐条列出（带自定义文案），没有就显示提示与反馈入口。
  //   ⚠️ 站点数据不通过 query 传递：说明页自己读 storage.local 的 sfCloudCorrect 再解析，
  //     避免超长 URL、二次编码，以及「页面显示与扩展内部结论不一致」。
  function openCorrectSite() {
    let host = '';
    try { host = String(location.hostname || '').toLowerCase().replace(/^www\./, ''); } catch (e) {}

    let target = '';
    try { target = HOST.runtime.getURL('ui/no-correct-site.html'); } catch (e) { target = ''; }
    if (!target) { try { showToast('暂时无法打开说明页，请稍后重试'); } catch (e) {} return; }
    target += '?host=' + encodeURIComponent(host || '');

    const fallbackOpen = function () {
      try { window.open(target, '_blank', 'noopener,noreferrer'); } catch (e) {}
    };
    try {
      HOST.runtime.sendMessage({ type: 'SF_OPEN_TAB', url: target, active: true }, function (res) {
        // 后台不可用 / 未响应 → 用页面自己的 window.open 兜底（可能被页面策略拦，但聊胜于无）
        if (HOST.runtime.lastError || !res || !res.ok) fallbackOpen();
      });
    } catch (e) { fallbackOpen(); }

    try { showToast('已在新标签页打开说明页，请核对页面列出的官方地址'); } catch (e) {}
    /*
    // ===== 旧实现（2026-11-12）：命中官网直接跳转，未命中才开说明页 —— 保留备查 =====
    let host = '';
    try { host = String(location.hostname || '').toLowerCase().replace(/^www\./, ''); } catch (e) {}

    let hit = null;
    try {
      if (SF && typeof SF.resolveCorrectSite === 'function') hit = SF.resolveCorrectSite(host);
    } catch (e) {}

    let target = '';
    if (hit && hit.domain) {
      target = 'https://' + hit.domain + '/';
    } else {
      try { target = HOST.runtime.getURL('ui/no-correct-site.html'); } catch (e) { target = ''; }
      if (!target) { try { showToast('暂时无法打开说明页，请稍后重试'); } catch (e) {} return; }
      target += '?host=' + encodeURIComponent(host || '');
    }

    const fallbackOpen = function () {
      try { window.open(target, '_blank', 'noopener,noreferrer'); } catch (e) {}
    };
    try {
      HOST.runtime.sendMessage({ type: 'SF_OPEN_TAB', url: target, active: true }, function (res) {
        // 后台不可用 / 未响应 → 用页面自己的 window.open 兜底（可能被页面策略拦，但聊胜于无）
        if (HOST.runtime.lastError || !res || !res.ok) fallbackOpen();
      });
    } catch (e) { fallbackOpen(); }

    if (hit && hit.domain) {
      try {
        // 2026-11-12：检测结论回退命中时，域名是「推」出来的而不是查表直出的，
        //   提示语要说清依据，免得用户以为域名没拼错 / 没被仿冒：
        //   typo（huorlong.cn → huorong.cn）：当前域名拼写有误；
        //   branddomain（todesk.com.cn → todesk.com）：主干同名但换了注册局，属仿冒站典型形态。
        const who = hit.product ? '「' + hit.product + '」的' : '';
        showToast(hit.confidence === 'typo'
          ? '已按' + (who || '所属品牌') + '官网打开：' + hit.domain + '（当前域名拼写疑似有误）'
          : hit.confidence === 'branddomain'
            ? '已按' + (hit.product ? '「' + hit.product + '」' : '所属品牌') + '官网打开：' + hit.domain + '（当前域名与品牌同名、但分属其它注册局，疑为仿冒站）'
            : '已在新标签页打开' + who + '官网：' + hit.domain);
      } catch (e) {}
    }
    */
  }

  // ★ 2026-11-12 修复「第二次点『继续访问』无响应」：
  //   事件是委托在浮层根节点上的，动作表存在 root.__sfActions 里，sfBindUiActions 是**整体替换**。
  //   原实现里主卡的动作表只在 showWarning 内联写了一份，二次确认视图又写了一份（没有 continue），
  //   于是「继续访问 → 二次确认 → 返回」重绘主卡后，动作表仍是二次确认那份 ——
  //   data-sf-act="continue" 找不到处理函数，分发器静默 return，按钮看起来完全没反应。
  //   现在主卡动作表集中生成，二次确认的动作表以它为基底再叠加 cc-back / cc-go，
  //   任何一次重绘都不会丢掉主卡按钮的出口。
  // ===== 5.30：警告浮层的视图与生命周期 → src/app/content/warn-overlay/index.js =====
  // 原先这里 238 行：主卡动作表 / 主卡重绘 / showWarning / renderWarning / 二次确认 /
  //   横幅（放行条）/ release 确认 / 温和提示，全部平铺在本文件里。
  // 现在「弹成什么样、怎么挂、怎么保证点得动」在 app 层；
  // 本文件只保留「判危了要弹」「按钮点下去做什么」——两者是两个变更原因。
  // 旧实现原文见 .bak/20261203_1156_step5_30_warn_overlay/src/content/main.js 的 1780-2017 行。
  /* 薄壳：调用点（判定分支、二次确认、横幅重绘）与测试锚点都不动。 */
  function sfMainActions(card, result) { return WARN.mainActions(card, result); }
  function sfRenderMainCard(root, card, result) { WARN.rerenderDanger(result); }
  function showWarning(result) { WARN.showDanger(result); }
  function showBanner(result) { WARN.showBanner(result); }
  function renderBanner(banner, result) { WARN.rerenderBanner(result); }
  function requestRelease() { WARN.showReleaseConfirm(); }
  function updateBannerCount() { WARN.updateBannerCount(); }
  function showWarnHint(result) { WARN.showWarnHint(result); }
  function doRelease() {
    unblocked = true;
    dangerActive = false;
    navBlock = false;
    fullLockdown = false;
    dangerReported = false;
    try { const o = NATIVE.byId('sf-overlay'); if (o) closeEl(o); } catch (e) {}
    try { const b = NATIVE.byId('sf-banner'); if (b) closeEl(b); } catch (e) {}
    // ★ 2026-10-30：改用「已禁用元素账本」直接恢复，不再靠查询重新找一遍。
    //   旧实现用 document.querySelectorAll('[data-sf-blocked]')，一旦查询失效
    //   就会静默跳过恢复 → 页面停在"发白且点不动"的状态。
    restoreBlockedEntries();
    // 二次兜底：账本之外仍有残留（如跨重判遗留）时，再按属性查一遍补齐
    try {
      const rest = NATIVE.qsAll(document, '[data-sf-blocked]');
      if (rest && rest.length) {
        for (let i = 0; i < rest.length; i++) {
          const el = rest[i];
          try {
            el.style.pointerEvents = ''; el.style.opacity = ''; el.style.filter = '';
            if (el.dataset && el.dataset.sfOriginalHref) {
              try { el.setAttribute('href', el.dataset.sfOriginalHref); } catch (e) {}
              delete el.dataset.sfOriginalHref;
            }
            if (el.dataset) delete el.dataset.sfBlocked;
          } catch (e) {}
        }
      }
    } catch (e) {}
    try {
      if (HOST.runtime && HOST.runtime.sendMessage)
        HOST.runtime.sendMessage({ type: 'sf-release', hostname: location.hostname });
    } catch (e) {}
    showToast('⚠️ 已完全放行该站下载入口');
  }

  // ===== 云端官网库命中后：撤销此前的 danger 告警 =====
  //
  //  ★ 为什么需要它（2026-10-05）：
  //   showWarning() 是"只弹不收"的 —— 第 750 行 `if (NATIVE.byId('sf-overlay')) return;`
  //   一旦弹出就不会自动消失。而云端库查询是**异步**的（要发消息给后台），
  //   在它返回之前，页面可能已经因滚动/懒加载触发重判并弹了 danger 卡。
  //   ⇒ 一旦命中官方域名，那张写着「检测到高风险站点」的卡片必须撤掉，
  //      否则用户已经读到了误报文案，体验上等于没修。
  //
  //  ★ 与 doRelease() 的区别（别复用它）：
  //   doRelease 会设 `unblocked = true` —— 那是"用户主动永久放行"，
  //   语义是"这个站我信了"。这里是"判定结果被推翻"，
  //   必须让后续重判走正常逻辑，否则会把一次误报变成永久漏防。
  function revokeWarningIfShown(reason) {
    const ov = NATIVE.byId('sf-overlay');
    const bn = NATIVE.byId('sf-banner');
    const hint = NATIVE.byId('sf-hint');
    // 没有任何告警 UI 出现过 → 无需撤销
    if (!ov && !bn && !hint) return false;
    try { if (ov) closeEl(ov); } catch (e) {}
    try { if (bn) closeEl(bn); } catch (e) {}
    try { if (hint) closeEl(hint); } catch (e) {}
    // 复位拦截状态，让后续重判按新结论（safe）走
    dangerActive = false;
    revoked = true;
    navBlock = false;
    fullLockdown = false;
    dangerReported = false;
    dangerAcknowledged = false;
    // 恢复被灰化/禁用的下载入口（改走「已禁用元素账本」，与 doRelease 同一套机制）
    restoreBlockedEntries();
    try {
      const rest = NATIVE.qsAll(document, '[data-sf-blocked]');
      if (rest && rest.length) {
        for (let i = 0; i < rest.length; i++) {
          const el = rest[i];
          try {
            el.style.pointerEvents = ''; el.style.opacity = ''; el.style.filter = '';
            if (el.dataset && el.dataset.sfOriginalHref) {
              try { el.setAttribute('href', el.dataset.sfOriginalHref); } catch (e) {}
              delete el.dataset.sfOriginalHref;
            }
            if (el.dataset) delete el.dataset.sfBlocked;
          } catch (e) {}
        }
      }
    } catch (e) {}
    try { showToast('✅ ' + reason + '，已恢复该页'); } catch (e) {}
    return true;
  }

  function leaveSite() {
    try { const o = NATIVE.byId('sf-overlay'); if (o) closeEl(o); } catch (e) {}
    try {
      if (HOST.runtime && HOST.runtime.sendMessage) {
        HOST.runtime.sendMessage({ type: 'sf-leave' });
      }
    } catch (e) {}
    try { if (history.length > 1) { history.back(); return; } } catch (e) {}
  }

  // ===== 温和提示（warn 层） =====
  function showWarnHint(result) {
    if (NATIVE.byId('sf-hint')) return;
    let hint = null;
    try {
      hint = NATIVE.mk('div');
      if (!hint) return;
      hint.id = 'sf-hint';
      hint.className = 'sf-hint' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : '');
      sfBindUiActions(hint, { hclose: function () { closeEl(hint); } });
      NATIVE.put(document.body || document.documentElement, hint);
      // 结构由 src/ui/components/hint-bar/render.js 生成（按钮仍带 data-sf-act="hclose"，
      // 事件委托挂在 hint 根节点上，与改造前一致）。
      hint.innerHTML = _UI ? _UI.warnHintHtml({ host: location.hostname, score: (result && result.score) || 0 }) : '';
  //     hint.innerHTML =
  //       '🛡 SilverFoxBlocker 提示：当前站点 <b>' + escapeHtml(location.hostname) + '</b> 存在可疑特征（风险分 ' + (result && result.score || 0) + '），请谨慎点击任何下载链接。' +

      forceWhiteText(hint, false);
      try { if (window.__sfLocalize) window.__sfLocalize(hint, true); } catch (e) {}
    } catch (e) {
      try { if (hint) NATIVE.rm(hint); } catch (e2) {}
    }
  }

  // ===== 下载拦截的「计数 + 自学习」补偿 =====
  // 内容脚本在页面级（点击/入口/表单）拦截下载时，后台并未走 chrome.downloads 取消流程，
  // 故 cancelDownload 里的「拦截下载次数 +1 / 写入自动学习黑名单」不会执行——导致计数恒为 0、黑名单恒空。
  // 这里在拦截发生时主动通知后台补计（与 cancelDownload 同源逻辑），覆盖后台取消流程到不了的路径。
  // ★ 2026-11-19：统一把结果解析成绝对 URL。后台 dlBlacklistAdd 用的是 parseHost()，
  //   相对路径（/dsnw、download.php?id=1）在它那里会解析失败 → 记成空域名 → 自动学习静默失效。
  function absolutizeUrl(raw) {
    if (!raw) return '';
    try { return new URL(String(raw).trim(), location.href).href; } catch (e) { return ''; }
  }
  function extractBlockUrl(opts) {
    if (opts && typeof opts.url === 'string' && opts.url) {
      const a = absolutizeUrl(opts.url);
      if (a) return a;
    }
    const el = opts && opts.target;
    if (el && el.getAttribute) {
      // ★ 2026-11-19：被禁用过的 <a> 其 href 已被摘到 data-sf-original-href，
      //   这里不认它就会把「载荷域名」记成空串 → 自动学习永远学不到（学习入口被白断）。
      const u = el.getAttribute('href') || el.getAttribute('src') ||
                el.getAttribute('data-href') || el.getAttribute('data-url') ||
                el.getAttribute('data-sf-original-href') ||
                (el.dataset && el.dataset.sfOriginalHref) || '';
      if (u) return absolutizeUrl(u);
    }
    return '';
  }
  function recordBlockedDownload(host, url) {
    try {
      if (HOST.runtime && HOST.runtime.sendMessage)
        HOST.runtime.sendMessage({ type: 'sf-record-blocked-download', host: host, url: url || '' });
    } catch (e) {}
  }

  // ===== 5.31：两个「下载被拦」弹窗 → src/app/content/dl-dialogs/index.js =====
  // 原先这里 168 行：页面级拦截弹窗（保持拦截 / 仍要下载 + 重放点击 / 直链兜底 / 后台回执），
  //   以及下载器扩展绕过浏览器时的询问窗。两者的共同点是「先关弹窗，再走放行链路」，
  //   所以合成一个模块；判定、计数、放行窗口都仍在本文件（端口注入）。
  // 装配原语（mount / finish / forceWhiteText / close）直接复用 warn-overlay 的实现 ——
  //   由本文件注入，两个模块彼此不 import（R-10）。
  // 旧实现原文见 .bak/20261203_2309_step5_31_dl_dialogs_render/src/content/main.js 的 1781-1947 行。
  const DL_DIALOGS = createDownloadDialogs({
    doc: document,
    ui: _UI,
    byId: function (id) { return NATIVE.byId(id); },
    mount: function (opts) { return WARN.mount(opts); },
    finish: function (fb) { WARN.finish(fb); },
    forceWhiteText: function (el, keepTitleGradient) { WARN.forceWhiteText(el, keepTitleGradient); },
    close: function (el) { WARN.close(el); },
    fontMode: function () { return currentFontMode; },
    // 只发消息、不回执也无所谓（ext 弹窗那条放行通知就是这种）
    msg: function (payload, cb) {
      if (!(HOST.runtime && HOST.runtime.sendMessage)) return false;
      try {
        HOST.runtime.sendMessage(payload, function (resp) {
          try { void HOST.runtime.lastError; } catch (e) {}
          if (typeof cb === 'function') cb(resp);
        });
        return true;
      } catch (e) { return false; }
    },
    toast: showToast,
    // 放行窗口、入口恢复、URL 归一、拦截计数 —— 全是判定/存储侧的事，留在本文件
    allowNextAction: allowNextAction,
    restoreEntryHandlers: restoreEntryHandlers,
    getEntryDownloadUrl: getEntryDownloadUrl,
    absolutizeUrl: absolutizeUrl,
    extractBlockUrl: extractBlockUrl,
    recordBlocked: recordBlockedDownload,
    dlMgrNoticeOn: function () { return dlMgrNoticeOn; },
    setTimeout: PORT_TIMEOUT
  });

  /* 薄壳：调用点（总闸、后台消息分支、下载器扩展路径）与测试锚点都不动。 */
  function showDownloadBlocked(host, opts) { return DL_DIALOGS.showBlocked(host, opts); }
  function showExtDlConfirm(host, opts) { return DL_DIALOGS.showExt(host, opts); }
  // ===== 危险弹窗提醒（Windows 系统通知，chrome.notifications）=====
  // 不再使用声音提示：浏览器自动播放策略在扩展上下文无法稳定解锁，且用户实测声音未生效。
  // 改为调用后台创建原生系统通知（Windows 右下角 toast），更可靠、无需用户手势。
  function sfNotify(result) {
    try {
      const host = (location && location.hostname) || '';
      // 文案由渲染层按当前语言生成（原来用 __sfT 查整句，带变量的那句永远查不到字典，
      //   英文界面下会整句中文直出）。
      const tx = _UI
        ? _UI.notifyText(host)
        : { title: '⚠️ SilverFoxBlocker', message: host };
      const msg = {
        type: 'sf-notify',
        title: tx.title,
        message: tx.message
      };
      if (HOST.runtime && HOST.runtime.sendMessage) HOST.runtime.sendMessage(msg);
    } catch (e) {}
  }

  // 上报「分析闸门」判定（每次分析必发，含 safe/warn/danger，供后台默认拒绝闸门解除）
  function reportVerdict(level) {
    // ★ 2026-11-11：记录「本轮从 run() 进入到达出结论」的真实耗时，供下一次 SPA 换路由时
    //   判断该站是「慢站（要等联网补强）」还是「快站（命中缓存）」—— 横幅是否立即显示由它决定。
    //   只认本轮第一次出结论：enrichDeepAsync 的迟到重判不会再改写这个值（lastRunT0 已清零）。
    if (lastRunT0) {
      const _dt = Date.now() - lastRunT0;
      if (_dt > 0 && _dt < 30000) lastAnalysisMs = _dt;
      lastRunT0 = 0;
    }
    try {
      if (HOST.runtime && HOST.runtime.sendMessage)
        HOST.runtime.sendMessage({ type: 'sf-verdict', hostname: location.hostname, level: level || 'safe' });
    } catch (e) {}
    // ★ 2026-11-11：判定已出（含各白名单/停用/异常早退）→ 结束「分析中默认不信任」。
    //   所有出口都汇到本函数，故只改这一处即可保证「结果正常自动解除」不漏分支。
    setAnalyzing(false);
    // ★ 2026-11-11 SPA：把本轮见过的框架记为「上一路由基线」，供下一次换路由时排除残留。
    try { _rememberRouteFrames(); } catch (e) {}
  }

  // ===== 上报 =====
  function reportDetection(result) {
    try {
      if (HOST.runtime && HOST.runtime.sendMessage)
        HOST.runtime.sendMessage({ type: 'sf-detected', hostname: location.hostname, data: result });
    } catch (e) {}
  }


  // ===== 主流程 =====
  /* ★ 5.31：内容脚本自己追加的判定依据，也要能随语言重建。
     旧实现直接 push 中文字符串 —— 英文界面里这四条永远是中文，切语言重画也救不回来。
     现在统一走 pushReason：事实树进 rawReasons（切语言时重新叙述），句子进 reasons（当下显示）。 */
  function pushReason(result, raw) {
    if (!result) return;
    if (!Array.isArray(result.reasons)) result.reasons = [];
    if (!Array.isArray(result.rawReasons)) result.rawReasons = result.reasons.slice();
    result.rawReasons.push(raw);
    try {
      result.reasons.push(SF && SF.narrateReason ? SF.narrateReason(raw) : raw);
    } catch (e) {
      result.reasons.push(raw);   // 叙述层缺失：宁可显示中文，也不要抛错打断判定
    }
  }

  function recomputeLevel(result, sensitivity) {
    const t = SF.thresholds ? SF.thresholds(sensitivity) : { warn: 35, danger: 70 };
    if (result.score >= t.danger) result.level = 'danger';
    else if (result.score >= t.warn) result.level = 'warn';
    else result.level = 'safe';
    result.detected = result.level === 'danger';
    result.threshold = t.danger;
    return result;
  }

  // ===== 5.24：域名级联动 → src/app/content/host-inherit/ =====
  // 原先这里约 100 行：一个 Map、一次性迁移、误伤名单清理、祖先链、连坐判定、清除。
  // 现在整块在 app 层（纯状态机 + storage 端口），本文件只注入宿主。
  // 为什么它这么好搬：不读任何页面状态、也不改 DOM —— 输入是 host + 等级，输出是等级。
  const HOST_INHERIT = createHostInherit({
    storageLocal: HOST.storage.local
  });
  function _ensureBlockedHostsLoaded() { return HOST_INHERIT.ensureLoaded(); }
  function _inheritedLevel(host) { return HOST_INHERIT.inheritedLevel(host); }
  function _clearBlockedHost(host) { HOST_INHERIT.clear(host); }

  // ===== 遗留：写入路径已被弃用（2026-11-03 起「判危不再自动拉黑」）=====
  //   旧实现原文（保留备查）：
  //   function _recordBlockedHost(host, level) {
  //     level = (level === 'warn') ? 'warn' : 'danger';
  //     if (!host) return;
  //     const h = String(host).toLowerCase().replace(/^www\./, '');
  //     _blockedHosts = _blockedHosts || new Map();
  //     const prev = _blockedHosts.get(h);
  //     if (prev && _sevOf(prev) >= _sevOf(level)) return;  // 只升不降
  //     _blockedHosts.set(h, level);
  //     let arr = Array.from(_blockedHosts.entries()).map(([k, v]) => k + '|' + v);
  //     if (arr.length > 500) arr = arr.slice(arr.length - 500); // 限容防无限增长
  //     _blockedHosts = new Map(arr.map((s) => { const i = s.lastIndexOf('|'); return [s.slice(0, i), s.slice(i + 1)]; }));
  //     try { HOST.storage.local.set({ sfBlockedHosts: arr }); } catch (e) {}
  //   }
  //   为什么不再调用：它会把「84 分」的页面记进集合，二次访问被抬到 100 分，误报无法复查。
  //   现在只有「用户在拦截弹窗里主动点加入黑名单」才写入（走 customBadDomains，不是这个集合）。
  //   _PURGED_BLOCKED_HOSTS / _isPurgedBlockedHost 已随迁移逻辑搬进 host-inherit 模块。
  //   原文见 .bak/20261203_0031_step5_24_blhost/content/content.js 的 2989-3090 行。

  // ★ 2026-11-11：新增 gen（run() 的代数）。SPA 换路由后上一轮的迟到调用会被这里直接丢弃，
  //   避免把旧路由的结论执行到新路由上（硬拦截开关、dangerActive、横幅、上报统计都会跟着错）。
  //   传 undefined 时（历史调用点）不做代数校验，保持原行为。
  function analyzeAndAct(settings, chained, data, gen) {
    if (gen != null && gen !== runGen) return;
    if (!settings.enabledGlobal) { lastResult = { analyzed: true, disabled: true, skip: 'disabled' }; reportVerdict('safe'); return; }
    // ★ 判定顺序（2026-11-09 定版）：**任意黑名单 > 任意白名单**；
    //   同色内部按「云端 > 扩展内置 > 自定义」归因。
    //   为什么白名单全部后置：云端白名单是远端可变数据（Worker → GitHub），一旦被误加或投毒，
    //   放它先于黑名单就会直接开出一条绕过样本 IOC 的通道。「宁可杀错不可放过」在这里的含义是
    //   ——冲突时一律按黑处理，且黑名单命中不再被任何白名单豁免。
    //   注：自定义白名单（用户本机设置）同样降级到黑名单之后；这是明确取舍，不是遗漏。
    const _hostNow = location.hostname;
    // ★ 2026-11-09：云端名单支持「主机名/路径」条目，因此先按本页完整 URL 过一遍路径表，
    //   再退回原有的 hostname 查表。路径条目只作用于这一个链接，不会让整站豁免/整站封禁。
    const _hrefNow = location.href;
    // 旧（2026-11-09 定版，保留作对照）：黑名单 → 白名单 两段式，没有「例外」这一层。
    /*
    const _badKey =
      (SF.matchCloudBadUrl && SF.matchCloudBadUrl(_hrefNow)) ? 'cloudBlackPath'
        : (SF.isCloudBad && SF.isCloudBad(_hostNow)) ? 'cloudBlack'
          : (SF.isBuiltinBad && SF.isBuiltinBad(_hostNow)) ? 'builtinBlack'
            : isHostBlacklisted(_hostNow, settings.customBadDomains) ? 'customBlack'
              : '';

    if (!_badKey) {
      // —— 白名单（放行）：仅当黑名单全不命中时才评估，顺序同为 云端 > 内置 > 自定义 ——
      // 云端信任白名单必须排在「扩展内置白名单」之前单独返回，否则弹窗会把云端名单
      //   说成「扩展内置的官方可信域名表」，用户会以为域名被误当作官方域名。
      // 路径级白名单（wwavz.lanzout.com/b01gigjayb 这类）单列一支：它只放行这一个链接，
      //   同站其它分享页仍走完整检测，所以文案与 skip 值都区别于整站云端白名单。
      if (SF.matchCloudWhiteUrl && SF.matchCloudWhiteUrl(_hrefNow)) {
        lastResult = {
          analyzed: true, official: true, skip: 'cloudWhitePath', score: 0, level: 'official',
          reasons: [SF.listReason('cloudWhitePath', 0)]
        };
        reportVerdict('safe');
        return;
      }
      if (SF.isCloudOfficial && SF.isCloudOfficial(_hostNow)) {
        lastResult = {
          analyzed: true, official: true, skip: 'cloudWhite', score: 0, level: 'official',
          reasons: [SF.listReason('cloudWhite', 0)]
        };
        reportVerdict('safe');
        return;
      }
      // 扩展内置白名单（含 isExceptionHost 的「用户指定信任」与可信分发名单）：
      //   直接判安全，且优先级高于域名级联动拦截。
      if (SF.isOfficialDomain(_hostNow) || isTrustedDispatch(_hostNow)) {
        // 用户指定豁免域名（qianwenai.com 等）：整站不拦截、不评分告警、不参与连坐；
        //   并主动清除其可能残留于连坐集合 sfBlockedHosts 的历史记录，避免「100 分 / 域名级联动」。
        if (SF.isExceptionHost && SF.isExceptionHost(_hostNow)) _clearBlockedHost(_hostNow);
        lastResult = {
          analyzed: true, official: true, allowlisted: true, skip: 'builtinWhite', skipBy: 'builtin',
          score: 0, level: 'official', reasons: [SF.listReason('builtinWhite', 0)]
        };
        reportVerdict('safe');
        return;
      }
      // 自定义白名单（用户本机「规则与名单」里填的那份）
      if (isAllowlisted(_hostNow, settings.allowlist)) {
        lastResult = {
          analyzed: true, official: true, allowlisted: true, skip: 'customWhite', skipBy: 'user',
          score: 0, level: 'official', reasons: [SF.listReason('customWhite', 0)]
        };
        reportVerdict('safe');
        return;
      }
    }
    */
    // ★ 新（2026-11-23）：**三层「例外」优先矩阵**。判定顺序集中实现在 resolveListTier 里：
    //   云端例外 > 云端黑名单 > 内置例外 > 内置黑名单 > 用户例外 > 用户黑名单 > 三档白名单。
    //   与前版的唯一差别就是多了三层例外；白名单的「黑名单全落空才生效」没有变。
    const _tier = resolveListTier(settings, _hostNow, _hrefNow);
    const _badKey = _tier.kind === 'bad' ? _tier.key : '';
    if (_tier.kind === 'exc') {
      // 例外命中：整站不拦截、不评分、不参与连坐；并清掉可能残留的连坐记录，
      //   否则「例外放行」会被 sfBlockedHosts 里的旧记录重新抬成 100 分（与内置白名单同一处理）。
      //   与旧版只在内置白名单分支清理不同：三层例外都要清，否则云端例外救回来的站点
      //   仍会被「域名级联动」二次拉黑（例外本来就是为了修复误判，留着旧记录等于没修）。
      _clearBlockedHost(_hostNow);
      lastResult = {
        analyzed: true, official: true, allowlisted: true, exception: true, skip: _tier.key, skipBy: 'exception',
        score: 0, level: 'official', reasons: [SF.listReason(_tier.key, 0)]
      };
      reportVerdict('safe');
      return;
    }
    if (_tier.kind === 'white') {
      // 白名单（放行）：仅当黑名单全不命中时才评估，顺序同为 云端路径 > 云端 > 内置 > 自定义。
      // allowlisted / skipBy 的取值与旧版逐项一致（云端那两支原本就不带这两个标记）。
      lastResult = {
        analyzed: true, official: true, skip: _tier.key, score: 0, level: 'official',
        reasons: [SF.listReason(_tier.key, 0)]
      };
      if (_tier.key === 'builtinWhite') {
        if (SF.isExceptionHost && SF.isExceptionHost(_hostNow)) _clearBlockedHost(_hostNow);
        lastResult.allowlisted = true;
        lastResult.skipBy = 'builtin';
      } else if (_tier.key === 'customWhite') {
        lastResult.allowlisted = true;
        lastResult.skipBy = 'user';
      }
      reportVerdict('safe');
      return;
    }
    // ★ 域名级联动（祖/父/子/孙 递归连坐）：当前 host 自身或其祖先域名此前已被判危/可疑时，
    //   本页连坐判相应等级（危险→拦截下载/弹层；可疑→提示），但「不记录」统计——
    //   仅「最先被判定（危险或可疑）的那一级」记入，其余子孙仅连坐拦截/提示。
    const _inh = _inheritedLevel(location.hostname);   // 'danger' | 'warn' | null
    let result;
    if (_badKey) {
      // ★ 黑名单硬命中（云端 > 内置 > 自定义，已由 _badKey 的取值顺序决定）：
      //   100 分 danger，直接进入下面的统一处置（弹层 / 禁用下载 / 导航阻断 / 上报）。
      //   这里不再叠加任何内容特征，也不受 ICP、域名年龄、页面内容影响。
      result = {
        analyzed: true, hostname: _hostNow, blockedCount: 0,
        score: 100, level: 'danger', detected: true, official: false,
        reasons: [SF.listReason(_badKey, 100)],
        features: { knownBad: true }, threshold: (SF.thresholds ? SF.thresholds(settings.sensitivity).danger : 72),
        listKey: _badKey
      };
    } else if (_inh === 'danger') {
      result = {
        analyzed: true, hostname: location.hostname, blockedCount: 0,
        score: 100, level: 'danger', detected: true, official: false, inherited: true,
        reasons: [{ label: '域名级联动拦截', detail: '该域名（或其父域）此前已被判定为银狐木马投递站，子域名/子页连坐拦截，不重复记录', weight: 100 }],
        features: {}, threshold: 72
      };
    } else {
      data.metrics = collectMetrics();
      data.icp = extractIcp();
      result = SF.analyze(data, { enabled: settings.enabled, sensitivity: settings.sensitivity, weights: settings.weights });

    // 自定义规则叠加
    const htmlLower = (data.html || '').toLowerCase();
    if (settings.customKeywords && settings.customKeywords.length) {
      const found = settings.customKeywords.filter((k) => htmlLower.indexOf(String(k).toLowerCase()) !== -1);
      if (found.length) {
        pushReason(result, {
          label: SF.pick('命中自定义风险关键词', 'Matched a custom risk keyword'),
          detail: SF.pick(found.join('、'), found.join(', ')),
          weight: 10
        });
        result.score += 10;
      }
    }
    // 自定义黑名单已在函数入口按「黑名单优先」统一处理（_badKey === 'customBlack'），
    //   此处不再叠加 100 分，避免同一域名既走快速分支又被加一次分。
    // 银狐防护云端名单（FoxAPI）：只在「总开关 + FoxAPI 子开关」都开启、且后台成功返回时参与。
    //   口径（已与用户确认）：official === false → 合作者云端名单未收录 → 风险分 +45；
    //                        official === true  → 对方认得这是官网 → 完全不影响本地判定
    //                        （本地若判 warn/danger，仍以本地结论为准）。
    //   刻意不注册为 THREAT_INTEL_PROVIDERS：不渲染横幅，也不进入设置页的 37 维权重。
    const _fx = data && data.foxapi;
    if (_fx && _fx.ok && _fx.official === false) {
      result.score = Math.min(100, (result.score || 0) + 45);
      result.foxapiUnlisted = true;
      pushReason(result, {
        label: SF.pick('合作者黑名单', 'Partner blocklist'),
        detail: SF.pick('该域名不受 SilverFox Guard 云端信任。（合作者云端名单未收录，风险分 +45）',
                       'This domain is not trusted by the SilverFox Guard cloud list. (Not listed on the partner cloud list; +45 risk score)'),
        weight: 45
      });
    }
    recomputeLevel(result, settings.sensitivity);

    // 跳转链污染升级：本标签由危险站跳转而来，且本页有下载入口/网盘/低质量等信号，升级为 danger 强制拦截
    if (chained && result.level !== 'danger') {
      const hasDownloadSignal = result.features.execDownload || result.features.cloudDiskDist || result.features.fakeOfficial || result.features.domainImpersonation;
      if (hasDownloadSignal || result.score >= 30) {
        result.level = 'danger';
        result.detected = true;
        result.chained = true;
        pushReason(result, {
          label: SF.pick('跳转链污染升级', 'Escalated by redirect-chain taint'),
          detail: SF.pick('该页面由已被拦截的银狐站跳转而来，且包含下载入口，强制启用拦截',
                         'This page was reached from an intercepted SilverFox site and contains download entries; blocking is enforced.'),
          weight: 60
        });
        result.score += 60;
      }
    }

    // ★ 连坐升级（可疑）：本域此前已被判定「可疑(warn)」，而本页自身分析为「安全」时，
    //   连坐提升为可疑（提示但不硬拦截下载），使同域各页评级一致，避免「根页安全 /
    //   子页可疑」这类评分不一致。本页自身确为危险时不会被降级（上面 danger 分支已优先）。
    if (_inh === 'warn' && result.level === 'safe') {
      result.level = 'warn';
      result.detected = true;
      result.inherited = true;
      if (typeof result.score !== 'number' || result.score < 44) result.score = 44;
      pushReason(result, {
        label: SF.pick('域名级联动（可疑）', 'Domain-level link (suspicious)'),
        detail: SF.pick('该域名（或其父域）此前已被判定为可疑站点，子域名/子页连坐提示，不重复记录',
                       'This domain (or its parent) was previously rated suspicious; subdomains and subpages inherit the warning. Not recorded again.'),
        weight: 44
      });
    }

    // ===== 评分 / 等级稳定性护栏（2026-10-27）=====
    // 异步补强（ICP 核验 / .txt 下挖 / BFS 从脚本里挖下载入口）会给 data.links 追加条目后
    // 重判。这类「同类证据变多」曾让同一页面从 71 分跳到 81 分并突然拦截。
    // 具体判据（只认新强特征或分值跃升 ≥12）见 analyzer.stabilizeVerdict。
    }

    const _prevResult = lastResult;
    result = SF.stabilizeVerdict(_prevResult, result);
    /* 5.31：护栏可能往 rawReasons 追加了「分数维持」那条事实码 —— 统一在这里按当前语言叙述，
       避免把对象当句子显示（旧实现 push 的是 M 对象，界面上会是 [object Object]）。 */
    if (Array.isArray(result.rawReasons) && SF && typeof SF.narrateReasons === 'function') {
      try { result.reasons = SF.narrateReasons(result.rawReasons); } catch (e) {}
    }

    // ★ 已按 danger 出过拦截浮层 / 横幅：即便异步补强（.txt 下挖 / BFS 新增普通链接拉低下载占比）
    //   算出更低分，也不得把活跃拦截状态（dangerActive）关掉 —— 否则会出现
    //   「遮罩判定风险、弹窗却判安全」的矛盾，且「立即下载」按钮会重新变可点击。
    //   维持已生效的拦截结论，保证弹窗评分与页面浮层一致、下载拦截持续生效。
    //   （revokeWarningIfShown 命中云端官网库、或用户主动 doRelease 时 revoked/unblocked 为真，仍可正常放行。）
    const establishedDanger = _prevResult && _prevResult.analyzed && _prevResult.level === 'danger' &&
      !_prevResult.allowlisted && !_prevResult.disabled && !unblocked && !revoked;
    if (establishedDanger && result.level !== 'danger') {
      result.level = 'danger';
      result.detected = true;
      result.stabilizedKept = true;
    }

    // ★ 2026-11-04：lastResult 必须在「所有对 result 的修正」之后才快照。
    //   原实现先快照、后由 establishedDanger 把 result.level 改成 danger，
    //   于是浮层按 danger 渲染、下拉菜单读到的 lastResult 却仍是 warn/safe（又一处评分不一致）。
    lastResult = Object.assign({ analyzed: true, hostname: location.hostname, blockedCount: 0 }, result);

    if (result.level === 'danger') {
      dangerActive = true;
      // 高置信木马信号（NAV_BLOCK_FEATURES 之一）命中，或跳转链污染升级 → 除禁用下载入口外，
      // 还要拦截本页一切程序化导航（location 跳转 / 锚点 .click / window.open），
      // 堵死「同源带参跳转」「运行时中继取链」这类内容脚本看不到响应体的二进制下载手法。
      // 普通 medium 组合误判的 danger 页不拦导航，避免良性页被误伤。
      navBlock = NAV_BLOCK_FEATURES.some((f) => result.features && result.features[f]) || !!result.chained;
      // 高置信信号命中即进入「全面锁定」：仿冒站 / NOAH / 运行时取链投递 / 自跳转下载页等页面，
      // 所有交互型 CTA 入口（含伪装成「开始对话」「API 开放平台」的按钮）一律灰化 + 拦截点击
      fullLockdown = navBlock;
      installHardGuards();
      blockAllDownloadEntries();   // ★ danger 级一律硬拦截下载（不再受 autoBlockDownloads 开关限制）
      updateBannerCount();
      if (settings.showWarning) showWarning(result);
      // ★ 2026-11-03 行为变更：判危**不再自动写入黑名单**。
      //   旧逻辑在此调用 _recordBlockedHost(host,'danger')，导致「评分 84 的页面被自动拉黑，
      //   二次访问时被连坐抬到 100 分」，误报既无法复查也无法撤销。
      //   现在只有用户点击拦截弹窗里的「添加到自定义恶意域名黑名单」才写入 customBadDomains。
      if (!dangerReported) {
        // 通知保持「同页仅一次」：连坐/复访不再重复弹系统通知，避免刷屏；
        // 但 reportDetection 必须上报——否则连坐/复访的危险页不会被计入「拦截风险网站」记录。
        if (settings.notify && !result.inherited) sfNotify(result);
        reportDetection(result);   // ★ 已移除 inherited 门控：连坐/复访也上报计数，避免漏记
        dangerReported = true;
      }
    } else if (result.level === 'warn') {
      dangerActive = false;
      navBlock = false;
      fullLockdown = false;
      dangerReported = false;
      // ★ warn（可疑）上报后台写入「近期可疑域名记录」（见 background.updateStats）。
      //   但：若本域（或其父域）已被判为 danger（本地连坐黑名单），则它已属危险域名，
      //   不应再写入「可疑」列表（避免「同一域名同时出现在高危与可疑」）。
      //   此时以 danger 上报计入「拦截风险网站」，确保该域名的访问被记录；否则才按可疑处理。
      const _alreadyDanger = _inheritedLevel(location.hostname) === 'danger';
      if (_alreadyDanger) {
        reportDetection(Object.assign({}, result, { level: 'danger' }));
      } else {
        // ★ 不再自动把「可疑」域名写进连坐集合（同上，避免自动拉黑 + 二次访问被抬分）
        reportDetection(result);
      }
      if (settings.showWarning) showWarnHint(result);
      // 本页完全无辜（真官网/有备案/无下载），清除跳转链污染
      if (chained) {
        try { HOST.runtime.sendMessage({ type: 'sf-clear-chain' }); } catch (e) {}
      }
    } else {
      dangerActive = false;
      navBlock = false;
      fullLockdown = false;
      dangerReported = false;
      if (chained) {
        try { HOST.runtime.sendMessage({ type: 'sf-clear-chain' }); } catch (e) {}
      }
    }
    reportVerdict(result.level);
  }

  async function run() {
    // run() 进入时刻：用于快速通道日志计算「从开始检测到宣判」的真实耗时
    const _runT0 = Date.now();
    // ★ 单次执行守卫：run() 有两个入口（DOMContentLoaded / 2 秒兜底 setTimeout），
    //   原代码只声明了 didRun 却从未置位，导致两者都会执行 → 一次页面加载跑两遍 run()，
    //   情报查询与本地黑名单查询各发两次，横幅就被 append 两遍（同文案上下两条）。
    if (didRun) return;
    didRun = true;
    // 供 reportVerdict 计算本轮耗时（SPA 换路由时判断「本站是否慢」用）
    lastRunT0 = _runT0;
    // ★ 2026-11-11：本轮分析的代数。后续每个 await 之后都校验一次，
    //   一旦期间发生过 SPA 路由切换（reanalyzeForRoute 会 ++runGen），本轮的迟到结论全部作废。
    const _gen = ++runGen;
    // 注入得意黑 @font-face（供网页内横幅使用；字体文件经 manifest web_accessible_resources 对 <all_urls> 开放）
    if (!fontFaceInjected) {
      fontFaceInjected = true;
      try {
        const url = HOST.runtime.getURL('fonts/SmileySans-Oblique.woff2');
        const st = document.createElement('style');
        st.textContent = "@font-face{font-family:'SmileySans';src:url('" + url + "') format('woff2');font-display:swap;}";
        (document.head || document.documentElement).appendChild(st);
      } catch (e) {}
    }
    // 仅对普通 http(s) 网页做检测。
    // 本地文件(file://)、浏览器内部页(chrome://、edge://…)、本地开发服务器(localhost/127.0.0.1)
    // 一律跳过——它们没有 ICP 备案且可能是中文页面，会被误判成风险站。
    const proto = (location.protocol || '').toLowerCase();
    if (proto !== 'http:' && proto !== 'https:') { setAnalyzing(false); return; }
    const _host = (location.hostname || '').toLowerCase();
    if (_host === 'localhost' || _host === '127.0.0.1' || _host === '[::1]') { setAnalyzing(false); return; }

    const settings = await getSettings();
    // ★ SPA：await 期间可能已换路由 → 本轮作废（新一轮 run() 已接手）
    if (_gen !== runGen) return;
    currentFontMode = settings.fontMode || 'system';
    currentScale = (typeof settings.fontScale === 'number') ? settings.fontScale : 1;
    // 得意黑内置 110% 基准系数（用户实测最佳）；跟随系统仍按滑块原值。
    // 把最终系数注入第三方页面根元素，供网页内横幅的 calc(var(--sf-scale)) 继承。
    if (currentFontMode === 'smiley') currentScale *= 1.10;
    try { document.documentElement.style.setProperty('--sf-scale', currentScale.toFixed(3)); } catch (e) {}

    // —— 威胁情报横幅（尽早、与本地检测并行）：启用后用用户 Key 实时查询第三方情报库，
    //    命中恶意情报源即在网页顶部居中展示动态宽度横幅（仅显示判为恶意的 API）。
    try {
      const ti = (settings && settings.threatIntel) || {};
      const tiEnabled = !!ti.enabled;
      const pro = (ti.providers) || {};
      const vt = pro.virustotal || {};
      const gsb = pro.googlesafebrowsing || {};
      // 注意：VirusTotal / Google Safe Browsing 的 Key 均以密文存储于 storage，
      //       settings 里读到的 apiKey 是密文，不可当明文判定；明文只存在于后台 SW 内。
      const vtOn = !!vt.enabled;
      const gsbOn = !!gsb.enabled;
      console.log('[SilverFoxBlocker][情报] run() 已启动，域名=' + _host +
        '，威胁情报总开关=' + tiEnabled +
        '，已启用源：VirusTotal=' + vtOn + '，URLhaus=' + !!(pro.urlhaus && pro.urlhaus.enabled) +
        '，NetAPI=' + !!(pro.netapi && pro.netapi.enabled) + '，GoogleSafeBrowsing=' + gsbOn);
      if (tiEnabled && _host) {
        const needsKey = (vtOn || gsbOn);
        console.log('[SilverFoxBlocker][情报] 已勾选总开关，发起威胁情报查询（需 Key 的源=' +
          (needsKey ? '已启用；Key 仅在后台 service worker 内解密，绝不进入页面脚本' : '无') + '）');
        queryAndShowThreatIntel(_host);
      }
    } catch (e) {}

    // —— OpenPhish 本地钓鱼黑名单：启用后与本地静态名单（域名集合）比对，命中即渲染横幅 ——
    try {
      const op = (settings && settings.openphish) || {};
      const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
      if (clOn && op.enabled && _host) {
        console.log('[SilverFoxBlocker][OpenPhish] 已启用，向后台查询本地黑名单：' + _host);
        sendMsg({ type: 'sf-openphish-check', hostname: _host }).then(function (r) {
          try {
            if (r && r.listed) {
              console.log('[SilverFoxBlocker][OpenPhish] 命中本地黑名单：' + _host + '，渲染横幅');
              renderOpenPhishBanner(_host);
            } else {
              console.log('[SilverFoxBlocker][OpenPhish] 未命中（本地名单数量=' + ((r && r.count) || 0) + '）');
            }
          } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}

    // —— PhishDestroy 本地钓鱼黑名单：与 OpenPhish 并列的第二个静态名单，命中同样渲染横幅 ——
    try {
      const pd = (settings && settings.phishdestroy) || {};
      const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
      if (clOn && pd.enabled && _host) {
        console.log('[SilverFoxBlocker][PhishDestroy] 已启用，向后台查询本地黑名单：' + _host);
        sendMsg({ type: 'sf-phishdestroy-check', hostname: _host }).then(function (r) {
          try {
            if (r && r.listed) {
              console.log('[SilverFoxBlocker][PhishDestroy] 命中本地黑名单：' + _host + '，渲染横幅');
              renderPhishDestroyBanner(_host);
            } else {
              console.log('[SilverFoxBlocker][PhishDestroy] 未命中（本地名单数量=' + ((r && r.count) || 0) + '）');
            }
          } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}

    // —— HaGeZi's TIF 本地威胁情报黑名单：第三个静态名单（体量最大），命中同样渲染横幅 ——
    try {
      const hg = (settings && settings.hagezi) || {};
      const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
      if (clOn && hg.enabled && _host) {
        console.log('[SilverFoxBlocker][HaGeZi] 已启用，向后台查询本地黑名单：' + _host);
        sendMsg({ type: 'sf-hagezi-check', hostname: _host }).then(function (r) {
          try {
            if (r && r.listed) {
              console.log('[SilverFoxBlocker][HaGeZi] 命中本地威胁情报名单：' + _host + '，渲染横幅');
              renderHaGeZiBanner(_host);
            } else {
              console.log('[SilverFoxBlocker][HaGeZi] 未命中（本地名单数量=' + ((r && r.count) || 0) + '）');
            }
          } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}

    // —— uBlock Origin - Badware risks：第四个静态名单（AdBlock 语法，只取整站域名规则）——
    try {
      const bw = (settings && settings.badware) || {};
      const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
      if (clOn && bw.enabled && _host) {
        console.log('[SilverFoxBlocker][uBlock] 已启用，向后台查询本地风险名单：' + _host);
        sendMsg({ type: 'sf-adlist-check', id: 'badware', hostname: _host }).then(function (r) {
          try {
            if (r && r.listed) {
              console.log('[SilverFoxBlocker][uBlock] 命中本地风险名单：' + _host + '，渲染横幅');
              renderAdListBanner('badware', _host);
            } else {
              console.log('[SilverFoxBlocker][uBlock] 未命中（本地名单数量=' + ((r && r.count) || 0) + '）');
            }
          } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}

    // —— Dandelion Sprout's Anti-Malware List：第五个静态名单（同 AdBlock 语法）——
    try {
      const ds = (settings && settings.dsam) || {};
      const clOn = !!(settings && settings.communityLists && settings.communityLists.enabled);
      if (clOn && ds.enabled && _host) {
        console.log('[SilverFoxBlocker][Dandelion] 已启用，向后台查询本地风险名单：' + _host);
        sendMsg({ type: 'sf-adlist-check', id: 'dsam', hostname: _host }).then(function (r) {
          try {
            if (r && r.listed) {
              console.log('[SilverFoxBlocker][Dandelion] 命中本地风险名单：' + _host + '，渲染横幅');
              renderAdListBanner('dsam', _host);
            } else {
              console.log('[SilverFoxBlocker][Dandelion] 未命中（本地名单数量=' + ((r && r.count) || 0) + '）');
            }
          } catch (e) {}
        }).catch(function () {});
      }
    } catch (e) {}

    // ★ 判定顺序（2026-11-09 定版）：**任意黑名单 > 任意白名单；同色内 云端 > 内置 > 自定义**。
    //   名单是纯 hostname 查表，结果与页面内容、备案、年龄完全无关，故命中即可直接宣判，
    //   不必等 waitPageSettled(≤2.8s)、ICP 核验与 RDAP 域名年龄（旧流程 .cn 站最坏 16s）。
    //   顺序要点：黑名单必须排在白名单之前——冲突时一律按黑处理（宁可杀错，不可放过）。
    //   位置：放在 sf-check-chain 消息之前——纯本地查表，连一次后台往返都不必等。
    //   安全性：这里只是提前宣判，具体文案与处置仍由 analyzeAndAct 统一给出。
    let _fast = '';   // 'cloud-black' | 'cloud-black-path' | ... | 'cloud-white' | 'cloud-white-path' | ...
    try {
      // 旧（2026-11-09 定版）：黑名单 → 白名单 两段式，没有「例外」这一层。
      /*
      // 路径条目（主机名/路径）优先于同色整站条目：命中说明用户精准指定了这个链接
      if (SF.matchCloudBadUrl && SF.matchCloudBadUrl(location.href)) _fast = 'cloud-black-path';
      else if (SF.isCloudBad && SF.isCloudBad(_host)) _fast = 'cloud-black';
      else if (SF.isBuiltinBad && SF.isBuiltinBad(_host)) _fast = 'builtin-black';
      else if (isHostBlacklisted(_host, settings.customBadDomains)) _fast = 'custom-black';
      else if (SF.matchCloudWhiteUrl && SF.matchCloudWhiteUrl(location.href)) _fast = 'cloud-white-path';
      else if (SF.isCloudOfficial && SF.isCloudOfficial(_host)) _fast = 'cloud-white';
      else if ((SF.isOfficialDomain && SF.isOfficialDomain(_host)) || isTrustedDispatch(_host)) _fast = 'builtin-white';
      else if (isAllowlisted(_host, settings.allowlist)) _fast = 'custom-white';
      */
      // 新（2026-11-23）：与 analyzeAndAct 共用同一个优先矩阵，避免两处顺序漂移。
      //   例外层的 key 与下面 FAST_TEXT 的键一一对应（cloud-exception / builtin-exception / custom-exception）。
      const _t = resolveListTier(settings, _host, location.href);
      if (_t.kind === 'exc') _fast = _t.key === 'cloudException' ? 'cloud-exception'
        : _t.key === 'builtinException' ? 'builtin-exception' : 'custom-exception';
      else if (_t.kind === 'bad') _fast = _t.key === 'cloudBlackPath' ? 'cloud-black-path'
        : _t.key === 'cloudBlack' ? 'cloud-black'
          : _t.key === 'builtinBlack' ? 'builtin-black' : 'custom-black';
      else if (_t.kind === 'white') _fast = _t.key === 'cloudWhitePath' ? 'cloud-white-path'
        : _t.key === 'cloudWhite' ? 'cloud-white'
          : _t.key === 'builtinWhite' ? 'builtin-white' : 'custom-white';
    } catch (e) {}
    if (_fast) {
      const dataFast = collectCore();
      const FAST_TEXT = {
        'cloud-black': '命中云端黑名单 → 直接拦截',
        'cloud-black-path': '命中云端黑名单（链接级）→ 直接拦截',
        'builtin-black': '命中扩展内置黑名单 → 直接拦截',
        'custom-black': '命中自定义黑名单 → 直接拦截',
        'cloud-white': '命中云端白名单 → 直接放行',
        'cloud-white-path': '命中云端白名单（链接级）→ 直接放行',
        'builtin-white': '命中扩展内置白名单 → 直接放行',
        'custom-white': '命中自定义白名单 → 直接放行',
        'cloud-exception': '命中云端例外 → 直接放行（可推翻云端黑名单）',
        'builtin-exception': '命中扩展内置例外 → 直接放行（可推翻内置黑名单）',
        'custom-exception': '命中自定义例外 → 直接放行（可推翻自定义黑名单）'
      };
      try {
        console.log('[SilverFoxBlocker][快速通道] ' + (FAST_TEXT[_fast] || _fast) +
          '（跳过页面等待、ICP 与域名年龄查询），耗时 ' + (Date.now() - _runT0) + 'ms');
      } catch (e) {}
      analyzeAndAct(settings, false, dataFast, _gen);
      return;
    }

    // 跳转链污染状态（本页是否由已判危站跳转而来）
    let chained = false;
    try { const r = await sendMsg({ type: 'sf-check-chain' }); chained = !!(r && r.tainted); } catch (e) {}
    // ★ SPA：等后台回包期间可能已换路由 → 本轮作废
    if (_gen !== runGen) return;

    // ★ 单次权威判定流程（2026-10-28 重构，根治「两次检测 / 评分跳变 / 重复记录」）：
    //   ① 等页面加载到 complete（有上限，见下方 5s 总预算）——页脚备案号渲染完整后再判定；
    //   ② await 关键补强（ICP 核验 / 域名年龄 / 下载黑名单）——并行发起；
    //      这些会改判定（尤其 ICP 决定「是否扣缺备案号 18 分」），必须在判定前拿到；
    //   ③ 只做一次 analyzeAndAct；
    //   ④ 深度补强（.txt / BFS 下挖）若补到新下载入口才再重判一次，后台按 tabId 去重不会重复计数。
    //   注：下载拦截由后台「分析闸门」默认拒绝兜底（检测未出前先挂起下载），
    //       故延后判定不会削弱 meta refresh 秒跳下载的防护。
    // ★ 2026-11-09：整段（等待 + 补强）纳入**从 run() 起算的 5s 硬预算**，
    //   保证「页面加载完成后 5s 内必有结论」。到点即用现有数据判定，绝不无限期等待。
    //   注：ICP 后台侧另有 10s 自己的预算（见 queryIcp）；慢到的权威结论由「迟到重判」补上。
    // ★ 默认拒绝闸门的内容侧兜底：任何异常都按安全放行，绝不因内容脚本报错把用户下载卡死。
    try {
      const data = collectCore();
      const budgetLeft = () => Math.max(0, JUDGE_BUDGET_MS - (Date.now() - _runT0));
      // 等页面就绪最多占 2.8s，给补强留出 ≥2.2s；页面早就绪时它立即返回，不浪费预算
      await waitPageSettled(Math.min(2800, budgetLeft()));
      // ★ SPA：等待页面就绪期间换路由 → 本轮作废（否则会拿新路由的 DOM 判旧路由的 URL）
      if (_gen !== runGen) return;
      await collectCriticalEnrichments(settings, data, budgetLeft(), function onLateIcp() {
        // ★ 2026-11-24：ICP 权威结论迟到（uapis 对无备案域名要 8~10s）时的**升级重判**。
        //   触发条件在 collectCriticalEnrichments 里已经收窄成「页面展示了备案号 + 权威库确认
        //   本域名无记录」，所以这里只需再做三道护栏：SPA 换路由就丢弃、只重判一次、
        //   先撤掉首屏那条「可疑」提示条（showHint 见到同 id 会早退，撤掉后才会按判危样式重绘）。
        if (_gen !== runGen) return;
        try {
          const _hint = NATIVE.byId('sf-hint');
          if (_hint) closeEl(_hint);
        } catch (e) {}
        analyzeAndAct(settings, chained, data, _gen);
      });
      if (_gen !== runGen) return;
      // 载入域名级联动阻断集合（供子页连坐）：纯本地 storage 读，正常 <10ms；
      // 给个短上限兜底，避免极端情况下（集合极大 / storage 卡顿）拖延整体 5s 预算。
      await Promise.race([
        _ensureBlockedHostsLoaded(),
        new Promise((resolve) => setTimeout(resolve, Math.min(300, budgetLeft())))
      ]);
      if (_gen !== runGen) return;
      // 标记「即将出结论」：此后到达的 ICP 结论走上面的升级重判，而不是被静默丢弃。
      data._judged = true;
      analyzeAndAct(settings, chained, data, _gen);   // 单次权威判定（带代数校验）
      enrichDeepAsync(settings, chained, data, _gen);  // 后台深度补强（可能再重判一次，已去重）
    } catch (e) {
      // ★ SPA：迟到异常也只在本轮仍有效时才上报，避免把旧路由的失败写成新路由的 safe
      if (_gen === runGen) reportVerdict('safe');
    }

  }

  // ===== 5.22：威胁情报横幅 → src/app/content/ =====
  // 原先这里 625 行。按「功能分离」拆成三个目录，谁也不 import 谁：
  //   · banner-stack  —— 共用小件：容器、排序（IB_ORDER）、跟随定位。两类横幅都用它。
  //   · intel-banner  —— 威胁情报（VT / URLhaus / NetAPI / GSB）+ 四份本地名单。
  //   · cloud-update  —— 「云端名单已更新，建议重判」的**待办**提示。
  // 删掉任一个横幅模块，另一个一行不用改；banner-stack 一行也不用改。
  // 旧实现原文见 .bak/20261202_2358_step5_22_intel_banner/content/content.js 的 3913-4537 行。
  const BANNER_STACK = createBannerStack({
    doc: document,
    // 延迟求值：currentFontMode 是后装配的（虽然早在文件前部声明，但换成函数取值不会错）
    fontMode: function () { return currentFontMode; },
    MO: MutationObserver,
    every: function (fn, ms) { return setInterval(fn, ms); },
    stop: function (h) { return clearInterval(h); }
  });

  const INTEL_BANNER = createIntelBanner({
    doc: document,
    loc: location,
    stack: BANNER_STACK,
    // 渲染层（HTML 结构）与「正文文案」都在 _UI 里；它缺失时降级为不画横幅，而不是崩
    ui: _UI,
    send: sendMsg,
    log: function () { try { console.log.apply(console, arguments); } catch (e) {} },
    after: function (fn, ms) { return setTimeout(fn, ms); }
  });

  const CLOUD_NOTICE = createCloudUpdateNotice({
    doc: document,
    stack: BANNER_STACK,
    t: SFBI,
    /* 「确认」要作废名单缓存 + 还回页面效果 + 整页重判 —— 这四步全在**本文件**里，
       所以由编排层提供实现。cloud-update 模块只负责问用户与倒计时，重判怎么做不归它管。 */
    onReanalyze: function () {
      // 先把「上一条结论施加到页面上的效果」还回去，再重判。
      // 为什么必须显式恢复：reanalyzeForRoute 只清 UI 与标记位，不碰被灰化/禁用过的下载入口；
      // 若新名单把本页判成 safe，这些入口会一直停在"发白、点不动"的状态。
      // restoreBlockedEntries 是账本式恢复，新判定若仍是 danger，run() 会重新灰化，不会漏防。
      try { restoreBlockedEntries(); } catch (e) {}
      // 双保险：先作废名单缓存（确保 getSettings 会重新读 storage），再走重置 + 重判
      // 5.25：两个变量已归 CLOUD_STORE，这里改成调它的两个方法（语义不变）
      try { CLOUD_STORE.invalidate(); } catch (e) {}
      try { CLOUD_STORE.ensure(); } catch (e) {}
      try {
        if (typeof reanalyzeForRoute === 'function') reanalyzeForRoute();
        else run();
      } catch (e) {}
    },
    every: function (fn, ms) { return setInterval(fn, ms); },
    stop: function (h) { return clearInterval(h); },
    after: function (fn, ms) { return setTimeout(fn, ms); }
  });

  /* 下面六个薄壳只为「调用点与测试锚点不动」而存在：调用它们的都是本文件里别处
     （run / 云端名单监听）以及测试的静态断言。名字一改就要满repo找，不值当。 */
  function queryAndShowThreatIntel(host) { INTEL_BANNER.queryAndShow(host); }
  function renderOpenPhishBanner(host) { INTEL_BANNER.renderOpenPhish(host); }
  function renderPhishDestroyBanner(host) { INTEL_BANNER.renderPhishDestroy(host); }
  function renderHaGeZiBanner(host) { INTEL_BANNER.renderHaGeZi(host); }
  function renderAdListBanner(id, host) { INTEL_BANNER.renderAdList(id, host); }
  function showCloudUpdatedBanner(info) { CLOUD_NOTICE.show(info); }

  // ===== 遗留：以下五段在「渲染层外移」（P2）之后已无调用点 =====
  //   它们的职责（把正文/按钮/明细面板拼成 DOM）已全部由 src/ui/components/intel-banner 接管，
  //   调用点在那一轮被换成了 `_UI.intelBannerHtml(r)` / `_UI.simpleBannerHtml(textStr)`。
  //   按「旧代码只能注释保留」的规矩不删；保留是为了对照「渲染层有没有把某个细节做丢」。
  //   下次重构可整段移除（tools/test-intel-facts-i18n.js 仍会检查文案是否落在渲染层）。
  //
  //   SAFETY_ADVICE                —— 提醒语常量
  //   appendSafetyAdvice(banner)   —— 把提醒语追加到横幅末尾
  //   VT_TIER_LABEL / VT_CAT_LABEL —— VT 引擎等级／类别的中文表
  //   vtEngineLine(e)              —— 拼「引擎名 + 等级 + 类别」一行
  //   buildDetailPanel(rows)       —— 生成「详情」按钮 + 可折叠明细面板
  //   detailRowsFor(r)             —— 汇总一条结果的明细行
  //   原文见 .bak/20261202_2358_step5_22_intel_banner/content/content.js 的 3970-4037 行。

  // ===== 5.25：硬拦截钩子 → src/app/content/hard-guards/ =====
  // 原先这里 + 上面 1907-1991 行，共约 150 行：window.open 覆盖、a.prototype.click 改写、
  //   location.href/replace/assign 守卫、document 上的 click/mousedown/pointerdown 捕获，
  //   外加「这次导航该不该拦」的判定。
  // 为什么它们必须同住一个模块：那三个判定/守卫函数**只被这套安装流程调用**，
  //   拆成两处就要在装配层来回传六个判定端口，而它们本来是同一次「装钩子」动作的组成部分。
  // 为什么必须在 document_start 装：站点的自动跳转、自动点击早于 DOMContentLoaded。
  // 旧实现原文见 .bak/20261203_0045_step5_25_content_rest/content/content.js
  //   的 3555-3615 行（安装器）与 1907-1991 行（三个实现）。
  const HARD_GUARDS = createHardGuards({
    win: window,
    doc: document,
    byId: function (id) { return NATIVE.byId(id); },
    hostname: function () { return location.hostname; },
    // 下面这些是主流程的开关量与判定，全部**调用时**求值（它们是 let，会被反复改写）
    isUnblocked: function () { return unblocked; },
    isNextAllowed: isNextAllowed,
    isNavBlock: function () { return navBlock; },
    isDangerActive: function () { return dangerActive; },
    isAnalyzing: function () { return analyzing; },
    isDownloadUrl: isDownloadUrl,
    isDownloadEntry: isDownloadEntry,
    findDownloadAncestor: findDownloadAncestor,
    getEntryDownloadUrl: getEntryDownloadUrl,
    isSfUiElement: isSfUiElement,
    showDownloadBlocked: showDownloadBlocked,
    showAnalyzingHint: showAnalyzingHint
  });
  function installHardGuards() { HARD_GUARDS.install(); }

  // ===== 5.25：云端名单版本自查 + 惰性提示 → src/app/content/cloud-lists/watch.js =====
  // 原先这里 64 行：切回前台时比对版本、节流 3 秒、后台推来的更新先攒着。
  // 两块代码的分工没变：① 后台只发给「焦点窗口的活跃标签页」（立即知道）；
  //   ② 本页被真正看到时惰性自查（其它标签页等着）。①②都归 watch 模块。
  // 旧实现原文见 .bak/20261203_0045_step5_25_content_rest/content/content.js 的 3617-3680 行。
  const CLOUD_REV = createCloudRevWatch({
    store: CLOUD_STORE,
    storageLocal: HOST.storage && HOST.storage.local,
    runtime: HOST.runtime,
    banner: function (info) { try { showCloudUpdatedBanner(info); } catch (e) {} },
    doc: document,
    win: window,
    now: function () { return Date.now(); }
  });
  function installCloudUpdateLazyWatch() { CLOUD_REV.install(); }

  // ===== 5.27：消息收件箱 → src/app/content/inbox/ =====
  // 原先这里是 114 行的 if 长链（16 个消息类型挨着写，只有一处能改）。
  // 现在「有哪些消息类型、各自弹什么」在 inbox 模块的一张表里；
  // 本文件只提供端口 —— 弹窗、拦截卡、确认条、云端名单都还是这里的东西。
  // 删掉 inbox 目录，本文件只是少一次 installInbox() 调用，其余功能一行不用改。
  // 旧实现原文见 .bak/20261203_0053_step5_26_dialogs_observers/content/content.js 的 4566-4693 行。
  const INBOX = createInbox({
    runtime: HOST.runtime,
    hostname: function () { return location.hostname; },
    getLastResult: function () { return lastResult; },
    toast: showToast,
    downloadBlocked: showDownloadBlocked,
    extDlConfirm: showExtDlConfirm,
    exeConfirm: showExeConfirmBar,
    allowNote: showAllowNote,
    cloudUpdate: function (msg) { CLOUD_REV.receive(msg); },
    bilingual: SFBI
  });
  /* 薄壳：启动处的调用与测试锚点留在本文件。
     注册时机只早不晚 —— 原来 addListener 就在模块体里执行，现在挪到启动块第一行，
     中间只隔着同步声明，消息回调不可能插队。 */
  function installInbox() { INBOX.install(); }

  // ===== 5.25：SPA 换路由的「发现 + 等 DOM 稳定」→ src/app/content/route-watch/ =====
  // 搬走的只有「什么时候该重判」：URL 轮询（700ms）、popstate/hashchange、
  //   以及「静默 220ms / 上限 900ms」的 DOM 稳定窗口。
  // 「重判要重置哪些状态」仍留在下面 reanalyzeForRoute() —— 它要碰 runGen / 四个浮层引用 /
  //   11 个标志位 / beginAnalyzing / run()，那是编排，不是观察。
  // 旧实现原文见 .bak/20261203_0045_step5_25_content_rest/content/content.js 的 3822-3987 行。
  const ROUTE_WATCH = createRouteWatch({
    loc: location,
    win: window,
    doc: document,
    MutationObserver: MutationObserver,
    setTimeout: PORT_TIMEOUT,
    clearTimeout: PORT_CLEAR_TIMEOUT,
    setInterval: PORT_INTERVAL,
    // 先给「上一路由的框架」拍快照 —— 必须赶在框架重渲染/替换之前（check 里同步调用）
    snapshotFrames: function () { _snapshotFramesBeforeRoute(); },
    onSettled: function () { reanalyzeForRoute(); }
  });

  /* ★ 5.31：清掉页面上的扩展 UI（浮层 / 横幅 / 提示 / 分析中 / 情报堆栈）。
     两个调用方：换路由要重判（先清后跑）、切语言要重画（先清后画）。
     只动 DOM，**不碰任何判定状态** —— 状态永远由 reanalyzeForRoute 或 doRelease 那一侧负责。 */
  function clearPageUi() {
    try {
      ['sf-overlay', 'sf-banner', 'sf-hint', 'sf-analyzing', 'sfIntelStack'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el && el.parentNode) el.parentNode.removeChild(el);
      });
    } catch (e) {}
    // 5.30：浮层引用在模块里；清 UI 时把「补挂浮层」的观察器一起停掉，否则它会把
    //   刚清掉的浮层重新贴回页面（换路由、切语言都会踩）。
    try { WARN.teardownKeepAlive(); } catch (e) {}
  }

  /* 「手上这份结论该画哪个视图」的判定在 app 层；本处只给端口。 */
  const VERDICT_RENDER = createVerdictRender({
    isUnblocked: function () { return unblocked; },
    isRevoked: function () { return revoked; },
    isAcknowledged: function () { return dangerAcknowledged; },
    showDanger: function (r) { showWarning(r); },
    showBanner: function (r) { showBanner(r); },
    showHint: function (r) { showWarnHint(r); }
  });

  /* ★ 5.31：切语言 = 按新语言重画已有结论（ADR-2：render(lastResult)），不再重跑分析。
     旧做法是 reanalyzeForRoute() + run()：一次切语言多付一整轮采集+判定（还带联网补强），
     慢站上表现为「点了语言按钮好几秒没反应」，analyze 次数也翻倍。
     这里只做三步：清掉上一语言的 UI → 把事实树按新语言叙述 → 按结论重画。
     判定状态（unblocked / dangerAcknowledged / 灰化账本 / runGen）一个都不动。 */
  function rerenderForLang() {
    /* 5.32：先把还在屏幕上的两条瞬时提示按新语言重画（放行轻提示 / 高危文件确认条）。
       它们不在 lastResult 里，也不属于「结论视图」，所以在这条早退之前处理 ——
       否则「页面还是 safe / 还没分析完」时，屏幕上的提示会一直是旧语言。 */
    try { NOTICES.rerender(); } catch (e) {}
    if (!lastResult || !lastResult.analyzed) {
      // 还没出结论：run() 本来就会按当前语言生成文案，什么都不用做
      return;
    }
    clearPageUi();
    // 评分依据在分析时是按当时语言叙述的整句 → 用事实树重新叙述（rawReasons 由 analyzer 保留）
    try {
      if (Array.isArray(lastResult.rawReasons) && SF && typeof SF.narrateReasons === 'function') {
        lastResult.reasons = SF.narrateReasons(lastResult.rawReasons);
      }
    } catch (e) {}
    getSettings().then(function (s) {
      try {
        // 与判定分支同一条门槛：设置里关掉「显示告警浮层」时不画浮层/提示
        if (!s || s.showWarning !== false) VERDICT_RENDER.render(lastResult);
      } catch (e) {}
      // 情报横幅不在 lastResult 里，它自己缓存了最近一次的结果与本地名单命中，按新语言重画
      try { INTEL_BANNER.rerender(); } catch (e) {}
    }, function () {
      try { VERDICT_RENDER.render(lastResult); } catch (e) {}
      try { INTEL_BANNER.rerender(); } catch (e) {}
    });
  }

  function reanalyzeForRoute() {
    ROUTE_WATCH.cancel();
    try {
      // ① 作废上一轮所有在途结论：run() 的每个 await 之后都会校验代数
      runGen++;
      // ② 清掉上一路由留在页面上的 UI（否则新路由会顶着旧路由的「危险」浮层/横幅）
      clearPageUi();
      analyzingHintEl = null;
      analyzingHintAt = 0;
      if (analyzingHintTimer) { clearTimeout(analyzingHintTimer); analyzingHintTimer = null; }
      // ③ 重置页面级判定状态（等价于一次全新加载）
      lastResult = { analyzed: false };
      unblocked = false;
      dangerActive = false;
      navBlock = false;
      fullLockdown = false;
      dangerReported = false;
      dangerAcknowledged = false;
      revoked = false;
      didRun = false;
      // ④ 重新进入「分析中」：常驻横幅 + 硬兜底计时重新开始
      beginAnalyzing();
      // ⑤ 用新路由的 URL/DOM 重跑一遍完整流程
      run();
    } catch (e) {
      try { reportVerdict('safe'); } catch (e2) {}
    }
  }

  // ★ 2026-12-01：界面语言切换 → 重建页面内的扩展 UI（根治「半英半中」）
  // 【为什么不能只做「事后翻译」】评分依据（reasons[].detail）是分析时按当时语言拼出来的整句，
  //   词典里查不到。旧实现只把已渲染的中文节点译成英文，于是出现「标题英文、依据中文」；
  //   切回中文时又没有还原途径 → 半英半中永久留存。唯一正确的做法是清掉旧 UI 按新语言重跑。
  // 【本文件只剩「重建时保留什么」】什么时候该重建（首次解析 / 去抖 / 协议白名单 / 是否已分析）
  //   在 src/app/content/lang-switch/；这里负责「重置但保留用户已做的决定」。
  /* ⚠️ 5.31 起**不再调用**（切语言改走 rerenderForLang，见下）。保留原因：
     它是「清 UI + 重置 + 重跑」的完整实现，若将来某种语言相关的产物无法在渲染时重建
     （例如某个视图的文案在分析阶段就被固化进 DOM 属性里），还得回到这条路径。
     当前唯一的调用点（LANG_SWITCH.rebuild）已改指 rerenderForLang。
  function reanalyzeForLang() {
    const keep = {
      unblocked: unblocked,
      revoked: revoked,
      dangerAcknowledged: dangerAcknowledged,
      fullLockdown: fullLockdown
    };
    reanalyzeForRoute();
    // 同步写回：run() 的判定在下一个 await 之后才读这些标志
    unblocked = keep.unblocked;
    revoked = keep.revoked;
    dangerAcknowledged = keep.dangerAcknowledged;
    fullLockdown = keep.fullLockdown;
  }
  */

  const LANG_SWITCH = createLangSwitchWatch({
    win: window,
    loc: location,
    setTimeout: PORT_TIMEOUT,
    clearTimeout: PORT_CLEAR_TIMEOUT,
    isAnalyzed: function () { return !!(lastResult && lastResult.analyzed); },
    didRun: function () { return didRun; },
    /* 5.31：切语言不再重跑分析 —— 按 lastResult 重画即可（ADR-2）。
       旧实现走 reanalyzeForLang() → reanalyzeForRoute() → run()，等于把整页重新判一遍。 */
    rebuild: function () { rerenderForLang(); }
  });

  // 两个薄壳：启动处的调用与测试锚点保持不变
  function installSpaRouteWatch() { ROUTE_WATCH.install(); }
  function installLangSwitchWatch() { LANG_SWITCH.install(); }

  // ===== 5.21：手势信标 → src/app/gesture/beacon.js =====
  // 原先这里 92 行：一个节流时间戳、强手势选择器、_gesturePayload（DOM → 消息）、
  // 三个捕获阶段监听。它不读主流程任何标志位，也不改页面 —— 只把「用户点了哪里」
  // 上报给后台，作为「这次下载是用户意图还是页面自动跳」的旁证。
  // 现在整块在 app 层，宿主与判定函数都由本文件注入；
  // installGestureBeacon 这个名字保留（启动处那行调用与测试锚点都不用动）。
  // 旧实现原文见 .bak/20261202_2340_step5_21_content/content/content.js 的 4969-5067 行。
  const GESTURE = createGestureBeacon({
    win: window,
    doc: document,
    loc: location,
    now: function () { return Date.now(); },
    // 注入而不是让模块自己判：手势判定与拦截判定必须是**同一套判据**，
    // 否则会出现「界面把它灰掉了（认作下载入口），信标却说是弱手势」——
    // 后台不给这次下载背书，表现为「明明点了下载还被多问一次」。
    // 这个判据本身仍留在本文件（它依赖 fullLockdown），删本模块时它一行不改。
    isDownloadEntry: function (el) { return isDownloadEntry(el); },
    send: function (payload) {
      try {
        if (HOST.runtime && HOST.runtime.sendMessage) {
          HOST.runtime.sendMessage(payload, function () {
            try { void HOST.runtime.lastError; } catch (e) {}
          });
        }
      } catch (e) {}
    }
  });
  function installGestureBeacon() { GESTURE.install(); }

  // 启动：先接消息（后台可能在分析完成前就推「下载已拦」），再装硬钩子
  //   （document_start 时 body 可能未就绪，run 等 DOM）
  installInbox();
  installHardGuards();
  // ★ 2026-11-24：装「下载链接运行时改写」观测（只观察 href，代价极低）
  installDownloadHrefWatch();
  // ★ 2026-11-23：手势信标（后台自动下载拦截的依据）
  installGestureBeacon();
  // ★ 2026-11-23：进入页面即为「分析中」→ 立刻开始给下载入口置灰（DOM 未就绪时自行等 DOMContentLoaded）
  startAnalyzingDim();
  // ★ 2026-11-22（四）：装「切回前台才提示重判」的惰性监听（只装一次）
  installCloudUpdateLazyWatch();
  // SPA 路由监听（只装一次；与后台 onHistoryStateUpdated 互为双保险）
  installSpaRouteWatch();
  // ★ 2026-12-01：界面语言切换监听（切语言后按新语言重跑分析、重建页面内 UI）
  installLangSwitchWatch();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  // 兜底：极少数「DOMContentLoaded 已错过 + run 未被调用」的场景下补触发一次。
  // 用 didRun 守卫，run() 内部也自带 didRun 防重入，故绝不会触发第二次分析。
  setTimeout(() => { if (!didRun) run(); }, 2000);
})();
