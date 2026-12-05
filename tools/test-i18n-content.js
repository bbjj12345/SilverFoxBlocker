#!/usr/bin/env node
/**
 * tools/test-i18n-content.js —— 页面内浮层（拦截弹窗 / 横幅 / 提示条 / toast）的英译测试
 *                          （2026-11-30）
 *
 * 跑法：NODE_PATH=<jsdom 所在 node_modules> node tools/test-i18n-content.js
 *
 * 为什么单独一套：这些文案渲染在**网页里**，走的是 content/i18n-content-engine.js
 * 与 content/i18n-content.js（不是设置页那本 700 条的词典）。两边词典不同，
 * 混在一起测会把「设置页译了、浮层没译」这类问题漏掉。
 *
 * 用 jsdom 真建 DOM、真调用 localize，断言的是「渲染后还剩多少中文」。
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

const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'https://example.com/', runScripts: 'outside-only', pretendToBeVisual: true
});
const win = dom.window;
const doc = win.document;

// 假的 chrome.storage：语言直接给 en
Object.defineProperty(win, 'chrome', {
  configurable: true,
  value: {
    storage: {
      sync: { get: (k, cb) => setTimeout(() => cb({ uiLang: 'en' }), 0) },
      onChanged: { addListener: () => {} }
    }
  }
});

/* 5.29：引擎已是构建产物，内部 import 平台层（读全局 chrome），
   不再需要 rules/platform.js 的 SF_PLATFORM 兼容壳 —— 上面那份假 chrome 就是全部注入。 */

win.eval(read('content/i18n-content.js'));
win.eval(read('content/i18n-content-engine.js'));

const CN = /[\u4e00-\u9fa5]/;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

(async function main() {
  await wait(30); // 等 storage 回调把 lang 置成 en

  // ---------- 1. 横幅（innerHTML 渲染后 localize） ----------
  const banner = doc.createElement('div');
  banner.id = 'sf-banner';
  banner.innerHTML =
    '<div class="sf-btext">🛡 SilverFoxBlocker：已禁用本页 <b id="sf-bcount">12</b> 个下载/跳转入口</div>' +
    '<div class="sf-bbtns"><button id="sf-release">我已知晓风险，完全放行</button><button id="sf-bclose">✕</button></div>';
  doc.body.appendChild(banner);
  win.__sfLocalize(banner, true);
  const bt = banner.textContent.replace(/\s+/g, ' ');
  t('横幅：主文案译成英文', !CN.test(bt), bt.slice(0, 120));
  t('横幅：数字不被吞掉', /12/.test(bt) && /download/.test(bt), bt.slice(0, 120));

  // ---------- 2. 高危弹窗（标题 / 正文 / 按钮） ----------
  const ov = doc.createElement('div');
  ov.className = 'sf-overlay';
  ov.innerHTML =
    '<div class="sf-card">' +
    '<h2 class="sf-title">检测到高风险站点</h2>' +
    '<p class="sf-sub">当前站点 <b>bad.example</b> 命中 2 项风险特征（风险分 60 / 阈值 50）。<br>为了保障您的安全，已自动禁用本页所有下载入口。</p>' +
    '<button class="sf-btn sf-btn-leave">离开此网站</button>' +
    '<button class="sf-btn sf-btn-continue">（不推荐）<br>继续访问，仍拦截下载</button>' +
    '<p class="sf-foot">强烈建议点击「离开此网站」返回安全页面。如确需访问，请务必不要在此页面输入任何账号密码或下载文件。</p>' +
    '</div>';
  doc.body.appendChild(ov);
  win.__sfLocalize(ov, true);
  const ot = ov.textContent.replace(/\s+/g, ' ');
  t('弹窗：标题译成英文', /High-risk site detected/.test(ot), ot.slice(0, 60));
  t('弹窗：正文与脚注整段译成英文', !CN.test(ot), ot.slice(0, 160));
  t('弹窗：按钮文字也译（Leave this site / not recommended）',
    /Leave this site/.test(ot) && /not recommended/.test(ot));

  // ---------- 3. 后续重绘（替换 innerHTML）自动跟上 ----------
  const card = ov.querySelector('.sf-card');
  card.innerHTML = '<h2 class="sf-title">二次确认</h2><p class="sf-sub">你确定要访问 <b>bad.example</b> 吗？</p>' +
                   '<button>仍然继续</button><button>返回</button>';
  await wait(50);
  const rt = card.textContent.replace(/\s+/g, ' ');
  t('替换 innerHTML 后自动重译（不需要手动再调一次）', !CN.test(rt), rt.slice(0, 120));

  // ---------- 4. textContent 动态更新（状态行） ----------
  const status = doc.createElement('p');
  status.className = 'sf-sub';
  doc.body.appendChild(status);
  win.__sfLocalize(status, true);
  status.textContent = '已保持拦截，该文件不会下载';
  await wait(50);
  t('textContent 更新后也自动译', !CN.test(status.textContent), status.textContent);

  // ---------- 5. toast：拼好的整句 ----------
  const s1 = win.__sfT('已加入黑名单：a.com、b.com');
  t('toast：已加入黑名单 + 域名列表 → 全英文', !CN.test(s1), s1);
  const s2 = win.__sfT('已放行本次下载，正在由浏览器重新下载…');
  t('toast：整句命中', /allowed/.test(s2) && !CN.test(s2), s2);
  const s3 = win.__sfT('这是还没翻译的一句');
  t('未收录的整句原样返回（不产出空串）', s3 === '这是还没翻译的一句', s3);

  // ---------- 6. 不碰网页自身文字 ----------
  const page = doc.createElement('div');
  page.className = 'site-content';
  page.textContent = '这是网站自己的中文内容，不该被翻译';
  doc.body.appendChild(page);
  win.__sfLocalize(page, false);   // 只翻传入的 root，且这里没被 watch
  t('不翻译网页自身的文字（只处理扩展自己的节点）', CN.test(page.textContent), page.textContent);

  // ---------- 7. 双语并存：中文界面下完全不动 ----------
  // ---------- 新增：自动学习黑名单的 toast / 浮层命中依据 / 社区名单横幅 ----------
  const T = win.__sfT || (win.__SFC && win.__SFC.t);
  const cases = [
    ['🔎 已记录分发域名：nb1d5v.com，已加入下载黑名单（来自本次下载）',
      '🔎 Distribution domain recorded: nb1d5v.com — added to the download blocklist (from this download)'],
    ['🔎 已识别隐藏分发域名：cdn.example.com，已加入下载黑名单',
      '🔎 Hidden distribution domain identified: cdn.example.com — added to the download blocklist'],
    ['🔎 已记录 2 个分发域名：a.com、b.com（已加入下载黑名单）',
      '🔎 Recorded 2 distribution domains: a.com、b.com (added to the download blocklist)'],
    ['OpenPhish 已将其拉黑（evil.test 命中本地钓鱼黑名单）',
      'OpenPhish has blacklisted this site (evil.test is on the local phishing blocklist)'],
    ["HaGeZi's TIF 已将其拉黑（evil.test 命中本地威胁情报黑名单）",
      "HaGeZi's TIF has blacklisted this site (evil.test is on the local threat-intel blocklist)"],
    ['uBlock Origin - Badware risks 已将 evil.test 判定为高风险站点',
      'uBlock Origin - Badware risks rated evil.test a high-risk site']
  ];
  for (const [zh, en] of cases) {
    const got = T ? T(zh) : null;
    t('toast/横幅整句：' + zh.slice(0, 18) + '…', got === en, JSON.stringify(got) + ' / 期望 ' + JSON.stringify(en));
  }
  // 浮层「命中依据」两行（label + detail），来自 rules/analyzer.js
  const reasonZh = { label: '云端黑名单', detail: '该域名在云端恶意域名黑名单中，已强制判定为危险并拦截。' };
  t('浮层命中依据：名称译出', T(reasonZh.label) === 'Cloud blocklist', T(reasonZh.label));
  t('浮层命中依据：说明译出', /^This domain is on the cloud malicious-domain blocklist/.test(T(reasonZh.detail) || ''), T(reasonZh.detail));

  // ---------- 情报横幅（2026-11-30）：结论句 +「详情」明细 ----------
  // 背景：细项文案原先是后台拼的中文（数据来源 / 在线 N 条 / 威胁类型…），
  //   现已改为后台生成时双语；这里锁两件内容侧的事：
  //   ① 内容脚本自己拼的结论句（GSB 软判定 / 非评分源）必须译干净；
  //   ② VT 逐引擎明细行是「引擎名 + 等级 + 类别」拼出来的，必须逐段译。
  const ib = doc.createElement('div');
  ib.className = 'sf-intel-banner';
  ib.innerHTML =
    '<div class="sf-ib-text">Google Safe Browsing疑似将该网址标记为存在风险（仅供参考）</div>' +
    '<div class="sf-ib-sub">VirusTotal已将该域名判定为恶意或存在风险</div>';
  doc.body.appendChild(ib);
  win.__sfLocalize(ib, true);
  const ibt = ib.textContent.replace(/\s+/g, ' ').trim();
  t('情报横幅：软判定结论句译成英文', !CN.test(ibt), ibt);
  t('情报横幅：URL / domain 目标词也译（不留「该网址/该域名」）',
    /this URL/.test(ibt) && /this domain/.test(ibt), ibt);

  const engineLine = 'Kaspersky ' + T('顶级引擎') + ' Phishing';
  t('情报明细：引擎等级逐段译出（顶级引擎 → Top engine）',
    engineLine === 'Kaspersky Top engine Phishing', engineLine);
  const engineLine2 = T('未知引擎') + ' ' + T('未分级引擎') + ' ' + T('检出');
  t('情报明细：未知引擎 / 未分级 / 检出 也译出', !CN.test(engineLine2), engineLine2);

  // ---------- 情报横幅的按钮 / 提醒语 / 免责声明（2026-11-30 追加） ----------
  // 用户截图：正文已经是英文，按钮还是「收起 / 知道了」，末行还是「请保持谨慎…」。
  const ib2 = doc.createElement('div');
  ib2.className = 'sf-intel-banner';
  ib2.innerHTML =
    '<div class="sf-ib-text">VirusTotal: likely a false positive</div>' +
    '<button class="sf-ib-detail-btn">详情</button><button class="sf-ib-close">知道了</button>' +
    '<div class="sf-ib-tip">请保持谨慎，不要点击来路不明的链接</div>' +
    '<div class="sf-ib-note">数据由 Google Safe Browsing 提供，Google 不保证该判定的可靠性与准确性，本扩展亦无法保证，请自行判断。</div>';
  doc.body.appendChild(ib2);
  win.__sfLocalize(ib2, true);
  const ib2t = ib2.textContent.replace(/\s+/g, ' ');
  t('情报横幅：详情 / 知道了 按钮译出', /Details/.test(ib2t) && /Got it/.test(ib2t), ib2t);
  t('情报横幅：末行安全提醒译出', !CN.test(ib2t), ib2t);
  t('情报横幅：GSB 免责声明译出', /Google Safe Browsing/.test(ib2t) && !CN.test(ib2t));
  // 「详情」点开后按钮变成「收起」，watch 必须让它跟着变
  const dt = ib2.querySelector('.sf-ib-detail-btn');
  dt.textContent = '收起';
  await wait(60);
  t('情报横幅：点开详情后「收起」也跟着译', dt.textContent === 'Hide', dt.textContent);
  // 5.29：语言代号归一为 zh_CN / en_US（engine 内部也只会返回规范代号）
t('内容层暴露当前语言给拼句用（__sfLang）', typeof win.__sfLang === 'function' && win.__sfLang() === 'en_US', typeof win.__sfLang);

  // ---------- 底部 toast（2026-11-30 追加）：运行时拼文件名的那几条 ----------
  // 背景：这些 toast 是「固定句 + 文件名」拼出来的，整串在词典里查不到；其中红色那条
  //   （🛑 已拦截自动下载）原来靠规则兜底，但规则写的是 `(.+?)：` —— 没有插入语时
  //   「已拦截自动下载」后面紧接「：」，`(.+?)` 至少要一个字符，**最常出现的那种情况
  //   一条都匹配不上，整句原样留中文**。现改为生成时双语（SFBI），规则只作兜底。
  const redZh = '🛑 已拦截自动下载：「setup.exe」 可能不是由你的点击触发的。如确需下载，请回到页面手动点击一次。';
  const red = T(redZh);
  t('底部红色提示：无插入语时也能整句译出（规则不再漏匹配）',
    /Automatic download blocked/.test(red) && !CN.test(red), red);
  const red2 = T('🛑 已拦截自动下载（页面还在安全分析中）：「setup.exe」 可能不是由你的点击触发的。如确需下载，请回到页面手动点击一次。');
  t('底部红色提示：带「还在分析中」的变体也译干净',
    /still being analysed/.test(red2) && !CN.test(red2), red2);
  const paused = T('⏳ 已暂停「setup.exe」，正在做安全检查（通常 1–3 秒），完成后会给出结果。');
  t('暂停回执 toast 译出', /Paused/.test(paused) && !CN.test(paused), paused);

  // 静态约束：这几条必须走 SFBI（生成时双语），不能退回「中文 + 词典整串」的写法
  const CJS = fs.readFileSync(path.join(__dirname, '..', 'content', 'content.js'), 'utf8');
  /* 5.22 / 5.27：这两处「生成时双语」的实现已搬到模块里：
       收件箱  src/app/content/inbox/index.js（端口名 bilingual）
       云端横幅 src/app/content/cloud-update/notice.js（端口名 t）
     静态不变量必须断言**实现所在的源码**，断言产物等于让打包器的改名决定断言的措辞。 */
  const INBOX_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'inbox', 'index.js'), 'utf8');
  const CLOUD_NOTICE_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'cloud-update', 'notice.js'), 'utf8');
  t('静态：红色自动下载提示走 SFBI 生成时双语',
    /toast\(bilingual\(\s*'🛑 已拦截自动下载'/.test(INBOX_SRC) && !/toast\('🛑 已拦截自动下载'/.test(INBOX_SRC));
  t('静态：暂停回执 / 下载器接走提示走 SFBI',
    /toast\(bilingual\(\s*'⏳ 已暂停'/.test(INBOX_SRC) && /'⚠️ ' \+ fZh \+ ' 未被拦截/.test(INBOX_SRC));
  t('静态：域名列表分隔符随语言（不留中文顿号）',
    /join\(bilingual\('、', ', '\)\)/.test(INBOX_SRC));

  // ---------- warn 级提示条 + 云端名单更新横幅（2026-11-30 无头审计） ----------
  // warn 条是「…当前站点 <b>host</b> 存在可疑特征（风险分 N），请谨慎…」拼的，
  // 中间那个文本节点以前没有规则，英文下会留半句中文（浏览器阈值 42~71 才出现，平时不易撞见）。
  const warn = T('存在可疑特征（风险分 55），请谨慎点击任何下载链接。');
  t('warn 提示条：风险分中间句译出', /suspicious traits/.test(warn) && !CN.test(warn), warn);
  const wbar = doc.createElement('div');
  wbar.className = 'sf-hint';
  wbar.innerHTML = '🛡 SilverFoxBlocker 提示：当前站点 <b>a.test</b> 存在可疑特征（风险分 55），请谨慎点击任何下载链接。<button>知道了</button>';
  doc.body.appendChild(wbar);
  win.__sfLocalize(wbar, true);
  const wt = wbar.textContent.replace(/\s+/g, ' ');
  t('warn 提示条：整条渲染后零汉字', !CN.test(wt), wt);
  // 云端名单更新横幅：整块是运行时拼的，原来没有任何注入点 → 英文下标题/按钮/倒计时全中文
  t('静态：云端名单更新横幅走 SFBI（标题 / 倒计时 / 忽略按钮）',
    /text\.textContent = t\(\s*'云端名单已更新/.test(CLOUD_NOTICE_SRC)
    && /t\('确认 ' \+ AUTO_SECONDS/.test(CLOUD_NOTICE_SRC)
    && /t\('忽略', 'Dismiss'\)/.test(CLOUD_NOTICE_SRC));

  console.log('\n覆盖率：渲染后仍为中文的片段');
  const left = [bt, ot].join(' ').match(/[\u4e00-\u9fa5][^\s]*/g) || [];
  console.log(left.length ? '  ' + left.slice(0, 12).join(' / ') : '  （无）');

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('测试崩溃：', e); process.exit(1); });
