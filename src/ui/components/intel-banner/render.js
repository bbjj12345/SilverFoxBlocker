/*
 * src/ui/components/intel-banner/render.js —— 威胁情报横幅（VT / URLhaus / 本地名单 等）
 *
 * 入：一条后台返回的情报结果（r），出：该横幅内部的 HTML 字符串。
 * 外层的 div 由编排处创建（它要盖 data-sf-ui / data-sf-order 并做排序插入），
 * 所以这里只负责「里面长什么样」。
 *
 * ⚠️ 与改造前的关键差异：原来是 createElement + textContent（天然免疫注入），
 *   现在是 innerHTML，所以**每一个来自后台的字段都必须过 escapeHtml**。
 *   r.name / verdictText / detail / engines / facts 全部源自第三方 API，
 *   不转义就等于让外部数据决定扩展 UI 的 DOM 结构。
 *
 * 文案为什么要在这里定型：
 *   改造前是「用中文拼好整句，再逐段过 __sfT」，英文下拼出
 *   `VT rated This URL Rated malicious or risky` 这种中式英文 —— 逐段翻译救不了语序。
 *   现在整句由词条模板按语言生成，语序由各语言自己决定。
 */
import { escapeHtml } from '../../../kernel/html.js';
import { narrate } from '../../../i18n/narrate.js';
import { M } from '../../../i18n/message.js';
import { UI_TEXT } from '../../../i18n/catalog/ui.js';

const R = (code, params) => narrate(M(code, params), undefined, UI_TEXT);

const VT_TIER = {
  top: 'UI_VT_TIER_TOP',
  second: 'UI_VT_TIER_SECOND',
  niche: 'UI_VT_TIER_NICHE',
  other: 'UI_VT_TIER_OTHER'
};
const VT_CAT = { malicious: 'UI_VT_CAT_MALICIOUS', suspicious: 'UI_VT_CAT_SUSPICIOUS' };

/** 某条结果的「该网址 / 该域名」措辞。VT 对域名与 URL 端点分开统计。 */
export function targetOf(r) {
  // 情报来源标签已双语（中文「网址」/ 英文「URL」），只比对中文会把 URL 端点命中误写成「该域名」
  return (r && (r.src === '网址' || r.src === 'URL')) ? R('UI_IB_TARGET_URL') : R('UI_IB_TARGET_HOST');
}

/** VT 检出引擎的一行明细：引擎名 + 等级 + 检出类别。 */
export function engineLine(e) {
  const tier = R(VT_TIER[(e && e.t) || ''] || 'UI_VT_TIER_OTHER');
  let kind = String((e && e.r) || '').trim();
  if (kind) {
    // VT 的 result 是英文类别（phishing / malware），首字母大写更易读
    kind = kind.charAt(0).toUpperCase() + kind.slice(1);
  } else {
    kind = R(VT_CAT[(e && e.c) || ''] || 'UI_VT_CAT_DETECTED');
  }
  const name = (e && e.n) ? String(e.n) : R('UI_VT_ENGINE_UNKNOWN');
  return name + ' ' + tier + ' ' + kind;
}

/** 某条结果的明细行：VT 用逐引擎清单，URLhaus / NetAPI 用后台给的结构化字段。 */
export function detailRows(r) {
  if (Array.isArray(r.engines) && r.engines.length) return r.engines.map(engineLine);
  if (Array.isArray(r.facts) && r.facts.length) return r.facts.filter(Boolean);
  return null;
}

/** 横幅正文：有 verdictText 时以它为主（后台已按语言生成），否则自己拼。 */
export function bannerText(r) {
  if (r.verdictText) return String(r.verdictText);
  const target = targetOf(r);
  const base = r.soft
    ? R('UI_IB_SOFT', { name: String(r.name || ''), target })
    : R('UI_IB_MAL', { name: String(r.name || ''), target });
  return r.hasScore ? R('UI_IB_SCORE', { base, score: String(r.score), max: String(r.scoreMax) }) : base;
}

/**
 * 一条情报横幅的内部 HTML。
 * vm: 后台返回的单条结果（{ name, soft, hasScore, score, scoreMax, verdictText, detail, engines, facts, src }）
 */
export function intelBannerHtml(r) {
  const res = r || {};
  const textStr = bannerText(res);
  const advice = R('UI_IB_ADVICE');
  const rows = detailRows(res);

  let html = '<div class="sf-ib-text">' + escapeHtml(textStr) + '</div>';
  // 非评分源（URLhaus / NetAPI）以副行展示判定细节
  if (res.detail) html += '<div class="sf-ib-sub">' + escapeHtml(res.detail) + '</div>';
  // 带明细的横幅额外给一个「详情」按钮：描边、权重更低，不干扰主操作
  if (rows) html += '<button type="button" class="sf-ib-detail-btn" data-sf-ib-detail="1" aria-expanded="false">' + escapeHtml(R('UI_IB_DETAIL')) + '</button>';
  html += '<button type="button" class="sf-ib-close" data-sf-ib-close="1">' + escapeHtml(R('UI_IB_KNOW')) + '</button>';
  if (rows) {
    html += '<div class="sf-ib-detail" data-sf-ib-detail-panel="1" role="region">' +
      rows.map((line) => '<div class="sf-ib-detail-row">' + escapeHtml(line) + '</div>').join('') +
      '</div>';
  }
  // 提醒语独占末行。VT 的「请保持谨慎…」本身已是正文，末尾不再重复同一句。
  if (!(res.verdictText && res.verdictText.indexOf(advice) >= 0)) {
    html += '<div class="sf-ib-tip">' + escapeHtml(advice) + '</div>';
  }
  // GSB 服务条款要求：显示警告时须给出数据来源归因并声明准确性无法保证。仅软判定源追加。
  if (res.soft) html += '<div class="sf-ib-note">' + escapeHtml(R('UI_IB_GSB_NOTE')) + '</div>';
  return html;
}

/** 本地名单横幅（OpenPhish / PhishDestroy / HaGeZi / uBlock / Dandelion）的内部 HTML。 */
export function simpleBannerHtml(textStr) {
  return '<div class="sf-ib-text">' + escapeHtml(textStr) + '</div>' +
    '<button type="button" class="sf-ib-close" data-sf-ib-close="1">' + escapeHtml(R('UI_IB_KNOW')) + '</button>' +
    '<div class="sf-ib-tip">' + escapeHtml(R('UI_IB_ADVICE')) + '</div>';
}

/** 「详情 ⇄ 收起」的按钮文案（展开状态由编排处持有）。 */
export function detailToggleLabel(open) {
  return open ? R('UI_IB_COLLAPSE') : R('UI_IB_DETAIL');
}
