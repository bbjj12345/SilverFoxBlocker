// >>> handler: intel
/*
 * src/app/handlers/intel.js —— 四条「情报查询」消息（5.12 第七组搬运）
 *
 * 为什么这四条在 background.js 里原本是四段散落、却被归成同一个 handler：
 *   它们都属于「页面在分析过程中向后台要一条外部事实」，但对端完全不同
 *   （备案库 / RDAP / 多家威胁情报 API / 银狐云端名单）。按 domain 猜搬运边界会
 *   把它们当成同一段，实际是四个互不相关的查询 —— 所以表里用 handler 而不是 domain 分组。
 *
 * 结果缓存的容量与 TTL 不在本文件：容器是 src/app/intel/result-cache.js，
 *   本文件只问「有没有新鲜的」，不关心多久算新鲜。
 *
 * 端口注入 —— 本文件零 import：
 *   getSettings()                          设置快照（总开关）
 *   stripWww(host) / regDomain(host)       域名归一（WWW_RE 与注册域算法由编排层注入）
 *   queryIcp(domain) / queryDomainAge(domain)
 *   providers                              THREAT_INTEL_PROVIDERS（provider 自带 query）
 *   looksEncrypted(key) / decryptKey(key)  可能为 null（对应旧实现的 typeof 检查）
 *   resultCache { get(host), put(host, r, e) }
 *   foxApiLookup(hostname)
 */
export function createIntelHandler(p) {
  return function handleIntelMsg(msg, sender, sendResponse) {
    if (!msg || !msg.type) return;

    if (msg.type === 'sf-icp-verify') {
      // 内容脚本仅在「确有核验价值」时才询问本页域名的权威备案状态
      if (!msg.hostname) {
        try { sendResponse({ queried: false, hasIcp: false }); } catch (e) {}
        return true;
      }
      const dom = p.regDomain(p.stripWww((msg.hostname || '').toLowerCase()));
      p.getSettings().then(function (settings) {
        // 总开关关闭 → 不发任何外部请求，调用方回退页面文本扫描
        if (settings.icpApiVerify === false) return { queried: false, hasIcp: false };
        return p.queryIcp(dom);
      }).then(function (r) {
        try { sendResponse(r || { queried: false, hasIcp: false }); } catch (e) {}
      }).catch(function () {
        try { sendResponse({ queried: false, hasIcp: false }); } catch (e) {}
      });
      return true;   // 异步回执
    }

    if (msg.type === 'sf-domain-age') {
      // 内容脚本在分析前询问本页域名的注册天数；异步返回 {days:number|null}
      const dom = p.regDomain(p.stripWww((msg.hostname || '').toLowerCase()));
      p.queryDomainAge(dom).then(function (days) {
        try { sendResponse({ days: (typeof days === 'number') ? days : null }); } catch (e) {}
      }).catch(function () {
        try { sendResponse({ days: null }); } catch (e) {}
      });
      return true;   // 异步回执
    }

    if (msg.type === 'sf-intel-query') {
      // 威胁情报查询：按设置中启用的 provider 查询当前域名，仅返回"判定为恶意"的结果
      // （满足"只显示判断为恶意的 API"），供内容脚本在网页顶部横幅展示。
      (async function () {
        try {
          const host = (msg.hostname || '').toLowerCase();
          const cached = p.resultCache.get(host);
          if (cached) {
            try { sendResponse({ enabled: true, results: cached.r, errors: cached.e || [] }); } catch (e) {}
            return;
          }
          const settings = await p.getSettings();
          const ti = settings.threatIntel || { enabled: false, providers: {} };
          if (!ti.enabled || !host) {
            try { sendResponse({ enabled: !!ti.enabled, results: [] }); } catch (e) {}
            return;
          }
          const providersCfg = ti.providers || {};
          const results = [];
          const errors = [];
          for (const prov of p.providers) {
            const cfg = providersCfg[prov.id];
            if (!cfg || !cfg.enabled) continue;
            // 需加密存储 Key 的情报源（VirusTotal / Google Safe Browsing）：先解密再传入 query，
            // 明文 Key 不出后台。兼容旧版：v1.6.1 及更早存下的 VT Key 是明文，此处暂按明文使用，
            // 用户打开一次设置页即自动迁移为密文（见 options.js 的 migrateVtPlainKey）。
            let key = cfg.apiKey || '';
            if (prov.encryptsKey && key) {
              if (p.looksEncrypted && p.looksEncrypted(key)) {
                try { key = await p.decryptKey(key); } catch (e) { key = ''; }
              }
              if (!key) {
                errors.push({ id: prov.id, name: prov.name, status: null, reason: 'decrypt', detail: 'API Key 密文无法解密（可能曾手动改动或被篡改），请到「规则与名单」重新填写。' });
                continue;
              }
            }
            try {
              const r = await prov.query(host, key, msg.url || '');
              if (r && r.malicious) {
                results.push({ id: prov.id, name: prov.name, hasScore: !!prov.hasScore, soft: !!r.soft, score: r.score, scoreMax: r.scoreMax, detail: r.detail, src: r.src, vtLevel: r.vtLevel || '', verdictText: r.verdictText || '', engines: Array.isArray(r.engines) ? r.engines : [], stale: !!r.stale, facts: Array.isArray(r.facts) ? r.facts : [], order: (prov.order || 0) });
              } else if (r && r.error) {
                errors.push({ id: prov.id, name: prov.name, status: (r.status || null), reason: (r.reason || 'unknown'), detail: (r.detail || '') });
              }
            } catch (e) {}
          }
          results.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
          p.resultCache.put(host, results, errors);
          try { sendResponse({ enabled: true, results: results, errors: errors }); } catch (e) {}
        } catch (e) {
          try { sendResponse({ enabled: false, results: [] }); } catch (e2) {}
        }
      })();
      return true;   // 异步回执
    }

    if (msg.type === 'sf-foxapi-lookup') {
      // 银狐防护云端名单（FoxAPI）。只回传结构化判定，**不触发任何横幅**；
      //   内容脚本把它并入本地评分。
      (async function () {
        try {
          const r = await p.foxApiLookup(msg.hostname || '');
          try { sendResponse(r); } catch (e) {}
        } catch (e) {
          try { sendResponse({ ok: false, reason: 'error' }); } catch (_) {}
        }
      })();
      return true;   // 异步回执
    }

    return;
  };
}
