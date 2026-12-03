#!/usr/bin/env node
/**
 * tools/test-settings-status-i18n.js —— 设置页「社区名单状态行」的英译回归（5.30）
 *
 * 跑法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-settings-status-i18n.js
 *
 * 背景（用户报的问题）：
 *   HaGeZi's TIF / uBlock Origin - Badware risks / Dandelion Sprout's Anti-Malware List
 *   三行状态里「上次更新出错：」仍是中文，而 OpenPhish / PhishDestroy 是英文。
 *   根因不是词典缺词条 —— 是规则表的**顺序**：`^本地名单已更新：(.+)$` 这条通配规则
 *   排在了带「；上次更新出错：」的规则前面，于是没有「（共 N 条域名）」的那三种名单
 *   被整行吞掉，中文尾巴原样留在英文句子里。
 *
 * 这里直接对 ui/i18n.js 的真引擎喂五条真实状态行，断言零汉字；
 * 另加一条静态断言：出错规则必须排在通配规则之前（顺序就是这条规则的语义）。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const UI = require('./lib/ui-esm.js');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('SKIP：未安装 jsdom（本地可用 NODE_PATH=/tmp/jsd/node_modules 跑）');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}

const CN = /[\u4e00-\u9fff]/;

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://example.com/', runScripts: 'outside-only', pretendToBeVisual: true
});
const win = dom.window;
win.chrome = {
  storage: { sync: { get: (d, cb) => cb({ uiLang: 'en_US' }), onChanged: { addListener() {} } }, onChanged: { addListener() {} } },
  runtime: {
    getURL: (p) => 'https://example.com/' + p,
    getManifest: () => ({ version: '1.17.12' }),
    lastError: null
  }
};
const NS = UI.loadIntoWindow(win, 'ui/i18n.js');

setTimeout(() => {
  const t18 = NS.SFI18N.t;

  /* 五条都是 options.js 真实拼出来的整句（三种名单 + 两种「尚未更新」态） */
  const CASES = [
    '本地名单已更新：2026-12-01 12:54（共 282 条域名）；上次更新出错： cdn.jsdelivr.net: Illegal invocation; gcore.jsdelivr.net: Illegal invocation',
    '本地名单已更新：2026-12-01 12:54；上次更新出错： cdn.jsdelivr.net: Illegal invocation; raw.githubusercontent.com: Illegal invocation',
    '本地名单已更新：2026-12-03 00:18（共 138988 条域名）',
    '本地名单已更新：2026-12-01 12:54',
    '本地名单尚未更新；上次更新失败： Network unreachable'
  ];
  const out = CASES.map((c) => t18(c));

  t('有域名条数 + 出错：整句英译、无汉字', !CN.test(out[0]) && /\(282 domains\)/.test(out[0]) && /last error:/.test(out[0]), out[0]);
  t('无域名条数 + 出错：整句英译、无汉字（本轮修的就是这条）', !CN.test(out[1]) && /last error:/.test(out[1]), out[1]);
  t('出错原因与时间原样保留（不翻译成占位符）', /2026-12-01 12:54/.test(out[1]) && /cdn\.jsdelivr\.net/.test(out[1]), out[1]);
  t('只有成功时间（有 count）：英译', !CN.test(out[2]) && /138988 domains/.test(out[2]), out[2]);
  t('只有成功时间（无 count）：英译', /Local list updated: 2026-12-01 12:54/.test(out[3]), out[3]);
  t('「尚未更新 + 上次失败」：英译、无汉字', !CN.test(out[4]) && /last failure:/.test(out[4]), out[4]);
  t('带变量的整句不残留中文片段（逐字符扫一遍）', out.every((s) => !CN.test(s)), out.filter((s) => CN.test(s)).join(' || '));

  /* 顺序即语义：通配规则必须排最后，否则它会先吞掉带出错尾巴的行 */
  const src = read('ui/i18n-en.js');
  const iErr = src.indexOf('；上次更新出错：\\s*(.+)$');
  const iGeneric = src.indexOf('/^本地名单已更新：(.+)$/');
  t('「；上次更新出错：」规则排在通配规则之前',
    iErr > 0 && iGeneric > 0 && iErr < iGeneric, 'err@' + iErr + ' generic@' + iGeneric);

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail === 0 ? 0 : 1);
}, 80);
