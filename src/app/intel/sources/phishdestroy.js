/*
 * src/app/intel/sources/phishdestroy.js —— PhishDestroy 本地钓鱼名单（第 5.5 步）
 *
 * 与 OpenPhish 结构几乎一样，但**刻意不共用工厂**（C-0：同层兄弟不互相依赖）。
 * 差异是三处真实的、会各自演进的东西：
 *   · 落盘形态：14 万行压成「每行一个域名的字符串」（数组会多花一倍配额与序列化开销）
 *   · 超时：3.5MB / 14 万行，放宽到 40s
 *   · 失败文案：设置页按源显示，不能混用
 * 合并成一个带 8 个开关的通用工厂，等于把这些差异藏进参数里 —— 以后改一个源的超时
 * 要先去读工厂，这正是「改 A 必须记得改 B」。
 */
import { parseDomainLines } from '../../../domain/intel/feed-parse.js';
import { domainHit } from '../../../domain/intel/domain-hit.js';

// 数据源：phishdestroy/destroylist 的 primary_active/domains.txt —— 约 14 万条「裸域名」，逐行一条，
//   文件头部有 2 行 # 注释。抓取顺序按需求排定：jsDelivr CDN → GitHub raw(domains.txt) → GitHub raw(list.txt)，
//   其后追加同内容的 jsDelivr 备用镜像与 GitHub 反代（与 OpenPhish 相同的可达性兜底策略）。
export const PD_FEED_SOURCES = [
  'https://cdn.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt',
  'https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt',
  'https://raw.githubusercontent.com/phishdestroy/destroylist/main/list.txt',
  'https://fastly.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt',
  'https://gcore.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt',
  'https://testingcf.jsdelivr.net/gh/phishdestroy/destroylist@main/rootlist/formats/primary_active/domains.txt',
  'https://gh-proxy.com/https://raw.githubusercontent.com/phishdestroy/destroylist/main/rootlist/formats/primary_active/domains.txt'
];
const LIST_KEY = 'sfPhishDestroyDomains';
const META_KEY = 'sfPhishDestroyMeta';
const TIMEOUT_MS = 40000;

export function createPhishDestroy(env) {
  const e = env;
  let domains = null;
  let meta = null;

  async function load() {
    try {
      const r = await new Promise(function (res) { e.storage.local.get({ [LIST_KEY]: '', [META_KEY]: null }, res); });
      const raw = typeof r[LIST_KEY] === 'string' ? r[LIST_KEY] : '';
      domains = new Set(raw ? raw.split('\n') : []);
      meta = r[META_KEY] || { updated: 0, count: domains.size, error: '' };
    } catch (err) {
      domains = new Set();
      meta = { updated: 0, count: 0, error: '' };
    }
    return domains;
  }

  async function fetchFeed() {
    const failures = [];
    for (const src of PD_FEED_SOURCES) {
      try {
        const ctrl = new e.AbortController();
        const to = e.setTimeout(function () { try { ctrl.abort(); } catch (_) {} }, TIMEOUT_MS);
        let res;
        try {
          res = await e.fetch(src, { method: 'GET', cache: 'no-store', signal: ctrl.signal, redirect: 'follow' });
        } finally {
          e.clearTimeout(to);
        }
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const text = await res.text();
        const arr = parseDomainLines(text);   // 同一解析器：# 注释行与非域名行自动丢弃
        if (arr.length === 0) throw new Error(e.t('内容非名单（无可解析域名）', 'Not a domain list (no domains could be parsed)'));
        const m = { updated: e.now(), count: arr.length, error: '', source: src };
        await new Promise(function (res2) {
          e.storage.local.set({
            [LIST_KEY]: arr.join('\n'),   // 压成字符串落盘，省配额
            [META_KEY]: m
          }, res2);
        });
        domains = new Set(arr);
        meta = m;
        return { ok: true, count: arr.length, source: src };
      } catch (err) {
        const host = (function () { try { return new URL(src).host; } catch (_) { return src; } })();
        failures.push(host + ': ' + ((err && err.message) || String(err)));
      }
    }
    const brief = failures.map(function (s) {
      return s.replace('Failed to fetch', e.t('网络不可达', 'Network unreachable'));
    }).join(e.t('；', '; '));
    const errMsg = brief || e.t('所有更新源均失败', 'All update sources failed');
    try {
      meta = { updated: e.now(), count: (domains ? domains.size : 0), error: errMsg };
      await new Promise(function (res) { e.storage.local.set({ [META_KEY]: meta }, res); });
    } catch (_) {}
    return { ok: false, error: errMsg, attempts: failures.length };
  }

  async function update(force) {
    const manual = force === true;
    const s = await e.getSettings();
    if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: 'master-off' };
    const pd = (s && s.phishdestroy) || {};
    if (!manual && !pd.enabled) return { ok: false, skipped: true, reason: 'list-off' };
    let last = (meta && meta.updated) || 0;
    if (!last) {
      const m = await new Promise(function (res) { e.storage.local.get({ [META_KEY]: { updated: 0 } }, res); });
      last = (m[META_KEY] && m[META_KEY].updated) || 0;
      if (!meta && m[META_KEY]) meta = m[META_KEY];
    }
    // 非强制：24 小时内已更新则跳过（每日自动更新即靠这条幂等约束，避免 SW 重启反复抓取）
    if (!manual && (e.now() - last) < 24 * 3600 * 1000) return { ok: true, skipped: true, count: (domains ? domains.size : 0) };
    const r = await fetchFeed();
    if (manual && r && typeof r === 'object') r.manual = true;
    return r;
  }

  function hit(host) { return domainHit(domains, host); }

  async function stat() {
    return { count: (domains ? domains.size : 0), updated: (meta && meta.updated) || 0 };
  }

  function release() { domains = null; meta = null; }

  function notify(r) {
    e.broadcast({ type: 'sf-phishdestroy-updated', result: (r || { ok: true }) });
  }

  return {
    id: 'phishdestroy',
    kind: 'domain',
    settingsKey: 'phishdestroy',
    notifyType: 'sf-phishdestroy-updated',
    load: load, update: update, hit: hit, stat: stat, release: release, notify: notify
  };
}
