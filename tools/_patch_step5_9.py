#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""
_patch_step5_9.py —— 5.9：ICP 核验 + 统计 两域外移（background.js 原位装配 + 同名薄壳）

背景：用户要求继续压 background.js，先搬 ICP 查询与统计。
原则（与前几轮一致）：
  · 旧实现不在本文件重复注释（备份目录保留完整原文），只在原位留「去哪了」的指路注释；
  · 函数名 / 调用形状不变 —— 未涉及的测试与调用方零改动；
  · 只替换两个代码块 + 两处小改，其余字节不动；CRLF 保持。

顺序很重要：先替换靠后的「统计」块，再替换靠前的「ICP」块 —— 行号才不会互相影响。
"""
import io, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, 'background.js')

with io.open(p, encoding='utf-8', newline='') as f:
    src = f.read()
lines = src.split('\n')          # CRLF 文件里除最后一行外每行以 '\r' 结尾


def block_lines(text):
    """把一段 CRLF 文本变成「可放进 lines 的元素列表」（每项带结尾 '\r'）"""
    parts = text.replace('\r\n', '\n').split('\n')
    while parts and parts[-1] == '':
        parts.pop()
    return [x + '\r' for x in parts]


# ---------- 1) 统计块：第 3841~3914 行 ----------
assert lines[3840].startswith('function updateStats('), lines[3840][:60]
assert lines[3913] == '}\r', repr(lines[3913])
assert lines[3911] == '    PF.storage.local.set({ stats });\r', repr(lines[3911])

STATS_BLOCK = '''// ===== 5.9：统计 —— 装配（记账规则在 domain，读写出口在 app）=====
// 三条规则（后台盖章时间 / 同标签 15s 去重 / 仅 danger 计数）的实现连同旧注释
// 完整保留在 .bak/20261202_0035_step5_9_icp_stats/background.js 第 3825-3914 行。
// 这里是本文件**唯一**读写 storage.local.stats 的地方：三处旧读改写（检测上报 /
// 页面级拦截计数 / 安装初始化）现在都走同一个工厂，默认值只出现一次。
const _stats = BG.STATS.createStatsStore({
  storage: PF.storage,
  now: function () { return Date.now(); },
  applyDetected: BG.STATS_PURE.applyDetected,
  bumpBlocks: BG.STATS_PURE.bumpBlocks
});
// 薄壳：函数名与签名不变（sf-detected 分支按这个名字调用，测试也按它取）
function updateStats(data, hostnameFromMsg, sender) { return _stats.record(data, hostnameFromMsg, sender); }
'''
lines[3840:3914] = block_lines(STATS_BLOCK)

# ---------- 2) ICP 块：第 2544~2787 行 ----------
assert lines[2543].startswith('const _icpCache = new Map();'), lines[2543][:60]
assert lines[2786] == '}\r', repr(lines[2786])
assert lines[2785] == '  return failed;\r', repr(lines[2785])

ICP_BLOCK = '''// ===== 5.9：ICP 核验 —— 装配（协议表在 domain；缓存 / 限流 / 对冲在 app）=====
// 三态契约与隐私口径见上方注释；旧实现（含每个源的坑与两次实测修正）
// 完整保留在 .bak/20261202_0035_step5_9_icp_stats/background.js 第 2530-2787 行。
// 这里只做接线：判定由 BG.ICP_PURE 提供，宿主能力逐个注入。
const _icp = BG.ICP.createIcpQuery({
  providers: BG.ICP_PURE.ICP_PROVIDERS,
  cache: BG.ICP.createIcpCache({
    now: function () { return Date.now(); },
    isFresh: BG.ICP_PURE.isFresh,
    evictionKey: BG.ICP_PURE.evictionKey,
    okTtl: BG.ICP_PURE.ICP_TTL_OK,
    failTtl: BG.ICP_PURE.ICP_TTL_FAIL,
    max: BG.ICP_PURE.ICP_CACHE_MAX
  }),
  limiter: BG.ICP.createIcpRateLimiter({
    now: function () { return Date.now(); },
    admit: BG.ICP_PURE.admit
  }),
  // fetch 从全局取（service worker 与测试桩都在这里）。不能写成 `fetch: fetch`：
  // tools/test-icp-query.js 是先跑完本文件顶层装配、随后才换桩的，直接取引用会把
  // 装配那一刻的 fetch 固定下来，后面的桩永远不生效。
  fetch: function (url, opt) { return fetch(url, opt); },
  setTimeout: setTimeout,
  clearTimeout: clearTimeout,
  createAbort: function () { return new AbortController(); }
});
// 薄壳：函数名与签名不变（sf-icp-verify 分支与 tools/test-icp-query.js 都按这个名字取）
function queryIcp(domain) { return _icp.query(domain); }
'''
lines[2543:2787] = block_lines(ICP_BLOCK)

out = '\n'.join(lines)

# ---------- 3) 两处旧读改写：改走统计域 ----------
old_block_count = '''    try {
      PF.storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function (r) {
        const stats = r.stats || { warnings: 0, blocks: 0, recent: [] };
        stats.blocks = (stats.blocks || 0) + 1;
        PF.storage.local.set({ stats });
      });
    } catch (e) {}'''.replace('\n', '\r\n')
new_block_count = '''    try { _stats.bumpBlocks(); } catch (e) {}'''.replace('\n', '\r\n')
assert out.count(old_block_count) == 1, out.count(old_block_count)
out = out.replace(old_block_count, new_block_count)

old_install = '''  PF.storage.local.get({ stats: { warnings: 0, blocks: 0, recent: [] } }, function (r) {
    if (!r.stats) PF.storage.local.set({ stats: { warnings: 0, blocks: 0, recent: [] } });
  });'''.replace('\n', '\r\n')
new_install = '''  _stats.ensure();   // 5.9：统计默认值只在 src/app/stats/store.js 出现一次'''.replace('\n', '\r\n')
assert out.count(old_install) == 1, out.count(old_install)
out = out.replace(old_install, new_install)

with io.open(p, 'w', encoding='utf-8', newline='') as f:
    f.write(out)

print('ok, background.js lines =', out.count('\n') + 1)
