// 反馈邮件「构建标识」回归（2026-11-29）
// 用法：node tools/test-feedback-build-tag.js
//
// 背景：Chromium 线与 Firefox 线共用同一个 Cloudflare Worker / 收件邮箱。
//   没有标识时，作者收到反馈无法判断该去哪条线复现，所以 sfbSendFeedback 在发送前
//   把「渠道 / 扩展版本 / 判据」追加到正文末尾。本测试锁住三件事：
//     ① 标识内容与 manifest 真实形态一致（包串线会被抓出来）；
//     ② 追加后正文不超过 Worker 的 2000 字校验，且标识本身不被截断；
//     ③ 标识无开关：不读 storage、不改用户输入、只动 message 不动 contact。
//
// 做法：从 ui/options.js 里截取真实代码（SFB_BUILD … sfbSendFeedback），
//   配假 chrome + 假 sfbPostFeedback 跑一遍，断言最终发出去的 payload。

const fs = require('fs');
const path = require('path');
const vm = require('vm');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}

const ROOT = path.join(__dirname, '..');
/* 5.32：构建标识 / 发送出口整块搬到 ui/options/about/feedback.js —— 截取源跟着实现走。 */
const SRC = fs.readFileSync(path.join(ROOT, 'ui', 'options', 'about', 'feedback.js'), 'utf8');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));

// ---- 截取真实代码段：从 SFB_BUILD 到 sfbSendFeedback 结束 ----
const start = SRC.indexOf('var SFB_BUILD');
const endMark = '/* 旧实现（2026-11-27 之前）：不带签名';
const end = SRC.indexOf(endMark);
t('能在 feedback.js 里定位到构建标识代码段', start >= 0 && end > start,
  `start=${start} end=${end}`);
if (start < 0 || end < 0 || end <= start) {
  console.log('\n共 %d 通过 / %d 失败', pass, fail);
  process.exit(1);
}
const SEG = SRC.slice(start, end);

// 顺序要求：标识必须真的接在唯一的上报出口 sfbSendFeedback 里
t('sfbSendFeedback 在截取段内且只出现一次',
  (SEG.match(/function sfbSendFeedback\s*\(/g) || []).length === 1);
t('发送前对 message 追加标识（唯一出口，两条邮件通道都覆盖）',
  /if \(typeof p\.message === 'string'\) p\.message = sfbStampBuildInfo\(p\.message\);/.test(SEG));
t('标识在签名之前就位（签名与发送共用同一个 body 字符串）',
  SEG.indexOf('sfbStampBuildInfo(p.message)') < SEG.indexOf('return sfbPostFeedback(endpoint, p)'));
t('只改 message，不碰 contact',
  !/p\.contact\s*=/.test(SEG));
t('标识逻辑不读 storage / 不受设置影响', !/storage/.test(SEG));
t('标识逻辑不读 navigator.userAgent（不采集设备信息）', !/userAgent/.test(SEG));

// ---- 按本包 manifest 的真实形态搭假环境 ----
const bg = MANIFEST.background || {};
const isFFBuild = Array.isArray(bg.scripts) && !bg.service_worker;
const prefix = isFFBuild ? 'moz-extension://test-uuid/' : 'chrome-extension://test-id/';
const expectedChannel = isFFBuild ? 'firefox' : 'chromium';
const expectedLine = isFFBuild ? 'Firefox 专用线' : 'Chromium 专用线';

let captured = null;
/* 5.27：ui/options.js 的宿主调用改为经平台层产物 ui/host.js（import * as PF）。
   这里按真实形态注入 PF；chrome 也留着 —— 少数注释/旧分支仍提到它，
   但被测代码只读 PF。 */
const HOSTFAKE = {
  runtime: {
    getURL: function () { return prefix; },
    getManifest: function () { return MANIFEST; },
    lastError: null
  }
};
const ctx = {
  PF: HOSTFAKE,
  chrome: HOSTFAKE,
  // 真实的 sfbPostFeedback 在这里换成「记下 payload 就算成功」——本测试只关心客户端发了什么
  sfbPostFeedback: function (endpoint, payload) { captured = payload; return Promise.resolve({ ok: true }); },
  sfbTurnstileWait: function () { return Promise.reject(new Error('n/a')); },
  console: console
};
ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(SEG + '\n;globalThis.__send = sfbSendFeedback; globalThis.__tag = sfbBuildTag;'
  + ' globalThis.__stamp = sfbStampBuildInfo; globalThis.__build = SFB_BUILD;', ctx);

t('SFB_BUILD.clientId 与本包 manifest 形态一致',
  ctx.__build.clientId === expectedChannel, ctx.__build.clientId + ' vs ' + expectedChannel);
t('SFB_BUILD.line 与本包形态一致',
  ctx.__build.line === expectedLine, ctx.__build.line);

const tag = ctx.__tag();
t('标识含渠道行', tag.indexOf('渠道：' + expectedLine) !== -1, tag);
t('标识含当前扩展版本', tag.indexOf('扩展版本：' + MANIFEST.version) !== -1, tag);
t('标识含判据（运行时探针）', /判据：(moz-extension|chrome-extension|background\.scripts|background\.service_worker)/.test(tag), tag);
t('构建与运行时一致时不出现「不一致」告警', tag.indexOf('不一致') === -1, tag);

// ---- 长度上限：Worker 端 feedbackText.length > 2000 直接 400 ----
const LONG = 'x'.repeat(2600);
const stamped = ctx.__stamp(LONG);
t('超长正文被截断后仍 <= 2000 字符', stamped.length <= 2000, stamped.length);
t('截断只发生在用户正文，标识完整保留', stamped.slice(-tag.length) === tag);

const short = ctx.__stamp('页面打不开，控制台报了错');
t('普通正文原样保留在标识之前',
  short.indexOf('页面打不开，控制台报了错') === 0 && short.indexOf(tag) > 0);
t('正文与标识之间有空行分隔', short.indexOf('\n\n' + tag) !== -1);

// ---- 端到端：调用真实的 sfbSendFeedback，看最终 payload ----
(async function () {
  await ctx.__send('https://api.example.org/', { message: '你好，这里有问题', contact: 'me@example.com' }, {});
  t('请求真的发出去了', !!captured);
  t('payload.message 带标识', !!captured && String(captured.message).indexOf('渠道：' + expectedLine) !== -1);
  t('payload.message 保留用户原文', !!captured && String(captured.message).indexOf('你好，这里有问题') === 0);
  t('payload.contact 原样不动', !!captured && captured.contact === 'me@example.com');
  t('payload.client 上送短标识', !!captured && captured.client === expectedChannel, captured && captured.client);
  t('payload.clientVersion 上送扩展版本',
    !!captured && captured.clientVersion === MANIFEST.version, captured && captured.clientVersion);
  t('payload 里没有额外的人机验证字段',
    !!captured && !('turnstileToken' in captured) && !('turnstileFallback' in captured));

  console.log('\n共 %d 通过 / %d 失败', pass, fail);
  process.exit(fail ? 1 : 0);
})();
