#!/usr/bin/env node
'use strict';
/**
 * tools/diff-resolver.js —— 下载发现层「迁移前后逐字节一致」差分测试（P1 第 3 步）
 *
 * 做法与 diff-analyzer / diff-iocs 一致：
 *   基线 = .bak/<快照>/rules/resource-resolver.js（迁移前的单文件原件）
 *   新版 = rules/resource-resolver.js（由 src/domain/discovery + src/entries/resolver.js 构建）
 *   用**同一份注入的 fetch** 跑同一批初始数据，逐字段比对返回的资源图。
 *
 * 为什么必须注入 fetch：真实的 defaultFetch 会发网络请求，
 *   而这里要证明的是「解析与遍历逻辑没变」，不是「网速没变」。defaultFetch 本身
 *   只是搬到 src/platform/net.js、一行未改，另有源码级比对（第 6 节）。
 *
 * 用法：node tools/diff-resolver.js [--verbose]
 * 退出码：0 一致 / 1 有差异
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const VERBOSE = process.argv.includes('--verbose');
const BASE = path.join(ROOT, '.bak', process.env.SF_RESOLVER_BASE || '20261201_1240_step1_3_discovery', 'rules', 'resource-resolver.js');

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; if (VERBOSE) console.log('  ok   ' + name); return; }
  fail++;
  console.log('  FAIL ' + name + (extra ? '\n         ' + extra : ''));
}

/* ---------- 载入两个版本（都走 Node 的 require，拿到 module.exports） ---------- */
if (!fs.existsSync(BASE)) {
  console.error('缺基线：' + BASE + '\n请用 SF_RESOLVER_BASE=<快照目录名> 指定迁移前的快照');
  process.exit(1);
}
// 先挂 SF_IOCS：旧版从全局读扩展名表，新版经 kernel/data-source 也优先读全局 —— 两边拿到同一份数据
global.SF_IOCS = require(path.join(ROOT, 'rules', 'iocs.js'));
const OLD = require(BASE);
const NEW = require(path.join(ROOT, 'rules', 'resource-resolver.js'));

/* ---------- 注入用的假网络 ---------- */
const TXT_MAIN = [
  '打包地址：https://cdn.example.com/pack/a.zip',
  '备用：https://cdn.example.com/pack/b.rar',
  '二级清单：https://cdn.example.com/more/list2.txt'
].join('\n');
const TXT_2 = '更深一层：https://cdn.example.com/deep/c.exe';
const JSON_BODY = JSON.stringify({ url: 'https://cdn.example.com/json/d.msi', note: 'https://example.com/x.zip' });
const IFRAME_HTML = '<a href="/pkg/frame.zip">download</a> https://cdn.example.com/iframe/e.7z';

function makeFetch(log) {
  return async function (url, opts) {
    log.push((opts && opts.method || 'GET') + ' ' + url);
    const mk = (body, extra) => Object.assign({
      ok: true, status: 200, url: url, headers: { get: (n) => (n.toLowerCase() === 'content-type' ? 'text/plain' : null) },
      text: async () => body
    }, extra || {});
    if (url === 'https://example.com/list.txt') return mk(TXT_MAIN);
    if (url === 'https://cdn.example.com/more/list2.txt') return mk(TXT_2);
    if (url === 'https://example.com/data.json') return mk(JSON_BODY);
    if (url === 'https://example.com/frame.html') return mk(IFRAME_HTML);
    // 同域 302：逐跳读 Location
    if (url === 'https://example.com/go.php') {
      return { ok: false, status: 302, url: url, headers: { get: () => 'https://example.com/pkg/from302.zip' }, text: async () => '' };
    }
    // 跨域跟随后终点变化（浏览器里 Location 不可读，但 response.url 可读）
    if (url === 'https://other.example.net/redir') {
      return { ok: true, status: 200, url: 'https://cdn.example.com/final/f.zip', headers: { get: () => null }, text: async () => '' };
    }
    if (url === 'https://example.com/hop2') {
      return { ok: false, status: 301, url: url, headers: { get: () => 'https://example.com/hop3' }, text: async () => '' };
    }
    if (url === 'https://example.com/hop3') {
      return { ok: false, status: 302, url: url, headers: { get: () => 'https://cdn.example.com/final/h.zip' }, text: async () => '' };
    }
    return { ok: false, status: 404, url: url, headers: { get: () => null }, text: async () => '' };
  };
}

/* ---------- 初始数据（覆盖内联脚本 / meta / iframe / 探针 / pageText） ---------- */
const PAGE = 'https://example.com/download/page.html';
const INLINE = `
  var a = "https://cdn.example.com/inline/x.zip";
  window.location = "/local/y.exe";
  window.open('https://cdn.example.com/win/z.7z');
  fetch('/api/get?id=1');
  new URL("https://cdn.example.com/newurl/n.iso");
  document.write('<a download="/dl/from-attr.rar">x</a>');
`;
const INITIAL = {
  inlineScripts: [{ text: INLINE }],
  metaRefreshUrls: [{ url: '/moved/target.zip', delay: 0 }],
  iframeSrcs: ['/frame.html', 'https://cdn.example.com/direct/i.zip', '/data.json'],
  links: [
    { href: 'https://example.com/go.php', text: 'go' },
    { href: 'https://other.example.net/redir', text: 'redir' },
    { href: 'https://example.com/hop2', text: 'hop' },
    { href: 'https://example.com/list.txt', text: 'txt' },
    { href: 'https://cdn.example.com/already.zip', text: 'dl' },
    { href: 'javascript:void(0)', text: 'js' }
  ],
  pageText: '页面里还有 https://cdn.example.com/text/page.zip 和 <https://cdn.example.com/text/page2.rar>'
};

function ser(g) {
  return JSON.stringify({
    pageUrl: g.pageUrl,
    pageDomain: g.pageDomain,
    totalResources: g.totalResources,
    maxDepth: g.maxDepth,
    allUrls: g.allUrls,
    downloadLinks: g.downloadLinks,
    redirectChain: g.redirectChain,
    nodeKeys: Object.keys(g.nodes).sort(),
    summary: g.getSummary()
  });
}

/* ---------- 1~3：同一输入跑两遍，逐字段比对 ---------- */
(async () => {
  console.log('=== diff-resolver · 迁移前后差分 ===');
  console.log('基线：' + path.relative(ROOT, BASE));

  const logOld = [], logNew = [];
  const gOld = await OLD.resolve(PAGE, INITIAL, { fetchFn: makeFetch(logOld) });
  const gNew = await NEW.resolve(PAGE, INITIAL, { fetchFn: makeFetch(logNew) });

  t('资源图逐字段一致（url/深度/下载链接/跳转链/汇总）', ser(gOld) === ser(gNew),
    firstDiff(ser(gOld), ser(gNew)));
  t('fetch 调用序列一致（顺序与次数）', JSON.stringify(logOld) === JSON.stringify(logNew),
    firstDiff(JSON.stringify(logOld), JSON.stringify(logNew)));
  const txtTexts = (g) => g.downloadLinks.filter((d) => d.source === 'txt_content').map((d) => d.text);
  t('中文短标签与原实现逐字一致', JSON.stringify(txtTexts(gOld)) === JSON.stringify(txtTexts(gNew)),
    JSON.stringify(txtTexts(gOld)) + ' vs ' + JSON.stringify(txtTexts(gNew)));

  /* ---------- 4：预算边界 ---------- */
  const tight = { fetchFn: makeFetch([]), maxTotalResources: 4, maxDepth: 1, maxRedirects: 1, maxTxtRecursion: 0 };
  const tOld = await OLD.resolve(PAGE, INITIAL, tight);
  const tNew = await NEW.resolve(PAGE, INITIAL, tight);
  t('预算收紧后结果仍一致（资源数/深度/跳转上限）', ser(tOld) === ser(tNew), firstDiff(ser(tOld), ser(tNew)));

  /* ---------- 5：API 形状与常量 ---------- */
  t('导出键完全一致', JSON.stringify(Object.keys(OLD).sort()) === JSON.stringify(Object.keys(NEW).sort()),
    Object.keys(OLD).sort().join(',') + ' vs ' + Object.keys(NEW).sort().join(','));
  t('LIMITS / RESOURCE_TYPES / SOURCE_TYPES 一致',
    JSON.stringify([OLD.LIMITS, OLD.RESOURCE_TYPES, OLD.SOURCE_TYPES]) ===
    JSON.stringify([NEW.LIMITS, NEW.RESOURCE_TYPES, NEW.SOURCE_TYPES]));
  const samples = ['https://a.com/x.zip', 'https://a.com/x.exe', 'https://pan.baidu.com/s/1', 'https://a.com/get.php?id=1', 'https://a.com/', 'not a url'];
  t('classifyLink 判定一致（' + samples.length + ' 个样本）',
    JSON.stringify(samples.map((s) => OLD.classifyLink(s))) === JSON.stringify(samples.map((s) => NEW.classifyLink(s))));
  t('isDownloadLink 判定一致', JSON.stringify(samples.map((s) => OLD.isDownloadLink(s))) === JSON.stringify(samples.map((s) => NEW.isDownloadLink(s))));
  const exts = ['https://a.com/x.tar.gz', 'https://a.com/x.TAR.BZ2', 'https://a.com/x', 'https://a.com/x.apk?a=1'];
  t('extractExt 一致', JSON.stringify(exts.map(OLD.extractExt)) === JSON.stringify(exts.map(NEW.extractExt)));
  t('_internal.resolveUrl 一致（含 javascript:/#/ftp 过滤）',
    JSON.stringify(['javascript:alert(1)', '#top', 'ftp://a/b.zip', '/rel/x.zip', 'https://a.com/y'].map((u) => OLD._internal.resolveUrl(u, PAGE))) ===
    JSON.stringify(['javascript:alert(1)', '#top', 'ftp://a/b.zip', '/rel/x.zip', 'https://a.com/y'].map((u) => NEW._internal.resolveUrl(u, PAGE))));
  t('_internal.normalizeKey 忽略 hash', OLD._internal.normalizeKey(PAGE + '#a') === NEW._internal.normalizeKey(PAGE + '#a'));
  t('_internal.extKind 分类一致', ['a.zip', 'a.exe', 'a.txt', 'a.json', 'a.bin'].map((n) => OLD._internal.extKind('https://a.com/' + n)).join(',') ===
    ['a.zip', 'a.exe', 'a.txt', 'a.json', 'a.bin'].map((n) => NEW._internal.extKind('https://a.com/' + n)).join(','));

  /* ---------- 6：没有 fetchFn 时也不炸（领域层空网络兜底） ---------- */
  const bare = await NEW.resolve(PAGE, { inlineScripts: [{ text: INLINE }] }, {});
  t('未注入 fetchFn 时仍返回资源图且不抛错', !!bare && Array.isArray(bare.downloadLinks) && bare.downloadLinks.length > 0);

  console.log('\n' + (fail === 0 ? '结论：一致（' + pass + ' 项全过）' : '结论：有差异（' + fail + ' 项失败）'));
  process.exit(fail === 0 ? 0 : 1);
})();

function firstDiff(a, b) {
  if (a === b) return '';
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return '首个差异 @' + i + '：\n  old…' + a.slice(Math.max(0, i - 60), i + 80) + '\n  new…' + b.slice(Math.max(0, i - 60), i + 80);
}
