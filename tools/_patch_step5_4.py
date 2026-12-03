# -*- coding: utf-8 -*-
"""
第 5 步 5.4 + 补 4.2：接线补丁（可重复执行——每次先从备份恢复）
把 background.js 的闸门 8 函数、两组标签页监听器替换为对新模块的薄壳转发。
状态对象仍是 single source，副作用端口注入；旧实现完整保留在备份。
"""
import io, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BAK = os.path.join(ROOT, '.bak/20261201_1456_step5_4_download_tabs/background.js')
DST = os.path.join(ROOT, 'background.js')

with io.open(BAK, 'r', encoding='utf-8', newline='') as f:
    text = f.read()
assert '\r\n' in text and text.count('\n') == text.count('\r\n'), '备份必须是纯 CRLF'
lines = text.split('\r\n')

def check(n, sub):
    assert sub in lines[n - 1], '边界断言失败 第%d行：%r 不含 %r' % (n, lines[n - 1], sub)

# ---- 边界断言（备份原始行号）----
check(23, 'const URLX = BG.url, LIM = BG.limits;')
check(414, '// ===== 授权生命周期')
check(439, '} catch (e) {}')
check(440, 'function _anyAnalyzingTab() {')
check(445, '}')
check(860, 'const ANALYSIS_TIMEOUT_MS = 11000;')
check(5213, 'function _analyzingTabBySource(item) {')
check(5335, '}')
check(5337, '// ===== 拦截下载')
check(5768, '// 标签页关掉后清理其危险状态')
check(5782, '}')
check(5784, '/* ==========================================================================')

# ---- F: 5768-5782 状态清理 onRemoved → state-cleanup 工厂 ----
F = [
    '// ===== 5.4 标签页状态清理 → src/app/tabs/state-cleanup.js =====',
    '// 清 7 张会话表 + dangerTabs 的逻辑作为 clearTab 回调留在编排层（它们是 single source），',
    '// app 工厂只负责「onRemoved 到来时调一次」。旧实现完整保留在备份的 5768-5782 行。',
    'TABS.createStateCleanup({',
    '  PF: PF,',
    '  clearTab: function (tabId) {',
    '    if (lastTopUrl[tabId]) delete lastTopUrl[tabId];',
    '    if (prevTopUrl[tabId]) delete prevTopUrl[tabId];',
    '    if (navCommitTime[tabId]) delete navCommitTime[tabId];',
    '    if (analysisState[tabId]) delete analysisState[tabId];',
    '    if (analysisTimers[tabId]) { clearTimeout(analysisTimers[tabId]); delete analysisTimers[tabId]; }',
    '    if (heldDownloads[tabId]) delete heldDownloads[tabId];',
    '    try { if (lastVerdictLevel[tabId]) delete lastVerdictLevel[tabId]; } catch (e) {}',
    '    loadState().then(function (state) {',
    '      if (state.dangerTabs[tabId]) { delete state.dangerTabs[tabId]; saveState(state); }',
    '    });',
    '  }',
    '}).install();',
]
lines[5767:5782] = F

# ---- E: 5213-5335 闸门 8 函数 → 领域工厂薄壳 ----
E = [
    '// ===== 4.2 闸门状态机 → src/domain/download/analysis-gate.js =====',
    '// 8 个函数的实现已下沉（状态转移 + 副作用端口注入）。4 张状态对象仍是 single source',
    '// （851-854 行），以引用注入工厂；本处只留薄壳，旧实现完整保留在备份的 5213-5335 行。',
    'function _analyzingTabBySource(item) { return _gate.analyzingTabBySource(item); }',
    'function holdDownload(tabId, item) { return _gate.hold(tabId, item); }',
    'function flushHeld(tabId) { return _gate.flush(tabId); }',
    'function dropHeld(tabId, reason) { return _gate.drop(tabId, reason); }',
    'function keepHeldPaused(tabId) { return _gate.keepPaused(tabId); }',
    'function resolveAnalysis(tabId, level) { return _gate.resolve(tabId, level); }',
    'function armAnalysis(tabId) { return _gate.arm(tabId); }',
]
lines[5212:5335] = E

# ---- D: 在 860 行（ANALYSIS_TIMEOUT_MS）之后插入 _gate 装配 ----
D = [
    '',
    '// ===== 4.2 闸门状态机装配（single source 状态对象在 851-854，注入工厂）=====',
    '// 状态对象与 lastTopUrl 仍由编排层持有；副作用（消息/入库/暂停/恢复/取消/重下/timer）',
    '// 全部端口注入。删掉 domain/analysis-gate.js，本处只是少这一次 createAnalysisGate 调用。',
    'const _gate = createAnalysisGate({',
    '  state: { analysisState: analysisState, heldDownloads: heldDownloads,',
    '           reissuedUrls: reissuedUrls, analysisTimers: analysisTimers },',
    '  lastTopUrl: lastTopUrl,',
    '  parseHost: parseHost,',
    '  safeTabMsg: safeTabMsg,',
    '  dlLearn: _dlLearn,',
    '  pauseDownload: _pauseDownload,',
    '  resumeDownload: _resumeDownload,',
    '  cancelAndErase: _cancelAndErase,',
    '  download: function (o) { PF.downloads.download(o); },',
    '  setTimeout: setTimeout,',
    '  clearTimeout: clearTimeout,',
    '  timeoutMs: ANALYSIS_TIMEOUT_MS',
    '});',
]
lines[860:860] = D

# ---- C: 440-445 _anyAnalyzingTab → 薄壳 ----
C = [
    '// 4.2：闸门状态机 → src/domain/download/analysis-gate.js（旧实现见备份 440-445 行）',
    'function _anyAnalyzingTab() { return _gate.anyAnalyzingTab(); }',
]
lines[439:445] = C

# ---- B: 414-439 授权生命周期 → auth-lifecycle 工厂 ----
B = [
    '// ===== 5.4 授权生命周期 → src/app/tabs/auth-lifecycle.js =====',
    '// 三个监听器（onUpdated 撤销 / onRemoved 清空+落盘 / onCreated 记 opener）由 app 工厂注册；',
    '// 判定全在 _A（领域层 auth-model），本处不写任何授权规则。旧实现完整保留在',
    '// .bak/20261201_1456_step5_4_download_tabs/background.js 的 414-439 行。',
    'TABS.createAuthLifecycle({ PF: PF, auth: _A, persist: _authPersist }).install();',
]
lines[413:439] = B

# ---- A: 在 23 行（URLX/LIM 装配）之后插入工厂引用 ----
A = [
    '// 5.4：标签页域工厂 + 4.2 闸门状态机工厂（装配点见本文件 414 行、860 行附近、5768 行）',
    'const TABS = BG.TABS;',
    'const createAnalysisGate = BG.createAnalysisGate;',
]
lines[23:23] = A

out = '\r\n'.join(lines)
with io.open(DST, 'w', encoding='utf-8', newline='') as f:
    f.write(out)

# 自检：CRLF 保持、无 LF-only
raw = open(DST, 'rb').read()
assert raw.count(b'\n') == raw.count(b'\r\n'), '输出出现 LF-only 换行'
print('补丁完成：CRLF %d，行数 %d' % (raw.count(b'\r\n'), len(raw.split(b'\r\n')) - 1))
