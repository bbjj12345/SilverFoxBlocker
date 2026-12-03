#!/usr/bin/env node
/**
 * tools/diff-render.js —— 渲染层迁移前后的 HTML 逐字节比对
 *
 * 做法：把**旧的字符串拼接模板原样抄进本文件**（来源已标注），与新模块的输出比对。
 *   为什么不 import 旧实现：旧实现在 content.js 的闭包里，抽不出来；
 *   为什么不用「跑旧 content.js 取 innerHTML」：那要复现整套 chrome 环境与判定流程，
 *   一旦某处环境缺件就会静默不弹浮层，测试变成空跑。
 *   抄模板的好处是**它是纯表达式**，没有环境依赖，比对的就是「同样的输入是否产出同样的 HTML」。
 *
 * 三个必须盯住的点：
 *   1. 中文逐字节一致 —— 这是迁移的底线（用户看到的东西一个像素都不能变）。
 *   2. id 与 data-sf-act 齐全 —— 它们是编排处事件委托的契约，少一个按钮就变成死的。
 *   3. 英文下不得出现中文 —— 这是本次顺带修掉的病灶（原来靠 DOM 遍历事后翻译，
 *      带变量的句子一定漏翻）。
 */
const path = require('path');
const ROOT = path.resolve(__dirname, '..');

const UI = require(path.join(ROOT, 'content/ui.js'));

let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const SHIELD_SVG_OLD = '<svg class="sf-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M12 2 4 5v6c0 5 3.4 8.5 8 11 4.6-2.5 8-6 8-11V5l-8-3Z" fill="rgba(255,90,90,.16)" stroke="#ff7a7a" stroke-width="1.4"/>' +
  '<path d="M12 8v5" stroke="#ffd36e" stroke-width="1.8" stroke-linecap="round"/>' +
  '<circle cx="12" cy="16.4" r="1.25" fill="#ffd36e"/></svg>';

/* ---------- 旧实现（逐字抄自 .bak/20261201_1331_p2_render/content/content.js） ---------- */

function oldWarning(host, result, blockedCount) {
  const reasons = Array.isArray(result && result.reasons) ? result.reasons : [];
  const reasonsHtml = reasons.map((r) =>
    '<li><span class="sf-dot"></span><span><b>' + escapeHtml(r && r.label) + '</b><br>' + escapeHtml((r && r.detail) || '') + '</span></li>'
  ).join('');
  const subText =
    '当前站点 <b>' + escapeHtml(host) + '</b> 命中 ' + reasons.length +
    ' 项风险特征（风险分 ' + (result.score || 0) + ' / 阈值 ' + (result.threshold || 0) + '）。<br>为了保障您的安全，已自动禁用本页所有下载入口。';
  return SHIELD_SVG_OLD +
    '<h2 class="sf-title">检测到高风险站点</h2>' +
    '<p class="sf-sub">' + subText + '</p>' +
    '<ul class="sf-reasons">' + reasonsHtml + '</ul>' +
    '<div class="sf-actions sf-actions-stack">' +
    '<button class="sf-btn sf-btn-blocklist" id="sf-blocklist" data-sf-act="add-blacklist" type="button">添加到自定义恶意域名黑名单</button>' +
    '</div>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-leave" data-sf-act="leave" type="button">离开此网站</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-continue" data-sf-act="continue" type="button">（不推荐）<br>继续访问，仍拦截下载</button>' +
    '</div>' +
    '<div class="sf-actions sf-actions-correct">' +
    '<button class="sf-btn sf-btn-correct" id="sf-correct-site" data-sf-act="open-correct" type="button">访问正确的页面</button>' +
    '</div>' +
    '<p class="sf-foot">银狐木马及流氓软件常通过仿冒官网分发加载器，请勿轻易放行下载。<br>若已安装 IDM、迅雷等第三方下载器，请临时关闭其对浏览器下载功能的接管，以免其绕过扩展拦截，直接抓取链接并开始下载。</p>';
}

function oldContinue(host) {
  const SFBI = (zh) => zh;   // 中文环境下 SFBI 直出中文
  return SHIELD_SVG_OLD +
    '<h2 class="sf-title">二次确认</h2>' +
    '<p class="sf-sub">' + SFBI(
      '你确定要访问 <b>' + escapeHtml(host) + '</b> 吗？<br>该站点已被判定为高风险站点。关闭警告后我们仍会拦截下载，但页面本身可能包含钓鱼表单或恶意脚本。'
    ) + '</p>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-cc-back" data-sf-act="cc-back" type="button">返回</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-cc-go" data-sf-act="cc-go" type="button">仍然继续</button>' +
    '</div>' +
    '<p class="sf-foot">强烈建议点击「离开此网站」返回安全页面。如确需访问，请务必不要在此页面输入任何账号密码或下载文件。</p>';
}

function oldBanner(blockedCount) {
  return '<div class="sf-btext">🛡 SilverFoxBlocker：已禁用本页 <b id="sf-bcount">' + blockedCount + '</b> 个下载/跳转入口</div>' +
    '<div class="sf-bbtns">' +
    '<button id="sf-release" data-sf-act="release" type="button">我已知晓风险，完全放行</button>' +
    '<button id="sf-bclose" data-sf-act="bclose" type="button">✕</button>' +
    '</div>';
}

function oldDownloadBlocked(host, dlMgrNoticeOn) {
  return '<div class="sf-card">' + SHIELD_SVG_OLD +
    '<h2 class="sf-title">下载已被拦截</h2>' +
    '<p class="sf-sub">' +
    'SilverFoxBlocker 已阻止来自 <b>' + escapeHtml(host) + '</b> 的可疑下载文件。该站点被判定为高风险站点，下载此文件可能使您的设备暴露在风险中。' +
    '</p>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-dl-keep" data-sf-act="dl-keep" type="button">保持拦截</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-dl-allow" data-sf-act="dl-allow" type="button">仍要下载</button>' +
    '</div>' +
    '<p class="sf-foot">仅当您明确信任该文件来源时才选择「仍要下载」。</p>' +
    '<p class="sf-foot sf-foot-warn">若已安装第三方下载器，请优先在下载器中取消该任务；若点击「仍要下载（继续下载）」，则浏览器接管下载任务，会导致本次下载两个相同文件。</p>' +
    (dlMgrNoticeOn ? '<p class="sf-foot">IDM / 迅雷 / NDM / FDM 等会在点击瞬间就抓取链接并由原生进程下载，本扩展拦不住它们；「保持拦截」只阻止浏览器这一路。</p>' : '') +
    '</div>';
}

function oldExtDownload(host, filename) {
  const fnRaw = filename ? escapeHtml(String(filename).slice(0, 120)) : '';
  const hostRaw = escapeHtml(String(host || '未知站点'));
  const subHtml =
    '检测到已安装的下载器扩展（如迅雷 / IDM 等）试图绕过浏览器，直接抓取来自 <b>' + hostRaw + '</b> 的 '
      + (fnRaw ? '<b>' + fnRaw + '</b>' : '一个可执行/压缩文件')
      + '。<br>此类\u201c绕过浏览器\u201d的下载不受浏览器安全机制约束，SilverFoxBlocker 已将其拦截。';
  return '<div class="sf-card">' + SHIELD_SVG_OLD +
    '<h2 class="sf-title">已拦截可疑下载（下载器扩展）</h2>' +
    '<p class="sf-sub">' + subHtml + '</p>' +
    '<div class="sf-actions">' +
    '<button class="sf-btn sf-btn-leave" id="sf-dl-ext-keep" data-sf-act="dl-ext-keep" type="button">保持拦截</button>' +
    '<button class="sf-btn sf-btn-continue" id="sf-dl-ext-allow" data-sf-act="dl-ext-allow" type="button">我信任此文件，放行</button>' +
    '</div>' +
    '<p class="sf-foot">仅当您明确信任该文件来源时才放行；放行后本次下载将重新发起。</p>' +
    '</div>';
}

function oldReleaseConfirm() {
  return '<div class="sf-btext">⚠️ 确认完全放行？放行后本页所有下载入口将不再受 SilverFoxBlocker 保护。</div>' +
    '<div class="sf-bbtns sf-confirm-row">' +
    '<button id="sf-release-confirm" data-sf-act="release-confirm" class="sf-btn-danger" type="button">确认放行</button>' +
    '<button id="sf-release-cancel" data-sf-act="release-cancel" type="button">再想想</button>' +
    '</div>';
}

/* ---------- 用例 ---------- */

const CASES = [
  {
    name: '主卡：正常三条理由',
    old: () => oldWarning('demo-shop.top', {
      reasons: [
        { label: '仿冒品牌域名', detail: '域名段 demo-shop 含品牌词 shop' },
        { label: '无备案号', detail: '页面未发现 ICP 备案号' },
        { label: '下载器旁路', detail: '检测到 IDM 接管行为' }
      ],
      score: 72, threshold: 60
    }),
    neu: () => UI.warningHtml({
      host: 'demo-shop.top',
      reasons: [
        { label: '仿冒品牌域名', detail: '域名段 demo-shop 含品牌词 shop' },
        { label: '无备案号', detail: '页面未发现 ICP 备案号' },
        { label: '下载器旁路', detail: '检测到 IDM 接管行为' }
      ],
      score: 72, threshold: 60
    })
  },
  {
    name: '主卡：reasons 不是数组（异常判定路径）',
    old: () => oldWarning('a.com', { reasons: null, score: 0, threshold: 0 }),
    neu: () => UI.warningHtml({ host: 'a.com', reasons: null, score: 0, threshold: 0 })
  },
  {
    name: '主卡：理由缺字段 + 分数缺省',
    old: () => oldWarning('b.com', { reasons: [{}, { label: '<img src=x>' }] }),
    neu: () => UI.warningHtml({ host: 'b.com', reasons: [{}, { label: '<img src=x>' }] })
  },
  {
    name: '主卡：主机名含特殊字符（必须转义）',
    old: () => oldWarning('a"><script>x', { reasons: [], score: 10, threshold: 60 }),
    neu: () => UI.warningHtml({ host: 'a"><script>x', reasons: [], score: 10, threshold: 60 })
  },
  { name: '二次确认', old: () => oldContinue('demo-shop.top'), neu: () => UI.continueHtml({ host: 'demo-shop.top' }) },
  { name: '横幅：计数 0', old: () => oldBanner(0), neu: () => UI.bannerHtml({ count: 0 }) },
  { name: '横幅：计数 17', old: () => oldBanner(17), neu: () => UI.bannerHtml({ count: 17 }) },
  { name: '横幅：计数缺省', old: () => oldBanner(0), neu: () => UI.bannerHtml({}) },
  { name: '放行确认', old: () => oldReleaseConfirm(), neu: () => UI.releaseConfirmHtml() },
  {
    name: '温和提示（warn 级）',
    old: () => '🛡 SilverFoxBlocker 提示：当前站点 <b>' + escapeHtml('demo-shop.top') + '</b> 存在可疑特征（风险分 ' + 44 + '），请谨慎点击任何下载链接。' +
      '<button id="sf-hclose" data-sf-act="hclose" type="button">知道了</button>',
    neu: () => UI.warnHintHtml({ host: 'demo-shop.top', score: 44 })
  },
  {
    name: '下载被拦：带下载器接管提示',
    old: () => oldDownloadBlocked('demo-shop.top', true),
    neu: () => UI.downloadBlockedHtml({ host: 'demo-shop.top', dlMgrNoticeOn: true })
  },
  {
    name: '下载被拦：未开提示开关',
    old: () => oldDownloadBlocked('demo-shop.top', false),
    neu: () => UI.downloadBlockedHtml({ host: 'demo-shop.top', dlMgrNoticeOn: false })
  },
  {
    name: '下载器扩展：有文件名',
    old: () => oldExtDownload('demo-shop.top', 'setup.exe'),
    neu: () => UI.extDownloadHtml({ host: 'demo-shop.top', filename: 'setup.exe' })
  },
  {
    name: '下载器扩展：无文件名（占位语序中英不同）',
    old: () => oldExtDownload('demo-shop.top', ''),
    neu: () => UI.extDownloadHtml({ host: 'demo-shop.top', filename: '' })
  },
  {
    name: '下载器扩展：host 缺省',
    old: () => oldExtDownload('', 'a.zip'),
    neu: () => UI.extDownloadHtml({ host: '', filename: 'a.zip' })
  }
];

console.log('1) 中文：新旧 HTML 逐字节一致');
for (const c of CASES) {
  const a = c.old(), b = c.neu();
  let why = '';
  if (a !== b) {
    // 找出第一处差异，方便定位（整串打印太长看不清）
    let k = 0;
    while (k < a.length && k < b.length && a[k] === b[k]) k++;
    why = '第 ' + k + ' 字符起不同：旧「' + a.slice(k, k + 40) + '」新「' + b.slice(k, k + 40) + '」';
  }
  t(c.name, a === b, why);
}

console.log('\n2) 事件契约：id 与 data-sf-act 一个都不能少');
{
  const need = {
    warning: ['sf-blocklist', 'sf-leave', 'sf-continue', 'sf-correct-site',
      'data-sf-act="add-blacklist"', 'data-sf-act="leave"', 'data-sf-act="continue"', 'data-sf-act="open-correct"'],
    cont: ['sf-cc-back', 'sf-cc-go', 'data-sf-act="cc-back"', 'data-sf-act="cc-go"'],
    banner: ['sf-bcount', 'sf-release', 'sf-bclose', 'data-sf-act="release"', 'data-sf-act="bclose"'],
    release: ['sf-release-confirm', 'sf-release-cancel', 'data-sf-act="release-confirm"', 'data-sf-act="release-cancel"'],
    dl: ['sf-dl-keep', 'sf-dl-allow', 'data-sf-act="dl-keep"', 'data-sf-act="dl-allow"'],
    ext: ['sf-dl-ext-keep', 'sf-dl-ext-allow', 'data-sf-act="dl-ext-keep"', 'data-sf-act="dl-ext-allow"']
  };
  const html = {
    warning: UI.warningHtml({ host: 'h', reasons: [], score: 1, threshold: 2 }),
    cont: UI.continueHtml({ host: 'h' }),
    banner: UI.bannerHtml({ count: 3 }),
    release: UI.releaseConfirmHtml(),
    dl: UI.downloadBlockedHtml({ host: 'h', dlMgrNoticeOn: true }),
    ext: UI.extDownloadHtml({ host: 'h', filename: 'a.exe' })
  };
  for (const k of Object.keys(need)) {
    const missing = need[k].filter((x) => html[k].indexOf(x) === -1);
    t(k + ' 视图的 ' + need[k].length + ' 个契约串齐全', missing.length === 0, missing.join(','));
  }
}

console.log('\n3) 英文：切语言后不再残留中文（原来靠 DOM 遍历事后翻译，带变量的句子必漏）');
{
  global.window = { __sfLang: () => 'en' };
  const CN = /[\u4e00-\u9fff]/;
  const en = {
    warning: UI.warningHtml({ host: 'demo-shop.top', reasons: [{ label: '仿冒品牌域名', detail: '域名段 demo-shop 含品牌词 shop' }], score: 72, threshold: 60 }),
    cont: UI.continueHtml({ host: 'demo-shop.top' }),
    banner: UI.bannerHtml({ count: 5 }),
    release: UI.releaseConfirmHtml(),
    dl: UI.downloadBlockedHtml({ host: 'demo-shop.top', dlMgrNoticeOn: true }),
    ext: UI.extDownloadHtml({ host: 'demo-shop.top', filename: 'setup.exe' })
  };
  // 理由的 label/detail 本来就由判定层按语言生成，这里传的是中文，属于调用方责任；
  // 所以只检查「界面固定文案」部分，不看理由列表。
  const fixed = {
    warning: en.warning.replace(/<ul class="sf-reasons">[\s\S]*<\/ul>/, '<ul class="sf-reasons"></ul>'),
    cont: en.cont,
    banner: en.banner,
    release: en.release,
    dl: en.dl,
    ext: en.ext
  };
  for (const k of Object.keys(fixed)) {
    t(k + ' 的界面文案无中文', !CN.test(fixed[k]), (fixed[k].match(/[^\x00-\x7f]+/g) || []).slice(0, 4).join('|'));
  }
  t('英文主卡是完整句子（分数 / 阈值/ 站点都在）',
    /This site <b>demo-shop\.top<\/b> matched 1 risk signals \(risk score 72 \/ threshold 60\)\./.test(fixed.warning),
    fixed.warning.slice(0, 160));
  t('英文横幅带计数', /disabled <b id="sf-bcount">5<\/b> download \/ link entries on this page/.test(fixed.banner), fixed.banner);
  delete global.window;
}

console.log('\n3b) 系统通知文案（原来 __sfT 查整句，带变量的那句永远查不到）');
{
  const zhTx = UI.notifyText('demo-shop.top');
  t('中文通知标题与正文', zhTx.title === '⚠️ SilverFoxBlocker：发现高风险站点' &&
    zhTx.message === '检测到 demo-shop.top 为高风险站点，疑似钓鱼或流量落地页，已弹出页面警告并禁用下载/跳转链接。',
    JSON.stringify(zhTx));
  global.window = { __sfLang: () => 'en' };
  const enTx = UI.notifyText('demo-shop.top');
  t('英文通知不再残留中文', !/[\u4e00-\u9fff]/.test(enTx.title + enTx.message), JSON.stringify(enTx));
  t('英文通知带着主机名（不是查不到的整句）', enTx.message.indexOf('demo-shop.top') !== -1, enTx.message);
  delete global.window;
}

console.log('\n3c) 情报横幅：文案整句生成 + 外部字段必须转义');
{
  // 这些字段全部来自第三方 API（VT 引擎名、后台给的 detail）。原来是 textContent，
  // 换成 innerHTML 之后不转义就等于让外部数据决定扩展 UI 的 DOM 结构。
  const evil = {
    name: '<img src=x onerror=alert(1)>',
    src: '网址',
    hasScore: true, score: 3, scoreMax: 94,
    detail: '</div><script>bad()</script>',
    engines: [{ n: '<b>evil</b>', t: 'top', c: 'malicious' }]
  };
  const h = UI.intelBannerHtml(evil);
  t('引擎名 / 来源名 / 副行都被转义（无裸标签）',
    h.indexOf('<img') === -1 && h.indexOf('<script>') === -1 && h.indexOf('<b>evil</b>') === -1, h.slice(0, 120));
  t('转义后仍保留可见文本（不是把内容整段丢掉）',
    h.indexOf('&lt;img') !== -1 && h.indexOf('&lt;script&gt;') !== -1, '');

  const normal = { name: 'VirusTotal', src: '网址', hasScore: true, score: 3, scoreMax: 94, engines: [{ n: 'Kaspersky', t: 'top', r: 'phishing' }] };
  const zh = UI.intelBannerHtml(normal);
  t('中文正文是整句（不是逐段拼的碎词）', zh.indexOf('VirusTotal已将该网址判定为恶意或存在风险，评分 3/94') !== -1, zh.slice(0, 100));
  t('明细行：引擎 + 等级 + 类别', zh.indexOf('Kaspersky 顶级引擎 Phishing') !== -1, '');
  t('有明细时才出「详情」按钮', zh.indexOf('data-sf-ib-detail=') !== -1 && zh.indexOf('data-sf-ib-detail-panel') !== -1, '');

  // 软判定源：必须带限定词 + GSB 归因
  const soft = UI.intelBannerHtml({ name: 'Google Safe Browsing', src: '域名', soft: true });
  t('软判定用「疑似」并附 GSB 归因', soft.indexOf('疑似将') !== -1 && soft.indexOf('Google Safe Browsing 提供') !== -1, '');
  t('硬判定不出 GSB 归因', zh.indexOf('Google Safe Browsing 提供') === -1, '');

  // verdictText 本身已是提醒语时，末行不再重复
  const adviceOnly = UI.intelBannerHtml({ name: 'VT', verdictText: '请保持谨慎，不要点击来路不明的链接' });
  t('正文已含提醒语时不重复末行', (adviceOnly.match(/请保持谨慎，不要点击来路不明的链接/g) || []).length === 1, adviceOnly);

  global.window = { __sfLang: () => 'en' };
  const en = UI.intelBannerHtml({ name: 'VirusTotal', src: 'URL', hasScore: true, score: 3, scoreMax: 94 });
  t('英文是完整句子，不是「rated This URL Rated malicious」这种拼接',
    en.indexOf('VirusTotal rated this URL as malicious or risky (score 3/94)') !== -1, en.slice(0, 140));
  t('英文按钮与提醒语都译出', en.indexOf('Got it') !== -1 && en.indexOf('Stay careful') !== -1, '');
  delete global.window;

  const simple = UI.simpleBannerHtml('OpenPhish 已将本页判定为钓鱼站点');
  t('本地名单横幅：正文 + 知道了 + 提醒语',
    simple.indexOf('OpenPhish 已将本页判定为钓鱼站点') !== -1 && simple.indexOf('知道了') !== -1 && simple.indexOf('请保持谨慎') !== -1, '');
}

console.log('\n3d) 分析中提示：返回结构描述而非 HTML（保留原生 API 快照防护）');
{
  const parts = UI.analyzingHintParts();
  t('两段：类名与顺序与原文一致',
    parts.length === 2 && parts[0].cls === 'sf-az-t' && parts[1].cls === 'sf-az-d',
    JSON.stringify(parts.map((p) => p.cls)));
  t('中文文案逐字一致',
    parts[0].text === '为了您的安全，在分析结束前，我们默认不信任该页面。' &&
    parts[1].text.indexOf('刚才被拦下的下载不会自动重试') !== -1,
    parts[1].text.slice(0, 40));
  t('不给 HTML 字符串（避免绕过原生建节点的防护）',
    parts.every((p) => typeof p.text === 'string' && p.text.indexOf('<') === -1), '');
  global.window = { __sfLang: () => 'en' };
  const en = UI.analyzingHintParts();
  t('英文两段都译出且无中文', !/[\u4e00-\u9fff]/.test(en[0].text + en[1].text), en[0].text.slice(0, 60));
  delete global.window;
}

console.log('\n4) 缺词条必须可见（不静默变空）');
{
  // 用一个不存在的语言触发回退：narrate 缺当前语言时回退默认语言，缺码时返回 [CODE]。
  // 5.29：词条键就是语言代号（zh_CN / en_US），不再是 zh / en。
  const { UI_TEXT } = require(path.join(ROOT, 'src/i18n/catalog/ui.js'));
  const codes = Object.keys(UI_TEXT);
  const noEn = codes.filter((c) => UI_TEXT[c].en_US == null);
  const noZh = codes.filter((c) => UI_TEXT[c].zh_CN == null);
  t('UI_TEXT 共 ' + codes.length + ' 条，全部有 zh_CN', noZh.length === 0, noZh.join(','));
  t('UI_TEXT 全部有 en_US', noEn.length === 0, noEn.join(','));
  const badEn = codes.filter((c) => typeof UI_TEXT[c].en_US === 'string' && /[\u4e00-\u9fff]/.test(UI_TEXT[c].en_US));
  t('UI_TEXT 的英文字面值不含中文', badEn.length === 0, badEn.join(','));
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
