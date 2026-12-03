# -*- coding: utf-8 -*-
"""5.12 第二步：把 background.js 里剩下 7 组消息分支搬到 src/app/handlers/。

只做「删除旧分支 + 集中注册」，不改任何判定逻辑。
旧实现完整保留在 .bak/20261202_1300_step5_12_handlers/background.js。
"""
import io

P = 'background.js'
s = io.open(P, encoding='utf-8', newline='').read()
assert '\r\n' in s, 'background.js 必须是 CRLF'

before = s.count('\n')


def cut(start_marker, end_marker, repl, why):
    global s
    i0 = s.index(start_marker)
    i1 = s.index(end_marker, i0)
    assert i1 > i0, why
    removed = s[i0:i1].count('\r\n')
    s = s[:i0] + repl + s[i1:]
    print('%-28s 替换 %5d 行' % (why, removed))


# ---------------------------------------------------------------- 1) legacy 大 handler
cut(
    'MSG_ROUTER.register(LEGACY_MSG_TYPES, function (msg, sender, sendResponse) {',
    '// ★★ 2026-10-15 修（赞助者反馈',
    (
        '// ===== 5.12：消息分支已按 handler 分组搬到 src/app/handlers/ =====\r\n'
        '// 九组各自一个文件、彼此零 import，只认编排层注入的端口（端口清单见各组文件头）。\r\n'
        '// 注册全部集中在文件末尾（装配完成之后），原因见那里的注释。\r\n'
        '// 旧实现完整保留在 .bak/20261202_1300_step5_12_handlers/background.js 第 2923-3470 行。\r\n'
        '\r\n'
    ),
    'legacy 大 handler')

# ---------------------------------------------------------------- 2) 两个已无用的 types 常量
cut(
    'const LEGACY_MSG_TYPES = MSG.INBOUND.filter',
    '// ===== 宿主命名空间',
    '\r\n',
    'LEGACY/AUTO_UPDATE 常量')

# ---------------------------------------------------------------- 3) _intelCache
cut(
    '// 情报查询结果内存缓存（按 hostname，10 分钟有效）',
    '// ===== 情报源域（第 5.5 步）=====',
    (
        '// 5.12：情报查询结果的缓存搬到 src/app/intel/result-cache.js\r\n'
        '//   （容器与 TTL 都不再留在本文件；handler 只问「有没有新鲜的」）。\r\n'
        '\r\n'
    ),
    '_intelCache')

# ---------------------------------------------------------------- 4) 末尾注册块
REGISTER = '''// ===== 5.12：消息处理组的装配与注册（九组，各自一个文件、彼此零 import）=====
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

// 「立即更新」→ 一次性 alarm 的映射。alarm 名是编排层的知识：handler 只给名单 id。
function _fireManualAlarm(sourceId) {
  const A = ALARM_NAMES;
  if (sourceId === 'openphish') return ALARM_SCHED.fireOnce(A.opManual, 200);
  if (sourceId === 'phishdestroy') return ALARM_SCHED.fireOnce(A.pdManual, 200);
  if (sourceId === 'hagezi') return ALARM_SCHED.fireOnce(A.hgManual, 200);
  return ALARM_SCHED.fireOnce(A.adlManualPrefix + sourceId, 200);
}

MSG_ROUTER.register(MSG.BY_HANDLER['tabs'], BG.HANDLERS.createTabsHandler({
  openTab: function (opts, cb) {
    PF.tabs.create(opts, function (tab) { cb(tab, PF.runtime.lastError); });
  },
  selfBase: function () { return PF.runtime.getURL(''); },
  rememberReturnTab: sfRememberReturnTab,
  // ⚠️ 5.13 遗留：closeAndReturn 背后仍是本文件里的 sfCloseTabAndReturn（连同 returnTab 表
  //   属于「标签页返回域」）。本轮只搬消息分支，端口用现成函数。
  closeAndReturn: sfCloseTabAndReturn,
  openOptionsSection: function (sec) {
    PF.tabs.create({
      url: PF.runtime.getURL('ui/options.html') + '#sec=' + encodeURIComponent(sec),
      active: true
    });
  },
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
  stripWww: function (host) { return host.replace(WWW_RE, ''); },
  regDomain: function (host) { return _regDomain(host); },
  queryIcp: function (dom) { return queryIcp(dom); },
  queryDomainAge: function (dom) { return queryDomainAge(dom); },
  providers: THREAT_INTEL_PROVIDERS,
  // 这两个函数来自另一个 script（密钥加密），可能整体缺失 —— 旧实现是 typeof 检查，
  //   现在把检查挪到装配处：handler 里只判 null，不再依赖「全局有没有这个函数」。
  looksEncrypted: (typeof sfLooksEncrypted === 'function') ? sfLooksEncrypted : null,
  decryptKey: (typeof sfDecryptKey === 'function') ? sfDecryptKey : null,
  resultCache: _intelResultCache,
  foxApiLookup: function (h) { return foxApiLookup(h); }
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
  resolveAnalysis: resolveAnalysis
}));

MSG_ROUTER.register(MSG.BY_HANDLER['download'], BG.HANDLERS.createDownloadHandler({
  noteGesture: noteUserGesture,
  originOf: _originOfUrl,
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
  cloudSync: function () { return sfAutoCloudSyncOnce(true); },
  normTag: BG.AUTO_VERSION.normTag,
  record: AUTO_CHECK.record
}));

'''.replace('\n', '\r\n')

cut(
    '// 设置页四条消息：开关刚打开（force）',
    '// 5.2：全局唯一的 onMessage 监听器',
    REGISTER,
    '末尾注册块')

io.open(P, 'w', encoding='utf-8', newline='').write(s)
print('\n%d → %d 行' % (before, s.count('\n')))
