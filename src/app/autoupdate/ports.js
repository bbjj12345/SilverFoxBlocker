/*
 * src/app/autoupdate/ports.js —— 自动更新域的宿主端口（5.3）
 *
 * 把 PF.storage / fetch / 定时器 / 时钟收口成显式注入的依赖，
 * 让 check / cloud 两个编排模块不碰任何宿主 API（R-2b 的 chrome.* 只在 platform）。
 * 端口工厂彼此独立、无业务：读开关、读/写「上次成功」、时间闸门、带超时的 JSON fetch。
 */

/** 读开关与「上次跑成功」闸门。
 *
 * 5.37 / 5.38：更新检查按**通道**拆成三枚（GitHub / Edge / Chrome），六枚开关（含三枚通知）
 *   默认全关 —— 扩展同时发在三个地方，默认开只会让多数用户白跑请求。
 *   回调形状：{ autoVer: { github, edge, chrome }, autoCloud }。
 *   云端名单与渠道无关，仍默认开（直接决定拦截覆盖率）。
 */
export function createFlags(storage, opts) {
  const o = opts || {};
  const now = o.now || function () { return Date.now(); };
  const ratio = o.ratio == null ? 0.9 : Number(o.ratio);

  function read(cb) {
    try {
      storage.sync.get({
        autoCheckGithub: false, autoCheckEdge: false, autoCheckChrome: false,
        autoCloudUpdate: true
      }, function (s) {
        s = s || {};
        cb({
          autoVer: {
            github: s.autoCheckGithub === true,
            edge: s.autoCheckEdge === true,
            chrome: s.autoCheckChrome === true
          },
          autoCloud: s.autoCloudUpdate !== false
        });
      });
    } catch (e) { cb({ autoVer: { github: false, edge: false, chrome: false }, autoCloud: true }); }
  }

  function lastRun(key) {
    return new Promise(function (resolve) {
      try {
        storage.local.get({ [key]: 0 }, function (s) { resolve(Number(s && s[key]) || 0); });
      } catch (e) { resolve(0); }
    });
  }

  // 只在跑成功后调用：失败不写，下次启动 / 下个闹钟还会再试。
  function markRun(key) {
    try { storage.local.set({ [key]: now() }); } catch (e) {}
  }

  async function due(key, periodMin) {
    const last = await lastRun(key);
    if (!last) return true;
    return (now() - last) >= periodMin * 60000 * ratio;
  }

  return { read: read, lastRun: lastRun, markRun: markRun, due: due };
}

/** 带超时的 JSON fetch。fetch / AbortController / 定时器全部由调用方注入。 */
export function createFetchJson(deps) {
  const d = deps || {};
  const doFetch = d.fetch;
  const AC = d.AbortController;
  const setTimer = d.setTimeout;
  const clearTimer = d.clearTimeout;

  return async function fetchJson(url, opts, ms) {
    const ctrl = new AC();
    const timer = setTimer(function () { try { ctrl.abort(); } catch (e) {} }, ms || 12000);
    try {
      const res = await doFetch(url, Object.assign({ cache: 'no-store', signal: ctrl.signal }, opts || {}));
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const text = await res.text();
      // 旧：try { return JSON.parse(text); } catch (e) { throw new Error('返回的不是合法 JSON'); }
      let out;
      try { out = JSON.parse(text); } catch (e) { throw new Error('返回的不是合法 JSON'); }
      /* 2026-12-16：把响应头随解析结果一起带回（不可枚举属性，JSON.stringify / 深比较不受影响）。
         云端名单要靠 X-Data-Stale 判断服务端是否发了旧缓存副本，并靠 X-List-Version 兜底版本日期；
         此前 fetchJson 只回 JSON 正文，响应头全部丢掉了。 */
      if (out && (typeof out === 'object' || typeof out === 'function')) {
        try {
          Object.defineProperty(out, '__sfMeta', {
            value: { status: res.status, headers: res.headers || null },
            enumerable: false, configurable: true
          });
        } catch (e) { /* 个别环境不允许加属性：退化为没有响应头 */ }
      }
      return out;
    } finally { clearTimer(timer); }
  };
}
