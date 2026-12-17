#!/usr/bin/env node
'use strict';
/**
 * tools/test-build-sync.js —— 产物与源码同源检查（2026-12-06）
 *
 * 取代 tools/diff-iocs.js（2026-12-06 退役）。区别不在「测什么」，而在「问什么」：
 *   · diff-iocs：分包/下沉前的 .bak 原件 vs 当前产物 —— 只有一个 12-01 的答案，
 *     之后每次合法加数据都红，而且分辨不出「改源码重建」与「手改产物」。
 *   · 本门禁：产物 vs 「从 src 重新构建」—— 判据是同一条事实，两种错都能抓到：
 *       ① 手改产物（下次 build 会静默覆盖，改动丢失）
 *       ② 改了 src 忘记重建（线上跑的是旧逻辑；banner 版本号不一致也属这一类）
 *     合法增补 + 重建 → 绿，不需要维护任何基线文件。
 *
 * 检查逻辑住在 build/build.mjs 的 --check 模式里（ENTRIES / banner / esbuild 参数只有那一份），
 * 本文件只做四件事：
 *   1. 跑 --check，应当 0 退出、且报告「0 漂移」
 *   2. 覆盖数不少于 12 个产物（防止有人悄悄删 ENTRIES 里的一行，让检查变得一文不值）
 *   3. --check 必须是只读的：跑前跑后对产物文件取 sha256，必须一一相同
 *   4. 反向用例：往一个产物里追加一个字节，--check 必须非 0 退出并点名该文件，
 *      随后按原字节还原（try/finally + exit 兜底，还原后校验 sha256）
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const BUILD = path.join(ROOT, 'build', 'build.mjs');

let pass = 0, fail = 0;
function t(name, ok, detail) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (detail ? ' —— ' + detail : '')); }
}

function runCheckOnce() {
  const r = spawnSync(process.execPath, [BUILD, '--check'], {
    cwd: ROOT, encoding: 'utf8', timeout: 120000, maxBuffer: 16 * 1024 * 1024
  });
  return {
    code: r.status === null ? 124 : r.status,
    out: `${r.stdout || ''}${r.stderr || ''}`,
    err: r.error ? String(r.error.message || r.error) : '',
    signal: r.signal || ''
  };
}

/* 2026-12-11：这台机器上 `node build/build.mjs` 有约 10% 概率以 0xC0000005
   （ACCESS_VIOLATION，exit 3221225477）原生崩溃 —— 直接跑也一样，与 --check 无关，
   属环境问题（esbuild 服务进程高频启动）。那不是产物的信号：真的漂移会稳定返回
   exit 1 且带「结果：N 一致 / M 漂移」。所以崩溃只重试，重试到头才判失败，
   并在失败信息里标明「是崩溃不是漂移」，免得有人误以为是产物脏了。 */
const CRASHED = (r) => !/结果：/.test(r.out) && (r.code === 3221225477 || r.code === 124 || r.code === 0);

function runCheck() {
  let r = runCheckOnce();
  for (let i = 0; i < 5 && CRASHED(r); i++) {
    const t0 = Date.now();
    while (Date.now() - t0 < 80) { /* 让出 80ms 再试：连续启动间隔太密才会崩 */ }
    r = runCheckOnce();
  }
  if (CRASHED(r)) r.crashed = true;
  return r;
}

/* 产物文件的指纹集合。刻意不从 build.mjs 里读 ENTRIES —— 那需要把它拆成模块；
   这里按产出目录整体取哈希，覆盖面只会更宽，且不引入「改 A 必须记得改 B」。 */
const PRODUCT_DIRS = ['rules', 'bg', 'content'];
const PRODUCT_EXTRA = ['ui/lang.js', 'ui/host.js'];
function fingerprint() {
  const acc = {};
  const add = (abs, rel) => {
    try { acc[rel] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex'); } catch (e) { acc[rel] = 'MISSING'; }
  };
  for (const d of PRODUCT_DIRS) {
    const dir = path.join(ROOT, d);
    if (!fs.existsSync(dir)) continue;
    for (const n of fs.readdirSync(dir)) if (n.endsWith('.js')) add(path.join(dir, n), d + '/' + n);
  }
  for (const rel of PRODUCT_EXTRA) add(path.join(ROOT, rel), rel);
  return acc;
}
const sameMap = (a, b) => Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every((k) => a[k] === b[k]);

console.log('\n1) 正常情况：产物 == 从 src 重新构建');
const before = fingerprint();
const ok = runCheck();
t('--check 以 0 退出（崩溃已重试；仍崩则不是产物问题）', ok.code === 0,
  ok.crashed ? '构建进程连续崩溃（exit ' + ok.code + '），这是环境问题，不是产物漂移' : 'exit ' + ok.code);
t('报告 0 漂移', /0 漂移/.test(ok.out), (ok.out.match(/结果：.*/) || ['(无结果行)'])[0]);
t('覆盖的产物不少于 12 个', /结果：(\d+) 一致/.test(ok.out) && Number(RegExp.$1) >= 12,
  (ok.out.match(/结果：.*/) || ['(无结果行)'])[0]);

console.log('\n2) --check 只读：跑完不得改动任何产物');
t('产物文件 sha256 全部未变', sameMap(before, fingerprint()),
  Object.keys(before).filter((k) => before[k] !== fingerprint()[k]).join(', '));

console.log('\n3) 反向用例：手改产物必须被抓到');
const probeRel = 'rules/platform.js';
const probe = path.join(ROOT, probeRel);
const original = fs.readFileSync(probe);
let restored = false;
function restore() {
  if (restored) return;
  fs.writeFileSync(probe, original);
  restored = true;
}
process.on('exit', restore);          // 超时/异常也要把产物放回去
try {
  fs.writeFileSync(probe, Buffer.concat([original, Buffer.from('\n// drift-probe\n', 'utf8')]));
  const bad = runCheck();
  t('被改过的产物 → 非 0 退出', bad.code !== 0, 'exit ' + bad.code);
  t('输出点名出问题的产物', bad.out.includes(probeRel), bad.out.slice(-400) + (bad.err ? " | spawn:" + bad.err : ""));
  t('报告 1 处漂移', /1 漂移/.test(bad.out), (bad.out.match(/结果：.*/) || ['(无结果行)'])[0]);
} finally {
  restore();
  process.removeListener('exit', restore);
}
t('探针产物已按原字节还原',
  crypto.createHash('sha256').update(fs.readFileSync(probe)).digest('hex') ===
  crypto.createHash('sha256').update(original).digest('hex'));
const after = runCheck();
t('还原后 --check 重新变绿', after.code === 0, 'exit ' + after.code);

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail === 0 ? 0 : 1);
