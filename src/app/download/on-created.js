/*
 * src/app/download/on-created.js —— 下载创建后的完整判定链（5.14）
 *
 * 来源：background.js 原 2872-3033（`downloads.onCreated` 监听器）。它是整个扩展里
 *   分支最多的一段：**7 个同步早退 + 7 个异步早退 + 两段判决**。
 *
 * 先说清「为什么早退顺序不能动」——这条链上每一步都在拦一类具体案例：
 *   1. 探测页下载      解析器为了读跳转链开的不可见标签页，文件必须当场取消擦除
 *   2. 静默重下        判安后自己重发的那条，不能再过一遍闸门（否则会二次挂起）
 *   3. 放行账本        用户明确「仍要下载」的 URL
 *   4. 本扩展自身      byExtensionId === 本扩展（保存/重下）
 *   5. 临时放行窗口    fromPage 的那 6~8 秒
 *   6. 站点已完全放行  releasedHosts
 *   --- 到这里都不需要读设置，纯内存判断 ---
 *   7. 自动下载        没有用户手势却自己开始（覆盖 tabId 全空的导航型下载）
 *   8. warn 页共享对象存储 + 高危后缀 → 补一次确认
 *   9. 分析闸门        「判定未出结论」的默认拒绝，必须在两段判决之前
 *  10. 总开关关闭      SKIP
 *  11. 第一段判决      内存事实
 *  12. 第二段判决      读 state 后的事实
 *
 * 把顺序打乱的后果不是「少拦一次」，而是误拦/漏拦的**具体案例**：
 *   闸门放到自动下载之前 → 导航型下载（tabId=-1）永远挂不上，直接落地；
 *   放行账本放到闸门之后 → 用户点过「仍要下载」的文件又被挂起一次。
 *
 * 事实采集不在本文件：见 intake.js（那边有输入表）。
 * 判决不在本文件：见 src/domain/download/main-guard.js。
 * 本文件只做「按顺序问、按判决动手」。
 */
export function createOnCreatedHandler(p) {
  const gate = p.gate;
  const intake = p.intake;
  const guard = p.guard;
  // 日志是唯一的「可观察副作用」里最容易被忽略的一项：注入而非直接 console.log，
  //   既方便差分静音，也避免以后有人在这里加一行 console 就把测试输出搅乱。
  const log = (typeof p.log === 'function') ? p.log : function () {};

  return function onDownloadCreated(item) {
    if (!item || !item.url) return;

    // ① 解析器探测标签页触发的下载一律不落地。
    //   探测只需读到「跳到哪个域名」，文件本身必须当场取消并擦除，避免为抓情报反而把木马存到磁盘。
    try {
      if (item.tabId != null && item.tabId >= 0 && p.resolverProbe.has(item.tabId)) {
        // ★ 2026-11-29：优先 finalUrl —— Chromium 在它里面给的是 302 **之后**的地址；
        //   Firefox 没有这个属性、url 又是跳转前的地址，这里就退化成起点自己（deepseek-nf.com），
        //   由解析器的同域排除挡住，不再把它学成载荷域。真正的载荷靠 onBeforeRedirect 拿，
        //   那条路不依赖下载项字段。
        const probeHitUrl = (item.finalUrl && /^https?:/i.test(item.finalUrl)) ? item.finalUrl : item.url;
        p.resolverProbe.end(item.tabId, p.parseHost(probeHitUrl), probeHitUrl, 'download-blocked');
        // ★ 2026-11-23：erase 必须传 { id } 查询对象（传数字会同步抛 No matching signature），
        //   且要延迟重试；统一走 cancelAndErase。
        p.resolverProbe.cancelAndErase(item.id);
        return;
      }
    } catch (e) {}

    // ② 判安后静默重下的下载（原被闸门挂起者）→ 直接放行，不再二次闸控
    if (p.reissued.has(item.url)) { p.reissued.clear(item.url); return; }

    // ③ 本次下载用户已明确「仍要下载」→ 直接放行（避免重复拦截）
    if (p.allowed.isAllowed(item.url, item.tabId)) return;

    // ④ 由扩展发起（byExtensionId）的下载：仅「本扩展自身」（静默重下/保存）直接放行；
    //   其它扩展（迅雷/下载器接管类）发起的下载落入后续风险判定 —— 凡是走 downloads API
    //   才能转交外部下载器的，在这里掐断即可阻止其绕过浏览器的下载。
    //   ⚠️ 2026-11-13 实测：**IDM 不受这条约束**（它的字节不经过浏览器下载栈），
    //   这段只为兜住「用 downloads API 转交」的那类下载器，别当成 IDM 防线。
    if (item.byExtensionId && p.isSelfExtension(item.byExtensionId)) return;

    // ⑤ 来源标签页处于「仍要下载」临时放行窗口 → 放过本次下载
    if (p.allowed.isTempTab(item.tabId)) return;

    // ⑥ 来源标签页已被「完全放行」(releasedHosts) → 放过本次下载
    if (p.allowed.isSourceReleased(item)) return;

    const host = p.parseHost(item.url);

    // 先等云端名单就绪再取设置判定（见 background.js 顶部 cloudReady 的说明）。
    // ★ 2026-11-23（授权模型）：还要等「授权表已从 storage.session 恢复」——
    //   后台被 MV3 休眠再唤醒时内存是空的，不等这一步就判，会把用户刚授权过的页面
    //   又当成「首次下载」重问一遍（状态读不到 → 误判）。
    p.ready().then(function (r) {
      const settings = r[0];

      // ⑦ 先判「自动下载」（没有用户手势却自己开始）。
      //   放在挂起逻辑之前，是因为它专门覆盖 tabId / referrer / initiator 全空的导航型下载
      //   （meta refresh、直接跳文件、服务端强推），那种下载根本无从挂起。
      if (p.checkAutoDownload(item, settings, item.tabId)) return;

      // ⑧ ★★ 2026-11-27（三·C）：warn 页 + 共享对象存储 + 高危后缀 → 补一次确认。
      //   放在自动下载之后：用户明确点过的（授权模型已放行）不在这里重复打扰；
      //   放在分析闸门之前：此刻已经有判定等级，才能区分「warn」与「safe」。
      const warnShared = p.warnSharedPayload(item, settings);
      if (warnShared) {
        log('[dl] warn 页的对象存储高危载荷，补一次确认：' + item.url);
        p.confirmHighRisk(item, warnShared.tabId, 'warn-shared', p.siteKeyOfItem(item));
        return;
      }

      // ⑨ 分析闸门（2026-11-11：与「自动拦截下载」开关解耦）
      //   判定未出结论前一律先挂起该标签的全部下载 —— 这是「默认拒绝」，不是「命中危险后的拦截」。
      //   原实现把这段放在 settings.autoBlockDownloads 之后，用户一关那个开关，
      //   木马就能在检测的 1–10 秒窗口里直接落地。现在只要求「扩展启用」。
      // ★ 2026-11-22：旧实现只认 item.tabId >= 0，网页 JS 匿名触发 / window.open 的下载
      //   （tabId 常为 -1）会直接穿过这段窗口期。现在先按 tabId 判，缺失时按来源反查。
      const holdTabId = (item.tabId != null && item.tabId >= 0)
        ? item.tabId
        : gate.analyzingTabOf(item);
      if (settings.enabledGlobal && holdTabId != null && holdTabId >= 0 &&
          gate.isAnalyzing(holdTabId) && !gate.hasPass(item.id)) {
        gate.hold(holdTabId, item);
        return;
      }

      // 已按用户意图放行过 → 清掉标记，不再重复放行同一个 id
      if (gate.hasPass(item.id)) gate.clearPass(item.id);

      // ⑩ 总开关 / 拦截开关关闭 → 到这里才放弃（前面的探测页、闸门都不受它影响）
      if (!settings.enabledGlobal || !settings.autoBlockDownloads) return;

      // ⑪ 第一段判决：只用内存事实。白名单命中就 SKIP，**不去读 state**
      //   —— 这个短路是有语义的（旧实现如此），提前读会改变时序。
      const mf = intake.collectMain(item, settings, host);
      const mv = guard.judgeMain(mf);
      if (mv.action === guard.BLOCK || mv.action === guard.BLOCK_ASK) {
        p.cancelDownload(item.id, mv.host, mv.tabIds, item.url, item.filename, mv.ask);
        return;
      }
      if (mv.action === guard.SKIP) return;

      // ⑫ 第二段判决：DEFER —— 要「危险页 / 放行记忆」才能判。
      //   核心：只有当「发起下载的页面」被判定危险且未放行时才拦，否则一律放行。
      p.loadState().then(function (state) {
        const sf = intake.collectSource(item, state, mf);
        const sv = guard.judgeSource(sf);
        if (sv.action === guard.BLOCK) {
          // 顺序不能换：先标记跳转链污染，再取消（旧实现就是这个次序）
          if (sv.taint) p.markTainted(item, sv.host, state);
          p.cancelDownload(item.id, sv.host, sv.tabIds, item.url, item.filename);
          return;
        }
        // ★ 2026-11-27（三·C·诊断）：走到这里说明这条下载没被任何分支接住
        //   （来源判危 / 跳转链 / 仿冒来源 / 抢跑自动下载 都没命中）→ 留一条本地记录。
        //   只对高危后缀生效，最多 20 条。
        if (sv.reason === 'unattributed') p.noteUnattributed(item);
      });
    });
  };
}
