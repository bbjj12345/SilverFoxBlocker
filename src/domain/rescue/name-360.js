/*
 * src/domain/rescue/name-360.js —— 360 急救箱文件名解析（纯）
 *
 * 文件名形态（2026-11 实测）：`360cmpkill_5.1.<bits>.<build>-<mmdd>.zip`
 *   bits  —— 0 = 32 位，64 = 64 位（上游偶有 `360compkill` / 无 `_` 的写法，正则一并接住）
 *   build —— 构建号，越大越新；不同源可能给不同构建号，所以「最新」= 64 位里 build 最大
 *   mmdd  —— 发布月日，**不参与**比较（跨年时它比 build 更不可靠）
 *
 * 只做解析，不碰网络（拉页面、去重、挑选在 src/app/rescue/）。
 */
const NAME_RE = /360c[0o]?mpkill_?5\.1\.(\d+)\.(\d{4})-(\d{4})\.zip/i;
const PATH_RE = /((?:\/\/|https?:\/\/)[^"'\s<>]*?\/)?(360c[0o]?mpkill_?5\.1\.\d+\.\d{4}-\d{4}\.zip)/ig;

/** 协议相对 URL（`//dl.360.cn/x.zip`）补成 https */
export function normalize360Url(raw) {
  const s = (raw || '').trim();
  if (s.indexOf('//') === 0) return 'https:' + s;
  return s;
}

/**
 * @param {string} name 文件名（可带路径，正则只锚定尾部形态）
 * @returns {null | { bits: number, build: number, name: string }}
 *   bits 是**数值**（0 / 64 / 其它），显示用的「32位/64位」由 app 层翻译 —— 领域层不出中文。
 */
export function parse360Name(name) {
  const m = NAME_RE.exec(name || '');
  if (!m) return null;
  return { bits: parseInt(m[1], 10), build: parseInt(m[2], 10), name: name };
}

/** 供 app 层扫页面用：全局正则每次使用前必须重置 lastIndex（跨调用复用同一个对象） */
export function pathRe() { PATH_RE.lastIndex = 0; return PATH_RE; }
