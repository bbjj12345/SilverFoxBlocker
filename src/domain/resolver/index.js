/*
 * src/domain/resolver/index.js —— 「解析器跟随」的纯判定出口（R-11）
 *
 * 只有两个纯函数：子请求像不像下载物、命中域是否就是解析器自己。
 * 开探测标签页、观察 webRequest、入库、通知页面全在 src/app/resolver/follow.js。
 */
export { looksLikePayload, isSameSite } from './looks-payload.js';
