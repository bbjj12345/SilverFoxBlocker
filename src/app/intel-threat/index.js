/*
 * src/app/intel-threat/index.js —— 威胁情报 provider 域的唯一出口（R-11）
 *
 * 四个源（VirusTotal / URLhaus / NetAPI / Google Safe Browsing）各自一个文件、
 * 彼此零 import；删掉任意一个，其余三个与 fields.js 一行都不用改。
 * 本文件只做「按固定顺序装配成数组」—— 顺序就是设置页里的展示顺序
 * （VT 有评分排第一，其余按 order 1/2/3）。
 *
 * 为什么保留数组而不是对象：调用方（background.js 的查询编排、设置页的状态展示）
 * 一直按数组遍历，且顺序有意义。改成对象会牵动所有消费点。
 *
 * 装配参数（全部显式注入，模块顶层不读宿主）：
 *   fetch           —— 宿主 fetch
 *   t(zh, en)       —— 文案语言层（后台的 SFBG.t）
 *   urlIdOf         —— VT 的 URL id 编码（domain/intel-threat/url-id.js）
 *   classifyEngines —— 逐引擎分级（domain/intel-threat/vt-engines.js）
 *   fmtIntelDate    —— 时间串规整（domain/intel-threat/date.js）
 *   now()           —— NetAPI 的「1 年内」判据用（测试可钉死时钟）
 */
import { createVtProvider } from './vt.js';
import { createUrlhausProvider } from './urlhaus.js';
import { createNetapiProvider } from './netapi.js';
import { createGsbProvider } from './gsb.js';
import { urlhausThreatLabel, netapiReasonLabel } from './fields.js';

export function createProviders(env) {
  const e = env || {};
  const t = e.t;
  const fmtIntelDate = e.fmtIntelDate;
  return [
    createVtProvider({ fetch: e.fetch, t: t, urlIdOf: e.urlIdOf, classifyEngines: e.classifyEngines }),
    createUrlhausProvider({ fetch: e.fetch, t: t, fmtIntelDate: fmtIntelDate }),
    createNetapiProvider({ fetch: e.fetch, t: t, fmtIntelDate: fmtIntelDate, netapiReasonLabel: netapiReasonLabel, now: e.now }),
    createGsbProvider({ fetch: e.fetch, t: t })
  ];
}

export { urlhausThreatLabel, netapiReasonLabel };
