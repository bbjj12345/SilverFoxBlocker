/*
 * src/app/content/observers/probe.js —— 跳转端点探测（运行期取链的前端入口）
 *
 * 只在「已判危 + 下载入口被禁用」之后触发，每页一次、最多两个目标，避免打扰与放大请求。
 * 判定条件很保守：同注册域、不是文件直链、路径/参数里带跳转特征词。
 *
 * 这是唯一一处「扩展主动打开一个后台标签页」的行为，虽然只访问该页自己的地址、
 * 不新增第三方、不阻断不改写，仍给用户一个明确的关闭开关（设置 → 拦截行为 → 运行时取链探测）。
 *
 * ★ 「这页的机会用掉了」只在**真的发出去了**之后才置位。
 *   否则（入口还空着 / 按钮是 <button> 没有 href）保留未用状态，交给 DOMContentLoaded、
 *   load、2.5s 补扫再试 —— 这是「打开页面学不到、非要点一下」的主因之一。
 */

const MAX_TARGETS = 2;

export function createResolverProbe(env) {
  const enabledPort = env.enabled || null;
  let enabled = true;
  let used = false;

  if (env.storageSync && typeof env.storageSync.get === 'function') {
    try {
      env.storageSync.get({ resolverFollow: true }, function (s) {
        if (s && s.resolverFollow === false) enabled = false;
      });
    } catch (e) {}
  }

  function isEnabled() {
    if (enabledPort) { try { return !!enabledPort(); } catch (e) { return false; } }
    return enabled;
  }

  function run() {
    if (!isEnabled()) return 0;
    if (used) return 0;
    let sent = 0;
    try {
      const pageReg = env.regDomain(env.hostname());
      const list = (env.entries() || []).slice();
      const seen = {};
      for (let i = 0; i < list.length && sent < MAX_TARGETS; i++) {
        const el = list[i];
        if (!el) continue;
        const raw = (el.dataset && el.dataset.sfOriginalHref) ||
                    (el.getAttribute && (el.getAttribute('href') || el.getAttribute('data-url') ||
                     el.getAttribute('data-href') || el.getAttribute('data-download'))) || '';
        const abs = env.absolutize(raw);
        if (!abs || !/^https?:/i.test(abs)) continue;
        let host = '';
        try { host = new URL(abs).hostname.toLowerCase(); } catch (e) { continue; }
        // 只跟同注册域的端点：跨域直链本来就能看见，无需探测
        if (env.regDomain(host) !== pageReg) continue;
        // 以文件扩展名结尾的就是直链，不需要跟随
        const noQuery = abs.split('?')[0].split('#')[0];
        if (/\.[a-z0-9]{2,8}$/i.test(noQuery)) continue;
        // 端点特征词：go/event、download、dl、redirect、jump、open、type=/url=/target=
        if (!/(\/go\/|\/event|download|\/dl\/|redirect|jump|open|type=|url=|target=)/i.test(abs)) continue;
        if (seen[abs]) continue;
        seen[abs] = 1;
        sent++;
        env.send({ type: 'sf-probe-resolver', url: abs });
      }
    } catch (e) {}
    if (sent > 0) used = true;
    else if (env.log) { try { env.log('[resolver] 无可用探测目标（blockedEls=' + ((env.entries() || []).length) + '）'); } catch (e) {} }
    return sent;
  }

  return {
    run: run,
    used: function () { return used; },
    enabled: isEnabled,
    /** 测试用：把「这页的机会」还回去 */
    reset: function () { used = false; }
  };
}
