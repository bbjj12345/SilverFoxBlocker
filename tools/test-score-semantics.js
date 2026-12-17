/**
 * tools/test-score-semantics.js —— 「分数 / 等级 / 理由」三者一致 + 权重只有一个含义（2026-12-14）
 *
 * 背景（用户实测两张截图）：
 *   ① www.tubagongju.cn/download.html 只有 34 分，依据里却写着
 *      「组合信号升级…判定为具有较高风险」，徽章还是「保持警惕」—— 等级、分数、理由互相打脸。
 *   ② 设置页「假冒官方话术 权重 16」让人以为命中一次加 16 分，实际每处 +4、最多 +16（1 处 = 4 分），
 *      于是 30 + 4 = 34 被当成「算错了」。根因是**同一个控件承载两套语义**：
 *      没动过时那个数字是「上限」，动过之后变成「固定加分」（引擎直接覆盖 r.weight）。
 *
 * 本文件锁三件事：
 *   A. 升级即抬分：判到 danger 时 score 不得低于 danger 线；
 *   B. 回退即同进同退：结论退回上一等级时，升级那条理由必须一起撤掉，并补上「判定维持」；
 *   C. 权重只有一种含义（上限）：用户改它 = 等比缩放分流分值，动态维度不再被压成常量。
 */

const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const A = require(path.join(ROOT, 'rules/analyzer.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); return; }
  fail++;
  console.log('  ✗ ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra)));
}
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const BASE = {
  protocol: 'https:', html: '', links: [], scripts: [], iframeSrcs: [],
  metrics: { domElementCount: 900, textLength: 4000 }, title: ''
};
function cloudLinks(n) {
  const all = [
    { href: 'https://pan.quark.cn/s/a', text: '夸克网盘', hostname: 'pan.quark.cn' },
    { href: 'https://pan.baidu.com/s/b', text: '百度网盘', hostname: 'pan.baidu.com' },
    { href: 'https://pan.xunlei.com/s/c', text: '迅雷云盘', hostname: 'pan.xunlei.com' },
    { href: 'https://www.aliyundrive.com/s/d', text: '阿里云盘', hostname: 'www.aliyundrive.com' }
  ];
  return all.slice(0, n);
}
/* 一张「下载交付页」：4 个网盘入口 + 若干普通链接（把下载占比压到 30% 以下，避免链接分析掺进来） */
function deliverPage(host, title) {
  const nav = [];
  for (let i = 0; i < 16; i++) nav.push({ href: '/p/' + i + '.html', text: '文章' + i, hostname: host });
  return Object.assign({}, BASE, {
    hostname: host, url: 'https://' + host + '/download.html',
    title: title, html: '<h1>' + title + '</h1><p>安装包</p><p>客户端</p>',
    links: cloudLinks(4).concat(nav)
  });
}
const reasonBy = (r, re) => (r.reasons || []).filter((x) => re.test(String(x.label || '')))[0] || null;

/* ---------------------------------------------------------------- A. 升级即抬分 */
// ★ 2026-12-14：夹具主机名由 tubagongju.test 改成中性的 softdlhub.test。
//   原因是本轮把「图吧工具箱」的品牌词（tbtool / tubagongju / tuba）补进词库后，
//   tubagongju.test 自己就会命中「域名仿冒官方品牌」（60 分 STRONG），
//   本组「基准页分数应低于危险线」的前提会被这条无关维度破坏。
//   旧：A.analyze(deliverPage('tubagongju.test', …))
console.log('A) 组合信号升级：等级与分数必须同一侧');
const weak = A.analyze(deliverPage('softdlhub.test', '图吧工具箱'), {});
t('基准页（无「官方」话术）不升级，分数低于危险线', weak.level !== 'danger' && weak.score < weak.threshold, weak.score + '/' + weak.level);

const esc = A.analyze(deliverPage('softdlhub.test', '图吧工具箱官方下载'), {});
const combo = reasonBy(esc, /组合信号升级|Combined signals/);
t('同一页出现「官方」话术后触发组合升级', !!combo && esc.level === 'danger', esc.score + '/' + esc.level);
t('升级后分数被抬到危险线（不再出现「34 分却写较高风险」）', esc.score >= esc.threshold, esc.score + '/' + esc.threshold);
t('升级那条理由带 combo 标记（供回退时识别）', !!combo && combo.combo === true, combo && combo.combo);
t('抬分幅度记在这条理由上（依据逐条相加仍等于总分）',
  esc.score === (esc.reasons || []).reduce((n, r) => n + (r.weight || 0), 0) && combo.weight > 0,
  [esc.score, (esc.reasons || []).reduce((n, r) => n + (r.weight || 0), 0), combo.weight]);
t('抬分不改变其它维度的加分（网盘仍是 30）', (reasonBy(esc, /网盘/) || {}).weight === 30, (reasonBy(esc, /网盘/) || {}).weight);

/* ---------------------------------------------------------------- B. 回退同进同退 */
console.log('\nB) 结论回退：等级、分数、理由一起退回');
/* 说明：A 段把「升级」改成同步抬分之后，真实页面里「升级被判定缺支撑」已很难发生
   （分差会被抬到 ≥12）。这里按函数契约直接造一对 input：同一次判定的两种结论，
   上一次 warn、这一次 danger、分差 4 —— 正是旧实现会「结论退回、理由留下」的输入。 */
const escalated = A.analyze(deliverPage('softdlhub.test', '图吧工具箱官方下载'), {});
const prev2 = JSON.parse(JSON.stringify(escalated));
prev2.level = 'warn';
prev2.score = escalated.score - 4;
prev2.analyzed = true;
t('前提：上一次 warn、这一次 danger，且分差 < 12（升级缺支撑）',
  prev2.level === 'warn' && escalated.level === 'danger' && (escalated.score - prev2.score) < 12,
  prev2.score + '/' + prev2.level + ' → ' + escalated.score + '/' + escalated.level);

const held = A.stabilizeVerdict(prev2, escalated);
t('回退后等级 = 上一次（warn）', held.level === 'warn' && held.stabilized === true, held.level);
t('回退后不再残留「组合信号升级」这条结论', !reasonBy(held, /组合信号升级|Combined signals/),
  (held.reasons || []).map((x) => (typeof x.label === 'string' ? x.label : x.label && x.label.code)));
/* 「等级保持稳定」在引擎里是事实码节点（与其它理由同形），由入口/内容脚本统一叙述；
   这里按节点码认它，同时下面的源码护栏确认上层真的叙述了。 */
const isHeldNode = (r) => !!r && (r.code === 'LBL_VERDICT_HELD' || r.label === 'LBL_VERDICT_HELD' ||
  (r.label && r.label.code === 'LBL_VERDICT_HELD') ||
  /等级保持稳定|Verdict held steady/.test(String(r.label || '')));
t('回退后补上「等级保持稳定」这条解释（旧实现只写进 rawReasons，界面看不到）',
  (held.rawReasons || []).some(isHeldNode),
  (held.rawReasons || []).map((r) => (typeof r.label === 'string' ? r.label : r.label && r.label.code)));
t('rawReasons 与 reasons 数量对得上（切语言重画不会多出/少掉一条）',
  (held.rawReasons || []).length === (held.reasons || []).length,
  [(held.rawReasons || []).length, (held.reasons || []).length]);
t('内容脚本按 rawReasons 统一叙述（否则节点会以 [object Object] 露到界面上）',
  /SF\.narrateReasons\(result\.rawReasons\)/.test(read('src/content/main.js')));
t('回退不改写分数明细（分数仍是这一次算出来的）', held.score === escalated.score, [held.score, escalated.score]);

/* ---------------------------------------------------------------- C. 权重只有一种含义 */
console.log('\nC) 「权重」= 上限；改它 = 等比缩放，不把动态维度压成常量');
const cat = (id) => (A.CATEGORIES || []).filter((c) => c.id === id)[0] || {};
t('linkAnalysis 上限 = 24（旧 50 是 2026-10-27 重写前的口径）', cat('linkAnalysis').weight === 24, cat('linkAnalysis').weight);
t('fakeOfficial：上限 16、单价 4', cat('fakeOfficial').weight === 16 && cat('fakeOfficial').perHit === 4, cat('fakeOfficial'));
t('crossDomainDownload：上限 20、单价 10', cat('crossDomainDownload').weight === 20 && cat('crossDomainDownload').perHit === 10, cat('crossDomainDownload'));
t('每一项的上限都等于「检测器最多能给的分」（没有第二套数字）',
  ['fakeOfficial', 'linkAnalysis', 'crossDomainDownload', 'codeEngineering', 'socialEngineering', 'lowQuality']
    .every((id) => typeof cat(id).weight === 'number' && cat(id).weight > 0));

const page = deliverPage('softdlhub.test', '图吧工具箱官方下载');
const def = A.analyze(page, {});
const defFO = reasonBy(def, /假冒官方/);
t('默认：1 处「官方」话术 = +4 分（不是 16）', defFO && defFO.weight === 4, defFO && defFO.weight);

const dbl = A.analyze(page, { weights: { fakeOfficial: 32 } });
const dblFO = reasonBy(dbl, /假冒官方/);
t('权重 16 → 32：单价按比例变成 8（4 × 32/16），不是被覆盖成 32', dblFO && dblFO.weight === 8, dblFO && dblFO.weight);

const half = A.analyze(page, { weights: { fakeOfficial: 8 } });
t('权重 16 → 8：单价变成 2', (reasonBy(half, /假冒官方/) || {}).weight === 2, (reasonBy(half, /假冒官方/) || {}).weight);

const flat2 = A.analyze(page, { weights: { cloudDiskDist: 60 } });
t('固定分维度同样按比例缩放：网盘 30 → 60', (reasonBy(flat2, /网盘/) || {}).weight === 60, (reasonBy(flat2, /网盘/) || {}).weight);

const oldDom = Object.assign({}, deliverPage('site.test', '普通站点'), { domainAgeDays: 2000 });
const neg = A.analyze(oldDom, { weights: { domainAge: 30 } });
const negR = (neg.reasons || []).filter((x) => x && x.weight < 0)[0];
t('负分维度缩放后仍是负分（老域名 60 → 30 时，-20 变 -10）', !!negR && negR.weight === -10, negR && negR.weight);

/* ---------------------------------------------------------------- D. 文案与界面口径 */
console.log('\nD) 文案：把「每处 +4 / 最多 +16」说清楚');
const FACTS = read('src/i18n/catalog/facts.js');
t('维度说明写明「每处 +4 分、最多 +16 分」',
  /每处 \+4 分/.test(FACTS) && /最多 \+16 分/.test(FACTS));
t('英文说明同样写明 +4 / +16',
  /\+4 per occurrence/.test(FACTS) && /capped at \+16/.test(FACTS));
t('说明里写明「权重 = 上限」（避免再被读成「命中一次加 16」）', /「权重」= 这项的上限/.test(FACTS));
t('链接分析的说明不再写「封顶 50 分」，改为 16+8、最多 24',
  !/封顶 50 分/.test(cat('linkAnalysis').desc || '') && /最多 \+24 分/.test(cat('linkAnalysis').desc || ''),
  cat('linkAnalysis').desc);

const DET = read('ui/options/detect/index.js');
t('权重输入框的提示改成「调的是上限、按比例缩放」',
  /title="调整权重：这里调的是该项的上限/.test(DET) && !/title="调整权重：保存设置后/.test(DET));
t('界面不动态拼「（每处 +N）」这类句子（进不了词典，英文界面会留中文）',
  !/'\uff08每处 \+'/.test(DET) && !/（每处 \+'/.test(DET));

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
