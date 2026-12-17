/*
 * src/domain/lists/index.js —— 名单服务（原 rules/analyzer.js 41-313 + 348-1183 + 1621-1631）
 *
 * 职责（单一）：六类名单的编译、匹配、动态注入、三层例外优先矩阵、官网域名查表。
 *   · 不评分、不产检测结论（那是 engine 的事）；
 *   · 不碰 DOM / storage / fetch（名单数据来自 kernel/data-source.js 的 DATA）；
 *   · 缓存失效走 kernel 的 caches 槽位，不反向调用 engine。
 *
 * 本步是「搬家」：逐行搬出，逻辑一句没改。只有两处改名——
 *   IOCS.* → DATA.*   （数据取用点收拢到 kernel/data-source.js，1.2 步改成纯 import）
 *   _xxxCache → caches.xxx（切断 lists → engine 的反向依赖）
 * isOfficialDomain 从 engine 挪到这里：它是名单查表，不是评分。
 */
import { DATA } from '../../kernel/data-source.js';
import { M } from '../../i18n/message.js';
import { _CACHE_MISS, _lruGet, _lruPut, _memoHost } from '../../kernel/lru.js';
import { caches } from '../../kernel/cache-slots.js';


  // ============ 六类名单的统一文案（唯一事实来源）============
  // 名单命中后要告诉用户「依据是哪一张名单」，此前文案散落在 analyzer / content / popup 三处，
  //   改一处漏一处（例如云端白名单一度被写成「扩展内置的官方可信域名表」）。
  //   现全部从这里取，三处消费方不再各写一套：
  //     cloudBlack / cloudWhite     — 云端黑/白名单（「关于 → 从云端更新名单」同步下来的）
  //     builtinBlack / builtinWhite — 扩展内置黑/白名单（随扩展发布的 iocs.js）
  //     customBlack / customWhite   — 自定义黑/白名单（用户在本机「规则与名单」里自己填的）
  // 措辞约定：黑名单统一「已强制判定为危险并拦截」，白名单统一「未进入评分引擎」。
  // ★ 2026-12-01：detail 必须成对存双语，**在 listReason() 调用时**才求值。
  //   旧写法是纯中文字符串，问题有两层：
  //     ① 从来没有英文版 —— 英文界面里 label 被词典译成 "Cloud blacklist" 后，
  //        detail 仍是中文整句，于是「标题英文、依据中文」（popup 尤其明显，
  //        它只翻译 label、detail 直接输出）；
  //     ② 就算改写成双语调用，写在这个对象里也是**模块加载时**求值一次，
  //        那时 i18n 往往还没 ready，语言会被永久固化成中文。
  //   因此这里只存数据（[中文, 英文]），由 listReason() 在每次生成 reasons 时取当前语言。
  //   label 保持中文常量：它由 UI 层（popup 的 SFI18N.t / 浮层的 DOM 词典）翻译。
  const LIST_TEXT = {
    cloudBlack: { label: M('LBL_LIST_CLOUD_BLACK'), detail: M('LIST_CLOUD_BLACK_DETAIL') },
    builtinBlack: { label: M('LBL_LIST_BUILTIN_BLACK'), detail: M('LIST_BUILTIN_BLACK_DETAIL') },
    customBlack: { label: M('LBL_LIST_CUSTOM_BLACK'), detail: M('LIST_CUSTOM_BLACK_DETAIL') },
    cloudWhite: { label: M('LBL_LIST_CLOUD_WHITE'), detail: M('LIST_CLOUD_WHITE_DETAIL') },
    builtinWhite: { label: M('LBL_LIST_BUILTIN_WHITE'), detail: M('LIST_BUILTIN_WHITE_DETAIL') },
    customWhite: { label: M('LBL_LIST_CUSTOM_WHITE'), detail: M('LIST_CUSTOM_WHITE_DETAIL') },
    // 2026-11-09：路径级条目（主机名/路径）。单列两条是为了让用户一眼看出
    //   「放行/拦截的只是这个链接」，而不是以为整站被放行或整站被封。
    cloudBlackPath: { label: M('LBL_LIST_CLOUD_BLACK_PATH'), detail: M('LIST_CLOUD_BLACK_PATH_DETAIL') },
    cloudWhitePath: { label: M('LBL_LIST_CLOUD_WHITE_PATH'), detail: M('LIST_CLOUD_WHITE_PATH_DETAIL') },
    // ★ 2026-11-23：三层「例外」（可推翻黑名单的放行）。与白名单的区别见下方 priorityOf 注释：
    //   白名单只在「所有黑名单都没命中」时才生效；例外则按优先级矩阵**主动**推翻对应层级的黑名单。
    cloudException: { label: M('LBL_LIST_CLOUD_EXCEPTION'), detail: M('LIST_CLOUD_EXCEPTION_DETAIL') },
    builtinException: { label: M('LBL_LIST_BUILTIN_EXCEPTION'), detail: M('LIST_BUILTIN_EXCEPTION_DETAIL') },
    customException: { label: M('LBL_LIST_CUSTOM_EXCEPTION'), detail: M('LIST_CUSTOM_EXCEPTION_DETAIL') },
  };
  // 生成 reasons 条目（label + detail 分开，供浮层「粗体标题 + 说明」两行结构使用）
  // ★ 事实码化后这里只返回消息树（语言无关），由入口层 narrate 渲染 ——
  //   旧实现在这里用 SFDT 取当前语言，等于"分析时定语言"，缓存一存就串味。
  function listReason(key, weight) {
    const t = LIST_TEXT[key] || LIST_TEXT.builtinBlack;
    return { label: t.label, detail: t.detail, weight: typeof weight === 'number' ? weight : 0 };
  }

  // ============ 内置名单通配符分层（2026-11-11）============
  // 背景：内置名单（iocs.js 的 OFFICIAL_DOMAINS / KNOWN_BAD_DOMAINS）此前只支持「精确 + 子域后缀」，
  //   于是「同一团伙反复换随机子域投递」这类模式只能一条条手工收录（88vyvwbt.qpefh.com、
  //   abi04.8msg8.com …），永远追不上新增。现在改为同一条目可写通配。
  //
  // 语义（与云端通配完全一致，直接复用 _compileBadWild / _globToRegExp，避免两套规则漂移）：
  //   · `*` 匹配**同一个域名标签内**的任意字符（[^.]*），`?` 匹配单个非点字符；
  //     ⇒ `*.8msg8.com` 或 `?b?04.8msg8.com`；`*` 不跨标签，跨标签要显式多写一个 `*`。
  //   · 前导 `*.` 归一为后缀条目（后缀匹配本身已覆盖全部子域）。
  //   · TLD 位禁通配：`*.com` / `foo.*` / 裸 `*` 一律拒绝，防止一条规则拦掉半个互联网。
  //   · 精确条目仍旧进 Set 走 O(标签数) 后缀查表，性能路径不变；通配条目单独成表，
  //     只有「精确查表未命中」时才会线性跑一遍正则（内置通配数量以人为个位数，代价可忽略）。
  //
  // ⚠️ 转义约定（务必遵守，否则会「意外截断」）：
  //   本函数**只按 `.` 分词由正则编译处理**，绝不按 `?` `#` `/` 做截断、绝不做 URL 解析、
  //   绝不做 encodeURIComponent / decodeURI 之类的编解码。原因：`?` 在这里是**通配符**，
  //   一旦被当成 query 起点（`s.split('?')[0]` 之类），`ab?de.bad-site.top` 会被截成 `ab`，
  //   再因「不足两个标签」被静默丢弃——云端名单 2026-11-10 就踩过这个坑（见 _splitHostPath 注释）。
  //   `*` 同理：`String.prototype.split('*')`、`.replace(/[*?]/g, '')` 这类「清洗」都会毁掉模式本身。
  //   另：条目只接受小写化与首尾空白裁剪，**不做**任何其它规范化（尾点、连续点等由编译期护栏挡掉）。
  // 旧：const BUILTIN_WILD_MAX = 400;    // 每条内置名单的通配上限：防止误把大表塞成通配后拖慢所有页面
  // ★ 2026-11-12：取消通配条数的硬上限（内置 / 云端 / 自定义一律不再截断）。
  //   去掉上限的前提是「单次查找不再随条数线性增长」，所以通配改成按尾部标签分桶：
  //   同一主机名只跑同桶内的几条正则，总条数只影响内存，不影响单页耗时。
  //   分桶键必须是「模式命中时一定出现在主机名尾部」的字面量：
  //     `*bot.qpefh.com`  → `qpefh.com`
  //     `abi0?.8msg8.com` → `8msg8.com`
  //     倒数第二级也带通配（`foo.*.com`）→ 退化成 `.<TLD>` 桶（仍远小于全表）。
  //   TLD 位禁通配由 _compileBadWild 把关，最后一级永远是字面量，桶键必然存在。
  //   返回 '' = 「TLD 位本身带通配」→ 尾部没有任何字面量可以分桶，落进 any 桶（见下）。
  function _wildBucketKey(pat) {
    const labels = String(pat).split('.');
    const tld = labels[labels.length - 1] || '';
    if (tld.indexOf('*') !== -1 || tld.indexOf('?') !== -1) return '';
    const second = labels.length >= 2 ? labels[labels.length - 2] : '';
    if (second && second.indexOf('*') === -1 && second.indexOf('?') === -1) return second + '.' + tld;
    return '.' + tld;
  }
  // 通配容器：items 保持原顺序（诊断/导出要用），idx 是桶索引（判定用）
  //   any —— 「TLD 带通配」的条目（`*-deepseek-*.*`）。这类模式命中时尾部**没有**固定字面量，
  //     用 idx 分桶必然对不上（桶键 `.*` 永不等于主机名的真实 TLD），会变成「写了却不生效」。
  //     所以单列一个数组，在常规桶全部落空后多扫一遍。默认空数组 ⇒ 每次判定只多一次 length 判断，
  //     对性能零影响；只有用户真的开了 tldWildcard 策略才会变长。
  function _wildBag() { return { items: [], idx: new Map(), any: [] }; }
  function _wildBagAdd(bag, src, re) {
    const item = { src: src, re: re };
    bag.items.push(item);
    const key = _wildBucketKey(src);
    if (!key) { bag.any.push(item); return; }
    let arr = bag.idx.get(key);
    if (!arr) { arr = []; bag.idx.set(key, arr); }
    arr.push(item);
  }
  function _wildBagClear(bag) { bag.items.length = 0; bag.idx.clear(); bag.any.length = 0; }
  function _wildBagScan(arr, h) {
    for (let i = 0; i < arr.length; i++) { if (arr[i].re.test(h)) return true; }
    return false;
  }
  function _wildBagHit(bag, h) {
    if (!bag || !bag.idx) return false;
    // any 桶（TLD 带通配）：默认长度为 0，这里只多一次判断
    if (bag.any && bag.any.length && _wildBagScan(bag.any, h)) return true;
    if (!bag.idx.size) return false;
    const d1 = h.lastIndexOf('.');
    if (d1 === -1) return false;
    const b1 = bag.idx.get('.' + h.slice(d1 + 1));   // 退化桶（倒数第二级带通配）
    if (b1 && _wildBagScan(b1, h)) return true;
    const d2 = h.lastIndexOf('.', d1 - 1);
    if (d2 !== -1) {
      const b2 = bag.idx.get(h.slice(d2 + 1));       // 常规桶：尾部两级标签
      if (b2 && _wildBagScan(b2, h)) return true;
    }
    return false;
  }

  // ============ 通配符「放行策略」：一处开关，六份名单复用（2026-11-12）============
  // 背景：通配护栏原先硬编码在 _compileBadWild 里，六份名单（云端黑/白、内置黑/白、自定义黑/白）
  //   共用同一套并集。但放开某一条限制时，六处的风险面其实**不**一样：放行侧（白名单）比拦截侧
  //   危险得多，内置名单还要跟发版，自定义名单则是用户手写、错了只影响自己。
  //   所以把「哪些写法合法」抽成可覆写的策略对象：
  //     · 编译器只认策略、不认名单来源 —— 六个调用点各传自己那份（_splitBuiltinList / registerCloud* /
  //       sanitizeCloudDomains / matchHostList）；
  //     · 每份名单是 WILD_POLICY 的一份**浅拷贝**，改一份不牵动其它五份；
  //     · 默认值与旧行为逐位等价：新逻辑只在「原本就会被丢弃」的写法上生效（见 tools/test-wildcard.js
  //       的「放开前后 diff = 0」核对）。
  const WILD_POLICY = {
    // #1 前导 `*.` 与其它通配混用（如 `*.ab?.foo.com`、`*.*deepseek*.com`）。
    //    旧：整条按 suffix-malformed 丢弃；新：编译为「后缀正则」，语义 = rest 的任意子域
    //    （与 `*.foo.com` 归一为 foo.com 完全同一语义：既命中 ab1.foo.com，也命中 x.ab1.foo.com）。
    leadingDotMixed: true,
    // #3 TLD 位允许通配（如 `*-deepseek-*.*`）。默认关 —— 一条 `*.*` 就能拦掉半个互联网。
    tldWildcard: false,
    // #3 的配套护栏：TLD 位一旦带通配，就要求「除 TLD 外至少有一个标签，去掉 * ? 后仍有 minAnchorLen
    //    个字面字符」。否则 `*.*`、`*a*.*`、`*.c?m` 这类没有品牌锚点的写法照样能全拦。
    minAnchorLen: 4,
    // #3b TLD 位的裸 `*` 可吃**多级后缀**（`com.cn` / `co.uk` / `com.hk`）。默认关：
    //    关着时 `*.?*deepseek*.*` 覆盖不到 app.vip-deepseek-offical.com.cn（后缀是 com.cn，
    //    最后一个 `*` 只能吃一级），只能按后缀逐个列举。只对「TLD 位恰好是一个 `*`」生效。
    tldMultilevel: false,
    // #9 `*` 跨标签（等价 `.*`）。默认关：一条 `*deepseek*` 会连带匹配 URL 里的一切，
    //    且分桶彻底失效（每次判定全表扫正则），风险与性能双输。
    crossLabel: false
  };
  // 六份名单各自的策略。只在这里开个别名单的开关 —— 不用碰编译器，也不会牵连其它名单。
  // 2026-11-12：**云端黑名单**放开 #3（TLD 位通配）。理由是「品牌词 + 连字符」型钓鱼站的 TLD
  //   高度发散（.xyz/.top/.cc/.cloud…），按 TLD 逐条写要 200+ 条且永远追不上新后缀；
  //   而这条限制的风险面本来是「一条 `*.*` 拦掉半个互联网」，配套的 minAnchorLen=4 护栏
  //   已经把 `*.*` / `*a*.*` / `foo.*` 全部挡在编译阶段，所以只在**拦截侧**、且只在
  //   「云端可热修」的这一份上打开。白名单（放行侧）与内置名单（跟发版、改错无法热修）维持关闭。
  // 2026-11-12（续）：同时打开 #3b（TLD 位的 `*` 吃多级后缀），否则 `com.cn` / `co.uk` 这类
  //   多级后缀仍然覆盖不到（app.vip-deepseek-offical.com.cn 就是 4 个标签）。
  const LIST_WILD_POLICY = {
    builtinBlack: Object.assign({}, WILD_POLICY),
    builtinWhite: Object.assign({}, WILD_POLICY),
    cloudBlack: Object.assign({}, WILD_POLICY, { tldWildcard: true, tldMultilevel: true }),
    cloudWhite: Object.assign({}, WILD_POLICY),
    customBlack: Object.assign({}, WILD_POLICY),
    customWhite: Object.assign({}, WILD_POLICY),
    // ★ 2026-11-23：三层「例外」各持一份策略，目前与默认策略逐位相同（即：不放宽任何一条）。
    //   为什么不跟云端黑名单一样放开 TLD 通配：例外是**放行侧**，一条写宽的例外等于给半个互联网
    //   开免检通道（`*.*deepseek*.*` 能放行所有带 deepseek 的域名）。放行侧的风险本来就比拦截侧大，
    //   所以云端下发的例外也只允许「精确 / 后缀 / 标签内通配」。
    builtinException: Object.assign({}, WILD_POLICY),
    cloudException: Object.assign({}, WILD_POLICY),
    customException: Object.assign({}, WILD_POLICY)
  };
  function wildPolicyOf(kind) { return LIST_WILD_POLICY[kind] || WILD_POLICY; }
  function _hasWild(s) { return s.indexOf('*') !== -1 || s.indexOf('?') !== -1; }

  function _splitBuiltinList(list /*, wmax —— 已取消上限，形参保留仅为兼容旧调用签名 */, pol) {
    // exact — 精确/后缀条目（进 Set，走 _suffixHit）
    // wild  — 通配桶（{ items, idx }，仅精确未命中时按桶扫描）
    // skipped — 被护栏拒绝的条目（内置名单是发版数据，保留下来供测试脚本核对，不暴露到 UI）
    const exact = new Set();
    const wild = _wildBag();
    const skipped = [];
    const src = Array.isArray(list) ? list : [];
    for (let i = 0; i < src.length; i++) {
      const raw = String(src[i] == null ? '' : src[i]).trim().toLowerCase();
      if (!raw) continue;
      if (raw.indexOf('*') === -1 && raw.indexOf('?') === -1) { exact.add(raw); continue; }
      const c = _compileBadWild(raw, pol);
      if (c.kind === 'suffix') { exact.add(c.value); continue; }   // `*.foo.com` → foo.com
      if (c.kind !== 'wild' && c.kind !== 'suffix-wild') { skipped.push(raw); continue; }
      // 旧：if (wild.length >= (wmax || BUILTIN_WILD_MAX)) { skipped.push(raw); continue; }
      //   ↑ 不再按条数截断：被丢掉的条目会表现为「名单里写了却不生效」，属于最坏的静默失效。
      _wildBagAdd(wild, c.value, c.re);
    }
    return { exact: exact, wild: wild, skipped: skipped };
  }
  // 通配命中（只对单个主机名，不带 www. 前缀的归一化由调用方保证）
  function _wildListHit(wild, h) {
    if (!wild) return false;
    if (wild.idx) return _wildBagHit(wild, h);              // 新：分桶
    if (!wild.length) return false;                          // 旧形态（[{src,re}] 数组）兜底
    for (let i = 0; i < wild.length; i++) { if (wild[i].re.test(h)) return true; }
    return false;
  }

  // ============ 官方域名快速索引（精确 + 子域匹配 + 内置通配）============
  // 旧写法（仅精确/后缀，无通配）：
  //   const OFFICIAL_SET = new Set((DATA.OFFICIAL_DOMAINS || []).map(d => d.toLowerCase()));
  // 旧：const _OFFICIAL_BUILTIN = _splitBuiltinList(DATA.OFFICIAL_DOMAINS, BUILTIN_WILD_MAX);
  const _OFFICIAL_BUILTIN = _splitBuiltinList(DATA.OFFICIAL_DOMAINS, wildPolicyOf('builtinWhite'));
  const OFFICIAL_SET = _OFFICIAL_BUILTIN.exact;
  const OFFICIAL_WILD = _OFFICIAL_BUILTIN.wild;
  // ★ 2026-11-23：内置「黑名单例外」（iocs.js 的 EXCEPTION_DOMAINS）。
  //   与内置白名单同构（精确 Set + 通配桶），但**判定位置不同**：白名单只在黑名单全落空后才看，
  //   而例外要排在「对应层级的黑名单」之前（内置例外 > 内置黑名单，但仍 < 云端黑名单）。
  //   策略用 builtinWhite 那份：放行侧不放开 TLD 通配。
  const _EXCEPTION_BUILTIN = _splitBuiltinList(DATA.EXCEPTION_DOMAINS, wildPolicyOf('builtinException'));
  const EXCEPTION_SET = _EXCEPTION_BUILTIN.exact;
  const EXCEPTION_WILD = _EXCEPTION_BUILTIN.wild;
  // 只给「派生品牌词 / 通用词 / 品牌后缀」这几个静态索引用的精确条目快照。
  //   为什么单列：这些派生逻辑要取「紧邻 TLD 的标签」当品牌词，通配条目（`*media.foo.com`）
  //   的该标签是 `*media`，纯噪声，还会让 getRegistrableDomain 返回无法解析的串。
  //   （即：通配只参与「主机名命中」判定，不参与品牌词派生。）
  const OFFICIAL_EXACT_LIST = Array.from(OFFICIAL_SET);

  // ============ 用户指定信任域名 ============
  // 2026-11-08 合并：旧版另有一份 EXCEPTION_DOMAINS 名单，与 OFFICIAL_DOMAINS 的判定语义
  // 完全一致（都是「早期退出、跳过全部检测」），分成两套只会让同一站点在两条路径上
  // 出现不一致的判定（例如 qianwenai.com 能跳过仿冒，却仍参与缺备案号等维度）。
  // 现统一并入 iocs.js 白名单目录的「用户指定信任」大类 → OFFICIAL_DOMAINS。
  // ⚠️ 保留本函数名是因为 content/content.js 仍在调用它（下载计数跳过），语义已收窄为
  //    「该主机是否在白名单内（精确或父域命中）」。
  function isExceptionHost(host) {
    host = (host || '').toLowerCase().replace(WWW_RE, '');
    if (!host) return false;
    if (OFFICIAL_SET.has(host)) return true;
    // 2026-11-11：内置白名单的通配条目（`.foo.com` 之外的写法，如 `*media.example.com`）
    if (_wildListHit(OFFICIAL_WILD, host)) return true;
    let i = host.indexOf('.');
    while (i !== -1) {
      if (OFFICIAL_SET.has(host.slice(i + 1))) return true;
      i = host.indexOf('.', i + 1);
    }
    return false;
  }

  // 性能优化：模块级复用正则，避免重复编译
  const WWW_RE = /^www\./;
  const SKIP_HREF_RE = /^javascript:|^#|^mailto:|^tel:/i;

  // ============ 域名后缀分级查表（O(标签数) 替代 O(名单长度) 线性遍历）============
  // ⚠️ 2026-08-27 性能重构（#343）：原先判定「域名本身或其子域是否在某名单中」写法是
  //     SET.has(h) || [...SET].some(d => h.endsWith('.' + d))
  // 即每查一个域名都把整份名单遍历一遍做字符串 endsWith。官方白名单由 444 条扩容到
  // 1464 条后，单次 isOfficialDomain 实测 74.8 µs；而它与 isTrustedDownloadHost 会在
  // **页面链接循环内部**被反复调用（detCrossDomainDownload / detBlacklistedPayload /
  // detDirectExec / detBrandedExe / detBrandedSoftSite 各自遍历一遍全部链接），
  // 200 链接的页面因此产生数十万次字符串比较 —— 白名单越全，页面反而越卡。
  //
  // 改为「后缀分级查表」：把待查域名按 . 逐级切出所有**标签对齐后缀**去 Set 里查。
  //     a.b.example.com → 查 a.b.example.com / b.example.com / example.com / com
  // 与 `h === d || h.endsWith('.' + d)` **语义完全等价**（后者要求 d 之前正好是一个点，
  // 即 d 必须是 h 的标签对齐后缀），复杂度从 O(名单条数) 降为 O(域名标签数)≈4。
  // 前置条件：名单条目均为小写、无首尾空格 / 首尾点 / 连续点（bench-perf.js 已体检通过）。
  function _suffixHit(set, hostname) {
    const h = (hostname || '').toLowerCase().replace(WWW_RE, '');
    if (!h) return false;
    if (set.has(h)) return true;
    let idx = h.indexOf('.');
    while (idx !== -1) {
      if (set.has(h.slice(idx + 1))) return true;
      idx = h.indexOf('.', idx + 1);
    }
    return false;
  }


  // ============ 已知恶意域名硬编码黑名单（银狐木马投递站，命中即强制 danger）============
  // 旧写法（仅精确/后缀，无通配）：
  //   const BAD_SET = new Set((DATA.KNOWN_BAD_DOMAINS || []).map(d => d.toLowerCase()));
  // 2026-11-11：改走 _splitBuiltinList —— 含 * ? 的条目编译成正则（如 `*bot.*.qpefh.com`），
  //   精确条目行为完全不变。语义与云端黑名单通配一致，见上方「内置名单通配符分层」注释。
  // 旧：const _BAD_BUILTIN = _splitBuiltinList(DATA.KNOWN_BAD_DOMAINS, BUILTIN_WILD_MAX);
  const _BAD_BUILTIN = _splitBuiltinList(DATA.KNOWN_BAD_DOMAINS, wildPolicyOf('builtinBlack'));
  const BAD_SET = _BAD_BUILTIN.exact;
  const BAD_WILD = _BAD_BUILTIN.wild;
  const _badCache = new Map();
  // ★ 2026-11-08：云端黑名单注入槽（由 registerCloudBad 填充，见下方「运行时动态注入槽位」）。
  //   声明提前到这里，是因为 isKnownBad 的缓存计算函数要直接引用它；
  //   与内置 BAD_SET 同语义（后缀命中即强制 danger），但来源为 storage.local，可随时更新。
  const EXTRA_BAD_SET = new Set();

  // ---- 云端黑名单通配符（2026-11-09 新增；白名单**不支持**通配，语义保持不变）----
  // 为什么只有云端黑名单支持：它的匹配入口只有本文件这一处（isKnownBad / isCloudBad），
  //   注入入口只有 registerCloudBad 一个函数，改动面最小；用户自定义黑名单的逻辑散落在
  //   content.js（两处）与 background.js（hostMatch），内置名单则要跟着发版。
  //
  // 语义（必须与设置页文案一致）：
  //   · `*` 匹配**同一个域名标签内**的任意字符（正则 [^.]*），`?` 匹配单个非点字符。
  //     ⇒ `*web.cdn-deepseek.com` 命中 729web / 893web / 4422web，
  //       但**不会**跨标签命中 a.729web.cdn-deepseek.com（跨标签要显式多写一个 `*`）。
  //   · 前导 `*.` 视为后缀条目：`*.foo.com` 注册时归一成 `foo.com`，即覆盖**全部子域**
  //     （后缀匹配本身已覆盖子域），避免「通配只吃一层」与用户直觉冲突。
  //   · 通配**不**作用于 TLD 位：`*.com`、`foo.*`、裸 `*` 一律拒绝，防止一条规则拦掉半个互联网。
  // 旧：const EXTRA_BAD_WILD = [];       // [{ src, re }]
  // 旧：const WILD_MAX = 200;            // 上限：每遇到一个新域名都要跑一遍正则（_badCache 摊平重复）
  // ★ 2026-11-12：改为桶索引容器并取消 200 条上限（见 _wildBag 注释）。
  const EXTRA_BAD_WILD = _wildBag();
  // WILD_MAX 不再参与任何截断；保留常量名会让人以为还有上限，因此一并注释掉。
  // const WILD_MAX = 200;
  let _wildBadSkipped = [];        // 被护栏拒绝的条目，供诊断


  // 逐个字符转义，只保留 * 与 ? 为通配。
  // 不用「先整体转义再回填 \*」的写法：那样 a*b 的回填顺序与元字符处理容易互相污染。
  // 2026-11-09：补 'i' 标志。精确条目在 Set 里靠 _suffixHit 统一小写，通配若区分大小写
  //   就会比精确条目更弱，变成「同一份名单，有的条目认大小写、有的不认」的偶发漏判。
  // 2026-11-12：拆出 _globBody，让「整串通配」与「后缀通配」共用同一份转义逻辑（策略只作用于 * 的宽度）。
  //   并在末尾补一条策略 #3b：TLD 位的裸 `*` 可吃**多级后缀**（com.cn / co.uk / com.hk）。
  //   为什么必须单独给这条：`*` 平时不跨 `.`，于是 `*-deepseek-*.*` 的最后一个 `*` 只能匹配
  //   一级后缀，碰上 app.vip-deepseek-offical.com.cn（4 个标签、后缀是 com.cn）永远不命中 ——
  //   用户只能按后缀逐个列举（com.cn / net.cn / org.cn / co.uk …），等于把 #3 的收益又还回去。
  //   TLD 位在语义上就是「域名后缀」，让它按「一个或多个标签」匹配，是这里唯一自洽的解释；
  //   其余位置的 `*` 仍然不跨点。只在显式打开 tldMultilevel 的名单上生效（当前仅云端黑名单）。
  function _globBody(pat, pol) {
    const star = (pol && pol.crossLabel) ? '.*' : '[^.]*';
    const labels = String(pat).split('.');
    const body = [];
    for (let n = 0; n < labels.length; n++) {
      const lab = labels[n];
      let out = '';
      for (let i = 0; i < lab.length; i++) {
        const ch = lab.charAt(i);
        if (ch === '*') out += star;
        else if (ch === '?') out += '[^.]';
        else out += (/[\\^$.|+()\[\]{}]/.test(ch) ? '\\' + ch : ch);
      }
      body.push(out);
    }
    // 仅「TLD 位恰好是一个 `*`」时放宽；`x*`、`?`、`*a*` 等保持单标签，避免把语义搞得不可预期。
    if (labels.length >= 2 && labels[labels.length - 1] === '*' && pol && pol.tldMultilevel) {
      body[body.length - 1] = '(?:[^.]+\\.)*[^.]+';
    }
    return body.join('\\.');
  }
  function _globToRegExp(pat, pol) {
    try { return new RegExp('^' + _globBody(pat, pol) + '$', 'i'); } catch (e) { return null; }
  }
  // 后缀通配：`*.` + rest（rest 仍含通配时）⇒ 「rest 的任意子域」。
  //   前缀 `(?:[^.]*\.)*` 就是「任意层子域」，与精确后缀条目的语义对齐；
  //   不写成 `*` + 拼接，是因为 `*` 只吃单标签，`x.ab1.foo.com` 会漏。
  function _suffixGlobToRegExp(rest, pol) {
    try { return new RegExp('^(?:[^.]*\\.)*' + _globBody(rest, pol) + '$', 'i'); } catch (e) { return null; }
  }

  // 通配模式的风险护栏（唯一入口）。返回 '' 通过，否则返回原因码。
  //   risky=true  —— 本次新放开的写法（前导 `*.` 混用、TLD 位通配）：必须能指出「品牌锚点」，
  //                  挡住 `*.*` / `*a*.*` 这类把半个互联网一起拦下来的规则；
  //   risky=false —— 历史写法：只保留原有的 TLD 护栏，不新增任何拒绝条件
  //                  （否则老条目会静默失效，那是最坏的一种回归）。
  function _wildGuard(labels, pol, risky) {
    const tld = labels[labels.length - 1] || '';
    const tldWild = _hasWild(tld);
    if (tldWild && !pol.tldWildcard) return 'tld-wildcard';
    if (!risky) return '';
    // 尾部两级都是字面量 ⇒ 模式已被这级后缀锚定（`*.*.foo.com` 也只是 foo.com 下的任意子域）
    if (!tldWild) {
      const second = labels[labels.length - 2] || '';
      if (second && !_hasWild(second)) return '';
    }
    let anchor = 0;
    for (let i = 0; i < labels.length; i++) {
      const lit = labels[i].replace(/[*?]/g, '').length;
      if (lit > anchor) anchor = lit;
    }
    if (anchor < (pol.minAnchorLen || 0)) return 'weak-anchor';
    return '';
  }

  // 六份名单的统一预检入口（设置页 / 测试脚本 / 将来的诊断面板都用这一处）：
  //   返回 { kind:'exact'|'suffix'|'suffix-wild'|'wild'|'', value, host, path, reason }
  //   listKind 决定用哪份策略，与运行期注入完全同一套规则 —— 避免「预检说能生效、实际被丢」。
  function compileWildEntry(entry, listKind) {
    const ex = _normCloudEntryEx(entry, { allowWild: true });
    if (!ex.value) return { kind: '', value: '', host: '', path: '', reason: ex.reason || 'invalid' };
    if (!ex.wild) return { kind: 'exact', value: ex.value, host: ex.host, path: ex.path, reason: '' };
    const c = _compileBadWild(ex.host, wildPolicyOf(listKind));
    return {
      kind: c.kind || '',
      value: c.kind ? c.value + ex.path : '',
      host: ex.host,
      path: ex.path,
      reason: c.reason || ''
    };
  }
  // 当前策略的人话说明（设置页「关于 → 通配支持」与云端 `_wildcard_help` 的共同底稿）
  function wildHelpLines(listKind) {
    const p = wildPolicyOf(listKind);
    const out = [];
    out.push(M('WILD_01'));
    out.push(p.leadingDotMixed ? M('WILD_02A') : M('WILD_02B'));
    out.push(p.tldWildcard ? M('WILD_03A', { p0: p.minAnchorLen }) : M('WILD_03B'));
    if (p.tldWildcard && p.tldMultilevel) out.push(M('WILD_04'));
    out.push(p.crossLabel ? M('WILD_05A') : M('WILD_05B'));
    return out;
  }

  // 编译单条通配写法（不改动任何全局状态）：{ kind:'suffix'|'suffix-wild'|'wild', value, re } 或 { kind:'', reason }
  // 单独抽出来的原因：设置页需要**在不影响运行状态的前提下**先判断「这条会不会真正生效」，
  //   否则「超上限被丢」「格式非法被丢」用户永远看不见（此前正是如此）。
  // pol 缺省 = 默认策略（与各名单完全一致），旧调用点不传也不会变行为。
  function _compileBadWild(v, pol) {
    const P = pol || WILD_POLICY;
    // 前导 `*.` ⇒ 等价后缀条目
    if (v.slice(0, 2) === '*.') {
      const rest = v.slice(2);
      if (!_hasWild(rest) && rest.split('.').length >= 2) {
        return { kind: 'suffix', value: rest };
      }
      // ★ 2026-11-12（策略 #1）：rest 仍含通配时，过去整条作废。现在按「rest 的任意子域」编译：
      //   `*.ab?.foo.com` 命中 ab1.foo.com / x.ab1.foo.com。
      if (!P.leadingDotMixed || !_hasWild(rest)) return { kind: '', reason: 'suffix-malformed' };
      const rl = rest.split('.');
      if (rl.length < 2) return { kind: '', reason: 'suffix-malformed' };
      if (v.length < 4 || v.length > 253) return { kind: '', reason: 'bad-length' };
      for (let i = 0; i < rl.length; i++) { if (!rl[i]) return { kind: '', reason: 'empty-label' }; }
      const g = _wildGuard(rl, P, true);
      if (g) return { kind: '', reason: g };
      const sr = _suffixGlobToRegExp(rest, P);
      if (!sr) return { kind: '', reason: 'bad-syntax' };
      return { kind: 'suffix-wild', value: v, re: sr };
    }
    const labels = v.split('.');
    // 护栏：至少两个标签（挡掉 *.com 归一后的 com）、TLD 位禁通配、长度上下限、禁空标签
    if (labels.length < 2) return { kind: '', reason: 'need-two-labels' };
    if (v.length < 4 || v.length > 253) return { kind: '', reason: 'bad-length' };
    for (let i = 0; i < labels.length; i++) { if (!labels[i]) return { kind: '', reason: 'empty-label' }; }
    // TLD 带通配 = 新放开的写法 → 走 risky 护栏；TLD 字面 = 历史写法 → 保持原判
    const g = _wildGuard(labels, P, _hasWild(labels[labels.length - 1]));
    if (g) return { kind: '', reason: g };
    const re = _globToRegExp(v, P);
    if (!re) return { kind: '', reason: 'bad-syntax' };
    return { kind: 'wild', value: v, re: re };
  }

  // 返回 'suffix'（已按后缀条目收录）/ 'wild'（已编译）/ ''（被拒绝，原因进 skipped）
  function _addBadWild(v, skipped, pol) {
    const c = _compileBadWild(v, pol);
    if (!c.kind) { skipped.push(v); return ''; }
    if (c.kind === 'suffix') { EXTRA_BAD_SET.add(c.value); return 'suffix'; }
    // 旧：if (EXTRA_BAD_WILD.length >= WILD_MAX) { skipped.push(v); return ''; }
    // 旧：EXTRA_BAD_WILD.push({ src: c.value, re: c.re });
    _wildBagAdd(EXTRA_BAD_WILD, c.value, c.re);
    return 'wild';
  }

  // 非 ASCII 标签 → punycode。
  // 为什么必须转：浏览器给的 location.hostname 一定是 punycode（中文.com → xn--fiq228c.com），
  //   名单里存中文就永远匹配不上，属于和白名单通配同一类的「静默失效」。
  // 含 * / ? 又含非 ASCII 的标签无法安全转换（URL 会把 * 当普通字符编成 xn--*-xxxx），
  //   这里返回 '' 让上层丢弃并计入 ignored，提示用户改写成 punycode，而不是"转了但转歪了"。
  function _labelToAscii(label) {
    if (!/[^\x00-\x7f]/.test(label)) return label;
    if (label.indexOf('*') !== -1 || label.indexOf('?') !== -1) return '';
    try {
      const h = new URL('http://' + label + '.invalid').hostname;
      return h.slice(0, h.length - '.invalid'.length);
    } catch (e) { return ''; }
  }
  // 逐标签转换：整串丢进 URL 会踩两个坑 ——
  //   1) `ab?c.foo.com` 里的 ? 会被当成 query 起点，hostname 只剩 `ab`；
  //   2) 通配标签 + 中文会被编码成 xn--*-xxxx 这种永不命中的怪东西。
  function _toAsciiDomain(v) {
    if (!/[^\x00-\x7f]/.test(v)) return v;
    const labels = v.split('.');
    const out = [];
    for (let i = 0; i < labels.length; i++) {
      const a = _labelToAscii(labels[i]);
      if (!a) return '';
      out.push(a);
    }
    return out.join('.');
  }

  function _wildBadHit(h) {
    // 旧：if (!EXTRA_BAD_WILD.length) return false; + for 全表线性扫
    return _wildBagHit(EXTRA_BAD_WILD, h);
  }

  function isKnownBad(hostname) {
    // 缓存 key 与判定输入统一小写：_memoHost 原本直接用入参做 key，
    //   大小写不同的同一主机名会各存一份，且通配无法命中（正则现已带 i，这里再统一下更稳）。
    //
    // ★ 2026-12-14 修 bug：这里过去只查黑名单、不查例外，于是同一域名出现两个相反结论 ——
    //   页面级 resolveListTier 与下载级 _dlListTier 都先看例外（放行），
    //   而 analyze()（以及所有直接调 isKnownBad 的入口）仍按黑名单给 100/danger。
    //   现在按 resolveListTier 的同一顺序分层判定：
    //     ① 云端例外 → 不是坏 ② 云端黑名单 → 坏 ③ 内置例外 → 不是坏 ④ 内置黑名单 → 坏
    //   注：内置例外只推翻内置黑名单（这是 2026-11-23 定下的语义），所以它排在云端黑之后。
    return _memoHost(_badCache, (hostname || '').toLowerCase(), (h) => {
      if (isCloudException(h)) return false;
      if (_suffixHit(EXTRA_BAD_SET, h) || _wildBadHit(h.replace(WWW_RE, ''))) return true;
      if (isBuiltinException(h)) return false;
      return _suffixHit(BAD_SET, h) ||
        // 2026-11-11：内置黑名单通配条目（云端通配在前，两者语义一致，来源不同）
        _wildListHit(BAD_WILD, h.replace(WWW_RE, ''));
    });
  }
  // 本次命中是否来自云端名单（仅用于给出更准确的「依据」文案，不影响判定强度）
  function isCloudBad(hostname) {
    const h = (hostname || '').toLowerCase().replace(WWW_RE, '');
    return _suffixHit(EXTRA_BAD_SET, h) || _wildBadHit(h);
  }
  // 仅扩展内置黑名单（不含云端）。文案要区分「云端/内置」两种来源，故单独提供。
  //   注意优先级由调用方决定：目前统一为「任意黑名单 > 任意白名单」，
  //   叠色时按 云端 > 内置 > 自定义 归因（见 content.js 的判定顺序）。
  function isBuiltinBad(hostname) {
    const h = (hostname || '').toLowerCase().replace(WWW_RE, '');
    // 2026-11-11：内置通配条目（如 `?b?04.8msg8.com`）同样属于「内置」来源，
    //   归因必须与判定一致，否则下载侧的「内置黑名单」理由会与页面级结论对不上。
    return _suffixHit(BAD_SET, h) || _wildListHit(BAD_WILD, h);
  }
  // ★ 2026-11-23：内置「黑名单例外」（iocs.js 的 EXCEPTION_DOMAINS）。
  //   只用于推翻**内置**黑名单；云端黑名单优先级更高，调用方必须先判云端例外/云端黑名单。
  function isBuiltinException(hostname) {
    const h = (hostname || '').toLowerCase().replace(WWW_RE, '');
    return _suffixHit(EXCEPTION_SET, h) || _wildListHit(EXCEPTION_WILD, h);
  }
  // 云端白名单命中（仅云端那份，不含内置 OFFICIAL_SET）。
  // 单独抽出来是因为判定流程要「先看云端名单，命中即据此处理」——
  // 内置白名单还有上千条，对它们没必要走快速通道，结果本来就一样。
  function isCloudOfficial(hostname) {
    const h = (hostname || '').toLowerCase().replace(WWW_RE, '');
    // 2026-11-11：云端白名单的通配条目（如 `cdn*.example.com`）同样算「云端白名单」来源
    return _suffixHit(EXTRA_OFFICIAL_SET, h) || _wildListHit(EXTRA_OFFICIAL_WILD, h);
  }

  // ============ 用户自定义名单（settings.allowlist / customBadDomains）的通配匹配 ============
  // 2026-11-11：自定义名单此前只做「精确 + 子域」比较（content.js 的 isAllowlisted / isHostBlacklisted、
  //   background.js 的 hostMatch 各写了一份），用户写 `*` `?` 只会得到一条永远不命中的死条目。
  //   现在统一收敛到本函数，语义与内置/云端完全一致（同一套 _compileBadWild 护栏）：
  //     · `*` 只吃同一标签内的字符，`?` 吃单个非点字符，`*.foo.com` 归一为后缀条目；
  //     · TLD 位禁通配（`*.com` 之类不生效）；非法模式直接跳过，不抛错、不拖垮整份名单；
  //     · 纯域名条目仍走「精确 + 子域」字符串比较，不编译正则（性能路径不变）。
  //   ⚠️ 只处理主机名，不处理路径：自定义名单本来就是「一行一个主机名」。
  //     要按链接级放行请用云端名单的 `主机名/路径` 写法，避免两套语义混在一起。
  //   ⚠️ 不做任何「清洗」（不 split('?')、不 replace(/[*?]/g,'')）：`?` 在这里是通配符，
  //     任何按 query 起点截断的写法都会把 `ab?de.bad-site.top` 毁成 `ab`。
  const _customPatCache = new Map();          // '名单种类|模式' → { suffix }|{ suffixRe }|{ re }|null（null = 非法，跳过）
  function _customHostHit(h, d) {
    return h === d || (h.length > d.length && h.slice(-(d.length + 1)) === '.' + d);
  }
  // 2026-11-12：加上 pol —— 自定义黑/白名单是六份名单里的两份，通配护栏同样走策略对象，
  //   将来「只给自定义黑名单放开某条限制」时不必再改这里。
  function _customPattern(d, kind, pol) {
    const key = kind + '|' + d;
    const got = _lruGet(_customPatCache, key);
    if (got !== _CACHE_MISS) return got;
    let out = null;
    if (d.indexOf('*') !== -1 || d.indexOf('?') !== -1) {
      // ⚠️ 不要在这里手动处理前导 `*.`：`*.com` 必须走 _compileBadWild 的护栏才会被拒，
      //   否则 `*.com` 会被当成后缀条目 `com`，等于整站放行/拉黑半个互联网。
      const c = _compileBadWild(d, pol);
      if (c.kind === 'suffix') out = { suffix: c.value };
      else if (c.kind === 'suffix-wild') out = { suffixRe: c.re };
      else if (c.kind === 'wild') out = { re: c.re };
    }
    _lruPut(_customPatCache, key, out, 512);
    return out;
  }
  // listKind：'customWhite' | 'customBlack'（缺省按黑名单算 —— 两者当前策略相同，
  //   区分只是为了将来「只给拦截侧放开」时不用再改调用点）。
  function matchHostList(hostname, list, listKind) {
    const kind = listKind || 'customBlack';
    const pol = wildPolicyOf(kind);
    const h = (hostname || '').toLowerCase().replace(WWW_RE, '');
    if (!h) return false;
    const arr = Array.isArray(list) ? list : [];
    for (let i = 0; i < arr.length; i++) {
      let d = String(arr[i] == null ? '' : arr[i]).trim().toLowerCase();
      if (!d) continue;
      // 容忍用户粘贴完整链接：只取主机部分（旧版 normBlackDomain 做过同样处理，白名单则直接不命中）
      const proto = d.indexOf('://');
      if (proto !== -1) d = d.slice(proto + 3);
      const slash = d.indexOf('/');
      if (slash !== -1) d = d.slice(0, slash);        // 路径不参与自定义名单匹配
      const at = d.lastIndexOf('@');
      if (at !== -1) d = d.slice(at + 1);
      d = d.replace(WWW_RE, '').replace(/:\d+$/, '');
      if (!d) continue;
      if (d.indexOf('*') === -1 && d.indexOf('?') === -1) {
        if (_customHostHit(h, d)) return true;
        continue;
      }
      const p = _customPattern(d, kind, pol);
      if (!p) continue;                               // 护栏拒掉的模式：静默跳过（与云端一致）
      if (p.suffix) { if (_customHostHit(h, p.suffix)) return true; continue; }
      if ((p.re || p.suffixRe).test(h)) return true;
    }
    return false;
  }

  // 设置页专用的「预检」：按真正生效的规则清洗一份名单，返回
  //   list     — 应写入 storage 的条目（= 实际生效条目；路径条目保留 `主机名/路径` 原样）
  //   wild     — 其中**原始写法含 `*` 或 `?`** 的条数（2026-11-22 口径：`*.foo.com` 归一为后缀后照样计入，
  //              与 `*.*-deepseek*.*` 同一个计数器；不再单独统计「整站后缀」子类）
  // 旧：//   wild     — 其中真正以正则形式生效的通配条数（`*.foo.com` 归一为后缀，不计入）
  // 旧：//   wildSuffix — wild 里被归一成整站后缀的条数（设置页用它说明「双口径」：通配 5 条 = 通配符 4 + 整站后缀 1）
  //   paths    — 其中带路径的条目数（状态行用它说明「有 N 条只对特定链接生效」）
  //   dropped  — [{ entry, reason }]，被丢弃的条目及原因
  // 这样状态行就能报「实际生效几条、忽略几条」，而不是把被丢的也算进去（此前的静默失效）。
  // opts.allowWild === false 时，含 * ? 的条目直接计入 dropped（当前所有云端名单都允许通配，
  //   保留该开关是为了以后需要「严格模式」时不必改判定逻辑）。
  // 2026-11-11：白名单也允许通配，设置页预检与运行期注入必须用同一个 allowWild，
  //   否则会出现「预检说无效、实际已生效」或反过来的静默不一致。
  // 2026-11-09：主机名/路径两种写法都接受（见 _normCloudEntryEx），路径条目同样要能报出丢弃原因。
  // listKind：'cloudBlack' | 'cloudWhite'（设置页按名单类型传入；缺省用默认策略）。
  function sanitizeCloudDomains(arr, opts) {
    const allowWild = !(opts && opts.allowWild === false);
    const pol = wildPolicyOf((opts && opts.listKind) || '');
    const seen = new Set();
    const list = [];
    const wild = [];
    const dropped = [];
    let paths = 0;
    // ★ 2026-11-22：通配统计口径统一为「按原始写法」。
    //   起因：`*.wlygrowth.com` 被归一为后缀条目 `wlygrowth.com`，此前不计入 wild，
    //     于是用户新增了一条带 `*.` 的规则，状态行却仍报「4 条通配」，看起来像没生效。
    //   新口径：**所有真正生效、且原始写法含 `*` 或 `?` 的条目**一律计入通配数，
    //     与 `*.*-deepseek*.*` 这类编译成正则的写法**同一份逻辑、同一个计数器**，不再区分 subtype。
    //   护栏：只统计**确实贡献了一条存储条目**的写法（去重后的重复条目不计），
    //     否则会出现「通配数 > 总条数」的矛盾数字。
    // 旧（同日早先版本）：额外维护 wildSuffix（归一为整站后缀的条数）供设置页报「4 条通配符 + 1 条整站后缀」；
    //   用户要求并回单一计数，故删除该字段（保留注释说明曾存在，避免以后又有人加回来）。
    // 旧：let wildSuffix = 0;
    const src = Array.isArray(arr) ? arr : [];
    for (let i = 0; i < src.length; i++) {
      const ex = _normCloudEntryEx(src[i], { allowWild: allowWild });
      if (!ex.value) {
        dropped.push({ entry: String(src[i] == null ? '' : src[i]), reason: ex.reason || 'invalid' });
        continue;
      }
      // 主机名带通配（黑白名单现在都可能有）：需再验一次能否编译
      if (ex.wild) {
        const c = _compileBadWild(ex.host, pol);
        if (!c.kind) { dropped.push({ entry: ex.value, reason: c.reason || 'wild-invalid' }); continue; }
        // 旧：if (wild.length >= WILD_MAX) { dropped.push({ entry: ex.value, reason: 'wild-over-limit' }); continue; }
        //   ↑ 2026-11-12：取消通配条数上限，只保留「能不能编译」这道格式护栏。
        const stored = c.value + ex.path;   // `*.foo.com/bar` 归一成 `foo.com/bar`
        const isNew = !seen.has(stored);
        if (isNew) {
          seen.add(stored);
          list.push(stored);
          if (ex.path) paths++;
        }
        // 旧（2026-11-22 前）：只有编译成正则的写法才算通配，`*.foo.com` 归一为后缀后不计入 →
        //   用户新增一条 `*.域名` 后状态行数字不变，被误读成「规则没生效」。
        // 旧：if (c.kind === 'wild' || c.kind === 'suffix-wild') wild.push(stored);
        // 新：原始写法含 * / ? 即计入 —— 与 `*.*-deepseek*.*` 走同一个计数器，不再按 subtype 分流。
        if (isNew) wild.push(stored);
        continue;
      }
      if (ex.path) {
        // 旧：if (paths >= PATH_MAX) { dropped.push({ entry: ex.value, reason: 'path-over-limit' }); continue; }
        //   ↑ 2026-11-12：取消路径条目 500 条上限（路径表按主机前缀分桶，见 EXTRA_*_PATH 注释）。
        if (!seen.has(ex.value)) { seen.add(ex.value); list.push(ex.value); paths++; }
        continue;
      }
      if (!seen.has(ex.value)) { seen.add(ex.value); list.push(ex.value); }
    }
    // 旧（同日早先版本）：多返回 wildSuffix，设置页据此显示「4 条通配符 + 1 条整站后缀」。
    //   用户要求并回单一「通配」计数，故此处恢复原返回结构（wild 已包含 `*.` 归一来的条目）。
    // 旧：return { list: list, wild: wild, dropped: dropped, paths: paths, wildSuffix: wildSuffix };
    return { list: list, wild: wild, dropped: dropped, paths: paths };
  }

  // ============ 政府/公立机构可信域名（严格资质管控后缀，仿冒概率极低）============
  // .gov.cn/.gov 政府、.edu.cn/.edu 高校、.ac.cn 科研院所、.mil 军事。
  // 这些后缀注册需经严格资质审核，银狐几乎不可能持有，应一律判安全，
  // 避免国家/公立网站（如 wenshu.court.gov.cn）被误判为银狐。
  const GOV_TLDS = ['gov.cn', 'gov', 'edu.cn', 'edu', 'ac.cn', 'mil'];
  const GOV_SET = new Set(GOV_TLDS);

  function isGovDomain(hostname) {
    return _suffixHit(GOV_SET, hostname);
  }

  // ============ 运行时动态名单注入槽位（黑白各一，供「从云端更新名单」使用）============
  // 2026-11-01：原作者的云端官网库（site-directory-cache.pages.dev / 250,603 条 /
  // Tranco Top-1M 衍生清单）已随其数据源一并完整移除。
  // 此处保留的是「注入槽位」本身：一组字符串 + 一个注入函数，不含任何网络请求，
  // 也不含原作者特有的判定逻辑，故不属于需清理的死代码。
  // 2026-11-08：接入自建云端名单（worker /list?type=white|black）后正式启用——名单存放在
  //   chrome.storage.local，由 content.js / background.js 在启动时读取并调用这里注入，
  //   避免把上千条域名塞进 storage.sync 的 8KB 单键配额。
  // ⚠️ 注入后必须清空相关缓存：isOfficialDomain / isKnownBad 都走 _memoHost，
  //   缓存里存的是「注入前」的判定结果，不清就会出现「明明同步了云端名单却仍被判危」。
  const EXTRA_OFFICIAL_SET = new Set();
  // ★ 2026-11-11：云端白名单的通配槽（与 EXTRA_BAD_WILD 同构，由 registerCloudOfficial 填充）。
  //   为什么现在放开：白名单原先「不支持通配」是为了防止开出过宽的放行通道，但这条护栏由
  //   编译期规则（* 不跨标签、TLD 位禁通配、`*.com` 一律拒绝）已经把风险面收住了；
  //   而实际需求是「整批 CDN 子域 / 随机子域分发页一次放行」，一条条枚举根本追不上。
  //   上限沿用 WILD_MAX，与黑名单一致。
  // 旧：const EXTRA_OFFICIAL_WILD = [];   // [{ src, re }]
  // ★ 2026-11-12：与黑名单同步取消 200 条上限，改用桶索引容器。
  const EXTRA_OFFICIAL_WILD = _wildBag();
  let _wildOfficialSkipped = [];    // 被护栏拒绝的白名单通配条目（诊断用，与黑名单同构）
  // 云端名单统一清洗：小写、去 www.、剔除含空格/斜杠/协议等明显不是域名的项
  // 带 reason 的版本：设置页要把「为什么这条没生效」讲清楚，只返回 '' 就只能报"无效"。
  // ★ 2026-12-14（方案 C）：`opts.keepWww` —— 显式写了 `www.` 的条目**保留** www，不归一化。
  //   语义差别（只在云端**例外**通道启用，白/黑名单保持旧行为）：
  //     · 旧/默认：`www.foo.com` → `foo.com`，命中 foo.com 与**全部子域**（后缀语义）；
  //     · keepWww：`www.foo.com` 原样入表，`_suffixHit` 又会剥 www，所以它最终只能做
  //       「精确主机」匹配（见 EXTRA_EXCEPTION_HOST），**不**派生到 foo.com / a.foo.com。
  //   为什么需要它：云端黑名单 `*.ijinshan.com` 会拦整族，而例外里写 `www.ijinshan.com`
  //   过去会塌成 `ijinshan.com`，于是整族一起放行、通配黑名单形同虚设。
  //   为什么只给例外通道：白名单/黑名单里写 www. 的历史本意是「整站」，改语义会让
  //   上千条既有条目的覆盖面悄悄缩小（安全侧不该被一次语法改动牵动）。
  function _normCloudDomainEx(d, opts) {
    if (typeof d !== 'string') return { value: '', reason: 'not-string' };
    const rawLower = String(d).trim().toLowerCase();
    const explicitWww = !!(opts && opts.keepWww) && rawLower.indexOf('www.') === 0;
    let v = explicitWww ? rawLower : rawLower.replace(WWW_RE, '');
    if (!v) return { value: '', reason: 'empty' };
    if (v.length > 253) return { value: '', reason: 'too-long' };
    if (v.indexOf(' ') !== -1 || v.indexOf('/') !== -1 || v.indexOf('@') !== -1 || v.indexOf('..') !== -1) {
      return { value: '', reason: 'invalid-char' };
    }
    // 2026-11-09：首尾多余的点一律削掉。`.foo.com` / `foo.com.` 这类条目进 Set 后
    //   永远匹配不上（后缀查表要求标签对齐），属于和通配符同一类的静默失效；
    //   削点后若已经不含 `.`（如 `.`、`com`），说明不是域名，直接丢弃。
    v = v.replace(/^\.+/, '').replace(/\.+$/, '');
    if (!v) return { value: '', reason: 'empty' };
    if (v.indexOf('.') === -1) return { value: '', reason: 'no-dot' };
    // 2026-11-09：非 ASCII（中文等 IDN）统一转 punycode，否则永远匹配不上浏览器给的 hostname。
    const ascii = _toAsciiDomain(v);
    if (!ascii) return { value: '', reason: 'idn-in-wildcard' };
    return { value: ascii, reason: '', explicitWww: explicitWww };
  }
  // 说明：原先还有个 _normCloudDomain（只返回字符串）被 register / sanitize 共用，
  //   2026-11-09 支持路径条目后统一改走 _normCloudEntryEx（需同时拿到 host 与 path），
  //   那个只取 value 的包装已无调用方，随本次改造一并删除。

  // ============ 云端名单的「路径级」条目（2026-11-09 新增，黑白名单均支持）============
  // 背景：蓝奏云这类网盘整站放行风险太大（银狐常用投递渠道），所以名单需要「主机名 + 路径前缀」
  //   这一级粒度：wwavz.lanzout.com/b01gigjayb 只信任这一个分享链接，同站其它分享页照常检测。
  // 语义（黑白一致）：
  //   · 条目写成 `主机名/路径`，路径必须以 / 开头；只写主机名（或末尾只有 /）＝整站条目，
  //     仍旧进 Set 走 O(标签数) 后缀查表，性能路径完全不变。
  //   · 路径按**前缀**匹配，且前缀必须落在 / 边界上：
  //       /b01gigjayb 命中 /b01gigjayb 与 /b01gigjayb/xxx，**不**命中 /b01gigjayb2。
  //   · 只比对 pathname，query 与 #hash 一律忽略；大小写统一按小写比对。
  //   · 主机名部分沿用后缀语义：写 wwavz.lanzout.com 同时覆盖 a.wwavz.lanzout.com。
  //   · 黑名单的路径条目与普通黑名单一条优先级：命中即强制 danger，**不被任何白名单豁免**。
  // 为什么单开一层而不改 isOfficialDomain 签名：它被 20+ 处按 hostname 调用
  //   （仿冒判定、下载可信源、_memoHost 缓存），改成吃 URL 会污染全部调用点。
  const EXTRA_OFFICIAL_PATH = [];  // [{ src, host, path }]
  const EXTRA_BAD_PATH = [];       // [{ src, host, path, re }]（re 仅主机名带通配时存在）
  // ★ 2026-11-23：云端「例外」的三张表（主机名 Set / 通配桶 / 路径表），结构与云端黑名单同构，
  //   但语义相反：命中它＝放行。优先级最高（可推翻云端黑名单），因此先用它过滤再判黑。
  //   数据来自云端 whitelist.json 的 exceptions 数组 → storage.local 的 sfCloudException。
  const EXTRA_EXCEPTION_SET = new Set();
  // ★ 2026-12-14（方案 C）：例外里的「显式 www」条目 —— 精确主机表（不派生后缀）。
  //   为什么不放 EXTRA_EXCEPTION_SET：`_suffixHit` 第一行会 `replace(WWW_RE,'')`，
  //   存进去的 `www.foo.com` 永远只能被 `foo.com` 查到、反而匹配不上自己；
  //   而一旦改成「先剥 www 再存」又会塌成后缀条目、放行整族（这正是要修的 bug）。
  //   故单开一张精确表：只有主机名逐字相等才算命中。
  const EXTRA_EXCEPTION_HOST = new Set();
  const EXTRA_EXCEPTION_WILD = _wildBag();
  const EXTRA_EXCEPTION_PATH = [];  // [{ src, host, path, re }]
  let _wildExceptionSkipped = [];
  // 旧：const PATH_MAX = 500;            // 路径条目上限：每条都要线性扫一遍，防止名单把页面判定拖慢
  // ★ 2026-11-12：取消 500 条上限。路径表只在「页面 URL / 下载 URL」上各扫一次（不是每个链接都扫），
  //   几千条的量级代价可忽略；若日后涨到数万条，再给这两张表加「按主机名分桶」的索引即可，
  //   判定接口（matchCloudBadUrl / matchCloudWhiteUrl）无需改动。

  // 「主机名/路径」拆分：容忍带协议的完整链接、带端口、?query / #hash。
  // 返回 { host, path }，path 为 '' 表示整站条目。
  function _splitHostPath(v) {
    let s = String(v).trim().toLowerCase();
    s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
    // `#` 永远不是通配，直接截掉。
    // `?` 则要分位置看：落在 `/` 之后才是 query，落在主机名里是**单字符通配**。
    //   （2026-11-10 修：原先一刀切用 [?#] 截断，`ab?de.bad-site.top` 被截成 `ab`，
    //    再因 no-dot 整条丢弃、且不进 skipped —— README 承诺的 `?` 通配其实一直失效。）
    const hashCut = s.search(/#/);
    if (hashCut !== -1) s = s.slice(0, hashCut);
    const firstSlash = s.indexOf('/');
    if (firstSlash !== -1) {
      const q = s.slice(firstSlash).indexOf('?');
      if (q !== -1) s = s.slice(0, firstSlash + q);
    }
    const slash = s.indexOf('/');
    let host = slash === -1 ? s : s.slice(0, slash);
    let path = slash === -1 ? '' : s.slice(slash).replace(/\/+$/, '');  // 末尾斜杠无意义：/a/b/ 等价 /a/b
    host = host.replace(/:\d+$/, '');            // 端口不参与匹配（hostname 本身不含端口）
    if (path === '/') path = '';
    return { host: host, path: path };
  }
  // 路径合法性：不含空白/控制字符、不含 ..（避免写出可穿越的写法）。长度上限防止超长串拖慢比对。
  function _pathReason(p) {
    if (p.length > 512) return 'too-long';
    if (/[\s\x00-\x1f\x7f]/.test(p)) return 'invalid-char';
    if (p.indexOf('..') !== -1) return 'invalid-char';
    return '';
  }
  // 统一入口：字符串 → { value, host, path, wild, exactHost, reason }
  //   value 是「会真正生效的写法」（主机名 + 路径），设置页按它落盘与计数。
  //   opts.allowWild === false（云端白名单）时，主机名含 * ? 直接判 wild-not-allowed。
  //   opts.keepWww === true（仅云端例外）：显式 www 条目保留 www，并以 exactHost 标记
  //     ——调用方据此把它放进「精确主机表」而非后缀表（方案 C，见 _normCloudDomainEx 注释）。
  function _normCloudEntryEx(d, opts) {
    const allowWild = !(opts && opts.allowWild === false);
    if (typeof d !== 'string') return { value: '', host: '', path: '', wild: false, exactHost: false, reason: 'not-string' };
    const sp = _splitHostPath(d);
    if (!sp.host) return { value: '', host: '', path: '', wild: false, exactHost: false, reason: 'empty' };
    const hostEx = _normCloudDomainEx(sp.host, opts);   // 复用域名校验：IDN→punycode、削首尾点、长度、非法字符
    if (!hostEx.value) return { value: '', host: '', path: '', wild: false, exactHost: false, reason: hostEx.reason || 'invalid-char' };
    if (sp.path) {
      const r = _pathReason(sp.path);
      if (r) return { value: '', host: '', path: '', wild: false, exactHost: false, reason: r };
    }
    const wild = hostEx.value.indexOf('*') !== -1 || hostEx.value.indexOf('?') !== -1;
    if (wild && !allowWild) return { value: '', host: '', path: '', wild: true, exactHost: false, reason: 'wild-not-allowed' };
    return {
      value: hostEx.value + sp.path, host: hostEx.value, path: sp.path, wild: wild,
      // 带通配时「精确」没有意义（`www.*.foo.com` 仍是模式），一律交回原通配流程
      exactHost: !!hostEx.explicitWww && !wild,
      reason: ''
    };
  }

  // 主机名后缀命中（与 _suffixHit 同一语义，单条目版）
  function _hostHit(h, host) {
    return h === host || (h.length > host.length && h.slice(-(host.length + 1)) === '.' + host);
  }
  // 路径前缀命中，且必须落在 / 边界上（/b01gigjayb 不吃 /b01gigjayb2）
  function _pathPrefixHit(pathname, p) {
    const a = pathname || '/';
    if (a === p) return true;
    if (a.length <= p.length) return false;
    if (a.lastIndexOf(p, 0) !== 0) return false;   // 只认开头，不分配 slice
    return a.charAt(p.length) === '/';
  }
  // URL → { host, path }；裸主机名也接受（补 https:// 兜底），解析失败返回 null
  function _urlHostPath(url) {
    if (typeof url !== 'string' || !url) return null;
    let s = url;
    // 只认带 :// 的绝对 URL；否则补协议（裸主机名 / 主机名+端口 都走这条路）
    if (s.indexOf('://') === -1) s = 'https://' + s.replace(/^\/+/, '');
    try {
      const u = new URL(s);
      // pathname 统一小写：名单条目在 _splitHostPath 里已小写，这里不统一就会出现
      //   同一份名单「域名认大小写、路径不认」的偶发不命中（与通配符补 'i' 标志同因）。
      //
      // ★ 2026-12-14：主机名**保真**（不再预先剥 www），另给一份 hostNoWww 兜底。
      //   原因：例外里的显式 www 条目是精确主机（方案 C），预先把 `www.foo.com` 剥成
      //   `foo.com` 就再也对不上那条路径规则（实测 `www.x.test/ok` 永不命中）。
      //   两版都试 ⇒ 白/黑名单的旧后缀语义完全不变（`_hostHit('www.foo.com','foo.com')` 本就命中）。
      const hn = u.hostname.toLowerCase();
      return {
        host: hn,
        hostNoWww: hn.replace(WWW_RE, ''),
        path: (u.pathname || '/').toLowerCase()
      };
    } catch (e) { return null; }
  }

  // 云端白名单路径命中：返回命中的条目原文（用于文案），未命中返回 ''
  // 2026-11-11：主机名可带通配（r.re 存在时走正则，否则走 O(1) 后缀比较），与黑名单路径条目同构。
  function matchCloudWhiteUrl(url) {
    if (!EXTRA_OFFICIAL_PATH.length) return '';
    const u = _urlHostPath(url);
    if (!u) return '';
    for (let i = 0; i < EXTRA_OFFICIAL_PATH.length; i++) {
      const r = EXTRA_OFFICIAL_PATH[i];
      const hostOk = r.re
        ? (r.re.test(u.host) || r.re.test(u.hostNoWww))
        : (_hostHit(u.host, r.host) || _hostHit(u.hostNoWww, r.host));
      if (hostOk && _pathPrefixHit(u.path, r.path)) return r.src;
    }
    return '';
  }
  function isCloudOfficialUrl(url) { return !!matchCloudWhiteUrl(url); }

  // 云端黑名单路径命中（主机名可带通配）：返回命中条目原文或 ''
  function matchCloudBadUrl(url) {
    if (!EXTRA_BAD_PATH.length) return '';
    const u = _urlHostPath(url);
    if (!u) return '';
    for (let i = 0; i < EXTRA_BAD_PATH.length; i++) {
      const r = EXTRA_BAD_PATH[i];
      const hostOk = r.re
        ? (r.re.test(u.host) || r.re.test(u.hostNoWww))
        : (_hostHit(u.host, r.host) || _hostHit(u.hostNoWww, r.host));
      if (hostOk && _pathPrefixHit(u.path, r.path)) return r.src;
    }
    return '';
  }
  function isCloudBadUrl(url) { return !!matchCloudBadUrl(url); }
  // ★ 覆盖语义（opts.replace）：本地存储的是云端的「镜像」，每次更新是整体替换而非累加，
  //   因此这里也必须先清空再灌入——否则云端删掉的条目会残留在内存集合里，
  //   表现为「云端已移除，浏览器里仍然拦截」，直到重启浏览器才消失。
  //   不传 opts 时保持旧的累加行为，兼容其它调用方。
  function registerCloudOfficial(arr, opts) {
    const replace = !!(opts && opts.replace);
    const pol = wildPolicyOf('cloudWhite');   // 六份名单之一：通配护栏走策略对象
    const skipped = [];
    // 2026-11-11：计数把通配条目也算进来，否则「只新增通配条目」时 after === before，
    //   下面的缓存失效条件会漏掉，导致刚注入的通配白名单在缓存里被判为「非官方」。
    const before = EXTRA_OFFICIAL_SET.size + EXTRA_OFFICIAL_WILD.items.length + EXTRA_OFFICIAL_PATH.length;
    if (replace) {
      EXTRA_OFFICIAL_SET.clear();
      // 旧：EXTRA_OFFICIAL_WILD.length = 0;
      _wildBagClear(EXTRA_OFFICIAL_WILD);
      EXTRA_OFFICIAL_PATH.length = 0;
    }
    if (Array.isArray(arr)) {
      for (const d of arr) {
        // 2026-11-11：白名单现在也支持通配（与黑名单同一套编译器 / 护栏）
        const ex = _normCloudEntryEx(d, { allowWild: true });
        if (!ex.value) {
          if (typeof d === 'string' && /[*?]/.test(d)) skipped.push(d.trim());
          continue;
        }
        if (ex.path) {
          // 旧：if (EXTRA_OFFICIAL_PATH.length >= PATH_MAX) { skipped.push(ex.value); continue; }
          // 路径条目：主机名可带通配 → 预编译正则；不带通配就只存字符串，比对更快
          if (!ex.wild) {
            EXTRA_OFFICIAL_PATH.push({ src: ex.value, host: ex.host, path: ex.path, re: null });
            continue;
          }
          const c = _compileBadWild(ex.host, pol);
          if (!c.kind) { skipped.push(ex.value); continue; }
          EXTRA_OFFICIAL_PATH.push({
            src: c.value + ex.path,
            host: c.kind === 'suffix' ? c.value : '',
            path: ex.path,
            re: c.kind === 'suffix' ? null : c.re
          });
          continue;
        }
        // 纯主机名：带通配 → 编译进正则表；否则仍旧进 Set 走后缀查表
        if (ex.wild) {
          const c = _compileBadWild(ex.host, pol);
          if (c.kind === 'suffix') { EXTRA_OFFICIAL_SET.add(c.value); continue; }  // `*.foo.com` → foo.com
          // 旧：if (c.kind !== 'wild' || EXTRA_OFFICIAL_WILD.length >= WILD_MAX) { skipped.push(ex.value); continue; }
          // 旧：EXTRA_OFFICIAL_WILD.push({ src: c.value, re: c.re });
          // 2026-11-12：新增 suffix-wild（`*.ab?.foo.com` 这类「前导 *. + 通配」），与 wild 一样进通配桶
          if (c.kind !== 'wild' && c.kind !== 'suffix-wild') { skipped.push(ex.value); continue; }
          _wildBagAdd(EXTRA_OFFICIAL_WILD, c.value, c.re);
          continue;
        }
        EXTRA_OFFICIAL_SET.add(ex.host);
      }
    }
    _wildOfficialSkipped = skipped;
    const after = EXTRA_OFFICIAL_SET.size + EXTRA_OFFICIAL_WILD.items.length + EXTRA_OFFICIAL_PATH.length;
    const added = replace ? after : after - before;
    // 覆盖模式下即使集合最终为空（云端清空名单）也必须失效缓存，
    // 否则先前按「官方」缓存的域名会一直判为安全。
    if (replace || after !== before) {
      caches.official.clear();
      // 仿冒判定的三处缓存都依赖「是否官方域名」，一并失效，
      // 否则刚同步进白名单的域名仍会被当作仿冒站（detectSpoof 有独立的 host 级缓存）。
      caches.brandSelf.clear();
      caches.spoofHost.clear();
    }
    return added;
  }
  function registerCloudBad(arr, opts) {
    const replace = !!(opts && opts.replace);
    const pol = wildPolicyOf('cloudBlack');   // 六份名单之一：通配护栏走策略对象
    const before = EXTRA_BAD_SET.size + EXTRA_BAD_WILD.items.length + EXTRA_BAD_PATH.length;
    const skipped = [];
    if (replace) {
      EXTRA_BAD_SET.clear();
      // 旧：EXTRA_BAD_WILD.length = 0;
      _wildBagClear(EXTRA_BAD_WILD);
      EXTRA_BAD_PATH.length = 0;
    }
    if (Array.isArray(arr)) {
      for (const d of arr) {
        const ex = _normCloudEntryEx(d, { allowWild: true });
        // 含通配符却被判无效的条目一定要记进 skipped：它是「看起来拦了、实际没拦」的
        // 静默失效，用户只能靠诊断面板发现（2026-11-10 前 `?` 条目正是这样消失的）。
        if (!ex.value) {
          if (typeof d === 'string' && /[*?]/.test(d)) skipped.push(d.trim());
          continue;
        }
        if (ex.path) {
          // 旧：if (EXTRA_BAD_PATH.length >= PATH_MAX) { skipped.push(ex.value); continue; }
          // 路径条目：主机名可能带通配 → 预先编译正则；不带通配就只存字符串，比对更快
          if (!ex.wild) {
            EXTRA_BAD_PATH.push({ src: ex.value, host: ex.host, path: ex.path, re: null });
            continue;
          }
          const c = _compileBadWild(ex.host, pol);
          if (!c.kind) { skipped.push(ex.value); continue; }
          // `*.foo.com/bar` 归一为后缀条目：主机名取 c.value（去掉 *.)，仍然覆盖全部子域
          EXTRA_BAD_PATH.push({
            src: c.value + ex.path,
            host: c.kind === 'suffix' ? c.value : '',
            path: ex.path,
            re: c.kind === 'suffix' ? null : c.re
          });
          continue;
        }
        // 含通配符号的条目走独立编译流程；其余仍进 Set（O(标签数) 查表，最快路径）
        if (ex.wild) _addBadWild(ex.host, skipped, pol);
        else EXTRA_BAD_SET.add(ex.host);
      }
    }
    _wildBadSkipped = skipped;
    const after = EXTRA_BAD_SET.size + EXTRA_BAD_WILD.items.length + EXTRA_BAD_PATH.length;
    const added = replace ? after : after - before;
    if (replace || added) _badCache.clear();
    return added;
  }

  // ★ 2026-11-23：云端「例外」的注入入口（whitelist.json 的 exceptions）。
  //   结构与 registerCloudBad 完全同构（同一条目既能写纯主机名，也能写 `主机名/路径`，
  //   还能写 `*` / `?` 通配），差别只有两点：
  //     1) 通配策略取 cloudException（放行侧，不放开 TLD 通配）；
  //     2) 命中后是**放行**，因此这里不维护任何「已判危」缓存，只需在替换时清空相关查询缓存。
  //   覆盖语义同云端其它名单：storage 是云端镜像，每次同步整体替换（云端删掉的例外必须失效）。
  function registerCloudException(arr, opts) {
    const replace = !!(opts && opts.replace);
    const pol = wildPolicyOf('cloudException');
    const before = EXTRA_EXCEPTION_SET.size + EXTRA_EXCEPTION_HOST.size +
      EXTRA_EXCEPTION_WILD.items.length + EXTRA_EXCEPTION_PATH.length;
    const skipped = [];
    if (replace) {
      EXTRA_EXCEPTION_SET.clear();
      EXTRA_EXCEPTION_HOST.clear();
      _wildBagClear(EXTRA_EXCEPTION_WILD);
      EXTRA_EXCEPTION_PATH.length = 0;
    }
    if (Array.isArray(arr)) {
      for (const d of arr) {
        // keepWww：例外通道里显式写的 `www.` 只放行这一个主机（方案 C）——
        //   否则 `*.ijinshan.com` 这类通配黑名单会被一条 www 例外整族放行。
        const ex = _normCloudEntryEx(d, { allowWild: true, keepWww: true });
        if (!ex.value) {
          if (typeof d === 'string' && /[*?]/.test(d)) skipped.push(d.trim());
          continue;
        }
        if (ex.path) {
          if (!ex.wild) {
            EXTRA_EXCEPTION_PATH.push({ src: ex.value, host: ex.host, path: ex.path, re: null });
            continue;
          }
          const c = _compileBadWild(ex.host, pol);
          if (!c.kind) { skipped.push(ex.value); continue; }
          EXTRA_EXCEPTION_PATH.push({
            src: c.value + ex.path,
            host: c.kind === 'suffix' ? c.value : '',
            path: ex.path,
            re: c.kind === 'suffix' ? null : c.re
          });
          continue;
        }
        if (ex.wild) {
          const c = _compileBadWild(ex.host, pol);
          if (c.kind === 'suffix') { EXTRA_EXCEPTION_SET.add(c.value); continue; }
          if (c.kind !== 'wild' && c.kind !== 'suffix-wild') { skipped.push(ex.value); continue; }
          _wildBagAdd(EXTRA_EXCEPTION_WILD, c.value, c.re);
          continue;
        }
        // 显式 www（无通配、无路径）→ 精确主机表；其余照旧进后缀表
        if (ex.exactHost) { EXTRA_EXCEPTION_HOST.add(ex.host); continue; }
        EXTRA_EXCEPTION_SET.add(ex.host);
      }
    }
    _wildExceptionSkipped = skipped;
    const after = EXTRA_EXCEPTION_SET.size + EXTRA_EXCEPTION_HOST.size +
      EXTRA_EXCEPTION_WILD.items.length + EXTRA_EXCEPTION_PATH.length;
    const added = replace ? after : after - before;
    // 例外变化会让「已判危 / 已判安全」的缓存结论过期，统一清空（成本极低，只在同步时发生）。
    if (replace || after !== before) {
      _badCache.clear();
      caches.official.clear();
    }
    return added;
  }

  // 云端例外：整站命中（主机名/通配），返回 true/false
  //   ★ 2026-12-14：先查精确主机表（显式 www 的例外），再走既有的后缀/通配路径。
  //     顺序不能反：`www.ijinshan.com` 若先被 `_suffixHit` 剥成 `ijinshan.com`，
  //     就失去了「只放行这一台主机」的区分度。
  function isCloudException(hostname) {
    const raw = (hostname || '').toLowerCase();
    if (!raw) return false;
    if (EXTRA_EXCEPTION_HOST.has(raw)) return true;
    const h = raw.replace(WWW_RE, '');
    return _suffixHit(EXTRA_EXCEPTION_SET, h) || _wildListHit(EXTRA_EXCEPTION_WILD, h);
  }
  // 云端例外：路径条目命中（返回条目原文，未命中返回 ''）。与云端黑/白的路径条目同一语义。
  function matchCloudExceptionUrl(url) {
    if (!EXTRA_EXCEPTION_PATH.length) return '';
    const u = _urlHostPath(url);
    if (!u) return '';
    for (let i = 0; i < EXTRA_EXCEPTION_PATH.length; i++) {
      const r = EXTRA_EXCEPTION_PATH[i];
      const hostOk = r.re
        ? (r.re.test(u.host) || r.re.test(u.hostNoWww))
        : (_hostHit(u.host, r.host) || _hostHit(u.hostNoWww, r.host));
      if (hostOk && _pathPrefixHit(u.path, r.path)) return r.src;
    }
    return '';
  }
  function isCloudExceptionUrl(url) { return !!matchCloudExceptionUrl(url); }

  // ★ 2026-11-23：**三层「例外」优先矩阵的唯一定义处**（内容脚本 / 下载拦截都调它）。
  //   参数：
  //     host  — 主机名；url — 当前页面或下载的完整 URL（可为空，路径条目需要它）；
  //     settings — 用户设置（读 allowlist / customBadDomains / exceptionDomains）；
  //     extraOfficial — 内容脚本侧额外的「可信分发域名」判定结果（analyzer 不认识那份名单）。
  //   返回 { kind: 'exc' | 'bad' | 'white' | '', key }：
  //     exc   — 命中例外 → 放行（只推翻**对应层级**的黑名单）
  //     bad   — 命中黑名单 → 判危
  //     white — 白名单 → 跳过评分（只在黑名单全落空时才看得到）
  //   顺序（自高到低，与设置页说明、README 完全一致）：
  //     ① 云端例外（含路径级） ② 云端黑名单（含路径级） ③ 内置例外 ④ 内置黑名单
  //     ⑤ 用户例外 ⑥ 用户自定义黑名单 ⑦ 云端白名单（路径级→整站）→ 内置白名单 → 用户白名单
  //   为什么云端例外最高：它是作者下发的最终意志，也是「云端通配误伤」的唯一热修手段。
  //   为什么用户例外排在两级黑名单之后：否则钓鱼站只要诱导用户点一次「信任」就能突破云端防线。
  function resolveListTier(host, url, settings, extraOfficial) {
    // ★ 2026-12-14：例外判定要用**未剥 www** 的主机名 —— 显式 www 例外是精确主机条目，
    //   先剥成 `ijinshan.com` 就再也对不上 `www.ijinshan.com`，整族会被放走。
    //   其余各档仍用剥 www 的 h（与既有语义一致，改动面最小）。
    const rawHost = (host || '').toLowerCase();
    const h = rawHost.replace(WWW_RE, '');
    const s = settings || {};
    // ① 云端例外
    if ((url && matchCloudExceptionUrl(url)) || isCloudException(rawHost)) return { kind: 'exc', key: 'cloudException' };
    // ② 云端黑名单
    if (url && matchCloudBadUrl(url)) return { kind: 'bad', key: 'cloudBlackPath' };
    if (isCloudBad(h)) return { kind: 'bad', key: 'cloudBlack' };
    // ③ 内置例外 → ④ 内置黑名单
    if (isBuiltinException(h)) return { kind: 'exc', key: 'builtinException' };
    if (isBuiltinBad(h)) return { kind: 'bad', key: 'builtinBlack' };
    // ⑤ 用户例外 → ⑥ 用户自定义黑名单
    if (matchHostList(h, s.exceptionDomains, 'customException')) return { kind: 'exc', key: 'customException' };
    if (matchHostList(h, s.customBadDomains, 'customBlack')) return { kind: 'bad', key: 'customBlack' };
    // ⑦ 白名单（顺序同为 云端路径 > 云端 > 内置 > 自定义）
    if (url && matchCloudWhiteUrl(url)) return { kind: 'white', key: 'cloudWhitePath' };
    if (isCloudOfficial(h)) return { kind: 'white', key: 'cloudWhite' };
    if (isOfficialDomain(h) || extraOfficial) return { kind: 'white', key: 'builtinWhite' };
    if (matchHostList(h, s.allowlist, 'customWhite')) return { kind: 'white', key: 'customWhite' };
    return { kind: '', key: '' };
  }

  // 诊断用：当前生效的通配条目 / 后缀条目 / 路径条目 / 被护栏拒掉的条目
  function getCloudBadWild() {
    return {
      // 旧：active: EXTRA_BAD_WILD.map((x) => x.src),
      active: EXTRA_BAD_WILD.items.map((x) => x.src),
      suffix: Array.from(EXTRA_BAD_SET),
      paths: EXTRA_BAD_PATH.map((x) => x.src),
      skipped: _wildBadSkipped.slice()
    };
  }
  // 白名单版诊断（2026-11-11 白名单支持通配后补齐，结构与黑名单一致）
  function getCloudWhiteWild() {
    return {
      // 旧：active: EXTRA_OFFICIAL_WILD.map((x) => x.src),
      active: EXTRA_OFFICIAL_WILD.items.map((x) => x.src),
      suffix: Array.from(EXTRA_OFFICIAL_SET),
      paths: EXTRA_OFFICIAL_PATH.map((x) => x.src),
      skipped: _wildOfficialSkipped.slice()
    };
  }
  function isOfficialDomain(hostname) {
    return _memoHost(caches.official, hostname, (h) =>
      // 政府/公立机构可信后缀 → 直接判安全；其余走官方白名单后缀查表
      _suffixHit(GOV_SET, h) || _suffixHit(OFFICIAL_SET, h) || _suffixHit(EXTRA_OFFICIAL_SET, h) ||
      // 2026-11-11：内置白名单通配条目（与 isExceptionHost 同源，避免两处结论不一致）
      _wildListHit(OFFICIAL_WILD, h.replace(WWW_RE, '')) ||
      // 2026-11-11：云端白名单通配条目（原先白名单不支持通配，这里只查 Set）
      _wildListHit(EXTRA_OFFICIAL_WILD, h.replace(WWW_RE, ''))
    );
  }

export {
  LIST_TEXT,
  listReason,
  _wildBucketKey,
  _wildBag,
  _wildBagAdd,
  _wildBagClear,
  _wildBagScan,
  _wildBagHit,
  WILD_POLICY,
  LIST_WILD_POLICY,
  wildPolicyOf,
  _hasWild,
  _splitBuiltinList,
  _wildListHit,
  _OFFICIAL_BUILTIN,
  OFFICIAL_SET,
  OFFICIAL_WILD,
  _EXCEPTION_BUILTIN,
  EXCEPTION_SET,
  EXCEPTION_WILD,
  OFFICIAL_EXACT_LIST,
  isExceptionHost,
  WWW_RE,
  SKIP_HREF_RE,
  _suffixHit,
  _BAD_BUILTIN,
  BAD_SET,
  BAD_WILD,
  EXTRA_BAD_SET,
  EXTRA_BAD_WILD,
  _wildBadSkipped,
  _globBody,
  _globToRegExp,
  _suffixGlobToRegExp,
  _wildGuard,
  compileWildEntry,
  wildHelpLines,
  _compileBadWild,
  _addBadWild,
  _labelToAscii,
  _toAsciiDomain,
  _wildBadHit,
  isKnownBad,
  isCloudBad,
  isBuiltinBad,
  isBuiltinException,
  isCloudOfficial,
  _customHostHit,
  _customPattern,
  matchHostList,
  sanitizeCloudDomains,
  GOV_TLDS,
  GOV_SET,
  isGovDomain,
  EXTRA_OFFICIAL_SET,
  EXTRA_OFFICIAL_WILD,
  _wildOfficialSkipped,
  _normCloudDomainEx,
  EXTRA_OFFICIAL_PATH,
  EXTRA_BAD_PATH,
  EXTRA_EXCEPTION_SET,
  EXTRA_EXCEPTION_HOST,
  EXTRA_EXCEPTION_WILD,
  EXTRA_EXCEPTION_PATH,
  _wildExceptionSkipped,
  _splitHostPath,
  _pathReason,
  _normCloudEntryEx,
  _hostHit,
  _pathPrefixHit,
  _urlHostPath,
  matchCloudWhiteUrl,
  isCloudOfficialUrl,
  matchCloudBadUrl,
  isCloudBadUrl,
  registerCloudOfficial,
  registerCloudBad,
  registerCloudException,
  isCloudException,
  matchCloudExceptionUrl,
  isCloudExceptionUrl,
  resolveListTier,
  getCloudBadWild,
  getCloudWhiteWild,
  isOfficialDomain
};
