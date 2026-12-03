/*
 * src/app/alarms/registry.js —— 闹钟名字 → 处理器（5.4 闹钟域）
 *
 * 下沉前：background.js 挂了 **5 个** chrome.alarms.onAlarm 监听器，每个监听器
 *   各自用 if/else 认自己的名字（社区名单 4 个源各一个 + 自动更新一个）。
 *   代价有两层：
 *     ① 加一个每日名单 = 在 create 处写一次名字，还要在某个监听器里补一条 if 分支，
 *        漏一处的表现是「闹钟建了、响的时候没人接」，完全静默；
 *     ② 一个监听器里抛错不影响别的监听器（chrome 各自独立），合并时必须保持这个语义。
 *
 * 本模块只做「名字 → 处理器」的查表，不认识任何具体闹钟、不碰 chrome、不做调度。
 * 动态名字（形如 sfAdlManual_<id>）走 definePrefix；精确名优先于前缀，
 * 因此 sfAdlManual_uBlock 不会被前缀规则的注册顺序影响。
 *
 * 处理器抛错**不吞**：原实现里每个监听器的 try/catch 是业务语义
 * （失败要回推 sf-xxx-updated{ok:false}），必须留在处理器内部。
 */

export function createAlarmRegistry() {
  const exact = new Map();    // name -> handler
  const prefixes = [];        // [{ prefix, handler }]

  /** 注册精确名字。重复注册直接抛错——两处抢同一个闹钟一定是接线错误。 */
  function define(name, handler) {
    if (!name || typeof name !== 'string') throw new Error('alarm name must be a non-empty string');
    if (typeof handler !== 'function') throw new Error('alarm handler must be a function: ' + name);
    if (exact.has(name)) throw new Error('alarm already defined: ' + name);
    exact.set(name, handler);
  }

  /** 注册前缀（动态名字，如 sfAdlManual_<id>）。同前缀重复注册抛错。 */
  function definePrefix(prefix, handler) {
    if (!prefix || typeof prefix !== 'string') throw new Error('alarm prefix must be a non-empty string');
    if (typeof handler !== 'function') throw new Error('alarm handler must be a function: ' + prefix);
    for (let i = 0; i < prefixes.length; i++) {
      if (prefixes[i].prefix === prefix) throw new Error('alarm prefix already defined: ' + prefix);
    }
    prefixes.push({ prefix: prefix, handler: handler });
  }

  /**
   * 供 addListener 直接使用。
   * @returns {boolean} 是否有处理器接手（未登记的名字静默忽略，与原实现 if/else 落空等价）
   */
  function dispatch(alarm) {
    if (!alarm || !alarm.name) return false;
    const name = String(alarm.name);
    const hit = exact.get(name);
    if (hit) { hit(alarm); return true; }
    for (let i = 0; i < prefixes.length; i++) {
      if (name.indexOf(prefixes[i].prefix) === 0) { prefixes[i].handler(alarm); return true; }
    }
    return false;
  }

  /** 已登记的全部精确名（供结构护栏测试核对「有建必有人接」）。 */
  function names() { return Array.from(exact.keys()); }
  /** 已登记的前缀。 */
  function prefixes_() { return prefixes.map(function (p) { return p.prefix; }); }

  return { define: define, definePrefix: definePrefix, dispatch: dispatch, names: names, prefixes: prefixes_ };
}
