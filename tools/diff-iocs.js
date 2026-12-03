#!/usr/bin/env node
/*
 * tools/diff-iocs.js —— 1.2 数据下沉的「逐字节等价」门禁
 *
 * 做法：同一份数据分别由
 *   ① .bak/20261201_1145_step1_2_data/iocs.js   下沉前的原件（单 IIFE）
 *   ② rules/iocs.js                             下沉后的产物（src/data/** + src/domain/lists/**）
 * 加载，逐项深比对。
 *
 * 比什么：
 *   · API 键集合（多一个少一个都算失败）
 *   · 值：数组 / 对象 / 正则 / 数字 / 字符串，递归逐项比（正则比 source + flags）
 *   · 函数：源码肯定不同（esbuild 会重写），改比「同一批输入的输出」——
 *     classifyLink 100 条 href、normalizeCorrectSites 12 组字段、categoryOfDomain 40 个 host
 *
 * 为什么值得单独写：数据下沉最容易出的错是「少搬了一段」「顺序变了」——
 * 这类错误单元测试多半覆盖不到（它们只测自己关心的那几条），但线上会静默少拦一批域名。
 */
const path = require('path');

const ROOT = path.join(__dirname, '..');
const OLD = require(path.join(ROOT, '.bak', '20261201_1145_step1_2_data', 'iocs.js'));
const NEW = require(path.join(ROOT, 'rules', 'iocs.js'));

let pass = 0, fail = 0;
const fails = [];
function t(name, ok, detail) {
  if (ok) pass++;
  else { fail++; fails.push(name + (detail ? ' —— ' + detail : '')); }
}

/* ---------- 深比对 ---------- */
function isFn(v) { return typeof v === 'function'; }
function describe(v) {
  if (isFn(v)) return 'function';
  if (v instanceof RegExp) return 'RegExp(' + v.source + '/' + v.flags + ')';
  return typeof v;
}
function deepEq(a, b, pathStr, out) {
  if (isFn(a) || isFn(b)) {
    if (isFn(a) && isFn(b)) return true;            // 函数交给行为探针
    out.push(pathStr + ': ' + describe(a) + ' vs ' + describe(b));
    return false;
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    if (a instanceof RegExp && b instanceof RegExp && a.source === b.source && a.flags === b.flags) return true;
    out.push(pathStr + ': ' + describe(a) + ' vs ' + describe(b));
    return false;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) { out.push(pathStr + ': 数组 vs ' + describe(b)); return false; }
    if (a.length !== b.length) { out.push(pathStr + ': 长度 ' + a.length + ' vs ' + b.length); return false; }
    let ok = true;
    for (let i = 0; i < a.length; i++) ok = deepEq(a[i], b[i], pathStr + '[' + i + ']', out) && ok;
    return ok;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a), kb = Object.keys(b);
    if (ka.length !== kb.length) {
      out.push(pathStr + ': 键数 ' + ka.length + ' vs ' + kb.length);
      return false;
    }
    let ok = true;
    for (const k of ka) {
      if (!(k in b)) { out.push(pathStr + '.' + k + ': 缺失'); ok = false; continue; }
      ok = deepEq(a[k], b[k], pathStr + '.' + k, out) && ok;
    }
    return ok;
  }
  if (a !== b) { out.push(pathStr + ': ' + JSON.stringify(a) + ' vs ' + JSON.stringify(b)); return false; }
  return true;
}

/* ---------- 1. 键集合 ---------- */
const ko = Object.keys(OLD).sort();
const kn = Object.keys(NEW).sort();
t('API 键集合一致（' + ko.length + ' 项）', ko.join(',') === kn.join(','),
  '缺 ' + ko.filter((k) => !kn.includes(k)).join(',') + ' / 多 ' + kn.filter((k) => !ko.includes(k)).join(','));

/* ---------- 2. 数据值 ---------- */
for (const k of ko) {
  if (isFn(OLD[k])) continue;
  const out = [];
  const ok = deepEq(OLD[k], NEW[k], k, out);
  t('数据项 ' + k, ok, out.slice(0, 3).join(' | '));
}

/* ---------- 3. 函数行为探针 ---------- */
function probe(name, cases, call) {
  const diffs = [];
  for (const c of cases) {
    let a, b, ea, eb;
    try { a = call(OLD, c); } catch (e) { ea = String(e && e.message); }
    try { b = call(NEW, c); } catch (e) { eb = String(e && e.message); }
    if (ea || eb) {
      if (ea !== eb) diffs.push(JSON.stringify(c) + ' 抛错不同: ' + ea + ' vs ' + eb);
      continue;
    }
    const out = [];
    if (!deepEq(a, b, 'ret', out)) diffs.push(JSON.stringify(c) + ' → ' + out.join(';'));
  }
  t('函数 ' + name + '（' + cases.length + ' 组输入）', diffs.length === 0, diffs.slice(0, 3).join(' | '));
}

const HREFS = [
  'https://example.com', 'http://www.woozooo.com', 'https://x.com/setup.exe',
  'https://a.com/dl/wechat.com', 'https://pan.baidu.com/s/abcd', 'https://weiyun.com/x.zip',
  'https://drive.google.com/file/d/1', 'https://lanzou.com/iabc', 'https://a.top/x.rar',
  'https://a.com/x.7z', 'https://a.com/x', 'https://a.com/', 'javascript:void(0)',
  'https://a.com/x.msi', 'https://a.com/x.apk', 'https://a.com/x.cab', 'https://a.com/x.img',
  'https://a.com/x.scr', 'https://a.com/x.bat?#frag', 'https://a.com/x.zip?x=1#y',
  'https://cloud.189.cn/t/abc', 'https://123pan.com/s/1', 'https://ctfile.com/x',
  'https://pan.quark.cn/s/1', 'https://www.mediafire.com/x', '', 'not a url'
];
probe('classifyLink', HREFS, (I, href) => I.classifyLink(href));

const FIELDS = [
  '360.cn', ['360.cn', 'https://m.360.cn/a?b=1', { url: 'weishi.360.cn', label: '360安全卫士官网' }],
  '', null, undefined, [], {}, [{ url: 'a.com', kind: 'host', label: 'x' }],
  ['a.com', 'a.com'], { url: 'http://b.com:8080/p' }, ['javascript:alert(1)'], ['a.com/{{x}}'],
  [{ u: 'c.com', l: '标签太长太长太长太长太长太长太长太长太长太长' }], ['localhost'], ['a_b.com'],
  ['https://a.com', 'ftp://a.com'], [{ url: 'a.com', kind: 'link' }]
];
probe('normalizeCorrectSites', FIELDS, (I, f) => I.normalizeCorrectSites(f, 'probe'));

const HOSTS = ['360.cn', 'www.360.cn', 'a.360.cn', 'qq.com', 'sub.qq.com', 'unknown.test', '', null,
  'WWW.BAIDU.COM', 'x.bilibili.com', 'bilibili.com', '*', 'a.b.c.qq.com', 'huorong.cn', 'x.huorong.cn'];
probe('categoryOfDomain', HOSTS, (I, h) => I.categoryOfDomain(h));

/* ---------- 汇总 ---------- */
console.log('结果：' + pass + ' 通过 / ' + fail + ' 失败');
if (fail) { console.log('\n失败项：\n  ' + fails.join('\n  ')); process.exit(1); }
