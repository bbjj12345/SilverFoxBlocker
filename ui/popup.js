/* popup.js — SilverFoxBlocker 弹出面板逻辑 */
'use strict';

/* 5.16：本页改成 ESM（R-7：不再靠 window.SF* 传值）。
 *   theme-mode 既是副作用导入（底部那四个颜色按钮靠它的 init 接管点击），
 *   也要取 isLight() —— 2026-12-02 修复：原来这里按旧字段 settings.theme 自己 toggle
 *   theme-light，会与 colorMode 打架（用户在按钮上选了明亮，init 一跑又被旧字段抹回深色）。
 *   单一真源 = theme-mode 的 data-color-resolved，设置页 applyAppearance() 用的就是它。 */
import { SFI18N } from './i18n.js';
import { SFThemeMode } from './theme-mode.js';
/* 5.27：宿主调用统一经平台层产物 ui/host.js（R-2b）。 */
import * as PF from './host.js';
/* 5.29：语言代号归一（zh/en → zh_CN/en_US）只有一份实现。 */
import { isEnglish } from './lang.js';

const DEFAULTS = {
  enabledGlobal: true,
  fontMode: 'system',   // 'system' | 'smiley'
  theme: 'dark',        // 'dark' | 'light'
  // ★ 2026-11-23：明暗模式，与设置页共用同一个 storage.sync 键（theme-mode.js 负责实际应用）
  colorMode: 'dark',    // 'dark' | 'light' | 'system' | 'system-invert'
  themePalette: 'classic', // 'classic' | 'gold' | 'neon' | 'mist' | 'space' | 'pixel'
  material: 'frosted',  // 'frosted' | 'liquid'
  bgImage: '',          // 自定义背景 dataURL
  fontScale: 1,         // 0.85 ~ 1.40，设置界面字号缩放系数
  // 威胁情报 API（可选）：默认关闭；启用后扩展实时查询当前域名在第三方情报库的判定。
  // VirusTotal 需用户自有 Key；URLhaus / NetAPI 无需 Key（免费公开接口）。
  threatIntel: {
    enabled: false,
    providers: { virustotal: { enabled: false, apiKey: '' }, urlhaus: { enabled: false }, netapi: { enabled: false }, googlesafebrowsing: { enabled: false, apiKey: '' } }
  },
  // 社区维护的本地黑名单总开关（默认关闭）：关闭时三个名单均不参与比对
  communityLists: { enabled: false },
  openphish: { enabled: false, lastUpdated: 0 },
  phishdestroy: { enabled: false, lastUpdated: 0 },
  hagezi: { enabled: false, lastUpdated: 0, variant: 'full' }
};

function $(id) { return document.getElementById(id); }

function getSettings() {
  return new Promise((resolve) => {
    PF.storage.sync.get(DEFAULTS, (s) => resolve(Object.assign({}, DEFAULTS, s || {})));
  });
}

const LEVEL_COLOR = { danger: '#ff6b6b', warn: '#ffb454', safe: '#6ee7b7' };
function formatAbsTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
         p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
function loadPopupStats() {
  PF.storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, (r) => {
    const st = r.stats || { warnings: 0, blocks: 0, recent: [] };
    const w = $('ppWarn'), b = $('ppBlock');
    if (w) w.textContent = st.warnings || 0;
    if (b) b.textContent = st.blocks || 0;
    const recent = Array.isArray(st.recent) ? st.recent : [];
    const list = $('ppRecent'), empty = $('ppRecentEmpty');
    if (!list) return;
    if (!recent.length) { list.innerHTML = ''; if (empty) empty.hidden = false; return; }
    if (empty) empty.hidden = true;
    list.innerHTML = '';
    recent.forEach((x) => {
      const lv = x.level || 'safe';
      const li = document.createElement('li');
      const dot = document.createElement('span'); dot.className = 'rdot'; dot.style.background = LEVEL_COLOR[lv] || '#888';
      const h = document.createElement('span'); h.className = 'h'; h.textContent = x.hostname || '未记录域名';
      const t = document.createElement('span'); t.className = 's'; t.textContent = formatAbsTime(x.time);
      li.append(dot, h, t);
      list.appendChild(li);
    });
    fitPopupWidth();
    fitRecentWidth();
    requestAnimationFrame(() => { fitPopupWidth(); fitRecentWidth(); });
  });
}

// 长域名兜底：若某条记录在弹窗最大宽度(800px)内仍放不下，则对其换行（优先撑宽单行完整显示）
function fitRecentWidth() {
  const list = $('ppRecent');
  if (!list) return;
  list.querySelectorAll('li').forEach((li) => {
    if (li.scrollWidth > li.clientWidth + 1) li.classList.add('wrap');
    else li.classList.remove('wrap');
  });
}

// 宽度最小步长：按最宽一行（域名+时间）把弹窗撑到刚好放得下，下限 400px、上限 800px，
// 保证内容不被挤压；超过上限才由 fitRecentWidth 换行。
function fitPopupWidth() {
  const list = $('ppRecent');
  if (!list) return;
  let widest = 0;
  list.querySelectorAll('li').forEach((li) => { if (li.scrollWidth > widest) widest = li.scrollWidth; });
  let need = widest + 64; // 卡片内边距(16*2) + app 内边距(16*2)
  if (need < 400) need = 400;
  if (need > 800) need = 800;
  document.body.style.minWidth = need + 'px';
}

const LEVEL_MAP = { danger: '危险', warn: '可疑', safe: '保持警惕', official: '官方', unknown: '未知' };

// 当前网站评分：无论是否为风险域名，都向活动标签页的内容脚本索取实时评分并展示
function loadCurrentSite() {
  const hostEl = $('siteHost'), scoreEl = $('siteScore'), levelEl = $('siteLevel'), reasonsEl = $('siteReasons');
  if (!hostEl) return;
  const unknown = (txt) => {
    hostEl.textContent = '—'; scoreEl.textContent = '—';
    scoreEl.classList.remove('skip');
    // ★ 2026-11-30（排版修复）：txt 是**整句说明**（「无法获取评分（请刷新页面后重试）」），
    //   原先塞进只有 66px 的等级徽章 —— 徽章不收缩、按最长一行撑开，把左侧域名/说明栏
    //   挤到一字一行，整卡横向溢出。现在徽章只留「未知」，说明放进下方依据行（可正常换行）。
    //   未刷新页面的旧内容脚本不回消息时，走的就是这条分支，所以这一处最容易撞见。
    levelEl.textContent = '未知';
    levelEl.className = 'site-level lvl-unknown';
    if (reasonsEl) { reasonsEl.innerHTML = ''; reasonsEl.textContent = txt || ''; }
  };
  // 「跳过评分」的几种情形：这类页面根本没有进入评分引擎，分数是不存在的。
  // 既不能显示成「未知」（读起来像引擎出错），也不能显示成「0 分」（读起来像「完全干净」）。
  // 2026-11-06：等级统一显示「已跳过评分」，说明行统一为「<名单名>：该域名在<哪张名单>中，<结果>。」。
  // 2026-11-09：白名单细分为 云端 / 扩展内置 / 自定义 三类，与黑名单三分类一一对应。
  // ⚠️ 文案与 rules/analyzer.js 的 LIST_TEXT 必须逐字一致（test_list_text.js 会做一致性校验）；
  //    popup 不加载评分引擎，故这里保留一份副本。
  const SKIP_INFO = {
    customWhite: { text: '已跳过评分', lvl: 'official', reason: '自定义白名单：该域名在自定义信任域名白名单中，未进入评分引擎。' },
    builtinWhite: { text: '已跳过评分', lvl: 'official', reason: '扩展内置白名单：该域名在扩展内置的信任域名白名单中，未进入评分引擎。' },
    cloudWhite: { text: '已跳过评分', lvl: 'official', reason: '云端白名单：该域名在云端信任域名白名单中，未进入评分引擎。' },
    // 2026-11-09：路径级条目（主机名/路径）。只放行这一个链接，同站其它链接照常检测，
    //   文案必须与 LIST_TEXT.cloudWhitePath 逐字一致。
    cloudWhitePath: { text: '已跳过评分', lvl: 'official', reason: '云端白名单（链接级）：该页面链接命中云端白名单的路径条目，未进入评分引擎（同站其它链接照常检测）。' },
    // ★ 2026-11-23：三层「例外」——可推翻黑名单的放行。文案必须与 LIST_TEXT 同名项逐字一致后缀。
    cloudException: { text: '已跳过评分', lvl: 'official', reason: '云端例外：该域名命中云端下发的例外规则，已跳过拦截（即使同时命中云端黑名单）。' },
    builtinException: { text: '已跳过评分', lvl: 'official', reason: '扩展内置例外：该域名在扩展内置的例外名单中，已跳过拦截（可推翻扩展内置黑名单，但云端黑名单仍然优先）。' },
    customException: { text: '已跳过评分', lvl: 'official', reason: '自定义例外：该域名在自定义例外名单中，已跳过拦截（可推翻自定义黑名单，但云端与内置黑名单仍然优先）。' },
    // 兼容旧版内容脚本的 skip 值（allowlist + skipBy / official）
    allowlist: {
      text: '已跳过评分', lvl: 'official',
      reason: (r) => r.skipBy === 'user'
        ? '自定义白名单：该域名在自定义信任域名白名单中，未进入评分引擎。'
        : '扩展内置白名单：该域名在扩展内置的信任域名白名单中，未进入评分引擎。'
    },
    official: { text: '已跳过评分', lvl: 'official', reason: '扩展内置白名单：该域名在扩展内置的信任域名白名单中，未进入评分引擎。' },
    disabled: { text: '防护已关闭', lvl: 'unknown', reason: '防护已全局关闭，未参与评分。' },
    protocol: { text: '不适用', lvl: 'unknown', reason: '非 http(s) 页面，不参与评分。' },
    localhost: { text: '本地地址', lvl: 'official', reason: '本地回环地址（localhost / 127.0.0.1），未进入评分引擎。' }
  };
  const render = (r, fallbackHost) => {
    const host = r.hostname || fallbackHost || '—';
    hostEl.textContent = host;
    // 尚未分析完（刚打开标签页 / 异步补强中）：显示「分析中」而不是「未知」，避免被误读成判定失败
    if (r.analyzed === false) {
      scoreEl.textContent = '—';
      scoreEl.classList.remove('skip');
      levelEl.textContent = '分析中';
      levelEl.className = 'site-level lvl-unknown';
      if (reasonsEl) { reasonsEl.innerHTML = ''; reasonsEl.textContent = '正在分析当前页面…'; }
      return;
    }
    // 兼容旧载荷（skip 字段上线前的缓存结果）：没有 skip 时按原有标志位推断
    let skip = r.skip || '';
    if (!skip && r.analyzed && typeof r.score !== 'number') {
      if (r.allowlisted) skip = 'allowlist';
      else if (r.official) skip = 'official';
      else if (r.disabled) skip = 'disabled';
    }
    // ★ 2026-11-08 兜底：official/allowlisted 是「根本没跑评分引擎」的事实标记，比 skip 更可靠。
    //   此前 content.js 有一条分支只带 official/score 不带 skip，弹窗就退化成「0 分 / 保持警惕」，
    //   把「白名单生效」误读成「干净但需警惕」。凡是带 official 标记且未声明 skip 的载荷，
    //   一律按官方名单跳过渲染（引擎侧所有 official 结果也都同时带 skip，不会与真实评分冲突）。
    if (!skip && r.official) skip = 'official';
    if (skip && SKIP_INFO[skip]) {
      const info = SKIP_INFO[skip];
      scoreEl.textContent = '跳过';
      scoreEl.classList.add('skip');
      levelEl.textContent = info.text;
      levelEl.className = 'site-level lvl-' + info.lvl;
      const why = (typeof info.reason === 'function') ? info.reason(r) : info.reason;
      if (reasonsEl) { reasonsEl.innerHTML = ''; reasonsEl.textContent = why; }
      return;
    }
    scoreEl.classList.remove('skip');
    const score = (typeof r.score === 'number') ? r.score : null;
    scoreEl.textContent = (score == null) ? '—' : String(score);
    const level = r.level || (score == null ? 'unknown' : 'safe');
    // ★ 2026-12-01：这些提示是 textContent 直写，靠 DOM 事后翻译容易漏（时序/重绘），
    //   统一走 SFI18N.t：中文界面原样返回，英文界面命中词典则译。
    levelEl.textContent = LEVEL_MAP[level] || SFI18N.t('未知');
    levelEl.className = 'site-level lvl-' + level;
      if (reasonsEl) {
      reasonsEl.innerHTML = '';
      if (r.analyzed === false) reasonsEl.textContent = SFI18N.t('正在分析当前页面…');
      else {
        const rs = Array.isArray(r.reasons) ? r.reasons : [];
        if (!rs.length) reasonsEl.textContent = SFI18N.t(score > 0 ? '已命中风险特征。' : '未命中任何风险特征。');
        else {
          // 显示完整评分依据：逐条列出所有命中特征，不再截断为「等 N 项特征」。
          rs.forEach((x) => {
            const d = document.createElement('div'); d.className = 'reason';
            // ★ 2026-11-30：detail 现在按界面语言生成（英文界面下是英文整句），
            //   分隔符也得跟着走 —— 否则会出现「Low engineering effort：very few elements…」。
            // ★ 2026-11-30：先认同步镜像（storage 回调慢于首屏时 SFI18N.lang 还是 zh）
            // 5.29：镜像/引擎里的代号可能是旧值（en）或新值（en_US），统一经 isEnglish 归一
            let en = false;
            try {
              const m = localStorage.getItem('sfUiLang');
              en = m ? isEnglish(m) : (typeof SFI18N !== 'undefined' && isEnglish(SFI18N.lang));
            } catch (e) { en = (typeof SFI18N !== 'undefined' && isEnglish(SFI18N.lang)); }
            const sep = en ? ': ' : '：';
            // 标签（维度名）来自 analyzer 的中文常量，词典里有对应英文；这里直接取译文，
            //   不指望整行的后置替换 —— 整行是「标签 + 冒号 + 英文依据」，整串查不到。
            const label = (typeof SFI18N !== 'undefined') ? SFI18N.t(x.label || '') : (x.label || '');
            // ★ 2026-12-01：detail 兜底翻译 —— 这是「标题英文、依据中文」的最后一环。
            //   detail 原本假设「生成时已按界面语言拼好」，但只要生成时刻的语言与此刻不一致
            //   （页面早于语言就绪就分析了 / 名单类文案曾是被固化的中文常量），
            //   popup 就会出现「Cloud blocklist: 该域名在云端…」这种混排。
            //   SFI18N.t 在中文界面原样返回、英文界面命中词典则译、查不到也原样返回，安全。
            const detailRaw = x.detail || '';
            const detail = (typeof SFI18N !== 'undefined') && /[\u4e00-\u9fa5]/.test(detailRaw)
              ? SFI18N.t(detailRaw)
              : detailRaw;
            // ★ 2026-12-23：把单项权重一起显示出来，低分页也能对账「为什么是这个总分」
            //   （旧写法只给 label + detail，看不出每项贡献多少分、或哪项是扣分）。
            // 旧：d.textContent = '· ' + label + (detail ? sep + detail : '');
            const wVal = (typeof x.weight === 'number') ? x.weight : null;
            const wTxt = (wVal != null && wVal !== 0) ? ' (' + (wVal > 0 ? '+' : '') + wVal + ')' : '';
            d.textContent = '· ' + label + wTxt + (detail ? sep + detail : '');
            reasonsEl.appendChild(d);
          });
        }
      }
    }
  };
  const queryStatus = () => {
    try {
      PF.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs && tabs[0];
        if (!tab || tab.id == null || !tab.url || !/^https?:\/\//i.test(tab.url)) { unknown(SFI18N.t('当前页面不支持评分')); return; }
        let fallbackHost = ''; try { fallbackHost = new URL(tab.url).hostname; } catch (e) {}
        PF.tabs.sendMessage(tab.id, { type: 'sf-getStatus' }, (resp) => {
          if (PF.runtime.lastError || !resp) { unknown(SFI18N.t('无法获取评分（请刷新页面后重试）')); return; }
          render(resp, fallbackHost);
        });
      });
    } catch (e) { unknown('无法获取评分（请刷新页面后重试）'); }
  };
  queryStatus();
  // 评分依赖异步补强（域名年龄 / ICP 核验 / 深链下挖），延后补查一次，确保弹窗结论与页面浮层一致
  setTimeout(queryStatus, 1500);
  setTimeout(queryStatus, 5000);
}

async function init() {
  const settings = await getSettings();

  // 应用字体、深浅色、外观主题、材质、自定义背景（与设置页保持一致）
  const root = document.documentElement;
  root.classList.toggle('font-smiley', settings.fontMode === 'smiley');
  // ★ 2026-12-02：明暗以 colorMode 控制器为准（旧行保留备查）：
  //   root.classList.toggle('theme-light', settings.theme === 'light');
  //   旧字段 theme 只在控制器缺席时才有意义 —— 而 5.16 起控制器是 import，
  //   缺席就意味着整个脚本不执行，所以这里不再回退，避免两套真源互相覆盖。
  root.classList.toggle('theme-light', SFThemeMode.isLight());
  const pal = settings.themePalette || 'classic';
  root.classList.toggle('theme-gold', pal === 'gold');
  root.classList.toggle('theme-neon', pal === 'neon');
  root.classList.toggle('theme-mist', pal === 'mist');
  root.classList.toggle('theme-space', pal === 'space');
  root.classList.toggle('theme-pixel', pal === 'pixel');
  const material = settings.material || 'frosted';
  root.classList.toggle('material-liquid', material === 'liquid' && pal !== 'pixel');
  if (typeof settings.fontScale === 'number') {
    let s = settings.fontScale;
    if (settings.fontMode === 'smiley') s *= 1.10;
    root.style.setProperty('--sf-scale', s.toFixed(3));
  }
  if (settings.bgImage && pal !== 'pixel') {
    root.style.setProperty('--sf-bg-image', 'url(' + settings.bgImage + ')');
  } else {
    root.style.removeProperty('--sf-bg-image');
  }

  // 防护状态药丸
  const pill = $('globalPill');
  if (pill) {
    pill.textContent = settings.enabledGlobal ? '防护中' : '已关闭';
    pill.className = 'pill' + (settings.enabledGlobal ? '' : ' off');
  }
  const appEl = document.querySelector('.app');
  if (appEl) appEl.classList.toggle('guarding', !!settings.enabledGlobal);
  loadPopupStats();
  loadCurrentSite();

  // 两个入口：直接打开设置页对应子页面（#sec=<id> 由 options.js 接管跳转）
  const base = PF.runtime.getURL('ui/options.html');
  const openSettings = $('openSettings');
  if (openSettings) openSettings.addEventListener('click', () => PF.tabs.create({ url: base + '#sec=detect' }));
  const openReport = $('openReport');
  if (openReport) openReport.addEventListener('click', () => PF.tabs.create({ url: base + '#sec=about' }));

  const ppMore = $('ppMore');
  if (ppMore) ppMore.addEventListener('click', () => PF.tabs.create({ url: base + '#sec=stats' }));
  // 左下角：跳转「规则与名单」页（信任域名 / 自定义关键词 / 黑名单 / 威胁情报 API）
  const ppRules = $('ppRules');
  if (ppRules) ppRules.addEventListener('click', () => PF.tabs.create({ url: base + '#sec=rules' }));
}

init();
