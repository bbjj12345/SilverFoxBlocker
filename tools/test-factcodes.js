#!/usr/bin/env node
'use strict';
/**
 * tools/test-factcodes.js —— 事实码词条表的完整性守卫（P1 事实码化配套）
 *
 * 事实码化把「句子」从领域层搬到 src/i18n/catalog/facts.js 之后，新的失败模式是：
 *   ① 领域层写了一个码，词条表里没有 → 界面上出现 [CODE]（看得见，但很难看）
 *   ② 词条表里有一条，代码里没人用 → 死词条，改文案时没人知道该不该留
 *   ③ 加了新语言，只补了一半词条 → 那个语言下一条条变成 [CODE]
 * 这三件事静态可查，所以进测试 —— 不靠人记。
 *
 * 用法：node tools/test-factcodes.js [--verbose]
 * 退出码：0 通过 / 1 失败
 */
const fs = require('fs');
const path = require('path');
const { scan } = require('./lib/js-scan.js');

const ROOT = path.resolve(__dirname, '..');
const VERBOSE = process.argv.includes('--verbose');

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; if (VERBOSE) console.log('  ok   ' + name); return; }
  fail++;
  console.log('  FAIL ' + name + (extra ? ' | ' + extra : ''));
}

/* ---------- 收集源码里用到的码 ---------- */
function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.name.endsWith('.js')) out.push(p);
  }
  return out;
}
const files = walk(path.join(ROOT, 'src'), [])
  .filter((f) => !f.includes(path.join('src', 'i18n', 'catalog')));

const used = new Map(); // code -> [file]
for (const f of files) {
  const code = scan(fs.readFileSync(f, 'utf8'), { keepStrings: true });
  for (const m of code.matchAll(/\bM\(\s*'([A-Z][A-Z0-9_]*)'/g)) {
    const c = m[1];
    if (!used.has(c)) used.set(c, []);
    used.get(c).push(path.relative(ROOT, f));
  }
  // joinM(x, 'CODE') / joinM(parts, "CODE") 里的分隔符码
  for (const m of code.matchAll(/joinM\([^,]+,\s*'([A-Z][A-Z0-9_]*)'/g)) {
    if (!used.has(m[1])) used.set(m[1], []);
    used.get(m[1]).push(path.relative(ROOT, f));
  }
}

/* ---------- 载入词条表与语言注册表 ---------- */
(async () => {
  const { FACTS } = await import('../src/i18n/catalog/facts.js');
  const { SRC_LABELS } = await import('../src/i18n/catalog/src-labels.js');
  // 两张表合并检查：判定词条（facts.js，只有 analyzer 用）与发现层短标签（src-labels.js，只有 resolver 用）。
  // 分开是为了不把 46 KB 词条表整份打进发现层的包，但"码有词条 / 无死词条 / 英文无汉字"这些
  // 契约对两张表一视同仁 —— 所以合并后再判。
  const TABLES = Object.assign({}, FACTS, SRC_LABELS);
  const locales = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/i18n/locales.json'), 'utf8'));
  const codes = Object.keys(TABLES);

  /* ① 用到的码都有词条 */
  const missing = [...used.keys()].filter((c) => !TABLES[c]);
  t('源码用到的 ' + used.size + ' 个事实码都有词条', missing.length === 0,
    missing.slice(0, 8).join(', '));

  /* ② 每条词条都覆盖注册表里的语言 */
  const noLocale = [];
  for (const c of codes) {
    for (const l of locales.list) {
      if (TABLES[c][l] == null) noLocale.push(c + '@' + l);
    }
  }
  t('词条表 ' + codes.length + ' 条覆盖全部 ' + locales.list.join('/') + ' 语言', noLocale.length === 0,
    noLocale.slice(0, 8).join(', '));

  /* ③ 没有死词条（词条表有、代码里没人用） */
  const RUNTIME_ONLY = new Set(['SEP_NONE', 'SEP_SEMI', 'SEP_LIST']); // 只由 joinM 的默认值引用
  const dead = codes.filter((c) => !used.has(c) && !RUNTIME_ONLY.has(c));
  t('没有死词条', dead.length === 0, dead.slice(0, 10).join(', '));

  /* ④ 每条词条的英文不含汉字（中文里出现英文是正常的，反过来是没翻译） */
  const cn = /[\u4e00-\u9fa5]/;
  const badEn = codes.filter((c) => typeof TABLES[c].en === 'string' && cn.test(TABLES[c].en));
  t('英文词条不含汉字', badEn.length === 0, badEn.slice(0, 8).join(', '));

  /* ⑤ 端到端：真实分析路径下不出现 [CODE] */
  const A = require(path.join(ROOT, 'rules/analyzer.js'));
  const fixtures = [
    { hostname: 'demo.test', url: 'https://demo.test/', protocol: 'https:' },
    { hostname: 'paypa1.com', url: 'https://paypa1.com/', protocol: 'https:', html: '<p>PayPal 官方下载</p>' },
    { hostname: 'dl.test', url: 'https://dl.test/', protocol: 'https:', html: '<a href="/setup.exe">下载</a>', links: [{ href: 'https://dl.test/setup.exe', text: '下载', download: 'setup.exe' }] },
    { hostname: 'x.com.cn', url: 'https://x.com.cn/', protocol: 'https:', html: '<footer>京ICP备12345678号</footer>' },
    { hostname: 'lockdown.test', url: 'http://lockdown.test/', protocol: 'http:', html: '<a href="/a.zip">解压密码 123</a>' }
  ];
  const leaks = [];
  for (const lang of locales.list) {
    global.window = { __sfLang: () => lang };
    delete require.cache[require.resolve(path.join(ROOT, 'rules/analyzer.js'))];
    const B = require(path.join(ROOT, 'rules/analyzer.js'));
    for (const f of fixtures) {
      const r = B.analyze(f);
      const s = JSON.stringify(r);
      if (/\[[A-Z][A-Z0-9_]*\]/.test(s)) leaks.push(lang + ':' + f.hostname);
    }
    for (const k of Object.keys(B.LIST_TEXT || {})) {
      if (/\[[A-Z][A-Z0-9_]*\]/.test(JSON.stringify(B.listReason(k, 0)))) leaks.push(lang + ':list:' + k);
    }
    if (/\[[A-Z][A-Z0-9_]*\]/.test(JSON.stringify(B.CATEGORIES))) leaks.push(lang + ':CATEGORIES');
    if (/\[[A-Z][A-Z0-9_]*\]/.test(JSON.stringify(B.wildHelpLines('cloudBlack')))) leaks.push(lang + ':wildHelp');
  }
  t('中英两种语言下渲染结果都没有 [CODE] 泄漏', leaks.length === 0, leaks.slice(0, 6).join(', '));

  /* ⑥ 发现层：短标签独立成表后，两种语言都要有词条（否则页面上会看到 [LBL_SRC_*]） */
  const rLeaks = [];
  for (const lang of locales.list) {
    global.window = { __sfLang: () => lang };
    delete require.cache[require.resolve(path.join(ROOT, 'rules/resource-resolver.js'))];
    const R = require(path.join(ROOT, 'rules/resource-resolver.js'));
    const g = await R.resolve('https://example.com/p.html', {
      inlineScripts: [{ text: 'var u="https://cdn.example.com/x.zip";' }],
      metaRefreshUrls: [{ url: '/m.zip', delay: 0 }],
      pageText: 'https://cdn.example.com/t.rar'
    }, { fetchFn: async () => ({ ok: false, status: 404, url: '', headers: { get: () => null }, text: async () => '' }) });
    const texts = (g.downloadLinks || []).map((d) => d.text);
    if (!texts.length) rLeaks.push(lang + ':无下载链接');
    for (const x of texts) {
      if (/\[[A-Z][A-Z0-9_]*\]/.test(x) || !x) rLeaks.push(lang + ':' + x);
    }
    if (lang === 'en' && texts.some((x) => /[\u4e00-\u9fff]/.test(x))) rLeaks.push('en:短标签含中文');
  }
  t('发现层短标签在中英两种语言下都有词条且不泄漏 [CODE]', rLeaks.length === 0, rLeaks.slice(0, 6).join(', '));

  console.log(`\n事实码词条：${pass} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
