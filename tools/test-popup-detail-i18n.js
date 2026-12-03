// popup「评分依据」双语回归（2026-12-01）
// 用法：node tools/test-popup-detail-i18n.js
//
// 起因：用户截图里 popup 出现「Cloud blocklist: 该域名在云端恶意域名黑名单中…」——
//   标题（label）被 SFI18N.t 译成英文，依据（detail）仍是中文整句。
//   detail 原先被当成「生成时一定已经是正确语言」，有两个来源会破坏这个假设：
//     ① rules/analyzer.js 的 LIST_TEXT 曾是**模块加载时固化的纯中文常量**；
//     ② 页面在 i18n 尚未就绪时就完成分析，detail 按默认中文生成。
//   本测试同时守住两条：analyzer 侧按调用时语言生成（见 test-analyzer-detail-i18n.js 第⑥节），
//   popup 侧对中文 detail 做词典兜底（即使拿到旧语言数据也不混排）。
//
// jsdom 不是本仓库依赖：未安装时自动跳过（退出码 0）。
//   npm i jsdom 到任意目录后：NODE_PATH=<dir>/node_modules node tools/test-popup-detail-i18n.js
const fs = require('fs');
const path = require('path');

let JSDOM;
try {
  JSDOM = require('jsdom').JSDOM;
} catch (e) {
  console.log('SKIP 未安装 jsdom（npm i jsdom 后设置 NODE_PATH 再跑本测试）');
  process.exit(0);
}

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
// 5.16：词典是 ESM 模块，用统一加载器取具名导出。
const UI = require('./lib/ui-esm.js');
const DICT = (() => { const w = {}; return new Function('window', UI.asFunctionBody('ui/i18n-en.js'))(w).SF_I18N_EN || {}; })();
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const CJK = /[\u4e00-\u9fa5]/;

// 待渲染的评分结果：label 与 detail 都是**中文**，模拟页面早于语言就绪时生成的数据
const RESULT = {
  analyzed: true,
  score: 100,
  level: 'danger',
  reasons: [
    { label: '扩展内置黑名单', detail: '该域名在扩展内置的恶意域名黑名单中，已强制判定为危险并拦截。' },
    { label: '云端白名单（链接级）', detail: '该页面链接命中云端白名单的路径条目，未进入评分引擎（同站其它链接照常检测）。' },
    { label: '自定义白名单', detail: '该域名在自定义信任域名白名单中，未进入评分引擎。' }
  ]
};

function makePopup(lang) {
  const html = read('ui/popup.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'chrome-extension://test/ui/popup.html', runScripts: 'outside-only' });
  const win = dom.window;

  /* 5.16 起 popup.js 是 `import { SFI18N } from './i18n.js'` —— 它不再看 window.SFI18N。
     语言只能经**真引擎的入口**给它：storage.sync.uiLang（下面 stub 的 get 会带回 lang）。
     旧写法在 window 上放一个假 SFI18N 是无效的：真引擎读不到 uiLang 就保持中文。 */

  const noop = () => {};
  win.chrome = {
    runtime: {
      lastError: null,
      getURL: (p) => 'chrome-extension://test/' + p,
      sendMessage: (msg, cb) => { if (typeof cb === 'function') setTimeout(() => cb({ ok: true, enabledGlobal: true }), 0); },
      onMessage: { addListener: noop }
    },
    storage: {
      local: { get: (k, cb) => setTimeout(() => cb && cb({}), 0), set: noop },
      sync: { get: (k, cb) => setTimeout(() => cb && cb({ enabledGlobal: true, uiLang: lang }), 0), set: noop },
      onChanged: { addListener: noop }
    },
    tabs: {
      query: (q, cb) => setTimeout(() => cb([{ id: 1, url: 'http://chrome-china.net/' }]), 0),
      sendMessage: (id, msg, cb) => {
        if (msg && msg.type === 'sf-getStatus') setTimeout(() => cb(RESULT), 0);
        else setTimeout(() => cb({}), 0);
      },
      create: noop
    },
    i18n: { getMessage: () => '' },
    permissions: { contains: (p, cb) => cb && cb(true) }
  };
  // popup 里用到的浏览器能力兜底
  win.URL = URL;

  /* 5.16 起 popup.js 是 ESM（import i18n / theme-mode），裸 eval 会 SyntaxError；
     5.27 起它还 import ./host.js（平台层门面）。用 ui-esm 把一个真实模块图打包成 IIFE 再执行 ——
     之前这里被 try/catch 吞掉，等于 popup 从未运行，四条断言一直「假红」。 */
  try {
    win.eval(UI.bundle('ui/popup.js'));
  } catch (e) {
    console.log('  ! popup 执行异常：' + (e && e.message));
  }
  return win;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  // ---------- ① 英文界面：中文 detail 必须被词典兜底译掉 ----------
  {
    const win = makePopup('en');
    await wait(80);
    const el = win.document.getElementById('siteReasons');
    const txt = el ? el.textContent : '';
    t('英文界面：评分依据已渲染', txt.length > 0, txt.slice(0, 80));
    t('英文界面：label 译成英文', /Built-in blocklist/.test(txt), txt.slice(0, 120));
    t('英文界面：detail 也被译成英文（不再「标题英文、依据中文」）',
      /built-in malicious-domain blocklist/i.test(txt), txt.slice(0, 200));
    t('英文界面：整块依据不含任何汉字', !CJK.test(txt), txt.slice(0, 200));
    t('英文界面：分隔符用半角冒号', txt.indexOf(': ') !== -1, txt.slice(0, 120));
    win.close();
  }

  // ---------- ② 中文界面：原文照出，不得被译成英文 ----------
  {
    const win = makePopup('zh');
    await wait(80);
    const el = win.document.getElementById('siteReasons');
    const txt = el ? el.textContent : '';
    t('中文界面：依据保持中文原文', /扩展内置的恶意域名黑名单/.test(txt), txt.slice(0, 120));
    t('中文界面：不含英文 label', !/Built-in blocklist/.test(txt), txt.slice(0, 120));
    t('中文界面：分隔符用全角冒号', txt.indexOf('：') !== -1, txt.slice(0, 120));
    win.close();
  }

  // ---------- ②b 兜底不破坏数据：词典查不到的句子原样输出 ----------
  {
    const win = makePopup('en');
    const el = win.document.getElementById('siteReasons');
    // 把第三条换成词典一定没有的句子，重新渲染一次
    RESULT.reasons[2] = { label: '域名仿冒官方品牌', detail: 'ZZTEST 该句子不在词典里' };
    win.chrome.tabs.sendMessage(1, { type: 'sf-getStatus' }, () => {});
    win.eval(UI.bundle('ui/popup.js'));   // 重跑一遍（真实模块图，缓存在加载器里）
    await wait(80);
    const txt = el ? el.textContent : '';
    t('词典查不到的 detail 原样保留（不吞、不改成键名）', /ZZTEST 该句子不在词典里/.test(txt), txt.slice(0, 160));
    RESULT.reasons[2] = { label: '自定义白名单', detail: '该域名在自定义信任域名白名单中，未进入评分引擎。' };
    win.close();
  }

  // ---------- ③ 静态：popup 不得再把 detail 直接拼进 DOM ----------
  {
    const src = read('ui/popup.js');
    t('静态：detail 经过词典兜底后再渲染', /SFI18N\.t\(detailRaw\)/.test(src));
    t('静态：仅在 detail 含汉字时才查词典（英文数据原样输出）',
      src.indexOf('.test(detailRaw)') !== -1);
    t('静态：提示类文案走 SFI18N.t', /SFI18N\.t\('正在分析当前页面…'\)/.test(src));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
