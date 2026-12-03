/**
 * 从跳转端点的参数里抠出「真正的载荷地址」（原 background.js 的 _dlUrlsInText /
 *   _dlUrlsFromB64 / _dlB64Urls）
 *
 * 为什么需要这一套：银狐的「立即下载」按钮指向的是**同源跳转端点**，例如
 *   https://deepseek-nf.com/go/event?type=download&t=eyJ1IjoiaHR0cHM6Ly93d3cubmIxZDV2LmNvbS9kc2x1YyJ9
 * 真实分发域藏在 t 的 base64 JSON 里（{"u":"https://www.nb1d5v.com/dsluc"}），
 * 页面 DOM 与下载项 url 都看不到 —— 不本地解一次，就永远只会把落地页学成载荷域。
 *
 * 纯计算：base64 解码器由调用方注入（`decode`），本文件不依赖任何宿主全局。
 */

/**
 * 把一段文本里出现的 http(s) 地址抠出来（限 8 条）
 * @param {string} txt
 * @returns {string[]}
 */
export function urlsInText(txt) {
  const out = [];
  const s = String(txt || '');
  const re = /https?:\/\/[^\s"'<>\\)\]}]+/ig;
  let m;
  while ((m = re.exec(s)) && out.length < 8) {
    const u = m[0].replace(/[.,;]+$/, '');
    if (out.indexOf(u) === -1) out.push(u);
  }
  return out;
}

/**
 * 解一段 base64 / base64url，返回其中出现的 http(s) 地址。
 * @param {string} s
 * @param {(b64: string) => string} decode  base64 解码器（浏览器里就是 atob）
 * @returns {string[]}
 */
export function urlsFromB64(s, decode) {
  const out = [];
  let t = String(s || '');
  if (t.length < 16 || !/^[A-Za-z0-9_\-+/=]+$/.test(t)) return out;
  t = t.replace(/-/g, '+').replace(/_/g, '/');
  while (t.length % 4) t += '=';
  let txt = '';
  try { txt = decode(t); } catch (e) { return out; }
  if (!txt) return out;
  const naked = txt.replace(/[\u0000-\u001f]+/g, '').trim();
  if (/^https?:\/\/\S+$/i.test(naked)) { out.push(naked); return out; }
  try {
    const obj = JSON.parse(naked);
    (function walk(x, d) {
      if (!x || d > 4 || out.length > 8) return;
      if (typeof x === 'string') { if (/^https?:\/\/\S+$/i.test(x)) out.push(x); return; }
      if (Array.isArray(x)) { for (let i = 0; i < x.length; i++) walk(x[i], d + 1); return; }
      if (typeof x === 'object') { const ks = Object.keys(x); for (let i = 0; i < ks.length; i++) walk(x[ks[i]], d + 1); }
    })(obj, 0);
    if (out.length) return out;
  } catch (e) {}
  return urlsInText(naked);
}

/**
 * 从一段参数值里抽出所有 http(s) 地址。
 *
 * 银狐把 token 改成了「payload.signature」两段式：
 *   ...IjoiaG9tZSJ9.zUQtzpaGR2nCpFGvLfqn8hBv9uFFGa5PpA
 * 拿**整串**做 base64 字符集校验时点号不合法 → 直接放弃解码 → 一条都学不到。
 * 所以按点切成段逐段试：payload 段解出 JSON，签名段解不出来也不影响。
 *
 * @param {string} v
 * @param {(b64: string) => string} decode
 * @returns {string[]}
 */
export function b64Urls(v, decode) {
  const out = [];
  let s = String(v || '').trim();
  if (!s) return out;
  try { s = decodeURIComponent(s); } catch (e) {}
  const push = function (list) {
    for (let i = 0; i < list.length && out.length < 8; i++) {
      if (out.indexOf(list[i]) === -1) out.push(list[i]);
    }
  };
  const parts = s.split('.').filter(function (x) { return x.length >= 16; });
  const cands = parts.length ? parts : [s];
  for (let i = 0; i < cands.length && out.length < 8; i++) push(urlsFromB64(cands[i], decode));
  if (!out.length) push(urlsInText(s));   // 参数值本身就是/含有明文地址
  return out;
}
