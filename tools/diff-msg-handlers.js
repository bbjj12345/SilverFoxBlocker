#!/usr/bin/env node
'use strict';
/**
 * tools/diff-msg-handlers.js —— 5.12 消息处理组搬运的差分验证（第 1 组：dl-blacklist）
 *
 * 消息分支是「页面 / 设置页唯一的对外接口」，搬错一个字段的后果不是报错，而是**静默不回话**
 *   （设置页点了按钮永远转圈）或**回错形状**（列表页渲染空表格）。所以这一组同样要差分。
 *
 * 做法：旧的四段 `if (msg.type === 'sf-dl-bl-*')` 从 .bak 原文切出执行；
 *   新侧调 src/app/handlers/dl-blacklist.js 的工厂。
 *   两侧喂同一个 store 桩与 sendResponse，比对：
 *     ① 返回值（是否保持通道 —— 决定设置页会不会一直转圈）；
 *     ② sendResponse 的参数（页面拿到的形状）；
 *     ③ store 收到的参数（删除时有没有做小写归一）。
 *
 * 用法：node tools/diff-msg-handlers.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BAK = fs.readFileSync(path.join(ROOT, '.bak', '20261202_1230_step5_12_msgschema', 'background.js'), 'utf8')
  .replace(/\r\n/g, '\n');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const j = (x) => JSON.stringify(x);

/* ---------------------------------------------------------------- 旧实现（原文切片） */

const OLD_START = BAK.indexOf("  if (msg.type === 'sf-dl-blacklist') {");
const OLD_END_MARK = "  if (msg.type === 'sf-domain-age') {";
const OLD_END = BAK.indexOf(OLD_END_MARK, OLD_START);
if (OLD_START < 0 || OLD_END <= OLD_START) { console.error('旧片段定位失败'); process.exit(1); }
const OLD_SRC = BAK.slice(OLD_START, OLD_END);
if ((OLD_SRC.match(/msg\.type === 'sf-dl-bl/g) || []).length !== 4) {
  console.error('切出的旧片段不是四条'); process.exit(1);
}

/**
 * 旧侧：四段是独立的 if，每条命中后 `return true` —— 直接包成一个函数，
 * 返回值就是 router 看到的返回值；sendResponse 作为形参传入，不依赖 context 属性同步。
 */
function makeOldRunner(store) {
  const src = '(function (msg, sendResponse) {\n' + OLD_SRC + '\n  return false;\n})';
  const ctx = { console, JSON, Object, String, Promise, DL_BL: { store: store } };
  ctx.self = ctx;
  const c = vm.createContext(ctx);
  vm.runInContext('globalThis.__fn = ' + src + ';', c);
  return function (msg) {
    const responses = [];
    const returned = c.__fn(msg, function (x) { responses.push(x); });
    return { responses: responses, returned: returned };
  };
}

/* ---------------------------------------------------------------- store 桩 */

/** 每个用例一份，记录收到的参数；fail* 用来验「失败分支也回话」 */
function makeStore(opts) {
  const o = opts || {};
  const calls = [];
  const settle = (name, value) => {
    calls.push([name, value]);
    return o.fail && o.fail.indexOf(name) !== -1
      ? Promise.reject(new Error('boom'))
      : Promise.resolve(value);
  };
  return {
    calls: calls,
    domains: function () { calls.push(['domains', null]); return settle('domains', ['a.cn', 'b.cn']); },
    entries: function () {
      calls.push(['entries', null]);
      return settle('entries', [{ domain: 'a.cn', hits: 2 }]);
    },
    remove: function (d) { calls.push(['remove', null]); return settle('remove_' + d, []); },
    clear: function () { calls.push(['clear', null]); return settle('clear', []); }
  };
}

const norm = (list) => list.map((x) => x[0]);

/* ---------------------------------------------------------------- 用例 */

const CASES = [
  ['sf-dl-blacklist 成功', { type: 'sf-dl-blacklist' }, {}],
  ['sf-dl-blacklist 失败', { type: 'sf-dl-blacklist' }, { fail: ['domains'] }],
  ['sf-dl-bl-list 成功', { type: 'sf-dl-bl-list' }, {}],
  ['sf-dl-bl-list 失败', { type: 'sf-dl-bl-list' }, { fail: ['entries'] }],
  ['sf-dl-bl-remove 大小写归一', { type: 'sf-dl-bl-remove', domain: 'A.Example.CN' }, {}],
  ['sf-dl-bl-remove 失败', { type: 'sf-dl-bl-remove', domain: 'x.cn' }, { fail: ['remove_x.cn'] }],
  ['sf-dl-bl-remove 空域名', { type: 'sf-dl-bl-remove', domain: '' }, {}],
  ['sf-dl-bl-clear 成功', { type: 'sf-dl-bl-clear' }, {}],
  ['sf-dl-bl-clear 失败', { type: 'sf-dl-bl-clear' }, { fail: ['clear'] }],
  ['非本组消息 → 不认领', { type: 'sf-gesture' }, {}],
  ['空消息 → 不认领', {}, {}]
];

(async () => {
  for (const [label, msg, opts] of CASES) {
    const oldStore = makeStore(opts);
    const newStore = makeStore(opts);
    const oldFn = makeOldRunner(oldStore);
    const newFn = BG.HANDLERS.createDlBlacklistHandler({ store: newStore });

    const a = oldFn(msg);
    const bResp = [];
    const bReturned = newFn(msg, {}, function (x) { bResp.push(x); });

    await new Promise((r) => setTimeout(r, 10));   // 让 .then/.catch 落地

    // 返回值：true = 保持通道；false/undefined = 不认领
    t('返回值一致 · ' + label, (a.returned === true) === (bReturned === true),
      'old=' + j(a.returned) + ' new=' + j(bReturned));

    t('回话内容一致 · ' + label, j(a.responses) === j(bResp),
      'old=' + j(a.responses) + ' new=' + j(bResp));

    t('store 调用一致 · ' + label, j(norm(oldStore.calls)) === j(norm(newStore.calls)),
      'old=' + j(norm(oldStore.calls)) + ' new=' + j(norm(newStore.calls)));
  }

  /* ---------- 非空护栏：必须真的覆盖到「成功回话」「失败回话」「不回话」三种 ---------- */
  {
    const shapes = [];
    for (const [, msg, opts] of CASES) {
      const store = makeStore(opts);
      const fn = BG.HANDLERS.createDlBlacklistHandler({ store: store });
      const resp = [];
      fn(msg, {}, function (x) { resp.push(x); });
      await new Promise((r) => setTimeout(r, 10));
      shapes.push(j(resp));
    }
    t('护栏：出现过成功回话', shapes.some((s) => s.indexOf('"domains"') !== -1 || s.indexOf('"items"') !== -1), j(shapes).slice(0, 160));
    t('护栏：出现过失败回话（空数组 / ok:false）',
      shapes.indexOf('[{"domains":[]}]') !== -1 || shapes.indexOf('[{"items":[]}]') !== -1 || shapes.indexOf('[{"ok":false}]') !== -1,
      j(shapes).slice(0, 200));
    t('护栏：出现过完全不回话（非本组消息）', shapes.indexOf('[]') !== -1, j(shapes).slice(0, 200));
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
