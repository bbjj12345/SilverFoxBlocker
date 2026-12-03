/*
 * src/domain/rescue/budata.js —— 360 页面里 `bu-data` 属性的解包（纯）
 *
 * 页面把下载直链藏在 `bu-data="<b64>|||<b64>|||<b64>"` 里：每段是独立的 base64，
 * 解出来拼成 `head + '//' + rest.join('/')` —— 因为上游把 `https://host/path/file.zip`
 * 拆成了「协议+主机」「路径段」「文件名」三块分别编码（2026-11 抓包确认）。
 *
 * 三条必须原样保留的细节：
 *   ① 每段都可能**缺 padding**，按 4 的倍数补齐再解；
 *   ② 头段以 `:` 或 `://` 结尾 → 补 `//`（`https:` + `//` + `host/...`）；
 *      以 `//` 开头 → 补 `https:`；
 *   ③ 任何一段解不出来就放空串，**不丢整条**（后面的段仍然参与拼接）。
 *
 * 宿主能力（atob / TextDecoder）由调用方注入，因此 Node 里可直接测。
 */
export function decode360Budata(raw, atobFn, TextDecoderCtor) {
  try {
    const parts = String(raw).split('|||');
    const decoded = [];
    for (let i = 0; i < parts.length; i++) {
      const p = (parts[i] || '').trim();
      if (!p) continue;
      try {
        const pad = (-p.length) % 4;
        const bin = atobFn(p + (pad > 0 ? '='.repeat(pad) : ''));
        const bytes = Uint8Array.from(bin, function (c) { return c.charCodeAt(0); });
        decoded.push(new TextDecoderCtor('utf-8').decode(bytes));
      } catch (e) { decoded.push(''); }
    }
    if (!decoded.length) return '';
    const head = decoded[0];
    const rest = decoded.slice(1);
    if (head.endsWith(':') || head.endsWith('://')) return head + '//' + rest.join('/');
    if (head.indexOf('//') === 0) return 'https:' + head;
    return head + '/' + rest.join('/');
  } catch (e) { return ''; }
}

/** bu-data 的全局正则：每次扫描前重置（与 name-360 的 pathRe 同理） */
const BUDATA_RE = /bu-data="([^"]+)"/g;
export function budataRe() { BUDATA_RE.lastIndex = 0; return BUDATA_RE; }
