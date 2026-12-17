#!/usr/bin/env node
/**
 * tools/test-download-asset.js —— 低危静态资源豁免 + 非高危诊断记录（2026-12-15）
 *
 * 跑法：node tools/test-download-asset.js
 *
 * 背景（实测 bug）：
 *   右键「图片 → 另存为」是浏览器 UI 保存，从右键到落盘隔着系统保存对话框，必然超过
 *   手势窗口（GESTURE_FRESH_MS=4s / GESTURE_ANALYSIS_MS=1.5s）。旧判据把它当成
 *   「页面自己开始的静默下载」→ BLOCK('auto')，并 stat.bumpOnce() 计入「拦截下载」，
 *   每右键一次 +1、再下还拦。
 *   修法：非高危里的图片/音视频/字体直接 SKIP('asset')（排在分析期之前），并在
 *   background 侧记一条本地字段快照（sfDlSaveProbe）供后续确认「浏览器 UI 保存」判据。
 *
 * 本测试锁三件事：
 *   A. isLowRiskAsset 的判据边界（文件名优先；exe 伪装 image/png 不得混过）；
 *   B. judgeAutoDownload 的优先级（assetSave 先于分析期；高危不受影响）；
 *   C. save-probe 的行为（跳过高危 / 同 URL 节流 / 上限 20 / 旧记录在后）。
 */
'use strict';

const path = require('path');
const B = require(path.join(__dirname, '..', 'bg', 'background-main.js'));
const G = B.GUARD, U = B.url, A = G.AUTO_ACTION;

let fail = 0, total = 0;
function t(name, ok, got) {
  total++;
  if (!ok) { fail++; console.log('  FAIL  ' + name + (got !== undefined ? '  → ' + got : '')); }
}

/* ---------------------------------------------------------------- A. 资源判据 */
console.log('A) isLowRiskAsset：文件名优先，exe 伪装 mime 不放过');
const assetCases = [
  [{ filename: 'C:\\Users\\a\\Downloads\\wall.jpg' }, true, 'Windows 本地路径 + jpg'],
  [{ filename: '/home/u/图片/wall.jpeg' }, true, '类 Unix 路径 + jpeg'],
  [{ filename: 'photo.PNG' }, true, '大写扩展名'],
  [{ url: 'https://x/a.webp', filename: '' }, true, 'URL 末段 webp'],
  [{ url: 'https://x/dl?id=9', mime: 'image/jpeg' }, true, '无扩展名靠 mime'],
  [{ url: 'https://x/dl?id=9', mime: 'audio/mpeg; charset=binary' }, true, 'mime 带参数'],
  [{ url: 'https://x/song.flac' }, true, 'flac'],
  [{ filename: 'font.woff2' }, true, 'woff2'],
  [{ filename: 'clip.mp4' }, true, 'mp4'],
  [{ filename: 'setup.exe', mime: 'image/png' }, false, 'exe 伪装 image/png'],
  [{ filename: 'pkg.zip', mime: 'image/jpeg' }, false, 'zip 伪装 image/jpeg'],
  [{ filename: 'a.png.exe' }, false, '双扩展名以 exe 结尾'],
  [{ filename: '' }, false, '完全无线索'],
  [{}, false, '空对象']
];
for (const [item, want, label] of assetCases) {
  const got = U.isLowRiskAsset(item);
  t(label, got === want, got);
}

/* ---------------------------------------------------------------- B. 判决优先级 */
console.log('\nB) judgeAutoDownload：assetSave 先于分析期，高危不受影响');
const base = {
  byExtensionOther: false, highRisk: false, enabledGlobal: true, autoDownloadGuard: true,
  analyzing: false, strongGesture: false, gesture: false, blProtected: false, hardBad: false,
  siteKey: 'wp.example', siteSeen: true
};
const judge = (o) => G.judgeAutoDownload(Object.assign({}, base, o));

const vAsset = judge({ assetSave: true });
t('图片 + 无手势 → skip/asset', vAsset.action === A.SKIP && vAsset.reason === 'asset', vAsset.action + '/' + vAsset.reason);
const vAssetAn = judge({ assetSave: true, analyzing: true });
t('图片 + 仍在分析期 → 仍 skip/asset（不再默认拒绝）', vAssetAn.action === A.SKIP && vAssetAn.reason === 'asset',
  vAssetAn.action + '/' + vAssetAn.reason);
const vOld = judge({ assetSave: false });
t('非资源 + 无手势 → 仍 block/auto（旧语义不变）', vOld.action === A.BLOCK && vOld.reason === 'auto',
  vOld.action + '/' + vOld.reason);
const vOldAn = judge({ assetSave: false, analyzing: true });
t('非资源 + 分析期 → 仍 block/analysis', vOldAn.action === A.BLOCK && vOldAn.reason === 'analysis',
  vOldAn.action + '/' + vOldAn.reason);
const vHigh = judge({ highRisk: true, hardBad: false, assetSave: true, authVerdict: 'confirm' });
t('高危 + assetSave 被忽略（仍走确认链）', vHigh.action === A.CONFIRM, vHigh.action + '/' + vHigh.reason);
const vHighOff = judge({ highRisk: true, assetSave: true, autoDownloadGuard: false, analyzing: false });
t('高危 + 增强开关关 + 非分析期 → skip/guard-off（与旧语义一致）',
  vHighOff.action === A.SKIP && vHighOff.reason === 'guard-off', vHighOff.action + '/' + vHighOff.reason);

/* ---------------------------------------------------------------- C. 诊断记录 */
console.log('\nC) save-probe：只记非高危、同 URL 节流、上限 20');
(async function () {
  // 走产物里的装配出口（与运行期同一个工厂），不直接 require src 的 ESM 文件
  const { createSaveProbe } = B.DLACT;
  let now = 1000000;
  const store = {};
  const storage = {
    local: {
      get(defaults, cb) { cb(Object.assign({}, defaults, store)); },
      set(obj) { Object.assign(store, obj); }
    }
  };
  const probe = createSaveProbe({ storage, now: () => now });
  const rec = (url, highRisk) => ({ url, highRisk, filename: 'a.jpg', mime: 'image/jpeg', action: 'skip', reason: 'asset' });

  probe.note(rec('https://x/1.jpg', true));
  await new Promise((r) => setImmediate(r));
  t('高危记录被跳过', !store.sfDlSaveProbe, JSON.stringify(store.sfDlSaveProbe));

  probe.note(rec('https://x/2.jpg', false));
  await new Promise((r) => setImmediate(r));
  t('非高危记录写入 1 条', (store.sfDlSaveProbe || []).length === 1, JSON.stringify(store.sfDlSaveProbe));

  now += 1000;
  probe.note(rec('https://x/2.jpg', false));
  await new Promise((r) => setImmediate(r));
  t('同 URL 60s 内不重复记', store.sfDlSaveProbe.length === 1, store.sfDlSaveProbe.length);

  now += 61000;
  probe.note(rec('https://x/2.jpg', false));
  await new Promise((r) => setImmediate(r));
  t('过了 60s 允许再记一条', store.sfDlSaveProbe.length === 2, store.sfDlSaveProbe.length);

  for (let i = 0; i < 25; i++) { now += 1000; probe.note(rec('https://x/n' + i + '.png', false)); }
  await new Promise((r) => setImmediate(r));
  t('上限 20 条', store.sfDlSaveProbe.length === 20, store.sfDlSaveProbe.length);
  t('最新的在最前', store.sfDlSaveProbe[0].url === 'https://x/n24.png', store.sfDlSaveProbe[0].url);

  console.log('\n' + (fail === 0 ? '通过 ' : '失败 ') + (total - fail) + '/' + total);
  process.exit(fail ? 1 : 0);
})();
