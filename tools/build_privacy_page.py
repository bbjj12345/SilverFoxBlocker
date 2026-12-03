#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 PRIVACY.md 里的英文政策生成为 docs/privacy/index.html（GitHub Pages 用）。

为什么生成而不是手抄一份 HTML：隐私政策是 Chrome 审核要打开的页面，最怕
「md 更新了、网页还是旧的」。这里以 PRIVACY.md 为唯一来源，改完 md 跑一次
本脚本即可，页面不会漂移。

只实现本文件实际用到的 Markdown 子集：标题、段落、无序/有序列表、表格、
水平线、**粗体**、`行内代码`、[链接](url)。不引入第三方依赖。
"""
import io, os, re, html, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'PRIVACY.md')
OUT_DIR = os.path.join(ROOT, 'docs', 'privacy')
OUT = os.path.join(OUT_DIR, 'index.html')

MARK = '# English Version (full policy)'


def inline(text):
    t = html.escape(text, quote=False)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', r'<a href="\2" rel="noreferrer noopener" target="_blank">\1</a>', t)
    return t


def convert(md_lines):
    out, i = [], 0
    n = len(md_lines)
    while i < n:
        line = md_lines[i].rstrip()
        if not line.strip():
            i += 1
            continue
        if line.strip() == '---':
            out.append('<hr>'); i += 1; continue
        m = re.match(r'^(#{1,4})\s+(.*)$', line)
        if m:
            lvl = len(m.group(1))
            out.append('<h%d>%s</h%d>' % (lvl, inline(m.group(2)), lvl))
            i += 1; continue
        # 表格：连续的 | 行，第二行是分隔行
        if line.lstrip().startswith('|') and i + 1 < n and re.match(r'^\s*\|[\s:|-]+\|\s*$', md_lines[i + 1]):
            head = [c.strip() for c in line.strip().strip('|').split('|')]
            rows = []
            i += 2
            while i < n and md_lines[i].lstrip().startswith('|'):
                rows.append([c.strip() for c in md_lines[i].strip().strip('|').split('|')])
                i += 1
            t = ['<div class="tw"><table><thead><tr>']
            t += ['<th>%s</th>' % inline(c) for c in head]
            t.append('</tr></thead><tbody>')
            for r in rows:
                t.append('<tr>' + ''.join('<td>%s</td>' % inline(c) for c in r) + '</tr>')
            t.append('</tbody></table></div>')
            out.append(''.join(t)); continue
        # 列表（支持一级嵌套 + 缩进续行）
        if re.match(r'^\s*([-*]|\d+\.)\s+', line):
            ordered = bool(re.match(r'^\s*\d+\.\s+', line))
            tag = 'ol' if ordered else 'ul'
            base = len(line) - len(line.lstrip())
            nodes = []          # [本级文本, [子项文本, ...]]
            while i < n:
                cur = md_lines[i]
                if not cur.strip():
                    break
                m = re.match(r'^(\s*)([-*]|\d+\.)\s+(.*)$', cur)
                if m:
                    ind = len(m.group(1))
                    if ind <= base:
                        nodes.append([m.group(3).strip(), []])
                    elif nodes:
                        nodes[-1][1].append(m.group(3).strip())
                    else:
                        break
                elif nodes and (len(cur) - len(cur.lstrip())) > base:
                    # 缩进续行：并回最近一个条目（有子项时并到子项）
                    if nodes[-1][1]:
                        nodes[-1][1][-1] += ' ' + cur.strip()
                    else:
                        nodes[-1][0] += ' ' + cur.strip()
                else:
                    break
                i += 1
            parts = []
            for lead, subs in nodes:
                if subs:
                    parts.append('<li>%s<ul>%s</ul></li>'
                                 % (inline(lead), ''.join('<li>%s</li>' % inline(s) for s in subs)))
                else:
                    parts.append('<li>%s</li>' % inline(lead))
            out.append('<%s>%s</%s>' % (tag, ''.join(parts), tag))
            continue
        # 段落：连续非空行合并
        buf = [line.strip()]
        i += 1
        while i < n and md_lines[i].strip() and not re.match(r'^(#{1,4}\s|\s*[-*]\s|\s*\d+\.\s|\||---)', md_lines[i]):
            buf.append(md_lines[i].strip()); i += 1
        out.append('<p>%s</p>' % '<br>'.join(inline(x) for x in buf))
    return '\n'.join(out)


def main():
    raw = io.open(SRC, encoding='utf-8').read()
    if MARK not in raw:
        raise SystemExit('PRIVACY.md 里找不到英文政策标题：%s' % MARK)
    en = raw.split(MARK, 1)[1]
    body = '<h1>Privacy Policy</h1>\n' + convert(en.split('\n'))

    tpl = u"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SilverFoxBlocker — Privacy Policy</title>
<meta name="description" content="SilverFoxBlocker privacy policy: all detection runs locally; no account, no analytics, no data sale.">
<style>
  :root {
    color-scheme: light dark;
    --bg: #f7f9fc; --fg: #1b2333; --muted: #5a6a85; --card: #fff;
    --line: #e2e8f2; --code: #eef2f9; --accent: #2f6fe4;
  }
  @media (prefers-color-scheme: dark) {
    :root { --bg: #0f1420; --fg: #dfe7f5; --muted: #93a3bd; --card: #151c2b;
            --line: #263248; --code: #1c2637; --accent: #7db4ff; }
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--fg);
    font: 16px/1.75 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
          "Helvetica Neue", Arial, "Noto Sans", "PingFang SC", "Microsoft YaHei", sans-serif;
    -webkit-text-size-adjust: 100%;
  }
  .wrap { max-width: 860px; margin: 0 auto; padding: 40px 20px 80px; }
  header.top {
    display: flex; flex-wrap: wrap; gap: 10px; align-items: baseline;
    justify-content: space-between; margin-bottom: 28px;
  }
  header.top .brand { font-weight: 800; font-size: 18px; letter-spacing: -.01em; }
  header.top nav a { color: var(--accent); text-decoration: none; font-size: 14px; margin-left: 14px; }
  header.top nav a:hover { text-decoration: underline; }
  main {
    background: var(--card); border: 1px solid var(--line); border-radius: 14px;
    padding: 32px clamp(16px, 4vw, 44px);
  }
  h1 { font-size: 28px; line-height: 1.3; margin: 0 0 8px; letter-spacing: -.02em; }
  h2 { font-size: 20px; margin: 36px 0 12px; padding-top: 14px; border-top: 1px solid var(--line); }
  h3 { font-size: 17px; margin: 26px 0 10px; }
  h4 { font-size: 15px; margin: 20px 0 8px; color: var(--muted); }
  p { margin: 10px 0; }
  ul, ol { margin: 10px 0; padding-left: 24px; }
  li { margin: 6px 0; }
  a { color: var(--accent); }
  code {
    background: var(--code); border-radius: 5px; padding: 1px 5px;
    font: 13.5px/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    word-break: break-word;
  }
  hr { border: 0; border-top: 1px solid var(--line); margin: 28px 0; }
  .tw { overflow-x: auto; margin: 16px 0; }
  table { border-collapse: collapse; width: 100%; font-size: 14.5px; }
  th, td { border: 1px solid var(--line); padding: 9px 12px; text-align: left; vertical-align: top; }
  th { background: var(--code); font-weight: 700; }
  footer { margin-top: 28px; color: var(--muted); font-size: 13px; }
  @media (max-width: 560px) { body { font-size: 15.5px; } main { border-radius: 0; border-left: 0; border-right: 0; } }
</style>
</head>
<body>
<div class="wrap">
  <header class="top">
    <div class="brand">SilverFoxBlocker</div>
    <nav>
      <a href="./">English</a>
      <a href="https://github.com/bbjj12345/SilverFoxBlocker/blob/main/PRIVACY.md">中文版</a>
      <a href="https://github.com/bbjj12345/SilverFoxBlocker">GitHub</a>
    </nav>
  </header>
  <main>
@@BODY@@
  </main>
  <footer>
    Generated from PRIVACY.md by tools/build_privacy_page.py — do not edit this file by hand.
  </footer>
</div>
</body>
</html>
""".replace("@@BODY@@", body)

    os.makedirs(OUT_DIR, exist_ok=True)
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(tpl)
    print('wrote %s (%d bytes)' % (os.path.relpath(OUT, ROOT), len(tpl.encode('utf-8'))))


if __name__ == '__main__':
    sys.exit(main())
