#!/usr/bin/env node
/**
 * tools/test-update-channels.js —— 三条更新通道 + 「检查环境」（5.37 / 5.38，Chromium 线独有）
 *
 * 跑法：node tools/test-update-channels.js
 *
 * 更新检查现在是**三条并列的通道**（GitHub / Edge Add-ons / Chrome Web Store），
 * 每条通道各有两枚开关（自动检查更新 / 查到更新发通知），六枚默认全关。
 * 「这台机器该走哪条」由两件事实决定：装法（商店版还是开发人员模式）+ 浏览器（Edge 还是 Chrome）。
 * 这两件事实答错的后果都很安静：按钮不报错、只是永远说「没有新版本」，
 * 或者商店版用户被送去 GitHub 手动下包。所以这里把判定、三条分支与六枚开关都钉住。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

const HTML = read('ui/options.html');
const CSS = read('ui/options.css');
const UPD = read('ui/options/about/updater.js');
const OPT_JS = read('ui/options.js');
const SRC_CHECK = read('src/app/autoupdate/check.js');
const SRC_PORTS = read('src/app/autoupdate/ports.js');
const SRC_NOTIFY = read('src/app/autoupdate/notify.js');
const SRC_CONFIG = read('src/app/autoupdate/config.js');
const BG = read('background.js');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  ← ' + extra : '')); }
}
function group(n) { console.log('\n' + n); }

const AUTO_IDS = ['autoCheckGithub', 'autoCheckEdge', 'autoCheckChrome'];
const NOTIFY_IDS = ['notifyGithub', 'notifyEdge', 'notifyChrome'];

/* ------------------------------------------------------------------ 1. 结构 */
group('1) 结构（ui/options.html / options.css）');

t('三枚检查按钮都在：GitHub / Edge 商店 / Chrome 商店',
  ['checkUpdateBtn', 'checkUpdateEdgeBtn', 'checkUpdateChromeBtn'].every((id) => HTML.includes('id="' + id + '"')));
t('按钮文案是「从 … 检查更新」',
  />从 GitHub 检查更新</.test(HTML) &&
  />从 Microsoft Edge Add-ons 扩展商店检查更新</.test(HTML) &&
  />从 Chrome Web Store 扩展商店检查更新</.test(HTML));
t('旧文案「作者会不定期发布更新，建议每天检查一次」已删除', !HTML.includes('建议每天检查一次'));
t('旧的 checkUpdateHint 节点已删除（不留空壳）', !HTML.includes('id="checkUpdateHint"'));
t('版本号与「检查环境」同一行（按钮紧跟 #verAbout）',
  /id="verAbout"[\s\S]{0,700}id="checkEnvBtn"/.test(HTML));
t('三枚按钮各占一行（各在一个 .upd-line 里）', (HTML.match(/class="upd-line"/g) || []).length === 3);
t('六枚通道开关都在（三行各一组）',
  AUTO_IDS.concat(NOTIFY_IDS).every((id) => HTML.includes('id="' + id + '"')));
t('每组「自动检查更新」与「通知」在同一行内相邻',
  /id="autoCheckGithub"[\s\S]{0,1200}id="notifyGithub"/.test(HTML) &&
  /id="autoCheckEdge"[\s\S]{0,1200}id="notifyEdge"/.test(HTML) &&
  /id="autoCheckChrome"[\s\S]{0,1200}id="notifyChrome"/.test(HTML));
t('开关文字沿用「自动检查更新」「检查到更新时发送系统通知」',
  (HTML.match(/自动检查更新/g) || []).length >= 3 && (HTML.match(/检查到更新时发送系统通知/g) || []).length >= 3);
t('「版本更新」拆成「本地版」「商店版」两行',
  />本地版</.test(HTML) && />商店版</.test(HTML) && !/>版本更新</.test(HTML));
t('「立即更新」跳转锚点仍在（SF_UC_ROW_VER 挂在本地版行上）',
  /data-page-node-id="SF_UC_ROW_VER"><span class="ak"[^>]*>本地版</.test(HTML));
t('本地版配文已删「前往左侧途径」', HTML.includes('请下载最新版本的压缩包') && !HTML.includes('请前往左侧途径'));
t('商店版配文照抄：商店定期下载、无需额外操作',
  HTML.includes('商店会定期下载最新版扩展，无需进行额外操作'));
t('扩展商店有两枚按钮：Edge 与 Chrome',
  /id="edgeStoreLink"[\s\S]{0,600}id="chromeStoreLink"/.test(HTML));
t('Chrome 商店按钮指向 chromewebstore.google.com/detail/silverfoxblocker/dgjof…',
  /id="chromeStoreLink" href="https:\/\/chromewebstore\.google\.com\/detail\/silverfoxblocker\/dgjofohpfdhhlnflgpkjpjabnnpbbaab"/.test(HTML));
t('Chrome 商店说明与 Edge 版只差审核方（微软 → 谷歌）',
  HTML.includes('商店发布的是经过微软审核的稳定版') && HTML.includes('商店发布的是经过谷歌审核的稳定版'));
t('关于页整屏宽（.content:has(#about.active) → max-width: none）',
  /\.content:has\(#about\.active\) \{\s*max-width: none;/.test(CSS));
t('其它页仍是 920px 版心（整屏只给关于页）', /\.content \{[^}]*max-width: 920px/.test(CSS));
/* 2026-12-04：关于页的分隔线改成虚线（用户要求）——三处都要盯：
   ① 行间（版本 → 扩展商店 → 隐私政策 …）；② 版本行内三条通道之间；③ 扩展商店两条入口之间。
   只改一半的后果是「有的地方虚线、有的地方实线」，比不改更难看。 */
t('行间分隔线是虚线（.about-row）', /\.about-row \{[^}]*border-top: 1px dashed/.test(CSS));
t('版本行内三条通道之间有虚线', /\.upd-line \{[^}]*border-top: 1px dashed/.test(CSS));
t('扩展商店两条入口之间有虚线', /\.store-line \+ \.store-line \{[^}]*border-top: 1px dashed/.test(CSS));
t('亮色主题下虚线仍是深色（不能沿用 rgba(255,255,255,…)）',
  /html\.theme-light \.about-row \{[^}]*border-top: 1px dashed rgba\(20,34,64/.test(CSS) &&
  /html\.theme-light \.about-row \.av\.av-btns \.upd-line[\s\S]{0,200}border-top-color: rgba\(20,34,64/.test(CSS));
t('版本行没有被提前闭合（六枚开关都在本地版行之前）',
  (() => {
    const start = HTML.indexOf('id="SF_UC_VER_WRAP"');
    const end = HTML.indexOf('id="SF_UC_ROW_VER"');
    return start > 0 && end > start && AUTO_IDS.every((id) => HTML.indexOf('id="' + id + '"') > start && HTML.indexOf('id="' + id + '"') < end);
  })());

/* ------------------------------------------------------- 2. 前台：判定与分支 */
group('2) 前台判定（ui/options/about/updater.js）');

t('用 update_url 判「商店安装」', /mf\.update_url/.test(UPD) && /viaUpdateUrl/.test(UPD));
t('补充判据：扩展 ID 等于商店条目 ID（update_url 取不到时兜底）',
  /SF_STORE_IDS = \{ edge: 'hckibmmlfmcgpelphibapghnlbcjkmih', chrome: 'dgjofohpfdhhlnflgpkjpjabnnpbbaab' \}/.test(UPD));
t('用 UA 判 Chrome / Edge（Edg/ 与 EdgA/）', /Edg\\\//.test(UPD) && /EdgA\\\//.test(UPD));
t('商店通道走原生 runtime.requestUpdateCheck（不抓网页、不加权限）',
  /PF\.runtime\.requestUpdateCheck/.test(UPD));
t('非商店版点商店按钮 → 明说问不了（不静默失败）', UPD.includes('商店里没有这条记录'));
t('点错商店 → 明说只查本浏览器那一家', UPD.includes('浏览器原生的更新检查只会查它自己的商店'));
t('四种状态各有文案：有新版 / 无新版 / 被限流 / 没回应',
  UPD.includes('商店已有新版本') && UPD.includes('商店里没有更新的版本') &&
  UPD.includes('浏览器暂缓了这次检查') && UPD.includes('浏览器没有返回检查结果'));
t('「检查环境」按通道挑开关（GitHub / Edge / Chrome 三选一）',
  /SF_CHANNEL_AUTO_KEY = \{ github: 'autoCheckGithub', edge: 'autoCheckEdge', chrome: 'autoCheckChrome' \}/.test(UPD));
t('商店版不挂「正在检查更新」伪横幅（原生检查没有版本号可比）',
  /function sfUpdBootCheck\(\) \{[\s\S]{0,600}if \(sfInstallEnv\(\)\.fromStore\) \{/.test(UPD));
t('原生检查带超时兜底（不回调时不至于永久卡在「检查中…」）', /finish\('timeout'\)/.test(UPD));

/* ------------------------------------------------------------- 3. 默认值口径 */
group('3) 默认值（前台与后台同一口径）');
t('DEFAULTS 里六枚通道开关默认 false',
  AUTO_IDS.concat(NOTIFY_IDS).every((id) => OPT_JS.includes(id + ': false')));
t('collectSettings 读六枚、缺元素按 false',
  AUTO_IDS.concat(NOTIFY_IDS).every((id) => OPT_JS.includes(id + ": ($('" + id + "')")));
t('绑定按「缺键 = 关」，且通知三枚不触发请求',
  OPT_JS.includes("bindOne('notify' + ch, 'notify' + ch, null, false)") &&
  OPT_JS.includes("bindOne('autoCheck' + ch, 'autoCheck' + ch, 'SF_AUTO_CHECK_NOW', false)"));
t('后台读三枚、默认 false',
  AUTO_IDS.every((id) => SRC_PORTS.includes(id + ': false')));
t('云端名单那枚仍默认开（与渠道无关）', /autoCloudUpdate: true/.test(SRC_PORTS));
t('通知开关键按通道定义（config）',
  SRC_CONFIG.includes("VER_NOTIFY_KEYS = { github: 'notifyGithub'") && SRC_CONFIG.includes("chrome: 'notifyChrome'"));

/* ------------------------------------------------------------- 4. 后台分流 */
group('4) 后台分流（src/app/autoupdate/check.js）');
t('check 有 storeCheck / channel / notifyKeys 三个端口',
  /const storeCheck = p\.storeCheck \|\| null;/.test(SRC_CHECK) &&
  /const channel = p\.channel \|\|/.test(SRC_CHECK) &&
  /const notifyKeys = p\.notifyKeys \|\|/.test(SRC_CHECK));
t('先看这条通道自己的开关，关着就直接跳过（不碰任何通道）',
  SRC_CHECK.indexOf('const autoVer = (flagsNow.autoVer || {})[ch] === true;') <
  SRC_CHECK.indexOf("if (ch !== 'github')"));
t('开发通道走 GitHub，商店通道走原生检查（互不串台）',
  /if \(ch !== 'github'\) \{/.test(SRC_CHECK) && /return onceStore\(ch, notifyKey\)/.test(SRC_CHECK));
t('商店版记录写它自己的通道名（channel: ch）且不写 latest',
  /channel: ch/.test(SRC_CHECK) && /latest: ''/.test(SRC_CHECK));
t('只有拿到结论才 markRun（throttled 不写，下个周期再问）',
  /if \(status === 'no_update'\) \{[\s\S]{0,400}markRun\(LAST_VER_KEY\)/.test(SRC_CHECK) &&
  !/'throttled'[\s\S]{0,80}markRun/.test(SRC_CHECK));
t('通知按通道读开关（fire / fireStore 都收 notifyKey）',
  /notify\.fire\(tag, cur, notifyKey/.test(SRC_CHECK) && /notify\.fireStore\(normTag\(local\), ch, notifyKey\)/.test(SRC_CHECK));
t('商店版通知去重键带通道（同一版本同一通道只提醒一次）',
  SRC_NOTIFY.includes("const key = 'store-' + ch + '-' + cur;"));
t('后台 channel() 由装法决定（商店版 = 浏览器，否则 github）',
  /channel: function \(\) \{ const e = sfInstallEnv\(\); return e\.fromStore \? e\.browser : 'github'; \}/.test(BG));
t('后台判定与前台同一套判据（update_url + 商店 ID + UA）',
  /function sfInstallEnv\(\)/.test(BG) && /mf\.update_url/.test(BG) &&
  /SF_STORE_IDS = \{ edge: 'hckibmmlfmcgpelphibapghnlbcjkmih', chrome: 'dgjofohpfdhhlnflgpkjpjabnnpbbaab' \}/.test(BG));

/* --------------------------------------------------- 5. 前台行为（真代码） */
group('5) 前台行为（假 DOM 跑真代码）');

function mkEl(id) {
  const h = {};
  return {
    id: id, textContent: '', hidden: true, className: '', checked: false, disabled: false,
    addEventListener: function (ev, fn) { (h[ev] = h[ev] || []).push(fn); },
    fire: function (ev) { (h[ev] || []).forEach((f) => f({ target: this })); }
  };
}

/* 只取「判定 + 三条按钮」这一段真实代码；切到「旧实现」注释为止。 */
const CODE = UPD.slice(UPD.indexOf('const SF_STORE_IDS'), UPD.indexOf('// ---- 旧实现（5.37 之前）'));

function makeEnv(opts) {
  opts = opts || {};
  const els = {};
  ['checkUpdateBtn', 'checkUpdateEdgeBtn', 'checkUpdateChromeBtn', 'checkEnvBtn',
    'checkUpdateTip', 'checkUpdateEdgeTip', 'checkUpdateChromeTip', 'checkEnvTip',
    'autoCheckGithub', 'autoCheckEdge', 'autoCheckChrome',
    'notifyGithub', 'notifyEdge', 'notifyChrome'].forEach((id) => { els[id] = mkEl(id); });
  els.checkUpdateBtn.textContent = '从 GitHub 检查更新';
  els.checkUpdateEdgeBtn.textContent = '从 Microsoft Edge Add-ons 扩展商店检查更新';
  els.checkUpdateChromeBtn.textContent = '从 Chrome Web Store 扩展商店检查更新';
  els.checkEnvBtn.textContent = '检查环境';

  const calls = { updates: 0, sent: [], saved: [] };
  const PF = {
    runtime: {
      id: opts.id || '',
      lastError: null,
      getManifest: function () { return opts.manifest || { version: '2.17.12' }; },
      requestUpdateCheck: function (cb) {
        calls.updates++;
        if (opts.status === undefined) return;      // 模拟「浏览器不回调」
        cb(opts.status);
      },
      sendMessage: function (msg) { calls.sent.push(msg); }
    },
    storage: { sync: { set: function (o, cb) { calls.saved.push(o); if (cb) cb(); } } }
  };
  const doc = { readyState: 'complete', addEventListener: function () {} };
  const $ = function (id) { return els[id] || null; };
  /* 5s 超时兜底立即触发：请求回调是同步的，done 标记保证不会二次覆盖。 */
  const fakeTimeout = function (fn, ms) { if (!ms || ms >= 5000) fn(); return 0; };

  const factory = new Function('PF', 'document', '$', 'navigator', 'window', 'setTimeout',
    'var sfOwnVersion = function () { return "2.17.12"; };\n' + CODE + '\nreturn {};');
  factory(PF, doc, $, { userAgent: opts.ua || 'Mozilla/5.0 Chrome/131.0.0.0 Safari/537.36' }, {}, fakeTimeout);

  return { els: els, calls: calls };
}

const EDGE_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0';
const CHROME_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const tick = () => new Promise((r) => setTimeout(r, 0));
const checkedIds = (e) => Object.keys(e.els).filter((id) => /^(autoCheck|notify)/.test(id) && e.els[id].checked);

(async function run() {
  // 5.1 开发人员模式 + Edge：对应通道是 GitHub
  {
    const e = makeEnv({ id: 'abcdefghijklmnopabcdefghijklmnop', ua: EDGE_UA });
    e.els.checkEnvBtn.fire('click');
    const tip = e.els.checkEnvTip;
    t('开发版：「检查环境」说清是开发人员模式', tip.hidden === false && tip.textContent.includes('开发人员模式'), tip.textContent);
    t('开发版：认出 Edge（UA 里有 Edg/）', tip.textContent.includes('Microsoft Edge'), tip.textContent);
    t('开发版：只打开 GitHub 那一枚自动检查',
      e.els.autoCheckGithub.checked === true && e.els.autoCheckEdge.checked === false && e.els.autoCheckChrome.checked === false,
      checkedIds(e).join(','));
    t('开发版：三枚通知开关一个都不动',
      e.els.notifyGithub.checked === false && e.els.notifyEdge.checked === false && e.els.notifyChrome.checked === false);
    t('开发版：只落盘 autoCheckGithub',
      e.calls.saved.length === 1 && e.calls.saved[0].autoCheckGithub === true, JSON.stringify(e.calls.saved));
    t('开发版：顺手问一次后台（SF_AUTO_CHECK_IF_DUE）', e.calls.sent.some((m) => m && m.type === 'SF_AUTO_CHECK_IF_DUE'));

    e.els.checkUpdateEdgeBtn.fire('click');
    await tick();
    t('开发版点商店按钮：明说问不了，且不调原生 API',
      e.els.checkUpdateEdgeTip.textContent.includes('商店里没有这条记录') && e.calls.updates === 0,
      e.els.checkUpdateEdgeTip.textContent);
  }

  // 5.2 商店版（update_url）+ Edge → 只打开 Edge 那一枚
  {
    const e = makeEnv({ manifest: { version: '2.17.12', update_url: 'https://edge.microsoft.com/extensionwebstorebase/v1/crx' }, ua: EDGE_UA, status: 'update_available' });
    e.els.checkEnvBtn.fire('click');
    const tip = e.els.checkEnvTip;
    t('商店版：「检查环境」说清是通过商店安装 + Edge', tip.textContent.includes('通过商店安装') && tip.textContent.includes('Microsoft Edge'), tip.textContent);
    t('商店版：只打开 Edge 那一枚', e.els.autoCheckEdge.checked === true &&
      e.els.autoCheckGithub.checked === false && e.els.autoCheckChrome.checked === false, checkedIds(e).join(','));
    t('商店版：落盘也只写 autoCheckEdge',
      e.calls.saved.length === 1 && e.calls.saved[0].autoCheckEdge === true, JSON.stringify(e.calls.saved));
    t('商店版：通知开关没被碰', !e.calls.saved.some((o) => Object.keys(o).some((k) => /^notify/.test(k))));

    e.els.checkUpdateEdgeBtn.fire('click');
    await tick();
    t('Edge 商店按钮：调了原生 requestUpdateCheck', e.calls.updates === 1);
    t('Edge 商店按钮：有新版 → 说明浏览器会自动下载',
      e.els.checkUpdateEdgeTip.textContent.includes('商店已有新版本'), e.els.checkUpdateEdgeTip.textContent);
  }

  // 5.3 商店版 + Chrome，点 Edge 商店按钮（点错商店）
  {
    const e = makeEnv({ manifest: { version: '2.17.12', update_url: 'https://clients2.google.com/service/update2/crx' }, ua: CHROME_UA });
    e.els.checkUpdateEdgeBtn.fire('click');
    await tick();
    const txt = e.els.checkUpdateEdgeTip.textContent;
    t('点错商店：明说当前浏览器只查自己那家', txt.includes('Chrome Web Store') && txt.includes('Microsoft Edge Add-ons'), txt);
    t('点错商店：不发请求（不误导成「已是最新」）', e.calls.updates === 0);
  }

  // 5.4 商店版 + Chrome：三种状态
  {
    const mk = (status) => makeEnv({ manifest: { version: '2.17.12', update_url: 'https://clients2.google.com/service/update2/crx' }, ua: CHROME_UA, status: status });
    let e = mk('no_update');
    e.els.checkEnvBtn.fire('click');          // 先让「检查环境」认出装法，才谈得上「只开 Chrome 那一枚」
    e.els.checkUpdateChromeBtn.fire('click');
    await tick();
    t('状态 no_update → 「没有更新的版本」', e.els.checkUpdateChromeTip.textContent.includes('没有更新的版本'), e.els.checkUpdateChromeTip.textContent);
    t('商店版 + Chrome：「检查环境」只打开 Chrome 那一枚', e.els.autoCheckChrome.checked === true && e.els.autoCheckEdge.checked === false);

    e = mk('throttled');
    e.els.checkUpdateChromeBtn.fire('click');
    await tick();
    t('状态 throttled → 说明被限流、稍后再试', e.els.checkUpdateChromeTip.textContent.includes('暂缓了这次检查'), e.els.checkUpdateChromeTip.textContent);

    e = mk(undefined);
    e.els.checkUpdateChromeBtn.fire('click');
    await tick();
    t('浏览器不回调 → 超时兜底文案（不会永久停在「检查中…」）',
      e.els.checkUpdateChromeTip.textContent.includes('没有返回检查结果') && e.els.checkUpdateChromeBtn.textContent.includes('检查更新'),
      e.els.checkUpdateChromeTip.textContent);
  }

  // 5.5 ID 命中商店条目也算商店版
  {
    const e = makeEnv({ id: 'hckibmmlfmcgpelphibapghnlbcjkmih', ua: EDGE_UA });
    e.els.checkEnvBtn.fire('click');
    t('ID = Edge 商店条目 → 判为商店版，打开 Edge 那一枚',
      e.els.checkEnvTip.textContent.includes('通过商店安装') && e.els.autoCheckEdge.checked === true, e.els.checkEnvTip.textContent);
  }

  // 5.6 已经开着的那一枚不重复落盘
  {
    const e = makeEnv({ manifest: { version: '2.17.12', update_url: 'https://edge.microsoft.com/extensionwebstorebase/v1/crx' }, ua: EDGE_UA });
    e.els.autoCheckEdge.checked = true;      // 用户早就打开了
    e.els.checkEnvBtn.fire('click');
    t('已经开着的那一枚不重复写盘', e.calls.saved.length === 0, JSON.stringify(e.calls.saved));
  }

  /* --------------------------------------------------------- 6. 后台分流 */
  group('6) 后台分流（真跑 createCheck）');
  const checkMod = await import(pathToFileURL(path.join(ROOT, 'src/app/autoupdate/check.js')).href);

  function bgEnv(o) {
    o = o || {};
    const log = { fetched: 0, marks: [], storeFires: [], fires: [], writes: [], restored: 0, storeChecks: 0 };
    const auto = Object.assign({ github: false, edge: false, chrome: false }, o.auto || {});
    const check = checkMod.createCheck({
      flags: {
        read: function (cb) { cb({ autoVer: auto, autoCloud: true }); },
        due: async function () { return true; },
        markRun: function (k) { log.marks.push(k); }
      },
      fetchJson: async function () { log.fetched++; return { tag_name: 'v9.9.9' }; },
      releaseApi: 'https://api.github.com/x',
      UPDATE_KEY: 'sfAutoUpdate', LAST_VER_KEY: 'sfAutoLastRunVer',
      storage: { local: { set: function (obj) { log.writes.push(obj); } } },
      runtime: { getManifest: function () { return { version: '2.17.12' }; } },
      normTag: function (s) { return String(s || '').replace(/^v/i, '').trim(); },
      cmpVersion: function (a, b) { return a === b ? 0 : (a > b ? 1 : -1); },
      badge: { apply: function () {}, restore: function () { log.restored++; } },
      notify: {
        fire: function (l, c, key) { log.fires.push(key); },
        fireStore: function (l, ch, key) { log.storeFires.push([l, ch, key]); }
      },
      channel: function () { return o.channel || 'github'; },
      notifyKeys: { github: 'notifyGithub', edge: 'notifyEdge', chrome: 'notifyChrome' },
      storeCheck: {
        isStore: function () { return !!o.store; },
        check: async function () { log.storeChecks++; return o.store || 'no_update'; }
      },
      verPeriod: 360, now: function () { return 1700000000000; },
      log: function () {}, warn: function () {}
    });
    return { check: check, log: log };
  }

  {
    const { check, log } = bgEnv({ channel: 'edge', store: 'update_available', auto: { edge: true } });
    const r = await check.once();
    t('商店通道 + 该通道开关开 → 调原生检查', log.storeChecks === 1 && r && r.store === 'update_available');
    t('商店通道：完全不碰 GitHub（fetchJson 0 次）', log.fetched === 0);
    t('商店通道：写 channel=edge 且 latest 为空',
      log.writes.some((w) => w.sfAutoUpdate && w.sfAutoUpdate.channel === 'edge' && w.sfAutoUpdate.latest === ''));
    t('商店通道：通知用 notifyEdge 这一枚', log.storeFires.length === 1 && log.storeFires[0][2] === 'notifyEdge', JSON.stringify(log.storeFires));
    t('商店通道：写「上次成功」时间戳', log.marks.length === 1);
  }

  {
    const { check, log } = bgEnv({ channel: 'edge', store: 'no_update', auto: { edge: false, github: true } });
    const r = await check.once();
    t('装的是商店版但只开了 GitHub 那枚 → 什么都不查（skipped off）',
      r && r.skipped === 'off' && r.channel === 'edge' && log.storeChecks === 0 && log.fetched === 0, JSON.stringify(r));
  }

  {
    const { check, log } = bgEnv({ channel: 'edge', store: 'throttled', auto: { edge: true } });
    const r = await check.once();
    t('被限流：不算成功（不写时间戳，下个周期再问）', log.marks.length === 0 && r.ok === false);
  }

  {
    const { check, log } = bgEnv({ channel: 'github', auto: { github: true } });
    const r = await check.once();
    t('GitHub 通道：走 release API（fetchJson 1 次）', log.fetched === 1 && r.latest === '9.9.9');
    t('GitHub 通道：不调商店检查', log.storeChecks === 0);
    t('GitHub 通道：通知用 notifyGithub 这一枚', log.fires[0] === 'notifyGithub', JSON.stringify(log.fires));
  }

  {
    const { check, log } = bgEnv({ channel: 'github', auto: { github: false, edge: true } });
    const r = await check.once();
    t('GitHub 通道关闭时也不联网（即使 Edge 那枚开着）', r.skipped === 'off' && log.fetched === 0 && log.storeChecks === 0);
  }

  console.log('\n' + (fail ? '✗ ' : '✓ ') + 'update-channels: ' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
