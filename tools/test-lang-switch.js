#!/usr/bin/env node
/**
 * tools/test-lang-switch.js —— 「切回中文后弹窗仍半英半中」的回归测试（2026-12-01）
 *
 * 跑法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-lang-switch.js
 *
 * 锁三件事：
 *   ① 中文界面下**重绘**不得翻译（旧缺陷：localize() 入口判了语言，但 MutationObserver
 *      的 flush() → translate() 没判，中文界面下卡片一重绘标题就变英文，
 *      而词典查不到的「评分依据」仍是中文 → 半英半中）；
 *   ② 切回中文时，已经译成英文的节点必须还原成原文（翻译可逆）；
 *   ③ 语言真正变化时要通知消费方（content.js 据此按新语言重跑分析）。
 */
'use strict';

const fs = require('fs');
const path = require('path');

let JSDOM;
try {
  ({ JSDOM } = require('jsdom'));
} catch (e) {
  console.log('SKIP：未安装 jsdom（本地可用 NODE_PATH=/tmp/sfi18n/node_modules 跑）');
  process.exit(0);
}

const ROOT = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  → ' + extra : '')); }
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const CN = /[\u4e00-\u9fa5]/;

// 假 chrome.storage：可读可写、可触发 onChanged（模拟设置页切语言）
function makeEnv(initialLang, readDelay) {
  const store = { uiLang: initialLang };
  const listeners = [];
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    url: 'https://example.com/', runScripts: 'outside-only', pretendToBeVisual: true
  });
  const win = dom.window;
  Object.defineProperty(win, 'chrome', {
    configurable: true,
    value: {
      storage: {
        sync: { get: (k, cb) => setTimeout(() => cb({ uiLang: store.uiLang }), readDelay || 0) },
        onChanged: { addListener: (fn) => listeners.push(fn) }
      }
    }
  });
  /* 5.29：引擎是构建产物，自己 import 平台层（读全局 chrome）；
     下面那份假 chrome 就是全部注入，不需要 SF_PLATFORM 兼容壳。 */

  win.eval(read('content/i18n-content.js'));
  win.eval(read('content/i18n-content-engine.js'));

  // 设置页切换语言的等价动作：写盘 + 广播 onChanged
  function setLang(next) {
    store.uiLang = next;
    listeners.forEach((fn) => fn({ uiLang: { newValue: next } }, 'sync'));
  }
  return { win, doc: win.document, setLang };
}

// 拦截卡片（标题 / 正文 / 维度名 + 分析时拼出来的依据）——与 content.js 的 renderWarning 同构
function buildCard(doc) {
  const ov = doc.createElement('div');
  ov.className = 'sf-overlay';
  ov.innerHTML =
    '<div class="sf-card">' +
    '<h2 class="sf-title">检测到高风险站点</h2>' +
    '<p class="sf-sub">当前站点 <b>bad.example</b> 命中 2 项风险特征（风险分 90 / 阈值 72）。</p>' +
    '<ul class="sf-reasons">' +
    '<li><span class="sf-dot"></span><span><b>缺备案号(ICP)</b><br>域名以 .cn 结尾（境内注册域名依法需要备案），但页面未找到 ICP 备案号；备案信息也可能由 JS 异步渲染或放在子页</span></li>' +
    '<li><span class="sf-dot"></span><span><b>代码工程化低</b><br>DOM 极简(61)且无主流框架</span></li>' +
    '</ul>' +
    '<div class="sf-actions"><button class="sf-btn sf-btn-leave">离开此网站</button>' +
    '<button class="sf-btn sf-btn-continue">（不推荐）<br>继续访问，仍拦截下载</button></div>' +
    '</div>';
  doc.body.appendChild(ov);
  return ov;
}

(async function main() {
  // ===================================================================
  // ① 中文界面 + 重绘：不得翻译（旧缺陷的正面复现）
  // ===================================================================
  {
    const { win, doc } = makeEnv('zh');
    await wait(30);
    const ov = buildCard(doc);
    win.__sfLocalize(ov, true);
    await wait(20);
    let txt = ov.textContent;
    t('中文界面：首次渲染保持中文', CN.test(txt) && !/High-risk site detected/.test(txt), txt.slice(0, 80));

    // 模拟 content.js 的原地重绘（分数回写 / 二次确认视图 / 语言切换后的重建）
    ov.querySelector('.sf-card').innerHTML =
      '<h2 class="sf-title">检测到高风险站点</h2>' +
      '<p class="sf-sub">当前站点 <b>bad.example</b> 命中 3 项风险特征（风险分 96 / 阈值 72）。</p>' +
      '<div class="sf-actions"><button class="sf-btn sf-btn-leave">离开此网站</button></div>';
    await wait(40);   // 等 MutationObserver → flush
    txt = ov.textContent;
    t('中文界面：重绘后仍不得出现英文（★ 旧缺陷复现点）',
      !/High-risk site detected|Leave this site/.test(txt), txt.slice(0, 120));
    t('中文界面：重绘后仍是中文', CN.test(txt), txt.slice(0, 120));
  }

  // ===================================================================
  // ② 英文界面：正常英译（不能因为修 ① 把英译关死）
  // ===================================================================
  {
    const { win, doc } = makeEnv('en');
    await wait(30);
    const ov = buildCard(doc);
    win.__sfLocalize(ov, true);
    await wait(20);
    const txt = ov.textContent;
    t('英文界面：标题/维度名/按钮译成英文', /High-risk site detected/.test(txt) && /Leave this site/.test(txt), txt.slice(0, 120));
  }

  // ===================================================================
  // ③ 切回中文：已译内容必须还原成原文（可逆翻译）
  // ===================================================================
  {
    const { win, doc, setLang } = makeEnv('en');
    await wait(30);
    const ov = buildCard(doc);
    const before = ov.textContent;
    win.__sfLocalize(ov, true);
    await wait(20);
    t('英译生效（切回前的状态）', /High-risk site detected/.test(ov.textContent), ov.textContent.slice(0, 80));

    setLang('zh');
    await wait(40);
    t('切回中文：英文标题被还原', !/High-risk site detected/.test(ov.textContent), ov.textContent.slice(0, 120));
    t('切回中文：按钮/正文全部回到中文', ov.textContent.replace(/\s+/g, '') === before.replace(/\s+/g, ''),
      ov.textContent.slice(0, 160));
  }

  // ===================================================================
  // ④ 语言变化通知（content.js 据此重跑分析）
  // ===================================================================
  {
    const { win, setLang } = makeEnv('zh');
    await wait(30);
    const got = [];
    win.__sfOnLangChange((l) => got.push(l));
    setLang('en');
    await wait(10);
    setLang('zh');
    await wait(10);
    t('语言变化会通知消费方（en → zh 两次都收到）', got.join(',') === 'en_US,zh_CN', JSON.stringify(got));
    t('__sfLangState 报告当前语言', win.__sfLangState().lang === 'zh_CN', JSON.stringify(win.__sfLangState()));
  }

  // ===================================================================
  // ⑤ 首次解析 vs 用户切换：首次解析带 isInitial，content.js 不该因此重跑分析
  // ===================================================================
  {
    const { win } = makeEnv('en', 80);
    const got = [];
    win.__sfOnLangChange((l, init) => got.push([l, !!init]));
    await wait(160);
    t('首次从默认中文解析出 en → 回调带 isInitial=true',
      got.length === 1 && got[0][0] === 'en_US' && got[0][1] === true, JSON.stringify(got));
  }

  // ===================================================================
  // ⑥ 静态：content.js 必须注册语言切换监听（否则文案仍会停留在旧语言）
  // ===================================================================
  {
    const src = read('src/content/main.js');   // 5.21：已改成构建产物，断言源码
    /* 5.25：订阅与「首次解析不重跑」的判断搬到 lang-switch 模块，断言跟着实现走。 */
    const lsSrc = read('src/app/content/lang-switch/index.js');
    t('content.js 注册了 __sfOnLangChange', /__sfOnLangChange/.test(lsSrc));
    t('content.js 有语言切换后的重建入口', /function installLangSwitchWatch/.test(src) && /installLangSwitchWatch\(\);/.test(src));
    t('语言切换重建走 reanalyzeForRoute（清 UI + 重跑分析）', /function reanalyzeForLang/.test(src) && /reanalyzeForRoute\(\);/.test(src));
    t('语言切换不改变用户已做的决定（放行/继续/撤销保留）', /dangerAcknowledged: dangerAcknowledged/.test(src) && /unblocked = keep\.unblocked/.test(src));
    t('首次解析（isInitial）不触发重分析，避免英文用户每页跑两遍', /isInitial && !env\.isAnalyzed\(\)/.test(lsSrc));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})();
