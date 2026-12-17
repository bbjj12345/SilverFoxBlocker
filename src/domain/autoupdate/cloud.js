/*
 * src/domain/autoupdate/cloud.js —— 云端名单结构识别与比较（纯逻辑，5.3）
 *
 * 从 background.js 的 sfAutoExtractDomains / sfAutoSameList 原样下沉。
 * 纯数据判定：不 fetch、不写盘、不产人类语言。
 */

const DOMAIN_KEYS = ['domains', 'list', 'data', 'items', 'all', 'white', 'black'];

/**
 * 从各种云端响应形态里挖出域名数组。
 * 裸数组 / {domains|list|data|items|all|white|black:[]} / {data.domains} / 字符串按行拆；
 * 认不出来返回 null —— 调用方据此「整轮跳过，绝不写空名单」。
 */
export function extractDomains(json) {
  if (Array.isArray(json)) return json;
  if (json && typeof json === 'object') {
    for (let i = 0; i < DOMAIN_KEYS.length; i++) {
      if (Array.isArray(json[DOMAIN_KEYS[i]])) return json[DOMAIN_KEYS[i]];
    }
    if (json.data && Array.isArray(json.data.domains)) return json.data.domains;
    return null;
  }
  if (typeof json === 'string') return json.split(/[\r\n,]+/);
  return null;
}

/**
 * 名单内容是否相同（顺序敏感 —— 与设置页口径一致：只有逐字节相同才算没变）。
 * 内容没变就只写 meta，不触发 onChanged 重注入。
 */
export function sameList(a, b) {
  const x = a || [], y = b || [];
  if (x.length !== y.length) return false;
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

/* ---------------------------------------------------------------------------
 * 2026-12-16：云端名单分发日期（版本）识别与比较（纯逻辑）
 *
 * 背景：云端 /list 以前只能看「本机什么时候写的盘」，镜像降级链也没有任何新旧比较，
 *   一份 11 月的公开 .enc 镜像可以把已同步到 12 月的新名单覆盖回旧版。
 * 约定：
 *   · 云端 JSON 顶层写 `version: "YYYY-MM-DD"`（分发日期）。读取时兼容
 *     updatedAt / updated_at / publishedAt / published_at / date / at 等常见字段；
 *   · 加密镜像信封的 `at`（ISO 时间）是分发时间，没有 version 时以它的日期兜底；
 *   · 所有日期统一归一成 YYYY-MM-DD，比较用字符串（同格式字典序 = 时间序）。
 * 纯函数：不碰宿主、不产句子。UI 侧的 cloud-list.js 有等价实现（页面模块不能 import src/**）。
 * ------------------------------------------------------------------------- */
const CLOUD_VERSION_KEYS = ['version', 'updatedAt', 'updated_at', 'publishedAt', 'published_at', 'distDate', 'date', 'at'];

function _validYmd(y, m, d) {
  if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
  return String(y) + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
}

/**
 * 把任意日期值归一成展示用 YYYY-MM-DD；认不出返回 ''。
 * 字符串只取开头的 YYYY-MM-DD（保留作者声明的日期，不因时区换算跑到前一天）；
 * 数字按时间戳（毫秒；小于 1e12 视作秒）取**本机日期**（兼容旧 meta.updated）。
 */
export function cloudDateOf(value) {
  if (value == null) return '';
  if (typeof value === 'number') {
    if (!isFinite(value) || value <= 0) return '';
    const dt = new Date(value > 1e12 ? value : value * 1000);
    if (isNaN(dt.getTime())) return '';
    return _validYmd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
  }
  const s = String(value).trim();
  if (!s) return '';
  let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
  const t = Date.parse(s);
  if (isNaN(t)) return '';
  const dt = new Date(t);
  return _validYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/* 2026-12-17：版本改为「打包时自动生成的真实时间戳」，不再手改 version。
   为了兼容历史数据，仍接受 YYYY-MM-DD；带时间的 ISO / RFC1123（Last-Modified）原样保留，
   比较时统一按时间点（毫秒）比大小，同日多次编辑也能分出先后。
   展示日期统一走 cloudDateOf()，它只取日期部分。 */
export function cloudVersionOf(obj) {
  if (obj == null) return '';
  if (typeof obj === 'number') {
    if (!isFinite(obj) || obj <= 0) return '';
    const dt = new Date(obj > 1e12 ? obj : obj * 1000);
    return isNaN(dt.getTime()) ? '' : dt.toISOString();
  }
  if (typeof obj !== 'object') {
    const s = String(obj).trim();
    if (!s) return '';
    let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return _validYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    // 带时间的 ISO / HTTP 日期：只要 Date.parse 能认，就保留原文（展示取开头日期）
    const _t = Date.parse(s);
    if (!isNaN(_t)) return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : new Date(_t).toISOString();
    // 只带日期前缀的字符串（如 2026-12-16T23:59:00 之类解析失败的兜底）
    m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    return m ? _validYmd(Number(m[1]), Number(m[2]), Number(m[3])) : '';
  }
  for (let i = 0; i < CLOUD_VERSION_KEYS.length; i++) {
    const k = CLOUD_VERSION_KEYS[i];
    if (obj[k] == null || obj[k] === '') continue;
    const d = cloudVersionOf(obj[k]);
    if (d) return d;
  }
  return '';
}

/** 版本转时间点（毫秒）；认不出返回 NaN。YYYY-MM-DD 按 UTC 00:00 处理。 */
export function cloudVersionTime(v) {
  if (v == null) return NaN;
  const s = String(v).trim();
  if (!s) return NaN;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s + 'T00:00:00Z');
  const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) return Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00Z');
  return Date.parse(s);
}

/** 两个版本比较：a 早于 b → true（任一方缺失/认不出都返回 false）。 */
export function cloudVersionOlder(a, b) {
  const ta = cloudVersionTime(a), tb = cloudVersionTime(b);
  return isFinite(ta) && isFinite(tb) && ta < tb;
}

/**
 * 取上次成功写入时记录的分发版本：
 *   · 新 meta 用 entry.version（打包时自动生成的时间戳）；
 *   · 旧版 meta 没有 version，退回 entry.updated（本机写入时刻的日期）作为迁移护栏。
 */
export function cloudStoredVersion(entry) {
  if (!entry || typeof entry !== 'object') return '';
  const v = cloudVersionOf(entry.version);
  if (v) return v;
  return cloudDateOf(Number(entry.updated) || 0);
}
