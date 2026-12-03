/*
 * ui/options/rules/community-lists.js —— 「社区维护的本地黑名单」唯一实现（5.34）
 *
 * 5.34 从 ui/options.js 整块搬出，三处来源拼成一个模块：
 *   · 原 864-1234 行：手动更新的「先落盘开关再抓取」、五份名单的更新按钮与结果推送
 *     （OpenPhish / PhishDestroy / HaGeZi's TIF / uBlock Origin - Badware risks /
 *      Dandelion Sprout's Anti-Malware List）；
 *   · 原 1447-1538 行（bindControls 里）：总开关展开、各名单开关回填、meta 状态回填；
 *   · 原 1838-1853 行（collectSettings 里）：这 6 个键的读取。
 *
 * 为什么它够格独立：删除本文件之后设置页只是少「社区名单」这一张卡，保存设置、导航、
 *   其它四个分区一行都不用改；反过来它也不读设置以外的东西、不 import 任何兄弟分区。
 *
 * 端口（全部由 ui/options.js 注入）：
 *   $             取元素（页面就是 getElementById）
 *   host          平台门面（PF），只暴露 runtime / storage
 *   hasStorage    storage.sync 可用性（与全页同一份口径）
 *   hasStorageLocal  storage.local 可用性（状态行 meta 回填要用）
 *   settingsCache 取 window.__sfSettings 的当前值（没有则 null）—— 不直接读 window，
 *                 免得这个模块哪天被搬到别处就报「window is not defined」
 *
 * 与 kit 的关系：本文件 import ui/kit/form.js 的三个**纯控件原语**（setStatus / setBusy /
 *   bindDisclosure）。kit 是零 import 的叶子，不会反向依赖本模块，也不会成为耦合通道。
 */

import { setStatus, setBusy, bindDisclosure } from '../../kit/form.js';

export function createCommunityLists(port) {
  const $ = port.$;
  const PF = port.host;
  const hasStorage = port.hasStorage;
  const hasStorageLocal = port.hasStorageLocal;
  const settingsCache = port.settingsCache || function () { return null; };

  /* ------------------------------------------------------------------ 时间与来源 */

  function fmtDateTime(ts) {
    const d = new Date(ts || Date.now());
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  // 「源：GitHub 反代 / jsDelivr 镜像 / GitHub raw / 官方」—— 五份名单的消息里都是这一个字段
  function sourceNote(s, officialLabel) {
    if (!s) return '';
    if (s.indexOf('gh-proxy') >= 0) return '，源：GitHub 反代';
    if (s.indexOf('jsdelivr') >= 0) return '，源：jsDelivr 镜像';
    if (s.indexOf('raw.githubusercontent') >= 0) return '，源：GitHub raw';
    return '，源：' + (officialLabel || '官方');
  }

  /* ------------------------------------------------------------------ 手动更新的「等进行中」标记 */

  /* ★ 2026-11-26：手动「立即更新」与后台自动更新共用同一条单向推送通道，
   *   每日 alarm 的「跳过」结果也会广播到本页，把「正在抓取…」覆盖成「24 小时内已更新」，
   *   用户会误以为手动更新没生效。这里给每次手动点击打时间戳：手动结果回来前，
   *   忽略**非手动**的 skipped 推送。（后台 force 之后不会再因 24 小时护栏跳过，见 background.js） */
  const _sfManualPending = {};
  function sfMarkManualPending(key) { _sfManualPending[key] = Date.now(); }
  function sfClearManualPending(key) { delete _sfManualPending[key]; }
  function sfIsManualPending(key) {
    const t = _sfManualPending[key] || 0;
    if (!t) return false;
    if (Date.now() - t > 180000) { delete _sfManualPending[key]; return false; }   // 3 分钟兜底，避免永久挂起
    return true;
  }

  /* ------------------------------------------------------------------ 结果文案 */

  // 手动强制更新成功后，若总开关或该名单的子开关其实没勾选（名单下载了但不会参与拦截），补一句提醒。
  //   ★ 2026-11-26：「立即更新」现在会先自动保存开关，所以这里读 DOM 的勾选状态就等于读落盘值；
  //   仍然可能不参与拦截的唯一情形，是用户压根没勾总开关 / 没勾这份名单——明说出来，
  //   免得又变成「下载成功但页面没变化」的困惑。
  function sfMasterOffNote(listId) {
    const master = $('communityListsEnabled');
    const list = listId ? $(listId) : null;
    const off = [];
    if (master && !master.checked) off.push('社区名单总开关未勾选');
    if (list && !list.checked) off.push('这份名单的开关未勾选');
    return off.length ? ('；注意：' + off.join('、') + '，这份名单不会参与拦截') : '';
  }

  // 跳过类结果的原因文案：不再把所有 skipped 都说成「24 小时内已更新」
  function sfSkipReasonText(r) {
    r = r || {};
    if (r.busy) return '已有更新任务正在进行，请等它结束（状态行会实时显示下载进度）';
    if (r.reason === 'master-off') return '未更新：社区维护的本地黑名单总开关处于关闭状态（点「立即更新」会自动保存开关，正常情况下不会再看到这条）';
    if (r.reason === 'list-off') return '未更新：该名单的开关未开启';
    if (r.reason === 'retry-cooling') return '更新跳过（距上次失败不足 30 分钟，稍后再试）' + (r.count ? '（共 ' + r.count + ' 条域名）' : '');
    return '更新跳过（24 小时内已更新）' + (r.count ? '（共 ' + r.count + ' 条域名）' : '');
  }

  /* ------------------------------------------------------------------ 开关落盘 */

  /* ---------------------------------------------------------------------------
   * ★ 2026-11-26：手动「立即更新」= 先保存、再强制抓取（对齐「从云端更新名单」的点击即生效）
   * ----------------------------------------------------------------------------
   * 问题：社区名单开关与其它设置一样，要点「保存设置」才会写进 storage.sync，而「立即更新」
   *   只发抓取指令。于是「打开总开关（还没点保存）→ 点某份名单的立即更新」会出现
   *   「名单下载成功、界面上开关亮着，但后台读到的 communityLists.enabled 仍是 false」——
   *   名单不参与拦截，而文案只说「24 小时内已更新」，用户查不出原因。
   *
   * 做法：点「立即更新」时先把本区块的开关状态落盘（与点「保存设置」等价），再发抓取指令。
   *   · 只写这 6 个键（总开关 + 五份名单），**不碰**白名单、自定义名单、评分权重、外观等
   *     其它设置——所以它不会顺带把页面上其它未保存的改动一起提交；
   *   · 写入失败（sync 配额 / 无存储环境）不阻断抓取：名单照常下载，只是可能不参与拦截，
   *     状态行会在结果后面补一句提示，让用户去点「保存设置」；
   *   · 保存成功后同步回写 window.__sfSettings，避免页面上其它逻辑读到陈旧值。
   * ------------------------------------------------------------------------- */
  const SF_COMMUNITY_PATCH_KEYS = ['communityLists', 'openphish', 'phishdestroy', 'hagezi', 'badware', 'dsam'];
  let _sfCommunityPersistErr = '';

  function sfCommunityPatch() {
    const ck = function (id) { const el = $(id); return !!(el && el.checked); };
    const hv = $('hageziVariant');
    return {
      communityLists: { enabled: ck('communityListsEnabled') },
      openphish: { enabled: ck('openphishEnabled') },
      phishdestroy: { enabled: ck('phishdestroyEnabled') },
      hagezi: { enabled: ck('hageziEnabled'), variant: (hv && hv.value === 'medium') ? 'medium' : 'full' },
      badware: { enabled: ck('badwareEnabled') },
      dsam: { enabled: ck('dsamEnabled') }
    };
  }

  // 永远 resolve（不 reject）：保存失败只记录原因，调用方照常发抓取指令
  function sfPersistCommunity() {
    _sfCommunityPersistErr = '';
    return new Promise(function (resolve) {
      let patch;
      try { patch = sfCommunityPatch(); } catch (e) { _sfCommunityPersistErr = (e && e.message) || String(e); resolve(false); return; }
      if (!hasStorage() || !PF.storage || !PF.storage.sync || !PF.storage.sync.set) {
        _sfCommunityPersistErr = '当前环境无扩展存储';
        resolve(false);
        return;
      }
      try {
        PF.storage.sync.set(patch, function () {
          const err = PF.runtime.lastError;
          if (err) {
            _sfCommunityPersistErr = err.message || String(err);
            console.error('[SilverFoxBlocker][社区名单] 开关自动保存失败：', err);
            resolve(false);
            return;
          }
          const cache = settingsCache();
          if (cache) SF_COMMUNITY_PATCH_KEYS.forEach(function (k) { cache[k] = patch[k]; });
          resolve(true);
        });
      } catch (e) {
        _sfCommunityPersistErr = (e && e.message) || String(e);
        resolve(false);
      }
    });
  }

  // 结果文案后缀：保存失败时提醒（成功时为空串，不污染状态行）
  function sfPersistNote() {
    return _sfCommunityPersistErr
      ? '；⚠ 开关设置未能保存（' + _sfCommunityPersistErr + '），这份名单可能暂不参与拦截，请点「保存设置」重试'
      : '';
  }

  /* ------------------------------------------------------------------ 五份名单的更新入口 */

  // 通用骨架：打标记 → 按钮忙碌 → 先落盘开关 → 发指令。
  // 差别只有「状态行开场的提示文案」和「指令类型」，所以合成一份；各名单不再各写一遍。
  function startUpdate(key, btnId, statusEl, pendingText, msg) {
    sfMarkManualPending(key);
    const btn = $(btnId);
    setBusy(btn, true);
    if (statusEl) { setStatus(statusEl, pendingText); }
    sfPersistCommunity().then(function () {
      try {
        PF.runtime.sendMessage(msg, function () {
          // 此处仅收到后台 ACK（{started:true}）或端口异常；真正结果在 sf-*-updated 推送里
          if (PF.runtime.lastError) {
            setBusy(btn, false);
            setStatus(statusEl, '启动更新失败：' + (PF.runtime.lastError.message || '后台未响应') +
              (key.indexOf('adl:') === 0 ? '（请确认扩展已重载）' : '（请确认扩展已重载且后台在运行）'), 'err');
          }
        });
      } catch (e) {
        setBusy(btn, false);
        setStatus(statusEl, '更新请求发送失败：' + ((e && e.message) || e), 'err');
      }
    });
  }

  function updateOpenPhish(statusEl) {
    startUpdate('openphish', 'openphishUpdateBtn', statusEl,
      '正在保存开关设置并抓取 OpenPhish 名单…', { type: 'sf-openphish-update' });
  }

  function updatePhishDestroy(statusEl) {
    startUpdate('phishdestroy', 'phishdestroyUpdateBtn', statusEl,
      '正在保存开关设置并抓取 PhishDestroy 名单（约 14 万条，首次略慢）…', { type: 'sf-phishdestroy-update' });
  }

  function updateHaGeZi(statusEl) {
    startUpdate('hagezi', 'hageziUpdateBtn', statusEl,
      '正在保存开关设置并抓取 HaGeZi TIF 名单（首次可能需要 10~60 秒）…', { type: 'sf-hagezi-update' });
  }

  /* ===== 社区 AdBlock 风险名单（uBlock Origin - Badware risks / Dandelion Sprout）=====
   * 两份名单共用一套 UI 逻辑：开关 + 立即更新 + 状态行，靠 id 分派到各自的 DOM 节点。 */
  const ADL_UI = {
    badware: { name: 'uBlock Origin - Badware risks', btn: 'badwareUpdateBtn', status: 'badwareStatus', metaKey: 'sfUBlockBadwareMeta' },
    dsam: { name: "Dandelion Sprout's Anti-Malware List", btn: 'dsamUpdateBtn', status: 'dsamStatus', metaKey: 'sfDandelionAntiMalwareMeta' }
  };

  function updateAdl(id, statusEl) {
    const cfg = ADL_UI[id];
    if (!cfg) return;
    startUpdate('adl:' + id, cfg.btn, statusEl, '正在保存开关设置并连接下载源…',
      { type: 'sf-adlist-update', id: id });
  }

  /* ------------------------------------------------------------------ 状态行回填 */

  /* 五份名单的 meta 都是 storage.local 下的 { updated, count, error }，文案只差名字，
     所以合成一条；「有 updated 但带着 error」是最常见的形态（上次成功、这次失败被保留）。 */
  function refreshMeta(statusEl, metaKey) {
    if (!statusEl || !hasStorageLocal()) return;
    try {
      PF.storage.local.get({ [metaKey]: { updated: 0, count: 0, error: '' } }, function (r) {
        const m = (r && r[metaKey]) || {};
        if (m.updated) {
          setStatus(statusEl, '本地名单已更新：' + fmtDateTime(m.updated) +
            (m.count ? '（共 ' + m.count + ' 条域名）' : '') +
            (m.error ? '；上次更新出错：' + m.error : ''), m.error ? 'err' : '');
        } else if (m.error) {
          setStatus(statusEl, '本地名单尚未更新；上次更新失败：' + m.error, 'err');
        } else {
          setStatus(statusEl, '本地名单尚未更新（启用后点击「立即更新」抓取，或等待每日自动更新）');
        }
      });
    } catch (e) {}
  }

  function refreshAdlStatus(id) {
    const cfg = ADL_UI[id];
    if (!cfg) return;
    refreshMeta($(cfg.status), cfg.metaKey);
  }

  /* ------------------------------------------------------------------ 后台推送 */

  // 下载进度（后台流式读取时每 4MB 回推一次），让「更新中」有可见进展而不是像卡死
  PF.runtime.onMessage.addListener(function (msg) {
    try {
      if (!msg || msg.type !== 'sf-hagezi-progress') return;
      const statusEl = $('hageziStatus');
      const btn = $('hageziUpdateBtn');
      setBusy(btn, true);
      if (!statusEl) return;
      const got = msg.received || 0;
      // total：服务端 content-length，仅在「未压缩传输」时才可信（压缩传输时是压缩后大小，
      // 与后台实际收到的解压字节不可比，后台会置 0）；expected：该名单版本的参考体积。
      const total = msg.total || 0;
      const expected = msg.expected || 0;
      const mb = function (n) { return (n / 1048576).toFixed(1) + 'MB'; };
      if (msg.stage === 'build') {
        setStatus(statusEl, '名单已下载（' + mb(got) + '），正在建立索引…');
      } else if (!got) {
        setStatus(statusEl, '正在连接下载源…');
      } else if (total && got <= total * 1.02) {
        const pct = Math.min(100, Math.round(got / total * 100));
        setStatus(statusEl, '正在下载名单：' + mb(got) + ' / ' + mb(total) + '（' + pct + '%）');
      } else if (expected) {
        // 压缩传输 / 无 content-length：按参考体积估算，分母不小于实际值，百分比封顶 99%
        const denom = Math.max(expected, got);
        const pct = Math.min(99, Math.round(got / denom * 100));
        setStatus(statusEl, '正在下载名单：' + mb(got) + ' / 约 ' + mb(denom) + '（' + pct + '%）');
      } else {
        setStatus(statusEl, '正在下载名单：已接收 ' + mb(got));
      }
    } catch (e) {}
  });

  /* 接收后台抓取完成后的单向推送（无长连接，不受 MV3 SW 回收影响）。
     OpenPhish 与 PhishDestroy 共用同一套渲染逻辑，只按来源切换元素与文案。 */
  PF.runtime.onMessage.addListener(function (msg) {
    try {
      if (!msg) return;
      const isOp = msg.type === 'sf-openphish-updated';
      const isPd = msg.type === 'sf-phishdestroy-updated';
      if (!isOp && !isPd) return;
      const r = msg.result || {};
      const name = isOp ? 'OpenPhish' : 'PhishDestroy';
      const statusEl = $(isOp ? 'openphishStatus' : 'phishdestroyStatus');
      const btn = $(isOp ? 'openphishUpdateBtn' : 'phishdestroyUpdateBtn');
      // 手动点击在等结果时，忽略自动更新推来的「跳过」，别把「正在抓取…」覆盖掉
      const pKey = isOp ? 'openphish' : 'phishdestroy';
      if (r.manual) sfClearManualPending(pKey);
      else if (r.skipped && !r.busy && sfIsManualPending(pKey)) return;
      setBusy(btn, false);
      if (!statusEl) return;
      if (r.ok) {
        setStatus(statusEl, '更新成功：' + fmtDateTime(Date.now()) + '（共 ' + (r.count || 0) + ' 条域名' +
          sourceNote(r.source, name + ' 官方') + '）' +
          sfMasterOffNote(isOp ? 'openphishEnabled' : 'phishdestroyEnabled') + sfPersistNote());
      } else if (r.skipped) {
        setStatus(statusEl, sfSkipReasonText(r) + sfPersistNote());
      } else {
        setStatus(statusEl, '更新失败（全部源均不可达）：' + (r.error || '未知错误'), 'err');
      }
    } catch (e) {}
  });

  // HaGeZi TIF 的更新结果推送（抓取体量大、耗时长，同样走单向消息）
  PF.runtime.onMessage.addListener(function (msg) {
    try {
      if (!msg || msg.type !== 'sf-hagezi-updated') return;
      const r = msg.result || {};
      const statusEl = $('hageziStatus');
      const btn = $('hageziUpdateBtn');
      if (r.manual) sfClearManualPending('hagezi');
      else if (r.skipped && !r.busy && sfIsManualPending('hagezi')) return;
      setBusy(btn, false);
      if (!statusEl) return;
      if (r.ok) {
        setStatus(statusEl, '更新成功：' + fmtDateTime(Date.now()) + '（共 ' + (r.count || 0) + ' 条域名' +
          sourceNote(r.source, '官方源') + '）' + sfMasterOffNote('hageziEnabled') + sfPersistNote());
      } else if (r.skipped) {
        setStatus(statusEl, sfSkipReasonText(r) + sfPersistNote());
      } else {
        setStatus(statusEl, '更新失败（全部源均不可达，已保留本地旧名单）：' + (r.error || '未知错误'), 'err');
      }
    } catch (e) {}
  });

  // 两份 AdBlock 名单的进度（体量很小，通常 1~2 秒完成，这里只给「已接收多少」）
  PF.runtime.onMessage.addListener(function (msg) {
    try {
      if (!msg || msg.type !== 'sf-adlist-progress') return;
      const cfg = ADL_UI[msg.id];
      if (!cfg) return;
      const statusEl = $(cfg.status);
      const btn = $(cfg.btn);
      setBusy(btn, true);
      if (!statusEl) return;
      const got = msg.received || 0;
      if (msg.stage === 'done') return;              // 完成由 sf-adlist-updated 统一渲染
      setStatus(statusEl, got ? ('正在下载名单：已接收 ' + (got / 1024).toFixed(1) + ' KB') : '正在连接下载源…');
    } catch (e) {}
  });

  PF.runtime.onMessage.addListener(function (msg) {
    try {
      if (!msg || msg.type !== 'sf-adlist-updated') return;
      const id = msg.id;
      const cfg = ADL_UI[id];
      if (!cfg) return;
      const r = msg.result || {};
      const btn = $(cfg.btn);
      const statusEl = $(cfg.status);
      if (r.manual) sfClearManualPending('adl:' + id);
      else if (r.skipped && !r.busy && sfIsManualPending('adl:' + id)) return;
      setBusy(btn, false);
      if (!statusEl) return;
      if (r.ok) {
        setStatus(statusEl, '更新成功：' + fmtDateTime(Date.now()) + '（共 ' + (r.count || 0) + ' 条域名' +
          sourceNote(r.source, '官方') + '）' + sfMasterOffNote(id + 'Enabled') + sfPersistNote());
      } else if (r.skipped) {
        setStatus(statusEl, sfSkipReasonText(r) + sfPersistNote());
      } else {
        setStatus(statusEl, '更新失败（全部源均不可达，已保留本地旧名单）：' + (r.error || '未知错误'), 'err');
      }
    } catch (e) {}
  });

  /* ------------------------------------------------------------------ 页面装配 */

  // 单份名单：回填开关 → 绑「立即更新」→ 回填状态行
  function bindOne(id, metaKey, updater, settings) {
    const enabled = $(id + 'Enabled');
    if (enabled) enabled.checked = !!(settings[id] && settings[id].enabled);
    const btn = $(id + 'UpdateBtn');
    const statusEl = $(id + 'Status');
    if (btn) btn.addEventListener('click', function () { updater(statusEl); });
    refreshMeta(statusEl, metaKey);
  }

  function bind(settings) {
    settings = settings || {};

    // 社区维护的本地黑名单：主开关默认不勾选；勾选后才展开五个名单子项（各自还有独立开关）
    const master = $('communityListsEnabled');
    if (master) {
      master.checked = !!(settings.communityLists && settings.communityLists.enabled);
      bindDisclosure(master, $('communityProviders'));
    }

    // 以下三个名单的初始化不依赖主开关：即使总开关关闭也要回填各自状态（下次开启即生效）
    bindOne('openphish', 'sfOpenPhishMeta', updateOpenPhish, settings);
    bindOne('phishdestroy', 'sfPhishDestroyMeta', updatePhishDestroy, settings);
    bindOne('hagezi', 'sfHaGeZiTifMeta', updateHaGeZi, settings);
    const hgVariant = $('hageziVariant');
    if (hgVariant) hgVariant.value = (settings.hagezi && settings.hagezi.variant === 'medium') ? 'medium' : 'full';

    // uBlock Origin - Badware risks / Dandelion Sprout：与上面三条同构的「开关 + 立即更新 + 状态」
    ['badware', 'dsam'].forEach(function (id) {
      const cfg = ADL_UI[id];
      const el = $(id + 'Enabled');
      if (el) el.checked = !!(settings[id] && settings[id].enabled);
      const btn = $(cfg.btn);
      const statusEl = $(cfg.status);
      if (btn) btn.addEventListener('click', function () { updateAdl(id, statusEl); });
      refreshAdlStatus(id);
    });
  }

  /* 「保存设置」时把这 6 个键写进 patch。
     与 sfCommunityPatch() 是同一份读取逻辑 —— 所以「立即更新前自动保存」和「点保存设置」
     永远不会对同一个开关读出两个值（旧版这两段各写一遍，加名单时最容易漏一处）。 */
  function read(into) {
    if (into) Object.assign(into, sfCommunityPatch());
    return into;
  }

  return { bind: bind, read: read, persist: sfPersistCommunity };
}
