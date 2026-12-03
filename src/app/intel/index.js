/*
 * src/app/intel/index.js —— 情报源域唯一对外出口（R-11）
 *
 * 对外只有三类东西：
 *   1) 四个源的工厂（由编排层用同一个 env 实例化，各自独立）；
 *   2) 登记表 createIntelRegistry（只做「按 id 查」与「按 kind 分组」）；
 *   3) 查询结果缓存 createResultCache（缓的是**结论**，不是名单数据 ——
 *      与源无关，清名单不该顺手清它，所以单独一个工厂）。
 * 源与源之间零 import；删掉任意一个源，其它源与登记表一行都不用改。
 */
export { createIntelRegistry } from './registry.js';
export { createResultCache, INTEL_RESULT_TTL_MS } from './result-cache.js';
/* 5.28：银狐防护云端名单（FoxAPI）。它不是 threat-intel provider（不渲染横幅、
   返回的是「官方/信任」而非「恶意」），所以单列一个工厂，与四个源零 import。 */
export { createFoxApi } from './foxapi.js';
export { createOpenPhish, OPENPHISH_FEED_SOURCES } from './sources/openphish.js';
export { createPhishDestroy, PD_FEED_SOURCES } from './sources/phishdestroy.js';
export { createHaGeZi, hgFeedSources } from './sources/hagezi.js';
export { createAdBlockList, ADBLOCK_LISTS } from './sources/adblock.js';
