// 图吧工具箱（tbtool.cn）仿冒域覆盖 + 词根限定词护栏（2026-12-14）
// 用法：node tools/test-brand-tuba.js
// 背景：用户确认官方只有 tbtool.cn，t8tool.cn / tubapro.com / tubaapp.net / tbtools.net /
//       tubatool.org / tubaw.cn 等「之流」全是仿冒，要求能拦下来并引导到官网。
// 本文件锁四件事：
//   ① 词库覆盖：tbtool / tubagongju / tbgjx 三个写法 + tuba 词根（必须带限定词）都能命中；
//   ② 误报护栏：裸 tuba 与「tubatu（土巴兔）/ tubemate / tubes」一律放过；
//   ③ 官网唯一：tbtool.cn 走白名单直接放行；同 SLD 的其它后缀（tbtool.com/net）算抢注，不再豁免；
//   ④ 引导去向：被拦后「访问正确的页面」解析到 tbtool.cn，且不把土巴兔指过去。
const A = require('../rules/analyzer.js');
const I = require('../rules/iocs.js');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const spoof = (h) => A.detectSpoof(h, { verifiedIcp: false });
const brandOf = (h) => (spoof(h) || {}).brand || '';
function page(h, title) {
  return {
    hostname: h, url: 'https://' + h + '/download.html', protocol: 'https:',
    title: title || '图吧工具箱下载', html: '<h1>' + (title || '图吧工具箱下载') + '</h1><p>安装包 最新版</p>',
    links: [
      { href: 'https://pan.baidu.com/s/x', text: '百度网盘', hostname: 'pan.baidu.com' },
      { href: 'https://pan.quark.cn/s/y', text: '夸克网盘', hostname: 'pan.quark.cn' },
      { href: '/dl/setup.exe', text: '本地下载', hostname: h }
    ],
    scripts: [], iframeSrcs: [], metrics: { domElementCount: 900, textLength: 4000 }
  };
}

/* ---------------------------------------------------------------- 1. 数据面 */
console.log('\n1) 词库与规则表');
for (const k of ['tbtool', 'tubagongju', 'tbgjx', '图吧工具箱', 'tuba']) {
  t('BRAND_KEYWORDS 含 ' + k, I.BRAND_KEYWORDS.indexOf(k) !== -1);
}
const R = I.BRAND_QUALIFIER_RULES || {};
t('tuba 是词根（bare=none，裸用不算仿冒）', R.tuba && R.tuba.bare === 'none', JSON.stringify(R.tuba && R.tuba.bare));
t('tbtool 是完整品牌词（bare=spoof，裸用照常算仿冒）', R.tbtool && R.tbtool.bare === 'spoof', JSON.stringify(R.tbtool && R.tbtool.bare));
t('tbtool 的限定词含 toolbox / xz / dl', ['toolbox', 'xz', 'dl'].every((q) => R.tbtool.quals.indexOf(q) !== -1));
t('单一官网品牌表含 tbtool / tubagongju / tbgjx',
  ['tbtool', 'tubagongju', 'tbgjx'].every((x) => I.BRAND_SOLE_DOMAINS.indexOf(x) !== -1),
  JSON.stringify(I.BRAND_SOLE_DOMAINS));

/* ---------------------------------------------------------------- 2. 覆盖 */
console.log('\n2) 仿冒域必须命中');
// 用户直接上报的五个 + 常见变体；每条都写明「命中形态」，漏检时一眼能看出是哪条规则没生效。
const HITS = [
  ['t8tool.cn', 'tbtool', '数字形近（8↔b）'],
  ['tbtools.net', 'tbtool', '加 s'],
  ['tbtool.com', 'tbtool', '同 SLD 抢注'],
  ['tbtool.net', 'tbtool', '同 SLD 抢注'],
  ['tbtoolbox.com', 'tbtool', '品牌 + 限定词'],
  ['tbtoolxz.com', 'tbtool', '品牌 + 下载词缀'],
  ['tubapro.com', 'tuba', '词根 + pro'],
  ['tubaapp.net', 'tuba', '词根 + app'],
  ['tubatool.org', 'tuba', '词根 + tool'],
  ['tubatoolbox.cn', 'tuba', '词根 + toolbox'],
  ['tubaw.cn', 'tuba', '词根 + w（网）'],
  ['tubagongju.cn', 'tubagongju', '全拼'],
  ['tubagongju.com', 'tubagongju', '全拼'],
  ['tbgjx.com', 'tbgjx', '拼音缩写'],
  ['tbtool.cn.evil.top', 'tbtool', '官方域整段照抄']
];
for (const [h, brand, why] of HITS) {
  t('命中 ' + h + '（' + why + '）', brandOf(h) === brand, JSON.stringify(spoof(h)));
}

/* ---------------------------------------------------------------- 3. 误报护栏 */
console.log('\n3) 合法站点不得命中');
// 裸 tuba 是乐器词；tubatu.com 是土巴兔官网（家装平台，与图吧工具箱毫无关系）；
// tubemate / tube8 是另一类产品。这一组是「词根限定词规则」存在的全部理由。
for (const h of ['tuba.com', 'tuba.cn', 'tubas.net', 'tubatu.com', 'www.tubatu.com',
  'tubemate.net', 'tube8.com', 'tubes.com', 'matuba.com', 'tubleron.com']) {
  t('不误判 ' + h, !spoof(h), JSON.stringify(spoof(h)));
}

/* ---------------------------------------------------------------- 4. 官网放行与抢注 */
console.log('\n4) 官网 tbtool.cn 放行，同 SLD 的其它后缀不算自有站点');
for (const h of ['tbtool.cn', 'www.tbtool.cn', 'dl.tbtool.cn']) {
  t('官方域 ' + h + ' 在白名单里', A.isOfficialDomain(h));
  const r = A.analyze(page(h, '图吧工具箱 官网'), {});
  t('官方域 ' + h + ' 判安全（0 分）', r.score === 0 && r.level === 'safe', r.score + '/' + r.level);
}
t('官方域不被自己的品牌词反判为仿冒', !spoof('tbtool.cn') && !spoof('www.tbtool.cn'));

/* ---------------------------------------------------------------- 5. 拦截与引导 */
console.log('\n5) 仿冒页判危 + 引导到官网');
for (const h of ['t8tool.cn', 'tubapro.com', 'tbtools.net', 'tubatool.org', 'tubaw.cn']) {
  const r = A.analyze(page(h), {});
  t(h + ' 判 danger 且带「域名仿冒」依据', r.level === 'danger' && r.reasons.some((x) => /域名仿冒/.test(x.label)),
    r.score + '/' + r.level);
}
for (const h of ['t8tool.cn', 'tubapro.com', 'tbtools.net', 'tubatool.org', 'tubaw.cn', 'tbgjx.com']) {
  const c = A.resolveCorrectSite(h);
  t('「访问正确的页面」把 ' + h + ' 指到 tbtool.cn', c && c.domain === 'tbtool.cn', JSON.stringify(c && c.domain));
}
// 反向护栏：土巴兔若因别的原因被拦，按钮不能把用户送去图吧工具箱
t('土巴兔 tubatu.com 不会被指到 tbtool.cn', !A.resolveCorrectSite('tubatu.com'),
  JSON.stringify(A.resolveCorrectSite('tubatu.com')));

/* ---------------------------------------------------------------- 6. 污染面 */
console.log('\n6) 新词没有改变其它品牌的判定');
// 取 huorong-safe.com：这是基线（12-01）就能命中的形态，用它才能证明「本轮没动到别人」。
// 注：huorongsafe.com 在基线里本来就判不出来（'safe' 不在通用词缀表），不是本轮引入的回归。
t('火绒仿冒仍按原判命中（huorong-safe.com）', brandOf('huorong-safe.com') === 'huorong', brandOf('huorong-safe.com'));
t('火绒官网仍放行（huorong.cn）', A.analyze(page('huorong.cn'), {}).score === 0);
// 词根不进编辑距离分支：tubu.com 与 tuba 只差一个字母，若词根也走 typo 判定就会被误判。
// （SPOOF_KEYWORDS / SPOOF_KEYWORDS_LONG 是引擎内部常量、不在 analyzer 的对外 API 上，
//   所以这里用行为断言，而不是去摸内部数组 —— 行为断言才是用户真正看到的边界。）
t('词根不参与编辑距离（tubu.com 不因与 tuba 差一字母被判仿冒）', !spoof('tubu.com'), JSON.stringify(spoof('tubu.com')));
t('完整品牌词照常参与（tbtool.cc 命中）', brandOf('tbtool.cc') === 'tbtool', brandOf('tbtool.cc'));

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '（失败 ' + fail + '）' : ''));
process.exit(fail ? 1 : 0);
