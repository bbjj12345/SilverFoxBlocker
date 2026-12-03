'use strict';
/*
 * tools/lib/bg-src.js —— 「后台源码」的统一读取入口
 *
 * 为什么需要它：5.12 起消息分支按 handler 分组搬到了 src/app/handlers/**。
 *   很多守护测试关心的是「后台整体有没有这么做」（例如 SF_UPDATE_NOTIFY 走单一出口、
 *   页面级拦截上报走 _dlLearn），而不是「这件事发生在那一个 4000 行文件里」。
 *   以前每个测试各自 readFileSync('background.js')，搬家时就要逐个改 —— 于是加这一层，
 *   以后再有分支搬迁，只改这里。
 *
 * ⚠️ 边界：它只用于**断言扫描**，不参与构建、不进产物。
 *   需要精确定位某一段实现（例如 return-tab 的切片）的测试，仍应自己按锚点切。
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

/** 后台会执行的源码文件（background.js + 各消息处理组） */
function files() {
  const out = [path.join(ROOT, 'background.js')];
  const dir = path.join(ROOT, 'src', 'app', 'handlers');
  if (fs.existsSync(dir)) {
    fs.readdirSync(dir)
      .filter(function (f) { return /\.js$/.test(f); })
      .sort()
      .forEach(function (f) { out.push(path.join(dir, f)); });
  }
  return out;
}

/** 拼接后的全文（用于「后台整体有没有这么做」这类正则断言） */
function readAll() {
  return files().map(function (f) { return fs.readFileSync(f, 'utf8'); }).join('\n');
}

module.exports = { ROOT: ROOT, files: files, readAll: readAll };
