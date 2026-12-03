/*
 * src/app/content/dl-entry/identify.js —— 「这个元素是不是下载入口」的判定
 *
 * 从 content/main.js 搬出来的识别族：URL 判定、元素文案、扩展自身 UI 识别、
 * 入口判定、向上找入口、从入口抠出下载地址。
 *
 * **零副作用**：只读 DOM，不改任何东西。所以它可以被单独测，也能被别处复用
 * （手势信标就是它的消费者之一：那边判「点的是不是下载入口」，必须与本模块同一套判据，
 *  否则会出现「界面把按钮灰了（认作入口），信标却说是弱手势」，后台就不给这次下载背书）。
 *
 * 端口（零 import）：
 *   loc              location（解析相对 URL）
 *   classifyLink(u)  链接分类（SF.classifyLink）：exec / archive / cloud / download / other
 *   isFullLockdown() 是否处于「全面锁定」（高置信木马信号命中：所有交互型入口都算投递点）
 */
export function createIdentify(env) {
  const loc = env.loc;
  const classifyLink = env.classifyLink || function () { return ''; };
  const isFullLockdown = env.isFullLockdown || function () { return false; };

  // 「这看起来像下载按钮」的文案词。注意：只用于**判定入口**，不用于判定危险。
  const DOWNLOAD_TEXT = ['下载', '立即下载', '高速下载', '普通下载', '安全下载', '官方下载',
    '客户端', 'windows', 'win', 'macos', 'mac', 'linux', 'ubuntu', '安卓', 'android', 'ios', 'iphone',
    '安装包', '安装程序', 'pc版', '电脑版', '桌面版', '企业版', '个人版', '点击下载'];
  const DOWNLOAD_ATTRS = ['data-url', 'data-href', 'data-download', 'data-link', 'data-src', 'data-file', 'download'];

  function isDownloadUrl(url) {
    if (!url || typeof url !== 'string') return false;
    const u = url.toLowerCase();
    if (u.startsWith('blob:')) return true;
    if (u.startsWith('data:') && /base64/.test(u) && u.length > 500) return true;
    const t = classifyLink(url);
    return t === 'exec' || t === 'cloud' || t === 'download' || t === 'archive';
  }

  function elementText(el) {
    let s = '';
    try {
      s += (el.innerText || el.textContent || '') + ' ';
      s += (el.getAttribute('title') || '') + ' ';
      s += (el.getAttribute('aria-label') || '') + ' ';
      s += (el.getAttribute('alt') || '') + ' ';
      s += (el.getAttribute('placeholder') || '');
    } catch (e) {}
    return s.toLowerCase();
  }

  /*
   * 扩展自身 UI 的类名。**不能**用 el.closest('.sf-overlay,...')：
   *   页面可以改写 Element.prototype.closest 让它返回 null —— 此时下面的 isDownloadEntry
   *   会把扩展浮层里的「离开此网站 / 继续访问」按钮当成"页面上的下载入口"→ 灰化 + 拦截点击
   *   （neutralize 还会设 pointer-events:none）⇒ 表现为「拦截弹窗的按钮点了没反应，
   *   甚至又弹出一个下载拦截窗」。改为自行沿 parentElement 上溯并直接比对 class。
   *
   * 横幅体系（情报 / 本地名单 / 云端更新）也要在内：危险页 fullLockdown 生效时
   * isDownloadEntry 对任何 <button> 一律返回 true，横幅里的「确认（重判）」「知道了」「详情」
   * 会被当成下载入口灰化，并在点击时被 globalClickGuard 拦成「下载已被拦截」。
   */
  const SF_UI_CLASSES = [
    'sf-overlay', 'sf-banner', 'sf-hint', 'sf-toast', 'sf-fallback', 'sf-analyzing',
    'sf-intel-stack', 'sf-intel-banner', 'sf-ib-text', 'sf-ib-sub', 'sf-ib-tip',
    'sf-ib-close', 'sf-ib-primary', 'sf-ib-detail-btn', 'sf-ib-detail', 'sf-ib-detail-row',
    'sf-cloud-updated'
  ];

  function isSfUiElement(el) {
    let cur = el, guard = 0;
    while (cur && cur.nodeType === 1 && guard++ < 64) {
      // ① 显式标记：扩展自己创建的容器/横幅都会带 data-sf-ui="1"（最可靠，不受类名改名影响）
      try {
        if (cur.getAttribute && cur.getAttribute('data-sf-ui') === '1') return true;
      } catch (e) {}
      // ② 类名匹配：老元素（改版前创建、尚未打标记的浮层/提示条）与横幅内部子元素走这条。
      //   刻意**不按 id 前缀判断** —— 页面自己可以写 id="sfXxx" 来骗过守卫、绕过下载拦截。
      let cls = '';
      try {
        const cn = cur.className;
        cls = (cn && cn.baseVal !== undefined) ? String(cn.baseVal) : String(cn || '');
      } catch (e) { cls = ''; }
      cls = cls.toLowerCase();
      if (cls) {
        const parts = cls.split(/\s+/);
        for (let i = 0; i < SF_UI_CLASSES.length; i++) {
          if (parts.indexOf(SF_UI_CLASSES[i]) !== -1) return true;
        }
      }
      cur = cur.parentElement;
    }
    return false;
  }

  /** 判断单个元素是否像下载入口（div/button/a/img 等） */
  function isDownloadEntry(el) {
    if (!el || el.nodeType !== 1) return false;
    // 排除扩展自身的浮层/横幅/提示（其 class 含 card/btn 等易误判词，且文本含"下载"）
    if (isSfUiElement(el)) return false;
    // 全面锁定：高置信木马信号（仿冒站 / NOAH / 运行时取链投递 / 自跳转下载页）命中时，
    // 页面上所有「交互型入口」都视作木马投递点 —— 攻击者可把下载木马的按钮伪装成
    // 「开始对话」「API 开放平台」等官网正常功能名，不再要求文字含「下载」。
    // 覆盖：button 标签 / 非导航锚点(a href=javascript:#) / role=button|link / 带 CTA 类 / 带 onclick。
    // 真实导航 a（指向官网/首页的 http(s) 链接）不强制锁定，避免把整页正常链接全灰掉；
    // 良性误判页因 navBlock=false → fullLockdown=false，此分支不触发，不误伤。
    if (isFullLockdown()) {
      const tag = el.tagName;
      const href = (el.getAttribute && el.getAttribute('href')) || '';
      const role = el.getAttribute && el.getAttribute('role');
      const cls = String(el.className || '').toLowerCase();
      const hasOnclick = el.hasAttribute && (el.hasAttribute('onclick') || typeof el.onclick === 'function');
      if (tag === 'BUTTON') return true;
      if (tag === 'A') {
        // 非导航锚点（javascript:/#）→ 锁定；真实 http(s) 导航链接 → 不锁定
        if (/^(javascript:|#)/i.test(href)) return true;
        return false;
      }
      if (role === 'button' || role === 'link') return true;
      if (hasOnclick) return true;
      if (/btn|button|cta|card-link|card|nav-link|nav-btn|download|down|client|item|primary|secondary/i.test(cls)) return true;
      return false;
    }
    if (el.tagName === 'A' && el.hasAttribute('href')) {
      const href = el.getAttribute('href') || '';
      // 真实导航链接：按下载 URL 特征判定
      if (!/^(javascript:|#|mailto:|tel:)/i.test(href)) return isDownloadUrl(href);
      // 非导航锚点（如深狐 NOAH 的 <a href="javascript:void(0)" data-download>）：
      // 退化到下方「形态判定」——命中下载词/类/属性即视为下载入口，必须禁用其点击
    }
    const text = elementText(el);
    if (!DOWNLOAD_TEXT.some((k) => text.indexOf(k) !== -1)) return false;
    // 命中下载文本后，再判断它是否可点击或者是下载链接容器
    const tag = el.tagName;
    const role = el.getAttribute('role');
    const cls = String(el.className || '').toLowerCase();
    const id = String(el.id || '').toLowerCase();
    const hasOnclick = el.hasAttribute('onclick') || typeof el.onclick === 'function';
    const dataUrl = DOWNLOAD_ATTRS.map((a) => el.getAttribute(a)).filter(Boolean).join(' ');
    const isClickableTag = tag === 'BUTTON' || tag === 'A' || tag === 'INPUT' ||
                           role === 'button' || role === 'link' || el.hasAttribute('tabindex') ||
                           /btn|button|download|down|client|card|item/i.test(cls + ' ' + id) ||
                           hasOnclick || dataUrl;
    if (!isClickableTag) return false;
    return isDownloadUrl(dataUrl) || true;
  }

  /** 向上找下载入口祖先（最多 5 层） */
  function findDownloadAncestor(el) {
    let cur = el && el.parentElement;
    for (let i = 0; cur && i < 6; i++) {
      if (isDownloadEntry(cur)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  /**
   * 从下载入口元素提取「将要下载的文件 URL」，供「仍要下载」时登记进后台放行名单。
   * 入口可能是 <a href>、<img src>、带 data-url/data-href/data-download 的按钮，
   * 或是包着 <a> 的容器 div。相对路径按当前页解析为绝对 URL；只认 http(s)/data:/blob:，
   * 提取不到（如纯 JS 触发下载）返回 ''，由后台退化为「临时放行本标签」兜底。
   */
  function getEntryDownloadUrl(el) {
    if (!el || !el.getAttribute) return '';
    function resolve(raw) {
      if (!raw) return '';
      raw = String(raw).trim();
      if (!raw || /^(javascript:|#|mailto:|tel:)/i.test(raw)) return '';
      let abs = null;
      try { abs = new URL(raw, loc.href).href; } catch (e) { abs = null; }
      if (abs && /^https?:|^data:|^blob:/i.test(abs)) return abs;
      return '';
    }
    // ★ neutralize() 会把 <a> 的 href 摘下来存进 data-sf-original-href，
    //   因此这里必须认这个属性，否则「仍要下载」拿到的 URL 永远是空串 → 后台只能临时放行、
    //   前端却没有任何东西可重放，表现就是「点了没反应」。
    const attrs = ['href', 'src', 'data-href', 'data-url', 'data-download', 'data-link', 'data-src', 'data-sf-original-href'];
    for (let i = 0; i < attrs.length; i++) {
      const v = resolve(el.getAttribute(attrs[i]));
      if (v) return v;
    }
    // dataset 兜底（属性名在 DOM 里是 data-sf-original-href，dataset 写法是 sfOriginalHref）
    try {
      if (el.dataset && el.dataset.sfOriginalHref) {
        const v = resolve(el.dataset.sfOriginalHref);
        if (v) return v;
      }
    } catch (e) {}
    // 入口为容器（如带「下载」文字的 div）时，真实 URL 常在子元素 <a> 上
    try {
      if (el.querySelector) {
        const a = el.querySelector('a[href], a[data-sf-original-href]');
        if (a) {
          const v = resolve(a.getAttribute('href')) ||
                    resolve(a.dataset && a.dataset.sfOriginalHref) ||
                    resolve(a.getAttribute('data-sf-original-href'));
          if (v) return v;
        }
      }
    } catch (e) {}
    return '';
  }

  return {
    DOWNLOAD_TEXT: DOWNLOAD_TEXT,
    DOWNLOAD_ATTRS: DOWNLOAD_ATTRS,
    SF_UI_CLASSES: SF_UI_CLASSES,
    isDownloadUrl: isDownloadUrl,
    elementText: elementText,
    isSfUiElement: isSfUiElement,
    isDownloadEntry: isDownloadEntry,
    findDownloadAncestor: findDownloadAncestor,
    getEntryDownloadUrl: getEntryDownloadUrl
  };
}
