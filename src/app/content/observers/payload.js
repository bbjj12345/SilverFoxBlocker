/*
 * src/app/content/observers/payload.js —— 载荷链接静态嗅探（只读 DOM，不发请求）
 *
 * 盲区：危险页把「开始对话 / 电脑版下载」两个按钮**直接**指向第三方对象存储上的安装包，例如
 *   https://xxx.example/  →  https://yyyy.tos-cn-beijing.volces.com/xxx_setup.zip
 * 地址就写死在 <a href> 里（hover 就能看到），但因为**没人点**，chrome.downloads.onCreated
 * 从不触发，而「自动学习的下载黑名单」只记「真被拦下的下载」→ 这个载荷域永远学不到；
 * 解析器跟随只跟**同源**跳转端点，跨域直链会被它跳过。于是这类「看得见、但没点过」的载荷域成了盲区。
 *
 * 做法：页面判危后，把「本来能下载到的地址」静态扫一遍（只读 DOM，不发任何请求、不改 DOM）：
 *   ① 被 neutralize() 处理过的入口 —— 原地址已挪到 data-sf-original-href；
 *   ② 页面上所有 a[href] 与常见 data-* 属性；
 *   ③ 内联 <script> 文本里的绝对 URL（版本过低弹窗、延迟注入常把地址写在 JS 字面量里）；
 *   ④ <meta http-equiv="refresh"> 的目标。
 * 只保留「可疑载荷」：高危扩展名，或路径/参数里带下载语义词。**不含 .js/.css** ——
 *   否则每个站点都会把 CDN 域名学进黑名单。
 */

const PAYLOAD_EXT_RE = /\.(exe|msi|msix|zip|rar|7z|tar|gz|tgz|dmg|pkg|apk|scr|bat|cmd|ps1|vbs|jar|iso|img|bin)(?:[?#]|$)/i;
const DL_PATH_RE = /(\/download|\/downloads|\/dl\/|\/go\/|\/dsluc|\/dsnw|download\.php|\/setup|installer|\/get\/?$|type=download|action=download)/i;

const MAX_ITEMS = 16;
const THROTTLE_MS = 1200;
const MAX_SCAN_ELS = 400;
const MAX_SCRIPTS = 30;
const MAX_SCRIPT_CHARS = 20000;

export function createPayloadHarvest(env) {
  const doc = env.doc;
  const after = env.setTimeout;
  const stop = env.clearTimeout;
  const now = env.now;

  let lastAt = 0;
  let timer = null;

  function schedule(delay, force) {
    if (timer) stop(timer);
    timer = after(function () {
      timer = null;
      run(force !== false);
    }, delay || 500);
  }

  /** force=true 时忽略节流（用于 DOMContentLoaded / load / 定时补扫这几个「必须扫一次」的时机） */
  function run(force) {
    if (env.isBlocked() || !env.isDanger()) return 0;
    const at = now();
    // 节流：危险页 DOM 会持续变动（弹窗、懒加载），1.2s 内只扫一次
    if (!force && at - lastAt < THROTTLE_MS) return 0;
    lastAt = at;
    let out = [];
    try {
      const pageReg = env.regDomain(env.hostname());
      out = [];
      const seen = {};
      const push = function (raw) {
        if (out.length >= MAX_ITEMS) return;
        const abs = env.absolutize(raw);
        if (!abs || !/^https?:/i.test(abs)) return;
        let host = '';
        try { host = new URL(abs).hostname.toLowerCase(); } catch (e) { return; }
        if (!host) return;
        const reg = env.regDomain(host);
        if (!reg) return;
        // ★ 同注册域不再一律丢弃：银狐的「立即下载」多指向同源跳转端点
        //   /go/event?type=download&t=<token>，真实分发域写在 token 里，
        //   旧写法在这里就 return，后台的解码逻辑根本没机会执行 ——
        //   这是「打开页面学不到、点一下才学到」最直接的原因。
        //   纯同域直链仍然跳过；后台还会再判一次同注册域，不会把页面自己学成载荷。
        if (reg === pageReg && !/(\/go\/|\/event|\/goto|redirect|jump|type=|url=|target=)/i.test(abs)) return;
        const isPayload = PAYLOAD_EXT_RE.test(abs);
        if (!isPayload && !DL_PATH_RE.test(abs)) return;
        if (seen[abs]) return;
        seen[abs] = 1;
        out.push({ url: abs.slice(0, 512), host: host, payload: isPayload });
      };

      // ① 被禁用的入口（href 已摘走，原值在 dataset 里）
      try {
        (env.entries() || []).forEach(function (el) {
          if (!el || !el.getAttribute) return;
          push((el.dataset && el.dataset.sfOriginalHref) ||
               el.getAttribute('data-sf-original-href') ||
               el.getAttribute('href') || el.getAttribute('data-href') ||
               el.getAttribute('data-url') || el.getAttribute('data-download') || '');
        });
      } catch (e) {}

      // ② 全量属性扫描（已被禁用的元素也在内，取原始地址）
      try {
        const list = doc.querySelectorAll('a[href],[data-href],[data-url],[data-download],[data-link],[data-src],[data-sf-original-href]');
        for (let i = 0; i < list.length && i < MAX_SCAN_ELS && out.length < MAX_ITEMS; i++) {
          const el = list[i];
          push(el.getAttribute('href') || el.getAttribute('data-sf-original-href') ||
               (el.dataset && el.dataset.sfOriginalHref) || el.getAttribute('data-href') ||
               el.getAttribute('data-url') || el.getAttribute('data-download') ||
               el.getAttribute('data-link') || el.getAttribute('data-src') || '');
        }
      } catch (e) {}

      // ③ meta refresh 目标
      try {
        doc.querySelectorAll('meta[http-equiv]').forEach(function (m) {
          if (!/refresh/i.test(m.getAttribute('http-equiv') || '')) return;
          const c = m.getAttribute('content') || '';
          const mm = /url\s*=\s*['"]?([^'"\s]+)/i.exec(c);
          if (mm) push(mm[1]);
        });
      } catch (e) {}

      // ④ 内联脚本里的绝对 URL（只看前 30 个脚本、每个前 20KB，避免大页面卡顿）
      try {
        const scripts = doc.querySelectorAll('script:not([src])');
        for (let i = 0; i < scripts.length && i < MAX_SCRIPTS && out.length < MAX_ITEMS; i++) {
          const txt = (scripts[i].textContent || '').slice(0, MAX_SCRIPT_CHARS);
          if (txt.indexOf('http') < 0) continue;
          const re = /https?:\/\/[^\s"'<>\\`]+/g;
          let m;
          let guard = 0;
          while ((m = re.exec(txt)) && guard++ < 200) push(m[0]);
          // ★ 内联脚本里的**相对**跳转端点也要抠：站点常把下载入口写成
          //   fetch("/go/event?type=download&t=…") 或 a.href='/go/event?…'，
          //   相对路径不会被上面的 https?:// 正则捞到，按钮又是 <button> 时 DOM 里也没有 href，
          //   于是只剩「点击」一条路。
          const reRel = /['"](\/(?:go|goto|jump|redirect|redir|out|link|click|event|transfer)\/[^'"\s<>]{0,300})['"]/g;
          let m2;
          let guard2 = 0;
          while ((m2 = reRel.exec(txt)) && guard2++ < 100) push(m2[1]);
        }
      } catch (e) {}
    } catch (e) { return 0; }

    if (!out.length) return 0;
    env.send({
      type: 'sf-learn-payload',
      pageHost: env.hostname(),
      items: out
    });
    return out.length;
  }

  function cancel() {
    if (timer) { stop(timer); timer = null; }
  }

  return {
    schedule: schedule,
    run: run,
    cancel: cancel,
    // 测试用
    lastAt: function () { return lastAt; }
  };
}
