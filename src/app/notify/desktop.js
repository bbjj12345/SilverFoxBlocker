/*
 * src/app/notify/desktop.js —— 创建系统通知（5.4 通知域）
 *
 * 从 background.js 原样下沉的两处创建逻辑，文案逐字保留：
 *   ① exePaused —— 可执行文件被暂停，但页面不可用（无标签页）时的兜底：
 *      两个按钮「继续下载 / 保持拦截」，id 里编进下载 id。
 *      id 编码规则此前在创建（653 行）与解析（681 行）各写一遍、相隔 30 行、
 *      分属两个函数，改格式必然改漏一处 —— 现在前缀由编排层注入，编解码共用同一个值。
 *   ② danger —— 危险页 toast（Windows 右下角），10 秒后强制清除，避免常驻。
 *
 * 本模块只「造通知」，**不知道**点下去该 resume 还是 cancel（那是 download 域的事，
 * 见 actions.js）；也不知道通知总开关在 storage 的哪个键（那是调用方的事）。
 */
export function createDesktopNotifier(port) {
  const p = port || {};
  const notifications = p.notifications;
  const runtime = p.runtime;
  const t = p.t || function (zh) { return zh; };
  const now = p.now || function () { return Date.now(); };
  const setTimer = p.setTimeout || (typeof setTimeout === 'function' ? setTimeout : null);
  const EXE_PREFIX = p.EXE_PREFIX || 'sf-exe-';
  const DANGER_PREFIX = p.DANGER_PREFIX || 'sf-';
  const DANGER_TTL_MS = (typeof p.DANGER_TTL_MS === 'number') ? p.DANGER_TTL_MS : 10000;

  function iconUrl() {
    try { return runtime.getURL('icons/icon128.png'); } catch (e) { return ''; }
  }

  function clear(nid, readLastError) {
    try {
      if (!nid || !notifications || !notifications.clear) return;
      notifications.clear(nid, function () { if (readLastError) void runtime.lastError; });
    } catch (e) {}
  }

  /**
   * 可执行文件下载被暂停的兜底通知（没有页面内确认条可挂时才走这里）。
   * @returns {string|null} 通知 id（拿不到 notifications 时为 null）
   */
  function exePaused(o) {
    const oo = o || {};
    try {
      if (!notifications || !notifications.create) return null;
      const dlId = oo.downloadId;
      // ★ 与原实现一致：拿不到下载 id 时用时间戳占位（点了只能清掉，不能恢复）
      const nid = EXE_PREFIX + ((dlId != null) ? String(dlId) : ('x' + now()));
      const host = oo.host || '';
      const filename = oo.filename || '';
      notifications.create(nid, {
        type: 'basic',
        iconUrl: iconUrl(),
        title: t('已暂停一个可执行文件下载', 'An executable download was paused'),
        message: t(
          '来自 ' + (host || '未知站点') + ' 的 ' + (filename || '文件') + ' 可能不是由你的点击触发的，已暂停。点「继续下载」放行，或到下载栏里恢复 / 删除。',
          'The ' + (filename || 'file') + ' from ' + (host || 'an unknown site') + ' may not have been triggered by your click, so it was paused. Choose Resume to allow it, or resume / delete it from the download bar.'
        ),
        priority: 1,
        // 没有页面内确认条可挂时的唯一出口，必须给「继续」和「保持拦截」两条路
        buttons: [{ title: t('继续下载', 'Resume') }, { title: t('保持拦截', 'Keep blocked') }],
        requireInteraction: false
      }, function () { void runtime.lastError; });
      return nid;
    } catch (e) { return null; }
  }

  /**
   * 危险页系统通知。title/message 由调用方给（内容脚本已按界面语言生成），
   * 只在缺省时用兜底文案 —— 与原文一致。
   */
  function danger(o) {
    const oo = o || {};
    try {
      if (!notifications || !notifications.create) return null;
      const nid = DANGER_PREFIX + now();
      notifications.create(nid, {
        type: 'basic',
        iconUrl: iconUrl(),
        title: (oo.title || t('⚠️ SilverFoxBlocker 提醒', '⚠️ SilverFoxBlocker alert')),
        message: (oo.message || t('发现高风险站点', 'High-risk site found')),
        priority: 1,
        requireInteraction: false
      }, function () {});
      // 兜底：无论系统通知设置如何，到时强制清除，避免 toast 常驻右下角
      if (setTimer) {
        setTimer(function () { clear(nid, false); }, DANGER_TTL_MS);
      }
      return nid;
    } catch (e) { return null; }
  }

  return {
    exePaused: exePaused,
    danger: danger,
    clear: clear,
    EXE_PREFIX: EXE_PREFIX
  };
}
