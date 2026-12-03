/*
 * src/domain/discovery/ext-lists.js —— 扩展名表 / 链接分类的取值口（带兜底）
 *
 * 为什么还读 SF_IOCS（经 kernel/data-source.js）而不是直接 import src/data/**：
 *   原实现就是这样 —— 运行期拿到的是**同一个**数组对象，测试里改 SF_IOCS.EXEC_EXTENSIONS
 *   能立刻影响发现层。直接 import 会让特征库多打一份进本包（内存翻倍且两份不同步）。
 *   这是 1.2 数据下沉时给 analyzer 定下的同一条理由，发现层照抄，不为图省事另开一条通路。
 *
 * 兜底常量与原文件逐字一致；只在 SF_IOCS 不可用（Node 裸跑、加载顺序被打乱）时生效。
 */
import { DATA } from '../../kernel/data-source.js';

const FALLBACK_EXEC = ['exe', 'msi', 'scr', 'bat', 'cmd', 'com', 'pif', 'vbs', 'ps1', 'jar', 'lnk', 'cpl', 'wsf', 'hta', 'dll', 'sys'];
const FALLBACK_ARCHIVE = ['zip', 'rar', '7z', 'gz', 'tar', 'iso', 'img', 'tgz', 'bz2', 'xz', 'z', 'cab', 'arj', 'lzh', 'zst', 'apk'];
const FALLBACK_TXT = ['txt', 'text', 'log', 'csv'];
const FALLBACK_JSON = ['json'];
const FALLBACK_CLOUD = ['pan.baidu.com', 'aliyundrive.com', 'lanzou', 'quark.cn', '115.com', 'ctfile', 'cowtransfer', 'weiyun', '123pan'];

export function execExts() { return DATA.EXEC_EXTENSIONS || FALLBACK_EXEC; }
export function archiveExts() { return DATA.ARCHIVE_EXTENSIONS || FALLBACK_ARCHIVE; }
export function txtExts() { return DATA.TEXT_EXTENSIONS || FALLBACK_TXT; }
export function jsonExts() { return DATA.JSON_EXTENSIONS || FALLBACK_JSON; }

/** 兜底分类（与 iocs.classifyLink 逻辑一致），仅在 SF_IOCS 不可用时生效 */
function fallbackClassify(href) {
  if (!href || typeof href !== 'string') return 'other';
  const h = href.toLowerCase().split(/[?#]/)[0];
  for (const e of execExts()) if (h.endsWith('.' + e)) return 'exec';
  for (const e of archiveExts()) if (h.endsWith('.' + e)) return 'archive';
  for (const c of FALLBACK_CLOUD) if (h.indexOf(c) !== -1) return 'cloud';
  if (/download|down|\u4e0b\u8f7d/i.test(href)) return 'download';
  return 'other';
}

/** 链接分类：优先用 SF_IOCS.classifyLink（唯一实现），取不到才用本地兜底 */
export function classifyLink(href) {
  const fn = DATA.classifyLink;
  return typeof fn === 'function' ? fn(href) : fallbackClassify(href);
}

/** 把 classifyLink 结果映射为「是否下载链接」 */
export function isDownloadLink(href) {
  const c = classifyLink(href);
  return c === 'exec' || c === 'archive' || c === 'cloud' || c === 'download';
}
