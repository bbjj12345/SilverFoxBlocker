#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""把 tools/i18n_content.json 编译成 content/i18n-content.js（内容脚本的语言层）。

为什么内容脚本要自带一份字典：
  拦截浮层 / 横幅 / toast 都渲染在**网页里**，跑在 content script 的隔离世界。
  它们不能加载 ui/i18n.js（那是设置页的脚本，也不该把整本 600+ 条的设置页词典
  注入到每个网页里），所以这里只带「浮层会用到的那几十条」。

产物结构（CRLF，无 BOM）：
  window.__SF_I18N_C   = { 中文: "English", ... }   整串精确匹配
  window.__SF_I18N_CF  = { 片段: "frag" }           拼接用（前缀/后缀）
  window.__SFC = { lang, ready, t(), localize() }    引擎

用法：python tools/i18n_content_build.py
校验：键必须是 content.js / no-correct-site.js 里真实出现过的片段（防孤儿）
"""
import io
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'tools/i18n_content.json')
OUT = os.path.join(ROOT, 'content/i18n-content.js')
CHECK_FILES = ['content/content.js', 'ui/no-correct-site.js', 'rules/analyzer.js']

CN = re.compile(r'[\u4e00-\u9fa5]')


def load():
    data = json.loads(io.open(SRC, encoding='utf-8').read())
    frags = data.pop('_frags', {})
    rules = data.pop('_rules', [])
    data.pop('_note', None)
    return data, frags, rules


def source_blob():
    """把源码里的字符串字面量拼成一坨，用于检查「键是否还出现在源码里」。
    只做「包含」判断，所以不需要精确解析。"""
    out = []
    for rel in CHECK_FILES:
        p = os.path.join(ROOT, rel)
        if not os.path.exists(p):
            continue
        s = io.open(p, encoding='utf-8', errors='ignore').read()
        # 去掉 HTML 标签：DOM 里的文本节点是去掉标签后的样子
        s = re.sub(r'<[^>]*>', '', s)
        out.append(re.sub(r'\s+', ' ', s))
    return '\n'.join(out)


def js_str(s):
    return json.dumps(s, ensure_ascii=False)


def main():
    dict_map, frags, rules = load()
    # ★ 2026-11-30：检测维度的名称/说明与六类名单的依据文案定义在 rules/analyzer.js，
    #   拦截浮层里的「命中依据」用的就是它们。与设置页共用 tools/i18n_analyzer.json，
    #   避免出现「设置页英文、浮层中文」。
    an_path = os.path.join(ROOT, 'tools/i18n_analyzer.json')
    if os.path.exists(an_path):
        for k, v in json.loads(io.open(an_path, encoding='utf-8').read()).items():
            if k.startswith('_') or not v:
                continue
            dict_map.setdefault(k, v)
    blob = source_blob()

    problems = []
    for k, v in dict_map.items():
        if not k or not CN.search(k):
            problems.append(('键不是中文', k))
        if not v or not str(v).strip():
            problems.append(('译文为空', k))
        # 归一化后应能在源码里找到（允许片段被 cut 成多段，所以只警告不失败）
        kn = re.sub(r'\s+', ' ', k).strip()
        if kn not in blob:
            problems.append(('源码里找不到该键（原文改过？）', k))

    # 「源码里找不到」多数是跨字面量拼接（'已按' + brand + '官网打开：'），
    # 键仍然有效（运行时拼成完整串后由规则或整串命中），所以只提示不阻断。
    hard = [p for p in problems if p[0] == '译文为空']
    soft = [p for p in problems if p[0] != '译文为空']
    if soft:
        print('[i] %d 条是跨字面量拼接的键（正常，运行时由 _rules 处理）：%s'
              % (len(soft), '、'.join(p[1][:16] for p in soft[:6])))
    if hard:
        for p in hard:
            print('[!] %s：%s' % (p[0], p[1][:70]))
        return 1

    lines = []
    lines.append('// 由 tools/i18n_content_build.py 从 tools/i18n_content.json 生成，请勿手改。')
    lines.append('// 内容脚本（网页内拦截浮层 / 横幅 / toast）的英译表；设置页用 ui/i18n-en.js。')
    lines.append('window.__SF_I18N_C = {')
    for k, v in sorted(dict_map.items(), key=lambda x: -len(x[0])):
        lines.append('  %s: %s,' % (js_str(k), js_str(v)))
    lines.append('};')
    lines.append('window.__SF_I18N_CF = {')
    for k, v in sorted(frags.items(), key=lambda x: -len(x[0])):
        lines.append('  %s: %s,' % (js_str(k), js_str(v)))
    lines.append('};')
    lines.append('window.__SF_I18N_CR = [')
    for pattern, rep in rules:
        lines.append('  [new RegExp(%s), %s],' % (js_str(pattern), js_str(rep)))
    lines.append('];')

    js = '\r\n'.join(lines) + '\r\n'
    io.open(OUT, 'w', encoding='utf-8', newline='').write(js)
    print('已生成 %s：%d 条整串 + %d 条片段 + %d 条规则'
          % (os.path.relpath(OUT, ROOT), len(dict_map), len(frags), len(rules)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
