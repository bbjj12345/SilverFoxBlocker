/*
 * src/app/intel-threat/gsb.js —— Google Safe Browsing（v4 Lookup API，需自有 Key）
 *
 * 说明：GSB v4 Lookup 已被官方标记为「已淘汰（deprecated）」，推荐迁移到 Web Risk。
 * 此处仅用于「疑似」提示，绝不断言「该网站不安全」—— 横幅措辞必须带「疑似 / 可能」。
 *
 * Key 以密文存储，调用前由 handler 解密（encryptsKey 标记），明文不出后台。
 * 400 多为 Key 无效 / 请求格式错，403 为权限或配额耗尽，两者都按 auth 上报（设置页要提示换 Key）。
 *
 * 端口注入：fetch / t。
 */
export function createGsbProvider(env) {
  const doFetch = env.fetch;
  const t = env.t;

  async function query(domain, apiKey, pageUrl) {
    if (!apiKey) return { error: true, reason: 'no_key' };
    const key = String(apiKey).trim();
    if (!key) return { error: true, reason: 'no_key' };
    // 优先用完整页面 URL（GSB 对 URL 做归一化匹配，最贴近真实命中）；无 URL 时回退到 http://domain/
    const targetUrl = (pageUrl && /^https?:\/\//i.test(pageUrl)) ? pageUrl : ('http://' + domain + '/');
    const url = 'https://safebrowsing.googleapis.com/v4/threatMatches:find?key=' + encodeURIComponent(key);
    const body = {
      client: { clientId: 'silverfoxblocker', clientVersion: '1.0.6' },
      threatInfo: {
        threatTypes: ['MALWARE', 'SOCIAL_ENGINEERING', 'UNWANTED_SOFTWARE', 'POTENTIALLY_HARMFUL_APPLICATION'],
        platformTypes: ['WINDOWS', 'ANY_PLATFORM'],
        threatEntryTypes: ['URL'],
        threatEntries: [{ url: targetUrl }]
      }
    };
    let res;
    try {
      res = await doFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
    } catch (e) {
      return { error: true, reason: 'network', detail: String((e && e.message) || e) };
    }
    if (!res.ok) {
      if (res.status === 400) return { error: true, status: 400, reason: 'auth', detail: t('API Key 无效或请求被拒（请检查 Google Cloud 控制台中该 Key 是否启用 Safe Browsing API 且未限制来源）',
                           'Invalid API key or request rejected (check that this key has the Safe Browsing API enabled in Google Cloud Console and is not restricted by origin)') };
      if (res.status === 403) return { error: true, status: 403, reason: 'auth', detail: t('API Key 权限不足或配额耗尽', 'API key lacks permission or the quota is exhausted') };
      return { error: true, status: res.status, reason: 'http' };
    }
    let j = null;
    try { j = await res.json(); } catch (e) { return { error: true, reason: 'json' }; }
    // matches 非空即视为「疑似命中」（v4 Lookup 已标记淘汰，仅作疑似提示，不做绝对断言）
    if (j && Array.isArray(j.matches) && j.matches.length > 0) {
      const types = j.matches.map(function (m) { return (m.threatType || '').toLowerCase(); }).filter(Boolean);
      const uniq = types.filter(function (x, i) { return types.indexOf(x) === i; });
      // 类型标签双语（[中文, English]），英文界面下不再回落到中文
      const labelMap = {
        'malware': ['恶意软件', 'Malware'],
        'social_engineering': ['钓鱼/社工', 'Phishing / social engineering'],
        'unwanted_software': ['潜在多余软件', 'Unwanted software'],
        'potentially_harmful_application': ['可能有害的程序', 'Potentially harmful application'],
        'api_abuse': ['API 滥用', 'API abuse']
      };
      const typeLabels = uniq.map(function (x) {
        const pair = labelMap[x];
        return pair ? t(pair[0], pair[1]) : x;
      });
      return {
        malicious: true,
        soft: true,   // 软判定：横幅必须用「疑似/可能」措辞，不断言「该网站不安全」
        detail: t(
          'Google 安全浏览疑似将其标记为存在风险（类型=' + (typeLabels.join('/') || '未知') + '）。此判定来自谷歌威胁情报库，仅供参考，不代表本扩展断言该网站已确认不安全。',
          'Google Safe Browsing appears to flag this as risky (type=' + (typeLabels.join('/') || 'unknown') + '). This comes from Google threat intelligence and is for reference only; it is not an assertion by this extension that the site is unsafe.'
        )
      };
    }
    return { malicious: false };
  }

  return {
    id: 'googlesafebrowsing',
    name: 'Google Safe Browsing',
    hasScore: false,
    order: 3,                 // 显示在 NetAPI(2) 下方
    encryptsKey: true,        // 提示 sf-intel-query handler 在调用前先解密 apiKey
    query: query
  };
}
