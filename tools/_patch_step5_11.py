#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
_patch_step5_11.py —— 5.11：设置读写外移

background.js 只保留：装配 + 同名薄壳（getSettings / DEFAULTS）+ onChanged 里的跨域联动。
旧实现完整保留在 .bak/20261202_0105_step5_11_settings/background.js。

顺序：从后往前改（先改行号大的），避免行号漂移。
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, 'background.js')

with io.open(p, encoding='utf-8', newline='') as f:
    src = f.read()


def sub(old, new, expect=1):
    global src
    o = old.replace('\r\n', '\n').replace('\n', '\r\n')
    n = new.replace('\r\n', '\n').replace('\n', '\r\n')
    cnt = src.count(o)
    assert cnt == expect, '片段出现 %d 次（期望 %d）：\n%s' % (cnt, expect, o[:180])
    src = src.replace(o, n)


# ------------------------------------------------------------------ 1) 安装时补默认值
sub('''PF.runtime.onInstalled.addListener(function (details) {  PF.storage.sync.get(DEFAULTS, function (s) {
    PF.storage.sync.set(Object.assign({}, DEFAULTS, s || {}));
  });
  _stats.ensure();   // 5.9：统计默认值只在 src/app/stats/store.js 出现一次''',
'''PF.runtime.onInstalled.addListener(function (details) {
  // 5.11：默认值只在 src/data/settings-defaults.js 出现一次；「缺省键补进去、已有值不动」在 store
  _settings.ensureDefaults();
  _stats.ensure();   // 5.9：统计默认值只在 src/app/stats/store.js 出现一次''')

# ------------------------------------------------------------------ 2) 四处手动丢缓存
for label in ['op', 'pd', 'hg']:
    pass
src = src.replace('''    _settingsCache = null;
    ALARM_SCHED.fireOnce(ALARM_NAMES.opManual, 200);''',
'''    _settings.invalidate();
    ALARM_SCHED.fireOnce(ALARM_NAMES.opManual, 200);''')
src = src.replace('''    _settingsCache = null;
    ALARM_SCHED.fireOnce(ALARM_NAMES.pdManual, 200);''',
'''    _settings.invalidate();
    ALARM_SCHED.fireOnce(ALARM_NAMES.pdManual, 200);''')
src = src.replace('''    _settingsCache = null;
    ALARM_SCHED.fireOnce(ALARM_NAMES.hgManual, 200);''',
'''    _settings.invalidate();
    ALARM_SCHED.fireOnce(ALARM_NAMES.hgManual, 200);''')
src = src.replace('''    _settingsCache = null;
    ALARM_SCHED.fireOnce(ALARM_NAMES.adlManualPrefix + id, 200);''',
'''    _settings.invalidate();
    ALARM_SCHED.fireOnce(ALARM_NAMES.adlManualPrefix + id, 200);''')

# ------------------------------------------------------------------ 3) 两处同步读缓存
sub('''      try { return !(_settingsCache && _settingsCache.resolverFollow === false); } catch (e) { return true; }''',
'''      // 5.11：同步读缓存（可能为 null = 还没读过），语义与旧的 _settingsCache 判断一致
      try { const c = _settings.peek(); return !(c && c.resolverFollow === false); } catch (e) { return true; }''')

sub('''    if (_settingsCache && _settingsCache.resolverFollow === false) return { ok: false, reason: 'disabled' };''',
'''    const _sc = _settings.peek();
    if (_sc && _sc.resolverFollow === false) return { ok: false, reason: 'disabled' };''')

# ------------------------------------------------------------------ 4) getSettings + onChanged
sub('''// 内存缓存：下载拦截等高频路径每次都读 storage.sync，service worker 冷启动后首次读即缓存，
// 之后同步返回；监听 storage.onChanged 在设置变更时失效，确保 options 页改动即时生效。
let _settingsCache = null;
function getSettings() {
  if (_settingsCache) return Promise.resolve(_settingsCache);
  return new Promise(function (resolve) {
    PF.storage.sync.get(DEFAULTS, function (s) {
      // ★ 只填充局部 merged，等名单合并完成后再一次性写入 _settingsCache；
      //   原实现先赋 _settingsCache 再异步覆盖，中间这段时间别的调用会拿到「没有自定义名单」的设置。
      var merged = Object.assign({}, DEFAULTS, s || {});
      // ★ 2026-11-12：自定义名单以 storage.local 为准（sync 单键 8KB ≈ 550 条，超出后 set 静默失败）。
      //   SFListStore 在 local 缺失时会先把 sync 里的旧名单迁移过来，老用户无需操作。
      var finish = function () { _settingsCache = merged; resolve(merged); };
      try {
        if (typeof SFListStore !== 'undefined' && SFListStore.read) {
          SFListStore.read(function (lists) {
            Object.keys(lists || {}).forEach(function (k) { merged[k] = lists[k]; });
            finish();
          });
          return;
        }
      } catch (e) {}
      finish();
    });
  });
}
if (PF.storage && PF.storage.onChanged) {
  PF.storage.onChanged.addListener(function (changes, area) {
    if (area === 'sync' && _settingsCache) _settingsCache = null; // 任意 sync 设置变更 → 下次 getSettings 重新拉取
    // ★ 2026-11-12：自定义名单已挪到 storage.local（见 rules/liststore.js），
    //   设置页保存名单只会触发 local 变更；这里必须一并失效，否则后台仍用旧名单判定下载。
    //   只认这两个键：云端名单 / 统计也写在 local，若不加判断会每次同步都丢掉设置缓存。
    //   2026-11-23：新增 exceptionDomains（例外名单）同样要失效。
    if (area === 'local' && _settingsCache && changes && (changes.allowlist || changes.customBadDomains || changes.exceptionDomains)) _settingsCache = null;
    // 社区名单总开关被关掉 → 立即释放常驻内存（OpenPhish/PhishDestroy 的 Set 与 HaGeZi 位图）
    if (area === 'sync' && changes.communityLists) {
      const cl = changes.communityLists.newValue || {};
      if (!cl.enabled) releaseCommunityLists();
    }
    // session 里的 releasedHosts 被外部改写（如设置页清空放行记录）→ 同步内存镜像
    if (area === 'session' && changes.releasedHosts) refreshReleasedCache();
  });
}''',
'''// ===== 5.11：设置读写 —— 装配 =====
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

if (PF.storage && PF.storage.onChanged) {
  PF.storage.onChanged.addListener(function (changes, area) {
    // 「要不要丢缓存」的判据在 src/domain/settings/invalidate.js：
    //   sync 任意键 / local 的三份自定义名单。云端名单镜像、统计、学习日志都在 local，
    //   若判据放宽，每写一次统计就会重读一遍 sync 设置。
    if (BG.SETTINGS_PURE.shouldInvalidate(area, changes)) _settings.invalidate();
    // 社区名单总开关被关掉 → 立即释放常驻内存（OpenPhish/PhishDestroy 的 Set 与 HaGeZi 位图）。
    // 这是**跨域联动**（设置域 → 情报域），留在编排层。
    if (area === 'sync' && changes.communityLists) {
      const cl = changes.communityLists.newValue || {};
      if (!cl.enabled) releaseCommunityLists();
    }
    // session 里的 releasedHosts 被外部改写（如设置页清空放行记录）→ 同步内存镜像。
    // 同上，是「设置页 → 会话状态域」的联动，留在编排层。
    if (area === 'session' && changes.releasedHosts) refreshReleasedCache();
  });
}''')

# ------------------------------------------------------------------ 5) DEFAULTS 定义搬走
lines = src.split('\r\n')
i0 = next(i for i, l in enumerate(lines) if l.startswith('const DEFAULTS = {'))
i1 = next(i for i in range(i0, len(lines)) if lines[i] == '};')
print('DEFAULTS 区块：第 %d-%d 行' % (i0 + 1, i1 + 1))
lines[i0:i1 + 1] = [
    '// 5.11：默认值数据搬到 src/data/settings-defaults.js（纯字面量，允许中文注释）。',
    '// 本文件仍用这个名字：装配时作为 defaults 注入 store，onInstalled 由 ensureDefaults 补齐。',
    'const DEFAULTS = BG.SETTINGS_PURE.DEFAULTS;'
]
src = '\r\n'.join(lines)

with io.open(p, 'w', encoding='utf-8', newline='') as f:
    f.write(src)

print('ok, background.js lines =', src.count('\n') + 1)
