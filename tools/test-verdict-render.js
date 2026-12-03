#!/usr/bin/env node
/**
 * tools/test-verdict-render.js —— 切语言「画哪个视图」的判定（5.31）
 *
 * 跑法：node tools/test-verdict-render.js（不需要 jsdom）
 *
 * 背景：切语言从「重跑分析」改成「render(lastResult)」之后，
 *   「这份结论该画什么」变成一条**纯判断**，一旦写错，用户看到的是
 *   已放行的站点突然又弹浮层 / 点了「继续访问」之后浮层又冒出来。
 *   所以把它单独测：等级 × 用户已做的决定 → 该调哪个视图。
 *
 * 另一段是 narrate 的 @pick：内容脚本自己追加的四条依据
 *   现在存的是「二选一」的事实码，切语言要能跟着变。
 */
'use strict';

const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
function t(name, ok, extra) {
  if (ok) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

(async function () {
  const { createVerdictRender } = await import(pathToFileURL(path.join(ROOT, 'src/app/content/verdict-render/index.js')).href);

  function mk(flags) {
    const calls = [];
    const api = createVerdictRender({
      isUnblocked: () => !!flags.unblocked,
      isRevoked: () => !!flags.revoked,
      isAcknowledged: () => !!flags.ack,
      showDanger: (r) => calls.push(['danger', r && r.score]),
      showBanner: (r) => calls.push(['banner', r && r.score]),
      showHint: (r) => calls.push(['hint', r && r.score])
    });
    return { api: api, calls: calls };
  }

  const danger = { analyzed: true, level: 'danger', score: 88 };
  const warn = { analyzed: true, level: 'warn', score: 50 };
  const safe = { analyzed: true, level: 'safe', score: 10 };

  {
    const a = mk({});
    t('[1] danger → 拦截浮层', a.api.render(danger) === 'danger' && a.calls[0][0] === 'danger');
  }
  {
    const a = mk({ ack: true });
    t('[2] danger + 已点「继续访问」→ 只画横幅（不能再弹浮层）',
      a.api.render(danger) === 'banner' && a.calls.length === 1 && a.calls[0][0] === 'banner');
  }
  {
    const a = mk({});
    t('[3] warn → 温和提示', a.api.render(warn) === 'hint' && a.calls[0][0] === 'hint');
  }
  {
    const a = mk({});
    t('[4] safe → 什么都不画', a.api.render(safe) === 'none' && a.calls.length === 0);
  }
  {
    const a = mk({ unblocked: true });
    t('[5] 用户已完全放行 → 什么都不画（否则等于把放行撤销了）',
      a.api.render(danger) === 'none' && a.calls.length === 0);
  }
  {
    const a = mk({ revoked: true });
    t('[6] 结论被云端官网库推翻 → 什么都不画',
      a.api.render(danger) === 'none' && a.calls.length === 0);
  }
  {
    const a = mk({});
    t('[7] 没分析过 → 什么都不画', a.api.render({ analyzed: false }) === 'none' && a.calls.length === 0);
    t('[8] 本页被停用 → 什么都不画', a.api.render({ analyzed: true, disabled: true }) === 'none' && a.calls.length === 0);
    t('[9] 传空也不抛', a.api.render(null) === 'none' && a.api.render(undefined) === 'none');
  }
  {
    // 已放行优先级高于「已确认继续」：两者同时为真时也不能画
    const a = mk({ unblocked: true, ack: true });
    t('[10] 已放行 + 已确认继续 → 仍然什么都不画', a.api.render(danger) === 'none' && a.calls.length === 0);
  }

  /* ---------------------------------------------------------------- @pick */
  {
    const { narrate } = await import(pathToFileURL(path.join(ROOT, 'src/i18n/narrate.js')).href);
    const { M } = await import(pathToFileURL(path.join(ROOT, 'src/i18n/message.js')).href);
    const msg = M('@pick', { zh: '域名级联动（可疑）', en: 'Domain-level link (suspicious)' });
    t('[11] @pick 英文取 en', narrate(msg, 'en_US', {}) === 'Domain-level link (suspicious)', narrate(msg, 'en_US', {}));
    t('[12] @pick 中文取 zh', narrate(msg, 'zh_CN', {}) === '域名级联动（可疑）', narrate(msg, 'zh_CN', {}));
    t('[13] @pick 缺 en 时退空串而不是 undefined',
      narrate(M('@pick', { zh: '只有中文' }), 'en_US', {}) === '', narrate(M('@pick', { zh: '只有中文' }), 'en_US', {}));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.log('异常：' + (e && e.stack || e));
  process.exit(1);
});
