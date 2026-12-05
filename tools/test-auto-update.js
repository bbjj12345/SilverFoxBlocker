#!/usr/bin/env node
/**
 * tools/test-auto-update.js —— 关于页两枚自动开关的测试（2026-11-28）
 *
 * 跑法：node tools/test-auto-update.js
 *
 * 背景：关于页「版本」「云端名单更新」两行各新增一枚开关（自动检查更新 / 自动更新），
 *   默认都开。真正干活的是后台闹钟，所以这里校验三件事：
 *   1) 版本比较：1.6.10 必须比 1.6.9 新（纯字典序会判反），前导 v / 空白要能吃掉；
 *   2) 云端名单的结构识别与「内容相同」判断（内容没变就只写 meta，不触发重注入）；
 *   3) 接线是否齐全：默认值、开关 id、后台闹钟名与消息名、样式里的加宽规则。
 *
 * 为什么单独测版本比较：这段只影响「工具栏图标标不标新」和关于页那一行提示，
 *   出错不会报错、也不会崩，只会安静地一直提示「已是最新」或永远标「新」。
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const BG = path.join(ROOT, 'background.js');
const OPT_JS = path.join(ROOT, 'ui', 'options.js');
const OPT_HTML = path.join(ROOT, 'ui', 'options.html');
const OPT_CSS = path.join(ROOT, 'ui', 'options.css');
const BG_BUNDLE = path.join(ROOT, 'bg', 'background-main.js');
const SRC_DOMAIN = path.join(ROOT, 'src', 'domain', 'autoupdate');
const SRC_APP = path.join(ROOT, 'src', 'app', 'autoupdate');

function slice(file, startMark, endMark) {
  const code = fs.readFileSync(file, 'utf8');
  const start = code.indexOf(startMark);
  const end = code.indexOf(endMark, start + 1);
  if (start < 0 || end < 0 || end <= start) throw new Error('定位失败：' + startMark);
  return code.slice(start, end);
}

// 5.3：版本比较 / 名单识别已下沉到 domain/autoupdate，经 bg bundle 导出（SF_BG.AUTO_VERSION / AUTO_CLOUD_PURE）。
// 不再从 background.js 抽函数体 —— 那样测的是旧位置，片段测试随源码移动而失效。
function loadVerHelpers() {
  const B = require(BG_BUNDLE);
  return { cmp: B.AUTO_VERSION.cmpVersion, norm: B.AUTO_VERSION.normTag };
}

function loadCloudHelpers() {
  const B = require(BG_BUNDLE);
  return { extract: B.AUTO_CLOUD_PURE.extractDomains, same: B.AUTO_CLOUD_PURE.sameList };
}

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ✓ ' + name); }
  else { fail++; console.log('  ✗ ' + name + (extra ? '  ← ' + extra : '')); }
}

console.log('== 1) 版本比较 ==');
const V = loadVerHelpers();
t('1.6.10 > 1.6.9（不能按字典序）', V.cmp('1.6.10', '1.6.9') === 1);
t('1.14.10 > 1.14.9', V.cmp('1.14.10', '1.14.9') === 1);
t('1.14.9 < 1.14.10', V.cmp('1.14.9', '1.14.10') === -1);
t('完全相同 → 0', V.cmp('1.14.10', '1.14.10') === 0);
t('前导 v 与空白被吃掉', V.cmp('  v1.14.10 ', '1.14.10') === 0);
t('本地更旧时线上更高（2.0.0 > 1.14.10）', V.cmp('2.0.0', '1.14.10') === 1);
t('线上更低时不算新版本', V.cmp('1.9.9', '1.14.10') === -1);
t('多段号缺位按 0 处理（1.14 == 1.14.0）', V.cmp('1.14', '1.14.0') === 0);
t('空值不会抛错', V.cmp('', '1.0.0') === 0 && V.cmp(null, undefined) === 0);
t('非数字段退化为字符串比较但不炸', V.cmp('1.14.10-beta', '1.14.10') !== 0);

console.log('== 2) 云端名单结构识别 ==');
const C = loadCloudHelpers();
const arr = ['a.com'];
t('裸数组', C.extract(arr) === arr);
t('{domains:[]}', C.extract({ domains: arr }) === arr);
t('{list:[]}', C.extract({ list: arr }) === arr);
t('{data:{domains:[]}}', C.extract({ data: { domains: arr } }) === arr);
t('字符串按行/逗号拆', C.extract('a.com\nb.com,c.com').length === 3);
t('{error:…} → null（不能写空名单）', C.extract({ error: 'x' }) === null);
t('相同顺序 → same', C.same(['a', 'b'], ['a', 'b']) === true);
t('仅顺序不同 → 视为变化（与设置页口径一致）', C.same(['b', 'a'], ['a', 'b']) === false);
t('长度不同 → 变化', C.same(['a'], ['a', 'b']) === false);
t('两边都空 → same', C.same([], []) === true);
t('空/undefined 不炸', C.same(undefined, null) === true);

console.log('== 3) 设置项与接线 ==');
/* 5.32：设置页按分区拆到 ui/options/ 之后，「设置页里有没有这段代码」不能再只看 options.js。
   这里把 options.js 与它拆出来的分区模块拼起来读 —— 断言问的是「页面整体有没有做这件事」，
   而不是「这段代码被放在哪个文件里」。 */
const OPT_PARTS = [OPT_JS].concat((function walk(dir) {
  const out = [];
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) out.push(...walk(full));
    else if (name.endsWith('.js')) out.push(full);
  }
  return out;
})(path.join(ROOT, 'ui', 'options')));
const js = OPT_PARTS.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const html = fs.readFileSync(OPT_HTML, 'utf8');
// 5.12：四条自动更新消息搬到 src/app/handlers/auto-update.js —— 断言读后台合集。
const bg = require('./lib/bg-src.js').readAll();
const css = fs.readFileSync(OPT_CSS, 'utf8');
// 5.3：自动更新逻辑已下沉；接线断言按归属检查对应源码，不再全压在 background.js。
const srcConfig = fs.readFileSync(path.join(SRC_APP, 'config.js'), 'utf8');
const srcNotify = fs.readFileSync(path.join(SRC_APP, 'notify.js'), 'utf8');
const srcCheck = fs.readFileSync(path.join(SRC_APP, 'check.js'), 'utf8');
const srcBadge = fs.readFileSync(path.join(SRC_APP, 'badge.js'), 'utf8');
/* 5.38：三组通道开关（六枚）默认全关；云端名单那枚仍默认开。 */
t('DEFAULTS 里三组通道开关默认全 false',
  ['autoCheckGithub', 'autoCheckEdge', 'autoCheckChrome', 'notifyGithub', 'notifyEdge', 'notifyChrome']
    .every((id) => js.includes(id + ': false')));
t('后台 flag 默认也读 false（三枚同一口径）',
  ['autoCheckGithub', 'autoCheckEdge', 'autoCheckChrome']
    .every((id) => fs.readFileSync(path.join(SRC_APP, 'ports.js'), 'utf8').includes(id + ': false')));
t('DEFAULTS 里 autoCloudUpdate 默认 true', /autoCloudUpdate:\s*true/.test(js));
t('六枚通道开关 + 云端开关的 id 都在 HTML 里',
  ['autoCheckGithub', 'autoCheckEdge', 'autoCheckChrome', 'notifyGithub', 'notifyEdge', 'notifyChrome', 'autoCloudUpdate']
    .every((id) => html.includes('id="' + id + '"')));
t('开关文案：「自动检查更新」「自动更新」', /自动检查更新/.test(html) && />自动更新</.test(html));
t('七枚开关都放在 about-row 行内（.about-toggle）：6 枚通道 + 1 枚云端', (html.match(/class="about-toggle"/g) || []).length === 7);
t('三组开关各自跟在对应按钮后面（GitHub → Edge → Chrome 顺序）',
  html.indexOf('id="checkUpdateBtn"') < html.indexOf('id="autoCheckGithub"') &&
  html.indexOf('id="autoCheckGithub"') < html.indexOf('id="autoCheckEdge"') &&
  html.indexOf('id="autoCheckEdge"') < html.indexOf('id="autoCheckChrome"'));
t('「自动更新」紧跟云端名单更新行（SF_CLOUD_TIP 之后）',
  html.indexOf('id="SF_CLOUD_TIP"') < html.indexOf('id="autoCloudUpdate"'));
t('collectSettings 带上六枚通道开关',
  ['autoCheckGithub', 'autoCheckEdge', 'autoCheckChrome', 'notifyGithub', 'notifyEdge', 'notifyChrome']
    .every((id) => js.includes(id + ": ($('" + id + "')")));
t('改动即时写 sync（不必点保存）', /(?:PF|chrome)\.storage\.sync\.set\(\{ \[key\]: on \}\)/.test(js));
t('打开开关会立刻通知后台', /SF_AUTO_CHECK_NOW/.test(js) && /SF_AUTO_CLOUD_NOW/.test(js));
t('后台有两条闹钟名', /VER_ALARM = 'sfAutoCheckUpdateAlarm'/.test(srcConfig) && /CLOUD_ALARM = 'sfAutoCloudSyncAlarm'/.test(srcConfig));
t('闹钟按名字登记进唯一分派表（原来是 5 个监听器各认各的）',
  /ALARM_REG\.define\(SF_AUTO_VER_ALARM/.test(bg) && /ALARM_REG\.define\(SF_AUTO_CLOUD_ALARM/.test(bg) &&
  (bg.match(/PF\.alarms\.onAlarm\.addListener/g) || []).length === 1);
t('后台有立即执行的消息分支', /msg\.type === 'SF_AUTO_CHECK_NOW'/.test(bg) && /msg\.type === 'SF_AUTO_CLOUD_NOW'/.test(bg));
t('自动同步只在内容变化时写名单（否则只写 meta）', /if \(!sameW\) payload\[SF_AUTO_CLOUD_KEYS\.white\]/.test(bg));
t('自动同步两份并行、任一失败不写盘', /Promise\.all\(\[sfAutoPull\('white'\), sfAutoPull\('black'\)\]\)/.test(bg));
t('清洗复用 analyzer（不自己洗一套）', /A\.sanitizeCloudDomains\(arr, \{ allowWild: true, listKind: listKind \}\)/.test(bg));
// 官网映射的纯逻辑已下沉 domain/autoupdate/correct.js；后台只负责把 iocs 能力注入进去。
t('官网映射复用 iocs（纯逻辑在领域层，宿主能力注入）',
  /normalizeSites\(sitesRaw/.test(fs.readFileSync(path.join(ROOT, 'src', 'domain', 'autoupdate', 'correct.js'), 'utf8')) &&
  /I\.normalizeCorrectSites\.bind\(I\)/.test(bg));
/* 5.37：用户要求关于页「直接占据整个屏幕」→ max-width: none（其它页仍受 920px 约束）。 */
t('关于页整屏宽（max-width: none，且只对 about 生效）', /\.content:has\(#about\.active\) \{\s*max-width: none;/.test(css) && /\.content \{[^}]*max-width: 920px/.test(css));
t('加宽同时收窄内边距（否则 1080 窗口看不出变化）', /\.content:has\(#about\.active\) \{[\s\S]*?padding-left: clamp\(16px, 3\.2vw, 44px\)/.test(css));
t('窄窗口收起开关文字', /\.about-row \.about-toggle-txt \{ display: none; \}/.test(css));

/* ---- 2026-11-29：系统通知开关（默认关）+ 工具栏徽标的还原 ----
   这两件事都是「不报错、只是安静地不生效」的类型：
   开关没接上线 = 用户勾了也不弹；徽标只在成功那一刻写一次 = 重载后红点消失。
   所以这里逐条钉住接线。 */
t('系统通知开关 id 在 HTML 里（三组各一枚）', /id="notifyGithub"/.test(html) && /id="notifyEdge"/.test(html) && /id="notifyChrome"/.test(html));
t('系统通知开关紧跟同组的「自动检查更新」（同一列竖排）',
  /id="autoCheckGithub"[\s\S]{0,900}id="notifyGithub"/.test(html) && /id="autoCheckEdge"[\s\S]{0,900}id="notifyEdge"/.test(html));
t('系统通知默认关（notifyGithub / Edge / Chrome 三枚全 false）', js.includes('notifyGithub: false'));
t('系统通知开关不触发检查（runtimeMsg 传 null）',
  js.includes("bindOne('notify' + ch, 'notify' + ch, null, false)"));
t('collectSettings 带上系统通知开关', js.includes("notifyChrome: ($('notifyChrome')"));
t('后台按通道读通知开关、默认 false',
  srcNotify.includes('s[switchKey] !== true') && srcConfig.includes("VER_NOTIFY_KEYS = { github: 'notifyGithub'"));
t('同一版本只提醒一次（sfNotifiedVersion）',
  /NOTIFIED_VER_KEY = 'sfNotifiedVersion'/.test(srcConfig) && /normTag\(o\[NOTIFIED_KEY\]\) === tag/.test(srcNotify));
t('徽标只有一个出口 sfUpdateBadgeApply', /function sfUpdateBadgeApply/.test(bg) && /return AUTO_BADGE\.apply/.test(bg));
t('闸门跳过时也还原徽标（不再干等 6 小时）',
  srcCheck.includes("skipped: 'off', channel: ch") && srcCheck.includes("skipped: 'not-due'"));
t('worker 唤醒即按缓存还原徽标',
  /sfAutoEnsureAlarm\(SF_AUTO_CLOUD_ALARM, SF_AUTO_CLOUD_PERIOD, 5\);\s*[\s\S]{0,400}sfUpdateBadgeRestore\(\)/.test(bg));
t('手动查到的更新也交给后台（SF_UPDATE_NOTIFY）',
  /msg\.type === 'SF_UPDATE_NOTIFY'/.test(bg) && /type: 'SF_UPDATE_NOTIFY'/.test(js));
t('点通知打开关于页并高亮版本行', /options\.html#sec=about&hl=ver/.test(srcNotify) && /hl=ver/.test(js));
t('通知开关竖排容器样式', /\.about-row \.about-toggle-stack \{/.test(css));

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exit(fail ? 1 : 0);
