/*
 * src/i18n/narrate.js —— 把事实消息树渲染成句子（唯一允许拼接用户可见文案的地方）
 *
 * 输入：M() 消息树 / 普通字符串 / 数组
 * 输出：当前语言（或指定语言）的字符串
 *
 * 词条表由调用方传入（第三参）：本文件**不 import 任何词条表**。
 *   理由：narrate 同时被判定引擎的入口和下载发现层的入口使用，若在这里 import facts.js，
 *   两个包都会整份带上 46 KB 的判定词条 —— 发现层实际只用 9 条 LBL_SRC_*。
 *   谁是"表的主人"谁负责传，narrate 只负责"怎么拼"。
 *
 * 三条不变量：
 *   1. 渲染是**纯函数**：同一个消息树 + 同一个语言 → 同一个字符串。
 *      领域层的缓存只缓存消息树（语言无关），从此不可能「缓存把语言固化」。
 *   2. 缺词条不崩：返回 "[CODE]" 形式，界面上看得见、测试能抓到，但绝不抛异常。
 *   3. 递归求值 params：所以「子句列表」可以嵌套，领域层不需要拼句。
 */
import { currentLang, DEFAULT_LANG, isEnglish } from './lang.js';

const MISSING = (code) => '[' + code + ']';

export function narrate(node, lang, table) {
  const L = lang || currentLang();
  const T = table || {};
  // 没传表 → 所有码都会渲染成 [CODE]（可见、可测），绝不静默变成空串。
  if (node == null) return '';
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'boolean') return String(node);
  if (Array.isArray(node)) return node.map((n) => narrate(n, L, T)).join('');
  if (!node || node.$m !== 1) return String(node);

  /* 5.31：@pick —— 两个候选里按语言二选一。
     用途：少数「只在内容脚本里临时拼一句」的判定依据（域名级联动、自定义关键词命中…），
     它们没有词条码，但同样要能随语言重建。写成 M('@pick', { zh, en }) 就还是事实树，
     切语言时能重画；直接存中文字符串的话，英文界面里那几条永远是中文。 */
  if (node.code === '@pick') {
    const pz = node.params || {};
    const v = isEnglish(L) ? pz.en : pz.zh;
    return v == null ? '' : String(v);
  }
  // 复合节点：按分隔符连接子句（分隔符本身也是消息码，中英标点不同）
  if (node.code === '@join') {
    const sep = narrate(node.params.sep, L, T);
    const parts = node.params.parts || [];
    return parts.map((p) => narrate(p, L, T)).filter((s) => s !== '').join(sep);
  }

  const entry = T[node.code];
  if (!entry) return MISSING(node.code);
  /* 5.29：词条键就是语言代号（zh_CN / en_US）。缺当前语言时退回内置默认语言，
     而不是退回中文 —— 新增语言没有某条词条时，宁可显示默认语言的整句，
     也不要在一段英文里插一句中文。 */
  const tpl = entry[L] != null ? entry[L] : entry[DEFAULT_LANG];
  if (tpl == null) return MISSING(node.code);

  if (typeof tpl === 'function') {
    const p = {};
    const raw = node.params || {};
    for (const k of Object.keys(raw)) p[k] = narrate(raw[k], L, T);
    return String(tpl(p, raw, L));
  }
  return String(tpl);
}

/**
 * 渲染一条判定理由。
 * 领域层给的是 { label: M(...)|string, detail: M(...)|string, weight }，
 * 这里补上 label/detail 的字符串形态；其余字段（weight/soft…）原样保留。
 */
export function narrateReason(r, lang, table) {
  if (!r) return r;
  const out = Object.assign({}, r);
  out.label = narrate(r.label, lang, table);
  out.detail = narrate(r.detail, lang, table);
  return out;
}

export function narrateReasons(list, lang, table) {
  return (list || []).map((r) => narrateReason(r, lang, table));
}
