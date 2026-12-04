/*
 * ui/options/about/updater.js —— 「关于」页的版本检查与升级弹窗（唯一实现）
 *
 * 5.32 从 ui/options.js 整块搬出（原 2657-3473 行，818 行）：
 *   版本探测（GitHub 直连 / API 代理 / 网页兜底 / Gitee 镜像）→ 版本比较 →
 *   「发现新版本」的伪横幅与弹窗（含焦点安全、延后播报、按过一次就静默）→
 *   自动检查的开关联动（storage.onChanged）。
 *
 * 为什么单独成模块：这一整块只服务「关于」这一个分区，删除它页面只是不再提示更新，
 *   其余分区一行不用改。它自己的可变状态（_sfUpd* 一族）全部关在这个工厂实例里 ——
 *   以前它们是文件级 let，任何人 import 一下就能改到。
 *
 * 端口（由 ui/options.js 注入，本文件不 import 兄弟分区）：
 *   $                取元素
 *   hasStorageLocal  存储可用性（与全页同一份口径）
 *   findNavForTarget 导航项查找（「查看更新」要跳到「关于」）
 *   bindControls     应用新设置后重绘检测项（升级提示里「立即更新」之后用）
 *   giteeRepo        Gitee 镜像仓库路径（与云名单共用同一个仓库名）
 */

import * as PF from '../../host.js';

export function createUpdater(port) {
  const $ = port.$;
  const hasStorageLocal = port.hasStorageLocal;
  const findNavForTarget = port.findNavForTarget;
  const bindControls = port.bindControls;

  const SF_GH_REPO_PATH = 'bbjj12345/SilverFoxBlocker';
  const SF_GH_DIRECT_BASE = 'https://github.com/';
  // 「查看更新」落点：直接指向 Releases 最新版，省掉在仓库页里找 Release 的一步
  // （/releases/latest 会由 GitHub 301 到 /releases/tag/vX.Y.Z，镜像跟随同一跳转）
  const SF_GH_UPDATE_PATH = '/releases/latest';
  // 全站镜像：把 /用户名/仓库 直接拼在域名后面即可浏览（含 Releases / blob / issues）
  // ⚠️ 这两家全站镜像存活率很低（kkgithub 已多次长时间 502/停止解析，bgithub 的
  //    域名在部分网络被投毒到 Meta 的 IP），因此它们只是「尽力而为」的一层；
  //    真正兜底的是走文件反代读 releases/latest 的 JSON（见 readReleaseViaProxy）。
  const SF_GH_PAGE_MIRRORS = [
    { id: 'kkgithub', name: 'kkgithub 镜像', base: 'https://kkgithub.com/' },
    { id: 'bgithub', name: 'bgithub 镜像', base: 'https://bgithub.xyz/' }
  ];
  const SF_GH_CHANNEL_KEY = 'sfGhChannel';   // storage.local: { id: 'direct'|'kkgithub'|..., at }

  // 轻量可达性探测：TCP+TLS+HTTP 有响应就算通。
  // no-cors 只能拿到 opaque 响应（分不清 200 与 404），但这里要回答的是「连得上吗」，
  // 而不是「页面存不存在」，够用了；好处是不需要读正文、不占带宽、不受 CORS 影响。
  function sfProbeUrl(url, ms) {
    return new Promise(function (resolve) {
      let done = false, ctrl = null;
      const finish = function (ok) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try { if (ctrl) ctrl.abort(); } catch (e) {}
        resolve(ok);
      };
      const timer = setTimeout(function () { finish(false); }, ms || 1500);
      try {
        ctrl = new AbortController();
        fetch(url, { method: 'HEAD', mode: 'no-cors', cache: 'no-store', signal: ctrl.signal })
          .then(function () { finish(true); }, function () { finish(false); });
      } catch (e) { finish(false); }
    });
  }

  function loadGhChannel() {
    return new Promise(function (resolve) {
      // 400ms 兜底：扩展存储异常时不能让「改道」这一步无限等（否则标签页卡在报错页）
      const timer = setTimeout(function () { resolve(''); }, 400);
      const done = function (v) { clearTimeout(timer); resolve(v); };
      try {
        PF.storage.local.get({ [SF_GH_CHANNEL_KEY]: null }, function (o) {
          done((o && o[SF_GH_CHANNEL_KEY] && o[SF_GH_CHANNEL_KEY].id) || '');
        });
      } catch (e) { done(''); }
    });
  }
  function saveGhChannel(id) {
    try { PF.storage.local.set({ [SF_GH_CHANNEL_KEY]: { id: id, at: Date.now() } }, function () {}); } catch (e) {}
  }

  function setGhNote(text) {
    const el = $('ghChannelTip');
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
    if (text) el.title = '仅在打开 GitHub 网页时使用公共镜像，不涉及浏览记录或名单数据';
  }

  // 文件反代里支持 api.github.com 的极少（实测 ghproxy.net / geekertao 系返回 403），
  // 这里只留确认可用的；列表形式方便以后加新通道。
  const SF_GH_API_PROXIES = [
    { name: 'gh-proxy.com 代理', prefix: 'https://gh-proxy.com/' }
  ];
  const SF_GH_RELEASE_API = 'https://api.github.com/repos/' + SF_GH_REPO_PATH + '/releases/latest';

  /* ===== Gitee 镜像（第三个发布地）=========================================
   * 为什么有它：GitHub 直连超时、公共反代也挂的时候，国内用户还有一条完全独立的路。
   * 实测（2026-11-10）：
   *   GET https://gitee.com/bbjj12345/SilverFoxBlocker/releases/latest
   *       → 302 /releases/tag/v1.6.2（浏览器 UA 下正常渲染更新说明页）
   *   GET https://gitee.com/api/v5/repos/bbjj12345/SilverFoxBlocker/releases/latest
   *       → 200 JSON，tag_name=/published_at 齐全，且带 Access-Control-Allow-Origin: *
   *   ⚠️ 注意：无 UA 的裸请求访问 /releases/latest 会被 302 到仓库归档 zip，
   *      所以「读页面重定向」这条只在有 host 权限的扩展环境里可靠（浏览器会带 UA）。
   *      API 那条不依赖 UA，是首选。
   * ====================================================================== */
    const SF_GITEE_REPO_PATH = port.giteeRepo;
  const SF_GITEE_BASE = 'https://gitee.com/';
  const SF_GITEE_UPDATE_PATH = '/releases/latest';
  const SF_GITEE_RELEASE_API = 'https://gitee.com/api/v5/repos/' + SF_GITEE_REPO_PATH + '/releases/latest';

  function sfGiteeMirrorUrl() {
    return SF_GITEE_BASE + SF_GITEE_REPO_PATH + SF_GITEE_UPDATE_PATH;
  }

  // 读 Gitee 的最新发行版：先 API（JSON 最稳、不依赖 UA），再退回页面重定向解析 tag。
  // 返回 { tag, at, source } 或 null；不下载任何安装包。
  async function readReleaseViaGitee(ms) {
    const budget = ms || 5000;
    const t0 = Date.now();
    // 两段（API → 页面）共享同一份预算：否则一级失败后第二段又拿满 5s，总时长翻倍
    const leftIn = function () { return Math.max(600, budget - (Date.now() - t0)); };
    // 1) Gitee OpenAPI v5
    {
      const ctrl = new AbortController();
      const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, leftIn());
      try {
        const res = await fetch(SF_GITEE_RELEASE_API + '?_=' + Date.now(), {
          cache: 'no-store', signal: ctrl.signal, headers: { Accept: 'application/json' }
        });
        if (res.ok) {
          const j = await res.json();
          if (j && j.tag_name) {
            return {
              tag: String(j.tag_name).replace(/^v/i, ''),
              at: j.published_at || j.created_at || '',
              source: 'Gitee 镜像'
            };
          }
        }
      } catch (e) {
        // API 不通（限流 403 / 超时）：交给下面的页面重定向
      } finally {
        clearTimeout(timer);
      }
    }
    // 2) 页面重定向：/releases/latest → /releases/tag/vX.Y.Z，读最终 URL 即得 tag
    {
      const ctrl = new AbortController();
      const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, Math.min(4000, leftIn()));
      try {
        const res = await fetch(sfGiteeMirrorUrl() + '?_=' + Date.now(), {
          redirect: 'follow', cache: 'no-store', signal: ctrl.signal
        });
        // Gitee 的 tag 页 URL 形如 /releases/tag/v1.6.2；个别情况会落到
        // /releases/latest 不跳转，这时从正文里找一次
        let m = /\/releases\/tag\/([^\/?#]+)/.exec(res.url || '');
        if (!m && res.ok) {
          const html = await res.text();
          m = /\/releases\/tag\/([^\/?#"']+)/.exec(html || '');
        }
        if (m) {
          return { tag: decodeURIComponent(m[1]).replace(/^v/i, ''), at: '', source: 'Gitee 镜像' };
        }
      } catch (e) {
        // 两条都不通：由调用方报失败
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  }

  // 直连 github.com 打不开时的「退一步」：不打开网页，只问一句「有没有新版」。
  // 走反代读 releases/latest 的 JSON（纯文件请求，反代能透传），4s 拿不到就放弃。
  // 返回 { tag, at, source } 或 null；不下载任何安装包。
  async function readReleaseViaProxy(ms) {
    const budget = ms || 4000;
    for (let i = 0; i < SF_GH_API_PROXIES.length; i++) {
      const p = SF_GH_API_PROXIES[i];
      const ctrl = new AbortController();
      const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, budget);
      try {
        const res = await fetch(p.prefix + SF_GH_RELEASE_API, {
          cache: 'no-store', signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' }
        });
        if (!res.ok) continue;
        const j = await res.json();
        if (j && j.tag_name) {
          return { tag: String(j.tag_name).replace(/^v/i, ''), at: j.published_at || '', source: p.name };
        }
      } catch (e) {
        // 单通道失败不影响其它通道，静默换下一个
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  }

  // 打开仓库页/子页：直连优先，失败就把当前标签页改到镜像。
  // 先 window.open 再判定，是为了「点了立刻有反应」——若先探测，网络差时要等 1.5s+ 才开页，
  // 而且 await 之后 window.open 容易被当成非用户手势而拦掉。
  async function openGithubSmart(path) {
    const sub = path || SF_GH_UPDATE_PATH;   // 不传路径时默认打开「最新 Release」
    const direct = SF_GH_DIRECT_BASE + SF_GH_REPO_PATH + sub;
    let win = null;
    try { win = window.open(direct, '_blank'); } catch (e) {}
    /* ★ 5.33：**不要**在这里就把 opener 置空。
       置空之后这个窗口就不再被当成「我们打开的」，后面直连超时要把它改道到镜像时，
       `win.location.replace(u)` 会被 Chrome 拒绝，控制台留一条
       「Unsafe attempt to initiate navigation for frame ... neither same-origin ... nor opener」，
       而用户就停在那个「无法访问」的页面上（改道静默失败）。
       改成：只在**确定要留下这一页**（直连成功）或**已经发出改道/要关掉它**之后才置空 ——
       反制反向标签劫持的效果一样，但改道之前关系还在。 */
    const releaseOpener = function () { if (win) { try { win.opener = null; } catch (e) {} } };
    // window.open 被弹窗拦截时（返回 null），退到 PF.tabs.create，保证「点了总有反应」
    let tabId = -1;
    if (!win) {
      try {
        PF.tabs.create({ url: direct }, function (t) { if (t && t.id != null) tabId = t.id; });
      } catch (e) {}
    }
    // 改道：优先改当前新标签页，其次改 PF.tabs 建的那个，最后才新开一个
    const goTo = function (u) {
      // 先改道、再断开 opener（顺序反了会被 Chrome 判成跨源导航而拒绝，见上面 releaseOpener 的说明）
      if (win) { try { win.location.replace(u); releaseOpener(); return; } catch (e) {} }
      if (tabId >= 0 && PF.tabs && PF.tabs.update) {
        try { PF.tabs.update(tabId, { url: u }); return; } catch (e) {}
      }
      try { window.open(u, '_blank'); } catch (e) {}
    };

    // 兜底路径用：把刚才抢开的那个空白/报错标签页收掉，免得用户面前留一个「无法访问」
    const dropPending = function () {
      releaseOpener();
      if (win) { try { win.close(); return; } catch (e) {} }
      if (tabId >= 0 && PF.tabs && PF.tabs.remove) {
        try { PF.tabs.remove(tabId); } catch (e) {}
      }
    };

    if (await sfProbeUrl(direct, 1500)) {
      releaseOpener();          // 直连可用：这一页就是最终页，此刻再断开 opener
      saveGhChannel('direct');
      setGhNote('');
      return;
    }
    // 直连不通：优先用上次成功过的镜像，免得每次都在第一个镜像上再等一次超时
    const last = await loadGhChannel();
    const order = SF_GH_PAGE_MIRRORS.slice();
    if (last && last !== 'direct') {
      order.sort(function (a, b) { return (b.id === last ? 1 : 0) - (a.id === last ? 1 : 0); });
    }
    for (let i = 0; i < order.length; i++) {
      const m = order[i];
      const u = m.base + SF_GH_REPO_PATH + sub;
      if (!(await sfProbeUrl(u, 1800))) continue;
      goTo(u);
      saveGhChannel(m.id);
      setGhNote('直连 GitHub 超时，已改用 ' + m.name + '（内容与官网一致）。');
      console.log('[GitHub 通道] 直连失败 → ' + m.name + '：' + u);
      return;
    }
    // 最后兜底：网页确实打不开，但「有没有新版」仍然答得上来 —— 用文件反代读
    //   releases/latest 的 JSON（同样是文件请求，不依赖 github.com 网页能否渲染）。
    //   这样用户至少能看到最新版本号与发布日期，再决定去蓝奏云下载。
    setGhNote('直连与镜像均不可达，正在经代理查询最新版本…');
    dropPending();   // 网页最终打不开：别把用户扔在浏览器的「无法访问」页上
    const rel = await readReleaseViaProxy();
    let cur = '';
    try { cur = (PF.runtime && PF.runtime.getManifest) ? PF.runtime.getManifest().version : ''; } catch (e) {}
    if (rel) {
      const date = rel.at ? '（' + rel.at.slice(0, 10) + '）' : '';
      const tail = !cur ? '。'
        : (rel.tag === cur ? '，与当前 v' + cur + ' 相同，无需更新。'
          : '，当前 v' + cur + '，可点右侧「前往 Gitee 查看更新」或「前往蓝奏云查看更新」下载。');
      setGhNote('GitHub 与镜像均不可达；经' + rel.source + '读到最新版 v' + rel.tag + date + tail);
      console.log('[GitHub 通道] 网页不可达，经 ' + rel.source + ' 读到最新版 v' + rel.tag);
    } else {
      setGhNote('直连与镜像均超时：可稍后重试，或改用「前往 Gitee 查看更新」/「前往蓝奏云查看更新」。');
      console.log('[GitHub 通道] 直连、镜像与反代均不可达：' + direct);
    }
  }

  try {
    (function initGithubSmartLink() {
      function bind() {
        const a = $('manualCheckUpdate');
        if (!a) return;
        a.setAttribute('title', '直连 github.com 不通时会自动改用公共镜像；镜像也不通时，经代理查询最新版本号；仍不行可改用「前往 Gitee 查看更新」');
        a.addEventListener('click', function (ev) {
          // 中键 / Ctrl+点击 / Cmd+点击 交给浏览器原生行为（新标签页打开 href），不做探测
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
          ev.preventDefault();
          openGithubSmart('');
        });
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
      else bind();
    })();
  } catch (e) {
    console.error('[SilverFoxBlocker][设置页] GitHub 智能链接 初始化失败（其余功能不受影响）：', e);
  }

  /* ============================================================================
   * 「检查更新」按钮（版本行右侧）
   * ----------------------------------------------------------------------------
   * 与「前往 GitHub 查看更新」的区别：那个按钮是「把用户送到网页上自己看」，这个按钮
   * 是「只回答一句话」——所以这里从不打开标签页，只取回 tag_name 做比对。
   *
   * 取版本号的四级通道（前一级失败才走下一级，全程不下载安装包）：
   *   1) 直连 https://github.com/bbjj12345/SilverFoxBlocker/releases/latest
   *      GitHub 会 301 到 /releases/tag/vX.Y.Z，读 fetch 的最终 URL 即得 tag。
   *      扩展页有 <all_urls> host 权限，不受 CORS 限制；先 HEAD 再 GET，省流量。
   *   2) 直连 https://api.github.com/repos/…/releases/latest（JSON 更轻，
   *      网页侧偶发 5xx / 反爬时通常还能拿到）。
   *   3) 复用「前往 GitHub 查看更新」的兜底通道 readReleaseViaProxy()：
   *      gh-proxy.com 反代同一个 API。大陆网络下这一步基本是唯一能通的。
   *   4) Gitee 镜像 readReleaseViaGitee()：Gitee OpenAPI（带 CORS *）→ 页面重定向。
   *      与 GitHub 完全独立的线路，前三级全灭时仍能回答「有没有新版」。
   *
   * 比对语义（按用户要求「逐字节」）：先各去掉前导 v 与空白，两串完全相同就是
   *   同一版本；不同时再按 . - + 分段做数值比较，避免纯字典序把 1.6.10 判成比
   *   1.6.9 旧。线上版本号反而更低时仍提示「无可用更新」（多为本地是测试版）。
   * ========================================================================== */
  function sfOwnVersion() {
    try { return String((PF.runtime.getManifest() || {}).version || '').trim(); } catch (e) { return ''; }
  }
  function sfNormTag(t) {
    return String(t || '').trim().replace(/^v/i, '');
  }
  function sfCmpVersion(remote, local) {
    const a = sfNormTag(remote), b = sfNormTag(local);
    if (!a || !b) return 0;
    if (a === b) return 0;                      // 逐字节相同 → 同一版本
    const pa = a.split(/[.\-+]/), pb = b.split(/[.\-+]/);
    const n = Math.max(pa.length, pb.length);
    for (let i = 0; i < n; i++) {
      const x = pa[i] === undefined ? '0' : pa[i];
      const y = pb[i] === undefined ? '0' : pb[i];
      const nx = /^\d+$/.test(x) ? parseInt(x, 10) : NaN;
      const ny = /^\d+$/.test(y) ? parseInt(y, 10) : NaN;
      if (!isNaN(nx) && !isNaN(ny)) {
        if (nx !== ny) return nx > ny ? 1 : -1;
        continue;
      }
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }

  // 直连 api.github.com 读 tag（与 readReleaseViaProxy 的解析口径一致，只是不带反代前缀）
  async function readReleaseViaDirectApi(ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || 4500);
    try {
      const res = await fetch(SF_GH_RELEASE_API, {
        cache: 'no-store', signal: ctrl.signal, headers: { Accept: 'application/vnd.github+json' }
      });
      if (!res.ok) return '';
      const j = await res.json();
      if (j && j.tag_name) return String(j.tag_name).replace(/^v/i, '');
    } catch (e) {
      // 直连失败交给下一级通道
    } finally {
      clearTimeout(timer);
    }
    return '';
  }

  // 直连 releases/latest 并解析最终 URL 里的 tag；method 用 HEAD 省流量，失败再退 GET
  async function sfFetchTagViaPage(url, ms, method) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms);
    try {
      const res = await fetch(url, {
        method: method || 'HEAD', redirect: 'follow', cache: 'no-store', signal: ctrl.signal
      });
      const m = /\/releases\/tag\/([^\/?#]+)/.exec(res.url || '');
      if (m) return decodeURIComponent(m[1]).replace(/^v/i, '');
    } catch (e) {
      // 超时 / 被重置：调用方换下一级通道
    } finally {
      clearTimeout(timer);
    }
    return '';
  }

  // 返回 { tag, source } 或 null
  // 三级通道，前一级成功就停（全程只读版本号，不下载安装包）：
  //   1) 直连 GitHub 网页 releases/latest（读 301 后的 tag）+ 直连 api.github.com
  //   2) 公共反代 gh-proxy.com 反代 api.github.com（大陆网络下的常用通道）
  //   3) Gitee 镜像：Gitee OpenAPI → Gitee 页面重定向（与 GitHub 完全独立的线路）
  //
  // ⚠️ 四级串行最坏能拖到 20s+（每级都要等满自己的超时），所以这里有三道闸：
  //   · 总预算 SF_CHECK_BUDGET_MS：每级开跑前看剩余时间，不够就直接跳下一级；
  //   · 每级超时取 min(本级默认, 剩余预算 - 后面几级的预留)，不会越界，
  //     也不会出现「前三级慢超时把 Gitee 的额度吃光」——那等于最该保底的一级被跳过；
  //   · onStage 回调把「正在试哪一级」报到界面上，用户看得见在动，不会以为卡死。
  const SF_CHECK_BUDGET_MS = 12000;

  async function sfFetchLatestRelease(onStage) {
    const t0 = Date.now();
    const left = function () { return SF_CHECK_BUDGET_MS - (Date.now() - t0); };
    const stage = function (label) { try { if (onStage) onStage(label); } catch (e) {} };
    // reserve = 给后面各级预留的毫秒数；永远至少跑 600ms，避免"预算不够就干脆不发请求"
    const take = function (dflt, reserve) {
      return Math.max(600, Math.min(dflt, left() - (reserve || 0)));
    };

    // ---- 1) 直连 GitHub ----
    stage('GitHub 直连');
    const page = SF_GH_DIRECT_BASE + SF_GH_REPO_PATH + SF_GH_UPDATE_PATH;
    let tag = await sfFetchTagViaPage(page, take(3500, 9000), 'HEAD');
    if (!tag && left() > 800) tag = await sfFetchTagViaPage(page, take(4500, 7000), 'GET');
    if (tag) return { tag: tag, source: 'github.com' };

    if (left() > 800) {
      const apiTag = await readReleaseViaDirectApi(take(3500, 5500));
      if (apiTag) return { tag: apiTag, source: 'api.github.com' };
    }

    // ---- 2) 公共代理 ----
    if (left() > 800) {
      stage('公共代理');
      const rel = await readReleaseViaProxy(take(4000, 5000));
      if (rel) return { tag: rel.tag, source: rel.source };
    }

    // ---- 3) Gitee 镜像（最后一级，吃满剩余预算）----
    if (left() > 800) {
      stage('Gitee 镜像');
      const gi = await readReleaseViaGitee(take(5000));
      if (gi) return { tag: gi.tag, source: gi.source };
    }
    return null;
  }

  /* ============================================================================
   * 5.37（Chromium 线独有）：安装方式 + 浏览器环境，以及三条更新通道
   * ----------------------------------------------------------------------------
   * 本扩展同时发在 GitHub Releases、Microsoft Edge Add-ons、Chrome Web Store 三个地方，
   *   而「哪里能查到新版本」取决于**这个扩展是怎么装上的**：
   *     · 商店安装 → 只有浏览器自己的更新服务知道版本（manifest 里带 update_url，
   *       或者扩展 ID 就是商店条目 ID）；
   *     · 开发人员模式加载 → 商店里没有这条记录，只能去 GitHub 查。
   *   所以先回答「我是谁、我在哪」，再决定「问谁」。判定只此一处（sfInstallEnv）。
   *
   * 商店通道用 runtime.requestUpdateCheck()：浏览器自己向**它所属的商店**发起的更新检查，
   *   不经过任何第三方、不需要新增权限、也不用抓商店网页。
   *   代价是它只回答「有没有」（update_available / no_update / throttled），拿不到版本号 ——
   *   所以两条商店通道只报状态，不报 vX.Y.Z。
   * ========================================================================== */
  const SF_STORE_IDS = { edge: 'hckibmmlfmcgpelphibapghnlbcjkmih', chrome: 'dgjofohpfdhhlnflgpkjpjabnnpbbaab' };
  const SF_STORE_NAMES = { edge: 'Microsoft Edge Add-ons 扩展商店', chrome: 'Chrome Web Store 扩展商店' };
  const SF_BROWSER_NAMES = { edge: 'Microsoft Edge', chrome: 'Google Chrome' };
  /* 三条通道 → 各自那枚「自动检查更新」的存储键 / 控件 id（5.38 起按通道分组）。 */
  const SF_CHANNEL_AUTO_KEY = { github: 'autoCheckGithub', edge: 'autoCheckEdge', chrome: 'autoCheckChrome' };

  /* UA 判浏览器：Edge 的 UA 一定带 Edg/（桌面）或 EdgA/（Android）。
     不用 navigator.userAgentData —— 它在扩展页面/Worker 里不一定可用。 */
  function sfBrowserKind() {
    let ua = '';
    try { ua = String((typeof navigator !== 'undefined' && navigator.userAgent) || ''); } catch (e) {}
    return (/Edg\//.test(ua) || /EdgA\//.test(ua)) ? 'edge' : 'chrome';
  }

  /* 安装方式：update_url 是「商店装」的第一判据（浏览器会在它维护的那份 manifest 里注入）。
     但并非每个版本都会把它暴露给 getManifest()，所以再补一条同等可靠的判据 ——
     商店条目的扩展 ID 是固定值，开发人员模式加载的扩展 ID 由本地路径哈希得出，撞不上。
     两条都不中才算「开发人员模式」。 */
  function sfInstallEnv() {
    let mf = {};
    let id = '';
    try { mf = PF.runtime.getManifest() || {}; } catch (e) {}
    try { id = String(PF.runtime.id || ''); } catch (e) {}
    const browser = sfBrowserKind();
    const viaUpdateUrl = !!mf.update_url;
    const viaId = !!id && (id === SF_STORE_IDS.edge || id === SF_STORE_IDS.chrome);
    return {
      browser: browser,
      browserName: SF_BROWSER_NAMES[browser],
      storeName: SF_STORE_NAMES[browser],
      fromStore: viaUpdateUrl || viaId,
      via: viaUpdateUrl ? 'update_url' : (viaId ? 'id' : 'dev'),
      updateUrl: String(mf.update_url || '')
    };
  }

  /* 原生更新检查：回调只给状态码。个别情况下（无 update_url / 被策略禁用）不回调，
     所以挂一个超时兜底 —— 否则按钮会永久停在「检查中…」。 */
  function sfRequestUpdateCheck(ms) {
    return new Promise(function (resolve) {
      let done = false;
      const finish = function (st) { if (done) return; done = true; resolve(String(st || '')); };
      try {
        if (!PF.runtime.requestUpdateCheck) { finish('unsupported'); return; }
        PF.runtime.requestUpdateCheck(function (status) {
          finish(status || (PF.runtime.lastError ? 'unsupported' : ''));
        });
      } catch (e) { finish('unsupported'); }
      setTimeout(function () { finish('timeout'); }, ms || 5000);
    });
  }

  /* 状态行 / 提示行：文案 + 语义色。id 决定沿用哪种排版（env-tip / update-tip）。 */
  function sfSetNote(id, text, cls) {
    const el = $(id);
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
    el.className = 'about-note ' + (id === 'checkEnvTip' ? 'env-tip' : 'update-tip') + (cls ? ' ' + cls : '');
  }

  /* 「自动检查更新」只在用户自己的动作里被打开（检查环境认出装法时），
     而且**只打开当前通道那一枚** —— 另外两枚、以及三枚通知开关一律不动。
     返回 true 表示这次真的改了状态。 */
  function sfEnableAutoCheck(kind) {
    const key = SF_CHANNEL_AUTO_KEY[kind] || SF_CHANNEL_AUTO_KEY.github;
    const el = $(key);
    if (el && el.checked) return false;
    if (el) { try { el.checked = true; } catch (e) {} }
    try { PF.storage.sync.set({ [key]: true }); } catch (e) {}
    try { if (window.__sfSettings) window.__sfSettings[key] = true; } catch (e) {}
    // 刚打开就先问一次；后台有 90% 闸门，没到点会自己跳过，不会因此变频繁。
    try { PF.runtime.sendMessage({ type: 'SF_AUTO_CHECK_IF_DUE' }); } catch (e) {}
    return true;
  }

  try {
    (function initCheckUpdate() {
      const setTip = function (text, cls) { sfSetNote('checkUpdateTip', text, cls); };

      async function run(btn) {
        const cur = sfOwnVersion();
        const label = btn.textContent;
        btn.disabled = true;
        btn.textContent = '检查中…';
        setTip('正在查询最新版本…', 'is-wait');
        let rel = null;
        try {
          rel = await sfFetchLatestRelease(function (label) {
            setTip('正在查询最新版本…（' + label + '）', 'is-wait');
          });
        } catch (e) {
          rel = null;
        }
        btn.disabled = false;
        btn.textContent = label;

        if (!rel) {
          setTip('查询失败：GitHub、公共代理与 Gitee 镜像均不可达，请稍后重试，或点「前往 Gitee 查看更新」手动查看。', 'is-fail');
          return;
        }
        const cmp = sfCmpVersion(rel.tag, cur);
        if (cmp > 0) {
          sfAnnounceNewVersion(rel.tag, cur, { source: 'manual', force: true });
          try {
            PF.runtime.sendMessage({ type: 'SF_UPDATE_NOTIFY', latest: sfNormTag(rel.tag), current: cur }, function () {
              void PF.runtime.lastError;
            });
          } catch (e) {}
        } else {
          setTip('无可用更新', 'is-ok');
        }
        console.log('[检查更新] 本地 v' + cur + '，线上 v' + sfNormTag(rel.tag) + '（来源：' + rel.source + '），比较结果 ' + cmp);
      }

      /* 商店通道：只问本浏览器自己的商店。三点边界都写在界面上，不猜：
           ① 不是商店版 → 商店里没有这条记录，直接告诉用户去 GitHub 查；
           ② 点的是另一家的商店按钮 → 原生 API 只会问本浏览器的那一家，明说原因；
           ③ 是商店版且浏览器对得上 → 发请求，按四种状态回话。 */
      async function runStore(btn, which) {
        const tipId = which === 'edge' ? 'checkUpdateEdgeTip' : 'checkUpdateChromeTip';
        const env = sfInstallEnv();

        if (!env.fromStore) {
          sfSetNote(tipId, '当前是「开发人员模式」加载的扩展（manifest 里没有 update_url），商店里没有这条记录，浏览器无法向商店查询。请用「从 GitHub 检查更新」，或到下面「本地版」下载新包。', 'is-fail');
          return;
        }
        if (env.browser !== which) {
          sfSetNote(tipId, which === 'edge'
            ? '当前浏览器是 Google Chrome。浏览器原生的更新检查只会查它自己的商店（Chrome Web Store），要查 Microsoft Edge Add-ons 请用 Edge 打开本页。'
            : '当前浏览器是 Microsoft Edge。浏览器原生的更新检查只会查它自己的商店（Microsoft Edge Add-ons），要查 Chrome Web Store 请用 Chrome 打开本页。', 'is-fail');
          return;
        }

        const label = btn.textContent;
        btn.disabled = true;
        btn.textContent = '检查中…';
        sfSetNote(tipId, '正在向扩展商店查询…', 'is-wait');
        const st = await sfRequestUpdateCheck();
        btn.disabled = false;
        btn.textContent = label;

        if (st === 'update_available') {
          sfSetNote(tipId, '商店已有新版本：浏览器会自动下载，并在下次启动时完成更新，无需手动操作。', 'is-new');
        } else if (st === 'no_update') {
          sfSetNote(tipId, '商店里没有更新的版本，当前已是最新。', 'is-ok');
        } else if (st === 'throttled') {
          sfSetNote(tipId, '浏览器暂缓了这次检查（商店更新检查有频率限制），请过几分钟再试。', 'is-wait');
        } else if (st === 'timeout') {
          sfSetNote(tipId, '浏览器没有返回检查结果，请稍后再试。', 'is-fail');
        } else {
          sfSetNote(tipId, '这次商店查询没有被允许（多为开发人员模式加载，或被管理策略禁用）。', 'is-fail');
        }
      }

      /* 检查环境：回答「怎么装的 / 哪个浏览器 / 该走哪条通道」。
         唯一会动设置的情况：识别出商店版 → 打开「自动检查更新」（系统通知保持关闭）。 */
      function runEnvCheck() {
        const env = sfInstallEnv();
        /* 四条整句，各自不含变量 —— 界面文案必须能整串命中词典，拼接出来的句子在英文界面
           会原样留在中文。技术判据（update_url / 扩展 ID / UA）打到控制台，界面上只说结论。 */
        let text, cls;
        if (env.fromStore) {
          sfEnableAutoCheck(env.browser);   // 只打开与装法匹配的那一枚（Edge 或 Chrome）
          text = env.browser === 'edge'
            ? '通过商店安装 · Microsoft Edge · 更新由 Microsoft Edge Add-ons 负责；「自动检查更新」已开启，系统通知保持关闭。'
            : '通过商店安装 · Google Chrome · 更新由 Chrome Web Store 负责；「自动检查更新」已开启，系统通知保持关闭。';
          cls = 'is-ok';
        } else {
          // 开发人员模式对应的通道就是 GitHub —— 同样只打开这一枚
          sfEnableAutoCheck('github');
          text = env.browser === 'edge'
            ? '通过「开发人员模式」加载 · Microsoft Edge · 更新应走 GitHub，已开启这一条通道的「自动检查更新」，系统通知保持关闭。'
            : '通过「开发人员模式」加载 · Google Chrome · 更新应走 GitHub，已开启这一条通道的「自动检查更新」，系统通知保持关闭。';
          cls = 'is-wait';
        }
        console.log('[检查环境] 安装方式=' + env.via + '，浏览器=' + env.browser + '，update_url=' + (env.updateUrl || '（无）'));
        sfSetNote('checkEnvTip', text, cls);
      }

      function bind() {
        const gh = $('checkUpdateBtn');
        if (gh) gh.addEventListener('click', function () { if (!gh.disabled) run(gh); });
        const edge = $('checkUpdateEdgeBtn');
        if (edge) edge.addEventListener('click', function () { if (!edge.disabled) runStore(edge, 'edge'); });
        // 变量名别用 chrome —— R-2b 的扫描器会把 `chrome.xxx` 当成裸摸宿主 API
        const chromeBtn = $('checkUpdateChromeBtn');
        if (chromeBtn) chromeBtn.addEventListener('click', function () { if (!chromeBtn.disabled) runStore(chromeBtn, 'chrome'); });
        const envBtn = $('checkEnvBtn');
        if (envBtn) envBtn.addEventListener('click', runEnvCheck);
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
      else bind();
    })();
  } catch (e) {
    console.error('[SilverFoxBlocker][设置页] 检查更新按钮 初始化失败（其余功能不受影响）：', e);
  }

  // ---- 旧实现（5.37 之前）按原样保留，仅作对照，不参与执行 ----
  // 与新版的三处差别：只有一条 GitHub 通道；「检查更新」按钮与提示文字同排；
  // 没有安装方式/浏览器的判定，因此无法回答「商店版该问谁」。
  // ⚠️ 下面这些行只能用 // 注释，不能用 /* */ 包起来 —— 旧代码里本身带块注释的
  //    结束符，外层注释会被它提前闭合（2026-12-03 在别处踩过一次）。
//   try {
//     (function initCheckUpdate() {
//       function setTip(text, cls) {
//         const el = $('checkUpdateTip');
//         if (!el) return;
//         el.hidden = !text;
//         el.textContent = text || '';
//         el.className = 'about-note update-tip' + (cls ? ' ' + cls : '');
//       }
//
//       async function run(btn) {
//         const cur = sfOwnVersion();
//         const label = btn.textContent;
//         btn.disabled = true;
//         btn.textContent = '检查中…';
//         setTip('正在查询最新版本…', 'is-wait');
//         let rel = null;
//         try {
//           rel = await sfFetchLatestRelease(function (label) {
//             setTip('正在查询最新版本…（' + label + '）', 'is-wait');
//           });
//         } catch (e) {
//           rel = null;
//         }
//         btn.disabled = false;
//         btn.textContent = label;
//
//         if (!rel) {
//           setTip('查询失败：GitHub、公共代理与 Gitee 镜像均不可达，请稍后重试，或点「前往 Gitee 查看更新」手动查看。', 'is-fail');
//           return;
//         }
//         const cmp = sfCmpVersion(rel.tag, cur);
//         if (cmp > 0) {
//           /* ---- 旧（2026-11-29 前）：只写一行小字，没有弹窗 ----
//           setTip('检测到新版本：v' + sfNormTag(rel.tag), 'is-new');
//           */
//           // 新：与后台自动检查走同一个出口 —— 统一文案 + 弹窗。
//           //   force: 手动点的「检查更新」是明确意图，即使之前对同一版本按过「稍后」也要再弹一次。
//           sfAnnounceNewVersion(rel.tag, cur, { source: 'manual', force: true });
//           /* 2026-11-29：手动查到的结果也要让后台知道 ——
//              工具栏「新」徽标与系统通知都归 background 管，页面自己只管本页的弹窗与那行小字。
//              后台会自己判断：开关关着就不弹、这个版本已经弹过就不重复弹；
//              顺便把结果写进 sfAutoUpdate，刷新页面 / worker 重载后徽标还能还原。 */
//           try {
//             PF.runtime.sendMessage({ type: 'SF_UPDATE_NOTIFY', latest: sfNormTag(rel.tag), current: cur }, function () {
//               void PF.runtime.lastError;   // 后台没起 / 没人接也不报错
//             });
//           } catch (e) {}
//         } else {
//           // cmp === 0：逐字节相同；cmp < 0：线上版本反而更低（多为本地测试版）——都算「无可用更新」
//           setTip('无可用更新', 'is-ok');
//         }
//         console.log('[检查更新] 本地 v' + cur + '，线上 v' + sfNormTag(rel.tag) + '（来源：' + rel.source + '），比较结果 ' + cmp);
//       }
//
//       function bind() {
//         const btn = $('checkUpdateBtn');
//         if (!btn) return;
//         btn.addEventListener('click', function () {
//           if (btn.disabled) return;   // 连点只跑一次
//           run(btn);
//         });
//       }
//       if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
//       else bind();
//     })();
//   } catch (e) {
//     console.error('[SilverFoxBlocker][设置页] 检查更新按钮 初始化失败（其余功能不受影响）：', e);
//   }


  /* ============================================================================
   * 版本更新弹窗（2026-11-29）：手动「检查更新」与后台「自动检查更新」合并成一套
   * ----------------------------------------------------------------------------
   * 合并前的两条路（都在本页，但各说各话）：
   *   · 手动：initCheckUpdate 的 run() 查完只往 checkUpdateTip 写一行「检测到新版本：vX」。
   *   · 自动：background.js 的闹钟查完写 storage.local.sfAutoUpdate，bindControls 里读出来，
   *     往 autoUpdateTip 写「后台自动检查（时间）发现新版本 vX，点『检查更新』可再确认一次」。
   *   两处文案不同、位置不同，且都没有下载入口 —— 用户看到提示还得自己找「版本更新」行。
   *
   * 合并后：两边都调用 sfAnnounceNewVersion()，同一句版本行小字 + 同一个弹窗，
   *   谁先查到都能弹。判定口径仍是 sfCmpVersion（逐字节相同 → 不弹；线上更低 → 不弹）。
   *
   * 三个细节：
   *   1) 只弹一次：「稍后」关掉的版本号记进 storage.local.sfUpdatePopupDismissed，
   *      后台自动检查再查到同一版本时不打扰；手动点「检查更新」仍然弹（用户主动要的）。
   *      装了新版本之后，sfAutoUpdate 里的旧版本号会因为 sfCmpVersion <= 0 被过滤掉。
   *   2) 「立即更新」不打开新标签页，而是在本页切到「关于」→ 高亮「版本更新」行
   *      （GitHub / Gitee / 蓝奏云三个下载入口都在那一行），不依赖任何权限。
   *   3) 弹窗 DOM 复用 .modal-overlay / .modal，四套外观主题与明亮模式自动继承。
   * ========================================================================== */
  /* ============================================================================
   * 版本更新弹窗 v2（2026-11-29 晚）：同一页只弹一次，重开设置页再弹
   * ----------------------------------------------------------------------------
   * v1 的两个毛病：
   *   · 「稍后」把版本号写进 storage.local，于是**永久**不再提示 —— 用户想「先看看更新
   *     说明、回头再说」，一按稍后这条通道就死了，只能自己想起来点「检查更新」。
   *   · 弹窗跟用户的操作没有协调：页面刚打开、用户已经点进某个输入框在打字，
   *     弹窗一出现就把焦点抢走，光标跳走。
   *
   * v2 规则（对应需求 2 的三条边界）：
   *   1) 触发边界 = 一次页面加载。刷新 / 关掉重开 / 再开一个设置页标签 都算新的加载，
   *      会重新评估并弹一次；同一页内的子页切换（规则与白名单 → 急救与工具）不是新的
   *      加载，`_sfUpdAnnouncedTag` 保证不重复。
   *      「稍后」只在本次加载内生效（内存变量），刷新即忘 —— 只要没装新版就还会提醒。
   *   2) 打开页面先走一段「正在检查更新……」伪横幅：顶部胶囊 + 一层透明挡板，
   *      约 0.5~2.2 秒内挡住鼠标（光标变 progress）。目的不是「假装在查」，而是
   *      把「用户已经点了一半」这个窗口让出来 —— 结论回来之前先别让人动手，
   *      否则弹窗正好砸在操作中间。按 Esc 可以立刻撤掉，键盘焦点不受影响。
   *   3) 真要弹之前再判一次焦点：activeElement 是输入框/文本域/可编辑区（用户在打字）
   *      就挂起，等 blur 后或最多 6 秒再弹；6 秒那次不抢焦点，只把窗摆出来。
   *
   * 另外保留 v1 已经确认的两点：「立即更新」只在本页切到「关于」并高亮「版本更新」行；
   *   遮罩空白处不再等于「稍后」（只能点「稍后」或按 Esc）。
   * ========================================================================== */
  const SF_UPD_DISMISS_KEY = 'sfUpdatePopupDismissed';   // 2026-11-29 晚起不再写盘，常量留着只为标注旧值来源
  const SF_UPD_LEAD_MAX = 2200;      // 伪横幅最长挡住操作的时间
  const SF_UPD_LEAD_MIN = 520;       // 最短展示时间（避免一闪而过像故障）
  const SF_UPD_DEFER_MAX = 6000;     // 焦点不安全时最多等这么久

  let _sfUpdDismissed = null;        // 本次加载内按过「稍后」的版本号（不再持久化）
  let _sfUpdBound = false;
  let _sfUpdAnnouncedTag = '';       // 本次加载内已经播报过的版本号
  let _sfUpdPending = null;          // 待弹的 { tag, cur, source }；null = 没有挂起的
  let _sfUpdDeferTimer = null;
  let _sfUpdDeferBound = false;
  let _sfUpdBusyRelease = null;      // 伪横幅当前的「提前收工」句柄

  function sfUpdOverlay() { return $('updateModal'); }
  function sfUpdBusyBar() { return $('updateBusy'); }
  function sfUpdBusyShield() { return $('updateShield'); }

  /* ---- 伪横幅 ---------------------------------------------------------- */
  function sfUpdBusyShow(text) {
    const bar = sfUpdBusyBar(), shield = sfUpdBusyShield(), txt = $('updateBusyTxt');
    if (txt && text) txt.textContent = text;
    if (bar) bar.hidden = false;
    if (shield) shield.hidden = false;
    try { document.documentElement.classList.add('upd-busy-on'); } catch (e) {}
  }

  function sfUpdBusyHide() {
    const bar = sfUpdBusyBar(), shield = sfUpdBusyShield();
    if (bar) bar.hidden = true;
    if (shield) shield.hidden = true;
    try { document.documentElement.classList.remove('upd-busy-on'); } catch (e) {}
    _sfUpdBusyRelease = null;
  }

  /* 显示伪横幅并返回「提前收工」函数。到点必收 —— 不指望调用方一定会回调
     （消息没人接、后台冷启动卡住、检查失败都要能收），调用方只是能早点收工。 */
  function sfUpdLeadIn(text, onDone) {
    sfUpdBusyShow(text);
    const t0 = Date.now();
    let done = false, maxTimer = null, escBound = false;
    const escHandler = function (e) {
      if (e && (e.key === 'Escape' || e.key === 'Esc')) finish();
    };
    function finish() {
      if (done) return;
      done = true;
      if (maxTimer) { try { clearTimeout(maxTimer); } catch (e) {} }
      if (escBound) { try { document.removeEventListener('keydown', escHandler, true); } catch (e) {} }
      const rest = Math.max(0, SF_UPD_LEAD_MIN - (Date.now() - t0));
      setTimeout(function () {
        sfUpdBusyHide();
        if (typeof onDone === 'function') onDone();
      }, rest);
    }
    maxTimer = setTimeout(finish, SF_UPD_LEAD_MAX);
    try { document.addEventListener('keydown', escHandler, true); escBound = true; } catch (e) {}
    _sfUpdBusyRelease = finish;
    return finish;
  }

  /* ---- 焦点兜底 -------------------------------------------------------- */
  // 用户正在打字（焦点在输入类控件里）就先别抢：弹窗不是错误提示，晚一点没关系
  function sfUpdCanTakeFocus() {
    let ae = null;
    try { ae = document.activeElement; } catch (e) { ae = null; }
    if (!ae) return true;
    const tag = String(ae.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;
    if (ae.isContentEditable) return false;
    return true;
  }

  function sfUpdDeferUntilIdle() {
    const retry = function () {
      if (!_sfUpdPending || !sfUpdCanTakeFocus()) return;
      // 留一点缓冲：blur 往往和「刚点了某个按钮」同时发生，立刻抢焦点会打断那一下
      // 140ms 后再确认一次：用户可能在这段缓冲里又点回了另一个输入框
      setTimeout(function () { if (_sfUpdPending && sfUpdCanTakeFocus()) sfUpdFlushPending(true); }, 140);
    };
    if (!_sfUpdDeferBound) {
      _sfUpdDeferBound = true;
      try {
        document.addEventListener('focusout', function () { setTimeout(retry, 60); }, true);
      } catch (e) {}
    }
    if (_sfUpdDeferTimer) return;
    _sfUpdDeferTimer = setTimeout(function () {
      // 等太久了：不再等焦点，但也不抢（noFocus），用户抬头就能看见窗已经在了
      _sfUpdDeferTimer = null;
      if (_sfUpdPending) sfUpdFlushPending(false);
    }, SF_UPD_DEFER_MAX);
  }

  function sfUpdFlushPending(focusOk) {
    const p = _sfUpdPending;
    if (!p) return;
    _sfUpdPending = null;
    if (_sfUpdDeferTimer) { try { clearTimeout(_sfUpdDeferTimer); } catch (e) {} _sfUpdDeferTimer = null; }
    sfUpdFill(p.tag, p.cur);
    sfUpdSrcText(p.source);
    sfUpdShow(focusOk !== false);
  }

  /* ---- 弹窗本体 -------------------------------------------------------- */
  function sfUpdFill(latest, current) {
    const l = $('updLatest'), c = $('updCurrent');
    if (l) l.textContent = latest ? 'v' + sfNormTag(latest) : '—';
    if (c) c.textContent = current ? 'v' + sfNormTag(current) : '—';
  }

  function sfUpdSrcText(source) {
    const src = $('updSrc');
    if (!src) return;
    src.hidden = false;
    src.textContent = source === 'auto'
      ? '由后台自动检查发现（每 6 小时一次，浏览器启动时若已过期会补查一次）；「立即更新」会跳到本页「关于 → 本地版」。'
      : '「立即更新」会跳到本页「关于 → 本地版」，在那里选择下载渠道。';
  }

  function sfUpdHide() {
    const ov = sfUpdOverlay();
    if (ov) ov.classList.remove('show');
  }

  function sfUpdShow(withFocus) {
    const ov = sfUpdOverlay();
    if (!ov) return;
    ov.classList.add('show');
    if (withFocus === false) return;      // 焦点兜底里「等太久」那一档：只摆出来，不抢焦点
    // 焦点默认落在「稍后」：避免回车直接跳走页面，误操作成本更低
    setTimeout(function () {
      const b = $('updLater');
      if (b) { try { b.focus(); } catch (e) {} }
    }, 30);
  }

  // 「立即更新」：本页切到「关于」，再把「版本更新」行滚进视野并闪烁两次
  function sfGoAboutUpdateRow() {
    const nav = findNavForTarget('about');
    if (nav && !nav.classList.contains('active')) nav.click();
    /* ---- 手错（2026-11-29 首版）：这一行只有 data-page-node-id，没有 id ----
       <div class="about-row" data-page-node-id="SF_UC_ROW_VER"> —— getElementById 恒为 null，
       于是整段直接 return，既不滚动也不高亮（用户看到的就是「弹窗正常、那一栏没反应」）。
    const row = document.getElementById('SF_UC_ROW_VER');
    if (!row) return;
    */
    // 新：按 data-page-node-id 找（与页面里其它节点一致），id 只作兼容兜底
    const row = document.querySelector('[data-page-node-id="SF_UC_ROW_VER"]') ||
                document.getElementById('SF_UC_ROW_VER');
    if (!row) return;
    setTimeout(function () {
      try { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      catch (e) { try { row.scrollIntoView(); } catch (e2) {} }
      // 先摘再挂 + 强制重排：连点「立即更新」时动画也能从头再播一遍
      row.classList.remove('is-flash');
      void row.offsetWidth;
      row.classList.add('is-flash');
      setTimeout(function () { row.classList.remove('is-flash'); }, 3400);
    }, 80);
  }

  /* 2026-12-04：把「检查环境」按钮所在的那一行滚进视野并闪两下。
     首次安装提示的「确定」走这里 —— 它要的是「版本」行（检查环境在那里），
     而 sfGoAboutUpdateRow 指向的是「本地版」下载行，两者不能混用。 */
  function sfGoAboutEnvRow() {
    const nav = findNavForTarget('about');
    if (nav && !nav.classList.contains('active')) nav.click();
    const btn = $('checkEnvBtn');
    let row = null;
    try { row = (btn && btn.closest) ? btn.closest('.about-row') : null; } catch (e) { row = null; }
    if (!row) {
      // 兜底：按 data-page-node-id 找到「版本」行的内容容器，再上溯到 .about-row
      const wrap = document.querySelector('[data-page-node-id="SF_UC_VER_WRAP"]');
      row = (wrap && wrap.parentNode && wrap.parentNode.classList &&
        wrap.parentNode.classList.contains('about-row')) ? wrap.parentNode : null;
    }
    if (!row) return;
    setTimeout(function () {
      try { row.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      catch (e) { try { row.scrollIntoView(); } catch (e2) {} }
      // 先摘再挂 + 强制重排：连点「确定」时动画也能从头再播一遍
      row.classList.remove('is-flash');
      void row.offsetWidth;
      row.classList.add('is-flash');
      setTimeout(function () { row.classList.remove('is-flash'); }, 3400);
    }, 80);
  }

  // 手动 / 自动两个入口的唯一出口
  function sfAnnounceNewVersion(latest, current, opts) {
    const tag = sfNormTag(latest);
    if (!tag) return;
    const cur = sfNormTag(current || sfOwnVersion());
    const source = (opts && opts.source) || 'manual';

    // 1) 版本行那行小字：两条路径同一句（旧版是两套说法）
    const tip = $('checkUpdateTip');
    if (tip) {
      tip.hidden = false;
      tip.className = 'about-note update-tip is-new';
      tip.textContent = '检测到新版本：v' + tag;
    }
    const autoTip = $('autoUpdateTip');
    if (autoTip) autoTip.hidden = true;   // 合并后不再单独占一行

    /* ---- 旧（2026-11-29 晚之前）：弹不弹取决于 storage 里的 sfUpdatePopupDismissed ----
       那份记录是永久的，用户按过一次「稍后」就再也看不到提示。现在改成会话内记忆。
    const force = !!(opts && opts.force) || source === 'manual';
    const go = function (dismissed) {
      if (!force && dismissed && dismissed === tag) return;
      sfUpdFill(tag, cur);
      ...
      sfUpdShow();
    };
    if (_sfUpdDismissed !== null) go(_sfUpdDismissed);
    else sfUpdReadDismissed(go);
    */
    // 2) 去重只在「本次页面加载」内进行：
    //    · 手动点「检查更新」= 明确意图，force 直接弹；
    //    · 自动路径：本次已按「稍后」的版本、本次已播报过的版本，都不再打扰。
    const force = !!(opts && opts.force) || source === 'manual';
    const ov = sfUpdOverlay();
    const showing = !!(ov && ov.classList.contains('show'));
    if (!force && !showing) {
      if (_sfUpdDismissed === tag) return;
      if (_sfUpdAnnouncedTag === tag) return;
    }
    _sfUpdAnnouncedTag = tag;

    // 窗已经开着（比如后台这一轮刚写进更新的版本号）：只换内容，不重播动画
    if (showing) { sfUpdFill(tag, cur); sfUpdSrcText(source); return; }

    // 3) 焦点不安全就挂起，等用户离开输入框
    _sfUpdPending = { tag: tag, cur: cur, source: source };
    if (sfUpdCanTakeFocus()) sfUpdFlushPending(true);
    else sfUpdDeferUntilIdle();
  }

  function sfBindUpdateModal() {
    if (_sfUpdBound) return;
    _sfUpdBound = true;
    const later = $('updLater'), now = $('updNow'), ov = sfUpdOverlay();

    const dismiss = function () {
      const l = $('updLatest');
      const tag = sfNormTag(l ? l.textContent : '');
      if (tag) {
        _sfUpdDismissed = tag;
        /* ---- 旧（2026-11-29 晚之前）：写进 storage.local，永久生效 ----
           副作用是「按一次稍后 = 这个版本再也提醒不到」，与「只要没更新就每次打开都提一句」
           正好相反。现在只记在内存里，刷新页面即忘。
        if (hasStorageLocal()) { try { PF.storage.local.set({ [SF_UPD_DISMISS_KEY]: tag }); } catch (e) {} }
        */
      }
      _sfUpdPending = null;
      sfUpdHide();
      const btn = $('checkUpdateBtn');
      if (btn) { try { btn.focus(); } catch (e) {} }
    };

    if (later) later.addEventListener('click', dismiss);
    if (now) now.addEventListener('click', function () {
      _sfUpdPending = null;
      sfUpdHide();
      sfGoAboutUpdateRow();
    });
    if (ov) {
      /* ---- 旧（2026-11-29 首版）：点遮罩空白处 = 稍后 ----
         误关成本太低：想点「立即更新」却点偏一点点，窗就没了，还得重新检查一次。
      ov.addEventListener('click', function (e) { if (e.target === ov) dismiss(); });
      */
      // 新：只能由「稍后」按钮（或键盘 Esc）关闭；点空白处不再有反应。
      document.addEventListener('keydown', function (e) {
        if ((e.key === 'Escape' || e.key === 'Esc') && ov.classList.contains('show')) dismiss();
      });
    }
  }

  /* ---- 触发：每次页面加载走一遍 --------------------------------------- */
  function sfUpdConsider(info) {
    if (!info || !info.latest) return;
    // 用「当前真实版本」重算一次，而不是信 info.newer：那条是后台查的时候算的，
    // 用户可能已经装了新版（此时 sfAutoUpdate 还是旧的）。
    const cur = sfOwnVersion();
    if (sfCmpVersion(info.latest, cur) <= 0) return;
    sfAnnounceNewVersion(info.latest, cur, { source: 'auto' });
  }

  function sfWatchAutoUpdate() {
    if (!hasStorageLocal()) return;
    // 停在设置页时后台刚查完 → 直接弹（这时页面已经在用，不再走伪横幅）
    try {
      PF.storage.onChanged.addListener(function (chg, area) {
        if (area !== 'local' || !chg || !chg.sfAutoUpdate) return;
        sfUpdConsider(chg.sfAutoUpdate.newValue);
      });
    } catch (e) {}
    sfUpdBootCheck();
  }

  /* 一次页面加载 = 一次评估：先伪横幅挡住操作，结论回来再决定弹不弹。
     后台那边收到 SF_AUTO_CHECK_IF_DUE 会走同一道闸门（没到点就跳过、不发请求），
     所以「打开设置页」不会额外增加请求频率，只是给闸门多一次触发机会。 */
  function sfUpdBootCheck() {
    /* 5.37：商店版不走「伪横幅 + 弹窗」这条路 —— 浏览器的扩展商店自己会下载并安装更新，
       而且原生更新检查只回答「有没有」，拿不到版本号，没法比较也不可能写出「检测到 vX」。
       这里只发一次「到点了吗」的询问（后台有闸门，没到点直接跳过），界面保持安静。 */
    if (sfInstallEnv().fromStore) {
      try {
        PF.runtime.sendMessage({ type: 'SF_AUTO_CHECK_IF_DUE' }, function () {
          try { PF.runtime.lastError; } catch (e) {}
        });
      } catch (e) {}
      return;
    }
    // 先把「会不会有结论」问清楚：自动检查关着、且没存下更高版本 → 这一页根本不会弹窗，
    // 那就别拿 0.5 秒的挡板去按住用户（挡板只在「可能马上要弹窗」时才值得出现）。
    const run = function (autoOn) {
      if (!autoOn) {
        try {
          PF.storage.local.get({ sfAutoUpdate: null }, function (o) {
            const info = o && o.sfAutoUpdate;
            if (!info || !info.latest) return;
            if (sfCmpVersion(info.latest, sfOwnVersion()) <= 0) return;
            sfUpdConsider(info);
          });
        } catch (e) {}
        return;
      }
      const release = sfUpdLeadIn('正在检查更新……', function () {
        try {
          PF.storage.local.get({ sfAutoUpdate: null }, function (o) { sfUpdConsider(o && o.sfAutoUpdate); });
        } catch (e) {}
      });
      try {
        PF.runtime.sendMessage({ type: 'SF_AUTO_CHECK_IF_DUE' }, function () {
          try { PF.runtime.lastError; } catch (e) {}   // 后台没起/没人接也不报错
          release();
        });
      } catch (e) { release(); }
    };
    // 5.38：自动检查按通道分开 —— 读当前通道那一枚（开发人员模式 = GitHub）。
    const env = sfInstallEnv();
    const autoKey = SF_CHANNEL_AUTO_KEY[env.fromStore ? env.browser : 'github'] || SF_CHANNEL_AUTO_KEY.github;
    try {
      PF.storage.sync.get({ [autoKey]: false }, function (cfg) {
        run(!!(cfg && cfg[autoKey] === true));
      });
    } catch (e) { run(false); }
  }

  /* 对外这几个：页面初始化（绑弹窗 / 监听开关 / 启动时检查）与「关于」页的跳转。
     其余（探测、镜像、比较、伪横幅）都是实现细节，外部直接调会绕过「焦点安全 + 延后播报」那套时序。 */
  return {
    goAboutUpdateRow: sfGoAboutUpdateRow,
    // 2026-12-04：首次安装提示的「确定」用它 —— 落到「版本」行（检查环境在那里）
    goAboutEnvRow: sfGoAboutEnvRow,
    announceNewVersion: sfAnnounceNewVersion,
    bindUpdateModal: sfBindUpdateModal,
    watchAutoUpdate: sfWatchAutoUpdate,
    bootCheck: sfUpdBootCheck
  };
}
