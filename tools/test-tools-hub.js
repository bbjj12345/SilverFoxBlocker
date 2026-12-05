/*
 * tools/test-tools-hub.js —— 「急救与工具」入口卡 + 方案页接线
 *
 * 只做静态核对（不跑 jsdom）：
 *   · 六张卡是否真在同一个两列网格里（同宽同高的前提）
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
const MORE = secOf('mertools');
const SCAN = secOf('onlinescan');
const RANSOM = secOf('ransomware');

console.log('\n1) 六张卡、两行两列');
t('急救与工具页有六张入口卡', (TOOLS.match(/class="rule-card"/g) || []).length === 6,
  String((TOOLS.match(/class="rule-card"/g) || []).length));
t('六张卡共用 rule-cards--pair（固定两列，才可能同宽同高）',
  TOOLS.includes('class="rule-cards rule-cards--pair"'));
t('同一个网格里，没有被额外的 wrapper 拆开', (TOOLS.match(/class="rule-cards/g) || []).length === 1);
t('顺序：银狐急救 → 流氓软件清除 → 方案参考 → 其他急救工具 → 在线分析 → 反勒索', (() => {
  const seq = ['data-sub="rescue"', 'data-sub="adwcleaner"', 'id="toolsPlansCard"',
    'data-sub="mertools"', 'data-sub="onlinescan"', 'data-sub="ransomware"']
    .map((k) => TOOLS.indexOf(k));
  return seq[0] > 0 && seq.every((v, i) => i === 0 || (v > seq[i - 1]));
})());
t('CSS：两列固定，且窄屏退一列',
  /\.rule-cards--pair\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/.test(CSS) &&
  /@media\s*\(max-width:\s*620px\)\s*\{\s*\.rule-cards--pair\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/.test(CSS));
t('a 版卡片不会出现下划线（沿用按钮观感）',
  /\.rule-card\s*\{[^}]*text-decoration:\s*none/.test(CSS));

console.log('\n2) 应急处置方案参考 → 生成好的目录页');
t('卡片是原生 <a>（不经过 JS，也不申请新权限）', /<a class="rule-card" id="toolsPlansCard"[^>]*href="plans\/index\.html"/.test(TOOLS));
t('新标签页打开 + rel=noreferrer',
  /id="toolsPlansCard"[^>]*target="_blank"/.test(TOOLS) && /id="toolsPlansCard"[^>]*rel="noreferrer"/.test(TOOLS));
t('三件套齐全（图标 / 标题 / 说明）',
  /id="toolsPlansCard"[\s\S]*?class="rc-ico"[\s\S]*?class="rc-t"[^>]*>应急处置方案参考<[\s\S]*?class="rc-d"[^>]*>/.test(TOOLS));
t('目录页文件存在且自包含（无脚本、无外链样式表）', (() => {
  const p = path.join(ROOT, 'ui/plans/index.html');
  if (!fs.existsSync(p)) return false;
  const s = fs.readFileSync(p, 'utf8');
  return !/<script/i.test(s) && !/<link/i.test(s) && s.includes('href="../options.html#sec=tools"');
})());
t('目录页与 txt 同步（plans_build.py --check）', (() => {
  const r = spawnSync('python', ['tools/plans_build.py', '--check'], { cwd: ROOT, encoding: 'utf8' });
  if (r.status !== 0) console.log((r.stdout || '') + (r.stderr || ''));
  return r.status === 0;
})());
/* 2026-12-05：英文界面下这张卡必须落到英文目录。
   方案页是静态 html，chrome-extension:// 下浏览器翻译不启用，所以只能生成第二份。 */
t('方案卡带 data-href-en，英文界面下指向英文目录',
  /id="toolsPlansCard"[^>]*data-href-en="plans\/index\.en\.html"/.test(TOOLS));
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
t('旧的「暂未收录」空状态已下线（现在是 10 件工具）',
  !MORE.includes('SF_MORETOOLS_EMPTY') && !MORE.includes('暂未收录工具'));
t('10 张工具卡（Ventoy / FirPE / KRD / LiveDisk / 奇安信 / CureIt! / ESET / F-Secure / HitmanPro / EEK）',
  (MORE.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length === 10);
t('空白状态不占页面：每个工具卡都有 h2 标题',
  (MORE.match(/<h2>/g) || []).length === 10);
t('Emsisoft Emergency Kit 卡片与直链卡齐全',
  ['SF_MT_EEK_HERO', 'SF_MT_EEK_BTN', 'SF_MT_EEK_LINKCARD', 'SF_MT_EEK_URL'].every((id) => MORE.includes('data-page-node-id="' + id + '"')));
t('空状态页不再混进别处分区的按钮（360 / 火绒 / KVRT / Adw）',
  !/id="(rescueBtn|kvrtBtn|adwBtn|softcnkillerBtn|hrkillBtn)"/.test(MORE));

/* 下载按钮与直链节点必须和 SF_RESCUE_TOOLS 一一对上 —— 表在壳里、节点在 HTML 里，
   两边任一边改名都会变成「按钮点了没反应」，所以在这里对 id 而不是对文案。 */
const MT_BUTTONS = [...TOOLS_JS.matchAll(/btn: '(mt[A-Za-z]+Btn)'/g)].map((m) => m[1]);
const MT_URLS = [...TOOLS_JS.matchAll(/url: '(mt[A-Za-z]+Url)'/g)].map((m) => m[1]);
t('7 件「固定直链」工具进了 SF_RESCUE_TOOLS', MT_BUTTONS.length === 7 && MT_URLS.length === 7,
  MT_BUTTONS.join(','));
t('每个下载按钮 / 直链节点都在页面里',
  MT_BUTTONS.concat(MT_URLS).every((id) => MORE.includes('id="' + id + '"')),
  MT_BUTTONS.concat(MT_URLS).filter((id) => !MORE.includes('id="' + id + '"')).join(','));
t('官网只给下载页的 3 件是外链，不进下载表',
  ['mtVentoyLink', 'mtFirpeLink', 'mtCureItLink'].every((id) =>
    new RegExp('id="' + id + '"[^>]*target="_blank"').test(MORE)) &&
  !/mt(Ventoy|Firpe|CureIt)(Btn|Url)/.test(TOOLS_JS + OPT));
t('10 件工具各自带「优点 / 不足」或完整说明',
  (MORE.match(/class="mt-h">优点</g) || []).length === 8 &&
  (MORE.match(/class="mt-h">不足</g) || []).length === 8 &&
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
  .filter((k) => !EN.includes('"' + k + '":'));
t('卡片正文与 title 全部有英文词条（切 English Version 后不剩中文）',
  mtNodes.length > 60 && mtMissing.length === 0,
  mtNodes.length + ' 条文本 / 缺 ' + mtMissing.length + '：' + mtMissing.slice(0, 3).join(' | '));
t('英文词条抽查：启动盘 / 扫描器 / ESET 步骤 / EEK 都在词库里',
  EN.includes('Ventoy') && EN.includes('a Linux-based bootable rescue disk') &&
  EN.includes('Show the full walkthrough') && EN.includes('portable malware removal kit'));
/* 2026-12-05：后两页与「其他急救工具」共用 .rescue-hero / .mt-h / .mt-list，
   区别只有「右侧是外链而不是下载按钮」—— 所以它们不该有任何脚本参与，也不该进下载表。 */
t('在线分析平台 13 张卡、反勒索平台 8 张卡', 
  (SCAN.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length === 13 &&
  (RANSOM.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length === 8,
  [SCAN, RANSOM].map((x) => (x.match(/class="card rescue-hero rescue-hero-mt"/g) || []).length).join(' / '));
t('两页每张卡都有 h2 标题与「优点 / 不足」两组列表',
  (SCAN.match(/<h2>/g) || []).length === 13 && (RANSOM.match(/<h2>/g) || []).length === 8 &&
  (SCAN.match(/class="mt-h">优点</g) || []).length === 13 &&
  (RANSOM.match(/class="mt-h">不足</g) || []).length === 8);
t('每张卡的右侧按钮都是外链：https + 新标签页 + noreferrer',
  (() => {
    const all = (SCAN + RANSOM).match(/<a class="btn btn-rescue btn-rescue-mt"[^>]*>/g) || [];
    return all.length === 21 && all.every((a) => a.indexOf('href="https://') !== -1 &&
      /target="_blank"/.test(a) && /rel="noreferrer"/.test(a));
  })());
t('两页不含任何脚本、下载按钮或直链节点（纯静态外链，删掉不影响别处）',
  !/<script/i.test(SCAN + RANSOM) &&
  !/id="[A-Za-z]+(Btn|Url)"/.test(SCAN + RANSOM) &&
  !/\.exe"|downloads\.download/i.test(SCAN + RANSOM));
t('反勒索页末尾有「不要支付赎金」提醒', 
  RANSOM.includes('SF_RANSOMWARE_REMIND') && /不要向攻击者支付赎金/.test(RANSOM));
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
t('英文页自包含（无脚本、无外链样式表）', enDocs.map((n) => n.replace(/\.en\.txt$/, '.en.html')).every((n) => {
  const s = read('ui/plans/' + n);
  return !/<script/i.test(s) && !/<link/i.test(s);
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
