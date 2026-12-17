/*
 * src/domain/download/index.js —— 下载判定域的唯一对外出口（R-11）
 *
 * 三个模型彼此**零 import**：gesture 管「点没点、点了什么」，auth 管「这次下载有没有
 * 人工意图」，site 管「这个站第一次下 exe 问没问过」。三者只在编排层被串起来：
 *   orchestrator: gesture.note() → site.isSeen() → auth.decide({gestures: gesture.list()})
 *                 → gesture.consume(consumeIndex) → site.mark() / auth.setPending()
 * 删掉任意一个，另两个一行不改（只少一行编排调用）—— 这就是 MoFI 的判据。
 *
 * 这层不读 self / window / storage，也不写日志（R-1 / R-2a）：所有宿主交互在
 * src/app/background/ 与 background.js 里，全部通过参数注入。
 */
import { createGestureModel } from './gesture.js';
import { createAuthModel } from './auth-model.js';
import { createSiteRegistry } from './site-first.js';
import { createAnalysisGate } from './analysis-gate.js';
import { hostOf, originOfUrl, fileOfUrl, isLowRiskAsset } from './url.js';
import { judgeAutoDownload, AUTO_ACTION } from './auto-guard.js';
import { judgeMainDownload, judgeSourceStage, MAIN_ACTION } from './main-guard.js';
import {
  STRONG_MATCH_MS, STRONG_RECENT_MS, STRONG_MAX,
  GESTURE_FRESH_MS, GESTURE_ANALYSIS_MS,
  AUTH_GESTURE_TTL_MS, NAV_INTENT_MS, GRACE_MS, GRACE_MAX,
  GESTURE_KEEP_MS, GRANT_KEEP_MS, PENDING_KEEP_MS, AUTH_PASS_TTL_MS,
  SITE_FIRST_MAX, SITE_FIRST_TTL
} from './limits.js';

/**
 * 装配三个模型。now 由调用方注入，测试里可以把时间冻住跑完整时序。
 * @param {{ now?: () => number }} [opts]
 */
export function createDownloadPolicy(opts) {
  const o = opts || {};
  return {
    gesture: createGestureModel(o),
    auth: createAuthModel(o),
    site: createSiteRegistry(o)
  };
}

// 4.2 补齐：闸门状态机工厂。它与上面三个模型零 import，只是并列导出，
// 由编排层 background.js 单独装配（状态对象与副作用仍留在编排层）。
export { createAnalysisGate };
export { hostOf, originOfUrl, fileOfUrl, isLowRiskAsset };

// 5.6：拦截「决策」与「动作」拆开。这两个模块只产判决（放行/拦截/询问 + 理由），
//   暂停、取消、发消息、记账、统计全部留在编排层 —— 删掉它们，动作侧只是少一次调用。
export { judgeAutoDownload, judgeMainDownload, judgeSourceStage, AUTO_ACTION, MAIN_ACTION };
export {
  STRONG_MATCH_MS, STRONG_RECENT_MS, STRONG_MAX,
  GESTURE_FRESH_MS, GESTURE_ANALYSIS_MS,
  AUTH_GESTURE_TTL_MS, NAV_INTENT_MS, GRACE_MS, GRACE_MAX,
  GESTURE_KEEP_MS, GRANT_KEEP_MS, PENDING_KEEP_MS, AUTH_PASS_TTL_MS,
  SITE_FIRST_MAX, SITE_FIRST_TTL
};
