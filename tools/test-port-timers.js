#!/usr/bin/env node
/**
 * tools/test-port-timers.js —— 「宿主定时器当端口注入」的回归（5.30）
 *
 * 背景（一条 bug 打穿了两个功能）：
 *   四个本地名单源与 lockdown 都用 `e.setTimeout(...)` / `env.setTimeout(...)` 这种
 *   **方法调用**，而注入方写的是裸的 `setTimeout: setTimeout`。Chrome 把 setTimeout 挂在
 *   WindowOrWorkerGlobalScope 上，收到普通对象当 this 就抛 `TypeError: Illegal invocation`：
 *     · 五个本地名单（OpenPhish / PhishDestroy / HaGeZi / uBlock / Dandelion）全源失败；
 *     · lockdown.engage() 在 2.5s 补扫那行抛错 → 同一分支后面的 showWarning() 再没被调用
 *       → 判危页面只剩「下载入口被灰化」，看不到拦截浮层。
 *
 * 这个测试盯三件事：
 *   A. 失败模式本身（裸注入 + 方法调用 = Illegal invocation）—— 说明为什么要包；
 *   B. 包一层之后，真实源能正常抓取并落盘（端到端）；
 *   C. 静态棘轮：src/ 与 background.js 里不得再出现裸定时器注入。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}

/* 与浏览器同语义的「this 敏感」定时器：this 不是全局/undefined 就抛 Illegal invocation。
   （无头 Edge 实测：`({setTimeout}).setTimeout(fn,0)` 抛，`const f=setTimeout; f(fn,0)` 不抛。） */
const realSetTimeout = global.setTimeout;
const realClearTimeout = global.clearTimeout;
function strictSetTimeout(fn, ms) {
  if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
  return realSetTimeout(fn, ms);
}
function strictClearTimeout(id) {
  if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
  return realClearTimeout(id);
}
/* 注入用的包装：端口上放它，this 被忽略 */
const portTimeout = function (fn, ms) { return realSetTimeout(fn, ms); };
const portClearTimeout = function (id) { return realClearTimeout(id); };

(async function main() {
  /* ---------------------------------------------------------------- A. 失败模式 */
  {
    const envRaw = { setTimeout: strictSetTimeout, clearTimeout: strictClearTimeout };
    let msg = '';
    try { envRaw.setTimeout(function () {}, 0); } catch (e) { msg = String(e.message); }
    t('[A] 裸注入 + 方法调用 ⇒ Illegal invocation（这就是 5.29 及之前的状态）',
      /Illegal invocation/.test(msg), msg || '没有抛错');

    let msg2 = '';
    const envWrapped = { setTimeout: portTimeout, clearTimeout: portClearTimeout };
    try { envWrapped.setTimeout(function () {}, 0); } catch (e) { msg2 = String(e.message); }
    t('[A] 包一层之后，方法调用不再抛错', msg2 === '', msg2);
  }

  /* ---------------------------------------------------------------- B. 真实源端到端 */
  {
    const { createOpenPhish } = await import(pathToFileURL(path.join(ROOT, 'src/app/intel/sources/openphish.js')).href);

    const FEED = 'https://a.example/\nhttps://b.example/path\n';

    function mkEnv(timers) {
      const written = [];
      return {
        written,
        env: Object.assign({
          storage: {
            local: {
              get: (def, cb) => cb({}),
              set: (obj, cb) => { written.push(obj); if (cb) cb(); }
            }
          },
          idb: null,
          fetch: async () => ({ ok: true, status: 200, text: async () => FEED }),
          AbortController: global.AbortController,
          TextDecoder: global.TextDecoder,
          now: () => 1700000000000,
          getSettings: async () => ({ openphish: { enabled: true } }),
          broadcast: () => {},
          t: (zh, en) => en
        }, timers)
      };
    }

    // B1：包装后的端口 —— 应当抓取成功
    {
      const { env, written } = mkEnv({ setTimeout: portTimeout, clearTimeout: portClearTimeout });
      const src = createOpenPhish(env);
      const r = await src.update(true);
      t('[B] 包装定时器：名单更新成功', !!(r && r.ok !== false), JSON.stringify(r));
      t('[B] 包装定时器：域名已落盘', written.length > 0, 'written=' + written.length);
    }

    // B2：裸端口 —— 必须复现「Illegal invocation」，且**不是**网络错误
    {
      const { env } = mkEnv({ setTimeout: strictSetTimeout, clearTimeout: strictClearTimeout });
      const src = createOpenPhish(env);
      const r = await src.update(true);
      const blob = JSON.stringify(r);
      t('[B] 裸定时器：失败原因是 Illegal invocation（不是网络问题）',
        r && r.ok === false && /Illegal invocation/.test(blob), blob.slice(0, 200));
    }
  }

  /* ---------------------------------------------------------------- C. 静态棘轮 */
  {
    const targets = ['background.js'];
    (function walk(dir) {
      for (const name of fs.readdirSync(dir)) {
        const p = path.join(dir, name);
        const st = fs.statSync(p);
        if (st.isDirectory()) walk(p);
        else if (name.endsWith('.js')) targets.push(path.relative(ROOT, p).replace(/\\/g, '/'));
      }
    })(path.join(ROOT, 'src'));

    const bad = [];
    for (const rel of targets) {
      const text = read(rel);
      const lines = text.split(/\r?\n/);
      lines.forEach((line, i) => {
        // 只看「端口注入」的写法：`setTimeout: setTimeout` / `clearTimeout: clearTimeout`
        if (/(^|[\s{,])(set|clear)(Timeout|Interval)\s*:\s*\1?\2\3/.test(line) ||
            /^(set|clear)(Timeout|Interval)\s*:\s*(set|clear)(Timeout|Interval),?$/.test(line.trim())) {
          bad.push(rel + ':' + (i + 1) + '  ' + line.trim());
        }
      });
    }
    t('[C] src/ 与 background.js 里没有裸定时器注入（必须是包装函数）',
      bad.length === 0, bad.join(' | '));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail === 0 ? 0 : 1);
})().catch((e) => {
  console.log('异常：' + (e && e.stack || e));
  process.exit(1);
});
