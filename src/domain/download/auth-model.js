/*
 * src/domain/download/auth-model.js —— 下载授权模型（2026-11-23「最终最终方案」）
 *
 * 目标：高危下载**每页第一次必须有人工意图**，不能靠「主机在不在白名单」来猜。
 * 四条规则（按优先级）：
 *   ① 本页已授权（用户在本页点过「继续下载」/ 之前确认过）→ 直接放行；
 *   ② 强手势匹配：存在未消费的强手势，且其 origin 与 item.initiator 完全一致（2.5s 内）
 *      → 放行并消费该手势（一次性，避免「一次点击连环下载」）；
 *      分卷压缩包补偿：消费后 500ms 内、同 origin 的后续下载最多再放行 3 个；
 *   ②c 导航携带意图：点了下载链接 → 站点跳到「感谢下载 / 中转」页 → 由新页面开始下载；
 *   ②d 「跳转意图」：该 tab 刚点过带下载语义的链接，随后顶级导航把 tab 标记为「已由用户
 *      的下载点击带入」，15s 内最多放行 2 个高危下载；
 *   ③ 子标签继承：新标签（openerTabId）的父标签有授权，且子页 origin 与父页一致
 *      （或子页还是 about:blank）→ 继承授权；
 *   ④ 其余（静默下载 / 来源为空 / 无手势 / 无授权）→ 交调用方 cancel/暂停并询问。
 *
 * 三处「刻意为之」：
 *   · **不消费手势本身**：本模块只回报 consumeIndex，由编排层调 gesture.consume(i)。
 *     两个模块各改一半状态，是「改 A 必须记得改 B」的典型来源。
 *   · **不落盘、不打日志**：快照由编排层拿 snapshot() 自己写；日志按返回的 reason 打。
 *   · **不读时间以外的环境**：现在时间、来源 origin、页面 URL 全由参数给，Node 里可裸测。
 */
import {
  AUTH_GESTURE_TTL_MS, NAV_INTENT_MS, GRACE_MS, GRACE_MAX,
  GRANT_KEEP_MS, PENDING_KEEP_MS, AUTH_PASS_TTL_MS
} from './limits.js';
import { originOfUrl } from './url.js';

export function createAuthModel(opts) {
  const o = opts || {};
  const now = typeof o.now === 'function' ? o.now : Date.now;

  const grants = {};      // tabId -> { origin, at }
  const openers = {};     // tabId -> openerTabId（子标签继承授权用）
  const navIntent = {};   // tabId -> { at, left }
  const pending = {};     // tabId -> { id, url, filename, host, origin, siteKey, at }
  const passIds = new Map();   // downloadId -> 时间戳

  let graceOrigin = '';
  let graceUntil = 0;
  let graceLeft = 0;

  function grant(tabId, origin) {
    if (tabId == null || tabId < 0) return false;
    grants[tabId] = { origin: String(origin || ''), at: now() };
    return true;
  }

  function hasGrant(tabId) {
    return !!(tabId != null && tabId >= 0 && grants[tabId]);
  }

  /** 撤销该 tab 的授权与待确认项。返回是否真的改了（调用方据此决定要不要落盘）。 */
  function revoke(tabId) {
    if (tabId == null) return false;
    let dirty = false;
    if (grants[tabId]) { delete grants[tabId]; dirty = true; }
    if (pending[tabId]) { delete pending[tabId]; dirty = true; }
    return dirty;
  }

  function setOpener(tabId, openerTabId) {
    if (tabId == null || openerTabId == null) return;
    openers[tabId] = openerTabId;
  }

  /** 关标签时清空与该 tab 相关的三张表（与旧实现逐字对齐：navIntent 不动）。 */
  function forgetTab(tabId) {
    if (tabId == null) return;
    delete grants[tabId];
    delete pending[tabId];
    delete openers[tabId];
  }

  /** 顶级导航发生：记一条跳转意图（left = 最多放行几次）。 */
  function setNavIntent(tabId, left, at) {
    if (tabId == null || tabId < 0) return;
    navIntent[tabId] = { at: (at != null) ? at : now(), left: (left != null) ? left : 2 };
  }

  function setPending(tabId, item) {
    if (tabId == null || tabId < 0) return false;
    pending[tabId] = item;
    return true;
  }

  function getPending(tabId) {
    return (tabId != null) ? (pending[tabId] || null) : null;
  }

  function clearPending(tabId) {
    if (tabId == null || !pending[tabId]) return false;
    delete pending[tabId];
    return true;
  }

  /** 放行后打标：分析闸门看到这个 id 就不要再静默取消它。 */
  function markPass(id) {
    if (id == null) return;
    const t = now();
    passIds.set(id, t);
    passIds.forEach(function (v, k) { if (t - v > AUTH_PASS_TTL_MS) passIds.delete(k); });
  }

  /**
   * 旧实现是 `_authPassIds.has(item.id)`：TTL 只在 markPass 时顺手 prune，
   * 查询本身不判时效。这里保持一致 —— 查询侧加过期判断会改变分析闸门的行为。
   */
  function hasPass(id) {
    if (id == null) return false;
    return passIds.has(id);
  }

  function clearPass(id) {
    if (id == null) return false;
    return passIds.delete(id);
  }

  /**
   * 判定一次下载是否有「人工意图」。
   * @param {{ tid?: number, initiator?: string, referrer?: string, url?: string,
   *           pageUrl?: string, gestures?: Array }} input
   *   gestures —— gesture.list() 的只读视图（本模块只读，不消费；见文件头）
   * @returns {{ verdict: 'allow'|'confirm', reason: string, consumeIndex: number }}
   *   reason ∈ 'page' | 'gesture' | 'navlink' | 'navintent' | 'opener' | ''
   *   consumeIndex = -1 表示不需要消费任何手势
   */
  function decide(input) {
    const inp = input || {};
    const t = now();
    const tid = (inp.tid != null && inp.tid >= 0) ? inp.tid : -1;
    const gestures = Array.isArray(inp.gestures) ? inp.gestures : [];

    // ① 本页已授权
    if (tid >= 0 && grants[tid]) return { verdict: 'allow', reason: 'page', consumeIndex: -1 };

    const iOrigin = originOfUrl(inp.initiator) || originOfUrl(inp.referrer);

    // ② 强手势（一次性消费）
    for (let i = gestures.length - 1; i >= 0; i--) {
      const g = gestures[i];
      if (g.consumed) continue;
      if (t - g.at > AUTH_GESTURE_TTL_MS) continue;
      const sameOrigin = !!(iOrigin && g.origin && iOrigin === g.origin);
      // 来源缺失时退化为「同标签页」：initiator 空但确实是这一页刚点的（blob:/表单/JS 取链常见）
      const sameTab = !iOrigin && tid >= 0 && g.tabId === tid;
      if (sameOrigin || sameTab) {
        graceOrigin = iOrigin || g.origin || '';
        graceUntil = t + GRACE_MS;
        graceLeft = GRACE_MAX;
        return { verdict: 'allow', reason: 'gesture', consumeIndex: i };
      }
    }

    // ②b 分卷宽限：同 origin、500ms 内、最多 3 个
    if (graceLeft > 0 && t <= graceUntil) {
      if (!graceOrigin || !iOrigin || iOrigin === graceOrigin) {
        graceLeft--;
        return { verdict: 'allow', reason: 'gesture', consumeIndex: -1 };
      }
    }

    // ②c 导航携带意图：链接指向的主机 / 完整 URL 与本次下载对得上才算
    {
      const dHost = (function () { try { return new URL(String(inp.url || '')).hostname.toLowerCase(); } catch (e) { return ''; } })();
      const dUrl = String(inp.url || '');
      const dFile = (function () {
        try { const a = new URL(String(inp.url || '')).pathname.split('/'); return (a[a.length - 1] || '').toLowerCase(); } catch (e) { return ''; }
      })();
      for (let i = gestures.length - 1; i >= 0; i--) {
        const g = gestures[i];
        if (g.consumed) continue;
        if (t - g.at > NAV_INTENT_MS) break;
        const hitHost = !!(g.host && dHost && g.host === dHost);
        const hitUrl = !!(g.url && dUrl && g.url === dUrl);
        const hitFile = !!(g.file && dFile && g.file === dFile);
        // ★ 文件名是攻击者可控的（`DeepSeek.zip` 谁都能写），单独命中只留痕不放行
        if (hitHost || hitUrl) {
          graceOrigin = iOrigin || g.origin || '';
          graceUntil = t + GRACE_MS;
          graceLeft = GRACE_MAX;
          return { verdict: 'allow', reason: 'navlink', consumeIndex: i, evidence: hitHost ? 'host' : 'url' };
        }
        if (hitFile) markFileOnlyHit(dFile);
      }
    }

    // ②d 跳转意图（点下载链接 → 跳感谢页 → 新页面开始下载）
    {
      const ni = navIntent[tid];
      if (ni && ni.left > 0 && (t - ni.at) < (NAV_INTENT_MS + 5000)) {
        ni.left--;
        graceOrigin = iOrigin || '';
        graceUntil = t + GRACE_MS;
        graceLeft = GRACE_MAX;
        return { verdict: 'allow', reason: 'navintent', consumeIndex: -1 };
      }
    }

    // ③ 子标签继承父标签授权
    if (tid >= 0) {
      const pid = openers[tid];
      const pg = (pid != null) ? grants[pid] : null;
      if (pg) {
        const pageUrl = String(inp.pageUrl || '');
        const pageOrigin = originOfUrl(pageUrl);
        // about:blank（新窗口占位）或同 origin 才继承；跨站一律不继承
        if (!pageUrl || !pageOrigin || !pg.origin || pageOrigin === pg.origin) {
          grant(tid, pageOrigin || pg.origin);
          return { verdict: 'allow', reason: 'opener', consumeIndex: -1 };
        }
      }
    }

    return { verdict: 'confirm', reason: '', consumeIndex: -1 };
  }

  /**
   * ②c 里「只有文件名命中」的留痕。领域层不打日志，所以只累加计数，
   * 由编排层在 decide 之后读走并清空 —— 这是诊断信息，不参与判定。
   */
  let fileOnlyHits = 0;
  let lastFileOnlyHit = '';
  function markFileOnlyHit(file) { fileOnlyHits++; lastFileOnlyHit = String(file || ''); }
  function takeFileOnlyHits() {
    const r = { count: fileOnlyHits, file: lastFileOnlyHit };
    fileOnlyHits = 0;
    lastFileOnlyHit = '';
    return r;
  }

  /** 落盘视图（顺手过滤过期项）。 */
  function snapshot() {
    const t = now();
    const g = {};
    Object.keys(grants).forEach(function (k) {
      if (t - (grants[k].at || 0) < GRANT_KEEP_MS) g[k] = grants[k];
    });
    const p = {};
    Object.keys(pending).forEach(function (k) {
      if (t - (pending[k].at || 0) < PENDING_KEEP_MS) p[k] = pending[k];
    });
    return { grants: g, pending: p };
  }

  /** 恢复（并集：SW 刚被消息唤醒时，消息处理会先于 storage 回调执行）。 */
  function hydrate(saved) {
    const s = saved || {};
    const hg = s.grants || {};
    Object.keys(hg).forEach(function (k) { if (!grants[k]) grants[k] = hg[k]; });
    const hp = s.pending || {};
    Object.keys(hp).forEach(function (k) { if (!pending[k]) pending[k] = hp[k]; });
  }

  return {
    decide: decide,
    grant: grant,
    hasGrant: hasGrant,
    revoke: revoke,
    setOpener: setOpener,
    forgetTab: forgetTab,
    setNavIntent: setNavIntent,
    setPending: setPending,
    getPending: getPending,
    clearPending: clearPending,
    markPass: markPass,
    hasPass: hasPass,
    clearPass: clearPass,
    takeFileOnlyHits: takeFileOnlyHits,
    snapshot: snapshot,
    hydrate: hydrate
  };
}
