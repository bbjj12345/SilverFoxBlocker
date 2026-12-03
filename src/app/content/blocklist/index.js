/*
 * src/app/content/blocklist/index.js —— 把域名写进「自定义恶意域名黑名单」
 *
 * 背景：银狐是「落地页 + 复用载荷域名」两段式，只拉黑落地页对下一次投递几乎无用；
 * 所以「加入黑名单」会连同本页指向的第三方下载域名一起写（由用户在确认页里逐条勾选）。
 *
 * 三步，都在这里：
 *   collectThirdPartyDownloadHosts()  扫页面找像下载物的外链，按注册域去重，上限 8 条
 *   addHosts(hosts, onDone)           一批写入 customBadDomains（已存在的跳过）
 *   addCurrentHost(onDone)            只写当前页主机名
 *
 * 写入落点是 SFListStore（storage.local 为准，sync 镜像），与设置页那个文本框同一份数据；
 * store 缺失时退回直接写 storage.sync（老路径，保留作降级）。
 *
 * **UI 不在这里**：确认页、按钮文案、toast 全在编排层（content/main.js）。
 * 本模块只回答「写了没有 / 写进去哪些」，因为「怎么写页面」和「怎么落盘」是两个变更原因。
 *
 * 端口（零 import；注册域算法从 domain 层注入，与后台 ICP/RDAP 同一份实现）：
 *   loc              location
 *   queryAll(sel)    在 document 上按选择器取元素（NATIVE.qsAll 包装）
 *   classifyLink(u)  链接分类（SF.classifyLink）
 *   elementText(el)  元素文案（dl-entry 的 elementText）
 *   downloadTexts    「像下载」的词表（dl-entry 的 DOWNLOAD_TEXT）
 *   registrableDomain(host)  eTLD+1（domain/net/host.js）
 *   getStore()       取 SFListStore（可为 null → 退回 sync）。用函数而不是值：每次调用时求值
 *   sync             storage.sync 端口（store 为 null 时的降级路径）
 *   isHostBlacklisted(host, list)  「这个域是否已在名单里」的判定（编排层注入，与例外矩阵同源）
 *   t(zh, en)        双语拼接
 */
export function createBlocklist(env) {
  const loc = env.loc;
  const queryAll = env.queryAll;
  const classifyLink = env.classifyLink || function () { return ''; };
  const elementText = env.elementText || function () { return ''; };
  const downloadTexts = env.downloadTexts || [];
  const registrableDomain = env.registrableDomain;
  // ★ store 必须**每次调用时**求值：旧实现写在函数体里，SFListStore 缺失时才退回 sync。
  //   改成装配期取值会把「测试里晚注入 SFListStore」这条路径永久钉死成降级路径。
  const getStore = env.getStore || function () { return env.store || null; };
  const sync = env.sync;
  const isHostBlacklisted = env.isHostBlacklisted || function () { return false; };
  const t = env.t || function (zh) { return zh; };

  // 名单最多一次收 8 条：宁可少收也不乱收 —— 每一条都会由用户在确认页里再勾一次。
  const MAX_COLLECT = 8;
  const RX_FILE = /\.(exe|msi|zip|rar|7z|iso|img|apk|bat|cmd|scr|vbs|jar|dmg|pkg|tar|gz)(\?|#|$)/i;

  function readList(cb) {
    const s = getStore();
    if (s) return s.read(cb);
    sync.get({ customBadDomains: [] }, cb);
  }

  function writeList(obj, cb) {
    const s = getStore();
    if (s) return s.write(obj, cb);
    sync.set(obj, cb);
  }

  /**
   * 收集「本页指向的第三方下载域名」：只收像下载物的链接
   * （扩展名直链 / 分类判为 exec·archive·cloud / 链接文本含下载词），
   * 且必须是**另一个注册域**（拉黑本页自己的域没有额外价值，确认页里本来就会加）。
   */
  function collectThirdPartyDownloadHosts() {
    const pageReg = registrableDomain(loc.hostname);
    const found = new Map();  // 注册域 -> 示例 URL

    const add = function (raw, el) {
      if (!raw) return;
      let abs = '';
      try { abs = new URL(String(raw).trim(), loc.href).href; } catch (e) { return; }
      if (!/^https?:/i.test(abs)) return;
      let host = '';
      try { host = new URL(abs).hostname.toLowerCase(); } catch (e) { return; }
      const reg = registrableDomain(host);
      if (!reg || reg === pageReg) return;
      if (found.size >= MAX_COLLECT || found.has(reg)) return;
      let kind = '';
      try { kind = classifyLink(abs); } catch (e) {}
      const byName = RX_FILE.test(abs);
      const byKind = (kind === 'exec' || kind === 'archive' || kind === 'cloud');
      let byText = false;
      try {
        const txt = elementText(el || {});
        byText = !!(txt && downloadTexts.some(function (k) { return txt.indexOf(k) !== -1; }));
      } catch (e) {}
      if (!byName && !byKind && !byText) return;
      found.set(reg, abs);
    };

    try {
      const els = queryAll('a[href],a[data-sf-original-href],[data-url],[data-href],[data-download]');
      for (let i = 0; i < els.length; i++) {
        const el = els[i];
        if (!el || !el.getAttribute) continue;
        add(el.getAttribute('data-sf-original-href'), el);
        add(el.getAttribute('href'), el);
        add(el.getAttribute('data-url'), el);
        add(el.getAttribute('data-href'), el);
        add(el.getAttribute('data-download'), el);
      }
    } catch (e) {}
    return Array.from(found.keys());
  }

  /**
   * 写名单：一批写入，已存在的跳过。
   * onDone(ok, addedList) —— addedList 是**实际新加**的，空数组表示「全都在名单里了」。
   */
  function addHosts(hosts, onDone) {
    const list = (Array.isArray(hosts) ? hosts : [hosts])
      .map(function (h) { return String(h || '').toLowerCase().replace(/^www\./, '').trim(); })
      .filter(Boolean);
    if (!list.length) { if (onDone) onDone(false, []); return; }
    try {
      readList(function (s) {
        try {
          const arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
          const added = [];
          list.forEach(function (h) {
            if (!isHostBlacklisted(h, arr)) { arr.push(h); added.push(h); }
          });
          if (!added.length) { if (onDone) onDone(true, []); return; }
          writeList({ customBadDomains: arr }, function (err) {
            if (onDone) onDone(!err, err ? [] : added);
          });
        } catch (e) { if (onDone) onDone(false, []); }
      });
    } catch (e) { if (onDone) onDone(false, []); }
  }

  /**
   * 只把当前页主机名写进去。
   * onDone(ok, msg) —— msg 是要给用户看的一句话，由编排层决定怎么显示（toast / 按钮文案）。
   */
  function addCurrentHost(onDone) {
    const host = String(loc.hostname || '').toLowerCase().replace(/^www\./, '');
    if (!host) return;
    try {
      readList(function (s) {
        try {
          const arr = Array.isArray(s && s.customBadDomains) ? s.customBadDomains.slice() : [];
          if (!isHostBlacklisted(host, arr)) arr.push(host);
          writeList({ customBadDomains: arr }, function (err) {
            if (err) {
              if (onDone) onDone(false, t('加入自定义恶意域名黑名单失败：', 'Failed to add to the custom malicious-domain blocklist: ') + (err.message || err));
              return;
            }
            // 成功提示旧实现只有中文（失败提示才有双语），这里照旧 —— 改文案是另一件事，
            // 不做在搬迁里（否则差分一比对就能看出差异，却说不清是谁改的）。
            if (onDone) onDone(true, '已加入自定义恶意域名黑名单：' + host);
          });
        } catch (e) {
          if (onDone) onDone(false, t('加入自定义恶意域名黑名单失败', 'Failed to add to the custom malicious-domain blocklist'));
        }
      });
    } catch (e) {
      if (onDone) onDone(false, t('加入自定义恶意域名黑名单失败', 'Failed to add to the custom malicious-domain blocklist'));
    }
  }

  return {
    collectThirdPartyDownloadHosts: collectThirdPartyDownloadHosts,
    addHosts: addHosts,
    addCurrentHost: addCurrentHost,
    MAX_COLLECT: MAX_COLLECT
  };
}
