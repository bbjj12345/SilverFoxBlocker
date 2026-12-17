/*
 * ui/options/detect/index.js —— 「检测维度」分区的渲染与读取（唯一实现）
 *
 * 5.35 从 ui/options.js 搬出两段：
 *   · 原 810-863 行 renderCategories()：按 SF_ANALYZER.CATEGORIES 生成 12 行
 *     （开关 + 权重步进器 + 恢复默认），并绑定「步进 ±1 / 输入联动 / 恢复默认」；
 *   · 原 collectSettings 开头的 enabled / weights 两段：保存时收集开关与权重覆盖值。
 *
 * 为什么它够格独立：删掉本文件，设置页只是「检测维度」这一屏空掉（catList 不渲染），
 *   保存设置、其它分区一行都不用改；它也不 import 任何兄弟分区。
 *
 * 端口（由 ui/options.js 注入）：
 *   $            取元素（页面就是 getElementById）
 *   categories   内置分类表 `[{id,label,desc,weight}]`（取自 window.SF_ANALYZER）。
 *                经端口传进来，模块不自己摸全局 —— 这样它在测试里能直接喂假表。
 *
 * 读写都只认 `#catList` 这一棵子树：原文用 document.querySelectorAll 全页找
 *   `input[data-cat]`，但这类控件只可能由本模块生成，收窄到子树不会漏，也不会误抓别处的同名属性。
 */

export function createDetect(port) {
  const $ = port.$;
  const categories = port.categories || function () { return []; };

  function render(settings) {
    const list = $('catList');
    if (!list) return;
    const cats = categories() || [];
    const weights = (settings && settings.weights) || {};
    const enabled = (settings && settings.enabled) || {};

    list.innerHTML = cats.map(function (c) {
      const on = enabled[c.id] !== false;
      // 用户自定义权重优先；否则用内置默认权重
      const w = (typeof weights[c.id] === 'number') ? weights[c.id] : c.weight;
      // 当前加载出来的权重即视为该项「默认」，供「恢复默认」按钮回退（data-default）
      const defW = w;
      /* ★ 2026-12-14：这里只显示「上限」，不再自己拼「每处 +N」——
         拼出来的句子是动态串，进不了词典（英文界面会留中文）。单价与上限的关系
         由该项的维度说明（DSC_*，随引擎走中英两套）负责讲清。 */
      return '<div class="row cat-row">' +
        '<div class="rl"><div class="rt">' + c.label + '<span class="weight">权重 ' + w + '</span></div>' +
        '<div class="rd">' + (c.desc || '') + '</div></div>' +
        '<div class="cat-ctl">' +
          /* 旧提示（2026-12-14 前）：「调整权重：保存设置后该维度的评分权重即按此值生效」——
             这句把「权重」说成固定加分，与按处/按条累计的维度（假冒官方话术、跨域下载）冲突：
             那些维度改完之后会被压成常量。现在统一为「上限，按比例缩放」。 */
          '<div class="wedit" title="调整权重：这里调的是该项的上限，保存后按比例同时缩放单价与上限">' +
            '<span class="wlabel">调整权重</span>' +
            '<div class="wstepper">' +
              '<button type="button" class="wstep" data-d="-1" aria-label="减少权重">−</button>' +
              '<input type="number" class="winput" data-weight="' + c.id + '" data-default="' + defW + '" value="' + w + '" min="0" max="200" step="1" aria-label="' + c.label + ' 权重">' +
              '<button type="button" class="wstep" data-d="1" aria-label="增加权重">+</button>' +
            '</div>' +
          '</div>' +
          '<button type="button" class="wreset" data-reset="' + c.id + '" title="恢复为本项当前权重默认值">恢复默认</button>' +
          '<label class="switch"><input type="checkbox" data-cat="' + c.id + '"' + (on ? ' checked' : '') + '><span class="slider"></span></label>' +
        '</div>' +
        '</div>';
    }).join('');

    // 权重编辑：步进按钮(±1) + 输入框实时联动，并同步更新同一行的「权重 XX」标签；「恢复默认」回退到加载值
    list.querySelectorAll('.cat-row').forEach(function (row) {
      const inp = row.querySelector('.winput');
      const pill = row.querySelector('.weight');
      const stepper = row.querySelector('.wstepper');
      const resetBtn = row.querySelector('.wreset');
      if (!inp || !pill) return;
      const clamp = function (v) { return Math.max(0, Math.min(200, isNaN(v) ? 0 : v)); };
      const sync = function () { pill.textContent = '权重 ' + clamp(parseInt(inp.value, 10)); };
      inp.addEventListener('input', sync);
      stepper.querySelectorAll('.wstep').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const d = parseInt(btn.dataset.d, 10) || 0;
          inp.value = clamp(parseInt(inp.value, 10) + d);
          sync();
        });
      });
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          const def = parseInt(inp.dataset.default, 10) || 0;
          inp.value = def;
          sync();
        });
      }
    });
  }

  /* 保存时把 `enabled` 与 `weights` 写进 patch。
     weights 只存「与默认不同」的覆盖值 —— 这样日后调整内置默认权重时，
     没动过权重的用户会跟着新默认走，不会被这一次保存永久钉死在旧值上。 */
  function read(into) {
    if (!into) return into;
    const list = $('catList');
    const enabled = {};
    const weights = {};
    const defW = {};
    (categories() || []).forEach(function (c) { defW[c.id] = c.weight; });

    if (list) {
      list.querySelectorAll('input[data-cat]').forEach(function (cb) {
        enabled[cb.dataset.cat] = cb.checked;
      });
      list.querySelectorAll('input[data-weight]').forEach(function (inp) {
        const id = inp.dataset.weight;
        let v = parseInt(inp.value, 10);
        if (isNaN(v)) v = (defW[id] != null) ? defW[id] : 0;
        v = Math.max(0, Math.min(200, v));
        if (defW[id] == null || v !== defW[id]) weights[id] = v;
      });
    }

    into.enabled = enabled;
    into.weights = weights;
    return into;
  }

  return { render: render, read: read };
}
