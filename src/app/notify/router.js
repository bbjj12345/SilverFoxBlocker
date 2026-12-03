/*
 * src/app/notify/router.js —— 通知事件 → 前缀路由（5.4 通知域）
 *
 * 下沉前 background.js 挂了 3 个通知监听器：
 *   notifications.onClicked      ×1（全部 nid 都塞给 sfUpdateNotifyOpen，由它自己过滤前缀）
 *   notifications.onButtonClicked ×2（一个认 sf-exe-，一个认 sf-upd- 且只看 btnIndex 0）
 * 两个监听器抢同一个事件、各自 if 过滤，加一类通知就要再挂一个 —— 与 5.2 合并前的
 * 三个 onMessage 是同一个毛病。
 *
 * 现在每个事件只有一个监听器，前缀 → 处理器的映射由编排层注册。
 * 本模块不认识任何具体前缀的含义（'sf-exe-' 是下载还是更新它一概不知），
 * 只做「按注册顺序找第一个前缀匹配」。
 *
 * 语义保持：未匹配 = 什么都不做（原实现里 sf-exe- 通知点主体就是没反应）；
 * 处理器抛错不吞（由处理器自己兜，因为各处理器的失败语义不同）。
 */
export function createNotificationRouter() {
  const clickedRules = [];
  const buttonRules = [];

  function add(rules, prefix, handler, evName) {
    if (!prefix || typeof prefix !== 'string') throw new Error('notification prefix must be a non-empty string');
    if (typeof handler !== 'function') throw new Error('notification handler must be a function: ' + prefix);
    for (let i = 0; i < rules.length; i++) {
      if (rules[i].prefix === prefix) throw new Error(evName + ' prefix already routed: ' + prefix);
    }
    rules.push({ prefix: prefix, handler: handler });
  }

  /** 点通知主体。 */
  function onClicked(prefix, handler) { add(clickedRules, prefix, handler, 'onClicked'); }
  /** 点通知按钮（handler 收到 (nid, btnIndex)，按钮序号语义由处理器决定）。 */
  function onButton(prefix, handler) { add(buttonRules, prefix, handler, 'onButtonClicked'); }

  function route(rules, nid, btnIndex) {
    if (typeof nid !== 'string' || !nid) return false;
    for (let i = 0; i < rules.length; i++) {
      if (nid.indexOf(rules[i].prefix) === 0) {
        rules[i].handler(nid, btnIndex);
        return true;
      }
    }
    return false;
  }

  function clicked(nid) { return route(clickedRules, nid, undefined); }
  function button(nid, btnIndex) { return route(buttonRules, nid, btnIndex); }

  /** 供结构护栏测试：已注册的前缀（不含处理器）。 */
  function routes() {
    return {
      clicked: clickedRules.map(function (r) { return r.prefix; }),
      button: buttonRules.map(function (r) { return r.prefix; })
    };
  }

  return { onClicked: onClicked, onButton: onButton, clicked: clicked, button: button, routes: routes };
}
