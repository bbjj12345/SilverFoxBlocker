# SilverFoxBlocker 全界面中英双语：工作总结与 Firefox 迁移指引

> 生成时间：2026-11-30 21:10　|　适用：Chromium 线 v1.17.12（已完成）、Firefox 线 v1.16.12（待开始）
> 本文同时归档在 `SilverFoxBlocker/.workbuddy/` 与 `SilverFoxBlocker_for_FireFox/.workbuddy/`，两份内容一致。
> 目的：① 把这一轮（2026-11-30）双语改造的做法、坑位、验证手段完整留档；② 作为 Firefox 线下一轮改造的施工图，避免重复踩坑。

---

## 0.1 进度更新（2026-11-30 22:25）：Firefox 线已完成双语

Firefox 线已按本文 §12 的施工图完成移植并验证，版本仍为 **v1.16.12（未 bump）**。

| 项目 | 结果 |
|---|---|
| 四层语言层 | `background-i18n.js`（`background.scripts` 已排在 `background.js` 之前）、`content/i18n-content*.js`（content_scripts 已挂）、`rules/analyzer.js` 的 `SFDT`、`ui/i18n*.js`（三个扩展页均已引） |
| 包裹数量 | `SFBG.t` 50、`SFBI` 38、`SFDT` 117、`sfBi` 39 —— 与 Chromium 线逐项相同（AST 扫描两线未包裹字面量均为 1273，属于规则表/词典源，运行时另有翻译通道） |
| 词典 | `ui/i18n-en.js` **788 条**，键集与 Chromium 线的差异只反映两线真实文案差异（AMO 商店行、权限恢复入口、蓝奏云提取码、停用掉的更新文案） |
| 新增 | `_locales/en/messages.json`（浏览器语言为英文时，扩展名与简介走英文） |
| 构建工具修正 | `tools/i18n_build.py` 的字符串扫描器改为**跳过正则字面量**：`escapeHtml` 里的 `/[&<>"']/g` 会让单引号被当成字符串开头，把后面几千行整段吞掉（词典里因此混进一条把代码当键的垃圾条目）。修正后垃圾键消失，真实键一个不少 |
| 验证 | 31 个测试脚本全绿；真实浏览器（Edge + `chrome` 桩）渲染设置页 6 个分区 + 弹窗 + 未授权态，可见中文仅剩 `中文版本`（语言切换按钮自身）与双语 `aria-label` |

FF 线仍有的两个已知差异（均为设计如此，不是漏译）：① 更新相关控件已按要求注释停用，文案只在注释里；② 「关于」页的 `Firefox 专用线`、`（Chromium 线）` 属于反馈用的构建标识，不上界面。


---

## 0. 一句话结论

Chromium 线已经做到「**英文界面下，所有会显示文字的地方都是英文**」：内容脚本 15 类 UI、3 个扩展页（设置 / 弹窗 / 说明页）、真实下载与拦截流程，实测中文残留 0 处；设置页仅剩 5 处**故意保留的专有名词**（语言切换按钮「中文版本」自身、原作者昵称、两个 `.bat` 真实文件名、双语 `aria-label`）。

Firefox 线**尚未开始**：目前 v1.16.12，代码里 `SFBI / SFBG.t / SFDT / sfBi` 出现次数为 0，也没有 `background-i18n.js`、`ui/i18n*.js`、`content/i18n-content*.js`。本轮只做了「停用更新相关功能」，见 §8。

---

## 1. 硬性约束（每一轮都必须遵守）

| 约束 | 说明 |
|---|---|
| 改动前必须备份 | `.bak/<时间戳>_<主题>/`（Chromium）、`.bak_for_FireFox/<时间戳>_<主题>/`（Firefox）。本轮 Firefox 备份：`.bak_for_FireFox/20261130_2108_disable_update_ui/` |
| 旧代码只注释、不删除 | 一律 `/* ... */` 或 `<!-- ... -->` 包住原实现，并在前面写「★ 日期（原因）：… 原实现如下，注释保留」 |
| 版本号不得擅自 bump | Chromium 当前 1.17.12、Firefox 当前 1.16.12；只有用户明确要求才改。两线发布时版本号要对齐 |
| 两线硬隔离 | Chromium 只写 `background.service_worker`；Firefox 只写 `background.scripts` + `browser_specific_settings`，不得互抄 manifest |
| 换行不得统一 | `background.js`、`content/content.js`、`content/i18n-content.js`、`ui/options.js`（Chromium）等为 **CRLF**；`ui/options.html`、`ui/popup.*`、`ui/i18n.js`、`no-correct-site.*` 为 **LF**。改前用脚本核对，改后复查 |
| 安全策略不放宽 | 不做「首站下载豁免」之类的宽松处理（早已明确拒绝） |

换行自查命令：

```bash
node -e "const s=require('fs').readFileSync('background.js','utf8');console.log('CRLF',(s.match(/\r\n/g)||[]).length,'bareLF',(s.match(/(?<!\r)\n/g)||[]).length)"
```

---

## 2. 架构：四层语言层

语言开关只有一个：`chrome.storage.sync.uiLang`（`'zh'` / `'en'`）。四个运行环境各有一套取语言、出文案的机制。

```
          storage.sync.uiLang  ──┬── storage.onChanged ──┐
                                 │                        │
   ┌─────────────────────────────┼────────────────────────┼──────────────────────────┐
   │ ① 后台 service worker        │ ② 内容脚本（网页内）    │ ③ 评分引擎             │ ④ 扩展页
   │ background-i18n.js           │ i18n-content-engine.js │ rules/analyzer.js      │ ui/i18n.js
   │ SFBG.t(zh, en)               │ window.__sfT / __sfLocalize │ SFDT(zh, en)      │ SFI18N.t + sfBi
   │ 通知 / 情报结论 / 徽章        │ 横幅/浮层/确认条/toast  │ 37 个维度的 detail     │ 设置页 / 弹窗 / 说明页
   └─────────────────────────────┴────────────────────────┴──────────────────────────┘
```

### 2.1 后台层：`background-i18n.js`

```js
self.SFBG = (function () {
  var lang = 'zh';
  chrome.storage.sync.get('uiLang', function (r) { lang = norm(r && r.uiLang); });
  chrome.storage.onChanged.addListener(function (c, area) {
    if (area === 'sync' && c && c.uiLang) lang = norm(c.uiLang.newValue);
  });
  return { get lang() { return lang; }, t: function (zh, en) { return lang === 'en' ? en : zh; } };
})();
```

- 只服务：系统通知、威胁情报结论句（VT / URLhaus / NetAPI / GSB）、工具栏徽章与 `setTitle`。
- **不加载整本词典**（700+ 条进 service worker 太重），后台文案一律内联 `SFBG.t('中文','English')`。
- 后台还有 `sfErrText(zh, en)`（= `try { SFBG.t(...) } catch { return zh }`），专给「名单更新失败原因」这类会原样显示到设置页的字符串兜底。

### 2.2 内容脚本层：`content/i18n-content-engine.js` + `content/i18n-content.js`

- 数据：`window.__SF_I18N_C`（整串）、`__SF_I18N_CF`（片段）、`__SF_I18N_CR`（正则规则），由 `tools/i18n_content_build.py` 生成，**只带浮层会用到的 282 条**，不把设置页词典注入每个网页。
- 对外 API：
  - `window.__sfLocalize(root, watch)`：翻译 root 子树；`watch=true` 时持续跟踪后续重绘（MutationObserver）。
  - `window.__sfT(text)`：翻译一段拼好的字符串（toast、临时拼接句）。
  - `window.__sfLang()`：返回当前语言（给 `SFDT` 兜底用）。
- **绝不碰网页自身文字**：只对扩展插入的 `sf-overlay / sf-banner / sf-hint / sf-toast` 调用。
- 翻译顺序：整串精确 → 正则规则 → 前后缀片段拼接（最多 4 层），与 `ui/i18n.js` 同款退让顺序。

### 2.3 引擎层：`rules/analyzer.js` 的 `SFDT(zh, en)`

```js
function SFDT(zh, en) {
  try { if (typeof window !== 'undefined' && typeof window.__sfLang === 'function') return window.__sfLang() === 'en' ? en : zh; } catch (e) {}
  try { if (typeof SFBG !== 'undefined' && SFBG && SFBG.lang) return SFBG.lang === 'en' ? en : zh; } catch (e) {}
  return zh;   // 内容脚本 / 后台 / 无语言来源 → 中文
}
```

- 覆盖 37 个评分维度的 `detail`、`bits` 子信号、组合升级文案、`bits.join(SFDT('；','; '))`，共 **117 处**。
- analyzer 同时被内容脚本、后台、测试引用，所以**不能依赖某一个语言源**，必须三层退让。

### 2.4 扩展页层：`ui/i18n.js` + `ui/i18n-en.js` + `ui/options.js` 的 `sfBi()`

- `ui/i18n-en.js`：构建产物，799 条键（= 中文整串）。
- `ui/i18n.js`：
  - `SFI18N.t(text)`：整串 → 规则 → 片段拼接；
  - `SFI18N.lang`：当前语言（异步来自 storage）；
  - **同步镜像** `localStorage.sfUiLang`：`boot()` 一开始就同步写入，供首屏抢跑的逻辑读取；
  - `apply(root)`：遍历文本节点 + 属性（`title/placeholder/aria-label/alt`），`swapNode` 处理全角标点与行内空格；
  - `MutationObserver`：节流队列，>40 个节点时整页重扫；
  - `SKIP_TAGS = { SCRIPT, STYLE, PRE, TEXTAREA }`（**`CODE` 已移除**）。
- `ui/options.js`：`sfBi(zh, en)` 用于「运行时拼接」和原生 `alert/confirm`；`SFI18N.t()` 用于纯静态文案。
- 弹窗 `ui/popup.js`、说明页 `ui/no-correct-site.js` 各自带 `T(zh, en)`（说明页见 §4）。

### 2.5 语言竞态与镜像（重要）

`storage.sync.get` 的回调是异步的，而设置页/说明页的首屏渲染也走异步回调，两者赛跑时 `SFI18N.lang` 可能还停在默认 `zh`，页面就按中文画完了；观察器只能补救「能整串命中」的节点，拼装句救不回来。

修法（三处统一）：

```js
function sfIsEn() {
  try { var m = localStorage.getItem('sfUiLang'); if (m === 'en' || m === 'zh') return m === 'en'; } catch (e) {}
  try { return !!(window.SFI18N && window.SFI18N.lang === 'en'); } catch (e) { return false; }
}
```

- `ui/options.js` 的 `sfIsEn()`、`ui/popup.js` 的分隔符判定、`ui/no-correct-site.js` 的 `isEn()` 都是「镜像优先、`SFI18N.lang` 退让」。
- 说明页额外在首屏渲染后 300ms 幂等重画一次（`renderSites(res)` 会先清空列表，重复调用安全）。

---

## 3. Chromium 线文件清单（本轮涉及）

| 文件 | 角色 | 本轮改动要点 |
|---|---|---|
| `background-i18n.js` | 后台语言层 | 新增 `self.SFBG`；由 `background.js` 第 12 行 `importScripts('rules/iocs.js', 'rules/analyzer.js', 'rules/liststore.js', 'crypto-helper.js', 'background-i18n.js')` 引入（manifest 只写 `service_worker: background.js`），`tools/build_release.py` 的 `check_imports()` 会校验该文件在打包清单内 |
| `background.js` | 后台主逻辑 | 49 处 `SFBG.t`；情报 `facts[]` 全字段、三条 `detail` 副行、GSB 长结论、URLhaus/NetAPI 标签双语表、鉴权/HTTP 错误文案、名单更新失败原因（`sfErrText`）、徽章「新」/`setTitle` |
| `content/i18n-content.js` | 内容脚本词典（生成物） | 282 条 + 34 规则 |
| `content/i18n-content-engine.js` | 内容脚本语言引擎 | 新增 `window.__sfLang`；整串/规则/片段三级 |
| `content/content.js` | 页面内 UI | 38 处 `SFBI`：横幅（分析中 / 情报 / 云端已更新）、拦截浮层、下载器浮层、确认条、放行轻提示、toast、加入黑名单卡片；`vtEngineLine` 逐段翻译；`positionIntelStack` 的 `top` 用 `setProperty(...,'important')` |
| `content/content.css` | 页面内样式 | `word-break: break-all` → `word-break: normal; overflow-wrap: anywhere`（英文下不撕碎域名） |
| `rules/analyzer.js` | 评分引擎 | 新增 `SFDT`，117 处 detail/bits 双语；`SFDT('；','; ')` |
| `ui/i18n.js` | 设置页语言引擎 | `swapNode` 处理孤立全角括号/冒号、行内元素补空格；walker 接受纯标点节点；`SKIP_TAGS` 去掉 `CODE` |
| `ui/i18n-en.js` | 设置页词典（生成物） | 799 条 / 对应真实字符串 858 条 / 未覆盖 38 条（多为专有名词） |
| `ui/options.html` / `options.js` | 设置页 | 37 组权重控件的 `title/aria-label`、通配说明、同步状态行、9 个原生 `alert/confirm`、导入导出提示；`LEVEL_LABEL` 常量改为渲染时取值 |
| `ui/popup.*` | 弹窗 | `unknown()` 排版修正（徽章固定「未知/Unknown」，长说明移入 `#siteReasons`）；依据行维度名走 `SFI18N.t`；`.site-badge` 限宽 + `overflow-wrap` |
| `ui/no-correct-site.*` | 「访问正确的页面」说明页 | 见 §4 |
| `tools/i18n_build.py` | 设置页词典构建 | 新增属性抽取（title/placeholder/aria-label/alt/data-title/data-desc） |
| `tools/i18n_content_build.py` | 内容脚本词典构建 | 键必须真实出现在源码里（防孤儿） |
| `tools/i18n_src_a/b/c.tsv`、`i18n_extra.json`、`i18n_content.json`、`i18n_analyzer.json` | 词表源 | 本轮持续追加 |
| `tools/build_release.py` | 打包 | `check_imports()` 校验 `importScripts` 目标在 FILES/DIRS 内 |

---

## 4. 说明页（`ui/no-correct-site.html`）专项

这一页是最容易漏的：**几乎所有文案都是运行时拼出来的**，后置词典只能整串命中，拼好的句子永远查不到。

- 新增 `isEn()` / `T(zh, en)`，标题（`「品牌」的官方页面`）、引导句、三档判定依据（typo / variant / branddomain）、`相关：xx`、页脚全部**生成时双语**。
- 新增 `translateLabel()` 站点标签翻译器（三层）：
  1. `LABEL_EXACT` 整串精确表（官网 / 主站 / 中国站（世纪互联运营） / 国际版官网 …）；
  2. `LABEL_SUFFIX` 后缀规则（长的先试：`的 GitHub 发布页` / `官网下载页` / `公司官网` / `官网` / `下载页` / `网页版` / `社区` / `论坛` / `镜像`）；
  3. `LABEL_PREFIX` 品牌前缀（`国际版 ` / `中国版 ` / `中国站 ` / `海外站 ` / `中国 `）+ `BRAND_EN` 品牌表；
  4. 兜底：仍含汉字 → `Official site`。
- `labelOf()` 改为：自定义 label 走翻译器；无 label 时 `官方页面/官网` + 序号，同样双语。
- 校验脚本：把 `rules/iocs.js` 里全部 `label:` 抽出来喂给 `translateLabel`，要求 0 残留（192 个标签全通过）。
- 坑：`document.title` 的修改**不会**触发 `ui/i18n.js` 的 MutationObserver（它只观察 body），必须生成时就是双语。

---

## 5. 词典构建流水线

### 5.1 设置页：`tools/i18n_build.py`

- 输入：
  - `tools/i18n_src_a.tsv` / `_b` / `_c`：每行「片段<TAB>英文」，`#` 开头为注释；
  - `tools/i18n_extra.json`：`{ "中文整串": "English" }`（270 条），键必须与源码字符串完全一致；
  - 真实字符串集合 = `options.html` 文本节点 ∪ `options.js` 字面量 ∪ `popup.html` ∪ `popup.js`（并抽取属性值）。
- 规则：片段必须在真实集合里**唯一命中**；命中 0 条或多条直接报错（不会悄悄写错键）。所以写「足够独特的一小段」即可，不必手抄长段落。
- 输出：`ui/i18n-en.js`（CRLF、UTF-8 无 BOM），首行注释写明条数统计。
- 孤儿键检查：`tools/test-i18n.js` 会校验「词典里的键必须仍出现在源码里」。**删源码文案时必须在旁边用注释保留原文**，否则测试失败（本轮说明页就踩过）。

```bash
python tools/i18n_build.py        # 重新生成 ui/i18n-en.js
python tools/i18n_content_build.py # 重新生成 content/i18n-content.js
```

### 5.2 内容脚本：`tools/i18n_content_build.py`

- 输入 `tools/i18n_content.json`（282 条 + `_rules` 34 条 + `_frags`）；
- 键必须是 `content/content.js`、`ui/no-correct-site.js`、`rules/analyzer.js` 里真实出现过的片段（防孤儿）；
- 输出 `content/i18n-content.js`（CRLF）。

### 5.3 引擎：`tools/i18n_analyzer.json`

- 113 条，服务 `rules/analyzer.js` 的 `SFDT` 文案；由测试 `test-analyzer-detail-i18n.js` 静态校验「每个 `SFDT(` 都带英文参数」。

### 5.4 已知未覆盖（38 条，属于合理保留）

- `.bat` / `.exe` 真实文件名（用户解压后看到的文件名必须保持原样）；
- 原作者昵称、`中文版本`（语言切换按钮自身文案）、`界面语言 / Interface language`（双语 aria-label）；
- 少量只在中文语境成立的说明（如「中文版本」按钮的 title）。

---

## 6. 踩过的坑（按「症状 → 根因 → 修法」）

| # | 症状 | 根因 | 修法 |
|---|---|---|---|
| 1 | 英文界面里整段中文 | 后置词典只能整串命中，而文案是 `'「'+brand+'」的官方页面'` 这类**运行时拼串** | 生成时双语：`SFBI / SFBG.t / sfBi / T(zh,en)` |
| 2 | 常量永远是中文 | `LEVEL_LABEL` 等常量在 `boot()` 定语言**之前**求值 | 改成 `LEVEL_KEYS` + `levelLabel(k)` 渲染时取 |
| 3 | 云端横幅一条都不显示 | `SFBI('确认 ' + AUTO_SECONDS …)` 在 `AUTO_SECONDS` 声明前执行 → TDZ 抛错，被外层 `try/catch` 静默吞掉 | 改成常量 `30`；同类问题一律先声明后使用 |
| 4 | 说明页只有标题是英文 | 语言竞态（见 §2.5），观察器只补救了能整串命中的节点 | `isEn()` 镜像优先 + 300ms 幂等重画 |
| 5 | 切换语言后大片刷黑 / 重绘 | `theme-mode.js` 误匹配 `.mode-btn` | 限定 `[data-mode]` |
| 6 | 观察器只翻译第一个新节点 | 节流实现只取队首 | 队列累积；>40 个节点整页重扫 |
| 7 | `<code>桶.区域.平台</code>` 漏译 | `SKIP_TAGS` 含 `CODE` | 从 `SKIP_TAGS` 移除 `CODE` |
| 8 | 英文里出现 `（` `）` `：` | 全角标点不在汉字区，walker 进不来 | walker 接受纯标点节点 + `swapNode` 做 `（`→` ( `、`）`→`) `、`：`→`: ` |
| 9 | 英文行内元素粘连（`theofficial`） | 文本节点边界没有空格 | `swapNode` 检测相邻行内元素补空格 |
| 10 | 通用规则抢先命中 | 规则表顺序不当 | 专用规则前置（长的、具体的先匹配） |
| 11 | 情报横幅仍中文 | `renderIntelBanners` / `appendIntelBanner` 从未调用 `__sfLocalize` | 补调用（`watch=true`） |
| 12 | 英文下域名被拆成碎字 | CSS `word-break: break-all` | 改 `word-break: normal; overflow-wrap: anywhere` |
| 13 | 情报横幅被挤到页面顶部 | CSS `top: 8px !important` 压过内联 `style.top` | `setProperty('top', v, 'important')`；跟随定时器改为「节点断开即停表」 |
| 14 | 原生对话框全中文 | `alert/confirm` 不经过 DOM | 9 处全部 `sfBi(zh, en)` 包裹 |
| 15 | 设置页报错仍是中文 | 后台拼好字符串原样塞进状态行，词典覆盖不到 | 后台 `sfErrText(zh, en)` + `join(sfErrText('；','; '))` |
| 16 | 工具栏永远显示「新」 | 后台徽章文本硬编码，与语言无关 | `SFBG.t('新','NEW')` + 双语 `setTitle` |
| 17 | 词表构建把源码吃掉了 | Python 正则把 `'/*'` 字面量当成注释起点 | 逐字符状态机扫描字符串/注释 + 正则并集 |
| 18 | 补丁打不上 | 目标文件 CRLF/LF 与补丁字符串不一致 | 补丁脚本 `load/save` 记录样式并还原；插入文本按原换行生成 |
| 19 | 测试报「孤儿键」 | 源码文案被改写/删除，词典键失去来源 | 源码里用注释保留旧文案 |
| 20 | 打包后运行时报缺文件 | `importScripts` 的目标没进 `FILES/DIRS` | `build_release.py` 的 `check_imports()` |

---

## 7. 验证方法（可复用）

### 7.1 静态扫描：AST 找「未包裹的中文字面量」

比正则扫注释噪声小得多。要点：

- 用 `acorn` 解析（Windows 下 `require` 必须写**绝对路径**，`/tmp` 在 node 里会解析到 `C:\tmp`）；
- 判断字面量祖先里是否有 `SFBI / SFBG.t / SFDT / sfBi / SFI18N / __sfT`；
- **`SFBG.t()` 是 MemberExpression**，不能只认 `callee.name`；
- 结果要排除 `console.log` 参数。

### 7.2 无头真机审计（Chromium / Edge）

- `puppeteer-core@23` + 本机 Edge，`--headless=new --load-extension=<repo> --disable-extensions-except=<repo>`；
- 从 `targets()` 里找 `service_worker` 拿扩展 ID；
- `chrome.storage.sync.set({ uiLang: 'en' })` + `chrome.storage.local.set({ sfUiLangMirror: 'en' })`；
- dump 中文：TreeWalker 遍历文本节点 + 检查 `[title] [placeholder] [aria-label]`，过滤 `display:none` / `offsetParent===null`；
- **设置页必须逐个点击 6 个 `nav-item[data-target]` 分区**，否则只能看到默认「检测维度」分区（上一轮漏检就是这个原因）；
- 用 `--host-resolver-rules` 把钓鱼域名映射到 127.0.0.1，本地 node 服务造 `/danger` `/warn` `/warn2` `/dl` 页面；
- 通过 service worker 的 `chrome.tabs.sendMessage` 逐条点亮 UI（横幅 / 浮层 / 确认条 / toast）；
- 审计脚本留存：`/tmp/sfext-test/{run2,run3,run4,dlflow,opt,cloud3,warn,errtest,ncs}.js`（临时目录，重启会丢，方法见本节）。

### 7.3 jsdom 单元测试

- `NODE_PATH=<临时目录>/node_modules`（jsdom 装在临时目录）；
- 页面 URL 用 `https://silverfoxblocker.test/`（`chrome-extension://` 是 opaque origin，localStorage 不可用）；
- `location.reload` 不可配置 → 用 `new Function(...)` 注入假 `location`；
- `chrome` 用 `Object.defineProperty(window,'chrome',{value:{storage:{...}}})` 打桩，`storage.sync.get` 用 `setTimeout` 模拟异步。

### 7.4 词典覆盖速查

把候选整串直接喂给 `__sfT` / `SFI18N.t`，看返回值是否还含汉字——比截图快得多：

```js
const out = win.__sfT('已暂停 2 个自动下载（页面还在安全分析中）');
console.log(/[\u4e00-\u9fa5]/.test(out) ? '未覆盖' : 'OK');
```

---

## 8. 测试清单（Chromium 线，30 个脚本）

| 脚本 | 覆盖点 | 断言数 |
|---|---|---|
| `test-i18n.js` | 词典完整性、孤儿键、片段唯一性 | 33 |
| `test-i18n-dom.js` | jsdom 真跑 `apply()`：标点、空格、属性、CODE、嵌套 | 40 |
| `test-i18n-content.js` | 内容脚本词典与 `__sfT` | 37 |
| `test-stats-dialog-i18n.js` | 统计弹窗、确认条、放行提示、情报横幅让位 | 37 |
| `test-analyzer-detail-i18n.js` | 117 处 `SFDT` 静态校验 + vm 真跑 `analyze()` | 25 |
| `test-intel-facts-i18n.js` | vm 切出情报源，假 `SFBG`/`fetch` 真跑三家 query | 23 |
| `test-no-correct-site-i18n.js` | 说明页 3 种渲染 + zh 不回归 + 192 个标签可译 | 19 |
| `test-theme-lang.js` | 主题与语言切换互不干扰 | 12 |
| `test-version-sync.js` | manifest / README / PRIVACY 版本一致性 | 16 |
| 其余（auto-update / brand-variant / correct-site / cors-origin / dl-learn / early-learn / exception / feedback-* / grayware / health / icp-query / list-cache / mail-failure / resolver-follow / return-tab / update-badge / update-modal / wildcard） | 既有功能回归 | — |

一键跑法：

```bash
cd SilverFoxBlocker
for f in tools/test-*.js; do
  printf "%-42s " "$(basename $f)"
  NODE_PATH="C:/Users/18926/AppData/Local/Temp/sfi18n/node_modules" node "$f" 2>&1 | tail -1
done
```

---

## 9. 发布流程（Chromium 线）

1. 全量测试通过；
2. `python tools/build_release.py` → `Release/SilverFoxBlocker/SilverFoxBlocker_v<版本>.zip`；
3. 校验：条目数（36）、`manifest.version`、`background` 仅有 `service_worker`、依赖自检（manifest / HTML / `getURL` / `importScripts`）；
4. 文档同步：`README.md`（双语更新说明）、`PRIVACY.md`（生效日期 + 适用版本 + 「无隐私面变化」声明）；
5. 版本号只在用户授权后 bump，且两线最终对齐。

当前产物：`Release/SilverFoxBlocker/SilverFoxBlocker_v1.17.12.zip`（36 文件 / 1.92 MB）。

---

## 10. Firefox 线现状

- 版本 **v1.16.12**（落后 Chromium 一个小版本，符合预期）。
- 目录：`SilverFoxBlocker_for_FireFox/`，备份目录 `.bak_for_FireFox/`。
- manifest：MV3（gecko），`background.scripts`（事件页，**无 service worker**），`browser_specific_settings.gecko.id = silverfoxblocker@silverfoxblocker.dpdns.org`，`strict_min_version 140.0`，Android 142.0，`data_collection_permissions`。
- API 风格：全仓用 `chrome.*`（Firefox MV3 下 `chrome` 命名空间兼容），**没有** `browser.*` 混用，迁移 i18n 时不用改调用名。
- i18n 现状：`SFBI / SFBG.t / SFDT / sfBi` 出现 **0 次**；无 `background-i18n.js`、`ui/i18n*.js`、`content/i18n-content*.js`。
- 与 Chromium 的代码量差：`background.js` 少约 60 行、`content.js` 少约 130 行、`analyzer.js` 少约 60 行、`options.js` 多约 17 行（Firefox 专属分支 / AMO 文案）。
- 换行（本轮核对）：`background.js` **CRLF**；`ui/options.html`、`ui/options.js` **LF**。

---

## 11. 本轮 Firefox 改动：停用更新相关功能

**原因**：Firefox 稳定版强制要求签名，未签名 zip 无法安装；扩展内的「检查更新 / 自动检查更新 / 版本更新」只能把用户引向 GitHub / Gitee / 蓝奏云，而那条路上的包**装不上**，对用户零价值，还容易误导。

停用范围（全部注释保留、未删除）：

| 文件 | 位置 | 处理 |
|---|---|---|
| `ui/options.html` | 版本行 | 注释「检查更新」按钮、`checkUpdateHint`（「作者会不定期发布更新，建议每天检查一次」）；保留版本号 `#verAbout` |
| `ui/options.html` | 版本行右侧 | 注释「自动检查更新」「检查到更新时发送系统通知」两枚 `<label>`；外层 `.about-toggle-stack` 加 `hidden` 兜底 |
| `ui/options.html` | 扩展商店行 | 注释「商店发布的是经过 Mozilla 审核的稳定版……请自行选择需要使用的版本」；AMO 商店链接保留 |
| `ui/options.html` | 关于页 | 注释整行「版本更新」（前往 GitHub / Gitee / 蓝奏云查看更新 + 提取码提示） |
| `ui/options.js` | `bindOne` | 注释 `bindOne('autoCheckUpdate', …)`、`bindOne('notifyOnUpdate', …)` |
| `ui/options.js` | boot | 注释 `sfBindUpdateModal(); sfWatchAutoUpdate();`（否则打开设置页仍会 `SF_AUTO_CHECK_IF_DUE` 并可能弹窗） |
| `background.js` | 闹钟注册 | 注释 `sfAutoEnsureAlarm(SF_AUTO_VER_ALARM, …)`；云端名单闹钟保留 |
| `background.js` | 顶层徽标还原 | 注释 `sfUpdateBadgeRestore();` |
| `background.js` | `onAlarm` | 注释 `if (alarm.name === SF_AUTO_VER_ALARM) …`；云端同步分支保留 |
| `background.js` | `sfAutoCheckUpdate()` | 函数首行加 `return { skipped: 'disabled' };` 双保险，原实现整段保留在其后 |

保留不动的：`云端名单更新` / `自动更新`（云端名单）整条链路、AMO 商店入口、隐私政策、项目仓库、通配说明、反馈通道。

**验证**：jsdom 解析 `options.html`，`checkUpdateBtn / checkUpdateHint / autoCheckUpdate / notifyOnUpdate / manualCheckUpdate / giteeUpdate / lanzouUpdate / SF_STORE_NOTE` 全部为 `null`；`about` 分区 `innerText` 中不含「检查更新」「版本更新」「作者会不定期」；Chromium 渲染截图确认排版无空洞、无残留开关。

---

## 12. Firefox 双语改造：施工顺序（下一轮）

> 总原则：**照抄 Chromium 的四层结构，但逐文件核对平台差异**。不要整文件覆盖——两线已有各自的特有分支。

### 第 0 步：备份

```bash
cd SilverFoxBlocker_for_FireFox
TS=$(date +%Y%m%d_%H%M)
mkdir -p "../.bak_for_FireFox/${TS}_i18n_start"
cp -r background.js content rules ui tools _locales manifest.json README.md PRIVACY.md "../.bak_for_FireFox/${TS}_i18n_start/"
```

### 第 1 步：铺骨架（4 个新文件 + 2 处 manifest 注册）

1. `background-i18n.js` → 复制后**去掉** `'use strict'` 之外无需改动；Firefox 无 `importScripts`，必须写进 `manifest.background.scripts`，且放在 `background.js` **之前**。
2. `content/i18n-content.js` + `content/i18n-content-engine.js` → 写进 `manifest.content_scripts[0].js`，顺序在 `content.js` **之前**（`__sfT` 要在 `content.js` 执行前就绪）。
3. `ui/i18n.js` + `ui/i18n-en.js` → 在 `ui/options.html`、`ui/popup.html`、`ui/no-correct-site.html` 的 `</body>` 前引入（顺序：`i18n-en.js` → `i18n.js` → 业务脚本）。
4. `tools/i18n_build.py`、`tools/i18n_content_build.py`、`tools/i18n_*.json/tsv` → 复制；注意两线文案不同，**词表要重新生成，不能直接搬 `ui/i18n-en.js`**。

### 第 2 步：语言开关

Firefox 版设置页目前**没有**「中文 / English」切换控件（`ui/options.html`、`ui/options.js` 里 `uiLang` / `中文版本` / `English Version` 的匹配数均为 0）。需要：

- 在设置页顶部加切换控件，写入 `chrome.storage.sync.set({ uiLang })` **并同步写** `localStorage.sfUiLang`；
- 切换后提示用户刷新已打开的页面（内容脚本的语言在注入时读取）；
- 复核 `ui/theme-mode.js` 有没有类似 `.mode-btn` 的宽泛选择器（Chromium 曾因它整页重绘）。

### 第 3 步：逐层包裹

按「后台 → 引擎 → 内容脚本 → 扩展页」顺序，每层改完就跑一次对应测试：

1. **后台**：通知文案、情报结论句、徽章（`newer ? SFBG.t('新','NEW') : ''`）、名单更新失败原因（`sfErrText`）。
2. **引擎** `rules/analyzer.js`：加 `SFDT`，把 117 处 `detail` / `bits` 包起来（Firefox 版行号与 Chromium 不同，按函数定位，不要按行号）。
3. **内容脚本** `content/content.js`：38 处 `SFBI` + `vtEngineLine` + `positionIntelStack` 的 `!important` + `content.css` 的 `overflow-wrap`。
4. **扩展页**：`sfBi` / `SFI18N.t` / `LEVEL_LABEL` 改渲染时取值 / 9 个原生对话框 / 37 组权重控件属性。
5. **说明页**：`isEn()` 镜像优先 + `T()` + `translateLabel()` + 300ms 重画。

### 第 4 步：Firefox 专属文案补词

这些句子只在 Firefox 线存在，必须手工补进 `i18n_extra.json`：

- 「本扩展必须经 AMO 签名」「在 Firefox 里一键安装」「AMO 自动推送更新」等（若保留）；
- 本次已注释的更新功能**不补**（已停用）；
- `browser_specific_settings`、AMO 审核相关说明；
- 若新增「中文 / English」按钮，其文案与 title。

### 第 5 步：测试

- jsdom 测试可直接复用，但要把 `chrome` 打桩补上 Firefox 版用到的接口（`chrome.runtime.getManifest` 等）；
- **无头浏览器方案对 Firefox 不适用**（稳定版拒绝未签名扩展）。可选：
  - `web-ext run --firefox=<Firefox Developer Edition>`（临时加载，不签名）；
  - `about:debugging#/runtime/this-firefox` → 临时载入 `manifest.json`；
  - 若只验证文案，用 Chromium 加载「Firefox 版 `ui/` 目录的静态副本」也行，但注意 MV3 `background.scripts` 在 Chromium 下非法，需去掉 background 才能加载。
- 至少验证：设置页 6 个分区、弹窗、说明页、拦截浮层、说明页标签翻译器全覆盖。

### 第 6 步：打包与文档

- `python tools/build_release.py`（Firefox 版脚本自带 gecko 校验：`strict_min_version ≥ 142`、`data_collection_permissions` 等）；
- AMO 上传的是**未签名 zip**，签名由 AMO 完成，不要把 Chromium 的 `service_worker` 结构带过去；
- 版本号：用户未授权前**不要 bump**；发布时与 Chromium 对齐；
- 同步更新 `README.md` / `PRIVACY.md`（双语说明 + 「无隐私面变化」）。

---

## 13. Firefox 平台差异备忘

| 项 | Chromium 线 | Firefox 线 |
|---|---|---|
| 后台 | `background.service_worker` + `importScripts` | `background.scripts` 数组（事件页），顺序即依赖顺序 |
| 语言层引入 | `importScripts('background-i18n.js')` | 写进 `background.scripts` 数组 |
| 内容脚本词典 | `manifest.content_scripts.js` 里排在 `content.js` 前 | 同上，但注意 MV3 gecko 对 `world` 等字段的支持 |
| 命名空间 | `chrome.*` | 本仓也用 `chrome.*`（Firefox 兼容层），不要混 `browser.*` |
| 安装 | 可加载未打包扩展 | **稳定版必须签名**；开发用 Developer Edition / `about:debugging` |
| 上架 | Chrome Web Store 审核 | AMO 审核 + 自动签名；审核对「数据来源可追溯」更严（Chromium 线已因此停用第三方 GitHub 反代） |
| 通知 | `chrome.notifications` | 同名 API，但图标 / 按钮支持略有差异，需实机确认 |
| 存储配额 | `storage.sync` 有配额，名单已改存 `storage.local` | 同样处理，不要回退到 sync |
| CSP | `extension_pages` 已限 `connect-src https:` | manifest 里同一份 CSP，新增域名要同步 |

---

## 14. 变更时间线（2026-11-30）

| 时间 | 主题 | 备份目录 |
|---|---|---|
| 17:00 | 情报细项（facts / detail / 标签表）双语 | `20261130_1700_intel_facts` |
| 17:25 | 情报 UI、统计弹窗、横幅 | `20261130_1725_i18n_intel_ui` |
| 18:10 | analyzer 117 处 detail | `20261130_1810_i18n_analyzer` |
| 18:35 | toast 生成时双语 | `20261130_1835_toast_i18n` |
| 18:55 | 云端横幅（TDZ 修复） | `20261130_1855_cloud_banner` |
| 19:20 | 浮层断句、`!important`、换行 | `20261130_1920_overlay_fix` |
| 19:40 | 设置页属性与原生对话框 | `20261130_1940_options_i18n` |
| 19:24 | v1.17.12 收口 + 打包 | `20261130_1924_v11712_i18n_final` |
| 20:05 | 说明页整页双语 + 竞态 | 同上（增量） |
| 21:08 | Firefox 停用更新功能 | `.bak_for_FireFox/20261130_2108_disable_update_ui` |

工作日志：`SilverFoxBlocker/.workbuddy/memory/2026-11-30.md`（含无头审计方法与逐条修复记录）。

---

## 15. 交付物清单

- Chromium：`Release/SilverFoxBlocker/SilverFoxBlocker_v1.17.12.zip`（36 文件 / 1.92 MB）
- Firefox：本轮只改源码，未打包、未 bump 版本（仍 1.16.12）
- 本文档：`SilverFoxBlocker/.workbuddy/双语改造总结与FireFox迁移指引.md`（副本在 Firefox 同路径）

---

## 16. 收尾轮（v1.17.12 双线同版）：bump、双语文档、打包、跨线同步

**结果：两条线现在都是 v1.17.12，各自出了一份 1.92 MB 的包。**

### 16.1 Firefox 版本与包

- `manifest.json` `1.16.12 → 1.17.12`（用户明确授权；两线版本号自此对齐）。
- 打包：`python tools/build_release.py` → `Release/SilverFoxBlocker_for_FireFox/SilverFoxBlocker_v1.17.12.zip`（**37 文件 / 1.92 MB / background 只有 scripts**）。
- **打包脚本踩到的真坑**：`tools/build_release.py` 的 `FILES` 白名单里没有 `background-i18n.js`，而旧自检只验证「文件在源码树里存在」，不验证「是否真进了 zip」，于是第一次打出的包**缺后台语言层**（装进 Firefox 会 `ReferenceError: SFBG is not defined`，且打包脚本还打印「自检通过」）。修法两条：
  1. `FILES` 补 `background-i18n.js`；
  2. 新增「包内完整性」自检：**读 zip 里的 manifest**，把 `background.scripts` / `content_scripts` / `icons` / `action.default_popup` / `web_accessible_resources` / `_locales` 逐项反查 zip 成员，缺一个就 `SystemExit`。
- 同一条自检也补进了 Chromium 线的 `build_release.py`（那边本来就打了这个文件，属于防御性同步）。

### 16.2 跨线同步的 bug（Edge 版本确实存在）

| bug | 存在性 | 处理 |
|---|---|---|
| `ui/theme-mode.js` 的 `ev.preventDefault()` 在 `if (MODES.indexOf(mode) < 0) return;` **之后**，提前 return 就漏掉「已接管本次点击」 | **两条线都有**（Firefox 本轮先修） | Chromium 已同步：`preventDefault()` 提到取值/校验之前，原顺序以注释保留 |
| `tools/i18n_build.py` 不认正则字面量，`escapeHtml` 的 `/[&<>"']/g` 会被当字符串开头、吞掉半个文件 | **两条线都有**（Chromium 是潜在缺陷） | 两侧脚本现已完全一致；实测旧版在 Chromium 上会产出 **55 条垃圾键 + 漏 72 条真实文案**（其中 9 条词典里确实没有，均为 `console` 前缀，不影响界面） |
| 打包漏文件 | 只在 Firefox 线发生 | 见 16.1 |

> 说明：Chromium 的 `ui/i18n-en.js` 是**修好之前**用旧脚本生成的，但那份词典是干净的（920 键、无垃圾键），所以没重新生成 —— 重新生成会把「混合换行」重写成全 CRLF，反而制造无意义 diff。词典只在**下次真要新增词条**时再用修好的脚本构建。

### 16.3 双语文档

- `SilverFoxBlocker_for_FireFox/README.md`：顶部加 `语言 / Language` 导航；新增「🆕 本次更新（v1.17.12）」中英双语段；末尾新增 `# English` 全量英文参考（Overview / What it does / How detection works / Interface language / Allowing a site / Install / Permissions / Privacy / Network requests / Known limitations / Differences from the Chromium line / Non-commercial / License）。
- 同文件里所有描述「检查更新 / 自动检查更新 / 更新通知 / 版本更新」的地方都加了 `〔本线 v1.17.12 起已停用〕` 标记（表格行、正文、网络清单 13d/13e），原文保留不删；功能表上方加一条统一提示。
- `SilverFoxBlocker_for_FireFox上架文案.txt`：单一用途、notifications 理由、alarms 理由、描述段、Key Features 五处按「停用更新检查」改写并保留原句引用；末尾追加 `ENGLISH VERSION` 全量英文（9 个字段块，可直接粘进 AMO 的 en-US 字段）。**换行仍是 CRLF、无 BOM**（用 python 写入并校验）。
- `PRIVACY.md`：生效日期 2026-11-30、适用版本 v1.17.12，新增「本版没有新增数据处理，反而少了一条周期请求」说明；英文摘要版本号同步。
- Chromium 侧顺手修掉两处过期版本号：`README.md` 英文表的 `v1.16.12`、`SilverFoxBlocker_Store_Listing_EN.txt` 的 `Version: 1.16.12`。

### 16.4 验证

- Chromium：29 个 `tools/test-*.js` 全绿；Edge 无头真机加载 `options.html`，点「English Version」→ 侧边栏变 `Detection and blocking`、`colorMode` 仍为 `dark`、控制台 0 报错。
- Firefox：31 个 `tools/test-*.js` 全绿（含 `test-version-sync.js` 16 条：README/PRIVACY 版本声明必须等于 manifest）；`node tools/test-firefox-boot.js` 按 `background.scripts` 顺序真跑一遍通过。
- 两个 zip 均复核：`manifest.json` 在根、无 `tools/ Cloud/ worker/ .bak*`、manifest 引用文件一个不缺、background 形态各自正确（FF 只有 `scripts`，Chromium 只有 `service_worker`）。

### 16.5 备份

- `.bak/20261130_2232_v11712_doc_and_sync/`（Chromium：ui/ tools/ README 上架英文版）
- `.bak_for_FireFox/20261130_2232_v11712_release/`（manifest / README / PRIVACY / 上架文案）

## 17. 收尾轮三：AMO 提交前的隐私口径复核（2026-12-01）

**结论：Firefox 线的「自己打脸」比 Chromium 更多，且有一处会直接卡 AMO 签名。**

### 17.1 必须改的一处：manifest 数据声明低报
`required = ["none"]` vs 默认开启的 RDAP（`fetch('https://rdap.org/domain/…')` 每次评分发送当前页注册域名）。
Mozilla 对 `browsingActivity` 的定义明确含「網域 / URL」→ 属低报，AMO 可拒签。改为 `required: ["browsingActivity"]`、删掉 `optional`。
代价：安装页会显示「收集浏览活动」。替代方案（RDAP 默认关）会削弱检测，已与用户确认选前者。

### 17.2 第二处：云端名单「不会自动同步」是 2026-11-28 之后的过期说法
`sfAutoEnsureAlarm(SF_AUTO_CLOUD_ALARM…)` + `autoCloudUpdate` 默认 true → 每 24 小时一次。
受影响位置：PRIVACY §3.3 / §七 / §九 / 英文摘要、README「二、」/ 权限表 / 网络表 9、英文 alarms 理由。两条线都有，Chromium 一并修（只改文档）。

### 17.3 FF 独有的其余不一致
| 位置 | 文档写的 | 代码实际 |
|---|---|---|
| §3.1② ICP | 列在「默认开启」，含 `cn.apihz.cn` | `icpApiVerify: !SF_IS_FIREFOX_UI`（关）；apihz `enabled:false` |
| §4.3 检查更新按钮 | 现役，三级接力 | HTML 块注释、绑定注释、`sfAutoCheckUpdate` 首行 return disabled |
| §4.4 自动检查 / 通知开关 | 默认开启 / 默认关闭 | 闹钟不注册、从不触发 |
| §五 存储表 | `notifyOnUpdate`/`sfNotifiedVersion`/`sfAutoLastRunVer` 现役 | 不再写入 |
| §4.2 | 「作者承诺不会收集…和 IP」 | 同段已写「邮件附带来源 IP」 |
| 上架文案 EN Description、AMO notes | `required = ["none"]` | 应为 browsingActivity |
| README 英文网络表 | "Nothing outside this table is ever contacted" | 表缺急救工具 / Turnstile / 外链 |

### 17.4 防回归
`tools/test-version-sync.js` 第 9 节，12 条断言：manifest 值、三份文档必须写明 `browsingActivity`、禁止「完全手动 / manual sync only / 不会自动同步 / 不使用 alarms」、禁止「承诺不收集 IP」、ICP 段必须标注默认关。

### 17.5 产物
FF 37 文件 / 1.92 MB（包内 manifest 已是 browsingActivity）、Chromium 36 文件；FF 31 + Chromium 29 测试全绿；版本号未 bump。
