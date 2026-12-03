// >>> handler: notify
/*
 * src/app/handlers/notify.js —— 「危险弹窗系统通知」一条消息（5.12 第二组搬运）
 *
 * 只做转交：正文（title/message）由内容脚本按界面语言生成，这里不组装、不翻译。
 *   若缺省则用兜底文案 —— 那是 NOTIFY.danger 的职责（5.4 已下沉 src/app/notify/desktop.js）。
 *
 * 本组**不回话**（原实现既没有 sendResponse 也没有 return true），
 *   msg-schema 里 async:false 与之对应；改这里必须同步改表，否则 test-msg-schema 会红。
 *
 * 端口注入：danger(payload) —— 本文件零 import。
 */
export function createNotifyHandler(p) {
  const danger = p.danger;

  return function handleNotifyMsg(msg) {
    if (!msg) return;
    if (msg.type === 'sf-notify') {
      danger({ title: msg.title, message: msg.message });
    }
  };
}
