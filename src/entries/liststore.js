/*
 * src/entries/liststore.js —— 自定义名单存储层的唯一入口（兼容壳）
 *
 * 职责只有一行装配：把 platform 层的两个存储端口交给领域层的策略。
 * 领域层因此零 chrome.*（R-2a），也就能在 Node 里用两个假端口跑完整差分。
 *
 * 对外契约一字未变：window.SFListStore / self.SFListStore / module.exports，
 * 键仍是 KEYS / isListKey / read / write —— background.js、content.js、options.js 一行都不用改。
 * 全局挂载在 build/build.mjs 的 footer 里，源码不写 window.*（R-7）。
 */
import { createListStore } from '../domain/liststore/index.js';
import { localTier, syncTier } from '../platform/storage.js';

export const API = createListStore({ local: localTier(), sync: syncTier() });
