# 薄壳对照表（background.js）

> 由 `node tools/shell-map.js --write` 生成，请勿手改。
> 「薄壳」= 函数体只有一条 `return` 的转发函数。它们存在的理由是测试锚点、
> 延迟求值（TDZ）与调用点可读性；`shell-map` 会拦住「往壳里塞逻辑」与「壳转发壳」。

共 61 个：可退化为别名 37 个，必须保持函数包装 24 个。

| 行 | 壳 | 转发到 | 形态 |
|---|---|---|---|
| 187 | `cloudReady()` | `_cloudReady` | 可别名 |
| 272 | `safeTabMsg(tabId, msg)` | `_dlActions.tabMsg(tabId, msg)` | 必须包装（TDZ） |
| 297 | `_fileOfUrl(u)` | `URLX.fileOfUrl(u)` | 可别名 |
| 301 | `_hasGesture(winMs)` | `_G.hasWeak(winMs)` | 可别名 |
| 302 | `_hasStrongGesture(winMs)` | `_G.hasStrong(winMs)` | 可别名 |
| 303 | `_strongEvidence(item)` | `_G.evidence(item.url)` | 可别名 |
| 461 | `_anyAnalyzingTab()` | `_gate.anyAnalyzingTab()` | 必须包装（TDZ） |
| 468 | `_cancelAndErase(id)` | `_dlActions.cancelAndErase(id)` | 必须包装（TDZ） |
| 501 | `_pauseDownload(id, cb)` | `_dlActions.pause(id, cb)` | 必须包装（TDZ） |
| 504 | `_resumeDownload(id, cb)` | `_dlActions.resume(id, cb)` | 必须包装（TDZ） |
| 506 | `_bumpBlockStatOnce()` | `_dlActions.bumpBlockStatOnce()` | 必须包装（TDZ） |
| 522 | `blockAutoDownload(item, tabId, reason)` | `_dlActions.blockAutoDownload(item, tabId, reason)` | 必须包装（TDZ） |
| 531 | `confirmHighRiskDownload(item, tabId, reason, siteKey)` | `_dlActions.confirmHighRiskDownload(item, tabId, reason, siteKey)` | 必须包装（TDZ） |
| 608 | `_notifyAuthAllow(item, tabId, reason)` | `_dlActions.notifyAuthAllow(item, tabId, reason)` | 必须包装（TDZ） |
| 848 | `foxApiLookup(host)` | `FOX_API.lookup(host)` | 可别名 |
| 900 | `loadOpenPhishDomains()` | `INTEL.get('openphish').load()` | 可别名 |
| 901 | `loadPhishDestroyDomains()` | `INTEL.get('phishdestroy').load()` | 可别名 |
| 902 | `loadHaGeZiFilter(force)` | `INTEL.get('hagezi').load(force)` | 可别名 |
| 904 | `maybeUpdateOpenPhish(force)` | `INTEL.get('openphish').update(force)` | 可别名 |
| 905 | `maybeUpdatePhishDestroy(force)` | `INTEL.get('phishdestroy').update(force)` | 可别名 |
| 906 | `maybeUpdateHaGeZi(force)` | `INTEL.get('hagezi').update(force)` | 可别名 |
| 908 | `openPhishHit(host)` | `INTEL.get('openphish').hit(host)` | 可别名 |
| 909 | `phishDestroyHit(host)` | `INTEL.get('phishdestroy').hit(host)` | 可别名 |
| 910 | `haGeZiHit(host)` | `INTEL.get('hagezi').hit(host)` | 可别名 |
| 994 | `loadState()` | `_tabState.load()` | 必须包装（TDZ） |
| 995 | `saveState(state)` | `_tabState.save(state)` | 必须包装（TDZ） |
| 998 | `refreshReleasedCache()` | `_tabState.refresh()` | 必须包装（TDZ） |
| 1032 | `getSettings()` | `_settings.get()` | 必须包装（TDZ） |
| 1055 | `parseHost(url)` | `BG.NET_PURE.hostOf(url)` | 可别名 |
| 1078 | `_regDomain(host)` | `BG.NET_PURE.registrableDomain(host)` | 可别名 |
| 1202 | `_riskyFileExt(name)` | `/\.(exe|msi|zip|rar|7z|dmg|pkg|apk|scr|bat|cmd|ps1|vbs|iso|img)$/i.test(String(name || '').trim())` | 可别名 |
| 1268 | `isMaliciousDanger(danger)` | `danger === 'content' || danger === 'url' || danger === 'host'` | 可别名 |
| 1294 | `isTainted(state, tabId)` | `BG.TABSTATE_PURE.isTainted(state, tabId)` | 可别名 |
| 1387 | `queryDomainAge(domain)` | `_age.query(domain)` | 必须包装（TDZ） |
| 1410 | `_dlRegDomain(h)` | `BG.NET_PURE.registrableDomain(h)` | 可别名 |
| 1412 | `_isSharedStorageHost(host)` | `_dlBlPure.isSharedStorageHost(host)` | 可别名 |
| 1413 | `_dlKeyFor(host)` | `_dlBlPure.keyFor(host, _dlRegDomain)` | 可别名 |
| 1484 | `_dlBlLoad()` | `DL_BL.store.load()` | 可别名 |
| 1486 | `_dlBlPrune()` | `DL_BL.store.prune()` | 可别名 |
| 1487 | `_dlLearnLog(kind, url, host, note)` | `DL_BL.learnLog(kind, url, host, note)` | 可别名 |
| 1506 | `_dlLearn(url, meta)` | `DL_BL.learn(url, meta)` | 可别名 |
| 1507 | `dlBlacklistAdd(host, meta)` | `DL_BL.add(host, meta)` | 可别名 |
| 1508 | `dlBlacklistHas(host)` | `DL_BL.store.has(host, _dlKeyFor, _dlRegDomain)` | 可别名 |
| 1509 | `dlBlacklistDomains()` | `DL_BL.store.domains()` | 可别名 |
| 1510 | `learnPayloadHosts(msg)` | `DL_BL.learnPayloadHosts(msg)` | 可别名 |
| 1517 | `_dlRedirectLearnCandidate(d)` | `_dlBlPure.redirectLearnCandidate(d, _dlRegDomain)` | 可别名 |
| 1599 | `queryIcp(domain)` | `_icp.query(domain)` | 必须包装（TDZ） |
| 1814 | `updateStats(data, hostnameFromMsg, sender)` | `_stats.record(data, hostnameFromMsg, sender)` | 必须包装（TDZ） |
| 1823 | `_analyzingTabBySource(item)` | `_gate.analyzingTabBySource(item)` | 必须包装（TDZ） |
| 1824 | `holdDownload(tabId, item)` | `_gate.hold(tabId, item)` | 必须包装（TDZ） |
| 1825 | `flushHeld(tabId)` | `_gate.flush(tabId)` | 必须包装（TDZ） |
| 1826 | `dropHeld(tabId, reason)` | `_gate.drop(tabId, reason)` | 必须包装（TDZ） |
| 1827 | `keepHeldPaused(tabId)` | `_gate.keepPaused(tabId)` | 必须包装（TDZ） |
| 1828 | `resolveAnalysis(tabId, level)` | `_gate.resolve(tabId, level)` | 必须包装（TDZ） |
| 1829 | `armAnalysis(tabId)` | `_gate.arm(tabId)` | 必须包装（TDZ） |
| 2037 | `cancelDownload(id, host, tabIds, url, filename, extBlock)` | `_dlActions.cancelDownload(id, host, tabIds, url, filename, extBlock)` | 必须包装（TDZ） |
| 2118 | `sfUpdateBadgeApply(latest, local)` | `AUTO_BADGE.apply(latest, local)` | 可别名 |
| 2119 | `sfUpdateBadgeRestore()` | `AUTO_BADGE.restore()` | 可别名 |
| 2132 | `sfUpdateNotify(latest, local)` | `AUTO_NOTIFY.fire(latest, local)` | 可别名 |
| 2133 | `sfUpdateNotifyOpen(nid)` | `AUTO_NOTIFY.open(nid)` | 可别名 |
| 2226 | `sfAutoMarkRun(key)` | `AUTO_FLAGS.markRun(key)` | 可别名 |

## 判据

* **可别名** —— 被转发对象在壳之前就已装配（`const _A = ...` / 导入的命名空间）。
* **必须包装** —— `_dlActions` / `_gate` / `_settings` 等在文件后半段装配；
  `const x = _dlActions.y` 会在模块顶层立即求值并撞 TDZ，只能留函数体（调用时才求值）。
* 函数体只允许一条 `return`；出现 `if` / `const` / 赋值即视为「壳长出了逻辑」，本工具会失败。
