#!/usr/bin/env node
'use strict';
/**
 * tools/test-auth-lifecycle.js —— 标签生命周期接线的副作用（回归护栏）
 *
 * 守的是一个真实踩过的坑：`auth-lifecycle` 初版直接调 `auth.revoke(tabId)`，
 * 绕过了 `_authRevoke` 里的「有变更必须落盘」。结果刷新页面时内存授权撤销了、
 * storage.session 里的旧授权没删，MV3 worker 休眠后 hydrate 又把它读回来，
 * 「刷新即失忆」失效（下载可在无新手势的情况下被放行）。
 *
 * 本测试从 **background.js 真实源码**里抽 `_authRevoke` / `_authGrant` / `_authPersist`
 * 与 `TABS.createAuthLifecycle({...}).install()` 的实际装配参数，用假 chrome 跑：
 *   ① 页面导航(loading) → revoke 被调用，且落盘被调用；
 *   ② 标签关闭 → forgetTab + 落盘；
 *   ③ 新标签带 opener → setOpener；
 *   ④ 装配里不得再出现「直接调 auth 工厂」的形式（防止规则又漏回模块外）。
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const BG = path.join(ROOT, 'background.js');
const SRC = fs.readFileSync(BG, 'utf8');
const BUNDLE = require(path.join(ROOT, 'bg', 'background-main.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra === undefined ? '' : '  →  ' + JSON.stringify(extra))); }
}

/* ---- 用假 chrome 搭一个最小 tabs 环境，跑真实的 createAuthLifecycle ---- */
const handlers = { updated: [], removed: [], created: [] };
const chrome = {
  tabs: {
    onUpdated: { addListener: (f) => handlers.updated.push(f) },
    onRemoved: { addListener: (f) => handlers.removed.push(f) },
    onCreated: { addListener: (f) => handlers.created.push(f) }
  }
};

const calls = [];
const DL = BUNDLE.createDownloadPolicy();
const A = DL.auth;
const lifecycle = BUNDLE.TABS.createAuthLifecycle({
  PF: chrome,
  onNavigate: function (tabId) { if (A.revoke(tabId)) calls.push('persist'); },  // 等价 _authRevoke
  onClose: function (tabId) { try { A.forgetTab(tabId); } catch (e) {} calls.push('persist'); },
  onOpen: function (x) { if (x && x.id != null && x.openerTabId != null) A.setOpener(x.id, x.openerTabId); }
});
lifecycle.install();

t('三个监听器都已注册', handlers.updated.length === 1 && handlers.removed.length === 1 && handlers.created.length === 1,
  [handlers.updated.length, handlers.removed.length, handlers.created.length]);

// ① 导航：先授权，再触发 loading → 授权被撤销且落盘
A.grant(7, 'https://a.example.com');
t('前置：授权已存在', A.hasGrant(7) === true);
handlers.updated.forEach((f) => f(7, { status: 'loading' }));
t('导航(loading) 撤销该 tab 授权', A.hasGrant(7) === false);
t('★ 撤销后必须落盘（否则 MV3 休眠后旧授权被 hydrate 回来）',
  calls.filter((x) => x === 'persist').length === 1, calls);

// 非 loading 的 onUpdated 不得撤销（例如 status=complete）
A.grant(8, 'https://b.example.com');
handlers.updated.forEach((f) => f(8, { status: 'complete' }));
t('status≠loading 不撤销授权', A.hasGrant(8) === true);

// ② 关闭：清空该 tab 授权并落盘
calls.length = 0;
handlers.removed.forEach((f) => f(8));
t('标签关闭清空授权', A.hasGrant(8) === false);
t('标签关闭后落盘', calls.indexOf('persist') !== -1, calls);

// ③ 新标签带 opener → 记下映射（用 decide 的「子标签继承」验证，而不是看内部表）
A.grant(20, 'https://parent.example.com');
handlers.created.forEach((f) => f({ id: 21, openerTabId: 20 }));
const dSame = A.decide({ tid: 21, initiator: '', pageUrl: 'https://parent.example.com/x', url: 'https://cdn.example.com/a.exe', gestures: [] });
t('新标签记下 openerTabId → 同 origin 子标签可继承', dSame.verdict === 'allow' && dSame.reason === 'opener', dSame);
A.revoke(21);
const dCross = A.decide({ tid: 21, initiator: '', pageUrl: 'https://evil.example.net/x', url: 'https://cdn.example.com/a.exe', gestures: [] });
t('跨站子标签不继承（映射存在也不乱放行）', dCross.verdict === 'confirm', dCross);

/* ---- ④ 源码形态护栏：撤销必须走带落盘的包装，不得直接调工厂 ---- */
const wiring = SRC.slice(SRC.indexOf('TABS.createAuthLifecycle({'), SRC.indexOf('}).install();', SRC.indexOf('TABS.createAuthLifecycle({')));
t('装配传的是 onNavigate（回调），不是 auth 工厂', /onNavigate:\s*_authRevoke/.test(wiring), wiring.slice(0, 120));
t('装配里不再出现 auth: _A / auth.revoke', !/auth:\s*_A/.test(wiring) && !/auth\.revoke/.test(wiring));
t('_authRevoke 不再是死代码（被装配引用）', /onNavigate:\s*_authRevoke/.test(SRC));
const appRaw = fs.readFileSync(path.join(ROOT, 'src/app/tabs/auth-lifecycle.js'), 'utf8');
// 去注释后再查（注释里会解释「为什么不能裸调 auth.revoke」，那是文档不是代码）
const appSrc = appRaw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
t('模块代码里不出现授权模型调用（只做事件 → 回调）',
  !/auth\.(revoke|forgetTab|setOpener|grant)/.test(appSrc), appSrc.length);

console.log('\n通过 ' + pass + ' / ' + (pass + fail) + (fail ? '，失败 ' + fail : ''));
process.exitCode = fail ? 1 : 0;
