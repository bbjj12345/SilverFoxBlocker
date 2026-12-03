/*
 * src/domain/liststore/policy.js —— 自定义名单的存储策略（纯逻辑，只认两个端口）
 *
 * 为什么需要这一层（原注释保留）：
 *   自定义白名单 / 黑名单原先存在 chrome.storage.sync，而 sync 有 QUOTA_BYTES_PER_ITEM = 8192
 *   的**单键**上限（键名 + JSON 一起算，约 550 个域名）。超出后 sync.set 直接失败，用户看到的是
 *   「点了保存、提示成功、名单却少了后半截」—— 和"通配超上限被丢弃"同一类静默失效。
 *   manifest 已申请 unlimitedStorage，storage.local 实际无上限，因此名单改以 local 为准。
 *
 * 策略：
 *   · 名单（allowlist / customBadDomains）**以 storage.local 为准**；
 *   · 读取：local 有该键就用 local，没有才回落到 sync（兼容老用户 / 新设备 / 回滚版本），
 *     回落成功后顺手写回 local 完成迁移（不删 sync 副本）；
 *   · 写入：先写 local（真正生效的那份），再尽力把小体积名单镜像到 sync 以保留跨设备同步；
 *     单键超过镜像阈值（7000 字节，留出 8192 的包装余量）时**删除** sync 里的旧键，
 *     否则旧的小名单会盖住新的大名单（读取虽以 local 优先，但新设备上就只有旧的那份）。
 *
 * 依赖方向：本文件不 import 任何东西，两个存储层由调用方注入（ports.local / ports.sync）。
 *   chrome.* 在 src/platform/storage.js；这里因此能在 Node 里用两个假端口跑完整差分。
 */
import { LIST_KEYS, MIRROR_MAX } from './keys.js';

/**
 * @param {{ local: object, sync: object }} ports 两个存储层端口（契约见 platform/storage.js）
 */
export function createListStore(ports) {
  const local = (ports && ports.local) || null;
  const sync = (ports && ports.sync) || null;

  function hasLocal() { return !!(local && local.available()); }
  function hasSync() { return !!(sync && sync.available()); }

  function sizeOf(v) {
    try { return JSON.stringify(v).length; } catch (e) { return MIRROR_MAX + 1; }
  }

  // 把体积允许的键镜像到 sync；超限的键从 sync 删除（避免旧值遮蔽新值）
  function mirror(patch) {
    if (!hasSync()) return;
    const setObj = {}, del = [];
    LIST_KEYS.forEach(function (k) {
      if (!Object.prototype.hasOwnProperty.call(patch, k)) return;
      if (sizeOf(patch[k]) <= MIRROR_MAX) setObj[k] = patch[k];
      else del.push(k);
    });
    const clear = function (keys) {
      if (!keys.length) return;
      sync.remove(keys);
    };
    if (Object.keys(setObj).length) {
      // 镜像失败（多半是总配额满了）：删掉对应键，宁可不同步，也不要留下旧名单
      sync.set(setObj, function (err) { if (err) clear(Object.keys(setObj)); });
    }
    clear(del);
  }

  // 读取名单：回传对象里只含 LIST_KEYS 中"确实存在"的键，缺的交给调用方用 DEFAULTS 兜底
  function read(cb) {
    cb = (typeof cb === 'function') ? cb : function () {};
    if (!hasLocal()) {
      if (!hasSync()) return cb({});
      return sync.get(LIST_KEYS, function (s) { cb(s || {}); });
    }
    const forward = function (localVals, syncVals) {
      const out = {};
      LIST_KEYS.forEach(function (k) {
        if (localVals && Array.isArray(localVals[k])) out[k] = localVals[k];
        else if (syncVals && Array.isArray(syncVals[k])) out[k] = syncVals[k];
      });
      cb(out);
    };
    local.get(LIST_KEYS, function (l) {
      // undefined = 适配器在 API 调用本身抛错（上下文失效）；此时整体放弃，不再回落 sync
      if (l === undefined) return cb({});
      l = l || {};
      const missing = LIST_KEYS.filter(function (k) { return !Array.isArray(l[k]); });
      if (!missing.length || !hasSync()) return forward(l, null);
      sync.get(missing, function (s) {
        if (s === undefined) return forward(l, null);
        s = s || {};
        const migrate = {};
        missing.forEach(function (k) { if (Array.isArray(s[k])) migrate[k] = s[k]; });
        // 一次性迁移：把 sync 里的旧名单搬到 local（保留 sync 副本，老设备仍能读）
        if (Object.keys(migrate).length) local.set(migrate, function () {});
        forward(l, s);
      });
    });
  }

  // 写入名单：只接受 LIST_KEYS 里的数组，其它键忽略（避免误把整份设置搬进 local）
  function write(obj, cb) {
    cb = (typeof cb === 'function') ? cb : function () {};
    const patch = {};
    LIST_KEYS.forEach(function (k) {
      if (obj && Array.isArray(obj[k])) patch[k] = obj[k];
    });
    if (!Object.keys(patch).length) return cb(null);
    if (!hasLocal()) {              // 无 local（例如纯网页预览）→ 退回 sync
      if (!hasSync()) return cb(null);
      sync.set(patch, function (err) { cb(err || null); });
      return;
    }
    local.set(patch, function (err) {
      mirror(patch);
      cb(err || null);
    });
  }

  return {
    KEYS: LIST_KEYS,
    isListKey: function (k) { return LIST_KEYS.indexOf(k) !== -1; },
    read: read,
    write: write
  };
}
