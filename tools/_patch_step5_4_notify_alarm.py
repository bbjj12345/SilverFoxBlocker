# -*- coding: utf-8 -*-
"""
5.4 通知域 + 闹钟域接线补丁（可重复执行：每次都从改前备份恢复再打）

红线：
  · 保持 CRLF（逐行构造，写回时 b'\r\n'.join）
  · 每个替换点断言命中次数，命中不了直接抛错（不静默跳过）
  · 旧实现就地转注释保留 / 或指向 .bak 与 diff 脚本（大块）
"""
import io, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = os.path.join(ROOT, 'background.js')
BAK = os.path.join(ROOT, '.bak', '20261201_2305_step5_4_notify_alarm', 'background.js')

text = io.open(BAK, 'rb').read().decode('utf-8')
assert '\r\n' in text


def sub(old, new, count=1, label=''):
    global text
    n = text.count(old)
    assert n == count, '替换点[%s] 期望 %d 次，实际 %d 次\n---\n%s\n---' % (label or old[:60], count, n, old[:400])
    text = text.replace(old, new)


def J(*lines):
    """按 CRLF 拼接命令行。"""
    return '\r\n'.join(lines) + '\r\n'


# ---------------------------------------------------------------- P1 顶部装配
# 装配必须放在 PF / SFBG 之后（这两个 const 在文件更下面），否则 TDZ 报错。
OLD = J(
    "function sfErrText(zh, en) {",
    "  try { return SFBG.t(zh, en); } catch (e) { return zh; }",
    "}",
)
NEW = OLD + J(
    "",
    "// ===== 5.4 闹钟域：名字 → 处理器登记表 + 幂等调度 =====",
    "// 下沉前 background.js 挂了 5 个 alarms.onAlarm 监听器，各自 if/else 认名字；",
    "// 现在只有这一个，按名字查表分派。名字的统一真源是下面的 ALARM_NAMES：",
    "// 建闹钟（ensurePeriodic / fireOnce）与接闹钟（define）都从这里取，改名字只改一行。",
    "const ALARM_NAMES = {",
    "  opDaily: 'sfOpenPhishDaily',     opManual: 'sfOpenPhishManual',",
    "  pdDaily: 'sfPhishDestroyDaily',  pdManual: 'sfPhishDestroyManual',",
    "  hgDaily: 'sfHaGeZiDaily',        hgManual: 'sfHaGeZiManual',",
    "  adlDaily: 'sfAdlDaily',          adlManualPrefix: 'sfAdlManual_'",
    "};",
    "const ALARM_REG = BG.ALARMS.createAlarmRegistry();",
    "const ALARM_SCHED = BG.ALARMS.createAlarmScheduler({ alarms: PF.alarms, now: function () { return Date.now(); } });",
    "// 同步顶层注册（MV3 要求监听器在第一轮事件循环里挂好）；名字在后续同一轮同步执行里",
    "// 登记完毕，而闹钟事件只可能在脚本跑完之后到达 —— 分派时表一定已填满。",
    "if (PF.alarms && PF.alarms.onAlarm) {",
    "  PF.alarms.onAlarm.addListener(function (alarm) { return ALARM_REG.dispatch(alarm); });",
    "}",
    "",
    "// ===== 5.4 通知域：创建 / 动作 / 路由，三者彼此零 import =====",
    "// 三个 id 前缀只在这里出现一次，作为参数注入各工厂 —— 避免上次 SF_AUTO_DUE_RATIO",
    "// 那种「为了满足文本断言而复制出第二份真源」的错。",
    "const NOTIFY_NS = { EXE: 'sf-exe-', UPDATE: 'sf-upd-', DANGER: 'sf-' };",
    "const NOTIFY = BG.NOTIFY.createDesktopNotifier({",
    "  notifications: PF.notifications, runtime: PF.runtime,",
    "  t: function (zh, en) { return SFBG.t(zh, en); },",
    "  now: function () { return Date.now(); },",
    "  setTimeout: setTimeout, clearTimeout: clearTimeout,",
    "  EXE_PREFIX: NOTIFY_NS.EXE, DANGER_PREFIX: NOTIFY_NS.DANGER",
    "});",
    "const NOTIFY_ACTIONS = BG.NOTIFY.createExeNotificationActions({",
    "  EXE_PREFIX: NOTIFY_NS.EXE,",
    "  clear: function (nid, readLastError) { NOTIFY.clear(nid, readLastError); },",
    "  resume: function (id, cb) { _resumeDownload(id, cb); },",
    "  cancel: function (id) { _cancelAndErase(id); }",
    "});",
    "const NOTIFY_ROUTER = BG.NOTIFY.createNotificationRouter();",
    "// 事件 × 前缀 → 处理器。下沉前是 3 个监听器（1 个 onClicked + 2 个 onButtonClicked）",
    "// 各认各的前缀；现在每个事件只挂一个监听器，路由规则集中在这里。",
    "NOTIFY_ROUTER.onClicked(NOTIFY_NS.UPDATE, function (nid) { sfUpdateNotifyOpen(nid); });",
    "NOTIFY_ROUTER.onButton(NOTIFY_NS.EXE, function (nid, btnIndex) { NOTIFY_ACTIONS.button(nid, btnIndex); });",
    "NOTIFY_ROUTER.onButton(NOTIFY_NS.UPDATE, function (nid, btnIndex) {",
    "  if (btnIndex !== 0) return;",
    "  sfUpdateNotifyOpen(nid);",
    "});",
    "if (PF.notifications && PF.notifications.onClicked) {",
    "  PF.notifications.onClicked.addListener(function (nid) { NOTIFY_ROUTER.clicked(nid); });",
    "}",
    "if (PF.notifications && PF.notifications.onButtonClicked) {",
    "  PF.notifications.onButtonClicked.addListener(function (nid, btnIndex) { NOTIFY_ROUTER.button(nid, btnIndex); });",
    "}",
)
sub(OLD, NEW, label='顶部装配')

# ---------------------------------------------------------------- P2 exe 通知创建
OLD = J(
    "      try {",
    "        if (PF.notifications && PF.notifications.create) {",
    "          // ★ 2026-11-26：通知 id 里带上**下载 id**，并给两个按钮。",
    "          //   为什么把 id 塞进通知 id 而不是内存 Map：MV3 的 service worker 30s 就休眠，",
    "          //   用户过一会儿再点按钮时内存早没了；通知 id 是浏览器跨唤醒保留的，解析出来最稳。",
    "          const nid = 'sf-exe-' + ((item.id != null) ? String(item.id) : ('x' + Date.now()));",
    "          PF.notifications.create(nid, {",
    "            type: 'basic',",
    "            iconUrl: PF.runtime.getURL('icons/icon128.png'),",
    "            // ★ 2026-11-30：通知文案跟随界面语言（SFBG 见 background-i18n.js）",
    "            title: SFBG.t('已暂停一个可执行文件下载', 'An executable download was paused'),",
    "            // ★ 2026-11-26：现在是真的「暂停」而不是取消 —— 告诉用户去哪里恢复",
    "            message: SFBG.t(",
    "              '来自 ' + (host || '未知站点') + ' 的 ' + (filename || '文件') + ' 可能不是由你的点击触发的，已暂停。点「继续下载」放行，或到下载栏里恢复 / 删除。',",
    "              'The ' + (filename || 'file') + ' from ' + (host || 'an unknown site') + ' may not have been triggered by your click, so it was paused. Choose Resume to allow it, or resume / delete it from the download bar.'",
    "            ),",
    "            priority: 1,",
    "            // 没有页面内确认条可挂时的唯一出口，必须给「继续」和「保持拦截」两条路",
    "            buttons: [{ title: SFBG.t('继续下载', 'Resume') }, { title: SFBG.t('保持拦截', 'Keep blocked') }],",
    "            requireInteraction: false",
    "          }, function () { void PF.runtime.lastError; });",
    "        }",
    "      } catch (e) {}",
)
NEW = J(
    "      // 5.4：通知创建下沉 src/app/notify/desktop.js（文本逐字搬过去，由 diff-notify 逐项比对）。",
    "      //   id 规则 `sf-exe-<下载id>`（拿不到 id 时 sf-exe-x<ts>，点了只能清掉）与两个按钮",
    "      //   「继续下载 / 保持拦截」都在工厂里，前缀由编排层的 NOTIFY_NS 注入。",
    "      NOTIFY.exePaused({ downloadId: item.id, host: host, filename: filename });",
)
sub(OLD, NEW, label='exe 通知创建')

# ---------------------------------------------------------------- P3 exe 按钮监听器
OLD = J(
    "// ★ 2026-11-26：系统通知按钮 → 恢复 / 取消那条被暂停的下载（通知兜底路径的出口）。",
    "//   通知 id 形如 `sf-exe-<downloadId>`（或 sf-exe-x<ts>，后者拿不到 id，点了只能清掉）。",
    "if (PF.notifications && PF.notifications.onButtonClicked) {",
    "  PF.notifications.onButtonClicked.addListener(function (nid, btnIndex) {",
    "    if (!nid || nid.indexOf('sf-exe-') !== 0) return;",
    "    const raw = nid.slice('sf-exe-'.length);",
    "    const dlId = /^\\d+$/.test(raw) ? Number(raw) : null;",
    "    try { PF.notifications.clear(nid, function () { void PF.runtime.lastError; }); } catch (e) {}",
    "    if (dlId == null) return;",
    "    if (btnIndex === 0) {",
    "      // 继续下载：resume 同一条下载（不新建请求）。resume 不成立说明它已被下载器接管/已完成，",
    "      // 这时什么都不做 —— 用户要的文件已经在别处，不要再凭空下第二次。",
    "      _resumeDownload(dlId, function () {});",
    "    } else {",
    "      // 保持拦截：取消 + 擦除，语义与页面内确认条的「保持拦截」一致",
    "      _cancelAndErase(dlId);",
    "    }",
    "  });",
    "}",
)
NEW = J(
    "// ★ 2026-11-26：系统通知按钮 → 恢复 / 取消那条被暂停的下载（通知兜底路径的出口）。",
    "// 5.4：id 解析 + resume/cancel 下沉 src/app/notify/actions.js，路由注册在文件顶部的",
    "//   NOTIFY_ROUTER（onButton(NOTIFY_NS.EXE)）—— 编解码共用同一个前缀，改格式只改一处。",
)
sub(OLD, NEW, label='exe 按钮监听器')

# ---------------------------------------------------------------- P4 OpenPhish
OLD = J(
    "try {",
    "  PF.alarms.create('sfOpenPhishDaily', { periodInMinutes: 1440 });",
    "  PF.alarms.onAlarm.addListener(async (alarm) => {",
    "    if (!alarm) return;",
    "    try {",
    "      if (alarm.name === 'sfOpenPhishDaily') {",
    "        const s = await getSettings();",
    "        const op = (s && s.openphish) || {};",
    "        if (!op.enabled) return;            // 未启用则不抓取",
    "        const r = await maybeUpdateOpenPhish(false);",
    "        notifyOpenPhishUpdated(r);",
    "      } else if (alarm.name === 'sfOpenPhishManual') {",
    "        const r = await maybeUpdateOpenPhish(true);   // 强制抓取",
    "        notifyOpenPhishUpdated(r);",
    "      }",
    "    } catch (e) {",
    "      notifyOpenPhishUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "} catch (e) {}",
)
NEW = J(
    "// 5.4：建闹钟走 ALARM_SCHED（幂等），名字 → 处理器登记进 ALARM_REG。",
    "// ★ 2026-12-01 修正：原实现是无条件 create（没有先 get 判断，名字取自 ALARM_NAMES）。MV3 的 SW",
    "//   每次被任意事件唤醒都会重跑顶层代码，而同名 create 会取消并重建 → 每次唤醒都把 24h",
    "//   倒计时重置，浏览器一天被唤醒无数次，这个「每日更新」实际可能永不触发。",
    "//   （PhishDestroy 那边 2001 行的注释早就承认过这个坑并改成幂等，只有这里漏了。）",
    "ALARM_SCHED.ensurePeriodic(ALARM_NAMES.opDaily, 1440);",
    "try {",
    "  ALARM_REG.define(ALARM_NAMES.opDaily, async function () {",
    "    try {",
    "      const s = await getSettings();",
    "      const op = (s && s.openphish) || {};",
    "      if (!op.enabled) return;            // 未启用则不抓取",
    "      notifyOpenPhishUpdated(await maybeUpdateOpenPhish(false));",
    "    } catch (e) {",
    "      notifyOpenPhishUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "  ALARM_REG.define(ALARM_NAMES.opManual, async function () {",
    "    try {",
    "      notifyOpenPhishUpdated(await maybeUpdateOpenPhish(true));   // 强制抓取",
    "    } catch (e) {",
    "      notifyOpenPhishUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "} catch (e) {}",
)
sub(OLD, NEW, label='OpenPhish 闹钟')

# ---------------------------------------------------------------- P5 PhishDestroy
OLD = J(
    "try {",
    "  // 只在不存在时创建：避免 SW 每次冷启动都把周期的起点重置（OpenPhish 用的是无条件 create，这里改成幂等）",
    "  PF.alarms.get('sfPhishDestroyDaily', function (a) {",
    "    if (!a) { try { PF.alarms.create('sfPhishDestroyDaily', { periodInMinutes: 1440 }); } catch (e) {} }",
    "  });",
    "  PF.alarms.onAlarm.addListener(async (alarm) => {",
    "    if (!alarm) return;",
    "    try {",
    "      if (alarm.name === 'sfPhishDestroyDaily') {",
    "        const s = await getSettings();",
    "        const pd = (s && s.phishdestroy) || {};",
    "        if (!pd.enabled) return;                       // 未启用则不抓取",
    "        notifyPhishDestroyUpdated(await maybeUpdatePhishDestroy(false));",
    "      } else if (alarm.name === 'sfPhishDestroyManual') {",
    "        notifyPhishDestroyUpdated(await maybeUpdatePhishDestroy(true));   // 手动更新：强制抓取",
    "      }",
    "    } catch (e) {",
    "      notifyPhishDestroyUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "} catch (e) {}",
)
NEW = J(
    "// 5.4：原来这里是「先 get 再 create」的手写幂等块，现在统一走 ALARM_SCHED.ensurePeriodic。",
    "ALARM_SCHED.ensurePeriodic(ALARM_NAMES.pdDaily, 1440);",
    "try {",
    "  ALARM_REG.define(ALARM_NAMES.pdDaily, async function () {",
    "    try {",
    "      const s = await getSettings();",
    "      const pd = (s && s.phishdestroy) || {};",
    "      if (!pd.enabled) return;                       // 未启用则不抓取",
    "      notifyPhishDestroyUpdated(await maybeUpdatePhishDestroy(false));",
    "    } catch (e) {",
    "      notifyPhishDestroyUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "  ALARM_REG.define(ALARM_NAMES.pdManual, async function () {",
    "    try {",
    "      notifyPhishDestroyUpdated(await maybeUpdatePhishDestroy(true));   // 手动更新：强制抓取",
    "    } catch (e) {",
    "      notifyPhishDestroyUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "} catch (e) {}",
)
sub(OLD, NEW, label='PhishDestroy 闹钟')

# ---------------------------------------------------------------- P6 HaGeZi
OLD = J(
    "try {",
    "  PF.alarms.get('sfHaGeZiDaily', function (a) {",
    "    if (!a) { try { PF.alarms.create('sfHaGeZiDaily', { periodInMinutes: 1440 }); } catch (e) {} }",
    "  });",
    "  PF.alarms.onAlarm.addListener(async (alarm) => {",
    "    if (!alarm) return;",
    "    if (alarm.name !== 'sfHaGeZiDaily' && alarm.name !== 'sfHaGeZiManual') return;",
    "    try {",
    "      if (alarm.name === 'sfHaGeZiDaily') {",
    "        const s = await getSettings();",
    "        const hg = (s && s.hagezi) || {};",
    "        if (!hg.enabled) return;",
    "        notifyHaGeZiUpdated(await maybeUpdateHaGeZi(false));",
    "      } else {",
    "        notifyHaGeZiUpdated(await maybeUpdateHaGeZi(true));",
    "      }",
    "    } catch (e) {",
    "      notifyHaGeZiUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "} catch (e) {}",
)
NEW = J(
    "// 5.4：原来「一个监听器里先挡住非本域名字」的写法，改成两个独立处理器。",
    "ALARM_SCHED.ensurePeriodic(ALARM_NAMES.hgDaily, 1440);",
    "try {",
    "  ALARM_REG.define(ALARM_NAMES.hgDaily, async function () {",
    "    try {",
    "      const s = await getSettings();",
    "      const hg = (s && s.hagezi) || {};",
    "      if (!hg.enabled) return;",
    "      notifyHaGeZiUpdated(await maybeUpdateHaGeZi(false));",
    "    } catch (e) {",
    "      notifyHaGeZiUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "  ALARM_REG.define(ALARM_NAMES.hgManual, async function () {",
    "    try {",
    "      notifyHaGeZiUpdated(await maybeUpdateHaGeZi(true));",
    "    } catch (e) {",
    "      notifyHaGeZiUpdated({ ok: false, error: String((e && e.message) || e) });",
    "    }",
    "  });",
    "} catch (e) {}",
)
sub(OLD, NEW, label='HaGeZi 闹钟')

# ---------------------------------------------------------------- P7 AdBlock 名单
OLD = J(
    "try {",
    "  // 一个每日 alarm 覆盖两份名单（各自内部还有 24h 判断，不会重复抓）",
    "  PF.alarms.get('sfAdlDaily', function (a) {",
    "    if (!a) { try { PF.alarms.create('sfAdlDaily', { periodInMinutes: 1440 }); } catch (e) {} }",
    "  });",
    "  PF.alarms.onAlarm.addListener(async (alarm) => {",
    "    if (!alarm) return;",
    "    const nm = String(alarm.name || '');",
    "    if (nm === 'sfAdlDaily') {",
    "      for (const id of Object.keys(ADL_LISTS)) {",
    "        try {",
    "          const s = await getSettings();",
    "          if (!(s && s.communityLists && s.communityLists.enabled)) return;",
    "          if (!(s[id] && s[id].enabled)) continue;",
    "          notifyAdlUpdated(id, await maybeUpdateAdl(id, false));",
    "        } catch (e) {}",
    "      }",
    "      return;",
    "    }",
    "    if (nm.indexOf('sfAdlManual_') === 0) {",
    "      const id = nm.slice('sfAdlManual_'.length);",
    "      try { notifyAdlUpdated(id, await maybeUpdateAdl(id, true)); }",
    "      catch (e) { notifyAdlUpdated(id, { ok: false, error: String((e && e.message) || e) }); }",
    "    }",
    "  });",
    "} catch (e) {}",
)
NEW = J(
    "// 5.4：每日覆盖两份名单（各自内部还有 24h 判断，不会重复抓）；手动用前缀匹配动态名",
    "//   sfAdlManual_<id> —— 前缀只在 ALARM_NAMES.adlManualPrefix 里出现一次。",
    "ALARM_SCHED.ensurePeriodic(ALARM_NAMES.adlDaily, 1440);",
    "try {",
    "  ALARM_REG.define(ALARM_NAMES.adlDaily, async function () {",
    "    for (const id of Object.keys(ADL_LISTS)) {",
    "      try {",
    "        const s = await getSettings();",
    "        if (!(s && s.communityLists && s.communityLists.enabled)) return;",
    "        if (!(s[id] && s[id].enabled)) continue;",
    "        notifyAdlUpdated(id, await maybeUpdateAdl(id, false));",
    "      } catch (e) {}",
    "    }",
    "  });",
    "  ALARM_REG.definePrefix(ALARM_NAMES.adlManualPrefix, async function (alarm) {",
    "    const id = String(alarm.name || '').slice(ALARM_NAMES.adlManualPrefix.length);",
    "    try { notifyAdlUpdated(id, await maybeUpdateAdl(id, true)); }",
    "    catch (e) { notifyAdlUpdated(id, { ok: false, error: String((e && e.message) || e) }); }",
    "  });",
    "} catch (e) {}",
)
sub(OLD, NEW, label='AdBlock 闹钟')

# ---------------------------------------------------------------- P8 sf-notify
OLD = J(
    "  } else if (msg.type === 'sf-notify') {",
    "    // 危险弹窗系统通知（Windows 右下角 toast）：内容脚本转发，后台创建原生通知",
    "    try {",
    "      if (PF.notifications && PF.notifications.create) {",
    "        const nid = 'sf-' + Date.now();",
    "        PF.notifications.create(nid, {",
    "          type: 'basic',",
    "          iconUrl: PF.runtime.getURL('icons/icon128.png'),",
    "          title: (msg.title || SFBG.t('⚠️ SilverFoxBlocker 提醒', '⚠️ SilverFoxBlocker alert')),",
    "          message: (msg.message || SFBG.t('发现高风险站点', 'High-risk site found')),",
    "          priority: 1,",
    "          requireInteraction: false",
    "        }, function () {});",
    "        // 兜底：无论系统通知设置如何，10 秒后强制清除，避免 toast 常驻右下角",
    "        setTimeout(function () {",
    "          try { PF.notifications.clear(nid, function () {}); } catch (e) {}",
    "        }, 10000);",
    "      }",
    "    } catch (e) {}",
)
NEW = J(
    "  } else if (msg.type === 'sf-notify') {",
    "    // 危险弹窗系统通知（Windows 右下角 toast）：内容脚本转发，后台创建原生通知",
    "    // 5.4：创建 + 10 秒自动清除下沉 src/app/notify/desktop.js（danger）。",
    "    //   title/message 由内容脚本按界面语言生成，缺省时才用兜底文案（与原实现一致）。",
    "    NOTIFY.danger({ title: msg.title, message: msg.message });",
)
sub(OLD, NEW, label='sf-notify')

# ---------------------------------------------------------------- P9 手动更新的一次性闹钟
for name, key in [('sfOpenPhishManual', 'opManual'), ('sfPhishDestroyManual', 'pdManual'), ('sfHaGeZiManual', 'hgManual')]:
    sub(
        "    try { PF.alarms.create('%s', { when: Date.now() + 200 }); } catch (e) {}" % name,
        "    ALARM_SCHED.fireOnce(ALARM_NAMES.%s, 200);" % key,
        label='手动闹钟 ' + name,
    )
sub(
    "    try { PF.alarms.create('sfAdlManual_' + id, { when: Date.now() + 200 }); } catch (e) {}",
    "    ALARM_SCHED.fireOnce(ALARM_NAMES.adlManualPrefix + id, 200);",
    label='手动闹钟 sfAdlManual_',
)

# ---------------------------------------------------------------- P10 sfAutoEnsureAlarm
OLD = J(
    "function sfAutoEnsureAlarm(name, period, firstDelay) {",
    "  try {",
    "    PF.alarms.get(name, function (a) {",
    "      if (a) return;",
    "      try { PF.alarms.create(name, { delayInMinutes: firstDelay, periodInMinutes: period }); } catch (e) {}",
    "    });",
    "  } catch (e) {}",
    "}",
)
NEW = J(
    "function sfAutoEnsureAlarm(name, period, firstDelay) {",
    "  // 5.4：真实逻辑在 src/app/alarms/schedule.js（ensurePeriodic：存在即不重建）。",
    "  //   保留同名锚点，下面两行调用与测试断言不变。",
    "  ALARM_SCHED.ensurePeriodic(name, period, firstDelay);",
    "}",
)
sub(OLD, NEW, label='sfAutoEnsureAlarm')

# ---------------------------------------------------------------- P11 自动更新闹钟监听器
OLD = J(
    "if (PF.alarms && PF.alarms.onAlarm) {",
    "  PF.alarms.onAlarm.addListener(function (alarm) {",
    "    if (!alarm) return;",
    "    if (alarm.name === SF_AUTO_VER_ALARM) { sfAutoCheckUpdate(); return; }",
    "    if (alarm.name === SF_AUTO_CLOUD_ALARM) { sfAutoCloudSyncOnce(); return; }",
    "  });",
    "}",
)
NEW = J(
    "// 5.4：登记进全局唯一的闹钟表（监听器在文件顶部只挂了一次）。",
    "ALARM_REG.define(SF_AUTO_VER_ALARM, function () { sfAutoCheckUpdate(); });",
    "ALARM_REG.define(SF_AUTO_CLOUD_ALARM, function () { sfAutoCloudSyncOnce(); });",
)
sub(OLD, NEW, label='自动更新闹钟')

# ---------------------------------------------------------------- P12 自动更新通知监听器
OLD = J(
    "// 点通知主体 / 按钮 → 打开设置页「关于」（高亮版本行）",
    "if (PF.notifications && PF.notifications.onClicked) {",
    "  PF.notifications.onClicked.addListener(function (nid) { sfUpdateNotifyOpen(nid); });",
    "}",
    "if (PF.notifications && PF.notifications.onButtonClicked) {",
    "  PF.notifications.onButtonClicked.addListener(function (nid, btnIndex) {",
    "    if (btnIndex !== 0) return;",
    "    sfUpdateNotifyOpen(nid);",
    "  });",
    "}",
)
NEW = J(
    "// 点通知主体 / 按钮 → 打开设置页「关于」（高亮版本行）",
    "// 5.4：路由规则在文件顶部的 NOTIFY_ROUTER 里注册（onClicked / onButton 各一条，",
    "//   且按钮只在 btnIndex===0 时才走），这里不再挂第二个监听器。",
)
sub(OLD, NEW, label='自动更新通知监听器')

# ---------------------------------------------------------------- P13 更新通知前缀注入
OLD = J(
    "  NOTIFY_UPDATE_KEY: SF_NOTIFY_UPDATE_KEY, NOTIFIED_VER_KEY: SF_NOTIFIED_VER_KEY,",
    "  log: console.log.bind(console)",
    "});",
)
NEW = J(
    "  NOTIFY_UPDATE_KEY: SF_NOTIFY_UPDATE_KEY, NOTIFIED_VER_KEY: SF_NOTIFIED_VER_KEY,",
    "  // 5.4：创建通知与「点击时认不认这条通知」共用同一个前缀（原来 notify.js 自己拼一份，",
    "  //   改动格式就会出现「通知弹得出来、点了没反应」）。",
    "  NID_PREFIX: NOTIFY_NS.UPDATE,",
    "  log: console.log.bind(console)",
    "});",
)
sub(OLD, NEW, label='更新通知前缀注入')

# ---------------------------------------------------------------- 收尾自检
bad = []
if text.count("'sf-exe-'") != 1:
    bad.append("'sf-exe-' 字面量出现 %d 次（应只有 NOTIFY_NS 一处）" % text.count("'sf-exe-'"))
if text.count("'sfAdlManual_'") != 1:
    bad.append("'sfAdlManual_' 字面量出现 %d 次（应只有 ALARM_NAMES 一处）" % text.count("'sfAdlManual_'"))
for nm in ('sfOpenPhishDaily', 'sfOpenPhishManual', 'sfPhishDestroyDaily', 'sfPhishDestroyManual',
           'sfHaGeZiDaily', 'sfHaGeZiManual', 'sfAdlDaily'):
    c = text.count("'%s'" % nm)
    if c != 1:
        bad.append("%s 字面量出现 %d 次（应只有 ALARM_NAMES 一处）" % (nm, c))
# 监听器必须收敛：每个事件只剩一个
for ev, cnt in [('PF.alarms.onAlarm.addListener', 1),
                ('PF.notifications.onClicked.addListener', 1),
                ('PF.notifications.onButtonClicked.addListener', 1)]:
    c = text.count(ev)
    if c != cnt:
        bad.append('%s 出现 %d 次（应为 %d）' % (ev, c, cnt))
if bad:
    raise SystemExit('自检失败：\n  - ' + '\n  - '.join(bad))

open(TARGET, 'wb').write(text.encode('utf-8'))
print('已写入 background.js：%d 行' % len(text.split('\r\n')))
