#!/usr/bin/env node
'use strict';
/**
 * tools/diff-analyzer.js —— 拆分前后的「判定逐字节一致」差分测试（P1 第 1 步 1.5）
 *
 * 做法：把**拆分前的单文件原件**（.bak 里的 analyzer.js）与**当前产物**（rules/analyzer.js）
 * 同时加载进同一个进程，喂同一批 fixtures，逐字段比对：
 *   ① API 键集合完全一致
 *   ② 每个 fixture 的 analyze() 输出（score/level/reasons/features）JSON 完全一致
 *   ③ 关键名单/仿冒/ICP 函数在样本入参上的返回值完全一致
 *   ④ 二次调用（热缓存路径）仍一致 —— 拆分时把缓存搬进 kernel 槽位，这条专防"缓存搬丢了"
 *
 * 用法：node tools/diff-analyzer.js [--old <旧文件路径>]
 * 退出码：0 全一致 / 1 有差异
 */
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const oi = args.indexOf('--old');
const OLD = oi >= 0 ? args[oi + 1] : '.bak/20261201_1110_step0_baseline/rules/analyzer.js';

// 事实码化之后，中文路径与英文路径是两条独立的渲染分支，必须分别比对。
// SF_DIFF_LANG=en 时给沙箱一个假的 window.__sfLang，SFDT/narrate 都会读到 'en'。
if (process.env.SF_DIFF_LANG) {
  global.window = { __sfLang: () => process.env.SF_DIFF_LANG };
}

const A = require(path.join(ROOT, 'rules/analyzer.js'));      // 现状（拆分后）
const B = require(path.join(ROOT, OLD));                       // 基线（拆分前）
const IOCS = require(path.join(ROOT, 'rules/iocs.js'));

/**
 * 英文模式下的归一化：基线的 label 是中文常量（旧实现靠界面词典翻译），
 * 新实现由事实码直接渲染英文。为了仍能「逐字节」比对，把基线也过一遍同一份词典。
 * EN_EXTRA 只补基线缺的 6 条（新链路直接给了英文，属预期改善，不是回归）。
 */
let EN = null;
if (process.env.SF_DIFF_LANG === 'en') {
  // 5.16：词典是 ESM 模块，用统一加载器取具名导出（原来靠 vm 跑经典脚本读 window）。
  const vm = require('vm');
  const UI = require('./lib/ui-esm.js');
  const box = { window: {} };
  vm.createContext(box);
  EN = Object.assign({}, UI.loadInto(box, 'ui/i18n-en.js').SF_I18N_EN, {
    '新注册域名': 'Newly registered domain',
    '老域名减分': 'Old-domain bonus',
    '直链压缩包': 'Direct archive link',
    '可疑安装包文件名': 'Suspicious installer filename',
    '密码压缩包': 'Password-protected archive',
    '带密码的压缩包分发': 'Password-protected archive distribution'
  });
}
function normLang(v) {
  if (!EN || !v || typeof v !== 'object') return v;
  const out = JSON.parse(JSON.stringify(v));
  // 单条 reason（listReason 的返回形状）
  if (out.label !== undefined && out.detail !== undefined && !Array.isArray(out)) {
    out.label = EN[out.label] || out.label;
    return out;
  }
  if (Array.isArray(out.reasons)) out.reasons = out.reasons.map((r) => Object.assign({}, r, { label: EN[r.label] || r.label }));
  if (Array.isArray(out.CATEGORIES)) out.CATEGORIES = out.CATEGORIES.map((c) => Object.assign({}, c, { label: EN[c.label] || c.label, desc: EN[c.desc] || c.desc }));
  if (Array.isArray(out) && out[0] && out[0].id && out[0].label) {
    return out.map((c) => Object.assign({}, c, { label: EN[c.label] || c.label, desc: EN[c.desc] || c.desc }));
  }
  return out;
}

let fail = 0;
let passed = 0;
const key = (o) => JSON.stringify(o, Object.keys(o || {}).sort());

/* ★ 5.31：analyze 出口多带一份 `rawReasons`（事实树，切语言重画用）。
   它不是判定结果的一部分，只是同一批事实的另一种形态 —— 差分只比语义字段，所以这里剔掉。
   两者若不一致（例如护栏追加了却没进树），由 tools/test-lang-rerender.js 与
   tools/test-verdict-render.js 盯，不靠这条差分。 */
function stripRaw(v) {
  if (Array.isArray(v)) return v.map(stripRaw);
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const k of Object.keys(v)) {
    if (k === 'rawReasons') continue;
    out[k] = stripRaw(v[k]);
  }
  return out;
}

function eq(name, a, b) {
  a = stripRaw(normLang(a)); b = stripRaw(normLang(b));
  const sa = JSON.stringify(a);
  const sb = JSON.stringify(b);
  if (sa === sb) { passed++; return true; }
  fail++;
  console.log(`  FAIL ${name}\n      新: ${sa.slice(0, 300)}\n      旧: ${sb.slice(0, 300)}`);
  return false;
}

/* ---------------- ① API 面 ---------------- */
{
  /* 5.31 新增的三个导出是**有意变更**（切语言重画要用）：narrateReason / narrateReasons / pick。
     除这三个之外，键集合必须与拆分前完全一致 —— 少一个就是拆漏了，多一个就是偷偷加了 API。 */
  const ADDED = ['narrateReason', 'narrateReasons', 'pick'];
  const ka = Object.keys(A).sort();
  const kb = Object.keys(B).sort();
  eq('API 键集合（除 5.31 新增的三个重画用导出）', ka.filter((k) => ADDED.indexOf(k) < 0), kb);
  const lacked = ADDED.filter((k) => ka.indexOf(k) < 0);
  if (lacked.length) { fail++; console.log('  FAIL 5.31 新增导出缺失: ' + lacked.join(',')); } else { passed++; }
}

/* ---------------- ② analyze 语料 ---------------- */
const bad0 = (IOCS.KNOWN_BAD_DOMAINS || ['known-bad.test'])[0];
const official0 = (IOCS.OFFICIAL_DOMAINS || ['www.example.com'])[0];
const brand0 = (IOCS.CORRECT_BRANDS || ['brand'])[0];

const base = { protocol: 'https:', title: '', html: '', links: [], scripts: [], text: '' };
const F = {
  empty: { hostname: '' },
  plain: { hostname: 'demo-site.test' },
  official: { hostname: official0 },
  officialSub: { hostname: 'sub.' + official0 },
  knownBad: { hostname: bad0 },
  spoofTypo: { hostname: brand0.replace(/[^a-z0-9]/gi, '') + 'x.com', title: brand0 + ' 官网下载' },
  spoofSub: { hostname: brand0 + '.top', title: brand0 + '官方下载中心' },
  cnFamily: { hostname: brand0 + '.com.cn' },
  cnNoIcp: { hostname: 'shop' + '.com.cn', html: '<html><body>欢迎</body></html>' },
  fakeUpdate: { hostname: 'upd.test', title: '您的浏览器版本过低，请立即更新', html: '<div>插件版本过低 更新</div>' },
  exeLink: {
    hostname: 'dl.test',
    links: [{ href: 'https://dl.test/setup.exe', text: '下载', download: 'setup.exe' }],
    html: '<a href="/setup.exe">立即下载</a>'
  },
  zipPassword: {
    hostname: 'dl2.test',
    text: '解压密码 123456 请先关闭杀毒软件',
    html: '<p>解压密码：123456</p><a href="/pkg.zip">下载</a>'
  },
  spa: { hostname: 'spa.test', html: '<div id="app"></div>', scripts: ['https://spa.test/app.js'] },
  proto: { hostname: 'file-host', protocol: 'file:' },
  intel: { hostname: 'intel.test', title: '安全提醒', html: '<p>检测到风险</p>' },
  icp: { hostname: 'icp.test', html: '<a href="https://beian.miit.gov.cn">京ICP备12345678号</a>', text: '京ICP备12345678号' },
  dupIcp: { hostname: 'dup.test', html: '<footer>备案号：京ICP备12345678号</footer>', icpOwner: 'other.test' },
  homoglyph: { hostname: brand0.replace(/o/g, '0').replace(/a/g, '4') + '.com' },
  longPath: { hostname: 'p.test', links: [{ href: 'https://p.test/a/b/c/setup_v1.2.exe' }] },
  ugc: { hostname: 'xxx.github.io', title: 'my page' }
};

for (const [name, d] of Object.entries(F)) {
  const data = Object.assign({}, base, d);
  // 引擎缺 url 时会回落到 location.href（浏览器里才有），node 下必须显式给
  if (!data.url) data.url = 'https://' + (data.hostname || 'x.test') + '/';
  let ra, rb;
  try { ra = A.analyze(data); } catch (e) { ra = { error: String(e && e.message) }; }
  try { rb = B.analyze(data); } catch (e) { rb = { error: String(e && e.message) }; }
  eq(`analyze.${name}`, ra, rb);
  // ④ 二次调用（热缓存）
  let ra2, rb2;
  try { ra2 = A.analyze(data); } catch (e) { ra2 = { error: String(e && e.message) }; }
  try { rb2 = B.analyze(data); } catch (e) { rb2 = { error: String(e && e.message) }; }
  eq(`analyze.${name} (warm)`, ra2, rb2);
}

/* ---------------- ③ 名单 / 仿冒 / ICP 函数 ---------------- */
const hosts = ['', 'example.com', bad0, official0, brand0 + '.top', 'a.b.' + official0, 'sub.example.com', 'ww' + 'w.' + official0];
for (const h of hosts) {
  eq(`isKnownBad(${h})`, A.isKnownBad(h), B.isKnownBad(h));
  eq(`isCloudBad(${h})`, A.isCloudBad(h), B.isCloudBad(h));
  eq(`isBuiltinBad(${h})`, A.isBuiltinBad(h), B.isBuiltinBad(h));
  eq(`isCloudOfficial(${h})`, A.isCloudOfficial(h), B.isCloudOfficial(h));
  eq(`isOfficialDomain(${h})`, A.isOfficialDomain(h), B.isOfficialDomain(h));
  eq(`isExceptionHost(${h})`, A.isExceptionHost(h), B.isExceptionHost(h));
  eq(`isTrustedPlatform(${h})`, A.isTrustedPlatform(h), B.isTrustedPlatform(h));
  eq(`detectSpoof(${h})`, A.detectSpoof(h), B.detectSpoof(h));
  eq(`extractIcp(${h})`, A.extractIcp(h), B.extractIcp(h));
}

const urls = ['https://' + official0 + '/', 'https://' + bad0 + '/x.exe', 'http://evil.test/a', 'https://sub.' + official0 + '/path'];
for (const u of urls) {
  eq(`isCloudOfficialUrl(${u})`, A.isCloudOfficialUrl(u), B.isCloudOfficialUrl(u));
  eq(`isCloudBadUrl(${u})`, A.isCloudBadUrl(u), B.isCloudBadUrl(u));
}

const entries = ['*.example.com', 'ab?.foo.com', '*.*', 'x.com/path', bad0, official0, '#comment', ''];
for (const e of entries) {
  for (const k of ['cloudBlack', 'builtinBlack', 'customBlack', 'cloudWhite']) {
    eq(`compileWildEntry(${e},${k})`, A.compileWildEntry(e, k), B.compileWildEntry(e, k));
  }
  eq(`wildPolicyOf(${entries.indexOf(e)})`, A.wildPolicyOf('cloudBlack'), B.wildPolicyOf('cloudBlack'));
}

// LIST_TEXT 的事实码化：形状从「[中文, 英文] 数组」变成「消息码」，比对语义（渲染结果）而不是形状
{
  const keys = Object.keys(B.LIST_TEXT).sort();
  eq('LIST_TEXT 键集合', Object.keys(A.LIST_TEXT).sort(), keys);
  for (const k of keys) eq('listReason(' + k + ')', A.listReason(k, 100), B.listReason(k, 100));
}
eq('thresholds', A.thresholds, B.thresholds);
eq('CATEGORIES', A.CATEGORIES, B.CATEGORIES);
eq('STRONG_FEATURES', A.STRONG_FEATURES, B.STRONG_FEATURES);
{
  const a = A.wildHelpLines('cloudBlack');
  const b = B.wildHelpLines('cloudBlack');
  if (!EN) {
    eq('wildHelpLines(cloudBlack)', a, b);
  } else {
    // 英文模式下这些说明由事实码直接产出；旧实现靠界面词典 + 正则表事后翻译。
    // 这里断言的是「不残留中文」与「行数不变」，而不是逐字节相同。
    eq('wildHelpLines 行数', a.length, b.length);
    eq('wildHelpLines 英文无中文残留', a.every((l) => !/[一-龥]/.test(l)), true);
  }
}
eq('resolveListTier(bad0)', A.resolveListTier(bad0, 'https://' + bad0 + '/', {}), B.resolveListTier(bad0, 'https://' + bad0 + '/', {}));
eq('resolveCorrectSite(official0)', A.resolveCorrectSite(official0), B.resolveCorrectSite(official0));

/* ---------------- 结果 ---------------- */
console.log(`\n差异测试[${process.env.SF_DIFF_LANG || 'zh'}]：${passed} 项一致 / ${fail} 项不一致`);
if (fail) console.log('提示：先看上面第一条 FAIL，通常是漏搬一段代码或缓存被搬丢。');
process.exit(fail ? 1 : 0);
