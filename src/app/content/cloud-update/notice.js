/*
 * src/app/content/cloud-update/notice.js —— 「云端名单已更新，建议重判」横幅
 *
 * 它和威胁情报横幅**不是一件事**：情报横幅说的是「本页有威胁」，这里是「你手上的名单旧了，
 * 要不要按新名单重判一遍」。所以两者分目录、各自独立：
 * 删掉本模块，威胁横幅一行不改；删掉威胁横幅，本模块也照常工作 ——
 * 它们只共享 banner-stack（容器与排序），那是共用小件。
 *
 * 背景：设置页「从云端更新名单」写的是 storage.local，而内容脚本对名单只在页面生命周期内
 * 取一次（见 content/main.js 的 ensureCloudLists），所以同步之前就打开的页面会一直用旧名单判定。
 *
 * 端口（零 import）：
 *   doc / stack       DOM 与共用容器
 *   t(zh, en)         双语拼接（这条横幅整块是运行时拼的，词典查不到整串）
 *   onReanalyze()     作废名单缓存 + 恢复被灰化的入口 + 整页重判。**由编排层提供** ——
 *                     它要碰主流程的四个内部函数，放在这里就等于让本模块依赖主流程。
 *                     本模块只负责「问用户、倒计时、收起横幅」，重判怎么做不归它管。
 *   every/stop/after  setInterval / clearInterval / setTimeout
 */
export function createCloudUpdateNotice(env) {
  const doc = env.doc;
  const stackApi = env.stack;
  const t = env.t;
  const onReanalyze = env.onReanalyze;
  const every = env.every;
  const stop = env.stop;
  const after = env.after;

  // 30 秒后自动确认：这条横幅的本意是「名单变了，本页结论可能过期」，
  // 若用户没看见、或看见了也没处理，本页就会一直按旧名单显示，成了一条永久滞留的提示。
  const AUTO_SECONDS = 30;
  // 正在输入 / 全屏时顺延一轮（最多只顺延一次，总时长 ≤ 60 秒）——
  // 到点自动确认会走一遍重判（清浮层/横幅 + 重跑分析），用户填表单、看全屏视频时被打断体感很差。
  // 但只顺延不退让：第二轮到点无条件执行，避免「一直在输入 → 永远不重判」。
  const MAX_DEFER_ROUNDS = 1;

  /**
   * 判定「用户此刻正在忙什么」。只认两类：
   *   fullscreen — 页面处于全屏（看视频/演示，重判会把全屏打断）；
   *   editing    — 焦点落在可编辑元素上（文本类 input / textarea / select / contenteditable）。
   * 刻意不把「焦点在按钮上」算作忙：否则用户点一下页面任何按钮就会被当成正在操作。
   */
  function userBusyReason() {
    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement ||
          doc.mozFullScreenElement || doc.msFullscreenElement) return 'fullscreen';
      const el = doc.activeElement;
      if (el && el.nodeType === 1) {
        const tag = String(el.tagName || '').toUpperCase();
        if (tag === 'TEXTAREA' || tag === 'SELECT') return 'editing';
        if (tag === 'INPUT') {
          const type = String(el.type || '').toLowerCase();
          const notEditing = ['button', 'submit', 'reset', 'checkbox', 'radio', 'file', 'range', 'color', 'image', 'hidden'];
          if (notEditing.indexOf(type) === -1) return 'editing';
        }
        if (el.isContentEditable) return 'editing';
      }
    } catch (e) {}
    return '';
  }

  function show(info) {
    const nb = (info && typeof info.black === 'number') ? info.black : 0;
    const nw = (info && typeof info.white === 'number') ? info.white : 0;
    // 这一整块是运行时拼的，数字与秒数插在句中，靠词典后置替换救不回来 —— 生成时双语。
    const subText = t(
      '本次同步：云端黑名单 ' + nb + ' 条、白名单 ' + nw + ' 条。重判会按新名单重新给本页打分，可能解除或新增拦截。',
      'This sync: ' + nb + ' cloud blocklist entries and ' + nw + ' allowlist entries. Re-checking re-scores this page against the new lists and may add or lift blocks.'
    );
    // 幂等：同一时刻只保留一条（不用 stack._sfKeys，那是「文案级永久去重」——
    // 会把「用户忽略后，下一次同步再想提示」也一起屏蔽掉）。
    const exist = doc.getElementById('sfCloudUpdated');
    if (exist) {
      const s = exist.querySelector('.sf-ib-sub');
      if (s) s.textContent = subText;   // 未处理时又来一次同步：只刷新条数，不再叠一条
      return;
    }
    const stack = stackApi.ensure();
    if (!stack) return;

    const banner = doc.createElement('div');
    banner.className = 'sf-intel-banner sf-cloud-updated';
    banner.id = 'sfCloudUpdated';

    const text = doc.createElement('div');
    text.className = 'sf-ib-text';
    // 文案要提一句「请尽快保存当前页面的所有工作」：点「确认」会整页重判（等同一次 SPA 换路由），
    // 浮层/横幅会清掉重来，危险页还会重新灰化入口；未保存的表单、正在编辑的富文本可能被打断，
    // 用户需要被提前告知，而不是事后发现内容没了。
    text.textContent = t(
      '云端名单已更新，建议重新评估当前页面；请尽快保存当前页面的所有工作',
      'Cloud lists were updated — re-checking this page is recommended; save any work on this page first'
    );
    banner.appendChild(text);

    // 倒计时句柄（供 closeBanner 统一清理，避免横幅已消失、定时器还在跑）
    let cdTimer = null;

    const closeBanner = function () {
      // 收起横幅时立刻停表 —— 否则「忽略」之后 30 秒到点，会对着一条已经消失的横幅自动重判，
      // 用户会莫名其妙被重置一次页面。
      if (cdTimer) { stop(cdTimer); cdTimer = null; }
      banner.classList.add('sf-closing');
      after(function () {
        try { banner.remove(); } catch (e) {}
        stackApi.dropIfEmpty(stack);
      }, 280);
    };

    // 手动点「确认」和倒计时到点后自动确认走同一条路径 —— 避免两处实现分叉
    // （本项目已多次因两处实现分叉出问题：横幅漏 appendChild、GSB Key 丢失等）。
    const doReanalyze = function () {
      closeBanner();
      try { onReanalyze(); } catch (e) {}
    };

    // 主操作：按新名单重判
    const okBtn = doc.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'sf-ib-primary';
    okBtn.textContent = t('确认 ' + AUTO_SECONDS + 's', 'Confirm ' + AUTO_SECONDS + 's');
    okBtn.title = t('作废本页已缓存的旧名单，按刚同步的新名单整页重新判定（30 秒后自动确认）',
      'Discard this page\'s cached copy of the old lists and re-check the whole page against the new ones (auto-confirms in 30 s)');
    okBtn.addEventListener('click', function () { doReanalyze(); });

    // 倒计时只改按钮文本，不新起 DOM 节点 —— 横幅是 flex 布局，按钮宽度会随之变化，
    // 多包一个 <span> 反而要额外处理对齐与换行。
    // 每秒 tick 前先验 isConnected：横幅可能被重判 / SPA 换路由 / 用户点「忽略」清掉，
    // 容器没了就必须停表，否则会对已销毁的横幅触发一次重判。
    const deferTip = doc.createElement('div');
    deferTip.className = 'sf-ib-tip';
    deferTip.style.display = 'none';

    let cdLeft = AUTO_SECONDS;
    let deferUsed = 0;

    const paintCountdown = function () {
      okBtn.textContent = t('确认 ' + cdLeft + 's', 'Confirm ' + cdLeft + 's');
      okBtn.title = t(
        '作废本页已缓存的旧名单，按刚同步的新名单整页重新判定（'
          + (deferUsed ? '已顺延一轮，' : '') + cdLeft + ' 秒后自动确认）',
        'Discard this page\'s cached copy of the old lists and re-check the whole page against the new ones ('
          + (deferUsed ? 'deferred once, ' : '') + 'auto-confirms in ' + cdLeft + ' s)'
      );
    };
    paintCountdown();
    cdTimer = every(function () {
      if (!banner.isConnected) { stop(cdTimer); cdTimer = null; return; }
      // 页面被切到后台 → 倒计时原地冻结（不递减、不到点）。否则用户切走后 30 秒到点，
      // 仍会对一个没人看的页面跑一遍重判 —— 正是要避免的负载。
      // 切回前台后自然继续倒数，剩余秒数原样保留（不重置），不会因为切走而被无限延后。
      try { if (doc.hidden) return; } catch (e) {}
      cdLeft--;
      if (cdLeft > 0) { paintCountdown(); return; }
      // 到点：忙 → 顺延一轮（只一次）；否则（或已顺延过）无条件执行
      const busy = userBusyReason();
      if (busy && deferUsed < MAX_DEFER_ROUNDS) {
        deferUsed++;
        cdLeft = AUTO_SECONDS;
        deferTip.textContent = t(
          (busy === 'fullscreen'
            ? '检测到页面处于全屏，已顺延 30 秒；'
            : '检测到正在输入内容，已顺延 30 秒；')
            + '再过 ' + AUTO_SECONDS + ' 秒将自动确认并重判本页。',
          (busy === 'fullscreen'
            ? 'The page is in fullscreen, so this was deferred by 30 s; '
            : 'You are typing, so this was deferred by 30 s; ')
            + 'this page will be re-checked automatically in ' + AUTO_SECONDS + ' s.'
        );
        deferTip.style.display = '';
        paintCountdown();
        return;
      }
      stop(cdTimer); cdTimer = null;
      doReanalyze();
    }, 1000);
    banner.appendChild(okBtn);

    // 次操作：只收起提示，保持当前页面结论不变（名单本身已生效，下次打开自然按新名单判）
    const noBtn = doc.createElement('button');
    noBtn.type = 'button';
    noBtn.className = 'sf-ib-detail-btn';
    noBtn.textContent = t('忽略', 'Dismiss');
    noBtn.title = t('不重新评估，仅收起这条提示；名单已生效，刷新或下次访问时自动按新名单判定',
      'Do not re-check; just hide this notice. The lists are already active, so a refresh or the next visit will use them.');
    noBtn.addEventListener('click', function () { closeBanner(); });
    banner.appendChild(noBtn);

    // 副行：说明本次同步规模，并交代两个按钮的后果（放在按钮之后，独占一行）
    const sub = doc.createElement('div');
    sub.className = 'sf-ib-sub';
    sub.textContent = subText;
    banner.appendChild(sub);
    banner.appendChild(deferTip);

    stackApi.insertSorted(stack, banner, stackApi.ORDER.cloudUpdated);
    stackApi.position(stack);
  }

  return { show: show, AUTO_SECONDS: AUTO_SECONDS, MAX_DEFER_ROUNDS: MAX_DEFER_ROUNDS };
}
