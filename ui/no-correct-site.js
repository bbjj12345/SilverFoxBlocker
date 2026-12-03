/* no-correct-site.js —— 说明页的交互（无内联脚本：extension_pages 的 CSP 只允许 'self'）
 *
 * 旧（2026-11-12）只做三件事：回显被拦主机名、返回上一页、打开反馈页。
 * 页面文案是固定的「没有已收录的正确域名」，因为那时「访问正确的页面」按钮
 * 命中官网就直接跳转，只有查不到时才会走到这里。
 *
 * ★ 2026-11-18：按钮改成**无条件**打开本页，于是本页要承担「列出官方入口」的职责：
 *   1) 回显被拦主机名（截断到 80 字符，防超长注入）；
 *   2) 读 storage.local 的 sfCloudCorrect（云端补录）注入解析器 —— 与内容脚本走同一份数据；
 *   3) 调 analyzer.resolveCorrectSite(host) 拿到**站点列表**（多官网 / 链接级官网都支持）：
 *        有站点 → 标题改成「XX 的官方页面」，逐条列出（自定义文案优先，否则自动编号）；
 *        没站点 → 保持「没有已收录」的原文案，并给出反馈入口；
 *   4) 「返回上一页」：优先关掉本标签页，关不掉再 history.back()；
 *   5) 「向作者发送反馈」：打开设置页并跳到「关于」（反馈卡就在那一屏）。
 *
 * 全部用 DOM API 构建，不用 innerHTML：文案与地址来自数据文件，绝不能让它们变成标签。
 */
/* 5.16：本页改成 ESM（R-7：不再读 window.SFI18N）。 */
import { SFI18N } from './i18n.js';
/* 5.27：宿主调用统一经平台层产物 ui/host.js（R-2b）。 */
import * as PF from './host.js';
/* 5.29：语言代号归一（zh/en → zh_CN/en_US）只有一份实现。 */
import { isEnglish } from './lang.js';

(function () {
  'use strict';

  // ==========================================================================
  // 旧实现（2026-11-12）：保留不动，仅停用。
  //   停用原因：固定文案假设「走到这里 = 没有收录」，而新流程下这里是主路径。
  //   用 if (false) 而不是块注释，是因为原代码里本来就有块注释，套起来会截断。
  // ==========================================================================
  if (false) {
  (function () {
    'use strict';

    function $(id) { return document.getElementById(id); }

    // ---- 1) 回显被拦站点 ----
    try {
      const q = new URLSearchParams(location.search || '');
      let host = String(q.get('host') || '').trim();
      // 只保留主机名字符集，去掉任何可能被塞进来的标签/换行
      host = host.replace(/[^a-z0-9.\-:\u4e00-\u9fa5]/gi, '');
      if (host.length > 80) host = host.slice(0, 80) + '…';
      if (host) {
        const name = $('hostName');
        const line = $('hostLine');
        if (name && line) {
          name.textContent = host;
          line.hidden = false;
        }
      }
    } catch (e) { /* 参数异常时只是不显示这一行 */ }

    // ---- 2) 返回上一页 ----
    try {
      const back = $('backBtn');
      if (back) {
        back.addEventListener('click', function () {
          // 本页通常由 PF.tabs.create 打开，history 里可能没有上一页；
          // 先试 window.close()，被拒绝（非脚本打开的标签）再退回 history.back()。
          try { window.close(); } catch (e) {}
          setTimeout(function () {
            try {
              if (history.length > 1) history.back();
              else location.replace('about:blank');
            } catch (e) { try { location.replace('about:blank'); } catch (e2) {} }
          }, 120);
        });
      }
    } catch (e) {}

    // ---- 3) 打开设置页的反馈区 ----
    try {
      const fb = $('fbBtn');
      if (fb) {
        fb.addEventListener('click', function () {
          const url = PF.runtime.getURL('ui/options.html') + '#sec=about';
          try {
            PF.tabs.create({ url: url, active: true }, function () { void PF.runtime.lastError; });
          } catch (e) {
            try { location.href = url; } catch (e2) {}
          }
        });
      }
    } catch (e) {}
  })();
  }

  // ==========================================================================
  // 新实现（2026-11-18）
  // ==========================================================================

  function $(id) { return document.getElementById(id); }

  // ---- 1) 读被拦主机名（只留主机名字符，截断到 80 字符）----
  function readHost() {
    try {
      const q = new URLSearchParams(location.search || '');
      let host = String(q.get('host') || '').trim().toLowerCase();
      host = host.replace(/[^a-z0-9.\-:\u4e00-\u9fa5]/g, '');
      if (host.length > 80) host = host.slice(0, 80) + '…';
      return host;
    } catch (e) { return ''; }
  }

  function showHost(host) {
    if (!host) return;
    const name = $('hostName');
    const line = $('hostLine');
    if (name && line) {
      name.textContent = host;
      line.hidden = false;
    }
  }

  // ==========================================================================
  // ★ 2026-11-30（v1.17.12 补）：整页双语。
  //   本页文案绝大多数是**运行时拼出来的**（标题 + 站点标签 + 相关分组 + 页脚都带变量），
  //   词典只能整串命中，拼好的句子永远查不到，于是英文界面留下一堆中文。
  //   所以这里改成「生成时双语」：所有拼接句走 T(zh,en)，站点标签走标签翻译器。
  // ==========================================================================
  var SITE_LANG = { en: false };
  //   顺序很重要：**先读 localStorage 镜像**。ui/i18n.js 的 boot() 一开始就同步
  //   读镜像并定语言，而 storage.sync 的回调是异步的 —— 本页的渲染也走异步回调，
  //   两者赛跑时 SFI18N.lang 可能还停在默认的 zh，于是整页被画成中文
  //   （这正是「英文界面里说明页只有标题是英文」的成因：标题后来被 MutationObserver 补译了）。
  /* 5.29：镜像/引擎里的代号可能是旧值（en / zh）也可能是新值（en_US / zh_CN），
     一律经 isEnglish 归一 —— 本页不再写 `=== 'en'`。 */
  function isEn() {
    try {
      var m = localStorage.getItem('sfUiLang');
      if (m) return isEnglish(m);
    } catch (e) {}
    try {
      if (SFI18N && typeof SFI18N.lang === 'string') return isEnglish(SFI18N.lang);
    } catch (e) {}
    return false;
  }
  function T(zh, en) { return isEn() ? en : zh; }

  // 站点标签（rules/iocs.js 里的 label 字段）的英译。
  //   顺序：整串精确表 → 后缀规则（长的先试）→ 品牌前缀表 → 剩下还带汉字就退成通用名。
  //   数量多、且品牌名会随时新增，所以不做 180 条硬编码，而是「后缀 + 前缀 + 常用整串」三层。
  var LABEL_EXACT = {
    '官网': 'Official site', '主站': 'Main site', '首页': 'Home page',
    '中文站': 'Chinese site', '中国站': 'China site', '中国官网': 'China site',
    '中国内地站': 'Mainland China site', '中国区合作站': 'China partner site',
    '中国版官网': 'China edition site', '中国站（世纪互联运营）': 'China site (operated by 21Vianet)',
    '国际官网': 'International site', '国际站': 'International site',
    '国际版': 'International edition', '国际版官网': 'International edition site',
    '国际站（英文）': 'International site (English)',
    '全球官网': 'Global site', '全球站': 'Global site', '国内官网': 'China site',
    '公司官网': 'Corporate site', '企业版': 'Enterprise edition',
    '企业版官网': 'Enterprise edition site', '企业级产品官网': 'Enterprise product site',
    '个人版': 'Personal edition', '个人版官网': 'Personal edition site',
    '个人版网页入口': 'Personal edition web portal',
    '产品官网': 'Product site', '品牌官网': 'Brand site',
    '品牌软件下载站': 'Brand software download site', '商店官网': 'Store site',
    '集团公司站': 'Group company site', '集团官网': 'Group site',
    '股份公司站': 'Listed company site', '网页版': 'Web app', '手机版': 'Mobile',
    '开放平台': 'Developer platform', '开发者官方发布页': 'Official developer release page',
    '官方社区': 'Official community', '官方论坛': 'Official forum',
    '官方下载页（GitHub Pages）': 'Official download page (GitHub Pages)',
    '备用域名': 'Backup domain', '备用域名（旧）': 'Backup domain (old)',
    '备用站点': 'Backup site', '旧入口': 'Old entry', '旧域名': 'Old domain',
    '旧官网 / 文档域': 'Old site / docs domain', '现官网': 'Current official site',
    '常用入口': 'Common entry', '客户服务 / 网上营业厅': 'Customer service / online portal',
    '网上营业厅': 'Online service portal', '网上国网（客服）': 'Online State Grid (support)',
    '输入法官网': 'IME official site', '社区官网': 'Community site',
    '开源项目官网': 'Open-source project site', '软件官网': 'Software official site',
    '浏览器官网': 'Browser official site', '下载页': 'Download page',
    '官方下载': 'Official download', 'GitHub 发布页': 'GitHub releases',
    '产品页': 'Product page', '教学终端页': 'Classroom terminal page',
    '资源导航页': 'Resource directory', '论坛': 'Forum', '镜像': 'Mirror',
    '官网备用路线': 'Official site (backup route)',
    // 以下是「品牌名本身带汉字、后缀规则拼不干净」的整串条目（由 tools 侧扫描 rules/iocs.js 得出）
    '360 Total Security海外官网': '360 Total Security overseas site',
    '爱红伞中国代理商官网': 'Avira China distributor official site',
    '360 极速 X 浏览器官网': '360 Speed X Browser official site',
    '360 极速浏览器旧版官网': '360 Speed Browser (legacy) official site',
    'QQ 浏览器官网': 'QQ Browser official site',
    'Chrome 浏览器下载页': 'Chrome browser download page',
    '智谱（Z.ai）公司官网': 'Zhipu (Z.ai) corporate site',
    '香港官网': 'Hong Kong site',
    '好未来集团官网': 'TAL Education Group site',
    '课程报名官网': 'Course registration site',
    '腾讯云产品页': 'Tencent Cloud product page',
    '中国版官网': 'China edition site'
  };
  // 后缀规则：命中后把前缀（品牌名）原样留下
  var LABEL_SUFFIX = [
    ['的 GitHub 发布页', '— GitHub releases'],
    ['官网下载页', 'official download page'],
    ['官网备用路线', 'official site (backup route)'],
    ['公司官网', 'corporate site'],
    ['产品官网', 'product site'],
    ['官网', 'official site'],
    ['下载页', 'download page'],
    ['发布页', 'releases page'],
    ['产品页', 'product page'],
    ['网页版', 'web app'],
    ['社区', 'community'],
    ['论坛', 'forum'],
    ['镜像', 'mirror']
  ];
  // 前缀规则：命中后把余下品牌名原样留下
  var LABEL_PREFIX = [
    ['国际版 ', 'International '],
    ['中国版 ', 'China edition '],
    ['国际站 ', 'International '],
    ['中国站 ', 'China '],
    ['海外站 ', 'Overseas '],
    ['中国 ', 'China ']
  ];
  // 常见中文品牌名（前缀里只剩它们时才会用到）
  var BRAND_EN = {
    '360安全卫士': '360 Total Security', '360杀毒': '360 Antivirus',
    '360极速浏览器': '360 Speed Browser', '360浏览器': '360 Browser',
    '360': '360', '科大讯飞': 'iFlytek', '讯飞': 'iFlytek',
    '学而思': 'TAL', '好未来': 'TAL Education', '新东方': 'New Oriental',
    '希沃白板': 'Seewo Whiteboard', '希沃': 'Seewo', '米哈游': 'miHoYo',
    '网易': 'NetEase', '腾讯': 'Tencent', '阿里云': 'Alibaba Cloud',
    '金山软件': 'Kingsoft', '小米': 'Xiaomi', '华为': 'Huawei',
    '中国银行': 'Bank of China', '中国石化': 'Sinopec', '复星医药': 'Fosun Pharma',
    '复星集团': 'Fosun Group', '恒生银行': 'Hang Seng Bank', '汇丰集团': 'HSBC Group',
    '恒生中国': 'Hang Seng China', '汇丰中国': 'HSBC China',
    '工银亚洲': 'ICBC (Asia)', '中银香港': 'BOCHK',
    '锦江国际集团': 'Jin Jiang International', '锦江酒店': 'Jin Jiang Hotels',
    '联合利华': 'Unilever', '宝洁': 'P&G', '雀巢': 'Nestlé', '达能': 'Danone',
    '拜耳': 'Bayer', '辉瑞': 'Pfizer', '诺华': 'Novartis', '强生': 'Johnson & Johnson',
    '杜邦': 'DuPont', '百事公司': 'PepsiCo', '星巴克': 'Starbucks', '宜家': 'IKEA',
    '家乐福': 'Carrefour', '沃尔玛': 'Walmart', '索尼': 'Sony', '美的': 'Midea',
    '广汽传祺': 'GAC Motor', '博世': 'Bosch', '英伟达': 'NVIDIA', '英特尔': 'Intel',
    '罗技': 'Logitech', '贝锐': 'Oray', '月之暗面': 'Moonshot AI',
    '智谱': 'Zhipu', '暴雪战网': 'Battle.net', '京东': 'JD.com'
  };
  var CN_RE = /[\u4e00-\u9fa5]/;
  function translateLabel(raw) {
    var v = String(raw == null ? '' : raw).trim();
    if (!v) return v;
    if (!isEn()) return v;
    if (LABEL_EXACT[v]) return LABEL_EXACT[v];
    var i, z, e, head;
    for (i = 0; i < LABEL_SUFFIX.length; i++) {
      z = LABEL_SUFFIX[i][0];
      if (v.length > z.length && v.slice(-z.length) === z) {
        head = v.slice(0, v.length - z.length).trim();
        head = BRAND_EN[head] || head;
        return (head ? head + ' ' : '') + LABEL_SUFFIX[i][1];
      }
    }
    for (i = 0; i < LABEL_PREFIX.length; i++) {
      z = LABEL_PREFIX[i][0];
      if (v.indexOf(z) === 0 && v.length > z.length) {
        head = v.slice(z.length).trim();
        head = BRAND_EN[head] || head;
        return LABEL_PREFIX[i][1] + head;
      }
    }
    if (BRAND_EN[v]) return BRAND_EN[v];
    if (!CN_RE.test(v)) return v;
    return 'Official site';
  }
  // 供测试直接调用
  try { window.__sfLabelEn = translateLabel; } catch (e) {}

  // ---- 2) 站点在页面上的称呼：自定义文案 > 自动编号 ----
  //   多站点时编号（官网1 / 官网2），单站点就叫「官网」；
  //   链接级条目（GitHub Releases 这类）自动标签写成「官方页面」，避免把它叫成官网。
  function labelOf(site, index, total) {
    const custom = (site && site.label) ? String(site.label).trim() : '';
    if (custom) return translateLabel(custom);
    const isLink = !!(site && site.kind === 'link');
    const baseZh = isLink ? '官方页面' : '官网';
    const baseEn = isLink ? 'Official page' : 'Official site';
    if (total > 1) return T(baseZh + (index + 1), baseEn + ' ' + (index + 1));
    return T(baseZh, baseEn);
  }

  // ---- 3) 把站点列表画出来 ----
  function renderSites(res) {
    const sites = (res && Array.isArray(res.sites)) ? res.sites : [];
    if (!sites.length) return false;

    const product = (res.product || '').trim();

    // 分组统计（2026-11-22）：无 group 的是本条目自己的站点，有 group 的按来源产品各自编号；
    // 这样「官网1 / 官网2」永远只数本产品的入口，不会把关联版本的站点算进去。
    const mainCount = sites.filter(function (x) { return !(x && x.group); }).length;
    const groupTotal = Object.create(null);
    sites.forEach(function (x) {
      const g = (x && x.group) ? String(x.group) : '';
      if (g) groupTotal[g] = (groupTotal[g] || 0) + 1;
    });
    // ★ 2026-11-30：标题生成时就是双语的。这里不能靠 i18n.js 的 MutationObserver ——
    //   它只观察 body，改 document.title 不会触发；早先的做法是再过一遍词典，
    //   但「「品牌」的官方页面」是拼出来的整串，词典里没有这个键，英文界面就漏了。
    const title = product
      ? T('「' + product + '」的官方页面', '\u201c' + product + '\u201d \u2014 official page')
      : T('已收录的官方页面', 'Official page');

    const titleEl = $('title');
    if (titleEl) titleEl.textContent = title;
    try { document.title = title + ' · SilverFoxBlocker'; } catch (e) {}

    const leadEl = $('lead');
    if (leadEl) {
      leadEl.textContent = T(
        '你访问的站点并不是它的官方域名。以下是扩展已收录的官方入口，请从下面进入'
        + (sites.length > 1 ? '（可能不止一个，请按需选择）' : '') + '。',
        'The site you opened is not its official domain. These are the official entry points the extension knows about \u2014 open one of them instead'
        + (sites.length > 1 ? ' (there may be more than one; pick the one you need)' : '') + '.'
      );
    }

    // 判定依据：拼写相近 / 主干同名两种推断，说清楚为什么把用户带到这里
    const noteEl = $('verdictNote');
    if (noteEl) {
      let note = '';
      if (res.confidence === 'typo') {
        note = T('当前域名的拼写与该品牌相近，疑似错拼或仿冒，很可能不是官方网站。',
                 'This domain is spelled very much like the brand, so it is likely a typo or an impersonation \u2014 almost certainly not the official site.');
      } else if (res.confidence === 'variant') {
        // ★ 2026-11-24：重排 / 插字式变体（deekseep-e / deeposieek）。用户看到的是「字母都对、
        //   只是顺序不同」，说「拼写相近」反而不像，要点明「字母被重排或插入了字母」。
        note = T('当前域名的字母与该品牌高度重合（顺序被调换，或插入了个别字母），是仿冒站常见的绕检测写法，很可能不是官方网站。',
                 'This domain uses the same letters as the brand (reordered, or with a letter or two inserted) \u2014 a common trick to slip past filters. It is almost certainly not the official site.');
      } else if (res.confidence === 'branddomain') {
        note = T('当前域名与品牌同名，但注册在另一个后缀下（跨注册局抢注），是仿冒站的典型形态。',
                 'This domain matches the brand name but is registered under a different suffix (a cross-registry land-grab) \u2014 a classic impersonation pattern.');
      }
      if (note) { noteEl.textContent = note; noteEl.hidden = false; }
    }

    const list = $('siteList');
    if (list) {
      // 先清空（重绘时不会叠加）；childNodes 快照，边删边遍历不可靠
      while (list.firstChild) list.removeChild(list.firstChild);
      let lastGroup = '';
      let mainSeen = 0;
      const groupSeen = Object.create(null);
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i] || {};
        const url = String(s.url || '');
        if (!url) continue;

        // 关联品牌词：换组时先插一条小标题，用户一眼能看出「这是另一个产品」
        const g = s.group ? String(s.group) : '';
        if (g && g !== lastGroup) {
          const head = document.createElement('li');
          head.className = 'site-group';
          head.textContent = T('相关：' + g, 'Related: ' + g);
          list.appendChild(head);
        }
        lastGroup = g;

        const li = document.createElement('li');
        li.className = 'site';

        const lab = document.createElement('span');
        lab.className = 'site-label';
        // 编号用「本产品自己的站点数」，关联版本的站点只在各自分组里编号
        const idxInGroup = g ? (groupSeen[g] = (groupSeen[g] || 0) + 1) : -1;
        const totalInGroup = g ? groupTotal[g] : mainCount;
        lab.textContent = labelOf(s, g ? idxInGroup - 1 : (mainSeen++), totalInGroup);

        const a = document.createElement('a');
        a.className = 'site-url';
        // 数据层已经校验过只允许 http/https，这里再兜一次：非 http(s) 一律不给出可点链接
        if (/^https?:\/\//i.test(url)) {
          a.href = url;
        } else {
          a.removeAttribute('href');
        }
        a.textContent = url;
        a.rel = 'noopener noreferrer';

        li.appendChild(lab);
        li.appendChild(a);
        list.appendChild(li);
      }
      list.hidden = false;
    }

    const hint = $('siteHint');
    if (hint) hint.hidden = false;

    const foot = $('foot');
    if (foot) {
      // 有关联版本时补一句口径说明，避免用户以为「相关」里是第三方改版站
      // 2026-11-22：rel 已从「发行版」扩到「区域版 / 国际版」，措辞随之放宽
      // 旧文案（保留备查，词典 ui/i18n-en.js 里还有这条键，删掉注释会被孤儿键检查抓到）：
      //   '「相关」小节是同一产品的其他官方发行版（如社区增强版），同样是官方入口。'
      const hasGroup = sites.some(function (x) { return x && x.group; });
      foot.textContent = T(
        '列表来自扩展内置表与云端补录，可能没有覆盖全部官方入口。'
        + (hasGroup ? '「相关」小节是同一产品的其他官方版本（如社区增强版、国际版），同样是官方入口。' : '')
        + '请勿在当前页面下载或安装任何程序。',
        'This list comes from the built-in table and cloud additions and may not cover every official entry. '
        + (hasGroup ? 'The \u201cRelated\u201d section lists other official editions of the same product (community or international editions) \u2014 they are official too. ' : '')
        + 'Do not download or install anything on the current page.'
      );
    }
    return true;
  }

  // ---- 4) 解析：先注入云端补录，再查内置 + 云端合并表 ----
  //   ⚠️ 这里必须用 window.SF_ANALYZER：analyzer.js 对外只挂 SF_ANALYZER（内容脚本里那个
  //   `SF` 是 content.js 自己的局部别名），曾经写成 window.SF 导致说明页永远解析不出官网。
  function api() {
    return (typeof window !== 'undefined' && (window.SF_ANALYZER || window.SF)) || null;
  }

  function resolve(host) {
    if (!host) return null;
    try {
      const A = api();
      if (A && typeof A.resolveCorrectSite === 'function') return A.resolveCorrectSite(host);
    } catch (e) {}
    return null;
  }

  function boot() {
    const host = readHost();
    showHost(host);

    let done = false;
    const finish = function () {
      if (done) return;
      done = true;
      const res = resolve(host);
      try { renderSites(res); } catch (e) { /* 渲染失败就保留默认文案 */ }
      // ★ 2026-11-30：语言可能比这次渲染更晚就绪（首次安装没有镜像、storage 回调慢）。
      //   重画一次是幂等的（列表会先清空），成本可以忽略，却能保证最终文本跟界面语言一致。
      setTimeout(function () {
        try { renderSites(res); } catch (e) {}
      }, 300);
    };

    // 云端补录与内容脚本同源（storage.local 的 sfCloudCorrect），不联网、不额外请求；
    // 读不到 / 回调不来都不影响主流程：内置表本身就能覆盖绝大多数品牌。
    try {
      if (PF.storage && PF.storage.local) {
        PF.storage.local.get({ sfCloudCorrect: [] }, function (o) {
          try {
            const arr = (o && Array.isArray(o.sfCloudCorrect)) ? o.sfCloudCorrect : [];
            const A = api();
            if (A && typeof A.registerCloudCorrect === 'function') A.registerCloudCorrect(arr);
          } catch (e) {}
          finish();
        });
        // 兜底：storage 回调异常时不至于一直停在「没有收录」的默认文案上
        setTimeout(finish, 1500);
        return;
      }
    } catch (e) {}
    finish();
  }

  // ---- 5) 返回上一页 ----
  /* ★ 2026-11-28：旧实现（保留备查）
     只会在本地关标签 / history.back()。本页由 PF.tabs.create 打开、排在最右，
     Chrome 关掉它以后把焦点交给**左邻**（也就是打开前的最后一个标签页），
     所以「返回上一页」实际只是「关掉说明页」，并没有回到跳转前的页面。
  try {
    const back = $('backBtn');
    if (back) {
      back.addEventListener('click', function () {
        // 本页由 PF.tabs.create 打开，history 里可能没有上一页；
        // 先试 window.close()，被拒绝（非脚本打开的标签）再退回 history.back()。
        try { window.close(); } catch (e) {}
        setTimeout(function () {
          try {
            if (history.length > 1) history.back();
            else location.replace('about:blank');
          } catch (e) { try { location.replace('about:blank'); } catch (e2) {} }
        }, 120);
      });
    }
  } catch (e) {}
  */

  // 新实现：把「回到哪一页」交给后台 —— 后台在打开本页时记下了来源 tabId，
  //   点返回时先激活来源标签页、再关掉本页，焦点就落回跳转前的那个页面。
  //   本页自己拿不到来源 tabId（内容脚本与扩展页都不该为这个申请 tabs 权限）。
  function legacyClose() {
    // 兜底：后台没响应 / 本页是被手动粘贴地址打开的，按老办法关
    try { window.close(); } catch (e) {}
    setTimeout(function () {
      try {
        if (history.length > 1) history.back();
        else location.replace('about:blank');
      } catch (e) { try { location.replace('about:blank'); } catch (e2) {} }
    }, 120);
  }

  try {
    const back = $('backBtn');
    if (back) {
      back.addEventListener('click', function () {
        if (back.dataset.clicked === '1') return;   // 连点只处理一次
        back.dataset.clicked = '1';
        let answered = false;
        try {
          PF.runtime.sendMessage({ type: 'SF_CLOSE_RETURN' }, function (res) {
            answered = true;
            void PF.runtime.lastError;
            // 后台成功时会直接把本页关掉，这里一般来不及执行；
            // 只有「没记录 / 来源页已关 / 消息没送到」才退回旧的本地关闭
            if (!res || !res.ok || res.returned !== true) legacyClose();
          });
        } catch (e) { legacyClose(); return; }
        // 兜底：后台没被唤醒（MV3 冷启动 / 扩展刚重载）时 1.2s 后按老办法关，
        // 不至于出现「点了没反应」的死按钮。取 1.2s 而不是 600ms：service worker
        // 冷启动偶尔要几百毫秒，太短会在后台回话之前就把页面关掉，反而回到旧行为。
        setTimeout(function () {
          if (!answered) { legacyClose(); return; }
          // 后台回话了但页面还活着（来源页已关 / 关标签失败）→ 放开连点锁，允许重试
          if (document.visibilityState === 'visible') back.dataset.clicked = '';
        }, 1200);
      });
    }
  } catch (e) {}

  // ---- 6) 打开设置页的反馈区 ----
  try {
    const fb = $('fbBtn');
    if (fb) {
      fb.addEventListener('click', function () {
        const url = PF.runtime.getURL('ui/options.html') + '#sec=about';
        try {
          PF.tabs.create({ url: url, active: true }, function () { void PF.runtime.lastError; });
        } catch (e) {
          try { location.href = url; } catch (e2) {}
        }
      });
    }
  } catch (e) {}

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
