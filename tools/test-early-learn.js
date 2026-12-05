// test-early-learn.js —— 「打开页面就学习」链路的回归用例（v1.16.17）
//
// 背景：Firefox 上长期只能「点一下才学到」，根因是两处静态链路被掐断：
//   ① 内容脚本 push() 里 `if (!reg || reg === pageReg) return;` —— 把同源跳转端点
//      /go/event?type=download&t=<token> 直接丢掉，后台的解码逻辑永远收不到；
//   ② probeHiddenDownloadResolvers() 一进来就 `_resolverProbedOnce = true;`，
//      哪怕 _blockedEls 为空（判危瞬间 / 按钮是 <button>）也把整页唯一的机会用掉。
// 本文件是源码不变量测试：确保这两条口子不再被堵回去，且学习提示能穿透 toast 去抖。
'use strict';

const fs = require('fs');
const path = require('path');

// 5.21：content.js 已是构建产物（esbuild 统一双引号 / 去空格 / 删注释），
//   源码不变量必须断言**源码** —— 断言产物等于让打包器决定断言的措辞。
const SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'content', 'main.js'), 'utf8');
// 5.26：两块实现已搬到 src/app/content/{observers,notices}/ —— 断言跟着实现走。
const PAYLOAD_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'observers', 'payload.js'), 'utf8');
const TOAST_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'notices', 'toast.js'), 'utf8');
const PROBE_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'observers', 'probe.js'), 'utf8');
// 5.27：收件箱搬到 src/app/content/inbox/ —— 「学习提示用 force 穿透去抖」的三条断言跟过去。
const INBOX_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'inbox', 'index.js'), 'utf8');
// 5.28：判危后的总闸（含四处补扫时机）搬到 src/app/content/lockdown/ —— 断言跟过去。
const LOCKDOWN_SRC = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'content', 'lockdown', 'index.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

// ---------- 1. 同源跳转端点不再被静态嗅探丢弃 ----------
t('push() 不再一律丢弃同注册域', SRC.indexOf('if (!reg || reg === pageReg) return;          // 同站交给「解析器跟随」那条路') === -1);
t('同注册域 + 端点特征词才放行', /if \(reg === pageReg && !\/\(\\\/go\\\/\|\\\/event/.test(PAYLOAD_SRC));
t('放行的端点特征包含 /go/ 与 type=', /\\\/go\\\/\|\\\/event[\s\S]{0,120}type=/.test(PAYLOAD_SRC));

// ---------- 2. 探测器机会只在真正发出后消耗 ----------
t('不再一进函数就置位（只认 used 标志）', PROBE_SRC.indexOf('if (sent > 0) used = true;') !== -1 && PROBE_SRC.indexOf('let used = false;') !== -1);
t('只有 sent > 0 才置位', PROBE_SRC.indexOf('if (sent > 0) used = true;') !== -1);
t('零候选时留一条诊断日志', PROBE_SRC.indexOf('[resolver] 无可用探测目标') !== -1);

// ---------- 3. 补扫时机 ----------
t('DOMContentLoaded 后重试探测器', /DOMContentLoaded[\s\S]{0,260}probeHiddenDownloadResolvers\(\)/.test(LOCKDOWN_SRC));
t('load 后重试探测器', /addEventListener\('load'[\s\S]{0,260}probeHiddenDownloadResolvers\(\)/.test(LOCKDOWN_SRC));
t('2.5s 补扫同时重试探测器', /setTimeout\(function \(\) \{ env\.harvestPayloadTargets\(true\); env\.probeHiddenDownloadResolvers\(\); \}, 2500\)/.test(LOCKDOWN_SRC));

// ---------- 4. 内联脚本里的相对端点也要抠 ----------
t('扫描内联脚本里的相对跳转端点', PAYLOAD_SRC.indexOf('const reRel =') !== -1);
t('相对正则覆盖 /go|goto|jump|redirect|event', /reRel = \/\['"\]\(\\\/\(\?:go\|goto\|jump/.test(PAYLOAD_SRC));

// ---------- 5. 学习提示穿透去抖 ----------
t('showToast 支持 force（薄壳保留同名同参）', /function showToast\(msg, force\)/.test(SRC) && /function show\(msg, force\)/.test(TOAST_SRC));
t('force 时跳过去抖', /if \(!force && t - lastAt < debounceMs\) return false;/.test(TOAST_SRC));
t('sf-resolver-hit 用 force', /已识别隐藏分发域名[\s\S]{0,80}已加入下载黑名单', true\)/.test(INBOX_SRC));
t('sf-payload-learned 用 force', /（已加入下载黑名单）', true\)/.test(INBOX_SRC));
t('sf-dl-learned 用 force', /（来自本次下载）', true\)/.test(INBOX_SRC));

// ---------- 6. 嗅探路径仍然会先解码、再判同域 ----------
// 5.8：learnPayloadHosts 已下沉到 src/app/dl-learn/sniff.js（端口注入的 looksRedirect / decodeTarget）
const SNIFF = fs.readFileSync(path.join(__dirname, '..', 'src', 'app', 'dl-learn', 'sniff.js'), 'utf8');
t('learnPayloadHosts 里先解 token',
  /if \(p\.looksRedirect\(url\)\) \{\s*const d = p\.decodeTarget\(url, pageReg\);/.test(SNIFF));
t('解码后仍判同注册域', SNIFF.indexOf('嗅探：同注册域，非载荷') !== -1);

console.log('\n共 ' + (pass + fail) + ' 条，通过 ' + pass + '，失败 ' + fail);
process.exit(fail ? 1 : 0);
