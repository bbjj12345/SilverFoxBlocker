#!/usr/bin/env node
/**
 * tools/test-env-prompt.js —— 首次安装的「先检查一下环境」提示（2026-12-04）
 *
 * 跑法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-env-prompt.js
 *
 * 这个提示只有一次机会：弹不出来，用户就永远不知道该去看「检查环境」；
 * 弹错时机（升级也弹），老用户每次升级都被问一遍。所以这里钉四件事：
 *   1. 后台只在 reason === 'install' 写 pending，update 不写；
 *   2. 页面里有这块 UI，且默认不显示（靠 .show 才 flex）；
 *   3. 真跑模块：pending=true 才弹；「确定」= 清 pending + 跳版本行；「取消」/ Esc = 只清不清跳；
 *   4. 「确定」的落点是「检查环境」所在的 .about-row，而不是「本地版」下载行。
 */
'use strict';

const fs = require('fs');
const path = require('path');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('SKIP：未安装 jsdom（本地可用 NODE_PATH=/tmp/jsd/node_modules 跑）');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

const HTML = read('ui/options.html');
const CSS = read('ui/options.css');
const BG = require('./lib/bg-src.js').readAll();
const OPT_JS = read('ui/options.js');
const UPDATER = read('ui/options/about/updater.js');

/* ------------------------------------------------------------ 1. 后台只在安装时置位 */
console.log('\n1) 后台：只认 install');
t('onInstalled 里按 reason === install 写 pending',
  /details\.reason === 'install'/.test(BG) && /sfEnvPromptPending: true/.test(BG));
t('pending 写在 _stats.ensure() 之后（不与默认值补齐抢顺序）',
  BG.indexOf('_stats.ensure()') < BG.indexOf('sfEnvPromptPending: true'));
t('没有在别处乱写这个键（只此一处 true）',
  (BG.match(/sfEnvPromptPending:\s*true/g) || []).length === 1);

/* ------------------------------------------------------------ 2. 页面结构 */
console.log('\n2) 页面结构（ui/options.html）');
t('弹窗与两枚按钮都在', /id="envPromptModal"/.test(HTML) &&
  /id="envPromptOk"/.test(HTML) && /id="envPromptCancel"/.test(HTML));
t('默认不显示（结构里不带 .show）',
  !/class="modal-overlay show"[^>]*id="envPromptModal"/.test(HTML) &&
  !/id="envPromptModal"[^>]*class="modal-overlay show"/.test(HTML));
t('文案说明「检查环境」与两种装法',
  HTML.includes('检查环境') && /商店版/.test(HTML) && /开发人员模式/.test(HTML));
t('.modal-overlay.show 才 display:flex（复用现有弹窗机制）',
  /\.modal-overlay\s*\{[^}]*display:\s*none/.test(CSS) && /\.modal-overlay\.show\s*\{\s*display:\s*flex/.test(CSS));
t('「取消」用中性次要按钮，不用危险色 .btn-ghost',
  /class="btn env-secondary" id="envPromptCancel"/.test(HTML) && /\.env-modal \.btn\.env-secondary/.test(CSS));

/* ------------------------------------------------------------ 3. 接线 */
console.log('\n3) 接线（options.js / updater.js）');
t('options 里导入并初始化（在 init 的最前面，不 await 设置）',
  OPT_JS.includes("import { createEnvPrompt } from './options/env-prompt.js'") &&
  OPT_JS.indexOf('createEnvPrompt({') > OPT_JS.indexOf('async function init()') &&
  OPT_JS.indexOf('createEnvPrompt({') < OPT_JS.indexOf('const settings = await getSettings()'));
t('三个端口齐备：读 / 清 / 跳版本行',
  /readPending: function \(cb\)/.test(OPT_JS) &&
  /clearPending: function \(\)/.test(OPT_JS) &&
  /openAboutEnv: function \(\) \{ UPDATER\.goAboutEnvRow\(\); \}/.test(OPT_JS));
t('updater 暴露 goAboutEnvRow', /goAboutEnvRow: sfGoAboutEnvRow/.test(UPDATER));
t('落点是「检查环境」所在的 .about-row（closest，不是写死 id）',
  /btn\.closest\('\.about-row'\)/.test(UPDATER) && /checkEnvBtn/.test(UPDATER));

/* ------------------------------------------------------------ 4. 真跑模块 */
console.log('\n4) 行为（jsdom 跑真代码）');
const UI = require('./lib/ui-esm.js');

/* 每个用例一份干净的 DOM：模块在 document 上挂 keydown（Esc），
   同一个 document 里跑多个实例会互相抢先关闭对方的弹窗 —— 真页面只有一个实例，
   测试里也不该人为制造多实例串扰。 */
function setup(pending) {
  const dom = new JSDOM(HTML, { url: 'https://localhost/', runScripts: 'outside-only', pretendToBeVisual: true });
  const win = dom.window;
  const doc = win.document;
  const calls = { cleared: 0, opened: 0, read: 0 };
  const api = UI.loadIntoWindow(win, 'ui/options/env-prompt.js').createEnvPrompt({
    $: (id) => doc.getElementById(id),
    readPending: (cb) => { calls.read++; cb(pending); },
    clearPending: () => { calls.cleared++; },
    openAboutEnv: () => { calls.opened++; }
  });
  api.init();
  return { win: win, doc: doc, calls: calls, ov: doc.getElementById('envPromptModal') };
}
const clickIn = (env, id) => env.doc.getElementById(id)
  .dispatchEvent(new env.win.MouseEvent('click', { bubbles: true, cancelable: true }));

{
  const e = setup(true);
  t('pending=true → 弹窗显示（加 .show）', e.ov.classList.contains('show'));
  t('读取只发生一次', e.calls.read === 1);

  clickIn(e, 'envPromptOk');
  t('点「确定」：清 pending + 关闭 + 跳版本行',
    e.calls.cleared === 1 && e.calls.opened === 1 && !e.ov.classList.contains('show'));
  t('清 pending 只写一次（两处各写一遍就会漏）', e.calls.cleared === 1);
}

{
  const e = setup(true);
  clickIn(e, 'envPromptCancel');
  t('点「取消」：清 pending + 关闭，但不跳转',
    e.calls.cleared === 1 && e.calls.opened === 0 && !e.ov.classList.contains('show'));
}

{
  const e = setup(true);
  e.doc.dispatchEvent(new e.win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  t('Esc 等同于「取消」',
    e.calls.cleared === 1 && e.calls.opened === 0 && !e.ov.classList.contains('show'));
}

{
  const e = setup(false);
  t('pending=false → 不弹', !e.ov.classList.contains('show') && e.calls.cleared === 0);
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail === 0 ? 0 : 1);
