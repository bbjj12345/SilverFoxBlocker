/*
 * src/domain/liststore/keys.js —— 名单类存储键与镜像阈值
 *
 * 只有三个键被这一层接管；其它设置（主题、语言、阈值…）完全不碰 ——
 * 所以这里再怎么改，也不会动到既有 sync 设置的读写路径。
 */
export const LIST_KEYS = ['allowlist', 'customBadDomains', 'exceptionDomains'];

/** sync 单键上限 8192 字节，留约 1KB 给键名与 JSON 包装 */
export const MIRROR_MAX = 7000;
