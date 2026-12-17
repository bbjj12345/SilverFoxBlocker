/*
 * src/app/background/msg-schema.js —— SF_* 消息 Schema 常量表（第 5 步 5.1）
 *
 * 「唯一真源」：后台与页面之间每一条消息都在这里登记一次。新增消息不进表，
 *   tools/test-msg-schema.js 会立刻拦住 —— 这样不会出现「三个监听器各认一半、
 *   加一条消息要记得改三处」的老问题。
 *
 * 字段：
 *   dir      'in'（页面/设置页 → 后台）| 'out'（后台 → 页面）
 *   async    该入站消息是否保持 sendResponse 通道（**实现里是否 return true**，不是「逻辑上是否异步」）。
 *            两者偶有出入（例如同步 respond 后仍 return true 更保险），以实现为准 ——
 *            tools/test-msg-schema.js 会逐分支核对这一条。
 *   domain   所属事件域（5.3 起按它把 handler 拆到编排器内部模块）
 *   handler  5.12 起新增：处理这条消息的**具体处理组**。domain 是「哪个域的事」，
 *            handler 是「哪段代码动手」—— 一个 domain 可能有多段（intel 现在是四段），
 *            拆分时按 handler 整段搬走，而不是按 domain 猜。
 *
 * 这张表**只是数据**：不含函数、不含宿主 API、不 import 任何模块。
 *   谁读它、怎么用，是 router.js 与编排层的事。
 */

/* 入站：background.js 里出现过的全部 `msg.type === '...'` 分支（37 条） */
export const INBOUND = [
  { type: 'SF_OPEN_TAB',             dir: 'in', async: true,  domain: 'tabs', handler: 'tabs' },
  { type: 'SF_CLOSE_RETURN',         dir: 'in', async: true,  domain: 'tabs', handler: 'tabs' },
  { type: 'SF_OPEN_OPTIONS_SECTION', dir: 'in', async: true,  domain: 'tabs', handler: 'tabs' },
  { type: 'SF_FETCH_RESCUE',         dir: 'in', async: true,  domain: 'rescue', handler: 'rescue' },
  { type: 'sf-icp-verify',           dir: 'in', async: true,  domain: 'intel', handler: 'intel' },
  { type: 'sf-dl-blacklist',         dir: 'in', async: true,  domain: 'dl-blacklist', handler: 'dl-blacklist' },
  { type: 'sf-dl-bl-list',           dir: 'in', async: true,  domain: 'dl-blacklist', handler: 'dl-blacklist' },
  { type: 'sf-dl-bl-remove',         dir: 'in', async: true,  domain: 'dl-blacklist', handler: 'dl-blacklist' },
  { type: 'sf-dl-bl-clear',          dir: 'in', async: true,  domain: 'dl-blacklist', handler: 'dl-blacklist' },
  { type: 'sf-domain-age',           dir: 'in', async: true,  domain: 'intel', handler: 'intel' },
  { type: 'sf-detected',             dir: 'in', async: false, domain: 'verdict', handler: 'verdict' },
  { type: 'sf-verdict',              dir: 'in', async: false, domain: 'verdict', handler: 'verdict' },
  { type: 'sf-check-chain',          dir: 'in', async: true,  domain: 'verdict', handler: 'verdict' },
  { type: 'sf-clear-chain',          dir: 'in', async: false, domain: 'verdict', handler: 'verdict' },
  { type: 'sf-release',              dir: 'in', async: false, domain: 'verdict', handler: 'verdict' },
  { type: 'sf-leave',                dir: 'in', async: false, domain: 'tabs', handler: 'tabs' },
  { type: 'sf-gesture',              dir: 'in', async: false, domain: 'download', handler: 'download' },
  { type: 'sf-exe-deny',             dir: 'in', async: false, domain: 'download', handler: 'download' },
  /* 2026-12-14：暂停确认条 30 秒到点（用户没点任何按钮）→ 后台真的取消这条下载 */
  { type: 'sf-exe-timeout',          dir: 'in', async: false, domain: 'download', handler: 'download' },
  { type: 'sf-allow-download',       dir: 'in', async: true,  domain: 'download', handler: 'download' },
  { type: 'sf-record-blocked-download', dir: 'in', async: false, domain: 'download', handler: 'download' },
  { type: 'sf-learn-payload',        dir: 'in', async: true,  domain: 'download', handler: 'download' },
  { type: 'sf-probe-resolver',       dir: 'in', async: false, domain: 'download', handler: 'download' },
  { type: 'sf-notify',               dir: 'in', async: false, domain: 'notify', handler: 'notify' },
  { type: 'sf-intel-query',          dir: 'in', async: true,  domain: 'intel', handler: 'intel' },
  { type: 'sf-openphish-update',     dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-openphish-check',      dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-phishdestroy-update',  dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-phishdestroy-check',   dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-hagezi-update',        dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-hagezi-check',         dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-adlist-update',        dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-adlist-check',         dir: 'in', async: true,  domain: 'community', handler: 'community' },
  { type: 'sf-foxapi-lookup',        dir: 'in', async: true,  domain: 'intel', handler: 'intel' },
  { type: 'SF_AUTO_CHECK_NOW',       dir: 'in', async: true,  domain: 'auto-update', handler: 'auto-update' },
  { type: 'SF_AUTO_CHECK_IF_DUE',    dir: 'in', async: true,  domain: 'auto-update', handler: 'auto-update' },
  { type: 'SF_AUTO_CLOUD_NOW',       dir: 'in', async: true,  domain: 'auto-update', handler: 'auto-update' },
  { type: 'SF_UPDATE_NOTIFY',        dir: 'in', async: true,  domain: 'auto-update', handler: 'auto-update' }
];

/* 出站：后台推送给内容脚本 / 设置页的单向消息（21 条，不含系统通知 id 前缀） */
export const OUTBOUND = [
  { type: 'sf-cloud-lists-updated',  dir: 'out', domain: 'cloud-lists' },
  { type: 'sf-auto-dl-blocked',      dir: 'out', domain: 'download' },
  { type: 'sf-dl-checking',          dir: 'out', domain: 'download' },
  { type: 'sf-dl-taken-over',        dir: 'out', domain: 'download' },
  { type: 'sf-exe-confirm',          dir: 'out', domain: 'download' },
  { type: 'sf-dl-timeout-cancelled', dir: 'out', domain: 'download' },
  { type: 'sf-allow-note',           dir: 'out', domain: 'download' },
  { type: 'sf-download-blocked',     dir: 'out', domain: 'download' },
  { type: 'sf-dl-ext-blocked',       dir: 'out', domain: 'download' },
  { type: 'sf-download-allow-failed',dir: 'out', domain: 'download' },
  { type: 'sf-payload-learned',      dir: 'out', domain: 'download' },
  { type: 'sf-dl-learned',           dir: 'out', domain: 'download' },
  { type: 'sf-resolver-hit',         dir: 'out', domain: 'download' },
  { type: 'sf-held-resumed',         dir: 'out', domain: 'download' },
  { type: 'sf-held-dropped',         dir: 'out', domain: 'download' },
  { type: 'sf-held-timeout',         dir: 'out', domain: 'download' },
  { type: 'sf-openphish-updated',    dir: 'out', domain: 'community' },
  { type: 'sf-phishdestroy-updated', dir: 'out', domain: 'community' },
  { type: 'sf-hagezi-updated',       dir: 'out', domain: 'community' },
  { type: 'sf-hagezi-progress',      dir: 'out', domain: 'community' },
  { type: 'sf-adlist-updated',       dir: 'out', domain: 'community' },
  { type: 'sf-adlist-progress',      dir: 'out', domain: 'community' }
];

export const ALL = INBOUND.concat(OUTBOUND);

/** type -> 元数据。重复登记会抛错（防止复制粘贴出两个不同的 async 口径）。 */
export const BY_TYPE = (function () {
  const m = Object.create(null);
  ALL.forEach(function (e) {
    if (m[e.type]) throw new Error('duplicate message type: ' + e.type);
    m[e.type] = e;
  });
  return m;
})();

/** 处理组白名单：新增处理组时必须加进这里（守护测试会核对源码里的分组标记）。 */
export const HANDLERS = ['tabs', 'rescue', 'intel', 'dl-blacklist', 'verdict', 'download', 'notify', 'community', 'auto-update'];

/** handler -> 它负责的入站 type 列表（守护测试与拆分时的搬运清单共用这一份） */
export const BY_HANDLER = (function () {
  const m = Object.create(null);
  HANDLERS.forEach(function (h) { m[h] = []; });
  INBOUND.forEach(function (e) {
    if (!m[e.handler]) throw new Error('unknown handler: ' + e.handler);
    m[e.handler].push(e.type);
  });
  return m;
})();

export const INBOUND_TYPES = INBOUND.map(function (e) { return e.type; });
export const OUTBOUND_TYPES = OUTBOUND.map(function (e) { return e.type; });
