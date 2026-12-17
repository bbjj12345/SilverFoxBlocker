/**
 * 自动下载判定（原 background.js 的 checkAutoDownload 判定部分）
 *
 * 只回答一个问题：这条下载该「放行 / 拦截 / 暂停后询问 / 按授权放行」。
 * 不暂停、不取消、不发消息、不写统计、不打日志 —— 那些是编排层的动作。
 *
 * 为什么要单独拿出来：判定顺序本身就是规则（哪个优先级高于哪个）。以前它和
 *   暂停/发消息/记账交织在同一个函数里，改一条优先级要读 80 行、还要小心别把
 *   副作用顺序带歪。现在顺序是一张可单测的表，动作侧只剩 switch。
 *
 * 决策只吃「已经算好的事实」：调用方（编排层）负责从手势模型、授权模型、
 *   黑名单矩阵里取数。这样本文件零宿主、零状态、零 import sibling。
 */

/** 判决类型（同时也是编排层要执行的动作品类） */
export const AUTO_ACTION = {
  /** 不干预，交给后续链路 */
  SKIP: 'skip',
  /** 静默拦截：取消 + 擦除 + 告知页面 */
  BLOCK: 'block',
  /** 暂停 + 人工确认 */
  CONFIRM: 'confirm',
  /** 授权模型已放行：还要 markPass + 轻提示，但不是拦截 */
  AUTH_ALLOW: 'authAllow',
  /** 走到「要问授权模型」这一步了。授权判定有副作用（消费手势 / 落盘），
   *  必须由编排层真到这一步才调，所以这里先回报「需要」，由它算完再进来一次。 */
  NEED_AUTH: 'needAuth'
};

/**
 * @param {object} f 事实（全部由编排层算好）
 *   byExtensionOther  非本扩展的其它扩展发起（迅雷/IDM 之类，交给专门分支）
 *   highRisk          高危文件（exec / archive / cloud / blob 高危 mime）
 *   enabledGlobal     扩展总开关
 *   autoDownloadGuard 「自动下载拦截」开关
 *   analyzing         该标签页处于分析期
 *   strongGesture     窗口内存在强手势
 *   gesture           窗口内存在任意手势
 *   blProtected       载荷主机在「受保护域名」里（可信下载源 / 官方 / 用户白名单）
 *   hardBad           命中硬黑名单（交给主链路硬拦，这里不再问）
 *   siteKey           来源站键（空串 = 定位不到来源站）
 *   siteSeen          该来源站是否已确认过
 *   authVerdict       授权模型的判决 'allow' | 其它
 * @returns {{action:string, reason:string, siteKey:string}}
 */
export function judgeAutoDownload(f) {
  const siteKey = f.siteKey || '';

  // 其它扩展发起的下载归 onCreated 的专门分支处理，这里不抢判定（避免两条 UI 打架）
  if (f.byExtensionOther) return { action: AUTO_ACTION.SKIP, reason: 'ext-other', siteKey: siteKey };

  // ① 非高危文件：分析期仍「默认拒绝」，其余沿用旧规则
  if (!f.highRisk) {
    /* ★ 2026-12-15：低危静态资源（图片/音视频/字体）直接放行 —— 排在分析期之前。
       原因：右键「图片 → 另存为」是浏览器 UI 保存，从右键到落盘隔着系统保存对话框，
       一定超过手势窗口（4s / 1.5s），旧判据把它当「页面自己开始的静默下载」，
       于是壁纸/素材被反复拦、还计入「拦截下载」。
       assetSave 由编排层算（先排除 exec/archive/网盘等高危，再判扩展名/mime），
       本层只认事实，不自己判文件类型 —— 判定口径仍只有一处。
       旧代码（保留对照）：
         if (f.enabledGlobal && f.analyzing && !f.strongGesture) return BLOCK('analysis');
         if (!f.enabledGlobal || !f.autoDownloadGuard) return SKIP;
         if (!f.gesture && !f.blProtected) return BLOCK('auto'); */
    if (f.assetSave) return { action: AUTO_ACTION.SKIP, reason: 'asset', siteKey: siteKey };
    if (f.enabledGlobal && f.analyzing && !f.strongGesture) {
      return { action: AUTO_ACTION.BLOCK, reason: 'analysis', siteKey: siteKey };
    }
    if (!f.enabledGlobal || !f.autoDownloadGuard) {
      return { action: AUTO_ACTION.SKIP, reason: 'guard-off', siteKey: siteKey };
    }
    if (!f.gesture && !f.blProtected) {
      return { action: AUTO_ACTION.BLOCK, reason: 'auto', siteKey: siteKey };
    }
    return { action: AUTO_ACTION.SKIP, reason: 'gesture', siteKey: siteKey };
  }

  // ② 高危文件：没有白名单豁免。
  //   硬黑名单是「硬判定」，命中就直接交给主链路 cancelDownload，不弹「是否允许」——
  //   否则等于把是否放行木马的决定权交还给用户。
  if (f.hardBad) return { action: AUTO_ACTION.SKIP, reason: 'hard-bad', siteKey: siteKey };
  if (!f.enabledGlobal) return { action: AUTO_ACTION.SKIP, reason: 'disabled', siteKey: siteKey };
  // 增强开关关闭且不在分析期 → 不干预（保持老行为）
  if (!f.autoDownloadGuard && !f.analyzing) {
    return { action: AUTO_ACTION.SKIP, reason: 'guard-off', siteKey: siteKey };
  }

  // ②0 每站首次确认：优先级高于下面所有「用户意图」放行规则。
  //   ②～③ 证明的只是「用户点了页面上的某个东西」，而流氓站正是靠一个假的「下载」按钮
  //   骗取这次点击；一旦点了，后面的授权规则就会静默放行 —— 这是结构性缺口。
  //   所以某站第一次下载可执行文件时一律先暂停询问一次（与有没有手势无关），
  //   但仍排在硬黑名单之后：黑名单命中直接拦，不给「是否允许」的选择。
  if (siteKey && !f.siteSeen) {
    return {
      action: AUTO_ACTION.CONFIRM,
      reason: f.analyzing ? 'analysis' : 'siteFirst',
      siteKey: siteKey,
      // 首站确认在编排层要多打一条日志（reason 可能是 'analysis'，光看 reason 分不出来）
      siteFirst: true
    };
  }

  // 授权判定提到「分析期」之前统一做：否则「点了下载链接 → 跳感谢页 → 新页面开始下载」
  //   会在分析窗口内被无条件问一次，用户看到的就是「明明是手点的还被拦」。
  //   判定本身有副作用（消费手势 / 落盘 / 打日志），所以只有真走到这里才向编排层要。
  if (f.authVerdict === undefined) {
    return { action: AUTO_ACTION.NEED_AUTH, reason: 'need-auth', siteKey: siteKey };
  }
  if (f.authVerdict === 'allow') {
    return { action: AUTO_ACTION.AUTH_ALLOW, reason: 'auth-allow', siteKey: siteKey };
  }

  // 无授权：分析期立刻问（不再静默挂起等 11 秒），否则按「每页第一次下载」问
  return {
    action: AUTO_ACTION.CONFIRM,
    reason: f.analyzing ? 'analysis' : 'first',
    siteKey: siteKey
  };
}
