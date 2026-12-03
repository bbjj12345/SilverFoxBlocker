/*
 * src/app/autoupdate/badge.js —— 工具栏「新」徽标（5.3）
 *
 * 从 background.js 的 sfUpdateBadgeApply / sfUpdateBadgeRestore 原样下沉。
 * 徽标是浏览器 UI 状态，worker 重载 / 重启会被清掉，所以提供两个出口：
 *   apply   —— 查到版本时写一次（唯一出口）
 *   restore —— 不联网，只读 sfAutoUpdate 缓存按当前真实版本重算（唤醒/闸门跳过时调）
 * 宿主（action / runtime / storage）与 i18n t 全部由端口注入，本模块零 chrome.*。
 */

export function createBadge(port) {
  const p = port || {};
  const action = p.action;
  const runtime = p.runtime;
  const storage = p.storage;
  const t = p.t || function (zh) { return zh; };
  const normTag = p.normTag;
  const cmpVersion = p.cmpVersion;
  const UPDATE_KEY = p.UPDATE_KEY;

  function manifestVersion() {
    try { return (runtime.getManifest() || {}).version || ''; } catch (e) { return ''; }
  }

  function apply(latest, local) {
    try {
      if (!action) return false;
      const tag = normTag(latest);
      let cur = normTag(local);
      if (!cur) { try { cur = normTag(manifestVersion()); } catch (e) { cur = ''; } }
      const newer = !!tag && cmpVersion(tag, cur) > 0;
      action.setBadgeText({ text: newer ? t('新', 'NEW') : '' });
      if (newer) action.setBadgeBackgroundColor({ color: '#e5484d' });
      action.setTitle({ title: newer
        ? t('SilverFoxBlocker：发现新版本 v' + tag + '（当前 v' + cur + '）',
            'SilverFoxBlocker: v' + tag + ' is available (you have v' + cur + ')')
        : 'SilverFoxBlocker' });
      return newer;
    } catch (e) { return false; }
  }

  function restore() {
    try {
      const cur = manifestVersion();
      storage.local.get({ [UPDATE_KEY]: null }, function (o) {
        const info = o && o[UPDATE_KEY];
        apply(info && info.latest ? info.latest : '', cur);
      });
    } catch (e) {}
  }

  return { apply: apply, restore: restore };
}
