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

用法：
  python tools/build_release.py
"""

import io
import json
import os
import zipfile

SRC = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = os.path.dirname(SRC)

DIRS = ['_locales', 'content', 'fonts', 'icons', 'rules', 'ui']
FILES = ['background.js', 'crypto-helper.js', 'LICENSE', 'manifest.json',
         'PRIVACY.md', 'README.md', 'sponsors.json']
OUT_DIR = os.path.join(ROOT, 'Release', 'SilverFoxBlocker')


def load_manifest():
    with io.open(os.path.join(SRC, 'manifest.json'), 'r', encoding='utf-8') as f:
        return json.load(f)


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

    os.makedirs(OUT_DIR, exist_ok=True)
    out = os.path.join(OUT_DIR, 'SilverFoxBlocker_v%s.zip' % m['version'])

    items = collect()
    with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p, arc in items:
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

    print('chromium → %s' % os.path.relpath(out, ROOT))
    print('           %d 个文件 / %.2f MB / background=%s / version=%s'
          % (len(items), os.path.getsize(out) / 1048576.0, ','.join(keys), got['version']))


if __name__ == '__main__':
    main()
