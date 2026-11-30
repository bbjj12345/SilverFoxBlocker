// 后台（service worker）的语言层（2026-11-30）
// ---------------------------------------------------------------
// 两件事：
//   1) **系统通知**（Windows 右下角 toast / macOS 通知中心）的文案；
//   2) **威胁情报横幅的结论句**（VirusTotal / URLhaus / NetAPI）——这几句是后台按
//      引擎分级现拼出来的（「仅 N 个二级引擎检出：…」），只能在这里按语言生成。
// 页面里的浮层、横幅、toast 由 content/i18n-content-engine.js 负责；
// 设置页由 ui/i18n.js 负责。三处共用同一个 storage.sync.uiLang。
//
// 为什么不在后台读整本词典：后台只弹寥寥几条通知，内联两条文案比加载 700 条
// 便宜得多，也不会把设置页的文案带进 service worker。
'use strict';

self.SFBG = (function () {
  var lang = 'zh';

  function norm(v) { return v === 'en' ? 'en' : 'zh'; }

  try {
    chrome.storage.sync.get('uiLang', function (r) {
      lang = norm(r && r.uiLang);
    });
    chrome.storage.onChanged.addListener(function (changes, area) {
      if (area !== 'sync' || !changes || !changes.uiLang) return;
      lang = norm(changes.uiLang.newValue);
    });
  } catch (e) { /* 没有 storage（极少见）时保持中文 */ }

  return {
    get lang() { return lang; },
    // t('中文', 'English')
    t: function (zh, en) { return lang === 'en' ? en : zh; }
  };
})();
