/*
 * src/domain/tabstate/index.js —— 会话状态域的纯逻辑出口（R-11）
 *
 * 只有算：两张表的形状与只读判定（shape）、六种状态转移（mutate）、
 *   「本次下载由哪张危险页发起」（source）。
 * 读写 storage.session 在 src/app/tabstate/store.js —— 那层只做「读—算—写 + 内存镜像」。
 *
 * 这一域是下载判定的事实来源：judgeSourceStage 的 dangerSrcHost / tainted 两个输入
 * 全部来自这里。搬走它之后，background.js 的下载链路只剩编排。
 */
export { normalizeState, isTainted } from './shape.js';
export {
  setDanger, markTainted, release, clearChain, dropTab, chainTo, dropIfHostChanged
} from './mutate.js';
export { sourceHostOf } from './source.js';
