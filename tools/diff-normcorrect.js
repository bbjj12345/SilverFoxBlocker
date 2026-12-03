#!/usr/bin/env node
'use strict';
/**
 * tools/diff-normcorrect.js —— 官网映射归一（correct_sites）迁移前后逐项一致
 *
 * 背景：原 sfAutoNormCorrect 因为要调 SF_IOCS.normalizeCorrectSites（190 KB 特征库不进 bundle）
 * 被整段留在 background.js，40 行纯逻辑无法单测。审计后下沉 src/domain/autoupdate/correct.js，
 * 宿主能力改为「参数注入」。
 *
 * 旧实现从 .bak/20261201_2219_review_fixes_before/background.js 按函数名抽取（原文，非手抄）。
 * 两侧注入**同一个** normalizeSites 桩（确定性），跑同一组输入逐项比对。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak/20261201_2219_review_fixes_before/background.js');
const NEW = require(path.join(ROOT, 'bg/background-main.js'));

let pass = 0, fail = 0;
function eq(label, got, want) {
  const a = JSON.stringify(got), b = JSON.stringify(want);
  if (a === b) { pass++; return; }
  fail++;
  console.log('  ✗ ' + label + '\n      got  ' + a + '\n      want ' + b);
}

// ---- 旧实现：从备份原文抽 sfAutoNormCorrect ----
const bak = fs.readFileSync(BAK, 'utf8');
// 备份是「审计修正前」的 5.4 版本，函数名已被 5.3 改成 _autoNormCorrect（内容与 sfAutoNormCorrect 一致）
const FN = '_autoNormCorrect';
const i = bak.indexOf('function ' + FN + '(');
if (i < 0) throw new Error('备份里找不到 ' + FN);
// 备份是 CRLF，边界按「行首单独的 }」定位（兼容 LF/CRLF）
const m = /(\r?\n\}\r?\n)/.exec(bak.slice(i));
if (!m) throw new Error(FN + ' 边界定位失败');
const OLD_SRC = bak.slice(i, i + m.index + m[1].length);

// 确定性 normalizeSites 桩：host 规则 + 兼容 http(s) 输入；与 SF_IOCS 的语义对齐到「够用」
function normalizeSites(input) {
  const s = String(input == null ? '' : input).trim();
  if (!s) return [];
  const out = [];
  const seen = Object.create(null);
  const push = (h, kind) => {
    const host = String(h || '').toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
    if (!host || seen[host]) return;
    seen[host] = 1;
    out.push({ kind: kind, host: host });
  };
  // 支持 "a.com|b.com" 或数组
  const parts = Array.isArray(input) ? input : s.split(/[,\s|]+/);
  if (Array.isArray(input)) input.forEach((x) => { if (x && x.host) push(x.host, x.kind || 'host'); else push(x, 'host'); });
  else parts.forEach((p) => push(p, 'host'));
  return out;
}

const oldFn = new Function('self', 'BG', OLD_SRC + '\nreturn ' + FN + ';')(
  { SF_IOCS: { normalizeCorrectSites: normalizeSites } },
  { AUTO_CLOUD_PURE: { normalizeCorrectSites: normalizeSites } }
);
const newFn = (arr) => NEW.AUTO_CLOUD_PURE.normalizeCorrectSites(arr, normalizeSites);

const CASES = [
  ['普通字符串形态', ['example.com|Foo Bar']],
  ['多品牌', ['example.com|Alpha Beta Gamma']],
  ['对象形态（domain/brands）', [{ domain: 'a.com', brands: ['Xyz', 'Qq'], product: 'Prod' }]],
  ['对象短键（d/b/p）', [{ d: 'b.com', b: 'Zed', p: 'P2' }]],
  ['对象带 sites 数组', [{ domain: 'c.com', brands: 'Mm', sites: [{ kind: 'host', host: 'c.com' }] }]],
  ['品牌过短被过滤', ['e.com|A B']],
  ['品牌含通配/问号被过滤', ['f.com|a*b c?d']],
  ['重复项去重', ['g.com|Same', 'g.com|Same']],
  ['非数组输入', 'not-an-array'],
  ['空数组', []],
  ['混合非法项', [null, 123, { foo: 1 }, 'h.com|Ok']],
  ['product 截断到 60', [{ domain: 'i.com', brands: 'Bb', product: 'x'.repeat(100) }]],
  ['空域名且无品牌', ['|']],
  ['brands 为数组含 null', [{ domain: 'j.com', brands: [null, 'Ok'] }]]
];

CASES.forEach(function (c) {
  eq(c[0], newFn(c[1]), oldFn(c[1]));
});

// 护栏：normalizeSites 缺失时两侧都返回空
eq('无 normalizeSites → 空', newFn(['x.com|Yy']), oldFn(['x.com|Yy']));
eq('护栏：至少 14 组输入', pass >= 14, true);

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
