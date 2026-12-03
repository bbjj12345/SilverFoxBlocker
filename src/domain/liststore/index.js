/*
 * src/domain/liststore/index.js —— 自定义名单存储层的唯一对外入口
 *
 * 内部只有两个文件：keys.js（三个键 + 镜像阈值）与 policy.js（local 优先 / sync 回落 / 镜像策略）。
 * 外部一律从这里 import，看不到内部实现文件。
 */
export { LIST_KEYS, MIRROR_MAX } from './keys.js';
export { createListStore } from './policy.js';
