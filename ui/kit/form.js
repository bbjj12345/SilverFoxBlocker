/*
 * ui/kit/form.js —— 设置页表单控件的共用原语（5.34）
 *
 * 为什么单独一层：拆分之后「改一个控件」这件事在多个分区模块里各写了一遍 ——
 *   状态行文案 + 语义色（同一份 #c0392b 散在 20 多处）、按钮忙碌态（disabled + 文案来回切）、
 *   勾选控制面板显隐（`style.display = checked ? '' : 'none'`）。各写一份的后果不是「多几行」，
 *   而是改配色/改文案要挨个文件找，漏一处就出现「两个状态行颜色不一样」。
 *
 * ★ 本文件的边界（由 tools/test-options-split.js 的 [6] 强制）：
 *   · **零 import**：不许 import host / platform / 任何分区模块。一旦它能摸宿主，
 *     就会有人把业务逻辑放进来，kit 立刻变成「必须一起改」的耦合通道（C-0 红线）。
 *   · **只吃元素、不查 DOM**：不读 document / window，元素由调用方取好传进来。
 *     这样它在 jsdom 与 fake-dom 里都能测，也不会隐式依赖页面结构。
 *   · 只做「一个控件怎么变」，不做「什么时候变」—— 时机判断留在调用方。
 */

/* 状态行的语义色。
   两态是实际在用的：'err' 是「上次更新失败 / Key 格式不对」，'ok' 是「已配置并加密保存」。
   要加新语义（如警告橙）在这里加一行，不要在调用点写十六进制 ——
   同一个红色原来散在外壳与分区模块共 20 多处，改配色时漏一处就是「两个提示颜色不一样」。 */
export const STATUS_COLOR = Object.freeze({
  '': '',
  ok: '#2e9e6b',
  err: '#c0392b'
});

/**
 * 状态行 / 提示行：写文案 + 按语义上色。
 * @param {Element|null} el
 * @param {string} text   传 null/undefined 等于清空
 * @param {string} [tone] ''（正常，默认）| 'ok' | 'err'
 */
export function setStatus(el, text, tone) {
  if (!el) return;
  el.textContent = text == null ? '' : String(text);
  const key = tone == null ? '' : String(tone);
  el.style.color = Object.prototype.hasOwnProperty.call(STATUS_COLOR, key) ? STATUS_COLOR[key] : '';
}

/**
 * 按钮忙碌态：禁用 + 换文案。
 * @param {Element|null} btn
 * @param {boolean} busy
 * @param {{busy?:string, idle?:string}} [labels] 文案由调用方覆盖（默认是「更新中… / 立即更新」）
 */
export function setBusy(btn, busy, labels) {
  if (!btn) return;
  const L = labels || {};
  btn.disabled = !!busy;
  btn.textContent = busy ? (L.busy || '更新中…') : (L.idle || '立即更新');
}

/**
 * 勾选控制面板显隐：立刻按当前勾选同步一次，之后跟随 change。
 * master 与 panel 可以是同一个元素（`<input>` 控制自己外层的 wrapper 时常见）。
 * @param {Element|null} master 带 .checked 的复选框
 * @param {Element|null} panel  被显隐的容器
 */
export function bindDisclosure(master, panel) {
  if (!master || !panel) return;
  const sync = function () { panel.style.display = master.checked ? '' : 'none'; };
  sync();
  master.addEventListener('change', sync);
}
