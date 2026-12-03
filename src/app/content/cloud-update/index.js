/*
 * src/app/content/cloud-update/index.js —— 「云端名单已更新，建议重判」横幅的唯一出口（R-11）
 *
 * 一个工厂：createCloudUpdateNotice(env) → { show }。
 * 与 intel-banner 是**并列**关系：两者都只依赖 banner-stack，互不 import。
 */
export { createCloudUpdateNotice } from './notice.js';
