/*
 * src/app/stats/store.js —— 统计对象的唯一读写出口
 *
 * 旧实现有三处各自读改写同一个 storage.local.stats：updateStats（检测上报）、
 * sf-record-blocked-download（拦截次数 +1）、onInstalled（初始化）。
 * 三份「默认值」写法还不完全一致（初始化那份只有 3 个键），改一处很容易漏另一处。
 * 现在它们都走本工厂：默认值只在这里出现一次，读改写只有一种形状。
 *
 * 端口注入：storage / now / applyDetected / bumpBlocks / defaults —— 本文件零 import。
 */

/**
 * @param {{ storage: { local: { get: Function, set: Function } },
 *           now: () => number,
 *           applyDetected: (prev: object|undefined, input: object) => object,
 *           bumpBlocks: (prev: object|undefined) => object,
 *           defaults?: object, key?: string }} p
 */
export function createStatsStore(p) {
  const storage = p.storage;
  const now = p.now;
  const applyDetected = p.applyDetected;
  const bumpBlocksPure = p.bumpBlocks;
  const KEY = p.key || 'stats';
  // 与旧实现逐字一致：初始化只补 3 个键（recent 之外的两个列表按需创建）
  const DEFAULTS = p.defaults || { warnings: 0, blocks: 0, recent: [] };

  function read(cb) {
    storage.local.get({ [KEY]: DEFAULTS }, function (r) {
      cb((r && r[KEY]) || DEFAULTS);
    });
  }

  /**
   * 记一条检测上报（原 updateStats）。
   * @param {object} data analyzer 结果（score / level / hostname）
   * @param {string} hostnameFromMsg 信封顶层的 hostname（内容脚本发的在这里）
   * @param {{ tab?: { id?: number } }} sender
   */
  function record(data, hostnameFromMsg, sender) {
    const d = data || {};
    const host = String(d.hostname || d.host || hostnameFromMsg || '').toLowerCase();
    const tabId = (sender && sender.tab && typeof sender.tab.id === 'number') ? sender.tab.id : null;
    read(function (prev) {
      const next = applyDetected(prev, {
        host: host, level: d.level || 'safe', score: d.score, tabId: tabId, now: now()
      });
      storage.local.set({ [KEY]: next });
    });
  }

  /** 「拦截下载次数」+1（页面级拦截：后台没有走 downloads.cancel 流程） */
  function bumpBlocks() {
    read(function (prev) {
      storage.local.set({ [KEY]: bumpBlocksPure(prev) });
    });
  }

  /**
   * 安装/升级时确保 stats 键存在。
   * ⚠️ 行为说明（与旧实现一致，不要"顺手修好"）：storage.local.get 的默认值参数
   *   会让 r.stats 恒为真，所以这里的 if 实际不会执行。真正兜底的是每个读点的
   *   `r.stats || DEFAULTS`。保留原样是为了零行为变化；要修就单独一轮改并补测试。
   */
  function ensure() {
    storage.local.get({ [KEY]: DEFAULTS }, function (r) {
      if (!r[KEY]) storage.local.set({ [KEY]: DEFAULTS });
    });
  }

  return { record: record, bumpBlocks: bumpBlocks, ensure: ensure };
}
