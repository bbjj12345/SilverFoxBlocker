/*
 * ui/options/stats/index.js —— 「防护统计」分区的渲染（唯一实现）
 *
 * 5.33 从 ui/options.js 整块搬出（原 1973-2043 行）：总量四宫格 / 等级图例 / 最近拦截列表。
 *   只读统计、不写设置，与别的分区零接触。
 *
 * 端口（由 ui/options.js 注入）：
 *   $          取元素
 *   sfBi       生成时双语（「高危 29」这种带数字的拼接，词典对不齐）
 *   toast      轻提示
 *   formatTime 时间格式化（与云名单状态行共用同一份）
 *   hasStorage / getSettings 读取统计来源
 *   host       平台门面（storage.local：统计写在本地，不占 sync 配额）
 */

export function createStats(port) {
  const $ = port.$;
  const sfBi = port.sfBi;
  const showToast = port.toast;
  const formatAbsTime = port.formatTime;
  const hasStorage = port.hasStorage;
  const getSettings = port.getSettings;
  const PF = port.host;

const RECENT_SHOW_LIMIT = 30;
// ★ 2026-11-30：统计图例是「高危 29」这种带数字的拼接，整串查不到词典，
//   必须生成时就按语言取。注意不能在这里直接算 —— 本文件执行时 i18n.js 的 boot()
//   还没跑（它在 DOMContentLoaded 里才用 localStorage 镜像定语言），写成常量会固定成中文。
//   改为渲染时按 k 现取（loadStats 的调用点在 DOMContentLoaded 之后）。
const LEVEL_KEYS = ['danger', 'warn', 'safe'];
function levelLabel(k) {
  if (k === 'danger') return sfBi('高危', 'High risk');
  if (k === 'warn') return sfBi('可疑', 'Suspicious');
  if (k === 'safe') return sfBi('放行', 'Allowed');
  return k;
}
const LEVEL_COLOR = { danger: '#ff4d6d', warn: '#ffae42', safe: '#4be38b' };
function loadStats() {
  if (!hasStorage()) { if ($('stWarn')) $('stWarn').textContent = 0; if ($('stBlock')) $('stBlock').textContent = 0; return; }
  PF.storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [], suspicious: [] } }, (r) => {
    const st = r.stats || { warnings: 0, blocks: 0, recent: [] };
    if ($('stWarn')) $('stWarn').textContent = st.warnings || 0;
    if ($('stBlock')) $('stBlock').textContent = st.blocks || 0;
    const recent = Array.isArray(st.recent) ? st.recent : [];
    const counts = {};
    recent.forEach((x) => { const k = x.level || 'safe'; counts[k] = (counts[k] || 0) + 1; });
    const total = recent.length;
    const bar = $('dlBar');
    if (bar) {
      if (!total) bar.innerHTML = '<span class="dl-empty">暂无记录</span>';
      else {
        bar.innerHTML = '';
        // 固定顺序：高危(红) 在前(左)、可疑(黄) 在后(右)，保证统计图始终「左红右黄」
        const LEVEL_ORDER = ['danger', 'warn', 'safe', 'official', 'unknown'];
        const barKeys = LEVEL_ORDER.filter((k) => counts[k]).concat(Object.keys(counts).filter((k) => LEVEL_ORDER.indexOf(k) < 0));
        barKeys.forEach((k) => {
          const seg = document.createElement('span');
          seg.className = 'dl-seg';
          seg.style.width = (counts[k] / total * 100) + '%';
          seg.style.background = LEVEL_COLOR[k] || '#888';
          seg.title = levelLabel(k) + sfBi('：', ': ') + counts[k];
          bar.appendChild(seg);
        });
      }
    }
    const legend = $('dlLegend');
    if (legend) {
      const items = LEVEL_KEYS.filter((k) => counts[k]).map((k) =>
        '<span class="dl-lg"><i style="background:' + (LEVEL_COLOR[k] || '#888') + '"></i>' + levelLabel(k) + ' ' + (counts[k] || 0) + '</span>'
      );
      legend.innerHTML = items.join('') || '<span class="dl-empty">暂无记录</span>';
    }
    const rl = $('dlRecent');
    if (rl) {
      if (!total) { rl.innerHTML = '<div class="dl-empty">暂无记录</div>'; }
      else {
        rl.innerHTML = '';
        recent.slice(0, RECENT_SHOW_LIMIT).forEach((x) => {
          const lv = x.level || 'safe';
          const item = document.createElement('div');
          item.className = 'dl-item';
          const dot = document.createElement('span'); dot.className = 'dl-dot'; dot.style.background = LEVEL_COLOR[lv] || '#888';
          // ★ 2026-10-15：旧版本写下的记录里 hostname 为空（字段取错位置，见 background.js
          //   updateStats 的说明）⇒ 如实显示「未记录域名」，而不是一个看着像数据的占位词。
          const host = document.createElement('span'); host.className = 'dl-host'; host.textContent = x.hostname || '未记录域名';
          const lev = document.createElement('span'); lev.className = 'dl-lev'; lev.textContent = levelLabel(lv);
          const time = document.createElement('span'); time.className = 'dl-time'; time.textContent = formatAbsTime(x.time);
          item.append(dot, host, lev, time);
          rl.appendChild(item);
        });
      }
    }
  });
}

  /* 对外：启动时渲染一次；清空统计后重绘也走这个。 */
  return { load: loadStats };
}
