// diff-foxapi.js —— 5.28 银狐防护云端名单（FoxAPI）查询编排外移的差分测试
//
// 旧实现：从 .bak 里**原文切出** background.js 的 813-896 行（那段自带常量与闭包状态）。
// 新实现：src/app/intel/foxapi.js（createFoxApi 工厂，状态在工厂实例里）。
//
// 比的是「返回值逐字段 + 请求序列 + 缓存状态」：这条链路最容易的回归是
//   · 失败被缓存 → 10 分钟内一直拿到错的结论（评分凭空少 45 分或凭空多 45 分）；
//   · 开关判早了/判晚了 → 关掉还发请求（白耗对方额度）；
//   · Key 解密失败没兜住 → 带空 Key 打过去，服务端 401 被当成 auth 而不是 no_key。
// 以上全部不报错，只会静默失效。
//
// 为了让「限流」可测：沙箱里把旧实现的 FOXAPI_MIN_INTERVAL 改成 0（否则每个用例都要等 1 秒），
//   限流本身单独用新实现 + 假时钟验证，并附静态断言确认**实现里的常量仍是 1000**。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_1011_step5_28_foxapi', 'background.js');
const OLD_FROM = 813, OLD_TO = 896;
const NEW_MOD = path.join(ROOT, 'src', 'app', 'intel', 'foxapi.js');
const DOM_MOD = path.join(ROOT, 'src', 'domain', 'intel', 'fox-lookup.js');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  → ' + extra)); }
}
const j = (v) => JSON.stringify(v === undefined ? '__undef__' : v);

const OLD = (function () {
  const lines = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  let body = lines.slice(OLD_FROM - 1, OLD_TO).join('\n');
  // 切片首行是那段的分节注释，真正的第一行代码是 const FOXAPI_ENDPOINT
  if (!/^\/\/ ===== 银狐防护云端名单/.test(body.trim())) throw new Error('切片首行不是 FoxAPI 分节');
  if (!/const FOXAPI_ENDPOINT/.test(body)) throw new Error('切片不含 FoxAPI 常量');
  if (!/function foxApiLookup\(host\)/.test(body)) throw new Error('切片不含 foxApiLookup');
  // 见文件头：限流用例要能跑，旧实现的 1 秒间隔在沙箱里置 0
  body = body.replace(/FOXAPI_MIN_INTERVAL\s*=\s*1000/, 'FOXAPI_MIN_INTERVAL = 0');
  return body;
})();

/* ---------------------------------------------------------------- 假时钟 */

function mkClock() {
  // 从 1e9 起算：真环境 Date.now() 是 1.7e12，TTL 初值 0 不会挡住第一次
  let now = 1e9, seq = 1;
  const q = new Map();
  return {
    now: () => now,
    setT(fn, ms) { const id = seq++; q.set(id, { at: now + (ms || 0), fn }); return id; },
    clearT(id) { q.delete(id); },
    /** 推进到 target，按到期顺序执行；返回执行了几个 */
    advance(ms) {
      const target = now + ms;
      let ran = 0;
      for (;;) {
        let best = null, bestId = 0;
        for (const [id, e] of q) {
          if (e.at <= target && (!best || e.at < best.at)) { best = e; bestId = id; }
        }
        if (!best) break;
        now = best.at;
        q.delete(bestId);
        best.fn();
        ran++;
      }
      now = target;
      return ran;
    },
    pending: () => q.size
  };
}

/* ---------------------------------------------------------------- 假网络 */

/**
 * behavior:
 *   { status, ok, json }      —— 正常响应
 *   'json-throw'              —— res.json() 抛
 *   'net'                     —— fetch 直接 reject（网络错）
 *   'abort'                   —— 挂住直到 signal.abort（测超时）
 */
function mkFetch(behavior, calls, clock) {
  return function (url, opt) {
    calls.push({ url: url, auth: (opt && opt.headers && opt.headers['Authorization']) || '', at: clock.now() });
    if (behavior === 'net') return Promise.reject(new TypeError('Failed to fetch'));
    if (behavior === 'abort') {
      return new Promise(function (resolve, reject) {
        const sig = opt && opt.signal;
        if (!sig) return;                       // 没有 signal 就永远挂住（旧实现无 AbortController 时也这样）
        sig.addEventListener('abort', function () {
          const e = new Error('The user aborted a request.');
          e.name = 'AbortError';
          reject(e);
        });
      });
    }
    if (behavior === 'json-throw') {
      return Promise.resolve({ status: 200, ok: true, json: function () { return Promise.reject(new Error('bad json')); } });
    }
    const b = behavior || {};
    return Promise.resolve({
      status: b.status === undefined ? 200 : b.status,
      ok: b.ok === undefined ? true : b.ok,
      json: function () { return Promise.resolve(b.json === undefined ? { official: true, matched: 'x', source: 's' } : b.json); }
    });
  };
}

/* ---------------------------------------------------------------- 旧侧 */

const SETTINGS_ON = { threatIntel: { enabled: true, providers: { foxapi: { enabled: true, apiKey: 'plain-key' } } } };

function bootOld(sc) {
  sc = sc || {};
  const clock = sc.clock || mkClock();
  const calls = [];
  const ctx = vm.createContext({
    getSettings: async function () { return sc.settings === undefined ? SETTINGS_ON : sc.settings; },
    sfLooksEncrypted: ('looksEncrypted' in sc) ? sc.looksEncrypted : function (k) { return /^enc:/.test(k); },
    sfDecryptKey: ('decryptKey' in sc) ? sc.decryptKey : function (k) { return Promise.resolve(String(k).replace(/^enc:/, '')); },
    fetch: sc.fetch || mkFetch(sc.behavior, calls, clock),
    Date: { now: function () { return clock.now(); } },
    setTimeout: clock.setT,
    clearTimeout: clock.clearT,
    AbortController: AbortController,
    Promise: Promise,
    Map: Map,
    String: String,
    encodeURIComponent: encodeURIComponent
  });
  vm.runInContext(OLD + '\nthis.__api = { lookup: foxApiLookup };', ctx);
  return { lookup: ctx.__api.lookup, calls, clock };
}

/* ---------------------------------------------------------------- 新侧 */

async function bootNew(sc) {
  sc = sc || {};
  const mod = await import(pathToFileURL(NEW_MOD).href);
  const clock = sc.clock || mkClock();
  const calls = [];
  const api = mod.createFoxApi({
    fetch: sc.fetch || mkFetch(sc.behavior, calls, clock),
    getSettings: async function () { return sc.settings === undefined ? SETTINGS_ON : sc.settings; },
    looksEncrypted: ('looksEncrypted' in sc) ? sc.looksEncrypted : function (k) { return /^enc:/.test(k); },
    decryptKey: ('decryptKey' in sc) ? sc.decryptKey : function (k) { return Promise.resolve(String(k).replace(/^enc:/, '')); },
    now: function () { return clock.now(); },
    setTimeout: clock.setT,
    clearTimeout: clock.clearT,
    AbortController: AbortController,
    endpoint: 'https://api.silverfoxguard.dpdns.org/v1/domain/lookup',
    minInterval: sc.minInterval === undefined ? 0 : sc.minInterval,
    cacheTtl: 10 * 60 * 1000,
    timeout: 8000,
    maxCache: sc.maxCache || 500
  });
  return { api: api, calls: calls, clock: clock };
}

/* ---------------------------------------------------------------- 用例 */

const tick = () => new Promise(function (r) { setTimeout(r, 0); });

(async function main() {
  console.log('=== diff-foxapi.js · 5.28 FoxAPI 查询编排外移 ===\n');

  const CASES = [
    { name: '正常命中（official=true）', behavior: { json: { official: true, matched: 'silverfox', source: 'cloud' } } },
    { name: '正常未命中（official=false）', behavior: { json: { official: false } } },
    { name: '格式错：official 是字符串', behavior: { json: { official: 'true' } } },
    { name: '格式错：body 是空对象', behavior: { json: {} } },
    { name: '格式错：body 是 null', behavior: { json: null } },
    { name: 'HTTP 401', behavior: { status: 401, ok: false, json: {} } },
    { name: 'HTTP 403', behavior: { status: 403, ok: false, json: {} } },
    { name: 'HTTP 429', behavior: { status: 429, ok: false, json: {} } },
    { name: 'HTTP 500', behavior: { status: 500, ok: false, json: {} } },
    { name: 'json() 抛错', behavior: 'json-throw' },
    { name: '网络层失败', behavior: 'net' },
    { name: '超时（abort）', behavior: 'abort' }
  ];

  /* ---------- A. 单一查询：返回值 + 请求序列 ---------- */
  for (const c of CASES) {
    const o = bootOld({ behavior: c.behavior });
    const n = await bootNew({ behavior: c.behavior });
    const po = o.lookup('Example.COM ');
    const pn = n.api.lookup('Example.COM ');
    if (c.behavior === 'abort') {
      /* 必须先让 getSettings / 队列的微任务跑完 —— 超时定时器是在 request() 里才注册的，
         此时立刻 advance 会「推进了个空」，之后定时器再注册就没人推了（用例会挂住）。 */
      await tick(); await tick(); await tick();
      o.clock.advance(8000); n.clock.advance(8000);
      await tick(); await tick();
    }
    const ro = await po, rn = await pn;
    t('[A] ' + c.name + ' → ' + (ro.reason || ('official=' + ro.official)),
      j(ro) === j(rn), '旧=' + j(ro) + ' 新=' + j(rn));
    t('[A] ' + c.name + '：请求序列一致（URL 里的域名已小写去空格 / Authorization 头）',
      j(o.calls) === j(n.calls), '旧=' + j(o.calls) + ' 新=' + j(n.calls));
  }

  /* ---------- B. 开关与 Key ---------- */
  {
    const cases = [
      { name: '总开关关', settings: { threatIntel: { enabled: false, providers: { foxapi: { enabled: true, apiKey: 'k' } } } } },
      { name: '本项关', settings: { threatIntel: { enabled: true, providers: { foxapi: { enabled: false, apiKey: 'k' } } } } },
      { name: '没有 threatIntel', settings: {} },
      { name: '没有 Key', settings: { threatIntel: { enabled: true, providers: { foxapi: { enabled: true } } } } }
    ];
    for (const c of cases) {
      const o = bootOld({ settings: c.settings });
      const n = await bootNew({ settings: c.settings });
      const ro = await o.lookup('a.test'), rn = await n.api.lookup('a.test');
      t('[B] ' + c.name + ' → ' + (ro.reason || 'ok'),
        j(ro) === j(rn), '旧=' + j(ro) + ' 新=' + j(rn));
      t('[B] ' + c.name + '：一次请求都不发', o.calls.length === 0 && n.calls.length === 0,
        '旧=' + o.calls.length + ' 新=' + n.calls.length);
    }
  }

  /* ---------- C. 密文 Key ---------- */
  {
    const encSettings = { threatIntel: { enabled: true, providers: { foxapi: { enabled: true, apiKey: 'enc:SECRET' } } } };
    {
      const o = bootOld({ settings: encSettings });
      const n = await bootNew({ settings: encSettings });
      await o.lookup('a.test'); await n.api.lookup('a.test');
      t('[C] 密文 Key 先解密再放进请求头',
        j(o.calls) === j(n.calls) && /Bearer SECRET$/.test(n.calls[0].auth),
        '旧=' + j(o.calls) + ' 新=' + j(n.calls));
    }
    {
      const decFail = function () { return Promise.reject(new Error('no key')); };
      const o = bootOld({ settings: encSettings, decryptKey: decFail });
      const n = await bootNew({ settings: encSettings, decryptKey: decFail });
      const ro = await o.lookup('a.test'), rn = await n.api.lookup('a.test');
      t('[C] 解密失败 → no_key，且不发请求',
        j(ro) === j(rn) && ro.reason === 'no_key' && o.calls.length === 0 && n.calls.length === 0,
        '旧=' + j(ro) + ' 新=' + j(rn));
    }
    {
      // 没有加密能力（crypto-helper 缺失）：密文 Key 被当成明文直接发
      const plainSettings = { threatIntel: { enabled: true, providers: { foxapi: { enabled: true, apiKey: 'enc:SECRET' } } } };
      const o = bootOld({ settings: plainSettings, looksEncrypted: null, decryptKey: null });
      const n = await bootNew({ settings: plainSettings, looksEncrypted: null, decryptKey: null });
      await o.lookup('a.test'); await n.api.lookup('a.test');
      t('[C] 无加密能力时按明文处理（与旧实现的 typeof 兜底一致）',
        j(o.calls) === j(n.calls) && /Bearer enc:SECRET$/.test(n.calls[0].auth),
        '旧=' + j(o.calls) + ' 新=' + j(n.calls));
    }
  }

  /* ---------- D. 缓存 ---------- */
  {
    const o = bootOld({ behavior: { json: { official: true } } });
    const n = await bootNew({ behavior: { json: { official: true } } });
    await o.lookup('a.test'); await n.api.lookup('a.test');
    await o.lookup('a.test'); await n.api.lookup('a.test');
    t('[D] 10 分钟内同域名只请求一次',
      o.calls.length === 1 && n.calls.length === 1,
      '旧=' + o.calls.length + ' 新=' + n.calls.length);

    o.clock.advance(10 * 60 * 1000 + 1);
    n.clock.advance(10 * 60 * 1000 + 1);
    const ro = await o.lookup('a.test'), rn = await n.api.lookup('a.test');
    t('[D] TTL 过期后重新请求（两侧都到 2 次）',
      o.calls.length === 2 && n.calls.length === 2 && j(ro) === j(rn),
      '旧=' + o.calls.length + ' 新=' + n.calls.length);

    // 大小写/空格归一：大小写不同的同一域名命中同一份缓存
    o.clock.advance(1000); n.clock.advance(1000);
    await o.lookup('  A.TEST '); await n.api.lookup('  A.TEST ');
    t('[D] 域名归一（大小写 / 首尾空格）后共用缓存',
      o.calls.length === 2 && n.calls.length === 2, '旧=' + o.calls.length + ' 新=' + n.calls.length);
  }

  /* ---------- E. 失败不缓存 ---------- */
  {
    const o = bootOld({ behavior: { status: 500, ok: false, json: {} } });
    const n = await bootNew({ behavior: { status: 500, ok: false, json: {} } });
    const r1o = await o.lookup('a.test'), r1n = await n.api.lookup('a.test');
    const r2o = await o.lookup('a.test'), r2n = await n.api.lookup('a.test');
    t('[E] 失败不进缓存：第二次仍然重试（两侧都是 2 次请求）',
      o.calls.length === 2 && n.calls.length === 2 && j(r1o) === j(r1n) && j(r2o) === j(r2n),
      '旧=' + o.calls.length + ' 新=' + n.calls.length);
  }

  /* ---------- F. 缓存上限 500：淘汰最老 ---------- */
  {
    const o = bootOld({ behavior: { json: { official: false } } });
    const n = await bootNew({ behavior: { json: { official: false } } });
    for (let i = 0; i < 501; i++) { await o.lookup('h' + i + '.test'); await n.api.lookup('h' + i + '.test'); }
    // 500 个之后的缓存里应当没有 h0（最老），仍有 h500
    await o.lookup('h0.test'); await n.api.lookup('h0.test');
    await o.lookup('h500.test'); await n.api.lookup('h500.test');
    t('[F] 超过 500 条按插入顺序淘汰最老（h0 重新请求、h500 命中）',
      // 501 次首轮 + h0 被淘汰后重新请求 1 次 = 502；h500 命中缓存不再请求
      j(o.calls) === j(n.calls) && o.calls.length === 502 && n.calls.length === 502,
      '旧=' + o.calls.length + ' 新=' + n.calls.length);
  }

  /* ---------- G. 串行限流（只用新实现 + 假时钟；旧实现的常量在沙箱里被置 0） ---------- */
  {
    const n = await bootNew({ minInterval: 1000, behavior: { json: { official: true } } });
    const p1 = n.api.lookup('a.test');
    const p2 = n.api.lookup('b.test');       // 立刻发第二个 → 必须等满 1 秒
    await tick();
    n.clock.advance(999);
    await tick(); await tick();
    const before = n.calls.length;
    n.clock.advance(1);
    await tick(); await tick();
    const after = n.calls.length;
    await p1; await p2;
    t('[G] 第二个请求在 1000ms 到点前不会发出', before === 1, '999ms 时已发 ' + before + ' 次');
    t('[G] 到 1000ms 立刻发出第二个（不发就永远卡住）', after === 2, '1000ms 后 ' + after + ' 次');
    t('[G] 两次请求的时间差 ≥ 1000ms',
      n.calls.length === 2 && (n.calls[1].at - n.calls[0].at) >= 1000,
      j(n.calls.map((c) => c.at)));
  }

  /* ---------- H. 静态：常量仍在实现里（限流用例把沙箱值改过，这里确认真值） ---------- */
  {
    const bg = fs.readFileSync(path.join(ROOT, 'background.js'), 'utf8');
    const mod = fs.readFileSync(NEW_MOD, 'utf8');
    t('[H] 装配处仍传 minInterval 1000（对方约 2 次/秒，主动减半）',
      /minInterval:\s*1000/.test(bg), (bg.match(/minInterval:[^\n]*/) || [''])[0]);
    t('[H] 装配处仍传 cacheTtl 10 分钟 / timeout 8 秒 / maxCache 500',
      /cacheTtl:\s*10\s*\*\s*60\s*\*\s*1000/.test(bg) && /timeout:\s*8000/.test(bg) && /maxCache:\s*500/.test(bg));
    t('[H] 实现里不再硬编码 endpoint（由装配注入，换地址只改一处）',
      !/api\.silverfoxguard\.dpdns\.org/.test(mod));
    t('[H] 实现里没有直接 fetch / Date.now（全部走注入端口）',
      // 允许 `env.fetch(`（注入端口），不许裸 fetch( 与 Date.now
      !/(^|[^.\w])fetch\s*\(/.test(mod) && !/Date\.now/.test(mod));
  }

  /* ---------- I. 领域层归一（纯函数） ---------- */
  {
    const dom = await import(pathToFileURL(DOM_MOD).href);
    const cases = [
      [{ official: true }, { ok: true, official: true, matched: '', source: '' }],
      [{ official: false, matched: 123 }, { ok: true, official: false, matched: '123', source: '' }],
      [{ official: 1 }, { ok: false, reason: 'format' }],
      [{}, { ok: false, reason: 'format' }],
      [null, { ok: false, reason: 'format' }],
      ['x', { ok: false, reason: 'format' }]
    ];
    let ok = true;
    for (const [input, want] of cases) {
      if (j(dom.normalizeFoxLookup(input)) !== j(want)) { ok = false; break; }
    }
    t('[I] normalizeFoxLookup 六组边界（official 必须 boolean，非对象一律 format）', ok);
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});
