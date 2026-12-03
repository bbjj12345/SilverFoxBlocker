/*
 * src/app/content/cloud-lists/index.js —— 云端名单的唯一出口（R-11）
 *
 * 两个东西，两件事：
 *   createCloudListStore —— 把云端四份名单灌进本页判定引擎，并记住「注入的是哪个版本」
 *   createCloudRevWatch  —— 「本页的名单旧了」什么时候告诉用户（后台推 / 切回前台自查）
 *
 * watch 拿 store 做**注入的参数**，不是 import —— 所以删掉 watch，store 一行不用改；
 * 删掉 store，watch 编译不过（它确实需要「名单版本」这个事实）。
 */
export { createCloudListStore } from './store.js';
export { createCloudRevWatch } from './watch.js';
