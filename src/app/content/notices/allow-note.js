/*
 * src/app/content/notices/allow-note.js —— 「已按你的点击放行下载」提示条
 *
 * 场景：下载被判定为「用户意图」而放行（点了下载按钮 / 点下载后跳转感谢页再开始下载）。
 *   这类放行是**静默**的 —— 用户既看不到拦截，也看不到「扩展看见了」，
 *   一旦是流氓站骗到一次点击，就完全没有提示。这条只告知、不拦截。
 *
 * 为什么不做成 toast：toast 2.6s 就消失、且 pointer-events:none 点不掉；
 *   这条需要能读完（10 秒）、能主动关（「知道了」），倒计时显示在按钮右侧（用户要求）。
 *
 * 同一「站点+文件」3 秒内重复（分卷、302 多跳、重试）不叠罗汉，只保留最新一条。
 *
 * ★ 5.32：可以「按新语言重画」（rerender）。做法是把「画一次」从 show 里拆出来（paint），
 *   并把这次展示的**入参 + 起算时刻**记下来。切语言时用剩余时间重画，
 *   所以倒计时不会因为换语言而重置 —— 用户看到的还是同一个剩余秒数。
 */

const NOTE_MS = 10000;

export function createAllowNote(env) {
  const doc = env.doc;
  const t = env.t;
  const native = env.native || {};
  const after = env.setTimeout;
  const stop = env.clearTimeout;
  const every = env.setInterval;
  const stopEvery = env.clearInterval;
  const now = env.now;
  const fontMode = env.fontMode;

  const holdMs = env.holdMs || NOTE_MS;
  const dedupeMs = env.dedupeMs || 3000;

  let el = null;
  let timer = null;
  let tick = null;
  let lastKey = '';
  let lastAt = 0;
  /* 重画要用的三件事：这次显示的是什么、什么时刻开始的、原定活多久。 */
  let lastInfo = null;
  let shownAt = 0;
  let holdAtShow = 0;

  function remove() {
    if (timer) { stop(timer); timer = null; }
    if (tick) { stopEvery(tick); tick = null; }
    const node = el;
    el = null;
    lastInfo = null;
    if (!node) return;
    try { native.rm ? native.rm(node) : node.remove(); } catch (e) { try { node.remove(); } catch (e2) {} }
  }

  /**
   * 真正建一次节点。ms = 这条还要活多久（首次 = holdMs，重画 = 剩余时间）。
   * 不动去抖状态（lastKey / lastAt）：重画不是「用户又触发了一次放行」。
   */
  function paint(info, ms) {
    const host = String(info.host || '').slice(0, 80);
    const fname = String(info.filename || '').slice(0, 120);
    try {
      const node = doc.createElement('div');
      node.id = 'sf-allow-note';
      node.className = 'sf-allow-note' + (fontMode() === 'smiley' ? ' sf-font-smiley' : '');

      const title = doc.createElement('div');
      title.className = 'sf-an-t';
      title.textContent = t('已按你的点击放行下载', 'Download allowed based on your click');

      const body = doc.createElement('div');
      body.className = 'sf-an-d';
      // 英文倒装为 “文件” from 域名
      const anFile = (fname || t('一个文件', 'a file'));
      body.textContent = t(
        (host ? host + ' 的' : '') + '「' + anFile + '」已开始下载，扩展没有拦截。'
          + '若不是你要的文件，请到浏览器的下载列表里取消。',
        (host ? '“' + anFile + '” from ' + host : '“' + anFile + '”') + ' has started downloading; the extension did not block it. '
          + 'If this is not the file you wanted, cancel it in the browser downloads list.'
      );

      const row = doc.createElement('div');
      row.className = 'sf-an-row';

      const ok = doc.createElement('button');
      ok.type = 'button';
      ok.className = 'sf-an-ok';
      ok.textContent = t('知道了', 'Got it');
      ok.addEventListener('click', function (e) {
        try { e.preventDefault(); e.stopPropagation(); } catch (e2) {}
        remove();
      }, true);

      const cd = doc.createElement('span');
      cd.className = 'sf-an-cd';
      let left = Math.max(1, Math.round(ms / 1000));
      cd.textContent = t(left + ' 秒后自动关闭', 'Closes in ' + left + ' s');

      const put = native.appendChild;
      if (put) { put.call(row, ok); put.call(row, cd); put.call(node, title); put.call(node, body); put.call(node, row); }
      else { row.appendChild(ok); row.appendChild(cd); node.appendChild(title); node.appendChild(body); node.appendChild(row); }
      (doc.body || doc.documentElement).appendChild(node);
      el = node;
      lastInfo = { host: host, filename: fname };
      shownAt = now();
      holdAtShow = ms;
      timer = after(remove, ms);
      tick = every(function () {
        left--;
        if (left <= 0) { remove(); return; }
        // 每秒重设文案时也按**当前**语言：切语言后不用等重画，下一秒就是新语言
        cd.textContent = t(left + ' 秒后自动关闭', 'Closes in ' + left + ' s');
      }, 1000);
      return true;
    } catch (e) { return false; }
  }

  function show(info) {
    info = info || {};
    const host = String(info.host || '').slice(0, 80);
    const fname = String(info.filename || '').slice(0, 120);
    const key = host + '|' + fname;
    const at = now();
    if (key === lastKey && at - lastAt < dedupeMs) return false;
    lastKey = key;
    lastAt = at;
    remove();
    return paint({ host: host, filename: fname }, holdMs);
  }

  /**
   * 按当前语言重画（5.32）。剩余时间从「这次展示开始的那一刻」算，不重置倒计时。
   * 已经到点的、或当前根本没显示的，什么都不做。
   */
  function rerender() {
    if (!el || !lastInfo) return false;
    const left = holdAtShow - (now() - shownAt);
    if (left <= 0) { remove(); return false; }
    const info = lastInfo;
    remove();
    return paint(info, left);
  }

  return { show: show, remove: remove, rerender: rerender };
}
