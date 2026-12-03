#!/usr/bin/env node
'use strict';
/**
 * tools/diff-net.js —— 5.13「主机名归一」迁移的差分验证
 *
 * 旧实现（parseHost / WWW_RE / _regDomain 三个自由标识符）从 .bak 原文切出，
 *   新实现用 src/domain/net/host.js，同一组输入逐项比对。
 *
 * 为什么值得单独测：_regDomain 里有一张二级后缀表（com.cn / co.uk …），
 *   它决定「查 RDAP 时到底问哪个域」。表里少一项，表现是「这个域没查到注册时间」
 *   —— 不报错、不崩溃，只是那条情报永远为 null。这种退化只能靠穷举输入发现。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BAK = fs.readFileSync(
  path.join(ROOT, '.bak/20261202_1320_step5_13_return_net/background.js'), 'utf8'
).replace(/\r\n/g, '\n');
const NET = require(path.join(ROOT, 'bg', 'background-main.js')).NET_PURE;

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 旧侧切片 */
function sliceFn(name) {
  const head = 'function ' + name + '(';
  const i = BAK.indexOf(head);
  if (i < 0) throw new Error('找不到旧函数：' + name);
  const j = BAK.indexOf('\n}\n', i);
  if (j < 0) throw new Error('旧函数没有闭合：' + name);
  return BAK.slice(i, j + 2);
}
const WWW_LINE = (function () {
  const i = BAK.indexOf('const WWW_RE = ');
  const j = BAK.indexOf('\n', i);
  return BAK.slice(i, j + 1);
})();

const OLD_SRC = WWW_LINE + '\n' + sliceFn('parseHost') + '\n' + sliceFn('_regDomain') + '\n'
  + 'return { parseHost: parseHost, regDomain: _regDomain,'
  + ' stripWww: function (h) { return String(h || "").replace(WWW_RE, ""); } };\n';
const oldSide = new Function(OLD_SRC)();

/* ---------------------------------------------------------------- 输入表 */
const HOSTS = [
  '',
  'example.com',
  'www.example.com',
  'WWW.Example.COM',
  'www.',
  'www',
  'localhost',
  'a.b',
  'a.b.example.co.uk',
  'example.co.uk',
  'co.uk',
  'a.com.cn',
  'www.a.com.cn',
  'x.y.z.com.cn',
  'sub.example.org.cn',
  'a.b.net.cn',
  'a.b.gov.cn',
  'a.b.edu.cn',
  'a.b.com.au',
  'a.b.com.tw',
  'a.b.co.jp',
  '192.168.1.1',
  'a.b.c.d.example.com',
  '.leading.dot.com'
];

console.log('[主机名归一] 旧实现（.bak 切片）vs 新实现（src/domain/net/host.js）');

for (const h of HOSTS) {
  const a = oldSide.regDomain(h), b = NET.registrableDomain(h);
  ok('registrableDomain(' + JSON.stringify(h) + ')', a === b, '旧 ' + JSON.stringify(a) + ' 新 ' + JSON.stringify(b));

  const sa = oldSide.stripWww(h), sb = NET.stripWww(h);
  ok('stripWww(' + JSON.stringify(h) + ')', sa === sb, '旧 ' + JSON.stringify(sa) + ' 新 ' + JSON.stringify(sb));
}

const URLS = [
  'https://a.b.example.co.uk/path?q=1',
  'http://WWW.Ex.COM:8080/p',
  'https://192.168.1.1/x',
  'javascript:alert(1)',
  'data:text/plain,hi',
  'file:///c:/x.exe',
  'not a url',
  '',
  'https://例子.中国/'
];

for (const u of URLS) {
  const a = oldSide.parseHost(u), b = NET.hostOf(u);
  ok('hostOf(' + JSON.stringify(u) + ')', a === b, '旧 ' + JSON.stringify(a) + ' 新 ' + JSON.stringify(b));
}

/* ---------------------------------------------------------------- 空值护栏 */
ok('null/undefined 输入两侧都不抛',
  (function () {
    try {
      oldSide.regDomain(null); NET.registrableDomain(null);
      oldSide.regDomain(undefined); NET.registrableDomain(undefined);
      oldSide.parseHost(null); NET.hostOf(null);
      oldSide.parseHost(undefined); NET.hostOf(undefined);
      return true;
    } catch (e) { return false; }
  })());

ok('确实覆盖到了二级后缀（非空跑护栏）',
  NET.registrableDomain('a.b.example.co.uk') === 'example.co.uk' &&
  NET.registrableDomain('a.b.com.cn') === 'b.com.cn');

console.log((fail ? 'FAIL' : 'PASS') + ' 主机名归一差分：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
