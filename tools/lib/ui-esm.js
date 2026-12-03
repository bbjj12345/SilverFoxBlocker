/**
 * tools/lib/ui-esm.js —— 在测试里加载 ui/ 下的 ESM 模块
 *
 * 背景（5.16）：ui/i18n-en.js、ui/i18n.js、ui/theme-mode.js、ui/feedback-config.js 从
 *   「经典脚本 + window.SF*」改成了 ESM（R-7 禁止全局挂载）。于是原来那套
 *   `vm.runInContext(read('ui/i18n.js'))` / `new Function('window', src)` 全部失效 ——
 *   它们拿到的是 `import` 语句，直接语法错误。
 *
 * 为什么不手写「把 import 换成 global」的小转译器：
 *   转译器一旦对不上语法，会静默产出错的代码，测试照样绿 —— 那正是「两边错得一样」，
 *   本项目已经吃过这个亏（见 diff-dl-learn 的注释）。这里直接用 esbuild
 *   （tools/package.json 里唯一的 devDependency，P-1）按浏览器的方式打包成 IIFE，
 *   测的就是真实模块图：import 路径写错、循环依赖、导出名拼错，都会在打包阶段失败。
 *
 * 用法：
 *   const UI = require('./lib/ui-esm.js');
 *   const ns = UI.loadInto(sandbox, 'ui/i18n.js');       // sandbox 需先 vm.createContext
 *   const ns2 = UI.loadIntoWindow(win, 'ui/i18n.js');    // jsdom 的 window
 *   ns.SFI18N.t('中文')                                   // 导出即模块的 named export
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const esbuild = require('esbuild');

const ROOT = path.join(__dirname, '..', '..');

/* 打包结果按「相对路径」缓存：同一份模块在多个用例里反复加载，没必要每次重打包。
   全局名由路径派生（同一模块固定同一个名字），不同沙箱各有一份，互不影响。 */
const codeCache = new Map();

function globalNameOf(relPath) {
  return '__SFUI_' + relPath.replace(/[^A-Za-z0-9]/g, '_');
}

/** 打包成 IIFE 文本（语法/解析错误会在这里抛，带原始文件名与行号） */
function bundle(relPath) {
  const cached = codeCache.get(relPath);
  if (cached) return cached;

  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) throw new Error('找不到模块：' + relPath);

  const r = esbuild.buildSync({
    entryPoints: [abs],
    bundle: true,
    write: false,
    format: 'iife',
    globalName: globalNameOf(relPath),
    platform: 'browser',
    target: 'es2019',
    logLevel: 'silent'
  });
  const code = r.outputFiles[0].text;
  codeCache.set(relPath, code);
  return code;
}

/**
 * 供 `new Function('window', 'document', ..., body)` 这类「显式注入作用域」的测试使用：
 * 返回一段函数体，执行完把该模块的导出对象 return 出来。
 *
 * 为什么不改成 vm.createContext：那些测试注入的是 jsdom 的 document 和一堆替身
 *   （假的 location.reload 计数、假 chrome），换到 vm 沙箱里会造成跨 realm 的 DOM 对象，
 *   `instanceof` / 事件系统都会悄悄变味。把打包结果塞进同一个函数体，语义与改造前完全一致。
 */
function asFunctionBody(relPath) {
  return bundle(relPath) + '\nreturn ' + globalNameOf(relPath) + ';';
}

/** 在已 contextify 的沙箱（vm.createContext）里执行，返回该模块的导出对象 */
function loadInto(sandbox, relPath) {
  vm.runInContext(bundle(relPath), sandbox, { filename: relPath });
  const ns = sandbox[globalNameOf(relPath)];
  if (!ns) throw new Error('模块没有产出导出（' + relPath + '）');
  return ns;
}

/** 在 jsdom 的 window 里执行（等价于浏览器加载 <script type="module">） */
function loadIntoWindow(win, relPath) {
  win.eval(bundle(relPath));
  const ns = win[globalNameOf(relPath)];
  if (!ns) throw new Error('模块没有产出导出（' + relPath + '）');
  return ns;
}

module.exports = { bundle, asFunctionBody, loadInto, loadIntoWindow, globalNameOf };
