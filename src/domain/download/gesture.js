/*
 * src/domain/download/gesture.js —— 用户手势模型（强 / 弱两级）
 *
 * 为什么要有「强 / 弱」两级（2026-11-23 重写时的三条实测）：
 *   ① 滚动背书：用户只是滚了一下页面，随后 4s 内页面自己的静默下载就被判成「用户主动」；
 *   ② 跨标签污染：时间戳全局共享，在 A 页点两下也能给 B 页的静默下载背书；
 *   ③ 白名单豁免：可信下载源 / 官方域名跳过判定 —— 灰产恰恰在滥用「整站信任」。
 * 所以：强手势 = 点击落在 <a>/<button>/[role=button]/[download]/文件后缀链接上，
 *   带上该链接的绝对 URL 与主机名，**只有强手势能为高危文件背书**；
 *   弱手势只服务非高危文件的旧规则。
 *
 * 本模块**不调用任何宿主 API、不写存储、不打日志**（R-2a / R-1）：
 *   · 持久化由编排层在 note() 之后自己决定（它有时机判断与去抖）；
 *   · 消费（consumed）由编排层调 consume() 执行 —— auth-model 只回报「该消费第几个」。
 *   这样「谁改状态」只有一个答案，不会出现两个模块各改一半。
 */
import { STRONG_MATCH_MS, STRONG_RECENT_MS, STRONG_MAX, GESTURE_KEEP_MS } from './limits.js';
import { hostOf, fileOfUrl } from './url.js';

/**
 * @param {{ now?: () => number, max?: number }} [opts]
 *   now —— 取时函数（测试可注入）；max —— 环形缓冲上限
 */
export function createGestureModel(opts) {
  const o = opts || {};
  const now = typeof o.now === 'function' ? o.now : Date.now;
  const max = Number(o.max) > 0 ? Number(o.max) : STRONG_MAX;

  let lastWeakAt = 0;
  let lastStrongAt = 0;
  const strong = [];

  /** 记一次手势。strength: 'strong' | 其它（一律按 weak 处理） */
  function note(strength, info, tabId) {
    const t = now();
    lastWeakAt = t;
    if (strength !== 'strong') return false;
    lastStrongAt = t;
    const rawFile = String((info && info.file) || '').toLowerCase();
    strong.push({
      at: t,
      tabId: (tabId != null && tabId >= 0) ? tabId : -1,
      host: String((info && info.host) || '').toLowerCase(),
      url: String((info && info.url) || ''),
      file: rawFile || fileOfUrl(info && info.url),
      origin: String((info && info.origin) || '').toLowerCase(),
      dl: !!(info && info.dl),
      consumed: false
    });
    if (strong.length > max) strong.shift();
    return true;
  }

  function hasWeak(winMs) { return lastWeakAt > 0 && (now() - lastWeakAt) <= winMs; }
  function hasStrong(winMs) { return lastStrongAt > 0 && (now() - lastStrongAt) <= winMs; }

  /**
   * 强手势是否为本次下载「背书」。返回命中的依据（'' 表示没有证据）。
   * 依据串只用于日志与文案，不参与任何后续判定 —— 判定早已在这里做完。
   */
  function evidence(downloadUrl) {
    const t = now();
    const dHost = hostOf(downloadUrl);
    const dUrl = String(downloadUrl || '');
    const dFile = fileOfUrl(dUrl);
    for (let i = strong.length - 1; i >= 0; i--) {
      const g = strong[i];
      if (t - g.at > STRONG_MATCH_MS) break;   // 数组按时间递增，越早越该停
      if (g.host && dHost && g.host === dHost) return 'host';
      if (g.url && dUrl && g.url === dUrl) return 'url';
      if (g.file && dFile && g.file === dFile) return 'file';
    }
    if (hasStrong(STRONG_RECENT_MS)) return 'recent';
    return '';
  }

  /** 只读视图。调用方不得改动返回的条目（要改就调 consume）。 */
  function list() { return strong; }

  /** 把第 index 条标记为已消费（一次性，避免「一次点击连环下载」）。 */
  function consume(index) {
    const g = strong[index];
    if (!g || g.consumed) return false;
    g.consumed = true;
    return true;
  }

  /** 持久化视图：只留窗口内、最多 max 条（顺序不变）。 */
  function snapshot(windowMs) {
    const win = Number(windowMs) > 0 ? Number(windowMs) : GESTURE_KEEP_MS;
    const t = now();
    return strong.filter(function (g) { return g && (t - g.at) < win; }).slice(-max);
  }

  /**
   * 从持久化副本恢复（并集，不清空现有）。
   * 「并集而不是覆盖」是实测要求：SW 可能刚被一条 sf-gesture 唤醒，
   * 消息处理会先于 storage 回调执行；此处若清空，刚记下的手势会被抹掉。
   */
  function hydrate(saved, windowMs) {
    const win = Number(windowMs) > 0 ? Number(windowMs) : GESTURE_KEEP_MS;
    if (!Array.isArray(saved) || !saved.length) return 0;
    const t = now();
    let added = 0;
    saved.forEach(function (g) {
      if (!g || !g.at || (t - g.at) >= win) return;
      const dup = strong.some(function (x) { return x.at === g.at && x.tabId === g.tabId; });
      if (!dup) { strong.push(g); added++; }
    });
    strong.sort(function (a, b) { return a.at - b.at; });
    while (strong.length > max) strong.shift();
    const last = strong[strong.length - 1];
    if (last && last.at > lastStrongAt) lastStrongAt = last.at;
    return added;
  }

  return {
    note: note,
    hasWeak: hasWeak,
    hasStrong: hasStrong,
    evidence: evidence,
    list: list,
    consume: consume,
    snapshot: snapshot,
    hydrate: hydrate
  };
}
