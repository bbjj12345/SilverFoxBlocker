# -*- coding: utf-8 -*-
"""
5.5 情报源域外移接线补丁（可重复执行：每次从改前备份恢复再打）

把 background.js 里约 950 行的情报源实现（OpenPhish / PhishDestroy / HaGeZi / AdBlock）
替换为「端口装配 + 登记 + 兼容壳」，并改掉四处直接摸内部状态的调用点（三个 -check 分支 +
一份名单的 -check 分支里的 metaKey 读取）。
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TARGET = os.path.join(ROOT, 'background.js')
BAK = os.path.join(ROOT, '.bak', '20261201_2330_step5_5_intel', 'background.js')

text = io.open(BAK, 'rb').read().decode('utf-8')
assert '\r\n' in text


def sub(old, new, count=1, label=''):
    global text
    n = text.count(old)
    assert n == count, '替换点[%s] 期望 %d 次，实际 %d 次\n---\n%s\n---' % (label or old[:60], count, n, old[:400])
    text = text.replace(old, new)


def J(*lines):
    return '\r\n'.join(lines) + '\r\n'


# ---------------------------------------------------------------- P1 整段替换
START_TAG = '// ===== OpenPhish 本地钓鱼黑名单（免费 feed.txt，无需 API Key）====='
END_TAG = '// ===== 会话级状态（service worker 重启不丢）====='
i = text.index(START_TAG)
j = text.index(END_TAG, i)
assert 0 < i < j

NEW_REGION = J(
    '// ===== 情报源域（第 5.5 步）=====',
    '// 四个本地名单（OpenPhish / PhishDestroy / HaGeZi / AdBlock×2）的实现已下沉',
    '// src/app/intel/sources/*，彼此零 import；本区块只做端口装配 + 登记 + 兼容壳。',
    '// 抓取、解析、落盘、并发锁、命中判定全在各自源里 —— 改一个源不用动这里，',
    '// 也不会影响另一个源（C-0：删掉任一源，其余源与登记表一行不改）。',
    '',
    '// 统一的安全广播：chrome.runtime.sendMessage 在没有接收方（设置页已关闭）时会返回一个',
    '// **被拒绝的 Promise**（"Could not establish connection. Receiving end does not exist."）。',
    '// 原来的 try/catch 抓不到 Promise 拒绝，于是后台控制台不断出现 Uncaught (in promise)。',
    '// 这里改用回调式调用并读取 lastError：既不会产生未处理的拒绝，也不会打印告警。',
    'function sfBroadcast(msg) {',
    '  try {',
    '    PF.runtime.sendMessage(msg, function () { void PF.runtime.lastError; });',
    '  } catch (_) {}',
    '}',
    '',
    '// 布隆位图的 IndexedDB（HaGeZi / AdBlock）：宿主 API 收口在 src/platform/idb.js',
    "const INTEL_IDB = BG.createIdbStore({ dbName: 'sfLocalLists', storeName: 'lists' });",
    '',
    'const INTEL_ENV = {',
    '  storage: PF.storage,',
    '  idb: INTEL_IDB,',
    '  fetch: function (url, opt) { return fetch(url, opt); },',
    '  AbortController: (typeof AbortController !== \'undefined\') ? AbortController : null,',
    '  setTimeout: setTimeout, clearTimeout: clearTimeout,',
    '  TextDecoder: (typeof TextDecoder !== \'undefined\') ? TextDecoder : null,',
    '  now: function () { return Date.now(); },',
    '  getSettings: getSettings,',
    '  broadcast: sfBroadcast,',
    '  t: function (zh, en) { return sfErrText(zh, en); }',
    '};',
    '',
    'const INTEL = BG.INTEL.createIntelRegistry([',
    '  BG.INTEL.createOpenPhish(INTEL_ENV),',
    '  BG.INTEL.createPhishDestroy(INTEL_ENV),',
    '  BG.INTEL.createHaGeZi(INTEL_ENV),',
    '  BG.INTEL.createAdBlockList(INTEL_ENV, BG.INTEL.ADBLOCK_LISTS.badware),',
    '  BG.INTEL.createAdBlockList(INTEL_ENV, BG.INTEL.ADBLOCK_LISTS.dsam)',
    ']);',
    '',
    '// —— 兼容壳：文件其余部分（设置监听、消息分支、每日闹钟）仍按老名字调用 ——',
    '//   每个壳只有一行转发，没有任何逻辑；真正的规则都在各自的源里。',
    'function loadOpenPhishDomains() { return INTEL.get(\'openphish\').load(); }',
    'function loadPhishDestroyDomains() { return INTEL.get(\'phishdestroy\').load(); }',
    'function loadHaGeZiFilter(force) { return INTEL.get(\'hagezi\').load(force); }',
    'function loadAdl(id, force) { const s = INTEL.get(id); return s ? s.load(force) : Promise.resolve(false); }',
    'function maybeUpdateOpenPhish(force) { return INTEL.get(\'openphish\').update(force); }',
    'function maybeUpdatePhishDestroy(force) { return INTEL.get(\'phishdestroy\').update(force); }',
    'function maybeUpdateHaGeZi(force) { return INTEL.get(\'hagezi\').update(force); }',
    'function maybeUpdateAdl(id, force) { const s = INTEL.get(id); return s ? s.update(force) : Promise.resolve({ ok: false, skipped: true }); }',
    'function openPhishHit(host) { return INTEL.get(\'openphish\').hit(host); }',
    'function phishDestroyHit(host) { return INTEL.get(\'phishdestroy\').hit(host); }',
    'function haGeZiHit(host) { return INTEL.get(\'hagezi\').hit(host); }',
    'function adlHit(id, host) { const s = INTEL.get(id); return s ? s.hit(host) : false; }',
    '',
    '// 社区维护的本地黑名单总开关（默认关）：关闭时四个名单不加载、不更新、不比对。',
    'async function communityListsOn() {',
    '  try {',
    '    const s = await getSettings();',
    '    return !!(s && s.communityLists && s.communityLists.enabled);',
    '  } catch (e) { return false; }',
    '}',
    '// 关闭总开关时立刻释放常驻内存（HaGeZi 位图约 5MB），不必等 SW 被回收。',
    '// 每个源自己知道要释放什么 —— 这里不再需要认识四份内存缓存。',
    'function releaseCommunityLists() {',
    '  INTEL.releaseAll();',
    '}',
    '',
    '// —— 闹钟：处理器只负责「读设置 → 命中就更新 → 回推结果」，规则在源的 update 里 ——',
    'async function intelTick(id, force) {',
    '  const s = INTEL.get(id);',
    '  if (!s) return;',
    '  try { s.notify(await s.update(force)); }',
    '  catch (e) { s.notify({ ok: false, error: String((e && e.message) || e) }); }',
    '}',
    'async function intelDailyTick(id, enabledOf) {',
    '  const s = INTEL.get(id);',
    '  if (!s) return;',
    '  try {',
    '    const st = await getSettings();',
    '    if (!enabledOf(st)) return;      // 未启用则不抓取（原实现此处也不发广播）',
    '    s.notify(await s.update(false));',
    '  } catch (e) {',
    '    s.notify({ ok: false, error: String((e && e.message) || e) });',
    '  }',
    '}',
    '',
    'ALARM_SCHED.ensurePeriodic(ALARM_NAMES.opDaily, 1440);',
    'ALARM_SCHED.ensurePeriodic(ALARM_NAMES.pdDaily, 1440);',
    'ALARM_SCHED.ensurePeriodic(ALARM_NAMES.hgDaily, 1440);',
    'ALARM_SCHED.ensurePeriodic(ALARM_NAMES.adlDaily, 1440);',
    'try {',
    '  ALARM_REG.define(ALARM_NAMES.opDaily, function () {',
    '    return intelDailyTick(\'openphish\', function (s) { return !!(s && s.openphish && s.openphish.enabled); });',
    '  });',
    '  ALARM_REG.define(ALARM_NAMES.opManual, function () { return intelTick(\'openphish\', true); });',
    '  ALARM_REG.define(ALARM_NAMES.pdDaily, function () {',
    '    return intelDailyTick(\'phishdestroy\', function (s) { return !!(s && s.phishdestroy && s.phishdestroy.enabled); });',
    '  });',
    '  ALARM_REG.define(ALARM_NAMES.pdManual, function () { return intelTick(\'phishdestroy\', true); });',
    '  ALARM_REG.define(ALARM_NAMES.hgDaily, function () {',
    '    return intelDailyTick(\'hagezi\', function (s) { return !!(s && s.hagezi && s.hagezi.enabled); });',
    '  });',
    '  ALARM_REG.define(ALARM_NAMES.hgManual, function () { return intelTick(\'hagezi\', true); });',
    '  // 一个每日 alarm 覆盖两份 AdBlock 名单（各自内部还有 24h 判断，不会重复抓）',
    '  ALARM_REG.define(ALARM_NAMES.adlDaily, async function () {',
    '    for (const id of INTEL.group(\'adblock\')) {',
    '      try {',
    '        const s = await getSettings();',
    '        if (!(s && s.communityLists && s.communityLists.enabled)) return;',
    '        if (!(s[id] && s[id].enabled)) continue;',
    '        await intelTick(id, false);',
    '      } catch (e) {}',
    '    }',
    '  });',
    '  ALARM_REG.definePrefix(ALARM_NAMES.adlManualPrefix, function (alarm) {',
    '    const id = String(alarm.name || \'\').slice(ALARM_NAMES.adlManualPrefix.length);',
    '    // 未知名单 id：旧实现会回一条 skipped（设置页据此结束「更新中」），保持一致',
    "    if (!INTEL.has(id)) { sfBroadcast({ type: 'sf-adlist-updated', id: id, result: { ok: false, skipped: true } }); return; }",
    '    return intelTick(id, true);',
    '  });',
    '} catch (e) {}',
    '',
    ''
)
text = text[:i] + NEW_REGION + text[j:]

# ---------------------------------------------------------------- P2 三个 check 分支
sub(J(
    '        if (!_opDomains) await loadOpenPhishDomains();',
    "        const host = (msg.hostname || '').toLowerCase();",
    '        const listed = openPhishHit(host);',
    '        // meta 已常驻内存，不再每次导航都读一次 storage.local（原实现多花 1~2ms 且推迟横幅）',
    '        if (!_opMeta) { try { _opMeta = await new Promise((res) => PF.storage.local.get({ [SF_OP_META_KEY]: { updated: 0 } }, (o) => res(o[SF_OP_META_KEY] || { updated: 0 }))); } catch (e) {} }',
    '        try { sendResponse({ listed: listed, count: (_opDomains ? _opDomains.size : 0), updated: ((_opMeta && _opMeta.updated) || 0) }); } catch (e) {}',
), J(
    '        // 5.5：改走源的契约（load / hit / stat），不再直接摸 _opDomains / _opMeta',
    "        const src = INTEL.get('openphish');",
    '        await src.load();',
    "        const host = (msg.hostname || '').toLowerCase();",
    '        const listed = src.hit(host);',
    '        const st = await src.stat();',
    '        try { sendResponse({ listed: listed, count: st.count, updated: st.updated }); } catch (e) {}',
), label='openphish check')

sub(J(
    '        if (!_pdDomains) await loadPhishDestroyDomains();',
    "        const host = (msg.hostname || '').toLowerCase();",
    '        const listed = phishDestroyHit(host);',
    '        if (!_pdMeta) { try { _pdMeta = await new Promise((res) => PF.storage.local.get({ [PD_META_KEY]: { updated: 0 } }, (o) => res(o[PD_META_KEY] || { updated: 0 }))); } catch (e) {} }',
    '        try { sendResponse({ listed: listed, count: (_pdDomains ? _pdDomains.size : 0), updated: ((_pdMeta && _pdMeta.updated) || 0) }); } catch (e) {}',
), J(
    "        const src = INTEL.get('phishdestroy');",
    '        await src.load();',
    "        const host = (msg.hostname || '').toLowerCase();",
    '        const listed = src.hit(host);',
    '        const st = await src.stat();',
    '        try { sendResponse({ listed: listed, count: st.count, updated: st.updated }); } catch (e) {}',
), label='phishdestroy check')

sub(J(
    '        if (!_hgBits) await loadHaGeZiFilter();',
    "        const host = (msg.hostname || '').toLowerCase();",
    '        const listed = haGeZiHit(host);',
    '        if (!_hgMeta) {',
    '          try { _hgMeta = await new Promise((res) => PF.storage.local.get({ [HG_META_KEY]: { updated: 0 } }, (o) => res(o[HG_META_KEY] || { updated: 0 }))); } catch (e) {}',
    '        }',
    '        try { sendResponse({ listed: listed, count: _hgCount, updated: ((_hgMeta && _hgMeta.updated) || 0) }); } catch (e) {}',
), J(
    "        const src = INTEL.get('hagezi');",
    '        await src.load();',
    "        const host = (msg.hostname || '').toLowerCase();",
    '        const listed = src.hit(host);',
    '        const st = await src.stat();',
    '        try { sendResponse({ listed: listed, count: st.count, updated: st.updated }); } catch (e) {}',
), label='hagezi check')

# ---------------------------------------------------------------- P3 AdBlock check
sub(J(
    "        if (!ADL_LISTS[id] || !(await communityListsOn())) {",
    '          try { sendResponse({ listed: false, count: 0, updated: 0, disabled: true }); } catch (_) {}',
    '          return;',
    '        }',
    '        const st = _adl[id];',
    '        if (!st.bits) await loadAdl(id);',
    '        if (!st.meta) {',
    '          try {',
    '            st.meta = await new Promise((res) => PF.storage.local.get({ [ADL_LISTS[id].metaKey]: { updated: 0 } }, (o) => res(o[ADL_LISTS[id].metaKey] || { updated: 0 })));',
    '          } catch (e) {}',
    '        }',
    "        const listed = adlHit(id, (msg.hostname || '').toLowerCase());",
    '        try { sendResponse({ listed: listed, count: st.count, updated: ((st.meta && st.meta.updated) || 0) }); } catch (e) {}',
), J(
    "        const src = INTEL.get(id);",
    "        if (!src || src.kind !== 'adblock' || !(await communityListsOn())) {",
    '          try { sendResponse({ listed: false, count: 0, updated: 0, disabled: true }); } catch (_) {}',
    '          return;',
    '        }',
    '        await src.load();',
    "        const listed = src.hit((msg.hostname || '').toLowerCase());",
    '        const st = await src.stat();',
    '        try { sendResponse({ listed: listed, count: st.count, updated: st.updated }); } catch (e) {}',
), label='adblock check')

# ---------------------------------------------------------------- P4 sf-adlist-update 的名单存在性判断
sub(J(
    "    if (!ADL_LISTS[id]) { try { sendResponse({ started: false, error: '未知名单' }); } catch (e) {}",
), J(
    '    const adlSrc = INTEL.get(id);',
    "    if (!adlSrc || adlSrc.kind !== 'adblock') { try { sendResponse({ started: false, error: '未知名单' }); } catch (e) {}",
), label='adlist-update 存在性')

# ---------------------------------------------------------------- 自检
bad = []
for name in ('_opDomains', '_opMeta', '_pdDomains', '_pdMeta', '_hgBits', '_hgMeta', '_hgCount',
             '_hgUpdating', '_hgLoadTried', '_adl', 'ADL_LISTS', 'hgIdbGet', 'hgIdbPut',
             'extractOpenPhishDomains', 'domainListHit', 'sfResIsManual', 'readBodyWithProgress'):
    c = text.count(name)
    # 允许出现在注释里；这里按「非注释行」粗略检查
    hits = [ln for ln in text.split('\r\n') if name in ln and not ln.strip().startswith('//')]
    if hits:
        bad.append('%s 仍出现在 %d 行（非注释）: %s' % (name, len(hits), hits[0].strip()[:80]))
if bad:
    raise SystemExit('自检失败：\n  - ' + '\n  - '.join(bad))

if 'INTEL.get(' not in text:
    raise SystemExit('自检失败：INTEL 未接线')

open(TARGET, 'wb').write(text.encode('utf-8'))
print('已写入 background.js：%d 行' % len(text.split('\r\n')))
