/**
 * 载荷链接静态嗅探的落库（原 background.js 的 learnPayloadHosts）
 *
 * 内容脚本在「已判危」页面上扫出「按钮背后的地址」（直接指向对象存储的 .zip、
 *   或 /download、/dsluc 这类分发页），这里做最后一道校验再记账：
 *   · 可信下载源 / 官方域名 / 用户白名单 → 不记
 *   · 与落地页同注册域 → 不记（那是页面自己，交给页面级判定处理）
 *   · 共享对象存储 → 只记桶级主机名，否则会把整个平台拉黑
 * 不产生任何网络请求：地址本来就在页面里，扩展只是把它记下来。
 *
 * 与 learn 的差异（真实差异，不是遗漏）：这里不做 fetch 跟随，只在 token 能解出时替换目标；
 *   也不更新已有条目的 from（来源页就是当前页，逐条覆盖没有意义）。
 *
 * 端口注入，零 import。
 */

/**
 * @param {{
 *   store: { load: Function, prune: Function, save: Function, upsert: Function },
 *   isProtected: (host: string, settings: object) => boolean,
 *   getSettings: () => Promise<object>,
 *   decodeTarget: (url: string, fromReg: string) => any,
 *   looksRedirect: (url: string) => boolean,
 *   keyFor: (host: string) => string,
 *   regDomain: (host: string) => string,
 *   fileOfUrl: (url: string) => string,
 *   learnLog: (kind: string, url: string, host: string, note: string) => void
 * }} p
 */
export function createSniffer(p) {
  const store = p.store;
  const learnLog = p.learnLog || function () {};
  const regDomain = p.regDomain;
  const keyFor = p.keyFor;

  function learnPayloadHosts(msg) {
    return Promise.all([store.load(), p.getSettings()]).then(function (arr) {
      const settings = arr[1];
      const pageHost = String((msg && msg.pageHost) || '').toLowerCase().replace(/:\d+$/, '');
      const pageReg = regDomain(pageHost);
      const learned = [];
      const items = (msg && msg.items) || [];

      for (let i = 0; i < items.length && i < 16; i++) {
        const it = items[i] || {};
        const url = String(it.url || '');
        if (!/^https?:/i.test(url)) continue;

        // DOM 上抓到的也可能只是同源跳转端点，先从 token 解出真实目标
        let urlEff = url;
        if (p.looksRedirect(url)) {
          const d = p.decodeTarget(url, pageReg);
          if (d) urlEff = d.url;
        }

        let host = '';
        try { host = new URL(urlEff).hostname.toLowerCase(); } catch (e) { continue; }
        if (!host) continue;

        // 嗅探这条路径以前完全不写诊断日志，所以「页面加载时到底扫到了什么」在
        // sf_dl_learn_log 里看不到。现在每个分支都留痕（含 urlEff，能看出是否走了 token 解码）。
        if (p.isProtected(host, settings)) { learnLog('skip', url, host, '嗅探：受保护域名'); continue; }
        const reg = regDomain(host);
        if (!reg) continue;
        if (pageReg && reg === pageReg) { learnLog('skip', url, host, '嗅探：同注册域，非载荷'); continue; }
        const key = keyFor(host);
        if (!key) { learnLog('skip', url, host, '嗅探：记账键过宽'); continue; }

        const isNew = store.upsert(key, {
          sample: p.fileOfUrl(urlEff) || '',
          from: pageHost,
          via: 'sniff'
        }, { updateFrom: false });

        if (isNew) {
          learned.push(key);
          learnLog('add', urlEff, host, urlEff === url ? '嗅探：新增' : '嗅探：从 token 解出后新增');
        } else {
          learnLog('add', urlEff, host, '嗅探：已存在，计数 +1');
        }
      }

      if (learned.length) { store.prune(); store.save(); }
      return learned;
    }).catch(function () { return []; });
  }

  return { learnPayloadHosts: learnPayloadHosts };
}
