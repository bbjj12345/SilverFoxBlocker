/*
 * tools/test-tools-hub.js —— 「急救与工具」入口卡 + 方案页接线
 *
 * 只做静态核对（不跑 jsdom）：
 *   · 六张入口卡里，五张在方框（.card）的网格里，第六张「应急处置方案参考」在方框外（2026-12-11）
 *   · 「应急处置方案参考」是不是原生 <a target=_blank> 指向生成好的目录页
 *   · 「其他急救工具」「在线分析平台」「反勒索平台」是不是 data-sub 下钻、落点 section 存在
 *   · 后两者复用同一套卡片结构，但右侧是普通外链（没有下载、没有脚本）
 *   · 方案目录与产物是否最新（plans_build.py --check）
 * 生成器自身的语法/转义/编码在 test-plans.js。
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const HTML = read('ui/options.html');
const CSS = read('ui/options.css');
const OPT = read('ui/options.js');
// 2026-12-05：工具清单（URL + SF_RESCUE_TOOLS 表）搬进救援模块目录，壳只 import 一次。
// 静态核对这些「按钮 ↔ 直链」的对位关系时，源头要看这份数据文件。
const TOOLS_JS = read('ui/options/rescue/tools.js');
const EN = read('ui/i18n-en.js');
/* 2026-12-11：工具页的两条断言要看「救援模块」与「壳」的实现，不只是静态 HTML。 */
const OPT_RESCUE = read('ui/options/rescue/index.js');

let pass = 0;
let fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  \u2713 ' + name); }
  else { fail++; console.log('  \u2717 ' + name + (extra ? '  [' + extra + ']' : '')); }
}

/* 分区切片：每个 .sec 都是兄弟节点、不嵌套，所以「下一个 \n      </section>」就是它的边界。
   不能再用「从 mertools 切到 about」—— 中间现在还有两个新分区，会被一起吞进来。 */
function secOf(id) {
  const i = HTML.indexOf('<section class="sec" id="' + id + '"');
  if (i < 0) return '';
  const j = HTML.indexOf('\n      </section>', i);
  return HTML.slice(i, j);
}
const toolsStart = HTML.indexOf('id="tools"');
const moreStart = HTML.indexOf('id="mertools"');
const TOOLS = HTML.slice(toolsStart, moreStart);
/* 2026-12-11：方案卡从网格搬出去时，原位代码按「只注释保留」的约定留在了注释里。
   结构类断言必须看剥掉注释的 HTML，否则会数到两个 toolsPlansCard。 */
const TOOLS_LIVE = TOOLS.replace(/<!--[\s\S]*?-->/g, '');
const MORE = secOf('mertools');
const SCAN = secOf('onlinescan');
const RANSOM = secOf('ransomware');
const UNI = secOf('uninstaller');

console.log('\n1) 方框里五张卡 + 方框右侧一张方案卡（2026-12-11 起）');
t('入口卡共七张：方框里六张按钮卡，方框外一张 <a> 方案卡',
  /* class="rule-card" 与 class="rule-card rule-card--aside" 都算；class="rule-cards…" 是网格，不算。 */
  (TOOLS_LIVE.match(/class="rule-card[" ]/g) || []).length === 7 &&
  (TOOLS_LIVE.match(/<button class="rule-card"/g) || []).length === 6,
  String((TOOLS_LIVE.match(/class="rule-card[" ]/g) || []).length));
t('方框里是四个中框（一行一个），不再是一张六卡网格',
  (TOOLS_LIVE.match(/class="rule-group"/g) || []).length === 4 &&
  (TOOLS_LIVE.match(/class="rg-row"/g) || []).length === 4 &&
  !TOOLS_LIVE.includes('class="rule-cards'));
t('中框里按行分卡：2 + 2 + 1 + 1（流氓软件清除工具行 2026-12-16 加了第二张「其他卸载工具」卡）', (() => {
  const rows = TOOLS_LIVE.split('class="rg-row"').slice(1);
  return rows.length === 4 && rows.map((r) => (r.split('</div>')[0].match(/<button class="rule-card"/g) || []).length)
    .join(',') === '2,2,1,1';
})());
t('每个中框左侧都有文字位（空着也占位，文字长了自动加宽）',
  (TOOLS_LIVE.match(/class="rg-label"/g) || []).length === 4);
/* 2026-12-11（第七轮）：文字位不再空着 —— 1.txt～4.txt 的文案按行写进去了。 */
t('四个文字位都写了说明：一行小标题 + 至少一段正文', (() => {
  const labels = [...TOOLS_LIVE.matchAll(/class="rg-label"[^>]*>([\s\S]*?)<\/span>\s*<div class="rg-row">/g)]
    .map((m) => m[1]);
  return labels.length === 4 && labels.every((s) => /class="rg-tt"/.test(s) && /class="rg-tx"/.test(s));
})());
t('四段文案与 1.txt～4.txt 对得上（篇号 / 关键词各就各位）', (() => {
  const labels = [...TOOLS_LIVE.matchAll(/class="rg-label"[^>]*>([\s\S]*?)<\/span>\s*<div class="rg-row">/g)]
    .map((m) => m[1]);
  if (labels.length !== 4) return false;
  return /急救工具<\/b>/.test(labels[0]) && /第9、10篇/.test(labels[0]) && /第17篇/.test(labels[0]) &&
    /流氓软件清除工具<\/b>/.test(labels[1]) && /第13篇/.test(labels[1]) &&
    /在线分析平台<\/b>/.test(labels[2]) && /可疑的文件/.test(labels[2]) &&
    /反勒索平台<\/b>/.test(labels[3]) && /不要关机/.test(labels[3]) && /不要轻易支付赎金/.test(labels[3]);
})());
t('顺序（中框内）：银狐急救 → 其他急救工具 → 流氓软件清除 → 在线分析 → 反勒索', (() => {
  const seq = ['data-sub="rescue"', 'data-sub="mertools"', 'data-sub="adwcleaner"',
    'data-sub="onlinescan"', 'data-sub="ransomware"'].map((k) => TOOLS_LIVE.indexOf(k));
  return seq[0] > 0 && seq.every((v, i) => i === 0 || (v > seq[i - 1]));
})());
t('反勒索平台独占最下方（第四个）中框', (() => {
  const groups = TOOLS_LIVE.split('class="rule-group"').slice(1);
  return groups.length === 4 && /data-sub="ransomware"/.test(groups[3]) &&
    !/data-sub="(rescue|mertools|adwcleaner|onlinescan)"/.test(groups[3]);
})());
t('方案卡在方框之外：DOM 上排在最后一张小卡之后',
  TOOLS_LIVE.indexOf('rule-card--aside') > TOOLS_LIVE.indexOf('data-sub="ransomware"'));
t('方案卡在 .hub-aside 里（.tools-hub 的子节点），不在方框（.card）里面', (() => {
  const hub = TOOLS_LIVE.indexOf('class="tools-hub"');
  const panel = TOOLS_LIVE.indexOf('data-page-node-id="toolsCard"');
  const wrap = TOOLS_LIVE.indexOf('class="hub-aside"');
  const aside = TOOLS_LIVE.indexOf('rule-card--aside');
  return hub > 0 && hub < panel && panel < wrap && wrap < aside;
})());
/* 2026-12-11（第七轮）：方案卡的说明文字（应急处置方案参考.txt）写在方框与方案卡「之间」。 */
t('方案卡的说明文字位在方框与方案卡之间，内容是「请先阅读文档」', (() => {
  const panel = TOOLS_LIVE.indexOf('data-page-node-id="toolsCard"');
  const label = TOOLS_LIVE.indexOf('rg-label--aside');
  const aside = TOOLS_LIVE.indexOf('rule-card--aside');
  if (!(panel > 0 && label > panel && aside > label)) return false;
  const seg = TOOLS_LIVE.slice(label, aside);
  return /如果你认为自己的设备存在异常/.test(seg) && /请先阅读文档/.test(seg);
})());
t('CSS：一行两列，且单卡上限 372px（不被版心拉大）',
  /\.rg-row\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*372px\)\)/.test(CSS));
t('CSS：中框有边框，左侧文字位固定宽度（clamp）+ 竖排（标题 / 正文）',
  /\.rule-group\s*\{[^}]*border:/.test(CSS) &&
  /\.rg-label\s*\{[^}]*width:\s*clamp\(188px,\s*15vw,\s*232px\)/.test(CSS.replace(/\n\s*/g, ' ')) &&
  /\.rg-label\s*\{[^}]*flex-direction:\s*column/.test(CSS.replace(/\n\s*/g, ' ')));
t('CSS：方框与「说明文字 + 方案卡」横向并排，整组固定宽度、靠右、顶部与第一行平齐',
  /\.tools-hub\s*\{[^}]*display:\s*flex/.test(CSS) &&
  /\.tools-hub\s*>\s*\.hub-aside\s*\{[^}]*margin:\s*25px 0 0 auto/.test(CSS) &&
  /\.hub-aside\s*>\s*\.rule-card--aside\s*\{[^}]*flex:\s*0 0 236px/.test(CSS) &&
  /\.hub-aside\s*>\s*\.rg-label--aside\s*\{[^}]*width:\s*clamp\(150px/.test(CSS));
t('CSS：窄屏（≤1500px）退回上下排，方案卡占满一行',
  /@media\s*\(max-width:\s*1500px\)\s*\{[\s\S]*?\.tools-hub\s*\{[^}]*flex-direction:\s*column/.test(CSS));
t('a 版卡片不会出现下划线（沿用按钮观感）',
  /\.rule-card\s*\{[^}]*text-decoration:\s*none/.test(CSS));

console.log('\n2) 应急处置方案参考 → 生成好的目录页');
t('卡片是原生 <a>（不经过 JS，也不申请新权限）', /<a class="rule-card rule-card--aside" id="toolsPlansCard"[^>]*href="plans\/index\.html"/.test(TOOLS_LIVE));
t('新标签页打开 + rel=noreferrer',
  /id="toolsPlansCard"[^>]*target="_blank"/.test(TOOLS_LIVE) && /id="toolsPlansCard"[^>]*rel="noreferrer"/.test(TOOLS_LIVE));
t('三件套齐全（图标 / 标题 / 说明）',
  /id="toolsPlansCard"[\s\S]*?class="rc-ico"[\s\S]*?class="rc-t"[^>]*>应急处置方案参考<[\s\S]*?class="rc-d"[^>]*>/.test(TOOLS_LIVE));
t('目录页文件存在且自包含（只有一个 theme.js 外链脚本、无外链样式表）', (() => {
  const p = path.join(ROOT, 'ui/plans/index.html');
  if (!fs.existsSync(p)) return false;
  const s = fs.readFileSync(p, 'utf8');
  const tags = s.match(/<script\b[^>]*>/gi) || [];
  return tags.length === 1 && /src="theme\.js"/.test(tags[0]) && !/<link/i.test(s) &&
    s.includes('href="../options.html#sec=tools"');
})());
/* 2026-12-11：方案页的主题跟随扩展设置，但页面自己那枚开关只改本页（写 localStorage）。 */
t('目录页有「本页明暗」开关，且主题脚本按扩展设置为页面定色', (() => {
  const p = path.join(ROOT, 'ui/plans/index.html');
  if (!fs.existsSync(p)) return false;
  const s = fs.readFileSync(p, 'utf8');
  return /<button class="doc-theme"[^>]*data-plans-theme/.test(s) && s.includes('<script src="theme.js"></script>');
})());
t('目录页与 txt 同步（plans_build.py --check）', (() => {
  const r = spawnSync('python', ['tools/plans_build.py', '--check'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) console.log((r.stdout || '') + (r.stderr || ''));
  return r.status === 0;
})());
/* 2026-12-05：英文界面下这张卡必须落到英文目录。
   方案页是静态 html，chrome-extension:// 下浏览器翻译不启用，所以只能生成第二份。 */
t('方案卡带 data-href-en，英文界面下指向英文目录',
  /id="toolsPlansCard"[^>]*data-href-en="plans\/index\.en\.html"/.test(TOOLS_LIVE));
t('返回设置页的锚点真的能落回「急救与工具」', (() => {
  const p = path.join(ROOT, 'ui/options.html');
  return fs.existsSync(p) && fs.readFileSync(p, 'utf8').includes('id="tools"');
})());

console.log('\n3) 其他急救工具 / 在线分析平台 / 反勒索平台 → 同一套卡片结构');
t('卡片是 data-sub 下钻，不是新标签页',
  /<button class="rule-card" data-sub="mertools"/.test(TOOLS) && !/data-sub="mertools"[^>]*target=/.test(TOOLS));
t('落点 section #mertools 存在', moreStart > 0 && MORE.length > 0);
t('说明卡在，且点明了与「银狐急救」同一套卡片结构',
  /id="SF_MORETOOLS_DESC"/.test(MORE) && /沿用「银狐急救」的卡片结构/.test(MORE));
t('旧的「暂未收录」空状态已下线（现在是 12 件工具）',
  !MORE.includes('SF_MORETOOLS_EMPTY') && !MORE.includes('暂未收录工具'));
t('12 张工具卡（Ventoy / FirPE / KRD / LiveDisk / 奇安信 / CureIt! / ESET / F-Secure / HitmanPro / EEK / MSS / Stinger）',
  (MORE.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length === 12);
t('空白状态不占页面：每个工具卡都有 h2 标题',
  (MORE.match(/<h2>/g) || []).length === 12);
t('Emsisoft Emergency Kit 卡片与直链卡齐全',
  ['SF_MT_EEK_HERO', 'SF_MT_EEK_BTN', 'SF_MT_EEK_LINKCARD', 'SF_MT_EEK_URL'].every((id) => MORE.includes('data-page-node-id="' + id + '"')));
t('Microsoft Safety Scanner：说明卡 + 直链卡齐全，右侧是「探测最新版」按钮（不是外链）', (() => {
  const need = ['SF_MT_MSERT_HERO', 'SF_MT_MSERT_BTN', 'SF_MT_MSERT_LINKCARD', 'SF_MT_MSERT_URL'];
  const has = need.every((id) => MORE.includes('data-page-node-id="' + id + '"'));
  return has && /<button class="btn btn-rescue btn-rescue-mt" id="mtMsertBtn"/.test(MORE) &&
    !/id="mtMsertBtn"[^>]*target=/.test(MORE);
})());
t('Trellix Stinger：右侧是外链（64 位），32 位版放在说明末尾的小字链接里', (() => {
  const btn = /<a class="btn btn-rescue btn-rescue-mt" id="mtStingerLink" href="([^"]+)"[^>]*target="_blank"[^>]*rel="noreferrer"/.exec(MORE);
  const small = /class="mt-links"[\s\S]{0,400}?href="([^"]*stinger32\.exe)"[^>]*target="_blank"/.exec(MORE);
  return !!btn && !!small && /stinger64\.exe/.test(btn[1]) && /terms-of-use/.test(btn[1]) &&
    /terms-of-use/.test(small[1]);
})());
t('MSS 走后台探测（direct:false），备用直链是 definitionupdates 的直链而不是 fwlink', (() => {
  const row = /mtMsert:\s*\{([^}]*)\}/.exec(TOOLS_JS);
  if (!row) return false;
  return /direct:\s*false/.test(row[1]) && /filename:\s*'msert\.exe'/.test(row[1]) &&
    /MSERT_DIRECT_FALLBACK/.test(row[1]) &&
    /definitionupdates\.microsoft\.com\/packages\/content\/msert\.exe\?packageType=Scanner/.test(TOOLS_JS) &&
    /* 2026-12-11 修正：不再把 fwlink 交给浏览器下载（点了没反应），fwlink 只用来「跟出直链」 */
    !/fallback:\s*MSERT_FWLINK/.test(TOOLS_JS);
})());
t('MSS 的 32 位直链是同一版本换 arch=x86，且页面上明文可见、可点「下载 32 位版」', (() =>
  /id="mtMsert32Url"[^>]*data-link="mtMsert32Link"/.test(MORE) &&
  /id="mtMsert32Link"[^>]*href="[^"]*arch=x86"/.test(MORE) &&
  /<div class="rescue-url" id="mtMsertUrl"/.test(MORE))());
t('Stinger 的按钮是「下载工具」按钮（不是外链），直链指向 downloadcenter 的 stinger64.exe', (() => {
  const btn = /<button class="btn btn-rescue btn-rescue-mt" id="mtStingerBtn"[^>]*>下载工具<\/button>/.exec(MORE);
  const row = /mtStinger:\s*\{([^}]*)\}/.exec(TOOLS_JS);
  return !!btn && !!row && /stinger64\.exe/.test(row[1]) && /direct:\s*true/.test(row[1]) &&
    /id="mtStinger32Url"[^>]*data-link="mtStinger32Link"/.test(MORE) &&
    /id="mtStinger32Link"[^>]*href="[^"]*stinger32\.exe"/.test(MORE);
})());
t('直链文字位与「下载 32 位版」小链接同源：setRescueUrl 会写 data-link 指的 <a href>', (() => {
  const m = /function setRescueUrl\(el, url\)[\s\S]*?\n}/.exec(OPT_RESCUE);
  return !!m && /getAttribute\('data-link'\)/.test(m[0]) && /\.href = url/.test(m[0]) &&
    /setRescueUrl\(\$\('mtMsert32Url'\), res\.url32\)/.test(OPT_RESCUE);
})());
t('toast 会显示调用方给的文案（不再把「下载失败」显示成「已保存」）', (() => {
  const m = /function showToast\(msg\)[\s\S]*?\n}/.exec(OPT);
  return !!m && /const text = msg \|\| _toastDefault/.test(m[0]) &&
    /textContent = _toastDefault/.test(m[0]);
})());
t('下载失败会如实回报：直链分支读 lastError，消息分支看 downloadError', (() =>
  /downloadError/.test(OPT_RESCUE) && /lastError/.test(OPT_RESCUE) &&
  /showToast\('下载失败：' \+ err\)/.test(OPT_RESCUE))());
t('MSS 页面解析：只认「64 位」那条锚点，32 位 / 改版后都返回空', (() => {
  const BG = require(path.join(ROOT, 'bg', 'background-main.js'));
  const parse = BG && BG.RESCUE_PURE && BG.RESCUE_PURE.parseMsertUrl;
  if (typeof parse !== 'function') return false;
  const page = '<ul><li><a href="https://go.microsoft.com/fwlink/?LinkId=212733" data-linktype="external">Download Microsoft Safety Scanner (32-bit)</a></li>' +
    '<li><a href="https://go.microsoft.com/fwlink/?LinkId=212732" data-linktype="external">Download Microsoft Safety Scanner (64-bit)</a></li></ul>';
  return parse(page) === 'https://go.microsoft.com/fwlink/?LinkId=212732' &&
    parse('<a href="/x/msert64.exe">Download Microsoft Safety Scanner (64-bit)</a>') === 'https://learn.microsoft.com/x/msert64.exe' &&
    parse(page.replace(/64-bit/g, '32-bit')) === '' && parse('') === '';
})());
t('空状态页不再混进别处分区的按钮（360 / 火绒 / KVRT / Adw）',
  !/id="(rescueBtn|kvrtBtn|adwBtn|softcnkillerBtn|hrkillBtn)"/.test(MORE));

/* 下载按钮与直链节点必须和 SF_RESCUE_TOOLS 一一对上 —— 表在壳里、节点在 HTML 里，
   两边任一边改名都会变成「按钮点了没反应」，所以在这里对 id 而不是对文案。 */
const MT_BUTTONS = [...TOOLS_JS.matchAll(/btn: '(mt[A-Za-z]+Btn)'/g)].map((m) => m[1]);
const MT_URLS = [...TOOLS_JS.matchAll(/url: '(mt[A-Za-z]+Url)'/g)].map((m) => m[1]);
t('9 件工具带下载按钮（8 件直链 + MSS 探测），另有 2 行「32 位直链」是纯复制位',
  MT_BUTTONS.length === 9 && MT_URLS.length === 9 &&
  ['mtMsert32Url', 'mtStinger32Url'].every((id) => TOOLS_JS.includes("url: '" + id + "'") && MORE.includes('id="' + id + '"')),
  MT_BUTTONS.join(',') + ' / ' + MT_URLS.length);
t('每个下载按钮 / 直链节点都在页面里',
  MT_BUTTONS.concat(MT_URLS).every((id) => MORE.includes('id="' + id + '"')),
  MT_BUTTONS.concat(MT_URLS).filter((id) => !MORE.includes('id="' + id + '"')).join(','));
t('官网只给下载页的 3 件是外链，不进下载表（Stinger 2026-12-11 起改直链下载）',
  ['mtVentoyLink', 'mtFirpeLink', 'mtCureItLink'].every((id) =>
    new RegExp('id="' + id + '"[^>]*target="_blank"').test(MORE)) &&
  !/mt(Ventoy|Firpe|CureIt)(Btn|Url)/.test(TOOLS_JS + OPT) &&
  !/id="mtStingerLink"/.test(MORE.replace(/<!--[\s\S]*?-->/g, '')));
t('12 件工具各自带「优点 / 不足」或完整说明',
  (MORE.match(/class="mt-h">优点</g) || []).length === 10 &&
  (MORE.match(/class="mt-h">不足</g) || []).length === 10 &&
  MORE.includes('展开查看完整使用步骤'));
/* 2026-12-05：九件工具的说法已经翻译成英文，`data-i18n-skip` 全部撤掉。
   但「撤掉」本身不是目的 —— 目的是切到 English Version 后这页不剩中文。
   所以这里直接按「DOM 文本节点」的口径（按标签切段、空白折叠）逐条查词典：
   少一条译文就等于界面上留一句中文，静态就能拦住。属性（title）单独查。 */
t('不再用 data-i18n-skip 把整页锁在中文', !MORE.includes('data-i18n-skip'));
const CN = /[\u4e00-\u9fa5]/;
const normTxt = (x) => x.replace(/\s+/g, ' ').trim();
const mtNodes = MORE.replace(/<!--[\s\S]*?-->/g, '').split(/<[^>]*>/g)
  .map(normTxt).filter((x) => x && CN.test(x));
const mtAttrs = [...MORE.matchAll(/(?:title|placeholder|aria-label|alt)="([^"]*)"/g)]
  .map((m) => normTxt(m[1])).filter((x) => CN.test(x));
const mtMissing = [...new Set(mtNodes.concat(mtAttrs))]
  /* i18n-en.js 是 JSON 片段，键里的反斜杠会写成 \\：用 JSON.stringify 生成同样的转义形式再比，
     否则「C:\Windows…」这类含反斜杠的正文会被误判成缺译文。 */
  .filter((k) => !EN.includes(JSON.stringify(k) + ':'));
t('卡片正文与 title 全部有英文词条（切 English Version 后不剩中文）',
  mtNodes.length > 60 && mtMissing.length === 0,
  mtNodes.length + ' 条文本 / 缺 ' + mtMissing.length + '：' + mtMissing.slice(0, 3).join(' | '));
t('英文词条抽查：启动盘 / 扫描器 / ESET 步骤 / EEK 都在词库里',
  EN.includes('Ventoy') && EN.includes('a Linux-based bootable rescue disk') &&
  EN.includes('Show the full walkthrough') && EN.includes('portable malware removal kit'));
/* 2026-12-05：后两页与「其他急救工具」共用 .rescue-hero / .mt-h / .mt-list，
   区别只有「右侧是外链而不是下载按钮」—— 所以它们不该有任何脚本参与，也不该进下载表。 */
t('在线分析平台 14 张卡、反勒索平台 9 张卡', 
  (SCAN.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length === 14 &&
  (RANSOM.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length === 9,
  [SCAN, RANSOM].map((x) => (x.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length).join(' / '));
t('反勒索平台收录 Bitdefender Free Decryption Tools（外链指向 Labs 的 free-tools 标签页）',
  /id="bitdefenderLink"[^>]*href="https:\/\/www\.bitdefender\.com\/en-us\/blog\/labs\/tag\/free-tools"[^>]*target="_blank"[^>]*rel="noreferrer"/.test(RANSOM));
t('两页每张卡都有 h2 标题与「优点 / 不足」两组列表',
  (SCAN.match(/<h2>/g) || []).length === 14 && (RANSOM.match(/<h2>/g) || []).length === 9 &&
  (SCAN.match(/class="mt-h">优点</g) || []).length === 14 &&
  (RANSOM.match(/class="mt-h">不足</g) || []).length === 9);
t('每张卡的右侧按钮都是外链：http(s) + 新标签页 + noreferrer',
  (() => {
    const all = (SCAN + RANSOM).match(/<a class="btn btn-rescue btn-rescue-mt"[^>]*>/g) || [];
    return all.length === 23 && all.every((a) => (a.indexOf('href="https://') !== -1 || a.indexOf('href="http://') !== -1) &&
      /target="_blank"/.test(a) && /rel="noreferrer"/.test(a));
  })());
t('两页不含任何脚本、下载按钮或直链节点（纯静态外链，删掉不影响别处）',
  !/<script/i.test(SCAN + RANSOM) &&
  !/id="[A-Za-z]+(Btn|Url)"/.test(SCAN + RANSOM) &&
  !/\.exe"|downloads\.download/i.test(SCAN + RANSOM));
t('反勒索页末尾有「不要支付赎金」提醒', 
  RANSOM.includes('SF_RANSOMWARE_REMIND') && /不要向攻击者支付赎金/.test(RANSOM));
console.log('\n3.5) 其他卸载工具（2026-12-16）：第二张卡 + 独立子页 #uninstaller');
t('流氓软件清除工具行第二张卡：data-sub=uninstaller，副标题与落点齐全', (() => {
  const g = TOOLS_LIVE.split('class="rule-group"').slice(1)[1] || '';
  const card = /<button class="rule-card" data-sub="uninstaller" data-sub-title="其他卸载工具" data-sub-desc="更加彻底地卸载软件、清除残留"[\s\S]*?<\/button>/.exec(g);
  return !!card && /data-sub="adwcleaner"/.test(g) && g.indexOf('data-sub="adwcleaner"') < g.indexOf('data-sub="uninstaller"') &&
    /class="rc-d"[^>]*>更加彻底地卸载软件、清除残留</.test(card[0]) &&
    /id="SF_TOOLS_UNI_CARD"/.test(card[0]);
})());
t('落点 section #uninstaller 存在，第一张卡就是警告（其他清理工具配套警告原文）', (() => {
  const firstCard = UNI.indexOf('<div class="card"');
  const warn = UNI.indexOf('SF_UNI_WARN');
  return UNI.length > 0 && firstCard > 0 && warn > firstCard && warn < UNI.indexOf('SF_UNI_INTRO') &&
    /tip-warn/.test(UNI.slice(firstCard, UNI.indexOf('SF_UNI_INTRO'))) &&
    /杀毒软件（如360安全卫士、卡巴斯基等）在常规卸载时/.test(UNI) &&
    /不要使用第三方卸载工具/.test(UNI);
})());
t('8 张卸载工具卡（Geek / Uninstall Tool / IObit / Revo / Revo Registry Cleaner / Total / BCUninstaller / HiBit）', (() => {
  const names = ['Geek Uninstaller', 'Uninstall Tool', 'IObit Uninstaller', 'Revo Uninstaller', 'Revo Registry Cleaner',
    'Total Uninstall', 'BCUninstaller（Bulk Crap Uninstaller）', 'HiBit Uninstaller'];
  const cards = UNI.match(/class="card rescue-hero rescue-hero-mt"/g) || [];
  return cards.length === 8 && names.every((n, i) => UNI.indexOf('<h2>' + n + '</h2>') > 0 &&
    (UNI.match(/<h2>/g) || []).length === 8);
})());
t('每张卡右侧都是「前往官网下载」外链（新标签页 + noreferrer）', (() => {
  const as = UNI.match(/<a class="btn btn-rescue btn-rescue-mt"[^>]*>前往官网下载<\/a>/g) || [];
  return as.length === 8 && as.every((a) => a.indexOf('href="https://') !== -1 && /target="_blank"/.test(a) && /rel="noreferrer"/.test(a));
})());
t('单官网工具：按钮直指文档给的官网链接', (() => {
  const want = {
    uniGeekLink: 'https://geekuninstaller.com/download',
    uniUtLink: 'https://crystalidea.com/uninstall-tool/download?source=geek&amp;campaign=download',
    uniIobitLink: 'https://www.iobit.com/en/advanceduninstaller.php',
    uniHibitLink: 'https://hibitsoft.ir/Uninstaller.html',
  };
  return Object.keys(want).every((id) => new RegExp('id="' + id + '" href="' + want[id].replace(/[?&*+.]/g, '\\$&') + '"').test(UNI));
})());
t('双官网工具：按钮按文档指向指定链接，两个官网链接都明文暴露给用户', (() => {
  const want = {
    uniRevoLink: ['https://www.revouninstaller.com/products/revo-uninstaller-pro/', 'https://www.revouninstaller.com/products/revo-uninstaller-free/'],
    uniRevoRegLink: ['https://www.revouninstaller.com/products/revo-registry-cleaner-pro/', 'https://www.revouninstaller.com/products/revo-registry-cleaner-free/'],
    uniTotalLink: ['https://www.martau.com/zh-CN/uninstaller-download.php', 'https://www.martau.com/uninstaller-download.php'],
    uniBcLink: ['https://www.bcuninstaller.com/', 'https://github.com/BCUninstaller/Bulk-Crap-Uninstaller/releases/latest'],
  };
  return Object.keys(want).every((id) => {
    const [btnUrl, otherUrl] = want[id];
    const btn = new RegExp('id="' + id + '" href="' + btnUrl.replace(/[?&*+.]/g, '\\$&') + '"').test(UNI);
    /* 两个链接都必须以 <a class="rescue-url" href="…">明文 URL</a> 出现（文字就是 URL 本身） */
    const plain = (u) => UNI.includes('href="' + u + '"') && UNI.includes('>' + u + '</a>');
    return btn && plain(btnUrl) && plain(otherUrl);
  });
})());
t('其他卸载工具子页不含脚本 / 下载按钮 / title 猜测，纯静态外链（删掉不影响别处）',
  !/<script/i.test(UNI) && !/id="[A-Za-z]+(Btn|Url)"/.test(UNI) && !/downloads\.download/i.test(UNI));
t('其他卸载工具子页正文与 title 全部有英文词条', (() => {
  const seg = UNI.replace(/<!--[\s\S]*?-->/g, '');
  const unent = (x) => x.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const nodes = seg.split(/<[^>]*>/g).map((x) => unent(normTxt(x))).filter((x) => x && CN.test(x));
  const attrs = [...seg.matchAll(/(?:title|placeholder|aria-label|alt)="([^"]*)"/g)]
    .map((m) => unent(normTxt(m[1]))).filter((x) => CN.test(x));
  const miss = [...new Set(nodes.concat(attrs))].filter((k) => !EN.includes(JSON.stringify(k) + ':'));
  if (miss.length) console.log('    缺译：' + miss.slice(0, 5).join(' | '));
  return miss.length === 0;
})());

t('入口卡是 data-sub 下钻到这两个分区', 
  /data-sub="onlinescan"/.test(TOOLS) && /data-sub="ransomware"/.test(TOOLS) &&
  SCAN.length > 0 && RANSOM.length > 0);
t('两页正文与 title 全部有英文词条', (() => {
  const seg = (SCAN + RANSOM).replace(/<!--[\s\S]*?-->/g, '');
  /* 文本里可能有实体（`&amp;`）：界面上读到的、词典里比的都是解码后的 `&`，这里先解回来。 */
  const unent = (x) => x.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');
  const nodes = seg.split(/<[^>]*>/g).map((x) => unent(normTxt(x))).filter((x) => x && CN.test(x));
  const attrs = [...seg.matchAll(/(?:title|placeholder|aria-label|alt)="([^"]*)"/g)]
    .map((m) => unent(normTxt(m[1]))).filter((x) => CN.test(x));
  const miss = [...new Set(nodes.concat(attrs))].filter((k) => !EN.includes('"' + k + '":'));
  if (miss.length) console.log('    缺译：' + miss.slice(0, 5).join(' | '));
  return miss.length === 0;
})());
t('清单单一来源：表在 ui/options/rescue/tools.js，壳只 import',
  /export const SF_RESCUE_TOOLS = \{/.test(TOOLS_JS) &&
  /from '\.\/options\/rescue\/tools\.js'/.test(OPT) &&
  !/const SF_RESCUE_TOOLS = \{/.test(OPT));
t('下一轮的加法写在代码注释里（找得到入口）',
  /SF_RESCUE_TOOLS/.test(read('ui/options/rescue/index.js')) &&
  /加一件工具/.test(TOOLS_JS) &&
  /下一轮加一件工具/.test(HTML));

console.log('\n4) 文案与导航');
t('页面副标题列出六项', OPT.includes('「在线分析平台」与「反勒索平台」'));
t('副标题新旧两处都换了', (OPT.match(/「在线分析平台」与「反勒索平台」/g) || []).length === 2);
t('英文词典收录两张卡与两段说明',
  ['Emergency response playbooks', 'Other rescue tools', 'Step-by-step playbooks by scenario',
    'Common scanning and repair tools beyond the Silver Fox rescue'].every((s) => EN.includes(s)));
t('子页标题走整串查表（英文界面不会再跳回中文）',
  /SFI18N\.t\(card\.dataset\.subTitle/.test(OPT) && /SFI18N\.t\(card\.dataset\.subDesc/.test(OPT));

console.log('\n5) 方案页英文版');
const PLANS = path.join(ROOT, 'ui/plans');
const list = fs.readdirSync(PLANS);
const zhDocs = list.filter((n) => n.endsWith('.txt') && !n.endsWith('.en.txt'));
const enDocs = list.filter((n) => n.endsWith('.en.txt'));
t('每篇中文方案都有同名的 .en.txt 译文',
  zhDocs.length > 0 && zhDocs.every((n) => enDocs.includes(n.replace(/\.txt$/, '.en.txt'))),
  zhDocs.filter((n) => !enDocs.includes(n.replace(/\.txt$/, '.en.txt'))).join(','));
t('英文目录 index.en.html 存在，卡片数与中文目录一致', (() => {
  const zh = read('ui/plans/index.html').match(/class="plan-card"/g) || [];
  const en = read('ui/plans/index.en.html').match(/class="plan-card"/g) || [];
  return en.length === zh.length && en.length === zhDocs.length;
})());
t('英文目录的标题全部是英文（没有回落成中文文件名）', (() => {
  const titles = [...read('ui/plans/index.en.html').matchAll(/class="plan-t">([^<]+)</g)].map((m) => m[1]);
  return titles.length > 0 && titles.every((x) => !/[\u4e00-\u9fa5]/.test(x));
})());
t('英文页自包含（只有一个 theme.js 外链脚本、无外链样式表）', enDocs.map((n) => n.replace(/\.en\.txt$/, '.en.html')).every((n) => {
  const s = read('ui/plans/' + n);
  const tags = s.match(/<script\b[^>]*>/gi) || [];
  return tags.length === 1 && /src="theme\.js"/.test(tags[0]) && !/<link/i.test(s);
}));
t('英文页的站内链接都指向 .en.html（“中文”切换与返回设置页除外）', (() => {
  const bad = [];
  for (const n of enDocs.map((x) => x.replace(/\.en\.txt$/, '.en.html'))) {
    let s = read('ui/plans/' + n).replace(/<a class="doc-lang"[^>]*>[^<]*<\/a>/g, '');
    for (const m of s.matchAll(/href="([^"]+)"/g)) {
      const h = m[1];
      if (h.startsWith('http') || h.startsWith('..') || h.startsWith('#')) continue;
      if (h.endsWith('.html') && !h.endsWith('.en.html')) bad.push(n + ' → ' + h);
    }
  }
  return bad.length === 0;
})());
t('每篇英文页都有“中文”切换入口', enDocs.map((x) => x.replace(/\.en\.txt$/, '.en.html')).every((n) =>
  /class="doc-lang"[^>]*>中文<\/a>/.test(read('ui/plans/' + n))));

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail === 0 ? 0 : 1);
