/*
 * src/app/content/cloud-lists/watch.js —— 「本页的名单旧了」这件事，什么时候告诉用户
 *
 * 背景：原来后台一同步就把消息广播给所有标签页，几十个页面同时挂横幅、同时倒计时重判，
 *   浏览器要同时跑几十次 analyze → 卡顿甚至无响应。现在两条互补的路径：
 *     ① 后台只发给「焦点窗口的活跃标签页」→ receive()；
 *     ② 本页被切回前台（visibilitychange / focus / pageshow）时惰性自查 →
 *        本页注入的名单版本比云端旧，才提示一次。
 *   ① 负责「当下正在看的那一页立刻知道」，② 负责「其它标签页等被真正看到时再说」。
 *
 * 为什么必须先作废名单副本：本页 analyzer 的名单集合是页面加载时灌进去的，
 *   只弹横幅不换名单，用户点「确认」也还是拿旧名单重判，等于白重判。
 *
 * 但仍然**不自动重判**：重判会清掉本页现有的拦截/解锁状态，必须由用户显式点「确认」触发。
 */

export function createCloudRevWatch(env) {
  const store = env.store;
  const storageLocal = env.storageLocal || null;
  const runtime = env.runtime || null;
  const banner = env.banner;
  const doc = env.doc;
  const win = env.win;
  const now = env.now || function () { return Date.now(); };
  const minIntervalMs = env.minIntervalMs || 3000;

  let pending = null;      // 页面隐藏期间收到的更新，切回前台再消费
  let checkedAt = 0;       // 版本自查节流时间戳
  let hooked = false;

  /** 真正「消费」一次更新：作废本页名单副本 → 重新注入 → 挂横幅 */
  function apply(info) {
    try { store.invalidate(); store.ensure(); } catch (e) {}
    try { banner(info || {}); } catch (e) {}
  }

  /** 惰性自查：本页名单版本 vs 云端最新版本。
   *  节流：切换标签页很频繁，而 storage.get 虽便宜，也没必要每次焦点变化都读一遍。 */
  function check() {
    if (!store.loaded()) return;     // 名单还没注入完，先不动（避免误判成「本页过期」）
    const t = now();
    if (t - checkedAt < minIntervalMs) return;
    checkedAt = t;
    try {
      storageLocal.get({ sfCloudListMeta: null, sfCloudBlack: [], sfCloudWhite: [] }, function (o) {
        try { if (runtime) void runtime.lastError; } catch (e) {}
        const m = o && o.sfCloudListMeta;
        const r = (m && m.black && m.black.updated) || 0;
        // 云端没版本号（从未同步过），或本页已经是最新 → 无事可做，绝不再打扰用户
        if (!r || r <= store.rev()) return;
        // 横幅已在（说明已提示过），这里只是刷新副行条数，不重复提示
        apply({
          black: (o && Array.isArray(o.sfCloudBlack)) ? o.sfCloudBlack.length : 0,
          white: (o && Array.isArray(o.sfCloudWhite)) ? o.sfCloudWhite.length : 0,
          updated: r
        });
      });
    } catch (e) {}
  }

  /** 后台推来的「名单已更新」：页面在后台就只记下，等被真正看到再说 */
  function receive(msg) {
    let visible = true;
    try { visible = (doc.visibilityState === 'visible'); } catch (e) { visible = true; }
    if (!visible) {
      pending = { black: msg.black, white: msg.white, updated: msg.updated || 0 };
    } else {
      apply(msg);
    }
  }

  function install() {
    if (hooked) return;
    hooked = true;
    const wake = function () {
      try { if (doc.visibilityState !== 'visible') return; } catch (e) { return; }
      // 后台明确发过、但当时页面在后台 → 优先消费那份（条数最准，且对应本次同步）
      if (pending) {
        const info = pending;
        pending = null;
        apply(info);
        return;
      }
      check();
    };
    try { doc.addEventListener('visibilitychange', wake, true); } catch (e) {}
    try { win.addEventListener('focus', wake, true); } catch (e) {}
    // bfcache 恢复：pageshow 时 visibilitychange 未必触发，补一个入口
    try { win.addEventListener('pageshow', wake, true); } catch (e) {}
  }

  return {
    apply: apply,
    check: check,
    receive: receive,
    install: install,
    // 测试用：看清「有没有攒下待处理」
    _pending: function () { return pending; }
  };
}
