/*
 * src/app/content/notices/exe-confirm.js —— 高危文件「先暂停，再问一次」确认条
 *
 * 后台 confirmHighRiskDownload() 暂停下载后推 sf-exe-confirm，这里挂一条**不阻塞页面**的确认条
 * （对齐既有策略：先暂停，再让用户决定），三个出口：
 *   · 继续下载 → 走 sf-allow-download 让后台重新发起（会先登记放行，避免二次拦截）；
 *   · 保持拦截 → 只收起提示，下载已取消，不重试；
 *   · 30 秒不选 → 发 sf-exe-timeout，由后台取消（2026-12-14；旧行为是「只收条、不取消」，
 *     会在下载栏留下一条永远暂停、却仍可续传的条目）。
 *
 * 为什么不做全屏蒙版：场景是「用户本来在浏览大站、后台偷偷推了个安装包」，
 *   蒙版反而打断阅读；一条能看清来源域名的轻提示足够，且不会让用户以为页面坏了。
 *
 * 「继续下载」的三段兜底（顺序有意义，别合并）：
 *   ① 后台 resume 那条**被暂停的同一条下载** —— 同一个请求继续跑，不丢 Referer/Cookie，
 *      也不打断 IDM 的接管流程；
 *   ② 页面侧重放一次 <a> 点击（replayDownload）—— 后台 download() 发起的是「扩展发起的下载」，
 *      页面上没有真实事件链，IDM / 迅雷这类下载器完全看不到，会表现为「浏览器下完了，下载器毫无反应」；
 *   ③ 最后才退回后台 chrome.downloads.download()。这一条是最后一道，不能提到前面。
 *
 * ★ 5.32：可以「按新语言重画」（rerender）。把「建一次节点」从 show 里拆出来（paint），
 *   并记住本次入参与起算时刻 —— 切语言时用剩余时间重画，30 秒不会被重置。
 *   重画前后「保持拦截 / 继续下载」的行为完全一样（按钮绑定在同一处）。
 */

const BAR_MS = 30000;

export function createExeConfirm(env) {
  const doc = env.doc;
  const t = env.t;
  const native = env.native || {};
  const after = env.setTimeout;
  const stop = env.clearTimeout;
  const fontMode = env.fontMode;
  const send = env.send;
  const toast = env.toast;
  const origin = env.origin;
  const allowNextAction = env.allowNextAction;

  let el = null;
  let timer = null;
  /* 重画要用的三件事（同 allow-note）：入参、起算时刻、原定活多久。 */
  let lastInfo = null;
  let shownAt = 0;
  let holdAtShow = 0;
  /** 下载器接管提示是否开启（设置页「显示下载器接管提示」，默认开）。
   *  ⚠️ 这里只影响「一句补充说明」，不做「检测到下载器」的判定 ——
   *  IDM / 迅雷 走 native messaging，字节根本不经过浏览器，扩展既看不到它的请求，也无法取消它。 */
  let noticeOn = true;
  const noticeOnPort = env.noticeOn || null;

  if (!noticeOnPort && env.storageSync && typeof env.storageSync.get === 'function') {
    try {
      env.storageSync.get({ dlManagerNotice: true }, function (s) {
        if (s && s.dlManagerNotice === false) noticeOn = false;
      });
    } catch (e) {}
  }

  /** 开关优先问注入的端口：同一个开关在主流程里还有别的消费者（被拦下载的大弹窗也用它渲染文案），
   *  读两次 storage 迟早不一致。没有端口时才退回自己读。 */
  function noticeEnabled() {
    if (noticeOnPort) { try { return !!noticeOnPort(); } catch (e) { return false; } }
    return noticeOn;
  }

  /** 在本页「按正常链路」重放一次下载。blob:/data: 只能由页面自己触发，直接放弃。 */
  function replayDownload(url) {
    if (!url) return false;
    if (/^(blob:|data:)/i.test(url)) return false;
    try { allowNextAction(1500); } catch (e) {}      // 让本页的点击守卫放行这次重放
    try {
      const a = doc.createElement('a');
      a.href = url;
      a.download = '';
      // target=_blank 与页面原有「仍要下载」重放保持一致：万一服务器没给 Content-Disposition，
      // 也是在后台标签里打开文件，不会把用户当前页导航走。
      // 不设 rel=noreferrer —— 这类直链常靠 Referer 校验，去掉反而会被 403。
      a.target = '_blank';
      a.style.display = 'none';
      (doc.body || doc.documentElement).appendChild(a);
      a.click();
      after(function () { try { a.remove(); } catch (e) {} }, 100);
      return true;
    } catch (e) { return false; }
  }

  function remove() {
    if (timer) { stop(timer); timer = null; }
    const node = el;
    el = null;
    lastInfo = null;
    if (!node) return;
    try { native.rm ? native.rm(node) : node.remove(); } catch (e) { try { node.remove(); } catch (e2) {} }
  }

  /** 建一次节点。ms = 这条还要活多久（首次 = holdMs，重画 = 剩余时间）。 */
  function paint(info, ms) {
    remove();
    const host = String(info.host || '未知站点');
    const fname = String(info.filename || '').slice(0, 120) || '一个可执行/压缩文件';
    const url = String(info.url || '');
    try {
      const bar = doc.createElement('div');
      bar.id = 'sf-exe-confirm';
      bar.className = 'sf-exe-bar' + (fontMode() === 'smiley' ? ' sf-font-smiley' : '');

      const title = doc.createElement('div');
      title.className = 'sf-xb-t';
      /* 2026-12-14：标题里就写明「不选择会怎样」——到点不再只是收条，而是真的取消。 */
      title.textContent = t('已暂停一个可执行文件下载（30 秒内不选择将自动取消）',
        'An executable download was paused (auto-cancelled in 30 s if you do not choose)');

      const desc = doc.createElement('div');
      desc.className = 'sf-xb-d';
      // 文案改为「可能不是」——点击→跳转「感谢下载」页→由新页面开始下载这种正规链路
      //   也会走到这里（新页面拿不到上一页的点击手势），一口咬定「不是你的点击」会让用户觉得扩展在瞎判。
      // siteFirst 场景下「是不是用户点的」无法确定，改用中性说法并直接给出两条出路。
      const head = t('来自 ' + host + ' 的「' + fname + '」', '“' + fname + '” from ' + host);
      if (info.siteFirst) {
        desc.textContent = t(
          head + '已先暂停。这是你在本机第一次从该站点下载可执行文件，扩展先暂停并询问一次；'
            + '若这次下载是你主动点击的，点「继续下载」即可，确认后同一站点不再重复询问。'
            + (info.reason === 'analysis' ? '（当前页面还在安全分析中。）' : '')
            + '注意：若该链接需要登录/鉴权，重新发起可能失效，此时请回到页面手动点击一次。'
            + '30 秒内不选择将自动取消这次下载；需要时请回到页面重新点击下载。',
          head + ' was paused. This is the first time you have downloaded an executable from this site on this machine, so the extension paused it to ask once. '
            + 'If you started this download yourself, just choose Resume; once you confirm, this site will not be asked again. '
            + (info.reason === 'analysis' ? '(This page is still being analysed.) ' : '')
            + 'Note: if this link needs a login or authorisation, restarting it may fail — in that case go back to the page and click once manually. '
            + 'Without a choice within 30 seconds the download is cancelled automatically; click download again on the page if you still need it.'
        );
      } else {
        desc.textContent = t(
          head + '可能不是由你的点击触发的（页面自己开始下载），已先暂停。'
            + (info.reason === 'analysis' ? '当前页面还在安全分析中。' : '')
            + '本页的第一次下载需要你确认；确认后本页不再重复询问（刷新页面后重新生效）。'
            + '注意：若该链接需要登录/鉴权，重新发起可能失效，此时请回到页面手动点击一次。'
            + '30 秒内不选择将自动取消这次下载；需要时请回到页面重新点击下载。',
          head + ' may not have been triggered by your click (the page started it by itself), so it was paused. '
            + (info.reason === 'analysis' ? 'The page is still being analysed. ' : '')
            + 'The first download on this page needs your confirmation; after that this page will not ask again (this resets when the page is reloaded). '
            + 'Note: if this link needs a login or authorisation, restarting it may fail — in that case go back to the page and click once manually. '
            + 'Without a choice within 30 seconds the download is cancelled automatically; click download again on the page if you still need it.'
        );
      }

      const row = doc.createElement('div');
      row.className = 'sf-xb-row';

      const no = doc.createElement('button');
      no.type = 'button';
      no.className = 'sf-xb-btn sf-xb-no';
      no.textContent = t('保持拦截', 'Keep blocked');
      no.addEventListener('click', function (e) {
        try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
        remove();
        try { send({ type: 'sf-exe-deny' }, function () {}); } catch (e3) {}
        toast('已保持拦截，该文件不会下载');
      }, true);

      const ok = doc.createElement('button');
      ok.type = 'button';
      ok.className = 'sf-xb-btn sf-xb-ok';
      ok.textContent = t('继续下载', 'Resume');
      ok.addEventListener('click', function (e) {
        try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
        remove();
        // 优先让后台 resume 那条被暂停的下载；只有 resume 不成立才页面侧重放；
        // 页面侧重放也不成立才退回后台 download()。见文件头 ①②③。
        try {
          send(
            // grantPage：用户已确认「本页可以下载」→ 后台记一条页面授权，
            // 本页后续下载不再逐条询问（直到刷新/导航）。
            { type: 'sf-allow-download', url: url, hostname: host, origin: String(origin() || ''), grantPage: true, fromPage: true, tempMs: 15000 },
            function (resp) {
              if (resp && resp.resumed) { toast('已继续下载'); return; }
              if (!url) { toast('拿不到下载地址，请回到页面手动点击一次下载'); return; }
              if (replayDownload(url)) { toast('已放行本次下载，正在重新开始…'); return; }
              // 页面侧重放不成立（blob:/data: 或 DOM 不可用）→ 退回后台 download() 兜底
              try {
                send({ type: 'sf-allow-download', url: url, hostname: host, forceBgDownload: true }, function () {
                  toast('已放行本次下载，正在由浏览器重新下载…');
                });
              } catch (e4) { toast('放行失败，请回到页面手动点击一次下载'); }
            }
          );
        } catch (e3) {}
      }, true);

      // 下载器接管提示：**始终显示**，不再受开关控制 ——
      //   它描述的是「点『继续下载』会发生什么」（浏览器会再下一份），属于操作后果告知，
      //   不是「我们检测到了下载器」这种条件式情报，关掉开关也不该让用户看不见。
      const note = doc.createElement('div');
      note.className = 'sf-xb-note';
      note.textContent = t(
        '若已安装第三方下载器，请优先在下载器中取消该任务；若点击「继续下载」，则浏览器接管下载任务，会导致本次下载两个相同文件。'
          + (noticeEnabled() ? '（IDM / 迅雷 / NDM / FDM 等会自行抓取链接，本扩展拦不住原生下载器。）' : ''),
        'If a third-party download manager is installed, cancel this task there first; choosing “Resume” makes the browser take over and you will end up with two copies of the same file.'
          + (noticeEnabled() ? ' (IDM / Thunder / NDM / FDM and similar fetch the link themselves; this extension cannot stop native download managers.)' : '')
      );

      const put = native.appendChild;
      if (put) { put.call(row, no); put.call(row, ok); }
      else { row.appendChild(no); row.appendChild(ok); }
      if (put) { put.call(bar, title); put.call(bar, desc); put.call(bar, note); put.call(bar, row); }
      else { bar.appendChild(title); bar.appendChild(desc); bar.appendChild(note); bar.appendChild(row); }
      (doc.body || doc.documentElement).appendChild(bar);
      el = bar;
      // 记住「这次问的是什么、什么时候问的、原定活多久」—— 切语言重画要用
      lastInfo = {
        host: info.host, filename: info.filename, url: info.url,
        siteFirst: info.siteFirst, reason: info.reason
      };
      shownAt = env.now ? env.now() : Date.now();
      holdAtShow = ms;
      /* 旧（2026-11-24 ~ 2026-12-13）：到点只收提示条，下载仍停在「已暂停」——
         既没有入口、也不会被取消，用户下次打开下载栏点「继续」文件照样落地（假拦截）。
      // 到点自动收起：下载保持「已取消」，不会自己重来。
      timer = after(remove, ms);
         新（2026-12-14）：到点 = 用户没确认 = 不要这个文件 → 先收起提示条，
         再让后台真的取消它（后台负责复查、擦除、计一次「拦截下载」并回一条结果提示）。
         页面侧不做取消：它拿不到 downloads API，而且取消必须活过标签页关闭。 */
      timer = after(function () {
        remove();
        try { send({ type: 'sf-exe-timeout' }, function () {}); } catch (e) {}
      }, ms);
    } catch (e) { return false; }
    return true;
  }

  function show(info) {
    info = info || {};
    return paint(info, env.holdMs || BAR_MS);   // 已有旧条 → paint 里先 remove，避免叠罗汉
  }

  /**
   * 按当前语言重画（5.32）。剩余时间从「这次提问开始的那一刻」算，30 秒不重置。
   * 已经到点的、或当前没显示的，什么都不做。
   */
  function rerender() {
    if (!el || !lastInfo) return false;
    const nowMs = env.now ? env.now() : Date.now();
    const left = holdAtShow - (nowMs - shownAt);
    if (left <= 0) { remove(); return false; }
    const info = lastInfo;
    return paint(info, left);
  }

  return { show: show, remove: remove, replayDownload: replayDownload, rerender: rerender };
}
