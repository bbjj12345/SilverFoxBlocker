/*
 * background.js — SilverFoxBlocker 后台 service worker
 * 职责：
 *   1) 初始化默认设置
 *   2) 接收内容脚本的「检测上报」，记录「被判定为危险的标签页」(dangerTabs) 与「用户已放行的站点」(releasedHosts)
 *   3) 拦截下载：★ 只有「发起下载的页面」本身被判定为危险且用户未放行时才拦，绝不全局误拦
 *   4) 接收「离开此网站」指令，直接关闭该标签页（不再跳百度）
 * 状态保存在 chrome.storage.session，可在 service worker 重启后存活（在同一浏览器会话内有效）。
 */
'use strict';

// 5.17：background-i18n.js 已并入 bg/background-main.js（src/app/bg-i18n/），
//   不再作为经典脚本加载 —— 语言层从此和后台其余代码同一张 ESM 图。
importScripts('rules/platform.js', 'rules/iocs.js', 'rules/analyzer.js', 'rules/liststore.js', 'crypto-helper.js', 'bg/background-main.js');

// ===== 第 5 步：后台域模型 + 消息路由（bg/background-main.js 是 importScripts 最后一项）=====
// 它必须排在 rules/*.js 之后：那些是运行期全局数据源（190 KB 特征库不能打进 bundle），
// 本 bundle 的模块顶层不读任何 self.*，所以加载顺序风险为零。
const BG = self.SF_BG || {};
if (!BG.createDownloadPolicy) {
  try { console.error('[SilverFoxBlocker] 后台域模块 bg/background-main.js 未加载：下载授权与消息路由不可用，请检查打包清单。'); } catch (e) {}
}
const DL = BG.createDownloadPolicy();
const _G = DL.gesture, _A = DL.auth, _S = DL.site;
const URLX = BG.url, LIM = BG.limits;
// 5.4：标签页域工厂 + 4.2 闸门状态机工厂（装配点见本文件 414 行、860 行附近、5768 行）
const TABS = BG.TABS;
// 5.6：拦截「决策」。只给判决，不动手 —— 取消/暂停/发消息/记账仍在本文件。
const GUARD = BG.GUARD;
// 5.7：拦截「动作」。只动手，不判该不该拦；七个工厂在 _gate 装配之后接线。
const DLACT = BG.DLACT;
const createAnalysisGate = BG.createAnalysisGate;
const GESTURE_FRESH_MS = LIM.GESTURE_FRESH_MS;
const GESTURE_ANALYSIS_MS = LIM.GESTURE_ANALYSIS_MS;
let _authReady = Promise.resolve();
let _siteReady = Promise.resolve();
let _lastAuthReason = '';
// 5.2：整张消息表只在这一个路由器里登记，最后只挂一个 runtime.onMessage 监听器。
const MSG = BG.MSG;
/* ===== 5.30：定时器端口一律「包一层」再注入 =====
   消费方都是按属性调用的（`env.setTimeout(...)` / `e.clearTimeout(...)`），此时 this 就是那个
   端口对象；Chrome 的 setTimeout 挂在 WindowOrWorkerGlobalScope 上，收到普通对象当 this 会抛
   **TypeError: Illegal invocation**。5.30 之前五个本地名单全源失败就是这一条。
   包一层之后，无论按属性调用、还是先取出来再调用，this 都不会被改写。 */
const PORT_TIMEOUT = function (fn, ms) { return setTimeout(fn, ms); };
const PORT_CLEAR_TIMEOUT = function (id) { clearTimeout(id); };
const PORT_INTERVAL = function (fn, ms) { return setInterval(fn, ms); };
const PORT_CLEAR_INTERVAL = function (id) { clearInterval(id); };
const MSG_ROUTER = BG.createMessageRouter();

// ===== 宿主命名空间（P2 第 5 步：chrome.* 只允许出现在 src/platform/**）=====
// PF 就是 chrome（同一对象引用），不是包装层：包装会切断 runtime.lastError 的实时读取，
// 也会让 onMessage / onInstalled 这些事件对象失去原生语义。
// 之所以还要绕一层：让「换浏览器要改哪儿」只有一个答案（见 src/platform/browser.js 文件头）。
const PF = self.SF_PLATFORM || {};
// 平台层是整个后台唯一的宿主入口，它缺失时所有 API 都会是 undefined ——
// 那时后台会「安静地什么都不做」（不拦下载、不响应消息），排查起来毫无线索。
// 这里显式打一条 error：正常运行时永远不会出现，一旦出现就是打包漏了 rules/platform.js。
if (!PF.runtime) {
  try { console.error('[SilverFoxBlocker] 平台层 rules/platform.js 未加载：所有宿主 API 不可用，请检查打包清单。'); } catch (e) {}
}

// ★ 2026-11-30：通知文案的语言层兜底。
// ★ 5.17（2026-12-02）：语言层从经典脚本 background-i18n.js 并进了 bundle
//   （src/app/bg-i18n/index.js，端口注入 storage.sync + onChanged）。
//   importScripts 里那一项已删除，旧文件只留档（不再被加载）。
//   下面的 SFBG 名字保持不变：本文件有 100+ 处 SFBG.t(...) 调用点，
//   名字是既有事实，换实现不必换调用点。
const BGI18N = BG.createBgI18n
  ? BG.createBgI18n({
    storage: PF.storage && PF.storage.sync,
    onChanged: PF.storage && PF.storage.onChanged
  })
  : null;
// 兜底：万一 bg/background-main.js 缺这项（打包漏文件），退化成「只返回中文」，
// 通知照常弹，不会因为一个未定义变量整段抛错。
const SFBG = BGI18N || { t: function (zh) { return zh; }, lang: 'zh' };
// ★ 2026-11-30：名单更新失败原因会原样显示在设置页，必须跟随界面语言。
//   包一层是为了 SFBG.t 万一缺失时不至于把整段更新流程抛崩。
function sfErrText(zh, en) {
  try { return SFBG.t(zh, en); } catch (e) { return zh; }
}

// ===== 2027-01-01 P2：二维码本地识别（右键图片 → 本地解码 → 网盘/直链纳入本页检测） =====
// 全程本机：只读取右键的那张图片（后台 host 权限、credentials:omit），失败时回退
// 「当前标签页截图 + 内容脚本回报的图片视口矩形」裁剪解码；不上传图片或解码内容。
const QR_SCAN = BG.createQrScanner({
  fetchBlob: function (url) {
    return fetch(url, { credentials: 'omit', cache: 'force-cache' }).then(function (r) {
      if (!r || !r.ok) throw new Error('image fetch failed');
      return r.blob();
    });
  },
  decodeBlob: function (blob, cropFn) { return BG.decodeQrBlob(blob, cropFn); },
  requestRect: function (tabId, srcUrl) {
    return PF.sendTabMessage(tabId, { type: 'sf-qr-rect', srcUrl: srcUrl });
  },
  capture: function (windowId) { return PF.captureVisibleTabBlob(windowId); }
});
function qrMenuTitle() { return SFBG.t('扫描二维码（本地解码）', 'Scan QR code (local only)'); }
function qrEnsureMenu() {
  try {
    if (!PF.contextMenus || !PF.contextMenus.create) return;
    PF.contextMenus.removeAll(function () {
      try {
        PF.contextMenus.create({ id: 'sf-scan-qr', title: qrMenuTitle(), contexts: ['image'] }, function () {
          try { void PF.runtime.lastError; } catch (e) {}
        });
      } catch (e) {}
    });
  } catch (e) {}
}
function qrOnMenuClick(info, tab) {
  if (!info || info.menuItemId !== 'sf-scan-qr' || !info.srcUrl) return;
  try {
    QR_SCAN.scan(info.srcUrl, tab || {}).then(function (res) {
      if (tab && tab.id != null) {
        PF.sendTabMessage(tab.id, { type: 'sf-qr-result', result: res });
      }
    }).catch(function () {});
  } catch (e) {}
}
if (PF.contextMenus && PF.contextMenus.onClicked) {
  PF.contextMenus.onClicked.addListener(qrOnMenuClick);
}
if (PF.runtime && PF.runtime.onInstalled) {
  PF.runtime.onInstalled.addListener(function () { qrEnsureMenu(); });
}
if (PF.runtime && PF.runtime.onStartup) {
  PF.runtime.onStartup.addListener(function () { qrEnsureMenu(); });
}
if (PF.storage && PF.storage.onChanged) {
  PF.storage.onChanged.addListener(function (ch, area) {
    if (area === 'sync' && ch && ch.uiLang) qrEnsureMenu();
  });
}

// ===== 5.4 闹钟域：名字 → 处理器登记表 + 幂等调度 =====
// 下沉前 background.js 挂了 5 个 alarms.onAlarm 监听器，各自 if/else 认名字；
// 现在只有这一个，按名字查表分派。名字的统一真源是下面的 ALARM_NAMES：
// 建闹钟（ensurePeriodic / fireOnce）与接闹钟（define）都从这里取，改名字只改一行。
const ALARM_NAMES = {
  opDaily: 'sfOpenPhishDaily',     opManual: 'sfOpenPhishManual',
  pdDaily: 'sfPhishDestroyDaily',  pdManual: 'sfPhishDestroyManual',
  hgDaily: 'sfHaGeZiDaily',        hgManual: 'sfHaGeZiManual',
  adlDaily: 'sfAdlDaily',          adlManualPrefix: 'sfAdlManual_',
  // 2026-12-25：合作者官网名单（每日检查一次，内部按 15 天周期才真正抓取；手动强制）
  psDaily: 'sfPartnerSnapshotDaily', psManual: 'sfPartnerSnapshotManual',
  // 2026-12-14：暂停待确认的 30 秒期限（一次性闹钟；页面没了也要有人收尾）
  // 2026-12-29：自动上报每日批次检查（内部按 24h+抖动 / 积压闸门决定是否真的发送）
  arDaily: 'sfAutoReportDaily',
  // 2026-12-31：按 nextRunAt 精确补发的一次性闹钟（每日周期闹钟早于 nextRunAt 会一直 not-due 跳过）
  arDue: 'sfAutoReportDue',
  dlHold: 'sfDlHoldExpire'
};
const ALARM_REG = BG.ALARMS.createAlarmRegistry();
const ALARM_SCHED = BG.ALARMS.createAlarmScheduler({ alarms: PF.alarms, now: function () { return Date.now(); } });
// 2026-12-14：暂停待确认的到期记录（记录 → 到点由 _dlGuard.expireDue 收尾）。
//   放在 dl-actions 之外，是因为它要参与「SW 每次启动先 hydrate 一次」的启动补偿；
//   dl-actions 是动作工厂的装配块，不该承担启动钩子。
const _dlHold = DLACT.createHoldDeadlines({
  session: (PF.storage && PF.storage.session) || null,
  alarms: PF.alarms || null,
  now: function () { return Date.now(); },
  alarmName: ALARM_NAMES.dlHold
});
/* ★ 2026-12-15：非高危下载的本地诊断记录（storage.local.sfDlSaveProbe，最多 20 条）。
   用途：右键「图片另存为」被拦时，确认 tabId / initiator / referrer / filename / mime
   的真实取值，再决定「浏览器 UI 保存」那条通用豁免要不要开（当前只开了静态资源豁免）。
   纯旁路：不参与任何判定，删掉它拦截链一行不用改。 */
const _dlSaveProbe = DLACT.createSaveProbe({
  storage: PF.storage,
  now: function () { return Date.now(); },
  log: function (m) { try { console.log(m); } catch (e) {} }
});
// 同步顶层注册（MV3 要求监听器在第一轮事件循环里挂好）；名字在后续同一轮同步执行里
// 登记完毕，而闹钟事件只可能在脚本跑完之后到达 —— 分派时表一定已填满。
if (PF.alarms && PF.alarms.onAlarm) {
  PF.alarms.onAlarm.addListener(function (alarm) { return ALARM_REG.dispatch(alarm); });
}

// ===== 5.4 通知域：创建 / 动作 / 路由，三者彼此零 import =====
// 三个 id 前缀只在这里出现一次，作为参数注入各工厂 —— 避免上次 SF_AUTO_DUE_RATIO
// 那种「为了满足文本断言而复制出第二份真源」的错。
const NOTIFY_NS = { EXE: 'sf-exe-', UPDATE: 'sf-upd-', DANGER: 'sf-' };
const NOTIFY = BG.NOTIFY.createDesktopNotifier({
  notifications: PF.notifications, runtime: PF.runtime,
  t: function (zh, en) { return SFBG.t(zh, en); },
  now: function () { return Date.now(); },
  setTimeout: PORT_TIMEOUT, clearTimeout: PORT_CLEAR_TIMEOUT,
  EXE_PREFIX: NOTIFY_NS.EXE, DANGER_PREFIX: NOTIFY_NS.DANGER
});
const NOTIFY_ACTIONS = BG.NOTIFY.createExeNotificationActions({
  EXE_PREFIX: NOTIFY_NS.EXE,
  clear: function (nid, readLastError) { NOTIFY.clear(nid, readLastError); },
  resume: function (id, cb) { _resumeDownload(id, cb); },
  cancel: function (id) { _cancelAndErase(id); }
});
const NOTIFY_ROUTER = BG.NOTIFY.createNotificationRouter();
// 事件 × 前缀 → 处理器。下沉前是 3 个监听器（1 个 onClicked + 2 个 onButtonClicked）
// 各认各的前缀；现在每个事件只挂一个监听器，路由规则集中在这里。
NOTIFY_ROUTER.onClicked(NOTIFY_NS.UPDATE, function (nid) { sfUpdateNotifyOpen(nid); });
NOTIFY_ROUTER.onButton(NOTIFY_NS.EXE, function (nid, btnIndex) { NOTIFY_ACTIONS.button(nid, btnIndex); });
NOTIFY_ROUTER.onButton(NOTIFY_NS.UPDATE, function (nid, btnIndex) {
  if (btnIndex !== 0) return;
  sfUpdateNotifyOpen(nid);
});
if (PF.notifications && PF.notifications.onClicked) {
  PF.notifications.onClicked.addListener(function (nid) { NOTIFY_ROUTER.clicked(nid); });
}
if (PF.notifications && PF.notifications.onButtonClicked) {
  PF.notifications.onButtonClicked.addListener(function (nid, btnIndex) { NOTIFY_ROUTER.button(nid, btnIndex); });
}

// 兼容 service worker（self，无 window）与内容脚本（window 隔离世界）两种上下文：
// iocs.js / analyzer.js 已同时挂到 self 与 window。兜底 stub 防止依赖缺失时崩溃。
const SF = self.SF_ANALYZER || (typeof window !== 'undefined' ? window.SF_ANALYZER : null) || {
  classifyLink: function () { return 'other'; },
  isOfficialDomain: function () { return false; },
  detectSpoof: function () { return null; }
};

// ===== 云端名单注入（storage.local: sfCloudWhite / sfCloudBlack）=====
// 名单由设置页「关于 → 从云端更新黑/白名单」经 worker 的 /list 接口拉取后落盘。
// 后台是独立的 analyzer 实例：不注入的话，云端白名单里的站点会「页面不拦、下载却仍被拦」，
// 云端黑名单里的站点则完全拦不到下载。名单一改（storage.onChanged）立即重新注入。
// ★ 覆盖语义：storage 里存的是云端镜像，注入时必须 replace:true，先清空内存集合再灌入，
//   否则云端删掉的条目会残留到浏览器重启为止。空数组同样要注入（等于清空）。
function applyCloudLists(o) {
  try {
    if (SF.registerCloudOfficial) {
      SF.registerCloudOfficial((o && Array.isArray(o.sfCloudWhite)) ? o.sfCloudWhite : [], { replace: true });
    }
    if (SF.registerCloudBad) {
      SF.registerCloudBad((o && Array.isArray(o.sfCloudBlack)) ? o.sfCloudBlack : [], { replace: true });
    }
    // ★ 2026-11-23：云端「例外」（whitelist.json 的 exceptions）——优先级最高的放行层。
    //   与黑白名单同源同批同步，同样整体覆盖；空数组＝云端没有例外规则。
    if (SF.registerCloudException) {
      SF.registerCloudException((o && Array.isArray(o.sfCloudException)) ? o.sfCloudException : [], { replace: true });
    }
    // ★ 2026-11-12：云端「品牌词 → 正确官网」补录（whitelist.json 的 correct_sites）。
    //   仅服务拦截弹窗的「访问正确的页面」按钮，不参与放行/拦截判定；
    //   与上面两份名单的 replace 语义无关（内置表始终保留，云端只补空缺）。
    if (SF.registerCloudCorrect) {
      SF.registerCloudCorrect((o && Array.isArray(o.sfCloudCorrect)) ? o.sfCloudCorrect : []);
    }
  } catch (e) {}
}
// 云端名单的「就绪」promise。MV3 的 service worker 随时会被唤醒/回收，
// 顶层 reloadCloudLists() 是异步的（storage.get 回调），而 downloads.onCreated 可能在
// 同一个 tick 就触发，此时名单还是空的 → 冷启动后第一次下载会漏判。
// 所以把「最近一次加载」的 promise 暴露出去，判定前 await 一下（成本近乎为零：
// 平时它早已 resolve，只是在微任务里排一次队）。
let _cloudReady = Promise.resolve();
function reloadCloudLists() {
  try {
    _cloudReady = new Promise(function (resolve) {
      PF.storage.local.get({ sfCloudWhite: [], sfCloudBlack: [], sfCloudCorrect: [], sfCloudException: [] }, function (o) {
        applyCloudLists(o);
        resolve();
      });
    });
  } catch (e) { _cloudReady = Promise.resolve(); }
  return _cloudReady;
}
function cloudReady() { return _cloudReady; }
reloadCloudLists();
try {
  PF.storage.onChanged.addListener(function (ch, area) {
    if (area === 'local' && (ch.sfCloudWhite || ch.sfCloudBlack || ch.sfCloudCorrect || ch.sfCloudException || ch.sfCloudGray || ch.sfCloudCluster)) {
      reloadCloudLists();
      // ★ 2026-11-22：名单落地后广播给所有标签页 —— 已打开的页面需要「云端名单已更新，建议重判」提示
      //   （内容脚本的名单副本是页面加载时灌进去的，不广播的话用户只能靠手动刷新）。
      notifyCloudListsUpdated();
    }
  });
} catch (e) {}

// ★ 2026-11-22：云端名单变更 → 通知标签页（内容脚本据此挂「建议重判」横幅）。
//   为什么要防抖：一次同步会写 sfCloudWhite / sfCloudBlack / sfCloudCorrect 三个键，
//   onChanged 可能回调多次，合并成一条广播，避免同一页面上叠出多条一模一样的横幅。
//   为什么在后台读条数：横幅副行要写「黑 N / 白 M」，后台读一次比让每个页面各读一次便宜。
//   ★ 2026-11-22（四）：投递范围从「全部标签页」收窄为「焦点窗口的活跃标签页」。见下方说明。
// 5.1：广播去抖统一走 src/app/background/router.js（300ms 窗口语义不变）
const _cloudNotify = BG.createDebouncedBroadcast(function () {
    try {
      PF.storage.local.get({ sfCloudBlack: [], sfCloudWhite: [], sfCloudListMeta: null, sfCloudGray: null, sfCloudCluster: null }, function (o) {
        void PF.runtime.lastError;
        const nb = (o && Array.isArray(o.sfCloudBlack)) ? o.sfCloudBlack.length : 0;
        const nw = (o && Array.isArray(o.sfCloudWhite)) ? o.sfCloudWhite.length : 0;
        // ★ 2026-12-28：云端灰名单也计入横幅副行与版本号（灰名单单独同步，不写 sfCloudListMeta）
        const gs = o && o.sfCloudGray;
        const ng = (gs && Array.isArray(gs.domains)) ? gs.domains.length : 0;
        const updBlack = (o && o.sfCloudListMeta && o.sfCloudListMeta.black && o.sfCloudListMeta.black.updated) || 0;
        const updGray = (gs && typeof gs.updated === 'number') ? gs.updated : 0;
        // ★ 2026-12-31：云端聚类快照也计入横幅副行与版本号（独立存储键）
        const cs = o && o.sfCloudCluster;
        const nc = (cs && Array.isArray(cs.clusters)) ? cs.clusters.length : 0;
        const updCluster = (cs && typeof cs.updated === 'number') ? cs.updated : 0;
        // 名单版本号（= 黑名单 / 灰名单 / 聚类快照最近一次写入时间，Date.now() 数字）。
        // 内容脚本切到前台时会拿它和「自己当初注入的那份名单」比对，比这里旧才提示重判。
        const upd = Math.max(Math.max(updBlack, updGray), updCluster);
        try {
          // ★ 2026-11-22（四）：只通知「用户当前正在看的那个标签页」，不再全量广播。
          //   起因：标签页一多，一次同步会让几十个页面同时挂横幅、同时倒计时重判，
          //   后台与渲染进程排队跑 analyze → 卡顿甚至无响应。
          //   口径（用户指定）：只有「焦点窗口里的活跃标签页」算当前页面；打开了但没在看的
          //   标签页不在这里发消息 —— 它们由内容脚本自己的 visibilitychange / focus 惰性检查
          //   （installCloudUpdateLazyWatch）在被切到前台的那一刻再决定是否提示，
          //   从而做到「100% 只对正在看的页面付费」。
          //   为什么用 lastFocusedWindow 而不是 currentWindow：service worker 里没有「当前窗口」
          //   的概念，currentWindow 在后台上下文里不可靠；lastFocusedWindow 才是明确的语义。
          //   为什么必须吞 lastError：活跃标签页可能是 edge://newtab、扩展商店、PDF 阅读器等
          //   没有注入内容脚本的页面，sendMessage 会抛 "Receiving end does not exist"。
          PF.tabs.query({ active: true, lastFocusedWindow: true }, function (tabs) {
            void PF.runtime.lastError;
            (tabs || []).forEach(function (t) {
              if (t && t.id != null) {
                safeTabMsg(t.id, { type: 'sf-cloud-lists-updated', black: nb, white: nw, gray: ng, cluster: nc, updated: upd });
              }
            });
          });
        } catch (e) {}
      });
    } catch (e) {}
}, 300);
function notifyCloudListsUpdated() { _cloudNotify({}); }

// 用户在当前会话里「仍要下载」明确放行的下载 URL（避免重复拦截；SW 重启后清空，会重新询问，安全）
// ★★ 2026-11-27（四·A）：键与生命周期都收紧了。旧实现（保留备查）：
//   const allowedDownloads = new Set();
//   function addAllowedDownload(url) { if (url) allowedDownloads.add(url); }
//   三个问题（实测 2026-11-27 两个只差 Signature 的直链正好暴露了前两条）：
//     ① 键是**完整 URL** —— 对象存储直链每次都带新的 Signature / Expires，下次放行又变成新键（记不住）；
//        而同一个 URL 一旦放行，整会话内连硬黑名单都绕过（忘不掉）；
//     ② 没有时效 —— 放过一次就永久免检；
//     ③ 不区分标签页 —— A 页（正规站）放行的 URL，在 B 页（危险站）再触发也照样放过。
//   新实现：键归一为 `host + path`（丢查询串）、10 分钟 TTL、记账时绑定当时的标签页。
// ===== 5.19：「刚放行过」的短时记账 → src/app/download/allowed.js =====
// 旧实现是本文件里一个 Map + 四个函数（键归一 / 清理 / 增 / 查），约 35 行。
// 现在整段下沉为工厂：host+path 归一、10 分钟 TTL、标签页绑定、200 条上限都在模块内，
// 可以脱离 background 单测。名字保留（addAllowedDownload / isAllowedDownload），
// 调用点与三处测试锚点零改动。
// 旧实现见 .bak/20261202_2315_step5_19_shells/background.js 的 242-276 行。
const ALLOWED_BOOK = BG.DLACT.createAllowedBook({
  ttlMs: 10 * 60 * 1000,
  maxEntries: 200,
  now: function () { return Date.now(); }
});
const _allowedDlKey = ALLOWED_BOOK.keyOf;
const addAllowedDownload = ALLOWED_BOOK.add;
const isAllowedDownload = ALLOWED_BOOK.has;
// 安全地向内容脚本发消息：显式消费 chrome.runtime.lastError，避免「Receiving end does not exist」/
// 「上下文不全」等未捕获异步错误在 Edge/Chrome 控制台刷屏（try/catch 无法捕获异步 lastError）。
// 5.7：实现下沉 src/app/download/notify.js（消息形状集中在那里），此处只转发。
// ★ 5.19：这一层**不能**改成 `const safeTabMsg = _dlActions 的 tabMsg` ——
//   _dlActions 表在本文件后半段才装配（719 行附近的四段装配），顶层立即取值会撞 TDZ。
//   凡是指向 _dlActions / _gate 的壳都必须保持函数包装（调用时才求值），
//   指向 _A / _G / _S / URLX 的壳才可以退化成别名。这条已写进 tools/shell-map.js 的判据。
function safeTabMsg(tabId, msg) { return _dlActions.tabMsg(tabId, msg); }

// ===== 用户手势（User Gesture）追踪 + 自动下载拦截（2026-11-23，2026-11-24 重写）=====
// 旧实现（2026-11-23，保留在下面注释里备查）只记一个**全局时间戳**，任何 pointerdown /
//   Enter / Space 都算「用户主动」，由此留下三个口子：
//   ① 「滚动背书」：用户只是滚了一下页面 / 点了下空白处，随后 4s 内页面自己的静默下载就被判成
//      「用户主动」，直接放行；
//   ② 「跨标签污染」：时间戳全局共享，在 A 标签页点两下，也能给 B 标签页的静默下载背书；
//   ③ 「白名单豁免」：可信下载源 / 官方域名 / 自定义白名单直接跳过判定 —— 而灰产恰恰在滥用
//      「整站信任」：华军软件园这类大站本身在信任名单里，页面挂机十几秒（远超分析窗口）后
//      静默推 360 安全卫士安装包，旧规则一律放行。
// 新实现（对应截图里的「强手势 / 白名单降级」策略）：
//   · 手势分两级：strong（点击落在 <a>/<button>/[role=button]/[download]/文件后缀链接上，
//     带上该链接的绝对 URL 与主机名）与 weak（其余点击、普通按键）。**只有 strong 能为高危
//     文件背书**；weak 只用于非高危文件的旧规则，不再给任何自动下载开绿灯；
//   · 强手势按「指向的链接」与下载 URL / 主机 / 文件名做关联，而不是只看时间差：
//     同主机或同文件 10s 内有效，任意强手势 2.5s 内视为该次点击的直接后果；
//   · 高危文件（exec / archive / cloud）**不再享受任何白名单豁免**：拿不到强手势证据就
//     「暂停 + 询问」（confirmHighRiskDownload），与主机是否可信无关。
// 强手势为什么仍保留一个「全局」维度：点「下载」后新开标签再落盘是常见合规范式，新标签天然
//   没有手势；但那个窗口被压到 2.5s，且必须真的点在链接/按钮上，靠滚页面拿不到。
// ===== 4.2 用户手势模型 → src/domain/download/gesture.js =====
// 旧实现（手势分两级的原因、2026-11-23 的三条实测、2026-11-24 重写记录）完整保留在
//   .bak/20261201_1415_step5_split/background.js 的 193~266 行；此处只做转发。
// 领域模型不写存储、不打日志：note() 之后要不要落盘，由编排层（_authPersist）决定。
function _fileOfUrl(u) { return URLX.fileOfUrl(u); }
function noteUserGesture(strength, info, tabId) {
  if (_G.note(strength, info, tabId)) _authPersist();
}
function _hasGesture(winMs) { return _G.hasWeak(winMs); }
function _hasStrongGesture(winMs) { return _G.hasStrong(winMs); }
function _strongEvidence(item) { return _G.evidence(item.url); }

// ===== 下载授权模型（2026-11-23「最终最终方案」）=====
// 目标：高危下载**每页第一次必须有人工意图**，不能靠「主机在不在白名单」来猜。
// 四条规则（按优先级，见 _authDecide）：
//   ① 本页已授权（用户在本页点过「继续下载」/ 之前确认过）→ 直接放行；
//   ② 强手势匹配：存在未消费的强手势，且其 origin 与 item.initiator 完全一致（2.5s 内）
//      → 放行并把该手势标记 consumed（一次性，避免「一次点击连环下载」）；
//      分卷压缩包的补偿：消费后 500ms 内、同 origin 的后续下载最多再放行 3 个；
//   ③ 子标签继承：新标签（openerTabId）的父标签有授权，且子页 origin 与父页一致
//      （或子页还是 about:blank）→ 继承授权；
//   ④ 其余（静默下载 / 来源为空 / 无手势 / 无授权）→ cancel + 弹确认条，用户点「允许」才重下。
// 存储：浏览器重启/后台休眠会清空内存，故权威副本放 chrome.storage.session（关浏览器即失效），
//   内存里只做同步镜像（downloads.onCreated 需要同步判断，不能等异步回读）。
// 生命周期：页面导航（tabs.onUpdated → loading）立刻撤销该 tab 的授权 = 「刷新即失忆」。
// ===== 4.2 下载授权模型 → src/domain/download/auth-model.js =====
// 四条优先规则（本页授权 / 强手势 / 跳转意图 / 子标签继承）全在领域层，编排层只负责
//   「消费手势、打日志、落盘」。旧实现完整保留在备份的 268~377 行。
// ===== 5.19：授权 + 手势的会话持久化 → src/app/download/auth-store.js =====
// _authHydrate / _authPersist / _authGrant / _authRevoke 与两个 timer 全部搬走；
// storage.session 的读写、120ms 防抖、三个存储键名现在只有模块里一份。
// 判定仍在 domain（_A / _G），这里只提供「动作 + 落盘」——所以调用点与测试锚点不改名。
const _originOfUrl = URLX.originOfUrl;
const AUTH_STORE = BG.DLACT.createAuthStore({
  session: PF.storage && PF.storage.session,
  auth: _A,
  gesture: _G,
  limits: LIM,
  setTimeout: PORT_TIMEOUT
});
const _authHydrate = AUTH_STORE.hydrate;
const _authPersist = AUTH_STORE.persist;
const _authGrant = AUTH_STORE.grant;
const _authRevoke = AUTH_STORE.revoke;
function _markAuthPass(item) { AUTH_STORE.markPass(item.id); }
// ===== 「每站首次确认」（2026-11-23）=====
// 为什么需要它：上面 ②～③ 这些「用户意图」规则证明的只是「用户确实点了页面上的某个东西」，
//   而流氓站（高速下载站 / 假下载按钮）正是靠伪造一个「下载」样式的按钮骗取这一次点击，
//   点击之后静默下发 exe，规则②会把它当成用户主动下载直接放行 —— 实测四个杀软官网与
//   「点一下就开始下」的钓鱼站，在这条链路上无法区分。
// 做法：按「站点注册域」记一份「已确认下载可执行文件」的名单（chrome.storage.local，跨会话保留）。
//   某站**第一次**下载高危文件时，无论有没有点击、是不是同一标签，都先暂停并询问一次；
//   用户点「继续下载」后该站入名单，此后回到原有规则（不再重复询问）。
// 优先级：高于 ①②②b②c②d③ 全部「用户意图」放行规则（否则等于没生效），
//   但**低于**硬黑名单（黑名单命中直接拦，不给「是否允许」的选择）。
// ===== 4.2 每站首次确认 → src/domain/download/site-first.js =====
// 注册表只回答「这个站点键见过没有」；键怎么算（来源页注册域 / 标签地址表）留在编排层，
// 因为那三样输入属于别的域。旧实现完整保留在备份的 378~461 行。
function _siteKeyOfHost(host) {
  const h = String(host || '').toLowerCase().trim();
  if (!h) return '';
  try { const r = _regDomain(h); if (r) return r; } catch (e) {}
  return h;
}
function _siteKeyOfItem(item) {
  // ① 来源页（initiator / referrer / 本标签的顶级导航）优先 —— 那才是「用户所在的站」
  let h = '';
  try { h = downloadSourceHost(item) || ''; } catch (e) {}
  // ② 拿不到时退回「该下载归到的标签页」当前地址
  if (!h) {
    try {
      const t = _dlUiTab(item);
      if (t != null && t >= 0 && lastTopUrl[t]) h = parseHost(lastTopUrl[t]);
    } catch (e) {}
  }
  // ★★ 2026-11-27（二）：**不再**退回载荷主机。来源拿不到就返回空 → 不记账 → 每次问一次。
  if (!h) return '';
  return _siteKeyOfHost(h);
}
// ===== 5.19：每站首次确认的持久化 → src/app/download/site-first-store.js =====
// 键名（sfSiteFirstSeen）、storage.local 读写、300ms 防抖搬进模块；
// 「站点键怎么算」仍留在上面（_siteKeyOfItem 要跨域取来源页，属编排，不是存储）。
// 与授权（storage.session）的区别：这是「这台机器确认过」，要跨浏览器重启保留。
const SITE_FIRST = BG.DLACT.createSiteFirstStore({
  local: PF.storage && PF.storage.local,
  siteFirst: _S,
  setTimeout: PORT_TIMEOUT
});
const _siteSeen = SITE_FIRST.seen;
const _siteMark = SITE_FIRST.mark;
const _siteHydrate = SITE_FIRST.hydrate;
try { _siteReady = _siteHydrate(); } catch (e) { }

// ===== 4.2 授权判定编排（判定本身在 auth-model.js）=====
// 领域层只回报「该消费第几个手势 / 命中原因」，三件副作用全在这里做，
//   不散落到两个模块里：consume、日志、落盘。
function _authDecide(item, tabId) {
  const r = _A.decide({
    tid: tabId,
    initiator: item.initiator,
    referrer: item.referrer,
    url: item.url,
    pageUrl: lastTopUrl[(tabId != null && tabId >= 0) ? tabId : -1] || '',
    gestures: _G.list()
  });
  if (r.consumeIndex >= 0) {
    _G.consume(r.consumeIndex);
    _authPersist();
  }
  if (r.reason === 'navlink') {
    console.log('[auto-dl] 跳转携带意图放行（' + (r.evidence === 'host' ? 'host' : 'url') + '）：' + item.url);
  }
  if (r.reason === 'navintent') {
    console.log('[auto-dl] 跳转下载意图放行：' + item.url);
  }
  // 原 ②c 对每次「只有文件名命中」都留一条痕；领域层只计数，这里按次数回放。
  const hits = _A.takeFileOnlyHits();
  for (let i = 0; i < hits.count; i++) {
    console.log('[auto-dl] 仅文件名命中，不足以放行：' + hits.file + ' / ' + item.url);
  }
  // ③ 子标签继承在领域层内部调了 grant()，旧实现那里会落盘，补齐这一下。
  if (r.reason === 'opener') _authPersist();
  _lastAuthReason = r.reason;
  return r.verdict;
}
// 高危下载的「硬黑名单」判定：命中就必须硬拦，不能给用户「是否允许」的选择
function _isHardBadDownload(item, settings) {
  try {
    const host = parseHost(item.url);
    const srcHost = downloadSourceHost(item);
    // 旧（2026-11-09 定版）：任意黑名单命中即硬拦，没有「例外」这一层。
    /*
    if (isCloudBadHost(host) || isCloudBadUrl(item.url)) return true;
    if (srcHost && (isCloudBadHost(srcHost) || isCloudBadUrl(downloadSourceUrl(item)))) return true;
    if (isBuiltinBadHost(host)) return true;
    if (srcHost && isBuiltinBadHost(srcHost)) return true;
    if (settings && hostMatch(host, settings.customBadDomains)) return true;
    if (settings && srcHost && hostMatch(srcHost, settings.customBadDomains)) return true;
    */
    // 新（2026-11-23）：逐主机按「例外优先矩阵」判定 —— 命中例外的那一侧直接跳过黑名单，
    //   另一侧仍独立判定（例外不该连带豁免另一个主机名）。
    const srcUrl = downloadSourceUrl(item);
    if (_dlListTier(host, item.url, settings) === 'bad') return true;
    if (srcHost && _dlListTier(srcHost, srcUrl, settings) === 'bad') return true;
    if (isKnownBadFilename(item.filename) || isKnownBadFilename(item.url)) return true;
    if (dlBlacklistHas(host)) return true;
  } catch (e) {}
  return false;
}
// 后台启动即预热（downloads.onCreated 里同步判断要用）
try { _authReady = _authHydrate(); } catch (e) { }

// ===== 5.4 授权生命周期 → src/app/tabs/auth-lifecycle.js =====
// 三个监听器（onUpdated 撤销 / onRemoved 清空+落盘 / onCreated 记 opener）由 app 工厂注册；
// 判定全在 _A（领域层 auth-model），本处不写任何授权规则。旧实现完整保留在
// .bak/20261201_1456_step5_4_download_tabs/background.js 的 414-439 行。
TABS.createAuthLifecycle({
  PF: PF,
  onNavigate: _authRevoke,                       // 撤销授权（_authRevoke 内含「有变更才落盘」）
  onClose: function (tabId) {
    try { _A.forgetTab(tabId); } catch (e) {}
    _authPersist();
  },
  onOpen: function (t) {
    if (t && t.id != null && t.openerTabId != null) _A.setOpener(t.id, t.openerTabId);
  }
}).install();
// 4.2：闸门状态机 → src/domain/download/analysis-gate.js（旧实现见备份 440-445 行）
function _anyAnalyzingTab() { return _gate.anyAnalyzingTab(); }
// ★ 2026-11-23：取消 + 稍后擦除。
//   两个坑：
//   ① chrome.downloads.erase 的签名是 erase(DownloadQuery) —— 直接传数字 id 会同步抛
//      「No matching signature」TypeError（老代码那种写法一直在静默失败，所以下载栏总留
//      「已中断」残影）。必须传 { id: n }。
//   ② 条目还在取消中时 erase 会报 Invalid download state，故延迟 + 失败重试。
function _cancelAndErase(id) { return _dlActions.cancelAndErase(id); }
// ★★ 2026-11-26：把「取消 + 重下」改成「暂停 + 继续」
//   旧做法：命中闸门就 cancel + erase；用户点「继续下载」时由后台 chrome.downloads.download()
//   重新发一次请求。实测三个问题（对照本机 IDM Integration Module 6.43.18 源码）：
//     ① 重新发起的是「扩展发起的下载」，没有 mousedown→mouseup→click 这一串页面事件。
//        IDM 的内容脚本挂在 window 捕获阶段，只把这串事件上报给原生进程；它的
//        downloads.onCreated 兜底又被「开关 + 2~4 小时节流」双重限制。
//        ⇒ IDM 两头都收不到信号，浏览器自己下完，IDM 全程无反应。
//     ② 重新发起丢掉原请求的 Referer / Cookie，需要站内鉴权的直链直接 403。
//     ③ 我们先 cancel + erase，IDM 若已 pause 住同一条，接管会静默失败（它手里的记录指向已消失的条目）。
//   新做法：downloads.pause() 挂住**同一条**下载（条目保留在下载栏，显示「已暂停」），
//   用户点「继续下载」→ downloads.resume() 让同一个请求继续跑：不新建请求、不丢鉴权上下文，
//   也不会和 IDM 的 pause→cancel 流程互相破坏。
//   失败回落：pause 只对「进行中且未暂停」的下载有效。失败时先**看状态**再决定 ——
//   若它已经被暂停（很可能是 IDM 刚 pause 住、正准备交给原生接管），绝不能 cancel，
//   否则就又回到「毁掉下载器接管」的老问题上；只有「仍在下载却停不住」才强制取消。
// ★ 2026-11-26（二）：暂停失败后的「要不要强停」逻辑已并入 _pauseDownload 的状态判定，
//   本函数目前没有调用点（保留备回滚）。
function _forceStopIfRunning(id) {
  try {
    PF.downloads.search({ id: id }, function (items) {
      const it = items && items[0];
      if (!it) return;
      if (it.paused || it.state !== 'in_progress') return;   // 已暂停 / 已中断 / 已完成：不动
      _cancelAndErase(id);
    });
  } catch (e) {}
}
// ★ 2026-11-26（二）：改为回调式 —— cb(ok) 里的 ok 表示「这条下载现在确实处在暂停态」。
//   为什么需要这个结果：别的下载器（NDM/FDM/迅雷/BitComet/Ghost/ABDM）在 onCreated 里直接
//   cancel+erase 就把下载接走了，我们的 pause 会失败、条目也没了。旧代码不管结果一律弹
//   「已暂停，继续下载 / 保持拦截」——用户点「继续下载」时 resume 找不到条目，只能按 URL 重放，
//   于是和下载器里那份撞成**重复下载**。现在把结果交给调用方，条目没了就不弹确认条。
function _pauseDownload(id, cb) { return _dlActions.pause(id, cb); }
// 继续一条被我们暂停的下载。回调 ok=true 表示「现在它已经在跑」或「本来就是跑着的」；
// 找不到 / 已 complete / 已被 cancel（例如 IDM 接管后又取消）→ ok=false，调用方走兜底。
function _resumeDownload(id, cb) { return _dlActions.resume(id, cb); }
// 计一次「拦截下载」（三个拦截路径共用）
function _bumpBlockStatOnce() { return _dlActions.bumpBlockStatOnce(); }
// 解析「这条下载该在哪个标签页里提示」
//   onCreated 的 tabId 常为 -1（meta refresh、服务端强推、window.open），此时依次用
//   来源页反查 → referrer/initiator 主机名反查 → 最近顶级导航主机名反查。
function _dlUiTab(item) {
  if (item.tabId != null && item.tabId >= 0) return item.tabId;
  try { const t = _analyzingTabBySource(item); if (t != null && t >= 0) return t; } catch (e) {}
  const h = downloadSourceHost(item);
  if (h) {
    for (const id in lastTopUrl) {
      try { if (parseHost(lastTopUrl[id]) === h) return Number(id); } catch (e) {}
    }
  }
  return null;
}
// 拦截一次自动下载：取消 + 擦除（不留「已取消」残影）+ 告知页面 + 计一次「拦截下载」
function blockAutoDownload(item, tabId, reason) { return _dlActions.blockAutoDownload(item, tabId, reason); }
// 2026-12-14：暂停确认条 30 秒到点 → 真的取消这条下载（取消/复查/计数/提示都在 app/download/expire.js）
//   返回 { ok } 供消息回执；pending 是按标签页存的，tabId 由调用方补上。
function expireHeldDownload(pending, tabId) {
  if (!pending || pending.id == null) return { ok: false, reason: 'no_pending' };
  const rec = {
    id: pending.id,
    tabId: (tabId != null ? tabId : null),
    host: pending.host || '', filename: pending.filename || '', url: pending.url || ''
  };
  const started = _dlActions.expireHeld(rec);
  return { ok: !!started };
}
// ★ 2026-11-24：高危文件「暂停 + 询问」。
//   与 blockAutoDownload 的区别：不是一刀切拦死，而是「暂停本次下载 + 在页面上挂一条
//   **非阻塞**确认条」（来自[域名]的[文件]已暂停，继续下载 / 保持拦截）。
//   ★ 2026-11-26：由「取消」改为「暂停」—— 用户点「继续下载」时 resume 同一条下载，
//     而不是由后台用 URL 重新发一次请求（理由见 _pauseDownload 注释）。
//   为什么要给出口：华军软件园这类大站本身在信任名单里，用户也可能是真的要下某个软件；
//   一味静默拦截会把正常下载也误杀。但「高危文件必须过一次人工确认」这条，
//   对任何主机都成立 —— 灰产利用的正是「整站信任」，所以这里刻意不看白名单。
function confirmHighRiskDownload(item, tabId, reason, siteKey) {
  return _dlActions.confirmHighRiskDownload(item, tabId, reason, siteKey);
}
// ★ 2026-11-26：系统通知按钮 → 恢复 / 取消那条被暂停的下载（通知兜底路径的出口）。
// 5.4：id 解析 + resume/cancel 下沉 src/app/notify/actions.js，路由注册在文件顶部的
//   NOTIFY_ROUTER（onButton(NOTIFY_NS.EXE)）—— 编解码共用同一个前缀，改格式只改一处。
// 返回 true 表示已经拦截（调用方直接 return）
function checkAutoDownload(item, settings, tabId) {
  // ===== 5.6 拦截决策 → src/domain/download/auto-guard.js =====
  // 这里只做三件事：算事实、拿判决、执行判决。判定顺序（其它扩展 / 非高危 / 硬黑名单 /
  //   首站确认 / 授权 / 每页首次）全在领域层，是一张可单测的表。
  // 旧实现完整保留在 .bak/20261202_0000_step5_6_guard/background.js 的 712-790 行。
  try {
    // 页面 JS 触发的下载在 onCreated 里 tabId 常常是 undefined、initiator 也是空
    //   （实测 a.click() / 动态 <a> 都是这样）。若只认 item.tabId，「本页已授权」永远查不到，
    //   用户确认过一次还会被反复询问。这里退化为：分析态反查 → 来源主机反查最近标签页。
    let dlTab = (tabId != null && tabId >= 0) ? tabId : _analyzingTabBySource(item);
    if (dlTab == null || dlTab < 0) dlTab = _dlUiTab(item);
    const analyzing = (dlTab != null && dlTab >= 0)
      ? (analysisState[dlTab] === 'analyzing')
      : (settings.enabledGlobal && !!_anyAnalyzingTab());

    // 采事实：全部是内存查表，无副作用，所以可以一次算齐
    // ★ 2026-12-15：highRisk 只算一次 —— assetSave 依赖它（高危永远不走静态资源豁免）
    // ★ 2026-12-27（DEVELOP5 P1）：文件名信号 —— BiDi 控制字符（强，直接押住确认）与诱饵词（影子观测）。
    //   文件名优先取 item.filename（服务端定的最终名），缺失时退回 URL 末段。
    const _dlNameRaw = item.filename || URLX.fileOfUrl(item.url) || '';
    const _bidiName = !!(URLX.hasBidiControl && URLX.hasBidiControl(_dlNameRaw));
    const _lureName = !!(URLX.isLureFilename && URLX.isLureFilename(_dlNameRaw, (self.SF_IOCS && self.SF_IOCS.LURE_THEMES) || []));
    const _highRisk = isHighRiskFile(item.url, item) || _bidiName;
    const facts = {
      // 其它扩展（迅雷 / IDM 等）发起的下载交给 onCreated 里专门的分支，这里不抢判定
      byExtensionOther: !!item.byExtensionId && item.byExtensionId !== PF.runtime.id,
      // ★ 2026-11-27（四·F）：把 item 传进去 —— blob:/data: 下载只能靠 mime / 文件名判类型
      highRisk: _highRisk,
      bidiName: _bidiName,
      /* 2026-12-15：图片/音视频/字体这类低危静态资源 → 不参与「无手势」判定。
         判据在 domain/download/url.js 的 isLowRiskAsset（文件名优先、mime/URL 兜底），
         这里只负责「先排除高危」再问它 —— 判定口径不在编排层复制第二份。 */
      assetSave: !_highRisk && !!(URLX.isLowRiskAsset && URLX.isLowRiskAsset(item)),
      enabledGlobal: !!settings.enabledGlobal,
      autoDownloadGuard: !!settings.autoDownloadGuard,
      analyzing: analyzing,
      strongGesture: _hasStrongGesture(GESTURE_ANALYSIS_MS),
      gesture: _hasGesture(GESTURE_FRESH_MS),
      blProtected: _dlBlProtected(parseHost(item.url), settings),
      hardBad: _isHardBadDownload(item, settings),
      siteKey: _siteKeyOfItem(item),
      siteSeen: false
    };
    facts.siteSeen = facts.siteKey ? _siteSeen(facts.siteKey) : false;

    let v = GUARD.judgeAutoDownload(facts);
    // 授权判定有副作用（消费手势 / 落盘 / 记 lastReason），只有真走到这一步才算 ——
    //   所以领域层先回报 needAuth，由这里补上事实再判一次（与主链的 defer 同一套做法）。
    if (v.action === GUARD.AUTO_ACTION.NEED_AUTH) {
      facts.authVerdict = _authDecide(item, dlTab);
      v = GUARD.judgeAutoDownload(facts);
    }

    /* ★ 2026-12-15：非高危下载的字段快照 + 判决（本地，最多 20 条，同 URL 60 秒一条）。
       只写诊断，不改变下面任何动作顺序；highRisk 的记录价值为零，模块内部会直接跳过。 */
    try {
      _dlSaveProbe.note({
        url: item.url,
        host: parseHost(item.url),
        filename: item.filename || '',
        mime: item.mime || '',
        tabId: (item.tabId != null) ? item.tabId : -1,
        initiator: item.initiator || '',
        referrer: item.referrer || '',
        byExtensionId: item.byExtensionId || '',
        bidiName: _bidiName,
        lureName: _lureName,
        nameSignal: !!(_bidiName || _lureName),
        highRisk: facts.highRisk,
        assetSave: facts.assetSave,
        gesture: facts.gesture,
        strongGesture: facts.strongGesture,
        analyzing: facts.analyzing,
        blProtected: facts.blProtected,
        action: v.action,
        reason: v.reason
      });
    } catch (e) {}

    if (v.action === GUARD.AUTO_ACTION.BLOCK) {
      blockAutoDownload(item, (dlTab != null ? dlTab : _anyAnalyzingTab()), v.reason);
      return true;
    }
    if (v.action === GUARD.AUTO_ACTION.CONFIRM) {
      // 首站确认在 reason 上分不出来（analyzing 时也是 analysis），用判决里的标记
      if (v.siteFirst) {
        console.log('[auto-dl] 该站首次下载可执行文件，先确认一次：' + v.siteKey + ' / ' + item.url);
      }
      confirmHighRiskDownload(item, (dlTab != null ? dlTab : _dlUiTab(item)), v.reason, v.siteKey);
      return true;
    }
    if (v.action === GUARD.AUTO_ACTION.AUTH_ALLOW) {
      console.log('[auto-dl] 授权放行高危下载（' + (_lastAuthReason || '') + '）：' + item.url);
      _markAuthPass(item);   // 让后面的「分析闸门」不要再次静默取消它
      // ★ 2026-11-23（放行轻提示）：只告知、不拦截。页面已授权（lastReason='page'）时不弹，
      //   避免「确认过一次后每次下载都弹一条」。
      _notifyAuthAllow(item, dlTab, _lastAuthReason);
      return false;
    }
    return false;
  } catch (e) {}
  return false;
}

// 「放行轻提示」（2026-11-23）：判定为「用户意图」而**放行**时，给页面一条只告知、不拦截的提示。
// 目的：让用户知道「扩展看见了这次下载、认为是你点的」，而不是 silently 放进去了 —— 这样
//   一旦放行是误判（流氓站骗到一次点击），用户至少有机会发现并去下载器里取消。
// 不弹的情况：lastReason 为空 / 'page'（本页已由用户确认过，逐条弹会变成骚扰）。
function _notifyAuthAllow(item, tabId, reason) { return _dlActions.notifyAuthAllow(item, tabId, reason); }

// 临时放行某标签页的全部下载（秒级窗口）。用于内容脚本无法提取到具体下载 URL 的
// 场景（如 JS 触发 / 表单提交下载）：用户点了「仍要下载」但不知道会下到哪个 URL，
// 此时让后台在窗口期内对该标签发起的下载一律放行，避免被再次静默拦截。
const tempAllowedTabs = {}; // tabId -> 过期时间戳(ms)
function isTabTempAllowed(tabId) {
  if (tabId == null || tabId < 0) return false;
  const exp = tempAllowedTabs[tabId];
  if (!exp) return false;
  if (exp > Date.now()) return true;
  delete tempAllowedTabs[tabId]; // 顺手清理过期项
  return false;
}

// 记录每个标签页最近一次「顶级导航」的 URL，用于检测「危险站 → 跳转新站」的银狐跳转链
const lastTopUrl = {};
// 记录每个标签页「本次导航前的上一跳」页面 URL（用于下载来源归属回退：
// 当跳转下载的 referrer/initiator 为空时，用上一跳页面定位真实来源，避免秒跳下载漏归）
const prevTopUrl = {};
// 记录每次顶级导航「提交完成」的时间戳，用于识别「点进即下载 / 服务端强制下载」的自动下载竞速
const navCommitTime = {};
// ★ 2026-12-27：按 tab 的顶级导航短链（纯内存，最多 5 跳 / 60s，影子 B7 观测用）。
//   只记主机 + 时间戳，不落盘、不上送、不参与评分；模块缺失时回落为空桩（静默）。
const BEHAVIOR_CHAIN = (BG.BEHAVIOR_CHAIN && typeof BG.BEHAVIOR_CHAIN.createBehaviorChain === 'function')
  ? BG.BEHAVIOR_CHAIN.createBehaviorChain({ now: function () { return Date.now(); } })
  : { push: function () {}, get: function () { return []; }, clear: function () {} };
// ★ 2026-11-27（三·C）：每个标签页最后一次判定等级（safe / warn / danger）。
//   为什么要单独记：`dangerTabs` 只记 danger，`analysisState` 把 warn 和 safe 都归成 'safe'，
//   于是「判 warn 的页 + 共享对象存储上的高危载荷」这种组合在后台完全看不见 —— 正是它的盲区。
//   只做内存映射，不落盘（判定本来就随页面生命周期作废）。
const lastVerdictLevel = {};
// 自动下载判定窗口：页面提交后该时间窗内发起的高危文件下载，视为「自动下载」而非用户手动点击
const AUTO_WINDOW_MS = 1500;

// ============================================================================
// 原作者的云端官网库已于 2026-11-01 完整移除
// ----------------------------------------------------------------------------
// 原实现：从 https://site-directory-cache.pages.dev/official-domains.json 拉取整库。
// 实测：3.94 MB / 250,603 条 / Tranco Top-1M 衍生的「热门站点」清单，
//       语义是「该域名足够主流，不按仿冒站处理」，并非人工审核的软件官网表。
// 移除原因：源由第三方控制且无签名校验（命中即撤销告警，存在漏放风险）；
//           本 fork 已移除 unlimitedStorage，该库会吃掉 10MB 配额的约 40%；
//           SW 每次唤醒需重建 25 万条 Set；且设置页无对应 UI，属静默运行。
// 替代方案：见本文件下方「我的云端库」模板（已注释，启用步骤写在模板头部）。
// 备份位置：.bak_20261101010207_remove-cloud/
// ============================================================================

// 分析闸门：标签页「检测未出结果前默认拒绝下载」的状态机
//   analyzing = 已加载、内容脚本尚未回传判定 → 该标签全部下载先取消挂起
//   safe      = 已判定安全 → 挂起下载静默重下，后续下载直接放行
//   danger    = 已判定危险 → 挂起下载保持取消并弹警告，后续下载按危险拦截
const analysisState = {};
const heldDownloads = {};       // tabId -> [{id,url,filename}]
const reissuedUrls = new Set(); // 判安后已静默重下的 URL，避免 onCreated 二次闸控
const analysisTimers = {};      // tabId -> 超时兜底句柄
// ★ 2026-11-11 超时重定（原 4000 太短）：
//   内容侧分析要跑 ICP / RDAP / 情报 enrichment，实测常 3–9 秒；后台闸门原先 4 秒就「失效开放」，
//   而内容侧的兜底是 6 秒 —— 也就是说第 4 秒下载已经被静默重下、第 6 秒才判出危险，文件早已落盘。
//   现在：内容侧名义分析预算 10s（横幅文案同步）、硬兜底 12s；后台 11s，
//   始终比内容侧多 1s，保证「判定先到、失效开放后到」，两侧不会互相抢跑。
const ANALYSIS_TIMEOUT_MS = 11000;

// ===== 4.2 闸门状态机装配（single source 状态对象在 851-854，注入工厂）=====
// 状态对象与 lastTopUrl 仍由编排层持有；副作用（消息/入库/暂停/恢复/取消/重下/timer）
// 全部端口注入。删掉 domain/analysis-gate.js，本处只是少这一次 createAnalysisGate 调用。
const _gate = createAnalysisGate({
  state: { analysisState: analysisState, heldDownloads: heldDownloads,
           reissuedUrls: reissuedUrls, analysisTimers: analysisTimers },
  lastTopUrl: lastTopUrl,
  parseHost: parseHost,
  safeTabMsg: safeTabMsg,
  dlLearn: _dlLearn,
  pauseDownload: _pauseDownload,
  resumeDownload: _resumeDownload,
  cancelAndErase: _cancelAndErase,
  download: function (o) { PF.downloads.download(o); },
  setTimeout: PORT_TIMEOUT,
  clearTimeout: PORT_CLEAR_TIMEOUT,
  timeoutMs: ANALYSIS_TIMEOUT_MS
});

// ===== 5.7 拦截「动作」装配（判定在 src/domain/download/，这里只负责动手）=====
// 八个工厂彼此零 import（R-10），全靠端口组合。装配按职责分四段，段间依赖是单向的：
//
//   base     拦截计数 + 页面消息        无依赖（叶子）
//   entry    取消擦除 / 暂停 / 继续     只依赖宿主（downloads）
//   guard    静默拦截 + 高危确认        依赖 base + entry
//   release  用户取消（带学习）/ 放行轻提示  依赖 base
//
// 为什么要分段：原来八个工厂挤在一个 IIFE 里，`confirmer` 的端口表和 `canceller` 的端口表
//   只隔十几行 —— 改确认流程要在相似 key 里找半天，删一个工厂也很容易顺手碰到另一个。
//   分段后每段是一张独立的端口表，段与段之间只经过 3~4 个具名入口。
//
// 顺序有硬约束，不能随便挪：guard 用 entry 的 cancelAndErase / pause，release 用 base 的
//   notify。倒过来写就是 TDZ（const 不提升），装配期直接抛，且只在这一处崩 —— 表现为
//   「整个 service worker 起不来」，排查时很难指到这一行。
//
// 为什么把 lastTopUrl 这类「值」也注入：confirm 要把 origin 写进待确认队列，
//   而它是本文件后面的 const —— 只能在这里（已初始化之后）传引用。
//
// 段落用 // >>> dl-actions: <段名> 标记切分：tools/test-dl-actions-e2e.js 按标记整体抽出
//   真实装配块去跑（不再靠「第一个 })(); 在哪」猜结尾），改段落结构不会把那份测试挤坏。
// >>> dl-actions: base
const _dlBase = (function () {
  const log = function () { console.log.apply(console, arguments); };
  return {
    log: log,
    // 三条拦截路径共用同一个计数出口（storage.local 的 blocks）
    stat: DLACT.createBlockStat({ storage: PF.storage }),
    // 页面消息的唯一形状来源（8 种消息形状都在 notify.js 里）
    notify: DLACT.createDlNotifier({ tabs: PF.tabs, runtime: PF.runtime })
  };
})();

// >>> dl-actions: entry
// 只碰下载条目本身：取消+擦除（不留「已中断」残影）、暂停、继续。
//   erase 的签名是 erase({id}) —— 传裸数字会静默失败（旧实现的老坑，见 5.7 差分）。
const _dlEntry = (function () {
  const eraser = DLACT.createEraser({
    downloads: PF.downloads, runtime: PF.runtime, setTimeout: PORT_TIMEOUT
  });
  const pauser = DLACT.createPauser({
    downloads: PF.downloads, runtime: PF.runtime, cancelAndErase: eraser.cancelAndErase
  });
  return {
    cancelAndErase: eraser.cancelAndErase,
    eraseOnly: eraser.eraseOnly,
    pause: pauser.pause,
    resume: pauser.resume
  };
})();

// >>> dl-actions: guard
// 「拦下来」的两条路：静默拦截（不弹确认条）/ 暂停+确认条（高危文件过一次人工确认）。
const _dlGuard = (function () {
  const blocker = DLACT.createAutoBlocker({
    cancelAndErase: _dlEntry.cancelAndErase, eraseOnly: _dlEntry.eraseOnly,
    downloads: PF.downloads, runtime: PF.runtime,
    notify: _dlBase.notify, stat: _dlBase.stat,
    hostOf: parseHost, log: _dlBase.log
  });
  const confirmer = DLACT.createConfirmFlow({
    pauseDownload: _dlEntry.pause, notify: _dlBase.notify, auth: _A,
    authPersist: _authPersist, stat: _dlBase.stat,
    // 2026-12-14：暂停成功就记一条「只等到什么时候」（记录落 storage.session，见 hold-deadline.js）
    hold: _dlHold,
    hostOf: parseHost, fileOfUrl: _fileOfUrl, originOfUrl: _originOfUrl,
    siteKeyOfItem: _siteKeyOfItem, dlUiTab: _dlUiTab,
    lastTopUrl: lastTopUrl,
    // 归不到标签页时退回系统通知（5.4 的通知域），文案与 id 前缀都在那边
    desktopPaused: function (o) { NOTIFY.exePaused(o); },
    now: function () { return Date.now(); },
    log: _dlBase.log
  });
  return { block: blocker.block, confirm: confirmer.confirm };
})();

// >>> dl-actions: expire
/* 2026-12-14：暂停待确认的「到点收尾」。
   单独一段而不是塞进 guard：guard 已经有 block / confirm 两个工厂，而「到点之后怎么收尾」
   是第三种职责（不参与「该不该拦」的判定）。diff-download-actions 的结构护栏限制
   「每段最多构造两个工厂」，那条规则就是在提醒这里该切段。
   取消 / 复查 / 计数 / 通知四步都在 app/download/expire.js，本段只负责「按记录批量喂给它」。 */
const _dlExpire = (function () {
  const expirer = DLACT.createExpireFlow({
    downloads: PF.downloads, runtime: PF.runtime,
    cancelAndErase: _dlEntry.cancelAndErase,
    stat: _dlBase.stat, notify: _dlBase.notify, log: _dlBase.log
  });
  /** 把所有已到期的记录收尾；返回处理了几条（日志与测试用） */
  function expireDue() {
    let due = [];
    try { due = _dlHold.due(); } catch (e) { due = []; }
    if (!due.length) return 0;
    const ids = [];
    for (let i = 0; i < due.length; i++) {
      const r = due[i];
      try { expirer.expire(r); } catch (e) {}
      ids.push(r.id);
    }
    // 处理过就删记录：取消失败（已被下载器接走 / 已下完）也不再重试，
    //   否则每轮唤醒都会重复发一条「未能取消」的提示。
    try { _dlHold.prune(ids); } catch (e) {}
    return ids.length;
  }
  return { expire: expirer.expire, expireDue: expireDue };
})();

// >>> dl-actions: release
// 「放过去」的两条路：用户点了保持拦截（顺带进学习黑名单）/ 判定为用户意图后的轻提示。
const _dlRelease = (function () {
  const canceller = DLACT.createCanceller({
    downloads: PF.downloads, runtime: PF.runtime, storage: PF.storage,
    // _dlLearn 属于「自动学习的下载黑名单」域（5.8 已搬），这里以端口注入
    notify: _dlBase.notify, learn: _dlLearn, log: _dlBase.log
  });
  const allow = DLACT.createAllowNotifier({
    notify: _dlBase.notify, hostOf: parseHost, fileOfUrl: _fileOfUrl, dlUiTab: _dlUiTab
  });
  return {
    cancelDownload: canceller.cancelDownload,
    notifyAuthAllow: allow.notifyAuthAllow
  };
})();

// >>> dl-actions: exports
// 出口表只做改名，不构造任何东西 —— 它永远是「哪一段提供哪个入口」的一张对照表。
//   本文件里那 9 个一行薄壳只认这张表，不认识上面四段；反过来删掉某一段时，
//   编译期就会在表里报「_dlXxx is not defined」，不会拖到运行期。
const _dlActions = {
  tabMsg: _dlBase.notify.tabMsg,
  cancelAndErase: _dlEntry.cancelAndErase,
  pause: _dlEntry.pause,
  resume: _dlEntry.resume,
  bumpBlockStatOnce: _dlBase.stat.bumpOnce,
  blockAutoDownload: _dlGuard.block,
  confirmHighRiskDownload: _dlGuard.confirm,
  /* 2026-12-14：暂停待确认的两件事 —— 记期限（hold）/ 到点收尾（expireHeld / expireDue） */
  hold: _dlHold,
  expireHeld: _dlExpire.expire,
  expireDue: _dlExpire.expireDue,
  cancelDownload: _dlRelease.cancelDownload,
  notifyAuthAllow: _dlRelease.notifyAuthAllow
};
// <<< dl-actions: end

// 2026-12-14：SW 每次启动都先把「暂停待确认」的到期记录从 storage.session 恢复，
//   并把已经过期的立刻收尾 —— alarm 会因浏览器休眠 / 系统睡眠而迟到，这是补偿点。
//   放在装配之后：expireDue 要拿到 _dlActions（取消、计数、提示都在里面）。
try {
  _dlHold.hydrate().then(function () { return _dlActions.expireDue(); }).catch(function () {});
} catch (e) {}

// 性能优化：模块级复用正则，避免重复编译
// 5.13：WWW_RE 已并入 src/domain/net/host.js 的 stripWww（这里不再保留第二份正则）。

// 5.11：默认值数据搬到 src/data/settings-defaults.js（纯字面量，允许中文注释）。
// 本文件仍用这个名字：装配时作为 defaults 注入 store，onInstalled 由 ensureDefaults 补齐。
const DEFAULTS = BG.SETTINGS_PURE.DEFAULTS;

// ===== 5.18 威胁情报 provider 域 → src/app/intel-threat/ =====
// 原先这里是 690 行：base64url 编码 / VT 三档引擎名单与分级 / 字段中文化表 /
// 日期规整 / 四个 provider 的 query 实现，全部平铺在 background.js 里。
// 现在按「判定与文案分开」拆成两层：
//   · src/domain/intel-threat/ —— 引擎分档（level + 各档计数）、时间串规整、VT 的 URL id。
//     零 CJK、零宿主调用，Node 里可裸跑。
//   · src/app/intel-threat/    —— 四个源各一个文件（彼此零 import）+ fields.js（双语标签）。
//     请求编排与句子都在这一层，语言由注入的 t(zh, en) 决定。
// 本文件只做一件事：把宿主能力注入进去，拿回一个数组。
// 数组顺序 = 设置页展示顺序：VT（有评分）→ URLhaus(1) → NetAPI(2) → GSB(3)。
// 旧实现原文见 .bak/20261202_2305_step5_18_next/background.js（831–1521 行）。
const THREAT_INTEL_PROVIDERS = BG.INTEL_THREAT.createProviders({
  fetch: fetch,
  t: function (zh, en) { return SFBG.t(zh, en); },
  /* btoa 在 service worker 里可用；万一环境缺失，传一个返回空串的实现 ——
     urlIdOf 内部 catch 后返回 null，VT 退化成「只查域名端点」，不影响其它源。 */
  urlIdOf: function (u) {
    return BG.INTEL_THREAT_PURE.urlIdOf(u, typeof btoa === 'function' ? btoa : function () { return ''; });
  },
  classifyEngines: BG.INTEL_THREAT_PURE.classifyEngines,
  fmtIntelDate: BG.INTEL_THREAT_PURE.fmtIntelDate,
  now: function () { return Date.now(); }
});


// ===== 5.28：银狐防护云端名单（FoxAPI）→ src/app/intel/foxapi.js =====
// 原先这里约 84 行：10 分钟单域名缓存 / 串行队列 + 每秒 1 次限流 / 取 Key 与密文解密 /
//   HTTP 状态分类 / 超时 abort / 缓存上限淘汰。
// 现在整块在 app 层（那里的私有状态只有一份），本文件只做装配：
//   端口全部显式注入，于是 background 里再也不会长出「第二个缓存 Map」。
// foxApiLookup 这个名字保留 —— handler 的端口表与测试锚点都按它注入。
// 旧实现原文见 .bak/20261203_1011_step5_28_foxapi/background.js 的 813-896 行。
const FOX_API = BG.INTEL.createFoxApi({
  /* fetch 必须包一层：测试是先跑完装配再换全局桩，写 `fetch: fetch` 会把旧引用固定住。 */
  fetch: function (url, opt) { return fetch(url, opt); },
  getSettings: function () { return getSettings(); },
  // 这两个来自 crypto-helper.js（importScripts 里排在 bg bundle 之前，装配时一定已就绪）。
  //   与旧实现一样只做 typeof 检查：缺了就当「没有加密能力」，Key 按明文处理。
  looksEncrypted: (typeof sfLooksEncrypted === 'function') ? sfLooksEncrypted : null,
  decryptKey: (typeof sfDecryptKey === 'function') ? sfDecryptKey : null,
  now: function () { return Date.now(); },
  /* 同上：foxapi 里是 `env.setTimeout(...)` / `env.clearTimeout(...)`，裸注入会 Illegal invocation */
  setTimeout: function (fn, ms) { return setTimeout(fn, ms); },
  clearTimeout: function (id) { clearTimeout(id); },
  AbortController: (typeof AbortController === 'function') ? AbortController : null,
  endpoint: 'https://api.silverfoxguard.dpdns.org/v1/domain/lookup',
  minInterval: 1000,                 // 两次请求的最小间隔（ms）；对方约 2 次/秒，主动减半
  cacheTtl: 10 * 60 * 1000,          // 单域名结果缓存 10 分钟（站内导航会反复问同一个域名）
  timeout: 8000,
  maxCache: 500                      // 极端情况下（大量不同域名）避免无限增长
});
function foxApiLookup(host) { return FOX_API.lookup(host); }

// ===== 2026-12-24：合作者官网名单的本地快照（FoxAPI 的离线替身 / 回退）=====
// 开关仍走 FoxAPI 那一项（总开关 + FoxAPI 子开关）；API 未配 Key / 超时 / 限流 / 鉴权失败时
//   退回随包快照 partner/official-domains.json（懒加载，首次查询才解析成 Set）。
// 更新框架：storage.local 的已验证缓存优先于随包快照；refresh() 从 env.remoteUrls 拉新。
//   2026-12-25 起：remoteUrls 指向合作者官网名单 JSON（PARTNER_UPDATE.url），后台每日检查、
//   满 15 天才真正抓取；设置页「立即更新」强制抓取（复用社区名单的 alarm + 推送逻辑）。
//   更新元数据另存 sfPartnerOfficialMeta（小对象，供设置页状态行与周期/冷却判断）。
const PARTNER_OFFICIAL = BG.INTEL.createPartnerOfficial({
  /* 同样包一层：测试先跑完装配再换全局桩 */
  loadText: function (url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    });
  },
  fetchText: function (url, opt) {
    const ms = (opt && opt.timeout) || 8000;
    const AC = (typeof AbortController === 'function') ? AbortController : null;
    const ctrl = AC ? new AC() : null;
    const timer = setTimeout(function () { try { if (ctrl) ctrl.abort(); } catch (e) {} }, ms);
    return fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error('http ' + r.status);
      return r.text();
    }, function (e) { clearTimeout(timer); throw e; });
  },
  getUrl: function (p) { return PF.runtime.getURL(p); },
  readCache: function () {
    return new Promise(function (resolve) {
      try {
        PF.storage.local.get({ sfPartnerOfficial: null }, function (o) {
          void PF.runtime.lastError;
          resolve(o && o.sfPartnerOfficial);
        });
      } catch (e) { resolve(null); }
    });
  },
  writeCache: function (obj) {
    return new Promise(function (resolve) {
      try {
        PF.storage.local.set({ sfPartnerOfficial: obj }, function () {
          void PF.runtime.lastError; resolve();
        });
      } catch (e) { resolve(); }
    });
  },
  readMeta: function () {
    return new Promise(function (resolve) {
      try {
        PF.storage.local.get({ sfPartnerOfficialMeta: null }, function (o) {
          void PF.runtime.lastError;
          resolve(o && o.sfPartnerOfficialMeta);
        });
      } catch (e) { resolve(null); }
    });
  },
  writeMeta: function (meta) {
    return new Promise(function (resolve) {
      try {
        PF.storage.local.set({ sfPartnerOfficialMeta: meta }, function () {
          void PF.runtime.lastError; resolve();
        });
      } catch (e) { resolve(); }
    });
  },
  getSettings: function () { return getSettings(); },
  t: function (zh, en) { return sfErrText(zh, en); },
  now: function () { return Date.now(); },
  remoteUrls: [BG.INTEL.PARTNER_UPDATE.url],
  timeout: BG.INTEL.PARTNER_UPDATE.timeoutMs
});
function foxApiLookupWithFallback(host) {
  // 两条独立开关：① 本地官网快照（partnerSnapshot.enabled，默认开）；② 威胁情报总开关 + FoxAPI 子开关。
  //   API 开启时优先在线 API（成功标记 via:'api'）；API 关闭/无 Key/失败且本地快照开启时回退本地（via:'local'）。
  return getSettings().then(function (s) {
    const psOn = !!(s && s.partnerSnapshot && s.partnerSnapshot.enabled !== false);
    const ti = (s && s.threatIntel) || {};
    const fxOn = !!(ti.enabled && ti.providers && ti.providers.foxapi && ti.providers.foxapi.enabled);
    if (!fxOn && !psOn) return { ok: false, reason: 'disabled' };
    const apiJob = fxOn ? FOX_API.lookup(host) : Promise.resolve({ ok: false, reason: 'disabled' });
    return apiJob.then(function (r) {
      if (r && r.ok) return Object.assign({}, r, { via: 'api' });
      if (!psOn) return r;
      return PARTNER_OFFICIAL.lookup(host).then(function (lr) {
        // 作用域外也要回传（带原因 scope + 快照元信息），弹窗才能解释「未参与评分」
        return (lr && (lr.ok || lr.reason === 'scope')) ? lr : (r || lr);
      }, function () { return r; });
    });
  });
}

// 2026-12-25：合作者官网名单更新（复用社区名单编排：每日 alarm 检查 + 手动 alarm 强制 + 单向推送）。
//   自动更新只在「确实抓取成功 / 失败」时推送；周期未到的 routine skipped 不推送，
//   免得把设置页状态行的「上次更新时间」覆盖成「更新跳过」。手动强制的结果（含跳过/失败）一律推送。
async function partnerOfficialTick(force) {
  let r;
  try {
    r = await PARTNER_OFFICIAL.update(force === true);
  } catch (e) {
    r = { ok: false, error: String((e && e.message) || e), manual: force === true };
  }
  if (force === true || !r || !r.skipped) {
    sfBroadcast({ type: 'sf-partner-updated', result: r });
  }
  return r;
}
function maybeUpdatePartnerOfficial(force) { return partnerOfficialTick(force); }

// 5.12：情报查询结果的缓存搬到 src/app/intel/result-cache.js
//   （容器与 TTL 都不再留在本文件；handler 只问「有没有新鲜的」）。

// ===== 情报源域（第 5.5 步）=====
// 四个本地名单（OpenPhish / PhishDestroy / HaGeZi / AdBlock×2）的实现已下沉
// src/app/intel/sources/*，彼此零 import；本区块只做端口装配 + 登记 + 兼容壳。
// 抓取、解析、落盘、并发锁、命中判定全在各自源里 —— 改一个源不用动这里，
// 也不会影响另一个源（C-0：删掉任一源，其余源与登记表一行不改）。

// 统一的安全广播：chrome.runtime.sendMessage 在没有接收方（设置页已关闭）时会返回一个
// **被拒绝的 Promise**（"Could not establish connection. Receiving end does not exist."）。
// 原来的 try/catch 抓不到 Promise 拒绝，于是后台控制台不断出现 Uncaught (in promise)。
// 这里改用回调式调用并读取 lastError：既不会产生未处理的拒绝，也不会打印告警。
function sfBroadcast(msg) {
  try {
    PF.runtime.sendMessage(msg, function () { void PF.runtime.lastError; });
  } catch (_) {}
}

// 布隆位图的 IndexedDB（HaGeZi / AdBlock）：宿主 API 收口在 src/platform/idb.js
const INTEL_IDB = BG.createIdbStore({ dbName: 'sfLocalLists', storeName: 'lists' });

/* 5.30：定时器必须包一层再注入 —— 四个源里都是 `e.setTimeout(...)` / `e.clearTimeout(...)`
   这种**方法调用**，this 会变成 INTEL_ENV 这个普通对象，Chrome 直接抛 Illegal invocation。
   之前五个本地名单（OpenPhish / PhishDestroy / HaGeZi / uBlock / Dandelion）的每个源都报
   「Illegal invocation」而无一条能更新，根因就在这里：异常发生在 fetch 之前，与网络无关。 */
const INTEL_ENV = {
  storage: PF.storage,
  idb: INTEL_IDB,
  fetch: function (url, opt) { return fetch(url, opt); },
  AbortController: (typeof AbortController !== 'undefined') ? AbortController : null,
  setTimeout: function (fn, ms) { return setTimeout(fn, ms); },
  clearTimeout: function (id) { clearTimeout(id); },
  TextDecoder: (typeof TextDecoder !== 'undefined') ? TextDecoder : null,
  now: function () { return Date.now(); },
  getSettings: getSettings,
  broadcast: sfBroadcast,
  t: function (zh, en) { return sfErrText(zh, en); }
};

const INTEL = BG.INTEL.createIntelRegistry([
  BG.INTEL.createOpenPhish(INTEL_ENV),
  BG.INTEL.createPhishDestroy(INTEL_ENV),
  BG.INTEL.createHaGeZi(INTEL_ENV),
  BG.INTEL.createAdBlockList(INTEL_ENV, BG.INTEL.ADBLOCK_LISTS.badware),
  BG.INTEL.createAdBlockList(INTEL_ENV, BG.INTEL.ADBLOCK_LISTS.dsam)
]);

// —— 兼容壳：文件其余部分（设置监听、消息分支、每日闹钟）仍按老名字调用 ——
//   每个壳只有一行转发，没有任何逻辑；真正的规则都在各自的源里。
function loadOpenPhishDomains() { return INTEL.get('openphish').load(); }
function loadPhishDestroyDomains() { return INTEL.get('phishdestroy').load(); }
function loadHaGeZiFilter(force) { return INTEL.get('hagezi').load(force); }
function loadAdl(id, force) { const s = INTEL.get(id); return s ? s.load(force) : Promise.resolve(false); }
function maybeUpdateOpenPhish(force) { return INTEL.get('openphish').update(force); }
function maybeUpdatePhishDestroy(force) { return INTEL.get('phishdestroy').update(force); }
function maybeUpdateHaGeZi(force) { return INTEL.get('hagezi').update(force); }
function maybeUpdateAdl(id, force) { const s = INTEL.get(id); return s ? s.update(force) : Promise.resolve({ ok: false, skipped: true }); }
function openPhishHit(host) { return INTEL.get('openphish').hit(host); }
function phishDestroyHit(host) { return INTEL.get('phishdestroy').hit(host); }
function haGeZiHit(host) { return INTEL.get('hagezi').hit(host); }
function adlHit(id, host) { const s = INTEL.get(id); return s ? s.hit(host) : false; }

// 社区维护的本地黑名单总开关（默认关）：关闭时四个名单不加载、不更新、不比对。
async function communityListsOn() {
  try {
    const s = await getSettings();
    return !!(s && s.communityLists && s.communityLists.enabled);
  } catch (e) { return false; }
}
// 关闭总开关时立刻释放常驻内存（HaGeZi 位图约 5MB），不必等 SW 被回收。
// 每个源自己知道要释放什么 —— 这里不再需要认识四份内存缓存。
function releaseCommunityLists() {
  INTEL.releaseAll();
}

// —— 闹钟：处理器只负责「读设置 → 命中就更新 → 回推结果」，规则在源的 update 里 ——
async function intelTick(id, force) {
  const s = INTEL.get(id);
  if (!s) return;
  try { s.notify(await s.update(force)); }
  catch (e) { s.notify({ ok: false, error: String((e && e.message) || e) }); }
}
async function intelDailyTick(id, enabledOf) {
  const s = INTEL.get(id);
  if (!s) return;
  try {
    const st = await getSettings();
    if (!enabledOf(st)) return;      // 未启用则不抓取（原实现此处也不发广播）
    s.notify(await s.update(false));
  } catch (e) {
    s.notify({ ok: false, error: String((e && e.message) || e) });
  }
}

ALARM_SCHED.ensurePeriodic(ALARM_NAMES.opDaily, 1440);
ALARM_SCHED.ensurePeriodic(ALARM_NAMES.pdDaily, 1440);
ALARM_SCHED.ensurePeriodic(ALARM_NAMES.hgDaily, 1440);
ALARM_SCHED.ensurePeriodic(ALARM_NAMES.adlDaily, 1440);
ALARM_SCHED.ensurePeriodic(ALARM_NAMES.psDaily, 1440);
// 2026-12-29：自动上报每日检查（每天最多发一次；是否到期由 app/auto-report 判定）
ALARM_SCHED.ensurePeriodic(ALARM_NAMES.arDaily, 1440);
try {
  ALARM_REG.define(ALARM_NAMES.opDaily, function () {
    return intelDailyTick('openphish', function (s) { return !!(s && s.openphish && s.openphish.enabled); });
  });
  ALARM_REG.define(ALARM_NAMES.opManual, function () { return intelTick('openphish', true); });
  ALARM_REG.define(ALARM_NAMES.pdDaily, function () {
    return intelDailyTick('phishdestroy', function (s) { return !!(s && s.phishdestroy && s.phishdestroy.enabled); });
  });
  ALARM_REG.define(ALARM_NAMES.pdManual, function () { return intelTick('phishdestroy', true); });
  ALARM_REG.define(ALARM_NAMES.hgDaily, function () {
    return intelDailyTick('hagezi', function (s) { return !!(s && s.hagezi && s.hagezi.enabled); });
  });
  ALARM_REG.define(ALARM_NAMES.hgManual, function () { return intelTick('hagezi', true); });
  // 一个每日 alarm 覆盖两份 AdBlock 名单（各自内部还有 24h 判断，不会重复抓）
  ALARM_REG.define(ALARM_NAMES.adlDaily, async function () {
    for (const id of INTEL.group('adblock')) {
      try {
        const s = await getSettings();
        if (!(s && s.communityLists && s.communityLists.enabled)) return;
        if (!(s[id] && s[id].enabled)) continue;
        await intelTick(id, false);
      } catch (e) {}
    }
  });
  ALARM_REG.definePrefix(ALARM_NAMES.adlManualPrefix, function (alarm) {
    const id = String(alarm.name || '').slice(ALARM_NAMES.adlManualPrefix.length);
    // 未知名单 id：旧实现会回一条 skipped（设置页据此结束「更新中」），保持一致
    if (!INTEL.has(id)) { sfBroadcast({ type: 'sf-adlist-updated', id: id, result: { ok: false, skipped: true } }); return; }
    return intelTick(id, true);
  });
  /* 2026-12-25：合作者官网名单 —— 每日检查（update(false) 内部按 15 天周期与 30 分钟失败冷却） */
  ALARM_REG.define(ALARM_NAMES.psDaily, function () { return partnerOfficialTick(false); });
  ALARM_REG.define(ALARM_NAMES.psManual, function () { return partnerOfficialTick(true); });
} catch (e) {}


// ===== 会话级状态（service worker 重启不丢）=====
// 形状 / 判定 / 状态转移在 src/domain/tabstate/，storage.session 读写与「完全放行」
// 的同步内存镜像在 src/app/tabstate/store.js。旧实现完整保留在
// .bak/20261202_0045_step5_10_tabstate_rdap/background.js 第 1728-1760 行。
const _tabState = BG.TABSTATE.createTabStateStore({
  // ⚠️ 不能直接写 PF.storage.session：平台层缺失时这两级属性访问会在**顶层**抛 TypeError，
  //    整个 service worker 起不来（旧实现的 loadState/saveState 各自 try/catch，不会崩）。
  //    传 undefined 后由 store 的 try/catch 兜成「读默认值 / 写静默失败」，与旧行为一致。
  storage: PF.storage && PF.storage.session,
  normalizeState: BG.TABSTATE_PURE.normalizeState
});
// 薄壳：旧函数名全部保留（20 处调用点与测试锚点零改动）
function loadState() { return _tabState.load(); }
function saveState(state) { return _tabState.save(state); }
// 内存镜像：用户「完全放行」的主机集合，供 onCreated 同步判定，避免每次下载都读 storage。
// 旧变量 releasedHostsCache 已由 store 内部持有（写入口只有 noteReleased / refresh）。
function refreshReleasedCache() { return _tabState.refresh(); }
try { refreshReleasedCache(); } catch (e) {}
// 判断本次下载是否来自「已被用户完全放行」的页面：是则后续不再拦截。
// 优先用下载的 initiator/referrer，回退到本标签最近一次顶级导航（meta refresh 秒跳下载常无 referrer）。
function isSourceReleased(item) {
  const h = downloadSourceHost(item);
  if (h && _tabState.releasedHost(h)) return true;
  if (item.tabId && item.tabId >= 0) {
    const t = lastTopUrl[item.tabId];
    if (t) { const hh = URLX.hostOf(t); if (hh && _tabState.releasedHost(hh)) return true; }
  }
  return false;
}

// ===== 5.11：设置读写 —— 装配 =====
// 缓存 / 合并 / 失效判据的旧实现完整保留在
// .bak/20261202_0105_step5_11_settings/background.js 第 1758-1800 行。
// 三条设计要点（都写在 src/app/settings/store.js 的文件头）：
//   ① 缓存只在「默认值 + 存储值 + 自定义名单」全部合并完成后写入；
//   ② 不做 in-flight 去重（与旧实现一致，避免「刚改完设置立刻读」拿到旧值）；
//   ③ 名单读取是回调式，SFListStore 缺失时直接返回合并结果。
const _settings = BG.SETTINGS.createSettingsStore({
  sync: PF.storage && PF.storage.sync,
  defaults: DEFAULTS,
  mergeSettings: BG.SETTINGS_PURE.mergeSettings,
  applyLists: BG.SETTINGS_PURE.applyLists,
  // ★ 2026-11-12：自定义名单以 storage.local 为准（sync 单键 8KB ≈ 550 条，超出后 set 静默失败）。
  //   SFListStore 在 local 缺失时会先把 sync 里的旧名单迁移过来，老用户无需操作。
  readLists: function (cb) {
    if (typeof SFListStore !== 'undefined' && SFListStore.read) { SFListStore.read(cb); return true; }
    return false;
  }
});
// 薄壳：函数名与签名不变（本文件 20 余处调用点 / 学习引擎的 getSettings 端口零改动）
function getSettings() { return _settings.get(); }

// ★ 2026-12-29：自动上报（本地记录 + 每日一次批次；默认关闭，等 UI 开关启用后才记录/发送）
const _AUTO_REPORT_ENDPOINT = (function () {
  try { return (BG.REPORT_CONFIG.endpointCodes || []).map(function (c) { return String.fromCharCode(c); }).join(''); } catch (e) { return ''; }
})();
const _AUTO_REPORT_SECRET = (function () {
  try { return (BG.REPORT_CONFIG.secretCodes || []).map(function (c) { return String.fromCharCode(c); }).join(''); } catch (e) { return ''; }
})();
const _autoReport = BG.AUTO_REPORT.createAutoReportService({
  storageLocal: PF.storage && PF.storage.local,
  fetchFn: function (url, init) { return fetch(url, init); },
  cryptoObj: (typeof crypto !== 'undefined') ? crypto : null,
  now: function () { return Date.now(); },
  random: function () { return Math.random(); },
  getSettings: function () { return getSettings(); },
  endpoint: _AUTO_REPORT_ENDPOINT,
  secret: _AUTO_REPORT_SECRET,
  version: (function () { try { return String(PF.runtime.getManifest().version || ''); } catch (e) { return ''; } })(),
  log: function (m) { try { console.log(m); } catch (e) {} }
});
/* ★ 2026-12-31：每日周期闹钟按「创建时刻」每 24h 响一次，而 nextRunAt 带 0~3h 随机抖动
   （失败退避还是 1h / 6h / 24h）——只在每日闹钟里 maybeRun 时，闹钟响在 nextRunAt 之前会被
   判 not-due 跳过，下一次又要等 24h，表现为「计划发送时间到了却没上传 / 隔天才发」。
   改为：每次 maybeRun 之后按结果里的 nextRunAt 对一枚一次性闹钟（sfAutoReportDue），
   到点再跑一次；每日闹钟仍保留作兜底（SW 被回收、闹钟丢失时重新对表）。 */
function _scheduleAutoReportDue(nextAt) {
  try {
    const t = Number(nextAt) || 0;
    // 只对「未来的到期时刻」排闹钟：到期时刻已过却没有可发条目（如 pending=0 时
    // maybeRun 返回 not-due）不再重排，否则会每 1.5 秒空转一次
    if (!t || t <= Date.now()) return;
    ALARM_SCHED.fireOnce(ALARM_NAMES.arDue, Math.max(1500, t - Date.now()));
  } catch (e) {}
}
function _afterAutoReportRun(r) {
  try { if (r && r.nextRunAt) _scheduleAutoReportDue(r.nextRunAt); } catch (e) {}
  return r;
}
ALARM_REG.define(ALARM_NAMES.arDaily, function () {
  return _autoReport.maybeRun('daily').then(_afterAutoReportRun);
});
ALARM_REG.define(ALARM_NAMES.arDue, function () {
  return _autoReport.maybeRun('due').then(_afterAutoReportRun);
});
// worker 每次被唤醒（含扩展重载）也补查一次并对表；未到期时只是重排同一枚到期闹钟
try { _autoReport.maybeRun('boot').then(_afterAutoReportRun).catch(function () {}); } catch (e) {}

// ★ 2026-12-30：危险页「网络级硬拦截」（declarativeNetRequest 动态规则；默认关闭，设置页开关开启才生效）
//   只对已被判危（danger）的主机按 initiatorDomains 阻断下载型请求（导航/框架/XHR/other 等），
//   使请求在发出前就被浏览器拦下 → 不产生下载项 → IDM 等外部下载器也拿不到 URL。
//   关闭开关 / 用户「完全放行」/ 规则过期（24h）时立即或自动清除；本模块只动自己的规则 id 区间。
const _netBlock = BG.NET_BLOCK.createNetBlockService({
  dnr: PF.declarativeNetRequest || null,
  session: (PF.storage && PF.storage.session) || null,
  runtime: PF.runtime,
  getSettings: function () { return getSettings(); },
  now: function () { return Date.now(); },
  isReleased: function (h) { try { return !!(h && _tabState.releasedHost(h)); } catch (e) { return false; } },
  log: function (m) { try { console.log(m); } catch (e) {} }
});
try { _netBlock.sync().catch(function () {}); } catch (e) {}


if (PF.storage && PF.storage.onChanged) {
  PF.storage.onChanged.addListener(function (changes, area) {
    // 「要不要丢缓存」的判据在 src/domain/settings/invalidate.js：
    //   sync 任意键 / local 的三份自定义名单。云端名单镜像、统计、学习日志都在 local，
    //   若判据放宽，每写一次统计就会重读一遍 sync 设置。
    if (BG.SETTINGS_PURE.shouldInvalidate(area, changes)) _settings.invalidate();
    // 社区名单总开关被关掉 → 立即释放常驻内存（OpenPhish/PhishDestroy 的 Set 与 HaGeZi 位图）。
    // 这是**跨域联动**（设置域 → 情报域），留在编排层。
    // 2026-12-30：网络级硬拦截开关切换 → 重新对齐 DNR 动态规则（开=按已知危险主机建规则，关=清空）。
    if (area === 'sync' && changes.netBlockDownloads) {
      try { _netBlock.sync().catch(function () {}); } catch (e) {}
    }
    // 2026-12-31：自动上报开关变化 → 开启时立即对表（到期就发、未到期就排一次性闹钟），关闭时撤掉到期闹钟
    if (area === 'sync' && changes.autoReport) {
      const ar = changes.autoReport.newValue || {};
      if (ar.enabled === true) {
        try { _autoReport.maybeRun('settings').then(_afterAutoReportRun).catch(function () {}); } catch (e) {}
      } else {
        try { ALARM_SCHED.cancel(ALARM_NAMES.arDue); } catch (e) {}
      }
    }
    if (area === 'sync' && changes.communityLists) {
      const cl = changes.communityLists.newValue || {};
      if (!cl.enabled) releaseCommunityLists();
    }
    // session 里的 releasedHosts 被外部改写（如设置页清空放行记录）→ 同步内存镜像。
    // 同上，是「设置页 → 会话状态域」的联动，留在编排层。
    if (area === 'session' && changes.releasedHosts) refreshReleasedCache();
  });
}

// 5.13：主机名归一搬到 src/domain/net/host.js（与 registrableDomain / stripWww 同一处）——
//   拆在三处时出现过「一处去了 www、另一处没去」，于是同一次分析里两个域名口径不一致。
//   这里只留薄壳，15 处调用点零改动。
function parseHost(url) { return BG.NET_PURE.hostOf(url); }

// 2026-11-11：自定义黑/白名单（settings.allowlist / customBadDomains）统一改由
//   analyzer 的 matchHostList 匹配，现在支持 `*` / `?` 通配（`*` 不跨标签、`*.foo.com` 归一为后缀、
//   TLD 位禁通配），语义与内置/云端名单完全一致。旧实现保留为回退分支（analyzer 缺失时）。
// 2026-11-12：第 3 个参数是「这份名单属于哪一类」（六份名单之一），决定用哪份通配策略。
//   缺省按自定义黑名单算；放行侧（白名单 / 受保护主机表）必须显式传 customWhite，
//   将来若只放开拦截侧的某条限制，这里不传就会把拦截侧的宽松规则用到放行侧。
function hostMatch(host, list, listKind) {
  try {
    if (SF && typeof SF.matchHostList === 'function') return SF.matchHostList(host, list, listKind || 'customBlack');
  } catch (e) {}
  host = (host || '').toLowerCase();
  return (list || []).some(function (d) {
    d = String(d).trim().toLowerCase();
    return d && (host === d || host.endsWith('.' + d));
  });
}

// 注册域（eTLD+1），含 .com.cn / .net.cn 等二级后缀——域名年龄查询需对「注册域名」取 WHOIS/RDAP，
// 不能对完整子域名（如 www.xxx.com）查，否则查不到。
// 5.13：注册域算法（含 .com.cn / .co.uk 二级后缀表）搬到 src/domain/net/host.js。
//   旧实现与那两条注释（为什么不能对子域名查 RDAP）一并保留在 .bak 的同名文件里。
function _regDomain(host) { return BG.NET_PURE.registrableDomain(host); }

// 硬编码银狐木马投递站黑名单（与页面级「扩展内置黑名单」判定同源，来自 iocs.js KNOWN_BAD_DOMAINS）。
// 专门用于下载拦截：命中「下载 URL 域名」或「来源/referrer 域名」即视为已知恶意，下载须强制取消（永不豁免）。
// 背景：此前 onCreated 只查用户自定义黑名单 customBadDomains，漏掉了硬编码名单里的投递站，
//       导致这类站点的 ZIP/EXE 在被页面级标记危险后，下载仍可能放行。
const _KNOWN_BAD_HOSTS = (function () {
  const list = (self.SF_IOCS && self.SF_IOCS.KNOWN_BAD_DOMAINS) || [];
  return list.map(function (d) { return String(d).trim().toLowerCase(); });
})();
// 内置名单：样本 IOC，永不豁免（页面级同样是「命中即判危」，不参与白名单以外的豁免）
// ★ 2026-11-11：内置名单已支持通配（如 `?b?04.8msg8.com` / `*bot.qpefh.com`），
//   通配的正则编译与护栏只存在于 analyzer.js（_splitBuiltinList / _compileBadWild）。
//   这里必须委托给 SF.isBuiltinBad，否则会出现「页面级判危、下载却放行」的半拦截——
//   因为 _KNOWN_BAD_HOSTS 只做后缀比较，通配条目在它眼里永远不命中。
//   下面的本地回退仅用于 analyzer 尚未加载完成的极早期调用，语义仍是「精确 + 子域」。
function isBuiltinBadHost(h) {
  h = (h || '').toLowerCase();
  try { if (SF.isBuiltinBad && SF.isBuiltinBad(h)) return true; } catch (e) {}
  return _KNOWN_BAD_HOSTS.some(function (d) {
    if (!d || d.indexOf('*') !== -1 || d.indexOf('?') !== -1) return false;   // 通配条目交给 analyzer 判定
    return h === d || h.endsWith('.' + d);
  });
}
// 云端名单：云端黑名单命中与内置 IOC 同等处理（2026-11-09 起统一为「任意黑名单 > 任意白名单」，
//   不再被白名单豁免——见下载拦截里的顺序）。
function isCloudBadHost(h) {
  try {
    if (SF.isCloudBad && SF.isCloudBad((h || '').toLowerCase())) return true;
  } catch (e) {}
  return false;
}
// ★ 2026-11-09：云端名单支持「主机名/路径」条目。上面两个函数只认 hostname，
//   路径条目必须拿完整 URL 才能判定，因此另开一对（黑白各一）。
//   下载侧要同时看两处 URL：下载地址本身（item.url）与来源页 URL（referrer/initiator，
//   回退本标签最近一次顶级导航）——「路径白名单」的典型用法就是放行某个下载页，
//   下载地址往往落在同站的另一条路径上。
function isCloudBadUrl(url) {
  try { return !!(SF.matchCloudBadUrl && SF.matchCloudBadUrl(url)); } catch (e) { return false; }
}
function isCloudWhiteUrl(url) {
  try { return !!(SF.matchCloudWhiteUrl && SF.matchCloudWhiteUrl(url)); } catch (e) { return false; }
}
// ★ 2026-11-23：三层「例外」（下载侧）。与页面级 content.js 的 resolveListTier 同一套优先矩阵：
//   云端例外 > 云端黑名单 > 内置例外 > 内置黑名单 > 用户例外 > 用户黑名单。
//   这里按「单个主机名 + 它的 URL」返回 'exc' / 'bad' / ''，因为一次下载有「下载地址」与
//   「来源页地址」两个主机：例外只豁免它自己那一侧，另一侧命中云端黑名单时照样取消。
function isCloudExceptionHost(h) {
  try { return !!(SF.isCloudException && SF.isCloudException((h || '').toLowerCase())); } catch (e) { return false; }
}
function isCloudExceptionUrl(url) {
  try { return !!(SF.matchCloudExceptionUrl && SF.matchCloudExceptionUrl(url)); } catch (e) { return false; }
}
function isBuiltinExceptionHost(h) {
  try { return !!(SF.isBuiltinException && SF.isBuiltinException((h || '').toLowerCase())); } catch (e) { return false; }
}
function _dlListTier(h, url, settings) {
  // ① 云端例外（主机名 / 路径级）
  if ((url && isCloudExceptionUrl(url)) || (h && isCloudExceptionHost(h))) return 'exc';
  // ② 云端黑名单（主机名 / 路径级）
  if ((url && isCloudBadUrl(url)) || (h && isCloudBadHost(h))) return 'bad';
  // ③ 内置例外 → ④ 内置黑名单
  if (h && isBuiltinExceptionHost(h)) return 'exc';
  if (h && isBuiltinBadHost(h)) return 'bad';
  // ⑤ 用户例外 → ⑥ 用户自定义黑名单
  if (h && settings && hostMatch(h, settings.exceptionDomains, 'customException')) return 'exc';
  if (h && settings && hostMatch(h, settings.customBadDomains)) return 'bad';
  return '';
}
// 来源页完整 URL：优先 referrer/initiator，回退到本标签最近一次顶级导航（与 downloadSourceHost 同源逻辑）
function downloadSourceUrl(item) {
  const src = (item && (item.initiator || item.referrer)) || '';
  if (src) return src;
  if (item && item.tabId && item.tabId >= 0) return lastTopUrl[item.tabId] || prevTopUrl[item.tabId] || '';
  return '';
}
// 2026-11-09：名单优先级统一为「任意黑名单 > 任意白名单；同色内 云端 > 内置 > 自定义」。
//   下载侧因此把黑名单（云端/内置/自定义）提到最前，白名单只在全不命中时才放行。
// 可信下载源：用户白名单 + 官方/云端白名单（与页面级 isOfficialDomain 同源）
function isTrustedDownloadHost(h, settings) {
  if (!h) return false;
  if (settings && hostMatch(h, settings.allowlist, 'customWhite')) return true;
  try { return !!(SF.isOfficialDomain && SF.isOfficialDomain(h)); } catch (e) { return false; }
}

// 已知木马化投递物文件名（来自样本静态分析 IOC）：bzy.exe / shanlian_VPN_64.exe 等。
// MV3 扩展读不到下载字节，文件名为最稳定可观测锚点；命中即强拦。
const _KNOWN_BAD_FILENAMES = (self.SF_IOCS && self.SF_IOCS.KNOWN_BAD_FILENAMES) || [];
const _SUSPICIOUS_NAME_PATTERNS = (self.SF_IOCS && self.SF_IOCS.SUSPICIOUS_DOWNLOAD_NAME_PATTERNS) || [];
function _fileNameOf(ref) {
  if (!ref) return '';
  return String(ref).split(/[?#]/)[0].split('/').pop().toLowerCase().trim();
}
function isKnownBadFilename(ref) {
  const name = _fileNameOf(ref);
  if (!name) return false;
  if (_KNOWN_BAD_FILENAMES.some(function (f) { return name === f; })) return true;
  return _SUSPICIOUS_NAME_PATTERNS.some(function (p) { return p && p.test && p.test(name); });
}

// 判断本次下载的「发起页面」是否为危险且未放行，并返回命中的标签页 id 列表
function sourceHostOf(item, state) {
  // 5.10：三级判定（本标签 / 来源页 / 同域危险标签）在 domain/tabstate/source.js；
  //   URL 解析由编排层注入，领域层不自己碰 new URL。
  return BG.TABSTATE_PURE.sourceHostOf(item, state, URLX.hostOf);
}

// 高危文件类型（银狐木马载体）：直链可执行 + 压缩包 + 网盘分发
// ★★ 2026-11-27（四·F）：增加 `mime` / 文件名兜底，只管 **blob: / data:** 这类不透明 URL。
//   背景（实测 2026-11-27 的第二个钓鱼页）：页面用 fetch → blob → a.click() 发下载，
//   `SF.classifyLink()` 对 `blob:` 只能返回 'other'，于是这条下载**丢掉「高危」属性**，
//   后面只剩「用户手势」规则 —— 用户点过一次页面按钮就按「用户意图」放行了。
//   为什么只在 blob/data 上启用：普通 http 链路的 mime 由服务器随便写（`application/zip` 很常见），
//   拿它扩大高危判定会误伤大量正常下载；而 blob/data 链接**没有任何后缀线索**，mime 是唯一信号。
//   octet-stream 不单独算高危（canvas 导出、本地生成文件都是它），必须带高危后缀的文件名才算。
const HIGH_RISK_MIMES = {
  'application/zip': 1, 'application/x-zip-compressed': 1,
  'application/x-rar-compressed': 1, 'application/vnd.rar': 1,
  'application/x-7z-compressed': 1, 'application/x-compressed': 1,
  'application/x-msdownload': 1, 'application/vnd.microsoft.portable-executable': 1,
  'application/x-msi': 1, 'application/x-msdos-program': 1,
  'application/x-apple-diskimage': 1, 'application/vnd.android.package-archive': 1,
  'application/x-ms-installer': 1, 'application/x-iso9660-image': 1
};
function _riskyFileExt(name) {
  return /\.(exe|msi|zip|rar|7z|dmg|pkg|apk|scr|bat|cmd|ps1|vbs|iso|img)$/i.test(String(name || '').trim());
}
function isHighRiskFile(url, item) {
  const t = (SF && SF.classifyLink) ? SF.classifyLink(url) : 'other';
  if (t === 'exec' || t === 'archive' || t === 'cloud') return true;
  // 下面只处理「URL 本身看不出类型」的 blob:/data: 下载
  const u = String(url || '').trim().toLowerCase();
  if (!u.startsWith('blob:') && !u.startsWith('data:')) return false;
  const mime = String((item && item.mime) || '').toLowerCase().split(';')[0].trim();
  if (mime && HIGH_RISK_MIMES[mime]) return true;
  const fname = (item && item.filename) || '';
  return _riskyFileExt(fname);
}

// ★★ 2026-11-27（三·C）：来源页只判到 **warn**、载荷却落在共享对象存储上 → 补一次确认。
//   背景（实测 2026-11-27）：`www.deepseek-aps.com.cn` 这类仿冒站若没到判危线（warn），
//   主闸门拿不到 danger 来源，而载荷是从对象存储（火山 TOS / 阿里 OSS / 腾讯 COS…）直发的：
//   页面自己在后台拉包、没有 `<a href>`，IDM 也抓不到。这种组合既没有 danger 兜底，
//   又常因来源为空而记不住「每站首次确认」，结果就是文件静默落地。
//   为什么不扩大到 safe 页：正规站把安装包放 OSS 非常常见，问了就是纯打扰。
function _warnSourceSharedPayload(item, settings) {
  try {
    // 尊重用户的「拦截下载」开关：关掉它就不该再补问。
    if (!settings || !settings.enabledGlobal || !settings.autoBlockDownloads) return null;
    if (!item || !item.url) return null;
    if (!isHighRiskFile(item.url, item)) return null;
    const host = parseHost(item.url);
    if (!host || !_isSharedStorageHost(host)) return null;
    if (_dlBlProtected(host, settings)) return null;   // 可信下载源 / 官方 / 用户白名单
    const srcHost = downloadSourceHost(item);
    if (srcHost && (SF.isOfficialDomain(srcHost) || hostMatch(srcHost, settings.allowlist, 'customWhite'))) return null;
    const tid = (item.tabId != null && item.tabId >= 0) ? item.tabId : _dlUiTab(item);
    const lv = (tid != null && tid >= 0) ? (lastVerdictLevel[tid] || '') : '';
    if (lv !== 'warn') return null;   // danger 交给主闸门；safe / 未判定 都不打扰
    return { tabId: tid, level: lv };
  } catch (e) { return null; }
}

// ★ 2026-11-27（三·C·诊断）：一条高危下载走完了所有判定却没有任何分支接住 → 留一条本地记录。
//   用途：下次再出现「为什么那次没拦」，直接看 `sfDlUnattributed` 就能回答（URL / 载荷主机 /
//   来源 / 判定等级 / 是否由其它扩展发起），不用再靠猜。最多 20 条，只在 storage.local，不弹窗、不上报。
function _noteUnattributed(item) {
  try {
    if (!isHighRiskFile(item.url, item)) return;
    const rec = {
      at: Date.now(),
      url: String(item.url || '').slice(0, 300),
      host: parseHost(item.url) || '',
      filename: (item.filename || _fileOfUrl(item.url) || '').slice(0, 120),
      tabId: (item.tabId != null) ? item.tabId : -1,
      src: downloadSourceHost(item) || '',
      level: (item.tabId != null && item.tabId >= 0) ? (lastVerdictLevel[item.tabId] || '') : '',
      byExt: item.byExtensionId || ''
    };
    PF.storage.local.get({ sfDlUnattributed: [] }, function (r) {
      const arr = Array.isArray(r.sfDlUnattributed) ? r.sfDlUnattributed : [];
      arr.unshift(rec);
      try { PF.storage.local.set({ sfDlUnattributed: arr.slice(0, 20) }); } catch (e) {}
    });
  } catch (e) {}
}

// Chrome 自带 Safe Browsing 的「恶意」判定值（免费加成，用之拦截已知恶意下载）
//   content = 下载的文件已知为恶意；url = 下载网址已知含恶意；host = 来源主机已知分发恶意二进制
// 故意不含 'uncommon'(罕见文件) 与 'unwanted'(潜在不需要)，避免误拦正常新发布软件造成误伤。
function isMaliciousDanger(danger) {
  return danger === 'content' || danger === 'url' || danger === 'host';
}

// 推断本次下载的「来源页面」域名（优先 initiator/referrer，回退到本标签最近一次顶级导航）
function downloadSourceHost(item) {
  const src = item.initiator || item.referrer || '';
  let h = '';
  try { h = new URL(src).hostname.toLowerCase(); } catch (e) {}
  // 回退：referrer/initiator 为空时，用本标签「当前/上一跳」顶级导航页面定位来源
  // （meta refresh 秒跳下载常不带 referrer，但其发起页仍在导航历史里）
  if (!h && item.tabId && item.tabId >= 0) {
    const cand = lastTopUrl[item.tabId] || prevTopUrl[item.tabId] || '';
    if (cand) { try { h = new URL(cand).hostname.toLowerCase(); } catch (e) {} }
  }
  return h;
}

// 将标签页标记为「跳转链污染」（可被内容脚本在判定无害时通过 sf-clear-chain 自动清除）
function markTainted(item, host, state) {
  // 5.10：判据（无效 tabId / 已放行不标记 / hostname 回退）在 domain/tabstate/mutate.js
  const r = BG.TABSTATE_PURE.markTainted(state, { tabId: item.tabId, host: host });
  if (r.changed) saveState(r.state);
}

// 本标签页是否处于「跳转链污染」状态（曾由已判定的危险站跳转而来，且用户未放行）
function isTainted(state, tabId) { return BG.TABSTATE_PURE.isTainted(state, tabId); }

// 浏览器启动即把本地黑名单载入内存（服务 Worker 冷启动时也走这里），
// 使首个页面的比对不需要再等一次异步读取。
// 暖加载：仅当「总开关 + 该名单自身开关」都开启时才把名单搬进内存，避免默认关时白读 5MB 位图
async function warmCommunityLists() {
  try {
    if (!(await communityListsOn())) return;
    const s = await getSettings();
    if (s.openphish && s.openphish.enabled) loadOpenPhishDomains().catch(function () {});
    if (s.phishdestroy && s.phishdestroy.enabled) loadPhishDestroyDomains().catch(function () {});
    if (s.hagezi && s.hagezi.enabled) loadHaGeZiFilter().catch(function () {});   // IndexedDB 直接取位图，无需解码
    if (s.badware && s.badware.enabled) loadAdl('badware').catch(function () {});
    if (s.dsam && s.dsam.enabled) loadAdl('dsam').catch(function () {});
  } catch (e) {}
}

if (PF.runtime.onStartup) {
  PF.runtime.onStartup.addListener(function () {
    warmCommunityLists();
  });
}

PF.runtime.onInstalled.addListener(function (details) {
  // 5.11：默认值只在 src/data/settings-defaults.js 出现一次；「缺省键补进去、已有值不动」在 store
  _settings.ensureDefaults();
  _stats.ensure();   // 5.9：统计默认值只在 src/app/stats/store.js 出现一次
  /* 2026-12-04：首次安装标记 —— 设置页据此弹「先检查一下环境」。
     只认 reason === 'install'：升级（update / browser_update）不写，
     否则每个老用户升级后都会莫名其妙被问一次「你是什么装法」。
     清理由设置页负责（点确定或取消都清），所以这个提示一辈子只出现一次。 */
  try {
    if (details && details.reason === 'install') {
      PF.storage.local.set({ sfEnvPromptPending: true });
      /* 2027-01-01 P2：首次安装打开本地欢迎页（只认 install；升级 / 重载不弹） */
      try { if (PF.tabs && PF.tabs.create) PF.tabs.create({ url: PF.runtime.getURL('ui/welcome.html'), active: true }); } catch (e) {}
    }
  } catch (e) {
    console.warn('[SilverFoxBlocker] 首次安装标记写入失败（只影响那条新手提示）：', e && e.message ? e.message : e);
  }
  // 社区名单：仅在总开关与各名单开关都开启时预热内存，并在已启用时触发一次更新
  // （避免首次启用后 24h 内无名单可用；已更新的名单会被 maybeUpdate* 的 24h 幂等约束跳过）
  getSettings().then(function (s) {
    if (!(s && s.communityLists && s.communityLists.enabled)) return;
    const op = (s && s.openphish) || {};
    if (op.enabled) { loadOpenPhishDomains().catch(function () {}); maybeUpdateOpenPhish(false); }
    const pd = (s && s.phishdestroy) || {};
    if (pd.enabled) { loadPhishDestroyDomains().catch(function () {}); maybeUpdatePhishDestroy(false); }
    const hg = (s && s.hagezi) || {};
    if (hg.enabled) { loadHaGeZiFilter().catch(function () {}); maybeUpdateHaGeZi(false); }
    if (s && s.badware && s.badware.enabled) { loadAdl('badware').catch(function () {}); maybeUpdateAdl('badware', false); }
    if (s && s.dsam && s.dsam.enabled) { loadAdl('dsam').catch(function () {}); maybeUpdateAdl('dsam', false); }
  }).catch(function () {});
  // 2026-12-25：合作者官网名单（默认开启）—— 安装/升级/重载时若已到期（15 天）就补跑一次自动更新
  getSettings().then(function (s) {
    if (s && s.partnerSnapshot && s.partnerSnapshot.enabled !== false) maybeUpdatePartnerOfficial(false);
  }).catch(function () {});
  // OOBE 首次引导向导已移除：安装/升级不再弹出初始化设置页
  if (details.reason === 'update') {
    // 升级后自动打开设置页（更新日志放映页已移除，不再跳转 #sec=changelog）
    // 关键：在扩展管理页点「重新加载」也会触发 onInstalled(reason=update)，但此时
    // previousVersion 与当前版本号相同、并非真实升级——通过比较版本号过滤，
    // 避免每次重新加载扩展都误弹更新日志。
    var _curVer = (PF.runtime && PF.runtime.getManifest && PF.runtime.getManifest().version) || '';
    if (details.previousVersion && details.previousVersion !== _curVer) {
      try {
        PF.tabs.create({ url: PF.runtime.getURL('ui/options.html'), active: true });
      } catch (e) {
        try { PF.runtime.openOptionsPage(); } catch (_) {}
      }
    }
  }
});

// ===== 危险弹窗系统通知（Windows 右下角 toast）=====
// 由内容脚本（content.js 的 sfNotify）在命中危险时发 sf-notify 消息，后台用
// chrome.notifications 创建原生系统通知。相比声音提示更可靠，无需用户手势解锁。

// ===== 域名年龄查询（RDAP，异步，带缓存与超时）=====
// ① 用 rdap.org 公共引导服务（自动 302 跳转到权威 RDAP 服务器，支持 CORS），
//    无需依赖任何第三方代理，避免不可控外部依赖。
// ② 解析 events 中 eventAction==='registration' 的 eventDate 计算注册天数。
// ③ 失败（网络/CORS/该后缀不支持 RDAP/无注册事件）→ 返回 null，由评分引擎「无数据时优雅跳过」，
//    绝不因查不到而误判（沿用此前「域名年龄维度就绪待数据」的设计）。
// ④ 内存缓存查询结果（同会话内不重复查询），并限制缓存规模。
// ===== 5.10：域名年龄 —— 装配（解析在 domain，缓存 + 查询在 app）=====
// 旧实现（缓存 / 4s 超时 / 注册事件筛选）完整保留在
// .bak/20261202_0045_step5_10_tabstate_rdap/background.js 第 2137-2189 行。
const _age = BG.RDAP.createDomainAgeQuery({
  cache: BG.RDAP.createAgeCache({ now: function () { return Date.now(); } }),
  // 与 ICP 同理：包一层，测试先跑装配再换 fetch 桩时才生效
  fetch: function (url, opt) { return fetch(url, opt); },
  setTimeout: PORT_TIMEOUT,
  clearTimeout: PORT_CLEAR_TIMEOUT,
  createAbort: function () { return new AbortController(); },
  now: function () { return Date.now(); },
  daysFromRdap: BG.RDAP_PURE.daysFromRdap
});
// 薄壳：函数名与签名不变（sf-domain-age 分支按这个名字调用）；返回 { days, reason }
function queryDomainAge(domain) { return _age.queryDetailed(domain); }

// ===== 下载黑名单：被拦下载的载荷域名自动入库 + 跨站复用 =====
// 银狐的运营模式是「一次性落地页 + 复用载荷 CDN」：landing 域名批量换（今天 wps-xz.top、
// 明天 wps-dl.icu），但真正投木马的那个下载域名/对象存储桶往往连用几十个站。
// 因此每次真正取消一个下载时，就把该「下载文件所在注册域名」记下来；
// 下次任何页面（哪怕是全新未判危的落地页）指向同一载荷域名，即可立刻加分甚至直接拦，
// 无需重新把落地页判危一遍 —— 这就是「跨站复用」的价值。
//
// 防误伤三重保险（任何一条命中都不入库）：
//   ① 可信分发域名（GitHub / 微软 / npm / 各发行版镜像等 37 个，见 iocs.js TRUSTED_DOWNLOAD_HOSTS）；
//   ② 品牌官方域名（OFFICIAL_DOMAINS）；
//   ③ 用户信任白名单（settings.allowlist）。
// 另加：90 天自动过期、上限 500 条按最近命中时间淘汰、设置页可逐条删除或一键清空。
// ===== 5.8 自动学习的下载黑名单 → src/domain/dl-learn（纯算）+ src/app/dl-learn（编排）=====
// 纯计算（抠 URL / 解 token / 记账键 / 淘汰判定）在 domain 层；存储、日志、跟随、入库、嗅探
//   在 app 层，五个工厂彼此零 import，全部靠下面这些端口组合。
// 旧实现完整保留在 .bak/20261202_0015_step5_8_dllearn/background.js 的 2205-2649 行。
const _dlBlPure = BG.DLBL_PURE;

// 注册域名归约留在本文件：它属于域名层，不属于学习域（领域层另有一份会跑偏）
// 5.19：直接指向真正的实现，不再经过 _regDomain 这一层壳
// （原写法 `return _regDomain(h)` 是「壳转发壳」，tools/shell-map.js 会拦）。
function _dlRegDomain(h) { return BG.NET_PURE.registrableDomain(h); }

function _isSharedStorageHost(host) { return _dlBlPure.isSharedStorageHost(host); }
function _dlKeyFor(host) { return _dlBlPure.keyFor(host, _dlRegDomain); }

// 学习引擎装配。放在这里是因为要读设置缓存（可能尚未读过）——
//   所以 isFollowEnabled 写成取值函数而不是当场求值。
const DL_BL = (function () {
  const rs = _dlRegDomain;
  const atobFn = function (s) { return atob(s); };
  const decodeTarget = function (url, fromReg) {
    return _dlBlPure.decodeRedirectTarget(url, fromReg, atobFn, rs);
  };
  const keyForFn = function (h) { return _dlBlPure.keyFor(h, rs); };

  const log = BG.DLBL.createLearnLog({
    storage: PF.storage,
    now: function () { return Date.now(); },
    log: function (s) { try { console.log(s); } catch (e) {} }
  });

  const store = BG.DLBL.createDlBlacklist({
    storage: PF.storage,
    now: function () { return Date.now(); },
    isSharedStorageHost: _dlBlPure.isSharedStorageHost,
    pruneBlacklist: _dlBlPure.pruneBlacklist
  });

  const follow = BG.DLBL.createFetchFollower({
    fetch: function (u, o) { return fetch(u, o); },
    createAbortController: function () { return new AbortController(); },
    setTimeout: PORT_TIMEOUT, clearTimeout: PORT_CLEAR_TIMEOUT,
    now: function () { return Date.now(); }
  });

  const learner = BG.DLBL.createLearner({
    store: store,
    // 学习准入判定：受保护域名永不入库。它是拦截决策的事实来源，所以实现留在本文件。
    isProtected: _dlBlProtected,
    getSettings: getSettings,
    decodeTarget: decodeTarget,
    looksRedirect: _dlBlPure.looksRedirectEndpoint,
    resolveByFetch: function (url) { return follow.resolve(url); },
    isFollowEnabled: function () {
      // 5.11：同步读缓存（可能为 null = 还没读过），语义与旧的 _settingsCache 判断一致
      try { const c = _settings.peek(); return !(c && c.resolverFollow === false); } catch (e) { return true; }
    },
    regDomain: rs,
    keyFor: keyForFn,
    learnLog: log.learnLog
  });

  const sniffer = BG.DLBL.createSniffer({
    store: store,
    isProtected: _dlBlProtected,
    getSettings: getSettings,
    decodeTarget: decodeTarget,
    looksRedirect: _dlBlPure.looksRedirectEndpoint,
    keyFor: keyForFn,
    regDomain: rs,
    fileOfUrl: _fileOfUrl,
    learnLog: log.learnLog
  });

  return {
    store: store,
    learnLog: log.learnLog,
    learn: learner.learn,
    add: learner.add,
    learnPayloadHosts: sniffer.learnPayloadHosts,
    // ★ 2026-12-23：解析器跟随改为后台只读 fetch（不发标签页导航，避免 302 到附件时被 IDM 截走成真下载）
    resolveByFetch: follow.resolve
  };
})();

// ★ 2026-12-25：模板站 / 流量池灰名单（同域近期声称多个互不相关品牌 + 有下载入口）
//   只记「注册域 + 品牌/厂商标识 + 时间」到 storage.local.sfBrandPool；仅作 warn 级提示，
//   不写域名级连坐（sfBlockedHosts）、不进自动学习下载黑名单、不联网不上传。
const BRAND_POOL = BG.BRANDPOOL.createBrandPoolStore({
  storage: PF.storage,
  now: function () { return Date.now(); },
  regDomain: _dlRegDomain,
  isProtected: _dlBlProtected,
  getSettings: getSettings,
  // 2026-12-25：随包灰名单 gray/template-sites.json（人工确认后的模板站 / 流量池；只读本地）
  loadSnapshotText: function (url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.text(); });
  },
  getUrl: function (p) { return PF.runtime.getURL(p); }
});

// 以下四个保留原名：域内多处调用，薄壳让调用点与测试锚点都不用动
function _dlBlLoad() { return DL_BL.store.load(); }
function _dlBlSave() { DL_BL.store.save(); }
function _dlBlPrune() { return DL_BL.store.prune(); }
function _dlLearnLog(kind, url, host, note) { return DL_BL.learnLog(kind, url, host, note); }
function _dlBlProtected(host, settings) {
  const h = (host || '').toLowerCase();
  if (!h) return true;
  const trusted = (self.SF_IOCS && self.SF_IOCS.TRUSTED_DOWNLOAD_HOSTS) || [];
  if (hostMatch(h, trusted, 'customWhite')) return true;
  // ★ 2026-11-24：共享对象存储的桶名由**用户**随意指定，平台域名在官方表里不代表这个桶可信。
  //   实测 `zzz9.oss-cn-beijing.aliyuncs.com` 会因 `aliyuncs.com` 在官方域名表里而被判成 official，
  //   于是整条学习链路把它当「官方域名」跳过 —— 恶意样本恰恰最爱用这类桶。这里对共享存储只认
  //   trusted / 用户白名单，不再用平台后缀当挡箭牌（记账时也只会记到桶级，见 _dlKeyFor）。
  try {
    if (SF && SF.isOfficialDomain && !_isSharedStorageHost(h) && SF.isOfficialDomain(h)) return true;
  } catch (e) {}
  if (settings && hostMatch(h, settings.allowlist, 'customWhite')) return true;
  return false;
}
// ===== 学习链路（薄壳转发）=====
// 统一入库入口。四条路径（被拦下载 / 页面嗅探 / resolver 命中 / 302 下一跳）都走这里，
//   保证「同域过滤 + token 解码 + 受保护域名排除」只有一份实现。
function _dlLearn(url, meta) { return DL_BL.learn(url, meta); }
function dlBlacklistAdd(host, meta) { return DL_BL.add(host, meta); }
/* 旧（2026-12-23 前，任何学习条目都直接硬拦）：
function dlBlacklistHas(host) { return DL_BL.store.has(host, _dlKeyFor, _dlRegDomain); } */
// ★ 2026-12-23 名单治理：页面嗅探（via='sniff'）是低置信候选，默认不触发下载硬拦；
//   设置页开关 dlLearnHardBlock=true 时恢复旧行为（所有学习条目一律硬拦）。
//   高置信来源（被拦下载 / resolver / 302 观察 / token 解码）与命中 ≥2 次的嗅探条目始终可硬拦。
function dlBlacklistHas(host) {
  // 设置从同步缓存读取（onCreated 判链在 getSettings 之后，缓存已就绪；读不到按默认 false 处理）。
  let s = null;
  try { s = _settings.peek(); } catch (e) { s = null; }
  const _hardAll = !!(s && s.dlLearnHardBlock === true);
  const _accept = _hardAll ? null : _dlBlPure.isHardBlockableEntry;
  return DL_BL.store.has(host, _dlKeyFor, _dlRegDomain, _accept);
}
function dlBlacklistDomains() { return DL_BL.store.domains(); }
function learnPayloadHosts(msg) { return DL_BL.learnPayloadHosts(msg); }

// ★ 2026-11-29（v1.16.16）：「302 下一跳」的提前学习兜底判定。
//   背景：onBeforeRedirect 是唯一能在「浏览器发起下一跳连接之前」拿到明文目标域的钩子，
//   但旧实现要求探测标签页已存在，于是三种情况必然漏学：判定还没跑完 / tabId 为 -1 /
//   这一跳被归为非文档类请求。命中条件很窄，只认「本次请求本身就是跳转端点」——
//   否则广告跳转、统计重定向、短链都会被学成载荷域，黑名单半天就脏了。
function _dlRedirectLearnCandidate(d) { return _dlBlPure.redirectLearnCandidate(d, _dlRegDomain); }
// service worker 一启动就预热，保证 downloads.onCreated（同步判断）能立即查到黑名单
try { _dlBlLoad(); } catch (e) {}

// ★ 2026-11-29（v1.16.15）：启动标记。Firefox 的「存储」面板不会自动刷新，改了代码也看不出来；
//   这里在后台每次启动时写一条 sf_bg_boot，面板里看到版本号变了才说明新代码真的在跑。
try {
  const _sfBootVer = (PF.runtime.getManifest() || {}).version || '?';
  PF.storage.local.set({ sf_bg_boot: { v: _sfBootVer, t: Date.now() } });
  try { console.log('[dl-learn] boot v' + _sfBootVer + ' · 学习入口就绪'); } catch (e) {}
} catch (e) {}

// ===== 5.20 解析器跟随 → src/app/resolver/ =====
// 原先这里 198 行：两个 Map、收网逻辑、四个 webRequest/tabs 观察器、followResolver 本体。
// 现在：纯判定（子请求像不像下载物 / 是否同站）在 src/domain/resolver/，
//   编排（跟随、入库、通知）在 src/app/resolver/follow.js。
// ★ 2026-12-23：不再开隐身探测标签页（导航到 302 端点会被 IDM 截胡成真下载），改后台只读 fetch 跟随。
// install() 必须在本文件顶层**同步**调用：MV3 要求事件监听器在第一轮事件循环里挂好。
// 旧实现原文见 .bak/20261202_2325_step5_20_resolver_rescue/background.js 1560-1757 行。
const RESOLVER_FOLLOW = BG.RESOLVER.createResolverFollow({
  tabs: PF.tabs,
  webRequest: PF.webRequest,
  runtime: PF.runtime,
  now: function () { return Date.now(); },
  setTimeout: PORT_TIMEOUT,
  clearTimeout: PORT_CLEAR_TIMEOUT,
  // 包一层：_settings 是后装配的，直接取值会撞 TDZ
  settingsPeek: function () { try { return _settings.peek(); } catch (e) { return null; } },
  parseHost: parseHost,
  regDomain: _regDomain,
  classifyLink: function (u) { return (SF && SF.classifyLink) ? SF.classifyLink(u) : 'other'; },
  learn: dlBlacklistAdd,
  notifyTab: safeTabMsg,
  // 同样是后装配的壳，必须延迟到调用时求值
  redirectLearnCandidate: function (d) { return _dlRedirectLearnCandidate(d); },
  // ★ 2026-12-23：后台只读 fetch 跟随（不创建标签页、不触发浏览器下载栈）
  resolveByFetch: DL_BL.resolveByFetch,
  log: function (m) { try { console.log(m); } catch (e) {} }
});
RESOLVER_FOLLOW.install();
const followResolver = RESOLVER_FOLLOW.follow;


// ===== ICP 备案「权威核验」（多源 API + 24h 缓存 + 限流 + 超时）=====
// 背景：只扫「页面文本里的备案号」两头都会错——
//   ① 大量合法国内站点并不在页面上展示备案号 → 被误判「无备案」而白白加分；
//   ② 钓鱼站盗用他人备案号写在页脚 → 反被误判「合规」而放行（app-4399.com.cn 即此类）。
// 因此改为按域名调权威备案接口核验，页面文本扫描降级为兜底。
//
// 返回三态（缺一不可，判定逻辑见 analyzer.js 的 detIcpMissing / detIcpStolen）：
//   { queried:true,  hasIcp:true  } → 该域名确有备案主体 → 联动跳过仿冒类判定
//   { queried:true,  hasIcp:false } → 权威确认「本域名无备案」→ 页面若仍显示备案号即为盗用，重罚
//   { queried:false }              → 接口失败/限流/超时 → 回退页面文本扫描，绝不凭此加分
//
// ★ 隐私控制：本查询会把「注册域名」发给第三方备案接口，因此**绝不对所有站点查询**。
//   仅在 content.js 判定「确有核验价值」时才发起（详见 content.js needIcpVerify 门控）：
//   页面出现备案号需验真伪 / .cn 站点未找到备案号 / 已检出域名仿冒。
//   其余站点（绝大多数海外站与普通站）完全不触发任何外部请求。
// ===== 5.9：ICP 核验 —— 装配（协议表在 domain；缓存 / 限流 / 对冲在 app）=====
// 三态契约与隐私口径见上方注释；旧实现（含每个源的坑与两次实测修正）
// 完整保留在 .bak/20261202_0035_step5_9_icp_stats/background.js 第 2530-2787 行。
// 这里只做接线：判定由 BG.ICP_PURE 提供，宿主能力逐个注入。
const _icp = BG.ICP.createIcpQuery({
  providers: BG.ICP_PURE.ICP_PROVIDERS,
  cache: BG.ICP.createIcpCache({
    now: function () { return Date.now(); },
    isFresh: BG.ICP_PURE.isFresh,
    evictionKey: BG.ICP_PURE.evictionKey,
    okTtl: BG.ICP_PURE.ICP_TTL_OK,
    failTtl: BG.ICP_PURE.ICP_TTL_FAIL,
    max: BG.ICP_PURE.ICP_CACHE_MAX
  }),
  limiter: BG.ICP.createIcpRateLimiter({
    now: function () { return Date.now(); },
    admit: BG.ICP_PURE.admit
  }),
  // fetch 从全局取（service worker 与测试桩都在这里）。不能写成 `fetch: fetch`：
  // tools/test-icp-query.js 是先跑完本文件顶层装配、随后才换桩的，直接取引用会把
  // 装配那一刻的 fetch 固定下来，后面的桩永远不生效。
  fetch: function (url, opt) { return fetch(url, opt); },
  setTimeout: PORT_TIMEOUT,
  clearTimeout: PORT_CLEAR_TIMEOUT,
  createAbort: function () { return new AbortController(); }
});
// 薄壳：函数名与签名不变（sf-icp-verify 分支与 tools/test-icp-query.js 都按这个名字取）
function queryIcp(domain) { return _icp.query(domain); }




/* ============================================================================
 * 我的云端库（模板）
 * ----------------------------------------------------------------------------
 * 状态：整段已注释，不会影响当前任何功能。
 * 目的：日后用「我自己控制的静态源」替换上方原作者的云端名单。
 *
 * ── 启用步骤 ──────────────────────────────────────────────────────────────
 * 1) 准备静态 JSON 文件，结构见下方 MY_CLOUD_SAMPLE_PAYLOAD 注释；
 * 2) 托管到你可控的位置：GitHub Pages / Cloudflare Pages / Gitee Pages / 自建对象存储；
 * 3) 把 MY_CLOUD_OFFICIAL_URL 改成你的地址；
 * 4) 在 manifest.json 的 content_security_policy.extension_pages.connect-src 中加上你的域名。
 *    注意：background service worker 不受 extension_pages 的 CSP 约束，
 *    但 options.html 属于扩展页——若想在设置页手动刷新名单，必须加该条目；
 * 5) 签名：把 MY_CLOUD_PUBKEY_JWK 填为 JWK 公钥，源侧用对应私钥签名。
 *    强烈建议启用；否则源一旦被接管，攻击者即可让任意域名免检；
 * 6) 原作者的云端库代码（常量 / 同步 / 缓存 / 消息处理器）已于 2026-11-01 全部移除，
 *    本文件已不存在 CLOUD_OFFICIAL_URL、CLOUD_CACHE_KEY 等任何相关标识符。
 *    因此启用时只有一条路：整体启用下方 MY_CLOUD_* 全套。
 *    本模板已自带 _myCloudBuildSet（字符串校验建表）与 _myCloudSuffixHit（后缀查表）
 *    两个通用工具函数，不依赖任何已删除的代码，可直接开箱启用。
 * 7) 启用时还需恢复两处调用方：
 *    - 本文件：取消注释模板末尾的 sf-cloud-official 消息处理器
 *      （原处理器已随云端库一并删除）；
 *    - content/content.js：在 collectCriticalEnrichments 中恢复「云端库查询」步骤
 *      （已于 2026-11-01 一并移除，原文见 .bak_20261101010207_remove-cloud/content.js）；
 *    - rules/analyzer.js 的 EXTRA_OFFICIAL_SET 与 registerCloudOfficial 已保留，
 *      作为「运行时动态白名单」的注入槽位，可直接沿用，无需改动。
 *
 * ── 内容取舍建议 ──────────────────────────────────────────────────────────
 * - 名单不是越大越好。原作者那份是「热门站点榜」衍生（25 万条 / 3.94MB），
 *   语义是「该域名足够主流，不按仿冒站处理」，与「某软件官网」不是一回事。
 * - 自制名单建议只收录「本引擎实测误报 + 你人工复核过」的域名，
 *   几十到几百条即可，体积可忽略，也不会触及 10MB 的 storage.local 配额。
 * ============================================================================ */

// const MY_CLOUD_OFFICIAL_URL = 'https://你的域名/official-domains.json';
// const MY_CLOUD_CACHE_KEY = 'sfb_cloud_official';
// const MY_CLOUD_PUBKEY_JWK = null;             // 填 JWK 公钥即启用验签；null = 不校验（仅过渡期可接受）
// const MY_CLOUD_SYNC_THROTTLE_MS = 6 * 60 * 60 * 1000;
//
// // 期望的 JSON 结构（domains 是唯一参与签名的内容，其余字段不签名）
// // {
// //   "updated": "2026-11-01",
// //   "count": 2,
// //   "source": "SilverFoxBlocker 实测误报清单（人工复核后加入）",
// //   "domains": ["example.com", "sub.example.org"],
// //   "signature": "base64url( Ed25519 签名，签的是 JSON.stringify(domains) )"
// // }
//
// let _myCloudSet = null;
// let _myCloudMeta = { count: 0, updated: null, etag: null, cachedAt: 0 };
//
// // 通用工具：域名字符串校验后建 Set（剔除含空格 / 斜杠 / 连续点的异常项）
// function _myCloudBuildSet(arr) {
//   const set = new Set();
//   if (!Array.isArray(arr)) return set;
//   for (const d of arr) {
//     if (typeof d === 'string' && d.indexOf(' ') === -1 && d.indexOf('/') === -1 && d.indexOf('..') === -1) {
//       set.add(d.toLowerCase());
//     }
//   }
//   return set;
// }
//
// // 通用工具：标签对齐后缀匹配（与 analyzer.js 的 isOfficialDomain 同语义）
// function _myCloudSuffixHit(set, hostname) {
//   const h = (hostname || '').toLowerCase().replace(/^www\./, '');
//   if (!h) return null;
//   if (set.has(h)) return h;
//   let idx = h.indexOf('.');
//   while (idx !== -1) {
//     const suf = h.slice(idx + 1);
//     if (set.has(suf)) return suf;
//     idx = h.indexOf('.', idx + 1);
//   }
//   return null;
// }
//
// // 验签：未配置公钥时直接放行（仅过渡期使用）
// async function _myCloudVerify(payload) {
//   if (!MY_CLOUD_PUBKEY_JWK) return true;
//   const key = await crypto.subtle.importKey('jwk', MY_CLOUD_PUBKEY_JWK,
//     { name: 'Ed25519' }, false, ['verify']);
//   const data = new TextEncoder().encode(JSON.stringify(payload.domains));
//   const b64 = String(payload.signature || '').replace(/-/g, '+').replace(/_/g, '/');
//   const sig = Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); });
//   return crypto.subtle.verify({ name: 'Ed25519' }, key, sig, data);
// }
//
// async function myCloudSync(force) {
//   try {
//     const head = await fetch(MY_CLOUD_OFFICIAL_URL, { method: 'HEAD', cache: 'no-store' });
//     if (!head.ok) throw new Error('HEAD ' + head.status);
//     const etag = head.headers.get('etag');
//     if (!force && etag && etag === _myCloudMeta.etag) return;      // 未变化，复用已有缓存
//     const resp = await fetch(MY_CLOUD_OFFICIAL_URL, { cache: 'no-store' });
//     if (!resp.ok) throw new Error('GET ' + resp.status);
//     const j = await resp.json();
//     if (!Array.isArray(j.domains)) throw new Error('bad payload');
//     if (!(await _myCloudVerify(j))) throw new Error('signature mismatch');  // 验签失败一律拒绝，不降级
//     _myCloudSet = _myCloudBuildSet(j.domains);
//     _myCloudMeta = { count: j.domains.length, updated: j.updated || null, etag: etag, cachedAt: Date.now() };
//     await new Promise(function (done) {
//       chrome.storage.local.set({
//         [MY_CLOUD_CACHE_KEY]: {
//           domains: j.domains, updated: _myCloudMeta.updated,
//           etag: etag, cachedAt: Date.now()
//         }
//       }, function () {
//         if (chrome.runtime.lastError) console.warn('[myCloud] 写入失败：', chrome.runtime.lastError.message);
//         done();
//       });
//     });
//   } catch (e) {
//     /* 失败静默，保留旧缓存 */
//   }
// }
//
// // 启动：先读本地缓存秒级可用，再按需联网增量更新
// chrome.storage.local.get(MY_CLOUD_CACHE_KEY, function (res) {
//   const d = res && res[MY_CLOUD_CACHE_KEY];
//   if (d && Array.isArray(d.domains)) {
//     _myCloudSet = _myCloudBuildSet(d.domains);
//     _myCloudMeta = { count: d.domains.length, updated: d.updated || null, etag: d.etag || null, cachedAt: d.cachedAt || 0 };
//   }
//   if (!_myCloudMeta.cachedAt || (Date.now() - _myCloudMeta.cachedAt) >= MY_CLOUD_SYNC_THROTTLE_MS) {
//     myCloudSync(false);
//   }
// });
// chrome.runtime.onStartup.addListener(function () { myCloudSync(true); });
//
// // 内容脚本查询入口（启用模板时一并取消注释）
// // 注意：需同时恢复 content.js 里 collectCriticalEnrichments 的云端库查询步骤。
// chrome.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
//   if (!msg || msg.type !== 'sf-cloud-official') return;
//   const host = (msg.host || '').toLowerCase().replace(/^www\./, '');
//   const hit = _myCloudSet ? _myCloudSuffixHit(_myCloudSet, host) : null;
//   try { sendResponse({ official: !!hit, matched: hit || '' }); } catch (e) {}
// });


// ============================================================
// 银狐急救：自动抓取 360 系统急救箱（独立版64位）/ 火绒恶性木马专杀（无签名版）最新下载直链并触发浏览器下载
// 逻辑移植自用户提供的 Python 脚本（update_360jijiuxiang_multi.py / update_hrkill_unsign.py）
// ============================================================

const SF_RESCUE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

// ===== 5.20 急救工具直链 → src/app/rescue/ =====
// 原先这里 215 行：360 的两页抓取 + 路径正则 + bu-data 解包 + 去重挑版本，
// 火绒的五个服务器并行探测 + 倍增/二分找最高版本，外加「下载不成就退回备用直链」。
// 现在拆成两层：
//   · src/domain/rescue/  —— 文件名解析 / bu-data 解包 / 「最大存在版本」的二分（纯，零网络）
//   · src/app/rescue/     —— 抓页面、探测存在性、发起下载、兜底（端口注入）
// 本文件只注入宿主能力；SF_RESCUE_UA 仍留在这里（它是装配参数，不是逻辑）。
// 旧实现原文见 .bak/20261202_2325_step5_20_resolver_rescue/background.js 1955-2169 行。
const RESCUE = BG.RESCUE.createRescue({
  fetch: fetch,
  downloads: PF.downloads,
  runtime: PF.runtime,
  setTimeout: PORT_TIMEOUT,
  clearTimeout: PORT_CLEAR_TIMEOUT,
  AbortController: AbortController,
  atob: atob,
  TextDecoder: TextDecoder,
  ua: SF_RESCUE_UA
});
const sfHandleFetchRescue = RESCUE.handle;

// ===== 5.13：返回来源页域 → src/app/tabreturn/ =====
//   对照表（内存 + storage.session + 最多 20 条）在 store.js；
//   「关自己并激活来源页」的编排在 close-return.js；判定规则在 src/domain/tabreturn/。
//   旧实现完整保留在 .bak/20261202_1320_step5_13_return_net/background.js 第 2818-2916 行。
//
//   这个域搬走后，tabs handler 的 rememberReturnTab / closeAndReturn 两个端口
//   直接接到 _returnTabs / _returnClose —— 「端口指向本文件里的自由函数」这件事到此结束。

// ===== 5.12：消息分支已按 handler 分组搬到 src/app/handlers/ =====
// 九组各自一个文件、彼此零 import，只认编排层注入的端口（端口清单见各组文件头）。
// 注册全部集中在文件末尾（装配完成之后），原因见那里的注释。
// 旧实现完整保留在 .bak/20261202_1300_step5_12_handlers/background.js 第 2923-3470 行。

// ★★ 2026-10-15 修（赞助者反馈：「拦截记录一直是『未知域名』和 NaN/NaN NaN:NaN」）
//   根因是**发信方与收信方对字段位置的理解不一致**：
//     内容脚本发的是 `{ type:'sf-detected', hostname: location.hostname, data: result }`
//     —— hostname 在**信封顶层**；而这里调的是 `updateStats(msg.data)`
//     ⇒ `data.hostname` 恒为 undefined。
//   再叠加第二处：`analyze()` 返回的是 `{score,level,detected,official,spoof,reasons}`，
//     **根本没有 time 字段** ⇒ 记录的时间也是 undefined ⇒ 弹窗里
//     `new Date(undefined)` 渲染出「NaN/NaN NaN:NaN」（Invalid Date 不抛异常，
//     靠 try/catch 兜不住，见 popup.js 的 fmtTime）。
//   修法：① hostname 从信封传进来（保留 data 内字段作兼容）；② 时间一律由**后台盖章** ——
//   「记录时刻」本来就该是写这条记录的瞬间，不该依赖上报方给不给。
// ★★ 2026-10-28 修（抚州职院信息安全公告被「两次检测 / 拦截 2 次」）：
//   ① **去重**：同一标签页 15 秒窗口内的重复上报（首屏快判 + 异步补强重判）只保留一条记录，
//      以最后一次为准，绝不重复计数；
//   ② **仅 danger 计入「拦截风险网站」**（stats.warnings）：warn 只做页面内温和提示，
//      不计入拦截数、也不写拦截记录（content 端已不再为 warn 上报 sf-detected）。
// ===== 5.9：统计 —— 装配（记账规则在 domain，读写出口在 app）=====
// 三条规则（后台盖章时间 / 同标签 15s 去重 / 仅 danger 计数）的实现连同旧注释
// 完整保留在 .bak/20261202_0035_step5_9_icp_stats/background.js 第 3825-3914 行。
// 这里是本文件**唯一**读写 storage.local.stats 的地方：三处旧读改写（检测上报 /
// 页面级拦截计数 / 安装初始化）现在都走同一个工厂，默认值只出现一次。
const _stats = BG.STATS.createStatsStore({
  storage: PF.storage,
  now: function () { return Date.now(); },
  applyDetected: BG.STATS_PURE.applyDetected,
  bumpBlocks: BG.STATS_PURE.bumpBlocks
});
// 薄壳：函数名与签名不变（sf-detected 分支按这个名字调用，测试也按它取）
function updateStats(data, hostnameFromMsg, sender) { return _stats.record(data, hostnameFromMsg, sender); }

// ===== 分析闸门：默认拒绝（检测未出前先堵死该标签全部下载）=====
// ★ 2026-11-22：tabId 缺失时（网页 JS 匿名触发 / window.open / 新窗口下载常为 -1），
//   用 initiator / referrer 反查「当前正在分析」的标签页，避免这段窗口期被绕过。
//   命中多个时取第一个匹配的（同一 host 多标签同时分析的情形极少，且挂起只会更保守）。
// ===== 4.2 闸门状态机 → src/domain/download/analysis-gate.js =====
// 8 个函数的实现已下沉（状态转移 + 副作用端口注入）。4 张状态对象仍是 single source
// （851-854 行），以引用注入工厂；本处只留薄壳，旧实现完整保留在备份的 5213-5335 行。
function _analyzingTabBySource(item) { return _gate.analyzingTabBySource(item); }
function holdDownload(tabId, item) { return _gate.hold(tabId, item); }
function flushHeld(tabId) { return _gate.flush(tabId); }
function dropHeld(tabId, reason) { return _gate.drop(tabId, reason); }
function keepHeldPaused(tabId) { return _gate.keepPaused(tabId); }
function resolveAnalysis(tabId, level) { return _gate.resolve(tabId, level); }
function armAnalysis(tabId) { return _gate.arm(tabId); }

// ===== 5.14 拦截主流程 → src/app/download/{intake,on-created}.js =====
// 判定链 7 个同步早退 + 7 个异步早退的顺序、以及「先标记跳转链再取消」这类次序，
//   连同每条早退挡的是哪个真实案例，完整保留在 on-created.js 的文件头里。
// 21 个事实的字段清单（输入表）在 intake.js 的 MAIN_FACTS / SOURCE_FACTS。
// 旧实现完整保留在 .bak/20261202_1410_step5_14_oncreated/background.js 第 2871-3033 行。
//
// 这里只做接线：每个端口的 body 都是一行转调，判断与动作都在别处。
const _dlIntake = DLACT.createIntake({
  isMaliciousDanger: isMaliciousDanger,
  // 注意：这里**没有** parseHost —— 下载域在早退链之后先算好 host 再传进来，
  //   保证「一次下载只解析一次 URL」且时序与旧实现一致（见 intake.js 的 collectMain）。
  downloadSourceHost: downloadSourceHost,
  downloadSourceUrl: downloadSourceUrl,
  dlListTier: _dlListTier,
  isKnownBadFilename: isKnownBadFilename,
  isTrustedDownloadHost: isTrustedDownloadHost,
  isCloudWhiteUrl: isCloudWhiteUrl,
  dlBlacklistHas: dlBlacklistHas,
  hostMatch: hostMatch,
  isOfficialDomain: function (h) { return SF.isOfficialDomain(h); },
  dlBlProtected: _dlBlProtected,
  isHighRiskFile: isHighRiskFile,
  sourceHostOf: sourceHostOf,
  isTainted: isTainted,
  classifyLink: function (u) { return SF.classifyLink(u); },
  detectSpoof: function (h) { return SF.detectSpoof(h); },
  navTimeOf: function (tabId) { return navCommitTime[tabId]; },
  now: function () { return Date.now(); },
  autoWindowMs: AUTO_WINDOW_MS
});

const _dlOnCreated = DLACT.createOnCreatedHandler({
  parseHost: parseHost,
  // ① 解析器探测页
  resolverProbe: {
    has: function (tabId) { return RESOLVER_FOLLOW.isProbe(tabId); },
    end: RESOLVER_FOLLOW.end,
    cancelAndErase: _cancelAndErase
  },
  // ② 静默重下的 URL 标记（判安后自己重发的那一条）
  reissued: {
    has: function (url) { return reissuedUrls.has(url); },
    clear: function (url) { reissuedUrls.delete(url); }
  },
  // ③⑤⑥ 放行账本：本 URL / 本标签临时窗 / 站点完全放行
  allowed: {
    isAllowed: isAllowedDownload,
    isTempTab: isTabTempAllowed,
    isSourceReleased: isSourceReleased
  },
  // ④ 只放行本扩展自己发起的下载
  isSelfExtension: function (id) { return id === PF.runtime.id; },
  // 云端名单 + 设置 + 授权表 + 站点表，四份异步状态的就绪门
  ready: function () { return Promise.all([getSettings(), cloudReady(), _authReady, _siteReady]); },
  checkAutoDownload: checkAutoDownload,
  warnSharedPayload: _warnSourceSharedPayload,
  confirmHighRisk: confirmHighRiskDownload,
  siteKeyOfItem: _siteKeyOfItem,
  // ⑨ 分析闸门（四张状态对象仍是文件顶部的 single source，这里只给判定与挂起）
  gate: {
    analyzingTabOf: _analyzingTabBySource,
    isAnalyzing: function (tabId) { return analysisState[tabId] === 'analyzing'; },
    hasPass: function (id) { return _A.hasPass(id); },
    clearPass: function (id) { _A.clearPass(id); },
    hold: holdDownload
  },
  intake: _dlIntake,
  guard: {
    judgeMain: GUARD.judgeMainDownload,
    judgeSource: GUARD.judgeSourceStage,
    BLOCK: GUARD.MAIN_ACTION.BLOCK,
    BLOCK_ASK: GUARD.MAIN_ACTION.BLOCK_ASK,
    SKIP: GUARD.MAIN_ACTION.SKIP
  },
  cancelDownload: cancelDownload,
  markTainted: markTainted,
  noteUnattributed: _noteUnattributed,
  loadState: loadState,
  log: function (m) { try { console.log(m); } catch (e) {} }
});

if (PF.downloads && PF.downloads.onCreated) {
  PF.downloads.onCreated.addListener(_dlOnCreated);
}

// ===== Chrome 自带 Safe Browsing 兜底：danger 常在下载「创建后」才经云查返回 =====
//   例如 onCreated 时 danger 仍为 safe，数秒后 onChanged 才变为 content/url/host。
//   这里监听 danger 变化，命中恶意判定时取消（未完成）或弹窗警告（已落地无法撤回）。
if (PF.downloads && PF.downloads.onChanged) {
  PF.downloads.onChanged.addListener(function (delta) {
    if (!delta || delta.id == null) return;
    if (!(delta.danger && delta.danger.current) || !isMaliciousDanger(delta.danger.current)) return;
    const id = delta.id;
    getSettings().then(function (settings) {
      if (!settings.enabledGlobal || !settings.autoBlockDownloads) return;
      PF.downloads.search({ id: id }, function (items) {
        if (!items || !items.length) return;
        const it = items[0];
        if (isAllowedDownload(it.url, it.tabId) || it.byExtensionId) return; // 用户已明确放行 / 扩展自身发起
        // 「仍要下载」临时放行窗口 / 「完全放行」来源页：同样放过，避免 Safe Browsing 延迟判定又取消它
        if (isTabTempAllowed(it.tabId)) return;
        if (it.tabId && it.tabId >= 0 && lastTopUrl[it.tabId]) {
          const hh = parseHost(lastTopUrl[it.tabId]);
          if (hh && _tabState.releasedHost(hh)) return;
        }
        const tabIds = it.tabId >= 0 ? [it.tabId] : [];
        const h = parseHost(it.url);
        if (it.state === 'complete') {
          // 已落地到磁盘：cancel 无效，但仍弹窗警告用户文件可疑
          tabIds.forEach(function (tid) {
            if (tid != null) {
              try { safeTabMsg(tid, { type: 'sf-download-blocked', host: h, url: it.url, filename: it.filename }); } catch (e) {}
            }
          });
          return;
        }
        if (it.state === 'interrupted') return; // 已中断，无需再处理
        cancelDownload(it.id, h, tabIds, it.url, it.filename);
      });
    });
  });
}

// ===== 检测银狐「跳转链」：危险站 A 自动跳转到新站 B 时，把 B 标记为污染 =====
if (PF.webNavigation && PF.webNavigation.onCommitted) {
  PF.webNavigation.onCommitted.addListener(function (details) {
    if (details.frameId !== 0) return; // 只处理顶级框架
    const _navUrl = details.url || '';
    let _navProto = '';
    try { _navProto = new URL(_navUrl).protocol; } catch (e) {}
    if (_navProto !== 'http:' && _navProto !== 'https:') return; // 仅对 http(s) 网页起闸；浏览器内部页/扩展页不闸
    const tabId = details.tabId;
    // ★ 分析闸门：页面提交即进入「检测中」状态，该标签下载先默认拒绝（内容脚本回传判定后解除）
    armAnalysis(tabId);
    // ★ 2026-11-23：记「跳转下载意图」——3s 内这个 tab 刚点过带下载语义的链接，
    //   说明这次跳转是用户点下载带过来的（随后新页面自己开始下载属正常链路）。
    try {
      const _now = Date.now();
      for (let i = _G.list().length - 1; i >= 0; i--) {
        const g = _G.list()[i];
        if (_now - g.at > 3000) break;
        if (g.dl && g.tabId === tabId) { _A.setNavIntent(tabId, 2, _now); break; }
      }
    } catch (e) {}
    const url = _navUrl;
    let host = '';
    try { host = new URL(url).hostname.toLowerCase(); } catch (e) {}
    try { BEHAVIOR_CHAIN.push(tabId, host); } catch (e) {}
    const prev = lastTopUrl[tabId] || '';
    let prevHost = '';
    try { prevHost = new URL(prev).hostname.toLowerCase(); } catch (e) {}
    navCommitTime[tabId] = Date.now(); // 记录本次导航提交时间，供自动下载竞速判定使用
    prevTopUrl[tabId] = prev; // 记下「上一跳」页面，供下载来源归属回退使用
    loadState().then(function (state) {
      // A(危险) → B(新域名)：标记 B 为跳转链污染（判据在 domain/tabstate/mutate.js 的 chainTo）
      const r = BG.TABSTATE_PURE.chainTo(state, { tabId: tabId, host: host, prevHost: prevHost });
      if (r.changed) saveState(r.state);
      lastTopUrl[tabId] = url;
    });
  });
}

// ===== SPA 路由变化（pushState / replaceState）也要重新起闸（2026-11-11 新增）=====
//   为什么必须单独监听：上面的 onCommitted 只在「真实导航」（整页加载、前进后退）时触发。
//   SPA 用 history.pushState 换路由时既不重载文档、也不再触发 onCommitted，内容脚本也不会
//   重新注入 —— 结果是第二个路由起 analysisState 永远停在上一个页面的结论：
//     · 上一页 safe → 新路由完全没有「判定前默认拒绝」窗口，下载直接落到名单判定；
//     · 上一页 danger → 新路由被上一页的判危状态按住，连「仍要下载」的释放对象都是旧 host。
//   内容脚本侧另有 popstate/hashchange + URL 轮询做重判（见 content.js 的 installSpaRouteWatch），
//   这里只负责后台闸门与 URL 记账，两边互为双保险。
//   注：不在这里复刻「A(危险)→B(新域名) 跳转链污染」逻辑 —— SPA 路由通常同域内切换，
//       跨域 pushState 会被浏览器拒绝，链污染只在整页跳转时才有意义。
if (PF.webNavigation && PF.webNavigation.onHistoryStateUpdated) {
  PF.webNavigation.onHistoryStateUpdated.addListener(function (details) {
    if (details.frameId !== 0) return;                 // 只处理顶级框架
    const _sUrl = details.url || '';
    let _sProto = '';
    try { _sProto = new URL(_sUrl).protocol; } catch (e) {}
    if (_sProto !== 'http:' && _sProto !== 'https:') return;
    const tabId = details.tabId;
    if (tabId == null || tabId < 0) return;
    let host = '';
    try { host = new URL(_sUrl).hostname.toLowerCase(); } catch (e) {}
    // ★ 同 URL / 仅锚点变化 → 不是换路由，直接跳过。
    //   必须跳过：很多框架每次 setState 都会 replaceState 一次，若每次都重新 armAnalysis，
    //   就会出现「页面早已判安全、闸门却又被关 11s」的假拦截（下载被取消再静默重下）。
    const _prevNavUrl = lastTopUrl[tabId] || '';
    const _noHash = function (s) { const i = String(s).indexOf('#'); return i === -1 ? String(s) : String(s).slice(0, i); };
    if (_prevNavUrl && _noHash(_prevNavUrl) === _noHash(_sUrl)) return;
    // 与 onCommitted 同语义：进入「检测中」，该标签的下载先默认拒绝
    armAnalysis(tabId);
    // URL 记账必须同步更新：下载来源归属（downloadSourceHost/Url）、自动下载竞速、
    // 以及 URL 级云端名单（cloudBlackPath/cloudWhitePath）全都读这几个变量。
    navCommitTime[tabId] = Date.now();
    prevTopUrl[tabId] = lastTopUrl[tabId] || '';
    lastTopUrl[tabId] = _sUrl;
    // 同一标签换了 host（少见：SPA 内二次跳转到别的域）→ 上一页的判危/放行状态作废，
    // 否则「仍要下载」的临时放行窗口会把新域也一并放开。
    loadState().then(function (state) {
      // 5.10：「换 host 就作废判危状态」的判据在 domain/tabstate/mutate.js
      const r = BG.TABSTATE_PURE.dropIfHostChanged(state, { tabId: tabId, host: host });
      if (r.changed) saveState(r.state);
    });
  });
}


function cancelDownload(id, host, tabIds, url, filename, extBlock) {
  return _dlActions.cancelDownload(id, host, tabIds, url, filename, extBlock);
}

// ===== 5.4 标签页状态清理 → src/app/tabs/state-cleanup.js =====
// 清 7 张会话表 + dangerTabs 的逻辑作为 clearTab 回调留在编排层（它们是 single source），
// app 工厂只负责「onRemoved 到来时调一次」。旧实现完整保留在备份的 5768-5782 行。
TABS.createStateCleanup({
  PF: PF,
  clearTab: function (tabId) {
    if (lastTopUrl[tabId]) delete lastTopUrl[tabId];
    if (prevTopUrl[tabId]) delete prevTopUrl[tabId];
    if (navCommitTime[tabId]) delete navCommitTime[tabId];
    try { BEHAVIOR_CHAIN.clear(tabId); } catch (e) {}
    if (analysisState[tabId]) delete analysisState[tabId];
    if (analysisTimers[tabId]) { clearTimeout(analysisTimers[tabId]); delete analysisTimers[tabId]; }
    if (heldDownloads[tabId]) delete heldDownloads[tabId];
    try { if (lastVerdictLevel[tabId]) delete lastVerdictLevel[tabId]; } catch (e) {}
    loadState().then(function (state) {
      const r = BG.TABSTATE_PURE.dropTab(state, tabId);
      if (r.changed) saveState(r.state);
    });
  }
}).install();

/* ==========================================================================
 * 5.3：自动更新域（薄编排壳）
 * --------------------------------------------------------------------------
 * 本域逻辑已整体下沉到 bg/background-main.js：
 *   · 纯逻辑  src/domain/autoupdate/   版本比较 / 名单结构识别（零宿主、零 CJK）
 *   · 编排    src/app/autoupdate/      徽标 / 通知 / 版本检查 / 名单同步（端口注入）
 *   · 端口    src/app/autoupdate/ports.js  storage / fetch / 定时器 / 时钟
 * 这里只做三件事（编排者的职责）：
 *   1) 实例化工厂，把宿主（PF / SFBG / fetch / setTimeout）显式注入；
 *   2) 注册闹钟 / 通知点击 / 启动补偿事件，把回调指向工厂方法；
 *   3) 把 auto-update 的四条消息分派给工厂方法。
 * 单轮锁（sfAutoVerInFlight / sfAutoCloudInFlight）、90% 闸门（SF_AUTO_DUE_RATIO）、
 * 写盘标记（sfAutoMarkRun）都随工厂下沉；变量名在本壳里保留，便于定位与测试锚点。
 * ========================================================================== */
const AUTO = BG.AUTO || {};
const SF_AUTO_VER_ALARM = AUTO.VER_ALARM;         // 'sfAutoCheckUpdateAlarm'
const SF_AUTO_CLOUD_ALARM = AUTO.CLOUD_ALARM;     // 'sfAutoCloudSyncAlarm'
const SF_AUTO_VER_PERIOD = AUTO.VER_PERIOD;       // 360（6 小时）
const SF_AUTO_CLOUD_PERIOD = AUTO.CLOUD_PERIOD;   // 1440（24 小时）
const SF_AUTO_UPDATE_KEY = AUTO.UPDATE_KEY;
const SF_AUTO_LAST_VER_KEY = AUTO.LAST_VER_KEY;
const SF_AUTO_LAST_CLOUD_KEY = AUTO.LAST_CLOUD_KEY;
const SF_AUTO_DUE_RATIO = AUTO.DUE_RATIO;         // 单一真源在 app/autoupdate/config.js；这里只是本域的引用名
const SF_NOTIFY_UPDATE_KEY = AUTO.NOTIFY_UPDATE_KEY;
const SF_NOTIFIED_VER_KEY = AUTO.NOTIFIED_VER_KEY;
const SF_AUTO_CLOUD_KEYS = AUTO.CLOUD_KEYS;

// 宿主端口：PF 就是 chrome（同一对象引用），fetch / 定时器 / 时钟显式注入给工厂。
const AUTO_FLAGS = AUTO.createFlags(PF.storage, { now: function () { return Date.now(); }, ratio: SF_AUTO_DUE_RATIO });
const AUTO_FETCH = AUTO.createFetchJson({
  fetch: (typeof fetch === 'function') ? fetch : null,
  AbortController: (typeof AbortController !== 'undefined') ? AbortController : null,
  setTimeout: PORT_TIMEOUT, clearTimeout: PORT_CLEAR_TIMEOUT
});
// 清洗仍复用 analyzer / iocs（运行期全局，不进 bundle），以回调形式注入名单同步器。
function _autoSanitize(arr, listKind) {
  const A = (typeof self !== 'undefined' && self.SF_ANALYZER) || null;
  if (!A || typeof A.sanitizeCloudDomains !== 'function') {
    throw new Error('后台缺少 analyzer，已跳过（不写未经清洗的名单）');
  }
  return A.sanitizeCloudDomains(arr, { allowWild: true, listKind: listKind });
}
function _autoNormCorrect(arr) {
  // 纯逻辑（输入形态解析 / 品牌清洗 / 去重 / 选主域名）已下沉 src/domain/autoupdate/correct.js；
  // 这里只提供宿主能力：SF_IOCS 是 190 KB 运行期特征库，不进 bundle，故以参数注入。
  const I = (typeof self !== 'undefined' && self.SF_IOCS) || null;
  if (!I || typeof I.normalizeCorrectSites !== 'function') return [];
  return BG.AUTO_CLOUD_PURE.normalizeCorrectSites(arr, I.normalizeCorrectSites.bind(I));
}

// 徽标：唯一出口 sfUpdateBadgeApply（保留函数锚点，真实逻辑在 AUTO.createBadge）
const AUTO_BADGE = AUTO.createBadge({
  action: PF.action, runtime: PF.runtime, storage: PF.storage,
  t: function (zh, en) { return sfErrText(zh, en); },
  normTag: BG.AUTO_VERSION.normTag, cmpVersion: BG.AUTO_VERSION.cmpVersion,
  UPDATE_KEY: SF_AUTO_UPDATE_KEY
});
function sfUpdateBadgeApply(latest, local) { return AUTO_BADGE.apply(latest, local); }
function sfUpdateBadgeRestore() { return AUTO_BADGE.restore(); }

// 系统通知：独立开关 + 同版本只提醒一次
const AUTO_NOTIFY = AUTO.createNotify({
  notifications: PF.notifications, storage: PF.storage, runtime: PF.runtime, tabs: PF.tabs,
  t: function (zh, en) { return sfErrText(zh, en); },
  normTag: BG.AUTO_VERSION.normTag, cmpVersion: BG.AUTO_VERSION.cmpVersion,
  NOTIFY_UPDATE_KEY: SF_NOTIFY_UPDATE_KEY, NOTIFIED_VER_KEY: SF_NOTIFIED_VER_KEY,
  // 5.4：创建通知与「点击时认不认这条通知」共用同一个前缀（原来 notify.js 自己拼一份，
  //   改动格式就会出现「通知弹得出来、点了没反应」）。
  NID_PREFIX: NOTIFY_NS.UPDATE,
  log: console.log.bind(console)
});
function sfUpdateNotify(latest, local) { return AUTO_NOTIFY.fire(latest, local); }
function sfUpdateNotifyOpen(nid) { return AUTO_NOTIFY.open(nid); }

/* ===== 5.37：这个扩展是怎么装上的（商店版 / 开发人员模式），只在自动检查里用 =====
   判据与设置页 updater.js 的 sfInstallEnv 完全一致，三处（这里 / 页面 / 注释）同口径：
     · manifest 里带 update_url  → 商店安装（浏览器会往它维护的那份 manifest 里注入）；
     · 扩展 ID 等于商店条目 ID   → 商店安装（开发人员模式加载的 ID 由本地路径哈希得出，撞不上）；
     · 两条都不中               → 开发人员模式。
   商店版的自动检查只问浏览器自己的商店（原生 runtime.requestUpdateCheck），
   不问 GitHub，也不问「另一家」商店 —— 那个 ID 在这台机器上根本不存在。 */
const SF_STORE_IDS = { edge: 'hckibmmlfmcgpelphibapghnlbcjkmih', chrome: 'dgjofohpfdhhlnflgpkjpjabnnpbbaab' };

function sfInstallEnv() {
  const env = { fromStore: false, via: 'dev', browser: 'chrome' };
  try {
    const ua = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    env.browser = (/Edg\//.test(ua) || /EdgA\//.test(ua)) ? 'edge' : 'chrome';
  } catch (e) {}
  try {
    const mf = PF.runtime.getManifest() || {};
    const id = String(PF.runtime.id || '');
    if (mf.update_url) { env.fromStore = true; env.via = 'update_url'; }
    else if (id && (id === SF_STORE_IDS.edge || id === SF_STORE_IDS.chrome)) { env.fromStore = true; env.via = 'id'; }
  } catch (e) {}
  return env;
}

// 原生商店更新检查：只回答状态码。无 update_url / 被策略禁用时不回调，所以有超时兜底。
const AUTO_STORE_CHECK = {
  isStore: function () { return sfInstallEnv().fromStore; },
  check: function () {
    return new Promise(function (resolve) {
      let done = false;
      const finish = function (st) { if (done) return; done = true; resolve(String(st || '')); };
      try {
        if (!PF.runtime.requestUpdateCheck) { finish('unsupported'); return; }
        PF.runtime.requestUpdateCheck(function (status) { finish(status || ''); });
      } catch (e) { finish('unsupported'); }
      PORT_TIMEOUT(function () { finish('timeout'); }, 8000);
    });
  }
};

// 版本检查编排
const AUTO_CHECK = AUTO.createCheck({
  flags: AUTO_FLAGS, fetchJson: AUTO_FETCH, releaseApi: AUTO.RELEASE_API,
  headers: { 'Accept': 'application/vnd.github+json' }, timeoutMs: 12000,
  UPDATE_KEY: SF_AUTO_UPDATE_KEY, LAST_VER_KEY: SF_AUTO_LAST_VER_KEY,
  storage: PF.storage, runtime: PF.runtime,
  normTag: BG.AUTO_VERSION.normTag, cmpVersion: BG.AUTO_VERSION.cmpVersion,
  badge: AUTO_BADGE, notify: AUTO_NOTIFY,
  storeCheck: AUTO_STORE_CHECK,   // 5.37：商店版走浏览器原生更新检查
  /* 5.38：三组开关按通道分开 —— channel() 回答「这台机器该走哪条」，
     notifyKeys 是通道 → 通知开关键（三组互不影响）。 */
  channel: function () { const e = sfInstallEnv(); return e.fromStore ? e.browser : 'github'; },
  notifyKeys: AUTO.VER_NOTIFY_KEYS,
  verPeriod: SF_AUTO_VER_PERIOD, now: function () { return Date.now(); },
  log: console.log.bind(console), warn: console.warn.bind(console)
});
// 单轮锁变量保留为锚点：真实锁在 AUTO_CHECK.isBusy() 内
let sfAutoVerInFlight = null;
async function sfAutoCheckUpdate(force) {
  // 真实单轮锁在 AUTO_CHECK 内部；这里只维护同名锚点，且必须复位，否则并发后永久停在 true。
  try { return await AUTO_CHECK.run(force); }
  finally { sfAutoVerInFlight = AUTO_CHECK.isBusy() ? true : null; }
}
async function sfAutoCheckUpdateOnce() { return AUTO_CHECK.once(); }

// 名单同步编排（sfAutoPull / sfAutoSameList 是锚点，真实逻辑在工厂内）
/* 2027-01-01 P1：云端更新载荷验签（BG.verifyCloudPayload 由 entries/background.js 提供；
   缺签名 / 被篡改 / 公钥不符 → false，三个同步工厂都拒绝写入）。 */
function _autoVerifyCloudSig(obj) { return BG.verifyCloudPayload(obj); }
const AUTO_CLOUD = AUTO.createCloudSync({
  flags: AUTO_FLAGS, fetchJson: AUTO_FETCH, storage: PF.storage, runtime: PF.runtime,
  CLOUD_KEYS: SF_AUTO_CLOUD_KEYS, CLOUD_API: AUTO.CLOUD_API, CLOUD_API_KEY: AUTO.CLOUD_API_KEY,
  LAST_CLOUD_KEY: SF_AUTO_LAST_CLOUD_KEY, cloudPeriod: SF_AUTO_CLOUD_PERIOD,
  // 旧：extractDomains: BG.AUTO_CLOUD_PURE.extractDomains, sameList: BG.AUTO_CLOUD_PURE.sameList,
  extractDomains: BG.AUTO_CLOUD_PURE.extractDomains, sameList: BG.AUTO_CLOUD_PURE.sameList,
  /* 2026-12-16：名单分发日期识别/比较/上次日期读取（纯函数在 domain/autoupdate/cloud.js） */
  cloudVersionOf: BG.AUTO_CLOUD_PURE.cloudVersionOf,
  cloudStoredVersion: BG.AUTO_CLOUD_PURE.cloudStoredVersion,
  cloudVersionOlder: BG.AUTO_CLOUD_PURE.cloudVersionOlder,
  verifySig: _autoVerifyCloudSig,
  sanitize: _autoSanitize, normCorrect: _autoNormCorrect,
  log: console.log.bind(console), warn: console.warn.bind(console), now: function () { return Date.now(); }
});
let sfAutoCloudInFlight = null;
async function sfAutoPull(type) { return AUTO_CLOUD.pull(type); }
async function sfAutoCloudSyncOnce(force) {
  try { return await AUTO_CLOUD.run(force); }
  finally { sfAutoCloudInFlight = AUTO_CLOUD.isBusy() ? true : null; }
}
// ★ 2026-12-25：云端灰名单（模板站 / 流量池）独立同步：Worker 超时 / 失败自动回退加密镜像
//   （Cloud/graylist.json.enc，GitHub raw → 公共反代 → Gitee raw，本机解密）；写 storage.local.sfCloudGray。
const AUTO_GRAY = AUTO.createGraySync({
  flags: AUTO_FLAGS, fetchJson: AUTO_FETCH, storage: PF.storage, runtime: PF.runtime,
  CLOUD_API: AUTO.CLOUD_API, CLOUD_API_KEY: AUTO.CLOUD_API_KEY,
  CLOUD_KEY: AUTO.CLOUD_GRAY_KEY, LAST_KEY: AUTO.LAST_GRAY_KEY, grayPeriod: AUTO.GRAY_PERIOD,
  apiTimeout: AUTO.CLOUD_GRAY_API_TIMEOUT, mirrorTimeout: AUTO.CLOUD_GRAY_MIRROR_TIMEOUT,
  mirror: AUTO.CLOUD_MIRROR,
  verifySig: _autoVerifyCloudSig,
  decryptSnapshot: function (env) {
    return BG.decryptCloudEnvelope(env, AUTO.CLOUD_MIRROR.encryptPass, AUTO.CLOUD_MIRROR.encryptTag);
  },
  cloudVersionOf: BG.AUTO_CLOUD_PURE.cloudVersionOf,
  cloudStoredVersion: BG.AUTO_CLOUD_PURE.cloudStoredVersion,
  cloudVersionOlder: BG.AUTO_CLOUD_PURE.cloudVersionOlder,
  log: console.log.bind(console), warn: console.warn.bind(console), now: function () { return Date.now(); }
});
let sfAutoGrayInFlight = null;
async function sfAutoGraySyncOnce(force) {
  try { return await AUTO_GRAY.run(force); }
  finally { sfAutoGrayInFlight = AUTO_GRAY.isBusy() ? true : null; }
}
// ★ 2026-12-31：云端聚类快照（自动上报聚类产出的模板 / 套件签名；仅用于 warn 级提示）。
//   与灰名单同通道：Worker /list?type=cluster → 加密镜像 Cloud/cluster-snapshot.json.enc；
//   写 storage.local.sfCloudCluster。默认随云端名单同步一起跑（同一枚每日闹钟 / 开关）。
const AUTO_CLUSTER = AUTO.createClusterSync({
  flags: AUTO_FLAGS, fetchJson: AUTO_FETCH, storage: PF.storage, runtime: PF.runtime,
  CLOUD_API: AUTO.CLOUD_API, CLOUD_API_KEY: AUTO.CLOUD_API_KEY,
  CLOUD_KEY: AUTO.CLOUD_CLUSTER_KEY, LAST_KEY: AUTO.LAST_CLUSTER_KEY, clusterPeriod: AUTO.CLUSTER_PERIOD,
  apiTimeout: AUTO.CLOUD_CLUSTER_API_TIMEOUT, mirrorTimeout: AUTO.CLOUD_CLUSTER_MIRROR_TIMEOUT,
  mirror: AUTO.CLOUD_CLUSTER_MIRROR,
  verifySig: _autoVerifyCloudSig,
  decryptSnapshot: function (env) {
    return BG.decryptCloudEnvelope(env, AUTO.CLOUD_CLUSTER_MIRROR.encryptPass, AUTO.CLOUD_CLUSTER_MIRROR.encryptTag);
  },
  log: console.log.bind(console), warn: console.warn.bind(console), now: function () { return Date.now(); }
});
let sfAutoClusterInFlight = null;
async function sfAutoClusterSyncOnce(force) {
  try { return await AUTO_CLUSTER.run(force); }
  finally { sfAutoClusterInFlight = AUTO_CLUSTER.isBusy() ? true : null; }
}
// 旧实现（已下沉，正文保留在此注释中备查，不参与执行）：
//   sfAutoPull(): fetchJson(CLOUD_API+'?type='+... ) → sfAutoExtractDomains → sfAutoSanitize(listKind)
//   sfAutoCloudSyncOnce(): if (sfAutoCloudInFlight) busy → sfAutoDue(90%) → sfAutoCloudSyncOnceInner
//   sfAutoCloudSyncOnceInner(): Promise.all([sfAutoPull('white'), sfAutoPull('black')]) 任一失败不写盘；
//     sameW/sameB/sameC/sameE 比较后「if (!sameW) payload[SF_AUTO_CLOUD_KEYS.white] = white.list」只写变化项；
//     sfAutoMarkRun(SF_AUTO_LAST_CLOUD_KEY) 只在两份都写成功后调用。

// 写盘标记锚点：工厂内部只在「查到合法版本号 / 两份名单都写成功」后调用：
//   sfAutoMarkRun(SF_AUTO_LAST_VER_KEY)   —— 版本检查成功
//   sfAutoMarkRun(SF_AUTO_LAST_CLOUD_KEY) —— 名单同步两份都成功
// 失败不写，下次启动 / 下个闹钟还会再试。真实执行由工厂负责，这里是锚点函数。
function sfAutoMarkRun(key) { return AUTO_FLAGS.markRun(key); }
void sfAutoMarkRun;

// 闹钟：已存在就不动（保留原有周期与下次触发时间），只有缺了才创建
function sfAutoEnsureAlarm(name, period, firstDelay) {
  // 5.4：真实逻辑在 src/app/alarms/schedule.js（ensurePeriodic：存在即不重建）。
  //   保留同名锚点，下面两行调用与测试断言不变。
  ALARM_SCHED.ensurePeriodic(name, period, firstDelay);
}
sfAutoEnsureAlarm(SF_AUTO_VER_ALARM, SF_AUTO_VER_PERIOD, 2);
sfAutoEnsureAlarm(SF_AUTO_CLOUD_ALARM, SF_AUTO_CLOUD_PERIOD, 5);
// worker 每次唤醒先按缓存还原徽标（不联网），红点不会因 worker 重启消失
sfUpdateBadgeRestore();

// 5.4：登记进全局唯一的闹钟表（监听器在文件顶部只挂了一次）。
// 2026-12-14：暂停待确认的兜底闹钟（页面关了 / 消息没送到时，到点仍然要取消）
ALARM_REG.define(ALARM_NAMES.dlHold, function () { return _dlActions.expireDue(); });
ALARM_REG.define(SF_AUTO_VER_ALARM, function () { sfAutoCheckUpdate(); });
ALARM_REG.define(SF_AUTO_CLOUD_ALARM, function () { sfAutoCloudSyncOnce(); sfAutoGraySyncOnce(); sfAutoClusterSyncOnce(); });

// 开机补偿：启动 / 安装 / 更新时各过一次 90% 闸门，补跑完立刻写时间戳去重。
function sfAutoCatchUp(reason) {
  try {
    Promise.all([sfAutoCheckUpdate(false), sfAutoCloudSyncOnce(false), sfAutoGraySyncOnce(false), sfAutoClusterSyncOnce(false)]).then(function (r) {
      const v = r[0] || {}, c = r[1] || {};
      if (v.skipped || c.skipped) {
        console.log('[SilverFoxBlocker][' + reason + '补偿] 跳过：检查=' + (v.skipped || 'run') +
          '，名单=' + (c.skipped || 'run'));
      } else {
        console.log('[SilverFoxBlocker][' + reason + '补偿] 已补跑本轮检查与名单同步');
      }
    }).catch(function (e) { console.warn('[SilverFoxBlocker][' + reason + '补偿] 失败：', e); });
  } catch (e) {}
}
if (PF.runtime && PF.runtime.onStartup) {
  PF.runtime.onStartup.addListener(function () { sfAutoCatchUp('启动'); _autoReport.maybeRun('startup').then(_afterAutoReportRun).catch(function () {}); });
}
if (PF.runtime && PF.runtime.onInstalled) {
  PF.runtime.onInstalled.addListener(function (d) {
    if (d && (d.reason === 'install' || d.reason === 'update')) sfAutoCatchUp('安装/更新');
  });
}
// ★ 2026-12-26：worker 每次启动（含扩展页「重新加载」不触发 onInstalled 的情况）也检查一次；
//   云端名单同步缺 excNorm 标记时会绕过 24h due 闸门补跑一次（已有标记只读一次 meta，不联网）。
try { sfAutoCloudSyncOnce(false); } catch (e) {}
try { sfAutoClusterSyncOnce(false); } catch (e) {}

// 点通知主体 / 按钮 → 打开设置页「关于」（高亮版本行）
// 5.4：路由规则在文件顶部的 NOTIFY_ROUTER 里注册（onClicked / onButton 各一条，
//   且按钮只在 btnIndex===0 时才走），这里不再挂第二个监听器。

// ===== 5.12：消息处理组的装配与注册（九组，各自一个文件、彼此零 import）=====
// 为什么集中在文件末尾：端口里既有 function 声明（被提升，随手可用），也有 const
//   （_stats / _tabState / NOTIFY / INTEL / ALARM_SCHED / AUTO_CHECK …）。写在文件前面会撞
//   TDZ —— 注册本身不执行 handler，但 create*Handler(ports) 传参时要**求值**每个端口。
//   dl-blacklist 当初能写在中段，是因为它只取 DL_BL.store 一个早期 const。
//
// 每个端口的 body 都是「一行转调」，不含判定：判定在 domain 或该域的 app 工厂里。
// 一旦这里的某个 lambda 长出第二个 if，就说明有逻辑漏在编排层了。
//
// types 一律从 MSG.BY_HANDLER 取 —— 消息表是唯一真源，handler 自己不认识 type 清单。
//   tools/test-msg-schema.js 会双向核对「表登记」与「各来源文件里的实现」，改一边不改另一边会红。
const _intelResultCache = BG.INTEL.createResultCache();

// 5.13：返回来源页域。两处细节都是踩过的坑：
//   ① storage 写 `PF.storage && PF.storage.session` 而不是直接点下去 —— 平台层缺失时
//      顶层属性访问会抛 TypeError，整个 service worker 起不来（5.10 在 tabstate 上踩过）；
//   ② windows 端口可能整体不存在（无 windows 权限），此时退化为「只激活标签、不聚焦窗口」，
//      由 close-return 判 null，而不是在这里塞一个空实现。
const _returnTabs = BG.TABRETURN.createReturnTabsStore({
  storage: PF.storage && PF.storage.session,
  runtime: PF.runtime
});
const _returnClose = BG.TABRETURN.createCloseReturn({
  store: _returnTabs,
  tabs: {
    get: function (id, cb) {
      PF.tabs.get(id, function (t) { cb(PF.runtime.lastError, t); });
    },
    activate: function (id, cb) {
      PF.tabs.update(id, { active: true }, function () { cb(PF.runtime.lastError); });
    },
    remove: function (id, cb) {
      PF.tabs.remove(id, function () { cb(PF.runtime.lastError); });
    }
  },
  windows: (PF.windows && PF.windows.update) ? {
    focus: function (id, cb) {
      PF.windows.update(id, { focused: true }, function () { cb(PF.runtime.lastError); });
    }
  } : null
});

// 「立即更新」→ 一次性 alarm 的映射。alarm 名是编排层的知识：handler 只给名单 id。
function _fireManualAlarm(sourceId) {
  if (sourceId === 'partner') return ALARM_SCHED.fireOnce(ALARM_NAMES.psManual, 200);
  if (sourceId === 'openphish') return ALARM_SCHED.fireOnce(ALARM_NAMES.opManual, 200);
  if (sourceId === 'phishdestroy') return ALARM_SCHED.fireOnce(ALARM_NAMES.pdManual, 200);
  if (sourceId === 'hagezi') return ALARM_SCHED.fireOnce(ALARM_NAMES.hgManual, 200);
  return ALARM_SCHED.fireOnce(ALARM_NAMES.adlManualPrefix + sourceId, 200);
}

MSG_ROUTER.register(MSG.BY_HANDLER['tabs'], BG.HANDLERS.createTabsHandler({
  openTab: function (opts, cb) {
    PF.tabs.create(opts, function (tab) {
      // ⚠️ cb 可能不存在（SF_OPEN_OPTIONS_SECTION 只开页面、不需要回执）——
      //   无条件调 cb 会在 tabs.create 的回调里抛 TypeError（差分测试抓到的）。
      if (typeof cb === 'function') cb(tab, PF.runtime.lastError);
    });
  },
  selfBase: function () { return PF.runtime.getURL(''); },
  // 5.13：这两个端口现在直接是域的出口，不再指向本文件里的自由函数。
  rememberReturnTab: _returnTabs.remember,
  closeAndReturn: _returnClose.run,
  optionsBase: function () { return PF.runtime.getURL('ui/options.html'); },
  removeTab: function (tabId, cb) {
    PF.tabs.remove(tabId, function () { cb(PF.runtime.lastError); });
  },
  updateTab: function (tabId, opts) { PF.tabs.update(tabId, opts); }
}));

MSG_ROUTER.register(MSG.BY_HANDLER['rescue'], BG.HANDLERS.createRescueHandler({
  handleFetchRescue: sfHandleFetchRescue
}));

MSG_ROUTER.register(MSG.BY_HANDLER['intel'], BG.HANDLERS.createIntelHandler({
  getSettings: function () { return getSettings(); },
  stripWww: BG.NET_PURE.stripWww,
  regDomain: function (host) { return _regDomain(host); },
  queryIcp: function (dom) { return queryIcp(dom); },
  queryDomainAge: function (dom) { return queryDomainAge(dom); },
  providers: THREAT_INTEL_PROVIDERS,
  // 这两个函数来自另一个 script（密钥加密），可能整体缺失 —— 旧实现是 typeof 检查，
  //   现在把检查挪到装配处：handler 里只判 null，不再依赖「全局有没有这个函数」。
  looksEncrypted: (typeof sfLooksEncrypted === 'function') ? sfLooksEncrypted : null,
  decryptKey: (typeof sfDecryptKey === 'function') ? sfDecryptKey : null,
  resultCache: _intelResultCache,
  foxApiLookup: function (h) { return foxApiLookupWithFallback(h); },
  /* 2026-12-25：合作者官网名单手动强制更新（sf-partner-update）——
     设置页「立即更新」先写 partnerSnapshot 开关，handler 丢设置缓存后丢一次性 alarm。 */
  invalidateSettings: function () { _settings.invalidate(); },
  firePartnerUpdate: function () { return _fireManualAlarm('partner'); }
}));

MSG_ROUTER.register(MSG.BY_HANDLER['dl-blacklist'], BG.HANDLERS.createDlBlacklistHandler({
  store: DL_BL.store
}));

MSG_ROUTER.register(MSG.BY_HANDLER['verdict'], BG.HANDLERS.createVerdictHandler({
  recordDetected: updateStats,
  loadState: loadState,
  saveState: saveState,
  setDanger: BG.TABSTATE_PURE.setDanger,
  isTainted: isTainted,
  clearChain: BG.TABSTATE_PURE.clearChain,
  release: BG.TABSTATE_PURE.release,
  noteReleased: function (h) { _tabState.noteReleased(h); },
  setLastVerdict: function (tabId, level) {
    try { lastVerdictLevel[tabId] = level; } catch (e) {}
  },
  resolveAnalysis: resolveAnalysis,
  // 2026-12-30：危险页/放行 → 网络级硬拦截的主机集合（开关关闭时内部直接忽略）
  noteDangerHost: function (host) { try { _netBlock.noteDangerHost(host).catch(function () {}); } catch (e) {} },
  releaseHost: function (host) { try { _netBlock.releaseHost(host).catch(function () {}); } catch (e) {} },
  brandPool: BRAND_POOL,
  /* 2026-12-27：按 tab 的导航短链（影子 B7 读；只在 sf-check-chain 回执附带） */
  navChain: function (tabId) { try { return BEHAVIOR_CHAIN.get(tabId); } catch (e) { return []; } }
}));

/* ★ 2026-12-24：直接下载压缩包头部探测（Range 只读前 512 字节；后台有 host_permissions）。 */
const _probeArchiveRange = BG.DLACT.createArchiveRangeProbe({
  fetchFn: function (url, init) { return fetch(url, init); },
  AbortControllerCtor: (typeof AbortController !== 'undefined') ? AbortController : null,
  setTimeoutFn: function (fn, ms) { return setTimeout(fn, ms); },
  clearTimeoutFn: function (id) { clearTimeout(id); }
});

MSG_ROUTER.register(MSG.BY_HANDLER['download'], BG.HANDLERS.createDownloadHandler({
  noteGesture: noteUserGesture,
  originOf: _originOfUrl,
  probeArchiveRange: function (url) { return _probeArchiveRange(url); },
  getPending: function (tabId) { return _A.getPending(tabId); },
  clearPending: function (tabId) { return _A.clearPending(tabId); },
  cancelAndErase: _cancelAndErase,
  authGrant: _authGrant,
  authPersist: _authPersist,
  siteMark: _siteMark,
  siteKeyOfHost: _siteKeyOfHost,
  parseHost: parseHost,
  addAllowed: addAllowedDownload,
  allowTabTemp: function (tabId, ms) { tempAllowedTabs[tabId] = Date.now() + ms; },
  canDownload: function () { return !!(PF.downloads && PF.downloads.download); },
  downloadUrl: function (url, cb) {
    PF.downloads.download({ url: url }, function () {
      const err = PF.runtime.lastError;
      cb(err ? (err.message || err) : null);
    });
  },
  searchByUrl: function (url, cb) {
    PF.downloads.search({ url: url }, function (items) { cb(items); });
  },
  resumeDownload: function (id, cb) { return _resumeDownload(id, cb); },
  /* 2026-12-14：30 秒期限 —— 用户给出结论就撤（hold），到点由 expireHeld 收尾 */
  hold: _dlHold,
  expireHeld: expireHeldDownload,
  tabMsg: safeTabMsg,
  dlLearn: _dlLearn,
  learnPayloadHosts: learnPayloadHosts,
  followResolver: followResolver,
  bumpBlocks: function () { _stats.bumpBlocks(); }
}));

MSG_ROUTER.register(MSG.BY_HANDLER['notify'], BG.HANDLERS.createNotifyHandler({
  danger: function (payload) { NOTIFY.danger(payload); }
}));

MSG_ROUTER.register(MSG.BY_HANDLER['community'], BG.HANDLERS.createCommunityHandler({
  invalidateSettings: function () { _settings.invalidate(); },
  fireManual: _fireManualAlarm,
  listsOn: communityListsOn,
  getSource: function (id) { return INTEL.get(id); }
}));

MSG_ROUTER.register(MSG.BY_HANDLER['auto-update'], BG.HANDLERS.createAutoUpdateHandler({
  checkUpdate: function (force) { return sfAutoCheckUpdate(force); },
  cloudSync: function (force) { return sfAutoCloudSyncOnce(!!force); },
  normTag: BG.AUTO_VERSION.normTag,
  record: AUTO_CHECK.record
}));

// 2026-12-29：自动上报（候选记录入队 + 设置页卡片：统计 / 立即上报一次 / 清空本地记录）
MSG_ROUTER.register(MSG.BY_HANDLER['auto-report'], BG.HANDLERS.createAutoReportHandler({
  record: function (rec) { return _autoReport.record(rec); },
  stats: function () { return _autoReport.stats(); },
  run: function () { return _autoReport.run('manual', { force: true }); },
  clear: function () { return _autoReport.clear(); }
}));

// 5.2：全局唯一的 onMessage 监听器。返回值决定是否保持 sendResponse 通道；
//   async 口径写在 msg-schema.js，由 tools/test-msg-schema.js 逐条核对。
if (PF.runtime && PF.runtime.onMessage) {
  PF.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    return MSG_ROUTER.dispatch(msg, sender, sendResponse);
  });
}
