/*
 * src/app/content/lang-switch/index.js —— 界面语言变化 → 请求重建页面内 UI
 *
 * 【为什么不能只做「事后翻译」】
 *   评分依据（reasons[].detail）是分析时按当时语言拼出来的整句
 *   （「DOM 极简(61)且无主流框架」「命中强诱导话术 1 处」…），词典里查不到。
 *   旧实现只做了「把已渲染的中文节点译成英文」这一件事，于是：
 *     ① 分析时中文界面 → detail 生成中文；随后语言层把标题/维度名译成英文
 *        → 同一张卡片上「标题英文、依据中文」；
 *     ② 用户切回中文时，已经译成英文的节点没有任何还原途径 → 半英半中永久留存。
 *   只改字救不了这类文案。
 *
 * 【5.31 改法：不是重跑分析，而是 render(lastResult)】
 *   analyzer 现在把**事实树**（rawReasons）一并带出来，所以句子可以随时按当前语言重新叙述。
 *   于是切语言 = 清掉旧 UI → 重新叙述依据 → 按结论重画（ADR-2）。
 *   旧实现（reanalyzeForRoute + run）会多跑一整轮采集+判定（还带联网补强），
 *   慢站上表现为「点了语言按钮好几秒没反应」，analyze 次数也翻倍。
 *
 * 【本模块只管「什么时候该重建」】重建时做什么（重画还是重跑）由调用方注入的 rebuild 决定。
 */

export function createLangSwitchWatch(env) {
  const win = env.win;
  const loc = env.loc;
  const after = env.setTimeout;
  const stopTimer = env.clearTimeout;
  const delayMs = env.delayMs || 150;

  let timer = null;

  function install() {
    if (typeof win.__sfOnLangChange !== 'function') return false;
    try {
      win.__sfOnLangChange(function (next, isInitial) {
        // 首次从默认中文解析出真实语言：页面通常还在分析中，run() 会按新语言生成文案，
        // 不需要为此白跑一遍分析（否则英文用户每打开一个页面都要分析两遍）。
        // 只有当结论已经渲染出来（说明 storage 回调比整轮分析还慢）时才必须重建。
        if (isInitial && !env.isAnalyzed()) return;
        // 合并同一轮的多条变更（补扫 / 多标签页会连发）
        if (timer) stopTimer(timer);
        timer = after(function () {
          timer = null;
          try {
            const proto = (loc.protocol || '').toLowerCase();
            if (proto !== 'http:' && proto !== 'https:') return;   // 不参与检测的页面无需重建
            // 还没开始分析：run() 本来就会按当前语言生成文案，不必重跑
            if (!env.didRun() && !env.isAnalyzed()) return;
            env.rebuild();
          } catch (e) {}
        }, delayMs);
      });
      return true;
    } catch (e) { return false; }
  }

  return {
    install: install,
    // 测试用：有没有攒着一个待触发的重建
    _pending: function () { return !!timer; }
  };
}
