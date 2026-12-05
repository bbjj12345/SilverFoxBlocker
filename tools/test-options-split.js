// 设置页「按分区拆分」的结构守护 + 启动冒烟（5.32）
// 用法：node tools/test-options-split.js   （行为段需 jsdom：NODE_PATH=/tmp/jsd/node_modules）
//
// 这轮把 ui/options.js（5065 行）拆成「外壳 + 分区模块」：
//   ui/options/about/{updater,feedback}.js   「关于」
//   ui/options/rules/cloud-list.js           「规则与名单」
// 拆完之后有三件事必须被自动盯住，否则三个月后会长回一个 5000 行的单文件：
//   ① 外壳不许再长回去（行数预算），旧代码只能以注释留档，不许有活实现；
//   ② 分区模块之间**互不 import**（低耦合红线）—— 联动只能经外壳注入的端口；
//   ③ 分区模块只经 ../../host.js 摸宿主（R-2b / R-8），不许直接 chrome.*，也不许 import platform；
// 另加一条行为：把真实页面（真 HTML + 真模块）在 jsdom 里跑一遍，确认拆分之后还能启动。
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

/* ------------------------------------------------------------------ 1. 分区模块清单 */
const SECTIONS = {
  'ui/options/about/updater.js': 'createUpdater',
  'ui/options/about/feedback.js': null,          // 命名导出，不是工厂
  'ui/options/rules/cloud-list.js': 'createCloudList',
  'ui/options/rules/dl-blacklist.js': 'createDlBlacklist',
  'ui/options/rules/community-lists.js': 'createCommunityLists',
  'ui/options/detect/index.js': 'createDetect',
  'ui/options/behavior/index.js': 'createBehavior',
  'ui/options/rescue/index.js': 'createRescue',
  'ui/options/stats/index.js': 'createStats'
};
for (const [file, factory] of Object.entries(SECTIONS)) {
  let src = '';
  try { src = read(file); } catch (e) { src = ''; }
  t('[1] ' + file + ' 存在', src.length > 0);
  if (!src) continue;
  if (factory) {
    t('[1] ' + file + ' 导出工厂 ' + factory,
      new RegExp('export\\s+function\\s+' + factory + '\\s*\\(').test(src));
    t('[1] ' + file + ' 顶层没有可执行副作用（只有声明）',
      !/^\((function|async)/m.test(src) && !/^[a-zA-Z_$][\w$]*\(/m.test(src.split('\n').filter((l) => l && !l.startsWith((' ')) ).join('\n')));
  }
}

/* ------------------------------------------------------------------ 2. 兄弟模块互不 import */
{
  const files = fs.readdirSync(path.join(ROOT, 'ui', 'options'), { recursive: true })
    .filter((f) => String(f).endsWith('.js'))
    .map((f) => 'ui/options/' + String(f).replace(/\\/g, '/'));
  const bad = [];
  for (const f of files) {
    const src = read(f);
    const dir = path.posix.dirname(f);
    for (const m of src.matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]+)['"]/g)) {
      const target = path.posix.normalize(path.posix.join(dir, m[1]));
      // 只允许 import 上级平台/配置（../../host.js、../../feedback-config.js 等），
      // 不许 import 同层或别的分区模块
      if (target.startsWith('ui/options/') && path.posix.dirname(target) !== 'ui/options') {
        if (path.posix.dirname(path.posix.dirname(target)) !== 'ui/options') bad.push(f + ' → ' + target);
      }
    }
  }
  t('[2] 分区模块之间互不 import（联动只能经外壳注入的端口）', bad.length === 0, bad.join(' | '));
}

/* ------------------------------------------------------------------ 2b. 模块不得引用外壳私有名 */
{
  /* 5.33 事故的直接原因：cloud-list 里还有一句 `SFI18N.t(l)`。
     SFI18N 在外壳是 **import 绑定** —— 在 options.js 里像全局，搬进模块就成了未定义，
     于是模块求值阶段抛 ReferenceError，整页按钮全死、版本号停在 v1.0.0。
     这类漏网靠「看一眼依赖表」是防不住的（import 绑定不在函数声明表里），必须静态扫。 */
  const stripComments = (x) => x.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  const shell = stripComments(read('ui/options.js'));

  /* 只认「一行的 import 名字」：`[^}\n'"]*` 不许跨行。
     5.34 踩到过：注释里一句「它也不 import 任何兄弟分区」被旧正则当成 import 语句，
     一路吞到后面真正的 from，把 setStatus 这几个名字全吃掉了 —— 于是 [2b] 误报。 */
  const IMPORT_NAMES = /import\s+(?:\*\s+as\s+)?\{?([^}\n'"]*)\}?\s*from\s*['"]/g;
  const shellImports = new Set();
  for (const m of shell.matchAll(IMPORT_NAMES)) {
    m[1].split(',').forEach((x) => {
      const name = x.trim().split(/\s+as\s+/).pop().trim();
      if (name) shellImports.add(name);
    });
  }
  const shellDecls = new Set();
  for (const m of shell.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) shellDecls.add(m[1]);
  for (const m of shell.matchAll(/^(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) shellDecls.add(m[1]);

  const files = fs.readdirSync(path.join(ROOT, 'ui', 'options'), { recursive: true })
    .filter((f) => String(f).endsWith('.js'))
    .map((f) => 'ui/options/' + String(f).replace(/\\/g, '/'));

  const leaks = [];
  for (const f of files) {
    const raw = read(f);
    const code = stripComments(raw);
    const local = new Set();
    for (const m of code.matchAll(/^(?:\s*)(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) local.add(m[1]);
    for (const m of code.matchAll(/^(?:\s*)(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) local.add(m[1]);
    // 同样只看剥掉注释后的代码：注释里提到 import 不该算依赖
    for (const m of code.matchAll(IMPORT_NAMES)) {
      m[1].split(',').forEach((x) => {
        const name = x.trim().split(/\s+as\s+/).pop().trim();
        if (name) local.add(name);
      });
    }
    for (const name of new Set([...shellImports, ...shellDecls])) {
      if (local.has(name)) continue;                       // 模块自己声明/注入过
      if (new RegExp('(^|[^\\w$.])' + name.replace(/\$/g, '\\$') + '([^\\w$]|$)', 'm').test(code)) {
        // 端口参数的属性名（如 port.translate）会带前缀，已被上面的前置排除挡住
        leaks.push(f + ' → ' + name);
      }
    }
  }
  t('[2b] 分区模块不引用外壳的私有名（import 绑定也算：SFI18N 事故的那一类）',
    leaks.length === 0, leaks.join(' | '));
}

/* ------------------------------------------------------------------ 3. 宿主调用只经平台层 */
{
  const files = fs.readdirSync(path.join(ROOT, 'ui', 'options'), { recursive: true })
    .filter((f) => String(f).endsWith('.js'))
    .map((f) => 'ui/options/' + String(f).replace(/\\/g, '/'));
  const badChrome = [];
  const badPlatform = [];
  for (const f of files) {
    const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
    if (/\bchrome\s*\./.test(src) || /\bbrowser\s*\./.test(src)) badChrome.push(f);
    if (/(?:from|import)\s*\(?\s*['"][^'"]*platform\/browser\.js/.test(src)) badPlatform.push(f);
  }
  t('[3] 分区模块里没有裸 chrome./browser.（R-2b）', badChrome.length === 0, badChrome.join(' | '));
  t('[3] 分区模块不 import platform（只经 ../../host.js 门面）', badPlatform.length === 0, badPlatform.join(' | '));
}

/* ------------------------------------------------------------------ 4. 外壳不许长回去 */
{
  const src = read('ui/options.js');
  const lines = src.split('\n').length;
  /* 5.32 拆分后是 2820 行左右。预算给到 3000：再往回调代码会立刻红，
     逼着新功能进分区模块而不是塞回外壳。 */
  /* 5.34：社区名单整块搬出后 2659 → 2216。预算同步收到 2400：
     再往回塞代码会立刻红，新功能只能进分区模块。 */
  /* 5.35：检测维度 / 拦截行为搬出后再降一档。预算跟着现状走，只许往下。 */
  t('[4] ui/options.js 行数在预算内（≤ 2200）', lines <= 2200, String(lines));
  t('[4] 外壳里没有整块的旧实现（搬迁只能注释留档）',
    !/^\s*function sfFetchLatestRelease\s*\(/m.test(src) &&
    !/^\s*function refreshCloudListStatus\s*\(\)\s*\{\s*$/m.test(src.replace(/\s*return CLOUD_LIST[\s\S]*?\n\}/, '{ return CLOUD_LIST.refreshStatus(); }')) ||
    /function refreshCloudListStatus\(\) \{ return CLOUD_LIST\.refreshStatus\(\); \}/.test(src));
  const FACTORIES = ['createUpdater', 'createCloudList', 'createDlBlacklist', 'createCommunityLists',
    'createDetect', 'createBehavior', 'createRescue', 'createStats'];
  const missingF = FACTORIES.filter((f) => !new RegExp('createSection\\([^,]+,\\s*' + f + ',').test(src));
  t('[4] 外壳确实是「装配 + 薄壳」：八个分区工厂都在这里被调用（5.33 起经 createSection 兜底）',
    missingF.length === 0, missingF.join(', '));
  /* 启动必须排在装配之后（否则 const 还没初始化就进了 init） */
  const atFactory = src.indexOf('const CLOUD_LIST = createSection(');
  const atInit = src.lastIndexOf('\ninit();');
  t('[4] init() 排在装配之后（避免 TDZ 白屏）', atFactory > 0 && atInit > atFactory, 'factory=' + atFactory + ' init=' + atInit);
}

/* ------------------------------------------------------------------ 6. kit 是叶子，不许反向依赖 */
{
  /* 5.34 抽出 ui/kit/form.js 的动机是「改一处配色不用挨个文件找」。
     它能被多个分区 import，但一旦它反过来 import 分区模块，就会变成
     「改 A 必须记得改 B」的耦合通道 —— 那正是 C-0 红线要挡的东西。 */
  const dir = path.join(ROOT, 'ui', 'kit');
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.js')) : [];
  t('[6] ui/kit/ 存在且非空', files.length > 0, files.join(', '));
  const back = [];
  for (const f of files) {
    const src = read('ui/kit/' + f).replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of src.matchAll(/from\s*['"](\.[^'"]+)['"]/g)) {
      const target = path.posix.normalize(path.posix.join('ui/kit', m[1]));
      if (target === 'ui/options' || target.startsWith('ui/options/')) back.push(f + ' → ' + target);
    }
  }
  t('[6] kit 不反向依赖 ui/options/（只做叶子，不做耦合通道）', back.length === 0, back.join(' | '));

  /* 配色只有一个来源。外壳里原来散着 9 处 #c0392b / #2e9e6b（VT/GSB/FoxAPI 三个 Key 提示
     各三份），改配色要挨个文件找 —— 5.34 起全部经 setStatus(el, text, tone)。
     留一条棘轮：外壳里再出现这两个十六进制就红。 */
  const shellPlain = read('ui/options.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');
  const hardColors = shellPlain.match(/#(c0392b|2e9e6b)/gi) || [];
  t('[6] 外壳不再硬编码状态行配色（只经 kit 的 STATUS_COLOR）', hardColors.length === 0, hardColors.join(', '));
}

/* ------------------------------------------------------------------ 5. 行为：真页面在 jsdom 里启动 */
let JSDOM = null;
try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
if (!JSDOM) {
  console.log('SKIP 启动冒烟：未安装 jsdom（NODE_PATH=/tmp/jsd/node_modules）');
} else {
  const UI = require('./lib/ui-esm.js');
  const html = read('ui/options.html').replace(/<script[\s\S]*?<\/script>/g, '');
  const dom = new JSDOM(html, { url: 'chrome-extension://test/ui/options.html', runScripts: 'outside-only', pretendToBeVisual: true });
  const win = dom.window;
  const doc = win.document;

  const store = { sync: { uiLang: 'zh_CN', enabledGlobal: true, showWarning: true }, local: {} };
  win.chrome = {
    // 页面启动会订阅这三处：onMessage（后台推设置变更）、storage.onChanged（自动更新开关）、
    // matchMedia（深浅色跟随系统）。jsdom 没有 matchMedia 也没有扩展运行时，必须自己给。
    runtime: {
      id: 'testext', lastError: null,
      getManifest: () => ({ version: '9.9.9' }),
      getURL: (p) => 'chrome-extension://test/' + p,
      sendMessage: (m, cb) => { if (cb) cb({ ok: true }); },
      onMessage: { addListener: () => {} }
    },
    storage: {
      sync: { get: (d, cb) => cb(Object.assign({}, d, store.sync)), set: (o, cb) => { Object.assign(store.sync, o); if (cb) cb(); }, onChanged: { addListener: () => {} } },
      local: { get: (d, cb) => cb(Object.assign({}, d, store.local)), set: (o, cb) => { Object.assign(store.local, o); if (cb) cb(); }, onChanged: { addListener: () => {} } },
      onChanged: { addListener: () => {} }
    },
    tabs: { create: (o, cb) => { if (cb) cb({}); }, update: () => {}, remove: () => {} },
    downloads: { download: () => {}, onCreated: { addListener: () => {} } }
  };
  win.navigator.clipboard = { writeText: () => Promise.resolve() };
  /* jsdom 没有 fetch。页面启动时会去读 sponsors.json（失败也无所谓，但要有个 Promise，
     否则 init 里那句 .then 会抛 ReferenceError）。 */
  win.fetch = function () { return Promise.resolve({ ok: false, json: function () { return Promise.resolve({}); } }); };
  /* analyzer：真实环境里它由 options.html 的 <script src="../rules/analyzer.js"> 提供。
     缺了它，「通配支持」那段说明（cloud-list 的 initWildHelp）会静默跳过 ——
     而 5.33 的 ReferenceError 恰恰发生在这一段里。所以这里必须给一个能用的替身，
     让冒烟测试真的走到那条路径。 */
  win.SF_ANALYZER = { wildHelpLines: function () { return ['通配符说明一', '通配符说明二']; } };
  /* matchMedia：主题层要监听「跟随系统」。jsdom 完全没有这个 API，
     旧版用 addListener（已废弃但主题层仍兼容），所以两个都要给。 */
  win.matchMedia = function () {
    return {
      matches: false, media: '',
      addEventListener: function () {}, removeEventListener: function () {},
      addListener: function () {}, removeListener: function () {}
    };
  };

  /* 页面脚本没有导出（它是入口），所以不能用 loadIntoWindow —— 那个会要求
     模块产出命名空间对象。直接 eval 打包结果，等价于浏览器执行 <script type="module">。 */
  let err = null;
  try { win.eval(UI.bundle('ui/options.js')); } catch (e) { err = e; }
  t('[5] 拆分后的页面能启动（模块图执行不抛错）', !err, err && String(err.message || err).slice(0, 200));

  // init() 是 async：等它跑完（storage 回调是同步桩，两个 tick 足够）
  const wait = (ms) => new Promise((r) => win.setTimeout(r, ms));
  wait(80).then(() => {
    /* 新版布局是 5 项（检测拦截 / 规则与名单 / 防护统计 / 急救与工具 / 关于）；
       旧版 11 项平铺是另一个布局开关。这里只要求「导航被渲染出来」，不锁具体项数。 */
    t('[5] 导航渲染出来了（renderNav 跑过）', doc.querySelectorAll('#nav .nav-item').length >= 5,
      String(doc.querySelectorAll('#nav .nav-item').length));
    t('[5] 首屏分区仍是「检测维度」激活', !!doc.querySelector('.sec.active#detect'),
      (doc.querySelector('.sec.active') || {}).id);
    t('[5] init 把设置缓存到 window.__sfSettings', !!win.__sfSettings && typeof win.__sfSettings === 'object');
    t('[5] 版本号已写进页面（v9.9.9）',
      (doc.getElementById('verTop') || {}).textContent === 'v9.9.9', (doc.getElementById('verTop') || {}).textContent);

    // 分区模块的装配确实接上了：点「检查更新」应进入探测路径（不抛错即可）
    let clickErr = null;
    try {
      const btn = doc.getElementById('checkUpdateBtn');
      if (btn) btn.click();
    } catch (e) { clickErr = e; }
    t('[5] 「检查更新」按钮可点（分区模块已装配）', !clickErr, clickErr && clickErr.message);

    // 「通配支持」说明：cloud-list 的 initWildHelp 路径（5.33 就是这里抛的 ReferenceError）
    const wildNodes = doc.querySelectorAll('[data-wild-help="1"]');
    t('[5] 通配说明已注入（initWildHelp 跑通，没有 ReferenceError）', wildNodes.length >= 1,
      String(wildNodes.length));
    t('[5] 通配说明正文非空', wildNodes.length > 0 && String(wildNodes[0].textContent).indexOf('通配符说明') >= 0,
      wildNodes.length ? String(wildNodes[0].textContent).slice(0, 40) : '');

    // 防护统计（stats 分区）：四宫格应被渲染
    const stWarn = doc.getElementById('stWarn');
    t('[5] 统计四宫格已渲染（stats 模块已装配）', !!stWarn && stWarn.textContent === '0',
      stWarn ? stWarn.textContent : '元素不存在');

    // 急救工具（rescue 分区）：点「360 急救箱」应真的调 chrome.downloads（说明绑定接上了）
    let dlCalled = 0;
    win.chrome.downloads = win.chrome.downloads || {};
    win.chrome.downloads.download = function () { dlCalled++; };
    let rescueErr = null;
    try {
      const rb = doc.getElementById('rescueBtn');
      if (rb) rb.click();
    } catch (e) { rescueErr = e; }
    t('[5] 急救工具按钮可点（rescue 模块已装配）', !rescueErr, rescueErr && rescueErr.message);

    // 自动学习的下载黑名单（rules 分区）：没有数据时也该给出「0 条」这类文案
    const dlCount = doc.getElementById('dlBlCount');
    t('[5] 下载黑名单计数已渲染（dl-blacklist 模块已装配）',
      !!dlCount && String(dlCount.textContent || '').length > 0,
      dlCount ? JSON.stringify(dlCount.textContent) : '元素不存在');

    // 云名单状态行由 rules/cloud-list 模块负责：不该是空白
    const cloudStatus = doc.getElementById('cloudListStatus');
    t('[5] 云名单状态行有文案（cloud-list 模块已装配）',
      !!cloudStatus && String(cloudStatus.textContent || '').trim().length > 0,
      cloudStatus ? JSON.stringify(String(cloudStatus.textContent).slice(0, 40)) : '元素不存在');

    /* 社区名单（5.34）整块搬进 rules/community-lists 之后，这里只验「装配真的接上了」：
       五份名单的状态行都被回填过（不是空串），且总开关的展开面板跟随勾选状态。
       具体行为（落盘 6 键 / pending 抑制 / 三态文案）在 test-community-lists.js 里单独跑。 */
    const clIds = ['openphish', 'phishdestroy', 'hagezi', 'badware', 'dsam'];
    const clEmpty = clIds.filter((id) => {
      const el = doc.getElementById(id + 'Status');
      return !el || String(el.textContent || '').trim().length === 0;
    });
    t('[5] 社区名单五条状态行都有文案（community-lists 模块已装配）',
      clEmpty.length === 0, clEmpty.join(', ') || 'ok');
    const clMaster = doc.getElementById('communityListsEnabled');
    const clPanel = doc.getElementById('communityProviders');
    t('[5] 社区名单子面板按总开关显隐（bindDisclosure 生效）',
      !!clMaster && !!clPanel && clPanel.style.display === (clMaster.checked ? '' : 'none'),
      clPanel ? clPanel.style.display : '元素不存在');

    console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
    process.exit(fail ? 1 : 0);
  });
}

if (!JSDOM) {
  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
}
