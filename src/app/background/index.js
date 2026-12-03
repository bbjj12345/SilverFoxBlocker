/*
 * src/app/background/index.js —— 后台编排层的唯一对外出口（R-11）
 *
 * 两个能力彼此不 import：
 *   msg-schema.js 只是常量表；router.js 只认「type -> handler」的映射。
 *   谁该注册哪些 handler、PF.runtime.addListener 怎么调，都是 background.js（编排者）的事。
 */
export {
  INBOUND, OUTBOUND, ALL, BY_TYPE, INBOUND_TYPES, OUTBOUND_TYPES,
  HANDLERS, BY_HANDLER
} from './msg-schema.js';
export { createMessageRouter, createDebouncedBroadcast } from './router.js';
