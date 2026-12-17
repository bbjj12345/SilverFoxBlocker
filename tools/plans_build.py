# -*- coding: utf-8 -*-
"""tools/plans_build.py —— 「应急处置方案参考」：.txt → 同名 .html（+ 目录页）

用法：
    python tools/plans_build.py                  # 源与产物都取 ui/plans/
    python tools/plans_build.py --src DIR --out DIR
    python tools/plans_build.py --check          # 只校验「产物是否与 txt 同步」，不写盘

设计约束（与项目其它生成器一致）：
  · 单一来源是 .txt，.html 一律是**产物**；不要手改 html，下次生成会被覆盖。
  · 每个 .txt 生成**同目录、同名**的 .html；另生成 index.html 目录页。
  · 生成页必须自包含（内嵌 CSS、零第三方资源）——它要能在扩展页里、
    离线打开、以及被打印时都正常显示。
    2026-12-11 起多了唯一的脚本：同目录的 theme.js（外链、非内联，扩展页 CSP 也只允许外链），
    负责按扩展设置给这些页定明暗 + 页面自己那枚开关。
  · 方案之间靠普通超链接互跳：[[其它方案]] 或 [文字](其它方案.html)。

语法（也写在 ui/plans/README.md 里，给写方案的人看）：
    # 一级标题（取第一个，作为方案标题）
    ## / ###     小节
    - 无序列表      1. 有序列表（支持 1. / 1)）
    > 引用/提醒
    **加粗**   `等宽`
    [[方案名]] / [[方案名|显示文字]]    → 方案名.html
    [显示文字](方案名.html)             → 普通链接（也允许 http(s)://）
    空行分段；单行内的软换行会合并成一段。

编码：UTF-8（含 BOM）→ UTF-8 → GB18030 依次尝试，中文 Windows 记事本存的 ANSI 也能读。
"""

import argparse
import html
import io
import os
import re
import sys
import tempfile
from urllib.parse import quote, unquote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEFAULT_DIR = os.path.join(ROOT, 'ui', 'plans')

# 不当作方案的文件：下划线开头视为草稿，README 是语法说明，index 是产物名（保留）
SKIP_PREFIX = ('_', '.')
SKIP_NAMES = ('readme.md', 'readme.txt', 'index.txt')
RESERVED_STEM = 'index'

WIKI = re.compile(r'\[\[([^\]|\n]+?)(?:\|([^\]\n]+?))?\]\]')
MDLINK = re.compile(r'\[([^\]\n]+)\]\(([^)\s]+)\)')
# 【某某请看我.txt】/【Ventoy文档】——文档之间最常见的引用写法，两种都认：
# 带扩展名的（包括带目录前缀的）与**不带扩展名**的（文档里常写成【Ventoy文档】）。
# 只把末段文件名变成链接，目录前缀原样保留；解析不到的【关机】【不计代价】这类
# 强调语原样保留，不会被误链。
BRACKET_REF = re.compile(r'【([^【】\n]+)】')
HEADING = re.compile(r'^(#{1,6})\s+(.*)$')
UL = re.compile(r'^[-*+]\s+(.*)$')
OL = re.compile(r'^\d+[.)]\s+(.*)$')
QUOTE = re.compile(r'^>\s?(.*)$')
# 分隔线：`---` / `***` / `___`，以及文档里大量出现的 `=====`、`—————`。
# 这些行原本会原样显示成一串符号，和上下文一起看很像「排版坏了」。
HR = re.compile(r'^([-*_=—─═])\1{2,}$')
# 裸写的 URL（网盘分享页、厂商官网）：中文标点、空白与**汉字**都不算进 URL。
# 汉字必须排除：文档里常写「访问https://xx.com/devices/recoverykey寻找恢复密钥」，
# 没有空格时分不清链接到哪结束；浏览器里的 URL 本来也不会出现未编码的汉字。
BARE_URL = re.compile(r'https?://[^\s<>【】（）()「」《》，。；：、\u4e00-\u9fff]+')
SCHEME = re.compile(r'^[a-zA-Z][a-zA-Z0-9+.-]*:')

DOC_CSS = """
:root {
  color-scheme: dark;
  --bg: #0a0d14; --panel: #111624; --text: #e6ebf5; --muted: #9aa7bd;
  --line: rgba(255,255,255,.12); --accent: #8fb6ff; --accent-2: #b49cff;
  --code-bg: rgba(255,255,255,.07); --warn: #ffb86b;
}
/* 2026-12-11：这一页原来跟的是「系统深色 / 浅色」（@media prefers-color-scheme），
   而扩展自己有独立的 colorMode 设置 —— 结果扩展选暗黑、这一页却跟着系统亮着。
   现在明暗只由 html.theme-light 决定：theme.js 按扩展设置上色，页面右上角那枚按钮只改本页。
   旧写法按「只注释保留」的约定留在下面：
@media (prefers-color-scheme: light) {
  :root {
    --bg: #f4f6fb; --panel: #ffffff; --text: #17203a; --muted: #5b6880;
    --line: rgba(20,34,64,.16); --accent: #2f6fed; --accent-2: #6b4ce0;
    --code-bg: rgba(20,34,64,.06); --warn: #9a5b00;
  }
}
*/
:root.theme-light {
  color-scheme: light;
  --bg: #f4f6fb; --panel: #ffffff; --text: #17203a; --muted: #5b6880;
  --line: rgba(20,34,64,.16); --accent: #2f6fed; --accent-2: #6b4ce0;
  --code-bg: rgba(20,34,64,.06); --warn: #9a5b00;
}
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0; padding: 0; background: var(--bg); color: var(--text);
  font: 15px/1.75 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei",
        "PingFang SC", "Noto Sans CJK SC", sans-serif;
}
.doc { max-width: 820px; margin: 0 auto; padding: 28px 22px 64px; }
.doc-nav {
  display: flex; gap: 14px; align-items: center; flex-wrap: wrap;
  padding-bottom: 14px; margin-bottom: 22px;
  border-bottom: 1px dashed var(--line); font-size: 13px;
}
.doc-nav a { color: var(--accent); text-decoration: none; }
.doc-nav a:hover { text-decoration: underline; }
/* 中英对照入口（2026-12-05）：每一页右上角一枚小胶囊，点了换语种。
   这是静态页，不能靠脚本切语言 —— 英文版是生成期产出的另一份 html。 */
.doc-nav .doc-lang {
  padding: 1px 10px; border-radius: 999px; border: 1px solid var(--line);
  font-size: 12px; text-decoration: none;
}
.doc-nav .doc-back-settings { margin-left: auto; color: var(--muted); }
/* 本页明暗开关（2026-12-11）：与语言胶囊同一副长相；只改这一页的 html.theme-light，
   点了也不会去动扩展设置（逻辑在 theme.js，写的是 localStorage 的 sfPlansTheme）。 */
.doc-theme {
  padding: 1px 10px; border-radius: 999px; border: 1px solid var(--line);
  background: transparent; color: var(--muted); font: inherit; font-size: 12px;
  line-height: 1.7; cursor: pointer; white-space: nowrap;
}
.doc-theme:hover { color: var(--text); border-color: var(--accent); }
.doc-theme:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.doc-body h1 {
  font-size: 27px; line-height: 1.35; margin: 0 0 18px; letter-spacing: .2px;
}
.doc-body h2 {
  font-size: 19px; margin: 30px 0 10px; padding-bottom: 8px;
  border-bottom: 1px dashed var(--line);
}
.doc-body h3 { font-size: 16px; margin: 22px 0 8px; }
.doc-body h4, .doc-body h5, .doc-body h6 { font-size: 15px; margin: 18px 0 6px; }
.doc-body p { margin: 10px 0; white-space: pre-wrap; }
/* 代码 / 命令块：连续代码行单独成块，等宽 + 横向滚动，Tab 已按 4 空格展开 */
.doc-body .doc-pre {
  margin: 12px 0; padding: 12px 14px; border-radius: 10px;
  background: var(--code-bg); border-left: 3px solid var(--line);
  overflow-x: auto; white-space: pre;
  font-family: "Cascadia Code", Consolas, "SF Mono", Menlo, monospace;
  font-size: 12.5px; line-height: 1.65;
}
/* 分栏 / 表格：txt 里用 Tab、空格对齐的「方法 / 原理 / 特点」这类内容。
   直接当正文会因比例字体而参差，转成真表格后列由浏览器对齐，长文在单元格内折行。 */
.doc-body .doc-table-wrap { overflow-x: auto; }
.doc-body .doc-table {
  width: 100%; margin: 14px 0; border-collapse: collapse;
  font-size: 13.5px; line-height: 1.65;
}
.doc-body .doc-table th, .doc-body .doc-table td {
  padding: 7px 10px; text-align: left; vertical-align: top;
  border-bottom: 1px dashed var(--line); overflow-wrap: anywhere;
}
.doc-body .doc-table th { background: var(--code-bg); font-weight: 700; white-space: nowrap; }
/* 第一列多是名字 / 键名（TrojanDownloader、ADDITIONAL_ INFORMATION），
   折行会把标识符切两半；给足宽度让它整段显示。 */
.doc-body .doc-table td:first-child { white-space: nowrap; }
.doc-body .doc-table tbody tr:last-child td { border-bottom: 0; }
.doc-body ul, .doc-body ol { margin: 10px 0; padding-left: 24px; }
.doc-body li { margin: 5px 0; }
.doc-body li::marker { color: var(--accent); }
.doc-body blockquote {
  margin: 14px 0; padding: 10px 14px; border-left: 3px solid var(--warn);
  background: var(--code-bg); border-radius: 0 10px 10px 0; color: var(--text);
}
.doc-body blockquote p { margin: 0; }
.doc-body code {
  padding: 1px 6px; border-radius: 6px; background: var(--code-bg);
  font-family: "Cascadia Code", Consolas, "SF Mono", Menlo, monospace; font-size: .92em;
}
.doc-body hr { border: 0; border-top: 1px dashed var(--line); margin: 24px 0; }
.doc-body a { color: var(--accent); text-decoration: none; border-bottom: 1px solid rgba(143,182,255,.35); }
.doc-body a:hover { border-bottom-color: currentColor; }
.doc-body a[target="_blank"]::after { content: " ↗"; font-size: .85em; opacity: .7; }
.doc-foot {
  margin-top: 40px; padding-top: 14px; border-top: 1px dashed var(--line);
  font-size: 12px; color: var(--muted);
}
/* 目录页 */
.doc-index h1 { margin-bottom: 6px; }
.doc-index .doc-lead { color: var(--muted); font-size: 13.5px; margin: 0 0 22px; }
.plan-list { display: grid; gap: 12px; }
.plan-card {
  display: flex; gap: 14px; align-items: flex-start; padding: 16px 18px;
  border: 1px solid var(--line); border-radius: 14px; background: var(--panel);
  text-decoration: none; color: inherit;
  transition: transform .15s, border-color .18s;
}
.plan-card:hover { transform: translateY(-2px); border-color: var(--accent); }
.plan-idx {
  flex: 0 0 auto; min-width: 30px; text-align: center; font-weight: 800;
  color: var(--accent); font-variant-numeric: tabular-nums;
}
.plan-body { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.plan-t { font-weight: 800; font-size: 15.5px; }
.plan-d { font-size: 13px; color: var(--muted); line-height: 1.6; }
.doc-empty {
  padding: 26px 18px; border: 1px dashed var(--line); border-radius: 14px;
  color: var(--muted); text-align: center; background: var(--panel);
}
@media print {
  /* 打印一律白底：这里必须连 .theme-light 一起写，否则它的优先级比 :root 高、压不住 */
  :root, :root.theme-light { --bg: #fff; --panel: #fff; --text: #000; --muted: #444; --line: #bbb; --code-bg: #f2f2f2; }
  .doc { max-width: none; padding: 0; }
  .doc-nav, .doc-foot { display: none; }
  .doc-body a { color: #000; }
}
"""

DOC_SHELL = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · 应急处置方案参考</title>
<style>{css}</style>
<script src="theme.js"></script>
</head>
<body>
<main class="doc">
  <nav class="doc-nav">
    <a href="index.html">← 全部方案</a>
    {lang_switch}
    <button class="doc-theme" type="button" data-plans-theme data-label-light="☀ 明亮" data-label-dark="☾ 暗黑" data-title-light="本页背景：明亮 · 点击切到暗黑（只影响本页，不改扩展设置）" data-title-dark="本页背景：暗黑 · 点击切到明亮（只影响本页，不改扩展设置）" aria-pressed="false">☾ 暗黑</button>
    <a class="doc-back-settings" href="../options.html#sec=tools">返回设置页「急救与工具」</a>
  </nav>
  <article class="doc-body">
{body}
  </article>
  <footer class="doc-foot">SilverFoxBlocker · 应急处置方案参考 · 本页由扩展内置文档生成，请勿手工编辑</footer>
</main>
</body>
</html>
"""

INDEX_SHELL = """<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>应急处置方案参考</title>
<style>{css}</style>
<script src="theme.js"></script>
</head>
<body>
<main class="doc doc-index">
  <nav class="doc-nav">
    {lang_switch}
    <button class="doc-theme" type="button" data-plans-theme data-label-light="☀ 明亮" data-label-dark="☾ 暗黑" data-title-light="本页背景：明亮 · 点击切到暗黑（只影响本页，不改扩展设置）" data-title-dark="本页背景：暗黑 · 点击切到明亮（只影响本页，不改扩展设置）" aria-pressed="false">☾ 暗黑</button>
    <a class="doc-back-settings" href="../options.html#sec=tools">← 返回设置页「急救与工具」</a>
  </nav>
  <h1>应急处置方案参考</h1>
  <p class="doc-lead">按场景整理的处置步骤；各页之间可以直接互跳，页首「全部方案」随时回到这里。共 {count} 篇。</p>
{body}
  <footer class="doc-foot">SilverFoxBlocker · 应急处置方案参考 · 本页由扩展内置文档生成，请勿手工编辑</footer>
</main>
</body>
</html>
"""


# 2026-12-05：英文版页面。与中文页同源（同一份 .txt 的 .en.txt 译文），
# 但必须是**生成期的独立静态页** —— 扩展页是 chrome-extension:// ，
# 浏览器内置翻译对这种协议不启用，运行期没有别的办法把正文变成英文。
DOC_SHELL_EN = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Emergency playbooks</title>
<style>{css}</style>
<script src="theme.js"></script>
</head>
<body>
<main class="doc">
  <nav class="doc-nav">
    <a href="index.en.html">← All playbooks</a>
    {lang_switch}
    <button class="doc-theme" type="button" data-plans-theme data-label-light="☀ Light" data-label-dark="☾ Dark" data-title-light="This page: light · click for dark (this page only; the extension setting is untouched)" data-title-dark="This page: dark · click for light (this page only; the extension setting is untouched)" aria-pressed="false">☾ Dark</button>
    <a class="doc-back-settings" href="../options.html#sec=tools">Back to Settings · Rescue &amp; Tools</a>
  </nav>
  <article class="doc-body">
{body}
  </article>
  <footer class="doc-foot">SilverFoxBlocker · Emergency playbooks · Generated from the documents bundled with the extension — do not edit by hand</footer>
</main>
</body>
</html>
"""

INDEX_SHELL_EN = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Emergency playbooks</title>
<style>{css}</style>
<script src="theme.js"></script>
</head>
<body>
<main class="doc doc-index">
  <nav class="doc-nav">
    {lang_switch}
    <button class="doc-theme" type="button" data-plans-theme data-label-light="☀ Light" data-label-dark="☾ Dark" data-title-light="This page: light · click for dark (this page only; the extension setting is untouched)" data-title-dark="This page: dark · click for light (this page only; the extension setting is untouched)" aria-pressed="false">☾ Dark</button>
    <a class="doc-back-settings" href="../options.html#sec=tools">← Back to Settings · Rescue &amp; Tools</a>
  </nav>
  <h1>Emergency playbooks</h1>
  <p class="doc-lead">Step-by-step playbooks by scenario. Pages link to each other; “All playbooks” at the top always brings you back here. {count} documents.</p>
{body}
  <footer class="doc-foot">SilverFoxBlocker · Emergency playbooks · Generated from the documents bundled with the extension — do not edit by hand</footer>
</main>
</body>
</html>
"""


def read_text(path):
    """UTF-8(BOM) → UTF-8 → GB18030。中文 Windows 的 .txt 常被记事本存成 ANSI。"""
    with open(path, 'rb') as f:
        raw = f.read()
    for enc in ('utf-8-sig', 'utf-8', 'gb18030'):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode('utf-8', 'replace')


def esc(s):
    return html.escape(s, quote=False)


def attr(s):
    return html.escape(s, quote=True)


def clean_url(target):
    """把链接目标分成（安全 href, 是否站外, 用于存在性检查的本地路径）。

    只放行 http(s) / mailto / 站内相对路径；javascript:、data: 一律降为 '#'。
    """
    t = (target or '').strip()
    low = t.lower()
    if low.startswith(('http://', 'https://')):
        return attr(t), True, None
    if low.startswith('mailto:'):
        return attr(t), True, None
    if low.startswith('#'):
        return attr(t), False, None
    if SCHEME.match(t):
        return '#', False, None
    path = t.split('#', 1)[0].split('?', 1)[0]
    return attr(quote(t, safe='-_.~/')), False, path


def resolve_ref(name, stems):
    """把文档里写的引用名对到真实方案。

    先精确匹配；不行再试「引用是某个方案名的后缀」——文档里常把
    「必读-疑似或已经遭遇银狐木马请看我」写成「疑似或已经遭遇银狐木马请看我」。
    只有唯一命中才算数，避免张冠李戴。
    """
    n = re.sub(r'\.(txt|html)$', '', (name or '').strip(), flags=re.I).strip()
    if not n:
        return None
    if n in stems:
        return n
    cands = [s for s in stems if s.endswith(n)]
    if len(cands) == 1:
        return cands[0]
    cands = [s for s in stems if n.endswith(s)]
    if len(cands) == 1:
        return cands[0]
    return None


def inline(text, links, stems=(), warn=None, en=False, en_stems=()):
    """行内标记。

    顺序很关键：链接要在**未转义**的原文上先切出来（否则 `&` 会被转义成 `&amp;`
    再进 href，变成双重编码），链接片段先挂成占位符，等整段转义完再放回去。

    2026-12-05：en=True 时（渲染 .en.txt）把站内 .html 一律换成 .en.html。
    没有英文译文的方案回退中文页 —— 宁可跳回中文，也不造死链。
    """
    held = []

    def localize(target):
        if not en or not target:
            return target
        base, sep, frag = target.partition('#')
        head, qsep, query = base.partition('?')
        if not head.lower().endswith('.html'):
            return target
        stem = head[:-5]
        if stem == 'index':
            head = 'index.en.html'
        elif stem in en_stems:
            head = stem + '.en.html'
        return head + qsep + query + sep + frag

    def hold(fragment):
        held.append(fragment)
        return '\x00%d\x00' % (len(held) - 1)

    def make(target, label):
        target = localize(target)
        href, external, path = clean_url(target)
        if path:
            links.append(path)
        extra = ' target="_blank" rel="noreferrer"' if external else ''
        return '<a href="%s"%s>%s</a>' % (href, extra, esc(label))

    def make_blank(target, label):
        """文档互链一律新标签页打开（阅读时原页不丢）。"""
        target = localize(target)
        href, _external, path = clean_url(target)
        if path:
            links.append(path)
        return '<a href="%s" target="_blank" rel="noreferrer">%s</a>' % (href, esc(label))

    def txt_refs(s):
        """把【…】引用变成指向同名 .html 的链接，显示名去掉扩展名。

        · 【不会修改hosts文件请看我.txt】→ 蓝色链接「不会修改hosts文件请看我」（去掉方头括号）
        · 【Ventoy文档】→ 同样成链（文档里本来就不写 .txt 也认）
        · 【常用工具集合…/不会处理…请看我.txt】→ 只链末尾文件名，目录前缀与【】原样保留
        · 裸写的「计算机锁机的一般通用解救方法.txt」同样变链接
        · 解析不到的一律原样保留（【关机】这类强调语、Readme.txt 都不会误伤）
        """
        def bracket(m):
            content = m.group(1)
            cut = max(content.rfind('/'), content.rfind('\\'))
            if cut >= 0:
                prefix, tail = content[:cut + 1], content[cut + 1:]
                stem = resolve_ref(tail, stems)
                if not stem:
                    return m.group(0)
                label = re.sub(r'\.txt$', '', tail, flags=re.I)
                return '【%s%s】' % (prefix, hold(make_blank(stem + '.html', label)))
            stem = resolve_ref(content, stems)
            if not stem:
                if '请看我' in content and warn is not None:
                    warn.append('引用找不到对应方案：%s' % content)
                return m.group(0)
            label = re.sub(r'\.txt$', '', content, flags=re.I)
            return hold(make_blank(stem + '.html', label))

        s = BRACKET_REF.sub(bracket, s)

        # 裸文件名：只认「恰好等于某个方案名」的，避免把路径里的 Readme.txt 也链上。
        # 长名字先替换，防止短名吃掉长名的尾巴。
        for stem in sorted(stems, key=len, reverse=True):
            pat = re.compile(r'(?<![A-Za-z0-9_./\\-])' + re.escape(stem) + r'\.txt(?![.A-Za-z0-9])', re.I)
            s = pat.sub(lambda m, stem=stem: hold(make_blank(stem + '.html', stem)), s)

        # 裸 URL：网盘分享页这种「整段文字里就一条链接」的长串，点得动比看得见更有用
        def bare(m):
            raw = m.group(0)
            url = raw.rstrip('.,;:!?')
            return hold(make(url, url)) + raw[len(url):]

        s = BARE_URL.sub(bare, s)
        return s

    def wiki(m):
        target = m.group(1).strip()
        label = (m.group(2) or m.group(1)).strip()
        if not (target.endswith('.html') or SCHEME.match(target) or target.startswith('#')):
            target += '.html'
        return hold(make(target, label))

    s = WIKI.sub(wiki, text)
    s = MDLINK.sub(lambda m: hold(make(m.group(2), m.group(1))), s)
    s = txt_refs(s)
    s = esc(s)
    s = re.sub(r'\*\*(.+?)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'`([^`]+)`', r'<code>\1</code>', s)
    s = re.sub('\x00(\\d+)\x00', lambda m: held[int(m.group(1))], s)
    return s


CODE_LINE = re.compile(
    # 2026-12-05：原来第 1 条是 `[{};]` —— 只要出现分号/花括号就当成代码。
    # 中文文档几乎不用 ASCII 分号，所以没暴露问题；英文正文里「…; …」很常见，
    # 一行普通说明会被整段渲染成 <pre>，标题还会被 code_flags 连带判成注释。
    # 现在只认「单独成行的花括号」与「行尾分号」，并给语言关键字加上下文要求
    # （`if (...)` / `if (...) {`、`public class Foo`），避免 `If you…` / `From a…`
    # 这类英文句子被误判。
    r'^\s*[{}]\s*$'                                     # 单独成行的 { }（C / JS 块边界）
    r'|;\s*$'                                            # 行尾分号
    r'|^\s*\[[A-Za-z_]\w*\s*\('                          # [DllImport(...)] / [StructLayout(...)]
    r'|^\s*(?:public|private|protected|internal|static|class|struct|namespace|using|void|int|string|bool|byte|long|double|float|char|var|def|function)\s+\w'
    r'|^\s*(?:if|for|while|switch|catch|else|try|do|finally)\b[^\n]*[({;]\s*$'
    r'|^\s*//'                                          # C# / JS 行注释
    r'|^\s*(?:Write-Host|Write-Output|Add-Type|Set-Item|Get-Item|New-Item|Remove-Item|reg\s)\b'
    r"|^\s*['\"]{2,}\s*$"                                # here-string / 三引号收尾
    r'|^\s*"'                                             # 以引号开头的续行（脚本参数）
    r'|^\s*\$'                                            # PowerShell 变量行
    r'|^\s*[)\]]+\s*$'                                   # 单独一行的右括号
    r'|^\s*"@?\s*$'                                     # here-string 收尾的单独一行
    r'|[A-Za-z_]\w*\s*=\s*\S'                           # x = ...
    , re.I)


def is_code_line(line):
    s = line.strip()
    return bool(s) and bool(CODE_LINE.search(line))


def code_flags(lines):
    """逐行判定「这行属于代码」。

    除 CODE_LINE 外，还要救一种常见写法：脚本开头的 PowerShell / Shell 注释块
    以 `#` 起头（`# 脚本名称：…`）。Markdown 的 `# ` 标题也是这个形状，
    区别在**上下文**：连续 3 行以上、或紧挨着代码行的，按注释算；
    孤零零一行的才当标题。
    """
    flags = [is_code_line(l) for l in lines]
    i, n = 0, len(lines)
    while i < n:
        if lines[i].lstrip().startswith('#'):
            j = i
            while j < n and lines[j].lstrip().startswith('#'):
                j += 1
            near_code = any(flags[k] for k in range(max(0, i - 2), min(n, j + 2)))
            if (j - i) >= 3 or near_code:
                for k in range(i, j):
                    flags[k] = True
            i = j
        else:
            i += 1
    return flags


def find_code_ranges(lines):
    """找连续代码行（允许中间夹空行），返回 {起始行: 结束行}。

    为什么要单独成块：文档里有整段 C# 代码与命令清单，按普通段落会把
    注释用的对齐空格、缩进层级全部交给 CSS 折行，粘出去就不能用了。
    """
    flags = code_flags(lines)
    ranges = {}
    i, n = 0, len(lines)
    while i < n:
        if not flags[i]:
            i += 1
            continue
        start = i
        count = 0
        last = i
        j = i
        while j < n:
            if not lines[j].strip():
                k = j
                while k < n and not lines[k].strip():
                    k += 1
                # 最多跨 2 个空行继续算同一块；再远就不是同一段代码了
                if k < n and flags[k] and (k - j) <= 2:
                    j = k
                    continue
                break
            if not flags[j]:
                break
            count += 1
            last = j
            j += 1
        long_enough = count >= 3 or (count >= 2 and ';' in ''.join(lines[start:last + 1]))
        if long_enough:
            ranges[start] = last
            i = last + 1
        else:
            i = start + 1
    return ranges


def is_table_line(line):
    """分栏行：去掉行首缩进之后，行内仍有 Tab 或「两个以上连续空格」。

    只看**行首**缩进的（`\\ti.修改hosts`、`    四个空格的子项`）是缩进段落，不是分栏。
    这是最容易搞错的一处：整篇带 Tab 缩进的列表若按分栏处理，会变成一堆单列表格。
    """
    t = line.lstrip()
    if not t.strip():
        return False
    if '\t' in t:
        return True
    return bool(re.search(r'\S {2,}\S', t))


def split_cells(line):
    """按 Tab / 两个以上空格切列；列内的单个空格原样保留。"""
    return [c.strip() for c in re.split(r'\t+| {2,}', line.strip()) if c.strip()]


def find_table_ranges(lines, skip):
    """找连续分栏行（允许中间夹空行），返回 {起始行: 结束行}。

    skip 里是代码 / 标题 / 列表 / 分隔线：代码块里的对齐空格属于代码，
    拆成表格会把脚本拆碎，所以分栏判定不碰它们。
    """
    flags = [False if skip.get(i) else is_table_line(l) for i, l in enumerate(lines)]
    ranges = {}
    i, n = 0, len(lines)
    while i < n:
        if not flags[i]:
            i += 1
            continue
        start = i
        last = i
        count = 0
        j = i
        while j < n:
            if not lines[j].strip():
                k = j
                while k < n and not lines[k].strip():
                    k += 1
                if k < n and flags[k] and (k - j) <= 2:
                    j = k
                    continue
                break
            if not flags[j]:
                break
            count += 1
            last = j
            j += 1
        if count >= 2:
            ranges[start] = last
            i = last + 1
        else:
            i = start + 1
    return ranges


def render_table(rows, links, stems, warn, en=False, en_stems=()):
    """把等宽对齐的行转成真表格：列由浏览器对齐，单元格内长文正常折行。

    txt 里靠 Tab / 空格凑出来的列，直接当正文（比例字体）显示时，第二行起会顶到
    左边，看着全是锯齿；当 <pre> 又要求字体把汉字画成两个字符宽，Consolas/雅黑
    这套组合做不到。真表格是唯一稳的解法。
    """
    width = max(len(r) for r in rows)
    # 列数取「出现最多的那个」：源文件里偶尔多一个 Tab（`病毒生成器<Tab>病毒<Tab>作者可以…`）
    # 会凭空多出一列，按最大值建表就会给每一行都加个空列，整张表看着像错位。
    counts = [len(r) for r in rows]
    width = max(set(counts), key=lambda c: (counts.count(c), c))
    fixed = []
    for r in rows:
        if len(r) > width:
            r = r[:width - 1] + [' '.join(r[width - 1:])]
        fixed.append(r + [''] * (width - len(r)))
    rows = fixed
    head = rows[0]
    header = (len(rows) > 1 and width >= 2 and all(head)
              # 2026-12-05：8 → 12。中文表头都是 2~5 个字，英文表头常见的
              # Principle / Definition / Description 会被 8 这个阈值挡掉，
              # 整张表就没有表头了；12 仍然只覆盖「短词标签」，不会把正文当表头。
              and all(len(c) <= 12 for c in head))
    body = rows[1:] if header else rows

    def cell(tag, text):
        return '<%s>%s</%s>' % (tag, inline(text, links, stems, warn, en, en_stems), tag)

    out = ['<div class="doc-table-wrap">', '<table class="doc-table">']
    if header:
        out.append('<thead><tr>%s</tr></thead>' % ''.join(cell('th', c) for c in head))
    out.append('<tbody>')
    for r in body:
        out.append('<tr>%s</tr>' % ''.join(cell('td', c) for c in r))
    out.append('</tbody>')
    out.append('</table>')
    out.append('</div>')
    return '\n'.join(out)


def render_body(text, links, stems=(), warn=None, en=False, en_stems=()):
    """逐行状态机：代码块 / 段落 / 列表 / 引用 / 标题 / 分隔线。

    排版保真（2026-12-05）：
      · Tab 一律按 4 个空格展开（含代码内部的对齐）；
      · 段落内保留源文件的换行（<br>），不再把多行拼成一段；
      · 连续代码行单独成 <pre>，缩进与列对齐原样保留；
      · 连续分栏行（Tab / 多空格对齐）转成 <table>，列对齐由浏览器保证；
      · 行首空白不再 strip，靠 p 的 white-space: pre-wrap 显示出来。
    """
    lines = [l.replace('\t', '    ').rstrip()
             for l in text.replace('\r\n', '\n').replace('\r', '\n').split('\n')]
    # 分栏判定必须看**未展开**的原文：展开后就没法区分 Tab 与四个空格，
    # 而 `\\ti.xxx` 这种缩进段落必须排除在外。
    raw_lines = [l.rstrip() for l in text.replace('\r\n', '\n').replace('\r', '\n').split('\n')]
    code_at = find_code_ranges(lines)
    code_flags_ = code_flags(lines)
    skip = {}
    for k, l in enumerate(lines):
        if (code_flags_[k] or HEADING.match(l) or HR.match(l.strip())
                or UL.match(l) or OL.match(l) or QUOTE.match(l)):
            skip[k] = True
    table_at = find_table_ranges(raw_lines, skip)
    out = []
    buf = []
    mode = None

    def flush():
        nonlocal buf, mode
        if not buf:
            mode = None
            return
        if mode == 'ul':
            out.append('<ul>\n' + '\n'.join('<li>%s</li>' % inline(x, links, stems, warn, en, en_stems) for x in buf) + '\n</ul>')
        elif mode == 'ol':
            out.append('<ol>\n' + '\n'.join('<li>%s</li>' % inline(x, links, stems, warn, en, en_stems) for x in buf) + '\n</ol>')
        elif mode == 'quote':
            out.append('<blockquote><p>%s</p></blockquote>' % '<br>'.join(inline(x, links, stems, warn, en, en_stems) for x in buf))
        else:
            # 逐行 inline、用 <br> 连接：源文件怎么换行，页面上就怎么换行
            out.append('<p>%s</p>' % '<br>'.join(inline(x, links, stems, warn, en, en_stems) for x in buf))
        buf = []
        mode = None

    i = 0
    while i < len(lines):
        line = lines[i]

        if i in code_at:
            flush()
            end = code_at[i]
            block = '\n'.join(lines[i:end + 1]).strip('\n')
            out.append('<pre class="doc-pre">%s</pre>' % esc(block))
            i = end + 1
            continue

        if not line.strip():
            flush()
            i += 1
            continue

        m = HEADING.match(line)
        if m:
            flush()
            head_text = m.group(2).strip()
            if not re.search(r'[0-9A-Za-z\u4e00-\u9fff]', head_text):
                # `# ==========`：手写文档里的分隔线，不是标题。渲染成 <hr>，
                # 否则页面上会多出一个「一长串等号」的大号标题。
                out.append('<hr>')
                i += 1
                continue
            level = len(m.group(1))
            out.append('<h%d>%s</h%d>' % (level, inline(m.group(2), links, stems, warn, en, en_stems), level))
            i += 1
            continue

        if HR.match(line.strip()):
            flush()
            out.append('<hr>')
            i += 1
            continue

        if i in table_at:
            flush()
            end = table_at[i]
            rows = [split_cells(lines[k]) for k in range(i, end + 1) if lines[k].strip()]
            if len(rows) >= 2 and max(len(r) for r in rows) >= 2:
                out.append(render_table(rows, links, stems, warn, en, en_stems))
                i = end + 1
                continue
            # 只有一列（其实是靠空格对齐的缩进段落）：落回普通段落，别做成单列表格

        m = OL.match(line)
        if m and not UL.match(line):
            if mode != 'ol':
                flush()
                mode = 'ol'
            buf.append(m.group(1))
            i += 1
            continue

        m = UL.match(line)
        if m:
            if mode != 'ul':
                flush()
                mode = 'ul'
            buf.append(m.group(1))
            i += 1
            continue

        m = QUOTE.match(line)
        if m:
            if mode != 'quote':
                flush()
                mode = 'quote'
            buf.append(m.group(1))
            i += 1
            continue

        if mode in ('ul', 'ol', 'quote'):
            flush()
        mode = 'p'
        buf.append(line)
        i += 1

    flush()
    return '\n'.join(out)


def plain(s):
    """去掉行内标记，用于 <title> 与目录摘要。"""
    s = BRACKET_REF.sub(lambda m: re.sub(r'\.txt$', '', m.group(1), flags=re.I), s)
    s = WIKI.sub(lambda m: (m.group(2) or m.group(1)), s)
    s = MDLINK.sub(lambda m: m.group(1), s)
    s = re.sub(r'\*\*(.+?)\*\*', r'\1', s)
    s = re.sub(r'`([^`]+)`', r'\1', s)
    return s.strip()


def first_heading(text):
    """取第一个 `# ` 标题，跳过「假标题」。

    两类别踩的坑：
      · 脚本注释块里的 `# 脚本名称：…` / `# ==========` —— 与代码混在一起，算注释；
      · `# ======================================` —— 只有一个符号的「标题」，不是标题。
    真标题至少含一个字母 / 汉字 / 数字，否则宁可回落到文件名。
    """
    lines = [l.rstrip() for l in text.replace('\r\n', '\n').replace('\r', '\n').split('\n')]
    flags = code_flags(lines)
    for i, line in enumerate(lines):
        if flags[i]:
            continue
        m = HEADING.match(line)
        if not m or len(m.group(1)) != 1:
            continue
        title = plain(m.group(2)).strip()
        if not title:
            continue
        if not re.search(r'[0-9A-Za-z\u4e00-\u9fff]', title):
            continue
        return title
    return ''


def first_paragraph(text, limit=90):
    """目录摘要：第一段正文（跳过标题 / 列表 / 引用 / 分隔线）。"""
    for line in text.replace('\r\n', '\n').split('\n'):
        s = line.strip()
        if not s or HEADING.match(s) or UL.match(s) or OL.match(s) or QUOTE.match(s) or HR.match(s):
            continue
        p = plain(s)
        if p:
            return p if len(p) <= limit else p[:limit].rstrip() + '…'
    return ''


def natkey(name):
    """自然排序：方案 2 排在 方案 10 前面。"""
    out = []
    for part in re.split(r'(\d+)', name):
        if part.isdigit():
            out.append((0, int(part), ''))
        else:
            out.append((1, 0, part.lower()))
    return out


def collect_sources(src_dir):
    plans = []
    skipped = []
    for name in sorted(os.listdir(src_dir)):
        if not name.lower().endswith('.txt'):
            continue
        # 2026-12-05：`xxx.en.txt` 是英文译文，不是独立方案 —— 它跟着 xxx.txt 生成英文页。
        if name.lower().endswith('.en.txt'):
            continue
        if name.startswith(SKIP_PREFIX) or name.lower() in SKIP_NAMES:
            skipped.append(name)
            continue
        stem = os.path.splitext(name)[0]
        if stem.lower() == RESERVED_STEM:
            skipped.append(name)
            continue
        plans.append((stem, os.path.join(src_dir, name)))
    plans.sort(key=lambda x: natkey(x[0]))
    return plans, skipped


def collect_translations(src_dir):
    """英文译文表：`方案名.en.txt`。没有译文的方案不生成英文页（保持旧行为）。

    这一层不猜、不机翻：译文必须是同目录里存在的另一份 .txt。少了就当没有，
    目录页与页首也不出现 English 入口 —— 不给用户一个点进去还是中文的按钮。
    """
    out = {}
    for name in sorted(os.listdir(src_dir)):
        low = name.lower()
        if not low.endswith('.en.txt'):
            continue
        stem = name[:-len('.en.txt')]
        if not stem or stem.lower() == RESERVED_STEM:
            continue
        if os.path.exists(os.path.join(src_dir, stem + '.txt')):
            out[stem] = os.path.join(src_dir, name)
    return out


def card_html(idx, title, desc, href):
    """目录卡片。中英两份目录共用同一种结构（卡片样式只有一处定义）。"""
    return (
        '<a class="plan-card" href="%s" target="_blank" rel="noreferrer">\n'
        '  <span class="plan-idx">%s</span>\n'
        '  <span class="plan-body"><span class="plan-t">%s</span>%s</span>\n'
        '</a>' % (
            attr(href), idx, esc(title),
            ('\n    <span class="plan-d">%s</span>' % esc(desc)) if desc else ''
        ))


def index_rows(plans, paths, suffix):
    """目录条目：编号 / 标题 / 摘要 / 目标。中英两份目录共用这一套编号规则。

    编号：文件名自带序号（`0.网盘.txt`）就用它，其余按出现顺序两位编号。
    自带序号的不占顺序号，否则「0.网盘」会把后面整体顶成 02、03…（凑不出 01）。
    """
    rows = []
    seq = 0
    for stem, _path in plans:
        path = paths.get(stem)
        if not path:
            continue
        text = read_text(path)
        title = first_heading(text) or stem
        desc = first_paragraph(text)
        num = re.match(r'^(\d+)\s*[._、．]', stem)
        if num:
            # 2026-12-06：自带序号补齐两位 —— 「0.网盘」在目录里显示为 00，与 01/02… 对齐；
            #   三位及以上的序号保持原样，不截断。
            idx = num.group(1).zfill(2)
        else:
            seq += 1
            idx = '%02d' % seq
        rows.append((idx, title, desc, quote(stem + suffix, safe='-_.~/')))
    return rows


def build(src_dir, out_dir=None):
    """返回 ({产物文件名: 内容}, 警告列表)。out_dir 仅用于判断「已有 HTML」与清理提示。"""
    plans, _skipped = collect_sources(src_dir)
    ens = collect_translations(src_dir)
    en_stems = set(ens)
    stems = [stem for stem, _path in plans]
    files = {}
    warnings = []

    for stem, path in plans:
        text = read_text(path)
        links = []
        ref_warn = []
        body = render_body(text, links, stems, ref_warn)
        warnings.extend('%s → %s' % (os.path.basename(path), w) for w in ref_warn)
        title = first_heading(text) or stem
        # 文档大多不写 `# 标题`（手写 txt 的习惯），页面上就会从正文直接开始。
        # 有真标题的照旧；没有的补一个，用目录卡片同名的那句当页首标题。
        if '<h1>' not in body:
            body = '<h1>%s</h1>\n%s' % (esc(title), body)
        switch = ''
        if stem in en_stems:
            switch = '<a class="doc-lang" href="%s.en.html">English</a>' % attr(quote(stem, safe='-_.~/'))
        files[stem + '.html'] = DOC_SHELL.format(title=attr(title), css=DOC_CSS, body=body, lang_switch=switch)

    # 英文页（2026-12-05）：只在有 `xxx.en.txt` 时生成。链接走 .en.html，
    # 目录页与页首的 English / 中文 入口互相指；没有译文的方案不加切换按钮。
    for stem, path in plans:
        if stem not in ens:
            continue
        text = read_text(ens[stem])
        links = []
        ref_warn = []
        body = render_body(text, links, stems, ref_warn, en=True, en_stems=en_stems)
        warnings.extend('%s → %s' % (os.path.basename(ens[stem]), w) for w in ref_warn)
        title = first_heading(text) or stem
        if '<h1>' not in body:
            body = '<h1>%s</h1>\n%s' % (esc(title), body)
        switch = '<a class="doc-lang" href="%s.html">中文</a>' % attr(quote(stem, safe='-_.~/'))
        files[stem + '.en.html'] = DOC_SHELL_EN.format(
            title=attr(title), css=DOC_CSS, body=body, lang_switch=switch)

    known = set(files)
    if out_dir and os.path.isdir(out_dir):
        for name in os.listdir(out_dir):
            if name.lower().endswith('.html') and name != 'index.html':
                known.add(name)

    # 交叉链接自检：目标必须在本次产物或已有 HTML 里，否则写清楚是谁指向了哪里
    for stem, path in plans:
        text = read_text(path)
        links = []
        render_body(text, links, stems)
        for target in links:
            if not target.lower().endswith('.html'):
                continue
            if unquote(target) not in known:
                warnings.append('%s → %s（目标不存在）' % (os.path.basename(path), target))

    # 英文页同样查一遍：英文页里的链接已经被 inline 改成 .en.html，
    # 若某篇没译文会回退中文页（存在的），所以这里只会抓到真·死链。
    for stem, path in ens.items():
        text = read_text(path)
        links = []
        render_body(text, links, stems, en=True, en_stems=en_stems)
        for target in links:
            if not target.lower().endswith('.html'):
                continue
            if unquote(target) not in known:
                warnings.append('%s → %s（目标不存在）' % (os.path.basename(path), target))

    # 2026-12-05：目录卡片改成 index_rows() + card_html()，中英两份目录共用同一套
    # 编号与卡片结构（改样式只改一处）。旧的原地拼串留在注释里，方便回退。
    # cards = []
    # seq = 0
    # for _i, (stem, path) in enumerate(plans, 1):
    #     text = read_text(path)
    #     title = first_heading(text) or stem
    #     desc = first_paragraph(text)
    #     num = re.match(r'^(\d+)\s*[._、．]', stem)
    #     if num:
    #         idx = num.group(1)
    #     else:
    #         seq += 1
    #         idx = '%02d' % seq
    #     cards.append(
    #         '<a class="plan-card" href="%s" target="_blank" rel="noreferrer">\n'
    #         '  <span class="plan-idx">%s</span>\n'
    #         '  <span class="plan-body"><span class="plan-t">%s</span>%s</span>\n'
    #         '</a>' % (
    #             attr(quote(stem + '.html', safe='-_.~/')), idx, esc(title),
    #             ('\n    <span class="plan-d">%s</span>' % esc(desc)) if desc else ''
    #         ))
    cards = [card_html(*row) for row in index_rows(plans, dict(plans), '.html')]

    if cards:
        body = '<div class="plan-list">\n' + '\n'.join(cards) + '\n</div>'
    else:
        # 面向使用者的一句话；「怎么加方案」写在 ui/plans/README.md，不塞进页面
        body = '<div class="doc-empty">暂未收录方案，后续版本会补充。</div>'

    idx_switch = ''
    if en_stems:
        idx_switch = '<a class="doc-lang" href="index.en.html">English</a>'
    files['index.html'] = INDEX_SHELL.format(
        css=DOC_CSS, count=len(plans), body=body, lang_switch=idx_switch)

    # 英文目录：只列有译文的方案；编号规则与中文目录相同。
    if en_stems:
        en_plans = [(stem, path) for stem, path in plans if stem in ens]
        en_cards = [card_html(*row) for row in index_rows(en_plans, ens, '.en.html')]
        en_body = ('<div class="plan-list">\n' + '\n'.join(en_cards) + '\n</div>'
                   if en_cards else
                   '<div class="doc-empty">No playbooks yet. More will be added in later releases.</div>')
        files['index.en.html'] = INDEX_SHELL_EN.format(
            css=DOC_CSS, count=len(en_cards), body=en_body,
            lang_switch='<a class="doc-lang" href="index.html">中文</a>')

    # 已经被删掉的方案：产物还在磁盘上，会留在扩展包里 —— 只提示，不自动删（不碰用户文件）
    if out_dir and os.path.isdir(out_dir):
        for name in sorted(os.listdir(out_dir)):
            if name.lower().endswith('.html') and name not in files:
                warnings.append('%s（源 txt 已不存在，产物仍留在目录里）' % name)

    return files, warnings


def doc_count(files):
    return len([n for n in files if n.endswith('.html') and n != 'index.html' and not n.endswith('.en.html')])


def en_count(files):
    return len([n for n in files if n.endswith('.en.html') and n != 'index.en.html'])


def main(argv=None):
    ap = argparse.ArgumentParser(description='应急处置方案 .txt → .html')
    ap.add_argument('--src', default=DEFAULT_DIR, help='源目录（默认 ui/plans）')
    ap.add_argument('--out', default=None, help='产物目录（默认与源相同）')
    ap.add_argument('--check', action='store_true', help='只校验，不写盘')
    args = ap.parse_args(argv)

    src = os.path.abspath(args.src)
    out = os.path.abspath(args.out) if args.out else src
    if not os.path.isdir(src):
        print('!! 源目录不存在：%s' % src)
        return 2

    files, warnings = build(src, out)
    for w in warnings:
        print('!! %s' % w)

    if args.check:
        bad = 0
        for name, content in files.items():
            p = os.path.join(out, name)
            if not os.path.exists(p):
                print('!! 缺少产物：%s' % name)
                bad += 1
                continue
            if read_text(p) != content:
                print('!! 产物过期：%s（txt 改过但没重新生成）' % name)
                bad += 1
        if warnings:
            bad += 1
        print('检查完成：%d 篇方案（英文 %d 篇），%d 处问题' % (doc_count(files), en_count(files), bad))
        return 1 if bad else 0

    os.makedirs(out, exist_ok=True)
    for name, content in files.items():
        with io.open(os.path.join(out, name), 'w', encoding='utf-8', newline='\n') as f:
            f.write(content)
    print('已生成 %d 篇方案（英文 %d 篇）+ 目录页 → %s' % (doc_count(files), en_count(files), out))
    return 0


if __name__ == '__main__':
    sys.exit(main())
