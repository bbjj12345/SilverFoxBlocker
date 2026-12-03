/*
 * src/app/gesture/index.js —— 手势信标的唯一对外出口（R-11）
 *
 * 一个工厂：createGestureBeacon(env) → { install, _payloadOf, ... }。
 * 删掉这个目录，content.js 里只是少一次 install() 调用 —— 拦截判定一行不用改。
 */
export { createGestureBeacon } from './beacon.js';
