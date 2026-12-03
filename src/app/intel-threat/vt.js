/*
 * src/app/intel-threat/vt.js —— VirusTotal 查询（编排 + 文案）
 *
 * VT 对「域名」与「网址(URL)」分开统计：钓鱼站常在 URL 端点被标红而域名端点仍为空，
 * 所以这里并行查两个端点，任一被标红即判恶意。
 *
 * 分工（ADR-1）：逐引擎分级与档位判定在 src/domain/intel-threat/vt-engines.js（只产
 * level + hits）；三档结论句在这里按语言现拼 —— 领域层不出句子。
 *
 * 端口注入：fetch / t / urlIdOf / classifyEngines。
 */
export function createVtProvider(env) {
  const doFetch = env.fetch;
  const t = env.t;
  const urlIdOf = env.urlIdOf;
  const classifyEngines = env.classifyEngines;

  /* 结论句：按领域层给出的档位与分档计数拼句子（与旧 vtClassifyEngines 的文案逐字一致） */
  function vtVerdictText(cls) {
    const hits = cls.hits;
    const fmt = function (a) {
      if (!a.length) return '';
      const head = a.slice(0, 4).join(t('、', ', '));
      return a.length > 4 ? (head + t(' 等 ' + a.length + ' 个', ' and ' + a.length + ' in total')) : head;
    };
    const topHits = hits.top, secHits = hits.second, nicheHits = hits.niche, otherHits = hits.other;

    if (topHits.length >= 2) {
      return t('VirusTotal：请提高警惕（顶级引擎 ' + topHits.length + ' 个检出：' + fmt(topHits) + '）',
               'VirusTotal: be very careful — ' + topHits.length + ' top-tier engine(s) flagged it: ' + fmt(topHits));
    }
    if (topHits.length === 1 || secHits.length >= 3) {
      /* 该分支的括号里还要再列引擎，所以 why 的每一段也要双语 */
      const why = [];
      if (topHits.length === 1) why.push(t('顶级引擎检出：' + topHits[0], 'top-tier engine flagged it: ' + topHits[0]));
      if (secHits.length) {
        why.push(t('二级引擎 ' + secHits.length + ' 个检出' + (secHits.length <= 4 ? '：' + fmt(secHits) : ''),
                   secHits.length + ' second-tier engine(s) flagged it' + (secHits.length <= 4 ? ': ' + fmt(secHits) : '')));
      }
      return t('VirusTotal：请保持谨慎，不要点击来路不明的链接（' + why.join(t('；', '; ')) + '）',
               'VirusTotal: be cautious and do not click links from unknown sources (' + why.join('; ') + ')');
    }
    if (nicheHits.length) {
      return t('VirusTotal：可能是误报（仅 ' + nicheHits.length + ' 个小众引擎检出：' + fmt(nicheHits) + '）',
               'VirusTotal: likely a false positive (only ' + nicheHits.length + ' niche engine(s) flagged it: ' + fmt(nicheHits) + ')');
    }
    if (secHits.length) {
      return t('VirusTotal：可能是误报（仅 ' + secHits.length + ' 个二级引擎检出：' + fmt(secHits) + '）',
               'VirusTotal: likely a false positive (only ' + secHits.length + ' second-tier engine(s) flagged it: ' + fmt(secHits) + ')');
    }
    if (otherHits.length) {
      return t('VirusTotal：可能是误报（仅 ' + otherHits.length + ' 个未分级引擎检出：' + fmt(otherHits) + '）',
               'VirusTotal: likely a false positive (only ' + otherHits.length + ' unrated engine(s) flagged it: ' + fmt(otherHits) + ')');
    }
    return t('VirusTotal：可能是误报（检出引擎均不在分级名单内）',
             'VirusTotal: likely a false positive (none of the engines that flagged it are on the tier list)');
  }

  async function query(domain, apiKey, pageUrl) {
    if (!apiKey) return { error: true, reason: 'no_key' };
    const key = String(apiKey).trim();   // 去除复制粘贴可能带入的首尾空格
    if (!key) return { error: true, reason: 'no_key' };
    const headers = { 'x-apikey': key };

    const tasks = [
      doFetch('https://www.virustotal.com/api/v3/domains/' + encodeURIComponent(domain), { headers: headers })
    ];
    let urlId = null;
    if (pageUrl && /^https?:\/\//i.test(pageUrl)) {
      try { urlId = urlIdOf(pageUrl); } catch (e) { urlId = null; }
    }
    if (urlId) {
      tasks.push(doFetch('https://www.virustotal.com/api/v3/urls/' + encodeURIComponent(urlId), { headers: headers }));
    }

    const settled = await Promise.allSettled(tasks);
    const domRes = settled[0];
    const urlRes = settled[1];

    // 解析域名端点（attributes 里同时含 last_analysis_stats 与 last_analysis_results，
    // 后者是逐引擎判定，用于按「顶级/二级/小众引擎」分级——只留 stats 就无法分级）
    let domAttr = null, domErr = null;
    if (domRes && domRes.status === 'fulfilled') {
      const r = domRes.value;
      if (r.status === 401 || r.status === 403) return { error: true, status: r.status, reason: 'auth', detail: t('API Key 无效或权限不足', 'Invalid API key or insufficient permission') };
      if (!r.ok) domErr = { status: r.status };
      else { const j = await r.json().catch(function () { return null; }); domAttr = (j && j.data && j.data.attributes) || null; }
    } else { domErr = { status: 0, reason: 'network' }; }

    // 解析网址端点
    let urlAttr = null, urlErr = null;
    if (urlId && urlRes && urlRes.status === 'fulfilled') {
      const r = urlRes.value;
      if (r.status === 401 || r.status === 403) return { error: true, status: r.status, reason: 'auth', detail: t('API Key 无效或权限不足', 'Invalid API key or insufficient permission') };
      if (!r.ok) urlErr = { status: r.status };
      else { const j = await r.json().catch(function () { return null; }); urlAttr = (j && j.data && j.data.attributes) || null; }
    }
    const domStats = (domAttr && domAttr.last_analysis_stats) || null;
    const urlStats = (urlAttr && urlAttr.last_analysis_stats) || null;

    // 合并：优先采用被标红的来源（URL 或 域名）
    const flaggedOf = function (s) { if (!s) return 0; return (s.malicious || 0) + (s.suspicious || 0); };
    const totalOf = function (s) { if (!s) return 0; return (s.malicious || 0) + (s.suspicious || 0) + (s.harmless || 0) + (s.undetected || 0) + (s.timeout || 0); };
    const flaggedDom = flaggedOf(domStats), flaggedUrl = flaggedOf(urlStats);
    let stats = null, srcLabel = '', attr = null;
    if (flaggedUrl > 0) { stats = urlStats; attr = urlAttr; srcLabel = t('网址', 'URL'); }
    else if (flaggedDom > 0) { stats = domStats; attr = domAttr; srcLabel = t('域名', 'domain'); }

    if (stats) {
      const malicious = stats.malicious || 0;
      const suspicious = stats.suspicious || 0;
      const total = totalOf(stats) || 1;
      const flagged = malicious + suspicious;
      // 逐引擎分级：决定横幅走「可能是误报 / 请保持谨慎 / 请提高警惕」哪一档
      const cls = classifyEngines(attr && attr.last_analysis_results);
      const tierNote = cls
        ? t('（顶级 ' + cls.hits.top.length + ' / 二级 ' + cls.hits.second.length + ' / 小众 ' + cls.hits.niche.length + ' / 未分级 ' + cls.hits.other.length + '）',
            ' (top ' + cls.hits.top.length + ' / second ' + cls.hits.second.length + ' / niche ' + cls.hits.niche.length + ' / unrated ' + cls.hits.other.length + ')')
        : '';
      return {
        malicious: true,
        score: flagged,
        scoreMax: total,
        src: srcLabel,
        vtLevel: cls ? cls.level : '',
        verdictText: cls ? vtVerdictText(cls) : '',
        engines: (cls && Array.isArray(cls.engines)) ? cls.engines : [],
        detail: t(
          '来源=' + srcLabel + '，恶意 ' + malicious + ' / 可疑 ' + suspicious + ' / 共 ' + total + ' 个引擎，评分 ' + flagged + '/' + total + tierNote,
          'Source: ' + srcLabel + '; malicious ' + malicious + ' / suspicious ' + suspicious + ' of ' + total + ' engines; score ' + flagged + '/' + total + tierNote
        )
      };
    }

    // 两个端点都无标红：若任一端点鉴权失败(401/403)仍按错误上报，否则视为判安全
    const authErr = (domErr && (domErr.status === 401 || domErr.status === 403)) || (urlErr && (urlErr.status === 401 || urlErr.status === 403));
    if (authErr) return { error: true, status: 401, reason: 'auth', detail: t('API Key 无效或权限不足', 'Invalid API key or insufficient permission') };
    const httpErr = (domErr && domErr.status && domErr.status !== 200) || (urlErr && urlErr.status && urlErr.status !== 200);
    if (httpErr) return { error: true, status: (domErr && domErr.status) || (urlErr && urlErr.status) || 0, reason: 'http' };
    return { malicious: false };
  }

  return {
    id: 'virustotal',
    name: 'VirusTotal',
    hasScore: true,
    encryptsKey: true,        // Key 以 AES-GCM 密文落盘，查询前由 handler 解密（明文不出后台）
    query: query
  };
}
