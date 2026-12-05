/*
 * src/app/autoupdate/notify.js —— 「查到更新发系统通知」（5.3）
 *
 * 从 background.js 的 sfUpdateNotify / sfUpdateNotifyOpen 原样下沉。
 * 独立开关（默认关）+ storage.local 去重（同版本只提醒一次，MV3 worker 会休眠，
 * 所以去重键必须落 storage 不能放内存）。宿主与 i18n 全部端口注入。
 */

export function createNotify(port) {
  const p = port || {};
  const notifications = p.notifications;
  const storage = p.storage;
  const runtime = p.runtime;
  const tabs = p.tabs;
  const t = p.t || function (zh) { return zh; };
  const normTag = p.normTag;
  const cmpVersion = p.cmpVersion;
  const UPDATE_KEY = p.NOTIFY_UPDATE_KEY;
  const NOTIFIED_KEY = p.NOTIFIED_VER_KEY;
  // 通知 id 前缀由编排层注入（5.4）：创建与「点击时认不认这条通知」必须用同一个值，
  // 否则改了格式就会出现「通知弹得出来、点了没反应」。默认值只为单测方便。
  const NID_PREFIX = p.NID_PREFIX || 'sf-upd-';
  const log = p.log || function () {};

  function manifestVersion() {
    try { return (runtime.getManifest() || {}).version || ''; } catch (e) { return ''; }
  }

  /* 5.38：三条通道各有自己的通知开关（notifyGithub / notifyEdge / notifyChrome）。
     notifyKey 由编排层按通道传入；缺省用 GitHub 那一枚（手动检查走的就是它）。 */
  function fire(latest, local, notifyKey) {
    try {
      const tag = normTag(latest);
      let cur = normTag(local);
      if (!cur) { try { cur = normTag(manifestVersion()); } catch (e) { cur = ''; } }
      if (!tag || cmpVersion(tag, cur) <= 0) return;   // 同版本 / 线上更低：不打扰
      const switchKey = notifyKey || UPDATE_KEY;
      storage.sync.get({ [switchKey]: false }, function (s) {
        if (!s || s[UPDATE_KEY] !== true) return;      // 默认关
        storage.local.get({ [NOTIFIED_KEY]: '' }, function (o) {
          if (o && normTag(o[NOTIFIED_KEY]) === tag) return;  // 这一版已提醒过
          try {
            if (!(notifications && notifications.create)) return;
            notifications.create(NID_PREFIX + tag, {
              type: 'basic',
              iconUrl: runtime.getURL('icons/icon128.png'),
              title: t('SilverFoxBlocker 有新版本 v' + tag, 'SilverFoxBlocker v' + tag + ' is available'),
              message: t('当前 v' + cur + '，点此打开「关于」页的更新入口（GitHub / Gitee / 蓝奏云）。',
                         'You have v' + cur + '. Click to open the update links on the About page (GitHub / Gitee / Lanzou).'),
              priority: 1,
              requireInteraction: false,
              buttons: [{ title: t('查看更新', 'View update') }]
            }, function () { void runtime.lastError; });
            storage.local.set({ [NOTIFIED_KEY]: tag });
            log('[SilverFoxBlocker][更新通知] 已弹出系统通知：v' + tag);
          } catch (e) {}
        });
      });
    } catch (e) {}
  }

  /* 5.37：商店版专用的通知出口。
     不能复用 fire(latest, local)：那条靠 tag 比较，而原生更新检查只回答「有没有」，
     拿不到版本号，tag 为空会被 `if (!tag ...) return` 直接挡掉。
     去重键改用「store-当前版本」：同一版本只提醒一次，装了新版自然重新允许提醒。 */
  function fireStore(local, channel, notifyKey) {
    try {
      let cur = normTag(local);
      if (!cur) { try { cur = normTag(manifestVersion()); } catch (e) { cur = ''; } }
      if (!cur) return;
      const switchKey = notifyKey || UPDATE_KEY;
      const ch = channel || 'store';
      storage.sync.get({ [switchKey]: false }, function (s) {
        if (!s || s[switchKey] !== true) return;      // 默认关
        storage.local.get({ [NOTIFIED_KEY]: '' }, function (o) {
          const key = 'store-' + ch + '-' + cur;
          if (o && String(o[NOTIFIED_KEY] || '') === key) return;
          try {
            if (!(notifications && notifications.create)) return;
            notifications.create(NID_PREFIX + key, {
              type: 'basic',
              iconUrl: runtime.getURL('icons/icon128.png'),
              title: t('SilverFoxBlocker：商店里已有新版本', 'SilverFoxBlocker: a newer version is on the store'),
              message: t('当前 v' + cur + '。浏览器的扩展商店会自行下载并安装更新，无需手动操作；也可以点此打开「关于」页查看。',
                         'You have v' + cur + '. The browser store downloads and installs the update by itself — no action needed. Click to open the About page.'),
              priority: 1,
              requireInteraction: false,
              buttons: [{ title: t('查看更新', 'View update') }]
            }, function () { void runtime.lastError; });
            storage.local.set({ [NOTIFIED_KEY]: key });
            log('[SilverFoxBlocker][更新通知] 已弹出商店更新通知：v' + cur);
          } catch (e) {}
        });
      });
    } catch (e) {}
  }

  // 点通知主体 / 按钮 → 打开设置页「关于」（带高亮锚点）
  function open(nid) {
    if (!nid || nid.indexOf(NID_PREFIX) !== 0) return;
    try { notifications.clear(nid, function () { void runtime.lastError; }); } catch (e) {}
    try {
      tabs.create({ url: runtime.getURL('ui/options.html#sec=about&hl=ver'), active: true });
    } catch (e) {
      try { runtime.openOptionsPage(); } catch (e2) {}
    }
  }

  return { fire: fire, fireStore: fireStore, open: open };
}
