#!/usr/bin/env node
/**
 * tools/test-exception-scope.js —— 「显式 www = 只放行这一台主机」+ 例外优先级一致性（2026-12-14）
 *
 * 跑法：node tools/test-exception-scope.js
 *
 * 背景（用户目标）：
 *   云端黑名单写 `*.ijinshan.com` 拦整族，例外里写 `www.ijinshan.com` 只想放行那一个页面。
 *   旧实现里 `www.` 会被归一化剥掉 → 例外塌成后缀条目 `ijinshan.com` → 整族一起放行，
 *   通配黑名单形同虚设。本测试锁死新语义：
 *     · 例外通道：显式 `www.` = 精确主机（不派生 apex、不派生子域）；
 *     · 白/黑名单通道：保持旧语义（`www.` 剥掉 = 整站整族），避免悄悄缩小既有覆盖面。
 *
 * 同时锁住一个真 bug：
 *   isKnownBad() 过去不查例外，导致 analyze() 对被例外放行的域名仍报 100/danger，
 *   而页面级 resolveListTier / 下载级 _dlListTier 都是放行 —— 同一域名两个相反结论。
 */
'use strict';

const path = require('path');

// 内置例外是静态数据（iocs.js 的 EXCEPTION_DOMAINS），要在 analyzer 编译它之前注入。
// 与 test-exception.js 同一套「先加载 iocs、改数组、再加载 analyzer」手法。
const iocsPath = require.resolve(path.join(__dirname, '..', 'rules', 'iocs.js'));
const analyzerPath = require.resolve(path.join(__dirname, '..', 'rules', 'analyzer.js'));
delete require.cache[iocsPath];
delete require.cache[analyzerPath];
const I = require(iocsPath);
I.EXCEPTION_DOMAINS.push('chrome-china.net');   // 内置黑名单里有它：验证「内置例外 > 内置黑名单」
const A = require(analyzerPath);

let fail = 0;
let total = 0;
function t(name, ok, got) {
  total++;
  if (!ok) { fail++; console.log('  FAIL  ' + name + (got !== undefined ? '  → ' + got : '')); }
}
const tierOf = (h, url) => {
  const r = A.resolveListTier(h, url || ('https://' + h + '/'), {}, false);
  return (r.kind || '-') + '/' + (r.key || '-');
};
const BASE = {
  protocol: 'https:', html: '', links: [], scripts: [], iframeSrcs: [],
  metrics: { domElementCount: 900, textLength: 4000 }, title: ''
};
const page = (h, url) => Object.assign({}, BASE, {
  hostname: h, url: url || ('https://' + h + '/download.html'),
  title: '金山毒霸下载', html: '<h1>金山毒霸下载</h1><p>安装包</p>'
});

/* ---------------------------------------------------------------- A. 归一化：两种语义 */
console.log('A) 归一化：例外通道保留显式 www，白/黑名单照旧剥掉');
A.registerCloudBad(['*.scopetest.test'], { replace: true });
A.registerCloudException(['www.scopetest.test'], { replace: true });
A.registerCloudOfficial(['www.whitescope.test'], { replace: true });

t('显式 www 的例外只命中自己', A.isCloudException('www.scopetest.test') === true);
t('显式 www 的例外不覆盖主域', A.isCloudException('scopetest.test') === false);
t('显式 www 的例外不覆盖 www 的子域', A.isCloudException('a.www.scopetest.test') === false);
t('显式 www 的例外不覆盖兄弟子域', A.isCloudException('dl.scopetest.test') === false);
t('白名单仍是旧语义（www 剥掉 = 整族）', A.isCloudOfficial('m.whitescope.test') === true,
  A.isCloudOfficial('m.whitescope.test'));

/* ---------------------------------------------------------------- B. 层级：拦整族 + 放一个 */
console.log('\nB) 优先级：例外压过通配黑名单，但只压住自己那一台主机');
t('被放行的主机 → exc', tierOf('www.scopetest.test') === 'exc/cloudException', tierOf('www.scopetest.test'));
t('同族其它主机 → bad', tierOf('dl.scopetest.test') === 'bad/cloudBlack', tierOf('dl.scopetest.test'));
t('主域本身 → bad', tierOf('scopetest.test') === 'bad/cloudBlack', tierOf('scopetest.test'));
t('路径级也放行（同一主机下的任意路径）', tierOf('www.scopetest.test', 'https://www.scopetest.test/any/path') === 'exc/cloudException');

/* ---------------------------------------------------------------- C. bug 修复：isKnownBad 认例外 */
console.log('\nC) isKnownBad / analyze() 与页面级结论一致（旧实现这里是 100/danger）');
t('isKnownBad 对例外主机为 false', A.isKnownBad('www.scopetest.test') === false,
  A.isKnownBad('www.scopetest.test'));
t('isKnownBad 对同族其它主机为 true', A.isKnownBad('dl.scopetest.test') === true);
const rOk = A.analyze(page('www.scopetest.test'), {});
t('analyze 对被放行主机：0/safe + skip=cloudException',
  rOk.score === 0 && rOk.level === 'safe' && rOk.skip === 'cloudException',
  rOk.score + '/' + rOk.level + ' skip=' + rOk.skip);
const rBad = A.analyze(page('dl.scopetest.test'), {});
t('analyze 对同族其它主机仍是 100/danger', rBad.score === 100 && rBad.level === 'danger',
  rBad.score + '/' + rBad.level);
t('内置例外仍能推翻内置黑名单（isKnownBad 分层没写反）',
  A.isKnownBad('chrome-china.net') === false, A.isKnownBad('chrome-china.net'));

/* ---------------------------------------------------------------- D. 路径级例外 */
console.log('\nD) 路径级例外：显式 www + 路径 → 只放行那个前缀');
A.registerCloudException(['www.pathtest.test/ok'], { replace: true });
t('前缀命中 → 放行',
  tierOf('www.pathtest.test', 'https://www.pathtest.test/ok') === 'exc/cloudException');
t('前缀下的子路径 → 放行',
  tierOf('www.pathtest.test', 'https://www.pathtest.test/ok/x') === 'exc/cloudException');
t('同主机其它路径 → 不放行',
  tierOf('www.pathtest.test', 'https://www.pathtest.test/no') !== 'exc/cloudException',
  tierOf('www.pathtest.test', 'https://www.pathtest.test/no'));

/* ---------------------------------------------------------------- E. 通配与清空 */
console.log('\nE) 通配例外照旧 + replace 能清干净');
A.registerCloudException(['*.wildtest.test'], { replace: true });
t('通配例外覆盖子域', A.isCloudException('a.wildtest.test') === true);
A.registerCloudException([], { replace: true });
t('replace + 空数组：精确表与后缀表都清空',
  A.isCloudException('www.scopetest.test') === false && A.isCloudException('a.wildtest.test') === false);

/* ---------------------------------------------------------------- F. 缓存失效 */
console.log('\nF) 注入例外后，之前缓存的「坏」结论必须失效');
A.registerCloudBad(['*.cachetest.test'], { replace: true });
A.registerCloudException([], { replace: true });
t('先查：未加例外时是坏', A.isKnownBad('www.cachetest.test') === true);
A.registerCloudException(['www.cachetest.test'], { replace: true });
t('后加例外：同一主机的旧结论被清掉', A.isKnownBad('www.cachetest.test') === false);

console.log('\n' + (fail === 0 ? '通过 ' : '失败 ') + (total - fail) + '/' + total);
process.exit(fail ? 1 : 0);
