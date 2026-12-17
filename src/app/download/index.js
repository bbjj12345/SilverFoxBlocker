/*
 * src/app/download/index.js —— 拦截「动作」的唯一对外出口（R-11）
 *
 * 这里只有「动手」的东西：取消、暂停、擦除、发提示、记账、统计。
 *   「该不该拦」全在 src/domain/download/ 的判决函数里，两批模块彼此零 import。
 *
 * 九个工厂，**彼此零 import**，全部靠注入端口组合：
 *   stat     统计 +1（不知道谁在拦）
 *   notify   页内消息（不知道为什么要发）
 *   erase    取消 + 延迟擦除（不知道拦的是什么）
 *   pause    暂停 / 继续（不知道谁按的暂停；兜底取消靠注入的 cancelAndErase）
 *   block    静默拦截      = erase + notify + stat
 *   confirm  暂停后询问    = pause + 待确认队列 + notify + stat
 *   cancel   取消并告知    = learn + cancel + 真实拦截判定 + stat + notify
 *   allowNote 放行轻提示    = notify（带「page 不弹」这条抑制规则）
 *   intake   事实采集        把「要判什么」翻译成「读哪几份事实」（输入表在文件顶部）
 *   onCreated 判定链编排     按固定顺序问 7+7 道闸，命中哪道就执行哪个动作（5.14）
 *   allowedBook 放行记账      10 分钟 TTL 的「这条下载刚被放行过」（5.19，内存 Map）
 *   authStore   授权持久化    auth + gesture 模型 ↔ storage.session，120ms 防抖（5.19）
 *   siteFirstStore 首站确认   站点键登记表 ↔ storage.local，300ms 防抖（5.19）
 *
 * 删掉任意一个，其余模块的代码一行不用改 —— 这是 MoFI 的判据。
 * 本文件不读 self / window / chrome，宿主能力全部由调用方注入（R-2a 精神，app 层同样适用）。
 */
export { createBlockStat } from './stat.js';
export { createDlNotifier } from './notify.js';
export { createEraser } from './erase.js';
export { createPauser } from './pause.js';
export { createAutoBlocker } from './block.js';
export { createConfirmFlow } from './confirm.js';
export { createCanceller } from './cancel.js';
export { createAllowNotifier } from './allow-note.js';
export { createIntake, MAIN_FACTS, SOURCE_FACTS, factKeys } from './intake.js';
export { createOnCreatedHandler } from './on-created.js';
export { createAllowedBook } from './allowed.js';
export { createAuthStore } from './auth-store.js';
export { createSiteFirstStore } from './site-first-store.js';
/* 2026-12-14：暂停待确认的 30 秒期限（记录 → 到期由 expire 收尾）。
   两者彼此零 import：hold-deadline 只记时刻，expire 只按 id 动手。 */
export { createHoldDeadlines } from './hold-deadline.js';
export { createExpireFlow } from './expire.js';
/* 2026-12-15：非高危下载的本地诊断（字段快照 + 判决），只读不干预拦截链。 */
export { createSaveProbe } from './save-probe.js';
