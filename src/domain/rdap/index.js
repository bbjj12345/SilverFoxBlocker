/*
 * src/domain/rdap/index.js —— 域名年龄的纯逻辑出口（R-11）
 *
 * 只有算：从 RDAP 的 events 里挑注册时间、算天数。
 * 发请求 / 超时 / 缓存在 src/app/rdap/ —— 那层靠注入端口组合。
 */
export { daysFromRdap } from './days.js';
