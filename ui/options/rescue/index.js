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

/* 直链文字位：写文字 + 顺手把「同一行的小字下载链接」（data-link 指的 <a>）改成同一条地址。
   2026-12-11：MSS 的 32 位地址是运行时才算出来的，所以 href 不能只靠 HTML 写死。 */
function setRescueUrl(el, url) {
  if (!el) return;
  el.textContent = url;
  el.title = '点击复制';
  const aId = el.getAttribute && el.getAttribute('data-link');
  if (aId) { const a = document.getElementById(aId); if (a) a.href = url; }
}

function sfRescueDirect(btn, urlEl, url, originalText, safety, filename, done) {
  if (safety) clearTimeout(safety);
  if (btn) { btn.disabled = false; btn.textContent = originalText; }
  setRescueUrl(urlEl, url);
  // 默认用 URL 末段当文件名；带查询串的直链（AdwCleaner 的 ?channel=release、
  // MSS 的 ?packageType=…&arch=amd64）由配置显式给出 filename，避免把查询串当文件名。
  const fname = filename || (url.split('/').pop() || 'rescue.bin').split('?')[0];
  if (PF.downloads && PF.downloads.download) {
    /* 一定要读 lastError：否则「被拦 / 被下载器接管 / 地址不通」都会显示成「已开始下载」 */
    try {
      PF.downloads.download({ url: url, filename: fname, conflictAction: 'uniquify' }, function () {
        const err = PF.runtime && PF.runtime.lastError;
        if (done) done(err ? (err.message || 'download_failed') : null);
      });
    } catch (e) {
      if (done) done((e && e.message) || 'download_failed');
    }
  } else {
    window.open(url, '_blank', 'noopener');
    if (done) done(null);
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
    sfRescueDirect(btn, urlEl, cfg.fallback, originalText, null, cfg.filename, function (err) {
      if (err) { showToast('下载失败：' + err); return; }
      showToast('已开始下载：' + (cfg.filename || cfg.fallback.split('/').pop() || 'tool.exe'));
    });
    try {
      const kv = {};
      kv[cfg.store] = cfg.fallback;
      if (PF.storage && PF.storage.local) PF.storage.local.set(kv);
    } catch (e) {}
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
      setRescueUrl(urlEl, res.url);
      /* 32 位那一行（只有 MSS 有）：后台把同一个版本换成 arch=x86 一起回传，
         和 64 位同步显示，也都写进缓存 —— 否则重开页面时 64 位是新版本、32 位还停在兜底版本 */
      if (res.url32) setRescueUrl($('mtMsert32Url'), res.url32);
      // 缓存到 storage.local，下次进入页面秒显最新直链
      try {
        const kv = {};
        kv[cfg.store] = res.url;
        if (res.url32) kv.mtMsert32Url = res.url32;
        PF.storage.local.set(kv);
      } catch (e) {}
      if (res.downloadError) showToast('下载失败：' + res.downloadError);
      else showToast(res.fallback ? '已用备用直链开始下载' : ('已开始下载：' + (res.filename || res.url)));
    } else {
      // 后台未触发下载：兜底直接下载备用直链
      sfRescueDirect(btn, urlEl, fallbackUrl, originalText, null, cfg.filename, function (err) {
        showToast(err ? ('下载失败：' + err) : '获取失败，已使用备用直链开始下载');
      });
    }
  });
}

// 直链卡片：点击复制（360 / 火绒 / KVRT / AdwCleaner 四张卡共用）
function bindRescueCopy(el, fallback) {
  if (!el) return;
  setRescueUrl(el, fallback);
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
          if (el && kv[cfg.store]) setRescueUrl(el, kv[cfg.store]);
        });
      });
    }
  } catch (e) {}
}

  /* 对外只两件事：绑定按钮（启动时调一次）、按工具 id 发起下载（按钮监听与测试用）。 */
  return { bind: bindRescue, download: sfRescueDownload };
}
