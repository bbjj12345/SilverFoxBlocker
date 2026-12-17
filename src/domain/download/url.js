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

/* ===== 低危静态资源（2026-12-15）=====
 *
 * 只回答一个问题：这条下载是不是「图片 / 音视频 / 字体」这类纯展示资源。
 * 判定结果**只用于**「非高危文件不参与无手势判定」这一个出口（见 domain/download/auto-guard.js
 *   的 assetSave 分支），**不代表放行外任何安全判定**：
 *   · 它不查名单、不看来源页、不与白名单合并；
 *   · 调用方必须先算 highRisk（exec / archive / 网盘链接），highRisk 为真时**不得**再问本函数。
 *
 * 为什么必须单列这一类：右键「图片 → 另存为」是浏览器 UI 发起的保存，从右键到落盘中间隔着
 *   系统保存对话框，必然超过手势窗口（4s / 1.5s）。旧判据把它当成「页面自己开始的静默下载」，
 *   于是壁纸、素材这类最普通的保存操作被反复拦截并计入「拦截下载」。
 *   图片/媒体/字体不是银狐的投递载体（可执行与压缩包才是），单列不会放宽投递面。
 *
 * 判据顺序（**文件名优先**，且文件名带「非资源扩展名」时直接判否）：
 *   1) item.filename（服务端 Content-Disposition 定的最终名，最可信；可能是本地绝对路径）
 *   2) item.mime（image/ audio/ video/ font/ 前缀）
 *   3) URL 末段
 *   第 1 条一旦拿到「明确但不是资源」的扩展名就返回 false —— 防止服务端把 exe 标成 image/png
 *   再靠第 2 条混过。
 */
const ASSET_EXT_RE = /\.(png|jpe?g|webp|gif|bmp|svg|avif|ico|heic|heif|tiff?|psd|raw|cr2|nef|mp4|m4v|webm|mkv|mov|avi|mp3|m4a|aac|flac|wav|ogg|oga|opus|woff2?|ttf|otf|eot)$/;
const ASSET_MIME_RE = /^(image|audio|video|font)\//;
const HAS_EXT_RE = /\.[a-z0-9]{1,8}$/;

export function isLowRiskAsset(item) {
  if (!item) return false;
  const name = String(item.filename || '').toLowerCase();
  if (name) {
    const base = name.replace(/^.*[\\/]/, '');      // 去掉本地目录，只留文件名
    if (ASSET_EXT_RE.test(base)) return true;
    if (HAS_EXT_RE.test(base)) return false;        // 明确是 setup.exe / a.zip → 不再看 mime
  }
  const mime = String(item.mime || '').toLowerCase().split(';')[0].trim();
  if (mime && ASSET_MIME_RE.test(mime)) return true;
  const f = fileOfUrl(item.url);
  return !!f && ASSET_EXT_RE.test(f);
}
