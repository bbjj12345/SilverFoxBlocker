/*
 * src/app/intel-threat/netapi.js —— NetAPI（netapi.com，免费方法无需 Key）查询
 *
 * 判定标准（2026-11 细化）：
 *   listed_now=true（24h 内在列）= 当前失陷，判为 malicious 并提示「请谨慎」；
 *   listed_ever 仅为历史记录：不判「当前恶意」，但最近一次记录在 1 年内时以「历史记录」
 *   口径轻提示一次（超过 1 年的旧记录噪音太大，直接忽略，避免耽误用户）。
 *
 * 文案红线：NetAPI 官方明确说明「域名在列不代表持有者存在恶意意图」，很多站点是在
 * 不知情的情况下被入侵托管了钓鱼页，所以一律用「可能为被入侵的受害者站点」等限定措辞，
 * 绝不断言「该网站是恶意的」。
 *
 * 端口注入：fetch / t / fmtIntelDate / netapiReasonLabel / now。
 */
import { netapiReasonLabel as labelOf } from './fields.js';

export function createNetapiProvider(env) {
  const doFetch = env.fetch;
  const t = env.t;
  const fmtIntelDate = env.fmtIntelDate;
  const now = env.now || function () { return Date.now(); };
  const reasonLabel = env.netapiReasonLabel || labelOf;

  async function query(domain, apiKey, pageUrl) {
    let res;
    try {
      res = await doFetch('https://netapi.com/api-json/?method=compromised-check&value=' + encodeURIComponent(domain));
    } catch (e) {
      return { error: true, reason: 'network', detail: String((e && e.message) || e) };
    }
    if (!res.ok) {
      if (res.status === 429) return { error: true, status: 429, reason: 'ratelimit' };
      return { error: true, status: res.status, reason: 'http' };
    }
    let j = null;
    try { j = await res.json(); } catch (e) { return { error: true, reason: 'json' }; }
    if (j && j.error) {
      return { error: true, reason: 'api', detail: (j.error && j.error.message) || t('NetAPI 查询错误', 'NetAPI query error') };
    }
    if (!j) return { malicious: false };

    const listedNow = j.listed_now === true;
    const listedEver = j.listed_ever === true;
    if (!listedNow && !listedEver) return { malicious: false };

    const firstStr = fmtIntelDate(j.first_seen);
    const lastStr = fmtIntelDate(j.last_seen);
    const reasonRaw = String(j.block_reason || '').trim();
    const reasonZh = reasonLabel(reasonRaw, t);
    const matched = String(j.matched_value || '').trim();

    const facts = [
      t('数据来源：NetAPI（compromised-check）', 'Source: NetAPI (compromised-check)'),
      t('监控状态：' + (listedNow ? '当前在列（24 小时内被报告）' : '仅历史记录（当前未在列表中）'),
        'Watchlist status: ' + (listedNow ? 'currently listed (reported within 24h)' : 'history only (not listed now)')),
      firstStr ? t('首次记录：' + firstStr, 'First seen: ' + firstStr) : '',
      lastStr ? t('最近记录：' + lastStr, 'Last seen: ' + lastStr) : '',
      reasonRaw ? t('来源标签：' + reasonZh + (reasonZh !== reasonRaw ? '（' + reasonRaw + '）' : ''),
                    'Source label: ' + reasonZh + (reasonZh !== reasonRaw ? ' (' + reasonRaw + ')' : '')) : '',
      (matched && matched.toLowerCase() !== String(domain || '').toLowerCase())
        ? t('匹配值：' + matched, 'Matched value: ' + matched) : '',
      t('说明：域名出现在失陷名单中，可能是站点被入侵后被动托管了恶意内容，不代表持有者存在恶意意图',
        'Note: the domain appears on a compromise list; the site may be hosting malicious content after being hacked, which does not imply malicious intent by its owner')
    ].filter(Boolean);

    if (listedNow) {
      return {
        malicious: true,
        active: true,
        stale: false,
        verdictText: t('NetAPI：该域名近期（24 小时内）出现在威胁情报监控列表中，可能为被入侵的受害者站点，请谨慎',
                       'NetAPI: this domain appeared on the threat-intel watchlist within the last 24 hours — it may be a compromised victim site, treat it with caution'),
        detail: t(
          '当前在列' + (reasonZh ? '，来源标签：' + reasonZh : '') + (lastStr ? '，最近记录 ' + lastStr : ''),
          'Currently listed' + (reasonZh ? '; source label: ' + reasonZh : '') + (lastStr ? '; last seen ' + lastStr : '')
        ),
        facts: facts
      };
    }

    // 仅历史记录：最近一次在 1 年内才提示
    const ts = Date.parse(String(j.last_seen || '')) || Date.parse(String(j.first_seen || ''));
    const withinYear = isFinite(ts) && (now() - ts) < 365 * 24 * 3600 * 1000;
    if (!withinYear) return { malicious: false };
    return {
      malicious: true,
      active: false,
      stale: true,
      verdictText: t('NetAPI：该域名有历史失陷记录（最近一次 ' + (lastStr || '未知日期') + '），当前未在监控列表中，仅供参考',
                     'NetAPI: this domain has a past compromise record (last seen ' + (lastStr || 'on an unknown date') + ') but is not on the watchlist now — for reference only'),
      detail: t(
        '仅历史记录，当前未在列' + (reasonZh ? '，来源标签：' + reasonZh : ''),
        'History only; not listed now' + (reasonZh ? '; source label: ' + reasonZh : '')
      ),
      facts: facts
    };
  }

  return {
    id: 'netapi',
    name: 'NetAPI',
    hasScore: false,
    order: 2,
    query: query
  };
}
