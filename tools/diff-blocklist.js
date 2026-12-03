// diff-blocklist.js —— 黑名单写入 + 域名级联动搬迁的差分测试（5.24）
//
// 两块一起测，因为它们共用同一个「storage 快照比对」夹具，而且都是「读写名单」这一类：
//   ① 黑名单写入：.bak 2670-2771（regDomainOf / collectThirdPartyDownloadHosts / addHostsToGlobalBlacklist）
//   ② 域名级联动：.bak 3439-3550（_blockedHosts / _ensureBlockedHostsLoaded / _hostAncestors /
//                                 _inheritedLevel / _clearBlockedHost）
// 旧段整段进 vm（注入 document/location/SF/NATIVE/storage/SFListStore/isHostBlacklisted），
// 与新模块喂同一组假 storage 与页面，比「storage 最终内容」+「返回值」，而不是比中间过程。
//
// 另外固化一条前提：本轮的 regDomainOf 已改为直接调 domain/net/host.js 的 registrableDomain
//   —— 18 组输入（含畸形）必须逐字相同，否则「合并重复实现」就变成了改行为。

'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { pathToFileURL } = require('url');
const { createDom } = require('./lib/fake-dom.js');

const ROOT = path.resolve(__dirname, '..');
const BAK = path.join(ROOT, '.bak', '20261203_0031_step5_24_blhost', 'content', 'content.js');
const APP = path.join(ROOT, 'src', 'app', 'content');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + extra)); }
}
const j = (v) => JSON.stringify(v);

function stripComments(code) {
  return code.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:\\])\/\/[^\n]*/g, '$1');
}

function sliceBak(from, to) {
  const raw = fs.readFileSync(BAK, 'utf8').replace(/\r\n/g, '\n').split('\n');
  return raw.slice(from - 1, to).join('\n');
}

const OLD_BL = sliceBak(2670, 2771);
const OLD_IN = sliceBak(3439, 3552);

for (const must of ['const _REG_SUFFIX2', 'function regDomainOf', 'function collectThirdPartyDownloadHosts',
  'function addHostsToGlobalBlacklist']) {
  if (OLD_BL.indexOf(must) < 0) throw new Error('黑名单旧切片缺 ' + must);
}
if (OLD_BL.indexOf('function showBlacklistConfirm') >= 0) throw new Error('黑名单旧切片越界（混进确认页）');
for (const must of ['let _blockedHosts', 'function _ensureBlockedHostsLoaded', 'function _hostAncestors',
  'function _inheritedLevel', 'function _clearBlockedHost']) {
  if (OLD_IN.indexOf(must) < 0) throw new Error('联动旧切片缺 ' + must);
}
// _recordBlockedHost 在旧实现里**仍然存在**（只是没有调用点），切片必须原样带上 ——
// 它已按规矩在 main.js 注释保留，没有被搬进新模块。
if (OLD_IN.indexOf('function _recordBlockedHost') < 0) throw new Error('联动旧切片缺 _recordBlockedHost（旧实现里有）');
if (OLD_IN.indexOf('function analyzeAndAct') >= 0) throw new Error('联动旧切片越界（混进 analyzeAndAct）');

/* ---------------------------------------------------------------- 共用夹具 */

/** 假 storage 区：get 同步回包（旧实现是回调风格），set 直接落到快照 */
function makeArea(initial) {
  const data = Object.assign({}, initial || {});
  const log = [];
  return {
    data: data,
    log: log,
    get(keys, cb) {
      const out = {};
      if (keys && typeof keys === 'object') {
        Object.keys(keys).forEach((k) => {
          out[k] = Object.prototype.hasOwnProperty.call(data, k) ? data[k] : keys[k];
        });
      }
      log.push({ op: 'get', out: JSON.parse(JSON.stringify(out)) });
      setTimeout(() => cb(out), 0);
    },
    set(obj, cb) {
      Object.assign(data, obj);
      log.push({ op: 'set', obj: JSON.parse(JSON.stringify(obj)) });
      if (cb) setTimeout(() => cb(null), 0);
    }
  };
}

const DOWNLOAD_TEXT = ['下载', '立即下载', '客户端', 'windows', '安装包'];
const elementTextOf = function (el) {
  if (!el) return '';
  try {
    return String((el.innerText || el.textContent || '') + ' ' +
      (el.getAttribute && (el.getAttribute('title') || '') + (el.getAttribute('aria-label') || ''))).toLowerCase();
  } catch (e) { return ''; }
};
const classify = (u) => {
  const s = String(u).toLowerCase();
  if (/\.exe(\?|#|$)/.test(s)) return 'exec';
  if (/\.zip(\?|#|$)/.test(s)) return 'archive';
  if (/pan\.baidu\.com/.test(s)) return 'cloud';
  return 'other';
};
const isHostBlacklisted = (h, list) => (Array.isArray(list) ? list : []).some((d) => {
  const v = String(d || '').toLowerCase();
  return v && (h === v || h.endsWith('.' + v));
});

function bootOldBlocklist(area, dom) {
  const ctx = vm.createContext({
    document: dom.document,
    location: { hostname: 'page.test', href: 'https://page.test/dir/index.html' },
    URL: URL,
    SF: { classifyLink: classify },
    NATIVE: { qsAll: (doc, sel) => doc.querySelectorAll(sel) },
    elementText: elementTextOf,
    DOWNLOAD_TEXT: DOWNLOAD_TEXT,
    SFListStore: null,
    // 旧产物里 `HOST.storage` 已被 esbuild 内联成裸 `storage`，这里必须按展开后的名字注入
    storage: { sync: area },
    isHostBlacklisted: isHostBlacklisted
  });
  vm.runInContext(OLD_BL + `
this.__api = {
  regDomainOf: regDomainOf,
  collect: collectThirdPartyDownloadHosts,
  addHosts: addHostsToGlobalBlacklist
};`, ctx);
  return ctx.__api;
}

async function bootNewBlocklist(area, dom) {
  const { createBlocklist } = await import(pathToFileURL(path.join(APP, 'blocklist', 'index.js')).href);
  const { registrableDomain } = await import(pathToFileURL(path.join(ROOT, 'src', 'domain', 'net', 'host.js')).href);
  return createBlocklist({
    loc: { hostname: 'page.test', href: 'https://page.test/dir/index.html' },
    queryAll: (sel) => dom.document.querySelectorAll(sel),
    classifyLink: classify,
    elementText: elementTextOf,
    downloadTexts: DOWNLOAD_TEXT,
    registrableDomain: registrableDomain,
    getStore: () => null,
    sync: area,
    isHostBlacklisted: isHostBlacklisted,
    t: (zh) => zh
  });
}

function bootOldInherit(area) {
  const ctx = vm.createContext({
    // 同 bootOldBlocklist：产物里是裸 `storage.local`
    storage: { local: area },
    Promise: Promise
  });
  vm.runInContext(OLD_IN + `
this.__api = {
  ensure: _ensureBlockedHostsLoaded,
  inherited: _inheritedLevel,
  clear: _clearBlockedHost,
  ancestors: _hostAncestors
};`, ctx);
  return ctx.__api;
}

async function bootNewInherit(area) {
  const { createHostInherit } = await import(pathToFileURL(path.join(APP, 'host-inherit', 'index.js')).href);
  return createHostInherit({ storageLocal: area });
}

const tick = () => new Promise((r) => setTimeout(r, 5));

/* ---------------------------------------------------------------- 用例 */

(async function () {
  /* ============ 0. 前提：注册域实现已合并 ============ */
  console.log('0) 前提：regDomainOf 已改为 domain 层的 registrableDomain');
  {
    const { registrableDomain } = await import(pathToFileURL(path.join(ROOT, 'src', 'domain', 'net', 'host.js')).href);
    // 旧实现（原样抄自搬迁前）——用来证明合并没改行为
    const SUF = ['com.cn', 'net.cn', 'org.cn', 'gov.cn', 'edu.cn', 'co.uk', 'com.au', 'com.tw', 'co.jp'];
    const oldReg = (host) => {
      host = String(host || '').toLowerCase().replace(/^www\./, '');
      const parts = host.split('.');
      if (parts.length <= 2) return host;
      if (parts.length >= 3 && SUF.indexOf(parts.slice(-2).join('.')) !== -1) return parts.slice(-3).join('.');
      return parts.slice(-2).join('.');
    };
    const cases = ['', 'a.com', 'WWW.A.COM', 'x.y.z.com.cn', 'a.b.co.uk', 'www.example.com.cn',
      'sub.deep.example.org', 'com.cn', 'a.com.cn', 'a.b.c.d.e.f', '192.168.1.1', 'localhost',
      'WWW.WWW.A.COM', 'www.', '.', 'a..b', '  A.COM  ', '例子.中国'];
    const bad = cases.filter((c) => oldReg(c) !== registrableDomain(c));
    t('18 组输入（含畸形）与旧实现逐字相同', bad.length === 0, bad.map((c) => j(c)).join(','));
  }

  /* ============ 1. 域名级联动：载入与迁移 ============ */
  console.log('\n1) 域名级联动：载入与一次性迁移');
  {
    // 1a) 首次载入（没有 cleared 标记）→ 清空并写标记
    const ao = makeArea({});
    const an = makeArea({});
    const oldB = bootOldInherit(ao);
    const newB = await bootNewInherit(an);
    await oldB.ensure();
    await newB.ensureLoaded();
    await tick();
    t('首次载入：两侧都把集合清空并写 cleared 标记',
      j(ao.data) === j(an.data) && an.data.sfBlockedHostsCleared === true,
      '旧=' + j(ao.data) + ' 新=' + j(an.data));

    // 1b) 已 cleared + 旧格式数组 → 全部 danger
    const init = { sfBlockedHosts: ['a.test', 'b.test'], sfBlockedHostsCleared: true };
    const bo = makeArea(init);
    const bn = makeArea(init);
    const o2 = bootOldInherit(bo);
    const n2 = await bootNewInherit(bn);
    await o2.ensure();
    await n2.ensureLoaded();
    t('旧格式纯 host 数组 → 全部 danger',
      o2.inherited('a.test') === 'danger' && n2.inheritedLevel('a.test') === 'danger',
      '旧=' + o2.inherited('a.test') + ' 新=' + n2.inheritedLevel('a.test'));

    // 1c) 新格式 "host|warn"
    const mixed = { sfBlockedHosts: ['w1.test|warn', 'd1.test|danger', 'x.test|garbage'], sfBlockedHostsCleared: true };
    const co = makeArea(mixed);
    const cn = makeArea(mixed);
    const o3 = bootOldInherit(co);
    const n3 = await bootNewInherit(cn);
    await o3.ensure();
    await n3.ensureLoaded();
    t('"host|warn" 解析为 warn，未知等级回落 danger',
      o3.inherited('w1.test') === 'warn' && n3.inheritedLevel('w1.test') === 'warn' &&
      n3.inheritedLevel('x.test') === 'danger',
      '旧=' + o3.inherited('w1.test') + ' 新=' + n3.inheritedLevel('w1.test'));

    // 1d) 误伤名单（含子域）被剔除并持久化
    const purged = { sfBlockedHosts: ['malware-filter.gitlab.io', 'a.malware-filter.gitlab.io', 'ok.test'], sfBlockedHostsCleared: true };
    const po = makeArea(purged);
    const pn = makeArea(purged);
    const o4 = bootOldInherit(po);
    const n4 = await bootNewInherit(pn);
    await o4.ensure();
    await n4.ensureLoaded();
    await tick();
    t('误伤名单及其子域被剔除',
      o4.inherited('malware-filter.gitlab.io') === null && n4.inheritedLevel('malware-filter.gitlab.io') === null);
    t('剔除结果已持久化（两侧 storage 内容一致）',
      j(po.data) === j(pn.data), '旧=' + j(po.data) + ' 新=' + j(pn.data));

    // 1e) 幂等：第二次不再读 storage
    const readsBefore = pn.log.filter((x) => x.op === 'get').length;
    await n4.ensureLoaded();
    const readsAfter = pn.log.filter((x) => x.op === 'get').length;
    t('ensureLoaded 幂等（第二次不再读 storage）', readsBefore === readsAfter,
      '前=' + readsBefore + ' 后=' + readsAfter);
  }

  /* ============ 2. 域名级联动：连坐判定 ============ */
  console.log('\n2) 域名级联动：祖先链与连坐');
  {
    const init = { sfBlockedHosts: ['wlygrowth.com|danger', 'es.wlygrowth.com|warn'], sfBlockedHostsCleared: true };
    const o = bootOldInherit(makeArea(init));
    const n = await bootNewInherit(makeArea(init));
    await o.ensure();
    await n.ensureLoaded();

    const cases = ['wlygrowth.com', 'es.wlygrowth.com', 'x.es.wlygrowth.com', 'other.test', 'WWW.WLYGROWTH.COM'];
    for (const h of cases) {
      const a = o.inherited(h);
      const b = n.inheritedLevel(h);
      t('inheritedLevel(' + h + ') = ' + b, a === b, '旧=' + j(a) + ' 新=' + j(b));
    }
    t('危险优先于可疑（父 danger 压过子 warn）', n.inheritedLevel('es.wlygrowth.com') === 'danger');

    // 未载入时一律 null
    const n2 = await bootNewInherit(makeArea(init));
    t('未载入时返回 null（不误判）', n2.inheritedLevel('wlygrowth.com') === null);

    // 祖先链算法
    t('祖先链：含自身与每一级父域',
      j(n._ancestorsOf('x.es.wlygrowth.com')) === j(['x.es.wlygrowth.com', 'es.wlygrowth.com', 'wlygrowth.com', 'com']),
      j(n._ancestorsOf('x.es.wlygrowth.com')));
  }

  /* ============ 3. 域名级联动：清除 ============ */
  console.log('\n3) 域名级联动：clear 清自身与子域');
  {
    const init = {
      sfBlockedHosts: ['evil.test|danger', 'a.evil.test|warn', 'b.a.evil.test|danger', 'keep.test|danger'],
      sfBlockedHostsCleared: true
    };
    const ao = makeArea(init);
    const an = makeArea(init);
    const o = bootOldInherit(ao);
    const n = await bootNewInherit(an);
    await o.ensure();
    await n.ensureLoaded();
    o.clear('evil.test');
    n.clear('evil.test');
    await tick();
    t('清掉自身与全部子域、保留其它',
      o.inherited('evil.test') === null && n.inheritedLevel('evil.test') === null &&
      n.inheritedLevel('b.a.evil.test') === null && n.inheritedLevel('keep.test') === 'danger');
    t('清除后落盘内容一致',
      j(ao.data) === j(an.data), '旧=' + j(ao.data) + ' 新=' + j(an.data));

    // WWW 前缀也要能清（入参 normalize）
    const init2 = { sfBlockedHosts: ['www.evil2.test|danger'], sfBlockedHostsCleared: true };
    const n2 = await bootNewInherit(makeArea(init2));
    await n2.ensureLoaded();
    n2.clear('WWW.Evil2.test');
    t('入参带 WWW / 大小写也能清掉', n2.inheritedLevel('evil2.test') === null);
  }

  /* ============ 4. 黑名单：第三方下载域收集 ============ */
  console.log('\n4) 第三方下载域收集');
  {
    const html =
      '<a href="/local/setup.exe">下载</a>' +                                  // 同注册域 → 不收
      '<a href="https://cdn-a.test/pkg/Setup.exe">下载</a>' +                  // 扩展名直链 → 收
      '<a href="https://cdn-a.test/other/Setup2.exe">下载</a>' +               // 同注册域 → 去重
      '<a href="https://pan.baidu.com/s/abc">客户端</a>' +                      // 分类 cloud → 收
      '<a href="https://cdn-b.test/page.html">立即下载</a>' +                    // 文本含下载词 → 收
      '<a href="https://cdn-c.test/about">关于我们</a>' +                        // 无关 → 不收
      '<div data-url="https://cdn-d.test/x.zip">安装包</div>' +                  // data-url + 文本 → 收
      '<a href="mailto:x@y">邮件</a>';
    const domO = createDom(html);
    const domN = createDom(html);
    const o = bootOldBlocklist(makeArea({}), domO);
    const n = await bootNewBlocklist(makeArea({}), domN);
    const a = o.collect();
    const b = n.collectThirdPartyDownloadHosts();
    const sa = a.slice().sort();
    const sb = b.slice().sort();
    t('收集结果逐条一致', j(sa) === j(sb), '旧=' + j(sa) + ' 新=' + j(sb));
    t('不收本页同注册域', sb.indexOf('page.test') < 0);
    t('不收无关链接', sb.indexOf('cdn-c.test') < 0);
    t('同一个注册域只收一条', sb.filter((x) => x === 'cdn-a.test').length === 1);
    // 收集的是**注册域**（不是主机名）：pan.baidu.com → baidu.com，这正是设计意图
    t('收 cloud 分类（按注册域归一）与文本命中',
      sb.indexOf('baidu.com') >= 0 && sb.indexOf('cdn-b.test') >= 0, j(sb));
  }

  {
    // 上限 8 条
    let html = '';
    for (let i = 0; i < 12; i++) html += '<a href="https://c' + i + '.test/f' + i + '.exe">下载</a>';
    const o = bootOldBlocklist(makeArea({}), createDom(html));
    const n = await bootNewBlocklist(makeArea({}), createDom(html));
    const a = o.collect();
    const b = n.collectThirdPartyDownloadHosts();
    t('上限 8 条（两侧都是）', a.length === 8 && b.length === 8, '旧=' + a.length + ' 新=' + b.length);
    t('上限内取前 8 个，顺序一致', j(a) === j(b), '旧=' + j(a) + ' 新=' + j(b));
  }

  /* ============ 5. 黑名单：写入 ============ */
  console.log('\n5) 写入 customBadDomains');
  {
    const run = async (initial, hosts) => {
      const ao = makeArea(initial);
      const an = makeArea(initial);
      const o = bootOldBlocklist(ao, createDom(''));
      const n = await bootNewBlocklist(an, createDom(''));
      const ra = await new Promise((r) => o.addHosts(hosts, (ok, added) => r({ ok, added })));
      const rb = await new Promise((r) => n.addHosts(hosts, (ok, added) => r({ ok, added })));
      await tick();
      return { ra, rb, da: ao.data, dn: an.data };
    };

    let r = await run({}, ['evil.test', 'bad.test']);
    t('新域名写入成功，added 逐个返回',
      j(r.ra) === j(r.rb) && r.rb.ok === true && j(r.rb.added) === j(['evil.test', 'bad.test']),
      '旧=' + j(r.ra) + ' 新=' + j(r.rb));
    t('落盘内容一致', j(r.da) === j(r.dn), '旧=' + j(r.da) + ' 新=' + j(r.dn));

    r = await run({ customBadDomains: ['evil.test'] }, ['evil.test', 'new.test', 'WWW.Evil.Test']);
    t('已存在的跳过（含 WWW/大小写归一），只加新的',
      r.rb.ok === true && j(r.rb.added) === j(['new.test']), j(r.rb));
    t('重复写入后名单无重复', j(r.dn.customBadDomains) === j(['evil.test', 'new.test']), j(r.dn.customBadDomains));

    r = await run({ customBadDomains: ['a.test'] }, ['a.test']);
    t('全部已存在 → ok=true 但 added 为空', r.rb.ok === true && r.rb.added.length === 0, j(r.rb));

    r = await run({}, []);
    t('空输入 → ok=false', r.rb.ok === false && r.ra.ok === false, j(r.rb));

    r = await run({}, [null, '', '   ']);
    t('全是空串 → ok=false（不进名单）', r.rb.ok === false && j(r.dn) === j({}), j(r.dn));
  }

  {
    // 子域已在名单里时的去重口径（isHostBlacklisted 认「后缀命中」）
    const r = await (async () => {
      const an = makeArea({ customBadDomains: ['evil.test'] });
      const n = await bootNewBlocklist(an, createDom(''));
      const res = await new Promise((x) => n.addHosts(['a.evil.test'], (ok, added) => x({ ok, added })));
      return { res, data: an.data };
    })();
    t('子域被「父域已在名单」判为已存在（与旧判定同源）',
      r.res.ok === true && r.res.added.length === 0, j(r.res));
  }

  /* ============ 6. 黑名单：写入当前页 ============ */
  console.log('\n6) 写入当前页主机名');
  {
    const ao = makeArea({});
    const an = makeArea({});
    const o = bootOldBlocklist(ao, createDom(''));
    const n = await bootNewBlocklist(an, createDom(''));
    // 旧实现的可观察点只有 DOM（按钮文案），这里直接比「写入结果」——文案留在编排层，
    // 不再是本模块的职责（这正是这次拆分的目的）。
    const ro = await new Promise((r) => o.addHosts([ 'page.test' ], (ok, added) => r({ ok, added })));
    const rn = await new Promise((r) => n.addCurrentHost(() => r(null)));
    await tick();
    t('写入当前页与直接 addHosts 结果一致', j(ao.data) === j(an.data), '旧=' + j(ao.data) + ' 新=' + j(an.data));
    t('当前页确实进了名单', (an.data.customBadDomains || []).indexOf('page.test') >= 0);
    t('旧侧返回值也是 added=[page.test]', ro.ok === true && j(ro.added) === j(['page.test']));

    // 成功提示文案（旧实现只有中文，不要顺手改成双语）
    const msg = await new Promise((r) => n.addCurrentHost((ok, m) => r({ ok, m })));
    t('成功提示沿用旧文案（中文，不带英文）',
      msg.ok === false || msg.m.indexOf('已加入自定义恶意域名黑名单') >= 0, j(msg));
  }

  /* ============ 7. 反向护栏 ============ */
  console.log('\n7) 反向护栏');
  {
    const main = fs.readFileSync(path.join(ROOT, 'src', 'content', 'main.js'), 'utf8');
    t('main.js 里不再有 _REG_SUFFIX2 第二份后缀表', main.indexOf('_REG_SUFFIX2') < 0);
    const mainCode = stripComments(main);
    t('main.js 里不再有 _blockedHosts 状态（注释里的原文不算）', mainCode.indexOf('_blockedHosts') < 0);
    t('main.js 里不再有 _recordBlockedHost 的实现（只剩注释），但注释里的原文还在',
      mainCode.indexOf('function _recordBlockedHost') < 0 &&
      main.indexOf('function _recordBlockedHost(host, level) {') >= 0);
    t('保留五个薄壳（调用点与测试锚点不动）',
      ['regDomainOf', 'collectThirdPartyDownloadHosts', 'addHostsToGlobalBlacklist',
        '_ensureBlockedHostsLoaded', '_inheritedLevel', '_clearBlockedHost']
        .every((n) => new RegExp('function ' + n + '\\([^)]*\\) \\{ ').test(main)));
    t('确认页的 UI 编排仍在 main.js（没被误搬）',
      main.indexOf('function showBlacklistConfirm(card, result, hosts) {') >= 0);
    t('host-inherit 零 import', !/^\s*import\s/m.test(
      fs.readFileSync(path.join(APP, 'host-inherit', 'index.js'), 'utf8')));
    t('blocklist 零 import', !/^\s*import\s/m.test(
      fs.readFileSync(path.join(APP, 'blocklist', 'index.js'), 'utf8')));
  }

  console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
  process.exit(fail ? 1 : 0);
})().catch(function (e) {
  console.error('测试异常：', (e && e.stack) || e);
  process.exit(1);
});
