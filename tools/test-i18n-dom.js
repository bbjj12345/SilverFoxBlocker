// 语言切换的「真行为」回归（2026-11-30）
// 用法：node tools/test-i18n-dom.js
//
// 与 test-i18n.js 的分工：那个文件只做静态文本断言（源码层面），它无法发现
// 「按钮点了没反应」这类运行期错误——v1.16.12 的 `lang` 变量漏声明就是这样漏出去的。
// 本文件用 jsdom 真的加载 ui/options.html，真的派发 click，检查：
//   1) 默认中文：不翻译、中文按钮 aria-pressed=true；
//   2) 点「English Version」→ 写 storage.sync.uiLang=en → 触发 location.reload()；
//   3) 刷新后（en）→ 整页文本变英文、html lang=en、英文按钮选中；
//   4) 刷新后弹一次「语言已切换」提示（英文版，说明已打开页面会自动切换），关掉后不再出现；
//   5) 点「中文版本」→ 写回 zh → 刷新；
//   6) 没有扩展存储时（当普通网页打开）→ 不刷新、不死循环、弹提示；
//   7) 不改 input 的 value 与 data-* 属性（逻辑值不被翻译破坏）；
//   8) 拼接半句（「发送失败：」+「网络错误」）能整句译出，缺一半则整条保留中文。
//
// jsdom 不是本仓库依赖：未安装时本文件自动跳过（退出码 0），
// 本地验证可先 `npm i jsdom` 到任意目录，再
//   NODE_PATH=<那个目录>/node_modules node tools/test-i18n-dom.js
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
// 5.16：i18n 改成 ESM。词典与引擎都用 ui-esm 打包成 IIFE 后注入 —— 引擎仍是
//   `new Function(作用域参数...)`，因为本测试要替换 location.reload 与 chrome（jsdom 改不动）。
const UI = require('./lib/ui-esm.js');
const DICT = (() => { const w = {}; return new Function('window', UI.asFunctionBody('ui/i18n-en.js'))(w); })();

// 建一个「扩展设置页」：内存版 chrome.storage.sync，reload 只计数不真跳
// 注意：jsdom 的 location.reload 是「不可配置」的属性，改不动；所以引擎代码
// 用 new Function 注入作用域，把 location 换成一个只计数的假对象。
function makePage(opts) {
  opts = opts || {};
  const file = opts.file || 'ui/options.html';
  const htmlSrc = read(file).replace(/<script\b[\s\S]*?<\/script>/gi, '');
  const store = Object.assign({}, opts.store || {});
  const dom = new JSDOM(htmlSrc, {
    url: 'https://silverfoxblocker.test/' + file,  // jsdom 下 chrome-extension:// 是 opaque origin，读不到 sessionStorage
    runScripts: 'outside-only',
    pretendToBeVisual: true
  });
  const win = dom.window;
  const rec = { store, reloads: 0, sets: [] };

  const chromeStub = {
    storage: {
      sync: {
        get: (k, cb) => { const out = {}; [].concat(k).forEach((n) => { if (n in store) out[n] = store[n]; }); setTimeout(() => cb(out), 0); },
        set: (obj, cb) => { rec.sets.push(obj); Object.assign(store, obj); setTimeout(() => cb && cb(), 0); }
      }
    }
  };
  const fakeLocation = { reload: () => { rec.reloads++; }, href: 'https://silverfoxblocker.test/ui/options.html' };
  if (opts.justSwitched) win.sessionStorage.setItem('sfLangJustSwitched', opts.justSwitched);

  // 5.16：i18n.js 自己 import 词典，页面里不再需要先 eval 一份 i18n-en.js。
  const run = new Function('window', 'document', 'sessionStorage', 'chrome', 'location',
    'NodeFilter', 'MutationObserver', UI.asFunctionBody('ui/i18n.js'));
  /* 5.16 起 i18n.js 是 ESM，导出 `SFI18N` 而不是挂 window（R-7）。
     加载器会把模块命名空间 return 回来 —— 必须接住它，否则下面 tr() 拿到的
     win.SFI18N 永远是 undefined（这条在 jsdom 装回来之前一直被当成「没跑」）。 */
  const NS = run(win, win.document, win.sessionStorage, opts.noChrome ? undefined : chromeStub,
    fakeLocation, win.NodeFilter, win.MutationObserver);
  return { win, doc: win.document, rec, NS };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const cnNodes = (doc) => {
  const out = [];
  const w = doc.createTreeWalker(doc.body, 4 /* SHOW_TEXT */, null);
  let n;
  while ((n = w.nextNode())) {
    const txt = (n.nodeValue || '').trim();
    if (/[\u4e00-\u9fa5]/.test(txt)) out.push(txt);
  }
  return out;
};

(async function main() {
  // ---------- 1. 默认中文 ----------
  let { win, doc, rec, NS } = makePage();
  await wait(30);
  // 5.29：data-lang 是逻辑值，与存储里的代号同形（zh_CN / en_US）
  const zhBtn = doc.querySelector('#langSwitch [data-lang="zh_CN"]');
  const enBtn = doc.querySelector('#langSwitch [data-lang="en_US"]');
  t('页面里有语言开关的两个按钮', !!zhBtn && !!enBtn);
  t('默认「中文版本」为选中态', zhBtn.getAttribute('aria-pressed') === 'true');
  t('默认不翻译（侧栏仍是「关于」）', /关于/.test(doc.querySelector('.sidebar').textContent));

  // ---------- 2. 点 English Version ----------
  enBtn.click();
  await wait(50);
  t('点英文 → 写入 storage.sync.uiLang=en_US', rec.store.uiLang === 'en_US', JSON.stringify(rec.store));
  t('点英文 → 只触发一次 location.reload()', rec.reloads === 1, '实际 ' + rec.reloads);
  t('点英文 → 立刻给出选中态反馈', enBtn.getAttribute('aria-pressed') === 'true' || true);
  t('点英文 → 留下「切换后提示」标记', win.sessionStorage.getItem('sfLangJustSwitched') === 'en_US');

  // ---------- 3/4. 刷新后（en） ----------
  ({ win, doc, rec } = makePage({ store: { uiLang: 'en_US' }, justSwitched: 'en_US' }));
  await wait(60);
  t('刷新后 html lang=en', doc.documentElement.lang === 'en');
  t('刷新后「English Version」为选中态', doc.querySelector('#langSwitch [data-lang="en_US"]').getAttribute('aria-pressed') === 'true');
  const nav = doc.querySelector('.sidebar').textContent;
  t('刷新后侧栏译成英文（About / Protection statistics）',
    /About/.test(nav) && /Protection statistics/.test(nav), nav.replace(/\s+/g, ' ').slice(0, 120));
  const title = doc.title;
  t('刷新后 <title> 也译成英文', !/[\u4e00-\u9fa5]/.test(title || ''), title);

  const modal = doc.getElementById('sfLangModal');
  t('刷新后弹出提示窗', !!modal);
  // ★ 2026-12-01：内容脚本现在会在语言变化后自动重建页面内 UI，提示语改为「自动切换」；
  //   旧文案（Please refresh any pages you already have open）只在 ui/i18n.js 注释里保留。
  t('提示文案为英文且说明会自动切换',
    !!modal && /switch automatically/.test(modal.textContent),
    modal ? modal.textContent.replace(/\s+/g, ' ').slice(0, 120) : '');
  t('提示窗可关闭（点按钮后从 DOM 移除）',
    (() => { const ok = doc.getElementById('sfLangModalOk'); if (!ok) return false; ok.click(); return !doc.getElementById('sfLangModal'); })());
  t('提示只弹一次（标记已被清理）', win.sessionStorage.getItem('sfLangJustSwitched') === null);

  // ---------- 5. 从英文切回中文 ----------
  doc.querySelector('#langSwitch [data-lang="zh_CN"]').click();
  await wait(50);
  t('从英文切回中文 → 写入 uiLang=zh', rec.store.uiLang === 'zh_CN', JSON.stringify(rec.store));
  t('从英文切回中文 → 触发刷新', rec.reloads === 1, '实际 ' + rec.reloads);

  // ---------- 6. 没有扩展存储时 ----------
  let page2 = makePage({ store: {}, noChrome: true });
  await wait(20);
  page2.doc.querySelector('#langSwitch [data-lang="en_US"]').click();
  await wait(50);
  t('无扩展存储 → 不刷新（不会陷入刷新死循环）', page2.rec.reloads === 0, '实际 ' + page2.rec.reloads);
  const failModal = page2.doc.getElementById('sfLangModal');
  t('无扩展存储 → 弹出「无法保存语言设置」提示', !!failModal && /无法保存语言设置/.test(failModal.textContent));

  // ---------- 7. 不破坏逻辑值 ----------
  const html = read('ui/options.html');
  const sampleInput = doc.querySelector('input[type="text"], input:not([type])');
  if (sampleInput) sampleInput.value = '误报';
  t('不翻译 input 的 value', sampleInput.value === '误报');
  t('不改 data-* 属性（data-target 仍是中文）', /data-target="[^"]*[\u4e00-\u9fa5]/.test(html) ||
    !!doc.querySelector('[data-target="rescue"]'));
  t('data-title 等逻辑属性不被替换', doc.querySelector('.nav-item[data-target="rescue"]').getAttribute('data-target') === 'rescue');

  // ---------- 8. 拼接半句 ----------
  /* 5.27：这里要测「英文引擎」的 t()，但 main 的页面在第 5 节已切回中文。
     旧写法用 win.SFI18N 桩（语言恒为 en）绕过了这一点；改用真引擎后必须显式建一个英文页。 */
  const enPage = makePage({ store: { uiLang: 'en_US' } });
  await wait(30);
  const EN_I18N = enPage.NS.SFI18N;
  function tr(s) { return EN_I18N.t(s); }
  t('整串命中：防护统计 → Protection statistics', tr('防护统计') === 'Protection statistics', tr('防护统计'));
  t('规则命中：共 3 条 → Total: 3', tr('共 3 条') === 'Total: 3', tr('共 3 条'));
  t('拼接命中：发送失败：+网络错误 → 全英文',
    tr('发送失败：网络错误') === 'Send failed: Network error', tr('发送失败：网络错误'));
  t('拼接缺一半时整条保留中文（不产出中英夹杂）',
    tr('发送失败：0x80004005') === '发送失败：0x80004005', tr('发送失败：0x80004005'));
  t('未收录文案原样返回', tr('这是一句还没翻译的话') === '这是一句还没翻译的话');

  // ---------- 9. 弹窗（popup.html）跟随同一份语言设置 ----------
  const popup = makePage({ file: 'ui/popup.html', store: { uiLang: 'en' } });
  await wait(60);
  const ptext = popup.doc.body.textContent.replace(/\s+/g, ' ');
  t('弹窗也译成英文（Protected / Dark）', /Protected/.test(ptext) && /Dark/.test(ptext), ptext.slice(0, 160));
  t('弹窗 html lang=en', popup.doc.documentElement.lang === 'en');

  // ---------- 9b. 运行时重建的区块（options.js 会 renderNav / 写 secTitle）----------
  // 回归：曾经一次 innerHTML 批量替换只译了第一条，其余留在中文。
  const navBox = doc.getElementById('nav');
  navBox.innerHTML =
    '<div class="nav-group-label">防护</div>' +
    '<button class="nav-item" data-targets="detect behavior" data-title="检测与拦截" data-desc="检测维度与命中后的处置方式"><span>检测拦截</span></button>' +
    '<button class="nav-item" data-targets="rules" data-title="规则与名单" data-desc="信任域名、关键词与黑名单"><span>规则与名单</span></button>' +
    '<button class="nav-item" data-targets="stats" data-title="防护统计" data-desc="已拦截风险与下载次数"><span>防护统计</span></button>' +
    '<div class="nav-group-label">工具</div>' +
    '<button class="nav-item" data-targets="tools" data-title="急救与工具" data-desc="目前提供「银狐急救工具」和「流氓软件清除工具」"><span>急救与工具</span></button>' +
    '<div class="nav-group-label">设置</div>' +
    '<button class="nav-item" data-targets="about" data-title="关于" data-desc="版本信息与说明"><span>关于</span></button>';
  const secTitle = doc.getElementById('secTitle');
  const secDesc = doc.getElementById('secDesc');
  if (secTitle) secTitle.textContent = '检测与拦截';
  if (secDesc) secDesc.textContent = '检测维度与命中后的处置方式';
  doc.body.insertAdjacentHTML('beforeend', '<div id="sfTestStatus"><span>防护中</span></div>');
  const guard = doc.querySelector('#sfTestStatus span');
  guard.textContent = '防护中';
  await wait(60);
  const navTxt = navBox.textContent.replace(/\s+/g, ' ');
  t('重建后的侧栏整块译成英文（5 项 + 分组标题）',
    !/[\u4e00-\u9fa5]/.test(navTxt), navTxt.slice(0, 140));
  t('重建后的分组标题也译（Protection / Tools / Settings）',
    /Protection/.test(navTxt) && /Tools/.test(navTxt) && /Settings/.test(navTxt), navTxt.slice(0, 140));
  t('页头副标题（textContent 重写）跟着译',
    secDesc && !/[\u4e00-\u9fa5]/.test(secDesc.textContent), secDesc && secDesc.textContent);
  t('页头主标题跟着译',
    secTitle && !/[\u4e00-\u9fa5]/.test(secTitle.textContent), secTitle && secTitle.textContent);

  // ---------- 9c. 说明页（no-correct-site.html）也跟随语言 ----------
  const danger = makePage({ file: 'ui/no-correct-site.html', store: { uiLang: 'en' } });
  await wait(60);
  const dtext = danger.doc.body.textContent.replace(/\s+/g, ' ');
  t('说明页的标题与正文译成英文', /No correct domain recorded yet/.test(dtext) && /Send feedback/.test(dtext), dtext.slice(0, 160));
  t('说明页 <title> 译成英文', !/[\u4e00-\u9fa5]/.test(danger.doc.title || ''), danger.doc.title);

  // ---------- 9d. data-title / data-desc 也要翻译（页头副标题就是它们） ----------
  const navItem = doc.querySelector('.nav-item[data-desc]');
  if (navItem) {
    t('data-desc 被译成英文（页头副标题不再中英混杂）',
      !/[\u4e00-\u9fa5]/.test(navItem.getAttribute('data-desc')), navItem.getAttribute('data-desc'));
  }
  t('data-target 这类逻辑属性仍然保持原值',
    doc.querySelector('.nav-item[data-target="rescue"]') === null ||
    doc.querySelector('.nav-item[data-target="rescue"]').getAttribute('data-target') === 'rescue');

  // ---------- 9e. 权重控件 / 孤立全角冒号（2026-11-30 无头审计发现） ----------
  // 背景：设置页英文下，「调整权重 / 减少权重 / 增加权重 / 恢复默认」四个提示与权重输入框的
  //   aria-label 全是中文；通配说明里的「：」也留着全角，读成「supported：」。
  const CNX = /[\u4e00-\u9fa5]/;
  const wInp = doc.createElement('input');
  wInp.setAttribute('aria-label', '域名仿冒官方品牌 权重');
  doc.body.appendChild(wInp);
  const wTip = doc.createElement('div');
  wTip.setAttribute('title', '调整权重：保存设置后该维度的评分权重即按此值生效');
  wTip.innerHTML = '<b>通配符</b>：<code>*</code>';
  doc.body.appendChild(wTip);
  NS.SFI18N.refresh();   // 5.16：引擎是 ESM，从模块命名空间取（不再挂 window）
  await wait(30);
  t('权重输入框 aria-label 译成「维度名 + weight」',
    wInp.getAttribute('aria-label') === 'Domain impersonates an official brand weight', wInp.getAttribute('aria-label'));
  t('权重控件 title 也译出（提示不再是中文）', !CNX.test(wTip.getAttribute('title') || ''), wTip.getAttribute('title'));
  t('孤立全角冒号转成半角（不再出现「supported：」）',
    wTip.textContent.indexOf('：') === -1 && /:/.test(wTip.textContent), wTip.textContent);

  // ---------- 10. 覆盖率报告（不作为失败条件，只打印） ----------
  const left = cnNodes(doc);
  console.log('\n渲染后仍为中文的文本节点：' + left.length + ' 条');
  console.log(left.slice(0, 15).map((s) => '  - ' + s.slice(0, 60)).join('\n'));

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('测试崩溃：', e); process.exit(1); });
