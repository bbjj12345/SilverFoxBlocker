// test-content-build.js —— 5.21：content/content.js 是构建产物，不是手写文件
//
// 守护三件事：
//   ① 产物与源码同步：按 build/build.mjs 的同一组参数重建一遍，产物必须逐字节相同。
//      改了 src/content/** 却没跑 `node build/build.mjs` → 红；
//      直接手改 content/content.js → 红（两者任一，都靠这一条兜住）。
//   ② 产物确实是「构建出来的」：开头有产物横幅，且不再含手写时代的整段注释
//      （esbuild 会删普通注释 —— 这条顺带证明它没被换回手写版）。
//   ③ 源码的依赖面：src/content/main.js 只允许 import platform 与 app 层，
//      不许 import ui/（内容脚本不该直接摸设置页组件）。
//
// 为什么值得单独立一个测试：
//   内容脚本是**唯一**一个「源码在 src/、产物在 content/、且产物叫原名」的包。
//   其余产物（rules/*.js、bg/*.js）名字都和源码不同，一眼能看出是生成物；
//   这个同名最容易被人顺手编辑，而改动会在下次构建时静默消失。

'use strict';

const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const ROOT = path.resolve(__dirname, '..');
// esbuild 装在 tools/（P-1：唯一构建依赖）
const requireFromTools = createRequire(path.join(ROOT, 'tools', 'package.json'));
const esbuild = requireFromTools('esbuild');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
const SRC = path.join(ROOT, 'src', 'content', 'main.js');
const OUT = path.join(ROOT, 'content', 'content.js');

// 必须与 build/build.mjs 的 content 条目保持一致 —— 不一致这条测试会红，提醒同步
const banner = `/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/content/main.js（+ src/platform/browser.js）
 *    构建：node build/build.mjs
 *    版本：${pkg.version}
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */`;

(async function () {
  const disk = fs.readFileSync(OUT, 'utf8');

  console.log('1) 产物 = 源码，逐字节');
  {
    const res = await esbuild.build({
      entryPoints: [SRC],
      bundle: true,
      format: 'iife',
      platform: 'neutral',
      target: ['es2020'],
      charset: 'utf8',
      legalComments: 'none',
      minify: false,
      external: ['./iocs', './iocs.js'],
      banner: { js: banner },
      write: false
    });
    const want = res.outputFiles[0].text;
    t('重建结果与磁盘上的 content/content.js 完全一致（改了源码要重新构建，产物也不许手改）',
      want === disk,
      want === disk ? '' : '期望 ' + want.length + ' 字节，实际 ' + disk.length + ' 字节（差异位置 ' + firstDiff(want, disk) + '）');
  }

  console.log('\n2) 产物形态');
  {
    t('开头有「构建产物，请勿直接编辑」横幅', disk.indexOf('本文件是构建产物，请勿直接编辑') >= 0);
    t('产物里没有手写时代的文件头注释（esbuild 会删普通注释，说明不是手写版）',
      disk.indexOf('* 职责：1) 采集页面代码') < 0);
    t('产物仍是一个 IIFE（内容脚本不能是 ESM 模块）',
      /^\(\(\) => \{/m.test(disk) || /^\(function \(\) \{/m.test(disk));
  }

  console.log('\n3) 源码依赖面');
  {
    const src = fs.readFileSync(SRC, 'utf8');
    const imports = [];
    const re = /^\s*import\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/gm;
    let m;
    while ((m = re.exec(src))) imports.push(m[1]);
    t('只 import 相对路径（不许 import 裸包名）',
      imports.every((s) => s.startsWith('.')), imports.join(','));
    const bad = imports.filter((s) => s.indexOf('../ui/') >= 0 || s.indexOf('../entries/') >= 0);
    t('不 import ui/ 与 entries/（内容脚本只依赖 platform + app）', bad.length === 0, bad.join(','));
    // 只去掉注释再判：源码里有多处**注释**在讲「后台 chrome.downloads 怎么怎么样」，
    // 那些不是调用。字符串里的 chrome. 不存在（真要出现，说明有人在拼代码，也该红）。
    // `(?!js\b)` 是为了放过 import 路径 `../platform/browser.js` —— 那不是宿主调用。
    t('宿主调用只经 platform（源码里没有裸 chrome./browser.）',
      !/\b(chrome|browser)\s*\.(?!js\b)/.test(stripComments(src)));
  }

  console.log('\n4) ui/host.js（平台层的 ESM 门面）');
  {
    // 5.27：ui/ 下的 ESM 页面脚本不再直接写 chrome.*，改为 import 这个产物。
    //   它和 content.js 有同一个坑：产物在仓库里、名字又不带 dist/ 前缀，容易被手改；
    //   改了源码没重建 → 页面跑的是旧平台层，只有打开设置页才发现某个能力是空的。
    const HS = path.join(ROOT, 'src', 'entries', 'host.js');
    const HO = path.join(ROOT, 'ui', 'host.js');
    const hbanner = `/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：src/entries/host.js（+ src/platform/browser.js）
 *    构建：node build/build.mjs
 *    版本：${pkg.version}
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */`;
    const res = await esbuild.build({
      entryPoints: [HS],
      bundle: true,
      format: 'esm',
      platform: 'neutral',
      target: ['es2020'],
      charset: 'utf8',
      legalComments: 'none',
      minify: false,
      banner: { js: hbanner },
      write: false
    });
    const want = res.outputFiles[0].text;
    const have = fs.readFileSync(HO, 'utf8');
    t('重建结果与磁盘上的 ui/host.js 完全一致（改了平台层要重新构建）', want === have,
      want === have ? '' : '期望 ' + want.length + ' 字节，实际 ' + have.length + ' 字节（差异位置 ' + firstDiff(want, have) + '）');
    t('ui/host.js 是 ESM（有 export —— 页面用 <script type="module"> 加载）', /^export\s*\{/m.test(have));
    t('ui/host.js 不挂任何全局（R-7）', !/(?:window|self|globalThis)\s*\.\s*SF/.test(have));
  }

  console.log('\n5) 其余产物与源码同步（5.29 新增两条）');
  {
    /* 语言引擎（5.29 起是产物）：以前手写，现在由 src/i18n/content-engine.js 生成 ——
       最容易被手改的正是它（同名、且内容脚本，出错只表现为「英文界面不生效」）。 */
    const res = await esbuild.build({
      entryPoints: [path.join(ROOT, 'src', 'i18n', 'content-engine.js')],
      bundle: true, format: 'iife', platform: 'neutral', target: ['es2020'],
      charset: 'utf8', legalComments: 'none', minify: false,
      external: ['./iocs', './iocs.js'],
      banner: { js: bannerFor('src/i18n/content-engine.js（+ src/i18n/lang.js、src/platform/browser.js）') },
      write: false
    });
    const want = res.outputFiles[0].text;
    const have = fs.readFileSync(path.join(ROOT, 'content', 'i18n-content-engine.js'), 'utf8');
    t('content/i18n-content-engine.js 与源码一致（改了语言引擎要重新构建）', want === have,
      want === have ? '' : '期望 ' + want.length + ' 字节，实际 ' + have.length + ' 字节（差异位置 ' + firstDiff(want, have) + '）');
  }
  {
    /* 语言归一的 ESM 门面：ui/ 的页面脚本 import 它，手改产物会让「设置页认的语言」
       与「后台认的语言」不是同一套规则。 */
    const res = await esbuild.build({
      entryPoints: [path.join(ROOT, 'src', 'i18n', 'lang.js')],
      bundle: true, format: 'esm', platform: 'neutral', target: ['es2020'],
      charset: 'utf8', legalComments: 'none', minify: false,
      banner: { js: bannerFor('src/i18n/lang.js') },
      write: false
    });
    const want = res.outputFiles[0].text;
    const have = fs.readFileSync(path.join(ROOT, 'ui', 'lang.js'), 'utf8');
    t('ui/lang.js 与源码一致（改了语言归一要重新构建）', want === have,
      want === have ? '' : '期望 ' + want.length + ' 字节，实际 ' + have.length + ' 字节（差异位置 ' + firstDiff(want, have) + '）');
    t('ui/lang.js 是 ESM（页面用 <script type="module"> 加载）', /^export\s*\{/m.test(have));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});

/** 与 build/build.mjs 的 banner 同格式（只换 sources 那一行） */
function bannerFor(sources) {
  return `/*
 * ⚠️ 本文件是构建产物，请勿直接编辑。
 *    源码：${sources}
 *    构建：node build/build.mjs
 *    版本：${pkg.version}
 * 拆分前的单文件原件保留在 .bak/ 快照与 git 历史里。
 */`;
}

function firstDiff(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return '第 ' + i + ' 字符';
  return a.length === b.length ? '无' : '长度差';
}

/** 去掉 // 与 /* *\/ 注释（不处理字符串里的 //，够用：这一条只判裸宿主调用） */
function stripComments(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}
