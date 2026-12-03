/*
 * src/domain/intel-threat/url-id.js —— VirusTotal URL 端点 id（base64url）
 *
 * VT 的 /api/v3/urls/{id} 用的是「URL 的 RFC 4648 base64url」，
 * 必须真的按 UTF-8 字节算：中文路径的钓鱼链接直接用 btoa(unescape(...)) 会坏。
 *
 * 领域层不碰宿主全局：btoa / TextEncoder 由调用方注入（浏览器里传 window.btoa，
 * Node 测试里传 Buffer 实现）。失败（非法代理对等）返回 null —— 旧实现同样吞掉异常，
 * 由调用方退化成「只查域名端点」。
 */
export function urlIdOf(str, btoaFn) {
  try {
    const bytes = new TextEncoder().encode(String(str));
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoaFn(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch (e) { return null; }
}
