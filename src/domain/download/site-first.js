/*
 * src/domain/download/site-first.js —— 「每站首次确认」注册表
 *
 * 为什么需要它（2026-11-23）：授权模型里的「用户意图」规则证明的只是「用户确实点了
 *   页面上的某个东西」，而流氓站正是靠伪造一个「下载」样式的按钮骗取这一次点击，
 *   点击之后静默下发 exe。所以某站**第一次**下载高危文件时，无论有没有点击，
 *   一律先暂停并询问一次；用户点「继续下载」后该站入名单，此后回到原有规则。
 *
 * 优先级：高于所有「用户意图」放行规则，但低于硬黑名单（命中黑名单直接拦，不给选择）。
 *
 * 本模块只回答「这个站点键见过没有」，**键怎么算不在这里**：
 *   键由编排层按「来源页注册域」算（`_siteKeyOfItem`），因为那要读下载来源归属、
 *   标签页地址表、注册域后缀表 —— 三样都是别的域的输入。
 *   把键计算留在外面，本模块才能对一个字符串表做单一职责，且删掉它时编排层只少一行调用。
 *
 * 不落盘、不设定时器（R-2a / R-1）：写盘时机与去抖由编排层决定。
 */
import { SITE_FIRST_MAX, SITE_FIRST_TTL } from './limits.js';

export function createSiteRegistry(opts) {
  const o = opts || {};
  const now = typeof o.now === 'function' ? o.now : Date.now;
  const max = Number(o.max) > 0 ? Number(o.max) : SITE_FIRST_MAX;
  const ttl = Number(o.ttl) > 0 ? Number(o.ttl) : SITE_FIRST_TTL;
  const seen = {};

  /**
   * 拿不到站点键时返回 true（「当作已确认」）：
   * 避免把无主下载变成永远拦不下来 —— 这是既有语义，不是笔误。
   */
  function isSeen(key) {
    if (!key) return true;
    const t = seen[key];
    if (!t) return false;
    if (now() - t > ttl) { delete seen[key]; return false; }
    return true;
  }

  function mark(key) {
    if (!key) return false;
    seen[key] = now();
    return true;
  }

  /** 淘汰（超限按最近确认时间、过期按 TTL）。返回可直接写盘的快照对象。 */
  function prune() {
    const t = now();
    const keys = Object.keys(seen);
    if (keys.length > max) {
      keys.sort(function (a, b) { return (seen[a] || 0) - (seen[b] || 0); });
      keys.slice(0, keys.length - max).forEach(function (k) { delete seen[k]; });
    }
    Object.keys(seen).forEach(function (k) { if (t - seen[k] > ttl) delete seen[k]; });
    return snapshot();
  }

  function snapshot() {
    const out = {};
    Object.keys(seen).forEach(function (k) { out[k] = seen[k]; });
    return out;
  }

  /** 恢复用并集：不覆盖内存里已经确认过的项。 */
  function hydrate(saved) {
    const s = saved || {};
    Object.keys(s).forEach(function (k) { if (!seen[k]) seen[k] = s[k]; });
  }

  return {
    isSeen: isSeen,
    mark: mark,
    prune: prune,
    snapshot: snapshot,
    hydrate: hydrate
  };
}
