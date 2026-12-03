/*
 * src/app/alarms/schedule.js —— 闹钟的建/删（5.4 闹钟域）
 *
 * 下沉前，8 个创建点里 7 个是「先 get 再 create」的手写幂等块，OpenPhish 那一个
 * 是无条件 create。后者是**真实缺陷**：MV3 的 service worker 每次被任意事件唤醒
 * 都会重跑顶层代码，而 alarms.create 同名会取消并重建 → 每次唤醒都把 24h 倒计时
 * 重置，浏览器一天被唤醒无数次，这个「每日更新」实际可能永不触发。
 * （2001 行作者自己在 PhishDestroy 里注释过这个坑并修了，只有 OpenPhish 没修。）
 *
 * 所以本模块把「幂等」变成唯一入口：ensurePeriodic 已存在就绝不动它。
 * 两个细节必须保住，否则是隐性行为变更：
 *   ① 不传 firstDelayMinutes 时**不得**写 delayInMinutes —— 省略时 Chrome 的首次
 *      触发时间是「一个周期后」，传 0 会变成「立刻」，语义完全不同；
 *   ② fireOnce 用 when: now + delay（原实现固定 +200ms），语义是「借一次性 alarm
 *      让 SW 在抓取期间保活」，不是延时任务。
 *
 * 零业务、零硬编码名字：alarms 端口由编排层注入。
 */

export function createAlarmScheduler(port) {
  const p = port || {};
  const alarms = p.alarms;
  const now = p.now || function () { return Date.now(); };

  /** 周期闹钟：已存在就不动（保留原有周期与下次触发时间），只有缺了才创建。 */
  function ensurePeriodic(name, periodMinutes, firstDelayMinutes) {
    if (!alarms || !alarms.get) return;
    try {
      alarms.get(name, function (a) {
        if (a) return;
        try {
          const opt = { periodInMinutes: periodMinutes };
          // ★ 省略与 0 不是一回事：不传 delayInMinutes 时首次触发在「一个周期之后」
          if (typeof firstDelayMinutes === 'number') opt.delayInMinutes = firstDelayMinutes;
          alarms.create(name, opt);
        } catch (e) {}
      });
    } catch (e) {}
  }

  /** 一次性闹钟：delayMs 后触发一次（用于「立即更新」借 SW 保活）。 */
  function fireOnce(name, delayMs) {
    if (!alarms || !alarms.create) return;
    try { alarms.create(name, { when: now() + delayMs }); } catch (e) {}
  }

  function cancel(name) {
    if (!alarms || !alarms.clear) return;
    try { alarms.clear(name, function () {}); } catch (e) {}
  }

  return { ensurePeriodic: ensurePeriodic, fireOnce: fireOnce, cancel: cancel };
}
