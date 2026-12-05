#!/usr/bin/env node
/* test-theme-lang.js — 「语言」与「个性化（明暗模式）」必须解耦（2026-11-30）
 *
 * 背景（用户报的问题）：
 *   从「中文版本」切到「English Version」后，界面颜色会被强制变回「黑暗」，
 *   反过来从英文切回中文也一样。
 *
 * 根因：语言按钮为了复用样式用了 `class="mode-btn"`，但没有 `data-mode`。
 *   ui/theme-mode.js 的点击处理是 `closest('.mode-btn')` + `getAttribute('data-mode')`，
 *   于是点语言按钮也会走进颜色逻辑：`save(null)` → `norm(null)` → 'dark'，
 *   既立刻把页面刷成黑暗，又把 storage.sync.colorMode 写成 'dark'（刷新后也回不去）。
 *
 * 本测试真加载 theme-mode.js + i18n.js（jsdom），真派发点击，断言：
 *   ① 点语言按钮只写 uiLang，不碰 colorMode；
 *   ② 点语言按钮后 html 上的 theme-light 类保持不变；
 *   ③ 点真正的颜色按钮仍然写 colorMode（没把功能修坏）；
 *   ④ 语言按钮的 aria-pressed 不被颜色控制器改掉。
 *
 * 依赖 jsdom；未安装时自动 SKIP（与 test-i18n-dom.js 一致）。
 * 本地跑：NODE_PATH=/tmp/sfi18n/node_modules node tools/test-theme-lang.js
 */
'use strict';
const fs = require('fs');
const path = require('path');

let JSDOM;
try { JSDOM = require('jsdom').JSDOM; } catch (e) {
  console.log('SKIP：未安装 jsdom（npm i jsdom 或设置 NODE_PATH 指向已安装目录）');
  process.exit(0);
}

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const HTML = `<!doctype html><html><head><title>t</title></head><body>
  <div class="lang-switch" id="langSwitch">
    <button type="button" class="mode-btn lang-btn" data-lang="zh_CN" aria-pressed="true">中文版本</button>
    <button type="button" class="mode-btn lang-btn" data-lang="en_US" aria-pressed="false">English Version</button>
  </div>
  <div class="mode-switch" id="modeSwitch">
    <button type="button" class="mode-btn" data-mode="dark" aria-pressed="true">黑暗</button>
    <button type="button" class="mode-btn" data-mode="light" aria-pressed="false">明亮</button>
    <button type="button" class="mode-btn" data-mode="system" aria-pressed="false">跟随系统</button>
    <button type="button" class="mode-btn" data-mode="system-invert" aria-pressed="false">反转系统</button>
  </div>
</body></html>`;

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra !== undefined ? '  → ' + extra : '')); }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function makePage(store) {
  const dom = new JSDOM(HTML, {
    url: 'https://silverfoxblocker.test/ui/options.html',
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const win = dom.window;
  const rec = { sets: [], reloads: 0 };
  const data = Object.assign({}, store);

  Object.defineProperty(win, 'chrome', {
    configurable: true,
    value: {
      storage: {
        sync: {
          get: (k, cb) => {
            const out = {};
            // chrome.storage.sync.get 支持「字符串 / 数组 / 默认值对象」三种入参
            if (k && typeof k === 'object' && !Array.isArray(k)) {
              Object.keys(k).forEach((n) => { out[n] = (n in data) ? data[n] : k[n]; });
            } else {
              [].concat(k).forEach((n) => { if (n in data) out[n] = data[n]; });
            }
            setTimeout(() => cb(out), 0);
          },
          set: (obj, cb) => { rec.sets.push(obj); Object.assign(data, obj); setTimeout(() => cb && cb(), 0); }
        },
        onChanged: { addListener: () => {} }
      }
    }
  });
  // jsdom 的 location.reload 不可配置，改不动；i18n.js 用 new Function 注入作用域，
  // 把 location 换成一个只计数的假对象（与 test-i18n-dom.js 同一套做法）。
  const fakeLocation = { reload: () => { rec.reloads++; }, href: 'https://silverfoxblocker.test/ui/options.html' };

  // 5.16：两个模块都改成 ESM —— 用统一的打包加载器（不再 win.eval 经典脚本）。
  //   theme-mode 在页面里是副作用导入（自 init），这里同样要求它执行一次。
  const UI = require('./lib/ui-esm.js');
  UI.loadIntoWindow(win, 'ui/theme-mode.js');
  const run = new Function('window', 'document', 'sessionStorage', 'localStorage', 'chrome', 'location',
    'NodeFilter', 'MutationObserver', UI.asFunctionBody('ui/i18n.js'));
  run(win, win.document, win.sessionStorage, win.localStorage, {
    storage: { sync: (function () { return { get: (k, cb) => {
      const out = {};
      [].concat(k).forEach((n) => { if (n in data) out[n] = data[n]; else if (k && typeof k === 'object' && n in k) out[n] = k[n]; });
      setTimeout(() => cb(out), 0);
    }, set: (obj, cb) => { rec.sets.push(obj); Object.assign(data, obj); setTimeout(() => cb && cb(), 0); } }; })()
    }
  }, fakeLocation, win.NodeFilter, win.MutationObserver);
  return { win, doc: win.document, rec, data };
}

(async function main() {
  // 用户存的是「明亮」，语言是中文
  const page = makePage({ colorMode: 'light', uiLang: 'zh' });
  const { win, doc, rec, data } = page;
  await wait(40);

  const root = doc.documentElement;
  t('初始按 colorMode=light 渲染成浅色', root.classList.contains('theme-light') === true,
    root.className);
  t('颜色按钮：明亮被标为选中',
    doc.querySelector('.mode-btn[data-mode="light"]').getAttribute('aria-pressed') === 'true');

  const setsBefore = rec.sets.length;
  const langBtn = doc.querySelector('#langSwitch [data-lang="en_US"]');
  langBtn.click();
  await wait(40);

  const written = rec.sets.slice(setsBefore);
  t('点语言按钮会写 uiLang', written.some((o) => o.uiLang === 'en_US'), JSON.stringify(written));
  t('点语言按钮不写 colorMode', !written.some((o) => 'colorMode' in o), JSON.stringify(written));
  t('点语言按钮后仍是浅色（没有被刷成黑暗）',
    root.classList.contains('theme-light') === true, root.className);
  t('storage 里的 colorMode 仍是 light', data.colorMode === 'light', data.colorMode);
  t('语言按钮的选中态由 i18n.js 维护（英文=按下，中文=未按下）',
    doc.querySelector('#langSwitch [data-lang="en_US"]').getAttribute('aria-pressed') === 'true' &&
    doc.querySelector('#langSwitch [data-lang="zh_CN"]').getAttribute('aria-pressed') === 'false');
  // 语言按钮点下后自己会置 active（写盘与刷新之间的视觉反馈，见 i18n.js 的 setPressed），
  // 这里只断言颜色控制器没有把它当颜色按钮处理：颜色按钮的选中态必须是「明亮」而不是别的。
  t('颜色按钮的选中态仍是「明亮」（没被刷成黑暗）',
    doc.querySelector('.mode-btn[data-mode="light"]').getAttribute('aria-pressed') === 'true');

  // 反方向：英文界面下点「中文版本」同样不能改颜色
  const page2 = makePage({ colorMode: 'light', uiLang: 'en' });
  await wait(40);
  const sets2 = page2.rec.sets.length;
  page2.doc.querySelector('#langSwitch [data-lang="zh_CN"]').click();
  await wait(40);
  const w2 = page2.rec.sets.slice(sets2);
  t('英文→中文：只写 uiLang，不写 colorMode',
    w2.some((o) => o.uiLang === 'zh_CN') && !w2.some((o) => 'colorMode' in o), JSON.stringify(w2));
  t('英文→中文：页面仍是浅色', page2.doc.documentElement.classList.contains('theme-light') === true);

  // 颜色按钮本身仍然有效
  const page3 = makePage({ colorMode: 'light', uiLang: 'en' });
  await wait(40);
  const sets3 = page3.rec.sets.length;
  page3.doc.querySelector('.mode-btn[data-mode="dark"]').click();
  await wait(40);
  const w3 = page3.rec.sets.slice(sets3);
  t('点「黑暗」仍然写 colorMode=dark', w3.some((o) => o.colorMode === 'dark'), JSON.stringify(w3));
  t('点「黑暗」后 theme-light 被移除',
    page3.doc.documentElement.classList.contains('theme-light') === false);

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
