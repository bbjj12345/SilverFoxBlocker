/*
 * src/app/content/cloud-lists/store.js —— 把云端的四份名单灌进本页的判定引擎
 *
 * 为什么内容脚本自己要注入一遍：analyzer 的名单集合是**每个 JS 上下文各一份**。
 *   后台注入只影响后台，页面判定用的是内容脚本自己这份 —— 两边都得注入。
 *
 * 为什么用 storage.local 而不是 sync：sync 单键上限 8192 bytes ≈ 550 个域名，
 *   上千条必然**静默写失败**；local 有 unlimitedStorage，实际无上限。
 *
 * 时机：必须在第一次 analyze 之前完成。调用方（getSettings）会 await 本模块的 ensure()，
 *   所以「刚同步的域名第一次打开仍被判危、刷新后才正常」那个怪现象不会发生。
 *
 * 本模块只做「读 → 注册 → 记版本号」，不认识任何 UI，也不知道什么是横幅。
 */

/** storage.local.get 的默认值：四份名单 + 一份 meta（版本号来源） */
const READ_DEFAULTS = {
  sfCloudWhite: [],
  sfCloudBlack: [],
  sfCloudCorrect: [],
  sfCloudException: [],
  sfCloudListMeta: null
};

export function createCloudListStore(env) {
  const storageLocal = env.storageLocal || null;
  const register = env.register || {};
  const runtime = env.runtime || null;

  let promise = null;
  /** 本页「已注入名单」的版本号（= storage 里 sfCloudListMeta.black.updated）。
   *  用途：页面被切回前台时拿它和云端最新版本比对 —— 比云端旧才提示「建议重判」。
   *  为什么要一个显式版本号：标签页可能是在同步之前打开的，也可能在后台待了很久，
   *  唯一能判断「本页结论是否过期」的依据就是「注入的那份名单是不是最新那份」。 */
  let rev = 0;
  let loaded = false;

  function apply(o) {
    const w = (o && Array.isArray(o.sfCloudWhite)) ? o.sfCloudWhite : [];
    const b = (o && Array.isArray(o.sfCloudBlack)) ? o.sfCloudBlack : [];
    // 覆盖语义：storage 是云端镜像，注入前先清空，云端删掉的条目不能残留。
    // 空数组也照常注入（等价于清空），不再用 length 做前置判断。
    if (typeof register.official === 'function') register.official(w, { replace: true });
    if (typeof register.bad === 'function') register.bad(b, { replace: true });
    // 云端「例外」（whitelist.json 的 exceptions）——优先级最高的放行层。
    // 与黑白名单同源同步、同样整体覆盖；空数组＝云端没有例外规则。
    if (typeof register.exception === 'function') {
      register.exception((o && Array.isArray(o.sfCloudException)) ? o.sfCloudException : [], { replace: true });
    }
    // 云端「品牌词 → 正确官网」补录（whitelist.json 的 correct_sites）。
    // 与上面两份名单同源同步、同样整体覆盖；空数组＝云端没有补录，内置表照常生效。
    if (typeof register.correct === 'function') {
      register.correct((o && Array.isArray(o.sfCloudCorrect)) ? o.sfCloudCorrect : []);
    }
    const m = o && o.sfCloudListMeta;
    rev = (m && m.black && m.black.updated) || 0;
  }

  /** 注入一次（幂等：成功后不再重复读 storage）。永远 resolve，绝不 reject ——
   *  调用方是「取设置」的关键路径，名单读失败也必须让判定继续跑，只是名单为空。 */
  function ensure() {
    if (promise) return promise;
    promise = new Promise((resolve) => {
      const done = function () { loaded = true; resolve(); };
      try {
        storageLocal.get(READ_DEFAULTS, function (o) {
          // 读一下 lastError，避免 Chrome 控制台刷「Unchecked runtime.lastError」
          try { if (runtime) void runtime.lastError; } catch (e) {}
          try { apply(o); } catch (e) {}
          done();
        });
      } catch (e) { done(); }
    });
    return promise;
  }

  /** 作废当前副本，下一次 ensure() 会重新读。**不改 loaded** ——
   *  loaded 的语义是「本页曾经注入过」，作废期间它仍是 true，
   *  这样切回前台的自查不会把「正在重读」误判成「从没注入过」。 */
  function invalidate() { promise = null; }

  return {
    ensure: ensure,
    invalidate: invalidate,
    rev: function () { return rev; },
    loaded: function () { return loaded; }
  };
}
