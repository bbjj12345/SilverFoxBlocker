#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SilverFoxBlocker · Chromium 线发布打包脚本

本仓库只产出 Chromium（Chrome / Edge）包：
  Release/SilverFoxBlocker/SilverFoxBlocker_v<版本>.zip

Firefox 线已拆到独立仓库 `../SilverFoxBlocker_for_FireFox`，那里有自己的打包脚本。
本仓库的 manifest **不得**再出现 `background.scripts`
（Chromium 的 MV3 会报「'background.scripts' requires manifest version of 2 or lower」），
也不该出现 `browser_specific_settings`。

★ 2026-11-29：新增「依赖自检」——在压包前把 manifest / HTML / getURL 里引用到的每个
  本地文件都核对一遍，缺一个就直接失败。起因：包内文件数从 76 降到 30，用户担心漏文件；
  实际上少的是 tools/ Cloud/ worker/ wrangler.toml 与 zip 目录条目，运行时文件一个没少。
  这个自检就是让「一个没少」变成可验证的事实，而不是口头保证。
★ 同时补写目录条目（旧包由 `zip -r` 生成、自带目录项），让包结构历史上保持一致。

用法：
  python tools/build_release.py
"""

import io
import json
import os
import re
import zipfile
from urllib.parse import unquote

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(SRC)

# bg/ 是第 5 步新增的后台 bundle 产物目录（src/entries/background.js → bg/background-main.js）。
# 必须整目录进包：漏了它 service worker 会在 importScripts 最后一步抛异常，整个后台静默不工作。
DIRS = ['_locales', 'bg', 'content', 'fonts', 'icons', 'rules', 'ui']
DIRS = ['_locales', 'bg', 'content', 'fonts', 'icons', 'rules', 'ui']
# 5.17（2026-12-02）：background-i18n.js 已并入 bg/background-main.js，不再单独进包。
#   名单是**白名单**：把它留着会让包里多一个没人 import 的死文件（还会让 R-7 的读数失真）。
FILES = ['background.js', 'crypto-helper.js', 'LICENSE', 'manifest.json',
         'PRIVACY.md', 'README.md', 'sponsors.json']
OUT_DIR = os.path.join(ROOT, 'Release', 'SilverFoxBlocker')

# 从这些脚本里扫 chrome.runtime.getURL('…') 引用的包内资源
JS_SCAN = ['background.js', 'content/content.js', 'ui/options.js',
           'ui/popup.js', 'ui/no-correct-site.js']


def load_manifest():
    with io.open(os.path.join(SRC, 'manifest.json'), 'r', encoding='utf-8') as f:
        return json.load(f)


def check_imports():
    """核对 background.js 的 importScripts 清单。

    这一层是 2026-11-30 补的：加 background-i18n.js 时漏进 FILES，
    包能打出来、manifest 也不报错，但 service worker 一启动 importScripts
    就抛异常 —— 整个后台直接不工作（通知、下载拦截、名单同步全没了）。
    """
    p = os.path.join(SRC, 'background.js')
    src = io.open(p, encoding='utf-8').read()
    bad = []
    for m in re.finditer(r"importScripts\(([^)]*)\)", src):
        for name in re.findall(r"'([^']+)'", m.group(1)):
            in_dirs = any(name.startswith(d + '/') for d in DIRS)
            if not os.path.exists(os.path.join(SRC, name)):
                bad.append(name + '（磁盘上不存在）')
            elif name not in FILES and not in_dirs:
                # 文件在磁盘上，但既不在 FILES 也不在整目录打包的 DIRS 里 → 包里没有它
                bad.append(name + '（未列入 FILES/DIRS）')
    return bad


def check_deps(manifest):
    """压包前核对所有本地引用是否存在。返回缺失清单（空 = 全部齐备）。"""
    missing = []

    def chk(rel, why):
        if not rel or rel.startswith(('http', '//', 'data:', 'mailto', '#')):
            return
        if not os.path.exists(os.path.join(SRC, rel)):
            missing.append((rel, why))

    # 1) manifest 直接引用
    chk((manifest.get('background') or {}).get('service_worker'), 'background.service_worker')
    for cs in manifest.get('content_scripts', []):
        for f in cs.get('js', []) + cs.get('css', []):
            chk(f, 'content_scripts')
    for k, v in (manifest.get('icons') or {}).items():
        chk(v, 'icons.' + k)
    action = manifest.get('action') or {}
    di = action.get('default_icon')
    if isinstance(di, dict):
        for k, v in di.items():
            chk(v, 'action.default_icon.' + k)
    elif di:
        chk(di, 'action.default_icon')
    chk(action.get('default_popup'), 'action.default_popup')
    for war in (manifest.get('web_accessible_resources') or []):
        for f in war.get('resources', []):
            if '*' not in f:
                chk(f, 'web_accessible_resources')
    loc = manifest.get('default_locale')
    if loc:
        chk('_locales/%s/messages.json' % loc, 'default_locale')

    # 2) ui/*.html 里的本地 src / href
    for root, _, fs in os.walk(os.path.join(SRC, 'ui')):
        for f in fs:
            if not f.endswith('.html'):
                continue
            html = io.open(os.path.join(root, f), encoding='utf-8').read()
            for mth in re.finditer(r'(?:src|href)="([^"#:]+?)(?:\?[^"]*)?"', html):
                u = mth.group(1)
                if u.startswith(('http', '//', 'data:', 'mailto', '#')):
                    continue
                # href 里允许百分号编码（生成页的方案名是中文，写 HTML 时按 URL 规范编码），
                # 这里先解码再对文件系统 —— 否则会把 %E4%… 当成真实文件名判「缺失」。
                u = unquote(u)
                rel = os.path.relpath(os.path.normpath(os.path.join(root, u)), SRC)
                chk(rel.replace('\\', '/'), 'html:%s' % f)

    # 2b) ui/**/*.js 的相对 import 必须在包里（5.16 起 ui 用了 ESM）
    #   为什么需要：HTML 里的 src 由上面第 2 步按标签扫，而模块之间的 import 是**代码里**的边。
    #   扫不到就永远打包不漏 —— 包里少一个 i18n-en.js，扩展装上去设置页直接白屏，
    #   而自检仍然打印「通过」。这条只查「相对路径 + 解析到已收录的目录」。
    IMPORT_RE = re.compile('(?:from|import)\\s*\\(?\\s*[\'\\"](\\.[^\'\\"]+)[\'\\"]')
    for root, _, fs in os.walk(os.path.join(SRC, 'ui')):
        for f in fs:
            if not f.endswith('.js'):
                continue
            code = io.open(os.path.join(root, f), encoding='utf-8').read()
            for mth in IMPORT_RE.finditer(code):
                rel = os.path.relpath(os.path.normpath(os.path.join(root, mth.group(1))), SRC)
                rel = rel.replace('\\', '/')
                if rel.split('/')[0] not in DIRS and rel not in FILES:
                    missing.append((rel, 'ui/%s 里的 import（不在打包范围）' % f))
                    continue
                chk(rel, 'import in ui/' + f)

    # 3) 脚本里的 getURL
    for js in JS_SCAN:
        p = os.path.join(SRC, js)
        if not os.path.exists(p):
            continue
        s = io.open(p, encoding='utf-8').read()
        for mth in re.finditer(r"getURL\('([^']+)'\)", s):
            u = mth.group(1).split('#')[0]
            if u and not u.endswith('/'):
                chk(u, 'getURL in ' + js)

    return missing


def collect():
    items = []
    for d in DIRS:
        for root, _, fs in os.walk(os.path.join(SRC, d)):
            for f in sorted(fs):
                p = os.path.join(root, f)
                items.append((p, os.path.relpath(p, SRC).replace('\\', '/')))
    for f in FILES:
        p = os.path.join(SRC, f)
        if not os.path.exists(p):
            raise SystemExit('缺少必需文件：' + f)
        items.append((p, f))
    items.sort(key=lambda x: x[1])
    return items


def main():
    m = load_manifest()
    bg = m.get('background') or {}
    if not bg.get('service_worker'):
        raise SystemExit('manifest 缺少 background.service_worker —— Chromium 后台无法启动')
    if bg.get('scripts'):
        raise SystemExit('manifest 含 background.scripts —— 这是 Firefox 线的写法，Chromium 会报错')
    if 'browser_specific_settings' in m:
        raise SystemExit('manifest 含 browser_specific_settings —— 这是 Firefox 线专属字段')

    badimp = check_imports()
    if badimp:
        for name in badimp:
            print('  ✗ importScripts 引用的脚本没进包：%s' % name)
        raise SystemExit('importScripts 自检失败：缺文件的后台会整段起不来，拒绝打包')

    missing = check_deps(m)
    if missing:
        for rel, why in missing:
            print('  ✗ 缺失 %-46s (%s)' % (rel, why))
        raise SystemExit('依赖自检失败：以上文件被引用但不存在，拒绝打包')

    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, 'SilverFoxBlocker_v%s.zip' % m['version'])

    items = collect()
    written_dirs = set()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p, arc in items:
            # 补写目录条目（旧包由 zip -r 生成，自带目录项；这里保持同样的结构）
            parts = arc.split('/')[:-1]
            for i in range(len(parts)):
                darc = '/'.join(parts[:i + 1]) + '/'
                if darc not in written_dirs:
                    zi = zipfile.ZipInfo(darc)
                    zi.external_attr = (0o40755 << 16) | 0x10
                    z.writestr(zi, b'')
                    written_dirs.add(darc)
            z.write(p, arc)

    # 自检
    with zipfile.ZipFile(out) as z:
        got = json.loads(z.read('manifest.json').decode('utf-8'))
        names = z.namelist()
        bad = [x for x in names if x.startswith(('tools/', 'Cloud/', 'worker/', '.git', '.bak'))
               or x.startswith('wrangler')]
        keys = sorted((got.get('background') or {}).keys())
        if bad:
            raise SystemExit('包内混入不该分发的文件：%s' % bad)
        if keys != ['service_worker']:
            raise SystemExit('Chromium 包 background 键不对：%s（应只有 service_worker）' % keys)
        if 'browser_specific_settings' in got:
            raise SystemExit('Chromium 包混入了 browser_specific_settings')
        if 'manifest.json' not in names:
            raise SystemExit('manifest.json 不在包根目录')
        # 包里每个非目录条目都必须在源目录存在（防止旧文件残留）
        lost = [x for x in names if not x.endswith('/') and not os.path.exists(os.path.join(SRC, x))]
        if lost:
            raise SystemExit('包内有源目录已不存在的文件：%s' % lost)

        # ★ 2026-11-30（与 Firefox 线同步）：包内完整性 —— 拿**包里的** manifest 反查 zip 成员。
        #   与上面的 check_deps() 区别：后者只证明文件在源码树里，证明不了「被打进包」。
        #   （Firefox 线就是在这里漏了 background-i18n.js：装上会 SFBG is not defined。）
        packed = set(x for x in names if not x.endswith('/'))
        refs = list((got.get('background') or {}).get('scripts') or [])
        if (got.get('background') or {}).get('service_worker'):
            refs.append(got['background']['service_worker'])
        for cs in got.get('content_scripts', []):
            refs += list(cs.get('js') or []) + list(cs.get('css') or [])
        refs += [v for v in (got.get('icons') or {}).values()]
        act = got.get('action') or {}
        if isinstance(act.get('default_icon'), dict):
            refs += list(act['default_icon'].values())
        if act.get('default_popup'):
            refs.append(act['default_popup'])
        for war in got.get('web_accessible_resources', []):
            refs += [r for r in war.get('resources', []) if '*' not in r]
        loc = got.get('default_locale')
        if loc:
            refs.append('_locales/%s/messages.json' % loc)
        miss = sorted(set(r for r in refs if r and r not in packed))
        if miss:
            raise SystemExit('包内缺文件（manifest 引用了但没打进去）：%s' % miss)

    files = [x for x in names if not x.endswith('/')]
    print('chromium → %s' % os.path.relpath(out, ROOT))
    print('           %d 个文件（+%d 个目录项）/ %.2f MB / background=%s / version=%s'
          % (len(files), len(names) - len(files),
             os.path.getsize(out) / 1048576.0, ','.join(keys), got['version']))
    print('           依赖自检：manifest / HTML / getURL 引用全部存在；包内完整性：manifest 引用的文件全部在 zip 里')


if __name__ == '__main__':
    main()
