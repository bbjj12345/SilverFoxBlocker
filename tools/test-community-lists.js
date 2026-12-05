// 社区维护的本地黑名单模块（5.34）+ 表单原语 kit —— 结构守护与行为回归
// 用法：node tools/test-community-lists.js      （行为段需 jsdom：NODE_PATH=/tmp/jsd/node_modules）
//
// 这一轮把 375 行社区名单逻辑 + 92 行装配从 ui/options.js 搬进
//   ui/options/rules/community-lists.js，并抽出 ui/kit/form.js 的三个控件原语。
// 盯住四件事：
//   ① 模块边界：只 import kit（它是叶子），不碰宿主、不碰兄弟分区、不查全局 DOM；
//   ② 重复已消失：五份名单共用一份「先落盘再抓取」骨架，6 个键只有一份读取实现；
//   ③ 行为不变：开关回填 / 面板展开 / 状态行三态 / 先落盘后抓取 / 手动 pending 抑制 / 保存失败提示；
//   ④ kit 的边界：零 import、只吃元素 —— 否则它会变成「必须一起改」的耦合通道。
'use strict';
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined && extra !== '' ? '  → ' + extra : '')); }
}
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');

/* ------------------------------------------------------------------ 1. 模块边界 */
const SRC = read('ui/options/rules/community-lists.js');
const CODE = strip(SRC);
const KIT = read('ui/kit/form.js');
const KIT_CODE = strip(KIT);
const SHELL = read('ui/options.js');
const SHELL_CODE = strip(SHELL);

t('[1] community-lists.js 导出工厂 createCommunityLists',
  /export function createCommunityLists\s*\(/.test(SRC));

const imports = [...SRC.matchAll(/import[^;]*from\s*['"]([^'"]+)['"]/g)].map((m) => m[1]);
t('[1] 只 import kit/form.js（不碰 host / platform / 兄弟分区）',
  imports.length === 1 && imports[0] === '../../kit/form.js', imports.join(', '));

t('[2] 模块里没有裸 chrome./browser.（R-2b）',
  !/\b(chrome|browser)\s*\./.test(CODE));
t('[2] 模块里不直接访问 window./document.（只经注入的 $ 与 settingsCache）',
  !/\b(window|document)\s*\./.test(CODE),
  (CODE.match(/\b(window|document)\s*\.[^\n]{0,40}/) || [''])[0]);

t('[6] kit 零 import（一旦能 import，它就会开始接业务）',
  !/^\s*import\s/m.test(KIT_CODE) && !/\brequire\s*\(/.test(KIT_CODE));
t('[6] kit 不碰宿主、不查全局 DOM（只吃传入的元素）',
  !/\b(chrome|browser|window|document|localStorage)\s*[.(]/.test(KIT_CODE),
  (KIT_CODE.match(/\b(chrome|browser|window|document|localStorage)\s*[.(]/) || [''])[0]);
t('[6] kit 被外壳与社区模块同时使用（真·共用，不是给一个模块搬了个家）',
  /from\s*'\.\/kit\/form\.js'/.test(SHELL) && imports[0] === '../../kit/form.js');

/* ------------------------------------------------------------------ 3. 重复已消失 */
t('[3] 「先落盘开关再抓取」只有一份骨架（原来四个 update* 各写一遍）',
  (CODE.match(/sfPersistCommunity\(\)\.then\(/g) || []).length === 1,
  String((CODE.match(/sfPersistCommunity\(\)\.then\(/g) || []).length));
t('[3] 6 个键的 DOM 读取只有一处（read() 与自动保存共用）',
  (CODE.match(/communityLists:\s*\{\s*enabled:/g) || []).length === 1,
  String((CODE.match(/communityLists:\s*\{\s*enabled:/g) || []).length));
t('[3] 五份名单的后台推送监听都在本模块（5 个 addListener）',
  (CODE.match(/onMessage\.addListener\(/g) || []).length === 5,
  String((CODE.match(/onMessage\.addListener\(/g) || []).length));

/* 外壳不许再长出这些实现（旧代码只能注释留档） */
t('[4] 外壳里不再有社区名单的更新实现',
  !/function updateOpenPhish\s*\(/.test(SHELL_CODE) &&
  !/function updateAdl\s*\(/.test(SHELL_CODE) &&
  !/function sfPersistCommunity\s*\(/.test(SHELL_CODE));
t('[4] 外壳只留装配与薄壳',
  /createSection\('社区维护的本地黑名单',\s*createCommunityLists/.test(SHELL) &&
  /function bindCommunityLists\(settings\)\s*\{\s*return COMMUNITY_LISTS\.bind\(settings\);\s*\}/.test(SHELL));
t('[4] collectSettings 经模块读这 6 个键（不再自己拼字面量）',
  /COMMUNITY_LISTS\.read\(/.test(SHELL) &&
  !/badware:\s*\{\s*enabled:\s*\(\$\('badwareEnabled'\)/.test(SHELL_CODE));

/* ------------------------------------------------------------------ 5. 行为 */
let JSDOM = null;
try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (!JSDOM) {
  console.log('SKIP 行为段：未安装 jsdom（NODE_PATH=/tmp/jsd/node_modules）');
  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
}

const FIELDS = ['openphish', 'phishdestroy', 'hagezi', 'badware', 'dsam'];
const html = '<!doctype html><html><body>' +
  '<input type="checkbox" id="communityListsEnabled"><div id="communityProviders"></div>' +
  FIELDS.map((id) => '<input type="checkbox" id="' + id + 'Enabled">' +
    '<button id="' + id + 'UpdateBtn" type="button">立即更新</button>' +
    '<span id="' + id + 'Status"></span>').join('') +
  '<select id="hageziVariant"><option value="full">full</option><option value="medium">medium</option></select>' +
  '</body></html>';

const dom = new JSDOM(html, { url: 'chrome-extension://test/ui/options.html', runScripts: 'outside-only', pretendToBeVisual: true });
const win = dom.window;
const doc = win.document;

/* 假宿主：记录「写了什么」与「发了什么」，两者顺序也要能看出来 */
const log = [];              // { kind:'sync'|'msg', ... }
const listeners = [];
const localStore = {};
let syncError = null;
let sendError = null;

win.chrome = {
  runtime: {
    lastError: null,
    sendMessage: function (msg, cb) {
      log.push({ kind: 'msg', msg: msg });
      if (sendError) { win.chrome.runtime.lastError = { message: sendError }; sendError = null; }
      if (cb) cb({ started: true });
      win.chrome.runtime.lastError = null;
    },
    onMessage: { addListener: function (fn) { listeners.push(fn); } }
  },
  storage: {
    sync: {
      set: function (patch, cb) {
        log.push({ kind: 'sync', patch: patch });
        if (syncError) {
          win.chrome.runtime.lastError = { message: syncError };
          syncError = null;
        }
        if (cb) cb();
        win.chrome.runtime.lastError = null;
      }
    },
    local: {
      get: function (defs, cb) {
        const out = Object.assign({}, defs);
        Object.keys(defs || {}).forEach(function (k) {
          if (localStore[k] !== undefined) out[k] = localStore[k];
        });
        cb(out);
      }
    }
  }
};

(async function run() {
  const UI = require('./lib/ui-esm.js');
  const ns = UI.loadIntoWindow(win, 'ui/options/rules/community-lists.js');
  const $ = (id) => doc.getElementById(id);
  const tick = () => new Promise((r) => win.setTimeout(r, 0));
  const isErrColor = (el) => /c0392b|192,\s*57,\s*43/i.test(String(el.style.color || ''));

  /* meta 预置：OpenPhish 成功、PhishDestroy 有错无 updated、HaGeZi 成功但带 error、Badware 成功 */
  localStore.sfOpenPhishMeta = { updated: Date.UTC(2026, 11, 3, 2, 0), count: 3, error: '' };
  localStore.sfPhishDestroyMeta = { updated: 0, count: 0, error: 'HTTP 503' };
  localStore.sfHaGeZiTifMeta = { updated: Date.UTC(2026, 11, 2, 1, 0), count: 88000, error: 'partial' };
  localStore.sfUBlockBadwareMeta = { updated: Date.UTC(2026, 11, 1, 9, 0), count: 1200, error: '' };

  const MOD = ns.createCommunityLists({
    $: $,
    host: win.chrome,
    hasStorage: function () { return true; },
    hasStorageLocal: function () { return true; },
    settingsCache: function () { return win.__sfSettings || null; }
  });

  /* ---- 5.1 回填 ---- */
  win.__sfSettings = {};
  MOD.bind({
    communityLists: { enabled: true },
    openphish: { enabled: true },
    phishdestroy: { enabled: false },
    hagezi: { enabled: true, variant: 'medium' },
    badware: { enabled: false },
    dsam: { enabled: true }
  });

  t('[5] 总开关回填', $('communityListsEnabled').checked === true);
  t('[5] 子项开关逐个回填（含未开启的也必须是明确的 false）',
    $('openphishEnabled').checked === true && $('phishdestroyEnabled').checked === false &&
    $('hageziEnabled').checked === true && $('badwareEnabled').checked === false &&
    $('dsamEnabled').checked === true);
  t('[5] HaGeZi 版本回填 medium', $('hageziVariant').value === 'medium', $('hageziVariant').value);
  t('[5] 总开关展开面板（勾选 → 显示）', $('communityProviders').style.display === '');

  // 取消勾选 → 收起；再勾上 → 展开
  $('communityListsEnabled').checked = false;
  $('communityListsEnabled').dispatchEvent(new win.Event('change'));
  t('[5] 取消勾选后面板收起', $('communityProviders').style.display === 'none');
  $('communityListsEnabled').checked = true;
  $('communityListsEnabled').dispatchEvent(new win.Event('change'));
  t('[5] 重新勾选后面板展开', $('communityProviders').style.display === '');

  /* ---- 5.2 状态行三态 ---- */
  t('[5] 状态行·已更新：带时间与条数，正常色',
    /本地名单已更新：/.test($('openphishStatus').textContent) &&
    /共 3 条域名/.test($('openphishStatus').textContent) &&
    !isErrColor($('openphishStatus')),
    $('openphishStatus').textContent);
  t('[5] 状态行·从未成功但有错：说明失败原因（原来 OpenPhish/PhishDestroy 会把这句吞掉）',
    /上次更新失败：HTTP 503/.test($('phishdestroyStatus').textContent) &&
    isErrColor($('phishdestroyStatus')),
    $('phishdestroyStatus').textContent);
  t('[5] 状态行·成功但本次出错：保留条数并标红',
    /共 88000 条域名/.test($('hageziStatus').textContent) &&
    /上次更新出错：partial/.test($('hageziStatus').textContent) &&
    isErrColor($('hageziStatus')),
    $('hageziStatus').textContent);
  t('[5] 状态行·AdBlock 名单也回填（metaKey 各自独立）',
    /本地名单已更新：/.test($('badwareStatus').textContent), $('badwareStatus').textContent);

  /* ---- 5.3 先落盘、再抓取 ---- */
  log.length = 0;
  $('openphishUpdateBtn').dispatchEvent(new win.Event('click'));
  t('[5] 点击后按钮进入忙碌态', $('openphishUpdateBtn').disabled === true && $('openphishUpdateBtn').textContent === '更新中…',
    $('openphishUpdateBtn').textContent);
  t('[5] 同步阶段先写 storage.sync（不 await 网络）', log.length === 1 && log[0].kind === 'sync', JSON.stringify(log.map((x) => x.kind)));

  await tick();
  t('[5] 落盘的是且仅是这 6 个键',
    log[0] && log[0].kind === 'sync' &&
    Object.keys(log[0].patch).sort().join(',') === 'badware,communityLists,dsam,hagezi,openphish,phishdestroy',
    log[0] ? Object.keys(log[0].patch).join(',') : 'no-sync');
  t('[5] 落盘值来自当前 DOM', log[0] && log[0].patch.communityLists.enabled === true &&
    log[0].patch.hagezi.variant === 'medium' && log[0].patch.dsam.enabled === true);
  t('[5] 落盘之后才发抓取指令（顺序不变量）',
    log.length === 2 && log[1].kind === 'msg' && log[1].msg.type === 'sf-openphish-update',
    JSON.stringify(log.map((x) => x.kind)));
  t('[5] 落盘成功后回写页面缓存（window.__sfSettings）',
    win.__sfSettings.openphish && win.__sfSettings.openphish.enabled === true);

  /* ---- 5.4 手动 pending：自动推送的「跳过」不许覆盖「正在抓取」 ---- */
  const push = (msg) => listeners.forEach((fn) => fn(msg, {}, function () {}));
  push({ type: 'sf-openphish-updated', result: { skipped: true, reason: 'fresh' } });
  t('[5] 手动等进行中：忽略自动更新推来的 skipped',
    /正在保存开关设置并抓取 OpenPhish 名单/.test($('openphishStatus').textContent),
    $('openphishStatus').textContent);

  push({ type: 'sf-openphish-updated', result: { manual: true, ok: true, count: 12, source: 'https://raw.githubusercontent.com/x/y' } });
  t('[5] 手动结果回来：显示成功 + 条数 + 源',
    /更新成功：/.test($('openphishStatus').textContent) &&
    /共 12 条域名/.test($('openphishStatus').textContent) &&
    /GitHub raw/.test($('openphishStatus').textContent),
    $('openphishStatus').textContent);
  t('[5] 成功后按钮恢复', $('openphishUpdateBtn').disabled === false && $('openphishUpdateBtn').textContent === '立即更新');

  /* ---- 5.5 保存失败不阻断抓取，且状态行要说明 ---- */
  syncError = 'quota exceeded';
  log.length = 0;
  $('hageziUpdateBtn').dispatchEvent(new win.Event('click'));
  await tick();
  t('[5] 落盘失败仍然发出抓取指令（不阻断）',
    log.some((x) => x.kind === 'msg' && x.msg.type === 'sf-hagezi-update'),
    JSON.stringify(log.map((x) => x.kind)));
  push({ type: 'sf-hagezi-updated', result: { manual: true, ok: true, count: 5000, source: 'gh-proxy' } });
  t('[5] 状态行补一句「开关设置未能保存」', /开关设置未能保存（quota exceeded）/.test($('hageziStatus').textContent),
    $('hageziStatus').textContent);

  /* ---- 5.6 失败与跳过 ---- */
  push({ type: 'sf-phishdestroy-updated', result: { manual: true, error: 'all sources 502' } });
  t('[5] 失败态：标红并给出原因',
    /更新失败/.test($('phishdestroyStatus').textContent) && isErrColor($('phishdestroyStatus')),
    $('phishdestroyStatus').textContent);
  push({ type: 'sf-phishdestroy-updated', result: { manual: true, skipped: true, reason: 'retry-cooling', count: 9 } });
  t('[5] 跳过态：说明原因而不是笼统「24 小时内已更新」',
    /上次失败不足 30 分钟/.test($('phishdestroyStatus').textContent), $('phishdestroyStatus').textContent);

  /* ---- 5.7 两份 AdBlock 名单的推送（按 id 分派，互不串台） ---- */
  push({ type: 'sf-adlist-updated', id: 'dsam', result: { manual: true, ok: true, count: 777, source: '' } });
  t('[5] AdBlock 推送按 id 落到各自状态行',
    /共 777 条域名/.test($('dsamStatus').textContent) && !/777/.test($('badwareStatus').textContent),
    $('dsamStatus').textContent + ' | ' + $('badwareStatus').textContent);
  push({ type: 'sf-adlist-progress', id: 'badware', received: 2048, stage: 'body' });
  t('[5] AdBlock 进度只写自己那一行', /已接收 2\.0 KB/.test($('badwareStatus').textContent),
    $('badwareStatus').textContent);

  /* ---- 5.8 read()：保存设置与自动保存同源 ---- */
  $('badwareEnabled').checked = true;
  $('communityListsEnabled').checked = false;
  const out = MOD.read({ keep: 1 });
  t('[5] read() 写出 6 个键且不动其它字段',
    out.keep === 1 && Object.keys(out).length === 7 && out.badware.enabled === true &&
    out.communityLists.enabled === false && out.hagezi.variant === 'medium',
    JSON.stringify(out));

  /* ---- 5.9 缺元素也不炸（降级语义） ---- */
  let bindErr = null;
  try {
    const hollow = { getElementById: function () { return null; } };
    ns.createCommunityLists({ $: function (id) { return hollow.getElementById(id); }, host: win.chrome, hasStorage: function () { return true; }, hasStorageLocal: function () { return true; } }).bind({});
  } catch (e) { bindErr = e; }
  t('[5] 页面缺元素时 bind 不抛错（分区降级不许连坐整页）', !bindErr, bindErr && bindErr.message);

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
