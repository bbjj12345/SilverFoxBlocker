// >>> handler: verdict
/*
 * src/app/handlers/verdict.js —— 五条「判定结果 / 跳转链 / 放行」消息（5.12 第五组搬运）
 *
 * 这一组是「下载判定的上游事实」：内容脚本分析完把结论上报，后台据此
 *   ① 记账（统计） ② 记「危险标签页」 ③ 维护跳转链污染 ④ 记录放行。
 *   判定规则全部在 src/domain/tabstate/mutate.js 与 src/domain/stats/record.js，
 *   本文件只负责「读消息 → 选端口 → 按 changed 决定要不要落盘」。
 *
 * 落盘口径（与旧实现逐字一致，别顺手「优化」）：
 *   sf-detected / sf-release 无条件 saveState；sf-clear-chain 只在 changed 时保存；
 *   sf-check-chain 不写；sf-verdict 写的是内存表（lastVerdictLevel）不是 storage。
 *
 * 端口注入 —— 本文件零 import：
 *   recordDetected(data, hostname, sender)   统计唯一写入口（app/stats）
 *   loadState() / saveState(state)           会话状态读写（app/tabstate）
 *   setDanger / isTainted / clearChain / release   状态转移（domain/tabstate）
 *   noteReleased(host)                       「完全放行」同步镜像
 *   setLastVerdict(tabId, level)             内存表（私有 try/catch 在编排层）
 *   resolveAnalysis(tabId, level)            分析闸门结算
 */
export function createVerdictHandler(p) {
  return function handleVerdictMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;
    const tabId = (sender && sender.tab) ? sender.tab.id : null;

    if (msg.type === 'sf-detected') {
      // ★ 2026-10-15：hostname 在**信封顶层**（见 content.js 的 sendMessage），不在 msg.data 里
      p.recordDetected(msg.data, msg.hostname, sender);
      // 仅当被判为 danger 时记录该标签页，用于下载拦截判定
      if (msg.data && msg.data.level === 'danger' && tabId != null) {
        p.loadState().then(function (state) {
          // 5.10：chained 继承与字段形状在 domain/tabstate/mutate.js 的 setDanger。
          //   hostname 兜底读 msg.data.hostname 只为兼容更早的内容脚本（2026-10-15 前的实现恒空）。
          const r = p.setDanger(state, {
            tabId: tabId,
            hostname: String(msg.hostname || (msg.data && msg.data.hostname) || '').toLowerCase()
          });
          p.saveState(r.state);
        });
      }
      return;
    }

    if (msg.type === 'sf-verdict') {
      // 内容脚本回传「分析闸门」判定：danger=保持取消挂起下载；safe/warn=静默重下挂起下载
      // ★ 2026-11-27（C）：原始等级要留下来（warn 也要），供「warn 页 + 对象存储载荷」补一次确认
      if (tabId != null) {
        p.setLastVerdict(tabId, String((msg && msg.level) || 'safe'));
        p.resolveAnalysis(tabId, msg.level);
      }
      return;
    }

    if (msg.type === 'sf-check-chain') {
      // 内容脚本询问：本标签页是否由已判定危险站跳转而来
      p.loadState().then(function (state) {
        sendResponse({ chained: p.isTainted(state, tabId) });
      });
      return true;   // 异步回执，必须返回 true
    }

    if (msg.type === 'sf-clear-chain') {
      // 内容脚本判定本页完全无辜（真官网/有备案/无下载入口）→ 清除跳转链污染，避免误拦
      if (tabId != null) {
        p.loadState().then(function (state) {
          // 只清「污染且未放行」的记录：真危险判定与放行记录都不动（判据在 domain）
          const r = p.clearChain(state, tabId);
          if (r.changed) p.saveState(r.state);
        });
      }
      return;
    }

    if (msg.type === 'sf-release') {
      const host = (msg.hostname || '').toLowerCase();
      p.loadState().then(function (state) {
        // 「标签置 released + 站点记进 releasedHosts」是一次状态转移，判据在 domain
        const r = p.release(state, { tabId: tabId, host: host });
        p.saveState(r.state);
        // 同步内存镜像，使「完全放行」立即对后续下载生效（无需等 storage 回读）。
        // ⚠️ 与旧实现一致：标签的 hostname 只进镜像**不落盘** —— 它在重启后靠
        //   dangerTabs[tabId].released 继续生效，重复落盘会改变重启后的放行范围。
        if (host) p.noteReleased(host);
        if (tabId != null && r.state.dangerTabs[tabId]) {
          const hh = (r.state.dangerTabs[tabId].hostname || '').toLowerCase();
          if (hh) p.noteReleased(hh);
        }
      });
      return;
    }

    return;
  };
}
