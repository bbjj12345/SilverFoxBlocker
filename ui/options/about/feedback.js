/*
 * ui/options/about/feedback.js —— 「关于」页的邮件反馈链路（唯一实现）
 *
 * 5.32 从 ui/options.js 整块搬出（原 16-657 行）。搬的时候**一个字都没改**，
 *   因为这段里每一处细节都是线上踩出来的（见下面各段注释里的日期）。
 *
 * 分四层，只有「唯一出口」会被页面直接调用：
 *   ① 失败诊断   sfbDescribeMailFailure / sfbReportMailFailure —— 网络层与 HTTP 层分开讲
 *   ② 请求签名   sfbSignHeaders / sfbFeedbackSecret             —— HMAC，密钥见 feedback-config.js
 *   ③ 人机验证   sfbTurnstileWait / sfbChallengeUrl             —— 服务端回 TURNSTILE_REQUIRED 时才走
 *   ④ 唯一出口   sfbSendFeedback → sfbPostFeedback              —— 追加构建标识、签名、POST
 *
 * 与页面其它部分的耦合为零：本文件**不读设置、不碰页面 DOM**（只往调用方给的 mount 点里塞
 *   Turnstile 控件），所以删掉整个「反馈」功能，设置页只是少两块表单，其余一行不用改。
 */

import { SFB_FEEDBACK } from '../../feedback-config.js';
/* 宿主能力（扩展 ID / 版本号 / getURL）仍走平台层产物 —— 本文件不直接摸 chrome.*（R-2b）。 */
import * as PF from '../../host.js';

/* ===== 邮件反馈失败诊断（2026-11-27） =====
 * 背景：反馈页原先对任何失败都只显示「发送失败，请稍后重试。」——
 *   fetch 的 .catch 把异常整块吞掉，用户在新电脑上既不知道是断网、DNS、代理，
 *   还是服务端 429/500，只能盲猜。这里把「阶段 + 错误码 + 人话解释 + 接口主机名」拆开显示。
 *
 * 两层失败要分开讲，因为排查方向完全不同：
 *   ① 网络层（请求根本没到服务端）：fetch 抛 TypeError('Failed to fetch') / AbortError。
 *      浏览器出于安全**不告诉 JS 具体原因**，所以只能列出最常见的四种（断网 / DNS / 代理防火墙 / 跨域）。
 *   ② HTTP 层（请求到了，服务端回了非 2xx）：状态码本身可读，且 Worker 会在 body 里带 { error: "中文原因" }，
 *      优先显示服务端自己的话，比客户端猜更准。
 * 严格只读前端返回值，不新增任何请求、不采集任何额外信息。
 *
 * 2026-11-27 修订：文案改为固定版式（网络层四行 / HTTP 层两行，见 sfbMailNetText），
 *   并把「诊断」做成有证据的结论：可达性探测（no-cors HEAD）区分「网络不通」与「跨域被拒」，
 *   探测不通时再用公共 DoH 查一次反馈接口自身域名，把「DNS 解析失败」与「解析得出但连接被拦（防火墙）」
 *   分开。DoH 只查这一个域名（接口自己），不涉及用户任何浏览数据。
 */
var SFB_MAIL_HTTP_HINT = {
  400: '请求被服务端拒绝：反馈内容为空、格式不对或超过 2000 字',
  401: '服务端鉴权失败：签名缺失、已过期或密钥不一致（多为本机时间偏差超过 5 分钟）',
  403: '被服务端拒绝：该来源未被允许，或该接口已关闭',
  404: '接口地址不存在：Worker 可能已改名、未部署或被回滚',
  405: '请求方法不被允许：接口契约已变更',
  408: '服务端等待请求超时',
  413: '内容过大，超出服务端限额',
  415: '服务端不接受该内容类型',
  429: '提交过于频繁：已触发服务端限流，或达到当日发送上限',
  500: '服务端内部错误：通常是发信服务（Brevo）返回异常',
  502: '网关错误：Worker 上游服务不可用',
  503: '服务暂不可用：Worker 未配置签名密钥，或正在维护',
  504: '网关超时：Worker 未及时响应'
};

function sfbEndpointHost(endpoint) {
  try { return new URL(endpoint).host; } catch (e) { return ''; }
}

// 本机扩展 ID：不再参与「能不能发出反馈」（/send 已改为签名鉴权，与来源无关），
// 但仍保留在失败提示里 —— 它能把「这个浏览器实例是谁」写进截图，方便作者复现问题。
function sfbExtId() {
  try {
    if (PF.runtime && PF.runtime.id) return String(PF.runtime.id);
  } catch (e) {}
  return '';
}

// 返回可直接 setMsg / show 的纯文本（含 \n，由 #fbMsg 的 white-space: pre-line 换行）
//
// ---- 文案版本（2026-11-27，按作者给定稿统一）----
// 网络层固定四行：① 抬头 ② 常见原因（一次列全，让用户自己对照） ③ 本机扩展 ID ④ 诊断（只写命中的那一项）
// HTTP 层固定两行：① 发送失败：HTTP <码> ② 该码的解释（必要时补一行服务端原话）
var SFB_MAIL_NET_REASONS = '常见原因：网络故障 / DNS 解析失败 / 使用代理或VPN / 被防火墙拦截 / 跨域被拒（扩展 ID 不在服务端白名单）';
var SFB_DIAG = {
  offline: '网络故障，您似乎没有连接到互联网',
  dns: 'DNS 解析失败，请检查您的 DNS 设置',
  proxy: '使用代理或VPN，可关闭代理、VPN后重试',
  firewall: '被防火墙拦截，请在防火墙中为本扩展设置例外',
  cors: '跨域被拒，本机扩展 ID 可能不在服务端白名单'
};

function sfbMailNetText(head, diag) {
  var eid = sfbExtId();
  var out = head + '\n' + SFB_MAIL_NET_REASONS;
  if (eid) out += '\n本机扩展 ID：' + eid;
  if (diag) out += '\n诊断：' + diag;
  return out;
}

// 浏览器自带的在线状态：false 是硬证据（比任何探测都可靠），true 只代表「网卡有连接」，
// 不代表能出网，所以只在 false 时下结论。
function sfbIsOffline() {
  try {
    if (typeof navigator !== 'undefined' && navigator && navigator.onLine === false) return true;
  } catch (e) {}
  return false;
}

// 网络层异常：浏览器出于安全不给具体原因，CORS / DNS / 断网全都长成同一个 TypeError
function sfbIsNetError(err) {
  var e = err || {};
  var m = String(e.message || e || '');
  return e.name === 'AbortError'
    || /abort|timeout|Failed to fetch|NetworkError|Load failed|Network request failed/i.test(m);
}

function sfbNetHead(err) {
  var e = err || {};
  var m = String(e.message || e || '未知错误');
  if (e.name === 'AbortError' || /abort|timeout/i.test(m)) {
    return '发送失败：连接超时（15 秒内没有响应）';
  }
  return '发送失败：无法连接反馈服务器（' + m + '）';
}

/* 旧实现（2026-11-27 之前）：单行平铺，且把接口主机名塞在末尾
function sfbDescribeMailFailure(err, endpoint) {
  var e = err || {};
  var host = sfbEndpointHost(endpoint);
  var tail = host ? '\n接口：' + host : '';
  if (e.sfbStage === 'http') {
    var st = e.sfbStatus;
    var hint = SFB_MAIL_HTTP_HINT[st] || ('服务端返回了未预期的 HTTP ' + st);
    var out = '发送失败：HTTP ' + st + ' · ' + hint;
    if (e.sfbDetail) out += '\n服务端说明：' + e.sfbDetail;
    return out + tail;
  }
  var eid = sfbExtId();
  var idLine = eid ? '\n本机扩展 ID：' + eid : '';
  var m = String(e.message || e || '未知错误');
  if (e.name === 'AbortError' || /abort|timeout/i.test(m)) {
    return '发送失败：连接超时（15 秒内没有响应）· 多为网络不通，或被代理/防火墙拦截' + idLine + tail;
  }
  if (/Failed to fetch|NetworkError|Load failed|Network request failed/i.test(m)) {
    return '发送失败：无法连接反馈服务器（' + m + '）\n'
      + '常见原因：断网 / DNS 解析失败 / 代理·VPN 或防火墙拦截 / 跨域被拒（扩展 ID 不在服务端白名单）'
      + idLine + tail;
  }
  return '发送失败：' + m + idLine + tail;
}
*/

function sfbDescribeMailFailure(err, endpoint) {
  var e = err || {};
  if (e.sfbStage === 'http') {
    var st = e.sfbStatus;
    // 人机验证的几个错误码语义完全不同，不能被 403 的通用解释盖掉：
    //   过期/重复用 → 让用户重试并重新勾选；未通过 → 重试；未配置/连不上 → 找作者。
    var tcode = String(e.sfbCode || '');
    if (tcode === 'TURNSTILE_EXPIRED') {
      return '发送失败：人机验证已过期（每张凭据只能用一次）\n请再点一次发送，重新完成验证即可。';
    }
    if (tcode === 'TURNSTILE_FAILED') {
      return '发送失败：人机验证未通过\n请再点一次发送，重新勾选「我是真人」后再试。';
    }
    if (tcode === 'TURNSTILE_REQUIRED') {
      // 走到这里通常是第二次请求：验证框已经弹过、也没交回凭据（超时 / 脚本被拦），
      //   而服务端仍要求验证 —— 说明作者把 TURNSTILE_ENFORCE 设成了 strict，不接受降级。
      return '发送失败：服务端要求人机验证，但本次没有拿到凭据\n'
        + '若验证框一直出不来，说明服务端开启了「必须验证」的严格模式，无法降级发送；'
        + '请换一个能打开 challenges.cloudflare.com 的网络，或改用「发送反馈到GitHub Issue」/「发送反馈到Gitee Issue」。';
    }
    if (tcode === 'DEGRADED_QUOTA_EXCEEDED') {
      return '发送失败：今日免验证发送额度已用完\n'
        + '该通道是给「验证框打不开」的人留的兜底，每天只有很少几次。'
        + '请在能正常打开人机验证的网络下再发，或改用「发送反馈到GitHub Issue」/「发送反馈到Gitee Issue」。';
    }
    if (tcode === 'TURNSTILE_UNREACHABLE' || tcode === 'TURNSTILE_MISCONFIGURED') {
      return '发送失败：人机验证服务暂时不可用（' + tcode + '）\n'
        + '这是服务端侧的问题，不是你的网络；可稍后再试，或先用「发送反馈到GitHub Issue」/「发送反馈到Gitee Issue」。';
    }
    var hint = SFB_MAIL_HTTP_HINT[st] || ('服务端返回了未预期的 HTTP ' + st);
    // 文档版式：第一行「发送失败：HTTP xxx」，第二行解释（不再用「·」串成一行）
    var out = '发送失败：HTTP ' + st + '\n' + hint;
    // 服务端自己给的原话比客户端猜得准，但只在它与上面的通用解释不同时才补，
    //   否则 429 会出现「提交过于频繁」重复两遍。
    var detail = String(e.sfbDetail || '').trim();
    if (detail && detail !== hint && detail.indexOf(hint) === -1) out += '\n服务端说明：' + detail;
    return out;
  }
  // 签名阶段的失败：请求根本没发出去，与网络、CORS 都无关，别让人去查网络
  if (e.sfbStage === 'sign') {
    return '发送失败：无法为反馈签名\n'
      + String(e.sfbDetail || e.message || '扩展里缺少签名密钥')
      + '\n可先更新扩展（必要时重装）后再试；若仍失败，多半是服务端还在跑旧版本。';
  }
  // 人机验证阶段的失败：请求还没发出去（或验证页没加载出来），别让人去查 DNS/防火墙
  // 旧：一句「请确认能正常打开 challenges.cloudflare.com」套所有情况 —— 对 no-sitekey 这种
  //   服务端配置缺失是明确的误导（用户怎么查网络都没用）。改为按 reason 分开给「下一步」。
  if (e.sfbStage === 'turnstile') {
    var tsReason = String(e.sfbReason || '');
    var tsNext;
    if (tsReason === 'no-sitekey' || tsReason === 'render') {
      tsNext = '这条是服务端（作者的）配置问题，与你的网络无关，重试也不会好；'
        + '请改用「发送反馈到GitHub Issue」/「发送反馈到Gitee Issue」，或等作者修好配置后再发。';
    } else if (tsReason === 'script' || tsReason === 'timeout') {
      tsNext = '这一步需要访问 challenges.cloudflare.com，它打不开（代理 / 网络 / 防火墙拦截）验证框就出不来；'
        + '可换网络再试，或改用「发送反馈到GitHub Issue」/「发送反馈到Gitee Issue」。';
    } else {
      tsNext = '可重试一次；若反复失败，请改用「发送反馈到GitHub Issue」/「发送反馈到Gitee Issue」。';
    }
    return '发送失败：人机验证没有完成\n'
      + '原因：' + String(e.sfbDetail || e.message || '验证组件未能加载')
      + '\n' + tsNext;
  }
  if (!sfbIsNetError(e)) return '发送失败：' + String(e.message || e || '未知错误');
  // 已知离线时当场下结论；其余情况留白，交给 sfbReportMailFailure 探测后补「诊断」行
  return sfbMailNetText(sfbNetHead(e), sfbIsOffline() ? SFB_DIAG.offline : '');
}

// 主请求失败后再做一次「最小可达性探测」，把「真的连不上」和「连上了但被 CORS 拒」分开。
// 原理：同样的地址用 mode:'no-cors' 再发一次 —— 该模式**不做 CORS 校验**，只要网络层通就返回
//   opaque 响应（哪怕服务端回 403）。于是：
//     · 探测 reject  → 网络层真不通（断网 / DNS / 代理 / 防火墙）
//     · 探测 resolve → 请求到达了服务端，是浏览器拒绝把响应交给页面（跨域 / 扩展 ID 未授权）
// 用 HEAD：Worker 对非 POST 直接 405，不会写限流计数、不会发信；HEAD 无响应体，
//   探测本身不产生任何数据传输（也不会像 GET 那样把名单整包拉回来）。
function sfbProbeReachability(endpoint) {
  if (typeof fetch !== 'function' || !endpoint) return Promise.resolve('unknown');
  var ctrl = null, timer = null;
  try {
    ctrl = new AbortController();
    timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 3000);
  } catch (e) { ctrl = null; }
  var opts = { method: 'HEAD', mode: 'no-cors', cache: 'no-store' };
  if (ctrl) opts.signal = ctrl.signal;
  return fetch(endpoint, opts).then(function () {
    if (timer) clearTimeout(timer);
    return 'reachable';
  }, function () {
    if (timer) clearTimeout(timer);
    return 'unreachable';
  });
}

// 「诊断」行要写哪一条，取决于证据链。逐个排除，只输出真正命中的那一条：
//   ① navigator.onLine === false        → 网络故障（硬证据，不再探测）
//   ② HEAD 探测可达                      → 跨域被拒（请求到了服务端，是浏览器不放行响应）
//   ③ 探测不通 + DoH 说域名不存在        → DNS 解析失败
//   ④ 探测不通 + DoH 说域名解析得出      → 出网正常、解析正常，唯独这个连接过不去 → 防火墙拦截
//   ⑤ 以上都拿不到证据                   → 不写「诊断」行（宁可不说，也不猜）
// 代理/VPN 无法从网页侧探测：它既可能让 DNS 失败、也可能让连接被拦，落点会混进 ③④，
//   所以固定留在「常见原因」里，由用户自己对照。
function sfbDohOnce(base, host) {
  if (typeof fetch !== 'function') return Promise.resolve('skip');
  var ctrl = null, timer = null;
  try {
    ctrl = new AbortController();
    timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 2500);
  } catch (e) { ctrl = null; }
  var opts = { method: 'GET', headers: { 'Accept': 'application/dns-json' }, cache: 'no-store' };
  if (ctrl) opts.signal = ctrl.signal;
  return fetch(base + encodeURIComponent(host), opts).then(function (res) {
    if (!res || !res.ok || typeof res.json !== 'function') {
      if (timer) clearTimeout(timer);
      return 'skip';
    }
    // 计时器要留到 body 也读完再清：响应头到了但响应体卡住的情况同样算「没答案」，
    //   否则 aborted 之后没人再关它，Promise 链会一直悬着（提示条就停在初始文案上）。
    return res.json().then(function (j) {
      if (timer) clearTimeout(timer);
      var ans = (j && j.Answer) || [];
      if (ans.length) return 'resolved';
      var st = j && j.Status;
      // Status 3 = NXDOMAIN；Status 0 + 无 Answer = 该记录类型没有解析结果
      if (st === 3 || st === 0) return 'nxdomain';
      return 'skip';
    }, function () {
      if (timer) clearTimeout(timer);
      return 'skip';
    });
  }, function () {
    if (timer) clearTimeout(timer);
    return 'skip';
  });
}

// 只查「反馈接口自己的域名」，不查用户访问的任何站点，不带任何标识；
// 两个公共 DoH 依次试，都失败就返回 unknown（不据此下结论）。
var SFB_DOH_ENDPOINTS = [
  'https://dns.alidns.com/resolve?type=A&name=',
  'https://cloudflare-dns.com/dns-query?type=A&name='
];
function sfbDnsVerdict(host) {
  if (!host) return Promise.resolve('unknown');
  var i = 0;
  function step() {
    if (i >= SFB_DOH_ENDPOINTS.length) return Promise.resolve('unknown');
    var base = SFB_DOH_ENDPOINTS[i++];
    return sfbDohOnce(base, host).then(function (v) {
      return v === 'skip' ? step() : v;
    });
  }
  return step();
}

/* 旧实现（2026-11-27 之前）：只做可达性探测，一次性把结论拼在末尾，且结论写死了「跨域」
function sfbReportMailFailure(err, endpoint, render) {
  var base = sfbDescribeMailFailure(err, endpoint);
  if (typeof render === 'function') render(base);
  if (!err || err.sfbStage) return;   // HTTP 层已定案，无需探测
  sfbProbeReachability(endpoint).then(function (state) {
    if (state !== 'reachable' || typeof render !== 'function') return;
    render(base + '\n诊断：接口网络可达，浏览器却读不到响应 —— 问题在跨域，'
      + '本机扩展 ID 很可能不在服务端 ALLOWED_ORIGINS 白名单');
  });
}
*/

function sfbReportMailFailure(err, endpoint, render) {
  var base = sfbDescribeMailFailure(err, endpoint);
  if (typeof render === 'function') render(base);   // 先给能确定的，不让用户干等
  if (!err || err.sfbStage) return;                 // HTTP 层已定案，无需探测
  if (!sfbIsNetError(err)) return;                  // 非网络层异常，探测无意义
  if (sfbIsOffline()) return;                       // 已写明「网络故障」，不用再探
  var host = sfbEndpointHost(endpoint);
  sfbProbeReachability(endpoint).then(function (state) {
    if (state === 'reachable') return SFB_DIAG.cors;
    if (state !== 'unreachable') return '';         // unknown：没有证据
    return sfbDnsVerdict(host).then(function (v) {
      if (v === 'nxdomain') return SFB_DIAG.dns;
      if (v === 'resolved') return SFB_DIAG.firewall;
      return '';
    });
  }).then(function (diag) {
    if (!diag || typeof render !== 'function') return;
    render(sfbMailNetText(sfbNetHead(err), diag));
  }, function () {});
}

/* ===== 反馈签名（2026-11-27）=====
 * 目的：让 /send 彻底脱离 Cloudflare Worker 的 ALLOWED_ORIGINS 白名单 ——
 *   白名单挡不住「换台电脑 ID 就变」，而一旦写成 chrome-extension://* 又等于对所有人开放。
 *   改成共享密钥 + HMAC 之后，能不能发出去只取决于「有没有密钥」，与来源、扩展 ID 都无关。
 *
 * 与 Worker 端 verifyFeedbackSignature 必须逐字对齐：
 *   待签名串 = 相对路径 + "\n" + 毫秒时间戳 + "\n" + 请求体原文
 *   签名     = HMAC-SHA256(密钥, 待签名串) 的小写 hex
 *   请求头   = X-SF-Ts: <时间戳>   X-SF-Sig: <签名>
 * body 只在 sfbPostFeedback 里 stringify 一次、签名与发送共用同一个字符串（二次序列化可能不同）。
 */
function sfbSignError(detail) {
  var er = new Error(detail);
  er.sfbStage = 'sign';
  er.sfbDetail = detail;
  return er;
}

function sfbFeedbackSecret() {
  try {
    var cfg = SFB_FEEDBACK;
    if (cfg && typeof cfg.decode === 'function' && cfg.secretCodes) {
      return String(cfg.decode(cfg.secretCodes) || '');
    }
  } catch (e) {}
  return '';
}

function sfbBytesToHex(buf) {
  var b = new Uint8Array(buf), out = '';
  for (var i = 0; i < b.length; i++) out += (b[i] < 16 ? '0' : '') + b[i].toString(16);
  return out;
}

function sfbHmacHex(secret, msg) {
  if (typeof crypto === 'undefined' || !crypto.subtle || typeof TextEncoder === 'undefined') {
    return Promise.reject(sfbSignError('当前环境不支持 crypto.subtle，无法为反馈签名'));
  }
  var enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  ).then(function (key) {
    return crypto.subtle.sign('HMAC', key, enc.encode(msg));
  }).then(sfbBytesToHex);
}

function sfbSignHeaders(endpoint, bodyText) {
  var secret = sfbFeedbackSecret();
  if (!secret) {
    return Promise.reject(sfbSignError('扩展里没有反馈签名密钥（feedback-config.js 的 secretCodes 为空），'
      + '请更新到最新版本'));
  }
  var path = '/';
  try { path = new URL(endpoint).pathname || '/'; } catch (e) {}
  var ts = String(Date.now());
  return sfbHmacHex(secret, path + '\n' + ts + '\n' + bodyText).then(function (sig) {
    return { 'X-SF-Ts': ts, 'X-SF-Sig': sig };
  });
}

// 统一发出反馈请求：先签名（本地计算，毫秒级）→ 15 秒超时 POST → 非 2xx 时读取 body 的
// { error, detail } 再抛出带阶段信息的错误。回报 Promise<Response>，调用方自行处理成功分支。
function sfbPostFeedback(endpoint, payload) {
  var bodyText = JSON.stringify(payload);
  // 签名失败（无密钥 / 环境不支持）直接抛，不发半成品请求——服务端反正会 401
  return sfbSignHeaders(endpoint, bodyText).then(function (signHeaders) {
    var ctrl = null, timer = null;
    try {
      ctrl = new AbortController();
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 15000);
    } catch (e) { ctrl = null; }
    var headers = { 'Content-Type': 'application/json' };
    for (var k in signHeaders) {
      if (Object.prototype.hasOwnProperty.call(signHeaders, k)) headers[k] = signHeaders[k];
    }
    var opts = { method: 'POST', headers: headers, body: bodyText };
    if (ctrl) opts.signal = ctrl.signal;
    return fetch(endpoint, opts).then(function (res) {
      if (res.ok) { if (timer) clearTimeout(timer); return res; }
      return res.text().then(function (t) {
        if (timer) clearTimeout(timer);
        var detail = '', code = '';
        try {
          var j = JSON.parse(t);
          code = (j && j.error) || '';
          var extra = (j && j.detail) || '';
          detail = extra ? (code ? code + '：' + extra : extra) : code;
        } catch (e2) {
          detail = String(t || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200);
        }
        var er = new Error('HTTP ' + res.status);
        er.sfbStage = 'http';
        er.sfbStatus = res.status;
        er.sfbCode = String(code || '');
        er.sfbDetail = String(detail || '').trim();
        throw er;
      }, function () {
        if (timer) clearTimeout(timer);
        var er = new Error('HTTP ' + res.status + '（响应体读取失败）');
        er.sfbStage = 'http';
        er.sfbStatus = res.status;
        er.sfbCode = '';
        er.sfbDetail = '';
        throw er;
      });
    }, function (err) {
      if (timer) clearTimeout(timer);
      throw err;
    });
  });
}

/* ===== 人机验证（Turnstile，2026-11-27，方案二）=====
 * 为什么走「Worker 的 /challenge 页面 + iframe」而不是直接引 Cloudflare 的 api.js：
 *   MV3 扩展页面的 CSP 是 script-src 'self'，远程脚本一律被拒；iframe 不受这条限制。
 *   挑战页由我们自己的 Worker 现场渲染，site key 只配在服务端，扩展里不需要知道；
 *   验证通过后页面用 postMessage 把 token 交给这里，这里把它拼进请求体、与正文一起签名。
 *   附带好处：Turnstile 的开/关、widget 模式（managed / invisible）、主题都能在服务端改，不必发版。
 *
 * 触发时机是「服务端说要才要」：先照常发一次，Worker 回 403 TURNSTILE_REQUIRED 才弹验证框，
 *   验完自动重发。这样没开 Turnstile 的部署完全不受影响，也不存在「扩展配置与服务端不同步」。
 * token 单次有效（Cloudflare 侧 5 分钟过期、用过即废），所以每次重试都重新换一张。
 */
// 2026-11-28（v1.14.9）：挑战页每轮渲染等待从 12 秒放宽到 30 秒，并允许「点击重试」一次。
//   所以这里从 90 秒放宽到 120 秒 = 30 + 30 + 60（给用户发现按钮并点击的留白）。
//   两次都超时时挑战页会自己回 error/timeout，这里只是「连 iframe 都没加载出来」的兜底。
var SFB_TS_TIMEOUT_MS = 120000;

function sfbTsError(reason, detail) {
  var er = new Error(detail || '人机验证未完成');
  er.sfbStage = 'turnstile';
  er.sfbReason = String(reason || '');
  er.sfbDetail = String(detail || '');
  return er;
}

// 挑战页地址：与反馈接口同源，只是把 path 换成 /challenge。
//   theme 跟随设置页当前外观（挑战页自己不会读存储，只能由这里告知）。
function sfbChallengeUrl(endpoint) {
  var u;
  try { u = new URL('/challenge', endpoint); } catch (e) { return ''; }
  var light = false;
  try { light = !!(document.documentElement && document.documentElement.classList
    && document.documentElement.classList.contains('theme-light')); } catch (e) {}
  u.searchParams.set('theme', light ? 'light' : 'dark');
  u.searchParams.set('v', '20261128');
  return u.toString();
}

// 在 mount 里插一张 iframe，等挑战页回话。返回 Promise<token>：
//   · 拿到 token            → resolve(token)
//   · 服务端没开人机验证    → resolve('')   （照常发送，不带 token）
//   · 加载/配置/渲染失败    → reject(带 sfbStage='turnstile' 的错误)
function sfbTurnstileWait(endpoint, mount) {
  return new Promise(function (resolve, reject) {
    var src = sfbChallengeUrl(endpoint);
    if (!mount || !src) { reject(sfbTsError('mount', '页面上没有放置人机验证的位置')); return; }
    var origin = new URL(src).origin;
    var iframe = document.createElement('iframe');
    var settled = false, timer = null;

    function cleanup() {
      if (timer) { clearTimeout(timer); timer = null; }
      try { window.removeEventListener('message', onMsg); } catch (e) {}
      try { if (iframe.parentNode) iframe.parentNode.removeChild(iframe); } catch (e) {}
      try { mount.innerHTML = ''; } catch (e) {}
      mount.hidden = true;
    }
    function finish(err, token) {
      if (settled) return;
      settled = true;
      cleanup();
      if (err) reject(err); else resolve(token);
    }
    // 三条校验同时成立才采信：来源是我们自己的 Worker、窗口就是这张 iframe、载荷带我们的标记。
    //   缺一条都可能被同页面的其它脚本（或恶意扩展）伪造一张「验证已通过」。
    function onMsg(ev) {
      if (!ev || ev.origin !== origin) return;
      if (ev.source !== iframe.contentWindow) return;
      var d = ev.data;
      if (!d || typeof d !== 'object' || d.source !== 'sfb-challenge') return;
      if (d.type === 'token' && typeof d.token === 'string' && d.token) { finish(null, d.token); return; }
      if (d.type === 'off') { finish(null, ''); return; }
      if (d.type === 'error') { finish(sfbTsError(String(d.reason || ''), sfbTsReasonText(d.reason))); return; }
    }

    try { window.addEventListener('message', onMsg); } catch (e) {}
    iframe.src = src;
    iframe.setAttribute('title', '人机验证');
    iframe.setAttribute('loading', 'eager');
    iframe.setAttribute('referrerpolicy', 'no-referrer');
    mount.hidden = false;
    mount.appendChild(iframe);
    timer = setTimeout(function () {
      finish(sfbTsError('timeout', '人机验证 120 秒内没有完成（可能被网络、代理或拦截工具挡住）'));
    }, SFB_TS_TIMEOUT_MS);
  });
}

function sfbTsReasonText(reason) {
  var r = String(reason || '');
  if (r === 'no-sitekey') return '服务端只配了 TURNSTILE_SECRET_KEY，没配 TURNSTILE_SITE_KEY，人机验证无法显示';
  if (r === 'script') return '验证组件脚本加载失败（浏览器或网络拦截了 challenges.cloudflare.com）';
  if (r === 'timeout') return '验证组件 30 秒内没有加载出来，点击重试后仍未成功（多为网络问题）';
  if (r === 'render') return '验证组件初始化失败（site key 与域名不匹配？）';
  return '验证组件报错：' + (r || '未知原因');
}

// 一次完整的「发送」：先照常发；服务端要求人机验证时弹验证框再发一次。
//   ui.mount       放置 iframe 的容器（必须有）
//   ui.onChallenge 需要验证时的回调（用于改提示文案 / 转圈状态）
//   ui.onFallback  验证框没能交出凭据、准备降级重发时的回调（可选）
//
// 2026-11-27：服务端默认 soft —— 验证「过不了」不再等于「发不出去」。
//   所以这里多一个兜底分支：验证框加载不出 / 超时，就带 turnstileFallback:true 再发一次，
//   Worker 收到这个标记会以低配额（默认 3 次/天）放行。strict 模式下第二次仍会 403，
//   按普通错误抛给调用方，由文案层区分。
/* ===== 构建标识（2026-11-29）：让作者能分辨反馈来自哪条产品线 =====
 * 背景：Chromium 线（Chrome / Edge）与 Firefox 线共用同一个 Cloudflare Worker、同一个收件邮箱，
 *   邮件里只有「内容 / 联系方式 / IP」。两条线的 manifest、后台形态、默认值都不同，收到反馈时
 *   无法判断该去哪条线复现，所以每条线自报身份。
 * 做法：发送前在正文末尾追加一段构建标识（渠道 / 扩展版本 / 判据），随邮件一起发出。
 *   用户看不到：不进表单、不进提示文案、不改 textarea 内容；没有开关、不读 storage、
 *   也不受任何设置影响 —— 只有改这份源码才会变（硬隔离后每条线各有一份）。
 * 判据：① SFB_BUILD.line —— 本仓库编译期常量（Chromium 专用线，硬隔离后每条线各写各的）
 *       ② 运行时探针 —— runtime.getURL 前缀 + manifest.background 形态
 *   ②与①不一致时多出一行「构建与运行时不一致」，包串线（把 A 线的包发到 B 线）能当场发现。
 * 只上报「渠道 / 扩展版本 / 判据」三项构建信息，不含浏览器版本、系统、语言、UA 等设备信息。
 */
var SFB_BUILD = {
  line: 'Chromium 专用线',      // 本仓库自报；另一条线是「Firefox 线」
  clientId: 'chromium'    // 与 Worker 侧约定的短标识，同时作为结构化字段 client 上送
};

// 运行时形态探针：不依赖 UA（UA 可被改、也含设备信息），只看扩展自身的地址前缀与后台键。
function sfbRuntimeProbe() {
  var out = { channelId: 'unknown', basis: 'unknown' };
  try {
    var base = String(PF.runtime.getURL(''));
    if (base.indexOf('moz-extension') === 0) { out.channelId = 'firefox'; out.basis = 'moz-extension'; }
    else if (base.indexOf('chrome-extension') === 0) { out.channelId = 'chromium'; out.basis = 'chrome-extension'; }
  } catch (e) {}
  if (out.basis === 'unknown') {
    try {
      var bg = ((PF.runtime.getManifest() || {}).background) || {};
      if (bg.service_worker) { out.channelId = 'chromium'; out.basis = 'background.service_worker'; }
      else if (bg.scripts && bg.scripts.length) { out.channelId = 'firefox'; out.basis = 'background.scripts'; }
    } catch (e) {}
  }
  return out;
}

function sfbBuildVersion() {
  try { return String((PF.runtime.getManifest() || {}).version || ''); } catch (e) { return ''; }
}

// 与 Worker 端 `feedbackText.length > 2000` 的校验保持一致：加了标识也不能把正文顶出上限。
var SFB_FEEDBACK_MAX = 2000;

function sfbBuildTag() {
  var probe = sfbRuntimeProbe();
  var lines = [
    '—— 构建标识（扩展自动附加，不可关闭）——',
    '渠道：' + SFB_BUILD.line,
    '扩展版本：' + (sfbBuildVersion() || '未知'),
    '判据：' + probe.basis
  ];
  if (probe.channelId !== 'unknown' && probe.channelId !== SFB_BUILD.clientId) {
    lines.push('⚠ 构建与运行时不一致：本包自报 ' + SFB_BUILD.clientId
      + '，运行时判定为 ' + probe.channelId + '（Firefox 线）'
      + '，请按运行时那一侧排查');
  }
  return lines.join('\n');
}

// 追加标识；只在「会超长」时截断用户正文，标识本身永远完整发出。
function sfbStampBuildInfo(text) {
  var body = String(text == null ? '' : text);
  var tag = sfbBuildTag();
  var room = SFB_FEEDBACK_MAX - tag.length - 3;   // 3 = 空行 2 个 + 截断时补的省略号 1 个
  if (room <= 0) return body.slice(0, SFB_FEEDBACK_MAX);
  if (body.length > room) body = body.slice(0, room) + '…';
  return body + '\n\n' + tag;
}

function sfbSendFeedback(endpoint, payload, ui) {
  var opts = ui || {};
  function post(token, fallback) {
    var p = {};
    for (var k in payload) {
      if (Object.prototype.hasOwnProperty.call(payload, k)) p[k] = payload[k];
    }
    // 旧（2026-11-29 前）：payload 原样转发。邮件里只有内容 / 联系方式 / IP，
    //   而两条产品线共用同一个 Worker 与邮箱，作者收到时无法判断该去哪条线复现。
    // 新：正文末尾自动附加构建标识（用户不可见、无开关、与设置无关）。
    if (typeof p.message === 'string') p.message = sfbStampBuildInfo(p.message);
    if (token) p.turnstileToken = token;
    if (fallback) p.turnstileFallback = true;
    // 结构化副本：现有 Worker 只读 message / contact，会忽略这两个字段；
    //   将来想按渠道分拣或给邮件主题加前缀，服务端直接读即可，客户端不必再改。
    p.client = SFB_BUILD.clientId;
    p.clientVersion = sfbBuildVersion();
    return sfbPostFeedback(endpoint, p);
  }
  return post('', false).catch(function (err) {
    if (!err || err.sfbCode !== 'TURNSTILE_REQUIRED') throw err;
    if (typeof opts.onChallenge === 'function') { try { opts.onChallenge(); } catch (e) {} }
    return sfbTurnstileWait(endpoint, opts.mount).then(function (token) {
      return post(token, false);          // 正常路径：拿到凭据，重新签名发出
    }, function (tsErr) {
      // 降级路径：验证框确实没出来（超时 / 脚本被拦 / 服务端没配 site key）。
      //   不带 token、只带标记 —— 服务端据此走 soft 通道，配额降到 3 次/天。
      if (typeof opts.onFallback === 'function') { try { opts.onFallback(tsErr); } catch (e) {} }
      return post('', true);
    });
  });
}

/* 旧实现（2026-11-27 之前）：不带签名，直接 POST，请求头只有 Content-Type
function sfbPostFeedback(endpoint, payload) {
  var ctrl = null, timer = null;
  try {
    ctrl = new AbortController();
    timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 15000);
  } catch (e) { ctrl = null; }
  var opts = {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  };
  ...
}
*/

/* 对外只这四个：三个反馈通道（GitHub / Gitee / 邮件）与「名单上报」都用它们。
   其余函数是内部实现，故意不导出 —— 外部一旦直接拼诊断细节，就会绕过统一的失败文案版式。 */
export {
  sfbDescribeMailFailure,
  sfbReportMailFailure,
  sfbPostFeedback,
  sfbSendFeedback
};
