/*
 * src/app/gesture/beacon.js —— 手势信标（后台自动下载拦截的「用户意图」依据）
 *
 * 原来它是 content.js 里紧贴文件末尾的一段（let _gestureSentAt + _gesturePayload + installGestureBeacon）。
 * 5.21 整块搬出来：登录行为、节流窗口、强/弱手势的判定顺序都逐行照抄，
 * 只把「宿主」换成注入的端口 —— 于是它可以脱离扩展在 Node 里直接跑。
 *
 * 为什么这块能先搬：
 *   它只有**一个**内部状态（上次发送时间），不读主流程的任何标志位
 *   （dangerActive / analyzing / unblocked 一概不碰），也不改页面。
 *   删掉它，拦截链路只是少了「用户点过哪里」这一条旁证，判定与 UI 一行不用改。
 *
 * 端口（全部显式传入，模块不 import 任何东西）：
 *   win / doc / loc  —— 浏览器对象（Node 里传假对象）
 *   now()            —— 时钟（差分测试要钉死时间）
 *   isDownloadEntry(el) —— 「这个元素像不像下载入口」的判定。
 *       刻意**注入**而不是自己写一份：手势判定与拦截判定必须用同一套判据，
 *       否则会出现「点了下载按钮，界面判它是下载入口（灰掉），信标却说不是（弱手势）」，
 *       后台就不会为这次下载背书 —— 表现为「明明点了下载还是被多问一次」。
 *       它由编排层传入，所以删掉本模块时那个函数一行不改。
 *   send(payload)    —— 发消息（编排层负责吞 lastError）
 */
export function createGestureBeacon(env) {
  const win = env.win;
  const doc = env.doc;
  const loc = env.loc;
  const now = env.now;
  const isDownloadEntry = env.isDownloadEntry;
  const send = env.send;

  // 强手势选择器：链接 / 按钮 / role=button / download / 提交按钮
  //   'a[href], button, [role="button"], [download], input[type="submit"], input[type="button"]'
  const STRONG_SEL = 'a[href], button, [role="button"], [download], input[type="submit"], input[type="button"]';

  // 节流窗口：300ms 内的第二次手势不再上报（pointerdown 与 click 会成对触发）
  const THROTTLE_MS = 300;

  // 上次发送时间。**只有**这一个状态，且不对外暴露。
  let sentAt = 0;

  /**
   * 把一次原生事件翻译成信标消息。
   *
   * 强度语义（后台只认 strong 为高危下载背书）：
   *   strong —— 点在下载入口上（链接 / 按钮 / 下载按钮容器 / 键盘在焦点入口上回车），
   *             附带该链接的绝对 URL、主机名、文件名，以及「这次像不像下载」的标记；
   *   weak   —— 其它一切（点空白处、普通按键、滚页面时顺手点的非链接区域）。
   */
  function payloadOf(ev) {
    // ★ 必须是 let：下面识别到「点在链接/按钮上」时要把它整体换成 strong。
    //   （曾误写成 const，结果赋值抛 TypeError 被 catch 吞掉，所有强手势被静默降级为弱手势。）
    let payload = { type: 'sf-gesture', strength: 'weak' };
    try {
      let el = null;
      const t = ev && ev.target;
      if (ev && ev.type === 'keydown') {
        // 键盘：以当前焦点元素为准（在链接/按钮上按回车=强），否则算弱
        const ae = doc.activeElement;
        if (ae && ae.closest) el = ae.closest(STRONG_SEL);
      } else if (t && t.closest) {
        el = t.closest(STRONG_SEL);
        // ★ 很多正规站的下载按钮是 <div class="btn-download"> / <span> 而不是 <a>/<button>，
        //   只认标签会把它们判成弱手势、导致高危文件被多问一次。这里复用页面上已有的
        //   isDownloadEntry()（包含「下载」文案、download 类名、文件后缀链接等判据），
        //   向上最多找 4 层，命中就按强手势处理。注意：只提高「点对了地方」的识别率，
        //   不给「滚页面 / 点空白」开口子。
        if (!el) {
          let n = t, hop = 0;
          while (n && hop < 4) {
            try { if (n !== doc.body && isDownloadEntry(n)) { el = n; break; } } catch (e) {}
            n = n.parentElement; hop++;
          }
        }
      }
      if (!el) return payload;
      let href = '';
      try { href = el.getAttribute('href') || el.getAttribute('data-href') || ''; } catch (e) {}
      // 容器型入口（div/span）本身没有 href：向上/向下找一层真正的链接
      if (!href) {
        try {
          const near = (el.closest && el.closest('a[href]')) || (el.querySelector && el.querySelector('a[href]'));
          if (near) href = near.getAttribute('href') || '';
        } catch (e) {}
      }
      let abs = '', host = '', file = '';
      if (href && !/^\s*(javascript:|#)/i.test(href)) {
        try {
          const u = new URL(href, loc.href);
          abs = u.href;
          host = String(u.hostname || '').toLowerCase();
          const seg = u.pathname.split('/');
          file = String(seg[seg.length - 1] || '').toLowerCase();
        } catch (e) {}
      }
      // ★ 2026-11-23：给一个「这次点的是不是下载入口」的标记（download 属性 / 文件后缀 /
      //   isDownloadEntry 判据）。后台只在带这个标记时，才把「点击后发生的跳转」当作
      //   「用户点下载 → 跳感谢页 → 新页面自动开始下载」的意图依据；普通链接点击不算。
      let isDl = false;
      try {
        if (el.hasAttribute && el.hasAttribute('download')) isDl = true;
        if (!isDl && href && /\.(exe|msi|zip|rar|7z|dmg|pkg|apk|tar|gz)([?#]|$)/i.test(href)) isDl = true;
        if (!isDl && typeof isDownloadEntry === 'function' && isDownloadEntry(el)) isDl = true;
        if (!isDl && el.textContent && /下载|download/i.test(String(el.textContent).slice(0, 40))) isDl = true;
      } catch (e) {}
      payload = { type: 'sf-gesture', strength: 'strong', url: abs, host: host, file: file, origin: String(loc.origin || ''), dl: isDl };
    } catch (e) {}
    return payload;
  }

  /** 装三个捕获阶段的监听（pointerdown / click / keydown）。可重复调用，浏览器会去重同名同引用。 */
  function install() {
    const ping = function (ev) {
      // ★ 只认「真实用户产生」的事件（isTrusted）。页面脚本自己 a.click() / dispatchEvent
      //   合成的事件也会冒泡到这里，如果算作手势，流氓站只要先伪造一次点击就能给自己的
      //   静默下载"背书"（注意：这不会骗过浏览器，isTrusted 恒为 false）。
      if (ev && ev.isTrusted === false) return;
      const t = now();
      if (t - sentAt < THROTTLE_MS) return;
      sentAt = t;
      try {
        const payload = payloadOf(ev);
        // click 之后再补一条"强"上报：pointerdown 时某些站的链接还没就位（懒加载/AJAX 换 href），
        // 而 click 时 href 已是最终值，能提高「同文件」匹配率；节流会自然合并高频点击。
        send(payload);
      } catch (e) {}
    };
    try { win.addEventListener('pointerdown', ping, true); } catch (e) {}
    try { win.addEventListener('click', ping, true); } catch (e) {}
    try {
      win.addEventListener('keydown', function (e) {
        if (e && (e.key === 'Enter' || e.key === ' ')) ping(e);
      }, true);
    } catch (e) {}
  }

  return {
    install: install,
    // 只给测试用：差分要逐字段比 payload，而不是只看「发了没发」
    _payloadOf: payloadOf,
    _reset: function () { sentAt = 0; },
    STRONG_SEL: STRONG_SEL,
    THROTTLE_MS: THROTTLE_MS
  };
}
