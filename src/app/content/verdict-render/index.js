/*
 * src/app/content/verdict-render/index.js —— 把「已经有的判定结论」重新画到页面上（5.31）
 *
 * 解决的具体问题：切界面语言时，旧实现把整页 UI 清掉后**重跑一遍分析**
 * （reanalyzeForRoute + run：重新采集 DOM、重新判定、还带联网补强）。
 * 一次切语言要多付一整轮分析，慢站上表现为「点了语言按钮好几秒没反应」，
 * 而且 analyze 次数翻倍 —— 与 ADR-2「切语言 = render(lastResult)」正好相反。
 *
 * 本模块只回答一个问题：**手上这份结论，该画哪个视图？**
 *   danger + 用户已确认继续 → 横幅（浮层已关）
 *   danger                  → 拦截浮层
 *   warn                    → 顶部温和提示
 *   其它 / 已放行 / 已撤销   → 什么都不画
 * 它不读存储、不碰 DOM、不认识「危险」是什么意思 —— 端口注入，返回这次画了哪个视图（便于断言与日志）。
 *
 * 为什么不塞进 warn-overlay：那边管的是「怎么画、怎么保证点得动」，
 * 这里管的是「画哪一个」。两者的变更原因不同 —— 加一档等级要改这里，改浮层的保底出口改那边。
 */

/**
 * @param {Object} env
 *   isUnblocked()    用户点过「完全放行」
 *   isRevoked()      结论被云端官网库推翻过
 *   isAcknowledged() 用户点过「仍然继续」（浮层已关，只留横幅）
 *   showDanger(result) / showBanner(result) / showHint(result)
 * @returns {{ render: (result: object) => 'danger'|'banner'|'hint'|'none' }}
 */
export function createVerdictRender(env) {
  function render(result) {
    const r = result || {};
    // 没分析过 / 本页被停用 → 没有可画的结论
    if (!r.analyzed || r.disabled) return 'none';
    // 用户明确放行、或结论已被推翻 → 屏幕上不该再出现任何告警
    if (env.isUnblocked() || env.isRevoked()) return 'none';

    if (r.level === 'danger') {
      if (env.isAcknowledged()) { env.showBanner(r); return 'banner'; }
      env.showDanger(r);
      return 'danger';
    }
    if (r.level === 'warn') { env.showHint(r); return 'hint'; }
    return 'none';
  }

  return { render: render };
}
