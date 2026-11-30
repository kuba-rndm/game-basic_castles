"""Shared bits for the exploration artboards E (Axonometrie) and F (Papírový řez): HUD markup, page shell."""


def f(v):
    return f'{v:.1f}'.rstrip('0').rstrip('.')


def pts(P):
    return ' '.join(f'{f(x)},{f(y)}' for x, y in P)


def poly(P, fill, extra=''):
    return f'<polygon points="{pts(P)}" fill="{fill}"{extra}/>'


def line(a, b, col, w=1, op=None):
    o = f' opacity="{op}"' if op is not None else ''
    return f'<line x1="{f(a[0])}" y1="{f(a[1])}" x2="{f(b[0])}" y2="{f(b[1])}" stroke="{col}" stroke-width="{f(w)}" stroke-linecap="round"{o}/>'


def lerp(a, b, t):
    return (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)


FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">'
         '<link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&amp;family=Source+Sans+3:wght@400;600;700&amp;display=swap" rel="stylesheet">')


def hud(t, ico):
    """Full HUD over a 1920x1080 screen. t: theme colours; ico(id, size) returns inline svg markup for an icon."""
    chip = f"display: flex; align-items: center; gap: 7px; height: 40px; padding: 0 14px 0 8px; background: {t['chip']}; border-radius: {t['r']}px; {t['chip_border']}"
    num = f"font-family: 'Source Sans 3', sans-serif; font-weight: 700; font-size: 22px; font-variant-numeric: tabular-nums; color: {t['text']}"
    lab = f"font-family: 'Source Sans 3', sans-serif; font-weight: 600; font-size: 14px; color: {t['muted']}"
    res = ''.join(f'<span style="display: flex; align-items: center; gap: 5px">{ico(i, 24)}<span style="{num}; font-size: 20px">{n}</span></span>'
                  for i, n in (('wood', 100), ('stone', 40), ('apple', 36), ('meat', 6), ('bread', 12)))
    btn = lambda label, active=False: (f'<button style="height: 40px; min-width: 44px; padding: 0 10px; border-radius: {t["r"]}px; border: {t["btn_border"]}; '
                                       f'background: {t["accent"] if active else t["chip"]}; color: {t["on_accent"] if active else t["text"]}; font: 700 16px \'Source Sans 3\', sans-serif">{label}</button>')
    top = f'''
  <div style="position: absolute; left: 0; top: 0; width: 1920px; height: 60px; box-sizing: border-box; padding: 0 18px; background: {t['bar']}; {t['bar_edge']}; display: flex; align-items: center; gap: 14px">
    <span style="font-family: Fraunces, serif; font-weight: 700; font-size: 24px; color: {t['title']}; margin-right: 6px">Hradní hra</span>
    <span style="{chip}">{ico('gold', 26)}<span style="{num}">1 250</span><span style="{lab}">zlato</span></span>
    <span style="{chip}">{ico('people', 26)}<span style="{num}">14 / 20</span><span style="{lab}">lidé</span></span>
    <span style="{chip}">{ico('smile', 26)}<span style="{num}">62</span><span style="{lab}">oblíbenost</span><span style="{num}; font-size: 17px; color: {t['good']}">+3</span></span>
    <span style="flex-grow: 1"></span>
    <span style="{chip}; gap: 16px; padding: 0 16px">{res}</span>
    <span style="display: flex; gap: 4px">{btn('Pauza')}{btn('1×', True)}{btn('3×')}</span>
  </div>'''
    cards = ''
    for i, (bid, name, cost, sel) in enumerate(t['cards']):
        border = t['card_sel'] if sel else t['card_border']
        cards += f'''<button style="width: 158px; border-radius: {t['r']}px; border: {border}; background: {t['card']}; display: flex; align-items: center; gap: 8px; padding: 6px 10px; text-align: left; color: {t['card_text']}">
        {t['thumb'](bid)}
        <span style="display: flex; flex-direction: column; gap: 3px"><span style="font-family: 'Source Sans 3', sans-serif; font-weight: 600; font-size: 16px">{name}</span><span style="display: flex; align-items: center; gap: 4px; font-family: 'Source Sans 3', sans-serif; font-weight: 700; font-size: 16px; font-variant-numeric: tabular-nums">{ico('wood', 18)}{cost}</span></span>
      </button>'''
    bottom = f'''
  <div style="position: absolute; left: 0; bottom: 0; width: 1920px; height: 136px; box-sizing: border-box; padding: 12px 18px; background: {t['bar']}; {t['bar_edge_b']}; display: flex; gap: 12px; align-items: stretch">
    <div style="display: flex; flex-direction: column; gap: 6px; width: 160px">
      <button style="flex-grow: 1; border-radius: {t['r']}px; border: {t['btn_border']}; background: {t['accent']}; color: {t['on_accent']}; font: 700 16px 'Source Sans 3', sans-serif; text-align: left; padding: 0 12px">Výroba</button>
      <button style="flex-grow: 1; border-radius: {t['r']}px; border: {t['btn_border']}; background: {t['chip']}; color: {t['text']}; font: 600 16px 'Source Sans 3', sans-serif; text-align: left; padding: 0 12px">Bydlení a vojsko</button>
    </div>
    <div style="display: flex; gap: 10px; flex-grow: 1">{cards}</div>
  </div>'''
    rows = ''.join(f'''<div style="display: flex; align-items: center; gap: 8px">{ico(i, 22)}<span style="width: 70px; font-weight: 600">{n}</span><div style="flex-grow: 1; height: 10px; background: {t['track']}; border-radius: 5px; overflow: hidden"><div style="width: {p}%; height: 100%; background: {c}"></div></div><span style="width: 52px; text-align: right; font-weight: 700; font-variant-numeric: tabular-nums">{v}</span></div>'''
                   for i, n, p, c, v in t['panel_rows'])
    panel = f'''
  <div style="position: absolute; right: 22px; bottom: 158px; width: 420px; box-sizing: border-box; background: {t['panel']}; color: {t['panel_text']}; border-radius: {t['r'] + 4}px; {t['panel_border']}; padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; font-family: 'Source Sans 3', sans-serif; font-size: 16px">
    <div style="display: flex; align-items: center; justify-content: space-between">
      <div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: {t['panel_muted']}">{t['panel_kicker']}</span><h3 style="margin: 0; font-family: Fraunces, serif; font-weight: 700; font-size: 30px; line-height: 1">{t['panel_title']}</h3></div>
      <button aria-label="Zavřít" style="width: 44px; height: 44px; border-radius: {t['r']}px; border: {t['btn_border']}; background: {t['chip2']}; display: flex; align-items: center; justify-content: center"><svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M2 2L14 14M14 2L2 14" stroke="{t['panel_text']}" stroke-width="2.4" stroke-linecap="round"/></svg></button>
    </div>
    <div style="display: flex; gap: 14px; align-items: center">
      <div style="width: 96px; height: 96px; border-radius: {t['r']}px; background: {t['thumb_bg']}; display: flex; align-items: center; justify-content: center">{t['panel_thumb']}</div>
      <div style="display: flex; flex-direction: column; gap: 4px; line-height: 1.35"><p style="margin: 0"><strong>{t['panel_who']}</strong></p><p style="margin: 0; color: {t['panel_muted']}">{t['panel_text_body']}</p></div>
    </div>
    <div style="display: flex; flex-direction: column; gap: 9px">{rows}</div>
    <div style="display: flex; gap: 8px">
      <button style="flex-grow: 1; height: 44px; border-radius: {t['r']}px; border: {t['btn_border']}; background: {t['chip2']}; color: {t['panel_text']}; font: 600 16px 'Source Sans 3', sans-serif">Zastavit práci</button>
      <button style="flex-grow: 1; height: 44px; border-radius: {t['r']}px; border: {t['btn_border']}; background: {t['danger']}; color: #fff8ec; font: 600 16px 'Source Sans 3', sans-serif">Zbourat (vrátí 50 %)</button>
    </div>
  </div>'''
    return top + panel + bottom


def page(title, root_style, body, preview_h):
    return f'''<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
{FONTS}
<style>
body{{margin:0}}
a{{color:#2f5a9a}}a:hover{{color:#1d3c6a}}
</style>
</helmet>
<div style="{root_style}">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":1920,"height":{preview_h}}}}}'>
class Component extends DCLogic {{
renderVals() {{
return {{}};
}}
}}
</script>
</body>
</html>
'''


def swatches(items, border):
    return ''.join(f'<div style="display: flex; flex-direction: column; gap: 3px"><div style="height: 40px; border-radius: 6px; background: {h}; {border}"></div>'
                   f'<span style="font-size: 14px; font-weight: 700">{n}</span><span style="font-size: 13px; font-family: monospace">{h}</span></div>' for n, h in items)
