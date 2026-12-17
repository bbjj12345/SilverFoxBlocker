/*
 * src/app/content/inbox/index.js —— 内容脚本的消息收件箱（R-11：唯一出口）
 *
 * 原先这是 content/main.js 里一条 114 行的 addListener 长链：16 个
 *   `if (msg.type === 'sf-xxx')`
 * 挨着写。它的问题是**只有一处能改**：加一个消息类型要读完整条链，
 * 还得确认新分支不会挡住后面的分支；删一个功能时也没法知道哪几行长链是它的。
 *
 * 现在改成一张表：type → 处理函数。加类型 = 表里加一行，别的行一个字不动。
 * 删掉本目录，main.js 只少一次 installInbox() 调用 —— 页面仍能分析、拦截、画浮层，
 * 只是收不到后台推来的「下载被拦 / 名单更新」这类通知。
 *
 * 分工（ADR-3：一功能只在一层拥有逻辑）：
 *   · 本模块只做「消息 → 端口调用」的翻译，不碰 DOM、不读判定状态；
 *   · 要弹什么、弹在哪、要不要双语，全由 main.js 注入的函数决定。
 * 只依赖注入的 runtime，不 import 任何兄弟模块（R-10）。
 *
 * 行为约束（差分验证 tools/diff-inbox.js 逐条比对这些）：
 *   1) 只有 sf-getStatus 会 sendResponse 并 `return true`（保持通道开启）；
 *   2) 其余分支一律不返回任何值（undefined = 通道关闭，与旧实现一致）；
 *   3) 旧实现里哪些分支有 try/catch、哪些没有，这里逐条照抄 ——
 *      没有 try 的分支（如 sf-download-blocked）抛错时仍然冒泡到浏览器控制台。
 */

export function createInbox(env) {
  const runtime = env.runtime;
  const toast = env.toast;
  const bilingual = env.bilingual;

  /**
   * 消息表。键是 `msg.type` 的字面值；值是 `function (msg, sendResponse)`。
   * 返回值仅对 sf-getStatus 有意义（true = 异步/保持通道）。
   *
   * 为什么用对象字面量而不是 Map：这里没有增删需求，字面量在堆栈里就能看到
   * 「谁在处理这条消息」，比 `MAP.get()` 少跳一层。
   */
  const HANDLERS = {
    /* 弹窗问「本页现在什么结论」——唯一一个同步回话、且必须 return true 的分支。 */
    'sf-getStatus': function (msg, sendResponse) {
      sendResponse(env.getLastResult());
      return true;
    },

    /* 后台已取消这次下载（判危 / 自动下载）→ 页面挂拦截卡 */
    'sf-download-blocked': function (msg) {
      env.downloadBlocked(env.hostname(), { url: msg.url || '', fromBackground: true });
    },

    /* 后台判为「高危扩展名下载」→ 页面挂「先暂停，再问一次」确认条 */
    'sf-dl-ext-blocked': function (msg) {
      env.extDlConfirm(env.hostname(), { url: msg.url || '', filename: msg.filename || '' });
    },

    /* 放行失败（站点第一次下载的豁免没走通）→ 让用户手动再点一次 */
    'sf-download-allow-failed': function () {
      toast('⚠️ 请手动在站内点击下载，已临时放行该链接');
    },

    /* ★ 2026-11-23：分析期间有一个下载被暂时按住了 —— 先给个「正在检查」的回执，
         避免用户以为点了下载毫无反应（旧实现是静默取消，等 11s 超时后什么都不弹）。 */
    'sf-dl-checking': function (msg) {
      try {
        // ★ 2026-11-30：toast 是「文件名 + 固定句」现拼的，整串查不到词典；而文件名两侧的
        //   「」是全角中文引号，英文界面里会显得很怪。改为生成时双语。
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        toast(bilingual(
          '⏳ 已暂停' + (nm ? ('「' + nm + '」') : '一个下载') + '，正在做安全检查（通常 1–3 秒），完成后会给出结果。',
          '⏳ Paused ' + (nm ? ('“' + nm + '”') : 'a download') + '. Running a safety check (usually 1–3 s); the result will follow.'
        ));
      } catch (e) {}
    },

    /* ★ 2026-11-23：后台拦截了「没有用户手势却自己开始」的自动下载 */
    'sf-auto-dl-blocked': function (msg) {
      try {
        // ★ 2026-11-30：这条以前走词典规则，但规则写的是 `(.+?)：` —— 没有「（页面还在安全分析中）」
        //   这种插入语时，「已拦截自动下载」后面紧接「：」，`(.+?)` 至少要吃掉一个字符，整条规则
        //   压根匹配不上，于是最常见的那种情况**整句原样留中文**。改为生成时双语，不再依赖规则。
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        const fZh = nm ? ('「' + nm + '」') : '该文件';
        const fEn = nm ? ('“' + nm + '”') : 'this file';
        const isAnalysis = (msg.reason === 'analysis');
        toast(bilingual(
          '🛑 已拦截自动下载' + (isAnalysis ? '（页面还在安全分析中）' : '') + '：' + fZh
            + ' 可能不是由你的点击触发的。如确需下载，请回到页面手动点击一次。',
          '🛑 Automatic download blocked' + (isAnalysis ? ' (this page is still being analysed)' : '') + ': ' + fEn
            + ' was probably not triggered by your click. If you really need it, go back to the page and click once manually.'
        ));
      } catch (e) {}
    },

    /* ★ 2026-11-26（二）：高危下载在我们来得及暂停之前，就已被别的下载器（IDM / 迅雷 / NDM / FDM /
          BitComet / Ghost / ABDM）cancel + erase 接走了。后台此时**不挂确认条**，只告知一声 ——
          挂了也没用：条目已不在，「继续下载」只能按 URL 重放，会和下载器里那份撞成重复下载。 */
    'sf-dl-taken-over': function (msg) {
      try {
        // ★ 2026-11-27：区分「被下载器接走」和「已经下完了」——
        //   前者用户还有救（去下载器里取消），后者只能提示检查/删除。
        // ★ 2026-11-30：文件名是运行时插进来的，整句查不到词典，改为生成时双语。
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        const fZh = nm ? ('「' + nm + '」') : '该文件';
        const fEn = nm ? ('“' + nm + '”') : 'this file';
        if (msg.stage === 'complete') {
          toast(bilingual(
            '⚠️ ' + fZh + ' 已完成下载，扩展未能拦截。请自行检查，必要时删除。',
            '⚠️ ' + fEn + ' finished downloading and the extension could not stop it. Check it yourself and delete it if needed.'
          ));
        } else {
          toast(bilingual(
            '⚠️ ' + fZh + ' 未被拦截：请优先在下载器中取消；点击「继续下载」会重复下载相同的文件。',
            '⚠️ ' + fEn + ' was not blocked: cancel it in your download manager first; choosing “Resume” downloads the same file again.'
          ));
        }
      } catch (e) {}
    },

    /* ★ 2026-11-24：高危文件「暂停 + 询问」——后台已取消本次下载，这里挂非阻塞确认条。
          为什么不是 toast：toast 2.6s 就消失、也没法点；这个场景必须留出「继续下载」的出口，
          同时把来源域名与文件名摆明，让用户自己判断是不是页面在偷推安装包。 */
    'sf-exe-confirm': function (msg) {
      try {
        env.exeConfirm({ url: msg.url || '', host: msg.host || env.hostname(), filename: msg.filename || '', reason: msg.reason || 'guard', siteFirst: !!msg.siteFirst });
      } catch (e) {}
    },

    /* ★ 2026-11-23：判定为「用户意图」而放行 → 只告知、不拦截的轻提示（10s 自动关，可点「知道了」） */
    'sf-allow-note': function (msg) {
      try {
        env.allowNote({ host: msg.host || '', filename: msg.filename || '', reason: msg.reason || '' });
      } catch (e) {}
    },

    /* ★ 2026-11-22：分析期间被取消的下载不会自动恢复，明确告知用户要重新点击 */
    'sf-held-dropped': function (msg) {
      try {
        const n = Number(msg.count) || 0;
        toast('分析已完成，刚才被拦下的 ' + n + ' 个下载已取消，不会自动重试；如仍需下载请重新点击。');
      } catch (e) {}
    },

    /* ★ 2026-12-14：暂停确认条 30 秒到点后的结果（后台真的取消了，不是只收条）。
         三种结果要分开说：真取消了 / 其实已经下完了 / 被下载器接走了（后者只能提醒）。 */
    'sf-dl-timeout-cancelled': function (msg) {
      try {
        const nm = msg.filename ? String(msg.filename).slice(0, 80) : '';
        const fZh = nm ? ('「' + nm + '」') : '该下载';
        const fEn = nm ? ('“' + nm + '”') : 'The download';
        if (msg.stage === 'complete') {
          toast(bilingual(
            '⚠️ 30 秒内未选择，「' + (nm || '该文件') + '」其实已经下载完成，扩展未能取消。请自行检查，必要时删除。',
            '⚠️ No choice was made within 30 s, but ' + fEn + ' had already finished downloading and could not be cancelled. Check it yourself and delete it if needed.'
          ));
          return;
        }
        if (msg.stage && msg.stage !== 'cancelled') {
          toast(bilingual(
            '⚠️ 30 秒内未选择，但 ' + fZh + ' 未能取消（可能已被下载器接管）。请到下载器中检查并取消任务。',
            '⚠️ No choice was made within 30 s, but ' + fEn + ' could not be cancelled (a download manager may have taken it). Check and cancel it in your download manager.'
          ));
          return;
        }
        toast(bilingual(
          '⏱ 30 秒内未选择，已自动取消 ' + fZh + '（已计入拦截次数）。需要时请回到页面重新点击下载。',
          '⏱ No choice within 30 s, so ' + fEn + ' was cancelled automatically (counted as a block). Click download again on the page if you still need it.'
        ));
      } catch (e) {}
    },

    /* ★ 2026-11-26：分析期挂起方式改为「暂停」——
          safe → 后台 resume 同一条下载（不再新建请求），这里只做轻提示；
          timeout（判不出结论）→ 保持暂停，告诉用户可以去下载栏自行恢复或删除。 */
    'sf-held-resumed': function (msg) {
      try {
        const n = Number(msg.count) || 0;
        toast('安全检查通过，已继续刚才暂停的 ' + n + ' 个下载。');
      } catch (e) {}
    },

    'sf-held-timeout': function (msg) {
      try {
        const n = Number(msg.count) || 0;
        toast('安全检查未在预期时间内完成，' + n + ' 个下载仍处于暂停状态；可在浏览器下载栏手动恢复或删除。');
      } catch (e) {}
    },

    /* ★ 2026-11-20：后台跟随跳转端点后推回的「隐藏分发域」，已同时写入自动学习黑名单 */
    'sf-resolver-hit': function (msg) {
      try { toast('🔎 已识别隐藏分发域名：' + (msg.host || '') + '，已加入下载黑名单', true); } catch (e) {}
    },

    /* ★ 2026-11-24：危险页「按钮背后的载荷地址」静态嗅探结果 → 后台已写入下载黑名单，这里只告知。
          与解析器跟随的差异：这条完全不需要联网，地址本来就写在页面里（href / data-* / 内联脚本）。 */
    'sf-payload-learned': function (msg) {
      try {
        const hs = (msg.hosts || []).filter(Boolean).slice(0, 4);
        if (hs.length) {
          toast('🔎 已记录 ' + hs.length + ' 个分发域名：' + hs.join(bilingual('、', ', ')) + '（已加入下载黑名单）', true);
        }
      } catch (e) {}
    },

    /* ★ 2026-11-29（v1.16.16）：被拦下载的「入库」提示。
          路径是 cancelDownload → _dlLearn，发生在点击之后、下载项已建时（比嗅探晚，但会兜住
          「探测没启动 / 下载器接管导致 onCreated 不触发」的情况）。文案里点明「来自本次下载」，
          以免和上面两条「未点击就识别到」的提示混淆。 */
    'sf-dl-learned': function (msg) {
      try { toast('🔎 已记录分发域名：' + (msg.host || '') + '，已加入下载黑名单（来自本次下载）', true); } catch (e) {}
    },

    /* ★ 2026-11-22：云端名单同步完成 → 作废本页的旧名单副本，并挂一条「建议重判」横幅。
          为什么要在这里作废缓存：本页的 analyzer 名单集合是页面加载时灌进去的，
          只弹横幅不换名单的话，用户点「确认」也还是拿旧名单重判，等于白重判。
          注意这里只换名单、不自动重判 —— 重判会清掉本页现有的拦截/解锁状态，
          必须由用户显式点「确认（重判）」触发（自动重判的效果与代价见 README 讨论）。
          ★ 2026-11-22（四）：页面在后台时不再就地挂横幅 —— 只记下待处理，等它被真正
          看到（visibilitychange / focus）时再由 installCloudUpdateLazyWatch 消费。
          这样「打开了但没在看」的标签页不会产生任何横幅和重判负载。
          5.25 起「条数整理 + 页面在后台就先攒着」在 cloud-lists/watch.js 的 receive()，
          本模块只负责把消息转给它。 */
    'sf-cloud-lists-updated': function (msg) {
      env.cloudUpdate(msg);
    }
  };

  return {
    install: function () {
      runtime.onMessage.addListener(function (msg, sender, sendResponse) {
        if (!msg || typeof msg.type !== 'string') return;
        /* 必须 hasOwnProperty：`HANDLERS['constructor']` / `['__proto__']` 会命中原型链，
           前者是个函数（会被当处理函数调起来），后者是对象（调用即 TypeError）。
           页面脚本可以随便 postMessage，这不该变成一条可触发的异常路径。 */
        if (!Object.prototype.hasOwnProperty.call(HANDLERS, msg.type)) return;
        return HANDLERS[msg.type](msg, sendResponse, sender);
      });
    },
    // 测试用：把表暴露出来，才能断言「未知 type 不被吞、getStatus 一定回话」
    _handlers: HANDLERS
  };
}
