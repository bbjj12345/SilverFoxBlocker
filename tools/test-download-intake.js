#!/usr/bin/env node
'use strict';
/**
 * tools/test-download-intake.js —— 「拦截决策输入表」的守护测试（5.14）
 *
 * 盯住三件会悄悄失守的事：
 *   1) 表与采集漂移：intake.js 里加了字段但没写进 MAIN_FACTS（或反之）；
 *   2) 领域层偷读表外字段：judgeMainDownload / judgeSourceStage 读了一个没人负责采集的键
 *      —— 它的值恒为 undefined，判定结果会静默偏向「不拦」；
 *   3) 采集顺序漂移：来源 URL 被算两次这类「结果对但调用次数变了」的退化。
 *
 * 第 2 条用 Proxy 记账：把事实对象包一层，记录领域层实际读了哪些键，再和表比对。
 *   这是这套测试里唯一能真正锁住「加 if 就要加字段」的手段 —— 光靠读代码做不到。
 */
const path = require('path');

const ROOT = path.join(__dirname, '..');
const DL = require(path.join(ROOT, 'bg', 'background-main.js'));
const GUARD = require(path.join(ROOT, 'src', 'domain', 'download', 'main-guard.js'));

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const INTAKE = DL.DLACT;

/* ---------------------------------------------------------------- 端口桩 */
function makePorts(over) {
  const o = over || {};
  const calls = [];
  function v(name, def) {
    return function () {
      calls.push([name].concat(Array.prototype.slice.call(arguments)));
      const got = (name in o) ? o[name] : def;
      return (typeof got === 'function') ? got.apply(null, arguments) : got;
    };
  }
  const ports = {
    isMaliciousDanger: v('isMaliciousDanger', false),
    downloadSourceHost: v('downloadSourceHost', 'src.test'),
    downloadSourceUrl: v('downloadSourceUrl', 'https://src.test/p'),
    dlListTier: v('dlListTier', ''),
    isKnownBadFilename: v('isKnownBadFilename', false),
    isTrustedDownloadHost: v('isTrustedDownloadHost', false),
    isCloudWhiteUrl: v('isCloudWhiteUrl', false),
    dlBlacklistHas: v('dlBlacklistHas', false),
    hostMatch: v('hostMatch', false),
    isOfficialDomain: v('isOfficialDomain', false),
    dlBlProtected: v('dlBlProtected', false),
    isHighRiskFile: v('isHighRiskFile', true),
    sourceHostOf: v('sourceHostOf', { host: '', tabIds: [] }),
    isTainted: v('isTainted', false),
    classifyLink: v('classifyLink', { kind: 'none' }),
    detectSpoof: v('detectSpoof', false),
    navTimeOf: v('navTimeOf', 0),
    now: v('now', 1000000),
    autoWindowMs: 1500
  };
  return { ports: ports, calls: calls };
}

const ITEM = { id: 7, url: 'https://dl.test/a.exe', filename: 'a.exe', tabId: 9 };
const SETTINGS = { enabledGlobal: true, autoBlockDownloads: true, allowlist: [] };

/* ---------------------------------------------------------------- 1. 表 ↔ 采集 */
{
  const { ports } = makePorts();
  const intake = INTAKE.createIntake(ports);
  const main = intake.collectMain(ITEM, SETTINGS, 'dl.test');
  const src = intake.collectSource(ITEM, { dangerTabs: {}, releasedHosts: {} }, main);

  ok('MAIN_FACTS 键集合 === collectMain 产物键集合（含顺序）',
    JSON.stringify(Object.keys(INTAKE.MAIN_FACTS)) === JSON.stringify(Object.keys(main)),
    JSON.stringify(Object.keys(main)));

  ok('SOURCE_FACTS 键集合 === collectSource 产物键集合（含顺序）',
    JSON.stringify(Object.keys(INTAKE.SOURCE_FACTS)) === JSON.stringify(Object.keys(src)),
    JSON.stringify(Object.keys(src)));

  ok('两段没有重复的「重算」字段（highRisk / 白名单三项必须复用 mf）',
    src.highRisk === main.highRisk &&
    src.customWhiteHost === main.customWhiteHost &&
    src.cloudWhiteUrl === main.cloudWhiteUrl &&
    src.srcOfficialOrWhite === main.srcOfficialOrWhite);

  // 每个字段都必须真有值（undefined 说明某个端口没接上）
  const undef = Object.keys(main).filter(function (k) { return main[k] === undefined; })
    .concat(Object.keys(src).filter(function (k) { return src[k] === undefined; }));
  ok('采集产物没有 undefined 字段', undef.length === 0, undef.join(','));

  // 表本身要有说明，否则它只是键名列表
  const noDoc = Object.keys(INTAKE.MAIN_FACTS).filter(function (k) {
    return typeof INTAKE.MAIN_FACTS[k] !== 'string' || INTAKE.MAIN_FACTS[k].length < 6;
  }).concat(Object.keys(INTAKE.SOURCE_FACTS).filter(function (k) {
    return typeof INTAKE.SOURCE_FACTS[k] !== 'string' || INTAKE.SOURCE_FACTS[k].length < 6;
  }));
  ok('表里每个字段都有说明', noDoc.length === 0, noDoc.join(','));
}

/* ---------------------------------------------------------------- 2. 来源 URL 只算一次 */
{
  const { ports, calls } = makePorts();
  const intake = INTAKE.createIntake(ports);
  intake.collectMain(ITEM, SETTINGS, 'dl.test');
  const n = calls.filter(function (c) { return c[0] === 'downloadSourceUrl'; }).length;
  ok('collectMain 里 downloadSourceUrl 只调用一次', n === 1, String(n));
}

/* ---------------------------------------------------------------- 3. 领域层只读表内字段 */
function trackReads(facts) {
  const read = new Set();
  const proxy = new Proxy(facts, {
    get: function (t, k) {
      if (typeof k === 'string') read.add(k);
      return t[k];
    }
  });
  return { proxy: proxy, read: read };
}

{
  const { ports } = makePorts();
  const intake = INTAKE.createIntake(ports);
  const main = intake.collectMain(ITEM, SETTINGS, 'dl.test');

  const readAll = new Set();

  // 多组输入，逼出早退分支背后才会读的字段（短路求值：tierMain='bad' 时 tierSrc 根本不读）
  const CASES = [
    {},
    { dangerMalicious: true },
    { dlListTier: 'bad' },
    { dlListTier: function (h) { return h === 'src.test' ? 'bad' : ''; } },
    { isKnownBadFilename: true },
    { isTrustedDownloadHost: true },
    { isCloudWhiteUrl: true },
    { dlBlacklistHas: true },
    { extOther: true },
    { hostMatch: true },
    { dlBlProtected: true },
    { enabledGlobal: false },
    { autoBlockDownloads: false }
  ];

  CASES.forEach(function (over) {
    const facts = Object.assign({}, main, over);
    const t = trackReads(facts);
    GUARD.judgeMainDownload(t.proxy);
    t.read.forEach(function (k) { readAll.add(k); });
  });

  const tableKeys = Object.keys(INTAKE.MAIN_FACTS);
  const outside = Array.from(readAll).filter(function (k) { return tableKeys.indexOf(k) === -1; });
  ok('judgeMainDownload 没有读表外字段', outside.length === 0, outside.join(','));
  ok('judgeMainDownload 确实读到了全部表内字段', readAll.size === tableKeys.length,
    '读到 ' + readAll.size + ' / 表 ' + tableKeys.length +
    '；缺 ' + tableKeys.filter(function (k) { return !readAll.has(k); }).join(','));
}

{
  const { ports } = makePorts();
  const intake = INTAKE.createIntake(ports);
  const main = intake.collectMain(ITEM, SETTINGS, 'dl.test');
  const src = intake.collectSource(ITEM, { dangerTabs: {}, releasedHosts: {} }, main);

  const readAll = new Set();
  const CASES = [
    {},
    { tainted: true },
    { dangerSrcHost: 'evil.test', dangerSrcTabIds: [9] },
    { srcSpoof: true },
    { highRisk: false },
    { srcHost: '' },
    { srcOfficialOrWhite: true },
    { customWhiteHost: true },
    { cloudWhiteUrl: true },
    { sinceNavMs: 100, autoWindowMs: 1500 }
  ];

  CASES.forEach(function (over) {
    const facts = Object.assign({}, src, over);
    const t = trackReads(facts);
    GUARD.judgeSourceStage(t.proxy);
    t.read.forEach(function (k) { readAll.add(k); });
  });

  const tableKeys = Object.keys(INTAKE.SOURCE_FACTS);
  const outside = Array.from(readAll).filter(function (k) { return tableKeys.indexOf(k) === -1; });
  ok('judgeSourceStage 没有读表外字段', outside.length === 0, outside.join(','));
  ok('judgeSourceStage 确实读到了全部表内字段', readAll.size === tableKeys.length,
    '读到 ' + readAll.size + ' / 表 ' + tableKeys.length +
    '；缺 ' + tableKeys.filter(function (k) { return !readAll.has(k); }).join(','));
}

/* ---------------------------------------------------------------- 4. 编排层真的用这张表 */
{
  const fs = require('fs');
  const bgRaw = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
  ok('background 通过 domain 出口取判决（不再自己拼 mf/sf）',
    bgRaw.indexOf('DLACT.createIntake({') !== -1 &&
    bgRaw.indexOf('DLACT.createOnCreatedHandler({') !== -1);
  ok('background 里不再有 judgeMainDownload 的内联调用',
    (bgRaw.match(/judgeMainDownload/g) || []).length === 1);
}

console.log((fail ? 'FAIL' : 'PASS') + ' 拦截决策输入表：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
