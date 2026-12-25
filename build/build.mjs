#!/usr/bin/env node
/**
 * build/build.mjs —— 唯一的构建配置（P-2：这里只有一张 entry 表，没有业务分支）
 *
 * 当前八个产物：
 *   src/entries/iocs.js      → rules/iocs.js              内置特征库（先加载，挂 SF_IOCS）
 *   src/entries/analyzer.js  → rules/analyzer.js          判定引擎（后加载，读 SF_IOCS）
 *   src/entries/liststore.js → rules/liststore.js         自定义名单存储（挂 SFListStore）
 *   src/entries/resolver.js  → rules/resource-resolver.js 下载发现层（挂 SF_RESOLVER）
 *   src/entries/collect.js   → content/collect.js          采集层（挂 SF_COLLECT）
 *   src/entries/ui.js        → content/ui.js               页面内 UI 渲染层（挂 SF_UI）
 *   src/entries/platform.js  → rules/platform.js           宿主命名空间（挂 SF_PLATFORM，background 用）
 *   src/entries/background.js→ bg/background-main.js       后台域模型 + 消息路由（挂 SF_BG，最后加载）
 *   src/content/main.js     → content/content.js          内容脚本主体（**不挂全局**：它只执行，不导出）
 *
 * 为什么落回 rules/ 而不是 dist/：
 *   过渡期为了让 manifest.json 的 content_scripts 列表与 35 个测试的 require 路径
 *   一行都不用改（那些改动属于 P5）。P5 时会整体切到 dist/<target>/，本文件只改 outfile。
 *
 * 加载顺序不能乱：iocs 必须在 analyzer 之前求值（analyzer 的模块级派生常量要用数据），
 *   manifest.json 的 content_scripts 与 background.js 的 importScripts 都已按此排序，
 *   tools/test-boot-order.js 会盯住这件事。
 *
 * 用法：
 *   node build/build.mjs            # 构建并写盘
 *   node build/build.mjs --check    # 只比对，不写盘：磁盘上的产物是否等于「从 src 重新构建」的结果
 *
 * 为什么有 --check（2026-12-06）：
 *   以前的 tools/diff-iocs.js 拿「数据下沉前的 .bak 原件」和当前产物比，问的是「下沉时有没有漏搬」。
 *   那个问题只有 12-01 那天有答案；之后每加一条数据都会红，而合法的源码增补与「直接手改产物」
 *   在它眼里长得一模一样 —— 信噪比会一路掉到大家习惯性改基线。
 *   这里换个问法：「产物 == 从源码重新构建的结果吗」。判据只有一条事实，两种错都能抓到：
 *     · 手改产物（下次 build 会静默覆盖）→ 红
 *     · 改了源码忘记重建（线上跑的是旧逻辑）→ 红
 *   合法增补 + 重建 → 绿，且不需要维护任何基线。
 *   ENTRIES / banner / esbuild 参数都复用本文件这一份，不另存一份产物清单。
 */
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

// esbuild 装在 tools/（P-1：唯一构建依赖，锁版本，npm ci 安装）
const require = createRequire(new URL('../tools/package.json', import.meta.url));
const esbuild = require('esbuild');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

/**
 * entry 表：唯一允许出现"打包知识"的地方。
 *   globalName —— esbuild 产出的内部变量名，各 entry 必须不同，
 *                 否则后加载的包会覆盖前一个包的同名变量（虽然本文件里立刻取用、暂不出错，
 *                 但那是运气，不是设计）。
 *   footer     —— 兼容壳：对外只承诺「一个全局 + 一个 module.exports」，
 *                 src/ 里不写 window.SF_*（R-7）。P5/P6 撤壳只删这张表里的 footer。
 */
const ENTRIES = [
  {
    entry: 'src/entries/platform.js',
    outfile: 'rules/platform.js',
    sources: 'src/entries/platform.js（+ src/platform/browser.js）',
    globalName: 'SFBundlePlatform',
    footer: `var SF_PLATFORM = SFBundlePlatform.API;
if (typeof self !== 'undefined') self.SF_PLATFORM = SF_PLATFORM;
if (typeof window !== 'undefined') window.SF_PLATFORM = SF_PLATFORM;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_PLATFORM;`
  },
  {
    entry: 'src/entries/iocs.js',
    outfile: 'rules/iocs.js',
    sources: 'src/entries/iocs.js（+ src/data/**、src/domain/lists/{builtin-catalog,correct-site,link-classify}）',
    globalName: 'SFBundleIocs',
    footer: `var SF_IOCS = SFBundleIocs.API;
if (typeof self !== 'undefined') self.SF_IOCS = SF_IOCS;
if (typeof window !== 'undefined') window.SF_IOCS = SF_IOCS;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_IOCS;`
  },
  {
    entry: 'src/entries/analyzer.js',
    outfile: 'rules/analyzer.js',
    sources: 'src/entries/analyzer.js（+ src/domain/{lists,engine}、src/kernel、src/i18n/legacy-sfdt）',
    globalName: 'SFBundle',
    footer: `var SF_ANALYZER = SFBundle.API;
if (typeof self !== 'undefined') self.SF_ANALYZER = SF_ANALYZER;
if (typeof window !== 'undefined') window.SF_ANALYZER = SF_ANALYZER;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_ANALYZER;`
  },
  {
    entry: 'src/entries/liststore.js',
    outfile: 'rules/liststore.js',
    sources: 'src/entries/liststore.js（+ src/domain/liststore/**、src/platform/storage.js）',
    globalName: 'SFBundleListStore',
    footer: `var SFListStore = SFBundleListStore.API;
if (typeof self !== 'undefined') self.SFListStore = SFListStore;
if (typeof window !== 'undefined') window.SFListStore = SFListStore;
if (typeof module !== 'undefined' && module.exports) module.exports = SFListStore;`
  },
  {
    entry: 'src/entries/collect.js',
    outfile: 'content/collect.js',
    sources: 'src/entries/collect.js（+ src/platform/collect/**）',
    globalName: 'SFBundleCollect',
    footer: `var SF_COLLECT = SFBundleCollect.API;
if (typeof self !== 'undefined') self.SF_COLLECT = SF_COLLECT;
if (typeof window !== 'undefined') window.SF_COLLECT = SF_COLLECT;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_COLLECT;`
  },
  {
    entry: 'src/entries/ui.js',
    outfile: 'content/ui.js',
    sources: 'src/entries/ui.js（+ src/ui/components/**、src/i18n/{message,narrate,catalog/ui}、src/kernel/html.js）',
    globalName: 'SFBundleUI',
    footer: `var SF_UI = SFBundleUI.API;
if (typeof self !== 'undefined') self.SF_UI = SF_UI;
if (typeof window !== 'undefined') window.SF_UI = SF_UI;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_UI;`
  },
  {
    entry: 'src/entries/resolver.js',
    outfile: 'rules/resource-resolver.js',
    sources: 'src/entries/resolver.js（+ src/domain/discovery/**、src/platform/net.js、src/i18n/{message,narrate}）',
    // 与另外两个包同时存在（content.js 全都要用），globalName 必须不同
    globalName: 'SFBundleResolver',
    footer: `var SF_RESOLVER = SFBundleResolver.API;
if (typeof self !== 'undefined') self.SF_RESOLVER = SF_RESOLVER;
if (typeof window !== 'undefined') window.SF_RESOLVER = SF_RESOLVER;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_RESOLVER;`
  },
  {
    entry: 'src/entries/background.js',
    outfile: 'bg/background-main.js',
    sources: 'src/entries/background.js（+ src/domain/download/**、src/app/background/**）',
    globalName: 'SFBundleBackground',
    footer: `var SF_BG = SFBundleBackground.API;
if (typeof self !== 'undefined') self.SF_BG = SF_BG;
if (typeof window !== 'undefined') window.SF_BG = SF_BG;
if (typeof module !== 'undefined' && module.exports) module.exports = SF_BG;`
  },
  {
    /* 语言代号归一（5.29）。ui/ 的页面脚本是浏览器直接加载的 ESM，不能 import src/，
       所以这里把 src/i18n/lang.js 打成 ESM 产物 ui/lang.js —— 与 ui/host.js 同一个模式：
       单一真源在 src，产物随 ui/ 整目录进包，发布包仍不带 src/。 */
    entry: 'src/i18n/lang.js',
    outfile: 'ui/lang.js',
    sources: 'src/i18n/lang.js',
    format: 'esm',
    globalName: '',
    footer: ''
  },
  {
    /* ui/ 页面脚本的宿主门面。**唯一的 ESM 产物**：页面是 <script type="module">，
       浏览器直接加载，所以它必须是 export 而不是 globalName+footer。
       产物落在 ui/ 里，随 ui/ 整目录进包（发布包不需要带 src/）。 */
    entry: 'src/entries/host.js',
    outfile: 'ui/host.js',
    sources: 'src/entries/host.js（+ src/platform/browser.js）',
    format: 'esm',
    globalName: '',
    footer: ''
  },
  {
    /* 内容语言引擎（5.29 起是产物）。以前是手写经典脚本，只能读 rules/platform.js 挂的
       SF_PLATFORM 兼容壳；转成 ESM 源之后它直接 import 平台层与 src/i18n/lang.js，
       语言代号归一从此只有一份实现。对外接口仍挂在 window.__sf*（内容脚本的约定）。 */
    entry: 'src/i18n/content-engine.js',
    outfile: 'content/i18n-content-engine.js',
    sources: 'src/i18n/content-engine.js（+ src/i18n/lang.js、src/platform/browser.js）',
    globalName: '',
    footer: ''
  },
  {
    /* ★ 2026-12-24：页面世界 /api.php 响应观测（manifest content_scripts world:"MAIN"）。
       与 content/content.js 一样是「只执行、不导出」的 IIFE，不挂任何全局。 */
    entry: 'src/content/page-hook.js',
    outfile: 'content/page-hook.js',
    sources: 'src/content/page-hook.js（页面世界只读观测，不挂全局）',
    globalName: '',
    footer: ''
  },
  {
    /* 内容脚本主体：**唯一一个不挂全局的产物**。
       它读 window.SF_ANALYZER / SF_COLLECT / SF_UI 等既有全局，自己不导出任何东西，
       所以既不需要 globalName 也不需要 footer —— 加了反而会凭空多出一个全局（违反 R-7）。
       文件里刻意保留原始 IIFE：esbuild 不会 tree-shake 函数作用域内部，
       搬迁期靠这一点保证「函数一个不少」。 */
    entry: 'src/content/main.js',
    outfile: 'content/content.js',
    sources: 'src/content/main.js（+ src/platform/browser.js）',
    globalName: '',
    footer: ''
  }
];

const banner = (e) => `/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：${e.sources}
 *    构建：node build/build.mjs
 *    版本：${pkg.version}
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */`;

const CHECK = process.argv.includes('--check');

/** 首个不同字节的下标 —— 只用来指路，判定严格看整块是否相等。 */
function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return i;
  return n;
}

const t0 = Date.now();
const drift = [];
for (const e of ENTRIES) {
  const opts = {
    entryPoints: [path.join(ROOT, e.entry)],
    outfile: path.join(ROOT, e.outfile),
    bundle: true,
    format: e.format || 'iife',
    platform: 'neutral',
    target: ['es2020'],
    charset: 'utf8',
    legalComments: 'none',
    // tools/check-imports.js 会兜住漏 import；这里不做压缩，便于线上排查堆栈
    minify: false,
    // rules/iocs.js 是运行期由 <script>/importScripts 注入的全局数据源，不能被打进包里
    external: ['./iocs', './iocs.js'],
    banner: { js: banner(e) }
  };
  // 不挂全局的产物（content/content.js）不许传 globalName / footer：
  //   esbuild 对空字符串的 globalName 会当成合法标识符去生成 `var  = ...`，产物直接语法错误。
  //   这里用「有才传」而不是给个占位名，是为了让「这个包不导出任何东西」在配置里一眼可见。
  if (e.globalName) opts.globalName = e.globalName;
  if (e.footer) opts.footer = { js: e.footer };

  if (!CHECK) {
    await esbuild.build(opts);
    console.log(`built ${e.entry} → ${e.outfile} (${e.format || 'iife'})`);
    continue;
  }

  /* --check：同一份 opts 交给 esbuild，只是 write:false 拿到内存里的结果再与磁盘比。
     走的是同一条构建路径（banner 里的版本号也一并在内），所以「改了 manifest 忘记重建」
     同样会被抓到 —— 这正是 test-content-build 那条断言想守的东西。 */
  const built = await esbuild.build({ ...opts, write: false });
  const fresh = Buffer.from(built.outputFiles[0].contents);
  let disk = null;
  try { disk = readFileSync(opts.outfile); } catch { disk = null; }
  if (!disk) {
    drift.push({ out: e.outfile, why: '产物不存在（从未构建，或被删）' });
    console.log(`  ✗ ${e.outfile} —— 产物不存在`);
    continue;
  }
  if (Buffer.compare(fresh, disk) !== 0) {
    const at = firstDiff(fresh, disk);
    drift.push({ out: e.outfile, why: `磁盘 ${disk.length} 字节 / 重建 ${fresh.length} 字节，首个差异在第 ${at} 字节` });
    console.log(`  ✗ ${e.outfile} —— 与重建结果不同（磁盘 ${disk.length} / 重建 ${fresh.length} 字节，差异起于 ${at}）`);
    continue;
  }
  console.log(`  ✓ ${e.outfile}`);
}

if (!CHECK) {
  console.log(`done in ${Date.now() - t0}ms`);
} else if (!drift.length) {
  console.log(`\n结果：${ENTRIES.length} 一致 / 0 漂移（检查模式，未写盘；${Date.now() - t0}ms）`);
} else {
  console.log(`\n结果：${ENTRIES.length - drift.length} 一致 / ${drift.length} 漂移（检查模式，未写盘）`);
  for (const d of drift) console.log(`  · ${d.out} —— ${d.why}`);
  console.log('\n处理：源码才是唯一真源 —— 改 src/** 后跑 node build/build.mjs 重建；');
  console.log('      若差异来自「直接改产物」的修补，请把那条搬进 src/**（下次构建会覆盖产物，改动会丢）。');
  process.exitCode = 1;
}
