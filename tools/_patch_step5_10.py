#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
_patch_step5_10.py —— 5.10：会话状态域 + 域名年龄（RDAP）外移

background.js 只保留：装配 + 同名薄壳（函数名 / 签名不变，调用点与测试零改动）。
旧实现完整保留在 .bak/20261202_0045_step5_10_tabstate_rdap/background.js，
每处替换都在原位注明「旧实现去哪了」。

改动顺序：从文件末尾往前替换，行号不会互相影响。
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, 'background.js')

with io.open(p, encoding='utf-8', newline='') as f:
    src = f.read()

def sub(old, new, expect=1):
    """精确替换（自动把 LF 片段转成 CRLF 以匹配文件行尾）"""
    global src
    o = old.replace('\r\n', '\n').replace('\n', '\r\n')
    n = new.replace('\r\n', '\n').replace('\n', '\r\n')
    cnt = src.count(o)
    assert cnt == expect, '片段出现 %d 次（期望 %d）：\n%s' % (cnt, expect, o[:200])
    src = src.replace(o, n)

# ---------------------------------------------------------------- 1) 域名年龄 RDAP
sub('''const _ageCache = new Map(); // regDomain -> {days:number|null, ts:number}
const _AGE_TTL = 6 * 60 * 60 * 1000; // 6 小时
function _ageCacheGet(domain) {
  const e = _ageCache.get(domain);
  if (e && (Date.now() - e.ts) < _AGE_TTL) return e.days;
  return undefined; // undefined=未缓存；null=已查无数据
}
function _ageCacheSet(domain, days) {
  _ageCache.set(domain, { days: days, ts: Date.now() });
  if (_ageCache.size > 500) { // 防止无界增长
    const first = _ageCache.keys().next().value;
    if (first !== undefined) _ageCache.delete(first);
  }
}
async function queryDomainAge(domain) {
  if (!domain) return null;
  const cached = _ageCacheGet(domain);
  if (cached !== undefined) return cached;
  let days = null;
  try {
    const ctrl = new AbortController();
    // 2026-11-09：6s → 4s。域名年龄只是「加分项」（查不到引擎会优雅跳过），
    //   不值得为它把首屏判定拖到 6s 之外；4s 对 rdap.org 的正常响应仍绰绰有余。
    const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 4000);
    const resp = await fetch('https://rdap.org/domain/' + encodeURIComponent(domain), {
      redirect: 'follow', signal: ctrl.signal, cache: 'no-store'
    });
    clearTimeout(timer);
    if (resp.ok) {
      const j = await resp.json();
      const events = (j && j.events) || [];
      for (const ev of events) {
        if (ev && ev.eventAction === 'registration' && ev.eventDate) {
          const t = new Date(ev.eventDate).getTime();
          if (!isNaN(t)) {
            const ms = Date.now() - t;
            days = ms < 0 ? 0 : Math.floor(ms / 86400000);
            break;
          }
        }
      }
    }
  } catch (e) { /* RDAP 不可用则保持 null，优雅跳过 */ }
  _ageCacheSet(domain, days);
  return days;
}''',
'''// ===== 5.10：域名年龄 —— 装配（解析在 domain，缓存 + 查询在 app）=====
// 旧实现（缓存 / 4s 超时 / 注册事件筛选）完整保留在
// .bak/20261202_0045_step5_10_tabstate_rdap/background.js 第 2137-2189 行。
const _age = BG.RDAP.createDomainAgeQuery({
  cache: BG.RDAP.createAgeCache({ now: function () { return Date.now(); } }),
  // 与 ICP 同理：包一层，测试先跑装配再换 fetch 桩时才生效
  fetch: function (url, opt) { return fetch(url, opt); },
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  createAbort: function () { return new AbortController(); },
  now: function () { return Date.now(); },
  daysFromRdap: BG.RDAP_PURE.daysFromRdap
});
// 薄壳：函数名与签名不变（sf-domain-age 分支按这个名字调用）
function queryDomainAge(domain) { return _age.query(domain); }''')

# ---------------------------------------------------------------- 2) 标签清理里的 dropTab
sub('''    loadState().then(function (state) {
      if (state.dangerTabs[tabId]) { delete state.dangerTabs[tabId]; saveState(state); }
    });''',
'''    loadState().then(function (state) {
      const r = BG.TABSTATE_PURE.dropTab(state, tabId);
      if (r.changed) saveState(r.state);
    });''')

# ---------------------------------------------------------------- 3) SPA 路由换 host
sub('''    loadState().then(function (state) {
      const tab = state.dangerTabs[tabId];
      if (!tab) return;
      const tabHost = String(tab.hostname || '').toLowerCase();
      if (tabHost && host && tabHost !== host) {
        delete state.dangerTabs[tabId];
        saveState(state);
      }
    });''',
'''    loadState().then(function (state) {
      // 5.10：「换 host 就作废判危状态」的判据在 domain/tabstate/mutate.js
      const r = BG.TABSTATE_PURE.dropIfHostChanged(state, { tabId: tabId, host: host });
      if (r.changed) saveState(r.state);
    });''')

# ---------------------------------------------------------------- 4) 整页导航 A(危险)→B
sub('''    loadState().then(function (state) {
      const tab = state.dangerTabs[tabId];
      const prevWasDanger = tab && !tab.released && tab.hostname && tab.hostname === prevHost;
      // A(危险) → B(新域名)：标记 B 为跳转链污染（高风险）
      if (prevWasDanger && host && host !== prevHost) {
        state.dangerTabs[tabId] = { hostname: host, released: false, chained: true };
        saveState(state);
      }
      lastTopUrl[tabId] = url;
    });''',
'''    loadState().then(function (state) {
      // A(危险) → B(新域名)：标记 B 为跳转链污染（判据在 domain/tabstate/mutate.js 的 chainTo）
      const r = BG.TABSTATE_PURE.chainTo(state, { tabId: tabId, host: host, prevHost: prevHost });
      if (r.changed) saveState(r.state);
      lastTopUrl[tabId] = url;
    });''')

# ---------------------------------------------------------------- 5) Safe Browsing 的放行镜像
sub('''          if (hh && releasedHostsCache[hh]) return;''',
'''          if (hh && _tabState.releasedHost(hh)) return;''')

# ---------------------------------------------------------------- 6) 消息分支：危险上报 / 清链 / 放行
sub('''      loadState().then(function (state) {
        const prev = state.dangerTabs[sender.tab.id];
        state.dangerTabs[sender.tab.id] = {
          // ★ 2026-10-15：原来读 msg.data.hostname（恒空）⇒ 危险标签页的域名为空，
          //   会削弱「换落地页不换载荷 CDN」与跳转链污染的域名比对。改从信封取。
          hostname: String(msg.hostname || (msg.data && msg.data.hostname) || '').toLowerCase(),
          released: false,
          chained: !!(prev && prev.chained) // 保留跳转链污染标记
        };
        saveState(state);
      });''',
'''      loadState().then(function (state) {
        // ★ 2026-10-15：原来读 msg.data.hostname（恒空）⇒ 危险标签页的域名为空，
        //   会削弱「换落地页不换载荷 CDN」与跳转链污染的域名比对。改从信封取。
        // 5.10：chained 继承与字段形状在 domain/tabstate/mutate.js 的 setDanger
        const r = BG.TABSTATE_PURE.setDanger(state, {
          tabId: sender.tab.id,
          hostname: String(msg.hostname || (msg.data && msg.data.hostname) || '').toLowerCase()
        });
        saveState(r.state);
      });''')

sub('''      loadState().then(function (state) {
        const t = state.dangerTabs[tabId];
        if (t && t.chained && !t.released) { delete state.dangerTabs[tabId]; saveState(state); }
      });''',
'''      loadState().then(function (state) {
        // 只清「污染且未放行」的记录：真危险判定与放行记录都不动（判据在 domain）
        const r = BG.TABSTATE_PURE.clearChain(state, tabId);
        if (r.changed) saveState(r.state);
      });''')

sub('''    loadState().then(function (state) {
      if (tabId != null && state.dangerTabs[tabId]) state.dangerTabs[tabId].released = true;
      if (host) state.releasedHosts[host] = true;
      saveState(state);
      // 同步内存镜像，使「完全放行」立即对后续下载生效（无需等 storage 回读）
      if (host) releasedHostsCache[host] = true;
      if (tabId != null && state.dangerTabs[tabId]) {
        const hh = (state.dangerTabs[tabId].hostname || '').toLowerCase();
        if (hh) releasedHostsCache[hh] = true;
      }
    });''',
'''    loadState().then(function (state) {
      // 「标签置 released + 站点记进 releasedHosts」是一次状态转移，判据在 domain
      const r = BG.TABSTATE_PURE.release(state, { tabId: tabId, host: host });
      saveState(r.state);
      // 同步内存镜像，使「完全放行」立即对后续下载生效（无需等 storage 回读）。
      // ⚠️ 与旧实现一致：标签的 hostname 只进镜像**不落盘** —— 它在重启后靠
      //   dangerTabs[tabId].released 继续生效，重复落盘会改变重启后的放行范围。
      if (host) _tabState.noteReleased(host);
      if (tabId != null && r.state.dangerTabs[tabId]) {
        const hh = (r.state.dangerTabs[tabId].hostname || '').toLowerCase();
        if (hh) _tabState.noteReleased(hh);
      }
    });''')

# ---------------------------------------------------------------- 7) markTainted / isTainted 薄壳
sub('''function markTainted(item, host, state) {
  const tabId = item.tabId;
  if (tabId == null || tabId < 0) return;
  const h = (host || '').toLowerCase();
  const prev = state.dangerTabs[tabId];
  if (!prev || !prev.released) {
    state.dangerTabs[tabId] = { hostname: h || (prev && prev.hostname) || '', released: false, chained: true };
    saveState(state);
  }
}''',
'''function markTainted(item, host, state) {
  // 5.10：判据（无效 tabId / 已放行不标记 / hostname 回退）在 domain/tabstate/mutate.js
  const r = BG.TABSTATE_PURE.markTainted(state, { tabId: item.tabId, host: host });
  if (r.changed) saveState(r.state);
}''')

sub('''function isTainted(state, tabId) {
  const t = state.dangerTabs && state.dangerTabs[tabId];
  return !!(t && !t.released && t.chained);
}''',
'''function isTainted(state, tabId) { return BG.TABSTATE_PURE.isTainted(state, tabId); }''')

# ---------------------------------------------------------------- 8) sourceHostOf 薄壳
sub('''function sourceHostOf(item, state) {
  const dt = state.dangerTabs || {};
  // 1) 直接由该标签页发起
  if (item.tabId && item.tabId >= 0 && dt[item.tabId] && !dt[item.tabId].released) {
    return { host: dt[item.tabId].hostname, tabIds: [item.tabId] };
  }
  // 2) 由 referrer / initiator 页面发起（网页 JS 触发的下载 item.tabId 常为 -1）
  const src = item.initiator || item.referrer || '';
  let h = '';
  try { h = new URL(src).hostname.toLowerCase(); } catch (e) {}
  if (h) {
    if (state.releasedHosts && state.releasedHosts[h]) return { host: '', tabIds: [] }; // 用户已完全放行
    const tabIds = [];
    for (const id in dt) {
      if (!dt[id].released && dt[id].hostname === h) tabIds.push(Number(id));
    }
    if (tabIds.length) return { host: h, tabIds };
  }
  return { host: '', tabIds: [] };
}''',
'''function sourceHostOf(item, state) {
  // 5.10：三级判定（本标签 / 来源页 / 同域危险标签）在 domain/tabstate/source.js；
  //   URL 解析由编排层注入，领域层不自己碰 new URL。
  return BG.TABSTATE_PURE.sourceHostOf(item, state, URLX.hostOf);
}''')

# ---------------------------------------------------------------- 9) 状态读写 + 放行镜像
sub('''// ===== 会话级状态（service worker 重启不丢）=====
function loadState() {
  return new Promise(function (resolve) {
    try {
      PF.storage.session.get({ dangerTabs: {}, releasedHosts: {} }, function (s) {
        resolve({ dangerTabs: s.dangerTabs || {}, releasedHosts: s.releasedHosts || {} });
      });
    } catch (e) { resolve({ dangerTabs: {}, releasedHosts: {} }); }
  });
}
function saveState(state) {
  try { PF.storage.session.set({ dangerTabs: state.dangerTabs, releasedHosts: state.releasedHosts }); } catch (e) {}
}

// 内存镜像：用户「完全放行」的主机集合（与 storage.session.releasedHosts 同步），
// 供 onCreated 同步判定，避免每次下载都去读 storage。用户在「完全放行」后期望本页
// 下载不被再拦截（含自动学习的下载黑名单），故放行来源页的下载应整体放过。
let releasedHostsCache = {};
function refreshReleasedCache() {
  loadState().then(function (state) { releasedHostsCache = state.releasedHosts || {}; });
}
try { refreshReleasedCache(); } catch (e) {}
// 判断本次下载是否来自「已被用户完全放行」的页面：是则后续不再拦截。
// 优先用下载的 initiator/referrer，回退到本标签最近一次顶级导航（meta refresh 秒跳下载常无 referrer）。
function isSourceReleased(item) {
  const h = downloadSourceHost(item);
  if (h && releasedHostsCache[h]) return true;
  if (item.tabId && item.tabId >= 0) {
    const t = lastTopUrl[item.tabId];
    if (t) { try { const hh = new URL(t).hostname.toLowerCase(); if (releasedHostsCache[hh]) return true; } catch (e) {} }
  }
  return false;
}''',
'''// ===== 5.10：会话级状态（service worker 重启不丢）=====
// 形状 / 判定 / 状态转移在 src/domain/tabstate/，storage.session 读写与「完全放行」
// 的同步内存镜像在 src/app/tabstate/store.js。旧实现完整保留在
// .bak/20261202_0045_step5_10_tabstate_rdap/background.js 第 1728-1760 行。
const _tabState = BG.TABSTATE.createTabStateStore({
  storage: PF.storage.session,
  normalizeState: BG.TABSTATE_PURE.normalizeState
});
// 薄壳：旧函数名全部保留（20 处调用点与测试锚点零改动）
function loadState() { return _tabState.load(); }
function saveState(state) { return _tabState.save(state); }
// 内存镜像：用户「完全放行」的主机集合，供 onCreated 同步判定，避免每次下载都读 storage。
// 旧变量 releasedHostsCache 已由 store 内部持有（写入口只有 noteReleased / refresh）。
function refreshReleasedCache() { return _tabState.refresh(); }
try { refreshReleasedCache(); } catch (e) {}
// 判断本次下载是否来自「已被用户完全放行」的页面：是则后续不再拦截。
// 优先用下载的 initiator/referrer，回退到本标签最近一次顶级导航（meta refresh 秒跳下载常无 referrer）。
function isSourceReleased(item) {
  const h = downloadSourceHost(item);
  if (h && _tabState.releasedHost(h)) return true;
  if (item.tabId && item.tabId >= 0) {
    const t = lastTopUrl[item.tabId];
    if (t) { const hh = URLX.hostOf(t); if (hh && _tabState.releasedHost(hh)) return true; }
  }
  return false;
}''')

with io.open(p, 'w', encoding='utf-8', newline='') as f:
    f.write(src)

print('ok, background.js lines =', src.count('\n') + 1)
