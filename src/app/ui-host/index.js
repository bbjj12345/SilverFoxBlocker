/*
 * src/app/ui-host/index.js —— ui/ 页面脚本与宿主之间的**端口面**（R-8）
 *
 * 为什么需要这一层，而不是让页面直接 `import * from platform/browser.js`：
 *   DEVELOP.md 4.6 / R-8 规定「ui/** 不得直接依赖 platform/**」。理由不是洁癖：
 *   platform 暴露的是宿主的**全量**能力（alarms / notifications / webNavigation / scripting …），
 *   页面一旦能摸到，某天就会有人在设置页里挂一个 alarms，从此「换浏览器要改哪儿」又没答案了。
 *   这里把「页面能看到哪几块能力」变成一条**显式清单** —— 加一块要改这一行，
 *   改的时候必须回答「这个页面真的需要它吗」。
 *
 * 它不做二次包装（返回值仍是同一对象引用）：
 *   包装会切断 lastError 的实时读取，也会让 onMessage 之类的 Event 对象失去原生语义。
 *   这一层只决定「暴露什么」，不改变「暴露出来的东西长什么样」。
 *
 * 装配在 src/entries/host.js（那里 import platform 并注入），产物 ui/host.js。
 * 删掉本目录 → host 入口编译失败，页面脚本一行不用改（它们只认这些名字）。
 */

export function createUiHost(env) {
  return {
    runtime: env.runtime,
    storage: env.storage,
    tabs: env.tabs,
    downloads: env.downloads,
    /**
     * 页面到处都在问「这次能不能用存储」：
     *   装在扩展里一定可以；把 ui/options.html 当普通网页打开（开发者预览）一定不行。
     * 统一在这里回答，省得每个页面各写一遍 typeof。
     * @param {'sync'|'local'|'session'} [area] 默认 sync
     */
    hasStorage: function (area) {
      return !!(env.storage && env.storage[area || 'sync']);
    }
  };
}
