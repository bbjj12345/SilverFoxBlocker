/**
 * 自动学习「下载黑名单」的统一入库入口（原 background.js 的 _dlLearn / _dlLearnCore /
 *   dlBlacklistAdd）
 *
 * 为什么要有统一入口：旧实现有四个入库点，只有 _resolverEnd 做了同域过滤，其余三处
 *   直接 parseHost(url) 入库 —— 于是把「落地页自己」学成了载荷域（实测 deepseek-nf.com
 *   反复被记，真正的 nb1d5v.com 一条都进不来，还把去重位占掉）。现在四条路径统一走 learn：
 *     ① 先从 token 解出真实目标（纯本地解码、不需要网络，两家浏览器都成立）；
 *     ② 解不出再看是不是跳转端点 → 跟随一次拿重定向终点；
 *     ③ 都不是 → 同注册域过滤后直接记账。
 *
 * 判定过程同时打到 console 与 storage.local，便于自检（选项页「存储」面板可查）。
 *
 * 端口注入（store / isProtected / getSettings / decodeTarget / looksRedirect /
 *   resolveByFetch / isFollowEnabled / regDomain / keyFor / log / now），零 import。
 */

/**
 * @param {{
 *   store: { load: Function, save: Function, prune: Function, upsert: Function },
 *   isProtected: (host: string, settings: object) => boolean,
 *   getSettings: () => Promise<object>,
 *   decodeTarget: (url: string, fromReg: string) => any,
 *   looksRedirect: (url: string) => boolean,
 *   resolveByFetch: (url: string) => Promise<string>,
 *   isFollowEnabled: () => boolean,
 *   regDomain: (host: string) => string,
 *   keyFor: (host: string) => string,
 *   learnLog: (kind: string, url: string, host: string, note: string) => void
 * }} p
 */
export function createLearner(p) {
  const store = p.store;
  const learnLog = p.learnLog || function () {};
  const regDomain = p.regDomain;
  const isFollowEnabled = p.isFollowEnabled || function () { return true; };

  /** 记一条（受保护域名 / 记账键过宽 → 不记）。公开：resolver 那条路径也用它 */
  function add(downloadHost, meta) {
    const h = (downloadHost || '').toLowerCase();
    if (!h) return;
    return Promise.all([store.load(), p.getSettings()]).then(function (arr) {
      const settings = arr[1];
      if (p.isProtected(h, settings)) return;
      // 共享对象存储按桶级记账，否则会连累整个平台
      const dom = p.keyFor(h);
      if (!dom) return;
      store.upsert(dom, {
        sample: (meta && meta.filename) ? String(meta.filename) : '',
        from: (meta && meta.from) ? String(meta.from) : '',
        via: (meta && meta.via) ? String(meta.via) : ''
      }, { updateFrom: true });
      store.prune();
      store.save();
    }).catch(function () {});
  }

  function core(url, meta) {
    const m = meta || {};
    const raw = String(url || '').trim();
    const fromHost = String(m.from || '').toLowerCase().replace(/:\d+$/, '');
    const fromReg = fromHost ? regDomain(fromHost) : '';

    if (!/^https?:/i.test(raw)) { learnLog('skip', raw, '', '非 http'); return Promise.resolve(''); }
    let host = '';
    try { host = new URL(raw).hostname.toLowerCase(); } catch (e) { return Promise.resolve(''); }

    // ① 先解 token（本地解码）：命中就直接记真实分发域
    const dec = p.decodeTarget(raw, fromReg);
    if (dec) {
      learnLog('decode', raw, dec.host, '从跳转端点解出真实分发域');
      return Promise.resolve(add(dec.host, { filename: m.filename || '', from: fromHost, via: 'goto-decode' }))
        .then(function () { return dec.host; });
    }

    // ② 是跳转端点 → 跟随一次拿重定向终点（受解析器跟随开关控制）
    if (p.looksRedirect(raw)) {
      if (!isFollowEnabled()) {
        learnLog('skip', raw, host, '跳转端点，且解析器跟随已关闭');
        return Promise.resolve('');
      }
      return p.resolveByFetch(raw).then(function (fh) {
        const fhReg = fh ? regDomain(fh) : '';
        if (!fh || !fhReg) { learnLog('skip', raw, '', '跟随跳转未取到地址'); return ''; }
        if (fromReg && fhReg === fromReg) { learnLog('skip', raw, fh, '跟随跳转仍落在同注册域'); return ''; }
        learnLog('fetch', raw, fh, '跟随跳转取到真实分发域');
        return Promise.resolve(add(fh, { filename: m.filename || '', from: fromHost, via: 'fetch-resolve' }))
          .then(function () { return fh; });
      });
    }

    // ③ 与来源页同注册域 → 页面自己，不是载荷
    const reg = regDomain(host);
    if (fromReg && reg === fromReg) { learnLog('skip', raw, host, '同注册域，非载荷'); return Promise.resolve(''); }
    learnLog('add', raw, host, m.filename ? '文件名 ' + String(m.filename).slice(0, 60) : '');
    return Promise.resolve(add(host, { filename: m.filename || '', from: fromHost, via: m.via || '' }))
      .then(function () { return host; });
  }

  /**
   * 外层兜底：调用方都是 `try { learn(…) } catch (e) {}`，内部一旦抛异常就被静默吞掉，
   *   外部表现是「黑名单没变、sf_dl_learn_log 也没有新条目」，无从判断。
   *   任何异常都落一条 kind:'error' 的记录，并把 message 写进去。
   */
  function learn(url, meta) {
    try { return core(url, meta); }
    catch (e) {
      learnLog('error', url, '', '内部异常 ' + String((e && e.message) || e));
      return Promise.resolve('');
    }
  }

  return { learn: learn, add: add };
}
