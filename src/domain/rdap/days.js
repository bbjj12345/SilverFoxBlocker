/*
 * src/domain/rdap/days.js —— 从 RDAP 应答里算「域名注册天数」（纯函数）
 *
 * 为什么只认 eventAction === 'registration'：RDAP 的 events 里还有 last changed /
 *   expiration / registry expiry，拿错一个就是「域名只有 3 天大」或「域名存在 20 年」。
 * 为什么无数据返回 null 而不是 0：域名年龄只是加分项，查不到时评分引擎要「优雅跳过」；
 *   返回 0 会被当成「刚注册一天」直接加重嫌疑，等于凭网络故障冤枉正常站。
 */

const MS_PER_DAY = 86400000;

/** 取注册时间（ISO 字符串）；没有就是 null */
function registrationDate(events) {
  const list = events || [];
  for (let i = 0; i < list.length; i++) {
    const ev = list[i];
    if (ev && ev.eventAction === 'registration' && ev.eventDate) return ev.eventDate;
  }
  return null;
}

/** 从某个 ISO 时间算到 now 的整天数；非法时间返回 null，未来时间按 0 处理 */
function ageInDays(iso, now) {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (isNaN(t)) return null;
  const ms = now - t;
  return ms < 0 ? 0 : Math.floor(ms / MS_PER_DAY);
}

/** RDAP 应答 → 天数（null = 没有注册事件 / 时间非法） */
export function daysFromRdap(json, now) {
  const j = json || {};
  return ageInDays(registrationDate(j.events), now);
}
