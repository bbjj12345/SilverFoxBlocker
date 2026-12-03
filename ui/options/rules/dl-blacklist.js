/*
 * ui/options/rules/dl-blacklist.js —— 「自动学习的下载黑名单」展示与维护（唯一实现）
 *
 * 5.33 从 ui/options.js 整块搬出（原 2118-2182 行）：列出后台学到的域名、
 *   逐条删除、一键清空。只服务「规则与名单」这一屏。
 *
 * 端口（由 ui/options.js 注入）：
 *   $      取元素
 *   sfBi   生成时双语
 *   toast  轻提示（删除/清空后的反馈）
 *   host   平台门面
 */

export function createDlBlacklist(port) {
  const $ = port.$;
  const sfBi = port.sfBi;
  const showToast = port.toast;
  const PF = port.host;

function sendBg(msg) {
  return new Promise((resolve) => {
    if (!PF.runtime || !PF.runtime.sendMessage) return resolve(null);
    try { PF.runtime.sendMessage(msg, (r) => resolve(r || null)); } catch (e) { resolve(null); }
  });
}
function fmtDay(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
async function loadDlBlacklist() {
  const box = $('dlBlList');
  if (!box) return;
  const r = await sendBg({ type: 'sf-dl-bl-list' });
  const items = (r && r.items) || [];
  if ($('dlBlCount')) $('dlBlCount').textContent = '共 ' + items.length + ' 条';
  box.textContent = '';
  if (!items.length) {
    const e = document.createElement('div');
    e.className = 'dlbl-empty';
    e.textContent = '暂无记录';
    box.appendChild(e);
    return;
  }
  items.forEach((it) => {
    const row = document.createElement('div');
    row.className = 'dlbl-item';
    const d = document.createElement('div');
    d.className = 'd';
    const dn = document.createElement('div');
    dn.className = 'dn';
    dn.textContent = it.domain;
    const dm = document.createElement('div');
    dm.className = 'dm';
    const bits = [];
    bits.push('拦截 ' + (it.hits || 1) + ' 次');
    if (it.last) bits.push('最近 ' + fmtDay(it.last));
    if (it.from) bits.push('来源页 ' + it.from);
    if (it.sample) bits.push('文件 ' + it.sample);
    dm.textContent = bits.join(' · ');
    d.appendChild(dn); d.appendChild(dm);
    const x = document.createElement('button');
    x.className = 'dx';
    x.type = 'button';
    x.textContent = '移除';
    x.addEventListener('click', async () => {
      await sendBg({ type: 'sf-dl-bl-remove', domain: it.domain });
      loadDlBlacklist();
      showToast();
    });
    row.appendChild(d); row.appendChild(x);
    box.appendChild(row);
  });
}
function bindDlBlacklist() {
  const btn = $('dlBlClear');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (!confirm(sfBi('确定清空自动学习的下载黑名单吗？清空后这些域名将不再被自动拦截，需要重新学习。', 'Clear the auto-learned download blocklist? Those domains will no longer be blocked automatically and will have to be learned again.'))) return;
    await sendBg({ type: 'sf-dl-bl-clear' });
    loadDlBlacklist();
    showToast();
  });
}

  return { load: loadDlBlacklist, bind: bindDlBlacklist };
}
