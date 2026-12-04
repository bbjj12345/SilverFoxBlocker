/* options.js — SilverFoxBlocker 设置控制面板逻辑（侧边栏分类版） */
'use strict';

/* 5.16：本页改成 ESM。原来这三个模块是 <script src> 顺序加载、挂 window.SF*（R-7）。
 *   依赖关系从「HTML 里的标签顺序」变成「import 图」—— 顺序错了浏览器直接报错，
 *   而不是像以前那样静默拿到 undefined（旧写法最典型的故障是「设置页整页中文」）。 */
import { SFI18N } from './i18n.js';
import { SFThemeMode } from './theme-mode.js';
import { SFB_FEEDBACK } from './feedback-config.js';
/* 5.27：宿主调用统一经平台层产物 ui/host.js（R-2b）。页面直接加载这个 ESM 产物，
   不再各自写 chrome.* —— 换浏览器只改 src/platform/browser.js 一处。 */
import * as PF from './host.js';
/* 5.29：语言代号归一（zh/en → zh_CN/en_US）只有一份实现。 */
import { isEnglish } from './lang.js';

/* ===== 5.32：邮件反馈链路 → ui/options/about/feedback.js =====
 * 原先这里是 642 行的四层实现（失败诊断 / HMAC 签名 / Turnstile / 唯一发送出口）。
 * 它和设置页的其它部分零耦合：不读设置、不碰页面 DOM，只被三个反馈通道与「名单上报」调用。
 * 搬走之后本文件只保留 import —— 删掉那个文件，设置页少两块表单，其余功能不受影响。
 * 旧实现原文见 .bak/20261203_2330_step5_32_notices_rerender_options_split/ui/options.js 的 16-657 行。
 */
import { createUpdater } from './options/about/updater.js';
/* 2026-12-04：首次安装后的「先检查一下环境」提示。它不是某个分区的子功能 ——
   要在设置页一打开就弹，与当前停在哪个分区无关，所以单独一个模块。 */
import { createEnvPrompt } from './options/env-prompt.js';
import { createRescue } from './options/rescue/index.js';
import { createStats } from './options/stats/index.js';
import { createDlBlacklist } from './options/rules/dl-blacklist.js';
import { createCloudList } from './options/rules/cloud-list.js';
import { createCommunityLists } from './options/rules/community-lists.js';
import { createDetect } from './options/detect/index.js';
import { createBehavior } from './options/behavior/index.js';
/* 5.34：表单控件原语（状态行着色 / 按钮忙碌态 / 勾选控制显隐）抽到 ui/kit/form.js。
   它是零 import 的叶子，只吃元素、不查 DOM —— 抽出来的目的是「改一处配色不用挨个文件找」，
   不是给业务逻辑找地方住（边界由 tools/test-options-split.js 的 [6] 卡住）。 */
import { bindDisclosure, setStatus } from './kit/form.js';
import {
  sfbDescribeMailFailure,
  sfbReportMailFailure,
  sfbPostFeedback,
  sfbSendFeedback
} from './options/about/feedback.js';

// 360 系统急救箱官方下载直链。现为「备用直链」：点击按钮时会自动抓取
// 官网/软件宝库的最新 64 位独立版直链；仅当自动抓取失败时才回退到此处。
const RESCUE_DOWNLOAD_URL = 'https://dl.360safe.com/360c0mpkill_5.1.64.1289-0701.zip';

// 360 系统急救箱 WinPE 版（64 位）官方直链：与 KVRT / AdwCleaner 一样是「固定文件名地址」，
// 360 更新时原地替换文件，所以这条本身永远指向最新版，不需要探测版本号（官网 guide 页给的
// 就是这一条：down.360safe.com/SuperKillerWinPE64.zip；32 位版是 SuperKillerWinPE.zip）。
// 用途：系统已被破坏到无法正常启动时，在 WinPE 环境里解压运行 SuperKillerWinPE.exe 查杀。
const RESCUE_360_PE_URL = 'https://down.360safe.com/SuperKillerWinPE64.zip';

// 火绒专杀工具（无签名版）官方下载直链（备用种子）。点击按钮时会自动探测火绒 CDN 的最新无签名版；
// 该工具可解除银狐木马对常规杀毒软件的打开限制；因无签名，Windows Defender 与安全下载检测会拦截——属正常现象，用户放行即可。
// 有签名版同样会被银狐类病毒拦截，故只提供无签名版。自动抓取失败时才回退到此种子直链。
const HRKILL_DOWNLOAD_URL = 'https://down7.huorong.cn/hrkill/hrkill_unsign-1.0.0.200.exe';

// Kaspersky Virus Removal Tool（KVRT）官方直链：固定地址、始终指向最新版，
// 所以不需要像 360 / 火绒那样去探测版本号（桌面 KVRT 目录里的 update_by_aria2.bat
// 抓的也是这一条）。每次点击都是「重新下载最新版」。
const KVRT_DOWNLOAD_URL = 'https://devbuilds.s.kaspersky-labs.com/kvrt/latest/full/kvrt.exe';

// AdwCleaner 官方 release 直链：与 KVRT 一样是「固定地址、始终指向最新版」，
// 所以不需要探测版本号，每次点击都是重新下载最新版。该地址取自
// D:\Users\18926\Desktop\AdwCleaner\update_by_aria2.bat 的 DOWNLOAD_URL。
// ⚠️ URL 末段是 "adwcleaner?channel=release"，不能直接拿来当文件名：
//    必须用 filename:'adwcleaner.exe'（脚本里 aria2 的 -o 参数也是这个名字）。
const ADWCLEANER_DOWNLOAD_URL = 'https://adwcleaner.malwarebytes.com/adwcleaner?channel=release';

// 急救 / 清除工具的 DOM 映射，供下载与复制直链共用。
// direct:true = 直链固定，点按钮直接下载，不经后台探测（见 sfRescueDownload）。
// filename（可选）= chrome.downloads 保存时使用的文件名，URL 末段不是文件名时必须指定。
const SF_RESCUE_TOOLS = {
  '360': { btn: 'rescueBtn', url: 'rescueUrl', fallback: RESCUE_DOWNLOAD_URL, store: 'rescue360Url', direct: false },
  hrkill: { btn: 'hrkillBtn', url: 'hrkillUrl', fallback: HRKILL_DOWNLOAD_URL, store: 'hrkillUrl', direct: false },
  kvrt: { btn: 'kvrtBtn', url: 'kvrtUrl', fallback: KVRT_DOWNLOAD_URL, store: 'kvrtUrl', direct: true },
  adwcleaner: { btn: 'adwBtn', url: 'adwUrl', fallback: ADWCLEANER_DOWNLOAD_URL, store: 'adwcleanerUrl', direct: true, filename: 'adwcleaner.exe' }
};

// （银狐系统解锁工具已停止维护并下架，此处不再提供下载入口。）

const DEFAULTS = {
  enabledGlobal: true,
  showWarning: true,
  autoBlockDownloads: true,
  // ★ 5.38（2026-12-04 晚）：更新检查按**通道**拆成三组开关，六枚默认全关 ——
  //   三条发布渠道（GitHub / Edge Add-ons / Chrome Web Store）各有一枚「自动检查更新」
  //   与一枚「检查到更新时发送系统通知」。为什么不做成一枚总开关：不同渠道的更新节奏
  //   与可达性完全不同（商店版由浏览器自己更新、GitHub 要联网查），用户可能只想让
  //   其中一条在心里「有数」。点「检查环境」只会打开与当前装法匹配的那一枚。
  autoCheckGithub: false,
  autoCheckEdge: false,
  autoCheckChrome: false,
  notifyGithub: false,
  notifyEdge: false,
  notifyChrome: false,
  // autoCloudUpdate：与渠道无关，仍默认开启（后台每天同步一次云端黑 / 白名单）。
  autoCloudUpdate: true,
  autoDownloadGuard: true,   // 增强：拦截「无用户手势」的自动下载（2026-11-23）
  dlManagerNotice: true,     // 拦截/询问下载时，附一行「IDM/迅雷 可能已接管」的静态提示（2026-11-23）
  resolverFollow: true,      // 运行时取链探测（解析器跟随）：已判危页面上用后台标签页重跑同源跳转端点（2026-11-23）
  notify: true,
  icpApiVerify: true,   // ICP 备案权威核验（只发域名给公开备案接口，且仅在核验有价值时发起）
  // 敏感度：设置页已无对应控件（2026-11-11），固定 'medium'；引擎仍读它做阈值/组合升级分档
  sensitivity: 'medium',
  fontMode: 'system',   // 'system' | 'smiley'
  theme: 'dark',        // 'dark' | 'light'（旧字段，兼容升级；新逻辑以 themePalette + themeLight 为准）
  // ★ 2026-11-23：明暗模式（四选一）——由 theme-mode.js 统一接管并落到 <html class="theme-light">。
  //   'dark' 黑暗（默认，沿用既有深色）｜'light' 明亮｜'system' 跟随系统｜'system-invert' 反转系统。
  //   与 themeLight 的关系：colorMode 优先，applyAppearance() 以 SFThemeMode.isLight() 为准。
  colorMode: 'dark',
  themePalette: 'classic', // 'classic' | 'gold' | 'neon' | 'mist' | 'space' | 'pixel'(隐藏彩蛋)
  pixelUnlocked: false,   // Pixel 主题为隐藏彩蛋，解锁后才在主题网格显示/生效
  material: 'frosted',  // 'frosted'(磨砂玻璃，默认) | 'liquid'(琉声液态玻璃)；Pixel 主题下强制 frosted
  bgImage: '',          // 自定义背景 dataURL（空=使用主题默认背景）
  sidebar: 'attached',   // 'attached'(贴合) | 'floating'(浮空)；自定义主题可携带，用户后续可切换
  control: 'normal',     // 'normal'(普通) | 'skeuomorphic'(拟物)
  bgType: 'gradient',    // 'gradient' | 'solid' | 'image'（背景类型，自定义主题与背景设置共享）
  customThemes: [],     // 用户导入的自定义主题数组 [{id,name,theme}]
  aiMaxMode: false,         // Max 模式：开启后云端模型优先辅助，自动关闭本地引擎与云端增强开关，仅保留云端 AI 模型辅助；云端处理不了时回退本地
  aiCloudWebAnalyse: false, // 子开关「借助云端AI分析网页」（Max 下，后台自动分析网页）
  aiScanFileAnalyse: false, // 子开关「借助云端AI分析扫描文件」（Max 下，银狐扫描可疑文件时发特征摘要给 AI 辅助研判）
  remindMode: 'normal',    // 扩展整体报毒识别/提醒偏好：'normal' 正常 | 'quiet' 安静（仅危险告警，不弹软提示卡）
  fontScale: 1,         // 0.85 ~ 1.40，界面字号缩放系数
  // 威胁情报 API（可选）：默认关闭；启用后扩展实时查询当前域名在第三方情报库的判定。
  // VirusTotal 需用户自有 Key；URLhaus / NetAPI 无需 Key（免费公开接口）。
  threatIntel: {
    enabled: false,
    providers: {
      // VirusTotal / Google Safe Browsing 的 Key 一律以 AES-GCM 密文存储（crypto-helper 加解密），
      // settings 里读到的 apiKey 是密文；明文只存在于用户输入的瞬间与后台 SW 解密后的内存里。
      virustotal: { enabled: false, apiKey: '' },
      urlhaus: { enabled: false },
      netapi: { enabled: false },
      googlesafebrowsing: { enabled: false, apiKey: '' },
      // FoxAPI（银狐防护云端名单）：不显示横幅，只作为本地评分判据；Key 同样以密文存储
      foxapi: { enabled: false, apiKey: '' }
    }
  },
  // 社区维护的本地黑名单总开关（默认关闭）：关闭时三个名单不加载、不更新、不参与比对；
  // 开启后各名单再按自己的 enabled 开关决定是否参与。后续新增名单只需在此结构下追加。
  communityLists: { enabled: false },
  // OpenPhish 本地钓鱼黑名单：免费 feed，无需 Key；默认每天自动更新，名单存于 storage.local
  openphish: { enabled: false, lastUpdated: 0 },
  // PhishDestroy 本地钓鱼黑名单：第二个静态名单源（约 14 万条域名），机制与 OpenPhish 完全一致
  phishdestroy: { enabled: false, lastUpdated: 0 },
  // HaGeZi's Threat Intelligence Feeds：第三个静态名单源，本地以布隆位图保存
  hagezi: { enabled: false, lastUpdated: 0, variant: 'full' },
  // 第四 / 第五个静态名单源（AdBlock 语法，只收录整站域名规则）
  badware: { enabled: false, lastUpdated: 0 },
  dsam: { enabled: false, lastUpdated: 0 },
  customTheme: null,    // 用户导入的自定义主题：{ name, theme:{ bgPrimary,bgSecondary,accent,accent2,text,surface,border,material,sidebar,control } }
  reduceMotion: false,  // 减弱动画效果：关闭全部过渡与动画
  layout: 'new',        // 设置页布局：'new'(新版 8 项分组导航，默认) | 'old'(旧版 11 项平铺导航)
  enabled: {
    domainImpersonation: true, icpMissing: true, lowQuality: true,
    execDownload: true, cloudDiskDist: true, obfuscatedJs: true, vmDetection: true,
    socialEngineering: true, fakeOfficial: true, redirectIframe: true, domainStructure: true
  },
  allowlist: [], customKeywords: [], customBadDomains: [],
  // ★ 2026-11-23：用户自定义「黑名单例外」（只能推翻自定义黑名单）
  exceptionDomains: []
};

// Google Safe Browsing Key 加密存储相关 UI 状态
let _gsKeySet = false;       // 设置页打开时是否已存在密文 Key（用户未改动则保留原密文）
let _gsSavedCipher = '';     // 已保存的密文，用户留空时原样保留，避免误清空
let _gsEncryptFailed = false;// 本次保存时加密是否失败（首次填写却加密失败 → 不存明文，提示用户重试）
let _gsFieldDirty = false;   // 用户是否修改过 Key 输入框（聚焦后输入过）→ 决定保存时是否重新加密
// 已保存 Key 的掩码显示：约 40 个圆点（贴近 Google API Key 的正常长度 ~39 位），
// 既不像密文那样看起来像「乱码」，也不会短得只剩十几个点显得没存上；保存前后长度完全一致。
const GSB_MASK_CHAR = '•';
const GSB_MASK = new Array(39 + 1).join(GSB_MASK_CHAR);  // 已保存 Key 的掩码（39 点 = Google API Key 典型长度）；未保存时输入框为空

// VirusTotal Key 加密存储相关 UI 状态（与 GSB 共用 crypto-helper，但状态彼此独立）
let _vtKeySet = false;       // 设置页打开时是否已存在密文 Key
let _vtSavedCipher = '';     // 已保存的密文，用户未改动输入框时原样保留
let _vtEncryptFailed = false;// 本次保存加密是否失败（首次填写失败 → 不存明文，提示重试）
let _vtFieldDirty = false;   // 用户是否改动过 Key 输入框
const VT_MASK = new Array(64 + 1).join(GSB_MASK_CHAR);   // VT v3 API Key 典型长度 64 位

// FoxAPI（银狐防护云端名单）Key 状态：与 VT / GSB 同一套「密文 + 掩码」机制，状态独立
let _foxKeySet = false;      // 设置页打开时是否已存在密文 Key
let _foxSavedCipher = '';    // 已保存的密文（用户未改动输入框时原样保留）
let _foxEncryptFailed = false;
let _foxFieldDirty = false;
const FOX_MASK = new Array(40 + 1).join(GSB_MASK_CHAR);  // sk_live_ + 32 位 = 40 个圆点

function $(id) { return document.getElementById(id); }
// 扩展环境才有 storage；浏览器直接预览时优雅退回默认值，不影响真实行为
function hasStorage() { return !!(PF.storage && PF.storage.sync); }
function hasStorageLocal() { return !!(PF.storage && PF.storage.local); }
function getSettings() {
  if (!hasStorage()) return Promise.resolve(Object.assign({}, DEFAULTS));
  return new Promise((resolve) => PF.storage.sync.get(DEFAULTS, (s) => {
    const merged = Object.assign({}, DEFAULTS, s || {});
    // ★ 2026-11-12：自定义名单以 storage.local 为准（sync 单键 8KB ≈ 550 条，超出后保存静默失败）。
    //   SFListStore 会在 local 缺失时先把 sync 里的旧名单迁移过来，老用户打开设置页即可无感升级。
    try {
      if (typeof SFListStore !== 'undefined' && SFListStore.read) {
        return SFListStore.read((lists) => {
          Object.keys(lists || {}).forEach((k) => { merged[k] = lists[k]; });
          resolve(merged);
        });
      }
    } catch (e) {}
    resolve(merged);
  }));
}

// ===== 旧版明文 VirusTotal Key → AES-GCM 密文自动迁移 =====
// v1.6.1 及更早版本把 VT Key 明文写进 storage.sync。升级后打开一次设置页即完成迁移，
// 用户无需重新粘贴；迁移失败则保留明文（后台仍兼容），绝不把 Key 弄丢或写成半截密文。
async function migrateVtPlainKey(settings) {
  try {
    const ti = settings && settings.threatIntel;
    const vt = ti && ti.providers && ti.providers.virustotal;
    const raw = (vt && typeof vt.apiKey === 'string') ? vt.apiKey.trim() : '';
    if (!raw || typeof sfLooksEncrypted !== 'function' || sfLooksEncrypted(raw)) return;
    if (typeof sfEncryptKey !== 'function' || !hasStorage()) return;
    const enc = await sfEncryptKey(raw);
    if (!enc) return;   // Web Crypto 不可用：保留明文，后台兼容路径仍可正常查询
    // 深拷贝，避免改到 DEFAULTS.threatIntel 的共享引用（getSettings 是浅合并）
    const nextTi = JSON.parse(JSON.stringify(ti));
    nextTi.providers = nextTi.providers || {};
    nextTi.providers.virustotal = Object.assign({}, nextTi.providers.virustotal || {}, { apiKey: enc });
    const ok = await new Promise((resolve) => {
      try {
        PF.storage.sync.set({ threatIntel: nextTi }, function () {
          resolve(!(PF.runtime && PF.runtime.lastError));
        });
      } catch (e) { resolve(false); }
    });
    if (!ok) return;
    settings.threatIntel = nextTi;   // 让 bindControls 直接拿到密文态
    console.log('[SilverFoxBlocker][设置] 已将旧的明文 VirusTotal API Key 迁移为 AES-GCM 密文');
  } catch (e) {
    console.warn('[SilverFoxBlocker][设置] VT Key 迁移失败，保留原配置：', e);
  }
}

/* 字号弹性弹簧：用 requestAnimationFrame 逐帧把 --sf-scale 逼近目标值，带明显过冲回弹（弹性十足）。
   拖动时目标实时跟随（跟手不滞后），松手 / 重置 / 切换字体时呈现 Q 弹回弹。 */
let _scCur = 1, _scTar = 1, _scVel = 0, _scRAF = null;
const _scRoot = document.documentElement;
function _scTick() {
  const diff = _scTar - _scCur;
  _scVel += diff * 0.16;   // 刚度
  _scVel *= 0.74;          // 阻尼（<1 即欠阻尼，产生过冲回弹）
  _scCur += _scVel;
  if (Math.abs(diff) < 0.0006 && Math.abs(_scVel) < 0.0006) {
    _scCur = _scTar; _scVel = 0;
    _scRoot.style.setProperty('--sf-scale', _scCur.toFixed(4));
    _scRAF = null;
    return;
  }
  _scRoot.style.setProperty('--sf-scale', _scCur.toFixed(4));
  _scRAF = requestAnimationFrame(_scTick);
}
function setScale(target, instant) {
  _scTar = target;
  if (instant) {
    _scCur = target; _scVel = 0;
    if (_scRAF) { cancelAnimationFrame(_scRAF); _scRAF = null; }
    _scRoot.style.setProperty('--sf-scale', target.toFixed(4));
    return;
  }
  if (!_scRAF) _scRAF = requestAnimationFrame(_scTick);
}

/* 立即把字体/主题偏好应用到当前文档（设置页实时预览） */
function applyAppearance(instant) {
  const root = document.documentElement;
  const activeFont = (document.querySelector('.font-opt.active') || {}).dataset;
  const fontMode = (activeFont && activeFont.font) || 'system';
  // 2026-11-23：原实现只读一个页面上并不存在的 themeLight 复选框（恒为 false），在此保留作兜底分支。
  // let themeLight = ($('themeLight') && $('themeLight').checked) || false;
  let themeLight = ($('themeLight') && $('themeLight').checked) || SFThemeMode.isLight();
  // 外观主题：经典保持无额外类（沿用 :root 默认配色）；其余调色板挂对应 html.theme-* 类
  const activeTheme = (document.querySelector('.theme-opt.active') || { dataset: {} }).dataset;
  const palette = (activeTheme && activeTheme.palette) || 'classic';
  // 材质与背景从全局设置缓存读取（init 时写入 window.__sfSettings），保证切换主题时也能正确应用
  const settings = (typeof window !== 'undefined' && window.__sfSettings) || {};
  // 自定义主题：用户导入，支持多主题（themePalette 形如 'custom:<id>'）
  const customMatch = typeof palette === 'string' && palette.startsWith('custom:') ? palette.slice(7) : '';
  const customThemes = Array.isArray(settings.customThemes) ? settings.customThemes : (settings.customTheme ? [settings.customTheme] : []);
  const customTheme = customMatch ? customThemes.find(function (x) { return String(x.id) === customMatch; }) : null;
  const ct = (customTheme && customTheme.theme) ? customTheme.theme : null;
  root.classList.toggle('font-smiley', fontMode === 'smiley');
  // 2026-11-23：旧行——themeLight 与自定义主题的 themeLight 二选一，无法表达「跟随系统」。
  // root.classList.toggle('theme-light', themeLight || (ct && !!ct.themeLight));
  // 新逻辑：明暗模式（colorMode）优先级最高；只有控制器缺席时才回退到旧的自定义主题开关。
  // 5.16：控制器改成 import 之后「缺席」不再可能 —— 模块加载失败整个脚本都不执行，
  //   所以 `!SFThemeMode && ct.themeLight` 这条回退已成死代码，直接去掉（行为不变：
  //   控制器在场时它本来就恒为 false）。
  root.classList.toggle('theme-light', themeLight);
  root.classList.toggle('theme-gold', palette === 'gold');
  root.classList.toggle('theme-neon', palette === 'neon');
  root.classList.toggle('theme-mist', palette === 'mist');
  root.classList.toggle('theme-space', palette === 'space');
  root.classList.toggle('theme-glass', palette === 'glass');
  root.classList.toggle('theme-pixel', palette === 'pixel');
  // 界面材质：默认磨砂玻璃；琉声液态玻璃仅在非 Pixel 主题下生效（Pixel 锁定磨砂玻璃）。
  // 自定义主题不再锁死材质——material 统一从 settings 读取（导入时已写入），用户后期可在 UI 自由切换。
  const matBtn = (document.querySelector('#materialSeg button.active') || { dataset: {} });
  const material = (matBtn && matBtn.dataset && matBtn.dataset.material) || (settings && settings.material) || (ct && ct.material) || 'frosted';
  root.classList.toggle('material-liquid', material === 'liquid' && palette !== 'pixel');
  root.classList.toggle('material-flat', material === 'flat');
  // 自定义背景：写入 body 固定背景层（Pinned 背景，模糊压暗保证文字可读；Pixel 主题下也生效）
  const bg = (settings && settings.bgImage) || '';
  if (bg) {
    // 2026-11-23：旧行固定用深色蒙层，浅色模式下会把页面压回深色；改为按当前明暗取值。
    // document.body.style.backgroundImage = 'linear-gradient(rgba(8,12,24,.55), rgba(8,12,24,.55)), url(' + bg + ')';
    const _bgMask = SFThemeMode.isLight()
      ? 'rgba(255,255,255,.62)' : 'rgba(8,12,24,.55)';
    document.body.style.backgroundImage = 'linear-gradient(' + _bgMask + ', ' + _bgMask + '), url(' + bg + ')';
    document.body.style.backgroundSize = 'cover';
    document.body.style.backgroundPosition = 'center';
    document.body.style.backgroundAttachment = 'fixed';
  } else {
    document.body.style.backgroundImage = '';
  }
  // 字号缩放：由「字体大小」滑块控制，作用于全部界面文本。
  // 得意黑(SmileySans)字重偏小，内置 110% 基准系数，使其观感与其他字体一致（这是用户实测的最佳值）。
  const fsEl = $('fontScale');
  const fs = (fsEl && parseFloat(fsEl.value)) || 100;
  let scale = fs / 100;
  const effectiveFontMode = fontMode;
  if (effectiveFontMode === 'smiley') scale *= 1.10;
  // 自定义主题：仅注入「配色」变量（accent/bgPrimary 等无独立 UI 入口，由主题携带，保持主题观感）；
  // 材质 / 侧边栏 / 控件 / 背景图片 一律从 settings 读取（导入时已一次性写入，用户后续可在 UI 自由修改，不锁死）。
  if (ct) {
    root.classList.add('theme-custom');
    root.style.setProperty('--sf-accent', ct.accent);
    root.style.setProperty('--sf-accent-2', ct.accent2);
    root.style.setProperty('--sf-text', ct.text);
    root.style.setProperty('--sf-surface-solid', ct.surface);
    root.style.setProperty('--sf-border', ct.border);
    root.style.setProperty('--sf-accent-grad-soft', hexToRgbaSoft(ct.accent));
    // 背景：优先用用户后期设置的图片背景（settings.bgImage），否则回退主题自带渐变/纯色
    if (!bg) {
      const bgType = ct.bgType || 'gradient';
      if (bgType === 'solid') {
        document.body.style.background = ct.bgSolid || ct.bgPrimary;
      } else {
        document.body.style.background = 'linear-gradient(' + (ct.bgDirection || '160deg') + ', ' + ct.bgPrimary + ', ' + ct.bgSecondary + ')';
      }
    }
    // 侧边栏 / 控件：从 settings 读取，不再硬读主题
    const sidebar = (settings && settings.sidebar) || ct.sidebar || 'attached';
    root.classList.toggle('sidebar-floating', sidebar === 'floating');
    root.classList.toggle('sidebar-attached', sidebar === 'attached');
    const control = (settings && settings.control) || ct.control || 'normal';
    root.classList.toggle('control-skeuo', control === 'skeuomorphic');
  } else {
    root.classList.remove('theme-custom', 'material-flat', 'sidebar-floating', 'sidebar-attached', 'control-skeuo');
    ['--sf-accent', '--sf-accent-2', '--sf-text', '--sf-surface-solid', '--sf-border', '--sf-accent-grad-soft']
      .forEach(function (p) { root.style.removeProperty(p); });
    if (!settings.bgImage) document.body.style.background = '';
  }
  const reduce = document.documentElement.classList.contains('reduce-motion');
  setScale(scale, instant || reduce);
}

// 将 hex 颜色转成带透明度的 rgba（用于自定义主题的 accent-grad-soft 软底色）
function hexToRgbaSoft(hex) {
  hex = (hex || '').replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
  const n = parseInt(hex, 16);
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',.16)';
}

// 在主题网格中重建所有「自定义」主题卡片（位于导入卡片之前）。selectId 传入时选中对应主题。
// ★ 2026-11-29（v1.16.10）：自定义主题的 name / accent 来自用户导入的 JSON，属于「未净化的动态数据」，
//   直接拼进 innerHTML 与 style 既有真实注入面（导入一个恶意主题包即可注入标签），
//   也是商店静态检查会把位置标红的那类写法。颜色只放行合法 hex / rgb(a) / 命名色，
//   其余一律回落内置默认色；主题名在拼接处统一走 escapeHtml()。
function sfSafeCssColor(v, fallback) {
  const s = String(v == null ? '' : v).trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s)) return s;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/.test(s)) return s;
  if (/^[a-zA-Z]{3,20}$/.test(s)) return s;   // 命名色（red / transparent …）
  return fallback;
}

function ensureCustomThemeCards(selectId) {
  const grid = $('themeGrid'); if (!grid) return;
  grid.querySelectorAll('.theme-opt.theme-custom').forEach(function (n) { n.remove(); });
  const settings = window.__sfSettings || {};
  let list = Array.isArray(settings.customThemes) ? settings.customThemes : (settings.customTheme ? [settings.customTheme] : []);
  const imp = $('themeImportCard');
  list.forEach(function (ct) {
    if (!ct || !ct.theme) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-opt theme-custom';
    btn.dataset.palette = 'custom:' + ct.id;
    btn.dataset.cid = ct.id;
    // 原实现（v1.15.10）：直接信任导入值，见下方注释保留
    // const a = ct.theme.accent || '#7db4ff';
    // const a2 = ct.theme.accent2 || '#a08cff';
    const a = sfSafeCssColor(ct.theme.accent, '#7db4ff');
    const a2 = sfSafeCssColor(ct.theme.accent2, '#a08cff');
    // 重名时显示序号，避免两张同名卡无法区分（底层仍以唯一 id 操作，不会只留一个）
    const nm = ct.name || '自定义主题';
    const same = list.filter(function (x) { return (x.name || '自定义主题') === nm; });
    const label = same.length > 1 ? nm + ' (' + (same.indexOf(ct) + 1) + ')' : nm;
    // 原实现：'<span class="theme-name">' + label + '</span>'（未转义）
    // label 是用户输入的主题名 → 必须转义（列表渲染，不能用 textContent 混排）
    btn.innerHTML = '<span class="theme-swatch" style="background:linear-gradient(135deg,' + a + ',' + a2 + ')"></span>' +
                    '<span class="theme-name">' + escapeHtml(label) + '</span>';
    if (imp) grid.insertBefore(btn, imp); else grid.appendChild(btn);
  });
  if (selectId) {
    grid.querySelectorAll('.theme-opt').forEach(function (x) { x.classList.remove('active'); });
    const target = grid.querySelector('.theme-opt[data-palette="custom:' + selectId + '"]');
    if (target) target.classList.add('active');
  }
}

/* 主题切换过场：给 <html> 挂 .theme-anim 一阵子（CSS 收尾后自动移除，避免拖累日常交互） */
function flashThemeAnim() {
  if (document.documentElement.classList.contains('reduce-motion')) return;
  const root = document.documentElement;
  root.classList.add('theme-anim');
  clearTimeout(window.__themeAnimT);
  window.__themeAnimT = setTimeout(function () { root.classList.remove('theme-anim'); }, 480);
}

/* Pixel 主题彩蛋：默认在主题网格隐藏；连点左上角标志 3 下 → 口令框；口令正确则解锁并显示/应用该主题。
   口令本身不出现在任何界面文案，仅以「Google 类原生安卓英文名」作暗示。 */
function setupPixelEgg() {
  const brand = $('brandEgg');
  const overlay = $('eggOverlay');
  const input = $('eggInput');
  const okEl = $('eggOk');
  const confirmBtn = $('eggConfirm');
  const cancelBtn = $('eggCancel');
  if (!brand || !overlay || !input) return;

  const KEYWORD = 'pixel';
  let clicks = 0, clickT = null;

  function openEgg() {
    overlay.classList.add('show');
    input.value = '';
    input.classList.remove('err');
    okEl.classList.remove('show');
    setTimeout(() => input.focus(), 60);
  }
  function closeEgg() { overlay.classList.remove('show'); }

  function tryUnlock() {
    if ((input.value || '').trim().toLowerCase() === KEYWORD) {
      document.documentElement.classList.add('pixel-unlocked');
      okEl.classList.add('show');
      if (hasStorage()) PF.storage.sync.set({ pixelUnlocked: true });
      const opt = document.querySelector('.theme-opt[data-palette="pixel"]');
      if (opt) {
        document.querySelectorAll('.theme-opt').forEach((x) => x.classList.remove('active'));
        opt.classList.add('active');
        const tc = $('themeCurrent'); if (tc) tc.textContent = (opt.querySelector('.theme-name') || {}).textContent || 'Pixel';
        applyAppearance();
        flashThemeAnim();
        if (hasStorage()) PF.storage.sync.set({ themePalette: 'pixel' });
      }
      setTimeout(closeEgg, 700);
    } else {
      input.classList.add('err');
      input.value = '';
      setTimeout(() => input.classList.remove('err'), 360);
    }
  }

  brand.addEventListener('click', () => {
    const now = Date.now();
    if (!clickT || now - clickT > 1200) clicks = 0;
    clickT = now; clicks++;
    if (clicks >= 3) { clicks = 0; openEgg(); }
  });
  brand.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brand.click(); }
  });
  confirmBtn && confirmBtn.addEventListener('click', tryUnlock);
  cancelBtn && cancelBtn.addEventListener('click', closeEgg);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') tryUnlock(); });
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closeEgg(); });
}

/* 扩展自动更新提示：仅「版本升级」时弹出；首次安装与降级均不弹（修复误弹 bug） */

function setupUpdateToast() {
  const box = $('updToast');
  const close = $('updClose');
  if (!box) return;

  function hide() {
    box.classList.add('is-hiding');
    setTimeout(() => { box.hidden = true; box.classList.remove('is-hiding'); }, 280);
  }
  if (close) close.addEventListener('click', hide);

  let curVer = '0';
  try { curVer = (PF.runtime && PF.runtime.getManifest && PF.runtime.getManifest().version) || '0'; } catch (e) {}
  const vt = $('updVer'); if (vt) vt.textContent = 'v' + curVer;
  // ★ 2026-11-25 停用「本次更新要点」列表：options.html 里对应的 #updPoints 已整体注释，
  //   这里同步注释掉生成逻辑。整套 upd-toast 从未配套 CSS，弹出时是未约束尺寸的巨大盾牌
  //   + 裸 <li> 文本，刷新后才消失，属于遗留的半成品。恢复时连同 options.html 那段一起放开。
  // 本次更新要点（发布新版时更新此数组；第三人称客观语气，禁止提及用户）
  // const UPD_HIGHLIGHTS = [
  //   '扫描算法重构，误报率大幅下降，知名官网不再被误拦',
  //   '官网白名单扩容至千余条法人站点，下载站与论坛社区免于误报',
  //   '扩展性能优化，大页面扫描耗时不升反降',
  //   '压缩包解压扫描修复，自解压包内木马投递物可被识别',
  //   '新增一键加入白名单，误拦站点可即时拉黑放行'
  // ];
  // const ul = $('updPoints');
  // if (ul) ul.innerHTML = UPD_HIGHLIGHTS.map(function (h) { return '<li>' + h + '</li>'; }).join('');

  if (!hasStorage()) return;   // 非扩展环境（直接预览）不弹，避免误报
  PF.storage.local.get({ sfLastVer: '' }, (r) => {
    const last = r.sfLastVer || '';
    if (!last) {
      // 首次安装：记下当前版本，不弹「更新成功」
      PF.storage.local.set({ sfLastVer: curVer });
      return;
    }
    if (cmpVer(last, curVer) < 0) {
      // 升级：弹出更新成功，并写回新版本
      PF.storage.local.set({ sfLastVer: curVer });
      setTimeout(() => { box.hidden = false; }, 900);
    }
    // 相等或降级：不弹
  });
}

/* 读取打包内的 sponsors.json 显示鸣谢名单（无名单则隐藏区块）
   ---------------------------------------------------------------------
   ★ 文件格式：`[ { "name": "爱发电用户 <用户名>" }, … ]`
     —— name 就是要显示的文字，用「爱发电用户 + 用户名」的写法（银泊 2026-10-15 定）。
     数组为空 / 文件缺失 ⇒ 整个鸣谢区块隐藏（不显示空的「以下用户」标题）。
   ★★ 两个容易忘的坑：
     ① `sponsors.json` **必须同时写进 manifest 的 `web_accessible_resources`** ——
        否则 options 页 fetch 它会被 Chrome 拦（403），静默走 catch，区块永远是隐藏的
        （2026-10-15 实测：文件里明明有名有姓，界面上就是不显示）。
     ② 该文件**只在扩展里用**（银泊定：主防 GUI 不放赞助区）。 */
function renderSponsors() {
  const wrap = $('sponsorList');
  const ul = $('sponsorNames');
  if (!wrap || !ul) return;
  if (!PF.runtime || !PF.runtime.getURL) { wrap.hidden = true; return; }
  fetch(PF.runtime.getURL('sponsors.json'))
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (list) {
      if (!Array.isArray(list) || !list.length) { wrap.hidden = true; return; }
      ul.textContent = '';
      list.forEach(function (s) {
        const name = (typeof s === 'string') ? s : (s && s.name) || '';
        if (!name) return;
        const li = document.createElement('li');
        li.textContent = name;   // 用 textContent 防 XSS，名单即使被改也只是纯文本
        ul.appendChild(li);
      });
      wrap.hidden = false;
    })
    .catch(function () { wrap.hidden = true; });
}

/* 版本号比较：a<b 返回 -1，a>b 返回 1，相等返回 0（逢11进一规则下逐段比较即可） */
function cmpVer(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x < y ? -1 : 1;
  }
  return 0;
}

/* ================= 设置页双布局导航（新版 8 项分组 / 旧版 11 项平铺） =================
   默认新版；切换入口在「个性化」→「界面布局」。切换动画：旧项自然分离（淡出+右滑+塌缩），
   新项自然融合（错峰淡入+左滑+展开）。仅重绘 #nav 内部，不改任何 section 结构。 */
const NAV_ICONS = {
  gear: '<path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"/><path d="M19.4 13a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 0 1-4 0v-.1A1.7 1.7 0 0 0 7 19.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 0 1 0-4h.1A1.7 1.7 0 0 0 4.7 7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 0 1 4 0v.1A1.7 1.7 0 0 0 17 4.7l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" opacity=".9"/>',
  grid: '<path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.4 8.5 8 9 4.6-.5 8-4 8-9V6l-8-3Z"/><path d="M9 12l2 2 4-4" stroke-width="2" fill="none"/>',
  doc: '<path d="M5 4h11l3 3v13H5z"/><path d="M8 11h8M8 15h8M8 7h4" stroke-width="1.8" fill="none"/>',
  chart: '<path d="M5 19V5M5 19h14M9 15v-4M13 15V8M17 15v-7"/>',
  cross: '<path d="M12 3 4 6v6c0 5 3.4 8.5 8 9 4.6-.5 8-4 8-9V6l-8-3Z"/><path d="M12 8v8M8 12h8" stroke-width="2" fill="none" stroke-linecap="round"/>',
  upload: '<path d="M12 16V4m0 0L7 9m5-5l5 5" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" fill="none" stroke-width="1.8" stroke-linecap="round"/>',
  globe: '<path d="M12 3a9 9 0 0 0 0 18c1.7 0 2-1.3 1.2-2.2-.8-.9-.3-2.1.9-2.1H15a3 3 0 0 0 0-6h-1.9c-1.2 0-1.7-1.4-.9-2.1.8-.9.5-2.2-1.2-2.2Z" opacity=".9"/><circle cx="12" cy="12" r="9" fill="none"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01" stroke-width="2" fill="none" stroke-linecap="round"/>'
};
// 旧版（11 项平铺，保持历史行为）
const NAV_OLD = [
  { targets: ['detect'],  label: '检测维度', title: '检测维度', desc: '独立评分的检测项，可逐项开关', icon: 'grid' },
  { targets: ['behavior'], label: '拦截行为',title: '拦截行为', desc: '命中风险时如何提醒与处置',   icon: 'shield' },
  { targets: ['rules'],   label: '规则与名单',title: '规则与名单', desc: '信任域名、自定义关键词与黑名单', icon: 'doc' },
  { targets: ['stats'],   label: '防护统计', title: '防护统计', desc: '已拦截风险与下载次数',       icon: 'chart' },
  { targets: ['tools'],   label: '急救与工具', title: '急救与工具', desc: '目前提供「银狐急救工具」和「流氓软件清除工具」', icon: 'cross' },
  { targets: ['about'],   label: '关于',     title: '关于',     desc: '版本信息与说明',             icon: 'info' }
];
// 新版（8 项分组导航，默认）：同类合并、语义归类
const NAV_NEW_GROUPS = [
  {
    label: '防护', items: [
      { targets: ['detect', 'behavior'], label: '检测拦截', title: '检测与拦截', desc: '检测维度与命中后的处置方式', icon: 'shield' },
      { targets: ['rules'],              label: '规则与名单', title: '规则与名单', desc: '信任域名、关键词与黑名单', icon: 'doc' },
      { targets: ['stats'],              label: '防护统计', title: '防护统计', desc: '已拦截风险与下载次数', icon: 'chart' }
    ]
  },
  {
    label: '工具', items: [
      { targets: ['tools'], label: '急救与工具', title: '急救与工具', desc: '目前提供「银狐急救工具」和「流氓软件清除工具」', icon: 'cross' }
    ]
  },
  {
    label: '设置', items: [
      { targets: ['about'],    label: '关于',     title: '关于',     desc: '版本信息与说明',           icon: 'info' }
    ]
  }
];

function renderNav(layout) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const old = layout === 'old';
  let html = '';
  if (old) {
    NAV_OLD.forEach(function (it) {
      html += '<button class="nav-item" data-targets="' + it.targets.join(' ') + '" data-title="' + it.title + '" data-desc="' + it.desc + '">' +
        '<svg viewBox="0 0 24 24">' + NAV_ICONS[it.icon] + '</svg><span>' + it.label + '</span></button>';
    });
  } else {
    NAV_NEW_GROUPS.forEach(function (g) {
      html += '<div class="nav-group-label">' + g.label + '</div>';
      g.items.forEach(function (it) {
        html += '<button class="nav-item" data-targets="' + it.targets.join(' ') + '" data-title="' + it.title + '" data-desc="' + it.desc + '">' +
          '<svg viewBox="0 0 24 24">' + NAV_ICONS[it.icon] + '</svg><span>' + it.label + '</span></button>';
      });
    });
  }
  nav.innerHTML = html;
  nav.setAttribute('data-layout', old ? 'old' : 'new');
  // 恢复当前激活项高亮（重建后没有 active，侧边栏会失去高亮；跟随当前显示的 section）
  const curSec = document.querySelector('.sec.active');
  const curId = curSec ? curSec.id : 'general';
  const curNav = findNavForTarget(curId);
  if (curNav) curNav.classList.add('active');
  else {
    const first = nav.querySelector('.nav-item');
    if (first) first.classList.add('active');
  }
}

/* ================= 布局切换「非线性重组动画」 =================
   ① 分离：旧导航全部项向整体质心收拢（塌缩式汇聚，非线性 easing），像被吸回一点再消失；
   ② 融合：渲染新导航后，每个新项从质心弹出、非线性地飞回自己的位置铺展开来（错峰 stagger）。
   整体观感是「旧布局溶解 → 新布局从同一点重组长出来」。 */
function applyLayout(layout, animate) {
  const nav = document.getElementById('nav');
  if (!nav) return;
  const reduce = document.documentElement.classList.contains('reduce-motion');
  const curLayout = nav.getAttribute('data-layout');
  if (!animate || reduce || curLayout === layout || (curLayout !== 'new' && curLayout !== 'old')) {
    renderNav(layout); setupNav(); return;
  }
  // ========== ① 分离：旧项向质心收拢 ==========
  const items = Array.prototype.slice.call(nav.querySelectorAll('.nav-item, .nav-group-label'));
  if (!items.length) { renderNav(layout); setupNav(); return; }
  const rects = items.map(function (it) { return it.getBoundingClientRect(); });
  // 质心 = 全部导航项包围盒中心（重组锚点）
  let minL = 1e9, minT = 1e9, maxR = -1e9, maxB = -1e9;
  rects.forEach(function (r) {
    minL = Math.min(minL, r.left); minT = Math.min(minT, r.top);
    maxR = Math.max(maxR, r.right); maxB = Math.max(maxB, r.bottom);
  });
  const cx = (minL + maxR) / 2, cy = (minT + maxB) / 2;
  const leave = items.map(function (it, i) {
    const r = rects[i];
    const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
    return it.animate([
      { opacity: 1, transform: 'translate(0,0) scale(1)' },
      { opacity: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.6)' }
    ], { duration: 320, easing: 'cubic-bezier(.6,0,.8,.4)', delay: i * 10, fill: 'forwards' });
  });
  Promise.all(leave.map(function (a) { return a.finished.catch(function () {}); })).then(function () {
    // ========== ② 融合：新项从质心弹出、飞回原位铺展 ==========
    renderNav(layout);
    setupNav();
    const fresh = Array.prototype.slice.call(nav.querySelectorAll('.nav-item, .nav-group-label'));
    fresh.forEach(function (el, i) {
      const r = el.getBoundingClientRect();
      const dx = cx - (r.left + r.width / 2), dy = cy - (r.top + r.height / 2);
      el.animate([
        { opacity: 0, transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.5)' },
        { opacity: 1, transform: 'translate(0,0) scale(1)' }
      ], { duration: 500, easing: 'cubic-bezier(.24,1.4,.36,1)', delay: i * 34, fill: 'backwards' });
    });
  });
}

// 「个性化 → 界面布局」切换控件初始化（即时生效并持久化）
function bindLayoutSwitch() {
  const cur = (window.__sfSettings && window.__sfSettings.layout) || 'new';
  // 始终渲染导航（个性化页移除后可能不再有布局切换控件，仍保留默认新版导航）
  renderNav(cur);
  const seg = document.getElementById('layoutSeg');
  if (!seg) return;
  seg.querySelectorAll('button').forEach(function (b) {
    b.classList.toggle('active', b.dataset.layout === cur);
  });

  // seg 滑块定位（与灵敏度 seg 同款）
  function layoutGlider() {
    const active = seg.querySelector('button.active') || seg.querySelector('button');
    const glider = seg.querySelector('.seg-glider');
    if (!active || !glider) return;
    const sg = seg.getBoundingClientRect();
    const ar = active.getBoundingClientRect();
    glider.style.width = ar.width + 'px';
    glider.style.transform = 'translateX(' + (ar.left - sg.left) + 'px)';
  }
  requestAnimationFrame(layoutGlider);
  let lzTimer;
  window.addEventListener('resize', function () { clearTimeout(lzTimer); lzTimer = setTimeout(layoutGlider, 100); });

  seg.addEventListener('click', function (e) {
    const btn = e.target.closest('button');
    if (!btn || btn.classList.contains('active')) return;
    seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
    btn.classList.add('active');
    layoutGlider();
    const layout = btn.dataset.layout;
    if (window.__sfSettings) window.__sfSettings.layout = layout;
    if (hasStorage()) PF.storage.sync.set({ layout: layout });
    applyLayout(layout, true);
  });
}

/* 按 section id 找到对应导航项：兼容新版 data-targets（"rescue"）与旧版 data-target */
function findNavForTarget(id) {
  if (!id) return null;
  const items = document.querySelectorAll('.nav-item');
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const list = ((it.dataset.targets || '') + ' ' + (it.dataset.target || '')).trim().split(/\s+/);
    if (list.indexOf(id) >= 0) return it;
  }
  return null;
}

/* 侧边栏导航：点击分类切换右侧内容，并更新标题/描述 */
function setupNav() {
  const navItems = document.querySelectorAll('.nav-item');
  const secTitle = $('secTitle');
  const secDesc = $('secDesc');

  // 侧边栏滑动指示：高亮块跟随 active 项丝滑滑动（不是瞬间跳变）
  function moveNavIndicator(item, showNow) {
    const nav = document.getElementById('nav');
    if (!nav || !item) return;
    let ind = nav.querySelector('.nav-indicator');
    if (!ind) {
      ind = document.createElement('span');
      ind.className = 'nav-indicator';
      ind.setAttribute('aria-hidden', 'true');
      nav.insertBefore(ind, nav.firstChild);
    }
    const navRect = nav.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    ind.style.height = r.height + 'px';
    ind.style.transform = 'translateY(' + (r.top - navRect.top) + 'px)';
    if (showNow !== false) {
      ind.classList.add('show');
      clearTimeout(nav.__indT);
      nav.__indT = setTimeout(function () { ind.classList.remove('show'); }, 620);
    }
  }

  navItems.forEach((item) => {
    item.addEventListener('click', () => {
      // 一个入口可能对应多个 section（data-targets="detect behavior"）；
      // 旧版为单个（data-target="rescue"），统一按空格拆分取第一个作主区。
      const targets = (item.dataset.targets || item.dataset.target || '').trim().split(/\s+/).filter(Boolean);
      navItems.forEach((n) => n.classList.toggle('active', n === item));
      document.querySelectorAll('.sec').forEach((s) => { s.classList.remove('active'); s.classList.remove('sec-in'); });
      let firstSec = null;
      targets.forEach((t, i) => {
        const sec = document.getElementById(t);
        if (sec) {
          activateSection(sec);
          if (i === 0) { void sec.offsetWidth; sec.classList.add('sec-in'); }
          if (!firstSec) firstSec = sec;
        }
      });
      secTitle.textContent = item.dataset.title || '';
      secDesc.textContent = item.dataset.desc || '';
      const bb = $('backBtn'); if (bb) bb.hidden = true;   // 切到一级分类时退出子页面
      moveNavIndicator(item);
    });

    // 鼠标悬停追踪光晕
    item.addEventListener('mousemove', (e) => {
      const r = item.getBoundingClientRect();
      item.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      item.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  // 初始定位到默认 active 项（静默归位，不闪现）
  const defItem = document.querySelector('.nav-item.active');
  if (defItem) moveNavIndicator(defItem, false);
}

/* ===== 5.35：检测维度 → ui/options/detect/index.js =====
 * 原先这里是 53 行：按 SF_ANALYZER.CATEGORIES 生成 12 行（开关 + 权重步进器 + 恢复默认），
 *   外加步进/联动/回退三个绑定；collectSettings 里还有一段收集 enabled / weights。
 * 它只服务「检测维度」这一屏，删掉它只是这一屏空掉；本文件只做装配（见 DETECT）。
 * 旧实现原文见 .bak/20261204_0036_step5_35_detect_behavior_lazyload/ui/options.js 的 810-863 行。
 */
function renderCategories(settings) { return DETECT.render(settings); }

/* ===== 5.34：社区维护的本地黑名单 → ui/options/rules/community-lists.js =====
 * 原先这里是 375 行：五份名单（OpenPhish / PhishDestroy / HaGeZi's TIF /
 *   uBlock Origin - Badware risks / Dandelion Sprout's Anti-Malware List）的「立即更新」入口、
 *   更新前先落盘开关、后台单向推送的渲染，以及手动/自动推送的竞态抑制。
 * 它只服务「规则与名单」里的这一张卡；本文件只做装配（见下方 COMMUNITY_LISTS），
 *   删掉那个模块，设置页只是少一张卡，保存设置与其它分区一行不用改。
 * 旧实现原文见 .bak/20261204_0013_step5_34_community_form/ui/options.js 的 860-1234 行。
 */

function bindControls(settings) {
  // 防护总览页已移除：不再绑定总开关 UI（底层 enabledGlobal 存储键保持默认开启，不影响防护）
  const egEl = $('enabledGlobal');
  if (egEl) {
    egEl.checked = !!settings.enabledGlobal;
    egEl.addEventListener('change', (e) => updateMasterPill(e.target.checked));
  }
  updateMasterPill(settings.enabledGlobal);

  // 拦截行为：七枚开关的回填（5.35 起在 ui/options/behavior/index.js，默认值语义也写在那边的表里）
  BEHAVIOR.bind(settings);
  // ★ 2026-11-28：关于页两枚自动开关 —— 回填 + 改动即时落盘（不等「保存设置」），
  //   因为真正执行的是后台闹钟，只有设置已经写进 sync 才会在下一个周期生效。
  //   旧版：关于页没有任何自动行为的开关，这两件事只能手动点。
  (function bindAutoSwitches() {
    /* defaultOn：前两枚（自动检查 / 自动更新）默认开，第三枚（系统通知）默认关。
       旧版把「默认开」写死成 `!== false`，加第三枚时会把「默认关」的开关也显示成开 ——
       所以这里把默认值提出来做参数，三枚各自说清楚。 */
    const bindOne = function (id, key, runtimeMsg, defaultOn) {
      const el = $(id);
      if (!el) return;
      el.checked = defaultOn === false ? (settings[key] === true) : (settings[key] !== false);
      el.addEventListener('change', function () {
        const on = !!el.checked;
        try { PF.storage.sync.set({ [key]: on }); } catch (e) {}
        if (window.__sfSettings) window.__sfSettings[key] = on;
        // 刚打开就立刻跑一次，用户不用等下一个闹钟周期
        if (on && runtimeMsg) { try { PF.runtime.sendMessage({ type: runtimeMsg }); } catch (e) {} }
      });
    };
    /* 5.38：更新检查按通道三组（GitHub / Edge / Chrome），每组「自动检查更新」+「系统通知」。
       六枚默认关；「自动检查更新」打开时立刻发一次 SF_AUTO_CHECK_NOW（后台按装法自行分流），
       通知那三枚不触发任何请求 —— 只是让后台在「查到之后」多读一个布尔值。 */
    const VER_CHANNELS = ['Github', 'Edge', 'Chrome'];
    VER_CHANNELS.forEach(function (ch) {
      bindOne('autoCheck' + ch, 'autoCheck' + ch, 'SF_AUTO_CHECK_NOW', false);
      bindOne('notify' + ch, 'notify' + ch, null, false);
    });
    bindOne('autoCloudUpdate', 'autoCloudUpdate', 'SF_AUTO_CLOUD_NOW', true);
    /* ---- 旧（2026-11-29 前）：自动检查的结果单独写一行 autoUpdateTip ----
       两套文案的问题：手动检查写「检测到新版本：vX」，后台自动写「后台自动检查（时间）
       发现新版本 vX，点『检查更新』可再确认一次」，用户看到的说法不一样，而且都没有下载入口。
    if (hasStorageLocal()) {
      PF.storage.local.get({ sfAutoUpdate: null }, function (o) {
        const info = o && o.sfAutoUpdate;
        const tip = $('autoUpdateTip');
        if (!tip || !info || !info.newer || !info.latest) return;
        let when = '';
        try { when = new Date(info.at || 0).toLocaleString(); } catch (e) {}
        tip.hidden = false;
        tip.textContent = '后台自动检查（' + when + '）发现新版本 v' + info.latest + '，点「检查更新」可再确认一次。';
      });
    }
    */
    // ---- 新（2026-11-29）：手动 / 自动共用 sfAnnounceNewVersion() ----
    //   启动时先看一眼后台已经查到什么（后台可能在上次浏览器会话里就查到了），
    //   再挂 storage.onChanged：用户停留在设置页时后台刚查完，也能立刻弹。
    sfBindUpdateModal();
    sfWatchAutoUpdate();
  })();

  // 威胁情报 API：主开关默认不勾选；勾选才展开 provider 列表，再勾选具体情报源才出现 Key 输入框
  const tiEnabled = $('tiEnabled');
  if (tiEnabled) {
    const ti = settings.threatIntel || { enabled: false, providers: {} };
    const vt = (ti.providers && ti.providers.virustotal) || { enabled: false, apiKey: '' };
    const tiProviders = $('tiProviders');
    const tiVtEnabled = $('tiVtEnabled');
    const tiVtKey = $('tiVtKey');
    const tiVtKeyWrap = $('tiVtKeyWrap');
    const tiVtKeyHint = $('tiVtKeyHint');
    tiEnabled.checked = !!ti.enabled;
    // 勾选 → 展开 provider 列表（5.34 起统一走 kit 的 bindDisclosure：初始同步 + change 一次）
    bindDisclosure(tiEnabled, tiProviders);
    if (tiVtEnabled) tiVtEnabled.checked = !!vt.enabled;
    // VT Key 与 GSB 同为 AES-GCM 密文存储：明文永不落盘、永不回显，已配置时只显示圆点掩码。
    _vtKeySet = false; _vtSavedCipher = ''; _vtFieldDirty = false;
    if (tiVtKey) {
      tiVtKey.value = '';
      tiVtKey.type = 'password';
      tiVtKey.onfocus = null;
      // 无条件绑定：首次填写（原本没有 Key）也必须能把新 Key 送进 collectSettings 加密，
      // 不能只在「已存在密文」时绑定，否则第一次粘贴的 Key 会被静默丢弃。
      tiVtKey.oninput = function () { _vtFieldDirty = true; };
      tiVtKey.placeholder = '粘贴你的 VirusTotal API Key（保存时自动加密）';
    }
    if (tiVtKeyWrap) bindDisclosure(tiVtEnabled, tiVtKeyWrap);
    if (tiVtKeyHint) setStatus(tiVtKeyHint, '');
    if (vt.apiKey && sfLooksEncrypted(vt.apiKey)) {
      _vtKeySet = true; _vtSavedCipher = vt.apiKey; _vtFieldDirty = false;
      if (tiVtKey) {
        tiVtKey.value = VT_MASK;
        tiVtKey.placeholder = '已加密保存（显示为圆点）。点击可输入新 Key 替换；留空保存则保留原 Key。';
        tiVtKey.onfocus = function () {
          if (tiVtKey.value === VT_MASK) { try { tiVtKey.select(); } catch (_) {} }
        };
      }
      if (tiVtKeyHint) setStatus(tiVtKeyHint, '✓ 已配置并加密保存（圆点仅为掩码，不可还原为明文）。如需更换，直接输入新的 Key 再保存；留空保存则保留原 Key。', 'ok');
    } else if (vt.apiKey) {
      // 自动迁移失败等极端情况下残留的旧明文：绝不回显，提示重新输入，下次保存即加密落盘
      if (tiVtKey) tiVtKey.value = '';
      if (tiVtKeyHint) setStatus(tiVtKeyHint, '检测到旧格式 Key（未加密），请重新输入以重新加密保存。', 'err');
    }
    /* 旧：两处 change 监听各管一个 style.display（与上面 bindDisclosure 完全重复）——
       5.34 起由 bindDisclosure 的初始 sync + change 一并接管，这里不再重复绑定。
    tiEnabled.addEventListener('change', function () {
      if (tiProviders) tiProviders.style.display = tiEnabled.checked ? '' : 'none';
    });
    if (tiVtEnabled) tiVtEnabled.addEventListener('change', function () {
      if (tiVtKeyWrap) tiVtKeyWrap.style.display = tiVtEnabled.checked ? '' : 'none';
    });
    */
    const tiUrlhausEnabled = $('tiUrlhausEnabled');
    if (tiUrlhausEnabled) tiUrlhausEnabled.checked = !!(ti.providers && ti.providers.urlhaus && ti.providers.urlhaus.enabled);
    const tiNetapiEnabled = $('tiNetapiEnabled');
    if (tiNetapiEnabled) tiNetapiEnabled.checked = !!(ti.providers && ti.providers.netapi && ti.providers.netapi.enabled);

    // Google Safe Browsing：Key 以密文存储；已配置则在输入框「显示密文」（像 VirusTotal 显示已存 Key 一样），
    // 让用户一眼可见「已保存」，而非留空造成「没存上」的误判；明文 Key 永不回显。
    const gs = (ti.providers && ti.providers.googlesafebrowsing) || { enabled: false, apiKey: '' };
    const tiGsEnabled = $('tiGsEnabled');
    const tiGsKey = $('tiGsKey');
    const tiGsKeyWrap = $('tiGsKeyWrap');
    const tiGsKeyHint = $('tiGsKeyHint');
    _gsKeySet = false; _gsSavedCipher = ''; _gsFieldDirty = false;
    if (tiGsEnabled) tiGsEnabled.checked = !!gs.enabled;
    if (tiGsKey) {
      tiGsKey.value = '';
      tiGsKey.type = 'password';
      tiGsKey.onfocus = null;
      // 与 VT 一致改为无条件绑定：修复首次填写 GSB Key 时因 _gsFieldDirty 恒为 false 而静默丢失的问题
      tiGsKey.oninput = function () { _gsFieldDirty = true; };
      tiGsKey.placeholder = '粘贴你的 Google Safe Browsing API Key（保存时自动加密）';
    }
    if (tiGsKeyWrap) tiGsKeyWrap.style.display = (tiGsEnabled && tiGsEnabled.checked) ? '' : 'none';
    if (tiGsKeyHint) setStatus(tiGsKeyHint, '');
    if (gs.apiKey && sfLooksEncrypted(gs.apiKey)) {
      // 已加密保存：输入框显示「39 个圆点」掩码（对应 Google API Key 的真实长度），
      // 未配置时输入框为空——一眼可辨「有没有存过 Key」。明文 Key 永不回显。
      // 点击不消失（仅全选），直接打字即替换；留空保存 = 保留原 Key（靠 _gsFieldDirty 判断）。
      _gsKeySet = true; _gsSavedCipher = gs.apiKey; _gsFieldDirty = false;
      if (tiGsKey) {
        tiGsKey.type = 'password';
        tiGsKey.value = GSB_MASK;
        tiGsKey.placeholder = '已加密保存（显示为圆点）。点击可输入新 Key 替换；留空保存则保留原 Key。';
        tiGsKey.onfocus = function () {
          if (tiGsKey.value === GSB_MASK) { try { tiGsKey.select(); } catch (_) {} }
        };
      }
      if (tiGsKeyHint) setStatus(tiGsKeyHint, '✓ 已配置并加密保存（圆点仅为掩码，不可还原为明文）。如需更换，直接输入新的 Key 再保存；留空保存则保留原 Key。', 'ok');
    } else if (gs.apiKey) {
      // 兼容：若意外存了非密文（理论不会发生），不回显明文，仅提示重新输入以重新加密
      if (tiGsKey) { tiGsKey.type = 'password'; tiGsKey.value = ''; }
      if (tiGsKeyHint) setStatus(tiGsKeyHint, '检测到旧格式 Key（未加密），请重新输入以重新加密保存。', 'err');
    }
    if (tiGsKeyWrap) bindDisclosure(tiGsEnabled, tiGsKeyWrap);

    // FoxAPI（银狐防护云端名单）：与 GSB 完全同构的加密 / 掩码 / 留空保留逻辑
    const fox = (ti.providers && ti.providers.foxapi) || { enabled: false, apiKey: '' };
    const tiFoxEnabled = $('tiFoxEnabled');
    const tiFoxKey = $('tiFoxKey');
    const tiFoxKeyWrap = $('tiFoxKeyWrap');
    const tiFoxKeyHint = $('tiFoxKeyHint');
    _foxKeySet = false; _foxSavedCipher = ''; _foxFieldDirty = false;
    if (tiFoxEnabled) tiFoxEnabled.checked = !!fox.enabled;
    if (tiFoxKey) {
      tiFoxKey.value = '';
      tiFoxKey.type = 'password';
      tiFoxKey.onfocus = null;
      tiFoxKey.oninput = function () { _foxFieldDirty = true; };
      tiFoxKey.placeholder = '粘贴你的 FoxAPI Key（sk_live_…，保存时自动加密）';
    }
    if (tiFoxKeyWrap) tiFoxKeyWrap.style.display = (tiFoxEnabled && tiFoxEnabled.checked) ? '' : 'none';
    if (tiFoxKeyHint) setStatus(tiFoxKeyHint, '');
    if (fox.apiKey && sfLooksEncrypted(fox.apiKey)) {
      _foxKeySet = true; _foxSavedCipher = fox.apiKey; _foxFieldDirty = false;
      if (tiFoxKey) {
        tiFoxKey.type = 'password';
        tiFoxKey.value = FOX_MASK;
        tiFoxKey.placeholder = '已加密保存（显示为圆点）。点击可输入新 Key 替换；留空保存则保留原 Key。';
        tiFoxKey.onfocus = function () {
          if (tiFoxKey.value === FOX_MASK) { try { tiFoxKey.select(); } catch (_) {} }
        };
      }
      if (tiFoxKeyHint) setStatus(tiFoxKeyHint, '✓ 已配置并加密保存（圆点仅为掩码，不可还原为明文）。如需更换，直接输入新的 Key 再保存；留空保存则保留原 Key。', 'ok');
    } else if (fox.apiKey) {
      if (tiFoxKey) { tiFoxKey.type = 'password'; tiFoxKey.value = ''; }
      if (tiFoxKeyHint) setStatus(tiFoxKeyHint, '检测到旧格式 Key（未加密），请重新输入以重新加密保存。', 'err');
    }
    if (tiFoxKeyWrap) bindDisclosure(tiFoxEnabled, tiFoxKeyWrap);
  }

  // 社区维护的本地黑名单（总开关展开 + 五份名单的开关 / 立即更新 / 状态行）
  // 5.34 起整块在 ui/options/rules/community-lists.js，这里只留一次装配调用。
  bindCommunityLists(settings);

  // ===== 灵敏度（low/medium/high）控件已不存在 —— 2026-11-11 注释保留，便于日后恢复 =====
  //   实情：options.html 里已经没有 id="sensitivity" 的控件（防护总览页重构时被删除），
  //   所以 $('sensitivity') 恒为 null，下面整段绑定是死代码：既不执行，也不会把点击写回设置。
  //   引擎侧不受影响：settings.sensitivity 缺省即 'medium'（阈值 35/70、组合升级 3 项中风险），
  //   与本段被注释前后完全一致 —— 注释它只是去掉「永远不成立的分支」，不改变任何判定。
  //   恢复方式：设置页加回 <div id="sensitivity"><button data-v="low|medium|high">…</button></div>，
  //            再取消下面的注释即可。
  /*
  const seg = $('sensitivity');
  if (seg) {
    function updateSegGlider() {
      const active = seg.querySelector('button.active') || seg.querySelector('button');
      const glider = seg.querySelector('.seg-glider');
      if (!active || !glider) return;
      const segRect = seg.getBoundingClientRect();
      const btnRect = active.getBoundingClientRect();
      glider.style.width = btnRect.width + 'px';
      glider.style.transform = `translateX(${btnRect.left - segRect.left}px)`;
    }
    seg.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.v === settings.sensitivity);
      b.addEventListener('click', () => {
        seg.querySelectorAll('button').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        updateSegGlider();
        if (window.__sfSettings) window.__sfSettings.sensitivity = b.dataset.v;
      });
    });
    requestAnimationFrame(updateSegGlider);
    let segResizeTimer;
    window.addEventListener('resize', () => { clearTimeout(segResizeTimer); segResizeTimer = setTimeout(updateSegGlider, 100); });
  }
  */

  $('allowlist').value = (settings.allowlist || []).join('\n');
  $('customKeywords').value = (settings.customKeywords || []).join('\n');
  $('customBadDomains').value = (settings.customBadDomains || []).join('\n');
  // ★ 2026-11-23：例外名单文本框（旧版 HTML 里没有该控件时跳过，避免空引用）
  if ($('exceptionDomains')) $('exceptionDomains').value = (settings.exceptionDomains || []).join('\n');

  applyAppearance(true);
}

/* ★ 5.35（D-4）：分区激活的唯一入口。
   原来四处各写一遍 `classList.add('active')`，语言层无从知道用户切到了哪一块，
   于是首屏只能把 6 个分区的文案一次翻完。现在切分区统一走这里：
   加 active + 让 i18n 补翻这一块（首屏只翻了默认分区）。中文界面 localizeSection 直接返回。 */
function activateSection(sec) {
  if (!sec) return;
  sec.classList.add('active');
  try { SFI18N.localizeSection(sec.id); } catch (e) {}
}

function updateMasterPill(on) {
  const p = $('masterPill');
  if (!p) return;
  p.textContent = on ? '防护中' : '已关闭';
  p.className = 'mini-pill ' + (on ? 'on' : 'off');
}

// 「银狐急救」分类：展示官方直链 + 点击按钮直接下载 360 系统急救箱
/* 下钻导航：枢纽页卡片 → 独立子页面，返回时回到来源枢纽页（规则与名单 + 工具中心 + 个性化主题共用）。
   支持多级嵌套返回（如「工具中心 → 银狐急救」），栈记录每层「从哪进来」。 */
function setupSubNav() {
  const backBtn = $('backBtn');
  const secTitle = $('secTitle');
  const secDesc = $('secDesc');
  // 子页导航栈：每个元素 { hub, title, desc } —— hub 为上一级页面 id
  window.__sfSubStack = [];

  function pushEntry(hubId, title, desc) {
    window.__sfSubStack.push({ hub: hubId, title: title, desc: desc });
  }


  document.querySelectorAll('[data-sub]').forEach((card) => {
    card.addEventListener('click', () => {
      const sub = $(card.dataset.sub);
      if (!sub) return;
      const hubSec = card.closest('.sec');
      // 记录「当前所在页」作为返回目标（返回时回到来源枢纽页）
      pushEntry(hubSec ? hubSec.id : 'rules', secTitle.textContent, secDesc.textContent);
      document.querySelectorAll('.sec').forEach((s) => s.classList.remove('active'));
      activateSection(sub);
      const t = card.dataset.subTitle || ((card.querySelector('.rc-t') || {}).textContent || '');
      const d = card.dataset.subDesc || ((card.querySelector('.rc-d') || {}).textContent || '');
      secTitle.textContent = t;
      secDesc.textContent = d;
      if (backBtn) backBtn.hidden = false;
    });
  });

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      window.__sfReturnHub = null;
      const stack = window.__sfSubStack;
      if (!stack || !stack.length) { backBtn.hidden = true; return; }
      const last = stack.pop();
      const hub = last.hub;
      const hubNav = findNavForTarget(hub);
      if (hubNav) {
        // 返回一级导航项：模拟点击统一处理分组高亮，返回即退出子页模式
        hubNav.click();
        backBtn.hidden = true;
        stack.length = 0;   // 已回到一级分类，清空残留栈
      } else {
        // 中间层级：继续留在子页模式，还可再返回
        document.querySelectorAll('.sec').forEach((s) => s.classList.remove('active'));
        const h = $(hub);
        if (h) activateSection(h);
        secTitle.textContent = last.title || '';
        secDesc.textContent = last.desc || '';
        backBtn.hidden = stack.length === 0;
      }
    });
  }
}

// 打开一个子页（#sec= 直达时）：找到对应 data-sub 卡片模拟点击，走统一子页激活逻辑
function openSubById(id) {
  const sec = document.getElementById(id);
  const card = document.querySelector('[data-sub="' + id + '"]');
  if (!sec) return false;
  if (card && typeof card.click === 'function') { card.click(); return true; }
  return false;
}

/* ===== 5.33：急救与工具 → ui/options/rescue/index.js =====
 * 原先这里 108 行：四个官方工具的「直接下载 / 复制直链」+ 后台探测最新版 + DOM 绑定。
 * 只服务「急救与工具」这一屏；本文件只做装配。
 * 旧实现原文见 .bak/20261203_2355_step5_33_fix_sfi18n_isolation/ui/options.js 的 1654-1761 行。
 */
const RESCUE = createSection('急救与工具', createRescue, {
  $: $,
  toast: showToast,
  tools: SF_RESCUE_TOOLS,
  pe360Url: RESCUE_360_PE_URL,
  host: PF
}, {
  bind: function () {},
  download: function () {}
});
/* 薄壳：启动处的调用与测试锚点按老名字。 */
function bindRescue() { return RESCUE.bind(); }
function sfRescueDownload(tool) { return RESCUE.download(tool); }

async function collectSettings() {
  /* 检测维度的 enabled / weights 与拦截行为的七枚开关都不在这里读了 ——
     5.35 起分别由 ui/options/detect/index.js 与 ui/options/behavior/index.js 提供 read(out)，
     在下面 return 之前统一写入。这样「保存设置」永远不会和分区模块对同一个控件读出两个值。 */
  // ===== 灵敏度：控件已移除（见上文注释），保存时固定写 'medium' =====
  //   原来这两行是 sensSeg/sensBtn 取值，因为 #sensitivity 不存在，sensBtn 恒为 null，
  //   下面的三元表达式实际也一直落到 'medium' —— 改成字面量后行为完全等价，少一次无意义的 DOM 查询。
  // const sensSeg = $('sensitivity');
  // const sensBtn = sensSeg ? sensSeg.querySelector('button.active') : null;
  const activeFont = (document.querySelector('.font-opt.active') || { dataset: {} }).dataset;
  // Google Safe Browsing：Key 加密后存储；用户未改动则保留原密文，绝不存明文/可识别密文
  // 先剥掉掩码圆点：防止用户把光标点在掩码末尾直接续写，导致「•••+新Key」被整体加密
  const gsRaw = ($('tiGsKey') ? ($('tiGsKey').value || '') : '');
  const gsInput = gsRaw.split(GSB_MASK_CHAR).join('').trim();
  let gsKeyEnc = '';
  _gsEncryptFailed = false;
  if (!_gsFieldDirty) {
    // 用户未改动输入框（仍是掩码）→ 直接保留原密文，不要对掩码二次加密
    gsKeyEnc = _gsSavedCipher || '';
  } else if (gsInput && gsInput !== _gsSavedCipher) {
    const enc = await sfEncryptKey(gsInput);   // 加密失败返回 null → 不回退明文
    if (enc) {
      gsKeyEnc = enc;
    } else if (_gsKeySet) {
      gsKeyEnc = _gsSavedCipher || '';          // 加密异常但曾有密文 → 保留旧密文，绝不回退明文
    } else {
      // 首次填写却加密失败：绝不能存明文，置空并标记，交由 save handler 提示用户重试
      gsKeyEnc = '';
      _gsEncryptFailed = true;
    }
  } else {
    // 用户清空或内容与原密文相同（未实质改动）→ 保留原密文，避免误清空
    gsKeyEnc = _gsSavedCipher || '';
  }
  // 保存后立即呈现「39 点掩码」态（有 Key）/ 空白（无 Key），与刷新后重新加载的显示完全一致
  try {
    const tiGsKeyEl = $('tiGsKey');
    if (tiGsKeyEl) { tiGsKeyEl.type = 'password'; tiGsKeyEl.value = gsKeyEnc ? GSB_MASK : ''; }
    _gsSavedCipher = gsKeyEnc; _gsFieldDirty = false;
    const tiGsKeyHintEl = $('tiGsKeyHint');
    if (tiGsKeyHintEl && gsKeyEnc) setStatus(tiGsKeyHintEl, '✓ 已配置并加密保存（圆点仅为掩码，不可还原为明文）。如需更换，直接输入新的 Key 再保存；留空保存则保留原 Key。', 'ok');
  } catch (e) {}
  // VirusTotal：与 GSB 完全同机制，Key 加密后才写进 settings，明文绝不落盘
  const vtRaw = ($('tiVtKey') ? ($('tiVtKey').value || '') : '');
  const vtInput = vtRaw.split(GSB_MASK_CHAR).join('').trim();   // 剥掉掩码圆点，避免「圆点+新Key」被整体加密
  let vtKeyEnc = '';
  _vtEncryptFailed = false;
  if (!_vtFieldDirty) {
    vtKeyEnc = _vtSavedCipher || '';
  } else if (vtInput && vtInput !== _vtSavedCipher) {
    const enc = await sfEncryptKey(vtInput);
    if (enc) {
      vtKeyEnc = enc;
    } else if (_vtKeySet) {
      vtKeyEnc = _vtSavedCipher || '';        // 加密异常但已有密文 → 保留旧值，不回退明文
    } else {
      vtKeyEnc = ''; _vtEncryptFailed = true; // 首次填写却加密失败 → 绝不写明文
    }
  } else {
    vtKeyEnc = _vtSavedCipher || '';
  }
  try {
    const tiVtKeyEl = $('tiVtKey');
    if (tiVtKeyEl) { tiVtKeyEl.type = 'password'; tiVtKeyEl.value = vtKeyEnc ? VT_MASK : ''; }
    _vtSavedCipher = vtKeyEnc; _vtFieldDirty = false;
    const tiVtKeyHintEl = $('tiVtKeyHint');
    if (tiVtKeyHintEl && vtKeyEnc) setStatus(tiVtKeyHintEl, '✓ 已配置并加密保存（圆点仅为掩码，不可还原为明文）。如需更换，直接输入新的 Key 再保存；留空保存则保留原 Key。', 'ok');
  } catch (e) {}
  // FoxAPI：与 VT / GSB 同一套加密规则（失败绝不回退明文）
  const foxRaw = ($('tiFoxKey') ? ($('tiFoxKey').value || '') : '');
  const foxInput = foxRaw.split(GSB_MASK_CHAR).join('').trim();
  let foxKeyEnc = '';
  _foxEncryptFailed = false;
  if (!_foxFieldDirty) {
    foxKeyEnc = _foxSavedCipher || '';
  } else if (foxInput && foxInput !== _foxSavedCipher) {
    const enc = await sfEncryptKey(foxInput);
    if (enc) {
      foxKeyEnc = enc;
    } else if (_foxKeySet) {
      foxKeyEnc = _foxSavedCipher || '';        // 加密异常但已有密文 → 保留旧值
    } else {
      foxKeyEnc = ''; _foxEncryptFailed = true; // 首次填写却加密失败 → 绝不写明文
    }
  } else {
    foxKeyEnc = _foxSavedCipher || '';
  }
  try {
    const tiFoxKeyEl = $('tiFoxKey');
    if (tiFoxKeyEl) { tiFoxKeyEl.type = 'password'; tiFoxKeyEl.value = foxKeyEnc ? FOX_MASK : ''; }
    _foxSavedCipher = foxKeyEnc; _foxFieldDirty = false;
    const tiFoxKeyHintEl = $('tiFoxKeyHint');
    if (tiFoxKeyHintEl && foxKeyEnc) setStatus(tiFoxKeyHintEl, '✓ 已配置并加密保存（圆点仅为掩码，不可还原为明文）。如需更换，直接输入新的 Key 再保存；留空保存则保留原 Key。', 'ok');
  } catch (e) {}
  const out = {
    enabledGlobal: (window.__sfSettings ? !!window.__sfSettings.enabledGlobal : true),
    // 5.38：三组通道开关（六枚），缺元素时按「关」处理 —— 与 DEFAULTS 同一口径
    autoCheckGithub: ($('autoCheckGithub') ? !!$('autoCheckGithub').checked : false),
    autoCheckEdge: ($('autoCheckEdge') ? !!$('autoCheckEdge').checked : false),
    autoCheckChrome: ($('autoCheckChrome') ? !!$('autoCheckChrome').checked : false),
    notifyGithub: ($('notifyGithub') ? !!$('notifyGithub').checked : false),
    notifyEdge: ($('notifyEdge') ? !!$('notifyEdge').checked : false),
    notifyChrome: ($('notifyChrome') ? !!$('notifyChrome').checked : false),
    autoCloudUpdate: ($('autoCloudUpdate') ? $('autoCloudUpdate').checked : true),
    // 灵敏度：设置页已无对应控件，固定 medium（引擎阈值 35/70、组合升级 3 项中风险）。
    // 若日后恢复控件，把下行改回 `sensBtn ? sensBtn.dataset.v : 'medium'` 即可。
    sensitivity: 'medium',
    fontMode: (activeFont && activeFont.font) || 'system',
    theme: ($('themeLight') && $('themeLight').checked) ? 'light' : 'dark',
    themePalette: ((document.querySelector('.theme-opt.active') || { dataset: {} }).dataset.palette) || 'classic',
    material: ((document.querySelector('#materialSeg button.active') || { dataset: {} }).dataset.material) || 'frosted',
    sidebar: ((window.__sfSettings && window.__sfSettings.sidebar) || 'attached'),
    control: ((window.__sfSettings && window.__sfSettings.control) || 'normal'),
    bgType: ((window.__sfSettings && window.__sfSettings.bgType) || 'gradient'),
    // customThemes 已单独存 PF.storage.local（见 save 处理），此处不再写入 sync 以免超 8KB 配额静默失败
    customTheme: null, // 旧单主题字段已废弃，显式清空
    fontScale: ($('fontScale') ? parseFloat($('fontScale').value) / 100 : 1),
    reduceMotion: ($('reduceMotion') ? $('reduceMotion').checked : false),
    layout: ((window.__sfSettings && window.__sfSettings.layout) || 'new'),   // 双布局：new(新版默认)/old(旧版)
    // 威胁情报 API：仅当主开关或任一 provider 启用时才写入真实配置；默认全关
    threatIntel: {
      enabled: ($('tiEnabled') ? $('tiEnabled').checked : false),
      providers: {
        virustotal: {
          enabled: ($('tiVtEnabled') ? $('tiVtEnabled').checked : false),
          apiKey: vtKeyEnc   // 密文（AES-GCM）；明文仅在后台 service worker 内解密
        },
        urlhaus: {
          enabled: ($('tiUrlhausEnabled') ? $('tiUrlhausEnabled').checked : false)
        },
        netapi: {
          enabled: ($('tiNetapiEnabled') ? $('tiNetapiEnabled').checked : false)
        },
        googlesafebrowsing: {
          enabled: ($('tiGsEnabled') ? $('tiGsEnabled').checked : false),
          apiKey: gsKeyEnc   // 密文（AES-GCM）；明文仅在后台 service worker 内解密
        },
        foxapi: {
          enabled: ($('tiFoxEnabled') ? $('tiFoxEnabled').checked : false),
          apiKey: foxKeyEnc  // 密文（AES-GCM）；明文仅在后台 service worker 内解密
        }
      }
    },
    allowlist: splitLines($('allowlist').value),
    customKeywords: splitLines($('customKeywords').value),
    customBadDomains: splitLines($('customBadDomains').value),
    // ★ 2026-11-23：例外名单（只能推翻自定义黑名单）
    exceptionDomains: $('exceptionDomains') ? splitLines($('exceptionDomains').value) : []
  };
  // 三个分区的读取各自负责自己那几个键（与各分区内的「自动保存」共用同一份 DOM 读取逻辑）
  DETECT.read(out);
  BEHAVIOR.read(out);
  // 6 个社区名单键：唯一读取实现（与「立即更新前自动保存」共用同一份 DOM 读取逻辑）
  COMMUNITY_LISTS.read(out);
  return out;
}

function splitLines(s) {
  return String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);
}

function showToast() {
  const t = $('toast');
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1600);
}

function formatAbsTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' +
         p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
}
// ★ 2026-11-08：最近拦截记录展示条数。background.js 的 updateStats 以
//   `stats.recent = recent.slice(0, 30)` 封顶，这里保持一致取 30——若只取 12，
//   等于把后台已经存下的记录白白藏掉一半；若要再多，需同时抬高后台的容量上限。
/* ===== 5.33：防护统计 → ui/options/stats/index.js =====
 * 原先这里 71 行：总量四宫格 / 等级图例 / 最近拦截列表（含「高危 29」这类生成时双语）。
 * 只读统计、不写设置；本文件只做装配。
 * 旧实现原文见 .bak/20261203_2355_step5_33_fix_sfi18n_isolation/ui/options.js 的 1973-2043 行。
 */
const STATS = createSection('防护统计', createStats, {
  $: $,
  sfBi: sfBi,
  toast: showToast,
  formatTime: formatAbsTime,
  hasStorage: hasStorage,
  getSettings: getSettings,
  host: PF
}, {
  load: function () {}
});
/* 薄壳：init 与「重置统计」按老名字调用。 */
function loadStats() { return STATS.load(); }

// 白名单 / 规则 导入导出（JSON）
function bindRulesIO() {
  const expBtn = $('rulesExport');
  const impBtn = $('rulesImport');
  const impFile = $('rulesImportFile');
  if (expBtn) expBtn.addEventListener('click', () => {
    if (!hasStorage()) return;
    // ★ 2026-11-12：走 getSettings() 而不是直接 sync.get —— 名单已改存 storage.local，
    //   只读 sync 会导出「升级前的那份旧名单」（甚至空数组）。
    getSettings().then((s) => {
      const payload = { app: 'silverfox-guard', type: 'rules', version: '1.5.3', exportedAt: Date.now(),
        allowlist: s.allowlist || [], customKeywords: s.customKeywords || [], customBadDomains: s.customBadDomains || [],
        exceptionDomains: s.exceptionDomains || [] };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = 'silverfox-rules-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  });
  if (impBtn && impFile) {
    impBtn.addEventListener('click', () => impFile.click());
    impFile.addEventListener('change', () => {
      const file = impFile.files && impFile.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const data = JSON.parse(reader.result);
          const patch = {};
          if (Array.isArray(data.allowlist)) patch.allowlist = data.allowlist;
          if (Array.isArray(data.customKeywords)) patch.customKeywords = data.customKeywords;
          if (Array.isArray(data.customBadDomains)) patch.customBadDomains = data.customBadDomains;
          // ★ 2026-11-23：例外名单随规则一起导出 / 导入
          if (Array.isArray(data.exceptionDomains)) patch.exceptionDomains = data.exceptionDomains;
          if (!Object.keys(patch).length) { alert(sfBi('文件中没有可导入的白名单 / 规则数据。', 'No importable allowlist or rule data was found in this file.')); return; }
          if (!confirm(sfBi('导入将覆盖当前「自定义信任域名白名单 / 自定义风险关键词 / 自定义恶意域名黑名单 / 自定义黑名单例外」四项内容，确定导入吗？', 'Importing will overwrite all four lists: custom trusted domains, custom risk keywords, custom malicious domains, and custom blocklist exceptions. Continue?'))) return;
          // ★ 2026-11-12：导入同样要把域名名单写进 storage.local（sync 单键 8KB 会截断大名单）
          if (hasStorage()) {
            const all = Object.assign({}, patch);
            const listPatch = {};
            if (typeof SFListStore !== 'undefined' && SFListStore.write) {
              SFListStore.KEYS.forEach(function (k) {
                if (Array.isArray(all[k])) { listPatch[k] = all[k]; delete patch[k]; }
              });
            }
            const after = function () {
              if (window.__sfSettings) Object.assign(window.__sfSettings, all);
              // 同步回填到对应文本框（若当前在编辑态）
              if ($('allowlist') && Array.isArray(all.allowlist)) $('allowlist').value = all.allowlist.join('\n');
              if ($('customKeywords') && Array.isArray(patch.customKeywords)) $('customKeywords').value = patch.customKeywords.join('\n');
              if ($('customBadDomains') && Array.isArray(all.customBadDomains)) $('customBadDomains').value = all.customBadDomains.join('\n');
              if ($('exceptionDomains') && Array.isArray(all.exceptionDomains)) $('exceptionDomains').value = all.exceptionDomains.join('\n');
              showToast();
            };
            const writeSync = function () { PF.storage.sync.set(patch, after); };
            if (Object.keys(listPatch).length) SFListStore.write(listPatch, function () { writeSync(); });
            else writeSync();
          }
        } catch (e) {
          alert(sfBi('文件解析失败，请确认是 SilverFoxBlocker 导出的 JSON 配置。', 'Could not parse the file. Please make sure it is a JSON configuration exported by SilverFoxBlocker.'));
        } finally {
          impFile.value = '';
        }
      };
      reader.readAsText(file);
    });
  }
}

/* ===== 自动学习的下载黑名单：展示 / 逐条删除 / 一键清空 =====
   条目由后台在真正取消一次可疑下载时自动写入（键为载荷域名的注册域名）。
   这里给用户完整的可见性与撤销能力——万一某个正规下载源被误记，删掉即可立刻恢复下载。 */
/* ===== 5.33：自动学习的下载黑名单 → ui/options/rules/dl-blacklist.js =====
 * 原先这里 65 行：展示 / 逐条删除 / 一键清空。只读后台学到的域名，不参与判定。
 * 旧实现原文见 .bak/20261203_2355_step5_33_fix_sfi18n_isolation/ui/options.js 的 2118-2182 行。
 */
const DL_BLACKLIST = createSection('自动学习的下载黑名单', createDlBlacklist, {
  $: $,
  sfBi: sfBi,
  toast: showToast,
  host: PF
}, {
  load: function () {},
  bind: function () {}
});
/* 薄壳：init 与清空后的重绘按老名字调用。 */
function loadDlBlacklist() { return DL_BLACKLIST.load(); }
function bindDlBlacklist() { return DL_BLACKLIST.bind(); }

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
async function init() {
  // 首次引导（OOBE）初始化设置向导已移除：直接加载设置页

  /* 2026-12-04：首次安装提示（先检查环境）。
     放在最前面、且不 await 任何设置读取 —— 它只依赖 storage.local 的一个布尔键，
     设置读失败时也应该照常出现（那正是最需要用户去「检查环境」的时候）。 */
  try {
    createEnvPrompt({
      $: $,
      readPending: function (cb) {
        try {
          PF.storage.local.get({ sfEnvPromptPending: false }, function (o) {
            cb(!!(o && o.sfEnvPromptPending === true));
          });
        } catch (e) { cb(false); }
      },
      clearPending: function () {
        try { PF.storage.local.set({ sfEnvPromptPending: false }); } catch (e) {}
      },
      openAboutEnv: function () { UPDATER.goAboutEnvRow(); }
    }).init();
  } catch (e) {
    console.error('[SilverFoxBlocker][设置页] 首次安装提示初始化失败（其余功能不受影响）：', e);
  }

  // 动态写入版本号（取自 manifest，避免硬编码遗漏导致内部页面版本滞后）
  try {
    const ver = (PF.runtime && PF.runtime.getManifest && PF.runtime.getManifest().version) || '0.0.0';
    const vt = document.getElementById('verTop'); if (vt) vt.textContent = 'v' + ver;
    const va = document.getElementById('verAbout'); if (va) va.textContent = 'v' + ver;
  } catch (e) {}
  const settings = await getSettings();
  // 升级兼容：把旧版明文保存的 VirusTotal Key 就地加密后写回，之后按密文流程渲染
  await migrateVtPlainKey(settings);
  // 自定义背景图单独存 PF.storage.local（dataURL 大，避免占 sync 配额），
  // 这里读回并合并进 settings.bgImage，使 applyAppearance / showBgThumb 走统一字段，退出重进不再丢失。
  if (hasStorageLocal()) {
    try {
      const bgRes = await new Promise((res) => PF.storage.local.get({ sfBgImage: '' }, res));
      if (bgRes && bgRes.sfBgImage) settings.bgImage = bgRes.sfBgImage;
    } catch (e) {}
  }
  // —— 自定义主题存储策略 ——
  // 早期版本将自定义主题存 PF.storage.sync，而主题常含 base64 背景图，易超 sync 单条 8192 字节上限，
  // 导致整条 set 静默失败（错误仅存于 PF.runtime.lastError），刷新后主题从 storage 读不到而「消失」。
  // 现统一改存 PF.storage.local（配额约 5MB，足以容纳背景图），init 启动时读回合并，彻底根治该问题。
  // 兼容迁移：sync 里残留的旧单主题 customTheme / 旧数组 customThemes 归一化后并入 local。
  if (hasStorageLocal()) {
    const ctRes = await new Promise((res) => PF.storage.local.get({ sfCustomThemes: [] }, res));
    let merged = (ctRes && Array.isArray(ctRes.sfCustomThemes)) ? ctRes.sfCustomThemes.slice() : [];
    if (settings.customTheme && !Array.isArray(settings.customThemes)) {
      merged.push({ id: 'mig_' + Date.now().toString(36), name: settings.customTheme.name || '自定义主题', theme: settings.customTheme.theme });
      settings.customTheme = null;
    }
    if (Array.isArray(settings.customThemes)) {
      merged = merged.concat(settings.customThemes.filter(function (x) {
        return !merged.some(function (y) { return String(y.id) === String(x.id); });
      }));
    }
    if (merged.length) {
      settings.customThemes = merged;
      PF.storage.local.set({ sfCustomThemes: merged });
    }
    if (settings.themePalette === 'custom' && merged.length) {
      settings.themePalette = 'custom:' + merged[0].id;
    }
  }
  if (settings.customTheme) settings.customTheme = null; // 旧单主题字段废弃
  if (hasStorage()) PF.storage.sync.set({ customTheme: null });
  window.__sfSettings = settings;   // 缓存供 applyAppearance / 材质 / 背景读取
  if (settings.pixelUnlocked) document.documentElement.classList.add('pixel-unlocked');
  renderCategories(settings);
  bindControls(settings);
  loadStats();
  bindLayoutSwitch();   // 先渲染导航（默认新版），再绑定点击
  setupNav();
  setupSubNav();

  // AI 浮球 / 其他页面通过 #sec=<id> 锚点打开对应子页面（如 #sec=rescue）
  (function jumpFromHash() {
    try {
      const h = (location.hash || '').replace(/^#/, '');
      if (!h) return;
      const m = h.match(/sec=([^&]+)/);
      if (!m) return;
      const id = decodeURIComponent(m[1]);
      /* 2026-11-29：系统通知点进来时带 hl=ver —— 除了切到「关于」，还把「版本更新」
         那一行滚进视野并闪两下（三个下载入口都在那一行）。复用「立即更新」的同一段逻辑，
         不另写一套滚动/高亮。 */
      const hlVer = /(?:^|[&?])hl=ver(?:&|$)/.test(h);
      // 等 DOM / 导航就绪后再跳转，确保 section 元素与 nav 已绑定
      const doJump = function () {
        if (hlVer && typeof sfGoAboutUpdateRow === 'function') { sfGoAboutUpdateRow(); return; }
        const sec = document.getElementById(id);
        const navItem = findNavForTarget(id);
        if (sec && navItem && typeof navItem.click === 'function') {
          navItem.click();
        } else if (openSubById(id)) {
          // 新版布局下 rescue 等子页无独立导航项，走卡片激活（含返回栈）
        } else if (sec) {
          // 兜底直接切（含 data-sub 子页面返回态）
          const card = document.querySelector('[data-sub="' + id + '"]');
          document.querySelectorAll('.sec').forEach((s) => { s.classList.remove('active'); s.classList.remove('sec-in'); });
          activateSection(sec); void sec.offsetWidth; sec.classList.add('sec-in');
          if (navItem) navItem.classList.add('active');
          const bb = document.getElementById('backBtn'); if (bb) bb.hidden = !card;
        }
      };
      if (document.readyState === 'complete') setTimeout(doJump, 60);
      else window.addEventListener('load', function () { setTimeout(doJump, 60); });
    } catch (e) {}
  })();

  bindRescue();

  // 关于 / 版本更新：蓝奏云镜像入口。
  // 跳转完全复用 GitHub 按钮的原生 <a target="_blank" rel="noreferrer">，这里不拦截、不改写导航，
  // 只额外把提取码复制到剪贴板，方便用户在蓝奏云页面直接粘贴。
  // 复制失败时静默保持原提示（提取码仍可见，可手动输入），绝不假装已复制。
  (function bindLanzouUpdate() {
    const el = $('lanzouUpdate'), tip = $('lanzouPwdTip');
    if (!el) return;
    // 2026-11-12：提示文案改成「蓝奏云提取码：2hxh（点击按钮自动复制到剪贴板）」，
    //   复制成功后换成「已复制」，2.2 秒后回落到**同一句**基础文案。
    //   两个字符串在这里各存一份，避免与 options.html 里的初始文案写岔（改了要一起改）。
    const BASE_TIP = '蓝奏云提取码：2hxh（点击按钮自动复制到剪贴板）';
    const DONE_TIP = '蓝奏云提取码 2hxh 已复制，去蓝奏云页面粘贴即可';
    el.addEventListener('click', function () {
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) return;
        navigator.clipboard.writeText('2hxh').then(function () {
          if (!tip) return;
          tip.textContent = DONE_TIP;
          setTimeout(function () { tip.textContent = BASE_TIP; }, 2200);
        }, function () {});
      } catch (e) {}
    });
  })();

  // 急救页：SilverFoxCleaner（自制银狐专杀工具）。
  // 下载逻辑与 SoftcnKiller 完全一致 —— 按钮本身就是原生 <a href="蓝奏云分享页" target="_blank">，
  //   这里不拦截导航，只在点击时把提取码复制到剪贴板；复制失败静默保留原文案（提取码始终可见）。
  // 页面不展示蓝奏云分享链接，所以不存在「直链卡」；提取码那行本身也可点复制。
  (function bindSfCleaner() {
    const btn = $('sfCleanerBtn'), tip = $('sfCleanerPwdTip');
    const PWD = 'fijy';
    // 与 options.html 里的初始文案必须一致（改了要一起改）
    const BASE_TIP = '蓝奏云提取码：fijy（点击按钮自动复制到剪贴板）';
    const DONE_TIP = '蓝奏云提取码 fijy 已复制，去蓝奏云页面粘贴即可';
    const copyPwd = function () {
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) return;
        navigator.clipboard.writeText(PWD).then(function () {
          if (!tip) return;
          tip.textContent = DONE_TIP;
          setTimeout(function () { tip.textContent = BASE_TIP; }, 2600);
        }, function () {});
      } catch (e) {}
    };
    // 页面不再展示蓝奏云分享链接，因此这里没有可复制的链接卡，只保留提取码复制。
    if (btn) btn.addEventListener('click', copyPwd);
    if (tip) tip.addEventListener('click', copyPwd);
  })();

  bindDlBlacklist();
  bindRulesIO();
  loadDlBlacklist();

  setupPixelEgg();
  setupUpdateToast();

  // 关于页：反馈与建议 —— 两个通道：GitHub Issues 预填新建页，或经自建 Worker 代发邮件到作者邮箱。
  // 邮件通道只在用户点击时发出（正文 + 选填联系方式）；失败绝不假装成功，短文本有最小长度校验。
  (function bindFeedback() {
    // 旧（2026-11-28 前）：两个通道，只取两个按钮
    // var btn = $('fbSend'), mailBtn = $('fbMail'), spin = $('fbSpin'), msg = $('fbMsg');
    // 新：三个通道（GitHub Issue / Gitee Issue / 作者邮箱）
    var btn = $('fbSend'), giteeBtn = $('fbGitee'), mailBtn = $('fbMail'), spin = $('fbSpin'), msg = $('fbMsg');

    // 分段控件：与项目其它 .seg 完全同款（glider 定位 + .active 切换），不用原生 select。
    // ★ 「关于」是子页面，初始很可能是 display:none ⇒ 量出来的宽度是 0；除了 rAF + resize，
    //   再用 IntersectionObserver 在卡片**真正可见时**补一次定位（否则滑块的宽度会一直是 0）。
    var seg = $('fbSeg');
    function layoutFbGlider() {
      if (!seg) return;
      var glider = seg.querySelector('.seg-glider');
      var act = seg.querySelector('button.active');
      if (!glider || !act) return;
      var sg = seg.getBoundingClientRect(), ar = act.getBoundingClientRect();
      if (!ar.width) return;                       // 还不可见：留到下次
      glider.style.width = ar.width + 'px';
      glider.style.transform = 'translateX(' + (ar.left - sg.left) + 'px)';
    }
    if (seg) {
      seg.addEventListener('click', function (e) {
        var b = e.target.closest('button');
        if (!b || b.classList.contains('active')) return;
        seg.querySelectorAll('button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        layoutFbGlider();
      });
      requestAnimationFrame(layoutFbGlider);
      window.addEventListener('resize', function () { setTimeout(layoutFbGlider, 100); });
      if (window.IntersectionObserver) {
        try {
          new IntersectionObserver(function (es) {
            es.forEach(function (en) { if (en.isIntersecting) layoutFbGlider(); });
          }).observe(seg);
        } catch (e) {}
      }
    }
    function fbType() {
      var act = seg && seg.querySelector('button.active');
      return (act && act.dataset.v) || '其他';
    }

    function show(text, kind) {
      if (!msg) return;
      msg.hidden = !text;
      msg.textContent = text || '';
      msg.style.color = kind === 'ok' ? '#4be38b' : (kind === 'warn' ? '#ffae42' : '');
    }
    function prepare(cb) {
      var ta = $('fbText');
      var text = ((ta && ta.value) || '').trim();
      if (text.length < 5) { show('请用清晰的语言描述你遇到的问题，不少于5个字符。', 'warn'); if (ta) ta.focus(); cb(null); return; }
      if (text.length > 2000) { show('内容已超过 2000 字上限，请精简后再发送。', 'warn'); if (ta) ta.focus(); cb(null); return; }
      cb({ type: fbType(), message: text.slice(0, 2000) });
    }

    // 实时字数计数（上限 2000，与 Worker 端校验一致）
    var fbTextEl = $('fbText'), fbCountEl = $('fbCount');
    function updateFbCount() {
      if (!fbTextEl || !fbCountEl) return;
      var n = (fbTextEl.value || '').length;
      fbCountEl.textContent = n + ' / 2000';
      fbCountEl.classList.toggle('over', n >= 2000);
    }
    if (fbTextEl) { fbTextEl.addEventListener('input', updateFbCount); updateFbCount(); }

    var mailBusy = false; // 防重复发送：在「感谢您的反馈！」显示前/后都不允许重复点击
    var mailRestoreTimer = null; // 成功后 5 秒自动恢复计时器
    // 旧（2026-11-28 前）：用布尔值区分「发邮件 / 开 GitHub」两个通道；
    //   加了 Gitee 之后布尔值表达不了第三个分支，改成通道名。
    // function runFeedback(viaMail) {
    //   var activeBtn = viaMail ? mailBtn : btn;
    // 新：channel = 'github' | 'gitee' | 'mail'
    function runFeedback(channel) {
      var viaMail = (channel === 'mail');
      var viaGitee = (channel === 'gitee');
      var activeBtn = viaMail ? mailBtn : (viaGitee ? giteeBtn : btn);
      if (viaMail) {
        // 已处于发送中（按钮禁用或忙碌标记）→ 直接忽略，避免重复发送
        if (mailBusy || (mailBtn && mailBtn.disabled)) return;
      }
      if (activeBtn) activeBtn.disabled = true;
      if (spin) spin.hidden = false;
      show('');
      prepare(function (p) {
        if (!p) { if (activeBtn) activeBtn.disabled = false; if (spin) spin.hidden = true; return; }
        var title = '[反馈] ' + p.type + '：' + p.message.slice(0, 40);
        var body = '问题类型：' + p.type + '\n\n' + p.message + '\n\n（以上反馈来自扩展内置「反馈与建议」）';
        if (viaMail) {
          // 直接发信：扩展把反馈 POST 到你的 Worker，由 Worker 代发邮件。
          // 不经过本地邮件客户端；域名也不在扩展源码以明文出现（见 feedback-config.js）。
          var cfg = SFB_FEEDBACK;
          var endpoint = (cfg && cfg.decode) ? cfg.decode(cfg.endpointCodes) : '';
          if (!cfg || !cfg.enabled || !endpoint) {
            show('邮件反馈尚未配置，暂时无法发送。', 'warn');
            if (mailBtn) mailBtn.disabled = false; if (spin) spin.hidden = true;
            return;
          }
          mailBusy = true; // 锁定，直到收到响应（含 5 秒自动恢复窗口）
          // 与 Worker 契约一致：{ message, contact }；类型信息并入正文，正文截断到 2000 字
          var payload = ('问题类型：' + p.type + '\n\n' + p.message).slice(0, 2000);
          var contactEl = $('fbContact');
          var contact = (contactEl && contactEl.value || '').trim();
          // 旧：直接把 fetch 的返回值交给 then，失败时 catch 不接参数，异常被整块丢弃
          //   fetch(endpoint, { method: 'POST', headers: {...}, body: JSON.stringify({...}) })
          //     .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); ... })
          //     .catch(function () { show('发送失败，请稍后重试。', 'warn'); ... });
          // 新：走 sfbSendFeedback —— 先照常发；服务端回 TURNSTILE_REQUIRED 时在 #fbChallenge
          //   里弹出人机验证，验完自动重发（token 每次重试都重新换一张）。
          //   仍保留 sfbPostFeedback 的全部失败诊断：15 秒超时、错误码、阶段说明。
          sfbSendFeedback(endpoint, { message: payload, contact: contact }, {
            mount: $('fbChallenge'),
            onChallenge: function () {
              show('为防止垃圾信息，本次发送需要先完成一次人机验证；通过后会自动发出。', '');
            },
            // 验证框没出来时的降级路径：明说走的是「限额通道」，别让人以为和正常发送一样
            onFallback: function () {
              show('人机验证没能完成（多为网络打不开验证组件），已改用「免验证通道」发送；该通道每天次数很少。', 'warn');
            }
          })
            .then(function (res) {
              show('感谢您的反馈！', 'ok');
              if ($('fbText')) { $('fbText').value = ''; updateFbCount(); }
              if ($('fbContact')) $('fbContact').value = '';
              // 成功后等待 5 秒自动恢复：先保持禁用，避免重复发送；5 秒后解禁
              if (mailBtn) mailBtn.disabled = true;
              if (spin) spin.hidden = true;
              if (mailRestoreTimer) clearTimeout(mailRestoreTimer);
              mailRestoreTimer = setTimeout(function () {
                if (mailBtn) mailBtn.disabled = false;
                mailBusy = false;
              }, 5000);
            })
            .catch(function (err) {
              // 旧：show('发送失败，请稍后重试。', 'warn');  —— 用户看不到任何可排查的信息
              // 新：阶段 + 错误码 + 解释 + 接口主机名；同时打到控制台，方便用户复制给作者
              console.warn('[SilverFoxBlocker][反馈] 邮件发送失败：', err);
              sfbReportMailFailure(err, endpoint, function (tip) { show(tip, 'warn'); });
              if (mailRestoreTimer) clearTimeout(mailRestoreTimer);
              if (mailBtn) mailBtn.disabled = false; // 失败可重试
              mailBusy = false;
              if (spin) spin.hidden = true;
            });
        } else {
          // GitHub Issue：打开项目 Issues 新建页并预填内容
          // 旧（2026-11-28 前）：只有 GitHub 一个平台
          // var target = 'https://github.com/bbjj12345/SilverFoxBlocker/issues/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body);
          // 新：Gitee 用同一套预填参数（Gitee 的表单字段是 issue[title] / issue[body]，
          //   不认 title / body，所以两边参数名分开写）。
          //   Gitee 的新建页要求登录：未登录会先跳到登录页，登录后再带参数跳回来；
          //   万一它没接住参数、表单是空的，下面已经把正文放进剪贴板，用户粘一下即可。
          var repoIssues = viaGitee
            ? 'https://gitee.com/bbjj12345/SilverFoxBlocker/issues'
            : 'https://github.com/bbjj12345/SilverFoxBlocker/issues';
          var target = viaGitee
            ? (repoIssues + '/new?issue%5Btitle%5D=' + encodeURIComponent(title) + '&issue%5Bbody%5D=' + encodeURIComponent(body))
            : (repoIssues + '/new?title=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(body));
          // 旧（2026-11-28 前）：只有 Gitee 复制 —— GitHub 的预填参数稳定，用不上剪贴板
          // if (viaGitee) {
          //   // 兜底：纯本地操作，不联网、不外发。失败（无权限/无焦点）就静默跳过。
          //   try {
          //     if (navigator.clipboard && navigator.clipboard.writeText) {
          //       navigator.clipboard.writeText(title + '\n\n' + body).catch(function () {});
          //     }
          //   } catch (e) {}
          // }
          // 新（2026-11-28）：两个 Issue 通道都复制。两个按钮的提示文案统一写「内容已复制到剪贴板」，
          //   若只有 Gitee 复制，GitHub 那条就是假话；复制仍是纯本地操作，不联网、不外发，
          //   失败（无权限/无焦点）就静默跳过，不影响打开新建页。
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
              navigator.clipboard.writeText(title + '\n\n' + body).catch(function () {});
            }
          } catch (e) {}
          var opened = false, a;
          try {
            a = document.createElement('a'); a.href = target; a.target = '_blank'; a.rel = 'noreferrer'; a.style.display = 'none';
            document.body.appendChild(a); a.click(); document.body.removeChild(a); opened = true;
          } catch (e) {}
          if (!opened) { try { window.open(target, '_blank'); opened = true; } catch (e) {} }
          // 旧（2026-11-28 前）：只有 GitHub 的两种结局
          // if (opened) show('感谢您的反馈！', 'ok');
          // else show('未能打开 GitHub，请手动访问 https://github.com/bbjj12345/SilverFoxBlocker/issues 提交。', 'warn');
          // 新：按平台给文案；Gitee 要求登录，提示「打开后可能要先登录，表单为空就粘贴」
          if (opened) {
            // 旧（2026-11-28 前）：GitHub 只回一句「感谢您的反馈！」—— 表单被拦、内容没预填时用户不知道怎么办
            // show(viaGitee ? '已打开 Gitee 新建 Issue 页（需登录 Gitee）；若标题/正文为空，内容已复制到剪贴板，直接粘贴即可。' : '感谢您的反馈！', 'ok');
            // 新：两个平台同一句式，GitHub 也已在上面写剪贴板
            show(viaGitee
              ? '已打开 Gitee 新建 Issue 页（需登录 Gitee）；若标题/正文为空，内容已复制到剪贴板，直接粘贴即可。'
              : '已打开 GitHub 新建 Issue 页（需登录 GitHub）；若标题/正文为空，内容已复制到剪贴板，直接粘贴即可。', 'ok');
          } else {
            show(viaGitee
              ? '未能打开 Gitee，请手动访问 https://gitee.com/bbjj12345/SilverFoxBlocker/issues 提交。'
              : '未能打开 GitHub，请手动访问 https://github.com/bbjj12345/SilverFoxBlocker/issues 提交。', 'warn');
          }
          if (activeBtn) activeBtn.disabled = false; if (spin) spin.hidden = true;
        }
      });
    }

    // 旧（2026-11-28 前）：布尔参数
    // if (btn) btn.addEventListener('click', function () { runFeedback(false); });
    // if (mailBtn) mailBtn.addEventListener('click', function () { runFeedback(true); });
    // 新：通道名
    if (btn) btn.addEventListener('click', function () { runFeedback('github'); });
    if (giteeBtn) giteeBtn.addEventListener('click', function () { runFeedback('gitee'); });
    if (mailBtn) mailBtn.addEventListener('click', function () { runFeedback('mail'); });
  })();

  renderSponsors();

  $('saveBtn').addEventListener('click', async () => {
    try {
      const patch = await collectSettings();
      // 保存成功后同步回写缓存，保证 window.__sfSettings 与已落盘的 sync 一致，
      // 避免后续 applyAppearance / collectSettings 回退分支读到陈旧值。
      if (window.__sfSettings) Object.assign(window.__sfSettings, patch);
      // 诊断日志：确认两个需 Key 的源都写入了密文（用户在 DevTools 控制台可据此判断 Key 是否真的存上了）
      const gsProv = (patch.threatIntel && patch.threatIntel.providers && patch.threatIntel.providers.googlesafebrowsing) || {};
      const vtProv = (patch.threatIntel && patch.threatIntel.providers && patch.threatIntel.providers.virustotal) || {};
      const foxProv = (patch.threatIntel && patch.threatIntel.providers && patch.threatIntel.providers.foxapi) || {};
      console.log('[SilverFoxBlocker][设置] 保存威胁情报：'
        + 'VT 子开关=' + !!vtProv.enabled
        + '，VT 密文=' + (vtProv.apiKey ? '已加密(' + vtProv.apiKey.length + ')' : '空')
        + '，GSB 子开关=' + !!gsProv.enabled
        + '，GSB 密文长度=' + ((gsProv.apiKey || '').length)
        + '，FoxAPI 子开关=' + !!foxProv.enabled
        + '，FoxAPI 密文长度=' + ((foxProv.apiKey || '').length)
        + (_gsEncryptFailed ? '，⚠ 本次 GSB Key 加密失败，未写入明文（已留空）' : '')
        + (_vtEncryptFailed ? '，⚠ 本次 VT Key 加密失败，未写入明文（已留空）' : '')
        + (_foxEncryptFailed ? '，⚠ 本次 FoxAPI Key 加密失败，未写入明文（已留空）' : ''));
      // 自定义主题可能含大体积背景图，单独存 PF.storage.local，避免 sync 8KB 配额静默失败
      if (hasStorageLocal()) PF.storage.local.set({ sfCustomThemes: (window.__sfSettings && Array.isArray(window.__sfSettings.customThemes)) ? window.__sfSettings.customThemes : [] });
      if (_gsEncryptFailed || _vtEncryptFailed || _foxEncryptFailed) {
        const names = [
          _vtEncryptFailed ? 'VirusTotal' : '',
          _gsEncryptFailed ? 'Google Safe Browsing' : '',
          _foxEncryptFailed ? 'FoxAPI' : ''
        ].filter(Boolean).join(sfBi('、', ', '));
        alert(names + sfBi(' 的 API Key 本次加密失败，未保存。请重试；如反复失败请检查浏览器是否支持 Web Crypto（chrome-extension:// 页面默认可用）。', ': the API key could not be encrypted this time, so it was not saved. Please retry; if it keeps failing, check whether the browser supports Web Crypto (normally available on chrome-extension:// pages).'));
        return;
      }
      if (hasStorage()) {
        // ★ 2026-11-12：域名名单（allowlist / customBadDomains）改存 storage.local ——
        //   sync 的单键上限 8192 字节（≈550 个域名），超出后 set 只会置 lastError，用户看到的是
        //   「保存成功、名单却缺了后半截」。其余设置仍走 sync，保持跨设备同步。
        const done = function (err) {
          if (err) {
            console.error('[SilverFoxBlocker][设置] 保存失败：', err);
            alert(sfBi('设置保存失败：', 'Could not save settings: ') + (err.message || err) + sfBi('（域名名单已改存本地，不受 sync 配额限制；此项可能是其它设置超限）', ' (domain lists are now stored locally and are not bound by the sync quota; this item may be another setting that exceeded the limit)'));
          } else {
            showToast(); loadStats();
          }
        };
        const listPatch = {};
        if (typeof SFListStore !== 'undefined' && SFListStore.write) {
          SFListStore.KEYS.forEach(function (k) {
            if (Array.isArray(patch[k])) { listPatch[k] = patch[k]; delete patch[k]; }
          });
        }
        const writeSync = function () {
          PF.storage.sync.set(patch, function () { done(PF.runtime.lastError); });
        };
        if (Object.keys(listPatch).length) SFListStore.write(listPatch, function (err) { if (err) return done(err); writeSync(); });
        else writeSync();
      } else {
        showToast();
      }
    } catch (e) {
      // collectSettings 抛错（如 sfEncryptKey 未定义）时，明确提示而非静默失败
      console.error('[SilverFoxBlocker][设置] 保存异常：', e);
      alert(sfBi('保存设置时发生异常：', 'An error occurred while saving settings: ') + (e && e.message || e) + sfBi('。设置未保存，请刷新设置页后重试。', '. Settings were not saved; please reload this page and try again.'));
    }
  });

  $('resetBtn').addEventListener('click', () => {
    if (!confirm(sfBi('确定要清空拦截统计吗？白名单与规则设置不会改动。', 'Clear the blocking statistics? Allowlists and rule settings will not be changed.'))) return;
    if (hasStorage()) {
      // ★ 2026-11-27（v1.13.9）：一并清掉「未被规则接住」的诊断记录，避免它成为独立于统计之外的残留数据。
      PF.storage.local.set({ stats: { warnings: 0, blocks: 0, recent: [], suspicious: [] }, sfDlUnattributed: [] }, () => { loadStats(); showToast(); });
    } else {
      showToast();
    }
  });
}

// 「如何获取 API？」折叠教程：事件委托，后续新增教程块无需再绑定
document.addEventListener('click', function (e) {
  const t = e.target;
  const btn = (t && t.closest) ? t.closest('.ti-guide-btn') : null;
  if (!btn) return;
  const wrap = btn.closest('.ti-guide');
  if (!wrap) return;
  const open = wrap.classList.toggle('open');
  btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  btn.textContent = open ? '收起教程' : '如何获取 API？';
});

/* ============================================================================
 * GitHub 访问通道：直连 → 公共镜像
 * ----------------------------------------------------------------------------
 * 现象：大陆网络访问 github.com 经常 DNS 被污染、TLS 被重置，「前往 GitHub 查看更新」
 *   点下去就是长时间白屏，用户既看不到更新说明，也不知道还能换什么办法。
 * 做法：点按钮时先探测直连（HEAD + no-cors，1.5s 预算，不下载正文）；连不上就把刚
 *   打开的那个标签页重定向到能完整渲染网页的公共镜像（kkgithub / bgithub）；
 *   镜像也不通时退到最后一步——用文件反代读 releases/latest 的 JSON，只回答
 *   「最新版是哪个、有没有新版」，不再指望能打开网页。
 *
 * 按钮落点：/releases/latest（而不是仓库首页）。GitHub 会 301 到 /releases/tag/vX.Y.Z，
 *   用户点一次就落在更新说明上，少一次「进仓库 → 找 Release」的点击；镜像也带同一路径。
 *
 * 为什么「看网页」用全站镜像而不是 gh-proxy.com 这类「文件反代」：
 *   反代只转发 raw / releases / archive 这些文件请求，访问仓库网页时返回的是代理
 *   自己的首页（已实测），对「查看更新」没有任何意义。反代真正的用处是下面
 *   「云端名单同步」里抓 raw JSON，以及这里兜底读 api.github.com 的发布信息。
 * ========================================================================== */
/* ===== 5.32：版本检查与升级弹窗 → ui/options/about/updater.js =====
 * 原先这里是 818 行：版本探测（GitHub 直连 / 代理 / 网页兜底 / Gitee 镜像）→ 比较 →
 *   伪横幅与弹窗（焦点安全 / 延后播报 / 按过一次就静默）→ 自动检查开关联动。
 * 它只服务「关于」分区；本文件只做装配，可变状态（_sfUpd* 一族）关在模块实例里。
 * 旧实现原文见 .bak/20261203_2330_step5_32_notices_rerender_options_split/ui/options.js 的 3286-4128 行。
 */
/* Gitee 仓库路径属于「产品身份」，云名单模块也要用 —— 留在外壳，两个分区各自经端口取。 */
const SF_GITEE_REPO_PATH = 'bbjj12345/SilverFoxBlocker';

/* ★ 5.33：分区装配要「坏一个不连坐」。
   背景：5.32 拆分后出现过一次「cloud-list 里一句 SFI18N 未定义 → 整个模块求值抛错 →
   设置页所有按钮失效、版本号停在 HTML 里的 v1.0.0」的事故。一个分区的初始化失败
   不该让整页不可用（保存设置、导航、其它分区都还该活着）。
   这里统一兜住：失败就打一条带分区名的错误（不吞错，方便定位），
   并用一份「同名空实现」顶替 —— 薄壳照常能调，页面其余部分不受影响。 */
function createSection(label, factory, port, fallback) {
  try {
    return factory(port);
  } catch (e) {
    console.error('[SilverFoxBlocker][设置页] ' + label + ' 初始化失败，本分区已降级（其余功能不受影响）：', e);
    return fallback;
  }
}

const UPDATER = createSection('版本检查与升级弹窗', createUpdater, {
  $: $,
  hasStorageLocal: hasStorageLocal,
  findNavForTarget: findNavForTarget,
  bindControls: bindControls,
  giteeRepo: SF_GITEE_REPO_PATH
}, {
  // 降级实现：按钮点了没反应，但不会抛错（控制台已有明确报错）
  goAboutUpdateRow: function () {},
  announceNewVersion: function () {},
  bindUpdateModal: function () {},
  watchAutoUpdate: function () {},
  bootCheck: function () {}
});
/* 薄壳：初始化与「关于」页的锚点跳转按老名字调用，测试锚点也不动。 */
function sfGoAboutUpdateRow() { return UPDATER.goAboutUpdateRow(); }
function sfAnnounceNewVersion(latest, current, opts) { return UPDATER.announceNewVersion(latest, current, opts); }
function sfBindUpdateModal() { return UPDATER.bindUpdateModal(); }
function sfWatchAutoUpdate() { return UPDATER.watchAutoUpdate(); }
function sfUpdBootCheck() { return UPDATER.bootCheck(); }


// worker 的名单接口（manifest 的 connect-src 为 'self' https:，允许该 HTTPS 请求）
/* ===== 5.32：界面语言判定（生成时双语）=====
 * 这两条原来夹在云名单块里，但「关于」「统计」「名单上报」也在用 —— 它们属于设置页外壳，
 * 不属于任何单个分区。搬出去之后，云名单模块通过端口拿到同一份判断（只有一份实现）。
 */
// ★ 2026-11-30：界面语言判定 + 生成时双语。
//   「已更新，云端黑名单 12 条（含 5 条通配），云端白名单 5 条；…」这类行由 8 个可选段拼成，
//   组合到几十种，靠词表（整串/规则/片段）永远对不齐；只能在生成时按当前语言拼。
//   i18n.js 在 DOMContentLoaded 里用 localStorage 镜像**同步**定语言，所以这里拿得到确定值。
function sfIsEn() {
  // ★ 2026-11-30：先读 ui/i18n.js 的同步镜像。storage.sync 的回调是异步的，
  //   而本页有若干「页面初始化时就用 sfBi 拼好」的文案；两者赛跑时
  //   SFI18N.lang 可能还停在默认的 zh，于是拼出中文（随后观察器也救不回整句）。
  /* 5.29：镜像里可能是旧代号（en / zh）也可能是新代号（en_US / zh_CN），
     判断一律经 isEnglish 归一 —— 不在页面里写 `=== 'en'`。 */
  try {
    var m = localStorage.getItem('sfUiLang');
    if (m) return isEnglish(m);
  } catch (e) {}
  try { return !!SFI18N && isEnglish(SFI18N.lang); } catch (e) { return false; }
}
function sfBi(zh, en) { return sfIsEn() ? en : zh; }

/* ===== 5.32：云端名单 → ui/options/rules/cloud-list.js =====
 * 原先这里是 840 行：三路取数 / 解密 / 归一 / 状态行 / 手动更新。
 * 它只服务「规则与名单」这一个分区，和别的分区零接触；本文件只做装配。
 * 旧实现原文见 .bak/20261203_2330_step5_32_notices_rerender_options_split/ui/options.js 的 3500-4339 行。
 */
const CLOUD_LIST = createSection('云端名单', createCloudList, {
  $: $,
  hasStorageLocal: hasStorageLocal,
  toast: showToast,
  formatTime: formatAbsTime,
  giteeRepo: SF_GITEE_REPO_PATH,
  t: sfBi,
  isEn: sfIsEn,
  /* 「通配支持」那段说明由 analyzer 生成中文原句，需要走词典逐行翻译（不是二选一）。 */
  translate: function (text) { return SFI18N.t(text); }
}, {
  fetch: function () { return Promise.reject(new Error('云端名单模块不可用')); },
  refreshStatus: function () {}
});
/* 薄壳：调用点与测试锚点按老名字。 */
function fetchCloudList(type) { return CLOUD_LIST.fetch(type); }
function refreshCloudListStatus() { return CLOUD_LIST.refreshStatus(); }

/* ===== 5.34：社区维护的本地黑名单 → ui/options/rules/community-lists.js =====
 * 五份名单的开关/更新/状态回填 + 「立即更新前自动保存这 6 个键」全在那一个文件里。
 * 本文件只留装配与一个薄壳；bindControls 与 collectSettings 各调一次。
 */
const COMMUNITY_LISTS = createSection('社区维护的本地黑名单', createCommunityLists, {
  $: $,
  host: PF,
  hasStorage: hasStorage,
  hasStorageLocal: hasStorageLocal,
  /* 不传 window 本身：模块只经这个取数口读「页面缓存的设置」，搬到别处也不会因为
     少了 window 而整模块求值失败。 */
  settingsCache: function () { return window.__sfSettings || null; }
}, {
  // 降级：开关不回填、点了没反应（控制台已有明确报错），但保存设置与其它分区不受影响
  bind: function () {},
  read: function (into) { return into; },
  persist: function () { return Promise.resolve(false); }
});
/* 薄壳：启动处的调用与测试锚点按老名字。 */
function bindCommunityLists(settings) { return COMMUNITY_LISTS.bind(settings); }

/* ===== 5.35：检测维度 / 拦截行为 → ui/options/detect/index.js、behavior/index.js =====
 * 这两屏是「与 bindControls / collectSettings 绑死」的最后两块：检测维度是 12 行动态生成的
 *   （开关 + 权重步进器），拦截行为是 7 枚静态开关。两边都同时有「回填」与「保存时收集」，
 *   所以各自带 bind/render 与 read 两个动作，外壳只在 init 与 collectSettings 各调一次。
 * 降级实现**故意不写** into：读不到就当没这个键，保存时不会用空值覆盖用户已有的设置。
 */
const DETECT = createSection('检测维度', createDetect, {
  $: $,
  /* SF_ANALYZER 由 options.html 的 <script src="../rules/analyzer.js"> 提供；缺了它就是空表，
     这一屏不渲染（与旧版「拿不到分类表就生成 0 行」的行为一致）。 */
  categories: function () { return (window.SF_ANALYZER && window.SF_ANALYZER.CATEGORIES) || []; }
}, {
  render: function () {},
  read: function (into) { return into; }
});

const BEHAVIOR = createSection('拦截行为', createBehavior, {
  $: $
}, {
  bind: function () {},
  read: function (into) { return into; }
});

/* ★ 5.32：启动必须排在「装配」之后。
   原来 init() 就在 init 函数下面（文件中部），而各分区的工厂（UPDATER / CLOUD_LIST）在它后面 ——
   init() 内部会走到 bindControls → sfBindUpdateModal 这类薄壳，一旦哪天有人去掉 init 里那个
   `await getSettings()`，就会在 const 初始化之前取到 TDZ 里的 UPDATER（表现为整页白屏）。
   现在顺序是：声明 → 装配（各分区工厂）→ 启动 → 页面级 IIFE 绑定。 */
init();

// ===== 名单上报：把「自定义信任域名白名单 / 自定义恶意域名黑名单」直接发到作者邮箱 =====
// 与「反馈与建议 → 发送反馈到作者邮箱」共用同一个 Worker 接口（POST { message, contact }），
// 区别只有三点：
//   1) 正文由程序拼装，用户不必写任何描述，只需维护自己的域名清单；
//   2) 不传 contact → Worker 侧 `data.contact || "未提供"`，邮件里呈现「联系方式：未提供」；
//   3) 不做「不少于 5 个字符」的反馈校验，改为「至少 1 条域名 + 正文 2000 字符上限」。
(function initListMail() {
  var MAX = 2000; // 与 Worker 端 feedbackText.length > 2000 的校验保持一致
  var JOBS = [
    // mount：人机验证的落点（与反馈页共用同一套 Turnstile 流程，见 sfbSendFeedback）
    { btn: 'mailWhiteBtn', ta: 'allowlist', spin: 'mailWhiteSpin', msg: 'mailWhiteMsg', mount: 'mailWhiteChallenge', kind: '自定义白名单' },
    { btn: 'mailBlackBtn', ta: 'customBadDomains', spin: 'mailBlackSpin', msg: 'mailBlackMsg', mount: 'mailBlackChallenge', kind: '自定义黑名单' }
  ];

  function setMsg(el, text, kind) {
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
    el.style.color = kind === 'ok' ? '#4be38b' : (kind === 'warn' ? '#ffae42' : '');
  }

  // 逐行解析：去空行、去重、剥离协议与首尾点、统一小写。
  // 这里**不**过滤非法域名——作者收到的是用户原始意图，写错了由人工复核，
  // 悄悄丢掉反而会让用户以为已经上报成功。
  function parseDomains(raw) {
    var seen = {}, out = [];
    String(raw || '').split(/[\r\n]+/).forEach(function (line) {
      var v = line.trim();
      if (!v || v.charAt(0) === '#') return; // 允许 # 开头的备注行
      if (v.indexOf('://') !== -1) { try { v = new URL(v).hostname; } catch (e) { return; } }
      v = v.replace(/^\.+/, '').replace(/\.+$/, '').toLowerCase();
      if (!v || seen[v]) return;
      seen[v] = 1;
      out.push(v);
    });
    return out;
  }

  function send(job) {
    var btn = $(job.btn), ta = $(job.ta), spin = $(job.spin), msgEl = $(job.msg);
    if (!btn || !ta || btn.disabled) return;
    var list = parseDomains(ta.value);
    if (!list.length) {
      setMsg(msgEl, '输入框里还没有域名，请先填写再发送。', 'warn');
      ta.focus();
      return;
    }
    var body = '问题类型：' + job.kind + '\n' + list.join('\n');
    if (body.length > MAX) {
      setMsg(msgEl, '域名过多（' + list.length + ' 个，正文 ' + body.length + ' 字符），超出 ' + MAX + ' 字符上限，请分批发送。', 'warn');
      return;
    }
    var cfg = SFB_FEEDBACK;
    var endpoint = (cfg && cfg.decode) ? cfg.decode(cfg.endpointCodes) : '';
    if (!cfg || !cfg.enabled || !endpoint) {
      setMsg(msgEl, '邮件上报尚未配置，暂时无法发送。', 'warn');
      return;
    }
    btn.disabled = true;
    if (spin) spin.hidden = false;
    setMsg(msgEl, '', '');
    // 旧：fetch(...).then(res => { if (!res.ok) throw ... }).catch(function () { setMsg(..., '发送失败，请稍后重试。', 'warn'); })
    // 新：与反馈页共用 sfbSendFeedback / sfbDescribeMailFailure —— 需要人机验证时在同一位置
    //   弹出验证框，验完自动重发；失败时显示错误码与解释。
    sfbSendFeedback(endpoint, { message: body, contact: '' }, {
      mount: $(job.mount),
      onChallenge: function () {
        setMsg(msgEl, '为防止垃圾信息，本次上报需要先完成一次人机验证；通过后会自动发出。', '');
      },
      onFallback: function () {
        setMsg(msgEl, '人机验证没能完成（多为网络打不开验证组件），已改用「免验证通道」发送；该通道每天次数很少。', 'warn');
      }
    })
      .then(function (res) {
        setMsg(msgEl, '已发送 ' + list.length + ' 个域名，感谢你的贡献！', 'ok');
      })
      .catch(function (err) {
        console.warn('[SilverFoxBlocker][名单上报] 发送失败：', err);
        sfbReportMailFailure(err, endpoint, function (tip) { setMsg(msgEl, tip, 'warn'); });
      })
      .then(function () {
        btn.disabled = false;
        if (spin) spin.hidden = true;
      });
  }

  function bind() {
    JOBS.forEach(function (job) {
      var b = $(job.btn);
      if (b) b.addEventListener('click', function () { send(job); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
})();
