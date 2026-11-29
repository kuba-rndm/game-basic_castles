"""Kronika 2 icons (32x32): the Kronika 1 shapes recoloured to the earthier palette with a thinner, warmer outline.

Usage: python3 design/kronika2/tools/icons.py
"""
import os
import re
from lib import write

SRC = os.path.join(os.path.dirname(__file__), '..', '..', 'kronika', 'sprites')
REMAP = {
    '#2b1d14': '#3a2a1e', '#c23a2c': '#a8402e', '#952a20': '#7f2f22', '#ec7d6c': '#c97a66',
    '#e3b04b': '#c9a043', '#c08f2e': '#a7832f', '#7f5a14': '#6e5420',
    '#8f5f36': '#7a5a3c', '#a46e40': '#94714d', '#e6c08a': '#cfae80', '#b98a55': '#a68250', '#c48c58': '#a98458',
    '#b8432f': '#9e4a34', '#8c2f22': '#7a3626', '#e8897d': '#c98a76', '#f1e4c4': '#e2d6b8',
    '#c98140': '#b07a45', '#a4632c': '#8e5e33', '#f2cf9a': '#dcbd8c',
    '#efcb6a': '#d8b765', '#d9ad45': '#c29c4f', '#2d4a8a': '#2f4a7d',
    '#5f9142': '#61793f', '#f1e8d2': '#e6dcc4', '#d6c8a6': '#c7b995',
}
WIDTH = {'1.8': '1.4', '1.6': '1.3', '2': '1.5'}

for name in ['wood', 'stone', 'apple', 'meat', 'wheat', 'flour', 'bread', 'gold']:
    s = open(os.path.join(SRC, name + '.svg'), encoding='utf-8').read()
    body = re.search(r'<svg[^>]*>\n(.*)\n</svg>', s, re.S).group(1)
    for a, b in REMAP.items():
        body = body.replace(a, b)
    body = re.sub(r'stroke-width="([\d.]+)"', lambda m: f'stroke-width="{WIDTH.get(m.group(1), m.group(1))}"', body)
    write(name, 32, 32, body)
print('icons ok')
