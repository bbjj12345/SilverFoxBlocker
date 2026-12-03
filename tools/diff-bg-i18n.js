#!/usr/bin/env node
'use strict';
/**
 * tools/diff-bg-i18n.js —— 后台语言层的迁移验证（5.17 搬迁 → 5.29 代号归一后的版本）
 *
 * 这个模块只有 30 行，但它决定「通知 / 情报横幅说中文还是英文」。
 * 5.29 之前它验证的是「与旧实现逐字一致」；5.29 把语言代号从 zh/en 归一为
 * zh_CN/en_US，**语义没变、字面值变了**，所以比较方式也跟着变：
 *
 *   ① 语义等价：同一串存储事件下，两侧「是不是英文」与 t() 的输出必须一致
 *      （用 isEnglish 的口径比，不比代号字面值）；
 *   ② 有意变更（单独断言，写明理由）：
 *      · 代号是 zh_CN / en_US，不再是 zh / en；
 *      · 归一放宽：EN / en-US / zh-CN 现在能识别（旧实现一律当中文）——
 *        用户的系统语言或旧配置里本来就有这些写法，静默当中文是 bug 不是特性；
 *      · 读到旧代号时**写回**新代号（幂等，只写一次）。
 *   ③ 不变的三条老约束：
 *      · 只认 sync 区域的 uiLang 键（改颜色不该动语言）；
 *      · 读取是异步的，读完之前保持默认语言；
 *      · 存储缺失 / 端口缺失时都不抛。
 *
 * 做法：旧侧把 .bak 里的 background-i18n.js 整段原文放进 vm 跑（self.SFBG），
 *   新侧用 bundle 导出的 createBgI18n，端口注入同一组假 storage。
 *
 * 用法：node tools/diff-bg-i18n.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const OLD_SRC = fs.readFileSync(
  path.join(ROOT, '.bak', '20261202_2238_step5_17_themefix_i18nbundle', 'background-i18n.js'), 'utf8');
const BG = require(path.join(ROOT, 'bg', 'background-main.js'));
const LANG = require(path.join(ROOT, 'src', 'i18n', 'lang.js'));

let pass = 0, fail = 0;
function t(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? '  → ' + extra : '')); }
}
const j = (x) => JSON.stringify(x);

/* ---------------------------------------------------------------- 假存储 */

function makeEnv(opt) {
  const env = { getCalls: 0, sets: [], changed: null };
  const sync = {
    get: function (key, cb) {
      env.getCalls++;
      env.getKey = key;
      cb(opt.initial);
    },
    set: function (obj, cb) {
      env.sets.push(obj);
      if (typeof cb === 'function') cb();
    }
  };
  const onChanged = { addListener: function (fn) { env.changed = fn; } };
  env.chrome = {
    storage: { sync: sync, onChanged: opt.withOnChanged === false ? undefined : onChanged }
  };
  env.sync = sync;
  env.onChanged = onChanged;
  return env;
}

/** 旧实现：整段原文进 vm，取 self.SFBG */
function loadOld(env, opt) {
  const sb = { console: console };
  sb.self = sb;
  if (opt.withChrome !== false) sb.chrome = env.chrome;
  vm.createContext(sb);
  vm.runInContext(OLD_SRC, sb, { filename: 'background-i18n.js(旧)' });
  if (!sb.SFBG) throw new Error('旧实现没有挂 self.SFBG');
  return sb.SFBG;
}

/** 新实现：bundle 导出的工厂，端口注入 */
function loadNew(env, opt) {
  if (opt.withChrome === false) return BG.createBgI18n({});
  return BG.createBgI18n({
    storage: env.sync,
    onChanged: opt.withOnChanged === false ? undefined : env.onChanged
  });
}

/**
 * 语义探针：不比代号字面值，比「是否英文 + t() 输出」。
 * 5.29 的变更正是「值变、语义不变」，用这个口径比较才有意义。
 */
function probe(api) {
  return {
    en: LANG.isEnglish(api.lang),
    tZh: api.t('中文', 'English'),
    tEmpty: api.t('只中文', '')
  };
}

function both(name, opt, extraProbe) {
  let a, b, ea = null, eb = null;
  try { a = probe(loadOld(makeEnv(opt), opt)); } catch (e) { ea = e; }
  try { b = probe(loadNew(makeEnv(opt), opt)); } catch (e) { eb = e; }
  let same = !ea && !eb && j(a) === j(b);
  if (same && extraProbe) same = extraProbe(b);
  t(name, same,
    '旧=' + (ea ? 'THREW ' + ea.message : j(a)) + ' 新=' + (eb ? 'THREW ' + eb.message : j(b)));
}

/* ---------------------------------------------------------------- 1. 语义等价（迁移前后不变） */

console.log('1) 语义等价（迁移前后不变）');
both('uiLang=en → 英文（语义与旧实现一致）', { initial: { uiLang: 'en' } });
both('uiLang=zh → 中文（语义与旧实现一致）', { initial: { uiLang: 'zh' } });
/* 新代号在旧实现里「不认识」（只认严格小写 en/zh），所以这两条不放进语义等价段：
   en_US / zh_CN 是新能力的输入，见下面第 2 段「有意变更」。 */
both('空对象 → 中文（缺键按默认语言）', { initial: {} });
both('undefined → 中文（回调没带值也不崩）', { initial: undefined });
both('垃圾值（数字）→ 中文，且不抛', { initial: { uiLang: 1 } });
both('storage 缺失（没有 chrome）→ 默认语言、不抛', { initial: {}, withChrome: false });
both('有 sync、无 onChanged → 不抛、语言照常读出', { initial: { uiLang: 'en' }, withOnChanged: false });

/* ---------------------------------------------------------------- 2. 有意变更（5.29） */

console.log('\n2) 5.29 的有意变更（值变了，语义不变）');
{
  const api = loadNew(makeEnv({ initial: { uiLang: 'en' } }), {});
  t('代号是 en_US，不再是 en', api.lang === 'en_US', api.lang);
  t('isEnglish 判定仍为真', LANG.isEnglish(api.lang));
}
{
  const api = loadNew(makeEnv({ initial: { uiLang: 'zh' } }), {});
  t('代号是 zh_CN，不再是 zh', api.lang === 'zh_CN', api.lang);
}
{
  /* 新代号作为输入：旧实现只认严格小写 en/zh，读到 en_US 会当成中文（这是要修的 bug） */
  const a1 = loadNew(makeEnv({ initial: { uiLang: 'en_US' } }), {});
  const a2 = loadNew(makeEnv({ initial: { uiLang: 'zh_CN' } }), {});
  const o1 = loadOld(makeEnv({ initial: { uiLang: 'en_US' } }), {});
  t('新代号 en_US / zh_CN 被正确识别（旧实现会当中文）',
    LANG.isEnglish(a1.lang) && !LANG.isEnglish(a2.lang) && !LANG.isEnglish(o1.lang),
    '旧=en_US→' + o1.lang + ' 新=en_US→' + a1.lang + ' / zh_CN→' + a2.lang);
}
{
  /* 归一放宽：旧实现只认严格小写 'en'，现在认常见写法 —— 这是修 bug，不是放松 */
  const cases = [
    ['EN', true], ['en-US', true], ['EN_us', true], ['en_US', true],
    ['zh-CN', false], ['ZH', false], ['', false], ['  en  ', true]
  ];
  let ok = true, bad = [];
  for (const c of cases) {
    const api = loadNew(makeEnv({ initial: { uiLang: c[0] } }), {});
    if (LANG.isEnglish(api.lang) !== c[1]) { ok = false; bad.push(c[0] + '→' + api.lang); }
  }
  t('归一放宽：EN / en-US / EN_us / " en " 都识别为英文（旧实现静默当中文）', ok, bad.join(', '));
  t('归一不放宽过头：zh-CN / ZH / 空串仍是中文', LANG.normalizeLang('zh-CN') === 'zh_CN'
    && LANG.normalizeLang('ZH') === 'zh_CN' && LANG.normalizeLang('') === 'zh_CN');
}

/* ---------------------------------------------------------------- 3. 旧代号迁移（写回） */

console.log('\n3) 旧代号迁移写回（幂等，只写一次）');
{
  const env = makeEnv({ initial: { uiLang: 'en' } });
  loadNew(env, {});
  t('读到 en → 写回 {uiLang:"en_US"}', env.sets.length === 1 && env.sets[0].uiLang === 'en_US', j(env.sets));

  const env2 = makeEnv({ initial: { uiLang: 'en_US' } });
  loadNew(env2, {});
  t('读到 en_US → 不写回（幂等）', env2.sets.length === 0, j(env2.sets));

  const env3 = makeEnv({ initial: {} });
  loadNew(env3, {});
  t('没有 uiLang 键 → 不写回（不凭空造值）', env3.sets.length === 0, j(env3.sets));

  const env4 = makeEnv({ initial: { uiLang: 'zh' } });
  const api4 = loadNew(env4, {});
  t('读到 zh → 写回 {uiLang:"zh_CN"}', env4.sets.length === 1 && env4.sets[0].uiLang === 'zh_CN', j(env4.sets));
  env4.changed({ uiLang: { newValue: 'zh_CN' } }, 'sync');
  t('写回触发的 onChanged 不再写第二次', env4.sets.length === 1, j(env4.sets));
  t('迁移后语言仍是中文', !LANG.isEnglish(api4.lang) && api4.lang === 'zh_CN', api4.lang);
}
{
  /* 旧实现不写回：这是 5.29 新增的行为，单独钉住 */
  const env = makeEnv({ initial: { uiLang: 'en' } });
  loadOld(env, {});
  t('旧实现不写回（迁移是新行为，不是回归）', env.sets.length === 0, j(env.sets));
}

/* ---------------------------------------------------------------- 4. 键名与时序 */

console.log('\n4) 键名与时序');
{
  const oEnv = makeEnv({ initial: {} });
  const oApi = loadOld(oEnv, {});
  const nEnv = makeEnv({ initial: {} });
  const nApi = loadNew(nEnv, {});
  t('读取用的键名都是 uiLang', oEnv.getKey === 'uiLang' && nEnv.getKey === 'uiLang',
    '旧=' + j(oEnv.getKey) + ' 新=' + j(nEnv.getKey));
  t('读完之前保持默认语言（不是 undefined / 空串）',
    oApi.lang === 'zh' && nApi.lang === 'zh_CN', '旧=' + oApi.lang + ' 新=' + nApi.lang);
}

/* ---------------------------------------------------------------- 5. 变更跟随（只认 sync.uiLang） */

console.log('\n5) 变更跟随');
{
  const oEnv = makeEnv({ initial: {} });
  const oApi = loadOld(oEnv, {});
  const nEnv = makeEnv({ initial: {} });
  const nApi = loadNew(nEnv, {});

  const step = (ch, area) => {
    oEnv.changed(ch, area);
    nEnv.changed(ch, area);
    return { oldEn: LANG.isEnglish(oApi.lang), newEn: LANG.isEnglish(nApi.lang), newLang: nApi.lang };
  };

  let r = step({ uiLang: { newValue: 'en' } }, 'sync');
  t('sync.uiLang → en：两侧同时转英文', r.oldEn && r.newEn && r.newLang === 'en_US', j(r));

  r = step({ uiLang: { newValue: 'zh' } }, 'sync');
  t('sync.uiLang → zh：两侧同时转回中文', !r.oldEn && !r.newEn && r.newLang === 'zh_CN', j(r));

  r = step({ uiLang: { newValue: 'en' } }, 'local');
  t('local 区域的 uiLang 被忽略（只认 sync）', !r.oldEn && !r.newEn, j(r));

  r = step({ colorMode: { newValue: 'light' } }, 'sync');
  t('sync 里其它键被忽略（改颜色不该动语言）', !r.oldEn && !r.newEn, j(r));

  r = step({ uiLang: {} }, 'sync');
  t('newValue 缺失（键被删除）→ 回到默认语言且不抛', !r.oldEn && !r.newEn, j(r));

  r = step(null, 'sync');
  t('changes 为 null 时直接返回、不抛', !r.oldEn && !r.newEn, j(r));

  r = step({ uiLang: { newValue: 'en' } }, 'sync');
  t('恢复 en（前面几次异常没有破坏监听器）', r.oldEn && r.newEn && r.newLang === 'en_US', j(r));
}

/* ---------------------------------------------------------------- 6. 归一函数本身（单一真源） */

console.log('\n6) 归一函数（src/i18n/lang.js，唯一实现）');
{
  const cases = [
    ['zh_CN', 'zh_CN'], ['zh', 'zh_CN'], ['zh-CN', 'zh_CN'], ['zh_cn', 'zh_CN'],
    ['en_US', 'en_US'], ['en', 'en_US'], ['en-US', 'en_US'], ['EN_us', 'en_US'],
    [null, 'zh_CN'], [undefined, 'zh_CN'], ['', 'zh_CN'], ['fr', 'zh_CN'], [1, 'zh_CN']
  ];
  const bad = cases.filter((c) => LANG.normalizeLang(c[0]) !== c[1]);
  t('normalizeLang 的 13 组输入全部落到位', bad.length === 0,
    bad.map((c) => j(c[0]) + '→' + LANG.normalizeLang(c[0]) + '(期望 ' + c[1] + ')').join(' | '));
  t('isLegacyLang 只认 zh / en（新代号不算旧值）',
    LANG.isLegacyLang('zh') && LANG.isLegacyLang('en')
    && !LANG.isLegacyLang('zh_CN') && !LANG.isLegacyLang('en_US') && !LANG.isLegacyLang(''));
  t('DEFAULT_LANG 与 LANG_ZH 一致（默认语言是中文）',
    LANG.DEFAULT_LANG === 'zh_CN' && LANG.LANG_ZH === 'zh_CN');
}

console.log('\n结果：' + pass + ' 通过 / ' + fail + ' 失败');
process.exit(fail ? 1 : 0);
