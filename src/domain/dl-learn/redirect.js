/**
 * 跳转端点识别与目标解码（原 background.js 的 _dlLooksRedirectEndpoint /
 *   _dlDecodeRedirectTarget / _dlRedirectLearnCandidate）
 *
 * 纯计算；注册域归约由调用方注入 `regDomain`（它属于域名层，不属于本域）。
 */
import { b64Urls } from './b64.js';

/**
 * 是否只是「跳转 / 中继端点」，本身不是文件所在地。
 * @param {string} url
 * @returns {boolean}
 */
export function looksRedirectEndpoint(url) {
  let u = null;
  try { u = new URL(String(url || '')); } catch (e) { return false; }
  if (/\/(go|goto|jump|redirect|redir|out|link|click|event|transfer)(\/|$)/i.test(u.pathname || '')) return true;
  if (/[?&](url|u|target|to|redirect|redir|jump|link)=(https?%3a|https?:|\/)/i.test(u.search || '')) return true;
  return false;
}

/**
 * 从跳转端点的参数里解出「真正的载荷地址」；解不出 / 解出来仍同域 → ''
 * @param {string} url
 * @param {string} fromReg   来源页的注册域（解出来还是自己 → 不是载荷）
 * @param {(b64: string) => string} decode
 * @param {(host: string) => string} regDomain
 * @returns {{host: string, url: string} | ''}
 */
export function decodeRedirectTarget(url, fromReg, decode, regDomain) {
  let u = null;
  try { u = new URL(String(url || '')); } catch (e) { return ''; }
  const cands = [];
  const add = function (x) {
    const v = String(x || '').trim();
    if (v && /^https?:\/\//i.test(v) && cands.length < 24) cands.push(v);
  };
  const scan = function (v) {
    let dv = v;
    try { dv = decodeURIComponent(v); } catch (e) {}
    add(dv);                              // ?url=https://… / ?u=https://…
    b64Urls(v, decode).forEach(add);      // ?t=eyJ1Ijoi…（base64 JSON）
  };
  try { u.searchParams.forEach(scan); } catch (e) {}
  if (u.hash && u.hash.length > 1) {
    try { new URLSearchParams(u.hash.replace(/^#\/?[^?]*\??/, '')).forEach(scan); } catch (e) {}
  }
  for (let i = 0; i < cands.length; i++) {
    let h = '';
    try { h = new URL(cands[i]).hostname.toLowerCase(); } catch (e) { continue; }
    const r = regDomain(h);
    if (!h || !r) continue;
    if (fromReg && r === fromReg) continue;   // 解出来还是自己 → 不是载荷
    return { host: h, url: cands[i] };
  }
  return '';
}

/**
 * 「302 下一跳」的提前学习候选判定。
 *
 * 背景：onBeforeRedirect 是唯一能在「浏览器发起下一跳连接之前」拿到明文目标域的钩子，
 *   旧实现要求探测标签页已存在，于是三种情况必然漏学：判定还没跑完 / tabId 为 -1 /
 *   这一跳被归为非文档类请求。
 *
 * 命中条件很窄，只认「本次请求本身就是跳转端点」。为什么必须有这道门槛：
 *   onBeforeRedirect 会对全站 302 触发，不加限制的话广告跳转、统计重定向、短链
 *   都会被学成「载荷域」，黑名单半天就脏了。
 *
 * @param {{redirectUrl?: string, url?: string, initiator?: string, documentUrl?: string}} d
 * @param {(host: string) => string} regDomain
 * @param {(u: string) => boolean} [isRedirectEndpoint]
 * @returns {{url: string, from: string, redirectUrl: string} | null}
 */
export function redirectLearnCandidate(d, regDomain, isRedirectEndpoint) {
  if (!d || !d.redirectUrl) return null;
  const looks = isRedirectEndpoint || looksRedirectEndpoint;
  const tgt = String(d.redirectUrl);
  if (!/^https?:/i.test(tgt)) return null;
  const srcUrl = String(d.url || '');
  if (!looks(srcUrl)) return null;

  const hostOf = function (u) {
    try { return new URL(String(u || '')).hostname.toLowerCase(); } catch (e) { return ''; }
  };
  const th = hostOf(tgt);
  const tr = th ? regDomain(th) : '';
  if (!th || !tr) return null;
  // 来源域：优先 initiator（Firefox 上有），其次 documentUrl（Chromium 上有），最后退回 srcUrl 自身
  const fromHost = hostOf(d.initiator) || hostOf(d.documentUrl) || hostOf(srcUrl);
  const fr = fromHost ? regDomain(fromHost) : '';
  if (fr && tr === fr) return null;   // 同注册域的下一跳不是载荷
  return { url: srcUrl, from: fromHost || hostOf(srcUrl), redirectUrl: tgt };
}
