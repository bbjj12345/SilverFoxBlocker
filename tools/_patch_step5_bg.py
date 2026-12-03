# -*- coding: utf-8 -*-
"""
一次性迁移脚本：第 5 步（background 按域拆分 · 第一批）与 4.2（下载授权模型）。

只做两件事：
  1) 把 background.js 里 4.2 的三块纯策略（手势 / 授权 / 每站首次确认）换成
     对 bg/background-main.js 里领域模型的转发；
  2) 把三个 runtime.onMessage 监听器合并成一张路由表。

安全约束：
  · 逐行范围替换**从后往前**，避免行号偏移；
  · 每处替换前后都断言边界标记，任一不符立即 SystemExit，不写回文件；
  · 全程保持 CRLF；
  · 旧实现完整保留在 .bak/20261201_1415_step5_split/background.js（不留在主文件里，
    否则 5.4 的「background.js < 400 行」不可能达成）。
"""
import io
import os
import sys

SRC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'background.js')

with io.open(SRC, 'r', encoding='utf-8', newline='') as f:
    text = f.read()
assert '\r\n' in text, 'background.js 必须是 CRLF'
lines = text.split('\r\n')
ORIG = list(lines)


def L(n):
    """1-based 行号 -> 原文（不含行尾）"""
    return ORIG[n - 1]


def check(n, needle):
    assert needle in L(n), 'line %d 边界不符：期望含 %r，实际 %r' % (n, needle, L(n)[:110])


# ---------------------------------------------------------------- 边界断言
check(212, "_lastGestureAt = 0")
check(266, "function _hasGesture(winMs)")
check(281, "const GESTURE_TTL_MS = 2500")
check(376, "if (dirty) _authPersist();")
check(388, "const SITE_FIRST_KEY")
check(461, "_sfSite.ready = _siteHydrate()")
check(463, "返回 'allow' | 'confirm'")
check(565, "return 'confirm';")
check(566, "}")
check(592, "_sfAuth.ready = _authHydrate()")
check(598, "try {")
check(599, "PF.tabs.onUpdated")
check(623, "} catch (e) {}")
check(4716, "PF.runtime.onMessage.addListener")
check(5300, "});")
check(6459, "PF.runtime.onMessage")
check(6500, "}")

# ---------------------------------------------------------------- 新代码
NEW_A = """// ===== 4.2 用户手势模型 → src/domain/download/gesture.js =====
// 旧实现（手势分两级的原因、2026-11-23 的三条实测、2026-11-24 重写记录）完整保留在
//   .bak/20261201_1415_step5_split/background.js 的 193~266 行；此处只做转发。
// 领域模型不写存储、不打日志：note() 之后要不要落盘，由编排层（_authPersist）决定。
function _fileOfUrl(u) { return URLX.fileOfUrl(u); }
function noteUserGesture(strength, info, tabId) {
  if (_G.note(strength, info, tabId)) _authPersist();
}
function _hasGesture(winMs) { return _G.hasWeak(winMs); }
function _hasStrongGesture(winMs) { return _G.hasStrong(winMs); }
function _strongEvidence(item) { return _G.evidence(item.url); }"""

NEW_B = """// ===== 4.2 下载授权模型 → src/domain/download/auth-model.js =====
// 四条优先规则（本页授权 / 强手势 / 跳转意图 / 子标签继承）全在领域层，编排层只负责
//   「消费手势、打日志、落盘」。旧实现完整保留在备份的 268~377 行。
function _markAuthPass(item) { _A.markPass(item.id); }
function _originOfUrl(u) { return URLX.originOfUrl(u); }
let _authWriteTimer = null;
function _authHydrate() {
  return new Promise(function (res) {
    try {
      if (!PF.storage || !PF.storage.session) return res();
      PF.storage.session.get({ sfAuthGrants: {}, sfAuthPending: {}, sfGestures: [] }, function (r) {
        try {
          _A.hydrate({ grants: (r && r.sfAuthGrants) || {}, pending: (r && r.sfAuthPending) || {} });
          _G.hydrate((r && r.sfGestures) || [], LIM.GESTURE_KEEP_MS);
        } catch (e) {}
        res();
      });
    } catch (e) { res(); }
  });
}
function _authPersist() {
  if (_authWriteTimer) return;
  _authWriteTimer = setTimeout(function () {
    _authWriteTimer = null;
    try {
      if (!PF.storage || !PF.storage.session) return;
      const snap = _A.snapshot();
      PF.storage.session.set({
        sfGestures: _G.snapshot(LIM.GESTURE_KEEP_MS),
        sfAuthGrants: snap.grants,
        sfAuthPending: snap.pending
      });
    } catch (e) {}
  }, 120);
}
function _authGrant(tabId, origin) { if (_A.grant(tabId, origin)) _authPersist(); }
function _authRevoke(tabId) { if (_A.revoke(tabId)) _authPersist(); }"""

NEW_C = """// ===== 4.2 每站首次确认 → src/domain/download/site-first.js =====
// 注册表只回答「这个站点键见过没有」；键怎么算（来源页注册域 / 标签地址表）留在编排层，
// 因为那三样输入属于别的域。旧实现完整保留在备份的 378~461 行。
const SITE_FIRST_KEY = 'sfSiteFirstSeen';
let _siteWriteTimer = null;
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
function _siteSeen(key) { return _S.isSeen(key); }
function _siteMark(key) {
  if (!_S.mark(key)) return;
  if (_siteWriteTimer) return;
  _siteWriteTimer = setTimeout(function () {
    _siteWriteTimer = null;
    try {
      const out = {};
      out[SITE_FIRST_KEY] = _S.prune();
      PF.storage.local.set(out);
    } catch (e) {}
  }, 300);
}
function _siteHydrate() {
  return new Promise(function (res) {
    try {
      PF.storage.local.get({ sfSiteFirstSeen: {} }, function (r) {
        try { _S.hydrate((r && r.sfSiteFirstSeen) || {}); } catch (e) {}
        res();
      });
    } catch (e) { res(); }
  });
}
try { _siteReady = _siteHydrate(); } catch (e) { }"""

NEW_D = """// ===== 4.2 授权判定编排（判定本身在 auth-model.js）=====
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
}"""

NEW_E = """try { _authReady = _authHydrate(); } catch (e) { }"""

NEW_F = """try {
  if (PF.tabs && PF.tabs.onUpdated) {
    PF.tabs.onUpdated.addListener(function (tabId, info) {
      if (info && info.status === 'loading') _authRevoke(tabId);
    });
  }
} catch (e) {}
try {
  if (PF.tabs && PF.tabs.onRemoved) {
    PF.tabs.onRemoved.addListener(function (tabId) {
      try { _A.forgetTab(tabId); } catch (e) {}
      _authPersist();
    });
  }
} catch (e) {}
try {
  if (PF.tabs && PF.tabs.onCreated) {
    PF.tabs.onCreated.addListener(function (tab) {
      if (tab && tab.id != null && tab.openerTabId != null) _A.setOpener(tab.id, tab.openerTabId);
    });
  }
} catch (e) {}"""

# 行号区间（含首尾），从后往前替换
RANGES = [
    (212, 266, NEW_A),
    (281, 377, NEW_B),
    (388, 461, NEW_C),
    (463, 566, NEW_D),
    (592, 592, NEW_E),
    (598, 623, NEW_F),
]
for start, end, body in sorted(RANGES, key=lambda x: -x[0]):
    lines[start - 1:end] = body.split('\n')

text = '\r\n'.join(lines)

# ---------------------------------------------------------------- 零散点
def norm(s):
    """把补丁里写的 \\n / \\r\\n 统一成 CRLF，避免混进 LF 破坏 background.js 的换行约定。"""
    return '\r\n'.join(s.replace('\r\n', '\n').split('\n'))


def sub(old, new, count=1, label=''):
    global text
    old, new = norm(old), norm(new)
    n = text.count(old)
    assert n == count, '替换点 %s 期望命中 %d 次，实际 %d 次：%r' % (label or old[:50], count, n, old[:90])
    text = text.replace(old, new)


# 顶部：加载后台 bundle + 建模型 / 路由
sub(
    "importScripts('rules/platform.js', 'rules/iocs.js', 'rules/analyzer.js', 'rules/liststore.js', 'crypto-helper.js', 'background-i18n.js');",
    "importScripts('rules/platform.js', 'rules/iocs.js', 'rules/analyzer.js', 'rules/liststore.js', 'crypto-helper.js', 'background-i18n.js', 'bg/background-main.js');",
    label='importScripts')

sub(
    "// ===== 宿主命名空间（P2 第 5 步：chrome.* 只允许出现在 src/platform/**）=====",
    """// ===== 第 5 步：后台域模型 + 消息路由（bg/background-main.js 是 importScripts 最后一项）=====
// 它必须排在 rules/*.js 之后：那些是运行期全局数据源（190 KB 特征库不能打进 bundle），
// 本 bundle 的模块顶层不读任何 self.*，所以加载顺序风险为零。
const BG = self.SF_BG || {};
if (!BG.createDownloadPolicy) {
  try { console.error('[SilverFoxBlocker] 后台域模块 bg/background-main.js 未加载：下载授权与消息路由不可用，请检查打包清单。'); } catch (e) {}
}
const DL = BG.createDownloadPolicy();
const _G = DL.gesture, _A = DL.auth, _S = DL.site;
const URLX = BG.url, LIM = BG.limits;
const GESTURE_FRESH_MS = LIM.GESTURE_FRESH_MS;
const GESTURE_ANALYSIS_MS = LIM.GESTURE_ANALYSIS_MS;
let _authReady = Promise.resolve();
let _siteReady = Promise.resolve();
let _lastAuthReason = '';
// 5.2：整张消息表只在这一个路由器里登记，最后只挂一个 runtime.onMessage 监听器。
const MSG = BG.MSG;
const MSG_ROUTER = BG.createMessageRouter();
const LEGACY_MSG_TYPES = MSG.INBOUND.filter(function (e) { return e.domain !== 'auto-update'; })
  .map(function (e) { return e.type; });
const AUTO_UPDATE_MSG_TYPES = MSG.INBOUND.filter(function (e) { return e.domain === 'auto-update'; })
  .map(function (e) { return e.type; });

// ===== 宿主命名空间（P2 第 5 步：chrome.* 只允许出现在 src/platform/**）=====""",
    label='BG 装配')

# 5.1：广播去抖走同一套工具（原 300ms 窗口语义不变）
sub(
    """let _cloudNotifyTimer = null;
function notifyCloudListsUpdated() {
  if (_cloudNotifyTimer) clearTimeout(_cloudNotifyTimer);
  _cloudNotifyTimer = setTimeout(function () {
    _cloudNotifyTimer = null;
    try {""",
    """// 5.1：广播去抖统一走 src/app/background/router.js（300ms 窗口语义不变）
const _cloudNotify = BG.createDebouncedBroadcast(function () {
    try {""",
    label='去抖头')

sub(
    """    } catch (e) {}
  }, 300);
}

// 用户在当前会话里""",
    """    } catch (e) {}
}, 300);
function notifyCloudListsUpdated() { _cloudNotify({}); }

// 用户在当前会话里""",
    label='去抖尾')

# pending / passIds / ready / navIntent / 手势列表 / lastReason
sub("_sfAuth.pending[tid] = {", "_A.setPending(tid, {", label='setPending')
# 赋值改成函数调用后，结尾的 `};` 必须变成 `});`（用唯一上下文定位，避免误伤别的 `};`）
sub("""          siteKey: siteKey || _siteKeyOfItem(item),
          at: Date.now()
        };""",
    """          siteKey: siteKey || _siteKeyOfItem(item),
          at: Date.now()
        });""",
    label='setPending 闭括号')
sub("_notifyAuthAllow(item, dlTab, _sfAuth.lastReason);", "_notifyAuthAllow(item, dlTab, _lastAuthReason);", label='notify lastReason')
sub("_sfAuth.lastReason || ''", "_lastAuthReason || ''", label='log lastReason')
sub("const p = _sfAuth.pending[tid];", "const p = _A.getPending(tid);", label='getPending deny')
sub("try { delete _sfAuth.pending[tid]; } catch (e) {}",
    "try { _A.clearPending(tid); } catch (e) {}", label='clearPending deny')
sub("const p0 = (sender.tab && sender.tab.id != null) ? _sfAuth.pending[sender.tab.id] : null;",
    "const p0 = (sender.tab && sender.tab.id != null) ? _A.getPending(sender.tab.id) : null;", label='getPending p0')
sub("const p = _sfAuth.pending[sender.tab.id];",
    "const p = _A.getPending(sender.tab.id);", label='getPending allow')
sub("try { delete _sfAuth.pending[sender.tab.id]; } catch (e) {}",
    "try { _A.clearPending(sender.tab.id); } catch (e) {}", label='clearPending allow')
sub("_sfAuth.ready || Promise.resolve(), _sfSite.ready || Promise.resolve()",
    "_authReady, _siteReady", label='Promise.all ready')
sub("for (let i = _strongGestures.length - 1; i >= 0; i--) {\r\n        const g = _strongGestures[i];\r\n        if (_now - g.at > 3000) break;\r\n        if (g.dl && g.tabId === tabId) { _sfAuth.navIntent[tabId] = { at: _now, left: 2 }; break; }",
    "for (let i = _G.list().length - 1; i >= 0; i--) {\r\n        const g = _G.list()[i];\r\n        if (_now - g.at > 3000) break;\r\n        if (g.dl && g.tabId === tabId) { _A.setNavIntent(tabId, 2, _now); break; }",
    label='navIntent')
sub("!_authPassIds.has(item.id)", "!_A.hasPass(item.id)", label='hasPass')
sub("if (_authPassIds.has(item.id)) _authPassIds.delete(item.id);",
    "if (_A.hasPass(item.id)) _A.clearPass(item.id);", label='clearPass')

# 5.2：两个活监听器改成注册到同一张路由表
sub("""  });
}

PF.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
  if (!msg || !msg.type) return;""",
    """  });
}

MSG_ROUTER.register(LEGACY_MSG_TYPES, function (msg, sender, sendResponse) {
  if (!msg || !msg.type) return;""",
    label='legacy 监听器')

sub(
    """// 设置页发来的三条：开关刚打开（force 立刻跑）/ 每次打开页面问一句（到点才跑）/ 云端名单同款
if (PF.runtime && PF.runtime.onMessage) {
  PF.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return;""",
    """// 设置页发来的四条：开关刚打开（force 立刻跑）/ 每次打开页面问一句（到点才跑）/
// 云端名单同款 / 手动查到更新时补徽标与通知。5.2：与上面那个监听器合并进同一张路由表。
MSG_ROUTER.register(AUTO_UPDATE_MSG_TYPES, function (msg, sender, sendResponse) {
    if (!msg || !msg.type) return;""",
    label='auto-update 监听器头')

sub(
    """      return true;
    }
  });
}
""",
    """      return true;
    }
});

// 5.2：全局唯一的 onMessage 监听器。返回值决定是否保持 sendResponse 通道；
//   async 口径写在 msg-schema.js，由 tools/test-msg-schema.js 逐条核对。
if (PF.runtime && PF.runtime.onMessage) {
  PF.runtime.onMessage.addListener(function (msg, sender, sendResponse) {
    return MSG_ROUTER.dispatch(msg, sender, sendResponse);
  });
}
""",
    label='唯一监听器')

# ---------------------------------------------------------------- 写回
with io.open(SRC, 'w', encoding='utf-8', newline='') as f:
    f.write(text)
print('patched: %d -> %d lines' % (len(ORIG), len(text.split('\r\n'))))
