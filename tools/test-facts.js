#!/usr/bin/env node
'use strict';
/**
 * tools/test-facts.js —— PageFacts 契约测试（P1 第 1 步 1.3 的验收）
 *
 * 断言四件事：
 *   ① src/ 下的模块能被 Node **直接** import（不需要先打包）—— 这是"领域层可离线单测"的前提；
 *   ② createPageFacts 只做无损归一化：缺数组→空数组、缺字符串→空串，其余字段（含 _ 派生字段）原样保留；
 *   ③ 契约保真：analyze(createPageFacts(x)) 与 analyze(x) 判定完全一致（对同一批 fixtures）；
 *   ④ 契约表覆盖引擎真正读取的字段（防止"文档写了、代码不用"或反过来）。
 *
 * 跑法：node tools/test-facts.js
 */
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const A = require(path.join(ROOT, 'rules/analyzer.js'));

let fail = 0;
let total = 0;
function t(name, ok, extra) {
  total++;
  if (ok) return;
  fail++;
  console.log('FAIL ' + name + (extra ? ' | ' + String(extra).slice(0, 240) : ''));
}

(async () => {
  /* ① 直接 import src/ 模块 */
  let facts;
  try {
    facts = await import('../src/domain/model/facts.js');
  } catch (e) {
    t('src/ 模块可被 Node 直接 import', false, e && e.message);
    console.log(`\n结果：${total - fail} 通过 / ${fail} 失败`);
    process.exit(1);
  }
  t('src/ 模块可被 Node 直接 import', true);

  const { PAGE_FACT_FIELDS, ANALYSIS_RESULT_FIELDS, createPageFacts, missingRequired } = facts;

  /* ② 归一化语义 */
  const raw = { hostname: 'Example.COM', html: undefined };
  const f = createPageFacts(raw);
  t('hostname 归一化为小写', f.hostname === 'example.com', f.hostname);
  t('缺 html 补空串', f.html === '');
  t('缺 links/scripts 补空数组', Array.isArray(f.links) && Array.isArray(f.scripts));
  t('未知字段原样保留', createPageFacts({ hostname: 'a', _lowerHtml: 'x' })._lowerHtml === 'x');
  t('空输入不抛异常', createPageFacts(null).hostname === '' && createPageFacts(undefined).html === '');
  t('missingRequired 报出缺项', missingRequired({}).indexOf('hostname') !== -1);

  /* ③ 契约保真：归一化不改变判定 */
  // 注：hostname 为空时 analyze 会回落到 location.hostname（浏览器里才有），node 下不测这一支
  const corpus = [
    { hostname: 'demo.test' },
    { hostname: 'x.test', protocol: 'file:' },
    { hostname: 'dl.test', links: [{ href: 'https://dl.test/setup.exe', text: '下载' }], html: '<a href="/setup.exe">下载</a>' },
    { hostname: 'upd.test', title: '您的浏览器版本过低', html: '<div>插件版本过低 更新</div>' },
    { hostname: 'spa.test', html: '<div id="app"></div>' },
    { hostname: 'icp.test', html: '<a href="https://beian.miit.gov.cn">京ICP备12345678号</a>', text: '京ICP备12345678号' },
    { hostname: 'p.test', links: [{ href: 'https://p.test/a/b/setup_v1.2.exe' }] }
  ];
  const s = (o) => JSON.stringify(o);
  let allSame = true;
  for (const c of corpus) {
    if (!c.url) c.url = 'https://' + c.hostname + '/';
    if (!c.protocol) c.protocol = 'https:';   // 引擎会回落到 location.protocol（浏览器里才有）
    const a = A.analyze(c);
    const b = A.analyze(createPageFacts(c));
    if (s(a) !== s(b)) { allSame = false; t('契约保真：' + (c.hostname || '(空主机名)'), false, s(a).slice(0, 120) + ' vs ' + s(b).slice(0, 120)); }
  }
  if (allSame) t('契约保真：analyze(facts) === analyze(raw)', true);

  /* ④ 契约表 ↔ 实际读取的字段 */
  const engineSrc = fs.readFileSync(path.join(ROOT, 'src/domain/engine/index.js'), 'utf8');
  const read = new Set();
  const re = /\bdata\.([a-zA-Z_][a-zA-Z0-9_]*)/g;
  let m;
  while ((m = re.exec(engineSrc))) read.add(m[1]);
  const declared = new Set(Object.keys(PAGE_FACT_FIELDS));
  const undeclared = [...read].filter((k) => !declared.has(k) && !k.startsWith('_'));
  t('引擎读取的非派生字段都已在 facts.js 声明', undeclared.length === 0, '未声明: ' + undeclared.join(','));
  const unused = [...declared].filter((k) => !read.has(k));
  t('facts.js 没有"文档写了但引擎不读"的字段', unused.length === 0, '未使用: ' + unused.join(','));
  t('结果契约含 reasons/level/score', !!ANALYSIS_RESULT_FIELDS.reasons && !!ANALYSIS_RESULT_FIELDS.level && !!ANALYSIS_RESULT_FIELDS.score);

  console.log(`\n结果：${total - fail} 通过 / ${fail} 失败`);
  process.exit(fail ? 1 : 0);
})();
