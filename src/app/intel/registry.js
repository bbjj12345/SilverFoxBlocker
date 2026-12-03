/*
 * src/app/intel/registry.js —— 情报源登记表（第 5.5 步）
 *
 * 四个源（OpenPhish / PhishDestroy / HaGeZi / AdBlock×2）各自是一个独立模块，
 * 彼此零 import、各自持有自己的内存缓存与单飞锁。它们只在**形状**上一致：
 *
 *   id           唯一标识（消息里传来的 id 直接用它查）
 *   kind         'domain' | 'bloom' | 'adblock'  —— 只用于分组（每日闹钟要遍历两份 AdBlock 名单）
 *   settingsKey  getSettings() 里的开关名（s[settingsKey].enabled）
 *   notifyType   结果广播的消息类型
 *   load(force?) 落盘 → 内存；返回是否拿到名单
 *   update(force) 抓取 + 落盘 + 更新内存；返回 { ok, count, skipped?, reason?, manual? }
 *   hit(host)    命中判定（含父域回溯）
 *   stat()       → Promise<{ count, updated }>（设置页要显示条数与上次更新时间）
 *   release()    释放常驻内存（关总开关时立刻生效，不等 SW 被回收）
 *   notify(r)    把结果推给设置页（无接收方时静默）
 *
 * 为什么不是「一个通用工厂 + 12 个开关」：
 *   四个源的差异不是参数而是逻辑（落盘形态、超时、是否流式、是否单飞、是否有版本）。
 *   把它们塞进一个工厂，等于以后改一个源的超时也要先读懂工厂 —— 正是 C-0 要杜绝的
 *   「改 A 必须记得改 B」。这里只统一**调用形状**，不统一实现。
 */

const REQUIRED_FIELDS = ['id', 'kind', 'settingsKey', 'notifyType'];
const REQUIRED_METHODS = ['load', 'update', 'hit', 'stat', 'release', 'notify'];

function assertSource(s) {
  if (!s || typeof s !== 'object') throw new Error('intel source must be an object');
  REQUIRED_FIELDS.forEach(function (f) {
    if (!s[f] || typeof s[f] !== 'string') throw new Error('intel source missing field: ' + f);
  });
  REQUIRED_METHODS.forEach(function (m) {
    if (typeof s[m] !== 'function') throw new Error('intel source ' + s.id + ' missing method: ' + m);
  });
}

export function createIntelRegistry(sources) {
  const map = new Map();
  (sources || []).forEach(function (s) {
    assertSource(s);
    if (map.has(s.id)) throw new Error('intel source id duplicated: ' + s.id);
    map.set(s.id, s);
  });

  function get(id) { return map.get(id) || null; }
  function has(id) { return map.has(id); }
  function all() { return Array.from(map.values()); }
  function ids() { return Array.from(map.keys()); }
  /** 按 kind 分组取 id（例如每日闹钟要遍历两份 AdBlock 名单）。 */
  function group(kind) {
    return all().filter(function (s) { return s.kind === kind; }).map(function (s) { return s.id; });
  }
  /** 关总开关时一次性释放全部常驻内存；单个源释放失败不影响其它源。 */
  function releaseAll() {
    all().forEach(function (s) { try { s.release(); } catch (e) {} });
  }

  return { get: get, has: has, all: all, ids: ids, group: group, releaseAll: releaseAll };
}
