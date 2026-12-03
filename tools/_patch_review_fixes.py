# -*- coding: utf-8 -*-
"""
审计修正补丁（2026-12-01 22:xx）：
  1) auth-lifecycle 改为三个回调，撤销授权回到 _authRevoke（含落盘）——修真实缺陷
  2) _autoNormCorrect 40 行业务逻辑 → domain/autoupdate/correct.js（薄壳只留 3 行）
  3) SF_AUTO_DUE_RATIO 不再重复定义，直接取 AUTO.DUE_RATIO + 删掉运行时守卫
  4) SF_UPDATE_NOTIFY 分支改为调 AUTO_CHECK.record（去掉重复的「记录+徽标+通知」）
  5) 单轮锁锚点用 try/finally 复位（不再永久停在 true）

可重复执行：每处替换前先断言「旧文本存在且唯一」，已修过的会因断言失败而中止，
不会重复叠加。CRLF 全程保持。
"""
import io, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DST = os.path.join(ROOT, 'background.js')

with io.open(DST, 'r', encoding='utf-8', newline='') as f:
    text = f.read()
assert '\r\n' in text and text.count('\n') == text.count('\r\n'), 'background.js 必须是纯 CRLF'


def sub(old, new, label, count=1):
    global text
    n = text.count(old)
    assert n == count, '[%s] 期望命中 %d 次，实际 %d 次：%r' % (label, count, n, old[:80])
    text = text.replace(old, new)


# ---------- 1) auth-lifecycle 回调化（撤销授权必须落盘）----------
sub(
    "TABS.createAuthLifecycle({ PF: PF, auth: _A, persist: _authPersist }).install();",
    "\r\n".join([
        "TABS.createAuthLifecycle({",
        "  PF: PF,",
        "  onNavigate: _authRevoke,                       // 撤销授权（_authRevoke 内含「有变更才落盘」）",
        "  onClose: function (tabId) {",
        "    try { _A.forgetTab(tabId); } catch (e) {}",
        "    _authPersist();",
        "  },",
        "  onOpen: function (t) {",
        "    if (t && t.id != null && t.openerTabId != null) _A.setOpener(t.id, t.openerTabId);",
        "  }",
        "}).install();",
    ]),
    'auth-lifecycle 回调化',
)

# ---------- 3) DUE_RATIO 单一真源 ----------
sub(
    "const SF_AUTO_DUE_RATIO = 0.9;                    // 闹钟与「上次成功」差几分钟，按 90% 判定不漏轮（与 AUTO.DUE_RATIO 同源）\r\n",
    "const SF_AUTO_DUE_RATIO = AUTO.DUE_RATIO;         // 单一真源在 app/autoupdate/config.js；这里只是本域的引用名\r\n",
    'DUE_RATIO 取单一真源',
)
sub(
    "const AUTO_FLAGS = AUTO.createFlags(PF.storage, { now: function () { return Date.now(); }, ratio: SF_AUTO_DUE_RATIO });\r\n"
    "if (SF_AUTO_DUE_RATIO !== AUTO.DUE_RATIO) {\r\n"
    "  console.error('[SilverFoxBlocker] 闸门比例与 app 层不一致（config.js / background.js）');\r\n"
    "}\r\n",
    "const AUTO_FLAGS = AUTO.createFlags(PF.storage, { now: function () { return Date.now(); }, ratio: SF_AUTO_DUE_RATIO });\r\n",
    '删除 DUE_RATIO 重复守卫',
)

# ---------- 2) _autoNormCorrect 下沉领域层 ----------
old_norm_start = "_autoNormCorrect(arr) {\r\n  const I = (typeof self !== 'undefined' && self.SF_IOCS) || null;\r\n"
assert old_norm_start in text, '找不到 _autoNormCorrect 起点'
i = text.index(old_norm_start)
j = text.index("\r\n}\r\n", i) + len("\r\n}\r\n")
old_norm = text[i:j]
assert 'normalizeCorrectSites' in old_norm and len(old_norm) > 500, '抓到的 _autoNormCorrect 片段异常'
new_norm = (
    "_autoNormCorrect(arr) {\r\n"
    "  // 纯逻辑（输入形态解析 / 品牌清洗 / 去重 / 选主域名）已下沉 src/domain/autoupdate/correct.js；\r\n"
    "  // 这里只提供宿主能力：SF_IOCS 是 190 KB 运行期特征库，不进 bundle，故以参数注入。\r\n"
    "  const I = (typeof self !== 'undefined' && self.SF_IOCS) || null;\r\n"
    "  if (!I || typeof I.normalizeCorrectSites !== 'function') return [];\r\n"
    "  return BG.AUTO_CLOUD_PURE.normalizeCorrectSites(arr, I.normalizeCorrectSites.bind(I));\r\n"
    "}\r\n"
)
text = text[:i] + new_norm + text[j:]

# ---------- 4) SF_UPDATE_NOTIFY 走 record（去掉重复编排）----------
old_branch = (
    "    if (msg.type === 'SF_UPDATE_NOTIFY') {\r\n"
    "      const tag = BG.AUTO_VERSION.normTag(msg.latest || '');\r\n"
    "      let cur = BG.AUTO_VERSION.normTag(msg.current || '');\r\n"
    "      if (!cur) { try { cur = BG.AUTO_VERSION.normTag((PF.runtime.getManifest() || {}).version || ''); } catch (e) {} }\r\n"
    "      if (tag) {\r\n"
    "        try {\r\n"
    "          PF.storage.local.set({ [SF_AUTO_UPDATE_KEY]: { at: Date.now(), latest: tag, local: cur, newer: BG.AUTO_VERSION.cmpVersion(tag, cur) > 0 } });\r\n"
    "        } catch (e) {}\r\n"
    "        sfUpdateBadgeApply(tag, cur);\r\n"
    "        sfUpdateNotify(tag, cur);\r\n"
    "        try { sendResponse({ ok: true }); } catch (e) {}\r\n"
    "      } else {\r\n"
    "        try { sendResponse({ ok: false }); } catch (e) {}\r\n"
    "      }\r\n"
    "      return true;\r\n"
    "    }\r\n"
)
new_branch = (
    "    if (msg.type === 'SF_UPDATE_NOTIFY') {\r\n"
    "      // 设置页手动查到版本：记录 / 徽标 / 通知与自动检查共用 AUTO_CHECK.record（单一出口）。\r\n"
    "      // 手动路径不写「上次成功时间」，所以不传 afterWrite。\r\n"
    "      const tag = BG.AUTO_VERSION.normTag(msg.latest || '');\r\n"
    "      if (tag) {\r\n"
    "        AUTO_CHECK.record(tag, msg.current || '');\r\n"
    "        try { sendResponse({ ok: true }); } catch (e) {}\r\n"
    "      } else {\r\n"
    "        try { sendResponse({ ok: false }); } catch (e) {}\r\n"
    "      }\r\n"
    "      return true;\r\n"
    "    }\r\n"
)
sub(old_branch, new_branch, 'SF_UPDATE_NOTIFY 走 record')

# ---------- 5) 单轮锁锚点 try/finally ----------
sub(
    "let sfAutoVerInFlight = null;\r\n"
    "async function sfAutoCheckUpdate(force) {\r\n"
    "  sfAutoVerInFlight = AUTO_CHECK.isBusy() ? true : null;\r\n"
    "  return AUTO_CHECK.run(force);\r\n"
    "}\r\n",
    "let sfAutoVerInFlight = null;\r\n"
    "async function sfAutoCheckUpdate(force) {\r\n"
    "  // 真实单轮锁在 AUTO_CHECK 内部；这里只维护同名锚点，且必须复位，否则并发后永久停在 true。\r\n"
    "  try { return await AUTO_CHECK.run(force); }\r\n"
    "  finally { sfAutoVerInFlight = AUTO_CHECK.isBusy() ? true : null; }\r\n"
    "}\r\n",
    'check 锚点复位',
)
sub(
    "let sfAutoCloudInFlight = null;\r\n"
    "async function sfAutoPull(type) { return AUTO_CLOUD.pull(type); }\r\n"
    "async function sfAutoCloudSyncOnce(force) {\r\n"
    "  sfAutoCloudInFlight = AUTO_CLOUD.isBusy() ? true : null;\r\n"
    "  return AUTO_CLOUD.run(force);\r\n"
    "}\r\n",
    "let sfAutoCloudInFlight = null;\r\n"
    "async function sfAutoPull(type) { return AUTO_CLOUD.pull(type); }\r\n"
    "async function sfAutoCloudSyncOnce(force) {\r\n"
    "  try { return await AUTO_CLOUD.run(force); }\r\n"
    "  finally { sfAutoCloudInFlight = AUTO_CLOUD.isBusy() ? true : null; }\r\n"
    "}\r\n",
    'cloud 锚点复位',
)

with io.open(DST, 'w', encoding='utf-8', newline='') as f:
    f.write(text)

raw = open(DST, 'rb').read()
assert raw.count(b'\n') == raw.count(b'\r\n'), '输出出现 LF-only 换行'
print('修正补丁完成：CRLF %d，行数 %d' % (raw.count(b'\r\n'), len(raw.split(b'\r\n')) - 1))
