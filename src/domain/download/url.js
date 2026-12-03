/*
 * src/domain/download/url.js —— 下载域用到的两个 URL 取值口
 *
 * 为什么单独成文件而不是放进 auth-model.js：
 *   hostOf() 被 gesture / auth / 编排层三处用；originOfUrl() 被 auth 与 pending 两处用。
 *   写在谁的文件里都会让另一个去 import 它的宿主模块（同层兄弟 import），
 *   而这只是两个纯函数，没有「谁的逻辑」可言 —— 抽成共用小件比硬塞进某个功能目录干净。
 *
 * 与 src/domain/discovery/url-tools.js 的分工：那边服务「资源发现」（扩展名 / 规整 / 递归），
 *   这边只服务「下载归属判定」（主机名 / origin）。两者互不 import。
 *
 * 5.13：hostOf 本体搬到 src/domain/net/host.js（与 registrableDomain / stripWww 同一处）。
 *   这里 re-export 而不是各写一份 —— 两份 new URL().hostname 迟早会有一份被改。
 *   依赖方向：download → net，单向，net 不 import 任何业务模块（见 arch-map 的 dependencyEdges）。
 */

/** 主机名（小写）；解析失败返回空串。空串是「拿不到」的既有语义，调用方一律按保守分支处理。 */
export { hostOf } from '../net/host.js';

/** origin（小写）；'null'（file:/data:/沙箱）与解析失败都返回空串。 */
export function originOfUrl(url) {
  try {
    const u = new URL(String(url || ''));
    return (u.origin === 'null') ? '' : u.origin.toLowerCase();
  } catch (e) { return ''; }
}

/** URL 路径里的文件名（小写，不含查询串）；解析失败返回空串。 */
export function fileOfUrl(url) {
  try {
    const u = new URL(String(url));
    const arr = u.pathname.split('/');
    return (arr[arr.length - 1] || '').toLowerCase();
  } catch (e) { return ''; }
}
