/**
 * 记账键与共享存储判定（原 background.js 的 SHARED_STORAGE_DOMAINS /
 *   _isSharedStorageHost / _dlKeyFor）
 *
 * 核心问题：共享对象存储平台（火山 TOS / 阿里 OSS / 腾讯 COS…）的**桶名是随机**的，
 *   而注册域是平台级的。把 `qqqqwwee8899.tos-cn-beijing.volces.com` 记成 `volces.com`
 *   等于把整个火山引擎对象存储拉黑（上面还托管着大量正常文件）。
 *   ⇒ 这类只按**桶级**（完整主机名）记账，且至少要四级才足够具体。
 *
 * 纯计算；注册域归约由调用方注入 `regDomain`。
 */

/** 共享对象存储平台（注册域层面被成千上万个桶共用） */
export const SHARED_STORAGE_DOMAINS = [
  'volces.com',      // 火山引擎 TOS（tos-cn-beijing.volces.com）
  'volcengine.com',
  'aliyuncs.com',    // 阿里云 OSS（oss-cn-hangzhou.aliyuncs.com）
  'myqcloud.com',    // 腾讯云 COS（bucket.cos.ap-x.myqcloud.com）
  'qcloud.com',
  'bcebos.com',      // 百度 BOS
  'bcevod.com',
  'upyun.com',
  'qiniu.com',
  'qiniucdn.com',
  'qbox.me',
  'jdcloud-oss.com',
  'ctyunxs.cn',      // 天翼云
  'hicloud.com'
];

/**
 * @param {string} host
 * @returns {boolean}
 */
export function isSharedStorageHost(host) {
  const h = String(host || '').toLowerCase();
  if (!h) return false;
  for (let i = 0; i < SHARED_STORAGE_DOMAINS.length; i++) {
    const d = SHARED_STORAGE_DOMAINS[i];
    if (h === d || h.endsWith('.' + d)) return true;
  }
  return false;
}

/** 首段是服务/区域名（tos / cos / oss / s3 …）而不是桶名 → 不是具体桶 */
const SERVICE_SEGMENT_RE = /^(tos|cos|oss|s3|obs|bce|bcebos|kodo|vod|img|cdn|static|dl|file|files)(-[a-z0-9-]+)*$/i;

/**
 * 黑名单记账键：普通域名用注册域（eTLD+1，覆盖所有子域）；共享存储用完整主机名（桶级）。
 * 返回空串表示「太宽、不该记账」（例如共享平台根域 volces.com 本身）。
 *
 * @param {string} host
 * @param {(host: string) => string} regDomain
 * @returns {string}
 */
export function keyFor(host, regDomain) {
  const h = String(host || '').toLowerCase().replace(/\.$/, '');
  if (!h) return '';
  if (isSharedStorageHost(h)) {
    // 至少要「桶.区域.平台.后缀」四级才足够具体。
    // 3 级的是平台自己的区域/服务端点（`tos-cn-beijing.volces.com`、
    // `oss-cn-hangzhou.aliyuncs.com`），它们同样被成千上万个桶共用，记下来等于拉黑半个平台。
    const parts = h.split('.');
    if (parts.length < 4) return '';
    if (SERVICE_SEGMENT_RE.test(parts[0])) return '';
    return h;
  }
  return regDomain(h) || h;
}
