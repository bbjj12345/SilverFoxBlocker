# -*- coding: utf-8 -*-
"""
5.7：把「拦截动作」搬走，background.js 只留薄壳转发 + 端口装配。

替换 9 处：safeTabMsg / _cancelAndErase / _pauseDownload / _resumeDownload /
  _bumpBlockStatOnce / blockAutoDownload / confirmHighRiskDownload / _notifyAuthAllow /
  cancelDownload —— 函数名全部保留（调用点与测试锚点不动），函数体改成转发。

外加：在 _gate 装配块之后插入动作工厂的装配。

原则：从 .bak 恢复后重跑（可重复）、每处断言原文命中唯一、全程 CRLF。
"""
import io
import sys

SRC = 'background.js'
BAK = '.bak/20261202_0030_step5_7_actions/background.js'

with io.open(BAK, encoding='utf-8', newline='') as f:
    text = f.read()
assert '\r\n' in text, '备份不是 CRLF'

L = text.split('\r\n')


def seg(a, z):
    """按 1-based 行号切片（含首含尾）"""
    return '\r\n'.join(L[a - 1:z])


def sub(old, new, label):
    global text
    n = text.count(old)
    if n != 1:
        sys.stderr.write('替换点 %r 命中 %d 次\n---OLD 前 300---\n%s\n' % (label, n, old[:300]))
        raise SystemExit(1)
    text = text.replace(old, new)


def J(*lines):
    return '\r\n'.join(lines)


# ---------------------------------------------------------------- 0. 顶部装配
sub(
    J('// 5.6：拦截「决策」。只给判决，不动手 —— 取消/暂停/发消息/记账仍在本文件。',
      'const GUARD = BG.GUARD;'),
    J('// 5.6：拦截「决策」。只给判决，不动手 —— 取消/暂停/发消息/记账仍在本文件。',
      'const GUARD = BG.GUARD;',
      '// 5.7：拦截「动作」。只动手，不判该不该拦；七个工厂在 _gate 装配之后接线。',
      'const DLACT = BG.DLACT;'),
    '顶部装配 DLACT',
)

# ---------------------------------------------------------------- 1. safeTabMsg
sub(
    seg(250, 255),
    J(
        '// 安全地向内容脚本发消息：显式消费 chrome.runtime.lastError，避免「Receiving end does not exist」/',
        '// 「上下文不全」等未捕获异步错误在 Edge/Chrome 控制台刷屏（try/catch 无法捕获异步 lastError）。',
        '// 5.7：实现下沉 src/app/download/notify.js（消息形状集中在那里），此处只转发。',
        'function safeTabMsg(tabId, msg) { return _dlActions.tabMsg(tabId, msg); }',
    ),
    'safeTabMsg',
)

# ---------------------------------------------------------------- 2. _cancelAndErase
sub(
    seg(493, 506),
    J(
        'function _cancelAndErase(id) { return _dlActions.cancelAndErase(id); }',
    ),
    '_cancelAndErase',
)

# ---------------------------------------------------------------- 3. _pauseDownload
sub(
    seg(539, 563),
    J('function _pauseDownload(id, cb) { return _dlActions.pause(id, cb); }'),
    '_pauseDownload',
)

# ---------------------------------------------------------------- 4. _resumeDownload
sub(
    seg(566, 582),
    J('function _resumeDownload(id, cb) { return _dlActions.resume(id, cb); }'),
    '_resumeDownload',
)

# ---------------------------------------------------------------- 5. _bumpBlockStatOnce
sub(
    seg(584, 592),
    J('function _bumpBlockStatOnce() { return _dlActions.bumpBlockStatOnce(); }'),
    '_bumpBlockStatOnce',
)

# ---------------------------------------------------------------- 6. blockAutoDownload
sub(
    seg(608, 634),
    J('function blockAutoDownload(item, tabId, reason) { return _dlActions.blockAutoDownload(item, tabId, reason); }'),
    'blockAutoDownload',
)

# ---------------------------------------------------------------- 7. confirmHighRiskDownload
sub(
    seg(643, 709),
    J('function confirmHighRiskDownload(item, tabId, reason, siteKey) {',
      '  return _dlActions.confirmHighRiskDownload(item, tabId, reason, siteKey);',
      '}'),
    'confirmHighRiskDownload',
)

# ---------------------------------------------------------------- 8. _notifyAuthAllow
sub(
    seg(784, 796),
    J('function _notifyAuthAllow(item, tabId, reason) { return _dlActions.notifyAuthAllow(item, tabId, reason); }'),
    '_notifyAuthAllow',
)

# ---------------------------------------------------------------- 9. cancelDownload
sub(
    seg(4667, 4745),
    J('function cancelDownload(id, host, tabIds, url, filename, extBlock) {',
      '  return _dlActions.cancelDownload(id, host, tabIds, url, filename, extBlock);',
      '}'),
    'cancelDownload',
)

# ---------------------------------------------------------------- 10. 动作工厂装配
ANCHOR = J(
    '  timeoutMs: ANALYSIS_TIMEOUT_MS',
    '});',
)

ASSEMBLY = J(
    '  timeoutMs: ANALYSIS_TIMEOUT_MS',
    '});',
    '',
    '// ===== 5.7 拦截「动作」装配（判定在 src/domain/download/，这里只负责动手）=====',
    '// 七个工厂彼此零 import，全部靠下面这些端口组合。删掉任意一个，其余代码一行不改。',
    '//',
    '// 为什么把 lastTopUrl 这类「值」也注入：confirm 要把 origin 写进待确认队列，',
    '//   而它是本文件 812 行的 const —— 只能在这里（已初始化之后）传引用。',
    'const _dlActions = (function () {',
    '  const log = function () { console.log.apply(console, arguments); };',
    '  const stat = DLACT.createBlockStat({ storage: PF.storage });',
    '  const notify = DLACT.createDlNotifier({ tabs: PF.tabs, runtime: PF.runtime });',
    '  const eraser = DLACT.createEraser({',
    '    downloads: PF.downloads, runtime: PF.runtime, setTimeout: setTimeout',
    '  });',
    '  const pauser = DLACT.createPauser({',
    '    downloads: PF.downloads, runtime: PF.runtime, cancelAndErase: eraser.cancelAndErase',
    '  });',
    '  const blocker = DLACT.createAutoBlocker({',
    '    cancelAndErase: eraser.cancelAndErase, notify: notify, stat: stat,',
    '    hostOf: parseHost, log: log',
    '  });',
    '  const confirmer = DLACT.createConfirmFlow({',
    '    pauseDownload: pauser.pause, notify: notify, auth: _A,',
    '    authPersist: _authPersist, stat: stat,',
    '    hostOf: parseHost, fileOfUrl: _fileOfUrl, originOfUrl: _originOfUrl,',
    '    siteKeyOfItem: _siteKeyOfItem, dlUiTab: _dlUiTab,',
    '    lastTopUrl: lastTopUrl,',
    '    // 归不到标签页时退回系统通知（5.4 的通知域），文案与 id 前缀都在那边',
    '    desktopPaused: function (o) { NOTIFY.exePaused(o); },',
    '    now: function () { return Date.now(); },',
    '    log: log',
    '  });',
    '  const canceller = DLACT.createCanceller({',
    '    downloads: PF.downloads, runtime: PF.runtime, storage: PF.storage,',
    '    // _dlLearn 属于「自动学习的下载黑名单」域（下一轮单独搬），这里以端口注入',
    '    notify: notify, learn: _dlLearn, log: log',
    '  });',
    '  const allow = DLACT.createAllowNotifier({',
    '    notify: notify, hostOf: parseHost, fileOfUrl: _fileOfUrl, dlUiTab: _dlUiTab',
    '  });',
    '  // 只暴露薄壳要用的那几个入口（其余工厂内部互相组合，不对外）',
    '  return {',
    '    tabMsg: notify.tabMsg,',
    '    cancelAndErase: eraser.cancelAndErase,',
    '    pause: pauser.pause,',
    '    resume: pauser.resume,',
    '    bumpBlockStatOnce: stat.bumpOnce,',
    '    blockAutoDownload: blocker.block,',
    '    confirmHighRiskDownload: confirmer.confirm,',
    '    cancelDownload: canceller.cancelDownload,',
    '    notifyAuthAllow: allow.notifyAuthAllow',
    '  };',
    '})();',
)

sub(ANCHOR, ASSEMBLY, '动作工厂装配')

# ---------------------------------------------------------------- 收尾自检
assert 'const DLACT = BG.DLACT;' in text
assert text.count('_dlActions.') == 9, '薄壳转发次数应为 9，实际 %d' % text.count('_dlActions.')
assert 'function _dlActions' not in text
# 旧实现的特征串必须消失
for gone in ['PF.downloads.erase({ id: id }', 'stats.blocks += 1', 'sf-auto-dl-blocked',
             "type: 'sf-exe-confirm'", '_dlLearn(url, { filename: filename, from: host })']:
    assert gone not in text, '旧实现残留：' + gone

with io.open(SRC, 'w', encoding='utf-8', newline='') as f:
    f.write(text)

b = text.encode('utf-8')
print('写入完成：CRLF %d / LF-only %d / 行数 %d'
      % (b.count(b'\r\n'), b.count(b'\n') - b.count(b'\r\n'), len(text.split('\r\n'))))
