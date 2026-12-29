#!/usr/bin/env python3
"""Run before publishing: python3 tools/version.py 5
Gives every game file a new address, so a returning browser never mixes old files with new ones."""
import sys, re, json, pathlib
root = next(p for p in pathlib.Path(__file__).resolve().parents if (p / 'index.html').exists() and (p / 'src').exists())
v = sys.argv[1]; f = root / 'index.html'; s = f.read_text()
m = re.search(r'<script type="importmap">(.*?)</script>', s, re.S); imp = {'three': json.loads(m[1])['imports']['three']}
for p in sorted((root / 'src').glob('*.js')):
    if p.name != 'main.js': imp[f'./src/{p.name}'] = f'./src/{p.name}?v={v}'
s = s[:m.start(1)] + json.dumps({'imports': imp}, separators=(',', ':')) + s[m.end(1):]
s = re.sub(r'(src/main\.js|css/style\.css)\?v=\w+', rf'\1?v={v}', s); f.write_text(s); print(len(imp), 'modules at version', v)
