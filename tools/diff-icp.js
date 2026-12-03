#!/usr/bin/env node
'use strict';
/**
 * tools/diff-icp.js —— 5.9 ICP 核验域搬迁的差分验证
 *
 * 目的：新实现（src/domain/icp + src/app/icp）与旧实现（background.js 的 ICP_PROVIDERS /
 *   _icpAcquire / _icpCache* / queryIcp）在**同一组 fetch 应答**下必须给出同一个结论、
 *   并对同一个源发出同样数量的请求。
 *
 * 为什么不能只靠 test-icp-query.js：那个测试断言的是「我们认为正确的行为」，
 *   搬错实现时它可能恰好也过（比如两边都把 404 当换源）；差分测的是「完全一样」，
 *   包括请求序列 —— 这才能抓住「多披露一次域名」「白耗一个 apihz 令牌」这类隐私/配额回归。
 *
 * 做法：旧侧按行号从 .bak 原文切出（2544-2787 行），逐字执行；新侧从 bg bundle 装配。
 *   每个场景重建两侧（清空缓存与令牌窗口），喂同一组桩，比对返回值与请求 URL 序列。
 *
 * 用法：node tools/diff-icp.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261202_0035_step5_9_icp_stats', 'background.js');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

/* ---------------------------------------------------------------- 旧侧源码 */

const lines = fs.readFileSync(BAK, 'utf8').split('\n');
const block = lines.slice(2543, 2787);   // 第 2544~2787 行：缓存/限流/供应商表/queryIcp
if (!/^\s*const _icpCache = new Map\(\);/.test(block[0])) {
  console.error('切出的旧实现起点不对：' + block[0]); process.exit(1);
}
if (!/^\s*\}\s*$/.test(block[block.length - 1])) {
  console.error('切出的旧实现终点不对：' + block[block.length - 1]); process.exit(1);
}
const OLD_SRC = block.join('\n') + '\n;globalThis.__q = queryIcp;';

function makeOld(fetchImpl) {
  const ctx = {
    console, JSON, Promise, AbortController, URL, Date, Math,
    setTimeout, clearTimeout, encodeURIComponent,
    fetch: fetchImpl,
    __calls: []
  };
  ctx.self = ctx;
  const context = vm.createContext(ctx);
  vm.runInContext(OLD_SRC, context, { filename: 'background.js#icp' });
  return { ctx: ctx, query: ctx.__q };
}

/* ---------------------------------------------------------------- 新侧 */

function makeNew(fetchImpl) {
  const calls = [];
  const q = BG.ICP.createIcpQuery({
    providers: BG.ICP_PURE.ICP_PROVIDERS,
    cache: BG.ICP.createIcpCache({
      now: () => Date.now(),
      isFresh: BG.ICP_PURE.isFresh,
      evictionKey: BG.ICP_PURE.evictionKey,
      okTtl: BG.ICP_PURE.ICP_TTL_OK,
      failTtl: BG.ICP_PURE.ICP_TTL_FAIL,
      max: BG.ICP_PURE.ICP_CACHE_MAX
    }),
    limiter: BG.ICP.createIcpRateLimiter({ now: () => Date.now(), admit: BG.ICP_PURE.admit }),
    fetch: (url, opt) => { calls.push(url); return fetchImpl(url, opt); },
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    createAbort: () => new AbortController()
  });
  return { calls: calls, query: (d) => q.query(d) };
}

/* ---------------------------------------------------------------- 桩 */

const resp = (status, body) => () => Promise.resolve({
  ok: status >= 200 && status < 300,
  status: status,
  text: () => Promise.resolve(typeof body === 'string' ? body : JSON.stringify(body))
});

// 只按 URL 里的源名匹配；记录调用顺序由外层收集
function router(map, calls) {
  return (url, opt) => {
    calls.push(url);
    const k = Object.keys(map).find((x) => url.indexOf(x) !== -1);
    if (!k) return Promise.reject(new Error('unexpected url ' + url));
    return map[k](opt && opt.signal);
  };
}

/* ---------------------------------------------------------------- 场景 */

const SCENARIOS = [
  {
    name: 'uapis 404 + NOT_FOUND → 已查询且无记录，不打第二源',
    domain: 'a.example.cn',
    map: {
      uapis: resp(404, { code: 'NOT_FOUND', message: 'No ICP record found for this domain.' }),
      apihz: resp(200, { code: 400, msg: '查询失败或没有备案。' })
    }
  },
  {
    name: 'uapis 404 + 参数错误 → 换源',
    domain: 'b.example.cn',
    map: {
      uapis: resp(404, { code: 'INVALID_PARAM', message: 'domain required' }),
      apihz: resp(200, { code: 400, msg: '查询失败或没有备案。' })
    }
  },
  {
    name: 'uapis 200 + 备案号 → hasIcp:true',
    domain: 'c.example.cn',
    map: { uapis: resp(200, { code: 200, serviceLicence: '京ICP备2024000001号', unitName: '某公司' }) }
  },
  {
    name: '两源都失败 → queried:false',
    domain: 'd.example.cn',
    map: { uapis: resp(500, 'oops'), apihz: resp(502, '<html>502</html>') }
  },
  {
    name: 'uapis 500 + apihz 限流 → 不能当无记录',
    domain: 'e.example.cn',
    map: {
      uapis: resp(500, 'oops'),
      apihz: resp(200, { code: 400, s: 19, max: 329, now: 344, msg: '调用频次过快，请19秒后再试，或购买钻石会员！' })
    }
  },
  {
    name: 'apihz 明确无记录',
    domain: 'f.example.cn',
    map: { uapis: resp(500, 'oops'), apihz: resp(200, { code: 400, msg: '查询失败或没有备案。' }) }
  },
  {
    name: 'uapis 结构不认识 → 换源',
    domain: 'g.example.cn',
    map: {
      uapis: resp(200, { code: 200, data: null }),
      apihz: resp(200, { code: 400, msg: '查询失败或没有备案。' })
    }
  },
  {
    name: 'apihz 第二种无记录形状（200 + type/icp 查询失败）',
    domain: 'h.example.cn',
    map: {
      uapis: resp(500, 'oops'),
      apihz: resp(200, { code: 200, td: '2-1', type: '查询失败', icp: '查询失败', unit: '查询失败', domain: '查询失败', time: '查询失败' })
    }
  },
  {
    name: 'uapis 200 + 「查询失败」占位 → 明确无记录',
    domain: 'i.example.cn',
    map: { uapis: resp(200, { code: 200, serviceLicence: '查询失败', unitName: '查询失败' }) }
  },
  {
    name: 'uapis 非 JSON（改版返回 HTML）→ 换源',
    domain: 'j.example.cn',
    map: { uapis: resp(200, '<html>maintenance</html>'), apihz: resp(200, { code: 400, msg: '查询失败或没有备案。' }) }
  },
  {
    name: '空域名 → 直接 queried:false（不发任何请求）',
    domain: '',
    map: {}
  },
  {
    name: 'apihz 命中有备案（uapis 先失败）',
    domain: 'k.example.cn',
    map: {
      uapis: resp(500, 'oops'),
      apihz: resp(200, { code: 200, icp: '蜀ICP备2024000002号', unit: '某单位' })
    }
  },
  {
    name: 'apihz 的 icp 是「查询失败」但 type 不是 → 没答案（不能当无记录）',
    domain: 'l.example.cn',
    map: {
      uapis: resp(500, 'oops'),
      apihz: resp(200, { code: 200, type: '成功', icp: '查询失败', unit: '查询失败' })
    }
  }
];

(async () => {
  for (const sc of SCENARIOS) {
    const oldCalls = [], newCalls = [];
    const oldSide = makeOld(router(sc.map, oldCalls));
    const newSide = makeNew(router(sc.map, newCalls));

    const a = await oldSide.query(sc.domain);
    const b = await newSide.query(sc.domain);

    // 等对冲/超时的定时器收尾（旧侧 apihz 的 400ms 推迟会让"该不该发请求"延后暴露）
    await new Promise((r) => setTimeout(r, 700));

    const ja = JSON.stringify(a);
    const jb = JSON.stringify(b);
    t('结论一致：' + sc.name, ja === jb, ja === jb ? '' : 'old=' + ja + ' new=' + jb);

    const seq = (list) => list.map((u) => (u.indexOf('uapis') !== -1 ? 'uapis' : 'apihz')).join('>');
    t('请求序列一致：' + sc.name, seq(oldCalls) === seq(newCalls), 'old=' + seq(oldCalls) + ' new=' + seq(newCalls));
  }

  // 非空护栏：上面的场景必须真的覆盖到「两个源都发」「只发首源」「一个都不发」三种形态
  {
    const allSent = [];
    for (const sc of SCENARIOS) {
      const c = [];
      const s = makeOld(router(sc.map, c));
      await s.query(sc.domain);
      await new Promise((r) => setTimeout(r, 700));
      allSent.push(c.length);
    }
    t('护栏：存在「只发首源」的场景', allSent.indexOf(1) !== -1, JSON.stringify(allSent));
    t('护栏：存在「发两个源」的场景', allSent.indexOf(2) !== -1, JSON.stringify(allSent));
    t('护栏：存在「一个都不发」的场景（空域名）', allSent.indexOf(0) !== -1, JSON.stringify(allSent));
  }

  console.log('\n' + pass + ' passed, ' + fail + ' failed');
  process.exit(fail ? 1 : 0);
})();
