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

const SRC = fs.readFileSync(path.join(__dirname, '..', 'content', 'content.js'), 'utf8');

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

// ---------- 1. 同源跳转端点不再被静态嗅探丢弃 ----------
t('push() 不再一律丢弃同注册域', SRC.indexOf('if (!reg || reg === pageReg) return;          // 同站交给「解析器跟随」那条路') === -1);
t('同注册域 + 端点特征词才放行', /if \(reg === pageReg && !\/\(\\\/go\\\/\|\\\/event/.test(SRC));
t('放行的端点特征包含 /go/ 与 type=', /\\\/go\\\/\|\\\/event[\s\S]{0,120}type=/.test(SRC));

// ---------- 2. 探测器机会只在真正发出后消耗 ----------
t('不再一进函数就置位', SRC.indexOf('    _resolverProbedOnce = true;\n') === -1);
t('只有 sent > 0 才置位', SRC.indexOf('if (sent > 0) _resolverProbedOnce = true;') !== -1);
t('零候选时留一条诊断日志', SRC.indexOf('[resolver] 无可用探测目标') !== -1);

// ---------- 3. 补扫时机 ----------
t('DOMContentLoaded 后重试探测器', /DOMContentLoaded[\s\S]{0,220}probeHiddenDownloadResolvers\(\)/.test(SRC));
t('load 后重试探测器', /addEventListener\('load'[\s\S]{0,220}probeHiddenDownloadResolvers\(\)/.test(SRC));
t('2.5s 补扫同时重试探测器', /setTimeout\(function \(\) \{ harvestPayloadTargets\(true\); probeHiddenDownloadResolvers\(\); \}, 2500\)/.test(SRC));

// ---------- 4. 内联脚本里的相对端点也要抠 ----------
t('扫描内联脚本里的相对跳转端点', SRC.indexOf('const reRel =') !== -1);
t('相对正则覆盖 /go|goto|jump|redirect|event', /reRel = \/\['"\]\(\\\/\(\?:go\|goto\|jump/.test(SRC));

// ---------- 5. 学习提示穿透去抖 ----------
t('showToast 支持 force', /function showToast\(msg, force\)/.test(SRC));
t('force 时跳过去抖', SRC.indexOf('if (!force && now - lastToastAt < 1500) return;') !== -1);
t('sf-resolver-hit 用 force', /已识别隐藏分发域名[\s\S]{0,80}已加入下载黑名单', true\)/.test(SRC));
t('sf-payload-learned 用 force', /（已加入下载黑名单）', true\)/.test(SRC));
t('sf-dl-learned 用 force', /（来自本次下载）', true\)/.test(SRC));

// ---------- 6. 后台仍然会先解码、再判同域 ----------
const BG = fs.readFileSync(path.join(__dirname, '..', 'background.js'), 'utf8');
t('learnPayloadHosts 里先解 token', /if \(_dlLooksRedirectEndpoint\(url\)\) \{\s*const _d = _dlDecodeRedirectTarget\(url, pageReg\);/.test(BG));
t('解码后仍判同注册域', BG.indexOf('嗅探：同注册域，非载荷') !== -1);

console.log('\n共 ' + (pass + fail) + ' 条，通过 ' + pass + '，失败 ' + fail);
process.exit(fail ? 1 : 0);
