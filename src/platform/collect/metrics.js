/*
 * src/platform/collect/metrics.js —— 工程化指标（纯读取，不改 DOM、不发请求）
 *
 * 输入全部由参数给：doc / win / loc / staleEls。
 *   staleEls 是「上一路由残留框架」的集合（来自 frames.js），这里只用来把残留 iframe 排除在计数之外 ——
 *   为什么必须排除：否则「含 N 个 iframe 但 DOM 简单」会被上一路由的残留框架顶起来，同一 URL 两次判定不同分。
 */
import { isExecutableScript } from './classify.js';

const ABS_URL_RE = /^(https?:)?\/\//i;

export function collectMetrics(env) {
  const doc = env.doc;
  const win = env.win;
  const loc = env.loc;
  const staleEls = env.staleEls;

  let domElementCount = 0;
  try { domElementCount = doc.getElementsByTagName('*').length; } catch (e) {}
  // ⚠️ extRes 只统计【跨域绝对 URL】资源。它衡量的是「用了多少第三方 CDN」，
  // 并不等于「页面工程化程度」——把 CSS/JS/图片全部同域自托管的站点（蓝奏云、
  // 大量政企与自建站）extRes 恒为 0，却被下游检测器当成「页面简陋」的证据。
  // 因此额外统计 resourceCount：不区分同域/跨域的资源引用总数，作为工程化程度的
  // 真实度量；extRes 保留原语义供第三方依赖分析使用。
  let extRes = 0, resourceCount = 0;
  let scriptCount = 0, inlineScriptCount = 0, externalScriptCount = 0, iframeCount = 0;
  try {
    doc.querySelectorAll('script').forEach((s) => {
      scriptCount++;
      const src = s.getAttribute('src') || '';
      if (src) {
        externalScriptCount++;
        resourceCount++;
        if (ABS_URL_RE.test(src) && src.indexOf(loc.hostname) === -1) extRes++;
      } else if (isExecutableScript(s)) { inlineScriptCount++; }
    });
  } catch (e) {}
  try {
    doc.querySelectorAll('img[src],img[data-src],link[href],iframe[src],source[src],video[src],audio[src],object[data],embed[src]')
      .forEach((el) => {
        const a = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('data-src') || el.getAttribute('data') || '';
        if (!a || /^(?:data:|javascript:|#)/i.test(a)) return;
        resourceCount++;
        if (ABS_URL_RE.test(a) && a.indexOf(loc.hostname) === -1) extRes++;
      });
  } catch (e) {}
  // iframeCount 同样排除上一路由残留（否则「含 N 个 iframe 但 DOM 简单」会被残留框架顶起来）
  try {
    let _n = 0;
    doc.querySelectorAll('iframe').forEach((f) => { if (!staleEls.has(f)) _n++; });
    iframeCount = _n;
  } catch (e) {}
  let framework = null;
  try {
    if (win.React || win.__REACT_DEVTOOLS_GLOBAL_HOOK) framework = 'react';
    else if (win.Vue || win.__VUE__) framework = 'vue';
    else if (win.angular) framework = 'angular';
    else if (win.jQuery || (win.$ && win.$.fn)) framework = 'jquery';
    else if (doc.querySelector('next-route-announcer,[data-nextjs]')) framework = 'next';
  } catch (e) {}
  let bodyText = '';
  try { bodyText = doc.body ? doc.body.innerText || '' : ''; } catch (e) {}
  const textLength = bodyText.length;
  // 性能优化：CJK / emoji 统计仅采样前 4000 码元。这二者只是粗粒度启发式信号，
  // 全量遍历长页面（innerText 可达数万字符）开销大，采样对判定无实质影响。
  const _sampleLen = Math.min(bodyText.length, 4000);
  let cjk = 0;
  for (let i = 0; i < _sampleLen; i++) {
    const cp = bodyText.codePointAt(i);
    if ((cp >= 0x4E00 && cp <= 0x9FFF) || (cp >= 0x3400 && cp <= 0x4DBF)) cjk++;
    if (cp > 0xFFFF) i++;
  }
  const _sampleText = bodyText.slice(0, _sampleLen);
  const hasCJK = (_sampleLen > 0 && (cjk / _sampleLen) >= 0.08) || cjk >= 500;
  let emojiCount = 0;
  try { emojiCount = (_sampleText.match(/\p{Emoji_Presentation}|\p{Emoji}/gu) || []).length; } catch (e) {}
  const emojiDensity = _sampleLen > 0 ? (emojiCount / _sampleLen) * 1000 : 0;
  return {
    domElementCount, externalResourceCount: extRes, resourceCount, framework,
    textLength, cjkCount: cjk, cjkRatio: textLength ? cjk / textLength : 0,
    hasCJK, emojiCount, emojiDensity: Math.round(emojiDensity * 100) / 100,
    scriptCount, inlineScriptCount, externalScriptCount, iframeCount
  };
}
