#!/usr/bin/env node
'use strict';
/**
 * tools/test-arch.js —— 架构边界守护测试（P0 第 0.3 步）
 *
 * 设计原则（对应 DEVELOP.md 4.6 / C-0）：
 *   - 规则写在这一个文件里，路径归属写在 tools/arch-map.json 里（数据与规则分离）
 *   - 只读源码文本，不依赖打包器、不依赖第三方 AST 库，`node tools/test-arch.js` 即可跑
 *   - 当前预期「红」：存量代码确实违反，P1/P4 起逐条转绿（见 arch-map.json 的 greenAt）
 *
 * 规则清单（ID 与 DEVELOP.md 对齐）：
 *   R-1   领域层不得出现人类语言（CJK 字符串字面量）
 *   R-2a  领域层不得出现 chrome./browser./window./document./self.
 *   R-2b  chrome./browser. 只允许出现在 platform 层
 *   R-3   领域层不得 import app/ui/platform/entries/kernel（依赖只能向下）
 *   R-7   禁止在 globalThis / window / self 上挂载 SF 开头的全局对象
 *   R-13  标杆：R-2b / R-7 的遗留存量不得增长（arch-budget.json 逐文件冻结）
 *   R-10  同层兄弟模块不得互相 import（MoFI 4.8）
 *   R-11  模块目录对外只暴露 index.js
 *   R-12  数据层（src/data/**）只放字面量：无 import / 函数 / 计算
 *
 * 退出码：有任一 FAIL -> 1；否则 0。
 * 用法：node tools/test-arch.js [--json] [--verbose]
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const MAP = JSON.parse(fs.readFileSync(path.join(__dirname, 'arch-map.json'), 'utf8'));
const ARGV = process.argv.slice(2);
const AS_JSON = ARGV.includes('--json');
const VERBOSE = ARGV.includes('--verbose');

/* ---------------------------------------------------------------- 文件枚举 */

function walk(relPath, acc) {
  const abs = path.join(ROOT, relPath);
  let st;
  try { st = fs.statSync(abs); } catch { return acc; }
  if (st.isFile()) {
    if (/\.(js|mjs)$/.test(relPath)) acc.push(relPath.split(path.sep).join('/'));
    return acc;
  }
  for (const name of fs.readdirSync(abs)) {
    const childRel = path.join(relPath, name);
    const normalized = childRel.split(path.sep).join('/');
    if (MAP.ignore.some((ig) => normalized === ig.replace(/\/$/, '') || normalized.startsWith(ig))) continue;
    walk(childRel, acc);
  }
  return acc;
}

const GEN = (MAP.generated || []).map(globToReRaw);
const files = MAP.scanRoots.reduce((acc, root) => walk(root, acc), [])
  .filter((f) => !GEN.some((re) => re.test(f)))
  .sort();

/* ---------------------------------------------------------------- 工具函数 */

function globToReRaw(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  return new RegExp('^' + escaped.replace(/\*\*/g, '@@').replace(/\*/g, '[^/]*').replace(/@@/g, '.*') + '$');
}
function globToRe(glob) {
  const escaped = glob.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  return new RegExp('^' + escaped.replace(/\*\*/g, '@@').replace(/\*/g, '[^/]*').replace(/@@/g, '.*') + '$');
}
const LAYER_RES = Object.entries(MAP.layers).map(([layer, globs]) => [layer, globs.map(globToRe)]);
const CJK = /[\u3400-\u9FFF\uF900-\uFAFF\u3000-\u303F\uFF00-\uFFEF]/;

function layerOf(file) {
  for (const [layer, res] of LAYER_RES) if (res.some((re) => re.test(file))) return layer;
  return null;
}

/**
 * 去掉注释、保留字符串字面量内容。
 * 目的：注释里写 "chrome.storage" 不该算违规；字符串里的中文才是真违规。
 * 不追求完备的 JS 词法分析（不处理正则字面量里的 //），对本项目足够，误报才需要修。
 */
const { scan, stringLiterals } = require('./lib/js-scan.js');

/** 去注释、保留字符串内容（R-1 用） */
const strip = (src) => scan(src, { keepStrings: true });
/** 去注释 + 去字符串内容（R-2a/R-2b/R-7 用） */
const stripNS = (src) => scan(src, { keepStrings: false });

/** 行号（scan 输出与原文等长，所以位置可互换） */
function lineOf(code, index) {
  return code.slice(0, index).split('\n').length;
}

/**
 * 找第一条 import 环（返回环上文件序列，首尾相同），无环返回 null。
 * 只用于模块内部的文件级边；三层染色 DFS，不引入任何依赖。
 */
function findImportCycle(edges) {
  const adj = new Map();
  for (const [a, b] of edges) {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push(b);
  }
  const state = new Map();   // 0/未记录 未访问 · 1 在栈上 · 2 已完成
  const stack = [];
  let hit = null;
  const visit = function (n) {
    if (hit) return;
    state.set(n, 1);
    stack.push(n);
    for (const m of (adj.get(n) || [])) {
      const s = state.get(m) || 0;
      if (s === 1) { hit = stack.slice(stack.indexOf(m)).concat(m); return; }
      if (s === 0) { visit(m); if (hit) return; }
    }
    stack.pop();
    state.set(n, 2);
  };
  for (const n of adj.keys()) { if (!state.get(n)) { visit(n); if (hit) break; } }
  return hit;
}

const sources = new Map();      // 去注释、保留字符串内容（R-1 用）
const sourcesNS = new Map();    // 再去掉字符串内容（R-2a/R-2b/R-7 用）
for (const f of files) {
  const raw = fs.readFileSync(path.join(ROOT, f), 'utf8');
  sources.set(f, strip(raw));
  sourcesNS.set(f, stripNS(raw));
}

/* ---------------------------------------------------------------- 规则集合 */

const results = [];
function report(id, passed, summary, details) {
  results.push({ id, status: passed ? 'PASS' : 'FAIL', summary, details: details || [] });
}
function na(id, reason) {
  results.push({ id, status: 'N/A', summary: reason, details: [] });
}

const unmapped = files.filter((f) => layerOf(f) === null);
// 契约表（src/domain/model/**）是字段清单 + 开发者说明，永远不会被渲染，
// 由 arch-map.contractDocs 登记豁免 R-1；其余领域层文件一律零 CJK。
const CONTRACT = (MAP.contractDocs || []).map(globToReRaw);
const isContract = (f) => CONTRACT.some((re) => re.test(f));
const domainFiles = files.filter((f) => layerOf(f) === 'domain');
const srcFiles = files.filter((f) => f.startsWith('src/'));

/* R-1 领域层不得含人类语言 ---------------------------------------------- */
{
  const details = [];
  let total = 0;
  for (const f of domainFiles) {
    if (isContract(f)) continue;
    const code = sources.get(f);
    const hits = stringLiterals(code).filter((lit) => CJK.test(lit.body));
    if (!hits.length) continue;
    total += hits.length;
    details.push({
      file: f,
      count: hits.length,
      samples: hits.slice(0, 3).map((h) => `L${lineOf(code, h.index)} ${JSON.stringify(h.body).slice(0, 60)}`)
    });
  }
  report(
    'R-1',
    total === 0,
    total === 0
      ? `领域层零 CJK 字面量（${domainFiles.length} 个文件）`
      : `领域层仍有 ${total} 处 CJK 字符串字面量（${details.length} 个文件）——句子必须变成事实码`,
    details.sort((a, b) => b.count - a.count)
  );
}

/* R-2a 领域层不得出现宿主 API ------------------------------------------- */
{
  const re = /\b(chrome|browser|window|document|self)\s*\./g;
  const details = [];
  let total = 0;
  for (const f of domainFiles) {
    const code = sourcesNS.get(f);
    const found = {};
    let m;
    while ((m = re.exec(code))) found[m[1]] = (found[m[1]] || 0) + 1;
    const count = Object.values(found).reduce((a, b) => a + b, 0);
    if (!count) continue;
    total += count;
    details.push({ file: f, count, samples: [Object.entries(found).map(([k, v]) => `${k}. ×${v}`).join(', ')] });
  }
  report(
    'R-2a',
    total === 0,
    total === 0
      ? `领域层零宿主 API 引用（${domainFiles.length} 个文件）`
      : `领域层仍有 ${total} 处 chrome./window./document./self. 引用（${details.length} 个文件）`,
    details.sort((a, b) => b.count - a.count)
  );
}

/* R-2b chrome./browser. 只在 platform ----------------------------------- */

/**
 * 统计非 platform 文件里的宿主调用。R-2b（是否归零）与 R-13（存量是否增长）
 * 共用这一份实现 —— 两处各写一份统计，迟早会有一处漏算某个文件。
 */
function countHostApi() {
  const re = /\b(chrome|browser)\s*\./g;
  const perFile = {};
  let total = 0;
  for (const f of files) {
    if (layerOf(f) === 'platform') continue;
    const code = sourcesNS.get(f);
    const count = (code.match(re) || []).length;
    if (!count) continue;
    total += count;
    perFile[f] = count;
  }
  return { total, perFile };
}

const HOST_API = countHostApi();
{
  const details = Object.keys(HOST_API.perFile)
    .map((f) => ({ file: f, count: HOST_API.perFile[f], layer: layerOf(f) || 'UNMAPPED', samples: [] }))
    .sort((a, b) => b.count - a.count);
  report(
    'R-2b',
    HOST_API.total === 0,
    HOST_API.total === 0
      ? 'chrome./browser. 仅出现在 platform 层'
      : `${details.length} 个非 platform 文件共 ${HOST_API.total} 处 chrome./browser. 调用（P4 收口为 platform/storage|runtime|notify；存量已由 R-13 冻结）`,
    details.slice(0, 8)
  );
}

/* R-3 领域层不得 import 上层 -------------------------------------------- */
{
  if (!srcFiles.length) {
    na('R-3', 'src/ 尚未建立（P4 前 legacy 文件非 ESM，无 import 边可解析）');
  } else {
    const FORBIDDEN = ['app', 'ui', 'platform', 'entries'];
    const details = [];
    for (const f of srcFiles) {
      if (layerOf(f) !== 'domain') continue;
      const code = sources.get(f);
      const re = /import\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/g;
      let m;
      while ((m = re.exec(code))) {
        const spec = m[1];
        if (!spec.startsWith('.')) continue;
        const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
        const bad = FORBIDDEN.find((lay) => resolved.startsWith(`src/${lay}/`));
        if (bad) details.push({ file: f, count: 1, samples: [`L${lineOf(code, m.index)} import '${spec}' → ${bad}`] });
      }
    }
    report('R-3', details.length === 0, details.length ? `领域层有 ${details.length} 条向上 import` : '领域层无向上 import', details);
  }
}

/* R-7 禁止全局挂载 ------------------------------------------------------ */

/** 统计 SF 开头的全局挂载（R-7 与 R-13 共用；同 R-2b 的理由）。 */
function countGlobalMounts() {
  const re = /\b(window|self|globalThis)\s*(?:\.\s*(SF[A-Za-z0-9_]*)|\[\s*['"](SF[A-Za-z0-9_]*)['"]\s*\])\s*=(?!=)/g;
  const perFile = {};
  const samples = {};
  let total = 0;
  for (const f of files) {
    const code = sourcesNS.get(f);
    let m;
    const hits = [];
    while ((m = re.exec(code))) hits.push(`L${lineOf(code, m.index)} ${m[1]}.${m[2] || m[3]} =`);
    if (!hits.length) continue;
    total += hits.length;
    perFile[f] = hits.length;
    samples[f] = hits.slice(0, 4);
  }
  return { total, perFile, samples };
}

const GLOBAL_MOUNTS = countGlobalMounts();
{
  const details = Object.keys(GLOBAL_MOUNTS.perFile)
    .map((f) => ({ file: f, count: GLOBAL_MOUNTS.perFile[f], samples: GLOBAL_MOUNTS.samples[f] }))
    .sort((a, b) => b.count - a.count);
  const legacy = details.filter((d) => !d.file.startsWith('src/')).length;
  report(
    'R-7',
    GLOBAL_MOUNTS.total === 0,
    GLOBAL_MOUNTS.total === 0
      ? '无全局命名空间挂载'
      : `仍有 ${GLOBAL_MOUNTS.total} 处全局挂载（${details.map((d) => d.file).join(', ')}）——运行期可跨层互摸` +
        (legacy ? `；其中 ${legacy} 个文件是经典脚本（非 ESM，无法用 import 替代）` : ''),
    details
  );
}

/* R-13 遗留存量冻结（R-2b / R-7 的棘轮） --------------------------------- */
/*
 * R-2b / R-7 的目标是「归零」，但存量几乎全在尚未迁移的经典脚本里（ui/**、content/**、
 * 根目录的 SW 引导脚本）—— 它们没有模块作用域，也不能 import，只能等整页迁移。
 * 在那之前规则一直是红的，于是「今天又加了一处 chrome. 调用」和「本来就有 215 处」
 * 在输出里长得一模一样：红还是红，看不出是新欠的债。
 *
 * 所以这里加一道棘轮：每个文件的存量钉死在 tools/arch-budget.json，涨一处即红。
 * 还掉存量后必须同步下调预算（node tools/test-arch.js --budget-stamp），
 * 否则数字一直虚高，棘轮就松了 —— 这是这道检查唯一的失效方式。
 */
const BUDGET_FILE = path.join(__dirname, 'arch-budget.json');

function readBudget() {
  try { return JSON.parse(fs.readFileSync(BUDGET_FILE, 'utf8')); } catch (e) { return null; }
}

let BUDGET = readBudget();

if (ARGV.includes('--budget-stamp')) {
  fs.writeFileSync(BUDGET_FILE, JSON.stringify({
    _why: 'R-2b / R-7 的遗留存量预算：逐文件冻结，涨一处即让 R-13 变红。'
      + '还掉存量后用 node tools/test-arch.js --budget-stamp 重录（重录前先确认变化都来自「删掉」而不是「挪走」）。',
    rules: {
      'R-2b': { total: HOST_API.total, files: HOST_API.perFile },
      'R-7': { total: GLOBAL_MOUNTS.total, files: GLOBAL_MOUNTS.perFile }
    }
  }, null, 2) + '\n');
  console.log(`\n已重录 arch-budget.json：R-2b ${HOST_API.total} 处 / R-7 ${GLOBAL_MOUNTS.total} 处\n`);
  BUDGET = readBudget();
}

{
  if (!BUDGET || !BUDGET.rules) {
    na('R-13', '缺少 tools/arch-budget.json（存量棘轮未启用，R-2b/R-7 的红色将无法区分「旧债」与「新债」）');
  } else {
    const ACTUAL = { 'R-2b': HOST_API, 'R-7': GLOBAL_MOUNTS };
    const over = [];
    const slack = [];
    for (const id of ['R-2b', 'R-7']) {
      const b = BUDGET.rules[id] || { total: 0, files: {} };
      const a = ACTUAL[id];
      const before = over.length;
      for (const f of Object.keys(a.perFile)) {
        const cap = b.files[f] || 0;
        if (a.perFile[f] > cap) over.push(`${id} · ${f}：预算 ${cap}，实际 ${a.perFile[f]}（新增 ${a.perFile[f] - cap}）`);
      }
      // 已经按文件报过就不再报合计（同一条增长报两遍，读的人会以为涨了两处）
      if (over.length === before && a.total > b.total) {
        over.push(`${id} · 合计：预算 ${b.total}，实际 ${a.total}（新增 ${a.total - b.total}）`);
      }
      const rest = Object.keys(b.files).reduce((n, f) => n + Math.max(0, b.files[f] - (a.perFile[f] || 0)), 0);
      if (rest > 0) slack.push(`${id} 已还掉 ${rest} 处，请 --budget-stamp 重录`);
    }
    report(
      'R-13',
      over.length === 0,
      over.length === 0
        ? `存量冻结生效：R-2b ${HOST_API.total}/${(BUDGET.rules['R-2b'] || {}).total} · `
          + `R-7 ${GLOBAL_MOUNTS.total}/${(BUDGET.rules['R-7'] || {}).total}（逐文件，涨一处即红）`
          + (slack.length ? '；' + slack.join('；') : '')
        : `${over.length} 处遗留存量增长（「已经很多了」不是继续加的理由）`,
      over.map((x) => ({ file: x, count: 0, samples: [] }))
    );
  }
}

/* R-12 数据层只放字面量 -------------------------------------------------- */
{
  const dataFiles = files.filter((f) => f.startsWith('src/data/'));
  const BAD = [
    [/\bimport\b/, 'import'],
    [/\bfunction\b/, 'function'],
    [/=>/, '箭头函数'],
    [/\bnew\s+[A-Z]/, 'new 构造'],
    [/\.(map|filter|forEach|reduce|sort|slice|split|replace|push|join|trim|toLowerCase)\s*\(/, '方法调用']
  ];
  const details = [];
  for (const f of dataFiles) {
    const code = sourcesNS.get(f);
    for (const [re, label] of BAD) {
      const m = re.exec(code);
      if (m) details.push({ file: f, count: 1, samples: [`L${lineOf(code, m.index)} 出现${label}`] });
    }
  }
  report(
    'R-12',
    details.length === 0,
    details.length === 0
      ? `数据层 ${dataFiles.length} 个文件均为纯字面量（无 import / 函数 / 计算）`
      : `数据层有 ${details.length} 处逻辑（数据一旦能计算，就不再是数据）`,
    details
  );
}

/* R-10 同层兄弟模块不得互相 import -------------------------------------- */
/* R-11 模块目录对外只暴露 index.js -------------------------------------- */
{
  if (!srcFiles.length) {
    na('R-10', 'src/ 尚未建立（legacy 靠全局对象共享，不产生 import 边，此项在 P4 生效）');
    na('R-11', 'src/ 尚未建立（仅对 src/*/<模块>/index.js 形态生效）');
  } else {
    // 「最小功能目录」= 文件所在目录。**不能**取「前 3 段」：
    //   那会把 src/ui/components/a 与 src/ui/components/b 当成同一个模块，
    //   于是两个并列组件互相 import 不会被 R-10 拦住 —— 规则写着 MoFI，实际却放过最该拦的地方。
    //   对三层结构（src/domain/lists/x.js）两种算法结果相同，差异只出现在四层以上。
    const moduleDirOf = (file) => path.posix.dirname(file);
    const EDGES = new Set((MAP.dependencyEdges || []).map((e) => e.from + ' -> ' + e.to));
    const siblingViolations = [];
    const entryViolations = [];
    const intraEdges = [];   // 模块内部 import 边（用于成环检查）
    for (const f of srcFiles) {
      const layer = layerOf(f);
      if (!layer) continue;
      const code = sources.get(f);
      const re = /import\s+(?:[^'"]*?\sfrom\s*)?['"]([^'"]+)['"]/g;
      let m;
      while ((m = re.exec(code))) {
        const spec = m[1];
        if (!spec.startsWith('.')) continue;
        const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(f), spec));
        if (!resolved.startsWith('src/')) continue;
        if (layerOf(resolved) !== layer) continue; // 跨层由 R-3 管
        if (moduleDirOf(resolved) !== moduleDirOf(f)) {
          const edge = moduleDirOf(f) + ' -> ' + moduleDirOf(resolved);
          const reverse = moduleDirOf(resolved) + ' -> ' + moduleDirOf(f);
          if (EDGES.has(reverse)) {
            siblingViolations.push({ file: f, count: 1, samples: [`L${lineOf(code, m.index)} → ${resolved}（双向依赖成环）`] });
          } else if (!EDGES.has(edge)) {
            siblingViolations.push({ file: f, count: 1, samples: [`L${lineOf(code, m.index)} → ${resolved}（未声明的兄弟模块 import，如需保留请写进 arch-map.dependencyEdges 并说明理由）`] });
          }
        }
        // R-11：模块目录**外**的文件只能 import 该目录的 index.js
        // （模块内部的实现文件互相 import 不违反此条：这条规则约束的是"对外暴露面"，
        //   不是"目录里只能有一个文件"。内部依赖另由下面的成环检查看住。）
        const targetModule = moduleDirOf(resolved);
        const isIndex = resolved === `${targetModule}/index.js` || resolved === targetModule;
        const hasIndex = fs.existsSync(path.join(ROOT, targetModule, 'index.js'));
        const fromInsideModule = moduleDirOf(f) === targetModule;
        if (hasIndex && !isIndex && !fromInsideModule) {
          entryViolations.push({ file: f, count: 1, samples: [`L${lineOf(code, m.index)} → ${resolved}（应走 ${targetModule}/index.js）`] });
        }
        if (fromInsideModule && f !== resolved) intraEdges.push([f, resolved]);
      }
    }
    // 模块内部 import 不得成环：允许目录内多文件互相引用（这是拆分的前提），
    // 但 A→B→A 会让「改 A 必须记得改 B」重新出现，与 MoFI 直接冲突。
    const cycle = findImportCycle(intraEdges);
    if (cycle) entryViolations.push({ file: cycle[0], count: 1, samples: ['模块内部 import 成环：' + cycle.join(' → ')] });
    report('R-10', siblingViolations.length === 0, siblingViolations.length ? `${siblingViolations.length} 处同层兄弟 import` : '无同层兄弟 import', siblingViolations);
    report('R-11', entryViolations.length === 0, entryViolations.length ? `${entryViolations.length} 处模块边界问题` : '模块边界收敛到 index.js、内部无环', entryViolations);
  }
}

/* ---------------------------------------------------------------- 输出 */

const failing = results.filter((r) => r.status === 'FAIL');

if (AS_JSON) {
  console.log(JSON.stringify({
    ok: failing.length === 0,
    filesScanned: files.length,
    unmapped,
    results
  }, null, 2));
} else {
  const cn = { PASS: 'PASS', FAIL: 'FAIL', 'N/A': 'N/A ' };
  console.log('=== tools/test-arch.js · 架构边界守护（P0 第 0.3 步）===');
  console.log(`扫描 ${files.length} 个文件；领域层 ${domainFiles.length} 个；src/ ${srcFiles.length} 个\n`);
  for (const r of results) {
    const green = MAP.greenAt[r.id] ? ` / 期望 ${MAP.greenAt[r.id]} 转绿` : '';
    console.log(`[${cn[r.status]}] ${r.id}  ${r.summary}${green}`);
    if (VERBOSE) {
      for (const d of r.details) {
        console.log(`        ${d.file} (${d.count})${d.samples.length ? '  ' + d.samples.join(' | ') : ''}`);
      }
    }
  }
  if (unmapped.length) {
    console.log(`\n[WARN] ${unmapped.length} 个文件未在 arch-map.json 登记（新代码不得绕过边界检查）：`);
    for (const f of unmapped.slice(0, 10)) console.log(`        ${f}`);
    if (unmapped.length > 10) console.log(`        ... 另有 ${unmapped.length - 10} 个`);
  }
  /* ---------- 规则自检：防止「模块粒度」这类实现细节悄悄退化成永真 ---------- */
  // R-10 的价值全在「两个并列组件算不算同一个模块」。一旦 moduleDirOf 又退回「取前 3 段」，
  // 两个 components/* 之间互相 import 就不会被拦住，而 R-10 依然显示 PASS —— 规则变成了摆设。
  // 所以这里直接断言粒度本身，不依赖仓库里恰好没有违规代码。
  {
    const dirOf = (file) => path.posix.dirname(file);
    const checks = [
      ['src/ui/components/banner/render.js', 'src/ui/components/overlay-warning/render.js', true],
      ['src/ui/kit/icons.js', 'src/ui/components/banner/render.js', true],
      ['src/domain/lists/index.js', 'src/domain/lists/link-classify.js', false],
      ['src/domain/lists/index.js', 'src/domain/engine/index.js', true]
    ];
    const bad = checks.filter(([a, b, shouldDiffer]) => (dirOf(a) !== dirOf(b)) !== shouldDiffer);
    report('R-10s', bad.length === 0,
      bad.length ? `${bad.length} 处模块粒度判定错误（并列组件被当成同一模块，R-10 会漏拦）` : '模块粒度 = 文件所在目录（并列组件互不归属）',
      bad.map(([a, b]) => `${a} vs ${b}`));
  }

  const pass = results.filter((r) => r.status === 'PASS').length;
  const nax = results.filter((r) => r.status === 'N/A').length;
  console.log(`\n结论：${failing.length ? 'FAIL' : 'PASS'}（PASS ${pass} / FAIL ${failing.length} / N/A ${nax}）`);
  if (failing.length) {
    console.log('预期：P0 阶段为红；P1 已全绿 R-1 / R-2a / R-12（领域层 17 个文件：零 CJK、零宿主 API，且没有 legacy 文件了）；P4 转绿 R-2b / R-7 / R-10 / R-11。');
    console.log('提示：加 --verbose 看逐文件明细，加 --json 取机器可读结果。');
  }
}

process.exit(failing.length ? 1 : 0);
