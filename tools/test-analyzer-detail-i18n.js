// tools/test-analyzer-detail-i18n.js
// ---------------------------------------------------------------------------
// 回归测试：评分依据（reasons[].detail）在英文界面下必须是英文。
//
// 背景（2026-11-30）：detail 大多是「域名 / 计数 / 品牌词」现拼的整句，例如
//   `域名段「paypal」精确匹配品牌词「paypal」`
//   整串在词典里查不到，浮层与弹窗就只能显示中文（用户截图：标题是英文、
//   下面五行说明全是中文）。修法是在生成时按语言取（rules/analyzer.js 的 SFDT）。
//
// 本测试锁两件事：
//   ① 静态：analyzer.js 里每个 SFDT(zh, en) 的 en 必须是纯 ASCII（不能忘写英文，
//      也不能把中文抄进第二个参数）；且不允许再有「裸中文 detail」。
//   ② 动态：真跑 analyze()（window.__sfLang 返回 en / zh），断言英文下 reasons
//      的 detail 零汉字、中文下原样保留。
// ---------------------------------------------------------------------------
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;
const t = (name, ok, extra) => {
  if (ok) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? ' | ' + String(extra).slice(0, 200) : '')); }
};

const ROOT = path.join(__dirname, '..');
// P1 第 1 步：analyzer 已拆成 src/domain/{lists,engine} + src/i18n/legacy-sfdt。
// 静态断言读**源码**（人写的那份，不受打包器转义影响）；跑用例时读**产物**（rules/analyzer.js）。
const SRC = [
  path.join('src', 'domain', 'lists', 'index.js'),
  path.join('src', 'domain', 'engine', 'index.js'),
  path.join('src', 'i18n', 'legacy-sfdt.js')
].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8')).join('\n');
const BUNDLE = fs.readFileSync(path.join(ROOT, 'rules', 'analyzer.js'), 'utf8');
const CN = /[\u4e00-\u9fa5]/;

// =====================================================================
// ① 静态检查：SFDT 的第二个参数必须是英文
// =====================================================================
// 逐个 SFDT( 找配对右括号（跳过字符串 / 模板串），再按顶层逗号切成两个参数。
function splitArgs(src, openIdx) {
  let depth = 0, i = openIdx + 1, mode = null;
  const args = [];
  let start = openIdx + 1;
  for (; i < src.length; i++) {
    const c = src[i];
    if (mode) {
      if (c === '\\') { i++; continue; }
      if (c === mode) mode = null;
      continue;
    }
    if (c === '\'' || c === '"' || c === '`') { mode = c; continue; }
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      if (depth === 0 && c === ')') { args.push(src.slice(start, i)); return args; }
      depth--;
    } else if (c === ',' && depth === 0) {
      args.push(src.slice(start, i));
      start = i + 1;
    }
  }
  return args;
}

const calls = [];
const reCall = /SFDT\(/g;
let m;
while ((m = reCall.exec(SRC))) {
  if (/function\s+$/.test(SRC.slice(Math.max(0, m.index - 12), m.index))) continue; // 函数定义处，不是调用
  const args = splitArgs(SRC, m.index + 4);
  calls.push({ at: m.index, args });
}
// 事实码化之后，领域层不该再有任何 SFDT 调用（只有 legacy-sfdt.js 里的函数定义本身）。
// 这条从「至少 30 处」翻转为「必须为 0」：它现在守的是"别把句子又写回领域层"。
t('领域层已无 SFDT 调用（句子全部走事实码）', calls.length === 0, '残留 ' + calls.length + ' 处');

const twoArg = calls.filter((c) => c.args.length === 2);
t('SFDT 都是一式两份参数（zh / en）', twoArg.length === calls.length,
  '参数个数异常的调用 ' + (calls.length - twoArg.length));

// 英文参数里可能嵌着「内层」的 SFDT（如 SFDT('无', 'none')），那是中文侧的默认值，
// 检查前先剥掉内层调用，只看真正的英文句子。
const stripInner = (x) => {
  let out = String(x);
  for (let i = 0; i < 6; i++) {
    const next = out.replace(/SFDT\([^()]*\)/g, '');
    if (next === out) break;
    out = next;
  }
  return out;
};
const badEn = twoArg.filter((c) => CN.test(stripInner(c.args[1])));
t('SFDT 的英文参数里没有汉字', badEn.length === 0,
  badEn.slice(0, 2).map((c) => c.args[1].trim().slice(0, 60)).join(' / '));

const emptyEn = twoArg.filter((c) => !c.args[1].trim());
t('SFDT 的英文参数都非空', emptyEn.length === 0);

// 同义反复：英文参数不能与中文参数一字不差（说明只抄了中文）
const same = twoArg.filter((c) => c.args[0].trim() === c.args[1].trim());
t('SFDT 的英文参数不是中文参数的复制', same.length === 0, same.length + ' 处');

// =====================================================================
// ② 静态检查：不允许再有「裸中文 detail」
// =====================================================================
const lines = SRC.split('\n');
const naked = [];
lines.forEach((line, i) => {
  if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;                 // 注释
  if (!/detail\s*:|detail\s*=/.test(line)) return;
  if (line.includes('SFDT(')) return;                          // 已包
  const code = line.replace(/\/\/.*$/, '');
  if (!CN.test(code)) return;
  // 名单文案（LIST_TEXT）已进词典，这里只查 detail 赋值/实参
  if (/'([^']*[\u4e00-\u9fa5][^']*)'/.test(code) || /`[^`]*[\u4e00-\u9fa5]/.test(code)) {
    naked.push((i + 1) + ': ' + code.trim().slice(0, 90));
  }
});
// LIST_TEXT 的 11 条（云端/内置/自定义 × 黑/白 + 例外 + 路径级）走词典，允许出现
const ALLOW = /(该域名在|该页面链接命中|已跳过拦截)/;
const nakedReal = naked.filter((x) => !ALLOW.test(x));
t('没有裸中文的评分依据（未走 SFDT）', nakedReal.length === 0, nakedReal.slice(0, 3).join(' || '));

// =====================================================================
// ③ 动态：真跑 analyze()
// =====================================================================
function loadAnalyzer(lang) {
  // lang 也可以是函数（语言可在同一实例上变化，用于测「缓存不得跨语言复用」）
  const getLang = (typeof lang === 'function') ? lang : () => lang;
  const sandbox = {
    window: { __sfLang: getLang },
    console,
    URL,
    Set,
    Map,
    Math,
    JSON,
    Date,
    RegExp,
    String,
    Number,
    Array,
    Object,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout,
    clearTimeout
  };
  // analyzer 的检测器全部依赖 IOCS（词表/规则表），沙箱里没有 require，必须显式注入
  sandbox.window.SF_IOCS = require(path.join(ROOT, 'rules', 'iocs.js'));
  sandbox.self = sandbox;        // 模拟 service worker 侧的 self
  sandbox.globalThis = sandbox;
  sandbox.module = { exports: {} };
  vm.createContext(sandbox);
  vm.runInContext(BUNDLE, sandbox, { filename: 'analyzer.js' });
  return sandbox.module.exports && sandbox.module.exports.analyze
    ? sandbox.module.exports
    : sandbox.self.SF_ANALYZER;
}

const fixtures = {
  protocol: { hostname: 'x.test', protocol: 'file:' },
  localhost: { hostname: 'localhost', protocol: 'https:' },
  spoofExe: {
    hostname: 'paypal-secure-login.xyz',
    protocol: 'https:',
    html: '<html><body><h1>Official paypal download</h1><a href="http://cdn.evil.top/setup.exe">download</a></body></html>',
    links: [{ href: 'http://cdn.evil.top/setup.exe', text: 'download' }],
    metrics: {
      domElementCount: 30, textLength: 120, scriptCount: 2,
      inlineScriptCount: 2, externalScriptCount: 0, iframeCount: 0, emojiDensity: 0
    },
    scripts: [], iframeSrcs: [],
    _titleHtmlLower: 'official paypal download',
    _lowerHtml: '', _joinedScripts: '', _joinedScriptsLower: ''
  },
  cloudDisk: {
    hostname: 'free-soft.top',
    protocol: 'https:',
    html: '<a href="https://pan.baidu.com/s/xxxx">下载</a>',
    links: [{ href: 'https://pan.baidu.com/s/xxxx', text: '下载' }],
    metrics: { domElementCount: 40, textLength: 200, scriptCount: 1, inlineScriptCount: 1, externalScriptCount: 0, iframeCount: 0, emojiDensity: 0 },
    scripts: [], iframeSrcs: [],
    _titleHtmlLower: '下载', _lowerHtml: '', _joinedScripts: '', _joinedScriptsLower: ''
  }
};

let A;
try { A = loadAnalyzer('en'); } catch (e) { A = null; }
t('analyzer.js 能在隔离沙箱里加载', !!A && typeof A.analyze === 'function', A ? '' : '加载失败');

if (A) {
  t('SFDT 已导出（供其它模块/测试使用）', typeof A.SFDT === 'function');

  const resultsEn = {};
  Object.keys(fixtures).forEach((k) => {
    try { resultsEn[k] = A.analyze(fixtures[k]); } catch (e) { resultsEn[k] = { reasons: [], error: e.message }; }
  });

  const allReasons = [];
  Object.keys(resultsEn).forEach((k) => (resultsEn[k].reasons || []).forEach((r) => allReasons.push([k, r])));
  t('英文模式下确实产生了评分依据（用例有效）', allReasons.length >= 4, '实际 ' + allReasons.length);

  const cnDetails = allReasons.filter(([, r]) => CN.test(r.detail || ''));
  t('英文模式：所有 detail 零汉字', cnDetails.length === 0,
    cnDetails.slice(0, 3).map(([k, r]) => k + ' → ' + r.detail).join(' || '));

  t('英文模式：protocol 早退的说明是英文',
    /non-http\(s\) protocol/.test((resultsEn.protocol.reasons[0] || {}).detail || ''),
    (resultsEn.protocol.reasons[0] || {}).detail);
  t('英文模式：localhost 早退的说明是英文',
    /loopback address/.test((resultsEn.localhost.reasons[0] || {}).detail || ''),
    (resultsEn.localhost.reasons[0] || {}).detail);

  const spoofDetail = (resultsEn.spoofExe.reasons || []).map((r) => r.detail).join(' | ');
  t('英文模式：域名仿冒依据译成英文', /brand keyword/.test(spoofDetail), spoofDetail.slice(0, 120));
  t('英文模式：.exe 直链依据译成英文', /\.exe direct link/.test(spoofDetail), spoofDetail.slice(0, 120));
  t('英文模式：bits 之间用英文分隔符（; ）',
    !/；/.test(spoofDetail), spoofDetail.slice(0, 120));
}

// 中文模式必须原样（不能因为补丁把中文弄没了）
const Z = loadAnalyzer('zh');
const zhRes = Z.analyze(fixtures.spoofExe);
const zhDetail = (zhRes.reasons || []).map((r) => r.detail).join(' | ');
t('中文模式：评分依据仍是中文原句', /域名段「paypal」精确匹配品牌词「paypal」/.test(zhDetail), zhDetail.slice(0, 120));
t('中文模式：bits 之间仍用「；」', /；/.test(zhDetail), zhDetail.slice(0, 120));
t('中文模式：protocol 早退说明仍是中文',
  /非 http\(s\) 协议/.test((Z.analyze(fixtures.protocol).reasons[0] || {}).detail || ''));

// 没有 __sfLang（后台 / node 测试 / 词典构建）时按中文，行为与旧版一致
const noLang = loadAnalyzer(undefined);
const nRes = noLang.analyze(fixtures.spoofExe).reasons.map((r) => r.detail).join(' | ');
t('没有语言来源时退回中文（不破坏后台/测试路径）', /域名段「paypal」/.test(nRes), nRes.slice(0, 100));

// =====================================================================
// ⑤ 缓存不得跨语言复用（2026-12-01）
//   品牌仿冒 / 拼写变体两条 host 级缓存里存的是**已经拼好的 detail 整句**，
//   语言一变还命中旧条目 ⇒ 中文界面下重跑分析拿回英文依据，卡片照样半英半中。
// =====================================================================
{
  const holder = { lang: 'en' };
  const M = loadAnalyzer(() => holder.lang);
  const enRun = M.analyze(fixtures.spoofExe);
  const enSpoof = (enRun.reasons || []).map((r) => r.detail).join(' | ');
  t('缓存测试前置：英文模式下确实拿到了英文依据（用例有效）', /brand keyword/.test(enSpoof), enSpoof.slice(0, 120));

  holder.lang = 'zh';
  const zhRun = M.analyze(fixtures.spoofExe);
  const zhSpoof = (zhRun.reasons || []).map((r) => r.detail).join(' | ');
  t('切中文后重跑：域名仿冒依据回到中文（不复用英文缓存）',
    /域名段「paypal」精确匹配品牌词「paypal」/.test(zhSpoof), zhSpoof.slice(0, 160));
  t('切中文后重跑：所有非空依据都含中文（没有英文整句残留）',
    (zhRun.reasons || []).every((r) => !r.detail || CN.test(r.detail)),
    (zhRun.reasons || []).map((r) => r.detail).join(' | ').slice(0, 160));

  // 再切回英文：同样不得复用中文缓存
  holder.lang = 'en';
  const backRun = M.analyze(fixtures.spoofExe);
  const backSpoof = (backRun.reasons || []).map((r) => r.detail).join(' | ');
  t('再切回英文：依据回到英文', /brand keyword/.test(backSpoof), backSpoof.slice(0, 160));
  t('缓存键里带语言标签（静态）', /function _langTag\(\)/.test(SRC) && SRC.split('_langTag()').length === 4,
    '出现次数 ' + (SRC.split('_langTag()').length - 1));
}

// =====================================================================
// ⑥ 名单文案（LIST_TEXT）必须在调用时取语言（2026-12-01）
//   旧实现把 detail 写成纯中文字符串常量，模块加载时就固化：
//   英文界面下 label 被词典译成 "Cloud blocklist"，detail 仍是中文整句
//   ⇒ popup 里「标题英文、依据中文」。popup 只翻译 label，detail 直接输出。
// =====================================================================
{
  const holder = { lang: 'en' };
  const A = loadAnalyzer(() => holder.lang);
  const enR = A.listReason('cloudBlack', 100);
  t('名单文案：英文界面下 detail 是英文整句', /cloud malicious-domain blacklist/.test(enR.detail), enR.detail);
  t('名单文案：英文界面下 label 也是英文（事实码在入口渲染，不再靠词典事后翻译）',
    enR.label === 'Cloud blocklist', enR.label);
  t('名单文案：英文 detail 不含汉字', !/[\u4e00-\u9fa5]/.test(enR.detail), enR.detail);

  holder.lang = 'zh';
  const zhR = A.listReason('cloudBlack', 100);
  t('名单文案：切回中文后 detail 回到中文', /云端恶意域名黑名单/.test(zhR.detail), zhR.detail);

  // 路径级 / 例外类也必须成对，避免只改了一半
  const keys = ['cloudWhitePath', 'cloudException', 'builtinException', 'customException'];
  const _dbg = [];
  const okAll = keys.every((k) => {
    holder.lang = 'en'; const e = A.listReason(k, 0).detail;
    holder.lang = 'zh'; const z = A.listReason(k, 0).detail;
    // 注意：英文句子含空格，不能用「连续 20 个字母」判断，改看长度 + 有无汉字
    const ok = e.length > 20 && !/[\u4e00-\u9fa5]/.test(e) && /[\u4e00-\u9fa5]/.test(z);
    if (!ok) _dbg.push(k + ' => ' + JSON.stringify(e.slice(0, 60)));
    return ok;
  });
  t('名单文案：路径级 / 例外类同样是双语对', okAll, _dbg.join(' ; '));

  t('名单文案只存事实码（静态：LIST_TEXT 里是 M(...) 而不是中英双语数组）',
    /cloudBlack: \{ label: M\('LBL_LIST_CLOUD_BLACK'\), detail: M\('LIST_CLOUD_BLACK_DETAIL'\) \}/.test(SRC));
}

// =====================================================================
// ④ 「正在分析」横幅与弹窗排版（同轮两个小修复）
// =====================================================================
const contentSrc = fs.readFileSync(path.join(ROOT, 'content', 'content.js'), 'utf8');
const barBlock = contentSrc.slice(contentSrc.indexOf('function showAnalyzingHint()'), contentSrc.indexOf('function hideAnalyzingHint()'));
t('分析横幅渲染后调用语言层（否则整条横幅一直是中文）',
  /__sfLocalize/.test(barBlock), 'showAnalyzingHint 里没有 __sfLocalize');

const popupSrc = fs.readFileSync(path.join(ROOT, 'ui', 'popup.js'), 'utf8');
const unknownBlock = popupSrc.slice(popupSrc.indexOf('const unknown = (txt) =>'), popupSrc.indexOf('// 「跳过评分」的几种情形'));
t('弹窗：错误说明不再塞进等级徽章', !/levelEl\.textContent = txt/.test(unknownBlock));
t('弹窗：错误说明写进依据行', /reasonsEl\.textContent = txt/.test(unknownBlock));
t('弹窗：等级徽章保持短词「未知」', /levelEl\.textContent = '未知'/.test(unknownBlock));

const cssSrc = fs.readFileSync(path.join(ROOT, 'ui', 'popup.css'), 'utf8');
t('弹窗样式：徽章有宽度上限（防长文本撑爆整行）', /\.site-badge \{[^}]*max-width/.test(cssSrc));
t('弹窗样式：等级文字可断行', /\.site-level \{[^}]*overflow-wrap/.test(cssSrc));

// =====================================================================
// ⑤ 判据名称/说明（LBL_* / DSC_*）与词典必须逐条对齐（2026-12-16）
// ---------------------------------------------------------------------
// 背景：设置页「检测与拦截」的判据列表由 analyzer 运行时生成，界面英文层靠
//   ui/i18n-en.js 按「中文整串」查表。原先把 analyzer 判据文案的译文另存一份在
//   tools/i18n_analyzer.json（手工维护），改 facts.js 里的 DSC_* 中文后那份副本
//   没跟着改：旧键变成死键、新中文查不到，英文界面上就留下几条中文说明。
// 现在直接拿 facts.js 的 zh_CN → en_US 当唯一真源校验词典，缺一条就红。
// =====================================================================
console.log('\n⑤ 判据词条单一真源（facts.js ↔ ui/i18n-en.js）');
const { spawnSync } = require('child_process');
const parityScript = [
  "import { FACTS } from './src/i18n/catalog/facts.js';",
  "import { SF_I18N_EN } from './ui/i18n-en.js';",
  "const bad=[];let n=0;const byZh={};",
  "for (const [k,v] of Object.entries(FACTS)) {",
  "  if (!v || typeof v.zh_CN!=='string' || typeof v.en_US!=='string') continue;",
  "  if (v.zh_CN.length<2 || /^[，。；、：,.;:\\s]+$/.test(v.zh_CN)) continue;",
  "  (byZh[v.zh_CN] = byZh[v.zh_CN] || []).push({ k, en: v.en_US });",
  "}",
  "for (const [zh, arr] of Object.entries(byZh)) {",
  "  const vals = new Set(arr.map((x) => x.en));",
  "  if (vals.size > 1) continue;",  // 同一中文在词条表里有大小写不同的两处（标签 / 片段），跳过歧义项
  "  n++;",
  "  if (SF_I18N_EN[zh] !== arr[0].en) bad.push(arr[0].k+' :: '+zh.slice(0,30)+' => '+(SF_I18N_EN[zh]||'<missing>'));",
  "}",
  "console.log(JSON.stringify({n,bad}));"
].join('');
const pr = spawnSync(process.execPath, ['--input-type=module', '-e', parityScript], { cwd: ROOT, encoding: 'utf8' });
let parity = { n: 0, bad: [] };
try { parity = JSON.parse((pr.stdout || '{}').trim().split('\n').pop()); } catch (e) {}
t('facts.js 的静态中文词条全部在 ui/i18n-en.js 里且译文一致', parity.n > 100 && parity.bad.length === 0,
  '共 ' + parity.n + ' 条，缺/不一致 ' + (parity.bad || []).length + '：' + (parity.bad || []).slice(0, 4).join(' | '));
/* 5 条本轮修复的判据说明必须真在词典里（按各自独特前缀查） */
const AN_EN = fs.readFileSync(path.join(ROOT, 'ui', 'i18n-en.js'), 'utf8');
t('本轮 5 条判据说明的中文原文都已收进英文词典', [
  '域名含品牌词/编辑距离近似，命中任意一个品牌词即加 60 分；',
  '仅对 .cn 域名判断：.cn 属境内注册',
  '按「下载入口占比」与「外链分散度」合成',
  '下载/可执行链接指向与页面不同的域名：每条 +10 分',
  '非官方域名却使用「官方下载/安全下载」等话术：按出现处数累加'
].every((s) => AN_EN.includes(JSON.stringify(s).slice(1, -1).slice(0, 24))));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
