#!/usr/bin/env python3
"""オフライン用のファイル一覧（offline.json・version.json）と、サイトで使う文字だけのフォントを作る。

使い方（リポジトリの一番上で実行。GitHub Actions は使わない）:
    python3 tools/build_offline.py           # 一覧を作り直す（文字が増えていればフォントも作り直す）
    python3 tools/build_offline.py --fonts   # フォントを必ず作り直す

教科書・解説・問題などの内容を変えたら、コミットの前に実行してください。
フォントの作成には fonttools と brotli が必要です（pip install fonttools brotli）。
元のフォント（BIZ UDGothic・BIZ UDPGothic、SIL OFL 1.1）は初回だけ GitHub の google/fonts から
tools/.fontcache/ にダウンロードします（このフォルダはコミットしません）。
"""
import hashlib, json, os, subprocess, sys, urllib.request
from datetime import datetime, timezone, timedelta

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
EXAMS = ['2025r07a', '2025r07h', '2024r06a', '2024r06h', '2023r05a', '2023r05h', '2022r04a']
EXAM_LABEL = {'2025r07a': 'R7秋', '2025r07h': 'R7春', '2024r06a': 'R6秋', '2024r06h': 'R6春',
              '2023r05a': 'R5秋', '2023r05h': 'R5春', '2022r04a': 'R4秋'}
FONTS = {  # 出力名: (google/fonts のパス, 元のファイル名)
    'BIZUDPGothic-Regular': 'ofl/bizudpgothic/BIZUDPGothic-Regular.ttf',
    'BIZUDPGothic-Bold': 'ofl/bizudpgothic/BIZUDPGothic-Bold.ttf',
    'BIZUDGothic-Regular': 'ofl/bizudgothic/BIZUDGothic-Regular.ttf',
    'BIZUDGothic-Bold': 'ofl/bizudgothic/BIZUDGothic-Bold.ttf',
}
FONT_DIR = 'assets/fonts'
CACHE = 'tools/.fontcache'
CHARS = 'tools/fontchars.txt'  # 前回フォントを作ったときの文字（フォントにない文字も含む）


def walk(top, exts):
    out = []
    for d, _, fs in os.walk(top):
        for f in fs:
            if f.endswith(exts):
                out.append(os.path.join(d, f).replace(os.sep, '/'))
    return sorted(out)


def text_files():
    return ['index.html'] + walk('assets/js', ('.js',)) + walk('data', ('.js',))


def site_codepoints():
    cps = set()
    for f in text_files():
        with open(f, encoding='utf-8') as fh:
            cps |= {ord(c) for c in fh.read() if ord(c) >= 0x20}
    cps |= set(range(0x20, 0x7f)) | set(range(0x3000, 0x3100)) | set(range(0xff01, 0xff5f)) | set(range(0x2010, 0x2028))
    cps |= {0xa0, 0xd7, 0xf7, 0x2190, 0x2191, 0x2192, 0x2193, 0x25cb, 0x25cf, 0x25b3, 0x2605, 0x2606}
    return cps


def build_fonts(cps):
    os.makedirs(CACHE, exist_ok=True)
    uni = os.path.join(CACHE, 'unicodes.txt')
    with open(uni, 'w') as fh:
        fh.write(','.join('U+%04X' % c for c in sorted(cps)))
    for name, gpath in FONTS.items():
        src = os.path.join(CACHE, name + '.ttf')
        if not os.path.exists(src):
            url = 'https://raw.githubusercontent.com/google/fonts/main/' + gpath
            print('download', url)
            urllib.request.urlretrieve(url, src)
        out = os.path.join(FONT_DIR, name + '.woff2')
        subprocess.run([sys.executable, '-m', 'fontTools.subset', src, '--unicodes-file=' + uni, '--flavor=woff2',
                        '--layout-features=*', '--no-hinting', '--desubroutinize', '--output-file=' + out], check=True,
                       stderr=subprocess.DEVNULL)
        print('font', out, os.path.getsize(out))
    with open(CHARS, 'w', encoding='utf-8') as fh:
        fh.write(''.join(chr(c) for c in sorted(cps)))
    lic = os.path.join(FONT_DIR, 'OFL.txt')
    if not os.path.exists(lic):
        urllib.request.urlretrieve('https://raw.githubusercontent.com/google/fonts/main/ofl/bizudpgothic/OFL.txt', lic)


def entry(path):
    with open(path, 'rb') as fh:
        data = fh.read()
    return [path, len(data), hashlib.sha256(data).hexdigest()[:10]]


def main():
    cps = site_codepoints()
    need = '--fonts' in sys.argv
    if not need:
        done = set()
        if os.path.exists(CHARS):
            with open(CHARS, encoding='utf-8') as fh:
                done = {ord(c) for c in fh.read()}
        need = not cps <= done or not all(os.path.exists(os.path.join(FONT_DIR, n + '.woff2')) for n in FONTS)
    if need:
        build_fonts(cps)
    else:
        print('fonts: up to date (' + str(len(cps)) + ' characters)')

    core = ['index.html', 'manifest.webmanifest'] + walk('assets', ('.js', '.css', '.woff2', '.png', '.txt')) + walk('data', ('.js',))
    groups = [{'id': 'core', 'label': '本体（ページ・教科書・実験室・演習・解説・フォント）', 'files': [entry(p) for p in core]}]
    for eid in EXAMS:
        files = walk('exams/' + eid, ('.webp',))
        groups.append({'id': eid, 'label': '過去問の画像 ' + EXAM_LABEL[eid], 'files': [entry(p) for p in files]})
    for g in groups:
        g['ver'] = hashlib.sha256(''.join(f[2] for f in g['files']).encode()).hexdigest()[:10]
    allh = hashlib.sha256(''.join(g['ver'] for g in groups).encode()).hexdigest()[:10]
    jst = timezone(timedelta(hours=9))
    date = datetime.now(jst).strftime('%Y-%m-%d')
    # 内容が同じなら日付も変えない（無用な更新通知を出さない）
    if os.path.exists('version.json'):
        with open('version.json', encoding='utf-8') as fh:
            old = json.load(fh)
        if old.get('ver') == allh:
            date = old.get('date', date)
    man = {'ver': allh, 'date': date, 'groups': [{'id': g['id'], 'ver': g['ver'], 'files': g['files']} for g in groups]}
    with open('offline.json', 'w', encoding='utf-8') as fh:
        json.dump(man, fh, ensure_ascii=False, separators=(',', ':'))
    ver = {'ver': allh, 'date': date, 'groups': {g['id']: {'n': len(g['files']), 'size': sum(f[1] for f in g['files']), 'ver': g['ver']} for g in groups}}
    with open('version.json', 'w', encoding='utf-8') as fh:
        json.dump(ver, fh, ensure_ascii=False, separators=(',', ':'))
    for g in groups:
        print('%-9s %4d files %8.1f KB' % (g['id'], len(g['files']), sum(f[1] for f in g['files']) / 1024))
    print('ver', allh, date)


if __name__ == '__main__':
    main()
