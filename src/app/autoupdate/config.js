/*
 * src/app/autoupdate/config.js —— 自动更新域的常量（5.3）
 *
 * 从 background.js 原样下沉：闹钟名、周期、storage 键、接口地址、闸门比例。
 * 这些不是领域事实码，是与宿主/后端约定的配置，放在 app 层（R-1 不管 app 层）。
 */

export const VER_ALARM = 'sfAutoCheckUpdateAlarm';
export const CLOUD_ALARM = 'sfAutoCloudSyncAlarm';
export const VER_PERIOD = 360;          // 6 小时
export const CLOUD_PERIOD = 1440;       // 24 小时
export const UPDATE_KEY = 'sfAutoUpdate';
export const LAST_VER_KEY = 'sfAutoLastRunVer';
export const LAST_CLOUD_KEY = 'sfAutoLastRunCloud';
export const DUE_RATIO = 0.9;
export const RELEASE_API = 'https://api.github.com/repos/bbjj12345/SilverFoxBlocker/releases/latest';
export const CLOUD_API = 'https://api.silverfoxblocker.dpdns.org/list';
export const CLOUD_API_KEY = 'R6fNcSm^$Z5d6s';
export const CLOUD_KEYS = {
  white: 'sfCloudWhite', black: 'sfCloudBlack',
  correct: 'sfCloudCorrect', exception: 'sfCloudException', meta: 'sfCloudListMeta'
};
/* 5.38：三条更新通道各自的开关键（auto = 自动检查，notify = 查到更新发通知）。
   旧键 autoCheckUpdate / notifyOnUpdate 自 5.37 起不再读写，仅为兼容老存储保留常量。 */
export const VER_AUTO_KEYS = { github: 'autoCheckGithub', edge: 'autoCheckEdge', chrome: 'autoCheckChrome' };
export const VER_NOTIFY_KEYS = { github: 'notifyGithub', edge: 'notifyEdge', chrome: 'notifyChrome' };
export const NOTIFY_UPDATE_KEY = 'notifyOnUpdate';
export const NOTIFIED_VER_KEY = 'sfNotifiedVersion';
