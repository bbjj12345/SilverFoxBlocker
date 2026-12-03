/*
 * src/app/intel-threat/urlhaus.js —— URLhaus（abuse.ch，无需 Key）查询
 *
 * 并行查询「主机」与「当前 URL」。判定标准（2026-11 细化）：
 * 只有存在**活跃证据**才判为当前恶意 ——
 *   · 精确 URL 命中且 url_status === 'online'；或
 *   · 主机在线恶意 URL 数（urls_online 或 urls 里 status=online 的条数）> 0。
 * 仅有历史记录（全部 offline）时降级为 stale：仍然提示「曾被标记」，但用「历史记录 /
 * 目前无活跃记录」的限定措辞，配色也降到琥珀档，避免把早已下线的旧记录说成「该网站是恶意的」。
 *
 * 端口注入：fetch / t / fmtIntelDate。
 */
import { urlhausThreatLabel } from './fields.js';

export function createUrlhausProvider(env) {
  const doFetch = env.fetch;
  const t = env.t;
  const fmtIntelDate = env.fmtIntelDate;

  async function query(domain, apiKey, pageUrl) {
    const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
    const tasks = [
      { kind: 'host', p: doFetch('https://urlhaus-api.abuse.ch/v1/host/', { method: 'POST', headers: headers, body: 'host=' + encodeURIComponent(domain) }) }
    ];
    if (pageUrl && /^https?:\/\//i.test(pageUrl)) {
      tasks.push({ kind: 'url', p: doFetch('https://urlhaus-api.abuse.ch/v1/url/', { method: 'POST', headers: headers, body: 'url=' + encodeURIComponent(pageUrl) }) });
    }
    const settled = await Promise.allSettled(tasks.map(function (x) { return x.p; }));
    let hostHit = null, urlHit = null;
    for (let i = 0; i < settled.length; i++) {
      const s = settled[i];
      if (!s || s.status !== 'fulfilled') continue;
      let j = null;
      try { j = await s.value.json(); } catch (e) { continue; }
      // query_status: "ok" 表示命中；"no_results"/"invalid_host" 等表示未命中
      if (!j || j.query_status !== 'ok') continue;
      if (tasks[i].kind === 'url') urlHit = j; else hostHit = j;
    }
    if (!hostHit && !urlHit) return { malicious: false };

    const threats = [];
    const addThreat = function (x) {
      const v = String(x || '').trim();
      if (v && threats.indexOf(v) < 0) threats.push(v);
    };
    const dates = [];
    let onlineCount = 0, offlineCount = 0, exactOnline = false, exactOffline = false;

    if (hostHit) {
      const list = Array.isArray(hostHit.urls) ? hostHit.urls : [];
      list.forEach(function (u) {
        if (!u) return;
        const st = String(u.url_status || '').toLowerCase();
        if (st === 'online') onlineCount++; else if (st) offlineCount++;
        addThreat(u.threat);
        if (u.date_added) dates.push(String(u.date_added));
      });
      // 接口可能只回传部分 url 明细，但汇总字段更准：取两者较大值
      const rep = Number(hostHit.urls_online);
      if (isFinite(rep) && rep > onlineCount) onlineCount = rep;
      const totalRep = Number(hostHit.url_count);
      if (isFinite(totalRep) && totalRep > onlineCount + offlineCount) offlineCount = totalRep - onlineCount;
      if (hostHit.firstseen) dates.push(String(hostHit.firstseen));
    }
    if (urlHit) {
      const st = String(urlHit.url_status || '').toLowerCase();
      if (st === 'online') exactOnline = true; else if (st) exactOffline = true;
      addThreat(urlHit.threat);
      if (urlHit.date_added) dates.push(String(urlHit.date_added));
    }

    const onlineTotal = onlineCount + (exactOnline && onlineCount === 0 ? 1 : 0);
    const active = onlineTotal > 0;
    const totalCount = onlineTotal + offlineCount;
    // ISO / "YYYY-MM-DD HH:MM:SS" 串的字典序即时间序，取最大即最近记录
    const recent = dates.slice().sort().slice(-1)[0] || '';
    const recentStr = fmtIntelDate(recent);
    const threatStr = threats.map(function (x) { return urlhausThreatLabel(x, t); }).filter(Boolean).join('、');
    // 明细与副行全部双语（2026-11-30 修：原实现只拼中文，英文界面下整块是中文）
    const targetLabel = (exactOnline || exactOffline)
      ? t('精确 URL', 'exact URL')
      : t('主机', 'host');

    const facts = [
      t('数据来源：URLhaus（abuse.ch）', 'Source: URLhaus (abuse.ch)'),
      t('查询目标：' + targetLabel, 'Queried target: ' + targetLabel),
      t('在线恶意 URL：' + onlineTotal + ' 条' + (exactOnline ? '（当前网址在列）' : ''),
        'Online malicious URLs: ' + onlineTotal + (exactOnline ? ' (current URL listed)' : '')),
      t('历史记录（已离线）：' + offlineCount + ' 条', 'History (offline): ' + offlineCount),
      t('威胁类型：' + (threatStr || '未标注'), 'Threat type: ' + (threatStr || 'unlabeled')),
      recentStr ? t('最近记录：' + recentStr, 'Last seen: ' + recentStr) : ''
    ].filter(Boolean);

    if (active) {
      return {
        malicious: true,
        active: true,
        stale: false,
        verdictText: t('URLhaus：当前存在活跃的恶意内容关联记录（在线 ' + onlineTotal + ' 条）',
                       'URLhaus: active records link this to malicious content (' + onlineTotal + ' online)'),
        detail: t(
          '在线 ' + onlineTotal + ' / 已离线 ' + offlineCount + ' 条' + (threatStr ? '，' + threatStr : '') + (recentStr ? '，最近 ' + recentStr : ''),
          onlineTotal + ' online / ' + offlineCount + ' offline' + (threatStr ? '; ' + threatStr : '') + (recentStr ? '; last seen ' + recentStr : '')
        ),
        facts: facts
      };
    }
    return {
      malicious: true,
      active: false,
      stale: true,          // 仅历史记录：内容脚本据此降级为琥珀配色 + 限定措辞
      verdictText: t('URLhaus：该地址曾被标记为恶意内容分发（最后记录于 ' + (recentStr || '未知日期') + '），目前无活跃记录，仅供参考',
                     'URLhaus: this address was once flagged for distributing malicious content (last seen ' + (recentStr || 'on an unknown date') + '); no active records now — for reference only'),
      detail: t(
        '仅历史记录 ' + (totalCount || 1) + ' 条（均已离线）' + (threatStr ? '，' + threatStr : ''),
        'History only: ' + (totalCount || 1) + ' record(s), all offline' + (threatStr ? '; ' + threatStr : '')
      ),
      facts: facts
    };
  }

  return {
    id: 'urlhaus',
    name: 'URLhaus',
    hasScore: false,
    order: 1,
    query: query
  };
}
