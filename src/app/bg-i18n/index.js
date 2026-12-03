/*
 * src/app/bg-i18n/index.js —— 后台（service worker）的语言层（5.17）
 *
 * 从 background-i18n.js 搬来。两件事：
 *   1) **系统通知**（Windows 右下角 toast / macOS 通知中心）的文案；
 *   2) **威胁情报横幅的结论句**（VirusTotal / URLhaus / NetAPI）——这几句是后台按
 *      引擎分级现拼出来的（「仅 N 个二级引擎检出：…」），只能在这里按语言生成。
 * 页面里的浮层、横幅、toast 由内容语言引擎负责；
 * 设置页由 ui/i18n.js 负责。三处共用同一个 storage.sync.uiLang。
 *
 * 为什么不在后台读整本词典：后台只弹寥寥几条通知，内联两条文案比加载 700 条
 * 便宜得多，也不会把设置页的文案带进 service worker。
 *
 * 端口注入：
 *   storage   —— storage.sync（需要 get；有 set 时顺带做**旧代号迁移**）
 *   onChanged —— storage.onChanged（只需 addListener；缺省则不跟随语言变化）
 *
 * 语言代号只有一份实现（src/i18n/lang.js）：本模块不再自己写 `=== 'en'`。
 *
 * 旧代号迁移（2026-12-03）：
 *   历史版本把 uiLang 写成 'zh' / 'en'，现在是 'zh_CN' / 'en_US'。
 *   读到旧值就**改写并落盘**（isLegacyLang 判据），写回会触发 onChanged 再回调一次，
 *   那时读到的已经是新值 → 不再写。于是整条迁移幂等，且只需要这一个写回点：
 *   内容引擎 / 设置页 / 弹窗都只读，不写盘（它们各自归一即可）。
 */

import { normalizeLang, isEnglish, isLegacyLang } from '../../i18n/lang.js';

const LANG_KEY = 'uiLang';

/**
 * @param {{
 *   storage?: { get: Function, set?: Function },
 *   onChanged?: { addListener: Function }
 * }} p
 * @returns {{ lang: string, t: (zh: string, en: string) => string }}
 */
export function createBgI18n(p) {
  const storage = (p && p.storage) || null;
  const onChanged = (p && p.onChanged) || null;
  let lang = normalizeLang(null);   // 首帧默认（读存储是异步的，不引入等待）

  /** 统一入口：归一 + 旧代号迁移写回。所有读语言的地方都走它。 */
  function apply(raw) {
    const next = normalizeLang(raw);
    const changed = next !== lang;
    lang = next;
    // 旧值（zh / en）才写回；新值 / undefined / 垃圾值不写（垃圾值无处可写，保持原样）
    if (isLegacyLang(raw) && storage && typeof storage.set === 'function') {
      try { storage.set({ [LANG_KEY]: next }); } catch (e) { /* 写失败不影响本次使用 */ }
    }
    return changed;
  }

  try {
    if (storage) {
      storage.get(LANG_KEY, function (r) {
        apply(r && r[LANG_KEY]);
      });
    }
    if (onChanged) {
      onChanged.addListener(function (changes, area) {
        if (area !== 'sync' || !changes || !changes[LANG_KEY]) return;
        apply(changes[LANG_KEY].newValue);
      });
    }
  } catch (e) { /* 没有 storage（极少见）时保持默认语言 */ }

  return {
    get lang() { return lang; },
    // t('中文', 'English')
    t: function (zh, en) { return isEnglish(lang) ? en : zh; }
  };
}
