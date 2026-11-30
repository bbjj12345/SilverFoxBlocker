/*
 * content.js — SilverFoxBlocker 内容脚本
 * 职责：1) 采集页面代码 + 工程化指标 + ICP 备案
 *       2) 调用评分引擎（含官方早期退出）
 *       3) 分层响应：safe 不动作 / warn 温和提示不拦 / danger 警告浮层 + 禁用全部下载入口
 *       4) 用户可「离开 / 继续访问(仍拦截下载) / 完全放行」
 *       5) 拦截任意元素触发的下载：a / button / div / img / 程序化 click / location 跳转 / window.open
 */
(function () {
  'use strict';

  const SF = window.SF_ANALYZER;

  // ★ 2026-11-30：内容脚本里「自己拼出来的整句」按语言现拼。
  //   下载暂停卡 / 放行轻提示的句子都带变量（域名、文件名），词典里没有整串可查，
  //   又不能靠 later 的 __sfLocalize 补救（拼好的串永远匹配不到）。
  //   语言取自 content/i18n-content-engine.js 暴露的 __sfLang()；读不到时按中文。
  function SFBI(zh, en) {
    try {
      if (typeof window.__sfLang === 'function' && window.__sfLang() === 'en') return en;
    } catch (e) {}
    return zh;
  }

  // 性能优化：模块级复用正则与闭包，避免每次调用 / 循环重新编译
  const ABS_URL_RE = /^(https?:)?\/\//i;
  const DLINK_URL_RE = /https?:\/\/[^\s"'<>（）()【】\[\]{}|\\^`]+/gi;
  const TXT_EXT_RE = /\.txt(?:[?#]|$)/i;
  function isDlLink(u) {
    const t = SF.classifyLink(u);
    return t === 'exec' || t === 'archive' || t === 'cloud' || t === 'download';
  }

  // ⚠️ 2026-10-27 误报治理：仅把「真正的 JS 脚本」当作代码扫描对象。
  // 此前 collectCore 把 <script type="application/ld+json">、<script type="application/json">
  // 等结构化数据块也当成内联脚本文本交给 VM/混淆检测，导致深信服博客等技术文章正文里
  // 提到「VMware / 沙箱 / 虚拟机」时（出现在 JSON-LD 或 __NEXT_DATA__ 数据块中）被误判为
  // 「沙箱探测/恶意代码 +35」。这里显式排除非 JS 类型的脚本。
  function isExecutableScript(s) {
    const t = (s && s.getAttribute && (s.getAttribute('type') || '')) || '';
    const lt = t.toLowerCase().trim();
    if (!lt) return true; // 无 type 默认 text/javascript
    return /^(text\/javascript|application\/javascript|module)$/.test(lt);
  }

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
  let blockedCount = 0;
  let unblocked = false;
  let observer = null;
  let dangerActive = false;       // 本页已被判危 → 启用硬拦截钩子
  let navBlock = false;           // 仅在高置信木马信号（STRONG 类）判危时才拦「一切程序化导航」
  let fullLockdown = false;       // 高置信木马信号命中也进入「全面锁定」：判危页所有交互型 CTA 入口（不论显示什么文字）一律灰化 + 拦截点击，覆盖伪装成「开始对话」「API 开放平台」的投递按钮
  let hardGuardsInstalled = false; // 硬拦截钩子（window.open / a.click / 点击捕获 / location）是否已安装
  let dangerReported = false;     // 防「报毒」重复上报：同一页面仅向后台/系统通知上报一次 danger
  let dangerAcknowledged = false; // 用户已点「仍然继续」确认进入 → 本页不再重复弹 danger 浮层（拦截仍生效）
  let revoked = false;            // 云端官网库命中 → 已撤销 danger 判定（本页不再拦截，且不被 establishedDanger 重新拉起）
  let didRun = false;             // 防 run() 因 DOMContentLoaded + setTimeout 兜底被重复触发（导致二次分析/双记录）

  // ★ 2026-11-11 SPA 支持：run() 的「代数」。pushState 换路由时 ++runGen，
  //   上一轮 run()（可能还在等 waitPageSettled / ICP / 域名年龄）的迟到结论会因代数不匹配被整段丢弃。
  //   必须做这层，否则旧路由的结论会写到新路由上 —— reportVerdict 取的是「调用时」的 location.hostname，
  //   错标之后后台 dangerTabs、统计、下载归属会全部跟着错。
  let runGen = 0;
  let spaHooked = false;          // SPA 路由监听是否已安装（只装一次）
  let lastRouteUrl = (typeof location !== 'undefined' && location ? location.href : '');
  let routeSettleCancel = null;   // 「等 DOM 稳定」的取消句柄（见 scheduleRouteReanalyze）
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

  // ===== 云端名单（storage.local）注入 =====
  // 名单来源：设置页「关于 → 从云端更新黑/白名单」，由 worker 的 /list 接口下发。
  // 为什么不放 storage.sync：sync 单键上限 8192 bytes ≈ 550 个域名，上千条必然静默写失败；
  //   storage.local 有 unlimitedStorage 权限，实际无上限。
  // 为什么在内容脚本注入：analyzer 的名单集合是「每个 JS 上下文各一份」，
  //   后台注入只影响后台，页面判定用的是内容脚本自己这份 —— 两边都得注入。
  // 时机：必须在第一次 analyze 之前完成，所以挂在 getSettings 上（所有分析流程都先取设置）。
  let _cloudListsPromise = null;
  // ★ 2026-11-22（四）：本页「已注入名单」的版本号（= storage 里 sfCloudListMeta.black.updated）。
  //   用途：页面被切回前台时，拿它和云端最新版本比对 —— 比云端旧才提示「建议重判」。
  //   为什么要一个显式版本号：标签页可能是在同步之前打开的，也可能在后台待了很久，
  //   唯一能判断「本页结论是否过期」的依据就是「注入的那份名单是不是最新那份」。
  let _cloudAuthRev = 0;
  let _cloudListsLoaded = false;
  function ensureCloudLists() {
    if (_cloudListsPromise) return _cloudListsPromise;
    _cloudListsPromise = new Promise((resolve) => {
      const done = () => { _cloudListsLoaded = true; resolve(); };
      try {
        // 一并取 meta：这里读的是「刚刚注入的那份名单的版本」，用来给 _cloudAuthRev 打锚点。
        chrome.storage.local.get({ sfCloudWhite: [], sfCloudBlack: [], sfCloudCorrect: [], sfCloudException: [], sfCloudListMeta: null }, (o) => {
          try {
            const w = (o && Array.isArray(o.sfCloudWhite)) ? o.sfCloudWhite : [];
            const b = (o && Array.isArray(o.sfCloudBlack)) ? o.sfCloudBlack : [];
            // 覆盖语义：storage 是云端镜像，注入前先清空，云端删掉的条目不能残留。
            // 空数组也照常注入（等价于清空），不再用 length 做前置判断。
            if (SF.registerCloudOfficial) SF.registerCloudOfficial(w, { replace: true });
            if (SF.registerCloudBad) SF.registerCloudBad(b, { replace: true });
            // ★ 2026-11-23：云端「例外」（whitelist.json 的 exceptions）——优先级最高的放行层。
            //   与黑白名单同源同步、同样整体覆盖；空数组＝云端没有例外规则。
            if (SF.registerCloudException) SF.registerCloudException((o && Array.isArray(o.sfCloudException)) ? o.sfCloudException : [], { replace: true });
            // ★ 2026-11-12：云端「品牌词 → 正确官网」补录（whitelist.json 的 correct_sites）。
            //   与上面两份名单同源同步、同样整体覆盖；空数组＝云端没有补录，内置表照常生效。
            if (SF.registerCloudCorrect) SF.registerCloudCorrect((o && Array.isArray(o.sfCloudCorrect)) ? o.sfCloudCorrect : []);
            const m = o && o.sfCloudListMeta;
            _cloudAuthRev = (m && m.black && m.black.updated) || 0;
          } catch (e) {}
          done();
        });
      } catch (e) { done(); }
    });
    return _cloudListsPromise;
  }

  function getSettings() {
    return new Promise((resolve) => {
      try {
        chrome.storage.sync.get(DEFAULTS, (s) => {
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
      try { chrome.runtime.sendMessage(msg, (r) => resolve(r)); } catch (e) { resolve(null); }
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

  // ===== 页面内轻提示（去抖，绝不刷屏）=====
  let toastEl = null, toastTimer = null, lastToastAt = 0;
  // ★ 2026-11-29（v1.16.17）：加 force —— 「自动学习」类提示必须能穿透 1.5s 去抖。
  //   实测：判危瞬间往往先弹过别的提示，紧跟着的「已识别分发域名」被去抖吞掉，
  //   表现就是「学是学到了，但页面上什么都没看到」。
  function showToast(msg, force) {
    const now = Date.now();
    if (!force && now - lastToastAt < 1500) return; // 去抖：1.5s 内不重复弹
    lastToastAt = now;
    if (!toastEl || !document.body.contains(toastEl)) {
      toastEl = document.createElement('div');
      toastEl.className = 'sf-toast';
      (document.body || document.documentElement).appendChild(toastEl);
    }
    // ★ 2026-11-30：toast 的文案是运行时拼出来的整句（"已加入黑名单：a、b"），
    //   交给内容脚本词典的「整串 + 规则 + 片段」三层解析。
    toastEl.textContent = (window.__sfT ? window.__sfT(msg) : msg);
    toastEl.style.setProperty('color', '#ffd9d9', 'important');
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { if (toastEl) toastEl.style.display = 'none'; }, 2600);
  }

  // ===== 高危文件「暂停 + 询问」确认条（2026-11-24）=====
  // ★ 2026-11-23：下载器接管提示的开关（设置页「显示下载器接管提示」，默认开）。
  //   ⚠️ 这里只做「静态提示」，不做「检测到下载器」的判定 —— IDM / 迅雷 走
  //   native messaging，字节根本不经过浏览器，扩展既看不到它的请求，也无法取消它。
  //   所以文案只能是「若你安装了…请到下载器里检查」，不能写成「已检测到下载器」。
  let dlMgrNoticeOn = true;
  try {
    chrome.storage.sync.get({ dlManagerNotice: true }, function (s) {
      if (s && s.dlManagerNotice === false) dlMgrNoticeOn = false;
    });
  } catch (e) {}
  // 后台 confirmHighRiskDownload() 取消下载后推 sf-exe-confirm；这里挂一条**不阻塞页面**的
  // 确认条（对齐截图里的策略一：先暂停，再让用户决定），两个出口：
  //   · 继续下载 → 走 sf-allow-download 让后台重新发起（会先登记放行名单，避免二次拦截）；
  //   · 保持拦截 → 只收起提示，下载已取消，不重试。
  // 为什么不做全屏蒙版：场景是「用户本来在浏览大站、后台偷偷推了个安装包」，
  //   蒙版反而打断阅读；一条能看清来源域名的轻提示足够，且不会让用户以为页面坏了。
  // ★ 2026-11-26：在本页「按正常链路」重放一次下载（fromPage 兜底）。
  //   为什么要有它：后台 chrome.downloads.download() 发起的是「扩展发起的下载」，
  //   页面上没有 mousedown→mouseup→click 事件链，IDM / 迅雷这类下载器扩展的内容脚本
  //   完全看不到（它们挂在 window 捕获阶段读这串事件），结果就是浏览器自己下完、下载器毫无反应。
  //   用页面里的一次真实 <a> 点击发起，至少让下载器有机会看到「从页面来的下载」。
  //   注意：这里的 click 仍是合成的（isTrusted=false），但 IDM 不校验 isTrusted，只看事件流。
  function replayDownloadByUrl(url) {
    if (!url) return false;
    if (/^(blob:|data:)/i.test(url)) return false;   // 这两类只能由页面自己触发
    try { allowNextAction(1500); } catch (e) {}       // 让本页的点击守卫放行这次重放
    try {
      const a = document.createElement('a');
      a.href = url;
      a.download = '';
      // target=_blank 与页面原有「仍要下载」重放保持一致：万一服务器没给 Content-Disposition，
      // 也是在后台标签里打开文件，不会把用户当前页导航走。
      // 不设 rel=noreferrer —— 这类直链常靠 Referer 校验，去掉反而会被 403。
      a.target = '_blank';
      a.style.display = 'none';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      setTimeout(function () { try { a.remove(); } catch (e) {} }, 100);
      return true;
    } catch (e) { return false; }
  }
  let exeBarEl = null, exeBarTimer = null;
  function _removeExeBar() {
    if (exeBarTimer) { clearTimeout(exeBarTimer); exeBarTimer = null; }
    const el = exeBarEl;
    exeBarEl = null;
    if (!el) return;
    try { NATIVE.rm ? NATIVE.rm(el) : el.remove(); } catch (e) { try { el.remove(); } catch (e2) {} }
  }
  function showExeConfirmBar(info) {
    info = info || {};
    // 已有旧条（连续多个自动下载）→ 先撤掉，避免叠罗汉
    _removeExeBar();
    const host = String(info.host || '未知站点');
    const fname = String(info.filename || '').slice(0, 120) || '一个可执行/压缩文件';
    const url = String(info.url || '');
    try {
      const bar = document.createElement('div');
      bar.id = 'sf-exe-confirm';
      bar.className = 'sf-exe-bar' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : '');

      const t = document.createElement('div');
      t.className = 'sf-xb-t';
      t.textContent = SFBI('已暂停一个可执行文件下载', 'An executable download was paused');

      const d = document.createElement('div');
      d.className = 'sf-xb-d';
      // ★ 2026-11-23：文案改为「可能不是」——点击→跳转「感谢下载」页→由新页面开始下载这种正规链路
      //   也会走到这里（新页面拿不到上一页的点击手势），一口咬定「不是你的点击」会让用户觉得扩展在瞎判。
      //   reason==='analysis' 时补一句「还在分析中」，避免用户以为下载没反应。
      //   ★ 2026-11-23（每站首次确认）：siteFirst 场景下「是不是用户点的」无法确定（可能确实是用户点的），
      //     所以不再断言「不是你的点击」，改用中性说法并直接给出两条出路。
      // ★ 2026-11-30：中英各拼一份。英文把「来自 X 的「Y」」倒装成 “Y” from X，
      //   不保留中文引号与「」——原来英文界面下这整块（标题/正文/按钮/脚注）都是中文。
      const head = SFBI('来自 ' + host + ' 的「' + fname + '」', '“' + fname + '” from ' + host);
      if (info.siteFirst) {
        d.textContent = SFBI(
          head + '已先暂停。这是你在本机第一次从该站点下载可执行文件，扩展先暂停并询问一次；'
            + '若这次下载是你主动点击的，点「继续下载」即可，确认后同一站点不再重复询问。'
            + (info.reason === 'analysis' ? '（当前页面还在安全分析中。）' : '')
            + '注意：若该链接需要登录/鉴权，重新发起可能失效，此时请回到页面手动点击一次。',
          head + ' was paused. This is the first time you have downloaded an executable from this site on this machine, so the extension paused it to ask once. '
            + 'If you started this download yourself, just choose Resume; once you confirm, this site will not be asked again. '
            + (info.reason === 'analysis' ? '(This page is still being analysed.) ' : '')
            + 'Note: if this link needs a login or authorisation, restarting it may fail — in that case go back to the page and click once manually.'
        );
      } else {
        d.textContent = SFBI(
          head + '可能不是由你的点击触发的（页面自己开始下载），已先暂停。'
            + (info.reason === 'analysis' ? '当前页面还在安全分析中。' : '')
            + '本页的第一次下载需要你确认；确认后本页不再重复询问（刷新页面后重新生效）。'
            + '注意：若该链接需要登录/鉴权，重新发起可能失效，此时请回到页面手动点击一次。',
          head + ' may not have been triggered by your click (the page started it by itself), so it was paused. '
            + (info.reason === 'analysis' ? 'The page is still being analysed. ' : '')
            + 'The first download on this page needs your confirmation; after that this page will not ask again (this resets when the page is reloaded). '
            + 'Note: if this link needs a login or authorisation, restarting it may fail — in that case go back to the page and click once manually.'
        );
      }

      const row = document.createElement('div');
      row.className = 'sf-xb-row';

      const no = document.createElement('button');
      no.type = 'button';
      no.className = 'sf-xb-btn sf-xb-no';
      no.textContent = SFBI('保持拦截', 'Keep blocked');
      no.addEventListener('click', function (e) {
        try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
        _removeExeBar();
        try {
          chrome.runtime.sendMessage({ type: 'sf-exe-deny' }, function () {
            try { void chrome.runtime.lastError; } catch (e3) {}
          });
        } catch (e3) {}
        showToast('已保持拦截，该文件不会下载');
      }, true);

      const ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'sf-xb-btn sf-xb-ok';
      ok.textContent = SFBI('继续下载', 'Resume');
      ok.addEventListener('click', function (e) {
        try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
        _removeExeBar();
        // ★ 2026-11-26：优先让后台 resume 那条**被暂停的同一条下载**（同一个请求继续跑，
        //   不新建请求、不丢 Referer/Cookie，也不会打断 IDM 的接管流程）。
        //   只有 resume 不成立（条目已被下载器接管取消 / 已完成 / 从未暂停）才在本页重放一次下载，
        //   并且一律带 fromPage:true —— 让后台不要再自己 download() 一次（那是双下载的源头）。
        try {
          chrome.runtime.sendMessage(
            // grantPage：用户已确认「本页可以下载」→ 后台记一条页面授权，
            // 本页后续下载不再逐条询问（直到刷新/导航）。
            { type: 'sf-allow-download', url: url, hostname: host, origin: String(location.origin || ''), grantPage: true, fromPage: true, tempMs: 15000 },
            function (resp) {
              try { void chrome.runtime.lastError; } catch (e3) {}
              if (resp && resp.resumed) { showToast('已继续下载'); return; }
              if (!url) { showToast('拿不到下载地址，请回到页面手动点击一次下载'); return; }
              if (replayDownloadByUrl(url)) { showToast('已放行本次下载，正在重新开始…'); return; }
              // ★ 2026-11-26：页面侧重放不成立（blob:/data: 或 DOM 不可用）→ 退回后台
              //   chrome.downloads.download() 兜底（与 fromPage 的“优先页面侧”顺序相反，是最后一道）。
              try {
                chrome.runtime.sendMessage(
                  { type: 'sf-allow-download', url: url, hostname: host, forceBgDownload: true },
                  function () {
                    try { void chrome.runtime.lastError; } catch (e4) {}
                    showToast('已放行本次下载，正在由浏览器重新下载…');
                  }
                );
              } catch (e4) { showToast('放行失败，请回到页面手动点击一次下载'); }
            }
          );
        } catch (e3) {}
      }, true);

      const put = NATIVE.appendChild;
      // ★ 2026-11-23：下载器接管提示（静态说明，非检测结果）。只在用户装了 IDM/迅雷 时才有意义，
      //   但扩展无法枚举其它扩展，只能给「若你安装了…」的条件式文案，避免误导。
      // ★★ 2026-11-27：这条提示**始终显示**，不再受「下载器接管提示」开关控制。
      //   原因：它描述的是「点『继续下载』会发生什么」（浏览器会再下一份），属于操作后果告知，
      //   不是「我们检测到了下载器」这种条件式情报，关掉开关也不该让用户看不见。
      //   旧实现（仅开关打开时显示一句「可能已接管」，且不提双份）保留在下面：
      // if (dlMgrNoticeOn) {
      //   note = document.createElement('div');
      //   note.className = 'sf-xb-note';
      //   note.textContent = '提示：若你安装了 IDM / 迅雷 等下载器，它可能在点击瞬间就已接管该链接；本扩展无法拦截原生下载器，请到下载器里检查并取消。';
      // }
      let note = null;
      note = document.createElement('div');
      note.className = 'sf-xb-note';
      note.textContent = SFBI(
        '若已安装第三方下载器，请优先在下载器中取消该任务；若点击「继续下载」，则浏览器接管下载任务，会导致本次下载两个相同文件。'
          + (dlMgrNoticeOn ? '（IDM / 迅雷 / NDM / FDM 等会自行抓取链接，本扩展拦不住原生下载器。）' : ''),
        'If a third-party download manager is installed, cancel this task there first; choosing “Resume” makes the browser take over and you will end up with two copies of the same file.'
          + (dlMgrNoticeOn ? ' (IDM / Thunder / NDM / FDM and similar fetch the link themselves; this extension cannot stop native download managers.)' : '')
      );
      if (put) { put.call(row, no); put.call(row, ok); }
      else { row.appendChild(no); row.appendChild(ok); }
      if (put) { put.call(bar, t); put.call(bar, d); if (note) put.call(bar, note); put.call(bar, row); }
      else { bar.appendChild(t); bar.appendChild(d); if (note) bar.appendChild(note); bar.appendChild(row); }
      (document.body || document.documentElement).appendChild(bar);
      exeBarEl = bar;
      // 30 秒后自动收起：下载保持「已取消」，不会自己重来。
      exeBarTimer = setTimeout(_removeExeBar, 30000);
    } catch (e) {}
  }

  // ===== 「放行轻提示」条（2026-11-23）=====
  // 场景：下载被判定为「用户意图」而放行（点了下载按钮 / 点下载后跳转感谢页再开始下载）。
  //   这类放行是**静默**的 —— 用户既看不到拦截，也看不到「扩展看见了」，一旦是流氓站骗到一次点击，
  //   就完全没有提示。这条只告知、不拦截：10 秒自动关闭，也可点「知道了」提前关；
  //   倒计时显示在「知道了」右侧（按用户要求）。
  // 为什么不做成 toast：toast 2.6s 就消失、且 pointer-events:none 点不掉；这条需要能读完、能主动关。
  let allowNoteEl = null, allowNoteTimer = null, allowNoteTick = null;
  let allowNoteKey = '', allowNoteAt = 0;
  const ALLOW_NOTE_MS = 10000;
  function _removeAllowNote() {
    if (allowNoteTimer) { clearTimeout(allowNoteTimer); allowNoteTimer = null; }
    if (allowNoteTick) { clearInterval(allowNoteTick); allowNoteTick = null; }
    const el = allowNoteEl;
    allowNoteEl = null;
    if (!el) return;
    try { NATIVE.rm ? NATIVE.rm(el) : el.remove(); } catch (e) { try { el.remove(); } catch (e2) {} }
  }
  function showAllowNote(info) {
    info = info || {};
    const host = String(info.host || '').slice(0, 80);
    const fname = String(info.filename || '').slice(0, 120);
    // 同一「站点+文件」3 秒内重复（分卷、302 多跳、重试）不叠罗汉，只保留最新一条
    const key = host + '|' + fname;
    const now = Date.now();
    if (key === allowNoteKey && now - allowNoteAt < 3000) return;
    allowNoteKey = key;
    allowNoteAt = now;
    _removeAllowNote();
    try {
      const el = document.createElement('div');
      el.id = 'sf-allow-note';
      el.className = 'sf-allow-note' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : '');

      const t = document.createElement('div');
      t.className = 'sf-an-t';
      t.textContent = SFBI('已按你的点击放行下载', 'Download allowed based on your click');

      const d = document.createElement('div');
      d.className = 'sf-an-d';
      // ★ 2026-11-30：同样改为生成时双语（英文倒装为 “文件” from 域名）
      const anFile = (fname || SFBI('一个文件', 'a file'));
      d.textContent = SFBI(
        (host ? host + ' 的' : '') + '「' + anFile + '」已开始下载，扩展没有拦截。'
          + '若不是你要的文件，请到浏览器的下载列表里取消。',
        (host ? '“' + anFile + '” from ' + host : '“' + anFile + '”') + ' has started downloading; the extension did not block it. '
          + 'If this is not the file you wanted, cancel it in the browser downloads list.'
      );

      const row = document.createElement('div');
      row.className = 'sf-an-row';

      const ok = document.createElement('button');
      ok.type = 'button';
      ok.className = 'sf-an-ok';
      ok.textContent = SFBI('知道了', 'Got it');
      ok.addEventListener('click', function (e) {
        try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
        _removeAllowNote();
      }, true);

      const cd = document.createElement('span');
      cd.className = 'sf-an-cd';
      let left = Math.round(ALLOW_NOTE_MS / 1000);
      cd.textContent = SFBI(left + ' 秒后自动关闭', 'Closes in ' + left + ' s');

      const put = NATIVE.appendChild;
      if (put) { put.call(row, ok); put.call(row, cd); put.call(el, t); put.call(el, d); put.call(el, row); }
      else { row.appendChild(ok); row.appendChild(cd); el.appendChild(t); el.appendChild(d); el.appendChild(row); }
      (document.body || document.documentElement).appendChild(el);
      allowNoteEl = el;
      allowNoteTimer = setTimeout(_removeAllowNote, ALLOW_NOTE_MS);
      allowNoteTick = setInterval(function () {
        left--;
        if (left <= 0) { _removeAllowNote(); return; }
        cd.textContent = SFBI(left + ' 秒后自动关闭', 'Closes in ' + left + ' s');
      }, 1000);
    } catch (e) {}
  }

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
      const t1 = NATIVE.mk('div') || document.createElement('div');
      t1.className = 'sf-az-t';
      t1.textContent = '为了您的安全，在分析结束前，我们默认不信任该页面。';
      const t2 = NATIVE.mk('div') || document.createElement('div');
      t2.className = 'sf-az-d';
      // t2.textContent = '分析期间本页的下载与下载跳转一律先被阻止（不依赖「自动拦截下载」开关）。分析通常 1–3 秒完成（最长约 10 秒）；判定安全后横幅自动消失、下载入口恢复，重新点击即可；判定有风险则继续拦截并弹窗说明原因。';
      // ★ 2026-11-22：明确说明「被取消的下载不会自动重来」，避免用户以为关掉横幅文件就会自己下来。
      t2.textContent = '分析期间本页的下载一律先被拦截（不依赖「自动拦截下载」开关）。分析通常 1–3 秒完成（最长约 10 秒）；判定安全后横幅自动消失、下载入口恢复，但刚才被拦下的下载不会自动重试，请重新点击一次；判定有风险则继续拦截并弹窗说明原因。';
      const put = NATIVE.appendChild;
      if (put) { put.call(bar, t1); put.call(bar, t2); }
      else { bar.appendChild(t1); bar.appendChild(t2); }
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
  function forceWhiteText(root, keepTitleGradient) {
    if (!root) return;
    try {
      const items = root.querySelectorAll('*');
      for (let i = 0; i < items.length; i++) {
        const el = items[i];
        if (el.nodeType !== 1) continue;
        if (keepTitleGradient && el.classList && el.classList.contains('sf-title')) {
          el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
          continue;
        }
        el.style.setProperty('color', '#fff', 'important');
        el.style.setProperty('-webkit-text-fill-color', '#fff', 'important');
      }
      root.style.setProperty('color', '#fff', 'important');
    } catch (e) {}
  }

  // 带动画的关闭助手：加 .sf-closing 触发 CSS 退场动画，动画结束（或兜底超时）后移除
  function closeEl(el) {
    if (!el) return;
    if (!el.parentNode) { try { el.remove(); } catch (e) {} return; }
    el.classList.add('sf-closing');
    let done = false;
    const finish = () => {
      if (done) return; done = true;
      try { el.style.pointerEvents = 'none'; } catch (e) {}
      try { el.style.display = 'none'; } catch (e) {}
      try { el.remove(); } catch (e) {}
    };
    try {
      el.addEventListener('animationend', finish, { once: true });
      el.addEventListener('transitionend', finish, { once: true });
    } catch (e) {}
    setTimeout(finish, 420); // 兜底：动画未触发时也能移除
  }

  // ================================================================
  //  扩展 UI 的动作分发（事件委托 + 保底出口 + 看门狗）
  // ================================================================
  // ⚠️ 2026-10-29 修复「显示拦截弹窗时整屏变黑、按钮点不动」
  //
  // 【原缺陷（结构性）】
  //   showWarning() 先把整屏深色遮罩挂进 DOM，再调用 renderWarning() 渲染卡片、
  //   并逐个 `card.querySelector('#sf-leave').addEventListener(...)` 绑定事件。
  //   只要这一步失败：
  //     ① querySelector 返回 null → TypeError；
  //     ② renderWarning 在设置 innerHTML 之前就抛错（result.reasons 不是数组）；
  //     ③ 页面改写了 Element.prototype.querySelector / innerHTML setter（对抗手法）；
  //   异常会被上层 run() 的 try/catch 吞掉（只 reportVerdict('safe')），
  //   结果就是：**整屏深色遮罩常驻 + 按钮要么根本没有、要么点了没反应**。
  //   更糟的是 showWarning 的去重条件是 getElementById('sf-overlay')，
  //   遮罩还在 ⇒ 后续重判不会重建 ⇒ **永久黑屏，只能刷新页面**。
  //
  // 【修复思路：把"能不能操作"从"每个按钮各自绑定"改成"根节点一次性委托 + 三重兜底"】
  //   ① 事件委托：在 **window 捕获阶段**挂一个全局分发器（比页面任何 document 级
  //      监听都早，页面 stopPropagation / stopImmediatePropagation 也拦不住），
  //      按钮用 data-sf-act 标识动作，根节点存一张动作表。
  //      绑定与"按钮节点能否被 querySelector 找到"彻底解耦；
  //      innerHTML 重绘（主卡 ⇄ 二次确认）后依然有效。
  //   ② 保底出口：遮罩挂上后立刻插入一条**不依赖 innerHTML / querySelector** 的
  //      极简横条（createElement + textContent），保证任何时刻都有一个真能点的
  //      「离开此网站」；完整卡片渲染成功后再撤掉。
  //   ③ 看门狗：4 秒后校验遮罩是否仍有可用出口，若没有 ⇒ 强制移除遮罩并降级为
  //      顶部提示，**绝不留下点不动的黑屏**。
  //   ④ Esc 键出口：鼠标完全不可用时也能离开。
  let _sfDispatcherInstalled = false;
  let _sfEscInstalled = false;

  // 在 window 捕获阶段做一次全局动作分发（比页面的 document 级监听更早执行）
  function sfInstallActionDispatcher() {
    if (_sfDispatcherInstalled) return;
    _sfDispatcherInstalled = true;
    const dispatch = function (e) {
      let el = e.target;
      if (!el || el.nodeType !== 1) return;
      // 逐级向上找带 data-sf-act 的元素（兼容按钮内含 <span>/<svg> 的情况）
      let act = null, guard = 0;
      while (el && guard++ < 16) {
        const a = NATIVE.attr(el, 'data-sf-act');
        if (a) { act = a; break; }
        el = el.parentElement;
      }
      if (!act) return;
      // 找到承载动作表的根（浮层 / 横幅 / 提示）
      let root = el, g2 = 0;
      while (root && !root.__sfActions && g2++ < 16) root = root.parentElement;
      if (!root || !root.__sfActions) return;
      const fn = root.__sfActions[act];
      if (typeof fn !== 'function') return;
      try { e.preventDefault(); } catch (err) {}
      try { e.stopPropagation(); } catch (err) {}
      try { fn(e, el); } catch (err) {}
    };
    NATIVE.on(window, 'click', dispatch, true);
  }

  // Esc 键出口：鼠标完全不可用（页面掐死 pointer-events 等）时也能离开
  function sfInstallEscExit() {
    if (_sfEscInstalled) return;
    _sfEscInstalled = true;
    NATIVE.on(window, 'keydown', function (e) {
      if (!e || (e.key !== 'Escape' && e.key !== 'Esc')) return;
      const ov = NATIVE.byId('sf-overlay');
      if (!ov) return;
      const fn = ov.__sfActions && ov.__sfActions.__escape;
      if (typeof fn === 'function') {
        try { e.preventDefault(); } catch (err) {}
        try { fn(e); } catch (err) {}
      }
    }, true);
  }

  // 给浮层根节点安装动作表（真正的绑定发生在全局 window 捕获分发器上）
  function sfBindUiActions(root, map) {
    if (!root) return false;
    try { root.__sfActions = map || {}; } catch (e) { return false; }
    sfInstallActionDispatcher();
    sfInstallEscExit();
    return true;
  }

  // 保底出口横条：完全用 createElement + textContent 构造，不依赖 innerHTML / querySelector
  function sfBuildFallbackExit(root, label) {
    let bar = null;
    try {
      bar = NATIVE.mk('div');
      if (!bar) return null;
      bar.className = 'sf-fallback';
      try { NATIVE.setAttribute.call(bar, 'data-sf-fallback', '1'); } catch (e) {}
      const btn = NATIVE.mk('button');
      const span = NATIVE.mk('span');
      if (!btn || !span) return null;
      try { NATIVE.setAttribute.call(btn, 'type', 'button'); } catch (e) {}
      btn.className = 'sf-btn sf-btn-leave';
      btn.textContent = label || '离开此网站';
      try { NATIVE.setAttribute.call(btn, 'data-sf-act', 'leave'); } catch (e) {}
      try { NATIVE.setAttribute.call(btn, 'data-sf-fb', '1'); } catch (e) {}
      span.className = 'sf-fb-text';
      span.textContent = '🛡 SilverFoxBlocker：检测到高风险站点';
      NATIVE.put(bar, span);
      NATIVE.put(bar, btn);
      NATIVE.put(root, bar);
      // 默认隐藏；仅当主 UI 渲染失败时才亮出来（避免正常路径出现视觉抖动）
      try { bar.style.display = 'none'; } catch (e) {}
      return bar;
    } catch (e) { return null; }
  }

  function sfRevealFallback(bar) {
    if (!bar) return;
    try { bar.style.display = ''; } catch (e) {}
  }

  // 看门狗：浮层若在 N 毫秒后仍找不到任何可用出口 ⇒ 强制移除遮罩（宁可漏弹，不可黑屏）
  function sfWatchdogUi(root, onFail) {
    setTimeout(function () {
      try {
        if (!root) return;
        if (!root.parentNode) return;               // 已被关闭/移除
        const map = root.__sfActions;
        const acts = NATIVE.qsAll(root, '[data-sf-act]');
        let real = 0;
        if (acts) for (let i = 0; i < acts.length; i++) {
          if (!NATIVE.attr(acts[i], 'data-sf-fb')) { real++; }   // 保底条不算"主出口"
        }
        // 保底条若已亮出（主 UI 渲染失败），它本身就是可用出口
        const fbBar = NATIVE.qs(root, '[data-sf-fallback]');
        let fbVisible = false;
        if (fbBar) { try { fbVisible = fbBar.style.display !== 'none'; } catch (e) {} }
        // 分发器已装 + 动作表非空 + 存在可用出口 ⇒ UI 可用，放行
        if (_sfDispatcherInstalled && map && Object.keys(map).length && (real > 0 || fbVisible)) return;
        try { root.style.pointerEvents = 'none'; } catch (e) {}
        NATIVE.rm(root);
        if (typeof onFail === 'function') { try { onFail(); } catch (e) {} }
      } catch (e) {}
    }, 4000);
  }

  // 统一的浮层装配（顺序很关键）：
  //   建节点 → 装动作表 → 渲染内容 → 装保底出口（隐藏）→ 挂 DOM → 看门狗
  // ⚠️ 两个顺序陷阱：
  //   ① innerHTML 赋值会**清空**子节点 ⇒ 保底条必须在 innerHTML 之后插；
  //   ② 保底条不能在渲染成功前撤掉 —— 渲染若失败，它就是唯一的出口。
  // 返回 { overlay, fb }：调用方在自己内容渲染成功后调 sfFinishOverlay(fb) 撤掉保底条。
  function sfMountOverlay(opts) {
    opts = opts || {};
    let overlay = null, fb = null;
    try {
      overlay = NATIVE.mk('div');
      if (!overlay) return null;
      overlay.id = opts.id || '';
      overlay.className = opts.className || 'sf-overlay';
      // ① 先装动作表：遮罩一旦出现在屏幕上，动作分发已就绪
      sfBindUiActions(overlay, opts.actions || {});
      // ② 渲染内容
      if (opts.html) overlay.innerHTML = opts.html;
      // ★ 2026-11-30：英文界面下把浮层文案换成英文。只处理扩展自己的节点，
      //   并在其上挂 MutationObserver——后续 showBlacklistConfirm / showContinueConfirm
      //   直接替换 card.innerHTML 时也能自动跟上，不必在每个入口各加一行。
      try { if (window.__sfLocalize) window.__sfLocalize(overlay, true); } catch (e) {}
      // ③ 保底出口（默认隐藏，渲染成功后才撤）
      fb = sfBuildFallbackExit(overlay, opts.fallbackLabel);
      // ④ 挂 DOM
      NATIVE.put(document.body || document.documentElement, overlay);
      // ⑤ 看门狗
      sfWatchdogUi(overlay, opts.onFail);
      return { overlay: overlay, fb: fb };
    } catch (e) {
      // 装配失败：绝不留黑屏 —— 退化为"只有保底出口"的极简浮层
      try {
        if (overlay) {
          if (!overlay.parentNode) {
            const fb2 = sfBuildFallbackExit(overlay, opts.fallbackLabel);
            sfRevealFallback(fb2);
            NATIVE.put(document.body || document.documentElement, overlay);
            fb = fb2;
          } else if (fb) {
            sfRevealFallback(fb);
          } else {
            NATIVE.rm(overlay);
          }
        }
      } catch (e2) {}
      try { if (typeof opts.onFail === 'function') opts.onFail(); } catch (e2) {}
      return { overlay: overlay, fb: fb };
    }
  }

  // 渲染成功后撤掉保底条
  function sfFinishOverlay(fb) {
    try { if (fb) NATIVE.rm(fb); } catch (e) {}
  }

  // ===== 采集页面代码 + 工程化指标 + ICP =====
  function collectMetrics() {
    let domElementCount = 0;
    try { domElementCount = document.getElementsByTagName('*').length; } catch (e) {}
    // ⚠️ extRes 只统计【跨域绝对 URL】资源。它衡量的是「用了多少第三方 CDN」，
    // 并不等于「页面工程化程度」——把 CSS/JS/图片全部同域自托管的站点（蓝奏云、
    // 大量政企与自建站）extRes 恒为 0，却被下游检测器当成「页面简陋」的证据。
    // 因此额外统计 resourceCount：不区分同域/跨域的资源引用总数，作为工程化程度的
    // 真实度量；extRes 保留原语义供第三方依赖分析使用。
    let extRes = 0, resourceCount = 0;
    let scriptCount = 0, inlineScriptCount = 0, externalScriptCount = 0, iframeCount = 0;
    try {
      document.querySelectorAll('script').forEach((s) => {
        scriptCount++;
        const src = s.getAttribute('src') || '';
        if (src) {
          externalScriptCount++;
          resourceCount++;
          if (ABS_URL_RE.test(src) && src.indexOf(location.hostname) === -1) extRes++;
        } else if (isExecutableScript(s)) { inlineScriptCount++; }
      });
    } catch (e) {}
    try {
      document.querySelectorAll('img[src],img[data-src],link[href],iframe[src],source[src],video[src],audio[src],object[data],embed[src]')
        .forEach((el) => {
          const a = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('data-src') || el.getAttribute('data') || '';
          if (!a || /^(?:data:|javascript:|#)/i.test(a)) return;
          resourceCount++;
          if (ABS_URL_RE.test(a) && a.indexOf(location.hostname) === -1) extRes++;
        });
    } catch (e) {}
    // iframeCount 同样排除上一路由残留（否则「含 N 个 iframe 但 DOM 简单」会被残留框架顶起来）
    try {
      let _n = 0;
      document.querySelectorAll('iframe').forEach((f) => { if (!_isStaleFrame(f)) _n++; });
      iframeCount = _n;
    } catch (e) {}
    let framework = null;
    try {
      if (window.React || window.__REACT_DEVTOOLS_GLOBAL_HOOK) framework = 'react';
      else if (window.Vue || window.__VUE__) framework = 'vue';
      else if (window.angular) framework = 'angular';
      else if (window.jQuery || (window.$ && window.$.fn)) framework = 'jquery';
      else if (document.querySelector('next-route-announcer,[data-nextjs]')) framework = 'next';
    } catch (e) {}
    let bodyText = '';
    try { bodyText = document.body ? document.body.innerText || '' : ''; } catch (e) {}
    const textLength = bodyText.length;
    // 性能优化：CJK / emoji 统计仅采样前 4000 码元。这二者只是粗粒度启发式信号，
    // 全量遍历长页面（innerText 可达数万字符）开销大，采样对判定无实质影响。
    const _sampleLen = Math.min(bodyText.length, 4000);
    let cjk = 0;
    for (let i = 0; i < _sampleLen; i++) {
      const cp = bodyText.codePointAt(i);
      if ((cp >= 0x4E00 && cp <= 0x9FFF) || (cp >= 0x3400 && cp <= 0x4DBF)) cjk++;
      if (cp > 0xFFFF) i++;
    }
    const _sampleText = bodyText.slice(0, _sampleLen);
    const hasCJK = (_sampleLen > 0 && (cjk / _sampleLen) >= 0.08) || cjk >= 500;
    let emojiCount = 0;
    try { emojiCount = (_sampleText.match(/\p{Emoji_Presentation}|\p{Emoji}/gu) || []).length; } catch (e) {}
    const emojiDensity = _sampleLen > 0 ? (emojiCount / _sampleLen) * 1000 : 0;
    return {
      domElementCount, externalResourceCount: extRes, resourceCount, framework,
      textLength, cjkCount: cjk, cjkRatio: textLength ? cjk / textLength : 0,
      hasCJK, emojiCount, emojiDensity: Math.round(emojiDensity * 100) / 100,
      scriptCount, inlineScriptCount, externalScriptCount, iframeCount
    };
  }

  // ===== 「上一路由残留的嵌入框架」识别（2026-11-11 SPA 一致性）=====
  //   SPA 换路由不换文档 → 首页注入的第三方 iframe（同意管理 / 视频 / 客服）可能仍留在 DOM 里。
  //   它对新路由毫无证据价值，却会被 detRedirectIframe 当成「跨域 iframe 嵌套」记 25 分并参与组合升级，
  //   结果同一个 URL 因「从哪条路径进来」得到不同分数。
  //   做法分两步，避免「把新路由刚挂载的框架误判成残留」：
  //     ① 上一轮判定结束时（_rememberRouteFrames）记下当时的框架元素与 src；
  //     ② 换路由的瞬间（_snapshotFramesBeforeRoute）只把「记过 且 src 没变」的框架标为残留。
  //   新路由自己挂载的新元素、或 src 被改写的旧元素，都不在标记之列 → 照常计入证据。
  let _prevRouteFrameSrc = new WeakMap();   // 上一轮判定时见过的框架 → src
  const _staleFrames = new WeakMap();       // 已确认属于上一路由的框架 → src
  function _frameSrcOf(f) {
    try { return f.getAttribute('src') || f.getAttribute('data-src') || ''; } catch (e) { return ''; }
  }
  // 判定结束时记住当前框架集合，作为「下一路由的上一路由基线」
  function _rememberRouteFrames() {
    const m = new WeakMap();
    try {
      document.querySelectorAll('iframe,frame,object,embed').forEach(function (f) {
        if (f && f.nodeType === 1) m.set(f, _frameSrcOf(f));
      });
    } catch (e) {}
    _prevRouteFrameSrc = m;
  }
  // 换路由瞬间：把「上一轮见过、且此刻 src 未变、且仍挂在文档里」的框架标为残留
  function _snapshotFramesBeforeRoute() {
    try {
      document.querySelectorAll('iframe,frame,object,embed').forEach(function (f) {
        if (!f || f.nodeType !== 1 || _staleFrames.has(f)) return;
        if (!_prevRouteFrameSrc.has(f)) return;                  // 本路由新挂载的框架 → 不算残留
        const src = _frameSrcOf(f);
        if (_prevRouteFrameSrc.get(f) !== src) return;           // src 换过 → 属于新路由
        _staleFrames.set(f, src);
      });
    } catch (e) {}
  }
  function _isStaleFrame(f) {
    try {
      if (!f || !_staleFrames.has(f)) return false;
      // src 又被改写过 → 该框架已成为本路由的内容，重新计入
      return _staleFrames.get(f) === _frameSrcOf(f);
    } catch (e) { return false; }
  }

  // 同步主采集：基础 DOM + 页面文本内嵌下载直链扫描（不含 .txt 异步解析）。
  // 必须同步、快速返回，以便 run() 在页面被 meta refresh 秒跳走之前完成判定。
  // ★ 2026-11-24：「下载链接运行时改写」观测。
  //   吸收自同类扩展的 href 变化统计：按钮 href 先是 javascript:void(0)/#，
  //   页面加载后由脚本改成真实下载地址 —— 诱导下载站的标准做法，静态 HTML 看不到投递目标。
  //   成本控制：只观察 href 属性、只认「占位 → 真实地址」且文案含「下载」的改写、
  //   同一元素只计一次、上限 20（评分维度只判断 ≥2，更多次数没有额外信息价值）。
  let _dlHrefRewrites = 0;
  const _dlRewrittenEls = new Set();
  let _dlHrefWatchOn = false;
  function _isPlaceholderHref(v) {
    const s = String(v == null ? '' : v).trim().toLowerCase().replace(/;$/, '');
    return s === '' || s === '#' || s === 'javascript:;' || s === 'javascript:void(0)';
  }
  function installDownloadHrefWatch() {
    if (_dlHrefWatchOn) return;
    _dlHrefWatchOn = true;
    try {
      const mo = new MutationObserver(function (records) {
        for (const r of records) {
          if (_dlHrefRewrites >= 20) return;
          if (r.type !== 'attributes' || r.attributeName !== 'href') continue;
          const el = r.target;
          if (!el || el.nodeType !== 1 || _dlRewrittenEls.has(el)) continue;
          const nowHref = el.getAttribute('href') || '';
          if (_isPlaceholderHref(nowHref)) continue;          // 仍是占位 → 不是改写
          if (!_isPlaceholderHref(r.oldValue)) continue;      // 原值不是占位 → 不是「隐藏投递目标」
          if (!/^https?:\/\//i.test(nowHref) && nowHref.charAt(0) !== '/') continue;
          const t = String(el.innerText || el.textContent || '');
          if (!/下载|download|安装|获取/i.test(t)) continue;
          _dlRewrittenEls.add(el);
          _dlHrefRewrites++;
        }
      });
      mo.observe(document.documentElement || document, {
        subtree: true, attributes: true, attributeFilter: ['href'], attributeOldValue: true
      });
    } catch (e) {}
  }

  function collectCore() {
    const hostname = location.hostname;
    const scripts = [];
    try {
      document.querySelectorAll('script').forEach((s) => {
        if (!isExecutableScript(s)) return; // 排除 JSON-LD / 结构化数据等非 JS 脚本
        const t = s.textContent || s.innerText || '';
        if (t && t.length > 30) scripts.push(t);
      });
    } catch (e) {}
    const links = [];
    try {
      document.querySelectorAll('a[href]').forEach((a) => {
        links.push({ href: a.getAttribute('href'), text: (a.innerText || a.textContent || '').trim().slice(0, 40) });
      });
    } catch (e) {}
    const iframeSrcs = [];
    try {
      document.querySelectorAll('iframe,frame,object,embed').forEach((f) => {
        if (_isStaleFrame(f)) return;   // 上一路由残留的框架不算本页证据（见 _snapshotFramesBeforeRoute）
        const s = f.getAttribute('src') || f.getAttribute('data-src') || '';
        if (s) iframeSrcs.push(s);
      });
    } catch (e) {}
    // meta refresh 跳转（#4 资源解析器用作种子）：提取 url 与延时
    const metaRefreshUrls = [];
    try {
      document.querySelectorAll('meta[http-equiv]').forEach((m) => {
        const he = (m.getAttribute('http-equiv') || '').toLowerCase();
        if (he !== 'refresh') return;
        const c = m.getAttribute('content') || '';
        const um = c.match(/url\s*=\s*['"]?\s*([^'"\s]+)/i);
        if (!um || !um[1]) return;
        const dm = c.match(/^\s*(\d+)\s*;/);
        metaRefreshUrls.push({ url: um[1], delay: dm ? parseInt(dm[1], 10) : 0, originalContent: c });
      });
    } catch (e) {}
    let html = '';
    try { html = document.documentElement.outerHTML || ''; } catch (e) {}

    // 同步增强：扫描正文/HTML 文本中内嵌的下载直链（如 meta refresh 指向的 .zip 真实地址）。
    // 同步执行、不阻塞主判定；保守：只增强「检测」，不主动 block。
    const seen = new Set(links.map((l) => l.href));
    let bodyText = '';
    try { bodyText = (document.body && document.body.innerText) || ''; } catch (e) {}
    const textHtml = (html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
    const combinedText = bodyText + '\n' + textHtml;
    DLINK_URL_RE.lastIndex = 0;
    let mm;
    while ((mm = DLINK_URL_RE.exec(combinedText)) !== null) {
      const u = mm[0];
      if (isDlLink(u) && !seen.has(u)) { seen.add(u); links.push({ href: u, text: '(页面文本内嵌下载链接)' }); }
    }

    return { hostname, title: document.title || '', html, scripts, links, iframeSrcs, metaRefreshUrls, _seen: seen,
      // ★ 2026-11-24：供「下载链接运行时改写」维度使用（见 installDownloadHrefWatch）
      hrefRewrites: _dlHrefRewrites };
  }

  // ★ ICP 权威核验的「值得查」门控（隐私优先）。
  // 核验请求会把本站注册域名发给第三方备案查询接口，因此绝不能对所有站点无脑查询。
  // 仅在以下三种「核验结果确实会改变判定」的场景才发起，其余一律只用页面文本扫描：
  //   ① 页面展示了备案号 → 需要验真伪，才能揪出「盗用他人备案号」的钓鱼站（#3）；
  //   ② .cn 域名但页面找不到任何备案标识 → 可能只是没在页面展示，查一次避免「缺备案号」误扣 35 分；
  //   ③ 已判定域名仿冒 → 若权威库确认确有备案，则跳过仿冒判定（#2），根治正规品牌站误伤。
  function needIcpVerify(settings, data) {
    if (!settings || settings.icpApiVerify === false) return false;
    if (lastResult && (lastResult.allowlisted || lastResult.disabled)) return false; // 白名单/停用站不查
    const icp = data.icp || {};
    if (icp.hasIcpNumber) return true;                                   // ① 验真伪
    const isCn = (location.hostname || '').toLowerCase().endsWith('.cn');
    if (isCn && !icp.hasGovIcp) return true;                             // ② 防误扣
    if (lastResult && lastResult.spoof) return true;                     // ③ 防误伤品牌站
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

  // ⚠️ 2026-08-31 加固：原实现只读 document.body.innerText，取不到三类常见写法 ——
  //   ① 备案号写在被 CSS 折叠/隐藏的页脚容器里（innerText 跳过不可见文本）；
  //   ② 备案号只作为 <a title="..."> / alt 属性存在；
  //   ③ 页脚仅放一个指向 beian.miit.gov.cn 的官方备案查询链接。
  // 采集不到就会被「缺备案号」维度扣分，实测 www.52pojie.cn / www.lanzou.com 均因此误报。
  // 现改为 innerText → textContent → innerHTML 三级兜底，并额外识别官方备案查询链接。
  function extractIcp() {
    let hasIcpNumber = false, hasGovIcp = false, hasBeianLink = false, icpNumber = null;
    try {
      const body = document.body;
      const t = (body && (body.innerText || body.textContent)) || '';
      const raw = (body && body.innerHTML) || '';
      const scan = t + '\n' + raw;
      const m = scan.match(/[\u4e00-\u9fa5]?ICP备[\s]*[A-Za-z0-9]+号?-?\d*/i) ||
                scan.match(/ICP备案号[\s]*[：:]?[\s]*[A-Za-z0-9]+号?/i) ||
                scan.match(/[\u4e00-\u9fa5]?ICP证\s*\d+号/i);
      if (m) { hasIcpNumber = true; icpNumber = m[0].trim(); }
      if (/公网安备\s*\d+号?|网安备|联网备案/i.test(scan)) hasGovIcp = true;
      // 官方备案查询入口：工信部 / 全国互联网安全管理服务平台
      if (/beian\.miit\.gov\.cn|beian\.gov\.cn|tsm\.miit\.gov\.cn/i.test(raw)) hasBeianLink = true;
    } catch (e) {}
    return { hasIcpNumber, hasGovIcp, hasBeianLink, icpNumber };
  }

  // ===== 下载入口识别 =====
  const DOWNLOAD_TEXT = ['下载', '立即下载', '高速下载', '普通下载', '安全下载', '官方下载',
    '客户端', 'windows', 'win', 'macos', 'mac', 'linux', 'ubuntu', '安卓', 'android', 'ios', 'iphone',
    '安装包', '安装程序', 'pc版', '电脑版', '桌面版', '企业版', '个人版', '点击下载'];
  const DOWNLOAD_ATTRS = ['data-url', 'data-href', 'data-download', 'data-link', 'data-src', 'data-file', 'download'];

  function isDownloadUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const u = url.toLowerCase();
    if (u.startsWith('blob:')) return true;
    if (u.startsWith('data:') && /base64/.test(u) && u.length > 500) return true;
    const t = SF.classifyLink(url);
    return t === 'exec' || t === 'cloud' || t === 'download' || t === 'archive';
  }

  function elementText(el) {
    let s = '';
    try {
      s += (el.innerText || el.textContent || '') + ' ';
      s += (el.getAttribute('title') || '') + ' ';
      s += (el.getAttribute('aria-label') || '') + ' ';
      s += (el.getAttribute('alt') || '') + ' ';
      s += (el.getAttribute('placeholder') || '');
    } catch (e) {}
    return s.toLowerCase();
  }

  // ===== 判断元素是否属于扩展自身 UI =====
  // ⚠️ 2026-10-29：这里**不能**用 el.closest('.sf-overlay,...')。
  //   页面可以改写 Element.prototype.closest 让它返回 null —— 此时
  //   isDownloadEntry 会把扩展浮层里的「离开此网站 / 继续访问」按钮
  //   当成"页面上的下载入口"→ 灰化 + 拦截点击（neutralize 还会设 pointer-events:none）
  //   ⇒ 表现为「拦截弹窗的按钮点了没反应，甚至又弹出一个下载拦截窗」。
  // 改为自行沿 parentElement 上溯并直接比对 class，完全不依赖 closest/querySelector。
  // ★ 2026-11-22：横幅（情报 / 本地名单 / 云端更新提示）被误判成下载入口的问题。
  //   起因：危险页 fullLockdown 生效时，isDownloadEntry 对任何 <button> 一律返回 true；
  //     而情报横幅容器 .sf-intel-stack / 横幅 .sf-intel-banner 都不在原 _SF_UI_CLASSES 里，
  //     于是 MutationObserver 里的 neutralize() 会把横幅里的「确认（重判）」「知道了」「详情」
  //     当成下载入口：加 data-sf-blocked、disabled=true、灰化，并在点击时被 globalClickGuard
  //     当作页面下载入口 → 弹出全屏「下载已被拦截」。用户点「确认」就被弹窗打断一次。
  //   修法：给扩展自建 UI 一个显式标记 data-sf-ui="1"（由 ensureIntelStack / ibInsertSorted 打上），
  //     并让 isSfUiElement 同时认「标记属性」与新增的几个类名；neutralize 里再加一道早退。
  // 旧：const _SF_UI_CLASSES = ['sf-overlay', 'sf-banner', 'sf-hint', 'sf-toast', 'sf-fallback', 'sf-analyzing'];
  const _SF_UI_CLASSES = [
    'sf-overlay', 'sf-banner', 'sf-hint', 'sf-toast', 'sf-fallback', 'sf-analyzing',
    // 横幅体系（2026-11-22 补）：容器、单条横幅，以及横幅内的按钮/文案子元素
    'sf-intel-stack', 'sf-intel-banner', 'sf-ib-text', 'sf-ib-sub', 'sf-ib-tip',
    'sf-ib-close', 'sf-ib-primary', 'sf-ib-detail-btn', 'sf-ib-detail', 'sf-ib-detail-row',
    'sf-cloud-updated'
  ];
  function isSfUiElement(el) {
    let cur = el, guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 64) {
      // ① 显式标记：扩展自己创建的容器/横幅都会带 data-sf-ui="1"（最可靠，不受类名改名影响）
      try {
        if (cur.getAttribute && cur.getAttribute('data-sf-ui') === '1') return true;
      } catch (e) {}
      // ② 类名匹配：老元素（改版前创建、尚未打标记的浮层/提示条）与横幅内部子元素走这条。
      //   刻意**不按 id 前缀判断** —— 页面自己可以写 id="sfXxx" 来骗过守卫、绕过下载拦截。
      let cls = '';
      try {
        const cn = cur.className;
        cls = (cn && cn.baseVal !== undefined) ? String(cn.baseVal) : String(cn || '');
      } catch (e) { cls = ''; }
      cls = cls.toLowerCase();
      if (cls) {
        const parts = cls.split(/\s+/);
        for (let i = 0; i < _SF_UI_CLASSES.length; i++) {
          if (parts.indexOf(_SF_UI_CLASSES[i]) !== -1) return true;
        }
      }
      cur = cur.parentElement;
    }
    return false;
  }

  // 判断单个元素是否像下载入口（div/button/a/img 等）
  function isDownloadEntry(el) {
    if (!el || el.nodeType !== 1) return false;
    // 排除扩展自身的浮层/横幅/提示（其 class 含 card/btn 等易误判词，且文本含"下载"）
    if (isSfUiElement(el)) return false;
    // 全面锁定：高置信木马信号（仿冒站 / NOAH / 运行时取链投递 / 自跳转下载页）命中时，
    // 页面上所有「交互型入口」都视作木马投递点 —— 攻击者可把下载木马的按钮伪装成
    // 「开始对话」「API 开放平台」等官网正常功能名，不再要求文字含「下载」。
    // 覆盖：button 标签 / 非导航锚点(a href=javascript:#) / role=button|link / 带 CTA 类 / 带 onclick。
    // 真实导航 a（指向官网/首页的 http(s) 链接）不强制锁定，避免把整页正常链接全灰掉；
    // 良性误判页因 navBlock=false → fullLockdown=false，此分支不触发，不误伤。
    if (fullLockdown) {
      const tag = el.tagName;
      const href = (el.getAttribute && el.getAttribute('href')) || '';
      const role = el.getAttribute && el.getAttribute('role');
      const cls = String(el.className || '').toLowerCase();
      const hasOnclick = el.hasAttribute && (el.hasAttribute('onclick') || typeof el.onclick === 'function');
      if (tag === 'BUTTON') return true;
      if (tag === 'A') {
        // 非导航锚点（javascript:/#）→ 锁定；真实 http(s) 导航链接 → 不锁定
        if (/^(javascript:|#)/i.test(href)) return true;
        return false;
      }
      if (role === 'button' || role === 'link') return true;
      if (hasOnclick) return true;
      if (/btn|button|cta|card-link|card|nav-link|nav-btn|download|down|client|item|primary|secondary/i.test(cls)) return true;
      return false;
    }
    if (el.tagName === 'A' && el.hasAttribute('href')) {
      const href = el.getAttribute('href') || '';
      // 真实导航链接：按下载 URL 特征判定
      if (!/^(javascript:|#|mailto:|tel:)/i.test(href)) return isDownloadUrl(href);
      // 非导航锚点（如深狐 NOAH 的 <a href="javascript:void(0)" data-download>）：
      // 退化到下方「形态判定」——命中下载词/类/属性即视为下载入口，必须禁用其点击
    }
    const text = elementText(el);
    if (!DOWNLOAD_TEXT.some((k) => text.indexOf(k) !== -1)) return false;
    // 命中下载文本后，再判断它是否可点击或者是下载链接容器
    const tag = el.tagName;
    const role = el.getAttribute('role');
    const cls = String(el.className || '').toLowerCase();
    const id = String(el.id || '').toLowerCase();
    const hasOnclick = el.hasAttribute('onclick') || typeof el.onclick === 'function';
    const dataUrl = DOWNLOAD_ATTRS.map((a) => el.getAttribute(a)).filter(Boolean).join(' ');
    const isClickableTag = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' ||
                           role === 'button' || role === 'link' || el.hasAttribute('tabindex') ||
                           /btn|button|download|down|client|card|item/i.test(cls + ' ' + id) ||
                           hasOnclick || dataUrl;
    if (!isClickableTag) return false;
    return isDownloadUrl(dataUrl) || true;
  }

  // 向上找下载入口祖先（最多 5 层）
  function findDownloadAncestor(el) {
    let cur = el && el.parentElement;
    for (let i = 0; cur && i < 6; i++) {
      if (isDownloadEntry(cur)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  // 从下载入口元素提取「将要下载的文件 URL」，供「仍要下载」时登记进后台放行名单。
  // 入口可能是 <a href>、<img src>、带 data-url/data-href/data-download 的按钮，或是
  // 包着 <a> 的容器 div。相对路径按当前页 location 解析为绝对 URL；只认 http(s)/data:/blob:，
  // 提取不到（如纯 JS 触发下载）返回 ''，由后台退化为「临时放行本标签」兜底。
  function getEntryDownloadUrl(el) {
    if (!el || !el.getAttribute) return '';
    function resolve(raw) {
      if (!raw) return '';
      raw = String(raw).trim();
      if (!raw || /^(javascript:|#|mailto:|tel:)/i.test(raw)) return '';
      let abs = null;
      try { abs = new URL(raw, location.href).href; } catch (e) { abs = null; }
      if (abs && /^https?:|^data:|^blob:/i.test(abs)) return abs;
      return '';
    }
    // ★ 2026-11-19：neutralize() 会把 <a> 的 href 摘下来存进 data-sf-original-href，
    //   因此这里必须认这个属性，否则「仍要下载」拿到的 URL 永远是空串 → 后台只能临时放行、
    //   前端却没有任何东西可重放，表现就是「点了没反应」。
    const attrs = ['href', 'src', 'data-href', 'data-url', 'data-download', 'data-link', 'data-src', 'data-sf-original-href'];
    for (let i = 0; i < attrs.length; i++) {
      const v = resolve(el.getAttribute(attrs[i]));
      if (v) return v;
    }
    // dataset 兜底（属性名在 DOM 里是 data-sf-original-href，dataset 写法是 sfOriginalHref）
    try {
      if (el.dataset && el.dataset.sfOriginalHref) {
        const v = resolve(el.dataset.sfOriginalHref);
        if (v) return v;
      }
    } catch (e) {}
    // 入口为容器（如带「下载」文字的 div）时，真实 URL 常在子元素 <a> 上
    try {
      if (el.querySelector) {
        const a = el.querySelector('a[href], a[data-sf-original-href]');
        if (a) {
          const v = resolve(a.getAttribute('href')) ||
                    resolve(a.dataset && a.dataset.sfOriginalHref) ||
                    resolve(a.getAttribute('data-sf-original-href'));
          if (v) return v;
        }
      }
    } catch (e) {}
    return '';
  }

  // ===== 链接与下载入口静默禁用 =====
  // 被禁用元素的**权威账本**：放行/撤销时用这份列表直接恢复，
  // 不再依赖 querySelectorAll('[data-sf-blocked]') 重新查找 —— 查找一旦失败
  // （见 NATIVE.qsAll 的 Illegal invocation 注释），整页就会永久停在"发白且点不动"的状态。
  const _blockedEls = [];

  // 大容器不灰化：整页/大区块被设成 pointer-events:none 会让页面"变白且点不动"
  // （AdGuard 知识库这类文档站的内容容器很容易命中 card/item 类名）。
  // 点击拦截由 globalClickGuard 在捕获阶段负责，**不依赖灰化**，所以跳过容器不影响防护。
  function _isHugeContainer(el) {
    try {
      if (!el || !el.getElementsByTagName) return false;
      return el.getElementsByTagName('*').length > 40;
    } catch (e) { return false; }
  }

  function neutralize(el) {
    if (!el || (el.dataset && el.dataset.sfBlocked) || unblocked) return;
    // ★ 2026-11-22：扩展自建 UI（情报横幅、本地名单横幅、云端更新横幅、浮层）一律不参与灰化/禁用。
    //   危险页 fullLockdown 下 isDownloadEntry 对任何 <button> 都返回 true，横幅里的
    //   「确认（重判）」「知道了」「详情」会被当成下载入口 → disabled + data-sf-blocked，
    //   点击被 globalClickGuard 拦成「下载已被拦截」弹窗。这里先早退，从源头不碰自己的 UI。
    if (isSfUiElement(el)) return;
    if (el.tagName === 'A') {
      const href = el.getAttribute('href');
      // mailto:/tel: 等非下载外链直接跳过
      if (!href || /^(mailto:|tel:)/i.test(href)) return;
      if (/^(javascript:|#)/i.test(href)) {
        // 非导航锚点（JS 触发下载，如深狐 NOAH 的 <a href="javascript:void(0)" data-download>）：
        // 仅当它本身被识别为下载入口（下载词/类/属性）时才禁用
        if (!isDownloadEntry(el)) return;
      } else if (!isDownloadUrl(href)) {
        return;
      }
    } else {
      if (!isDownloadEntry(el) && !findDownloadAncestor(el)) return;
      if (_isHugeContainer(el)) return;   // ★ 2026-10-30：不灰化整页级容器
    }
    el.dataset.sfBlocked = '1';
    _blockedEls.push(el);                 // ★ 记账，供后续无条件恢复
    // ★ 激进兜底：物理层面让元素彻底失去触发能力，堵死任何绕过点击拦截的下载手法
    //   （如 onclick / addEventListener / 程序化 .click() / 事件委托）。
    // ★ 2026-11-19：拆掉之前先把「原始触发能力」记下来 —— 否则「仍要下载」永远重放不了。
    try {
      if (el.tagName === 'BUTTON') { el._sfWasDisabled = true; el.disabled = true; }
    } catch (e) {}
    try {
      if (typeof el.onclick === 'function') { el._sfOnclick = el.onclick; el.onclick = null; }
      if (el.getAttribute && el.removeAttribute) {
        const oc = el.getAttribute('onclick');
        if (oc) { el._sfOnclickAttr = oc; el.removeAttribute('onclick'); }
      }
    } catch (e) {}
    // ★ 2026-11-19 修复「仍要下载」死按钮：
    //   原实现把元素自带的 click 覆盖成 `return false` 的桩函数，且 restoreBlockedEntries()
    //   只还原 style/href/dataset、从不还原 click —— 于是「仍要下载」里的 target.click()
    //   调到的永远是那个桩，点了毫无反应（用户只能被迫去点「完全放行」）。
    //   现在保留原函数引用，并让它在「放行窗口 / 完全放行」内把调用交还回去。
    try {
      if (el.click && typeof el.click === 'function' && !el._sfClick) {
        const _wrapClick = el.click;
        el._sfClick = _wrapClick;
        el.click = function () {
          if (unblocked || isNextAllowed()) {
            try { return _wrapClick.call(this); } catch (e) { return false; }
          }
          return false;
        };
      }
    } catch (e) {}
    el.addEventListener('click', blockHandler, true);
    el.addEventListener('contextmenu', blockHandler, true);
    // 注意：不再设置 pointer-events:none。一旦置 none，点击会「穿透」到父节点（事件委托），
    // 父节点并非下载入口 → 全局守卫放行 → CDN 下载照常触发（即「变暗却仍可点击」的根因）。
    // 改为保留元素可点击，由 blockHandler（捕获阶段）与 globalClickGuard 拦截点击，
    // 视觉上仍用 opacity / grayscale 表达「已禁用」。
    el.style.opacity = '0.5';
    el.style.filter = 'grayscale(0.85)';
    if (el.tagName === 'A') {
      el.dataset.sfOriginalHref = el.getAttribute('href');
      el.removeAttribute('href');
    }
    blockedCount++;
  }

  // ★ 2026-11-19：把单个入口恢复到「被禁用之前」的触发能力。
  //   只被「仍要下载」和整体恢复（放行/判定被推翻）调用，不用于常规放行判断。
  //   注意顺序：href 先回来，再恢复 click / onclick，最后解除 disabled —— 少一步都点不动。
  function restoreEntryHandlers(el) {
    if (!el) return;
    try {
      if (el.dataset && el.dataset.sfOriginalHref) {
        try { el.setAttribute('href', el.dataset.sfOriginalHref); } catch (e) {}
      }
      if (el._sfWasDisabled) { try { el.disabled = false; } catch (e) {} }
      if (typeof el._sfOnclick === 'function' && !el.onclick) { try { el.onclick = el._sfOnclick; } catch (e) {} }
      if (el._sfOnclickAttr && el.getAttribute && !el.getAttribute('onclick')) {
        try { el.setAttribute('onclick', el._sfOnclickAttr); } catch (e) {}
      }
      // 还原原生 click（neutralize 期间被换成了「放行窗口内才转发」的包装）
      if (typeof el._sfClick === 'function') { try { el.click = el._sfClick; } catch (e) {} }
    } catch (e) {}
  }

  // 恢复所有被禁用的入口（放行 / 判定被推翻时调用）。
  // 逐元素 try/catch：单个元素恢复失败绝不影响其余元素。
  function restoreBlockedEntries() {
    for (let i = _blockedEls.length - 1; i >= 0; i--) {
      const el = _blockedEls[i];
      try {
        if (!el || !el.dataset) continue;
        el.style.pointerEvents = '';
        el.style.opacity = '';
        el.style.filter = '';
        // ★ 2026-11-19：连触发能力一起还回去（disabled / click / onclick / href）。
        //   旧实现只还原样式与 href，按钮仍是 disabled、click 仍是桩 —— 「完全放行」后
        //   程序化点击依旧点不动，用户只能刷新页面。
        restoreEntryHandlers(el);
        if (el.dataset.sfOriginalHref) {
          try { el.setAttribute('href', el.dataset.sfOriginalHref); } catch (e) {}
          delete el.dataset.sfOriginalHref;
        }
        delete el.dataset.sfBlocked;
      } catch (e) {
        // 极端情况：dataset 不可写 —— 至少把可点击性还回去
        try { el.style.pointerEvents = ''; el.style.opacity = ''; el.style.filter = ''; } catch (e2) {}
      }
    }
    _blockedEls.length = 0;
    blockedCount = 0;
  }

  // 点击被禁入口：弹大弹窗，由用户选择放行/保持拦截
  function blockHandler(e) {
    if (unblocked || !dangerActive || isNextAllowed()) return;
    const t = e.target;
    if (isSfUiElement(t)) return;
    const entry = (e.target && (isDownloadEntry(e.target) || findDownloadAncestor(e.target))) || e.target;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    showDownloadBlocked(location.hostname, {
      target: entry
    });
    return false;
  }

  function blockAllDownloadEntries() {
    if (unblocked) return;
    try {
      document.querySelectorAll('a[href]').forEach(neutralize);
      // 额外扫描常见下载入口标签
      document.querySelectorAll('button, div, span, img, section, article, li').forEach(neutralize);
    } catch (e) {}
    // 拦截 JS 弹窗下载
    try {
      const _open = window.open;
      window.open = function (url) {
        if (!dangerNavBlocked(url)) return _open.apply(window, arguments);
        return null;
      };
    } catch (e) {}
    // 拦截程序化 a.click（常见 fetch→blob→a.click 投递）
    try {
      const proto = window.HTMLAnchorElement && window.HTMLAnchorElement.prototype;
      if (proto && proto.click && !proto._sfClick) {
        const _click = proto.click;
        proto._sfClick = _click;
        proto.click = function () {
          const a = this;
          if (unblocked || isNextAllowed()) return _click.call(a);
          const href = a.getAttribute('href') || a.href || '';
          // 仅拦截真实导航（排除 javascript:/#/mailto:/tel:/about: 等非导航）
          const navHref = (href && !/^(javascript:|#|mailto:|tel:|about:)/i.test(href)) ? href : null;
          // 高置信信号(navBlock) 或 明确下载 URL 或 已被禁用(带 data-sf-blocked) 或 命中下载入口 → 拦截，
          // 堵死运行时中继取链 / 直接甩文件 / fetch→blob→a.click() 等手法
          if (navHref && (navBlock || isDownloadUrl(navHref) || (a.dataset && a.dataset.sfBlocked) || isDownloadEntry(a))) {
            if (dangerActive) {
              // 已判危：沿用原「下载已被拦截」大弹窗
              if (!NATIVE.byId('sf-overlay')) showDownloadBlocked(location.hostname, { url: navHref });
              return;
            }
            if (analyzing) {
              // 分析中：先拦下这次程序化下载，只给非阻塞提示
              showAnalyzingHint();
              return;
            }
            // ★ 2026-11-11 修复既有误报：原实现只按 URL 特征拦、不看判定结果，
            //   会把「已判安全页面」的 fetch→a.click() 下载也弹成「该站点被判定为高风险站点」。
            //   现在 safe/warn 且非 danger 时放行，交给浏览器与后台闸门正常处理。
          }
          return _click.call(a);
        };
      }
    } catch (e) {}
    // 拦截 location 跳转下载
    installLocationGuard();
    // 全局点击捕获：拦截非 a/button/div 卡片的点击
    document.addEventListener('click', globalClickGuard, true);
    // 早期拦截：IDM 等第三方下载器常在 mousedown 阶段就把链接 URL 抢走（早于 click），
    // 故在 mousedown / pointerdown 捕获阶段即拦截，阻断其接管下载。
    document.addEventListener('mousedown', globalClickGuard, true);
    document.addEventListener('pointerdown', globalClickGuard, true);
    // 拦截表单提交到外部下载
    document.addEventListener('submit', function (e) {
      if (unblocked || !dangerActive || isNextAllowed()) return;
      const f = e.target;
      const action = (f && f.getAttribute && f.getAttribute('action')) || '';
      if (isDownloadUrl(action)) {
        e.preventDefault();
        showDownloadBlocked(location.hostname, { url: action });
      }
    }, true);
    // 监视动态注入的任意元素
    if (!observer) {
      observer = new MutationObserver((muts) => {
        if (unblocked) return;
        let touched = false;
        muts.forEach((m) => m.addedNodes && m.addedNodes.forEach((n) => {
          if (n.nodeType === 1) {
            touched = true;
            neutralize(n);
            try { n.querySelectorAll && n.querySelectorAll('a[href],button,div,span,img,section,article,li').forEach(neutralize); } catch (e) {}
          }
        }));
        // ★ 2026-11-24：新节点里可能就藏着「下载」按钮（版本过低弹窗、懒加载卡片），
        //   去抖后重扫一次载荷地址；harvestPayloadTargets 自身有节流与「已放行则跳过」保护。
        if (touched) scheduleHarvestPayloads(500, false);   // 非强制：受 1.2s 节流保护，避免危险页狂扫
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    // ★ 2026-11-20：解析器跟随（方案 A）—— 危险页的下载入口若是「同源跳转端点」，
    //   真正载荷域藏在 302/Refresh 里，DOM 上看不到、hover 也看不到。这里交给后台用
    //   不可见标签页跑一次跳转链，命中后写入「自动学习的下载黑名单」。
    probeHiddenDownloadResolvers();
    // ★ 2026-11-24：静态嗅探「按钮背后的载荷地址」（跨域直链 / 分发页），见 harvestPayloadTargets 注释。
    //   首轮扫描放在这里；此时 DOM 常还没解析完（快速通道 8ms 就判危了），所以再补三次：
    //   DOMContentLoaded / load / 2.5s 定时 —— 覆盖「按钮和内联脚本later 才出现」的页面
    //   （本例的 .zip 直链在 body 里、弹窗地址常写在内联 <script> 里）。
    harvestPayloadTargets(true);
    try {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
          scheduleHarvestPayloads(200, true);
          probeHiddenDownloadResolvers();          // ★ v1.16.17：DOM 就绪后再试一次（首次可能 _blockedEls 还空）
        }, { once: true });
      }
      window.addEventListener('load', function () {
        scheduleHarvestPayloads(200, true);
        probeHiddenDownloadResolvers();            // ★ v1.16.17
      }, { once: true });
    } catch (e) {}
    // ★ 2026-11-29（v1.16.17）：懒加载按钮 / 延迟注入脚本的补扫——静态嗅探与探测器各再来一次。
    setTimeout(function () { harvestPayloadTargets(true); probeHiddenDownloadResolvers(); }, 2500);
    // 兜底：延迟注入的按钮 / 懒加载脚本（6s 后再强制扫一次）。
    // 这里用独立 setTimeout 而不是上面的共用定时器 —— 共用定时器会被后续的观察器回调顶掉，
    // 导致「必须补扫一次」的承诺落空（实测内联脚本里的地址就是这样漏掉的）。
    setTimeout(function () { harvestPayloadTargets(true); }, 6000);
  }

  // ===== 跳转端点探测（方案 A 的前端入口，2026-11-20）=====
  // 只在「已判危 + 下载入口被禁用」之后触发，每页一次、最多两个目标，避免打扰与放大请求。
  // 判定条件很保守：同注册域、不是文件直链、路径/参数里带跳转特征词。
  let _resolverProbedOnce = false;
  // ★ 2026-11-23：用户可关（设置 → 拦截行为 → 运行时取链探测，默认开）。
  //   这是唯一一处「扩展主动打开一个后台标签页」的行为，虽然只访问该页自己的地址、
  //   不新增第三方、不阻断不改写，仍应给用户一个明确的关闭开关（商店审核与隐私政策都以此为准）。
  let resolverFollowOn = true;
  try {
    chrome.storage.sync.get({ resolverFollow: true }, function (s) {
      if (s && s.resolverFollow === false) resolverFollowOn = false;
    });
  } catch (e) {}
  function probeHiddenDownloadResolvers() {
    if (!resolverFollowOn) return;
    if (_resolverProbedOnce) return;
    // 旧（一进来就置位，哪怕一个候选都没有，导致整页永久失去探测机会；保留备查）：
    // _resolverProbedOnce = true;
    try {
      if (!chrome.runtime || !chrome.runtime.sendMessage) return;
      const pageReg = regDomainOf(location.hostname);
      const seen = {};
      let sent = 0;
      const list = _blockedEls.slice();
      for (let i = 0; i < list.length && sent < 2; i++) {
        const el = list[i];
        if (!el) continue;
        const raw = (el.dataset && el.dataset.sfOriginalHref) ||
                    (el.getAttribute && (el.getAttribute('href') || el.getAttribute('data-url') ||
                     el.getAttribute('data-href') || el.getAttribute('data-download'))) || '';
        const abs = absolutizeUrl(raw);
        if (!abs || !/^https?:/i.test(abs)) continue;
        let host = '';
        try { host = new URL(abs).hostname.toLowerCase(); } catch (e) { continue; }
        // 只跟同注册域的端点：跨域直链本来就能看见，无需探测
        if (regDomainOf(host) !== pageReg) continue;
        // 以文件扩展名结尾的就是直链，不需要跟随
        const noQuery = abs.split('?')[0].split('#')[0];
        if (/\.[a-z0-9]{2,8}$/i.test(noQuery)) continue;
        // 端点特征词：go/event、download、dl、redirect、jump、open、type=/url=/target=
        if (!/(\/go\/|\/event|download|\/dl\/|redirect|jump|open|type=|url=|target=)/i.test(abs)) continue;
        if (seen[abs]) continue;
        seen[abs] = 1;
        sent++;
        try {
          chrome.runtime.sendMessage({ type: 'sf-probe-resolver', url: abs }, function () {
            try { void chrome.runtime.lastError; } catch (e) {}
          });
        } catch (e) {}
      }
      // ★ 2026-11-29（v1.16.17）：只有真的发出去了，才算「这页的机会用掉了」。
      //   否则（_blockedEls 还空着 / 按钮是 <button> 没有 href）保留 false，
      //   交给 DOMContentLoaded、load、2.5s 补扫再试 —— 这是「打开页面学不到、非要点一下」的主因之一。
      if (sent > 0) _resolverProbedOnce = true;
      else { try { console.log('[resolver] 无可用探测目标（blockedEls=' + list.length + '）'); } catch (e) {} }
    } catch (e) {}
  }

  // ===== 载荷链接静态嗅探（2026-11-24）=====
  // 盲区：危险页把「开始对话 / 电脑版下载」两个按钮**直接**指向第三方对象存储上的安装包，例如
  //   https://382web.cdns-deepseek.com/  →  https://qqqqwwee8899.tos-cn-beijing.volces.com/124322281030_setup.zip
  // 地址就写死在 <a href> 里（hover 就能看到），但因为**没人点**，chrome.downloads.onCreated 从不触发，
  // 而「自动学习的下载黑名单」只记「真被拦下的下载」→ 这个载荷域永远学不到；2026-11-20 的解析器跟随
  // 只跟**同源**跳转端点，跨域直链会被它跳过。于是这类「看得见、但没点过」的载荷域成了盲区。
  //
  // 做法：页面判危后，把「本来能下载到的地址」静态扫一遍（只读 DOM，不发任何请求、不改 DOM）：
  //   ① 被 neutralize() 处理过的入口 —— 原地址已挪到 data-sf-original-href；
  //   ② 页面上所有 a[href] 与常见 data-* 属性；
  //   ③ 内联 <script> 文本里的绝对 URL（版本过低弹窗、延迟注入常把地址写在 JS 字面量里）；
  //   ④ <meta http-equiv="refresh"> 的目标。
  // 只保留「可疑载荷」：高危扩展名（exe/msi/zip/rar/7z/dmg/apk/scr/bat/cmd/ps1/iso…），或路径/参数里
  // 带下载语义词（/download、/dsluc、/dsnw、download.php、type=download 等）。**不含 .js/.css**——否则
  // 每个站点都会把 CDN 域名学进黑名单。
  // 命中后交给后台再校验（可信源/官方/白名单/同站一律剔除），并按「桶级」记账后写入下载黑名单。
  const PAYLOAD_EXT_RE = /\.(exe|msi|msix|zip|rar|7z|tar|gz|tgz|dmg|pkg|apk|scr|bat|cmd|ps1|vbs|jar|iso|img|bin)(?:[?#]|$)/i;
  const DL_PATH_RE = /(\/download|\/downloads|\/dl\/|\/go\/|\/dsluc|\/dsnw|download\.php|\/setup|installer|\/get\/?$|type=download|action=download)/i;
  let _payloadHarvestAt = 0;
  let _payloadHarvestTimer = null;
  function scheduleHarvestPayloads(delay, force) {
    if (_payloadHarvestTimer) clearTimeout(_payloadHarvestTimer);
    _payloadHarvestTimer = setTimeout(function () {
      _payloadHarvestTimer = null;
      harvestPayloadTargets(force !== false);
    }, delay || 500);
  }
  // force=true 时忽略节流（用于 DOMContentLoaded / load / 定时补扫这几个「必须扫一次」的时机）
  function harvestPayloadTargets(force) {
    if (unblocked || !dangerActive) return;
    const now = Date.now();
    // 节流：危险页 DOM 会持续变动（弹窗、懒加载），1.2s 内只扫一次
    if (!force && now - _payloadHarvestAt < 1200) return;
    _payloadHarvestAt = now;
    try {
      if (!chrome.runtime || !chrome.runtime.sendMessage) return;
      const pageReg = regDomainOf(location.hostname);
      const out = [];
      const seen = {};
      const push = function (raw) {
        if (out.length >= 16) return;
        const abs = absolutizeUrl(raw);
        if (!abs || !/^https?:/i.test(abs)) return;
        let host = '';
        try { host = new URL(abs).hostname.toLowerCase(); } catch (e) { return; }
        if (!host) return;
        const reg = regDomainOf(host);
        if (!reg) return;
        // ★ 2026-11-29（v1.16.17）：同注册域不再一律丢弃。
        //   银狐的「立即下载」多指向同源跳转端点 /go/event?type=download&t=<token>，
        //   真实分发域写在 token 里（本例解出 www.nb1d5v.com）。旧写法在这里就 return，
        //   后台 learnPayloadHosts 的解码逻辑（v1.16.13 加的）根本没机会执行 ——
        //   这是「打开页面学不到、点一下才学到」最直接的原因。
        //   纯同域直链仍然跳过；后台还会再判一次同注册域，不会把页面自己学成载荷。
        if (reg === pageReg && !/(\/go\/|\/event|\/goto|redirect|jump|type=|url=|target=)/i.test(abs)) return;
        const isPayload = PAYLOAD_EXT_RE.test(abs);
        if (!isPayload && !DL_PATH_RE.test(abs)) return;
        if (seen[abs]) return;
        seen[abs] = 1;
        out.push({ url: abs.slice(0, 512), host: host, payload: isPayload });
      };
      // ① 被禁用的入口（href 已摘走，原值在 dataset 里）
      try {
        _blockedEls.forEach(function (el) {
          if (!el || !el.getAttribute) return;
          push((el.dataset && el.dataset.sfOriginalHref) ||
               el.getAttribute('data-sf-original-href') ||
               el.getAttribute('href') || el.getAttribute('data-href') ||
               el.getAttribute('data-url') || el.getAttribute('data-download') || '');
        });
      } catch (e) {}
      // ② 全量属性扫描（已被禁用的元素也在内，取原始地址）
      try {
        const list = document.querySelectorAll('a[href],[data-href],[data-url],[data-download],[data-link],[data-src],[data-sf-original-href]');
        for (let i = 0; i < list.length && i < 400 && out.length < 16; i++) {
          const el = list[i];
          push(el.getAttribute('href') || el.getAttribute('data-sf-original-href') ||
               (el.dataset && el.dataset.sfOriginalHref) || el.getAttribute('data-href') ||
               el.getAttribute('data-url') || el.getAttribute('data-download') ||
               el.getAttribute('data-link') || el.getAttribute('data-src') || '');
        }
      } catch (e) {}
      // ③ meta refresh 目标
      try {
        document.querySelectorAll('meta[http-equiv]').forEach(function (m) {
          if (!/refresh/i.test(m.getAttribute('http-equiv') || '')) return;
          const c = m.getAttribute('content') || '';
          const mm = /url\s*=\s*['"]?([^'"\s]+)/i.exec(c);
          if (mm) push(mm[1]);
        });
      } catch (e) {}
      // ④ 内联脚本里的绝对 URL（只看前 30 个脚本、每个前 20KB，避免大页面卡顿）
      try {
        const scripts = document.querySelectorAll('script:not([src])');
        for (let i = 0; i < scripts.length && i < 30 && out.length < 16; i++) {
          const txt = (scripts[i].textContent || '').slice(0, 20000);
          if (txt.indexOf('http') < 0) continue;
          const re = /https?:\/\/[^\s"'<>\\`]+/g;
          let m;
          let guard = 0;
          while ((m = re.exec(txt)) && guard++ < 200) push(m[0]);
          // ★ 2026-11-29（v1.16.17）：内联脚本里的**相对**跳转端点也要抠。
          //   站点常把下载入口写成 fetch("/go/event?type=download&t=…") 或 a.href='/go/event?…'，
          //   相对路径不会被上面的 https?:// 正则捞到，按钮又是 <button> 时 DOM 里也没有 href，
          //   于是只剩「点击」一条路。这里补上字面量相对端点。
          const reRel = /['"](\/(?:go|goto|jump|redirect|redir|out|link|click|event|transfer)\/[^'"\s<>]{0,300})['"]/g;
          let m2;
          let guard2 = 0;
          while ((m2 = reRel.exec(txt)) && guard2++ < 100) push(m2[1]);
        }
      } catch (e) {}
      if (!out.length) return;
      chrome.runtime.sendMessage(
        { type: 'sf-learn-payload', pageHost: location.hostname, items: out },
        function () { try { void chrome.runtime.lastError; } catch (e) {} }
      );
    } catch (e) {}
  }

  // 高置信木马信号判危页拦截「任何程序化导航」（location 跳转 / 锚点 .click / window.open），
  // 不再只认「下载 URL」特征——攻击者常用同源带参跳转、或运行时从 relay 拉来的中转 URL
  // 触发二进制下载，这些 URL 不匹配下载特征却照样把访客甩去下载页（即「跳转没被去掉」）。
  // 拦截条件（任一即拦）：
  //   ① 本页命中 NAV_BLOCK_FEATURES 高置信信号（navBlock=true）→ 拦一切程序化导航；
  //   ② 任意 danger 页若出现「明确下载 URL」导航（如 ?la_download=1 / .exe / 网盘直链）→ 拦。
  // 普通页面跳转（/dashboard 等）不含下载特征 → 不误伤良性页；
  // 用户主动点「完全放行」(unblocked) 或短时窗口(isNextAllowed) 时放行。
  function dangerNavBlocked(url) {
    if (unblocked || isNextAllowed()) return false;
    // 高置信木马信号(navBlock)命中 → 拦截本页一切程序化导航；
    // 任意 danger 页若出现「明确下载 URL」的导航（如 ?la_download=1 / .exe / 网盘直链）也拦截，
    // 堵死直接甩二进制附件的手法；普通页面跳转（/dashboard 等）不含下载特征 → 不误伤。
    if (!navBlock && !(url && isDownloadUrl(url))) return false;
    // 主警告浮层已显示时不再叠加「下载被拦截」浮层，仅静默阻断导航
    if (!NATIVE.byId('sf-overlay')) showDownloadBlocked(location.hostname, { url: url || '' });
    return true;
  }

  function installLocationGuard() {
    if (window.location && window.location._sfGuarded) return;
    window.location._sfGuarded = true;
    try {
      const hrefDesc = Object.getOwnPropertyDescriptor(window.location, 'href');
      if (hrefDesc && hrefDesc.set) {
        const origSet = hrefDesc.set;
        Object.defineProperty(window.location, 'href', {
          configurable: true,
          get: function () { return hrefDesc.get.call(window.location); },
          set: function (url) {
            if (!dangerNavBlocked(url)) return origSet.call(window.location, url);
          }
        });
      }
    } catch (e) {}
    try {
      const origReplace = window.location.replace;
      window.location.replace = function (url) {
        if (!dangerNavBlocked(url)) return origReplace.apply(window.location, arguments);
      };
    } catch (e) {}
    try {
      const origAssign = window.location.assign;
      window.location.assign = function (url) {
        if (!dangerNavBlocked(url)) return origAssign.apply(window.location, arguments);
      };
    } catch (e) {}
  }

  function globalClickGuard(e) {
    if (unblocked || isNextAllowed()) return;
    // 已判 safe/warn（非 danger）且分析已结束 → 完全不干预，正常下载
    if (!dangerActive && !analyzing) return;
    const target = e.target;
    if (!target || target.nodeType !== 1) return;
    // 扩展自身 UI 点击放行（双保险，避免误吞弹窗按钮）
    if (isSfUiElement(target)) return;
    const entry = isDownloadEntry(target) ? target : findDownloadAncestor(target);
    if (!entry) {
      // 兜底：点击落点或其祖先若曾被 neutralize（带 data-sf-blocked），同样视为下载入口拦截。
      // 即便某些元素仍带 pointer-events:none 导致点击穿透到父节点，也能在此兜住。
      let p = target;
      while (p && p !== document.documentElement) {
        if (p.dataset && p.dataset.sfBlocked) { entry = p; break; }
        p = p.parentElement;
      }
    }
    if (!entry) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    if (dangerActive) {
      // 已判危：沿用原「下载已被拦截」大弹窗（含「仍要下载」出口）
      showDownloadBlocked(location.hostname, { target: entry, url: getEntryDownloadUrl(entry) });
    } else {
      // 分析中：尚无结论，不能断言站点有风险 —— 只做非阻塞提示，不弹「已被拦截」
      showAnalyzingHint();
    }
    return false;
  }

  // ===== 警告浮层 =====
  const SHIELD_SVG = '<svg class="sf-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z" fill="rgba(255,90,90,.16)" stroke="#ff7a7a" stroke-width="1.4"/>' +
    '<path d="M12 8v5" stroke="#ffd36e" stroke-width="1.8" stroke-linecap="round"/>' +
    '<circle cx="12" cy="16.4" r="1.25" fill="#ffd36e"/></svg>';

  // 主拦截浮层当前所在的根节点（供二次确认等子视图更新动作表）
  let warningOverlay = null;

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
        : function (cb) { chrome.storage.sync.get({ customBadDomains: [] }, cb); };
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

  // ===== 黑名单写入（2026-11-19：支持一次写入多条） =====
  // 背景：银狐是「落地页 + 复用载荷域名」两段式，只拉黑落地页对下一次投递几乎无用；
  //   所以「添加到自定义恶意域名黑名单」现在可以连同本页指向的第三方下载域名一起写入。
  //   写入仍走 SFListStore（storage.local，sync 镜像），与设置页那个文本框同一份数据。
  const _REG_SUFFIX2 = ['com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'co.uk', 'com.au', 'com.tw', 'co.jp'];
  function regDomainOf(host) {
    host = String(host || '').toLowerCase().replace(/^www\./, '');
    const parts = host.split('.');
    if (parts.length <= 2) return host;
    if (parts.length >= 3 && _REG_SUFFIX2.indexOf(parts.slice(-2).join('.')) !== -1) return parts.slice(-3).join('.');
    return parts.slice(-2).join('.');
  }

  // 收集「本页指向的第三方下载域名」：只收像下载物的链接（扩展名直链 / analyzer 判为
  //   exec·archive·cloud / 链接文本含下载词），且必须是另一个注册域；上限 8 条。
  //   宁可少收也不乱收 —— 每一条都会由用户在确认页里再勾一次。
  function collectThirdPartyDownloadHosts() {
    const pageReg = regDomainOf(location.hostname);
    const found = new Map();  // 注册域 -> 示例 URL
    const RX_FILE = /\.(exe|msi|zip|rar|7z|iso|img|apk|bat|cmd|scr|vbs|jar|dmg|pkg|tar|gz)(\?|#|$)/i;
    const add = function (raw, el) {
      if (!raw) return;
      let abs = '';
      try { abs = new URL(String(raw).trim(), location.href).href; } catch (e) { return; }
      if (!/^https?:/i.test(abs)) return;
      let host = '';
      try { host = new URL(abs).hostname.toLowerCase(); } catch (e) { return; }
      const reg = regDomainOf(host);
      if (!reg || reg === pageReg) return;
      if (found.size >= 8 || found.has(reg)) return;
      let kind = '';
      try { kind = (SF && SF.classifyLink) ? SF.classifyLink(abs) : ''; } catch (e) {}
      const byName = RX_FILE.test(abs);
      const byKind = (kind === 'exec' || kind === 'archive' || kind === 'cloud');
      let byText = false;
      try {
        const txt = elementText(el || {});
        byText = !!(txt && DOWNLOAD_TEXT.some((k) => txt.indexOf(k) !== -1));
      } catch (e) {}
      if (!byName && !byKind && !byText) return;
      found.set(reg, abs);
    };
    try {
      const els = NATIVE.qsAll(document, 'a[href],a[data-sf-original-href],[data-url],[data-href],[data-download]');
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (!el || !el.getAttribute) continue;
        add(el.getAttribute('data-sf-original-href'), el);
        add(el.getAttribute('href'), el);
        add(el.getAttribute('data-url'), el);
        add(el.getAttribute('data-href'), el);
        add(el.getAttribute('data-download'), el);
      }
    } catch (e) {}
    return Array.from(found.keys());
  }

  // 写名单：hosts 一次写入，已存在的跳过。onDone(ok, addedList)
  function addHostsToGlobalBlacklist(hosts, onDone) {
    const list = (Array.isArray(hosts) ? hosts : [hosts])
      .map(function (h) { return String(h || '').toLowerCase().replace(/^www\./, '').trim(); })
      .filter(Boolean);
    if (!list.length) { if (onDone) onDone(false, []); return; }
    try {
      const store = (typeof SFListStore !== 'undefined') ? SFListStore : null;
      const readList = store ? store.read : function (cb) { chrome.storage.sync.get({ customBadDomains: [] }, cb); };
      const writeList = store ? store.write : function (o, cb) { chrome.storage.sync.set(o, cb); };
      readList(function (s) {
        try {
          const arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
          const added = [];
          list.forEach(function (h) {
            if (!isHostBlacklisted(h, arr)) { arr.push(h); added.push(h); }
          });
          if (!added.length) { if (onDone) onDone(true, []); return; }
          writeList({ customBadDomains: arr }, function (err) {
            if (onDone) onDone(!err, err ? [] : added);
          });
        } catch (e) { if (onDone) onDone(false, []); }
      });
    } catch (e) { if (onDone) onDone(false, []); }
  }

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
    const root = warningOverlay || card;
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
  function addHostToGlobalBlacklist(btn) {
    const host = String(location.hostname || '').toLowerCase().replace(/^www\./, '');
    if (!host) return;
    const markDone = function (ok, msg) {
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
    };
    try {
      // 旧：chrome.storage.sync.get({ customBadDomains: [] }, function (s) { … sync.set … });
      // ★ 2026-11-12：改走 SFListStore —— 名单以 storage.local 为准（sync 单键 8KB ≈ 550 条会静默失败），
      //   store 内部负责「local 缺失时先从 sync 迁移」。旧代码保留在下方注释里备查。
      const store = (typeof SFListStore !== 'undefined') ? SFListStore : null;
      const readList = store ? store.read : function (cb) { chrome.storage.sync.get({ customBadDomains: [] }, cb); };
      const writeList = store ? store.write : function (o, cb) { chrome.storage.sync.set(o, cb); };
      readList(function (s) {
        try {
          let arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
          if (!isHostBlacklisted(host, arr)) arr.push(host);
          writeList({ customBadDomains: arr }, function (err) {
            if (err) { markDone(false, SFBI('加入自定义恶意域名黑名单失败：', 'Failed to add to the custom malicious-domain blocklist: ') + (err.message || err)); return; }
            markDone(true, '已加入自定义恶意域名黑名单：' + host);
          });
        } catch (e) { markDone(false, SFBI('加入自定义恶意域名黑名单失败', 'Failed to add to the custom malicious-domain blocklist')); }
      });
    } catch (e) { markDone(false, SFBI('加入自定义恶意域名黑名单失败', 'Failed to add to the custom malicious-domain blocklist')); }
    /*
    try {
      chrome.storage.sync.get({ customBadDomains: [] }, function (s) {
        try {
          let arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
          if (!isHostBlacklisted(host, arr)) arr.push(host);
          chrome.storage.sync.set({ customBadDomains: arr }, function () {
            const err = chrome.runtime && chrome.runtime.lastError;
            if (err) { markDone(false, SFBI('加入自定义恶意域名黑名单失败：', 'Failed to add to the custom malicious-domain blocklist: ') + err.message); return; }
            markDone(true, '已加入自定义恶意域名黑名单：' + host);
          });
        } catch (e) { markDone(false, SFBI('加入自定义恶意域名黑名单失败', 'Failed to add to the custom malicious-domain blocklist')); }
      });
    } catch (e) { markDone(false, SFBI('加入自定义恶意域名黑名单失败', 'Failed to add to the custom malicious-domain blocklist')); }
    */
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
    try { target = chrome.runtime.getURL('ui/no-correct-site.html'); } catch (e) { target = ''; }
    if (!target) { try { showToast('暂时无法打开说明页，请稍后重试'); } catch (e) {} return; }
    target += '?host=' + encodeURIComponent(host || '');

    const fallbackOpen = function () {
      try { window.open(target, '_blank', 'noopener,noreferrer'); } catch (e) {}
    };
    try {
      chrome.runtime.sendMessage({ type: 'SF_OPEN_TAB', url: target, active: true }, function (res) {
        // 后台不可用 / 未响应 → 用页面自己的 window.open 兜底（可能被页面策略拦，但聊胜于无）
        if (chrome.runtime.lastError || !res || !res.ok) fallbackOpen();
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
      try { target = chrome.runtime.getURL('ui/no-correct-site.html'); } catch (e) { target = ''; }
      if (!target) { try { showToast('暂时无法打开说明页，请稍后重试'); } catch (e) {} return; }
      target += '?host=' + encodeURIComponent(host || '');
    }

    const fallbackOpen = function () {
      try { window.open(target, '_blank', 'noopener,noreferrer'); } catch (e) {}
    };
    try {
      chrome.runtime.sendMessage({ type: 'SF_OPEN_TAB', url: target, active: true }, function (res) {
        // 后台不可用 / 未响应 → 用页面自己的 window.open 兜底（可能被页面策略拦，但聊胜于无）
        if (chrome.runtime.lastError || !res || !res.ok) fallbackOpen();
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
  function sfMainActions(card, result) {
    return {
      leave: function () { leaveSite(); },
      continue: function () { try { showContinueConfirm(card, result); } catch (e) {} },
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
  }

  // 重绘主卡 + 重新上色 + 重新绑定主卡动作表（返回主卡、原地刷新分数都走这里）
  function sfRenderMainCard(root, card, result) {
    renderWarning(card, result);
    try { forceWhiteText(card, true); } catch (e) {}
    if (root) sfBindUiActions(root, sfMainActions(card, result));
  }

  function showWarning(result) {
    // 用户已确认「仍然继续」→ 本页不再重复弹 danger 浮层（下载拦截仍生效）。
    if (dangerAcknowledged) return;
    // ★ 2026-11-04 修复「浮层评分与下拉菜单不一致」：
    //   原实现只要浮层已存在就 return（防重复弹窗），于是异步补强/SPA 重判产生的新分数
    //   从不回写到卡片 —— 卡片冻结在首次渲染的分数，而 lastResult 已被更新，下拉菜单读到新值。
    //   现改为「原地重绘」：复用同一浮层，仅重写卡片内容（不重播动画、不新增节点），
    //   并避开「二次确认」视图（那里没有 #sf-blocklist，用户正在做选择，不能被抢画）。
    const _existing = NATIVE.byId('sf-overlay');
    if (_existing) {
      try {
        const _card = _existing.querySelector('.sf-card');
        if (_card && _card.querySelector('#sf-blocklist')) {
          // 顺手重绑主卡动作表：万一此前停在别的视图上，这里保证按钮表与视图一致
          sfRenderMainCard(_existing, _card, result);
        }
      } catch (e) {}
      return;
    }
    let card = null;
    try {
      card = NATIVE.mk('div');
      if (!card) throw new Error('createElement failed');
      card.className = 'sf-card';
    } catch (e) {
      try { showToast('⚠️ SilverFoxBlocker：检测到高风险站点（弹窗渲染异常，请离开该网站）'); } catch (e2) {}
      return;
    }
    const mounted = sfMountOverlay({
      id: 'sf-overlay',
      className: 'sf-overlay' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : ''),
      html: '',
      fallbackLabel: '离开此网站',
      actions: sfMainActions(card, result),
      onFail: function () {
        try { showToast('⚠️ 拦截弹窗异常，已自动移除遮罩，请离开该网站'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return;
    const overlay = mounted.overlay;
    warningOverlay = overlay;
    // 内容渲染放进 mount 之后的独立步骤：失败时保底条仍在，屏幕上永远有可点的出口
    try {
      NATIVE.put(overlay, card);
      renderWarning(card, result);
      forceWhiteText(card, true);
      sfFinishOverlay(mounted.fb);
    } catch (e) {
      try { sfRevealFallback(mounted.fb); } catch (e2) {}
      try { showToast('⚠️ 拦截弹窗渲染异常，已切换为简易提示，请离开该网站'); } catch (e2) {}
    }
  }

  function renderWarning(card, result) {
    // ⚠️ reasons 未必是数组（异常判定路径），必须兜底，否则 map 直接抛错 → 整屏只剩遮罩
    const reasons = Array.isArray(result && result.reasons) ? result.reasons : [];
    const reasonsHtml = reasons.map((r) =>
      '<li><span class="sf-dot"></span><span><b>' + escapeHtml(r && r.label) + '</b><br>' + escapeHtml((r && r.detail) || '') + '</span></li>'
    ).join('');

    const subText =
      '当前站点 <b>' + escapeHtml(location.hostname) + '</b> 命中 ' + reasons.length +
      ' 项风险特征（风险分 ' + (result.score || 0) + ' / 阈值 ' + (result.threshold || 0) + '）。<br>为了保障您的安全，已自动禁用本页所有下载入口。';

    card.innerHTML =
      SHIELD_SVG +
      '<h2 class="sf-title">检测到高风险站点</h2>' +
      '<p class="sf-sub">' + subText + '</p>' +
      '<ul class="sf-reasons">' + reasonsHtml + '</ul>' +
      '<div class="sf-actions sf-actions-stack">' +
      '<button class="sf-btn sf-btn-blocklist" id="sf-blocklist" data-sf-act="add-blacklist" type="button">添加到自定义恶意域名黑名单</button>' +
      '</div>' +
      '<div class="sf-actions">' +
      // ★ 动作改用 data-sf-act 标识，由 window 捕获阶段的事件委托统一分发
      //   （不再逐个 querySelector('#id').addEventListener —— 那正是黑屏死按钮的根源）
      '<button class="sf-btn sf-btn-leave" id="sf-leave" data-sf-act="leave" type="button">离开此网站</button>' +
      // ★ 2026-11-12：文案改成两行——第一行单独标「（不推荐）」，第二行才是动作本身。
      //   用 <br> 而不是让它自然折行：卡片宽度随视口变化，自然折行可能把「不推荐」和
      //   「继续」挤在同一行，首行的「不推荐」提示就失效了。样式侧配了 white-space:normal。
      '<button class="sf-btn sf-btn-continue" id="sf-continue" data-sf-act="continue" type="button">（不推荐）<br>继续访问，仍拦截下载</button>' +
      '</div>' +
      // ★ 2026-11-12：第三个出口——「访问正确的页面」。尺寸与「添加到自定义恶意域名黑名单」一致（独占一行）。
      //   为什么放在主按钮下方而不是并排：它是「修正入口」而不是「对本页做决定」，与离开/继续不是同级选择；
      //   并排会让三按钮挤成一行，在 460px 卡片里字会被压到换行。
      '<div class="sf-actions sf-actions-correct">' +
      '<button class="sf-btn sf-btn-correct" id="sf-correct-site" data-sf-act="open-correct" type="button">访问正确的页面</button>' +
      '</div>' +
      '<p class="sf-foot">银狐木马及流氓软件常通过仿冒官网分发加载器，请勿轻易放行下载。<br>若已安装 IDM、迅雷等第三方下载器，请临时关闭其对浏览器下载功能的接管，以免其绕过扩展拦截，直接抓取链接并开始下载。</p>';

    // 若该域名已在自定义恶意域名黑名单中，按钮直接显示「✓ 已在自定义恶意域名黑名单」并禁用
    syncBlacklistButton(card);
  }


  // 二次确认：用户点击「继续访问」后，再次确认是否进入被判定为银狐木马的风险站点
  function showContinueConfirm(card, result) {
    card.innerHTML =
      SHIELD_SVG +
      '<h2 class="sf-title">二次确认</h2>' +
      // ★ 2026-11-30（无头审计）：原来靠逐节点替换，英文句尾会变成「visit host ?」（中文的空格＋全角问号）。
      //   整段按语言生成，标点与语序都由英文侧决定。
      '<p class="sf-sub">' + SFBI(
        '你确定要访问 <b>' + escapeHtml(location.hostname) + '</b> 吗？<br>该站点已被判定为高风险站点。关闭警告后我们仍会拦截下载，但页面本身可能包含钓鱼表单或恶意脚本。',
        'Are you sure you want to visit <b>' + escapeHtml(location.hostname) + '</b>?<br>This site is rated high-risk. Downloads stay blocked after you close this warning, but the page itself may contain phishing forms or malicious scripts.'
      ) + '</p>' +
      '<div class="sf-actions">' +
      '<button class="sf-btn sf-btn-leave" id="sf-cc-back" data-sf-act="cc-back" type="button">返回</button>' +
      '<button class="sf-btn sf-btn-continue" id="sf-cc-go" data-sf-act="cc-go" type="button">仍然继续</button>' +
      '</div>' +
      '<p class="sf-foot">强烈建议点击「离开此网站」返回安全页面。如确需访问，请务必不要在此页面输入任何账号密码或下载文件。</p>';

    // 切换视图时更新浮层根节点上的动作表（事件委托在根上，重绘后依然有效）。
    // ★ 2026-11-12：以主卡动作表为**基底**再叠加 cc-back / cc-go —— 主卡上的 leave / continue /
    //   add-blacklist / open-correct 全部保留。早先这里是一张独立的小表，漏了 continue，
    //   导致「返回」之后主卡的「继续访问」变成死按钮（第二次点无响应）。
    const root = warningOverlay || card;
    const ccActions = sfMainActions(card, result);
    ccActions['cc-back'] = function () {
      // 返回主卡：重绘内容 **并且** 把动作表还原成主卡那一份
      try { sfRenderMainCard(root, card, result); } catch (e) {}
    };
    ccActions['cc-go'] = function () {
      dangerAcknowledged = true; // 标记本页已确认继续，不再重复弹报毒浮层
      closeEl(root);
      showBanner(result);
    };
    sfBindUiActions(root, ccActions);
  }

  function showBanner(result) {
    if (NATIVE.byId('sf-banner')) return;
    let banner = null;
    try {
      banner = NATIVE.mk('div');
      if (!banner) return;
      banner.id = 'sf-banner';
      banner.className = 'sf-banner' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : '');
      sfBindUiActions(banner, {
        release: function () { requestRelease(); },
        bclose: function () { closeEl(banner); },
        'release-confirm': function () { doRelease(); },
        'release-cancel': function () { try { renderBanner(banner, lastResult); } catch (e) {} }
      });
      NATIVE.put(document.body || document.documentElement, banner);
      renderBanner(banner, result);
    } catch (e) {
      try { if (banner) NATIVE.rm(banner); } catch (e2) {}
    }
  }

  function renderBanner(banner, result) {
    banner.innerHTML =
      '<div class="sf-btext">🛡 SilverFoxBlocker：已禁用本页 <b id="sf-bcount">' + blockedCount + '</b> 个下载/跳转入口</div>' +
      '<div class="sf-bbtns">' +
      '<button id="sf-release" data-sf-act="release" type="button">我已知晓风险，完全放行</button>' +
      '<button id="sf-bclose" data-sf-act="bclose" type="button">✕</button>' +
      '</div>';
      forceWhiteText(banner, false);
      try { if (window.__sfLocalize) window.__sfLocalize(banner, true); } catch (e) {}
  }

  function updateBannerCount() {
    const b = NATIVE.byId('sf-bcount');
    if (b) b.textContent = blockedCount;
  }

  function requestRelease() {
    const banner = NATIVE.byId('sf-banner');
    if (!banner) return;
    banner.innerHTML =
      '<div class="sf-btext">⚠️ 确认完全放行？放行后本页所有下载入口将不再受 SilverFoxBlocker 保护。</div>' +
      '<div class="sf-bbtns sf-confirm-row">' +
      '<button id="sf-release-confirm" data-sf-act="release-confirm" class="sf-btn-danger" type="button">确认放行</button>' +
      '<button id="sf-release-cancel" data-sf-act="release-cancel" type="button">再想想</button>' +
      '</div>';
    try { if (window.__sfLocalize) window.__sfLocalize(banner, true); } catch (e) {}
  }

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
      if (chrome.runtime && chrome.runtime.sendMessage)
        chrome.runtime.sendMessage({ type: 'sf-release', hostname: location.hostname });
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
      if (chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'sf-leave' });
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
      hint.innerHTML =
        '🛡 SilverFoxBlocker 提示：当前站点 <b>' + escapeHtml(location.hostname) + '</b> 存在可疑特征（风险分 ' + (result && result.score || 0) + '），请谨慎点击任何下载链接。' +
        '<button id="sf-hclose" data-sf-act="hclose" type="button">知道了</button>';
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
      if (chrome.runtime && chrome.runtime.sendMessage)
        chrome.runtime.sendMessage({ type: 'sf-record-blocked-download', host: host, url: url || '' });
    } catch (e) {}
  }

  // ===== 被拦下载的大弹窗（两个选项） =====
  function showDownloadBlocked(host, opts) {
    opts = opts || {};
    if (NATIVE.byId('sf-dl-blocked')) return;
    const html =
      '<div class="sf-card">' + SHIELD_SVG +
      '<h2 class="sf-title">下载已被拦截</h2>' +
      // ★ 2026-11-30（无头审计）：逐节点替换时，`<b>host</b>` 后面的「的可疑下载文件。」被译成
      //   「 suspicious download.」，整句读成「blocked a download from X suspicious download.」。
      //   改为按语言整段生成。
      '<p class="sf-sub">' + SFBI(
        'SilverFoxBlocker 已阻止来自 <b>' + escapeHtml(host) + '</b> 的可疑下载文件。该站点被判定为高风险站点，下载此文件可能使您的设备暴露在风险中。',
        'SilverFoxBlocker blocked a suspicious download from <b>' + escapeHtml(host) + '</b>. This site is rated high-risk; downloading this file may expose your device to risk.'
      ) + '</p>' +
      '<div class="sf-actions">' +
      '<button class="sf-btn sf-btn-leave" id="sf-dl-keep" data-sf-act="dl-keep" type="button">保持拦截</button>' +
      '<button class="sf-btn sf-btn-continue" id="sf-dl-allow" data-sf-act="dl-allow" type="button">仍要下载</button>' +
      '</div>' +
      '<p class="sf-foot">仅当您明确信任该文件来源时才选择「仍要下载」。</p>' +
      // ★★ 2026-11-27（一·B）：这条**始终显示**，不受「下载器接管提示」开关控制。
      //   它描述的是点按钮的后果（浏览器会再下一份），属于操作告知，不是「检测到下载器」的情报。
      //   旧实现（仅开关打开时显示一句「可能已接管」，且不提双份）保留在下面：
      // (dlMgrNoticeOn ? '<p class="sf-foot">若已安装 IDM、迅雷等下载器，它可能在点击瞬间就绕过扩展拦截…</p>' : '') +
      '<p class="sf-foot sf-foot-warn">若已安装第三方下载器，请优先在下载器中取消该任务；若点击「仍要下载（继续下载）」，则浏览器接管下载任务，会导致本次下载两个相同文件。</p>' +
      (dlMgrNoticeOn ? '<p class="sf-foot">IDM / 迅雷 / NDM / FDM 等会在点击瞬间就抓取链接并由原生进程下载，本扩展拦不住它们；「保持拦截」只阻止浏览器这一路。</p>' : '') +
      '</div>';
    let overlayRef = null;
    const mounted = sfMountOverlay({
      id: 'sf-dl-blocked',
      className: 'sf-overlay' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : ''),
      html: html,
      fallbackLabel: '保持拦截',
      actions: {
        'dl-keep': function () { closeEl(overlayRef); },
        'dl-allow': function () {
          closeEl(overlayRef);
          // URL 要在「恢复入口」之前取：被禁用的 <a> 其 href 已被摘到 data-sf-original-href，
          // getEntryDownloadUrl 现在两处都认（见 2026-11-19 的兜底分支）。
          const url = (absolutizeUrl(opts.url) || getEntryDownloadUrl(opts.target) || '').trim();
          // 触发本页实际下载：优先恢复入口后重放它的原始点击（保留站内 JS 行为 / 鉴权上下文），
          // 其次用 <a> 兜底打开真实 URL。
          const trigger = function () {
            // ★ 2026-11-19：放行窗口必须在这里才打开 —— sendMessage 回执是异步的，
            //   若在点击瞬间就 allowNextAction(700)，后台稍慢一点窗口就过期，重放又被拦。
            allowNextAction(1500);
            const t = opts.target;
            if (t) {
              // 把 href / disabled / click / onclick 一次性还回去，否则「重放」只是空转
              try { restoreEntryHandlers(t); } catch (e) {}
              const fn = (typeof t.click === 'function') ? t.click : null;
              if (fn) {
                try { fn.call(t); return; } catch (e) {}
              }
            }
            if (url) {
              const a = document.createElement('a');
              a.href = url; a.download = ''; a.target = '_blank'; a.style.display = 'none';
              document.body.appendChild(a); a.click();
              setTimeout(function () { try { a.remove(); } catch (e) {} }, 100);
              return;
            }
            // 既没有可重放的入口、也拿不到 URL（纯 JS 动态取链）：如实告诉用户，别假装已放行
            try { showToast('无法获取该下载地址，请在页面内手动重新点击下载'); } catch (e) {}
          };
          if (chrome.runtime && chrome.runtime.sendMessage) {
            try {
              // 等后台回执（已把 URL 写入放行名单）后再触发下载，规避「消息未达、onCreated 先取消」的竞态，
              // 否则会出现点了「仍要下载」仍被静默拦截。无法提取 URL 时后台会临时放行本标签兜底。
              chrome.runtime.sendMessage(
                { type: 'sf-allow-download', url: url, hostname: host, fromPage: true },
                function (resp) {
                  try { void chrome.runtime.lastError; } catch (e) {}
                  // ★ 2026-11-26：后台若已 resume 那条被暂停的下载，就不要再重放（会变成双下载）。
                  if (resp && resp.resumed) { showToast('已继续下载'); return; }
                  trigger();
                }
              );
              return;
            } catch (e) {}
          }
          trigger();
        },
        __escape: function () { closeEl(overlayRef); }
      },
      onFail: function () {
        try { showToast('⚠️ 下载拦截弹窗异常，已自动移除遮罩'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return;
    overlayRef = mounted.overlay;
    // 页面级拦截即构成一次「下载被拦截」事件：后台未走 chrome.downloads 取消流程，
    // 故在此主动补计「拦截下载次数」并把载荷域名写入自动学习的下载黑名单。
    // 后台 sf-download-blocked 消息路径（fromBackground）已由 cancelDownload 计过数，跳过避免重复。
    if (!opts.fromBackground) recordBlockedDownload(host, extractBlockUrl(opts));
    forceWhiteText(overlayRef, true);
    sfFinishOverlay(mounted.fb);
  }


  // ===== 下载器扩展「绕过下载」拦截 → 询问放行 =====
  // 迅雷/IDM 等下载器扩展发起的高危下载被后台拦下后，弹此窗询问用户是否放行。
  // 「放行」复用 sf-allow-download 链路：加入会话放行名单并由后台重新触发下载。
  function showExtDlConfirm(host, opts) {
    opts = opts || {};
    if (NATIVE.byId('sf-dl-ext')) return;
    // ★ 2026-11-30（无头审计）：这段原来是「…来自 <b>host</b> 的 <b>文件</b>。」，
    //   ` 的 ` 和 `。` 各自是纯文本节点，词典里没有单字「的」，于是英文界面里
    //   留下「…from host 的 setup.exe。」。改为按语言整段生成，<b> 只用于强调。
    const fnRaw = opts.filename ? escapeHtml(String(opts.filename).slice(0, 120)) : '';
    const hostRaw = escapeHtml(String(host || '未知站点'));
    const subHtml = SFBI(
      '检测到已安装的下载器扩展（如迅雷 / IDM 等）试图绕过浏览器，直接抓取来自 <b>' + hostRaw + '</b> 的 '
        + (fnRaw ? '<b>' + fnRaw + '</b>' : '一个可执行/压缩文件')
        + '。<br>此类“绕过浏览器”的下载不受浏览器安全机制约束，SilverFoxBlocker 已将其拦截。',
      'A downloader extension (Xunlei / IDM etc.) tried to bypass the browser and grab '
        + (fnRaw ? '<b>' + fnRaw + '</b>' : 'an executable or archive file')
        + ' from <b>' + hostRaw + '</b>.<br>Downloads that bypass the browser are not covered by the browser\'s safety checks, so SilverFoxBlocker blocked it.'
    );
    const html =
      '<div class="sf-card">' + SHIELD_SVG +
      '<h2 class="sf-title">已拦截可疑下载（下载器扩展）</h2>' +
      '<p class="sf-sub">' + subHtml + '</p>' +
      '<div class="sf-actions">' +
      '<button class="sf-btn sf-btn-leave" id="sf-dl-ext-keep" data-sf-act="dl-ext-keep" type="button">保持拦截</button>' +
      '<button class="sf-btn sf-btn-continue" id="sf-dl-ext-allow" data-sf-act="dl-ext-allow" type="button">我信任此文件，放行</button>' +
      '</div>' +
      '<p class="sf-foot">仅当您明确信任该文件来源时才放行；放行后本次下载将重新发起。</p>' +
      '</div>';
    let overlayRef = null;
    const mounted = sfMountOverlay({
      id: 'sf-dl-ext',
      className: 'sf-overlay' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : ''),
      html: html,
      fallbackLabel: '保持拦截',
      actions: {
        'dl-ext-keep': function () { closeEl(overlayRef); },
        'dl-ext-allow': function () {
          closeEl(overlayRef);
          try {
            if (chrome.runtime && chrome.runtime.sendMessage)
              chrome.runtime.sendMessage({ type: 'sf-allow-download', url: opts.url || '', hostname: host });
          } catch (e) {}
          showToast('已放行，正在重新下载该文件');
        },
        __escape: function () { closeEl(overlayRef); }
      },
      onFail: function () {
        try { showToast('⚠️ 下载拦截弹窗异常，已自动移除遮罩'); } catch (e) {}
      }
    });
    if (!mounted || !mounted.overlay) return;
    overlayRef = mounted.overlay;
    forceWhiteText(overlayRef, true);
    sfFinishOverlay(mounted.fb);
  }



  // ===== 危险弹窗提醒（Windows 系统通知，chrome.notifications）=====
  // 不再使用声音提示：浏览器自动播放策略在扩展上下文无法稳定解锁，且用户实测声音未生效。
  // 改为调用后台创建原生系统通知（Windows 右下角 toast），更可靠、无需用户手势。
  function sfNotify(result) {
    try {
      const host = (location && location.hostname) || '';
      const msg = {
        type: 'sf-notify',
        // ★ 2026-11-30：系统通知的文案由内容脚本生成，先按当前语言翻好再交给后台，
        //   后台只负责原样创建通知（它读不到页面上下文）。
        title: (window.__sfT ? window.__sfT('⚠️ SilverFoxBlocker：发现高风险站点') : '⚠️ SilverFoxBlocker：发现高风险站点'),
        message: (window.__sfT
          ? window.__sfT('检测到 ' + host + ' 为高风险站点，疑似钓鱼或流量落地页，已弹出页面警告并禁用下载/跳转链接。')
          : '检测到 ' + host + ' 为高风险站点，疑似钓鱼或流量落地页，已弹出页面警告并禁用下载/跳转链接。')
      };
      if (chrome.runtime && chrome.runtime.sendMessage) chrome.runtime.sendMessage(msg);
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
      if (chrome.runtime && chrome.runtime.sendMessage)
        chrome.runtime.sendMessage({ type: 'sf-verdict', hostname: location.hostname, level: level || 'safe' });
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
      if (chrome.runtime && chrome.runtime.sendMessage)
        chrome.runtime.sendMessage({ type: 'sf-detected', hostname: location.hostname, data: result });
    } catch (e) {}
  }


  // ===== 主流程 =====
  function recomputeLevel(result, sensitivity) {
    const t = SF.thresholds ? SF.thresholds(sensitivity) : { warn: 35, danger: 70 };
    if (result.score >= t.danger) result.level = 'danger';
    else if (result.score >= t.warn) result.level = 'warn';
    else result.level = 'safe';
    result.detected = result.level === 'danger';
    result.threshold = t.danger;
    return result;
  }

  // ===== 域名级联动（祖/父/子/孙 递归连坐）=====
  // 任一被拦截域名的子孙（子域/子页）一律连坐拦截，但只有「最先被拦截的那一级」记入统计，
  // 其下级仅拦截不记录，避免同域反复刷屏。完整域名链示例：
  //   祖(com) / 父(wlygrowth.com) / 子(es.wlygrowth.com) / 孙(x.es.wlygrowth.com)
  // 若「子」被判危 → 记录「子」完整域名；「孙」因父域名被标记而连坐拦截，但不记录。
  let _blockedHosts = null;   // 已被判危 host 集合（chrome.storage.local.sfBlockedHosts 持久化）
  // ★ 一次性清理名单（2026-11-04）：历史上「评高分即自动拉黑」误写入连坐集合的域名，需从本地黑名单移除。
  //   只删除这里列出的域名（含其子域），其余条目保留，连坐逻辑不变。
  const _PURGED_BLOCKED_HOSTS = ['malware-filter.gitlab.io'];
  function _isPurgedBlockedHost(h) {
    h = String(h || '').toLowerCase().replace(/^www\./, '');
    if (!h) return false;
    return _PURGED_BLOCKED_HOSTS.some((p) => h === p || h.endsWith('.' + p));
  }
  function _ensureBlockedHostsLoaded() {
    if (_blockedHosts) return Promise.resolve(_blockedHosts);
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get({ sfBlockedHosts: [], sfBlockedHostsCleared: false }, (o) => {
          // ★ 一次性迁移（2026-11-03）：旧版本「判危即自动记入」产生的连坐集合不可信
          //   （用户从未主动拉黑），会让二次访问被抬到 100 分、误报无法复查 —— 升级后清空一次。
          if (!o || !o.sfBlockedHostsCleared) {
            try { chrome.storage.local.set({ sfBlockedHosts: [], sfBlockedHostsCleared: true }); } catch (e) {}
            _blockedHosts = new Map();
            resolve(_blockedHosts);
            return;
          }
          // 兼容两种存储格式：旧版纯 host 字符串数组（一律视为 danger）、
          // 新版 "host|level"（danger / warn）数组。
          const m = new Map();
          let purged = 0;
          (Array.isArray(o.sfBlockedHosts) ? o.sfBlockedHosts : []).forEach((s) => {
            if (typeof s !== 'string') return;
            const i = s.lastIndexOf('|');
            const hostKey = (i === -1 ? s : s.slice(0, i)).toLowerCase();
            // ★ 移出「自动拉黑」误伤名单（含其子域），并持久化，避免下次再被连坐判 100 分
            if (_isPurgedBlockedHost(hostKey)) { purged++; return; }
            if (i === -1) m.set(hostKey, 'danger');
            else m.set(hostKey, s.slice(i + 1) === 'warn' ? 'warn' : 'danger');
          });
          if (purged) {
            const arr = Array.from(m.entries()).map(([k, v]) => k + '|' + v);
            try { chrome.storage.local.set({ sfBlockedHosts: arr }); } catch (e) {}
          }
          _blockedHosts = m;
          resolve(_blockedHosts);
        });
      } catch (e) { _blockedHosts = new Map(); resolve(_blockedHosts); }
    });
  }
  // 当前 host 的所有层级后缀（自身 → 父 → 祖…直至注册域），用于递归连坐判定
  function _hostAncestors(host) {
    const h = (host || '').toLowerCase().replace(/^www\./, '');
    const out = [h];
    let idx = h.indexOf('.');
    while (idx !== -1) {
      out.push(h.slice(idx + 1));
      idx = h.indexOf('.', idx + 1);
    }
    return out;
  }
  function _sevOf(lv) { return lv === 'danger' ? 2 : 1; }
  // 当前 host 是否因「自身/祖先域名此前已被判危/可疑」而需连坐（仍判相应等级但不记录）。
  // 返回 'danger' | 'warn' | null（null 表示无需连坐）；危险优先于可疑。
  function _inheritedLevel(host) {
    if (!_blockedHosts) return null;
    let best = null, bestSev = 0;
    for (const a of _hostAncestors(host)) {
      const lv = _blockedHosts.get(a);
      if (!lv) continue;
      const s = _sevOf(lv);
      if (s > bestSev) { bestSev = s; best = lv; }
    }
    return best;
  }
  // 记录一个刚被判危/可疑的完整 host（供其子孙连坐）；持久化并限容。只升不降。
  function _recordBlockedHost(host, level) {
    level = (level === 'warn') ? 'warn' : 'danger';
    if (!host) return;
    const h = String(host).toLowerCase().replace(/^www\./, '');
    _blockedHosts = _blockedHosts || new Map();
    const prev = _blockedHosts.get(h);
    if (prev && _sevOf(prev) >= _sevOf(level)) return;  // 只升不降
    _blockedHosts.set(h, level);
    let arr = Array.from(_blockedHosts.entries()).map(([k, v]) => k + '|' + v);
    if (arr.length > 500) arr = arr.slice(arr.length - 500); // 限容防无限增长
    _blockedHosts = new Map(arr.map((s) => { const i = s.lastIndexOf('|'); return [s.slice(0, i), s.slice(i + 1)]; }));
    try { chrome.storage.local.set({ sfBlockedHosts: arr }); } catch (e) {}
  }
  // 清除某 host 及其全部子域在连坐集合中的残留记录（用于用户豁免域名解除历史连坐）
  function _clearBlockedHost(host) {
    host = (host || '').toLowerCase().replace(/^www\./, '');
    if (!host || !_blockedHosts || !_blockedHosts.size) return;
    let changed = false;
    for (const k of Array.from(_blockedHosts.keys())) {
      if (k === host || k.endsWith('.' + host)) { _blockedHosts.delete(k); changed = true; }
    }
    if (changed) {
      const arr = Array.from(_blockedHosts.entries()).map(([k, v]) => k + '|' + v);
      try { chrome.storage.local.set({ sfBlockedHosts: arr }); } catch (e) {}
    }
  }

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
        result.reasons.push({ label: '命中自定义风险关键词', detail: found.join('、'), weight: 10 });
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
      result.reasons.push({
        label: '合作者黑名单',
        detail: '该域名不受 SilverFox Guard 云端信任。（合作者云端名单未收录，风险分 +45）',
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
        result.reasons.push({ label: '跳转链污染升级', detail: '该页面由已被拦截的银狐站跳转而来，且包含下载入口，强制启用拦截', weight: 60 });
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
      result.reasons.push({ label: '域名级联动（可疑）', detail: '该域名（或其父域）此前已被判定为可疑站点，子域名/子页连坐提示，不重复记录', weight: 44 });
    }

    // ===== 评分 / 等级稳定性护栏（2026-10-27）=====
    // 异步补强（ICP 核验 / .txt 下挖 / BFS 从脚本里挖下载入口）会给 data.links 追加条目后
    // 重判。这类「同类证据变多」曾让同一页面从 71 分跳到 81 分并突然拦截。
    // 具体判据（只认新强特征或分值跃升 ≥12）见 analyzer.stabilizeVerdict。
    }

    const _prevResult = lastResult;
    result = SF.stabilizeVerdict(_prevResult, result);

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
        try { chrome.runtime.sendMessage({ type: 'sf-clear-chain' }); } catch (e) {}
      }
    } else {
      dangerActive = false;
      navBlock = false;
      fullLockdown = false;
      dangerReported = false;
      if (chained) {
        try { chrome.runtime.sendMessage({ type: 'sf-clear-chain' }); } catch (e) {}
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
        const url = chrome.runtime.getURL('fonts/SmileySans-Oblique.woff2');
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

  // ===== 威胁情报横幅 =====
  // 异步查询后台 sf-intel-query，仅当返回"判定为恶意"的结果时渲染顶部横幅。
  // 设计要点（满足用户需求）：
  //  · 宽度动态（fit-content，居中），只显示判为恶意的 API（background 已过滤未检出的源）；
  //  · VirusTotal 等 hasScore 源展示"评分 X/Y"，无评分源（如后期 URLhaus）只给判定语；
  //  · 与危险横幅(.sf-banner)/温和提示条(.sf-hint)错开，避免重叠（它们固定贴页面最顶且整行铺满）；
  //  · 框架化：后期在 background 的 THREAT_INTEL_PROVIDERS 增加新源，此处无需改动。
  function queryAndShowThreatIntel(host) {
    if (document.getElementById('sfIntelStack')) return; // 避免 SPA 重跑重复渲染
    // 同时把当前页面完整 URL 传给后台：VirusTotal 对「域名」与「网址」分开统计，
    // 钓鱼站常在 URL 端点被标红，需要后台一并查询 URL 端点。
    const pageUrl = (typeof location !== 'undefined' && location && location.href) ? location.href : '';
    console.log('[SilverFoxBlocker][情报] 已向后台发起威胁情报查询：' + host + '（URL=' + pageUrl + '）');
    sendMsg({ type: 'sf-intel-query', hostname: host, url: pageUrl }).then(function (resp) {
      try {
        if (!resp || !Array.isArray(resp.results)) {
          console.log('[SilverFoxBlocker][情报] 查询无有效响应（可能后台未启用情报源 / VirusTotal Key 缺失 / 扩展被重载）：', resp);
          return;
        }
        if (resp.results.length > 0) {
          console.log('[SilverFoxBlocker][情报] 域名 ' + host + ' 命中恶意情报源，渲染横幅：', resp.results);
          renderIntelBanners(resp.results);
        } else {
          // 无命中：区分"VT 判安全"与"查询出错 / Key 无效"，给出明确提示
          const errs = Array.isArray(resp.errors) ? resp.errors : [];
          if (errs.length > 0) {
            errs.forEach(function (e) {
              const name = e.name || e.id || '情报源';
              if (e.status === 401 || e.status === 403) {
                console.log('[SilverFoxBlocker][情报] ⚠ ' + name + ' 查询失败：HTTP ' + e.status + ' —— API Key 无效或权限不足，请到「规则与名单」核对 VirusTotal Key。当前域名判定不可信，未显示横幅。');
              } else if (e.reason === 'no_key') {
                console.log('[SilverFoxBlocker][情报] ℹ ' + name + ' 未配置 Key，已跳过查询。');
              } else if (e.reason === 'network') {
                console.log('[SilverFoxBlocker][情报] ⚠ ' + name + ' 网络请求失败：' + (e.detail || '') + '（可能网络受限或 virustotal.com 不可达）。');
              } else {
                console.log('[SilverFoxBlocker][情报] ⚠ ' + name + ' 查询失败：HTTP ' + (e.status || '?') + '（' + (e.reason || 'unknown') + '）。');
              }
            });
          } else {
            console.log('[SilverFoxBlocker][情报] 域名 ' + host + ' 未被任何"已启用"情报源判为恶意（情报源总开关启用=' + resp.enabled + '，VirusTotal 域名分析返回 0 检出），按设计不显示横幅');
          }
        }
      } catch (e) {}
    }).catch(function () { console.log('[SilverFoxBlocker][情报] 查询异常（后台未响应或扩展被重载）'); });
  }

  function positionIntelStack(stack) {
    let top = 8;
    const topBar = document.querySelector('.sf-banner') || document.querySelector('.sf-hint');
    if (topBar) { try { top = topBar.getBoundingClientRect().bottom + 8; } catch (e) {} }
    /* ★ 2026-11-30（无头审计）：CSS 里 `.sf-intel-stack { top: 8px !important }`，
       而这里写的是**不带 !important 的**内联样式 —— 优先级比不过，于是「让位给顶部横幅」
       从来没有生效过：危险横幅一旦出现，情报横幅就压在它上面（截图可见）。
       必须用 setProperty(..., 'important') 才盖得住。 */
    try { stack.style.setProperty('top', top + 'px', 'important'); } catch (e) { stack.style.top = top + 'px'; }
  }

  // 所有第三方情报 / 本地黑名单拦截横幅末尾统一附带的提醒语（VT、URLhaus、NetAPI、GSB、OpenPhish、PhishDestroy、HaGeZi TIF 共用）
  const SAFETY_ADVICE = '请保持谨慎，不要点击来路不明的链接';

  // 把提醒语追加到横幅末尾（独占一行的小字，不挤压正文与「知道了」按钮）
  function appendSafetyAdvice(banner) {
    if (!banner) return;
    const tip = document.createElement('div');
    tip.className = 'sf-ib-tip';
    tip.textContent = SAFETY_ADVICE;
    banner.appendChild(tip);
  }

  // VT 检出引擎明细（「详情」按钮展开）：引擎名 + 等级 + 检出类别，例「Kaspersky 顶级引擎 Phishing」
  const VT_TIER_LABEL = { top: '顶级引擎', second: '二级引擎', niche: '小众引擎', other: '未分级引擎' };
  const VT_CAT_LABEL = { malicious: '恶意', suspicious: '可疑' };

  function vtEngineLine(e) {
    // ★ 2026-11-30：明细行是**拼**出来的（引擎名 + 等级 + 类别），
    //   整串在词典里查不到，而片段表里也没有这几个词，于是英文界面下一直是
    //   「Kaspersky 顶级引擎 Phishing」。改为逐段过 __sfT（整串精确匹配）：
    //   中文界面 t() 原样返回，英文界面逐段译出，拼出来的整行自然就是英文。
    const T = (typeof window.__sfT === 'function') ? window.__sfT : function (x) { return x; };
    const tier = T(VT_TIER_LABEL[(e && e.t) || ''] || '未分级引擎');
    let kind = String((e && e.r) || '').trim();
    if (kind) {
      // VT 的 result 是英文类别（phishing / malware / malicious site…），首字母大写更易读
      kind = kind.charAt(0).toUpperCase() + kind.slice(1);
    } else {
      kind = T(VT_CAT_LABEL[(e && e.c) || ''] || '检出');
    }
    return T(String((e && e.n) || '未知引擎')) + ' ' + tier + ' ' + kind;
  }

  // 生成「详情」按钮 + 可折叠明细面板（VT 引擎清单 / URLhaus、NetAPI 的字段明细共用）
  function buildDetailPanel(rows) {
    if (!Array.isArray(rows) || !rows.length) return null;
    const panel = document.createElement('div');
    panel.className = 'sf-ib-detail';
    panel.setAttribute('role', 'region');
    rows.forEach(function (line) {
      const row = document.createElement('div');
      row.className = 'sf-ib-detail-row';
      row.textContent = line;
      panel.appendChild(row);
    });
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'sf-ib-detail-btn';
    toggle.textContent = '详情';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', function (ev) {
      try { ev.stopPropagation(); } catch (e) {}
      const open = panel.classList.toggle('sf-ib-detail-open');
      toggle.textContent = open ? '收起' : '详情';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      // 展开后横幅变高，重新对齐容器位置（避免遮挡或与顶部提示条重叠）
      const stack = document.getElementById('sfIntelStack');
      if (stack) positionIntelStack(stack);
    });
    return { panel: panel, toggle: toggle };
  }

  // 汇总一条情报结果的明细行：VT 用逐引擎清单，URLhaus / NetAPI 用后台给的结构化字段说明
  function detailRowsFor(r) {
    if (Array.isArray(r.engines) && r.engines.length) return r.engines.map(vtEngineLine);
    if (Array.isArray(r.facts) && r.facts.length) return r.facts.filter(Boolean);
    return null;
  }

  // 按结果顺序（后台已按 provider order 排序：VT→URLhaus→NetAPI）渲染一组情报横幅，
  // 每个检出源一条、自上而下堆叠在网页顶部居中；未检出的源不渲染，后续源自动上移补位（无空隙）。
  function renderIntelBanners(results) {
    if (!results || !results.length) return;
    // ★ 不能用「容器已存在」判重：OpenPhish / PhishDestroy / HaGeZi 的黑名单查询走内存，
    //   通常比第三方情报先返回、先建好 #sfIntelStack；旧逻辑此时直接 return，
    //   会把 VT / URLhaus / NetAPI / GSB 的横幅整批吞掉。改为按「来源 + 文案」逐条去重。
    const stack = ensureIntelStack();
    if (!stack) return;
    if (!stack._sfKeys) stack._sfKeys = new Set();

    results.forEach(function (r, ri) {
      const banner = document.createElement('div');
      // 配色：VT「可能是误报」与「仅历史记录」（URLhaus / NetAPI 的 stale 结果）用琥珀色（低置信度）；
      // VT「请提高警惕」用更深的警示红；其余（VT「请保持谨慎」/ URLhaus 活跃 / NetAPI 当前在列 / GSB）
      // 统一用默认红粉。
      const extraCls = [];
      if (r.vtLevel === 'fp') extraCls.push('sf-soft');
      if (r.stale) extraCls.push('sf-soft');
      if (r.vtLevel === 'alert') extraCls.push('sf-vt-alert');
      banner.className = 'sf-intel-banner' + (extraCls.length ? ' ' + extraCls.join(' ') : '');
      // VT 对「域名」与「网址」分开统计：若命中来自 URL 端点则说"该网址"，否则"该域名"
      // ★ 2026-11-30：情报来源标签已改双语（中文「网址」/ 英文「URL」），
      //   若只比对中文，英文界面下 VIRUSTOTAL 的 URL 端点命中会被误写成「该域名」。
      const target = (r.src === '网址' || r.src === 'URL') ? '该网址' : '该域名';
      // 软判定源（如 Google Safe Browsing，其 v4 API 已标记淘汰）：必须用「疑似/可能」等限定词，
      // 不得断言「该网站不安全」——仅提示谷歌威胁情报库「疑似」标记，仅供参考。
      const base = r.soft
        ? (r.name + '疑似将' + target + '标记为存在风险（仅供参考）')
        : (r.name + '已将' + target + '判定为恶意或存在风险');
      // VT 三档结论（可能是误报 / 请保持谨慎 / 请提高警惕）由后台按引擎分级给出；
      // 有 verdictText 时以它为主文案，评分等量化信息留在副行，避免正文过长。
      const textStr = r.verdictText ? r.verdictText
        : (r.hasScore ? (base + '，评分 ' + r.score + '/' + r.scoreMax) : base);
      const key = 'intel|' + (r.name || '') + '|' + textStr + '|' + (r.detail || '');
      if (stack._sfKeys.has(key)) return;   // 已渲染过同一结论 → 跳过，不重复追加
      stack._sfKeys.add(key);
      const text = document.createElement('div');
      text.className = 'sf-ib-text';
      text.textContent = textStr;
      banner.appendChild(text);
      // 非评分源（URLhaus/NetAPI）以副行展示判定细节（无评分，仅给判断结果）
      if (r.detail) {
        const sub = document.createElement('div');
        sub.className = 'sf-ib-sub';
        sub.textContent = r.detail;
        banner.appendChild(sub);
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sf-ib-close';
      btn.textContent = '知道了';
      // 带明细的横幅（VT 逐引擎清单 / URLhaus、NetAPI 的结构化字段）额外给一个独立「详情」按钮，
      // 放在「知道了」左侧，描边样式、视觉权重更低，不干扰主操作。
      const det = buildDetailPanel(detailRowsFor(r));
      if (det) banner.appendChild(det.toggle);
      banner.appendChild(btn);
      if (det) banner.appendChild(det.panel);
      // 提醒语独占末行（正文 + 按钮之上，整行铺满）。
      // VT 的「请保持谨慎，不要点击来路不明的链接」本身已是正文，末尾不再重复同一句。
      if (!(r.verdictText && r.verdictText.indexOf(SAFETY_ADVICE) >= 0)) appendSafetyAdvice(banner);
      // Google Safe Browsing 服务条款要求：显示警告时须给出数据来源归因，并声明其可靠性与准确性无法保证。
      // GSB 是当前唯一的软判定源（r.soft），故仅在其横幅追加这条免责声明。
      if (r.soft) {
        const note = document.createElement('div');
        note.className = 'sf-ib-note';
        note.textContent = '数据由 Google Safe Browsing 提供，Google 不保证该判定的可靠性与准确性，本扩展亦无法保证，请自行判断。';
        banner.appendChild(note);
      }
      btn.addEventListener('click', function () {
        banner.classList.add('sf-closing');
        setTimeout(function () {
          try { banner.remove(); } catch (e) {}
          if (stack && stack.children.length === 0) { try { stack.remove(); } catch (e) {} }
        }, 280);
      });
      // 第三方情报固定排在最上面（rank 1~4），给并行到达的本地名单横幅让出下方位置
      ibInsertSorted(stack, banner, IB_ORDER.intel + (ri || 0));
      // ★ 2026-11-30：这条横幅一直没接过语言层 —— 结论句是后台给的英文，
      //   但「详情 / 收起 / 知道了」、末行安全提示、GSB 免责声明都是内容脚本自己写的中文，
      //   于是英文界面下出现「英文正文 + 中文按钮」。watch=true 是因为「详情 ⇄ 收起」会改文案。
      try { if (window.__sfLocalize) window.__sfLocalize(banner, true); } catch (e) {}
    });

    // 容器本身、以及「跟随 .sf-banner/.sf-hint 下移」的观察器都由 ensureIntelStack() 负责，
    // 这里只补充一次定位，避免重复建观察器。
    positionIntelStack(stack);
  }

  // 情报横幅容器（#sfIntelStack）：第三方情报源、OpenPhish、PhishDestroy、HaGeZi TIF 共用同一个容器，
  // 保证所有横幅上下堆叠、共用同一套定位逻辑（跟随顶部 .sf-banner / .sf-hint 下移）。
  function ensureIntelStack() {
    let stack = document.getElementById('sfIntelStack');
    if (stack) {
      // ★ 2026-11-22：兼容「标记上线前就已建好」的容器（扩展热重载后旧 DOM 还在的情况）
      try { if (stack.getAttribute('data-sf-ui') !== '1') stack.setAttribute('data-sf-ui', '1'); } catch (e) {}
      return stack;
    }
    stack = document.createElement('div');
    stack.id = 'sfIntelStack';
    stack.className = 'sf-intel-stack' + (currentFontMode === 'smiley' ? ' sf-font-smiley' : '');
    // ★ 2026-11-22：打上扩展 UI 标记，供 isSfUiElement / neutralize / globalClickGuard 识别，
    //   避免危险页把横幅里的按钮当下载入口灰化并拦成「下载已被拦截」弹窗。
    try { stack.setAttribute('data-sf-ui', '1'); } catch (e) {}
    const root = document.body || document.documentElement;
    if (!root) return null;
    root.appendChild(stack);
    positionIntelStack(stack);
    try {
      const mo = new MutationObserver(function () { positionIntelStack(stack); });
      mo.observe(document.body, { childList: true });
      // ★ 2026-11-30（无头审计）：原来只跟随 6 秒（12×500ms）就撒手，可危险横幅往往在
      //   分析结束、用户点下载之后才出现 —— 那时情报横幅已经不再让位，直接压在红色横幅上。
      //   改成「栈还在就一直跟」，栈被移除时自己停表（不额外占资源）。
      const rechk = setInterval(function () {
        try { if (!stack.isConnected) { clearInterval(rechk); mo.disconnect(); return; } } catch (e) { clearInterval(rechk); return; }
        positionIntelStack(stack);
      }, 1000);
    } catch (e) {}
    return stack;
  }

  // 横幅显示顺序（数值小的在上）。
  // 五份本地名单的判断是**并行**发出的，谁先回包谁先插入容器 —— 不排序的话，用户刷新几次
  // 就会看到「TIF 有时在 OpenPhish 上面、有时在下面」。这里给每条横幅盖一个固定 rank，
  // 插入时按 rank 归位，保证永远是：VT → URLhaus → NetAPI → GSB → OpenPhish →
  // PhishDestroy → TIF → uBlock → Dandelion。
  // ★ 2026-11-22：新增 cloudUpdated = 0 —— 「云端名单已更新，建议重判」是一条**待用户操作**的
  //   提示，排在最上面（先决定要不要重判，再谈页面上已有的情报结论）。
  // 旧：const IB_ORDER = { intel: 1, openphish: 10, phishdestroy: 20, hagezi: 30, badware: 40, dsam: 50 };
  const IB_ORDER = { cloudUpdated: 0, intel: 1, openphish: 10, phishdestroy: 20, hagezi: 30, badware: 40, dsam: 50 };

  function ibInsertSorted(stack, banner, rank) {
    const r = (typeof rank === 'number') ? rank : 100;
    try { banner.setAttribute('data-sf-order', String(r)); } catch (e) {}
    // ★ 2026-11-22：每条横幅也独立打标记（不依赖父容器），
    //   万一将来有代码把横幅搬去别处或单独克隆，isSfUiElement 依然认得出是扩展 UI。
    try { banner.setAttribute('data-sf-ui', '1'); } catch (e) {}
    const kids = stack.children;
    for (let i = 0; i < kids.length; i++) {
      const o = parseInt(kids[i].getAttribute('data-sf-order'), 10);
      if (!isNaN(o) && o > r) { stack.insertBefore(banner, kids[i]); return; }
    }
    stack.appendChild(banner);
  }

  // 往堆叠容器里追加一条横幅（含「知道了」独立关闭按钮）
  // 幂等：同一容器内相同 class + 相同文案只保留一条（run 重跑 / SPA 重判 / 多次情报回包
  // 都不会再叠出两条一模一样的横幅）。用户点「知道了」关掉后也不会被再次打扰。
  function appendIntelBanner(cls, textStr, rank) {
    const stack = ensureIntelStack();
    if (!stack) return;
    if (!stack._sfKeys) stack._sfKeys = new Set();
    const key = cls + '|' + textStr;
    if (stack._sfKeys.has(key)) return;
    stack._sfKeys.add(key);
    const banner = document.createElement('div');
    banner.className = 'sf-intel-banner ' + cls;
    const text = document.createElement('div');
    text.className = 'sf-ib-text';
    text.textContent = textStr;
    banner.appendChild(text);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sf-ib-close';
    btn.textContent = '知道了';
    btn.addEventListener('click', function () {
      banner.classList.add('sf-closing');
      setTimeout(function () {
        try { banner.remove(); } catch (e) {}
        if (stack && stack.children.length === 0) { try { stack.remove(); } catch (e) {} }
      }, 280);
    });
    // ★ 2026-11-11 修复：这里原先漏了 banner.appendChild(btn)。
    //   按钮被 createElement 出来、事件也绑上了，但从没进 DOM —— 于是 OpenPhish /
    //   PhishDestroy / HaGeZi TIF 三条本地名单横幅只有文字和提醒语，没有「知道了」，
    //   用户无法关闭（第三方情报的 renderIntelBanners 里一直是对的，两处实现分叉导致）。
    banner.appendChild(btn);
    appendSafetyAdvice(banner);   // 五份名单的横幅统一附带提醒语
    ibInsertSorted(stack, banner, rank);
    positionIntelStack(stack);
    // ★ 2026-11-30：与 renderIntelBanners 同步补语言层（「知道了」与末行提醒语）
    try { if (window.__sfLocalize) window.__sfLocalize(banner, true); } catch (e) {}
  }

  // ★ 2026-11-22：云端名单更新后的「建议重判」横幅。
  //   背景：设置页「从云端更新名单」写的是 storage.local，而本脚本对名单只在页面生命周期内取一次
  //   （见 ensureCloudLists 的 _cloudListsPromise），所以同步之前就打开的页面会一直用旧名单判定。
  //   做法：复用情报横幅的堆叠容器 + 排序插入（与 VT / GSB / 五份本地名单同一套），
  //   但这里是「待用户操作」的提示，不是威胁结论，所以：
  //     · 不带 SAFETY_ADVICE（避免让人误以为本页已被判危）；
  //     · 两个出口：确认 → 作废名单缓存并整页重判（等价一次 SPA 换路由）；忽略 → 只收起横幅。
  //   幂等：同一时刻只留一条（重复广播只刷新副行条数）；用户处理掉之后，下一次同步可以再提示。
  function showCloudUpdatedBanner(info) {
    const nb = (info && typeof info.black === 'number') ? info.black : 0;
    const nw = (info && typeof info.white === 'number') ? info.white : 0;
    // ★ 2026-11-30（无头审计）：这条横幅整块是运行时拼的，从来没有走过语言层 ——
    //   词库里虽有条目，但**没有注入点**，英文界面下标题/按钮/倒计时/顺延说明全是中文。
    //   这里统一改成生成时双语（SFBI）：数字与秒数插在句中，靠后置替换救不回来。
    const subText = SFBI(
      '本次同步：云端黑名单 ' + nb + ' 条、白名单 ' + nw + ' 条。重判会按新名单重新给本页打分，可能解除或新增拦截。',
      'This sync: ' + nb + ' cloud blocklist entries and ' + nw + ' allowlist entries. Re-checking re-scores this page against the new lists and may add or lift blocks.'
    );
    // 幂等：同一时刻只保留一条（不用 stack._sfKeys，那是「文案级永久去重」——
    //   会把「用户忽略后，下一次同步再想提示」也一起屏蔽掉）。
    const exist = document.getElementById('sfCloudUpdated');
    if (exist) {
      const s = exist.querySelector('.sf-ib-sub');
      if (s) s.textContent = subText;   // 未处理时又来一次同步：只刷新条数，不再叠一条
      return;
    }
    const stack = ensureIntelStack();
    if (!stack) return;

    const banner = document.createElement('div');
    banner.className = 'sf-intel-banner sf-cloud-updated';
    banner.id = 'sfCloudUpdated';

    const text = document.createElement('div');
    text.className = 'sf-ib-text';
    // ★ 2026-11-22（二）：文案补一句「请尽快保存当前页面的所有工作」。
    //   为什么要说这句：点「确认」会整页重判（等同一次 SPA 换路由）——浮层/横幅会清掉重来，
    //   危险页还会重新灰化入口；未保存的表单、正在编辑的富文本可能被这轮重置打断，
    //   用户需要被提前告知，而不是事后发现内容没了。
    // 旧：text.textContent = '云端名单已更新，建议重新评估当前页面';
    text.textContent = SFBI(
      '云端名单已更新，建议重新评估当前页面；请尽快保存当前页面的所有工作',
      'Cloud lists were updated — re-checking this page is recommended; save any work on this page first'
    );
    banner.appendChild(text);

    // 倒计时句柄（供 closeBanner 统一清理，避免横幅已消失、定时器还在跑）
    let cdTimer = null;

    const closeBanner = function () {
      // ★ 2026-11-22（二）：收起横幅时立刻停表 —— 否则「忽略」之后 30 秒到点，
      //   会对着一条已经消失的横幅自动重判，用户会莫名其妙被重置一次页面。
      if (cdTimer) { clearInterval(cdTimer); cdTimer = null; }
      banner.classList.add('sf-closing');
      setTimeout(function () {
        try { banner.remove(); } catch (e) {}
        if (stack && stack.children.length === 0) { try { stack.remove(); } catch (e) {} }
      }, 280);
    };

    // ★ 2026-11-22（二）：把「重判」动作抽成函数 —— 手动点「确认」和 30 秒倒计时到点后
    //   自动确认走同一条路径，避免两处实现分叉（本项目已多次因两处实现分叉出问题：
    //   横幅漏 appendChild、GSB Key 丢失等）。
    const doReanalyze = function () {
      closeBanner();
      // ★ 2026-11-22：先把「上一条结论施加到页面上的效果」还回去，再重判。
      //   为什么必须显式恢复：reanalyzeForRoute 只清 UI 与标记位，不碰被灰化/禁用过的下载入口；
      //   若新名单把本页判成 safe，这些入口会一直停在"发白、点不动"的状态（与 SPA 换路由时的
      //   老问题同源，但换路由会让旧 DOM 直接消失，这里不会）。restoreBlockedEntries 是账本式恢复，
      //   新判定若仍是 danger，run() 会重新灰化，不会漏防。
      try { restoreBlockedEntries(); } catch (e) {}
      // 双保险：先作废名单缓存（确保 getSettings 会重新读 storage），再走重置 + 重判
      try { _cloudListsPromise = null; } catch (e) {}
      try { ensureCloudLists(); } catch (e) {}
      try {
        if (typeof reanalyzeForRoute === 'function') reanalyzeForRoute();
        else run();
      } catch (e) {}
    };

    // 主操作：按新名单重判（与 SPA 换路由共用 reanalyzeForRoute 的重置逻辑）
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'sf-ib-primary';
    // 旧：okBtn.textContent = '确认';
    // 旧：okBtn.title = '作废本页已缓存的旧名单，按刚同步的新名单整页重新判定';
    okBtn.textContent = SFBI('确认 30s', 'Confirm 30s');
    okBtn.title = SFBI('作废本页已缓存的旧名单，按刚同步的新名单整页重新判定（30 秒后自动确认）',
      'Discard this page\'s cached copy of the old lists and re-check the whole page against the new ones (auto-confirms in 30 s)');
    // ★ 2026-11-22（二）：手动点击与倒计时到点共用 doReanalyze。
    //   旧实现把重判逻辑内联在这个回调里（只能手动触发）：
    //   okBtn.addEventListener('click', function () {
    //     closeBanner();
    //     try { restoreBlockedEntries(); } catch (e) {}
    //     try { _cloudListsPromise = null; } catch (e) {}
    //     try { ensureCloudLists(); } catch (e) {}
    //     try {
    //       if (typeof reanalyzeForRoute === 'function') reanalyzeForRoute();
    //       else run();
    //     } catch (e) {}
    //   });
    okBtn.addEventListener('click', function () { doReanalyze(); });

    // ★ 2026-11-22（二）：30 秒倒计时，实时显示在「确认」二字右侧；到点自动确认（模拟自动重判）。
    //   为什么要有超时自动确认：这条横幅的本意是「名单变了，本页结论可能过期」，若用户没看见、
    //     或看见了也没处理，本页就会一直按旧名单显示，成了一条永久滞留的提示。
    //   实现要点：
    //     · 只改按钮文本，不新起 DOM 节点 —— 横幅是 flex 布局，按钮宽度会随之变化，
    //       多包一个 <span> 反而要额外处理对齐与换行；
    //     · 每秒 tick 前先验 isConnected：横幅可能被 reanalyzeForRoute / SPA 换路由 /
    //       用户点「忽略」清掉，容器没了就必须停表，否则会对已销毁的横幅触发一次重判；
    //     · 停表统一走 closeBanner（里面 clearInterval），手动点也走同一条清理路径。
    const AUTO_SECONDS = 30;
    // ★ 2026-11-22（三）：护栏 —— 正在输入 / 全屏时顺延一轮（最多只顺延一次，总时长 ≤ 60 秒）。
    //   起因：到点自动确认会走一遍 reanalyzeForRoute（清浮层/横幅 + 重跑分析），
    //     用户正在填表单、写富文本或看全屏视频时被打断，体感很差（这也是当初核对 5 点时
    //     唯一未实现的第 4 点「尊重用户交互状态」）。现在补上，但只顺延不退让：
    //     第二轮到点无条件执行，避免「一直在输入 → 永远不重判」，横幅变成永久滞留。
    const MAX_DEFER_ROUNDS = 1;
    let cdLeft = AUTO_SECONDS;
    let deferUsed = 0;

    // 顺延说明行（复用 .sf-ib-tip 的分隔线小字样式；默认隐藏，只在顺延时出现）
    const deferTip = document.createElement('div');
    deferTip.className = 'sf-ib-tip';
    deferTip.style.display = 'none';

    // 判定「用户此刻正在忙什么」。只认两类：
    //   fullscreen — 页面处于全屏（看视频/演示，重判会把全屏打断）；
    //   editing    — 焦点落在可编辑元素上（文本类 input / textarea / select / contenteditable）。
    // 刻意不把「焦点在按钮上」算作忙：否则用户点一下页面任何按钮就会被当成正在操作。
    const userBusyReason = function () {
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement ||
            document.mozFullScreenElement || document.msFullscreenElement) return 'fullscreen';
        const el = document.activeElement;
        if (el && el.nodeType === 1) {
          const tag = String(el.tagName || '').toUpperCase();
          if (tag === 'TEXTAREA' || tag === 'SELECT') return 'editing';
          if (tag === 'INPUT') {
            const type = String(el.type || '').toLowerCase();
            const notEditing = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image', 'hidden'];
            if (notEditing.indexOf(type) === -1) return 'editing';
          }
          if (el.isContentEditable) return 'editing';
        }
      } catch (e) {}
      return '';
    };

    const paintCountdown = function () {
      okBtn.textContent = SFBI('确认 ' + cdLeft + 's', 'Confirm ' + cdLeft + 's');
      okBtn.title = SFBI(
        '作废本页已缓存的旧名单，按刚同步的新名单整页重新判定（'
          + (deferUsed ? '已顺延一轮，' : '') + cdLeft + ' 秒后自动确认）',
        'Discard this page\'s cached copy of the old lists and re-check the whole page against the new ones ('
          + (deferUsed ? 'deferred once, ' : '') + 'auto-confirms in ' + cdLeft + ' s)'
      );
    };
    paintCountdown();
    cdTimer = setInterval(function () {
      if (!banner.isConnected) { clearInterval(cdTimer); cdTimer = null; return; }
      // ★ 2026-11-22（四）：页面被切到后台 → 倒计时原地冻结（不递减、不到点）。
      //   否则用户切走后 30 秒到点，仍会对一个没人看的页面跑一遍重判 —— 正是要避免的负载。
      //   切回前台后自然继续倒数，剩余秒数原样保留（不重置），不会因为切走而被无限延后。
      try { if (document.hidden) return; } catch (e) {}
      cdLeft--;
      if (cdLeft > 0) { paintCountdown(); return; }
      // 到点：忙 → 顺延一轮（只一次）；否则（或已顺延过）无条件执行
      const busy = userBusyReason();
      if (busy && deferUsed < MAX_DEFER_ROUNDS) {
        deferUsed++;
        cdLeft = AUTO_SECONDS;
        deferTip.textContent = SFBI(
          (busy === 'fullscreen'
            ? '检测到页面处于全屏，已顺延 30 秒；'
            : '检测到正在输入内容，已顺延 30 秒；')
            + '再过 ' + AUTO_SECONDS + ' 秒将自动确认并重判本页。',
          (busy === 'fullscreen'
            ? 'The page is in fullscreen, so this was deferred by 30 s; '
            : 'You are typing, so this was deferred by 30 s; ')
            + 'this page will be re-checked automatically in ' + AUTO_SECONDS + ' s.'
        );
        deferTip.style.display = '';
        paintCountdown();
        return;
      }
      clearInterval(cdTimer); cdTimer = null;
      doReanalyze();
    }, 1000);
    banner.appendChild(okBtn);

    // 次操作：只收起提示，保持当前页面结论不变（名单本身已生效，下次打开自然按新名单判）
    const noBtn = document.createElement('button');
    noBtn.type = 'button';
    noBtn.className = 'sf-ib-detail-btn';
    noBtn.textContent = SFBI('忽略', 'Dismiss');
    noBtn.title = SFBI('不重新评估，仅收起这条提示；名单已生效，刷新或下次访问时自动按新名单判定',
      'Do not re-check; just hide this notice. The lists are already active, so a refresh or the next visit will use them.');
    noBtn.addEventListener('click', function () { closeBanner(); });
    banner.appendChild(noBtn);

    // 副行：说明本次同步规模，并交代两个按钮的后果（放在按钮之后，独占一行）
    const sub = document.createElement('div');
    sub.className = 'sf-ib-sub';
    // 旧：这里重复声明 nb / nw（与函数顶部重复，属冗余）；统一用顶部那份。
    sub.textContent = subText;
    banner.appendChild(sub);
    // ★ 2026-11-22（三）：顺延说明行（默认 display:none，顺延时才显示）
    banner.appendChild(deferTip);

    ibInsertSorted(stack, banner, IB_ORDER.cloudUpdated);
    positionIntelStack(stack);
  }

  // OpenPhish 命中本地黑名单 → 横幅「OpenPhish 已将其拉黑」
  function renderOpenPhishBanner(host) {
    appendIntelBanner('sf-openphish', 'OpenPhish 已将其拉黑（' + host + ' 命中本地钓鱼黑名单）', IB_ORDER.openphish);
  }

  // PhishDestroy 命中本地黑名单 → 横幅「PhishDestroy 已将其拉黑」
  function renderPhishDestroyBanner(host) {
    appendIntelBanner('sf-phishdestroy', 'PhishDestroy 已将其拉黑（' + host + ' 命中本地钓鱼黑名单）', IB_ORDER.phishdestroy);
  }

  // HaGeZi TIF 命中本地威胁情报名单 → 横幅（与上面两条同色，文案里已标明来源）
  function renderHaGeZiBanner(host) {
    appendIntelBanner('sf-hagezi', "HaGeZi's TIF 已将其拉黑（" + host + ' 命中本地威胁情报黑名单）', IB_ORDER.hagezi);
  }

  // 两份 AdBlock 风险名单（uBlock Origin Badware risks / Dandelion Sprout Anti-Malware）：
  // 它们的定位是「有据可查的高风险站点」，不是说每个页面都已被确认挂马，所以用「判定为高风险」
  // 而不是「已将其拉黑」；配色与 TIF 完全一致（同一套青蓝），靠文案区分来源。
  const ADLIST_INFO = {
    badware: { cls: 'sf-ublock', order: IB_ORDER.badware, name: 'uBlock Origin - Badware risks' },
    dsam: { cls: 'sf-dsam', order: IB_ORDER.dsam, name: "Dandelion Sprout's Anti-Malware List" }
  };
  function renderAdListBanner(id, host) {
    const info = ADLIST_INFO[id];
    if (!info) return;
    appendIntelBanner(info.cls, info.name + ' 已将 ' + host + ' 判定为高风险站点', info.order);
  }

  // ===== 硬拦截钩子（document_start 即安装，抢在站点脚本之前） =====
  function installHardGuards() {
    if (hardGuardsInstalled) return;
    hardGuardsInstalled = true;

    // 1) window.open（站点脚本之前覆盖）
    try {
      const _open = window.open;
      window.open = function (url) {
        if (!dangerNavBlocked(url)) return _open.apply(window, arguments);
        return null;
      };
    } catch (e) {}

    // 2) HTMLAnchorElement.prototype.click
    try {
      const proto = window.HTMLAnchorElement && window.HTMLAnchorElement.prototype;
      if (proto && proto.click && !proto._sfClick) {
        const _click = proto.click;
        proto._sfClick = _click;
        proto.click = function () {
          const a = this;
          if (unblocked || isNextAllowed()) return _click.call(a);
          const href = a.getAttribute('href') || a.href || '';
          // 仅拦截真实导航（排除 javascript:/#/mailto:/tel:/about: 等非导航）
          const navHref = (href && !/^(javascript:|#|mailto:|tel:|about:)/i.test(href)) ? href : null;
          // 高置信信号(navBlock) 或 明确下载 URL 或 已被禁用(带 data-sf-blocked) 或 命中下载入口 → 拦截，
          // 堵死运行时中继取链 / 直接甩文件 / fetch→blob→a.click() 等手法
          if (navHref && (navBlock || isDownloadUrl(navHref) || (a.dataset && a.dataset.sfBlocked) || isDownloadEntry(a))) {
            if (dangerActive) {
              // 已判危：沿用原「下载已被拦截」大弹窗
              if (!NATIVE.byId('sf-overlay')) showDownloadBlocked(location.hostname, { url: navHref });
              return;
            }
            if (analyzing) {
              // 分析中：先拦下这次程序化下载，只给非阻塞提示
              showAnalyzingHint();
              return;
            }
            // ★ 2026-11-11 修复既有误报：原实现只按 URL 特征拦、不看判定结果，
            //   会把「已判安全页面」的 fetch→a.click() 下载也弹成「该站点被判定为高风险站点」。
            //   现在 safe/warn 且非 danger 时放行，交给浏览器与后台闸门正常处理。
          }
          return _click.call(a);
        };
      }
    } catch (e) {}

    // 3) location.href / replace / assign 守卫
    installLocationGuard();

    // 4) 全局点击捕获（拦截 div/button/img 等下载卡片）
    if (!document._sfClickGuard) {
      document._sfClickGuard = true;
      document.addEventListener('click', globalClickGuard, true);
    // 早期拦截：IDM 等第三方下载器常在 mousedown 阶段就把链接 URL 抢走（早于 click），
    // 故在 mousedown / pointerdown 捕获阶段即拦截，阻断其接管下载。
    document.addEventListener('mousedown', globalClickGuard, true);
    document.addEventListener('pointerdown', globalClickGuard, true);
    }
  }

  // ★ 2026-11-22（四）：「只在用户正在看的页面提示重判」的三个配件。
  //   背景：原来后台一同步就把消息广播给所有标签页，几十个页面同时挂横幅、同时倒计时重判，
  //   浏览器要同时跑几十次 analyze → 卡顿甚至无响应。改成两条互补的路径：
  //     ① 后台只发给「焦点窗口的活跃标签页」（见 background.js notifyCloudListsUpdated）；
  //     ② 本脚本在页面被切到前台（visibilitychange / focus / pageshow）时惰性自查：
  //        本页注入的名单版本比云端旧，才提示一次。
  //   ① 负责「当下正在看的那一页立刻知道」，② 负责「其它标签页等被真正看到时再说」。
  let _cloudPendingUpdate = null;     // 页面隐藏期间收到的更新，切回前台再消费
  let _cloudRevCheckedAt = 0;         // 版本自查节流时间戳
  let _cloudLazyHooked = false;

  // 真正「消费」一次更新：作废本页名单副本 → 重新注入 → 挂横幅。
  //   为什么必须先作废：本页 analyzer 的名单集合是页面加载时灌进去的，
  //   只弹横幅不换名单，用户点「确认」也还是拿旧名单重判，等于白重判。
  //   仍然不自动重判：重判会清掉本页现有的拦截/解锁状态，必须由用户显式点「确认」触发。
  function applyCloudUpdateHint(info) {
    try { _cloudListsPromise = null; ensureCloudLists(); } catch (e) {}
    try { showCloudUpdatedBanner(info || {}); } catch (e) {}
  }

  // 惰性自查：本页名单版本 vs 云端最新版本。
  //   节流 3 秒：切换标签页很频繁，而 storage.get 虽便宜，也没必要每次焦点变化都读一遍。
  const CLOUD_REV_CHECK_MIN_MS = 3000;
  function checkCloudListsRevision() {
    if (!_cloudListsLoaded) return;              // 名单还没注入完，先不动（避免误判成「本页过期」）
    const now = Date.now();
    if (now - _cloudRevCheckedAt < CLOUD_REV_CHECK_MIN_MS) return;
    _cloudRevCheckedAt = now;
    try {
      chrome.storage.local.get({ sfCloudListMeta: null, sfCloudBlack: [], sfCloudWhite: [] }, function (o) {
        void chrome.runtime.lastError;
        const m = o && o.sfCloudListMeta;
        const rev = (m && m.black && m.black.updated) || 0;
        // 云端没版本号（从未同步过），或本页已经是最新 → 无事可做，绝不再打扰用户
        if (!rev || rev <= _cloudAuthRev) return;
        // 横幅已在（说明已提示过），只需刷新副行条数，不重复提示
        applyCloudUpdateHint({
          black: (o && Array.isArray(o.sfCloudBlack)) ? o.sfCloudBlack.length : 0,
          white: (o && Array.isArray(o.sfCloudWhite)) ? o.sfCloudWhite.length : 0,
          updated: rev
        });
      });
    } catch (e) {}
  }

  function installCloudUpdateLazyWatch() {
    if (_cloudLazyHooked) return;
    _cloudLazyHooked = true;
    const wake = function () {
      try { if (document.visibilityState !== 'visible') return; } catch (e) { return; }
      // 后台明确发过、但当时页面在后台 → 优先消费那份（条数最准，且对应本次同步）
      if (_cloudPendingUpdate) {
        const info = _cloudPendingUpdate;
        _cloudPendingUpdate = null;
        applyCloudUpdateHint(info);
        return;
      }
      checkCloudListsRevision();
    };
    try { document.addEventListener('visibilitychange', wake, true); } catch (e) {}
    try { window.addEventListener('focus', wake, true); } catch (e) {}
    // bfcache 恢复：pageshow 时 visibilitychange 未必触发，补一个入口
    try { window.addEventListener('pageshow', wake, true); } catch (e) {}
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg && msg.type === 'sf-getStatus') { sendResponse(lastResult); return true; }
    if (msg && msg.type === 'sf-download-blocked') { showDownloadBlocked(location.hostname, { url: msg.url || '', fromBackground: true }); }
    if (msg && msg.type === 'sf-dl-ext-blocked') { showExtDlConfirm(location.hostname, { url: msg.url || '', filename: msg.filename || '' }); }
    if (msg && msg.type === 'sf-download-allow-failed') { showToast('⚠️ 请手动在站内点击下载，已临时放行该链接'); }
    // ★ 2026-11-23：分析期间有一个下载被暂时按住了 —— 先给个「正在检查」的回执，
    //   避免用户以为点了下载毫无反应（旧实现是静默取消，等 11s 超时后什么都不弹）。
    if (msg && msg.type === 'sf-dl-checking') {
      try {
        // ★ 2026-11-30：toast 是「文件名 + 固定句」现拼的，整串查不到词典；而文件名两侧的
        //   「」是全角中文引号，英文界面里会显得很怪。改为生成时双语。
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        showToast(SFBI(
          '⏳ 已暂停' + (nm ? ('「' + nm + '」') : '一个下载') + '，正在做安全检查（通常 1–3 秒），完成后会给出结果。',
          '⏳ Paused ' + (nm ? ('“' + nm + '”') : 'a download') + '. Running a safety check (usually 1–3 s); the result will follow.'
        ));
      } catch (e) {}
    }
    // ★ 2026-11-23：后台拦截了「没有用户手势却自己开始」的自动下载
    if (msg && msg.type === 'sf-auto-dl-blocked') {
      try {
        // ★ 2026-11-30：这条以前走词典规则，但规则写的是 `(.+?)：` —— 没有「（页面还在安全分析中）」
        //   这种插入语时，「已拦截自动下载」后面紧接「：」，`(.+?)` 至少要吃掉一个字符，整条规则
        //   压根匹配不上，于是最常见的那种情况**整句原样留中文**。改为生成时双语，不再依赖规则。
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        const fZh = nm ? ('「' + nm + '」') : '该文件';
        const fEn = nm ? ('“' + nm + '”') : 'this file';
        const isAnalysis = (msg.reason === 'analysis');
        showToast(SFBI(
          '🛑 已拦截自动下载' + (isAnalysis ? '（页面还在安全分析中）' : '') + '：' + fZh
            + ' 可能不是由你的点击触发的。如确需下载，请回到页面手动点击一次。',
          '🛑 Automatic download blocked' + (isAnalysis ? ' (this page is still being analysed)' : '') + ': ' + fEn
            + ' was probably not triggered by your click. If you really need it, go back to the page and click once manually.'
        ));
      } catch (e) {}
    }
    // ★ 2026-11-26（二）：高危下载在我们来得及暂停之前，就已被别的下载器（IDM / 迅雷 / NDM / FDM /
    //   BitComet / Ghost / ABDM）cancel + erase 接走了。后台此时**不挂确认条**，只告知一声 ——
    //   挂了也没用：条目已不在，「继续下载」只能按 URL 重放，会和下载器里那份撞成重复下载。
    if (msg && msg.type === 'sf-dl-taken-over') {
      try {
        // ★ 2026-11-27：区分「被下载器接走」和「已经下完了」——
        //   前者用户还有救（去下载器里取消），后者只能提示检查/删除。
        // ★ 2026-11-30：文件名是运行时插进来的，整句查不到词典，改为生成时双语。
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        const fZh = nm ? ('「' + nm + '」') : '该文件';
        const fEn = nm ? ('“' + nm + '”') : 'this file';
        if (msg.stage === 'complete') {
          showToast(SFBI(
            '⚠️ ' + fZh + ' 已完成下载，扩展未能拦截。请自行检查，必要时删除。',
            '⚠️ ' + fEn + ' finished downloading and the extension could not stop it. Check it yourself and delete it if needed.'
          ));
        } else {
          showToast(SFBI(
            '⚠️ ' + fZh + ' 未被拦截：请优先在下载器中取消；点击「继续下载」会重复下载相同的文件。',
            '⚠️ ' + fEn + ' was not blocked: cancel it in your download manager first; choosing “Resume” downloads the same file again.'
          ));
        }
      } catch (e) {}
    }
    // ★ 2026-11-24：高危文件「暂停 + 询问」——后台已取消本次下载，这里挂非阻塞确认条。
    //   为什么不是 toast：toast 2.6s 就消失、也没法点；这个场景必须留出「继续下载」的出口，
    //   同时把来源域名与文件名摆明，让用户自己判断是不是页面在偷推安装包。
    if (msg && msg.type === 'sf-exe-confirm') {
      try {
        showExeConfirmBar({ url: msg.url || '', host: msg.host || location.hostname, filename: msg.filename || '', reason: msg.reason || 'guard', siteFirst: !!msg.siteFirst });
      } catch (e) {}
    }
    // ★ 2026-11-23：判定为「用户意图」而放行 → 只告知、不拦截的轻提示（10s 自动关，可点「知道了」）
    if (msg && msg.type === 'sf-allow-note') {
      try {
        showAllowNote({ host: msg.host || '', filename: msg.filename || '', reason: msg.reason || '' });
      } catch (e) {}
    }
    // ★ 2026-11-22：分析期间被取消的下载不会自动恢复，明确告知用户要重新点击
    if (msg && msg.type === 'sf-held-dropped') {
      try {
        const n = Number(msg.count) || 0;
        showToast('分析已完成，刚才被拦下的 ' + n + ' 个下载已取消，不会自动重试；如仍需下载请重新点击。');
      } catch (e) {}
    }
    // ★ 2026-11-26：分析期挂起方式改为「暂停」——
    //   safe → 后台 resume 同一条下载（不再新建请求），这里只做轻提示；
    //   timeout（判不出结论）→ 保持暂停，告诉用户可以去下载栏自行恢复或删除。
    if (msg && msg.type === 'sf-held-resumed') {
      try {
        const n = Number(msg.count) || 0;
        showToast('安全检查通过，已继续刚才暂停的 ' + n + ' 个下载。');
      } catch (e) {}
    }
    if (msg && msg.type === 'sf-held-timeout') {
      try {
        const n = Number(msg.count) || 0;
        showToast('安全检查未在预期时间内完成，' + n + ' 个下载仍处于暂停状态；可在浏览器下载栏手动恢复或删除。');
      } catch (e) {}
    }
    // ★ 2026-11-20：后台跟随跳转端点后推回的「隐藏分发域」，已同时写入自动学习黑名单
    if (msg && msg.type === 'sf-resolver-hit') {
      try { showToast('🔎 已识别隐藏分发域名：' + (msg.host || '') + '，已加入下载黑名单', true); } catch (e) {}
    }
    // ★ 2026-11-24：危险页「按钮背后的载荷地址」静态嗅探结果 → 后台已写入下载黑名单，这里只告知。
    //   与解析器跟随的差异：这条完全不需要联网，地址本来就写在页面里（href / data-* / 内联脚本）。
    if (msg && msg.type === 'sf-payload-learned') {
      try {
        const hs = (msg.hosts || []).filter(Boolean).slice(0, 4);
        if (hs.length) {
          showToast('🔎 已记录 ' + hs.length + ' 个分发域名：' + hs.join(SFBI('、', ', ')) + '（已加入下载黑名单）', true);
        }
      } catch (e) {}
    }
    // ★ 2026-11-29（v1.16.16）：被拦下载的「入库」提示。
    //   路径是 cancelDownload → _dlLearn，发生在点击之后、下载项已建时（比嗅探晚，但会兜住
    //   「探测没启动 / 下载器接管导致 onCreated 不触发」的情况）。文案里点明「来自本次下载」，
    //   以免和上面两条「未点击就识别到」的提示混淆。
    if (msg && msg.type === 'sf-dl-learned') {
      try { showToast('🔎 已记录分发域名：' + (msg.host || '') + '，已加入下载黑名单（来自本次下载）', true); } catch (e) {}
    }
    // ★ 2026-11-22：云端名单同步完成 → 作废本页的旧名单副本，并挂一条「建议重判」横幅。
    //   为什么要在这里作废缓存：本页的 analyzer 名单集合是页面加载时灌进去的，
    //   只弹横幅不换名单的话，用户点「确认」也还是拿旧名单重判，等于白重判。
    //   注意这里只换名单、不自动重判 —— 重判会清掉本页现有的拦截/解锁状态，
    //   必须由用户显式点「确认（重判）」触发（自动重判的效果与代价见 README 讨论）。
    //   ★ 2026-11-22（四）：页面在后台时不再就地挂横幅 —— 只记下待处理，等它被真正
    //   看到（visibilitychange / focus）时再由 installCloudUpdateLazyWatch 消费。
    //   这样「打开了但没在看」的标签页不会产生任何横幅和重判负载。
    // 旧：if (msg && msg.type === 'sf-cloud-lists-updated') {
    // 旧：  try { _cloudListsPromise = null; ensureCloudLists(); } catch (e) {}
    // 旧：  try { showCloudUpdatedBanner(msg); } catch (e) {}
    // 旧：}
    if (msg && msg.type === 'sf-cloud-lists-updated') {
      let visible = true;
      try { visible = (document.visibilityState === 'visible'); } catch (e) { visible = true; }
      if (!visible) {
        _cloudPendingUpdate = { black: msg.black, white: msg.white, updated: msg.updated || 0 };
      } else {
        applyCloudUpdateHint(msg);
      }
    }
  });

  // ===== SPA 路由变化：pushState / replaceState / popstate 后重新起闸并重判（2026-11-11 新增）=====
  // 为什么用「轮询 + popstate」而不是包 history.pushState：
  //   内容脚本运行在隔离世界（isolated world），在这里改写 history.pushState 只影响隔离世界，
  //   改不到页面世界的同名方法 —— 页面自己调 pushState 时我们的包装根本不会执行。
  //   要真正拦住只能用 chrome.scripting 注入 MAIN world 脚本，成本和风险都高得多；
  //   而 URL 轮询只做字符串比较，700ms 一次几乎无开销。
  //   后台侧另有 webNavigation.onHistoryStateUpdated 立即 armAnalysis（零延迟起闸），
  //   所以这里的 ~1s 延迟只影响「多久出结论」，不影响「判定前下载已被拦住」。
  function _stripHash(u) {
    const i = String(u).indexOf('#');
    return i === -1 ? String(u) : String(u).slice(0, i);
  }

  function checkRouteChange() {
    try {
      const now = (typeof location !== 'undefined' && location) ? location.href : '';
      if (!now || now === lastRouteUrl) return;
      const prev = lastRouteUrl;
      lastRouteUrl = now;
      // 纯锚点变化（同文档内 #section 跳转）不重判：页内下载入口没变
      if (_stripHash(prev) === _stripHash(now)) return;
      // ★ 先给「上一路由的框架」拍快照 —— 必须赶在框架重渲染/替换之前（同步执行）
      _snapshotFramesBeforeRoute();
      // 再等新路由 DOM 稳定后才重判（原来是固定 400ms，见 scheduleRouteReanalyze 的说明）
      scheduleRouteReanalyze();
    } catch (e) {}
  }

  // ★ 2026-11-11：「换路由后 400ms 就判」改成「等 DOM 稳定（静默 220ms）再判」，上限 900ms。
  //   原因：React/Vue 换路由是异步渲染，400ms 时常常只渲染了一半 —— 链接数、下载入口数、
  //   iframe 数都还在变，于是同一个 URL 两次访问拿到不同分数（实测 Evernote /download：
  //   站内点进 61 分、直接访问 36 分）。等 DOM 静默能显著降低这种「取决于时机的判定」。
  //   安全性不受影响：后台闸门在 URL 变化瞬间就已 arm（onHistoryStateUpdated），
  //   这段时间里的下载依然被拦；这里只影响「多久出结论」。
  function scheduleRouteReanalyze() {
    if (routeSettleCancel) { try { routeSettleCancel(); } catch (e) {} routeSettleCancel = null; }
    let done = false, quiet = null, hard = null, mo = null;
    const fire = function () {
      if (done) return;
      done = true;
      routeSettleCancel = null;
      if (quiet) clearTimeout(quiet);
      if (hard) clearTimeout(hard);
      try { if (mo) mo.disconnect(); } catch (e) {}
      reanalyzeForRoute();
    };
    const bump = function () {
      if (done) return;
      if (quiet) clearTimeout(quiet);
      quiet = setTimeout(fire, 220);
    };
    hard = setTimeout(fire, 900);
    bump();
    try {
      mo = new MutationObserver(bump);
      mo.observe(document.documentElement || document, { childList: true, subtree: true });
    } catch (e) {}
    routeSettleCancel = function () {
      done = true;
      if (quiet) clearTimeout(quiet);
      if (hard) clearTimeout(hard);
      try { if (mo) mo.disconnect(); } catch (e) {}
    };
  }

  function reanalyzeForRoute() {
    routeSettleCancel = null;
    try {
      // ① 作废上一轮所有在途结论：run() 的每个 await 之后都会校验代数
      runGen++;
      // ② 清掉上一路由留在页面上的 UI（否则新路由会顶着旧路由的「危险」浮层/横幅）
      try {
        ['sf-overlay', 'sf-banner', 'sf-hint', 'sf-analyzing', 'sfIntelStack'].forEach(function (id) {
          const el = document.getElementById(id);
          if (el && el.parentNode) el.parentNode.removeChild(el);
        });
      } catch (e) {}
      warningOverlay = null;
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

  function installSpaRouteWatch() {
    if (spaHooked) return;
    spaHooked = true;
    // popstate / hashchange 是 DOM 事件，隔离世界能收到（pushState 不行，见上方说明）
    try { window.addEventListener('popstate', checkRouteChange, true); } catch (e) {}
    try { window.addEventListener('hashchange', checkRouteChange, true); } catch (e) {}
    try {
      setInterval(function () {
        if (document.hidden) return;   // 后台标签页不检测，省电
        checkRouteChange();
      }, 700);
    } catch (e) {}
  }

  // ★ 2026-11-23：把「用户真实手势」上报给后台（节流 300ms）。
  //   后台据此区分「用户点的下载」与「页面自己开始的自动下载」，见 background.js 的 checkAutoDownload。
  //   只发时间戳，不发任何页面内容；pointerdown 覆盖鼠标/触摸，keydown 覆盖键盘回车/空格。
  // ★ 2026-11-24：手势分「强 / 弱」两级上报（对应截图里的 strongGesture / weakGesture）：
  //   strong —— 点击/回车真的落在链接或按钮上（<a href> / <button> / [role=button] /
  //             [download] / 提交按钮），附带该链接的绝对 URL、主机名、文件名；
  //   weak   —— 其它一切（点空白处、普通按键、滚页面时顺手点的非链接区域）。
  //   后台只认 strong 为高危下载背书：滚一下页面、点一下空白处不再给静默下载「作证」。
  let _gestureSentAt = 0;
  const GESTURE_STRONG_SEL = 'a[href], button, [role="button"], [download], input[type="submit"], input[type="button"]';
  function _gesturePayload(ev) {
    // ★ 必须是 let：下面识别到「点在链接/按钮上」时要把它整体换成 strong。
    //   （曾误写成 const，结果赋值抛 TypeError 被 catch 吞掉，所有强手势被静默降级为弱手势。）
    let payload = { type: 'sf-gesture', strength: 'weak' };
    try {
      let el = null;
      const t = ev && ev.target;
      if (ev && ev.type === 'keydown') {
        // 键盘：以当前焦点元素为准（在链接/按钮上按回车=强），否则算弱
        const ae = document.activeElement;
        if (ae && ae.closest) el = ae.closest(GESTURE_STRONG_SEL);
      } else if (t && t.closest) {
        el = t.closest(GESTURE_STRONG_SEL);
        // ★ 很多正规站的下载按钮是 <div class="btn-download"> / <span> 而不是 <a>/<button>，
        //   只认标签会把它们判成弱手势、导致高危文件被多问一次。这里复用页面上已有的
        //   isDownloadEntry()（包含「下载」文案、download 类名、文件后缀链接等判据），
        //   向上最多找 4 层，命中就按强手势处理。注意：只提高「点对了地方」的识别率，
        //   不给「滚页面 / 点空白」开口子。
        if (!el) {
          let n = t, hop = 0;
          while (n && hop < 4) {
            try { if (n !== document.body && isDownloadEntry(n)) { el = n; break; } } catch (e) {}
            n = n.parentElement; hop++;
          }
        }
      }
      if (!el) return payload;
      let href = '';
      try { href = el.getAttribute('href') || el.getAttribute('data-href') || ''; } catch (e) {}
      // 容器型入口（div/span）本身没有 href：向上/向下找一层真正的链接
      if (!href) {
        try {
          const near = (el.closest && el.closest('a[href]')) || (el.querySelector && el.querySelector('a[href]'));
          if (near) href = near.getAttribute('href') || '';
        } catch (e) {}
      }
      let abs = '', host = '', file = '';
      if (href && !/^\s*(javascript:|#)/i.test(href)) {
        try {
          const u = new URL(href, location.href);
          abs = u.href;
          host = String(u.hostname || '').toLowerCase();
          const seg = u.pathname.split('/');
          file = String(seg[seg.length - 1] || '').toLowerCase();
        } catch (e) {}
      }
      // ★ 2026-11-23：给一个「这次点的是不是下载入口」的标记（download 属性 / 文件后缀 /
      //   isDownloadEntry 判据）。后台只在带这个标记时，才把「点击后发生的跳转」当作
      //   「用户点下载 → 跳感谢页 → 新页面自动开始下载」的意图依据；普通链接点击不算。
      let isDl = false;
      try {
        if (el.hasAttribute && el.hasAttribute('download')) isDl = true;
        if (!isDl && href && /\.(exe|msi|zip|rar|7z|dmg|pkg|apk|tar|gz)([?#]|$)/i.test(href)) isDl = true;
        if (!isDl && typeof isDownloadEntry === 'function' && isDownloadEntry(el)) isDl = true;
        if (!isDl && el.textContent && /下载|download/i.test(String(el.textContent).slice(0, 40))) isDl = true;
      } catch (e) {}
      payload = { type: 'sf-gesture', strength: 'strong', url: abs, host: host, file: file, origin: String(location.origin || ''), dl: isDl };
    } catch (e) {}
    return payload;
  }
  function installGestureBeacon() {
    const ping = function (ev) {
      // ★ 只认「真实用户产生」的事件（isTrusted）。页面脚本自己 a.click() / dispatchEvent
      //   合成的事件也会冒泡到这里，如果算作手势，流氓站只要先伪造一次点击就能给自己的
      //   静默下载"背书"（注意：这不会骗过浏览器，isTrusted 恒为 false）。
      if (ev && ev.isTrusted === false) return;
      const now = Date.now();
      if (now - _gestureSentAt < 300) return;
      _gestureSentAt = now;
      try {
        if (chrome.runtime && chrome.runtime.sendMessage) {
          const payload = _gesturePayload(ev);
          // click 之后再补一条"强"上报：pointerdown 时某些站的链接还没就位（懒加载/AJAX 换 href），
          // 而 click 时 href 已是最终值，能提高「同文件」匹配率；节流会自然合并高频点击。
          chrome.runtime.sendMessage(payload, function () {
            try { void chrome.runtime.lastError; } catch (e) {}
          });
        }
      } catch (e) {}
    };
    try { window.addEventListener('pointerdown', ping, true); } catch (e) {}
    try { window.addEventListener('click', ping, true); } catch (e) {}
    try {
      window.addEventListener('keydown', function (e) {
        if (e && (e.key === 'Enter' || e.key === ' ')) ping(e);
      }, true);
    } catch (e) {}
  }

  // 启动：document_start 时先装硬钩子（此时 body 可能未就绪，run 等 DOM）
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
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  // 兜底：极少数「DOMContentLoaded 已错过 + run 未被调用」的场景下补触发一次。
  // 用 didRun 守卫，run() 内部也自带 didRun 防重入，故绝不会触发第二次分析。
  setTimeout(() => { if (!didRun) run(); }, 2000);
})();
