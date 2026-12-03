# -*- coding: utf-8 -*-
"""
5.8：把「自动学习的下载黑名单」域搬走。

替换两段：
  A. 2205-2294（常量 / _dlBl / _dlBlLoad / _dlBlSave / _dlBlPrune / SHARED_STORAGE_DOMAINS /
     _isSharedStorageHost / _dlKeyFor）→ 装配 + 薄壳
     保留 2295-2309（_dlBlProtected：它既是学习准入判定，也是拦截决策的事实来源）
  B. 2310-2649（抠 URL / 解 token / 端点判定 / 302 候选 / 学习日志 / fetch 跟随 /
     _dlLearn / _dlLearnCore / dlBlacklistAdd / dlBlacklistHas / dlBlacklistDomains /
     learnPayloadHosts）→ 薄壳

另外改设置页 4 条消息里对 _dlBl 内部状态的直接操作（列 / 删 / 清）。
"""
import io
import sys

SRC = 'background.js'
BAK = '.bak/20261202_0015_step5_8_dllearn/background.js'

with io.open(BAK, encoding='utf-8', newline='') as f:
    text = f.read()
assert '\r\n' in text, '备份不是 CRLF'

L = text.split('\r\n')


def seg(a, z):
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


# ---------------------------------------------------------------- A. 常量 + 存取
NEW_A = J(
    '// ===== 5.8 自动学习的下载黑名单 → src/domain/dl-learn（纯算）+ src/app/dl-learn（编排）=====',
    '// 纯计算（抠 URL / 解 token / 记账键 / 淘汰判定）在 domain 层；存储、日志、跟随、入库、嗅探',
    '//   在 app 层，五个工厂彼此零 import，全部靠下面这些端口组合。',
    '// 旧实现完整保留在 .bak/20261202_0015_step5_8_dllearn/background.js 的 2205-2649 行。',
    'const _dlBlPure = BG.DLBL_PURE;',
    '',
    '// 注册域名归约留在本文件：它属于域名层，不属于学习域（领域层另有一份会跑偏）',
    'function _dlRegDomain(h) { return _regDomain(h); }',
    '',
    'function _isSharedStorageHost(host) { return _dlBlPure.isSharedStorageHost(host); }',
    'function _dlKeyFor(host) { return _dlBlPure.keyFor(host, _dlRegDomain); }',
    '',
    '// 学习引擎装配。放在这里是因为要读 _settingsCache（let，1764 行）——',
    '//   所以 isFollowEnabled 写成取值函数而不是当场求值。',
    'const DL_BL = (function () {',
    '  const rs = _dlRegDomain;',
    '  const atobFn = function (s) { return atob(s); };',
    '  const decodeTarget = function (url, fromReg) {',
    '    return _dlBlPure.decodeRedirectTarget(url, fromReg, atobFn, rs);',
    '  };',
    '  const keyForFn = function (h) { return _dlBlPure.keyFor(h, rs); };',
    '',
    '  const log = BG.DLBL.createLearnLog({',
    '    storage: PF.storage,',
    '    now: function () { return Date.now(); },',
    '    log: function (s) { try { console.log(s); } catch (e) {} }',
    '  });',
    '',
    '  const store = BG.DLBL.createDlBlacklist({',
    '    storage: PF.storage,',
    '    now: function () { return Date.now(); },',
    '    isSharedStorageHost: _dlBlPure.isSharedStorageHost,',
    '    pruneBlacklist: _dlBlPure.pruneBlacklist',
    '  });',
    '',
    '  const follow = BG.DLBL.createFetchFollower({',
    '    fetch: function (u, o) { return fetch(u, o); },',
    '    createAbortController: function () { return new AbortController(); },',
    '    setTimeout: setTimeout, clearTimeout: clearTimeout,',
    '    now: function () { return Date.now(); }',
    '  });',
    '',
    '  const learner = BG.DLBL.createLearner({',
    '    store: store,',
    '    // 学习准入判定：受保护域名永不入库。它是拦截决策的事实来源，所以实现留在本文件。',
    '    isProtected: _dlBlProtected,',
    '    getSettings: getSettings,',
    '    decodeTarget: decodeTarget,',
    '    looksRedirect: _dlBlPure.looksRedirectEndpoint,',
    '    resolveByFetch: function (url) { return follow.resolve(url); },',
    '    isFollowEnabled: function () {',
    '      try { return !(_settingsCache && _settingsCache.resolverFollow === false); } catch (e) { return true; }',
    '    },',
    '    regDomain: rs,',
    '    keyFor: keyForFn,',
    '    learnLog: log.learnLog',
    '  });',
    '',
    '  const sniffer = BG.DLBL.createSniffer({',
    '    store: store,',
    '    isProtected: _dlBlProtected,',
    '    getSettings: getSettings,',
    '    decodeTarget: decodeTarget,',
    '    looksRedirect: _dlBlPure.looksRedirectEndpoint,',
    '    keyFor: keyForFn,',
    '    regDomain: rs,',
    '    fileOfUrl: _fileOfUrl,',
    '    learnLog: log.learnLog',
    '  });',
    '',
    '  return {',
    '    store: store,',
    '    learnLog: log.learnLog,',
    '    learn: learner.learn,',
    '    add: learner.add,',
    '    learnPayloadHosts: sniffer.learnPayloadHosts',
    '  };',
    '})();',
    '',
    '// 以下四个保留原名：域内多处调用，薄壳让调用点与测试锚点都不用动',
    'function _dlBlLoad() { return DL_BL.store.load(); }',
    'function _dlBlSave() { DL_BL.store.save(); }',
    'function _dlBlPrune() { return DL_BL.store.prune(); }',
    'function _dlLearnLog(kind, url, host, note) { return DL_BL.learnLog(kind, url, host, note); }',
)

sub(seg(2205, 2294), NEW_A, 'A 常量 + 存取')

# ---------------------------------------------------------------- B. 学习链路
NEW_B = J(
    '// ===== 学习链路（薄壳转发）=====',
    '// 统一入库入口。四条路径（被拦下载 / 页面嗅探 / resolver 命中 / 302 下一跳）都走这里，',
    '//   保证「同域过滤 + token 解码 + 受保护域名排除」只有一份实现。',
    'function _dlLearn(url, meta) { return DL_BL.learn(url, meta); }',
    'function dlBlacklistAdd(host, meta) { return DL_BL.add(host, meta); }',
    'function dlBlacklistHas(host) { return DL_BL.store.has(host, _dlKeyFor, _dlRegDomain); }',
    'function dlBlacklistDomains() { return DL_BL.store.domains(); }',
    'function learnPayloadHosts(msg) { return DL_BL.learnPayloadHosts(msg); }',
    '',
    '// ★ 2026-11-29（v1.16.16）：「302 下一跳」的提前学习兜底判定。',
    '//   背景：onBeforeRedirect 是唯一能在「浏览器发起下一跳连接之前」拿到明文目标域的钩子，',
    '//   但旧实现要求探测标签页已存在，于是三种情况必然漏学：判定还没跑完 / tabId 为 -1 /',
    '//   这一跳被归为非文档类请求。命中条件很窄，只认「本次请求本身就是跳转端点」——',
    '//   否则广告跳转、统计重定向、短链都会被学成载荷域，黑名单半天就脏了。',
    'function _dlRedirectLearnCandidate(d) { return _dlBlPure.redirectLearnCandidate(d, _dlRegDomain); }',
)

sub(seg(2310, 2649), NEW_B, 'B 学习链路')

# ---------------------------------------------------------------- C. 设置页四条消息
sub(
    J(
        '  // ===== 下载黑名单（#16）通道 =====',
        "  if (msg.type === 'sf-dl-blacklist') {",
        '    // 内容脚本取全量载荷域名列表（纯本地读取，无外部请求），用于给页面下载链接加分',
        '    dlBlacklistDomains().then(function (domains) {',
        '      try { sendResponse({ domains: domains || [] }); } catch (e) {}',
        "    }).catch(function () { try { sendResponse({ domains: [] }); } catch (e) {} });",
        '    return true;',
        '  }',
        "  if (msg.type === 'sf-dl-bl-list') {",
        '    // 设置页取带元数据的完整列表（便于用户核查与逐条删除）',
        '    _dlBlLoad().then(function () {',
        '      const out = Object.keys(_dlBl || {}).map(function (d) {',
        '        return Object.assign({ domain: d }, _dlBl[d]);',
        '      }).sort(function (a, b) { return (b.last || 0) - (a.last || 0); });',
        '      try { sendResponse({ items: out }); } catch (e) {}',
        "    }).catch(function () { try { sendResponse({ items: [] }); } catch (e) {} });",
        '    return true;',
        '  }',
        "  if (msg.type === 'sf-dl-bl-remove') {",
        '    _dlBlLoad().then(function () {',
        "      const d = (msg.domain || '').toLowerCase();",
        '      if (d && _dlBl[d]) { delete _dlBl[d]; _dlBlSave(); }',
        '      try { sendResponse({ ok: true }); } catch (e) {}',
        "    }).catch(function () { try { sendResponse({ ok: false }); } catch (e) {} });",
        '    return true;',
        '  }',
        "  if (msg.type === 'sf-dl-bl-clear') {",
        '    _dlBl = {}; _dlBlSave();',
        '    try { sendResponse({ ok: true }); } catch (e) {}',
        '    return true;',
        '  }',
    ),
    J(
        '  // ===== 下载黑名单（#16）通道 =====',
        '  // 5.8：状态收口到 DL_BL.store —— 以前这四条消息直接摸 _dlBl / _dlBlSave，',
        '  //   等于让设置页也成为「一半状态的所有者」。现在列 / 删 / 清都只有一个出口。',
        "  if (msg.type === 'sf-dl-blacklist') {",
        '    // 内容脚本取全量载荷域名列表（纯本地读取，无外部请求），用于给页面下载链接加分',
        '    DL_BL.store.domains().then(function (domains) {',
        '      try { sendResponse({ domains: domains || [] }); } catch (e) {}',
        "    }).catch(function () { try { sendResponse({ domains: [] }); } catch (e) {} });",
        '    return true;',
        '  }',
        "  if (msg.type === 'sf-dl-bl-list') {",
        '    // 设置页取带元数据的完整列表（便于用户核查与逐条删除）。排序在 store 里做，',
        '    //   避免「同一份数据两处各排一次、哪天排序规则改了只改一处」。',
        '    DL_BL.store.entries().then(function (items) {',
        '      try { sendResponse({ items: items || [] }); } catch (e) {}',
        "    }).catch(function () { try { sendResponse({ items: [] }); } catch (e) {} });",
        '    return true;',
        '  }',
        "  if (msg.type === 'sf-dl-bl-remove') {",
        "    DL_BL.store.remove(String(msg.domain || '').toLowerCase()).then(function () {",
        '      try { sendResponse({ ok: true }); } catch (e) {}',
        "    }).catch(function () { try { sendResponse({ ok: false }); } catch (e) {} });",
        '    return true;',
        '  }',
        "  if (msg.type === 'sf-dl-bl-clear') {",
        '    DL_BL.store.clear().then(function () {',
        '      try { sendResponse({ ok: true }); } catch (e) {}',
        '    }).catch(function () { try { sendResponse({ ok: false }); } catch (e) {} });',
        '    return true;',
        '  }',
    ),
    'C 设置页黑名单消息',
)

# ---------------------------------------------------------------- 收尾自检
for gone in ['let _dlBl = null', 'function _dlLearnCore(', 'SHARED_STORAGE_DOMAINS = [',
             '_dlFetchResolved', 'let _dlLearnRing', '_dlUrlsFromB64(', 'for (const d in _dlBl)',
             'const DL_BL_KEY', 'keys.slice(DL_BL_MAX)']:
    assert gone not in text, '旧实现残留：' + gone
assert 'function _dlBlProtected(host, settings) {' in text, '_dlBlProtected 不应被删'
assert 'DL_BL.store.remove(' in text and 'DL_BL.store.entries(' in text

with io.open(SRC, 'w', encoding='utf-8', newline='') as f:
    f.write(text)

b = text.encode('utf-8')
print('写入完成：CRLF %d / LF-only %d / 行数 %d'
      % (b.count(b'\r\n'), b.count(b'\n') - b.count(b'\r\n'), len(text.split('\r\n'))))
