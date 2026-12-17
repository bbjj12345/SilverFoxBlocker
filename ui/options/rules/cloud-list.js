/*
 * ui/options/rules/cloud-list.js —— 「规则与名单」里的云端名单（唯一实现）
 *
 * 5.32 从 ui/options.js 整块搬出（原 3500-4339 行）：三路取数（云 API / GitHub 镜像 / Gitee 镜像）
 *   → 解密快照 → 归一（通配、路径、白/黑/例外/正确站点四类）→ 状态行与「被丢弃条目」明细 → 手动更新按钮。
 *
 * 为什么它是独立模块：这一整块只和「云端名单」这一件事有关，删除它设置页只是少一个「检查云端名单」
 *   按钮与两行状态，别的分区一行不用改。它和其它分区唯一的接触面就是下面这 7 个端口。
 *
 * 端口（全部由 ui/options.js 注入，本文件不读设置、不 import 兄弟分区）：
 *   $               取元素的唯一入口（页面用 getElementById，本文件照旧）
 *   hasStorageLocal 存储可用性判断（与全页同一份口径）
 *   toast           轻提示（「已更新 / 更新失败」）
 *   formatTime      时间格式化（状态行里的「上次更新」）
 *   giteeRepo       Gitee 镜像仓库路径（与「关于」页的更新检查共用同一个仓库名）
 *   t / isEn        生成时双语（这些状态行是 8 个可选段拼出来的，词典对不齐，只能生成时拼）
 */

import * as PF from '../../host.js';

export function createCloudList(port) {
  const $ = port.$;
  const hasStorageLocal = port.hasStorageLocal;
  const showToast = port.toast;
  const formatAbsTime = port.formatTime;
  const SF_GITEE_REPO_PATH = port.giteeRepo;
  const sfBi = port.t;
  const sfIsEn = port.isEn;
  /* 词典翻译（整句查表）。与 sfBi 不同：sfBi 是「中英二选一」，translate 是「中文原句 → 英文」。
     5.32 搬迁时这一处漏了注入 —— SFI18N 在外壳里是 import 绑定，搬进模块后就成了未定义，
     于是「通配支持」那块一执行就抛 ReferenceError（页面整个死在模块求值阶段）。
     现在它和别的宿主能力一样只能经端口拿。 */
  const translate = port.translate;

  /* ---- 这一整块的性质说明（原样从 options.js 搬来，2026-11-30 的结论仍然有效）----
   * ========================================================================
   * 云端名单同步（关于页「从云端更新名单」按钮）
   * ----------------------------------------------------------------------------
   * 数据流：按钮 → worker GET /list?type=white|black（两份并行）→ 清洗去重 →
   *         覆盖写入 storage.local 对应键 → background 收到 storage.onChanged 立即重注入；
   *         内容脚本在下次页面加载（getSettings）时注入。
   *
   * 语义是「镜像覆盖」不是「合并追加」：
   *   每次拉取成功后，用云端这一份**整体替换**上一份快照，本地 sfCloudWhite / sfCloudBlack
   *   （以及白名单附带的官网补录 sfCloudCorrect）
   *   始终等于云端最新内容。这样云端删掉的条目（误报反馈后的移除）才能真正生效——
   *   并集语义下删掉的条目会永久留在本地，状态行的条数也只会单调递增。
   *   云端的空响应已在 fetchCloudList() 里被拦下（抛错，不进入写入路径），
   *   因此不存在「云端异常导致本地被清空」的风险。
   *
   * 注意：云端名单与**内置名单**(rules/iocs.js)、**用户手写名单**(settings.allowlist /
   *   customBadDomains) 始终是三份独立数据；判定时由 analyzer 做双集合查找
   *   （isOfficialDomain / isKnownBad 内部分别查 内置 ∪ 云端），互不覆盖。
   *
   * 为什么存 storage.local 而不是 storage.sync：
   *   sync 单键上限 8192 bytes ≈ 550 个域名，上千条会「静默写失败」
   *   （回调里只带 runtime.lastError，界面看起来却是成功的）。
   *   本扩展已申请 unlimitedStorage，storage.local 实际无上限。
   * ========================================================================
   */

  const SF_CLOUD_API = 'https://api.silverfoxblocker.dpdns.org/list';
  // ⚠️ 必须填成 Cloudflare Worker 里 env.LIST_API_KEY 的同一个值，否则接口返回 401。
  //    留空时两个按钮不会发请求，只提示「未配置 API Key」。
  const SF_CLOUD_API_KEY = 'R6fNcSm^$Z5d6s';
  // 与 analyzer / content / background 三处约定的存储键，改名要同步改那三处
  const SF_CLOUD_KEY_WHITE = 'sfCloudWhite';
  const SF_CLOUD_KEY_BLACK = 'sfCloudBlack';
  // ★ 2026-11-12：云端白名单可附带「品牌词 → 正确官网」补录（whitelist.json 的 correct_sites），
  //   供拦截浮层的「访问正确的页面」按钮使用。与黑白名单分开存：它不参与任何放行/拦截判定，
  //   结构也不同（对象数组，不是字符串数组），混在 sfCloudWhite 里会把 analyze 端的名单洗坏。
  const SF_CLOUD_KEY_CORRECT = 'sfCloudCorrect';
  // ★ 2026-11-23：云端「例外」（whitelist.json 的 exceptions）——优先级最高的放行层。
  //   与 correct_sites 一样是随白名单一起下发的附加字段，但它**参与判定**（可推翻云端黑名单），
  //   所以单独一个键，注入给 analyzer 的 registerCloudException（整体覆盖，空数组＝没有例外）。
  const SF_CLOUD_KEY_EXCEPTION = 'sfCloudException';
  const SF_CLOUD_META_KEY = 'sfCloudListMeta';

  // ---------------------------------------------------------------------------
  // 云名单的第二、第三通道（直连 Worker 失败时使用）
  //   主通道 = 自建 Worker（实时读私有仓库，带 API Key 鉴权）；
  //   备用   = 公开仓库里的**加密快照**：GitHub raw 直连 + 若干公共反代。
  //   为什么需要：Worker 挂在自定义域名（api.silverfoxblocker.dpdns.org）上，一旦该域名
  //   被 DNS 污染或线路不通，状态行只会干等超时，用户无从自救。而私有仓库的内容
  //   任何公共反代都读不到（没有凭据 → 一律 404），所以只能事先把一份**加密**副本
  //   放公开仓库：反代透明转发密文，扩展在本机解密后再走同一套清洗/落盘流程。
  //   ⚠️ 需要把 Cloud/blacklist.json.enc 与 Cloud/whitelist.json.enc 上传到公开仓库
  //      （SF_CLOUD_MIRROR_REPO 的 Cloud/ 目录，由 tools/encrypt_cloud.js 生成）。
  //      没上传时这两个通道会很快 404，代码会自动跳过后续反代、只报「镜像未发布」，
  //      不影响原有直连逻辑。
  //
  // 加密快照的定位（说清楚边界，别当成真的保密）：
  //   · 挡住「随手点开链接看名单」和「改一个域名试试」——密文不可读，改一个字节
  //     AES-GCM 就校验失败，扩展拒绝写入本地名单；
  //   · 挡不住解包扩展读口令的人（口令必须内置，否则扩展自己解不开）；
  //   · 真正的保密仍然只有 Worker 那条路（GITHUB_TOKEN 只在服务端）。
  // ---------------------------------------------------------------------------
  const SF_CLOUD_MIRROR_REPO = 'bbjj12345/SilverFoxBlocker';
  const SF_CLOUD_MIRROR_BRANCH = 'main';
  const SF_CLOUD_MIRROR_DIR = 'Cloud';
  // 公开快照是否使用加密文件（.json.enc）。改成 false 则回退到旧的明文 .json 方案，
  //   但明文意味着任何人打开 raw 链接就能看到整份名单，仅在临时排查时使用。
  const SF_CLOUD_MIRROR_ENCRYPTED = true;
  // Gitee 镜像（发布在 gitee.com 的同一份**加密**快照）：GitHub 直连与所有公共反代都失败时
  //   的最后一跳。顺序上排在 GitHub 之后，符合「优先 GitHub、失败才用 Gitee」。
  //   Gitee 的 raw 路径对公开库可直接匿名读取，且同样只有密文，安全性不降级。
  //   注意：Gitee 仓库**不会自动同步**，改完名单要手动推一次，否则这里拿到的是旧快照。
  const SF_GITEE_MIRROR_ENABLED = true;
  // 用 SF_CLOUD_MIRROR_REPO（两个平台同名）而不是 SF_GITEE_REPO_PATH：
  //   这段代码会被测试整段 eval 出去，只带得动切片内的常量，少一个外部依赖少一处踩空。
  const SF_GITEE_MIRROR_RAW = 'https://gitee.com/' + SF_CLOUD_MIRROR_REPO + '/raw/' +
    SF_CLOUD_MIRROR_BRANCH + '/' + SF_CLOUD_MIRROR_DIR + '/';
  // ⚠️ 必须与 tools/encrypt_cloud.js 的 DEFAULT_PASS 一致；改口令要两处同步 + 重新生成快照
  const SF_CLOUD_ENC_PASS = 'aYGJ_rskoMvjXBjKCqQDqTjKMjMRNyH-';
  const SF_CLOUD_ENC_TAG = 'sfenc1';
  // 公共 GitHub 反代：统一前缀写法 <proxy>/<原始 raw 地址>，只用于文件（JSON/zip），不用于网页
  const SF_GH_PROXIES = [
    { name: 'gh-proxy.com', prefix: 'https://gh-proxy.com/' },
    { name: 'ghfast.top', prefix: 'https://ghfast.top/' },
    { name: 'ghproxy.net', prefix: 'https://ghproxy.net/' },
    { name: 'ghfile.geekertao.top', prefix: 'https://ghfile.geekertao.top/' },
    { name: 'gh.geekertao.top', prefix: 'https://gh.geekertao.top/' },
    { name: 'ghproxy.cc', prefix: 'https://ghproxy.cc/' }
  ];
  // 单通道超时：直连卡住时不能无限等（原来没有超时，断网时会一直「正在拉取…」）
  const SF_CLOUD_FETCH_TIMEOUT = 6000;
  // 云端接口（Worker）自己最多花 9s（GitHub 4.5s + Gitee 兜底），所以给它 10s；
  // 镜像/反代还是 6s。若两者一样大，Worker 还在跑、这边已经判超时，用户看到的是「失败」
  // 而服务端其实成功了，还会白跑一遍镜像通道。
  const SF_CLOUD_API_TIMEOUT = 10000;

  /* -------------------------------------------------------------------------
   * 2026-12-16：云端名单分发日期（版本）识别与比较
   *
   * 云端 JSON 顶层约定 version: "YYYY-MM-DD"（分发日期）；读取时也兼容
   * updatedAt / updated_at / publishedAt / published_at / date / at。
   * 加密镜像信封的 at 是分发时间，没有 version 时用它的日期兜底。
   * 日期统一归一成 YYYY-MM-DD，按字符串比较先后。
   * 与 src/domain/autoupdate/cloud.js 保持同一口径（页面模块不能 import src/**）。
   * ----------------------------------------------------------------------- */
  const CLOUD_VERSION_KEYS = ['version', 'updatedAt', 'updated_at', 'publishedAt', 'published_at', 'distDate', 'date', 'at'];
  function cloudValidYmd(y, m, d) {
    if (y < 2000 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return '';
    const dt = new Date(Date.UTC(y, m - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return '';
    return String(y) + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
  }
  function cloudDateOf(value) {
    if (value == null) return '';
    if (typeof value === 'number') {
      if (!isFinite(value) || value <= 0) return '';
      const dt = new Date(value > 1e12 ? value : value * 1000);
      if (isNaN(dt.getTime())) return '';
      return cloudValidYmd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
    }
    const s = String(value).trim();
    if (!s) return '';
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return cloudValidYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return cloudValidYmd(Number(m[1]), Number(m[2]), Number(m[3]));
    const t = Date.parse(s);
    if (isNaN(t)) return '';
    const dt = new Date(t);
    return cloudValidYmd(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
  }
  /* 2026-12-17：版本为打包时自动生成的完整时间戳（兼容旧的 YYYY-MM-DD）；
     比较按时间点毫秒数，同日多次编辑也能分出先后；展示日期走 cloudDateOf()。 */
  function cloudVersionOf(obj) {
    if (obj == null) return '';
    if (typeof obj === 'number') {
      if (!isFinite(obj) || obj <= 0) return '';
      const dt = new Date(obj > 1e12 ? obj : obj * 1000);
      return isNaN(dt.getTime()) ? '' : dt.toISOString();
    }
    if (typeof obj !== 'object') {
      const s = String(obj).trim();
      if (!s) return '';
      let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      if (m) return cloudValidYmd(Number(m[1]), Number(m[2]), Number(m[3]));
      m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
      if (m) return cloudValidYmd(Number(m[1]), Number(m[2]), Number(m[3]));
      const _t = Date.parse(s);
      if (!isNaN(_t)) return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : new Date(_t).toISOString();
      m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
      return m ? cloudValidYmd(Number(m[1]), Number(m[2]), Number(m[3])) : '';
    }
    for (let i = 0; i < CLOUD_VERSION_KEYS.length; i++) {
      const k = CLOUD_VERSION_KEYS[i];
      if (obj[k] == null || obj[k] === '') continue;
      const d = cloudVersionOf(obj[k]);
      if (d) return d;
    }
    return '';
  }
  function cloudVersionTime(v) {
    if (v == null) return NaN;
    const s = String(v).trim();
    if (!s) return NaN;
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s + 'T00:00:00Z');
    const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (m) return Date.parse(m[1] + '-' + m[2] + '-' + m[3] + 'T00:00:00Z');
    return Date.parse(s);
  }
  function cloudVersionOlder(a, b) {
    const ta = cloudVersionTime(a), tb = cloudVersionTime(b);
    return isFinite(ta) && isFinite(tb) && ta < tb;
  }
  function cloudVersionNewest(a, b) {
    if (!a) return b || '';
    if (!b) return a;
    return cloudVersionOlder(a, b) ? b : a;
  }
  function cloudStoredVersion(entry) {
    if (!entry || typeof entry !== 'object') return '';
    const v = cloudVersionOf(entry.version);
    if (v) return v;
    return cloudDateOf(Number(entry.updated) || 0);
  }
  // 状态行里的名单日期后缀（中英由 sfBi 现拼；版本可能是完整时间戳，只显示日期部分）。
  // 2026-12-17（改进4）：主日期取「真实快照时间 / 标注版本」中较晚的一个（r.version）；
  //   两者日期不同时括号注明「标注 X · 快照 Y」，避免只看到旧的手写版本或只看到快照时间。
  function cloudVersionSide(eff, label, snap) {
    const e = cloudDateOf(eff), l = cloudDateOf(label), sp = cloudDateOf(snap);
    if (!e) return '';
    if (l && sp && l !== sp) {
      return e + sfBi('（标注 ' + l + ' · 快照 ' + sp + '）', ' (label ' + l + ' / snapshot ' + sp + ')');
    }
    return e;
  }
  function cloudVersionText(wv, bv, wLabel, bLabel, wSnap, bSnap) {
    const wt = cloudVersionSide(wv, wLabel, wSnap), bt = cloudVersionSide(bv, bLabel, bSnap);
    const w = cloudDateOf(wv), b = cloudDateOf(bv);
    if (!w && !b) return '';
    if (w && b && w === b && wt === bt) return sfBi('；名单日期 ' + wt, '; list date ' + wt);
    const parts = [];
    if (w) parts.push(sfBi('白名单 ' + wt, 'white ' + wt));
    if (b) parts.push(sfBi('黑名单 ' + bt, 'black ' + bt));
    return sfBi('；名单日期 ', '; list dates: ') + parts.join(' / ');
  }

  /* 2026-12-17（改进2）：名单内容指纹（确定性、同步、无依赖）。
     用于「时间戳相同但内容不同」的防覆盖：打包工具同一秒生成两份不同内容、或镜像/接口
     给回旧内容却共用旧时间戳时，拒绝写入而不是互相覆盖。排序后计算，顺序变化不误报。 */
  function cloudContentSig(parts) {
    const rows = [];
    (parts || []).forEach(function (p) {
      if (!p) return;
      if (Array.isArray(p)) {
        p.map(function (x) { return typeof x === 'string' ? x : JSON.stringify(x); })
          .sort().forEach(function (x) { rows.push(x); });
      } else {
        rows.push(String(p));
      }
    });
    rows.sort();
    const str = rows.join('\n');
    let h1 = 0x811c9dc5 >>> 0, h2 = 0x9e3779b9 >>> 0;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
      h2 = (Math.imul(h2 ^ c, 0x85ebca6b) + i) >>> 0;
    }
    return ('00000000' + h1.toString(16)).slice(-8) + ('00000000' + h2.toString(16)).slice(-8);
  }

  // 2026-12-17（改进3）：把「前序通道被拒」的原因拼成状态行提示；刷新后也保留。
  function cloudSkippedNotice(skippedW, skippedB, source) {
    const seen = {};
    const all = [];
    (skippedW || []).concat(skippedB || []).forEach(function (x) {
      const k = String(x || '');
      if (k && !seen[k]) { seen[k] = 1; all.push(k); }
    });
    if (!all.length) return '';
    const shown = all.slice(0, 2).join('；') +
      (all.length > 2 ? sfBi(' 等 ' + all.length + ' 条', ' and ' + all.length + ' more') : '');
    let s2 = sfBi('；注意：前序通道被拒：', '; note: earlier channels refused: ') + shown;
    if (source) s2 += sfBi('（已改用 ' + source + '）', ' (switched to ' + source + ')');
    return s2;
  }

  // 兼容多种云端 JSON 形态：纯数组 / {domains:[]} / {list:[]} / {data:[]} / 换行分隔字符串
  function extractCloudArray(json) {
    if (Array.isArray(json)) return json;
    if (json && typeof json === 'object') {
      const keys = ['domains', 'list', 'data', 'items', 'all', 'white', 'black'];
      for (let i = 0; i < keys.length; i++) {
        if (Array.isArray(json[keys[i]])) return json[keys[i]];
      }
      if (json.data && Array.isArray(json.data.domains)) return json.data.domains;
      return null;
    }
    if (typeof json === 'string') return json.split(/[\r\n,]+/);
    return null;
  }

  // 被丢弃条目的原因码 → 人话（状态行 / 报错里直接用）
  const CLOUD_DROP_REASON = {
    'not-string': '不是字符串',
    'empty': '空条目',
    'too-long': '超长',
    'invalid-char': '含空格/斜杠/@ 或连续点',
    'no-dot': '不是域名（没有点）',
    'idn-in-wildcard': '通配标签里有中文，请改写为 punycode',
    'suffix-malformed': '`*.` 后缀写法不合法',
    'need-two-labels': '至少要有两级域名',
    // 2026-11-12：云端黑名单已放开 TLD 通配，本原因码现在只出现在另外五份名单上。
    'tld-wildcard': '该名单不允许通配顶级域（仅云端黑名单支持；例外属放行侧，一律不支持）',
    'bad-length': '长度不合法',
    'empty-label': '存在空标签',
    'bad-syntax': '无法编译为正则',
    // 2026-11-12（策略 #1 配套）：前导 `*.` 混用 / TLD 通配被放开后，新增的「锚点太弱」原因码。
    //   只有新放开的写法才会产生它，历史写法的判定一个都没变。
    'weak-anchor': '通配过于宽泛（需保留至少 4 个字面字符作为品牌锚点）',
    // 2026-11-11：白名单也允许通配，本原因码仅在显式开启「严格模式」(allowWild:false) 时才会出现
    'wild-not-allowed': '该名单当前不允许通配符',
    // 2026-11-12：通配 / 路径的条数上限已取消，这两个原因码不会再产生；
    //   保留映射是为了兼容升级前已落盘的历史快照（旧 dropped 明细里可能仍带这两个 code）。
    'wild-over-limit': '超出 200 条通配上限（该限制已取消）',
    'path-over-limit': '超出 500 条路径条目上限（该限制已取消）'
  };
  function dropReasonText(code) { return CLOUD_DROP_REASON[code] || code || '无效'; }
  function dropReasonBrief(dropped) {
    const seen = [];
    (dropped || []).forEach((x) => {
      const t = dropReasonText(x.reason);
      if (seen.indexOf(t) === -1) seen.push(t);
    });
    return seen.join('、');
  }

  // 云端名单清洗的**唯一入口**：先抽出数组，再交给 analyzer 的同一套规则清洗。
  // ★ 为什么必须复用 analyzer：此前设置页自己洗一遍、analyzer 里再洗一遍，两套规则不一致，
  //   结果就是「页面报 205 条、实际只有 200 条生效」以及「白名单写了通配符照样计入条数」这类
  //   静默失效。现在落盘的条目 = 真正会生效的条目，状态行的数字才有意义。
  // 返回 { list, wild, dropped }；analyzer 缺失时退化为「只做基础清洗」（dropped 为空）。
  function normalizeCloudListEx(json, opts) {
    const arr = extractCloudArray(json) || [];
    const A = (typeof window !== 'undefined' && window.SF_ANALYZER) || null;
    if (A && typeof A.sanitizeCloudDomains === 'function') return A.sanitizeCloudDomains(arr, opts);
    // 兜底路径同样要「报得出丢弃」：否则 analyzer 缺失时又变成静默丢弃。
    const seen = new Set();
    const list = [];
    const wild = [];
    const dropped = [];
    arr.forEach((d) => {
      const raw = String(d == null ? '' : d);
      let v = raw.trim().toLowerCase();
      // 2026-11-09：与 analyzer._splitHostPath 同语义——主机名/路径分开校验。
      // 兜底路径也必须认路径条目，否则 analyzer 缺失时同一份名单在两处得到不同结论。
      v = v.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
      const cut = v.search(/[?#]/);
      if (cut !== -1) v = v.slice(0, cut);
      let path = '';
      const sl = v.indexOf('/');
      if (sl !== -1) {
        path = v.slice(sl).replace(/\/+$/, '');
        v = v.slice(0, sl);
        if (path === '/') path = '';
        else if (/[\s\x00-\x1f]/.test(path) || path.indexOf('..') !== -1) {
          dropped.push({ entry: raw, reason: 'invalid-char' });
          return;
        }
      }
      v = v.replace(/^www\./, '').replace(/^\.+/, '').replace(/\.+$/, '');
      let reason = '';
      if (!v) reason = 'empty';
      else if (v.length > 253) reason = 'too-long';
      else if (v.indexOf('.') === -1) reason = 'no-dot';
      else if (/[\s@]/.test(v) || v.indexOf('..') !== -1) reason = 'invalid-char';
      else if (opts && opts.allowWild === false && /[*?]/.test(v)) reason = 'wild-not-allowed';
      if (reason) { dropped.push({ entry: v || raw, reason: reason }); return; }
      const stored = v + path;
      if (!seen.has(stored)) {
        seen.add(stored);
        list.push(stored);
        if (/[*?]/.test(v)) wild.push(stored);
      }
    });
    // 旧（2026-11-22 早先版本）：曾多返回 wildSuffix:0 与 analyzer 对齐，口径合并后一并删除。
    // 旧：return { list: list, wild: wild, dropped: dropped, paths: countPathEntries(list), wildSuffix: 0 };
    return { list: list, wild: wild, dropped: dropped, paths: countPathEntries(list) };
  }
  // 旧签名（只取条目），保留给其它调用点
  function normalizeCloudList(json, opts) { return normalizeCloudListEx(json, opts).list; }

  // 云端「品牌词 → 正确官网」补录的清洗。与域名名单**不共用** sanitizeCloudDomains：
  //   这里每个条目是一个对象（产品名 / 品牌词 / 官网），官网必须是确定的主机名（不收通配），
  //   品牌词必须是 2 字符以上的 ASCII 片段（收 `*` `?` 只会永不命中，属于静默失效）。
  // 兼容三种写法：{product,brands:[],domain} / 简写 {p,b,d} / 字符串 '域名|品牌词 品牌词'。
  // ★ 2026-11-18：站点规格归一化 —— 优先复用 rules/iocs.js 的同一套校验
  //   （内置表、云端补录、说明页三处必须用同一把尺子，否则「内置收、云端拒」无从排查）。
  //   设置页在 iocs.js 之后加载，正常都能拿到；拿不到时退回「只认主机名」的旧能力。
  function normalizeCorrectSitesLocal(field) {
    const I = (typeof window !== 'undefined' && window.SF_IOCS) || null;
    if (I && typeof I.normalizeCorrectSites === 'function') {
      try { return I.normalizeCorrectSites(field); } catch (e) { /* 落到下面 */ }
    }
    const out = [];
    const one = function (v) {
      if (typeof v !== 'string') return;
      const h = v.toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/[/?#].*$/, '').replace(/:\d+$/, '');
      if (!h || h.indexOf('.') === -1 || /[*?\s]/.test(h)) return;
      out.push({ url: 'https://' + h, host: h, label: '', kind: 'host' });
    };
    if (typeof field === 'string') one(field);
    else if (Array.isArray(field)) field.forEach(one);
    else if (field && typeof field === 'object') one(field.url || field.u || field.domain || field.d || '');
    return out;
  }

  // 旧（2026-11-12）：只认一个主机名 domain —— 链接级官网（GitHub Releases 之类）会被
  //   `.replace(/[/?#].*$/, '')` 截成主机名，等于把「发布页」变成「首页」，指错地方。
  //   整段停用，保留备查。
  /*
  function normalizeCloudCorrect(arr) {
    const out = [];
    if (!Array.isArray(arr)) return out;
    const seen = new Set();
    arr.forEach(function (x) {
      let domain = '', brands = [], product = '';
      if (typeof x === 'string') {
        const parts = x.split('|');
        domain = parts[0] || '';
        brands = String(parts[1] || '').split(/[\s,]+/);
      } else if (x && typeof x === 'object') {
        domain = x.domain || x.d || '';
        product = x.product || x.p || '';
        const b = (x.brands != null) ? x.brands : x.b;
        brands = Array.isArray(b) ? b : String(b || '').split(/[\s,]+/);
      } else { return; }
      domain = String(domain).trim().toLowerCase()
        .replace(/^[a-z][a-z0-9+.-]*:\/\//, '').replace(/[/?#].*$/, '').replace(/^www\./, '');
      if (!domain || domain.indexOf('.') === -1 || /[*?\s/]/.test(domain)) return;
      const clean = brands.map(function (b) { return String(b == null ? '' : b).trim().toLowerCase(); })
        .filter(function (b) { return b && b.length >= 2 && !/[*?\s]/.test(b); });
      if (!clean.length) return;
      const key = domain + '|' + clean.join(' ');
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ product: String(product).slice(0, 60), brands: clean, domain: domain });
    });
    return out;
  }
  */
  // 新（2026-11-18）：支持 sites（多官网 / 链接级官网）。输出结构多一个 sites 字段，
  //   内容脚本与说明页都只认这个结构；domain 仍保留为「第一个主机名级站点」，兼容旧读取方。
  function normalizeCloudCorrect(arr) {
    const out = [];
    if (!Array.isArray(arr)) return out;
    const seen = new Set();
    arr.forEach(function (x) {
      let domain = '', brands = [], product = '', sitesRaw = null;
      if (typeof x === 'string') {
        const parts = x.split('|');
        domain = parts[0] || '';
        brands = String(parts[1] || '').split(/[\s,]+/);
      } else if (x && typeof x === 'object') {
        domain = x.domain || x.d || '';
        product = x.product || x.p || '';
        const b = (x.brands != null) ? x.brands : x.b;
        brands = Array.isArray(b) ? b : String(b || '').split(/[\s,]+/);
        if (Array.isArray(x.sites) && x.sites.length) sitesRaw = x.sites;
      } else { return; }

      const sites = normalizeCorrectSitesLocal(sitesRaw || String(domain || '').trim());
      if (!sites.length) return;
      // 主域 = 第一个主机名级站点；全是链接级时退回第一个站点的主机名
      let primary = '';
      for (let i = 0; i < sites.length; i++) {
        if (sites[i].kind === 'host') { primary = sites[i].host; break; }
      }
      if (!primary) primary = sites[0].host;

      const clean = brands.map(function (b) { return String(b == null ? '' : b).trim().toLowerCase(); })
        .filter(function (b) { return b && b.length >= 2 && !/[*?\s]/.test(b); });
      if (!clean.length) return;
      const key = primary + '|' + clean.join(' ');
      if (seen.has(key)) return;
      seen.add(key);
      out.push({ product: String(product).slice(0, 60), brands: clean, domain: primary, sites: sites });
    });
    return out;
  }

  function setCloudStatus(text) {
    const el = $('cloudListStatus');
    if (el) el.textContent = text;
  }

  // 统一的同步状态文案：只报云端名册规模（黑 / 白），不报「新增/合并」这类中间量，
  // 因为合并后本地条数会把内置与云端混在一起，用户真正关心的是云端有多少条。
  // ★ 2026-11-09：条数改为「实际生效条数」，并单独报出被丢弃的条目数。
  //   此前把被丢弃的也算进去（通配超 200 条、白名单写通配、中文域名），
  //   用户看到「已更新 205 条」却只有 200 条生效，属于最坏的静默失败。
  // 2026-11-22（当日第二版）：取消「整站后缀」这个独立计数。
  //   用户要求把 `*.域名` 并回通配符计数、复用 `*.*-deepseek*.*` 的同一份统计逻辑，
  //   所以删掉 wildSuffixB 形参，文案回到单一「N 条通配」。
  // 旧：// 2026-11-22：末尾新增 wildSuffixB —— 黑名单里「被归一为整站后缀」的通配条数，
  // 旧：//   只用于括号内的双口径说明（通配 5 条 = 4 条通配符 + 1 条「*.」整站后缀）。
  // 旧：function cloudCountsText(w, b, bw, ignoredW, ignoredB, unchanged, pathB, pathW, source, correctN, wildSuffixB) {
  // function cloudCountsText(w, b, bw, ignoredW, ignoredB, unchanged, pathB, pathW, source, correctN) {
  // ★ 2026-11-23：新增第 11 个参数 excN（云端例外条数）；旧的第 11 个参数 wildSuffixB 早在
  //   2026-11-22 口径合并时就已删除，这里正好占用同一个位置，调用方改动最小。

  // 旧：function cloudCountsText(w, b, bw, ignoredW, ignoredB, unchanged, pathB, pathW, source, correctN, excN) {
  // 旧：  // 通配条目单独点出来：否则用户写完 `*web.cdn-deepseek.com` 只看到"黑名单 1 条"，
  // 旧：  // 无法判断那条到底是被当成普通域名（永不命中）还是被当成规则收录了。
  // 旧：  // 2026-11-09：路径条目（主机名/路径）同理——只对特定链接生效，必须让用户看得见。
  // 旧：  const tags = function (wild, path) {
  // 旧：    const arr = [];
  // 旧：    // 旧（2026-11-22 早先版本）：这里还区分「通配符 N 条 + 『*.』整站后缀 M 条」。
  // 旧：    //   归一化是编译细节，不该让用户面对两个数字；含 * / ? 的一律只算「通配」。
  // 旧：    // 旧：if (wild) {
  // 旧：    // 旧：  const sfx = wildSuffix;
  // 旧：    // 旧：  arr.push(sfx ? wild + ' 条通配【' + (wild - sfx) + ' 条通配符 + ' + sfx + ' 条「*.」整站后缀】' : wild + ' 条通配');
  // 旧：    // 旧：}
  // 旧：    if (wild) arr.push(wild + ' 条通配');
  // 旧：    if (path) arr.push(path + ' 条路径');
  // 旧：    return arr.length ? '（含 ' + arr.join('、') + '）' : '';
  // 旧：  };
  // 旧：  let s = '已更新' + (unchanged ? '（无变化）' : '') +
  // 旧：    '，云端黑名单' + b + '条' + tags(bw, pathB) +
  // 旧：    '，云端白名单' + w + '条' + tags(0, pathW);
  // 旧：  // 旧：if (ignoredB) s += '；已忽略黑名单 ' + ignoredB + ' 条（格式不合法或超出通配上限）';
  // 旧：  // 旧：if (ignoredW) s += '；已忽略白名单 ' + ignoredW + ' 条（格式不合法或超出通配上限）';
  // 旧：  // 2026-11-12：条数上限取消后「被忽略」只剩格式问题，文案不再提上限。
  // 旧：  if (ignoredB) s += '；已忽略黑名单 ' + ignoredB + ' 条（格式不合法）';
  // 旧：  if (ignoredW) s += '；已忽略白名单 ' + ignoredW + ' 条（格式不合法）';
  // 旧：  // 官网补录单独报一条：它既不是域名也不是路径，混进黑白条数里会让人以为名单凭空变多
  // 旧：  if (correctN) s += '；云端官网映射 ' + correctN + ' 条';
  // 旧：  // ★ 2026-11-23：云端例外同理单列 —— 它是「可推翻黑名单的放行规则」，与白名单语义不同，
  // 旧：  //   混进白名单条数会让用户以为只是普通信任域名。
  // 旧：  if (excN) s += '；云端例外 ' + excN + ' 条';
  // 旧：  // 只有走了备用通道才标注来源：默认直连时不必让用户看到技术细节
  // 旧：  if (source && source !== '云端接口') s += '（数据源：' + source + '）';
  // 旧：  return s;
  // 旧：}
  // 旧：function cloudCountsText(w, b, bw, ignoredW, ignoredB, unchanged, pathB, pathW, source, correctN, excN) {
  function cloudCountsText(w, b, bw, ignoredW, ignoredB, unchanged, pathB, pathW, source, correctN, excN, versionText, noticeText) {
    const en = sfIsEn();
    const sep = en ? ', ' : '、';
    const tags = function (wild, path) {
      const arr = [];
      if (wild) arr.push(wild + sfBi(' 条通配', ' wildcard entries'));
      if (path) arr.push(path + sfBi(' 条路径', ' path entries'));
      if (!arr.length) return '';
      return sfBi('（含 ' + arr.join(sep) + '）', ' (including ' + arr.join(sep) + ')');
    };
    let s = sfBi('已更新', 'Updated') + (unchanged ? sfBi('（无变化）', ' (no changes)') : '') +
      sfBi('，云端黑名单', ', cloud blocklist: ') + b + sfBi('条', ' entries') + tags(bw, pathB) +
      sfBi('，云端白名单', ', cloud allowlist: ') + w + sfBi('条', ' entries') + tags(0, pathW);
    if (ignoredB) s += sfBi('；已忽略黑名单 ', '; ignored blocklist entries: ') + ignoredB + sfBi(' 条（格式不合法）', ' (malformed)');
    if (ignoredW) s += sfBi('；已忽略白名单 ', '; ignored allowlist entries: ') + ignoredW + sfBi(' 条（格式不合法）', ' (malformed)');
    if (correctN) s += sfBi('；云端官网映射 ', '; cloud official-site mappings: ') + correctN + sfBi(' 条', ' entries');
    if (excN) s += sfBi('；云端例外 ', '; cloud exceptions: ') + excN + sfBi(' 条', ' entries');
    // 2026-12-16：显示名单分发日期（拉取完成时的状态行与刷新后的状态行都会带）
    if (versionText) s += versionText;
    if (source && source !== '云端接口') s += sfBi('（数据源：', ' (source: ') + source + (en ? ')' : '）');
    if (noticeText) s += noticeText;
    return s;
  }
  // 名单里含路径的条目数（`主机名/路径` 形式；通配条目单独统计）
  function countPathEntries(arr) {
    return (Array.isArray(arr) ? arr : []).filter(function (d) {
      const v = String(d == null ? '' : d);
      return v.indexOf('/') !== -1;
    }).length;
  }
  // 名单里含通配符（* / ?）的条目数
  // 2026-11-22：口径与 sanitizeCloudDomains 的新 wild 一致（按「写法里有没有 * / ?」），
  //   但这是**老快照的兜底**：快照里存的已是归一后的 `foo.com`，`*.foo.com` 早已看不到星号，
  //   因此这里对「整站后缀」那部分天然少数（少 1 条）；有 meta.wild 时一律优先用 meta。
  function countWildEntries(arr) {
    return (Array.isArray(arr) ? arr : []).filter(function (d) {
      const v = String(d == null ? '' : d);
      return v.indexOf('*') !== -1 || v.indexOf('?') !== -1;
    }).length;
  }

  // 「未生效条目」明细：把 dropped 的原文与原因摊开给用户看。
  // 只列前若干条，其余折成「等 N 条」——这里的目的不是搬运日志，而是让用户能立刻发现
  // 「我写的那条为什么没生效」（通配超上限、通配写法非法、中文通配标签是最常见的三种）。
  function renderCloudDropDetail(mw, mb, strayWhiteEntries) {
    const row = $('cloudDropRow');
    const el = $('cloudDropDetail');
    if (!row || !el) return;
    const parts = [];
    const pushAll = function (drops, tag) {
      (drops || []).forEach(function (d) {
        const entry = String((d && d.entry) || '');
        parts.push(tag + (entry ? entry : '(空)') + '：' + dropReasonText(d && d.reason));
      });
    };
    pushAll(mw.drops, '白名单 ');
    pushAll(mb.drops, '黑名单 ');
    const stray = (strayWhiteEntries || []).length;
    // 老快照（升级前写入）没有 drops 明细，只有计数：至少说清「有东西没生效、请重新同步」
    const known = ((mw && mw.dropped) || 0) + ((mb && mb.dropped) || 0);
    if (!parts.length && !known && !stray) { row.style.display = 'none'; el.textContent = ''; return; }
    let text = parts.join('；');
    if (stray) {
      const note = '白名单旧快照含 ' + stray + ' 条通配条目（不会生效，重新同步即可清除）' +
        '：' + strayWhiteEntries.slice(0, 10).join('、');
      text = text ? text + '；' + note : note;
    }
    const shown = parts.length + stray;
    const total = Math.max(known, shown);
    if (!text && total) text = '有 ' + total + ' 条未生效，请重新同步以查看原因';
    else if (total > shown) text += '（共 ' + total + ' 条未生效，仅列出前 ' + shown + ' 条）';
    el.textContent = text;
    row.style.display = '';
  }

  function refreshCloudListStatus() {
    const el = $('cloudListStatus');
    if (!el) return;
    const dropRow = $('cloudDropRow');
    const hideDrops = function () { if (dropRow) dropRow.style.display = 'none'; };
    if (!hasStorageLocal()) { el.textContent = '未同步（当前环境无扩展存储）'; hideDrops(); return; }
    PF.storage.local.get({ [SF_CLOUD_KEY_WHITE]: [], [SF_CLOUD_KEY_BLACK]: [], [SF_CLOUD_KEY_CORRECT]: [], [SF_CLOUD_KEY_EXCEPTION]: [], [SF_CLOUD_META_KEY]: {} }, (o) => {
      const w = (o[SF_CLOUD_KEY_WHITE] || []).length;
      // 官网补录条数：老快照没有这个键时退回 0，不影响黑白名单的既有展示
      const cN = (o[SF_CLOUD_KEY_CORRECT] || []).length;
      // ★ 2026-11-23：云端例外条数（老快照没有这个键时同样退回 0）
      const eN = (o[SF_CLOUD_KEY_EXCEPTION] || []).length;
      const b = (o[SF_CLOUD_KEY_BLACK] || []).length;
      const m = o[SF_CLOUD_META_KEY] || {};
      const t = Math.max((m.white && m.white.updated) || 0, (m.black && m.black.updated) || 0);
      // 两份名单都为空但存在同步元数据 → 云端确实同步过、只是内容为空，
      //   报「未同步」会让用户以为没生效（尤其此时还可能有被忽略的条目要展示）。
      if (!w && !b && !cN && !eN && !t) { el.textContent = '未同步'; hideDrops(); return; }
      const mb = m.black || {};
      const mw = m.white || {};
      // 通配数 / 忽略数优先取同步时记下的元数据；老快照没有这两个字段时回退到现场统计。
      // 2026-11-11：白名单已支持通配，「旧快照里的白名单通配条目不会生效」这条告警不再成立
      //   （它们现在照常生效），因此不再把白名单里的通配条目算作「已忽略」。
      // 旧：const strayWhiteWild = countWildEntries(o[SF_CLOUD_KEY_WHITE]);
      // 刷新后也要看得出上次是走备用通道拿到的（否则用户以为一直直连成功）
      const srcShown = (mw.source && mw.source !== '云端接口') ? mw.source
        : ((mb.source && mb.source !== '云端接口') ? mb.source : '');
      el.textContent = cloudCountsText(
        w, b,
        (mb.wild != null ? mb.wild : countWildEntries(o[SF_CLOUD_KEY_BLACK])),
        // 旧：Math.max(mw.dropped || 0, strayWhiteWild),   ← 白名单通配不再算忽略
        mw.dropped || 0,
        mb.dropped || 0,
        false,
        (mb.paths != null ? mb.paths : countPathEntries(o[SF_CLOUD_KEY_BLACK])),
        (mw.paths != null ? mw.paths : countPathEntries(o[SF_CLOUD_KEY_WHITE])),
        srcShown,
        (mw.correct != null ? mw.correct : cN),
        // 旧（2026-11-22 早先版本）：第 11 个实参是 mb.wildSuffix（整站后缀条数），已随口径合并删除。
        // 旧：(mb.wildSuffix || 0)
        // ★ 2026-11-23：第 11 个实参改为「云端例外条数」
        (mw.exceptions != null ? mw.exceptions : eN),
        // 2026-12-16：第 12 个实参 = 名单分发日期（旧 meta 无 version 时退回顶层 dist）
        // 2026-12-17（改进4）：标注版本 / 快照时间分别显示（旧 meta 无字段时退回 version）
        cloudVersionText(mw.version || m.dist, mb.version || m.dist,
          mw.labelVersion, mb.labelVersion, mw.snapshotAt, mb.snapshotAt),
        // 2026-12-17：第 13 个实参 = 前序通道被拒提示（刷新后仍显示）
        cloudSkippedNotice(mw.skipped, mb.skipped, srcShown)
      );
      // 未生效条目的明细（原文 + 原因）直接列在下面：此前只在 console 里，用户看不到
      // 旧：白名单里含 * / ? 的条目一律列为「不会生效」的杂项；2026-11-11 起白名单也支持通配，
      //   这类条目照常生效，不再列举（保留变量名是为了不动 renderCloudDropDetail 的签名）。
      // const strayWhiteEntries = (o[SF_CLOUD_KEY_WHITE] || []).filter(function (d) {
      //   const v = String(d == null ? '' : d);
      //   return v.indexOf('*') !== -1 || v.indexOf('?') !== -1;
      // });
      const strayWhiteEntries = [];
      renderCloudDropDetail(mw, mb, strayWhiteEntries);
      // 同步时间放在 title 里：正文只保留用户要的那句，鼠标悬停仍能看到上次同步时刻
      if (t) {
        // ★ 2026-11-30（无头审计）：整句是「上次同步 + 时间 + 备用通道」现拼的，
        //   属性没法靠后置替换（整串查不到词典），改为生成时双语。
        const srcsZh = [], srcsEn = [];
        if (mw && mw.source && mw.source !== '云端接口') { srcsZh.push('白名单 ' + mw.source); srcsEn.push('Allowlist ' + mw.source); }
        if (mb && mb.source && mb.source !== '云端接口') { srcsZh.push('黑名单 ' + mb.source); srcsEn.push('Blocklist ' + mb.source); }
        el.title = sfBi(
          '上次同步 ' + formatAbsTime(t) + (srcsZh.length ? '（备用通道：' + srcsZh.join('；') + '）' : ''),
          'Last synced ' + formatAbsTime(t) + (srcsEn.length ? ' (fallback channel: ' + srcsEn.join('; ') + ')' : '')
        );
      }
    });
  }

  // 单次请求带超时：AbortController 到点即中止，避免「网络半死」时按钮永远转圈
  async function fetchWithTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, ms || SF_CLOUD_FETCH_TIMEOUT);
    try {
      return await fetch(url, Object.assign({ cache: 'no-store', signal: ctrl.signal }, opts || {}));
    } finally {
      clearTimeout(timer);
    }
  }

  // 按「直连 Worker → GitHub raw → 各公共反代 → Gitee raw」生成候选通道。
  // 只有直连通道带 API Key：把密钥发给第三方反代等于公开密钥。
  // 顺序即优先级：GitHub 系全部在前，Gitee 只作最后一跳（用户要求：优先 GitHub，失败才用 Gitee）。
  function cloudUrlCandidates(type) {
    const q = type === 'white' ? 'white' : 'black';
    const file = (q === 'white' ? 'whitelist.json' : 'blacklist.json') +
      (SF_CLOUD_MIRROR_ENCRYPTED ? '.enc' : '');
    const raw = 'https://raw.githubusercontent.com/' + SF_CLOUD_MIRROR_REPO + '/' +
      SF_CLOUD_MIRROR_BRANCH + '/' + SF_CLOUD_MIRROR_DIR + '/' + file;
    const out = [{
      name: '云端接口',
      // ★ 2026-11-28（v1.14.9）：服务端给 /list 加了 5 分钟缓存，用来挡住「循环拉接口」的滥用。
      //   但用户点「从云端更新」是**手动动作**，多半刚改完名单、就想立刻看到效果，
      //   拿到 5 分钟前的旧份会以为「没更新成功」。所以手动拉取带 nocache=1。
      //   服务端对它设了 60 秒最短刷新间隔（防止这个参数自己变成绕过缓存的通道）：
      //   最坏情况拿到的是 60 秒前的数据，既不会「点了没反应」，也不会被拿来刷上游。
      url: SF_CLOUD_API + '?type=' + q + '&nocache=1&_=' + Date.now(),
      headers: { 'X-API-Key': SF_CLOUD_API_KEY },
      mirror: false,
      enc: false
    }];
    // 镜像通道拿到的都是密文：enc:true 让 fetchCloudList 多走一步本地解密
    out.push({ name: 'GitHub 镜像', url: raw + '?_=' + Date.now(), headers: {}, mirror: true, enc: SF_CLOUD_MIRROR_ENCRYPTED });
    SF_GH_PROXIES.forEach(function (p) {
      out.push({ name: p.name + ' 代理', url: p.prefix + raw, headers: {}, mirror: true, enc: SF_CLOUD_MIRROR_ENCRYPTED });
    });
    // Gitee 兜底：走的是自己的域名与 CDN，不受 github.com / raw.githubusercontent.com /
    // 各反代的可用性影响；gitee:true 让上面的「镜像未发布」短路判断分开计数
    // （GitHub 404 不代表 Gitee 也没有）。
    if (SF_GITEE_MIRROR_ENABLED) {
      out.push({
        name: 'Gitee 镜像',
        url: SF_GITEE_MIRROR_RAW + file + '?_=' + Date.now(),
        headers: {},
        mirror: true,
        enc: SF_CLOUD_MIRROR_ENCRYPTED,
        gitee: true
      });
    }
    return out;
  }

  // base64 → Uint8Array（不用 atob 的字符串遍历写法在超大输入上会慢，这里按块处理）
  function sfB64ToBytes(b64) {
    const s = atob(String(b64 || '').replace(/-/g, '+').replace(/_/g, '/'));
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  // 解开 tools/encrypt_cloud.js 生成的密文信封（PBKDF2-SHA256 + AES-256-GCM）。
  // 口令错了 → OperationError；内容被改过 → GCM 校验失败（同样是 OperationError），
  //   两种情况都直接抛错，绝不把「解不开」当成「名单为空」写进本地。
  async function decryptCloudSnapshot(env) {
    if (!env || env._enc !== SF_CLOUD_ENC_TAG) {
      throw new Error('不是加密快照（缺少 ' + SF_CLOUD_ENC_TAG + ' 标记）');
    }
    if (!(window.crypto && window.crypto.subtle)) {
      throw new Error('当前环境不支持 WebCrypto，无法解密快照');
    }
    const enc = new TextEncoder();
    const baseKey = await crypto.subtle.importKey(
      'raw', enc.encode(SF_CLOUD_ENC_PASS), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: sfB64ToBytes(env.salt), iterations: env.iter || 120000, hash: 'SHA-256' },
      baseKey, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    let plain;
    try {
      // WebCrypto 的 AES-GCM 约定：密文末尾 16 字节就是认证 tag（与 Node 端拼接方式一致）
      plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: sfB64ToBytes(env.iv) }, key, sfB64ToBytes(env.data));
    } catch (e) {
      throw new Error('快照解密失败（口令不匹配或文件被改动），已拒绝写入本地名单');
    }
    return JSON.parse(new TextDecoder().decode(plain));
  }

  // 旧：async function fetchCloudList(type) {
  async function fetchCloudList(type, minDate, minHash) {
    const cands = cloudUrlCandidates(type);
    const errs = [];
    const skipped = [];   // 2026-12-17（改进3）：被拒/失败的通道原因，跟随成功结果返回给状态行
    // 两套短路标记必须分开：GitHub 侧 404（快照没发布）不代表 Gitee 也没有；
    //   合成一个会让 Gitee 兜底被误跳过，等于白加。
    let ghMirrorMissing = false;   // GitHub raw + 各反代整批不可用（404/403）
    let giteeMissing = false;      // Gitee raw 不可用（仓库不存在 / 分支或目录不同 / 未同步）
    const isWhite = type === 'white';
    const name = isWhite ? '白名单' : '黑名单';

    for (let i = 0; i < cands.length; i++) {
      const c = cands[i];
      if (c.mirror && (c.gitee ? giteeMissing : ghMirrorMissing)) continue;
      try {
        const res = await fetchWithTimeout(c.url, { headers: c.headers },
          c.name === '云端接口' ? SF_CLOUD_API_TIMEOUT : SF_CLOUD_FETCH_TIMEOUT);
        /* 2026-12-16：读取响应头（跨域自定义头已在 Worker 的 Access-Control-Expose-Headers 暴露）。
           · X-Data-Stale: 1 —— Worker 在上游双源都失败时发的旧缓存副本，直接拒绝，绝不写入；
           · X-List-Version —— JSON 缺 version 时的名单分发日期兜底；
           · Last-Modified —— 镜像/代理响应头的最后修改时间（镜像日期兜底）；
           · X-Data-Source / X-Cache-Age —— 状态行与排查用。 */
        const hdr = function (name) {
          try { return res.headers && typeof res.headers.get === 'function' ? res.headers.get(name) : null; } catch (e) { return null; }
        };
        const hdrStale = hdr('X-Data-Stale');
        const hdrListDate = cloudVersionOf(hdr('X-List-Version'));
        const hdrLastMod = cloudVersionOf(hdr('Last-Modified'));
        const hdrCacheAge = hdr('X-Cache-Age');
        if (String(hdrStale || '') === '1') {
          throw new Error('服务端返回旧缓存副本（X-Data-Stale），已拒绝写入');
        }
        const text = await res.text();
        if (!res.ok) {
          if (res.status === 401) throw new Error('鉴权失败：API Key 与 worker 的 LIST_API_KEY 不一致');
          if (c.mirror && (res.status === 404 || res.status === 403 || res.status === 400)) {
            // 镜像还没发布 / 反代拒绝：同一侧的后续通道拿的也是同一个 404，直接跳过
            if (c.gitee) giteeMissing = true; else ghMirrorMissing = true;
            errs.push(c.name + '：镜像未发布（HTTP ' + res.status + '）');
            skipped.push(c.name + '：镜像未发布（HTTP ' + res.status + '）');
            continue;
          }
          throw new Error('HTTP ' + res.status);
        }
        let json;
        try { json = JSON.parse(text); } catch (e) { throw new Error('返回的不是合法 JSON'); }
        // 2026-12-16：加密信封在解密前先读它的分发日期（version 优先，旧信封退回 at）
        // 2026-12-17（改进4）：分别取信封的 version 与 at，二者与 Last-Modified 取最晚者，
        //   防止「信封 version 还是旧值、但 at 已是本次真实打包时间」时丢掉真实快照时间。
        const envVersion = c.enc ? cloudVersionOf(json && json.version) : '';
        const envAt = c.enc ? cloudVersionOf(json && json.at) : '';
        // 加密快照：JSON 外壳解开后才是真正的名单对象，后面所有步骤完全复用。
        // 解密失败（口令不匹配 / 文件被篡改）对每个反代都是同一个结果，不必挨个重试。
        if (c.enc) {
          try {
            json = await decryptCloudSnapshot(json);
          } catch (de) {
            const err = new Error(de && de.message ? de.message : '快照解密失败');
            err.noRetry = true;
            throw err;
          }
        }
        /* 2026-12-16：日期护栏（核心修复）——
           上次成功写入时记录了名单分发日期（minDate），这次候选数据必须能识别日期且不得更早：
             · 名单日期（内层 JSON version）早于上次 → 拒绝该通道；
             · 加密镜像信封日期（envVersion / Last-Modified）早于上次 → 拒绝该通道；
             · 两边都认不出日期且有基线 → 无法确认，同样拒绝（宁可不更新也不倒退）。
           抛普通 Error（不设 noRetry），让循环继续尝试后面的通道。 */
        /* 2026-12-17：JSON 内版本 / 响应头版本 / 镜像信封版本 / Last-Modified 可能新旧不一
           （例如内层 JSON 的 version 是旧的手写日期，而打包时已自动把新时间戳写进信封/响应头），
           统一取最晚的一个作为本次候选日期；只要最晚的那个不早于基线就接受。
           这样手动编辑过的 JSON 即使旧 version 没改，也不会被自己更新的快照拦住。 */
        const listDate = cloudVersionNewest(cloudVersionOf(json), hdrListDate);
        const mirrorDate = c.mirror
          ? cloudVersionNewest(cloudVersionNewest(envVersion, envAt), hdrLastMod)
          : '';
        const candidateDate = cloudVersionNewest(listDate, mirrorDate);
        const prevDate = cloudDateOf(minDate);
        // minDate 现在是完整版本（时间戳），用 cloudVersionOf 而不是 cloudDateOf 取基线
        const prevVer = cloudVersionOf(minDate) || cloudDateOf(minDate);
        if (prevVer) {
          if (candidateDate && cloudVersionOlder(candidateDate, prevVer)) {
            const shown = cloudDateOf(candidateDate) || candidateDate;
            const prevShown = cloudDateOf(prevVer) || prevVer;
            throw new Error((c.mirror ? '加密镜像日期 ' : '名单日期 ') + shown + ' 早于上次更新的 ' + prevShown + '，已拒绝写入');
          }
          if (!candidateDate) {
            const prevShown = cloudDateOf(prevVer) || prevVer;
            throw new Error('无法识别名单日期，无法确认不早于上次更新的 ' + prevShown + '，已拒绝写入');
          }
        }
        // ★ 2026-11-12：白名单 JSON 除 domains 外还可带 correct_sites（品牌词 → 正确官网），
        //   两份数组互不影响：extractCloudArray 只认 domains，这里单独抽官网补录。
        const correct = isWhite ? normalizeCloudCorrect(json && json.correct_sites) : [];
        // ★ 2026-11-23：白名单 JSON 还可带 exceptions（云端例外，可推翻云端黑名单）。
        //   与 domains 走同一套清洗（sanitizeCloudDomains），但独立一份结果：
        //   例外条目全被丢弃时不中止同步 —— 它只是「少了一层兜底」，不该拖累黑白名单落盘。
        const excRes = isWhite
          ? normalizeCloudListEx({ domains: (json && Array.isArray(json.exceptions)) ? json.exceptions : [] },
            { allowWild: true, listKind: 'cloudException' })
          : { list: [], dropped: [], wild: [] };
        const raws = extractCloudArray(json);
        // 结构都认不出来（例如 Worker 返回了 {error:...}）→ 换通道，别写空名单
        if (!raws) throw new Error('返回的结构无法识别（找不到域名数组）');
        // 2026-11-11：黑白名单都允许通配（白名单原先 allowWild:false，含 * / ? 的条目被丢弃）
        // 旧：const r = normalizeCloudListEx(json, { allowWild: !isWhite });
        // 2026-11-12：listKind 让预检与运行期用**同一份策略**（六份名单各自的通配护栏）。
        const r = normalizeCloudListEx(json, { allowWild: true, listKind: isWhite ? 'cloudWhite' : 'cloudBlack' });
        // 有条目但全被丢弃 → 中止（否则等于把这份名单清空，用户却以为同步成功）
        // 这是**数据问题**，换通道也救不了，标记 noRetry 直接抛出
        if (raws.length && !r.list.length) {
          const err = new Error('云端' + name + ' ' + r.dropped.length + ' 条全部无效，已中止同步（' +
            dropReasonBrief(r.dropped) + '）');
          err.noRetry = true;
          throw err;
        }
        // 原本就是空数组 → 允许（例如白名单暂时清空），状态行会显示 0 条，不会被误解
        r.source = c.name;
        // 2026-12-16：本次写入所依据的名单分发日期（展示 + 写入 meta 作为下次护栏基线）
        // 2026-12-17（改进4）：version 永远是各来源最大值（展示优先真实快照时间）；
        //   labelVersion=名单自身标注/响应头版本，snapshotAt=镜像信封/Last-Modified 快照时间。
        r.version = candidateDate || '';
        r.listDate = listDate;
        r.mirrorDate = mirrorDate;
        r.labelVersion = listDate || '';
        r.snapshotAt = mirrorDate || '';
        r.cacheAge = hdrCacheAge || '';
        r.correct = correct;
        // 云端例外：真正生效的条目 + 被丢弃明细（与白名单同源）
        r.exceptions = excRes.list || [];
        r.excDropped = excRes.dropped || [];
        // 2026-12-17（改进2）：内容指纹，供「同时间戳不同内容」防覆盖与后续排查使用
        r.hash = isWhite
          ? cloudContentSig([r.list, r.exceptions, correct])
          : cloudContentSig([r.list]);
        if (prevVer && minHash && r.hash !== minHash && !cloudVersionOlder(prevVer, r.version) && !cloudVersionOlder(r.version, prevVer)) {
          throw new Error('同一时间戳 ' + (cloudDateOf(r.version) || r.version) + ' 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入');
        }
        // Worker 会在响应头里注明这份名单最终取自 GitHub 还是 Gitee 镜像，
        // 转发到状态行（「数据源：云端接口·Gitee」），否则源站切换了用户完全看不出来。
        if (c.name === '云端接口') {
          try {
            const ds = hdr('X-Data-Source');
            if (ds) r.dataSource = String(ds).slice(0, 20);
          } catch (e) { /* 读不到头不影响同步结果 */ }
        }
        if (c.name !== '云端接口') console.log('[云端名单] ' + name + ' 经备用通道「' + c.name + '」获取成功');
        r.skipped = skipped.slice(0, 6);
        if (r.skipped.length) console.warn('[云端名单] ' + name + ' 前序通道被拒：', r.skipped);
        return r;
      } catch (e) {
        if (e && e.noRetry) throw e;
        const msg = (e && e.message) ? e.message : '网络错误';
        const why = c.name + '：' + (/abort/i.test(msg) || msg === 'The user aborted a request.' ? '超时' : msg);
        errs.push(why);
        skipped.push(why);
      }
    }
    throw new Error('所有通道均失败（' + (function () {
      // 头部几条有代表性，但 Gitee（最后一跳）的失败原因同样关键，
      //   只截前 4 条会把「Gitee 为什么也不行」整段吞掉。
      const head = errs.slice(0, 3);
      const last = errs.length > head.length ? errs[errs.length - 1] : null;
      const shown = head.concat(last && head.indexOf(last) === -1 ? [last] : []);
      return shown.join('；') + (errs.length > shown.length ? ' 等' : '');
    })() + '）');
  }

  // 一次拉取黑 + 白两份云端名单并整体覆盖本地快照。
  // 合并成一个按钮的原因：两份名单本来就是同一次部署的产物，分开点会出现
  // 「黑名单已更新、白名单还是旧的」这种过期组合，状态行也没法一次报全。
  async function updateCloudLists(btn) {
    if (!SF_CLOUD_API_KEY) {
      setCloudStatus('未配置 API Key：请先在 ui/options.js 填入 SF_CLOUD_API_KEY');
      return;
    }
    if (!hasStorageLocal()) { setCloudStatus('当前环境不支持扩展存储'); return; }
    const orig = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = '同步中…'; }
    // 2026-11-12：文案里的「黑白名单」会读成「黑白·名单」，加一个斜杠断词
    setCloudStatus('正在从云端拉取黑/白名单…');
    try {
      /* 2026-12-16：先读本地快照与上次记录的分发日期，再把「上次日期」作为下界传给拉取。
         旧做法先拉后读：拉取过程中没有基线，旧接口副本 / 旧加密镜像会直接覆盖新名单。 */
      const cur = await new Promise((resolve) => {
        PF.storage.local.get({
          [SF_CLOUD_KEY_WHITE]: [], [SF_CLOUD_KEY_BLACK]: [], [SF_CLOUD_KEY_CORRECT]: [], [SF_CLOUD_KEY_EXCEPTION]: [], [SF_CLOUD_META_KEY]: {}
        }, resolve);
      });
      const prevMeta = cur[SF_CLOUD_META_KEY] || {};
      const prevWhiteDate = cloudStoredVersion(prevMeta.white);
      const prevBlackDate = cloudStoredVersion(prevMeta.black);
      // 两份并行拉取；任一失败都会抛错，此时本地不做任何写入（不会出现半新半旧）
      // fetchCloudList 返回的是 { list, wild, dropped }：list 已经是「会真正生效」的条目
      // 旧：const lists = await Promise.all([fetchCloudList('white'), fetchCloudList('black')]);
      const prevWhiteHash = prevMeta.white && prevMeta.white.hash;
      const prevBlackHash = prevMeta.black && prevMeta.black.hash;
      const lists = await Promise.all([
        fetchCloudList('white', prevWhiteDate, prevWhiteHash),
        fetchCloudList('black', prevBlackDate, prevBlackHash)
      ]);
      const white = lists[0];
      const black = lists[1];
      /* 写入前双保险：再按同一基线核对一次（防止 fetchCloudList 被单独调用、或实现分叉）。 */
      const tooOld = function (label, candDate, prevDate) {
        if (!prevDate) return '';
        const prevShown = cloudDateOf(prevDate) || prevDate;
        if (!candDate) return label + '缺少分发日期，无法确认不早于上次更新的 ' + prevShown + '，已拒绝写入';
        if (cloudVersionOlder(candDate, prevDate)) {
          return label + '日期 ' + (cloudDateOf(candDate) || candDate) + ' 早于上次更新的 ' + prevShown + '，已拒绝写入';
        }
        return '';
      };
      const equalVer = function (a, b) {
        return !!a && !!b && !cloudVersionOlder(a, b) && !cloudVersionOlder(b, a);
      };
      const conflictMsg = function (label, candHash, prevHash, candDate, prevDate) {
        if (prevHash && candHash && candHash !== prevHash && equalVer(candDate, prevDate)) {
          return label + '同一时间戳 ' + (cloudDateOf(candDate) || candDate) + ' 但内容与上次同步不同，疑似旧快照或冲突，已拒绝写入';
        }
        return '';
      };
      const rejectMsg = tooOld('白名单', white.version, prevWhiteDate) || tooOld('黑名单', black.version, prevBlackDate) ||
        conflictMsg('白名单', white.hash, prevWhiteHash, white.version, prevWhiteDate) ||
        conflictMsg('黑名单', black.hash, prevBlackHash, black.version, prevBlackDate);
      if (rejectMsg) throw new Error(rejectMsg);
      // 镜像覆盖：云端这份直接替换旧快照（不是并集），云端删掉的条目才会真正失效
      const diff = function (prev, next) {
        const p = new Set(prev || []);
        const n = new Set(next);
        return {
          added: next.filter(function (d) { return !p.has(d); }).length,
          removed: (prev || []).filter(function (d) { return !n.has(d); }).length
        };
      };
      // 顺序也纳入比较：云端重排但内容相同时，没必要重写 → 不触发后台/各标签页重新注入
      const sameList = function (a, b) {
        const x = a || [];
        if (x.length !== b.length) return false;
        for (let i = 0; i < x.length; i++) { if (x[i] !== b[i]) return false; }
        return true;
      };
      const sameW = sameList(cur[SF_CLOUD_KEY_WHITE], white.list);
      const sameB = sameList(cur[SF_CLOUD_KEY_BLACK], black.list);
      // 官网补录是对象数组，sameList 只比字符串；用「序列化后逐字比较」等价实现，
      //   顺序也算变化（云端重排同样没必要写盘，与黑白名单口径一致）。
      const sameC = JSON.stringify(cur[SF_CLOUD_KEY_CORRECT] || []) === JSON.stringify(white.correct || []);
      // ★ 2026-11-23：云端例外同样按「序列化逐字比较」（字符串数组，顺序也算变化）
      const sameE = JSON.stringify(cur[SF_CLOUD_KEY_EXCEPTION] || []) === JSON.stringify(white.exceptions || []);
      const dw = diff(cur[SF_CLOUD_KEY_WHITE], white.list);
      const db = diff(cur[SF_CLOUD_KEY_BLACK], black.list);
      const now = Date.now();
      const meta = Object.assign({}, cur[SF_CLOUD_META_KEY] || {});
      // wild / dropped 一并落盘：刷新页面后状态行仍能报出「含 N 条通配、忽略 M 条」，
      //   不用等到下次点同步才知道上次丢过东西。
      // drops 是**明细**（原文 + 原因码），上限 40 条：只在设置页展示，不必全存，
      //   但要保证「为什么这条没生效」能直接看到，而不是只在控制台里躺一份。
      meta.white = {
        updated: now, count: white.list.length, pulled: white.list.length + white.dropped.length,
        added: dw.added, removed: dw.removed, wild: white.wild.length, dropped: white.dropped.length,
        paths: white.paths || 0, drops: white.dropped.slice(0, 40),
        correct: (white.correct || []).length,
        // ★ 2026-11-23：云端例外条数（状态行展示用；0 时不显示）
        exceptions: (white.exceptions || []).length,
        source: white.source || '云端接口',
        // 2026-12-16：本次写入所依据的名单分发日期（下次同步的拒旧基线）
        version: white.version || '',
        // 2026-12-17：内容指纹 + 前序通道被拒原因（下次防冲突 / 刷新后仍能显示提示）
        hash: white.hash || '',
        skipped: white.skipped || [],
        // 2026-12-17（改进4）：分别记录名单标注版本与真实快照时间（状态行可分别展示）
        labelVersion: white.labelVersion || '',
        snapshotAt: white.snapshotAt || ''
      };
      meta.black = {
        updated: now, count: black.list.length, pulled: black.list.length + black.dropped.length,
        added: db.added, removed: db.removed, wild: black.wild.length, dropped: black.dropped.length,
        paths: black.paths || 0, drops: black.dropped.slice(0, 40),
        // 旧（2026-11-22 早先版本）：wildSuffix —— 整站后缀条数，口径已合并，不再落盘。
        // 旧：wildSuffix: black.wildSuffix || 0,
        source: black.source || '云端接口',
        // 2026-12-16：同上
        version: black.version || '',
        // 2026-12-17：同上
        hash: black.hash || '',
        skipped: black.skipped || [],
        // 2026-12-17（改进4）：同上
        labelVersion: black.labelVersion || '',
        snapshotAt: black.snapshotAt || ''
      };
      // 2026-12-16：顶层记录「最近一次同步的名单分发日期」（两份取较新者），供展示/排查
      meta.dist = (white.version && black.version)
        ? (white.version > black.version ? white.version : black.version)
        : (white.version || black.version || prevMeta.dist || '');
      // 内容没变就只写 meta：此前无条件 set 会触发 onChanged → 后台重注入 + 四个缓存清空，
      //   一份干净的名单也跟着抖一下。
      const payload = { [SF_CLOUD_META_KEY]: meta };
      if (!sameW) payload[SF_CLOUD_KEY_WHITE] = white.list;
      // 官网补录与白名单同源同批，但独立成键：任何一份名单单独变化都不影响另一份的落盘判断
      if (!sameC) payload[SF_CLOUD_KEY_CORRECT] = white.correct || [];
      // ★ 2026-11-23：云端例外与白名单同源同批，同样独立成键（单独变化不影响其它名单落盘）
      if (!sameE) payload[SF_CLOUD_KEY_EXCEPTION] = white.exceptions || [];
      if (!sameB) payload[SF_CLOUD_KEY_BLACK] = black.list;
      await new Promise((resolve) => {
        PF.storage.local.set(payload, resolve);
      });
      if (PF.runtime.lastError) throw new Error(PF.runtime.lastError.message || '写入失败');
      refreshCloudListStatus();
      const srcNote = (white.source && white.source !== '云端接口') || (black.source && black.source !== '云端接口')
        ? (white.source || black.source)
        // 走的是 Worker 直连，但 Worker 自己换了源站（GitHub→Gitee）时也要标出来
        : ((white.dataSource || black.dataSource)
          ? '云端接口·' + (white.dataSource === black.dataSource
            ? white.dataSource : (white.dataSource || '') + '/' + (black.dataSource || ''))
          : '');
      setCloudStatus(cloudCountsText(
        white.list.length, black.list.length, black.wild.length,
        white.dropped.length, black.dropped.length, sameW && sameB,
        black.paths || 0, white.paths || 0,    // 形参顺序：pathB, pathW
        srcNote,
        (white.correct || []).length
        // 旧（2026-11-22 早先版本）：第 11 个实参是 black.wildSuffix，口径合并后删除。
        // 旧：black.wildSuffix || 0
        // ★ 2026-11-23：第 11 个实参改为云端例外条数
        , (white.exceptions || []).length,
        // 2026-12-16：第 12 个实参 = 本次拉取到的名单分发日期（拉取完成即显示）
        // 2026-12-17（改进4）：附带标注版本 / 快照时间，日期不同时分别显示
        cloudVersionText(white.version, black.version,
          white.labelVersion, black.labelVersion, white.snapshotAt, black.snapshotAt),
        // 2026-12-17：第 13 个实参 = 前序通道被拒 / 已改用备用通道的提示
        cloudSkippedNotice(white.skipped, black.skipped, srcNote)
      ));
      // 旧（2026-11-22 早先版本）：曾额外打印「其中整站后缀 N」；口径合并后回到单一通配数。
      // 旧：console.log('[云端名单] 黑', black.list.length, '条（通配', black.wild.length,
      // 旧：  '，其中整站后缀', black.wildSuffix || 0, '／忽略', black.dropped.length,
      // 旧：  '；新增', db.added, '/ 移除', db.removed,
      // 旧：  '）；白', white.list.length, '条（忽略', white.dropped.length,
      // 旧：  '；新增', dw.added, '/ 移除', dw.removed, '）');
      console.log('[云端名单] 黑', black.list.length, '条（通配', black.wild.length,
        '/ 忽略', black.dropped.length, '；新增', db.added, '/ 移除', db.removed,
        '）；白', white.list.length, '条（忽略', white.dropped.length,
        '；新增', dw.added, '/ 移除', dw.removed, '）',
        meta.dist ? '；名单日期 ' + meta.dist : '');
      // 被忽略的条目一定要可见：控制台里给出原文与原因，用户/作者才有办法修名单
      if (black.dropped.length || white.dropped.length) {
        console.warn('[云端名单] 以下条目未生效：', white.dropped.concat(black.dropped));
      }
      showToast();
    } catch (e) {
      setCloudStatus('名单同步失败：' + (e && e.message ? e.message : '未知错误'));
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = orig; }
    }
  }

  // 2026-11-12：通配说明由 analyzer 的**策略对象**生成，而不是全部写死在 HTML 里。
  //   为什么：六份名单（云端黑/白、内置黑/白、自定义黑/白）的通配护栏现在可以分别开关
  //   （analyzer.LIST_WILD_POLICY），文案若写死，改了策略就会出现「页面说不能写、其实能写」
  //   这种最误导人的不一致。这里只在既有说明后追加一段「当前生效策略」，原有解释保持不动。
  /* 5.33：页面级 IIFE 各自兜住自己 —— 「通配说明」挂了不该连累「云端名单按钮绑定」。
     （5.32 那次事故正是这里抛错，把整个模块的求值带走了。） */
  try {
    (function initWildHelp() {
      function fill() {
        const A = (typeof window !== 'undefined' && window.SF_ANALYZER) || null;
        if (!A || typeof A.wildHelpLines !== 'function') return;
        const block = function (kind) {
          // ★ 2026-11-30：这几行是 analyzer 里生成的中文说明（含通配语义细节），
          //   走设置页词典逐行翻译；译不出的行原样保留（宁可留中文，也不产出半句英文）。
          // ★ 2026-11-30（无头审计）：原来把 4~5 行 join(' ') 成**一个文本节点**再插进 DOM。
          //   本页脚本执行时语言往往还没从 storage 读回来（SFI18N.lang 仍是 zh），于是先插了中文；
          //   等语言生效，观察器只能按「整节点」查词典，而这个长串从来不在词典里 → 整块留中文。
          //   现在每行包一个 <span>，观察器就能逐行命中。
          const lines = A.wildHelpLines(kind).map(function (l) {
            const t = translate(l);
            return '<span class="wline">' + t + '</span>';
          });
          return '<br><b>' + sfBi('当前生效策略', 'Active policy') + '</b>' + sfBi('：', ': ') + lines.join(' ');
        };
        const jobs = [
          ['hxewy5k5Ol9hGfa8FSKkjc', 'customWhite', false],   // 自定义白名单 hint
          ['DuU6p8uIlapO2ICPNd88hI', 'customBlack', false],   // 自定义黑名单 hint
          ['SF_CLOUD_WILD_ROW', 'cloudBlack', true]           // 关于页「通配支持」整行（取 .av 单元格）
        ];
        jobs.forEach(function (j) {
          const el = document.querySelector('[data-page-node-id="' + j[0] + '"]');
          if (!el || el.getAttribute('data-wild-help') === '1') return;
          const host = j[2] ? (el.querySelector('.av') || el) : el;
          host.insertAdjacentHTML('beforeend', block(j[1]));
          el.setAttribute('data-wild-help', '1');
        });
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill);
      else fill();
    })();
  } catch (e) {
    console.error('[SilverFoxBlocker][设置页] 通配说明 初始化失败（其余功能不受影响）：', e);
  }

  try {
    (function initCloudListSync() {
      function bind() {
        const b = $('cloudPullList');
        if (b) b.addEventListener('click', function () { updateCloudLists(b); });
        refreshCloudListStatus();
      }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
      else bind();
    })();
  } catch (e) {
    console.error('[SilverFoxBlocker][设置页] 云端名单按钮绑定 初始化失败（其余功能不受影响）：', e);
  }

  /* 对外只这几个：状态刷新给「保存设置 / 名单变更」后的重绘用，fetch 给需要提前取数的地方用。
     其余（归一、解密、候选 URL）是实现细节 —— 外部直接调会绕过「先解密再归一」的顺序。 */
  return {
    fetch: fetchCloudList,
    refreshStatus: refreshCloudListStatus
  };
}
