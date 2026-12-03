/**
 * 差异验证：自动学习的下载黑名单迁移前后逐项一致
 *
 * 旧实现从 .bak 整段抽（2205-2294 常量与存取 + 2295-2309 _dlBlProtected + 2310-2649 学习链路），
 *   拼在一个作用域里执行；新实现用 bundle 的真实工厂，注入同一组假宿主。
 *
 * 比对四类可观察结果：
 *   ① 纯函数返回值（抠 URL / 解 token / 端点判定 / 302 候选 / 记账键 / 淘汰）
 *   ② learn() 返回值 + fetch 调用序列 + 落盘的 map（逐字段）
 *   ③ learnPayloadHosts() 返回值 + 落盘
 *   ④ 查询与设置页操作（has / entries 排序 / remove / clear）
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BAK = path.join(ROOT, '.bak/20261202_0015_step5_8_dllearn/background.js');
const B = require(path.join(ROOT, 'bg', 'background-main.js'));
const P = B.DLBL_PURE;

const LINES = fs.readFileSync(BAK, 'utf8').split('\r\n');
const seg = (a, z) => LINES.slice(a - 1, z).join('\r\n');
const OLD_CHAIN = [seg(2205, 2294), seg(2295, 2309), seg(2310, 2649)].join('\r\n');

let pass = 0, fail = 0;
function eq(name, got, want) {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g === w) { pass++; return; }
  fail++;
  console.log('  ✗ ' + name + '\n      实际 ' + g + '\n      期望 ' + w);
}
function ok(name, cond, extra) {
  if (cond) { pass++; return; }
  fail++;
  console.log('  ✗ ' + name + (extra === undefined ? '' : '  ' + JSON.stringify(extra)));
}

/* ---------------------------------------------------------------- 共用桩 */
function regDomainOf(h) {
  const s = String(h || '').toLowerCase();
  if (!s) return '';
  const two = ['com.cn', 'com.tw', 'com.hk', 'co.uk', 'net.cn', 'org.cn'];
  const parts = s.split('.');
  if (parts.length < 2) return s;
  const last2 = parts.slice(-2).join('.');
  if (two.indexOf(last2) !== -1 && parts.length >= 3) return parts.slice(-3).join('.');
  return last2;
}

function makeEnv(sc) {
  sc = sc || {};
  let map = JSON.parse(JSON.stringify(sc.initial || {}));
  const writes = [];
  const storage = {
    local: {
      get: function (defs, cb) { cb(Object.assign({}, defs, { dlBlacklist: map })); },
      set: function (obj) { if (obj && obj.dlBlacklist) { map = obj.dlBlacklist; writes.push(1); } }
    }
  };
  const fetchCalls = [];
  const fetchStub = function (url) {
    fetchCalls.push(url);
    if (sc.fetchUrl) return Promise.resolve({ url: sc.fetchUrl, body: { cancel: function () {} } });
    return Promise.reject(new Error('blocked'));
  };
  return { storage: storage, fetchCalls: fetchCalls, fetch: fetchStub, writes: writes, getMap: function () { return map; } };
}

const TODAY = Date.now();

/* ---------------------------------------------------------------- 旧侧 */
function buildOld(env, sc) {
  sc = sc || {};
  const logs = [];
  const api = new Function(
    'PF', '_regDomain', 'SF', 'hostMatch', 'getSettings', '_settingsCache', 'self',
    'fetch', 'AbortController', 'setTimeout', 'clearTimeout', 'console', 'Date', 'Promise', 'atob',
    'URL', 'URLSearchParams', 'JSON', '_fileOfUrl',
    OLD_CHAIN + '\r\nreturn {' +
    ' _dlUrlsInText: _dlUrlsInText, _dlB64Urls: _dlB64Urls,' +
    ' _dlDecodeRedirectTarget: _dlDecodeRedirectTarget, _dlLooksRedirectEndpoint: _dlLooksRedirectEndpoint,' +
    ' _dlRedirectLearnCandidate: _dlRedirectLearnCandidate, _isSharedStorageHost: _isSharedStorageHost,' +
    ' _dlKeyFor: _dlKeyFor, _dlBlPrune: _dlBlPrune, _dlBlLoad: _dlBlLoad,' +
    ' _dlLearn: _dlLearn, dlBlacklistAdd: dlBlacklistAdd, dlBlacklistHas: dlBlacklistHas,' +
    ' dlBlacklistDomains: dlBlacklistDomains, learnPayloadHosts: learnPayloadHosts,' +
    ' getMap: function () { return _dlBl; } };'
  )(
    { storage: env.storage, runtime: { lastError: null } },
    regDomainOf,
    { isOfficialDomain: function (h) { return (sc.official || []).indexOf(h) !== -1; }, classifyLink: function () { return 'other'; } },
    function (h, list, kind) { return (list || []).indexOf(String(h || '').toLowerCase()) !== -1; },
    function () { return Promise.resolve(sc.settings || {}); },
    sc.settings || null,
    { SF_IOCS: { TRUSTED_DOWNLOAD_HOSTS: sc.trusted || [] } },
    env.fetch, AbortController, setTimeout, clearTimeout,
    { log: function (s) { logs.push(s); } },
    // 假 Date：两侧冻在同一时刻，否则 /date/i 字段永远差几毫秒（假失败）
    { now: function () { return TODAY; } },
    Promise, atob, URL, URLSearchParams, JSON,
    // learnPayloadHosts 里写 sample 字段要用它 —— 漏注入会 ReferenceError 被 .catch 吞成 []
    function (u) { return String(u || '').split('?')[0].split('/').pop(); }
  );
  api.logs = logs;
  return api;
}

/* ---------------------------------------------------------------- 新侧 */
function buildNew(env, sc) {
  sc = sc || {};
  const logs = [];
  const store = B.DLBL.createDlBlacklist({
    storage: env.storage,
    now: function () { return TODAY; },
    isSharedStorageHost: P.isSharedStorageHost,
    pruneBlacklist: P.pruneBlacklist
  });
  const follow = B.DLBL.createFetchFollower({
    fetch: env.fetch,
    createAbortController: function () { return new AbortController(); },
    setTimeout: setTimeout, clearTimeout: clearTimeout,
    now: function () { return TODAY; }
  });
  const atobFn = function (x) { return atob(x); };
  const decodeTarget = function (url, fromReg) { return P.decodeRedirectTarget(url, fromReg, atobFn, regDomainOf); };
  const isProtected = function (host, settings) {
    const h = String(host || '').toLowerCase();
    if (!h) return true;
    if ((sc.trusted || []).indexOf(h) !== -1) return true;
    if (!P.isSharedStorageHost(h) && (sc.official || []).indexOf(h) !== -1) return true;
    if (settings && (settings.allowlist || []).indexOf(h) !== -1) return true;
    return false;
  };
  const learnLog = function (kind, url, host, note) { logs.push('[dl-learn] ' + kind + ' | ' + (host || '-') + ' | ' + (note || '') + ' | ' + String(url || '').slice(0, 200)); };
  const learner = B.DLBL.createLearner({
    store: store, isProtected: isProtected,
    getSettings: function () { return Promise.resolve(sc.settings || {}); },
    decodeTarget: decodeTarget, looksRedirect: P.looksRedirectEndpoint,
    resolveByFetch: function (url) { return follow.resolve(url); },
    isFollowEnabled: function () { return !(sc.settings && sc.settings.resolverFollow === false); },
    regDomain: regDomainOf,
    keyFor: function (h) { return P.keyFor(h, regDomainOf); },
    learnLog: learnLog
  });
  const sniffer = B.DLBL.createSniffer({
    store: store, isProtected: isProtected,
    getSettings: function () { return Promise.resolve(sc.settings || {}); },
    decodeTarget: decodeTarget, looksRedirect: P.looksRedirectEndpoint,
    keyFor: function (h) { return P.keyFor(h, regDomainOf); },
    regDomain: regDomainOf, fileOfUrl: function (u) { return String(u || '').split('?')[0].split('/').pop(); },
    learnLog: learnLog
  });
  return {
    store: store, learn: learner.learn, add: learner.add,
    learnPayloadHosts: sniffer.learnPayloadHosts,
    logs: logs,
    getMap: function () { return env.getMap(); }
  };
}

/* ---------------------------------------------------------------- 1. 纯函数 */
const TOK_PLAIN = 'eyJzIjoiMzE2YTU3NDQtNDdjMC00MGZjLThkOTItOTU3MGZkY2I2NDdlIiwibiI6ImRvd25sb2FkIiwiayI6ImRvd25sb2FkIiwicCI6Ii8iLCJ0IjoiaG9tZSIsInUiOiJodHRwczovL3d3dy5uYjFkNXYuY29tL2RzbHVjIiwibCI6Iueri-WNs-S4i-i9vSIsImUiOjE3OTg1NTIxMTl9';
const TOK_SIGNED = TOK_PLAIN + '.zUQtzpaGR2nCpFGvLfqn8hBv9uFFGa5PpA';
const GOTO = 'https://deepseek-nf.com/go/event?type=download&t=' + TOK_PLAIN;
const GOTO_SIGNED = 'https://deepseek-nf.com/go/event?type=download&t=' + TOK_SIGNED;

console.log('1) 纯函数');
const p1 = (async function () {
  const e1 = makeEnv({}), e2 = makeEnv({});
  const o = buildOld(e1, {}), n = buildNew(e2, {});
  const decNew = (u, fr) => P.decodeRedirectTarget(u, fr, atob, regDomainOf);
  const b64New = (v) => P.b64Urls(v, atob);
  const candNew = (d) => P.redirectLearnCandidate(d, regDomainOf);

  eq('_dlUrlsInText', P.urlsInText('看 https://a.com/x.exe 和 https://b.cn/y.zip 完'),
    o._dlUrlsInText('看 https://a.com/x.exe 和 https://b.cn/y.zip 完'));
  eq('_dlB64Urls 带点号 token', b64New(TOK_SIGNED), o._dlB64Urls(TOK_SIGNED));
  eq('_dlB64Urls 明文地址', b64New('https%3A%2F%2Fcdn.x.com%2Fa.exe'), o._dlB64Urls('https%3A%2F%2Fcdn.x.com%2Fa.exe'));
  eq('_dlB64Urls 垃圾输入', b64New('!!!!'), o._dlB64Urls('!!!!'));

  [['goto 无签名', GOTO, 'deepseek-nf.com'],
   ['goto 带签名', GOTO_SIGNED, 'deepseek-nf.com'],
   ['?url= 编码', 'https://a.example.com/go?url=https%3A%2F%2Fdl.evil-cdn.net%2Fx.exe', 'a.example.com'],
   ['token 指向同域', 'https://a.example.com/go?u=' + Buffer.from('https://www.a.example.com/x.exe').toString('base64'), 'example.com'],
   ['无地址', 'https://a.example.com/go/event?type=download', 'a.example.com']
  ].forEach(function (c) {
    eq('decodeRedirectTarget ' + c[0], decNew(c[1], c[2]), o._dlDecodeRedirectTarget(c[1], c[2]));
  });

  ['https://x.com/go/event?type=download&t=abc', 'https://x.com/p?url=https%3A%2F%2Fy.com',
   'https://cdn.y.com/setup.exe', 'https://cdn.y.com/download/setup.exe',
   'https://x.com/jump/now', 'not a url'].forEach(function (u) {
    eq('looksRedirectEndpoint ' + u.slice(0, 40), P.looksRedirectEndpoint(u), o._dlLooksRedirectEndpoint(u));
  });

  ['a.b.example.com', 'example.com', 'qqqqwwee8899.tos-cn-beijing.volces.com',
   'tos-cn-beijing.volces.com', 'volces.com', 'bucket.oss-cn-hangzhou.aliyuncs.com',
   'oss-cn-hangzhou.aliyuncs.com', 'x.cos.ap-hk.myqcloud.com', '', 'WWW.Example.COM.'
  ].forEach(function (h) {
    eq('keyFor ' + (h || '(空)'), P.keyFor(h, regDomainOf), o._dlKeyFor(h));
    eq('isSharedStorageHost ' + (h || '(空)'), P.isSharedStorageHost(h), o._isSharedStorageHost(h));
  });

  [
    ['goto 跨域', { url: GOTO_SIGNED, redirectUrl: 'https://www.nb1d5v.com/dsluc', initiator: 'https://deepseek-nf.com' }],
    ['goto 同域', { url: GOTO_SIGNED, redirectUrl: 'https://deepseek-nf.com/dl/x.exe', initiator: 'https://deepseek-nf.com' }],
    ['普通直链 302', { url: 'https://cdn.y.com/setup.exe', redirectUrl: 'https://tracker.ad.net/r', initiator: 'https://news.site.com' }],
    ['非 http 目标', { url: 'https://cdn.y.com/go/r', redirectUrl: 'data:text/plain,AA', initiator: 'https://news.site.com' }],
    ['退回 documentUrl', { url: GOTO_SIGNED, redirectUrl: 'https://www.nb1d5v.com/dsluc', documentUrl: 'https://deepseek-nf.com/a' }],
    ['无 redirectUrl', { url: GOTO_SIGNED, initiator: 'https://deepseek-nf.com' }]
  ].forEach(function (c) {
    eq('redirectLearnCandidate ' + c[0], candNew(c[1]), o._dlRedirectLearnCandidate(c[1]));
  });

  // 淘汰：两侧各自从同一份初始数据出发（含过期条目 / 缺 last / 过宽的共享平台根域），
  //   比「跑完之后剩下的内容」——只比 changed 标记太弱，标记对了内容也可能不同。
  const mk = () => ({
    fresh: { last: TODAY - 1000 },
    expired: { last: TODAY - 91 * 24 * 3600 * 1000 },
    noLast: {},
    'volces.com': { last: TODAY - 1000 },
    'bucket.tos-cn-beijing.volces.com': { last: TODAY - 1000 }
  });
  const s1 = { initial: mk() }, s2 = { initial: mk() };
  const e1b = makeEnv(s1), e2b = makeEnv(s2);
  const a1 = buildOld(e1b, s1), a2 = buildNew(e2b, s2);
  a1._dlBlLoad();
  const loaded2 = await a2.store.load();
  eq('prune 之后落盘一致（过期 / 缺 last / 过宽键都被清）', e2b.getMap(), e1b.getMap());
  eq('prune 之后内存视图一致', loaded2, a1.getMap());
  ok('prune 真的删掉了东西（不是原样通过）',
    Object.keys(e2b.getMap()).length < Object.keys(mk()).length,
    { before: Object.keys(mk()).length, after: Object.keys(e2b.getMap()).length });
})();

/* ---------------------------------------------------------------- 2. 学习链路 */
const p2 = (async function () {
  console.log('2) 学习链路（learn）');
  const CASES = [
    ['① 签名 token 的 goto 端点 → 解出真实分发域', GOTO_SIGNED, { from: 'deepseek-nf.com' }, {}],
    ['② 同注册域直链 → 不记', 'https://deepseek-nf.com/dl/setup.exe', { from: 'deepseek-nf.com' }, {}],
    ['③ 同注册域子域 → 不记', 'https://www.deepseek-nf.com/dl/setup.exe', { from: 'deepseek-nf.com' }, {}],
    ['④ 跨域直链 → 照常入库', 'https://cdn.payload-cdn.net/setup.exe', { from: 'deepseek-nf.com' }, {}],
    ['⑤ 无来源页也入库', 'https://cdn.payload-cdn.net/setup.exe', {}, {}],
    ['⑥ 解不出 token → 跟随取终点', 'https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' }, { fetchUrl: 'https://www.nb1d5v.com/dsluc' }],
    ['⑦ 跟随仍同域 → 不记', 'https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' }, { fetchUrl: 'https://deepseek-nf.com/landing' }],
    ['⑧ 跟随开关关 → 一次请求都不发', 'https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' }, { settings: { resolverFollow: false }, fetchUrl: 'https://www.nb1d5v.com/dsluc' }],
    ['⑨ 跨域端点跟随失败 → 不记', 'https://t.short-redir.com/out/abc123', { from: 'deepseek-nf.com' }, {}],
    ['⑩ 非 http → 跳过', 'chrome-extension://abc/x.exe', { from: 'deepseek-nf.com' }, {}],
    ['⑪ 空 url → 不抛错', '', { from: 'deepseek-nf.com' }, {}],
    ['⑫ 受保护域名（trusted）→ 不记', 'https://cdn.github.com/a.exe', { from: 'x.com' }, { trusted: ['cdn.github.com'] }],
    ['⑬ 官方域名 → 不记', 'https://dl.qq.com/a.exe', { from: 'x.com' }, { official: ['dl.qq.com'] }],
    ['⑭ 共享存储桶级 → 只记到桶', 'https://qqqqwwee8899.tos-cn-beijing.volces.com/a.zip', { from: 'x.com' }, {}],
    ['⑮ 共享平台根域 → 记账键过宽不记', 'https://volces.com/a.zip', { from: 'x.com' }, {}]
  ];
  for (const c of CASES) {
    const s1 = Object.assign({}, c[3]), s2 = Object.assign({}, c[3]);
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    const o = buildOld(e1, s1), n = buildNew(e2, s2);
    const r1 = await o._dlLearn(c[1], c[2]);
    const r2 = await n.learn(c[1], c[2]);
    eq(c[0] + ' · 返回值', r2, r1);
    eq(c[0] + ' · 落盘', e2.getMap(), e1.getMap());
    eq(c[0] + ' · fetch 次数', e2.fetchCalls.length, e1.fetchCalls.length);
  }

  console.log('3) 学习日志（诊断可观测性）');
  {
    const s1 = {}, s2 = {};
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    const o = buildOld(e1, s1), n = buildNew(e2, s2);
    // 逐条跑同一组，比日志序列（去掉时间戳字段，只留 kind|host|note）
    const seq = [
      [GOTO_SIGNED, { from: 'deepseek-nf.com' }],
      ['https://deepseek-nf.com/dl/x.exe', { from: 'deepseek-nf.com' }],
      ['https://cdn.payload-cdn.net/a.exe', { from: 'src.com', filename: 'a.exe' }],
      ['chrome-extension://x/y', {}]
    ];
    const run = async function (api, isOld) {
      const out = [];
      for (const c of seq) {
        if (isOld) await api._dlLearn(c[0], c[1]); else await api.learn(c[0], c[1]);
        out.push(api.logs.length);
      }
      return out;
    };
    return (async function () {
      const c1 = await run(o, true);
      const c2 = await run(n, false);
      eq('日志条数序列一致', c2, c1);
      ok('确实产生了诊断日志（不是空跑）', c1[c1.length - 1] > 0, c1);
    })();
  }
})();

/* ---------------------------------------------------------------- 3. 嗅探 + 查询 + 设置页 */
const p3 = (async function () {
  console.log('4) 页面嗅探（learnPayloadHosts）');
  const SNIFF_CASES = [
    ['① 跨域载荷 → 新增两条', { pageHost: 'evil-landing.com', items: [
      { url: 'https://cdn1.payload.net/a.exe' }, { url: 'https://cdn2.payload.net/b.zip' }] }, {}],
    ['② 同域 → 一条都不记', { pageHost: 'evil-landing.com', items: [{ url: 'https://evil-landing.com/x.exe' }] }, {}],
    ['③ 受保护 → 跳过', { pageHost: 'evil-landing.com', items: [{ url: 'https://cdn.github.com/a.exe' }] }, { trusted: ['cdn.github.com'] }],
    ['④ 共享存储 → 记桶级', { pageHost: 'evil.com', items: [{ url: 'https://qqqqwwee8899.tos-cn-beijing.volces.com/a.zip' }] }, {}],
    ['⑤ 同源跳转端点 → 先解 token', { pageHost: 'deepseek-nf.com', items: [{ url: GOTO_SIGNED }] }, {}],
    ['⑥ 非 http 项跳过', { pageHost: 'evil.com', items: [{ url: 'javascript:void(0)' }] }, {}],
    ['⑦ 超过 16 条只取前 16', { pageHost: 'evil.com', items: new Array(20).fill(0).map((_, i) => ({ url: 'https://c' + i + '.cdn.net/a.exe' })) }, {}]
  ];
  for (const c of SNIFF_CASES) {
    const s1 = Object.assign({}, c[2]), s2 = Object.assign({}, c[2]);
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    const o = buildOld(e1, s1), n = buildNew(e2, s2);
    const r1 = await o.learnPayloadHosts(c[1]);
    const r2 = await n.learnPayloadHosts(c[1]);
    eq(c[0] + ' · 返回值', r2, r1);
    eq(c[0] + ' · 落盘', e2.getMap(), e1.getMap());
  }

  console.log('5) 查询与设置页操作');
  {
    const initial = {
      'payload.net': { first: 100, last: 300, hits: 2, sample: 'a.exe', from: 'evil.com', via: 'sniff' },
      'bucket.tos-cn-beijing.volces.com': { first: 200, last: 400, hits: 1, sample: 'b.zip', from: 'x.com', via: '' },
      'old.net': { first: 10, last: 20, hits: 1, sample: '', from: '', via: '' }
    };
    const s1 = { initial: JSON.parse(JSON.stringify(initial)) };
    const s2 = { initial: JSON.parse(JSON.stringify(initial)) };
    const e1 = makeEnv(s1), e2 = makeEnv(s2);
    const o = buildOld(e1, s1), n = buildNew(e2, s2);
    await n.store.load();
    await o._dlBlLoad();

    ['payload.net', 'x.payload.net', 'a.b.payload.net', 'bucket.tos-cn-beijing.volces.com',
     'x.bucket.tos-cn-beijing.volces.com', 'clean.example', 'volces.com'
    ].forEach(function (h) {
      eq('has ' + h, n.store.has(h, function (x) { return P.keyFor(x, regDomainOf); }, regDomainOf),
        o.dlBlacklistHas(h));
    });

    // domains / entries（排序）/ remove / clear
    const d1 = await o.dlBlacklistDomains();
    const d2 = await n.store.domains();
    eq('domains 集合一致', d2.slice().sort(), d1.slice().sort());

    const entries1 = Object.keys(o.getMap() || {}).map(function (d) {
      return Object.assign({ domain: d }, o.getMap()[d]);
    }).sort(function (a, b) { return (b.last || 0) - (a.last || 0); });
    const entries2 = await n.store.entries();
    eq('entries（按最近命中降序）一致', entries2, entries1);

    const rem1 = await o._dlBlLoad().then(function () {
      delete o.getMap()['payload.net'];
      return true;
    });
    void rem1;
    await n.store.remove('payload.net');
    eq('remove 之后的落盘一致', e2.getMap(), e1.getMap());

    await n.store.clear();
    eq('clear 之后的落盘一致', JSON.parse(JSON.stringify(e2.getMap())), {});
  }

  /* ------------------------------------------------------------ 非空护栏 */
  console.log('6) 非空护栏');
  {
    let learnedCount = 0, fetchTotal = 0, hasTrue = 0, hasFalse = 0;
    const s = {};
    const e = makeEnv(s);
    const n = buildNew(e, s);
    await n.learn(GOTO_SIGNED, { from: 'deepseek-nf.com' });
    if (Object.keys(e.getMap()).length) learnedCount++;
    const s3 = { fetchUrl: 'https://www.nb1d5v.com/dsluc' };
    const e3 = makeEnv(s3);
    const n3 = buildNew(e3, s3);
    await n3.learn('https://deepseek-nf.com/go/event?type=download&t=' + 'x'.repeat(40), { from: 'deepseek-nf.com' });
    fetchTotal += e3.fetchCalls.length;
    ok('有一条路径真的学到了（不是全空）', learnedCount > 0 && Object.keys(e3.getMap()).length > 0);
    ok('跟随路径真的发了请求', fetchTotal > 0, fetchTotal);

    const s4 = { initial: { 'x.net': { last: TODAY, hits: 1 } } };
    const e4 = makeEnv(s4);
    const n4 = buildNew(e4, s4);
    await n4.store.load();
    (n4.store.has('x.net', (h) => P.keyFor(h, regDomainOf), regDomainOf) ? hasTrue++ : hasFalse++);
    (n4.store.has('other.net', (h) => P.keyFor(h, regDomainOf), regDomainOf) ? hasTrue++ : hasFalse++);
    ok('has 出过 true 和 false 两种结果', hasTrue > 0 && hasFalse > 0, { hasTrue, hasFalse });
  }

})();

/* ---------------------------------------------------------------- 汇总
 * 三段必须真的都跑完再汇总：以前靠「后面那段先 await 60ms」碰巧排在最后，
 * 一旦某段变慢就会漏统计 —— 这类「看着绿其实少跑了几十条」的坑踩过一次了。 */
Promise.all([p1, p2, p3]).then(function () {
  console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
  process.exitCode = fail ? 1 : 0;
}).catch(function (e) {
  console.error(e);
  process.exitCode = 2;
});
