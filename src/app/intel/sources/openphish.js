/*
 * src/app/intel/sources/openphish.js —— OpenPhish 本地钓鱼名单（第 5.5 步）
 *
 * 从 background.js 原文搬迁，只把宿主能力换成 env 端口：
 *   PF.storage.local → env.storage.local，fetch → env.fetch，AbortController / 定时器 /
 *   Date.now / getSettings / sfBroadcast / sfErrText 同理。
 * 判定与抓取规则一行未改（差分 tools/diff-intel-sources.js 对着 .bak 原文跑同一组用例）。
 *
 * 契约（四个源一致，见 registry.js 的 assertSource）：
 *   { id, kind, settingsKey, notifyType, load(), update(force), hit(host), stat(), release(), notify(r) }
 */
import { parseDomainLines } from '../../../domain/intel/feed-parse.js';
import { domainHit } from '../../../domain/intel/domain-hit.js';

// OpenPhish 免费公开钓鱼 feed：openphish.com/feed.txt 会 302 跳转到 GitHub raw，
// 而该跳转响应无 CORS 头，扩展 service worker 的 fetch 跨域重定向会被拦（报 Failed to fetch）。
// 故直接拉取「最终内容源」，并按「jsDelivr 镜像(中国可达性最好) → GitHub raw → openphish 官方(兜底)」顺序尝试，
// 任一成功即采用，最大化在受限网络下也能更新成功。
// 中国大陆网络常无法解析 cdn.jsdelivr.net / raw.githubusercontent.com（DNS 污染/封锁）。
// 故优先使用 jsDelivr 的备用域名（fastly / gcore / testingcf，实测均返回真实 feed 且带 CORS *），
// 再退到 GitHub 反代(gh-proxy.com)，最后才用原域名与 openphish 官方源兜底；任一成功即采用。
export const OPENPHISH_FEED_SOURCES = [
  'https://fastly.jsdelivr.net/gh/openphish/public_feed@main/feed.txt',
  'https://gcore.jsdelivr.net/gh/openphish/public_feed@main/feed.txt',
  'https://testingcf.jsdelivr.net/gh/openphish/public_feed@main/feed.txt',
  'https://gh-proxy.com/https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt',
  'https://cdn.jsdelivr.net/gh/openphish/public_feed@main/feed.txt',
  'https://raw.githubusercontent.com/openphish/public_feed/refs/heads/main/feed.txt',
  'https://openphish.com/feed.txt'
];

const LIST_KEY = 'sfOpenPhishDomains';   // storage.local: string[]（已 lowercased 的域名）
const META_KEY = 'sfOpenPhishMeta';      // storage.local: { updated, count, error }
const TIMEOUT_MS = 15000;

export function createOpenPhish(env) {
  const e = env;
  let domains = null;   // 内存缓存 Set，加速页面访问时的本地比对
  let meta = null;      // 内存缓存 meta（避免每次导航都读一次 storage.local）

  async function load() {
    try {
      const r = await new Promise(function (res) {
        e.storage.local.get({ [LIST_KEY]: [], [META_KEY]: null }, res);
      });
      domains = new Set((r[LIST_KEY] || []).map(function (d) { return String(d).toLowerCase(); }));
      meta = r[META_KEY] || { updated: 0, count: domains.size, error: '' };
    } catch (err) {
      domains = new Set();
      meta = { updated: 0, count: 0, error: '' };
    }
    return domains;
  }

  async function fetchFeed() {
    const failures = [];
    for (const src of OPENPHISH_FEED_SOURCES) {
      try {
        // 加超时，避免单个源访问慢/被拦截时 fetch 无限挂起（曾导致后台 SW 被回收、消息端口关闭）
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
        const arr = parseDomainLines(text);
        if (arr.length === 0) throw new Error(e.t('内容非 feed（无可解析域名）', 'Not a feed (no domains could be parsed)'));
        const m = { updated: e.now(), count: arr.length, error: '', source: src };
        await new Promise(function (res2) {
          e.storage.local.set({ [LIST_KEY]: arr, [META_KEY]: m }, res2);
        });
        domains = new Set(arr);
        meta = m;
        return { ok: true, count: arr.length, source: src };
      } catch (err) {
        // 记录每个源的失败原因（便于设置页定位：网络被拦 / 404 / 非 feed 等）
        const host = (function () { try { return new URL(src).host; } catch (_) { return src; } })();
        failures.push(host + ': ' + ((err && err.message) || String(err)));
      }
    }
    // 全部源失败：把逐源原因拼成可读提示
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

  /**
   * ★ 2026-11-26：手动「立即更新」= 无条件强制更新（force === true）。
   *   背景：社区名单的自动更新有两条时间护栏（24 小时内已更新跳过、失败后 30 分钟再试），
   *   以前 force 只跳过这两条，但**总开关 / 名单子开关未开启时仍会直接 skipped**——
   *   于是「长期关着总开关 → 打开开关（还没点保存）→ 立刻点立即更新」会被判成
   *   「master-off」，设置页又把它显示成「24 小时内已更新」，用户只能干等次日自动更新。
   *   现在：只要 force，时间护栏、总开关、名单子开关一律不看，真的去抓一次；
   *   命中判定那边仍受 communityListsOn() 约束，所以总开关确实关着时不会因此误拦。
   */
  async function update(force) {
    const manual = force === true;   // 手动「立即更新」：跳过下面所有护栏
    const s = await e.getSettings();
    if (!manual && !(s && s.communityLists && s.communityLists.enabled)) return { ok: false, skipped: true, reason: 'master-off' };
    const op = (s && s.openphish) || {};
    if (!manual && !op.enabled) return { ok: false, skipped: true, reason: 'list-off' };
    let last = (meta && meta.updated) || 0;
    if (!last) {
      const m = await new Promise(function (res) { e.storage.local.get({ [META_KEY]: { updated: 0 } }, res); });
      last = (m[META_KEY] && m[META_KEY].updated) || 0;
      if (!meta && m[META_KEY]) meta = m[META_KEY];
    }
    // 非强制更新：24 小时内已更新则跳过，避免频繁请求（手动点击永不受此限）
    if (!manual && (e.now() - last) < 24 * 3600 * 1000) return { ok: true, skipped: true, count: (domains ? domains.size : 0) };
    const r = await fetchFeed();
    if (manual && r && typeof r === 'object') r.manual = true;
    return r;
  }

  function hit(host) { return domainHit(domains, host); }

  async function stat() {
    return { count: (domains ? domains.size : 0), updated: (meta && meta.updated) || 0 };
  }

  /** 关掉总开关时立刻释放常驻内存，不必等 SW 被回收。 */
  function release() { domains = null; meta = null; }

  /** 单向推送结果给设置页（无长连接，不受 MV3 SW 回收影响）；结果同时已写入 storage.local。 */
  function notify(r) {
    e.broadcast({ type: 'sf-openphish-updated', result: (r || { ok: true }) });
  }

  return {
    id: 'openphish',
    kind: 'domain',
    settingsKey: 'openphish',
    notifyType: 'sf-openphish-updated',
    load: load, update: update, hit: hit, stat: stat, release: release, notify: notify
  };
}
