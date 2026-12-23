/*
 * ui/options/behavior/index.js —— 「拦截行为」分区的回填与读取（唯一实现）
 *
 * 5.35 从 ui/options.js 搬出两块：
 *   · bindControls 开头的 7 枚开关回填（原 883-889 行）；
 *   · collectSettings 里对应的 7 个键（原 1787-1798 行）。
 *   ★ 2026-12-23：新增第 8 枚 dlLearnHardBlock（默认关，见 DEVELOP2 第 5 节名单治理）。
 *
 * 这一屏是纯静态 HTML（`#behavior` 里七个 .row + 开关），没有任何动态渲染，
 *   也没有 change 监听 —— 改动只在点「保存设置」时统一收集。所以模块只有 bind / read 两个动作。
 *
 * 端口（由 ui/options.js 注入）：
 *   $   取元素
 *
 * ★ 默认值语义分两类，表里第三列说清楚，别再靠 `!== false` 的记忆：
 *   · strict:false —— 老版本没有这个键，缺省视为「开」（autoDownloadGuard / dlManagerNotice /
 *     resolverFollow / icpApiVerify 都是后来加的保护，默认开）；
 *   · strict:true  —— 缺省即「关」（notify 需要用户主动打开；showWarning / autoBlockDownloads
 *     虽然 DEFAULTS 里也是 true，但历史上一直用 !! 取值，保持一致）。
 *   `onMissing` 同时决定两件事：回填时缺键怎么显示、DOM 元素缺失时收集出什么值。
 */

const FIELDS = [
  { id: 'showWarning', key: 'showWarning', onMissing: false },
  { id: 'autoBlockDownloads', key: 'autoBlockDownloads', onMissing: false },
  { id: 'autoDownloadGuard', key: 'autoDownloadGuard', onMissing: true },
  { id: 'dlManagerNotice', key: 'dlManagerNotice', onMissing: true },
  { id: 'resolverFollow', key: 'resolverFollow', onMissing: true },
  { id: 'notify', key: 'notify', onMissing: false },
  { id: 'icpApiVerify', key: 'icpApiVerify', onMissing: true },
  // ★ 2026-12-23：默认关（缺键 = 不硬拦 sniff 条目）；开启即恢复「所有学习条目一律硬拦」
  { id: 'dlLearnHardBlock', key: 'dlLearnHardBlock', onMissing: false }
];

export function createBehavior(port) {
  const $ = port.$;

  function bind(settings) {
    settings = settings || {};
    FIELDS.forEach(function (f) {
      const el = $(f.id);
      if (!el) return;
      el.checked = f.onMissing ? (settings[f.key] !== false) : !!settings[f.key];
    });
  }

  function read(into) {
    if (!into) return into;
    FIELDS.forEach(function (f) {
      const el = $(f.id);
      into[f.key] = el ? !!el.checked : f.onMissing;
    });
    return into;
  }

  return { bind: bind, read: read };
}
