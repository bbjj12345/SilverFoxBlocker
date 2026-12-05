#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把 tools/i18n_src_*.tsv（中文片段 → 英文）编译成 ui/i18n-en.js。

为什么用「片段」而不是整串：界面里有很多长段落（急救教程、API 申请步骤），
手抄整串极易抄错一个标点，导致运行期匹配不上又很难发现。这里允许只写一个
足够独特的片段，由脚本在真实字符串集合里解析出唯一整串；片段命中 0 条或
多条时直接报错，不会悄悄写出错键。

输入：
  tools/i18n_src_a.tsv …  每行「片段 <TAB> 英文」，以 # 开头为注释
  tools/i18n_extra.json   可选，{「中文整串」: 「英文」}；键必须与源码里的字符串完全一致
  真实字符串集合 = ui/options.html 文本节点 ∪ ui/options.js 字符串字面量
                 ∪ ui/popup.html 文本节点 ∪ ui/popup.js 字面量
输出：
  ui/i18n-en.js（CRLF，UTF-8 无 BOM）
"""
import io, os, re, sys, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CN = re.compile(r'[\u4e00-\u9fa5]')


VOID_TAGS = {'br', 'img', 'input', 'hr', 'meta', 'link', 'source', 'area',
             'base', 'col', 'embed', 'param', 'track', 'wbr'}


def _decode_entities(t):
    return (t.replace('&nbsp;', ' ').replace('&lt;', '<').replace('&gt;', '>')
            .replace('&quot;', '"').replace('&#39;', "'").replace('&#10;', '\n')
            .replace('&amp;', '&'))


def html_text_nodes(path):
    s = io.open(path, encoding='utf-8').read()
    s = re.sub(r'<!--[\s\S]*?-->', '', s)
    s = re.sub(r'<(script|style)[\s\S]*?</\1>', '', s, flags=re.I)
    out = []

    def emit(txt):
        t = re.sub(r'\s+', ' ', _decode_entities(txt)).strip()
        if t and CN.search(t):
            out.append(t)

    # ★ 2026-12-05：`data-i18n-skip` 的子树在运行时**不翻译**（ui/i18n.js 的
    #   walkText 见到就整块跳过，用于照搬作者原文的长篇说明）。生成器原先不认这个
    #   属性，于是要求为这些「永远不会被翻译」的段落准备译文——既抄不完，也会让
    #   词典里堆满死键。这里按标签出入栈跳过整棵子树，顺带连它的 title / alt 一起跳。
    stack = []          # [(tag, entered_skip)]
    skip = 0
    pos = 0
    for m in re.finditer(r'<[^>]+>', s):
        if skip == 0:
            emit(s[pos:m.start()])
        tag = m.group(0)
        nm = re.match(r'</?\s*([a-zA-Z0-9]+)', tag)
        pos = m.end()
        if not nm:
            continue
        name = nm.group(1).lower()
        if tag.startswith('</'):
            while stack:
                top, ent = stack.pop()
                if ent:
                    skip -= 1
                if top == name:
                    break
            continue
        # 标签自身的属性（title / placeholder / aria-label…）也是用户能看到的字。
        # 必须在 VOID 判定**之前**收：`<input placeholder="在此输入口令…">` 没有结束标签，
        # 先 continue 就把占位符整条丢了（表现为英文界面下输入框还写着中文）。
        if skip == 0:
            for am in re.finditer(r'(?:title|placeholder|aria-label|alt|data-title|data-desc)="([^"]*)"', tag):
                emit(am.group(1))
        if tag.endswith('/>') or name in VOID_TAGS:
            continue
        ent = 'data-i18n-skip' in tag
        stack.append((name, ent))
        if ent:
            skip += 1
    if skip == 0:
        emit(s[pos:])
    return out


def js_literals(path):
    """扫出源码里的字符串字面量。

    ★ 2026-11-30：不再用「正则去块注释」那一套——源码里
    `'/*'` 这样的字面量（或正则里的星号斜杠）会让正则把后面**几千行代码整段删掉**，
    结果 options.js 里一大批界面文案根本没进键集，表现为「有译文却永远对不上」。
    这里改成一个很朴素的状态机：逐字符走，跳过注释，遇到引号就成段取出。
    """
    s = io.open(path, encoding='utf-8').read()
    out = []
    i, n = 0, len(s)
    # ★ 2026-11-30（两条产品线共用）：还必须跳过**正则字面量**。
    #   典型元凶是 escapeHtml 里的 `replace(/[&<>"']/g, ...)`——那个单引号会被
    #   当成字符串开头，一路吞到几千行之后的某个引号，于是 init() 之后的界面文案
    #   全都不在键集里（表现为「英文界面里某些行还是中文」，而且构建脚本不报错）。
    #   判定用常见启发式：`/` 的前一个有效字符若属于「只可能接表达式」的那一组，
    #   就按正则处理；若前一个是标识符/数字/右括号，那它是除号。
    REGEX_PREV = set('(,=:[!&|?{};+-*%~^<>')
    last_sig = ''
    while i < n:
        c = s[i]
        if c == '/' and i + 1 < n:
            if s[i + 1] == '/':
                j = s.find('\n', i)
                i = n if j < 0 else j + 1
                continue
            if s[i + 1] == '*':
                j = s.find('*/', i + 2)
                i = n if j < 0 else j + 2
                continue
            if last_sig == '' or last_sig in REGEX_PREV:
                j = i + 1
                in_cls = False
                while j < n:
                    ch = s[j]
                    if ch == '\\':
                        j += 2; continue
                    if ch == '[':
                        in_cls = True
                    elif ch == ']':
                        in_cls = False
                    elif ch == '/' and not in_cls:
                        break
                    elif ch == '\n':
                        break
                    j += 1
                if j < n and s[j] == '/':
                    j += 1
                    while j < n and s[j].isalpha():
                        j += 1
                    i = j
                    last_sig = '/'
                    continue
        if c in ('\'', '"', '`'):
            q = c
            j = i + 1
            buf = []
            while j < n:
                ch = s[j]
                if ch == '\\':
                    buf.append(s[j:j + 2]); j += 2; continue
                if ch == q:
                    break
                buf.append(ch); j += 1
            raw = ''.join(buf)
            i = j + 1
            if q == '`':
                # 模板里的静态段才是界面原文，${...} 是动态值
                for seg in re.split(r'\$\{[^}]*\}', raw):
                    v = seg.replace('\\n', '\n').replace('\\`', '`')
                    for piece in html_pieces(v):
                        if CN.search(piece) and len(piece) >= 2:
                            out.append(piece)
            else:
                v = raw.replace('\\n', '\n').replace("\\'", "'").replace('\\"', '"')
                for piece in html_pieces(v):
                    if CN.search(piece) and len(piece) >= 2:
                        out.append(piece)
            last_sig = q
            continue
        if not c.isspace():
            last_sig = c
        i += 1
    return out


def html_pieces(v):
    """一段字符串里若含 HTML 标签，按标签切开——DOM 里的文本节点就是切开的这些段。
    （`'<button ...>恢复默认</button>'` 只有切成「恢复默认」才对得上 innerHTML 渲染后的文本节点）"""
    if not re.search(r'<[a-zA-Z/!]', v):
        return [v.strip()]
    parts = []
    # ★ 2026-11-30（无头审计）：JS 里用字符串拼出来的 HTML，属性文案（title / aria-label /
    #   placeholder）也是用户能看到的字，之前只收标签之间的文本，于是
    #   `aria-label="减少权重"`、`title="调整权重：…"` 这类永远进不了键集，
    #   表现为「设置页英文下按钮提示还是中文」。
    for m in re.finditer(r'(?:title|placeholder|aria-label|alt|data-title|data-desc)="([^"]*)"', v):
        a = re.sub(r'\s+', ' ', m.group(1)).strip()
        if a and CN.search(a) and len(a) >= 2:
            parts.append(a)
    for p in re.split(r'<[^>]*>', v):
        # `'" title="…">恢复默认</button>'` 这种：前半截是上一段剩下的属性尾巴，
        # 真正的文本节点在最后一个 '>' 之后。
        if '"' in p and '>' in p:
            p = p.rsplit('>', 1)[-1]
        p = re.sub(r'\s+', ' ', p).strip()
        if p:
            parts.append(p)
    return parts


def regex_literals(path):
    """朴素正则兜底（**不去注释**）。tokenizer 遇到 /['\"]/ 这类正则字面量时可能吞掉
    后面的代码，两个来源取并集才不会漏键。注释里的引号对会被多收几条垃圾键，
    但垃圾键只是多一条死字典项，比漏掉整段界面文案安全得多。"""
    s = io.open(path, encoding='utf-8').read()
    out = []
    lits = re.findall(r"'((?:[^'\\\n]|\\.){2,400})'|\"((?:[^\"\\\n]|\\.){2,400})\"", s)
    for a, b in lits:
        v = (a or b).replace('\\n', '\n')
        for piece in html_pieces(v):
            if CN.search(piece) and len(piece) >= 2:
                out.append(piece)
    return out


def collect():
    keys = set()
    for f in ('ui/options.html', 'ui/popup.html', 'ui/no-correct-site.html'):
        keys.update(html_text_nodes(os.path.join(ROOT, f)))
    js_files = ['ui/options.js', 'ui/popup.js', 'ui/theme-mode.js', 'ui/no-correct-site.js']
    # ★ 2026-12-04（5.37）：设置页在 5.32~5.35 已按分区拆成 ui/options/**/*.js 与 ui/kit/*.js，
    #   这些模块里的界面文案（状态行、更新提示…）同样是用户能看到的字。不扫它们，
    #   就会出现「新加的文案收不到键 → 英文界面里整条留在中文」。
    #   递归扫 ui/ 下所有 .js，跳过产物本身（i18n-en.js 是输出，host.js / lang.js 是构建产物）。
    SKIP_JS = {'i18n-en.js', 'i18n.js', 'host.js', 'lang.js'}
    for dirpath, _dirs, files in os.walk(os.path.join(ROOT, 'ui')):
        for name in sorted(files):
            if not name.endswith('.js') or name in SKIP_JS:
                continue
            rel = os.path.relpath(os.path.join(dirpath, name), ROOT).replace('\\', '/')
            if rel not in js_files:
                js_files.append(rel)
    for f in js_files:
        p = os.path.join(ROOT, f)
        if not os.path.exists(p):
            continue
        keys.update(js_literals(p))
        keys.update(regex_literals(p))
    return keys


def load_rows():
    rows = []
    for name in sorted(os.listdir(os.path.join(ROOT, 'tools'))):
        if not re.match(r'i18n_src_[a-z]\.tsv$', name):
            continue
        p = os.path.join(ROOT, 'tools', name)
        for line in io.open(p, encoding='utf-8-sig').read().split('\n'):
            if not line.strip() or line.lstrip().startswith('#'):
                continue
            if '\t' not in line:
                print('!! 缺少 TAB: %s' % line[:60]); continue
            frag, en = line.split('\t', 1)
            rows.append((frag.strip(), en.strip(), name))
    return rows


def main():
    keys = collect()
    rows = load_rows()
    exact = dict((k, k) for k in keys)

    mapping, used, problems = {}, set(), []
    for frag, en, src in rows:
        if not frag or not en:
            continue
        if frag in exact:                      # 整串直接命中
            k = frag
        elif len(frag) < 6:                    # 短词很容易命中多串，只认整串
            problems.append(('短词未命中', frag, src)); continue
        else:
            hit = [k for k in keys if frag in k]
            if len(hit) == 1:
                k = hit[0]
            elif not hit:
                problems.append(('未命中', frag, src)); continue
            else:
                problems.append(('多条命中(%d): %s' % (len(hit), ' | '.join(x[:28] for x in hit[:4])), frag, src))
                continue
        if k in mapping and mapping[k] != en:
            problems.append(('重复键且译文不同', k[:40], src))
            continue
        mapping[k] = en
        used.add(k)

    # 第二期：精确整串补充表（JSON）。键必须原样存在于源码，否则说明原文改过、译文已过期。
    extra_path = os.path.join(ROOT, 'tools/i18n_extra.json')
    frags = {}
    if os.path.exists(extra_path):
        extra = json.loads(io.open(extra_path, encoding='utf-8').read())
        for k, en in extra.items():
            if k.startswith('_'):
                continue
            if k not in exact:
                # ★ 2026-11-30：允许 JSON 里写带换行的原文（便于阅读），
                #   但收集到的键是**空白折叠后**的形式（i18n.js 的 norm 也这么比），
                #   所以这里再试一次折叠版，避免「明明有译文却对不上」。
                kk = re.sub(r'\s+', ' ', k).strip()
                if kk in exact:
                    k = kk
                else:
                    problems.append(('JSON 键在源码里找不到（原文改过？）', k[:50], 'i18n_extra.json'))
                    continue
            if not en or not str(en).strip():
                problems.append(('JSON 译文为空', k[:50], 'i18n_extra.json'))
                continue
            mapping[k] = en
            used.add(k)
        # 第三层：拼接片段（半句）。只要求「在源码里以字符串字面量存在」，
        # 不参与整串替换——由 i18n.js 的 compose() 在两侧都能译出时才使用。
        for k, en in (extra.get('_frags') or {}).items():
            if not en or not str(en).strip():
                problems.append(('片段译文为空', k[:50], 'i18n_extra.json'))
                continue
            if k not in exact:
                kk = re.sub(r'\s+', ' ', k).strip()
                if kk in exact:
                    k = kk
                # 片段本来就是「半句」，源码里常被 strip 或夹在模板插值之间，
                # 匹配不到不算错误（拼接时用的是运行期字符串，不是源码字面量）。
            frags[k] = en
        # 第三点五层：行内标签切出来的**单字连接词**（「与 / 或」）。
        #   「…；支持 <code>*</code> 与 <code>?</code> 通配符）」在 DOM 里是三个文本节点，
        #   中间那个就是「与」。它们不参与片段拼接（长度 1 会被 resolve 的阈值挡住），
        #   只做整串精确替换，所以不会误伤正文。
        for k, en in (extra.get('_glue') or {}).items():
            mapping[k] = en
            used.add(k)

    # ★ 2026-11-30：检测维度的名称/说明、六类名单的依据文案都定义在 rules/analyzer.js，
    #   它们既出现在设置页（维度列表），也出现在网页里的拦截浮层（命中依据）。
    #   两份词典共用同一张表，避免「设置页英文、浮层中文」。
    an_path = os.path.join(ROOT, 'tools/i18n_analyzer.json')
    if os.path.exists(an_path):
        an = json.loads(io.open(an_path, encoding='utf-8').read())
        for k, en in an.items():
            if k.startswith('_') or not en:
                continue
            mapping[k] = en
            used.add(k)

    # 统计还没覆盖的（跳过控制台日志与 HTML 片段、已登记为拼接片段的、
    # 以及「语言开关自己的中文标签」——英文界面里它本来就该写「中文版本」）
    KEEP = set(['中文版本'])
    skip_re = re.compile(r'^\[|^<|"|>|=$|^[\s，。；：、）】]+$')
    todo = [k for k in keys if k not in used and k not in frags and k not in KEEP
            and not skip_re.search(k) and len(k) >= 2]

    body = []
    for k in sorted(mapping):
        body.append('  %s: %s,' % (json.dumps(k, ensure_ascii=False), json.dumps(mapping[k], ensure_ascii=False)))

    js = []
    js.append('// 界面英文词典（由 tools/i18n_build.py 从 tools/i18n_src_*.tsv 生成，勿手改）')
    js.append('// 键 = 界面里的中文原文；值 = 英文。匹配方式见 ui/i18n.js：整串精确匹配。')
    js.append('// 本文件是 ESM 模块：只有 ui/i18n.js 一处 import 它（R-7 禁止挂 window.SF_*）。')
    js.append('// 共 %d 条；对应真实字符串 %d 条，未覆盖 %d 条。' % (len(mapping), len(keys), len(todo)))
    js.append('export const SF_I18N_EN = {')
    js.append('\n'.join(body))
    js.append('};')
    js.append('')
    js.append('// 动态拼接的整句（数字/域名插在中间），用规则匹配，避免把半句也译掉。')
    js.append('export const SF_I18N_RULES = [')
    js.append('  [/^共 (\\d+) 条$/, "Total: $1"],')
    js.append('  [/^共 (\\d+) 条域名$/, "Total: $1 domains"],')
    js.append('  [/^拦截 (\\d+) 次$/, "Blocked $1 times"],')
    js.append('  [/^(\\d+) \\/ 约 (\\d+) 个域名，感谢你的贡献！$/, "$1 of about $2 domains — thank you!"],')
    js.append('  [/^(\\d+) 条域名$/, "$1 domains"],')
    js.append('  [/^(\\d+) 条$/, "$1 entries"],')
    js.append('  // 说明页标题：「「产品」的官方页面」（产品名是变量，只能走规则）')
    js.append('  [/^「(.+?)」的官方页面$/, "\u201c$1\u201d \\u2014 official page"],')
    js.append('  // 统计列表行：拦截 5 次 · 最近 <日期> · 来源页 <域名> · 文件 <名>')
    js.append('  [/^拦截 (\\d+) 次 · 最近 (.+?) · 来源页 (.+?) · 文件 (.+)$/, "Blocked $1 times · last $2 · source page $3 · file $4"],')
    js.append('  [/^拦截 (\\d+) 次 · 最近 (.+?) · 来源页 (.+)$/, "Blocked $1 times · last $2 · source page $3"],')
    js.append('  [/^拦截 (\\d+) 次 · 来源页 (.+)$/, "Blocked $1 times · source page $2"],')
    js.append('  [/^拦截 (\\d+) 次 · 最近 (.+)$/, "Blocked $1 times · last $2"],')
    js.append('  // 统计页图例 / 悬停提示：高危 29、可疑 1、放行 12（数字插在词后）')
    js.append('  [/^高危 (\\d+)$/, "High risk $1"],')
    js.append('  [/^可疑 (\\d+)$/, "Suspicious $1"],')
    js.append('  [/^放行 (\\d+)$/, "Allowed $1"],')
    js.append('  [/^高危：(\\d+)$/, "High risk: $1"],')
    js.append('  [/^可疑：(\\d+)$/, "Suspicious: $1"],')
    js.append('  [/^放行：(\\d+)$/, "Allowed: $1"],')
    js.append('  // 通配说明里的「顶级域可通配」一行（数字是策略参数，随名单类型变化）')
    js.append('  [/^顶级域可通配（(.+?)），但除 TLD 外至少有一个标签需保留 (\\d+) 个字面字符，否则丢弃。$/, "Top-level wildcards are supported ($1), but at least one label must keep $2 literal characters or the entry is dropped."],')
    js.append('  // 检测维度行右侧的权重徽标：权重 60')
    js.append('  [/^权重 (\\d+)$/, "Weight $1"],')
    js.append('  // 鸣谢名单：作者 bbjj12345 / 合作者 yinbo345')
    js.append('  [/^作者 (.+)$/, "Author $1"],')
    js.append('  [/^合作者 (.+)$/, "Contributor $1"],')
    js.append('  // 社区名单的「本地名单已更新：<时间>（共 N 条域名）」')
    # ★ 5.30：带「上次更新出错」的两条必须排在最后那条通配规则**之前**。
    #   旧表只有「有域名条数」一种，而 HaGeZi / uBlock / Dandelion 的 meta 不带 count，
    #   于是 `^本地名单已更新：(.+)$` 先命中，把整行剩余部分（含「；上次更新出错：」）原样吞掉，
    #   英文界面上出现「Local list updated: …；上次更新出错：」这种半英半中。
    #   出错原因两侧统一 \s* —— 旧规则没有它，拼出来是「last error:  a: b」（两个空格）。
    js.append('  [/^本地名单已更新：(.+?)（共 (\\d+) 条域名）；上次更新出错：\\s*(.+)$/, "Local list updated: $1 ($2 domains); last error: $3"],')
    js.append('  [/^本地名单已更新：(.+?)；上次更新出错：\\s*(.+)$/, "Local list updated: $1; last error: $2"],')
    js.append('  [/^本地名单已更新：(.+?)（共 (\\d+) 条域名）$/, "Local list updated: $1 ($2 domains)"],')
    js.append('  [/^本地名单已更新：(.+)$/, "Local list updated: $1"],')
    # 「还没更新过」的两种态：失败原因是一段自由文本（网络不可达 / 401 / 非 feed…），
    # 没有可拆的片段可译，只能整句成规则，否则整行留在中文。
    js.append('  [/^本地名单尚未更新；上次更新失败：\\s*(.+)$/, "The local lists have not been updated yet; last failure: $1"],')
    js.append('  // 通配策略说明里唯一带数字的一句（wildHelpLines 生成，数字插在句子中间）')
    js.append('  [/^顶级域可通配（`\\*-brand-\\*\\.\\*`），但除 TLD 外至少有一个标签需保留 (\\d+) 个字面字符，否则丢弃。$/, '
               '"Top-level wildcards are allowed (`*-brand-*.*`), but at least one label other than the TLD must keep $1 literal characters, otherwise the entry is discarded."],')
    js.append('];')
    js.append('')
    js.append('// 拼接片段：options.js 里用 + 拼起来的半句。i18n.js 的 compose() 只在')
    js.append('// 「片段 + 余下部分」都能译出时才拼接，任何一半译不出就整条保留中文。')
    js.append('export const SF_I18N_FRAGS = {')
    for k in sorted(frags, key=lambda x: (-len(x), x)):
        js.append('  %s: %s,' % (json.dumps(k, ensure_ascii=False), json.dumps(frags[k], ensure_ascii=False)))
    js.append('};')
    out = '\r\n'.join(js) + '\r\n'
    io.open(os.path.join(ROOT, 'ui/i18n-en.js'), 'w', encoding='utf-8', newline='').write(out)

    print('真实字符串 %d 条；已译 %d 条；未覆盖 %d 条' % (len(keys), len(mapping), len(todo)))
    if problems:
        print('\n需要人工处理 %d 条：' % len(problems))
        for p in problems[:40]:
            print('  [%s] %s  (%s)' % (p[0], p[1][:60], p[2]))
    if todo:
        print('\n未覆盖样例（前 25 条）：')
        for k in todo[:25]:
            print('  - %s' % k[:80])
    return 0


if __name__ == '__main__':
    sys.exit(main())
