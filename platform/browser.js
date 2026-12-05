/*
 * src/platform/browser.js —— 宿主命名空间的唯一取用点
 *
 * 目标：让 `chrome.` / `browser.` 在整个仓库里**只出现在 src/platform/**。
 *   别的层要摸宿主，一律从这里拿，于是「换浏览器要改哪儿」有了确定答案。
 *
 * 本轮只做「命名空间归一」，**故意不改签名**：
 *   PF.storage.local.get(keys, cb) 与 chrome.storage.local.get 完全同形。
 *   理由：background.js 有 250+ 处宿主调用，若同时改签名（回调 → Promise），
 *   每一处都得重新审一遍竞态与错误处理，没法证明「行为没变」。
 *   而「chrome.* 只出现在平台层」这个目标，不需要改签名就能达成。
 *   签名归一放到后续单独立项 —— 那时可以逐块改、逐块测。
 *
 * ⚠️ Firefox 线的重要约束（写在这里，免得后来者踩）：
 *   Firefox 同时提供 `browser.*`（Promise 风格）与 `chrome.*`（回调风格）。
 *   本文件的消费者全部按**回调风格**书写，所以 getHost() 必须优先返回 `chrome`，
 *   不能返回 `browser` —— 否则所有 `xxx(keys, cb)` 的回调永远不会被调用，
 *   表现为「设置读不到、下载拦不下来」这种全局性静默故障。
 *   等签名归一（Promise）之后，这里才允许切到 browser。
 */

function getHost() {
  try {
    // 顺序不能反：见文件头「Firefox 线的重要约束」
    if (typeof chrome !== 'undefined' && chrome) return chrome;
    if (typeof browser !== 'undefined' && browser) return browser;
  } catch (e) { /* 取不到宿主就返回空对象，调用方那里的 try/catch 会兜住 */ }
  return {};
}

const H = getHost();

// 全部是**同一对象引用**，不做二次包装：
//   包装会切断 lastError 的实时读取（它是一个每调用后瞬时可读的属性），
//   也会让事件对象（onMessage 等）失去 addListener 的原生语义。
export const runtime = H.runtime;
export const storage = H.storage;
export const tabs = H.tabs;
export const downloads = H.downloads;
export const alarms = H.alarms;
export const notifications = H.notifications;
export const webNavigation = H.webNavigation;
export const scripting = H.scripting;

/** 当前是否有某块能力（有些上下文里 chrome.storage.session 可能不存在）。 */
export function has(area) {
  return !!(H && H[area]);
}
