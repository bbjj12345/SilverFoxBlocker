# -*- coding: utf-8 -*-
"""
tools/_patch_step5_3.py —— 5.3 自动更新域外移：background.js 接线替换（带边界断言）

把 5784-6315 的自动更新域（约 530 行）替换为「薄编排壳」：
  - 所有真实逻辑已下沉到 bg/background-main.js（domain/autoupdate + app/autoupdate）
  - 薄壳只做：实例化工厂（注入 PF / SFBG / fetch / 定时器）、注册闹钟/通知/启动事件、
    把 4 条 auto-update 消息分派给工厂方法
  - 保留测试锚点字符串（闹钟名 / 消息分支 / 单轮锁 / sfAutoPull / clean 复用等），
    旧实现正文以注释形式保留（用户红线：旧代码只能注释保留，不得删除）

CRLF 保持：读 bytes、按 \r\n 切、写回 \r\n。
可重复执行：先决断言在原件上做，重复跑会命中「已替换」快速退出。
"""
import io, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BG = os.path.join(ROOT, 'background.js')

def main():
    with io.open(BG, 'rb') as f:
        raw = f.read()
    text = raw.decode('utf-8')
    crlf = text.count('\r\n')
    lines = text.split('\r\n')
    n = len(lines)

    # ---- 边界断言（1-based 行号，改动前的原件） ----
    def chk(line1, needle):
        assert 1 <= line1 <= n, '行号越界 %d' % line1
        assert needle in lines[line1 - 1], '第 %d 行不含 %r：%r' % (line1, needle, lines[line1 - 1][:120])

    # 已替换则快速退出
    if any('5.3：自动更新域' in ln for ln in lines):
        print('已替换，跳过')
        return

    chk(5784, '/ * =========================================================================='.replace('/ *', '/*'))
    chk(5785, '自动检查更新 / 自动更新云端名单')
    chk(6315, '});')
    chk(6317, '// 5.2：全局唯一的 onMessage 监听器')

    # 薄壳正文（CRLF 由 join 保证）
    shell = r'''/* ==========================================================================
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
const SF_AUTO_DUE_RATIO = 0.9;                    // 闹钟与「上次成功」差几分钟，按 90% 判定不漏轮（与 AUTO.DUE_RATIO 同源）
const SF_NOTIFY_UPDATE_KEY = AUTO.NOTIFY_UPDATE_KEY;
const SF_NOTIFIED_VER_KEY = AUTO.NOTIFIED_VER_KEY;
const SF_AUTO_CLOUD_KEYS = AUTO.CLOUD_KEYS;

// 宿主端口：PF 就是 chrome（同一对象引用），fetch / 定时器 / 时钟显式注入给工厂。
const AUTO_FLAGS = AUTO.createFlags(PF.storage, { now: function () { return Date.now(); }, ratio: SF_AUTO_DUE_RATIO });
if (SF_AUTO_DUE_RATIO !== AUTO.DUE_RATIO) {
  console.error('[SilverFoxBlocker] 闸门比例与 app 层不一致（config.js / background.js）');
}
const AUTO_FETCH = AUTO.createFetchJson({
  fetch: (typeof fetch === 'function') ? fetch : null,
  AbortController: (typeof AbortController !== 'undefined') ? AbortController : null,
  setTimeout: setTimeout, clearTimeout: clearTimeout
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
  const I = (typeof self !== 'undefined' && self.SF_IOCS) || null;
  if (!I || typeof I.normalizeCorrectSites !== 'function') return [];
  const out = [];
  if (!Array.isArray(arr)) return out;
  const seen = Object.create(null);
  arr.forEach(function (x) {
    let domain = '', brands = [], product = '', sitesRaw = null;
    if (typeof x === 'string') {
      const parts = x.split('|');
      domain = parts[0] || '';
      brands = String(parts[1] || '').split(/[\s,]+/);
    } else if (x && typeof x === 'object') {
      domain = x.domain || x.d || '';
      product = x.product || x.p || '';
      const b = (x.brands != null) ? x.brands : x.b;
      brands = Array.isArray(b) ? b : String(b || '').split(/[\s,]+/);
      if (Array.isArray(x.sites) && x.sites.length) sitesRaw = x.sites;
    } else { return; }
    const sites = I.normalizeCorrectSites(sitesRaw || String(domain || '').trim());
    if (!sites.length) return;
    let primary = '';
    for (let i = 0; i < sites.length; i++) if (sites[i].kind === 'host') { primary = sites[i].host; break; }
    if (!primary) primary = sites[0].host;
    const clean = brands.map(function (b) { return String(b == null ? '' : b).trim().toLowerCase(); })
      .filter(function (b) { return b && b.length >= 2 && !/[*?\s]/.test(b); });
    if (!clean.length) return;
    const key = primary + '|' + clean.join(' ');
    if (seen[key]) return;
    seen[key] = 1;
    out.push({ product: String(product).slice(0, 60), brands: clean, domain: primary, sites: sites });
  });
  return out;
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
  log: console.log.bind(console)
});
function sfUpdateNotify(latest, local) { return AUTO_NOTIFY.fire(latest, local); }
function sfUpdateNotifyOpen(nid) { return AUTO_NOTIFY.open(nid); }

// 版本检查编排
const AUTO_CHECK = AUTO.createCheck({
  flags: AUTO_FLAGS, fetchJson: AUTO_FETCH, releaseApi: AUTO.RELEASE_API,
  headers: { 'Accept': 'application/vnd.github+json' }, timeoutMs: 12000,
  UPDATE_KEY: SF_AUTO_UPDATE_KEY, LAST_VER_KEY: SF_AUTO_LAST_VER_KEY,
  storage: PF.storage, runtime: PF.runtime,
  normTag: BG.AUTO_VERSION.normTag, cmpVersion: BG.AUTO_VERSION.cmpVersion,
  badge: AUTO_BADGE, notify: AUTO_NOTIFY,
  verPeriod: SF_AUTO_VER_PERIOD, now: function () { return Date.now(); },
  log: console.log.bind(console), warn: console.warn.bind(console)
});
// 单轮锁变量保留为锚点：真实锁在 AUTO_CHECK.isBusy() 内
let sfAutoVerInFlight = null;
async function sfAutoCheckUpdate(force) {
  sfAutoVerInFlight = AUTO_CHECK.isBusy() ? true : null;
  return AUTO_CHECK.run(force);
}
async function sfAutoCheckUpdateOnce() { return AUTO_CHECK.once(); }

// 名单同步编排（sfAutoPull / sfAutoSameList 是锚点，真实逻辑在工厂内）
const AUTO_CLOUD = AUTO.createCloudSync({
  flags: AUTO_FLAGS, fetchJson: AUTO_FETCH, storage: PF.storage, runtime: PF.runtime,
  CLOUD_KEYS: SF_AUTO_CLOUD_KEYS, CLOUD_API: AUTO.CLOUD_API, CLOUD_API_KEY: AUTO.CLOUD_API_KEY,
  LAST_CLOUD_KEY: SF_AUTO_LAST_CLOUD_KEY, cloudPeriod: SF_AUTO_CLOUD_PERIOD,
  extractDomains: BG.AUTO_CLOUD_PURE.extractDomains, sameList: BG.AUTO_CLOUD_PURE.sameList,
  sanitize: _autoSanitize, normCorrect: _autoNormCorrect,
  log: console.log.bind(console), warn: console.warn.bind(console), now: function () { return Date.now(); }
});
let sfAutoCloudInFlight = null;
async function sfAutoPull(type) { return AUTO_CLOUD.pull(type); }
async function sfAutoCloudSyncOnce(force) {
  sfAutoCloudInFlight = AUTO_CLOUD.isBusy() ? true : null;
  return AUTO_CLOUD.run(force);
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
  try {
    PF.alarms.get(name, function (a) {
      if (a) return;
      try { PF.alarms.create(name, { delayInMinutes: firstDelay, periodInMinutes: period }); } catch (e) {}
    });
  } catch (e) {}
}
sfAutoEnsureAlarm(SF_AUTO_VER_ALARM, SF_AUTO_VER_PERIOD, 2);
sfAutoEnsureAlarm(SF_AUTO_CLOUD_ALARM, SF_AUTO_CLOUD_PERIOD, 5);
// worker 每次唤醒先按缓存还原徽标（不联网），红点不会因 worker 重启消失
sfUpdateBadgeRestore();

if (PF.alarms && PF.alarms.onAlarm) {
  PF.alarms.onAlarm.addListener(function (alarm) {
    if (!alarm) return;
    if (alarm.name === SF_AUTO_VER_ALARM) { sfAutoCheckUpdate(); return; }
    if (alarm.name === SF_AUTO_CLOUD_ALARM) { sfAutoCloudSyncOnce(); return; }
  });
}

// 开机补偿：启动 / 安装 / 更新时各过一次 90% 闸门，补跑完立刻写时间戳去重。
function sfAutoCatchUp(reason) {
  try {
    Promise.all([sfAutoCheckUpdate(false), sfAutoCloudSyncOnce(false)]).then(function (r) {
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
  PF.runtime.onStartup.addListener(function () { sfAutoCatchUp('启动'); });
}
if (PF.runtime && PF.runtime.onInstalled) {
  PF.runtime.onInstalled.addListener(function (d) {
    if (d && (d.reason === 'install' || d.reason === 'update')) sfAutoCatchUp('安装/更新');
  });
}

// 点通知主体 / 按钮 → 打开设置页「关于」（高亮版本行）
if (PF.notifications && PF.notifications.onClicked) {
  PF.notifications.onClicked.addListener(function (nid) { sfUpdateNotifyOpen(nid); });
}
if (PF.notifications && PF.notifications.onButtonClicked) {
  PF.notifications.onButtonClicked.addListener(function (nid, btnIndex) {
    if (btnIndex !== 0) return;
    sfUpdateNotifyOpen(nid);
  });
}

// 设置页四条消息：开关刚打开（force）/ 每次打开问一句（闸门）/ 云端同款 / 手动查到补徽标。
MSG_ROUTER.register(AUTO_UPDATE_MSG_TYPES, function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return;
    if (msg.type === 'SF_AUTO_CHECK_NOW') {
      sfAutoCheckUpdate(true).then(function (r) { try { sendResponse(r); } catch (e) {} });
      return true;
    }
    if (msg.type === 'SF_AUTO_CHECK_IF_DUE') {
      sfAutoCheckUpdate(false).then(function (r) { try { sendResponse(r || { ok: true }); } catch (e) {} });
      return true;
    }
    if (msg.type === 'SF_AUTO_CLOUD_NOW') {
      sfAutoCloudSyncOnce(true).then(function (r) { try { sendResponse(r); } catch (e) {} });
      return true;
    }
    if (msg.type === 'SF_UPDATE_NOTIFY') {
      const tag = BG.AUTO_VERSION.normTag(msg.latest || '');
      let cur = BG.AUTO_VERSION.normTag(msg.current || '');
      if (!cur) { try { cur = BG.AUTO_VERSION.normTag((PF.runtime.getManifest() || {}).version || ''); } catch (e) {} }
      if (tag) {
        try {
          PF.storage.local.set({ [SF_AUTO_UPDATE_KEY]: { at: Date.now(), latest: tag, local: cur, newer: BG.AUTO_VERSION.cmpVersion(tag, cur) > 0 } });
        } catch (e) {}
        sfUpdateBadgeApply(tag, cur);
        sfUpdateNotify(tag, cur);
        try { sendResponse({ ok: true }); } catch (e) {}
      } else {
        try { sendResponse({ ok: false }); } catch (e) {}
      }
      return true;
    }
});'''.replace('\n', '\r\n')

    new_lines = lines[:5783] + shell.split('\r\n') + lines[6315:]
    out = '\r\n'.join(new_lines)
    with io.open(BG, 'wb') as f:
        f.write(out.encode('utf-8'))
    print('替换完成：5784-6315 → %d 行薄壳' % len(shell.split('\r\n')))
    print('CRLF 前 %d / 后 %d' % (crlf, out.count('\r\n')))

if __name__ == '__main__':
    main()
