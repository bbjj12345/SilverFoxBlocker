#!/usr/bin/env node
/* test-intel-facts-i18n.js — 威胁情报「细项文案」必须双语（2026-11-30）
 *
 * 背景（用户报的问题）：
 *   拦截弹窗/横幅的结论句已经有英文了，但点开「详情」看到的逐字段明细
 *   （数据来源 / 查询目标 / 在线恶意 URL / 历史记录 / 威胁类型 / 最近记录 /
 *    监控状态 / 首次记录 / 来源标签 / 匹配值 / 说明）仍然是中文，
 *   英文界面下整块明细是中文，副行（detail）也是中文。
 *
 * 做法：把 background.js 里「字段中文化 + THREAT_INTEL_PROVIDERS」那一整段切出来，
 *   在 vm 里用假的 SFBG / fetch 真跑三个情报源的 query()，断言：
 *   ① 英文模式下 facts[] 与 detail 一个汉字都没有；
 *   ② 英文模式下来源标签走英文映射（URLhaus phishing → Phishing）；
 *   ③ 中文模式保持原样（没把中文改坏）；
 *   ④ 静态检查：facts 里每个中文字面量都必须包在 SFBG.t( 里。
 *
 * 无第三方依赖（只用 node 自带 vm）。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const BG = read('background.js');
/* 5.17（2026-12-02）：语言层已从经典脚本 background-i18n.js 并入 bundle。
   旧行保留备查：const I18N = read('background-i18n.js');
   现在直接取 bundle 导出的工厂 —— 这也是测试更该走的路：
   它验的是**真正会被装进扩展的那份代码**，而不是一份还要靠 importScripts 才活的稿子。 */
const BG_API = require(path.join(ROOT, 'bg', 'background-main.js'));

const CJK = /[\u4e00-\u9fff]/;

let pass = 0, fail = 0;
function ok(cond, name) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name); }
}

// ---------- 1. 载入后台语言层（真跑 bundle 里的 createBgI18n） ----------
function loadSFBG(lang) {
  /* 端口注入：storage.sync 只回一次读、onChanged 不参与（这个测试不需要跟随变更，
     语言在创建时就定下来）。换实现前的写法是读 background-i18n.js 原文进 vm —— 
     `.bak/20261202_2238_step5_17_themefix_i18nbundle/background-i18n.js`。 */
  return BG_API.createBgI18n({
    storage: { get: function (k, cb) { cb({ uiLang: lang }); } },
    onChanged: { addListener: function () {} }
  });
}

// ---------- 2. 载入情报源（5.18 起在 src/app/intel-threat/） ----------
/* 旧做法：从 background.js 里切出「base64urlEncode … THREAT_INTEL_PROVIDERS 结尾」整段，
   在 vm 里注入 SFBG 与 fetch 直跑。5.18 把这 690 行搬进了 src/，切片锚点自然消失 ——
   现在直接调用 bundle 导出的装配工厂，跑的是**真正会装进扩展的那份代码**。
   反向护栏：background.js 里不允许再出现 provider 的 query 实现。 */
ok(!/id: 'googlesafebrowsing'/.test(BG), 'background.js 不再内联 provider 实现（已下沉 src/app/intel-threat/）');
ok(/BG\.INTEL_THREAT\.createProviders\(/.test(BG), 'background.js 通过工厂装配四源');

const THREAT_DIR = path.join(ROOT, 'src', 'app', 'intel-threat');
const THREAT_FILES = ['vt.js', 'urlhaus.js', 'netapi.js', 'gsb.js', 'fields.js'];
ok(THREAT_FILES.every(function (f) { return fs.existsSync(path.join(THREAT_DIR, f)); }),
  'src/app/intel-threat/ 五个文件齐全（四源 + 公共字段表）');

function makeFakeFetch() {
  // 假 fetch：按 URL 返回三家各自的样本数据
  return async function (url, opt) {
    const u = String(url);
    const body = { ok: true, status: 200, json: async function () { return {}; } };
    if (u.indexOf('urlhaus-api.abuse.ch/v1/host') >= 0) {
      body.json = async function () {
        return {
          query_status: 'ok',
          urls_online: 2,
          url_count: 3,
          firstseen: '2026-10-01 08:00:00',
          urls: [
            { url_status: 'online', threat: 'malware_download', date_added: '2026-11-20 10:00:00' },
            { url_status: 'offline', threat: 'phishing', date_added: '2026-11-01 10:00:00' }
          ]
        };
      };
    } else if (u.indexOf('urlhaus-api.abuse.ch/v1/url') >= 0) {
      body.json = async function () { return { query_status: 'no_results' }; };
    } else if (u.indexOf('netapi.com') >= 0) {
      body.json = async function () {
        return {
          listed_now: true, listed_ever: true,
          first_seen: '2026-10-01', last_seen: '2026-11-20',
          block_reason: 'phishing', matched_value: 'evil.test'
        };
      };
    } else if (u.indexOf('safebrowsing.googleapis.com') >= 0) {
      body.json = async function () { return { matches: [{ threatType: 'MALWARE' }] }; };
    }
    return body;
  };
}

function loadProviders(SFBG) {
  return BG_API.INTEL_THREAT.createProviders({
    fetch: makeFakeFetch(),
    t: function (zh, en) { return SFBG.t(zh, en); },
    /* Node 里没有 btoa，用 Buffer 做等价实现（VT 的 URL id 在这个测试里只影响请求路径，
       不参与断言；但传 null 会让 urlIdOf 直接 catch，少走一条分支）。 */
    urlIdOf: function (u) {
      return BG_API.INTEL_THREAT_PURE.urlIdOf(u, function (bin) {
        return Buffer.from(bin, 'binary').toString('base64');
      });
    },
    classifyEngines: BG_API.INTEL_THREAT_PURE.classifyEngines,
    fmtIntelDate: BG_API.INTEL_THREAT_PURE.fmtIntelDate,
    now: function () { return Date.now(); }
  });
}

function flatten(r) {
  const out = [];
  if (r && r.detail) out.push(String(r.detail));
  if (r && r.verdictText) out.push(String(r.verdictText));
  if (r && Array.isArray(r.facts)) r.facts.forEach(function (f) { out.push(String(f)); });
  return out;
}

async function run(lang) {
  const SFBG = loadSFBG(lang);
  const PROVIDERS = loadProviders(SFBG);
  const byId = {};
  PROVIDERS.forEach(function (p) { byId[p.id] = p; });
  const domain = 'evil.test';
  const pageUrl = 'http://evil.test/a.exe';
  return {
    vt: await byId.virustotal.query(domain, 'KEY', pageUrl),
    urlhaus: await byId.urlhaus.query(domain, '', pageUrl),
    netapi: await byId.netapi.query(domain, '', pageUrl),
    gsb: await byId.googlesafebrowsing.query(domain, 'KEY', pageUrl)
  };
}

(async function () {
  // ---------- 英文 ----------
  const en = await run('en');

  ok(en.urlhaus && en.urlhaus.malicious === true, 'EN：URLhaus 样本判定为命中');
  const uhLines = flatten(en.urlhaus);
  const uhCjk = uhLines.filter(function (s) { return CJK.test(s); });
  ok(uhCjk.length === 0, 'EN：URLhaus 明细/副行/结论句无中文（' + uhLines.length + ' 行）');
  if (uhCjk.length) uhCjk.forEach(function (s) { console.log('    ! ' + s); });
  ok(uhLines.join(' ').indexOf('Online malicious URLs: 2') >= 0, 'EN：URLhaus 在线条数行译出');
  ok(uhLines.join(' ').indexOf('Malware download') >= 0, 'EN：URLhaus 威胁类型走英文映射');

  ok(en.netapi && en.netapi.malicious === true, 'EN：NetAPI 样本判定为命中');
  const naLines = flatten(en.netapi);
  const naCjk = naLines.filter(function (s) { return CJK.test(s); });
  ok(naCjk.length === 0, 'EN：NetAPI 明细/副行/结论句无中文（' + naLines.length + ' 行）');
  if (naCjk.length) naCjk.forEach(function (s) { console.log('    ! ' + s); });
  ok(naLines.join(' ').indexOf('Source label: Phishing') >= 0, 'EN：NetAPI 来源标签走英文映射');
  ok(naLines.join(' ').indexOf('Watchlist status: currently listed') >= 0, 'EN：NetAPI 监控状态译出');

  ok(en.gsb && en.gsb.malicious === true, 'EN：Google Safe Browsing 样本判定为命中');
  const gsbLines = flatten(en.gsb);
  ok(gsbLines.filter(function (s) { return CJK.test(s); }).length === 0, 'EN：GSB 明细无中文');
  ok(gsbLines.join(' ').indexOf('(type=Malware)') >= 0, 'EN：GSB 类型标签译出');

  // ---------- 中文（回归：别把中文改坏） ----------
  const zh = await run('zh');
  const zhUh = flatten(zh.urlhaus).join(' ');
  ok(zhUh.indexOf('数据来源：URLhaus') >= 0, 'ZH：URLhaus 数据来源保持中文');
  ok(zhUh.indexOf('在线恶意 URL：2 条') >= 0, 'ZH：URLhaus 在线条数保持中文');
  ok(zhUh.indexOf('恶意软件下载') >= 0, 'ZH：URLhaus 威胁类型保持中文映射');
  const zhNa = flatten(zh.netapi).join(' ');
  ok(zhNa.indexOf('监控状态：当前在列') >= 0, 'ZH：NetAPI 监控状态保持中文');
  ok(zhNa.indexOf('来源标签：钓鱼') >= 0, 'ZH：NetAPI 来源标签保持中文映射');
  ok(flatten(zh.gsb).join(' ').indexOf('（类型=恶意软件）') >= 0, 'ZH：GSB 类型标签保持中文');

  // ---------- 静态检查：明细里不许有裸中文字面量 ----------
  // 5.18 起 facts 数组在 src/app/intel-threat/{urlhaus,netapi}.js，不再在 background.js 里。
  const factsBlocks = [];
  ['urlhaus.js', 'netapi.js'].forEach(function (f) {
    const src = fs.readFileSync(path.join(THREAT_DIR, f), 'utf8');
    (src.match(/const facts = \[[\s\S]*?\]\.filter\(Boolean\);/g) || []).forEach(function (b) {
      factsBlocks.push({ file: f, block: b });
    });
  });
  ok(factsBlocks.length >= 2, '静态：找到 ' + factsBlocks.length + ' 处 facts 明细数组');
  factsBlocks.forEach(function (item, i) {
    const bad = [];
    item.block.split(/\r?\n/).forEach(function (line) {
      if (!CJK.test(line)) return;
      if (/\bt\(/.test(line)) return;                      // 已包在双语 t(zh, en) 里
      if (/^\s*\/\//.test(line)) return;                   // 注释行
      if (/^\s*[\u4e00-\u9fff]/.test(line) && line.indexOf("'") < 0 && line.indexOf('"') < 0) return;
      bad.push(line.trim());
    });
    ok(bad.length === 0, '静态：' + item.file + ' facts 数组 #' + (i + 1) + ' 无裸中文（' + bad.length + ' 处）');
    bad.forEach(function (s) { console.log('    ! ' + s); });
  });

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', e && e.stack || e);
  process.exit(1);
});
