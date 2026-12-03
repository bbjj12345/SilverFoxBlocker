/*
 * ui/options/rescue/index.js —— 「急救与工具」分区的下载/复制直链（唯一实现）
 *
 * 5.33 从 ui/options.js 整块搬出（原 1654-1761 行）：四个官方工具的
 *   「点按钮直接下载 / 复制直链」、后台探测最新版直链（360、火绒）、
 *   以及工具列表的 DOM 绑定。
 *
 * 独立成模块的理由：它只服务「急救与工具」这一屏，与设置读写、名单、更新检查零接触；
 *   删掉它页面只是少一屏工具按钮，其余分区一行不用改。
 *
 * 端口（由 ui/options.js 注入）：
 *   $        取元素
 *   toast    轻提示（「直链已复制」这类）
 *   tools    四个工具的 DOM/直链映射（表在壳里，因为它是「产品清单」不是逻辑）
 *   pe360Url 360 WinPE 版的固定直链
 *   host     平台门面（chrome.downloads / runtime）
 */

export function createRescue(port) {
  const $ = port.$;
  const showToast = port.toast;
  const SF_RESCUE_TOOLS = port.tools;
  const RESCUE_360_PE_URL = port.pe360Url;
  const PF = port.host;

function sfRescueDirect(btn, urlEl, url, originalText, safety, filename) {
  if (safety) clearTimeout(safety);
  if (btn) { btn.disabled = false; btn.textContent = originalText; }
  if (urlEl) urlEl.textContent = url;
  // 默认用 URL 末段当文件名；带查询串的直链（AdwCleaner 的 ?channel=release）
  // 由配置显式给出 filename，避免把 "adwcleaner?channel=release" 当成文件名。
  const fname = filename || (url.split('/').pop() || 'rescue.bin').split('?')[0];
  if (PF.downloads && PF.downloads.download) {
    PF.downloads.download({ url: url, filename: fname, conflictAction: 'uniquify' });
  } else {
    window.open(url, '_blank', 'noopener');
  }
}

function sfRescueDownload(tool) {
  const cfg = SF_RESCUE_TOOLS[tool];
  if (!cfg) return;
  const btn = $(cfg.btn);
  const urlEl = $(cfg.url);
  if (!btn) return;
  const originalText = btn.textContent;
  // KVRT / AdwCleaner：直链本身就是「最新版」，没有版本探测这一步，直接走下载。
  // 复用同一套 sfRescueDirect（写直链、调 PF.downloads、无权限时退化为新标签打开）。
  if (cfg.direct) {
    sfRescueDirect(btn, urlEl, cfg.fallback, originalText, null, cfg.filename);
    try {
      const kv = {};
      kv[cfg.store] = cfg.fallback;
      if (PF.storage && PF.storage.local) PF.storage.local.set(kv);
    } catch (e) {}
    showToast('已开始下载：' + (cfg.filename || cfg.fallback.split('/').pop() || 'tool.exe'));
    return;
  }
  const fallbackUrl = cfg.fallback;
  btn.disabled = true;
  btn.textContent = '正在获取最新直链…';
  // 安全兜底：60s 后恢复按钮，避免卡死
  const safety = setTimeout(function () {
    if (btn) { btn.disabled = false; btn.textContent = originalText; }
  }, 60000);
  if (!PF.runtime || !PF.runtime.sendMessage) {
    // 无后台通道：直接下载备用直链
    sfRescueDirect(btn, urlEl, fallbackUrl, originalText, safety);
    showToast('已开始下载（备用直链）');
    return;
  }
  PF.runtime.sendMessage({ type: 'SF_FETCH_RESCUE', tool: tool, fallbackUrl: fallbackUrl }, function (res) {
    if (safety) clearTimeout(safety);
    if (btn) { btn.disabled = false; btn.textContent = originalText; }
    res = res || {};
    if (res.ok) {
      if (urlEl) { urlEl.textContent = res.url; urlEl.title = '点击复制'; }
      // 缓存到 storage.local，下次进入页面秒显最新直链
      try {
        const kv = {};
        kv[cfg.store] = res.url;
        PF.storage.local.set(kv);
      } catch (e) {}
      showToast(res.fallback ? '自动获取失败，已使用备用直链开始下载' : ('已开始下载：' + (res.filename || res.url)));
    } else {
      // 后台未触发下载：兜底直接下载备用直链
      sfRescueDirect(btn, urlEl, fallbackUrl, originalText, null);
      showToast('获取失败，已使用备用直链开始下载');
    }
  });
}

// 直链卡片：点击复制（360 / 火绒 / KVRT / AdwCleaner 四张卡共用）
function bindRescueCopy(el, fallback) {
  if (!el) return;
  el.textContent = fallback;
  el.title = '点击复制';
  el.addEventListener('click', function () {
    const txt = el.textContent || fallback;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { showToast(); }, function () { showToast(); });
      } else { showToast(); }
    } catch (e) { showToast(); }
  });
}

function bindRescue() {
  // 表驱动绑定：新增一个急救工具只需在 SF_RESCUE_TOOLS 里加一行，再在页面里放好
  // 同 id 的按钮 / 直链元素即可，不必再复制一遍下载与复制逻辑。
  Object.keys(SF_RESCUE_TOOLS).forEach(function (tool) {
    const cfg = SF_RESCUE_TOOLS[tool];
    bindRescueCopy($(cfg.url), cfg.fallback);
    const btn = $(cfg.btn);
    if (btn) btn.addEventListener('click', function () { sfRescueDownload(tool); });
  });

  // WinPE 版只有一条固定直链（无版本号可探测），直接写进去 + 绑定点击复制
  bindRescueCopy($('rescue360PeUrl'), RESCUE_360_PE_URL);

  // 优先显示上次抓取到的直链（秒显），没有再用内置备用直链
  try {
    if (PF.storage && PF.storage.local) {
      const keys = Object.keys(SF_RESCUE_TOOLS).map(function (t) { return SF_RESCUE_TOOLS[t].store; });
      PF.storage.local.get(keys, function (kv) {
        kv = kv || {};
        Object.keys(SF_RESCUE_TOOLS).forEach(function (tool) {
          const cfg = SF_RESCUE_TOOLS[tool];
          const el = $(cfg.url);
          if (el && kv[cfg.store]) { el.textContent = kv[cfg.store]; el.title = '点击复制'; }
        });
      });
    }
  } catch (e) {}
}

  /* 对外只两件事：绑定按钮（启动时调一次）、按工具 id 发起下载（按钮监听与测试用）。 */
  return { bind: bindRescue, download: sfRescueDownload };
}
