# 薄壳对照表（background.js）

> 由 `node tools/shell-map.js --write` 生成，请勿手改。
> 「薄壳」= 函数体只有一条 `return` 的转发函数。它们存在的理由是测试锚点、
> 延迟求值（TDZ）与调用点可读性；`shell-map` 会拦住「往壳里塞逻辑」与「壳转发壳」。

共 62 个：可退化为别名 38 个，必须保持函数包装 24 个。

| 行 | 壳 | 转发到 | 形态 |
|---|---|---|---|
| 213 | `cloudReady()` | `_cloudReady` | 可别名 |
| 307 | `safeTabMsg(tabId, msg)` | `_dlActions.tabMsg(tabId, msg)` | 必须包装（TDZ） |
| 332 | `_fileOfUrl(u)` | `URLX.fileOfUrl(u)` | 可别名 |
| 336 | `_hasGesture(winMs)` | `_G.hasWeak(winMs)` | 可别名 |
| 337 | `_hasStrongGesture(winMs)` | `_G.hasStrong(winMs)` | 可别名 |
| 338 | `_strongEvidence(item)` | `_G.evidence(item.url)` | 可别名 |
| 496 | `_anyAnalyzingTab()` | `_gate.anyAnalyzingTab()` | 必须包装（TDZ） |
| 503 | `_cancelAndErase(id)` | `_dlActions.cancelAndErase(id)` | 必须包装（TDZ） |
| 536 | `_pauseDownload(id, cb)` | `_dlActions.pause(id, cb)` | 必须包装（TDZ） |
| 539 | `_resumeDownload(id, cb)` | `_dlActions.resume(id, cb)` | 必须包装（TDZ） |
| 541 | `_bumpBlockStatOnce()` | `_dlActions.bumpBlockStatOnce()` | 必须包装（TDZ） |
| 557 | `blockAutoDownload(item, tabId, reason)` | `_dlActions.blockAutoDownload(item, tabId, reason)` | 必须包装（TDZ） |
| 578 | `confirmHighRiskDownload(item, tabId, reason, siteKey)` | `_dlActions.confirmHighRiskDownload(item, tabId, reason, siteKey)` | 必须包装（TDZ） |
| 693 | `_notifyAuthAllow(item, tabId, reason)` | `_dlActions.notifyAuthAllow(item, tabId, reason)` | 必须包装（TDZ） |
| 985 | `foxApiLookup(host)` | `FOX_API.lookup(host)` | 可别名 |
| 1093 | `maybeUpdatePartnerOfficial(force)` | `partnerOfficialTick(force)` | 可别名 |
| 1145 | `loadOpenPhishDomains()` | `INTEL.get('openphish').load()` | 可别名 |
| 1146 | `loadPhishDestroyDomains()` | `INTEL.get('phishdestroy').load()` | 可别名 |
| 1147 | `loadHaGeZiFilter(force)` | `INTEL.get('hagezi').load(force)` | 可别名 |
| 1149 | `maybeUpdateOpenPhish(force)` | `INTEL.get('openphish').update(force)` | 可别名 |
| 1150 | `maybeUpdatePhishDestroy(force)` | `INTEL.get('phishdestroy').update(force)` | 可别名 |
| 1151 | `maybeUpdateHaGeZi(force)` | `INTEL.get('hagezi').update(force)` | 可别名 |
| 1153 | `openPhishHit(host)` | `INTEL.get('openphish').hit(host)` | 可别名 |
| 1154 | `phishDestroyHit(host)` | `INTEL.get('phishdestroy').hit(host)` | 可别名 |
| 1155 | `haGeZiHit(host)` | `INTEL.get('hagezi').hit(host)` | 可别名 |
| 1245 | `loadState()` | `_tabState.load()` | 必须包装（TDZ） |
| 1246 | `saveState(state)` | `_tabState.save(state)` | 必须包装（TDZ） |
| 1249 | `refreshReleasedCache()` | `_tabState.refresh()` | 必须包装（TDZ） |
| 1283 | `getSettings()` | `_settings.get()` | 必须包装（TDZ） |
| 1381 | `parseHost(url)` | `BG.NET_PURE.hostOf(url)` | 可别名 |
| 1404 | `_regDomain(host)` | `BG.NET_PURE.registrableDomain(host)` | 可别名 |
| 1528 | `_riskyFileExt(name)` | `/\.(exe|msi|zip|rar|7z|dmg|pkg|apk|scr|bat|cmd|ps1|vbs|iso|img)$/i.test(String(name || '').trim())` | 可别名 |
| 1594 | `isMaliciousDanger(danger)` | `danger === 'content' || danger === 'url' || danger === 'host'` | 可别名 |
| 1620 | `isTainted(state, tabId)` | `BG.TABSTATE_PURE.isTainted(state, tabId)` | 可别名 |
| 1717 | `queryDomainAge(domain)` | `_age.queryDetailed(domain)` | 必须包装（TDZ） |
| 1740 | `_dlRegDomain(h)` | `BG.NET_PURE.registrableDomain(h)` | 可别名 |
| 1742 | `_isSharedStorageHost(host)` | `_dlBlPure.isSharedStorageHost(host)` | 可别名 |
| 1743 | `_dlKeyFor(host)` | `_dlBlPure.keyFor(host, _dlRegDomain)` | 可别名 |
| 1832 | `_dlBlLoad()` | `DL_BL.store.load()` | 可别名 |
| 1834 | `_dlBlPrune()` | `DL_BL.store.prune()` | 可别名 |
| 1835 | `_dlLearnLog(kind, url, host, note)` | `DL_BL.learnLog(kind, url, host, note)` | 可别名 |
| 1854 | `_dlLearn(url, meta)` | `DL_BL.learn(url, meta)` | 可别名 |
| 1855 | `dlBlacklistAdd(host, meta)` | `DL_BL.add(host, meta)` | 可别名 |
| 1857 | `dlBlacklistHas(host)` | `DL_BL.store.has(host, _dlKeyFor, _dlRegDomain); } */` | 可别名 |
| 1869 | `dlBlacklistDomains()` | `DL_BL.store.domains()` | 可别名 |
| 1870 | `learnPayloadHosts(msg)` | `DL_BL.learnPayloadHosts(msg)` | 可别名 |
| 1877 | `_dlRedirectLearnCandidate(d)` | `_dlBlPure.redirectLearnCandidate(d, _dlRegDomain)` | 可别名 |
| 1962 | `queryIcp(domain)` | `_icp.query(domain)` | 必须包装（TDZ） |
| 2177 | `updateStats(data, hostnameFromMsg, sender)` | `_stats.record(data, hostnameFromMsg, sender)` | 必须包装（TDZ） |
| 2186 | `_analyzingTabBySource(item)` | `_gate.analyzingTabBySource(item)` | 必须包装（TDZ） |
| 2187 | `holdDownload(tabId, item)` | `_gate.hold(tabId, item)` | 必须包装（TDZ） |
| 2188 | `flushHeld(tabId)` | `_gate.flush(tabId)` | 必须包装（TDZ） |
| 2189 | `dropHeld(tabId, reason)` | `_gate.drop(tabId, reason)` | 必须包装（TDZ） |
| 2190 | `keepHeldPaused(tabId)` | `_gate.keepPaused(tabId)` | 必须包装（TDZ） |
| 2191 | `resolveAnalysis(tabId, level)` | `_gate.resolve(tabId, level)` | 必须包装（TDZ） |
| 2192 | `armAnalysis(tabId)` | `_gate.arm(tabId)` | 必须包装（TDZ） |
| 2401 | `cancelDownload(id, host, tabIds, url, filename, extBlock)` | `_dlActions.cancelDownload(id, host, tabIds, url, filename, extBlock)` | 必须包装（TDZ） |
| 2483 | `sfUpdateBadgeApply(latest, local)` | `AUTO_BADGE.apply(latest, local)` | 可别名 |
| 2484 | `sfUpdateBadgeRestore()` | `AUTO_BADGE.restore()` | 可别名 |
| 2497 | `sfUpdateNotify(latest, local)` | `AUTO_NOTIFY.fire(latest, local)` | 可别名 |
| 2498 | `sfUpdateNotifyOpen(nid)` | `AUTO_NOTIFY.open(nid)` | 可别名 |
| 2636 | `sfAutoMarkRun(key)` | `AUTO_FLAGS.markRun(key)` | 可别名 |

## 判据

* **可别名** —— 被转发对象在壳之前就已装配（`const _A = ...` / 导入的命名空间）。
* **必须包装** —— `_dlActions` / `_gate` / `_settings` 等在文件后半段装配；
  `const x = _dlActions.y` 会在模块顶层立即求值并撞 TDZ，只能留函数体（调用时才求值）。
* 函数体只允许一条 `return`；出现 `if` / `const` / 赋值即视为「壳长出了逻辑」，本工具会失败。
