#!/usr/bin/env node
'use strict';
/**
 * tools/run-baseline.js —— 基线跑测与回归比对（P0 第 0.2 步）
 *
 * 作用：
 *   1) 顺序跑 tools/test-*.js，记录每个测试的退出码 / 耗时 / 失败摘要
 *   2) 记录工作树全部文件的 sha256（排除 .git/.bak/node_modules/dist），作为"判定不变"的对照物
 *   3) 与 docs/baseline-<date>.json 比对：新增失败 -> 退出码 1；knownRed 转绿 -> 提示可以销账
 *
 * 用法：
 *   node tools/run-baseline.js            # 跑测并与基线比对
 *   node tools/run-baseline.js --record   # 跑测并（重新）写基线文件
 *   node tools/run-baseline.js --quiet    # 只打印结论
 *
 * 约定：knownRed 是本阶段"预期失败"的测试（P0 期只有 test-arch.js，
 * 它当前红是因为存量代码确实违反边界规则，见 arch-map.json 的 greenAt）。
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const BASELINE_FILE = path.join(DOCS, 'baseline-20261201.json');
const ARGV = process.argv.slice(2);
const RECORD = ARGV.includes('--record');
const QUIET = ARGV.includes('--quiet');

const KNOWN_RED = {
  'tools/test-arch.js': 'P0 期望红：存量代码违反 R-1/R-2a/R-2b/R-7（见 arch-map.json greenAt），P1 起逐条转绿'
};

// 5.16：Release 是打包产物（每次 build_release 都重写 zip，字节必然不同），
//   不忽略的话「文件变动」永远在变，基线就失去「有没有人偷偷改源码」的意义。
const IGNORE_DIRS = new Set(['.git', '.bak', 'node_modules', 'dist', 'build', 'Release', '.workbuddy']);

/* ---------------------------------------------------------------- 收集文件 */

function hashFiles(dir, relPrefix, acc) {
  for (const name of fs.readdirSync(dir)) {
    const abs = path.join(dir, name);
    const rel = relPrefix ? `${relPrefix}/${name}` : name;
    const st = fs.statSync(abs);
    if (st.isDirectory()) {
      if (IGNORE_DIRS.has(name)) continue;
      hashFiles(abs, rel, acc);
    } else {
      // 基线文件自身不入清单，否则每次记录都会把"自己"算成一次变更
      if (/^docs\/baseline-.*\.json$/.test(rel)) continue;
      acc[rel] = crypto.createHash('sha256').update(fs.readFileSync(abs)).digest('hex');
    }
  }
  return acc;
}

/* ---------------------------------------------------------------- 跑测试 */

/** 除测试外的附加门禁（不带 test- 前缀，但必须一起跑） */
const GATES = [
  { file: 'tools/check-imports.js', why: '拆分后模块不得漏 import（漏了只在运行期 ReferenceError）' },
  { file: 'tools/diff-analyzer.js', why: '拆分前后判定逐字节一致（依赖 .bak 基线，P4 后可退休）' },
  // 2026-12-06：diff-iocs 退役（比的是 12-01 下沉前原件，任何合法数据增补都会红，且分不清手改产物）。
  //   取而代之的是「产物 == 从 src 重新构建」的同源检查：逻辑在 build/build.mjs --check，
  //   门禁本体是 tools/test-build-sync.js（test- 前缀，listTests 自动收录，这里只挂说明）。
  { file: 'tools/test-brand-tuba.js', why: '图吧工具箱（tbtool.cn）仿冒域覆盖（2026-12-14）：tbtool/tubagongju/tbgjx 三写法 + tuba 词根限定词规则、裸 tuba 与土巴兔不误伤、同 SLD 抢注不再豁免、被拦后引导到官网' },
  { file: 'tools/test-exception-scope.js', why: '云端例外的粒度（2026-12-14）：显式 www 只放行该主机（不派生主域/子域），黑名单 *.x.com 拦整族与逐台放行可同时成立；另锁 isKnownBad 认例外（旧实现 analyze 100/danger 与页面级放行互相矛盾）' },
  { file: 'tools/test-download-asset.js', why: '低危静态资源豁免 + 非高危诊断（2026-12-15）：isLowRiskAsset 文件名优先/exe 伪装 mime 不放过、assetSave 先于分析期、高危不受影响、save-probe 跳过高危+同 URL 60s 节流+上限 20' },
  { file: 'tools/test-cloud-version.js', why: '云端名单版本/拒旧（2026-12-16）：分发日期识别（version/at/响应头）、加密镜像旧日期拒绝、X-Data-Stale 拒绝、设置页与后台 meta 记录与显示名单日期' },
  { file: 'tools/test-build-sync.js', why: '产物与源码同源（12 个 esbuild 产物逐字节 == build(src)；抓手改产物与「改了源码忘重建」，并验证检查本身只读 + 反向用例）' },
  { file: 'tools/diff-resolver.js', why: '下载发现层迁移前后资源图逐字段一致（13 项：图 / fetch 序列 / 短标签 / 预算边界 / API 探针）' },
  { file: 'tools/diff-liststore.js', why: '名单存储迁移前后行为一致（13 项：返回值 + 存储调用序列，覆盖回落/迁移/镜像/超限/失败回滚）' },
  { file: 'tools/diff-collect.js', why: '采集层迁移前后三份输出逐字段一致（19 项：PageFacts / 指标 / ICP + SPA 残留框架时序）' },
  { file: 'tools/diff-render.js', why: '渲染层迁移前后 HTML 逐字节一致（22 项：4 个视图 × 中文/契约/英文/词条完整性）' },
  { file: 'tools/diff-downloadpolicy.js', why: '4.2 手势/授权/每站首次确认迁移前后逐项一致（13 项：从 .bak 原文抽取旧实现跑同一组时序）' },
  { file: 'tools/diff-autoupdate.js', why: '5.3 自动更新域迁移前后逐项一致（50 项：纯函数逐字节 + check/cloud 编排返回值与副作用序列）' },
  { file: 'tools/diff-analysis-gate.js', why: '补 4.2/5.4 闸门状态机迁移前后一致（16 项：8 函数从 .bak 原文抽旧实现，同一组状态序列比对状态快照+副作用）' },
  { file: 'tools/diff-normcorrect.js', why: '官网映射归一迁到领域层前后一致（16 项：旧 _autoNormCorrect 从 .bak 原文抽，同一 normalizeSites 桩跑 14 组输入）' },
  { file: 'tools/test-auth-lifecycle.js', why: '标签生命周期接线回归（13 项：撤销授权必须落盘 / 关闭清空 / opener 继承 / 模块不直调授权模型）' },
  { file: 'tools/test-alarm-registry.js', why: '闹钟域（28 项：分派语义 / 幂等不重建 → OpenPhish 日更缺陷回归 / 名字与接线结构护栏）' },
  { file: 'tools/test-notify-router.js', why: '通知域（29 项：desktop 造通知 / actions 解码 / router 前缀路由 / 单监听器与单前缀护栏）' },
  { file: 'tools/diff-notify.js', why: '通知域迁移前后逐项一致（32 项：旧创建/按钮块从 .bak 原文抽，同一组用例比对 id、全字段与副作用序列）' },
  { file: 'tools/diff-intel-sources.js', why: '5.5 情报源域迁移前后逐项一致（40 项：旧实现整段从 .bak 原文执行，比对返回值/落盘/位图逐字节/广播/命中）' },
  { file: 'tools/diff-dl-learn.js', why: '5.8 自动学习下载黑名单迁移前后逐项一致（119 项：旧实现整段从 .bak 执行，比纯函数/学习分支/嗅探/查询/设置页操作，含 prune 与日志序列）' },
  { file: 'tools/test-hold-expire.js', why: '暂停待确认 30 秒到期自动取消（40 项：期限记录 / 复查三分支 / 计数 / 暂停成功才记期限 / 页面到点发消息 / 闹钟兜底 / schema 登记）' },
  { file: 'tools/test-dl-actions-e2e.js', why: '5.7 拦截动作端到端（81 项：两侧都用真实代码 —— 新侧直接抽 background.js 的 _dlActions 装配块，比真实消息形状/宿主调用，补掉差分里 notify 用替身的盲区）' },
  { file: 'tools/diff-download-actions.js', why: '5.7 拦截动作迁移前后逐项一致（166 项：原语比宿主调用序列，出口比编排序列；旧实现从 .bak 原文按行号切出）' },
  { file: 'tools/diff-download-guard.js', why: '5.6 拦截决策迁移前后逐项一致（85 项：旧 checkAutoDownload 与主链判定段从 .bak 原文抽取，喂同一组事实桩比对「返回值 + 动作序列 + 参数」，另含非空护栏）' },
  { file: 'tools/diff-alarm-handlers.js', why: '闹钟处理器迁移前后一致（20 项：旧监听器从 .bak 原文抽，13 组设置/失败场景比对副作用日志）' },
  { file: 'tools/diff-stats.js', why: '5.9 统计域迁移前后逐项一致（19 项：旧 updateStats 从 .bak 原文按行切出，同一串上报事件比对 stats 全文 + 落盘次数 + 非空护栏）' },
  { file: 'tools/diff-icp.js', why: '5.9 ICP 核验域迁移前后逐项一致（29 项：旧查询整段从 .bak 执行，13 组接口应答比对结论 + 请求序列 + 三种发送形态护栏）' },
  { file: 'tools/diff-tabstate.js', why: '5.10 会话状态域迁移前后逐项一致（74 项：六种状态转移的旧回调体从 .bak 原文切出，比产物全文与写盘判定；另比 isTainted/markTainted/sourceHostOf、8 步演化、放行镜像语义）' },
  { file: 'tools/diff-rdap.js', why: '5.10 域名年龄迁移前后逐项一致（36 项：旧 queryDomainAge 整段从 .bak 执行，10 组应答 + 缓存 null/有值/TTL 过期）' },
  { file: 'tools/diff-settings.js', why: '5.11 设置域迁移前后逐项一致（45 项：旧 getSettings 与 onChanged 监听器整段从 .bak 执行，比合并深度/缓存写入时机/失效判据宽度/安装补默认值）' },
  { file: 'tools/diff-msg-handlers.js', why: '5.12 消息处理组搬运（第 1 组 dl-blacklist，36 项：旧四段 if 从 .bak 原文切出，比返回值/回话形状/store 入参）' },
  { file: 'tools/diff-msg-handlers-2.js', why: '5.12 其余八组消息分支搬运（158 项：旧 legacy 长链与 auto-update 注册各从 .bak 原文切出，同一组桩两侧跑，比端口调用序列 + 回话 + 返回值）' },
  { file: 'tools/diff-return-tab.js', why: '5.13 返回来源页域搬运（24 项：旧五个自由函数从 .bak 整段切出，比 session 内容 + 宿主调用序列 + 回话，覆盖 no-tab/no-origin/origin-gone/正常/无 windows）' },
  { file: 'tools/diff-net.js', why: '5.13 主机名归一搬运（59 项：旧 parseHost/WWW_RE/_regDomain 从 .bak 切出，25 组主机名 + 9 组 URL 逐项比注册域/去 www/主机名）' },
  { file: 'tools/test-download-intake.js', why: '5.14 拦截决策输入表守护（12 项：表键集合 === 采集产物键集合、领域层读到的字段全在表内且没有表外字段、来源 URL 只算一次）' },
  { file: 'tools/diff-on-created.js', why: '5.14 拦截主流程搬运（66 项：旧 onCreated 整段从 .bak 切出执行，14 道闸逐条造用例，比端口调用序列 + 最终状态）' },
  { file: 'tools/diff-bg-i18n.js', why: '5.17 后台语言层并入 bundle + 5.29 代号归一（32 项：旧 background-i18n.js 整段从 .bak 原文进 vm 跑，比对语言归一严格性 / 只认 sync.uiLang / 异步首帧中文 / 缺端口不崩 / t() 语义）' },
  { file: 'tools/test-content-build.js', why: '5.21 内容脚本产物守护（13 项：按 build.mjs 同参数重建后与磁盘逐字节相同 / 产物横幅与 IIFE 形态 / 源码只 import platform+app 且无裸宿主调用）' },
  { file: 'tools/diff-notices-observers.js', why: '5.26 弹窗族 + 观察器族外移（59 项：五段旧实现从 .bak 切出进 vm，比 toast 去抖/force/复用节点、放行提示的 3 秒去重与倒计时、暂停询问条两种文案分支与消息体逐字段、探测的同注册域+特征词+上限与机会消耗、载荷嗅探的节流/同域闸/meta refresh/内联相对端点）' },
  { file: 'tools/diff-content-rest.js', why: '5.25 内容侧剩下四块（59 项：六段旧实现从 .bak 切出进 vm，比云端名单注入的注册顺序与版本号/幂等/作废、版本自查的前台后台与 3 秒节流、路由的纯锚点与 220-900ms 窗口与 cancel、语言切换的四道门、硬钩子的 window.open/a.click/location/点击捕获；含「实现只有一份」反向护栏）' },
  { file: 'tools/diff-blocklist.js', why: '5.24 黑名单写入 + 域名级联动外移（44 项：旧两段从 .bak 切出进 vm，比一次性迁移/误伤名单剔除/祖先链连坐/清除落盘/第三方域收集/写入去重；另固化 regDomainOf 合并后 18 组输入等价）' },
  { file: 'tools/diff-dl-entry.js', why: '5.23 下载入口识别与禁用外移（69 项：旧段从 .bak 切出进 vm，比识别 12×3 种开关 / 地址提取四条路径 / 灰化的标记样式断触发记账 / 恢复清账 / 点击拦截开关）' },
  { file: 'tools/diff-intel-banner.js', why: '5.22 威胁情报横幅三件套外移（46 项：旧段从 .bak 产物切出进 vm，比容器/排序/定位 top+important/去重/关闭回收/五份名单文案/云端更新倒计时与顺延与忽略）' },
  { file: 'tools/diff-gesture.js', why: '5.21 手势信标外移（26 项：旧实现从 .bak 切出执行，12 组 DOM 事件的 payload 逐字段比 + 三个监听/节流/isTrusted + 实现只有一份）' },
  { file: 'tools/diff-rescue.js', why: '5.20 急救工具直链域搬迁（22 项：旧 215 行从 .bak 切出执行，360 文件名三写法 / bu-data 分段解包 / 64 位选最新 / 火绒二分 / 兜底下载参数逐字段比）' },
  { file: 'tools/shell-map.js', args: ['--check'], label: 'tools/shell-map.js [--check]', why: '5.19 薄壳守护（4 项：函数体只有一条 return / 后装配对象不得提成顶层别名（TDZ）/ 无壳转发壳 / docs/shell-map.md 与代码同步）' },
  { file: 'tools/diff-intel-threat.js', why: '5.18 威胁情报 provider 域搬迁（46 项：旧 690 行整段从 .bak 原文切出执行，四源 × 十几个早退分支逐字段比对返回对象，中英双语各跑一遍）' },
  { file: 'tools/test-score-semantics.js', why: '分数/等级/理由三者一致（2026-12-14）：组合升级同步抬到危险线、结论回退时升级理由随等级一起撤掉并补「等级保持稳定」、权重的唯一语义是「上限」按比例缩放、假冒官方话术文案写明 1 处 +4 最多 +16' },
  { file: 'tools/test-ui-esm.js', why: '5.16 UI 层 ESM 迁移守护（44 项：三个页面脚本按真实模块图打包一遍，锁 import/导出/副作用导入，并用最小假 DOM 验明暗控制器**自启动行为**：默认项点亮、点击切换、点语言按钮不误伤）' },
  { file: 'tools/diff-lockdown.js', why: '5.28 判危后「页面总闸」外移（29 项：旧 113 行从 .bak 原文切出进 vm，比 engage 端口调用序列/四条拦截监听与 capture/window.open 两判据/a.click 七条分支（放行·刚点过·非导航·判危弹窗·已有浮层不重弹·分析中·safe 放行）/表单 submit 两条/观察器注入节点与放行后不动/重复 engage 只装一个/判定调用时求值/发现器四次补扫与 2500·6000 定时器）' },
  { file: 'tools/diff-foxapi.js', why: '5.28 银狐云端名单（FoxAPI）查询编排外移（48 项：旧 84 行从 .bak 原文切出进 vm，12 组响应比返回值 + 请求序列；开关/Key/密文解密/无加密能力、缓存命中与 TTL、失败不缓存、500 条上限淘汰、串行限流 1000ms 到点前不发、领域层 domain 归一六组边界、实现里无裸 fetch/Date.now）' },
  { file: 'tools/test-dl-dialogs.js', why: '5.31 两个「下载被拦」弹窗外移（23 项：jsdom 真点按钮 —— 保底条撤除/同 id 不重复/页面级拦截记一次而 fromBackground 不记/先发 sf-allow-download 拿到回执再重放点击/resumed 时不重放（否则下两份）/无入口用 <a download>/既无入口也无 URL 时如实提示/sendMessage 不可用直接重放/下载器弹窗放行与不记数/字体模式透传）' },
  { file: 'tools/test-verdict-render.js', why: '5.31 切语言「画哪个视图」（13 项：danger/warn/safe × 已放行/已确认继续/已撤销/未分析/已停用 的矩阵，含「已放行优先级最高」；另验 narrate 的 @pick 中英取值与缺 en 退空串）' },
  { file: 'tools/test-lang-rerender.js', why: '5.31 切语言改为 render(lastResult) 的接线（20 项：rebuild 指向 rerenderForLang、重画里没有任何 run/analyze 调用（剥注释后匹配）、走 VERDICT_RENDER 并先清 UI、情报横幅按缓存重画、依据从 rawReasons 重述、旧路径已注释无活跃调用、稳定化护栏不再往已叙述的 reasons 里塞对象）' },
  { file: 'tools/test-notices-rerender.js', why: '5.32 页面轻提示随语言重画（31 项：jsdom + 假时钟 —— 中→英整条零汉字、倒计时不重置（过 3 秒重画仍是 7 秒）、不叠罗汉、点过「知道了」/「保持拦截」后不复活、到点后不重画、两条同时在场一起换、toast 不参与、rerenderForLang 里排在早退之前）' },
  { file: 'tools/test-options-split.js', why: '5.32 设置页按分区分拆守护（50 项：八个分区模块存在且只导出工厂、兄弟模块互不 import、不裸摸宿主/不 import platform、ui/kit 不得反向依赖分区且外壳不得硬编码状态行配色、外壳行数≤2200、init 排在装配之后；另把真 HTML + 真模块在 jsdom 里跑一遍，验导航/版本号/云名单与社区名单状态行/检查更新按钮都还活着）' },
  { file: 'tools/test-community-lists.js', why: '5.34 社区名单外移 + 表单原语（40 项：模块只 import kit、不碰宿主/全局 DOM；「先落盘再抓取」只剩一份骨架、6 个键只有一处读取；jsdom 行为 —— 开关与版本回填、总开关展开、状态行三态（含从未成功但有错）、落盘 6 键先于发指令、手动 pending 抑制自动 skipped、落盘失败不阻断抓取且状态行提示、两份 AdBlock 推送按 id 不串台、read() 与自动保存同源、缺元素降级不抛）' },
  { file: 'tools/test-update-channels.js', why: '5.37 三条更新通道 + 检查环境（63 项：HTML/CSS 结构、update_url + 商店 ID + UA 三重判定、非商店版与点错商店的明说文案、四种状态回执、「检查环境」只在商店版时打开自动检查且不碰通知开关、商店版不挂伪横幅；另真跑 createCheck —— 商店版 fetchJson 0 次、只写 channel:store、throttled 不写时间戳，开发人员模式仍走 GitHub）' },
  { file: 'tools/test-detect-behavior.js', why: '5.35 检测维度/拦截行为外移（35 项：两个模块零 import 且不摸全局；jsdom —— 12 行渲染的 data-weight/data-default/checked 与权重标签逐字段、步进 ±1 与 0~200 夹取与恢复默认、weights 只存与内置默认不同的覆盖值、拦截行为缺键默认开/关语义、元素缺失按 onMissing 兜底不抛、#catList 缺失时 read 给空值）' },
  { file: 'tools/test-i18n-lazy.js', why: '5.35 D-4 按分区懒加载文案（19 项：真 options.html + 真词典 —— 英文首屏只翻常驻区与 active 分区（#behavior 保持中文）、首屏查表 54 条而非整页、localizeSection 补翻后译出且重复调用不重扫、中文界面零查表、子页 .sec.subpage 也能懒翻、外壳四处切分区统一走 activateSection 且无裸 classList.add(active)）' },
  { file: 'tools/test-port-timers.js', why: '5.30 宿主定时器端口包装（6 项：裸注入+方法调用必然 Illegal invocation 的失败模式、包装后四源之一端到端抓取+落盘、裸端口复现 Illegal invocation（证明不是网络问题）、src/ 与 background.js 不得再出现裸定时器注入）' },
  { file: 'tools/test-settings-status-i18n.js', why: '5.30 设置页「社区名单状态行」英译（8 项：五条真实状态行零汉字、出错时间与域名原样保留、「上次更新出错」规则必须排在通配规则之前）' },
  { file: 'tools/test-warn-overlay.js', why: '5.30 告警 UI 外移后的行为（28 项：jsdom 真建 DOM 真点按钮 —— 挂载点在 <html>/body 加 opacity 也吃得掉、渲染抛错降级但保底出口亮出且带 data-sf-act、离开·继续→二次确认→返回主卡·仍然继续→记 acknowledged+关浮层+出横幅、横幅放行确认与关闭、被页面摘掉后补挂且主动关闭后不补、温和提示独立）' },
  { file: 'tools/test-env-prompt.js', why: '首次安装提示（2026-12-04）：后台只在 install 置位、pending 才弹、确定=清+跳版本行、取消/Esc=只关、落点是检查环境那行' },
  { file: 'tools/test-tools-hub.js', why: '急救与工具四张入口卡（2026-12-05）：四卡同网格两列、方案卡是原生 a 指向生成好的目录页、其他急救工具是下钻且落点为空状态、目录产物与 txt 同步、子页标题走整串查表' },
  { file: 'tools/test-plans.js', why: '应急处置方案生成器（2026-12-05）：标题/列表/加粗/转义、GB18030 回退、[[方案名]] 与 markdown 互链、自然排序、缺链只警告、--check 漂移检测、空目录空状态' },
  { file: 'tools/test-engine-platform.js', why: '5.27/5.29 内容脚本语言引擎（16 项：新实现 + SF_PLATFORM 读到 en/zh、平台层缺失退回中文且不抛、旧实现读 chrome 的对照结果一致、产物确实挂 self.SF_PLATFORM、引擎里没有裸宿主调用）' },
  { file: 'tools/diff-inbox.js', why: '5.27 消息收件箱外移（36 项：旧 114 行 if 长链从 .bak 产物原文切出进 vm，25 组消息两侧比端口调用序列/回话/返回值；逐条单跑防串台、有无 try 的异常传播一致、16 个 type 表完整、原型链键不被调用）' },
  // 事实码化之后，中文与英文是两条独立的渲染分支，必须分别与基线比对
  { file: 'tools/diff-analyzer.js', env: { SF_DIFF_LANG: 'en' }, label: 'tools/diff-analyzer.js [en]', why: '英文路径与拆分前逐字节一致（label 经同一份词典归一化）' }
];

function listTests() {
  return fs.readdirSync(path.join(ROOT, 'tools'))
    .filter((n) => /^test-.*\.js$/.test(n))
    .sort()
    .map((n) => `tools/${n}`);
}

function runOne(file, env, extraArgs) {
  const started = Date.now();
  // 5.19：允许门禁带参数（shell-map 的 --check 要独立于 --write 运行）
  const args = [file].concat(Array.isArray(extraArgs) ? extraArgs : []);
  const res = spawnSync(process.execPath, args, {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 120000,
    maxBuffer: 32 * 1024 * 1024,
    env: env ? Object.assign({}, process.env, env) : process.env
  });
  const ms = Date.now() - started;
  const output = `${res.stdout || ''}${res.stderr || ''}`.trim();
  const exitCode = res.status === null ? 124 : res.status;
  return {
    file,
    status: exitCode === 0 ? 'pass' : 'fail',
    exitCode,
    ms,
    tail: output.split('\n').slice(-12).join('\n')
  };
}

/*
 * 5.16：修掉「同一个测试跑两遍」。
 *   listTests() 已经自动收录 tools/test-*.js，而 GATES 里又登记了其中 6 个 ——
 *   于是它们每次都被执行两次：总数虚高、耗时翻倍，而且「共 N 个」这个数字没人能解释。
 *   现在 GATES 只管 listTests 收不到的（diff-*.js 与带 env 的变体），
 *   同时把 GATES 里写的 why 说明**转挂到自动发现的那一条**上，报告信息不丢。
 */
const autoTests = listTests().map((f) => runOne(f));
const gatedFiles = new Set(autoTests.map((t) => t.file));
const WHY = {};
for (const g of GATES) if (!g.env && !g.label && !gatedFiles.has(g.file)) WHY[g.file] = g.why;
for (const g of GATES) if (!g.env && gatedFiles.has(g.file)) WHY[g.file] = g.why;   // 自动发现 + GATES 说明
const tests = autoTests
  .map((t) => (WHY[t.file] ? Object.assign({}, t, { why: WHY[t.file] }) : t))
  .concat(GATES.filter((g) => !gatedFiles.has(g.file) || g.env || g.label)
    .map((g) => Object.assign(runOne(g.file, g.env, g.args), { file: g.label || g.file, why: g.why })));
const files = hashFiles(ROOT, '', {});

const unexpected = tests.filter((t) => t.status === 'fail' && !KNOWN_RED[t.file]);
const fixedKnownRed = tests.filter((t) => t.status === 'pass' && KNOWN_RED[t.file]);

/* ---------------------------------------------------------------- 基线比对 */

let previous = null;
if (fs.existsSync(BASELINE_FILE) && !RECORD) {
  try { previous = JSON.parse(fs.readFileSync(BASELINE_FILE, 'utf8')); } catch { previous = null; }
}

const regression = [];
const recovered = [];
let changedFiles = [];
if (previous) {
  const prevStatus = new Map((previous.tests || []).map((t) => [t.file, t.status]));
  for (const t of tests) {
    const before = prevStatus.get(t.file);
    if (before === 'pass' && t.status === 'fail') regression.push(t.file);
    if (before === 'fail' && t.status === 'pass' && !KNOWN_RED[t.file]) recovered.push(t.file);
  }
  const prevFiles = previous.files || {};
  changedFiles = Object.keys(files).filter((f) => prevFiles[f] && prevFiles[f] !== files[f]);
  const added = Object.keys(files).filter((f) => !prevFiles[f]);
  const removed = Object.keys(prevFiles).filter((f) => !files[f]);
  if (added.length || removed.length) {
    changedFiles = changedFiles.concat(added.map((f) => `+${f}`), removed.map((f) => `-${f}`));
  }
}

/* ---------------------------------------------------------------- 输出 */

const counts = {
  tests: tests.length,
  pass: tests.filter((t) => t.status === 'pass').length,
  fail: tests.filter((t) => t.status === 'fail').length,
  knownRed: tests.filter((t) => t.status === 'fail' && KNOWN_RED[t.file]).length,
  files: Object.keys(files).length
};

if (!QUIET) {
  console.log('=== 基线跑测（tools/run-baseline.js）===');
  for (const t of tests) {
    const flag = t.status === 'pass' ? 'PASS' : (KNOWN_RED[t.file] ? 'RED*' : 'FAIL');
    console.log(`${flag}  ${String(t.ms).padStart(6)}ms  ${t.file}`);
  }
  for (const t of tests.filter((x) => x.status === 'fail')) {
    console.log(`\n--- ${t.file} (exit ${t.exitCode}) 末尾输出 ---\n${t.tail}`);
  }
}

console.log(`\n测试：${counts.pass} 通过 / ${counts.fail} 失败（其中 ${counts.knownRed} 个属既定红）/ 共 ${counts.tests}`);
console.log(`文件：${counts.files} 个已哈希`);

if (previous) {
  console.log(`基线：${path.relative(ROOT, BASELINE_FILE)}（${previous.createdAt}）`);
  console.log(`文件变动：${changedFiles.length} 个`);
  for (const f of changedFiles.slice(0, 30)) console.log(`    ${f}`);
  if (changedFiles.length > 30) console.log(`    ... 另有 ${changedFiles.length - 30} 个`);
  if (recovered.length) console.log(`\n已由红转绿（请从 KNOWN_RED 销账）：${recovered.join(', ')}`);
  if (regression.length) console.log(`\n!! 回归：${regression.join(', ')}`);
} else {
  console.log('基线：无（首次运行，加 --record 写入基线）');
}

const ok = !unexpected.length && !regression.length;
console.log(`\n结论：${ok ? 'OK' : 'FAIL'}`);

if (RECORD) {
  fs.mkdirSync(DOCS, { recursive: true });
  const payload = {
    createdAt: new Date().toISOString(),
    repo: path.basename(ROOT),
    version: (JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8')).version),
    gitHead: (spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout || '').trim(),
    gitTag: 'refactor/baseline',
    node: process.version,
    workingTreeDirty: true,
    knownRed: KNOWN_RED,
    counts,
    tests,
    files
  };
  fs.writeFileSync(BASELINE_FILE, JSON.stringify(payload, null, 2) + '\n', 'utf8');
  console.log(`基线已写入：${path.relative(ROOT, BASELINE_FILE)}`);
}

process.exit(ok ? 0 : 1);
