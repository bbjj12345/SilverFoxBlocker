/*
 * tools/test-plans.js —— 「应急处置方案参考」生成器（tools/plans_build.py）的行为用例
 *
 * 这一层只测生成器本身：语法 → 结构、编码回退、交叉链接、转义、--check 漂移。
 * 页面里「卡片指向哪、按钮在不在」由 test-tools-hub.js 看住，两者不重叠。
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const GEN = path.join(ROOT, 'tools', 'plans_build.py');

let pass = 0;
let fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  \u2713 ' + name); }
  else { fail++; console.log('  \u2717 ' + name + (extra ? '  [' + extra + ']' : '')); }
}

function run(args) {
  const r = spawnSync('python', [GEN].concat(args || []), { cwd: ROOT, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

/* 中文 Windows 上记事本可能存成 ANSI/GBK：这里直接用预先算好的 GB18030 字节，
   不依赖任何转码库，确保「UTF-8 读失败 → GB18030」这条回退真的被走到。 */
const GBK_HEX = '2320b6cfcdf8b4a6d6c30a0abbd8b5bd205b5b30315fb5f6d3e35d5da1a30a';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sf-plans-'));
const src = path.join(tmp, 'src');
const out = path.join(tmp, 'out');
fs.mkdirSync(src);
fs.mkdirSync(out);

fs.writeFileSync(path.join(src, '01_钓鱼.txt'), [
  '# 钓鱼邮件处置',
  '',
  '先**断网**，再保留证据；不要点击链接，也不要回复。',
  '',
  '## 第一步：隔离',
  '',
  '- 拔掉网线',
  '- 截图 `邮件头`',
  '',
  '参考 [[02_断网]] 与 [断网步骤](02_断网.html)。',
  '',
  '具体操作见【02_断网.txt】。',
  '',
  '不带扩展名的写法见【02_断网】，也要成链。',
  '',
  '工具在【常用工具集合，使用前先看Readme.txt和引导简介/02_断网.txt】里。',
  '',
  '方法\t\t原理\t\t特点',
  '甲方案\t\t乙段说明文字\t\t丙段说明文字',
  '丁方案\t\t戊段说明文字\t\t己段说明文字',
  '',
  '也可以直接打开 02_断网.txt（原文见附注），但 Readme.txt 不该变成链接。',
  '',
  '这是一段两行的说明，',
  '第二行应当保留换行。',
  '',
  '\tTab 缩进的子项',
  '    四个空格的子项',
  '',
  'public static class Demo',
  '{',
  '    static int x = 1;',
  '}',
  '',
  '还可以看【99_不存在请看我.txt】。',
  '',
  '<script>alert(1)</script>',
  ''
].join('\n'), 'utf8');

fs.writeFileSync(path.join(src, '02_断网.txt'), Buffer.from(GBK_HEX, 'hex'));

fs.writeFileSync(path.join(src, '10_缺链.txt'), [
  '# 缺链示例',
  '',
  '见 [[99_不存在]]。',
  ''
].join('\n'), 'utf8');

/* 2026-12-05 新增两篇夹具：
   · 0_前言.txt  —— 文件名自带序号，目录卡片要显示「0」，且不占用后面的顺序号
   · 03_符号标题.txt —— 只有一行 `# =====` 的假标题，卡片标题必须回落到文件名 */
fs.writeFileSync(path.join(src, '0_前言.txt'), [
  '# 前言',
  '',
  '放在最前面的一条说明。',
  ''
].join('\n'), 'utf8');

fs.writeFileSync(path.join(src, '03_符号标题.txt'), [
  '# ================================================',
  '',
  '这是一篇没有真标题的文档，只有一行等号。',
  ''
].join('\n'), 'utf8');

// 草稿与保留名：不应出现在目录里，也不应生成产物
fs.writeFileSync(path.join(src, '_草稿.txt'), '# 草稿\n', 'utf8');
fs.writeFileSync(path.join(src, 'index.txt'), '# 不该覆盖目录页\n', 'utf8');

console.log('\n1) 生成');
const first = run(['--src', src, '--out', out]);
t('生成成功（退出码 0）', first.code === 0, first.out);
t('三篇方案 + index.html', ['01_钓鱼.html', '02_断网.html', '10_缺链.html', 'index.html']
  .every((n) => fs.existsSync(path.join(out, n))));
t('下划线草稿不生成', !fs.existsSync(path.join(out, '_草稿.html')));
t('无真标题的文档也能生成，且页首补上标题', (() => {
  const H = fs.readFileSync(path.join(out, '03_符号标题.html'), 'utf8');
  return /<h1>03_符号标题<\/h1>/.test(H) && !/====/.test(H.split('</nav>')[1]);
})());
t('index.txt 被保留名挡住（不覆盖目录页）', !fs.existsSync(path.join(out, 'index.html.bak')));

const A = fs.readFileSync(path.join(out, '01_钓鱼.html'), 'utf8');
const B = fs.readFileSync(path.join(out, '02_断网.html'), 'utf8');
const IDX = fs.readFileSync(path.join(out, 'index.html'), 'utf8');

console.log('\n2) 语法与转义');
t('一级标题进 <h1> 与 <title>', /<h1>钓鱼邮件处置<\/h1>/.test(A) && /<title>钓鱼邮件处置 · 应急处置方案参考<\/title>/.test(A));
t('二级标题进 <h2>', /<h2>第一步：隔离<\/h2>/.test(A));
t('无序列表逐条 <li>', /<li>拔掉网线<\/li>/.test(A) && /<li>截图 <code>邮件头<\/code><\/li>/.test(A));
t('**加粗** 生效', /<strong>断网<\/strong>/.test(A));
t('段落合并成一段（软换行不产生 <br>）', /<p>先<strong>断网<\/strong>，再保留证据；不要点击链接，也不要回复。<\/p>/.test(A));
/* 2026-12-05：排版保真 —— 源文件的换行、Tab（=4 空格）与代码块都要保留 */
t('多行文字保留源换行（<br>），不再拼成一整行',
  /这是一段两行的说明，<br>第二行应当保留换行。/.test(A));
t('Tab 按 4 个空格展开、行首空白不被 strip',
  /<p>    Tab 缩进的子项<br>    四个空格的子项<\/p>/.test(A) && !A.includes('\t'));
t('连续代码行单独成 <pre>，缩进原样保留',
  /<pre class="doc-pre">public static class Demo\n\{\n    static int x = 1;\n\}<\/pre>/.test(A));
/* 2026-12-05：Tab / 空格凑出来的列必须转成真表格 —— 否则比例字体下第二行顶到
   左边，看着全是锯齿；缩进段落（只有行首缩进）不能被误判成单列表格。 */
t('Tab 对齐的多行转成三列表格（表头 + 两行数据，无空列）', (() => {
  const m = A.match(/<table class="doc-table">[\s\S]*?<\/table>/);
  if (!m) return false;
  const heads = /<thead><tr><th>方法<\/th><th>原理<\/th><th>特点<\/th><\/tr><\/thead>/.test(m[0]);
  const cells = (m[0].match(/<t[hd]>/g) || []).length;
  return heads && cells === 9;
})());
t('表格里的文字不会被当成段落重复输出', !/甲方案\t/.test(A) && A.indexOf('甲方案') > A.indexOf('<table class="doc-table">'));
t('原文里的 <script> 被转义（不产生可执行标签）',
  A.includes('&lt;script&gt;alert(1)&lt;/script&gt;') &&
  (A.match(/<script\b(?![^>]*\bsrc=)/gi) || []).length === 0);
/* 2026-12-11：这一页多了明暗主题，所以允许**唯一**一个外链脚本 theme.js；
   内联脚本仍然一个都不许（扩展页 CSP 本来也禁），外链样式表照旧不许。 */
t('生成页只挂一个 theme.js 外链脚本，无内联脚本、无外链样式表', (() => {
  const tags = A.match(/<script\b[^>]*>/gi) || [];
  return tags.length === 1 && /src="theme\.js"/.test(tags[0]) && !/<link/i.test(A);
})());
t('每页导航里都有一枚「本页明暗」开关（读了两个语言标签）',
  /<button class="doc-theme"[^>]*data-plans-theme/.test(A) &&
  /data-label-light="/.test(A) && /data-label-dark="/.test(A));
t('theme.js 只写 localStorage 覆盖，绝不写扩展的 colorMode', (() => {
  const p = path.join(ROOT, 'ui/plans/theme.js');
  if (!fs.existsSync(p)) return false;
  const s = fs.readFileSync(p, 'utf8');
  return s.indexOf('sfPlansTheme') > 0 && s.indexOf('colorMode') > 0 &&
    !/storage\s*(\.|\[)\s*sync\s*\.\s*set/.test(s) && !/\bsync\.set\s*\(/.test(s);
})());

/* 2026-12-16：方案页必须跟随扩展主页面「实际生效」的颜色。
   旧实现只读 sfColorMode 镜像、且把本页覆盖写进 localStorage（一旦点过暗黑就永久粘住）。
   这里用最小 window/document 桩真跑 theme.js，验证：
     · 主页面明亮（sfColorResolved=light）时首帧就是浅色，不再默认深色；
     · 旧版遗留的 localStorage['sfPlansTheme'] 被清掉，不能把页面锁死成暗黑；
     · 本页开关只写 sessionStorage，不写 localStorage；
     · 主页面颜色变了（storage 事件 / 切回标签页）立刻跟随，临时覆盖作废。 */
function runPlansTheme(init) {
  const ls = Object.assign({}, init && init.ls);
  const ss = Object.assign({}, init && init.ss);
  const store = (obj) => ({
    getItem: (k) => (k in obj ? obj[k] : null),
    setItem: (k, v) => { obj[k] = String(v); },
    removeItem: (k) => { delete obj[k]; }
  });
  const classes = new Set();
  const attrs = {};
  const docListeners = {};
  const winListeners = {};
  const btn = {
    textContent: '☾ Dark',
    title: '',
    _attrs: { 'data-label-light': '☀ Light', 'data-label-dark': '☾ Dark', 'data-title-light': 'lt', 'data-title-dark': 'dt' },
    getAttribute(k) { return k in this._attrs ? this._attrs[k] : null; },
    setAttribute(k, v) { this._attrs[k] = String(v); },
    addEventListener(t, fn) { this['on' + t] = fn; }
  };
  const documentElement = {
    classList: {
      toggle(c, on) { if (on) classes.add(c); else classes.delete(c); },
      contains(c) { return classes.has(c); }
    },
    setAttribute(k, v) { attrs[k] = String(v); }
  };
  const doc = {
    readyState: 'complete',
    hidden: false,
    documentElement,
    querySelector(sel) { return sel === '[data-plans-theme]' ? btn : null; },
    addEventListener(t, fn) { docListeners[t] = fn; }
  };
  const win = {
    document: doc,
    matchMedia: () => ({ matches: true, addEventListener: () => {} }),
    addEventListener(t, fn) { winListeners[t] = fn; }
  };
  const ctx = {
    window: win, document: doc,
    localStorage: store(ls), sessionStorage: store(ss),
    console
  };
  vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'ui/plans/theme.js'), 'utf8'), ctx);
  return {
    ls, ss, btn, classes,
    lightNow: () => classes.has('theme-light'),
    click: () => btn.onclick({ preventDefault: () => {} }),
    fireStorage: (key) => winListeners.storage && winListeners.storage({ key }),
    fireVisible: () => docListeners.visibilitychange && docListeners.visibilitychange()
  };
}

t('首帧跟随主页面：sfColorResolved=light 时直接是浅色（即使旧覆盖还在 localStorage 里）', (() => {
  const p = runPlansTheme({ ls: { sfColorResolved: 'light', sfColorMode: 'light', sfPlansTheme: 'dark' } });
  return p.lightNow() === true && !('sfPlansTheme' in p.ls) && p.btn.textContent === '☀ Light';
})());
t('兼容旧镜像：只有 sfColorMode=light（无 sfColorResolved）时也是浅色', (() => {
  const p = runPlansTheme({ ls: { sfColorMode: 'light' } });
  return p.lightNow() === true;
})());
t('主页面实际解析结果优先于原始模式：sfColorResolved=light + sfColorMode=dark → 浅色', (() => {
  const p = runPlansTheme({ ls: { sfColorResolved: 'light', sfColorMode: 'dark' } });
  return p.lightNow() === true;
})());
t('本页开关只写 sessionStorage，不写 localStorage', (() => {
  const p = runPlansTheme({ ls: { sfColorResolved: 'light' } });
  p.click();
  return p.lightNow() === false && p.ss.sfPlansTheme === 'dark' && !('sfPlansTheme' in p.ls);
})());
t('主页面颜色变了立刻跟随，本页临时覆盖作废（storage 事件）', (() => {
  const p = runPlansTheme({ ls: { sfColorResolved: 'light' } });
  p.click();                                   // 本页临时切到暗色
  if (p.lightNow() !== false) return false;
  p.ls.sfColorResolved = 'dark'; p.ls.sfColorMode = 'dark';
  p.fireStorage('sfColorResolved');
  if (p.lightNow() !== false || 'sfPlansTheme' in p.ss) return false; // 跟随暗色，覆盖已清
  p.ls.sfColorResolved = 'light'; p.ls.sfColorMode = 'light';
  p.fireVisible();                             // 切回标签页补同步
  return p.lightNow() === true && p.btn.textContent === '☀ Light';
})());

console.log('\n3) 交叉链接');
const A_LINK = '02_%E6%96%AD%E7%BD%91.html';
const B_LINK = '01_%E9%92%93%E9%B1%BC.html';
t('[[02_断网]] 与 [断网步骤](02_断网.html) 都指向同一 html',
  (A.match(new RegExp('href="' + A_LINK + '"', 'g')) || []).length >= 2);
t('GBK 源里的 [[01_钓鱼]] 也生成链接', B.includes('href="' + B_LINK + '"') && B.includes('断网处置'));
/* 2026-12-05：文档里写【某某请看.txt】也必须变成链接（用户明确要求），
   显示名去掉扩展名，一律新标签页打开；目录前缀保留、Readme.txt 不误伤。 */
t('【02_断网.txt】变成「02_断网」链接且去掉方头括号',
  new RegExp('见<a href="' + A_LINK + '" target="_blank" rel="noreferrer">02_断网</a>。').test(A) &&
  !A.includes('【02_断网</a>】'));
t('不带扩展名的【02_断网】也变链接（文档里常这么写）',
  new RegExp('不带扩展名的写法见<a href="' + A_LINK + '" target="_blank" rel="noreferrer">02_断网</a>').test(A) &&
  !A.includes('【02_断网】'));
t('目录前缀里的文件名：只链末尾，前缀与【】保留，Readme.txt 不动',
  A.includes('【常用工具集合，使用前先看Readme.txt和引导简介/<a href="' + A_LINK + '"') &&
  !/Readme\.txt<\/a>/.test(A));
t('裸写的 02_断网.txt 也变链接，正文里不再留 .txt',
  new RegExp('打开 <a href="' + A_LINK + '" target="_blank" rel="noreferrer">02_断网</a>').test(A) &&
  !A.includes('02_断网.txt'));
t('引用解析不到时原样保留（不造死链）', A.includes('【99_不存在请看我.txt】'));
t('引用解析不到会打印警告', first.out.includes('引用找不到对应方案：99_不存在请看我.txt'), first.out);

t('每页都有「全部方案」与「返回设置页」',
  A.includes('href="index.html"') && A.includes('href="../options.html#sec=tools"'));
t('缺链照常生成，但打印警告', first.out.includes('10_缺链.txt') && first.out.includes('99_%E4%B8%8D%E5%AD%98%E5%9C%A8.html') || first.out.includes('目标不存在'));

console.log('\n4) 目录页');
const titles = [...IDX.matchAll(/class="plan-t">([^<]+)</g)].map((m) => m[1]);
t('目录按文件名自然排序（0 → 01 → 02 → 03 → 10）',
  titles.join('|') === '前言|钓鱼邮件处置|断网处置|03_符号标题|缺链示例', titles.join('|'));
t('目录登记篇数', IDX.includes('共 5 篇'));
t('文件名自带序号：0_前言 显示编号 00（补齐两位），且不占用后面的顺序号',
  /<span class="plan-idx">00<\/span>\s*<span class="plan-body"><span class="plan-t">前言</.test(IDX) &&
  /<span class="plan-idx">01<\/span>\s*<span class="plan-body"><span class="plan-t">钓鱼邮件处置/.test(IDX));
t('假标题（# ====）回落到文件名，不变成一串等号',
  IDX.includes('>03_符号标题<') && !IDX.includes('>====<'));
t('每张目录卡片都在新标签页打开方案',
  (IDX.match(/class="plan-card"[^>]*target="_blank"/g) || []).length === 5);
t('目录摘要取第一段正文（去掉标记）', IDX.includes('先断网，再保留证据'));
t('目录里没有草稿 / index.txt', !IDX.includes('草稿') && !IDX.includes('不该覆盖'));

console.log('\n5) --check 漂移检测');
// 先把那条故意写坏的链接改成存在的目标（否则 --check 会因为「内容有问题」而非 0，
// 那是另一条语义），重生成后再验证「产物与 txt 同步」这一条。
fs.writeFileSync(path.join(src, '10_缺链.txt'), '# 缺链示例\n\n见 [[01_钓鱼]]。\n', 'utf8');
let okText = fs.readFileSync(path.join(src, '01_钓鱼.txt'), 'utf8')
  .replace('【99_不存在请看我.txt】', '【02_断网.txt】');
fs.writeFileSync(path.join(src, '01_钓鱼.txt'), okText, 'utf8');
run(['--src', src, '--out', out]);
t('刚生成、且无坏链时 --check 通过', run(['--src', src, '--out', out, '--check']).code === 0);
fs.appendFileSync(path.join(src, '01_钓鱼.txt'), '\n补一句。\n', 'utf8');
const drifted = run(['--src', src, '--out', out, '--check']);
t('txt 改过但没重新生成 → 非 0 且指出过期文件',
  drifted.code !== 0 && drifted.out.includes('产物过期') && drifted.out.includes('01_钓鱼.html'), drifted.out);

console.log('\n6) 空目录');
const empty = path.join(tmp, 'empty');
fs.mkdirSync(empty);
run(['--src', empty, '--out', empty]);
const EMPTY = fs.readFileSync(path.join(empty, 'index.html'), 'utf8');
t('没有方案时目录页给空状态而不是空白', EMPTY.includes('doc-empty') && EMPTY.includes('暂未收录方案'));
t('空目录 --check 通过', run(['--src', empty, '--out', empty, '--check']).code === 0);

console.log('\n7) 英文版（.en.txt → .en.html）');
/* 2026-12-05：方案页是静态文件，英文版只能生成期产出。
   这一节盯住四件事：只给有译文的方案生成；站内链接全部改指 .en.html；
   两份目录互指；--check 也覆盖英文产物。 */
fs.writeFileSync(path.join(src, '01_钓鱼.en.txt'), [
  '# Phishing email handling',
  '',
  'Disconnect first, then preserve evidence.',
  '',
  'See [Disconnect steps](02_断网.html) and [[02_断网|Disconnect steps]].',
  ''
].join('\n'), 'utf8');
fs.writeFileSync(path.join(src, '02_断网.en.txt'), [
  '# Disconnected handling',
  '',
  'Unplug the network cable.',
  ''
].join('\n'), 'utf8');
run(['--src', src, '--out', out]);
const AE = fs.readFileSync(path.join(out, '01_钓鱼.en.html'), 'utf8');
const IE = fs.readFileSync(path.join(out, 'index.en.html'), 'utf8');
t('有译文的方案生成 .en.html', fs.existsSync(path.join(out, '01_钓鱼.en.html')));
t('英文页标题取英文 # 标题', /<h1>Phishing email handling<\/h1>/.test(AE) &&
  /<title>Phishing email handling · Emergency playbooks<\/title>/.test(AE));
t('英文页的站内链接改指 .en.html',
  (AE.match(new RegExp('href="02_%E6%96%AD%E7%BD%91\\.en\\.html"', 'g')) || []).length >= 2 &&
  !AE.includes('02_%E6%96%AD%E7%BD%91.html'));
t('英文页的“全部方案”指向 index.en.html', AE.includes('href="index.en.html"'));
t('没有译文的方案不生成英文页', !fs.existsSync(path.join(out, '03_符号标题.en.html')));
t('英文目录只列有译文的方案（2 篇）',
  (IE.match(/class="plan-card"/g) || []).length === 2 &&
  IE.includes('href="01_%E9%92%93%E9%B1%BC.en.html"'));
t('中文页加 English 入口、英文页加“中文”入口',
  /class="doc-lang" href="01_%E9%92%93%E9%B1%BC\.en\.html">English<\/a>/.test(
    fs.readFileSync(path.join(out, '01_钓鱼.html'), 'utf8')) &&
  /class="doc-lang"[^>]*>中文<\/a>/.test(AE));
t('英文产物也进 --check', run(['--src', src, '--out', out, '--check']).code === 0);
fs.appendFileSync(path.join(src, '01_钓鱼.en.txt'), '\nOne more line.\n', 'utf8');
const driftedEn = run(['--src', src, '--out', out, '--check']);
t('英文原文改过但没重新生成 → 非 0 且指出过期文件',
  driftedEn.code !== 0 && driftedEn.out.includes('01_钓鱼.en.html'), driftedEn.out);

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
process.exit(fail === 0 ? 0 : 1);
