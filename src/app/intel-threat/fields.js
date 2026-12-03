/*
 * src/app/intel-threat/fields.js —— 情报源字段的「人话」映射（URLhaus / NetAPI 共用）
 *
 * 为什么在 app 层：这里的每个值都是**给人看的句子/标签**，按 ADR-1 不进领域层
 * （领域层零 CJK）。为什么单独一个文件：两个 provider 都要用它，
 * 它是本模块的共用小件（类似 ui/kit）—— 它不 import 任何 provider，删掉任一 provider 它不变。
 *
 * 上游返回的是英文机器值（malware_download / phishing …），直接展示对普通用户不可读。
 * 未收录的值**两侧都原样显示**：新增类型不会丢信息，也不会被误翻成半句中文。
 *
 * 语言由调用方注入的 t(zh, en) 决定（后台的 SFBG.t），本文件不读全局。
 */

// URLhaus 的 threat 标签
export const URLHAUS_THREAT_LABELS = {
  malware_download: '恶意软件下载',
  malware_upload: '恶意软件上传',
  malware: '恶意软件',
  malware_distribution: '恶意软件分发',
  phishing: '钓鱼站点',
  botnet_cc: '僵尸网络 C2',
  botnet: '僵尸网络',
  c2: 'C2 服务器',
  ransomware: '勒索软件',
  loader: '加载器',
  dropper: '释放器',
  exploit: '漏洞利用',
  'exploit kit': '漏洞利用套件',
  scam: '诈骗',
  spam: '垃圾邮件',
  ddos: 'DDoS 攻击源',
  'malicious url': '恶意网址'
};
// 英文名并行表 —— 键与上面一一对应（英文界面下「威胁类型」不能回落到中文标签）
export const URLHAUS_THREAT_LABELS_EN = {
  malware_download: 'Malware download',
  malware_upload: 'Malware upload',
  malware: 'Malware',
  malware_distribution: 'Malware distribution',
  phishing: 'Phishing',
  botnet_cc: 'Botnet C2',
  botnet: 'Botnet',
  c2: 'C2 server',
  ransomware: 'Ransomware',
  loader: 'Loader',
  dropper: 'Dropper',
  exploit: 'Exploit',
  'exploit kit': 'Exploit kit',
  scam: 'Scam',
  spam: 'Spam',
  ddos: 'DDoS source',
  'malicious url': 'Malicious URL'
};

/** @param {string} raw 上游 threat 机器值 @param {(zh:string,en:string)=>string} t */
export function urlhausThreatLabel(raw, t) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const k = s.toLowerCase();
  return t(URLHAUS_THREAT_LABELS[k] || s, URLHAUS_THREAT_LABELS_EN[k] || s);
}

// NetAPI 的 block_reason
export const NETAPI_REASON_LABELS = {
  phishing: '钓鱼',
  malware: '恶意软件',
  malware_distribution: '恶意软件分发',
  c2: '命令与控制服务器',
  botnet: '僵尸网络',
  ransomware: '勒索软件',
  exploit: '漏洞利用',
  spam: '垃圾邮件',
  scam: '诈骗',
  brute_force: '暴力破解',
  scanning: '扫描探测',
  compromised: '站点失陷'
};
// 英文名并行表（键与上面一一对应）
export const NETAPI_REASON_LABELS_EN = {
  phishing: 'Phishing',
  malware: 'Malware',
  malware_distribution: 'Malware distribution',
  c2: 'C2 server',
  botnet: 'Botnet',
  ransomware: 'Ransomware',
  exploit: 'Exploit',
  spam: 'Spam',
  scam: 'Scam',
  brute_force: 'Brute force',
  scanning: 'Scanning',
  compromised: 'Compromised site'
};

/** @param {string} raw 上游 block_reason @param {(zh:string,en:string)=>string} t */
export function netapiReasonLabel(raw, t) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const k = s.toLowerCase();
  return t(NETAPI_REASON_LABELS[k] || s, NETAPI_REASON_LABELS_EN[k] || s);
}
