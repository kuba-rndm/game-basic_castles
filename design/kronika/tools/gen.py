# Generates standalone Kronika sprite SVGs from the Kronika artboard symbols plus new drawings.
import re, os, sys

SRC = os.path.join(os.path.dirname(__file__), '..', '..', 'canvas', 'project', 'kronika.dc.html')
OUT = os.path.join(os.path.dirname(__file__), '..', 'sprites')
os.makedirs(OUT, exist_ok=True)
O = '#2b1d14'

html = open(SRC, encoding='utf-8').read()
sym = {m.group(1): m.group(3).strip() for m in re.finditer(r'<symbol id="k-([\w-]+)" viewBox="([^"]+)">(.*?)</symbol>', html, re.S)}

def write(name, w, h, body):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">\n{body}\n</svg>\n'
    assert '<use' not in svg and 'url(' not in svg, name
    open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8').write(svg)

# Terrain
for t in ['grass', 'forest', 'rock', 'fertile', 'water']:
    write(t, 64, 64, sym[t])

# Icons
for i in ['wood', 'stone', 'apple', 'meat', 'wheat', 'flour', 'bread', 'gold']:
    write(i, 32, 32, sym['ico-' + i])

# Buildings reused as drawn
for b in ['keep', 'mill', 'hovel', 'campfire']:
    write(b, *( (192, 256) if b == 'keep' else (128, 192) if b == 'mill' else (64, 128) ), sym[b])

# Stockpile: gate gap at bottom centre, sacks moved left
s = sym['stockpile']
s = s.replace('M6 240H186', 'M6 240H80M112 240H186')
s = s.replace('<rect x="64" y="232"', '<rect x="72" y="232"').replace('<rect x="124" y="232"', '<rect x="112" y="232"')
s = s.replace('<g stroke="#2b1d14" stroke-width="2" stroke-linejoin="round"><path d="M60 230', '<g transform="translate(-36 0)" stroke="#2b1d14" stroke-width="2" stroke-linejoin="round"><path d="M60 230')
s = s.replace('<path d="M70 204h12M102 206h12"', '<path transform="translate(-36 0)" d="M70 204h12M102 206h12"')
s += f'\n<path d="M86 242H106" stroke="#c9b07a" stroke-width="6"/>'
write('stockpile', 192, 256, s)

# Wheat farm: gate gap at bottom centre
s = sym['wheat_farm']
s = s.replace('M5 245H187', 'M5 245H82M110 245H187')
s = s.replace('<rect x="62" y="238"', '<rect x="75" y="238"').replace('<rect x="122" y="238"', '<rect x="110" y="238"')
write('wheat_farm', 192, 256, s)

def outline_path(d, fill, sw=2.6):
    return f'<path d="{d}" fill="{fill}" stroke="{O}" stroke-width="{sw}" stroke-linejoin="round"/>'

# Woodcutter: door at bottom centre
write('woodcutter', 64, 128, f'''<ellipse cx="32" cy="121" rx="30" ry="6" fill="{O}" opacity="0.28"/>
<g stroke="{O}" stroke-width="1.6"><circle cx="7" cy="117" r="4.5" fill="#e6c08a"/><circle cx="15" cy="118" r="4" fill="#e6c08a"/><circle cx="11" cy="110" r="4" fill="#e6c08a"/></g>
<circle cx="7" cy="117" r="1.4" fill="#b98a55"/><circle cx="11" cy="110" r="1.3" fill="#b98a55"/>
<rect x="15" y="94" width="34" height="27" fill="#a46e40" stroke="{O}" stroke-width="2"/>
<rect x="39" y="95" width="9" height="25" fill="#7a5233"/>
<path d="M16 103H48M16 112H48" stroke="#7a5233" stroke-width="1.5"/>
<rect x="27" y="104" width="10" height="17" fill="{O}"/>
{outline_path("M7 98L32 52L57 98Z", "#8f5f36")}
<path d="M9.5 97L32 55L25 97Z" fill="#b07a47"/><path d="M32 55L54.5 97H42Z" fill="#6b4428"/>
<path d="M16 86H48M21 76H43M26 66H38" stroke="{O}" stroke-width="1.2" opacity="0.45"/>
<path d="M7 98L32 52L57 98Z" fill="none" stroke="{O}" stroke-width="2.6" stroke-linejoin="round"/>
<rect x="51" y="112" width="11" height="9" rx="2" fill="#8f5f36" stroke="{O}" stroke-width="1.6"/><rect x="51" y="110" width="11" height="3" fill="#e6c08a" stroke="{O}" stroke-width="1"/>
<path d="M56 111L59 98" stroke="{O}" stroke-width="3.4" stroke-linecap="round"/><path d="M56 111L59 98" stroke="#a46e40" stroke-width="1.6" stroke-linecap="round"/>
<path d="M56.5 100l6-4l1 6l-5.5 1Z" fill="#c4bdaf" stroke="{O}" stroke-width="1.4" stroke-linejoin="round"/>''')

# Hunter lodge: door at bottom centre
ant = 'M31 72q-7-5-10-14M24 64l-6-1M33 72q7-5 10-14M40 64l6-1'
write('hunter_lodge', 64, 128, f'''<ellipse cx="32" cy="121" rx="30" ry="6" fill="{O}" opacity="0.28"/>
<rect x="14" y="94" width="36" height="27" fill="#8f5f36" stroke="{O}" stroke-width="2"/>
<path d="M15 101H49M15 108H49M15 115H49" stroke="#5e3c22" stroke-width="2"/>
<rect x="40" y="95" width="9" height="25" fill="#6b4428" opacity="0.7"/>
<rect x="26" y="104" width="12" height="17" fill="{O}"/>
{outline_path("M6 98L32 56L58 98Z", "#4f6b34")}
<path d="M8.5 97L32 59L24 97Z" fill="#6a8a44"/><path d="M32 59L55.5 97H42Z" fill="#3a5226"/>
<path d="M6 98L32 56L58 98Z" fill="none" stroke="{O}" stroke-width="2.6" stroke-linejoin="round"/>
<path d="{ant}" stroke="{O}" stroke-width="5" fill="none" stroke-linecap="round"/>
<path d="{ant}" stroke="#f1e4c4" stroke-width="2.4" fill="none" stroke-linecap="round"/>
<path d="M54 121V100M62 121V100M53 102H63" stroke="{O}" stroke-width="3.2" stroke-linecap="round"/><path d="M54 121V100M62 121V100M53 102H63" stroke="#8f5f36" stroke-width="1.4" stroke-linecap="round"/>
<path d="M55 104q3-1.5 6 0l-0.5 12q-2.5 1.5-5 0Z" fill="#c98a55" stroke="{O}" stroke-width="1.4" stroke-linejoin="round"/>''')

# Granary 2x2
stones = ''.join(f'<path d="M{x-4} 182V170h8V182Z" fill="#9d978a" stroke="{O}" stroke-width="1.6"/><ellipse cx="{x}" cy="169" rx="8" ry="3.5" fill="#c4bdaf" stroke="{O}" stroke-width="1.6"/>' for x in (26, 46, 82, 102))
write('granary', 128, 192, f'''<ellipse cx="66" cy="183" rx="58" ry="8" fill="{O}" opacity="0.28"/>
{stones}
<rect x="14" y="156" width="100" height="10" fill="#6b4428" stroke="{O}" stroke-width="2"/>
<rect x="20" y="108" width="88" height="50" fill="#a46e40"/>
<rect x="22" y="110" width="6" height="46" fill="#c48c58"/><rect x="92" y="110" width="15" height="46" fill="#7a5233"/>
<path d="M36 110V156M50 110V156M78 110V156" stroke="#6b4428" stroke-width="1.4"/>
<rect x="20" y="108" width="88" height="50" fill="none" stroke="{O}" stroke-width="2.5"/>
<rect x="54" y="122" width="20" height="34" fill="#4a2e1a" stroke="{O}" stroke-width="2"/><path d="M64 122V156" stroke="{O}" stroke-width="1.2"/>
<rect x="58" y="112" width="12" height="6" fill="{O}"/>
<path d="M54 166H74V172H54ZM52 172H76V178H52ZM50 178H78V183H50Z" fill="#8f5f36" stroke="{O}" stroke-width="1.6" stroke-linejoin="round"/>
{outline_path("M6 114L30 50H98L122 114Z", "#6b4428", 3)}
<path d="M8.5 112.5L30.5 52L44 112.5Z" fill="#8f5f36"/><path d="M97.5 52L119.5 112.5H100Z" fill="#4a2e1a"/>
<path d="M24 66H104M17 82H111M11 98H117" stroke="{O}" stroke-width="1.2" opacity="0.45"/>
<path d="M6 114L30 50H98L122 114Z" fill="none" stroke="{O}" stroke-width="3" stroke-linejoin="round"/>
<path d="M64 50V30" stroke="{O}" stroke-width="2.4"/><path d="M64 31L82 35L64 41Z" fill="#2d4a8a" stroke="{O}" stroke-width="1.4" stroke-linejoin="round"/><path d="M66 34L74 35.5L66 37Z" fill="#e3b04b"/>
<path d="M86 182q-3-12 5-15q-2-3 2-4h6q3 1 1 4q7 3 4 15Z" fill="#e9dcb8" stroke="{O}" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M100 183q-2-9 4-11q-1-2 1-3h4q2 1 1 3q5 2 3 11Z" fill="#dccb9f" stroke="{O}" stroke-width="1.6" stroke-linejoin="round"/>''')

# Bakery 2x2
write('bakery', 128, 192, f'''<ellipse cx="64" cy="183" rx="60" ry="8" fill="{O}" opacity="0.28"/>
{outline_path("M4 182V162Q4 140 22 140Q40 140 40 162V182Z", "#9d978a", 2.5)}
<path d="M7.5 180V162Q7.5 145 20 143Q12 150 12 162V180Z" fill="#c4bdaf"/>
<path d="M14 182V170a8 8 0 0 1 16 0V182Z" fill="#e8702f" stroke="{O}" stroke-width="1.8"/><path d="M18 182V173a4 4 0 0 1 8 0V182Z" fill="#f7d35a"/>
<rect x="31" y="114" width="66" height="68" fill="#ecdcb6"/>
<rect x="84" y="116" width="12" height="64" fill="#cdb98e"/>
<path d="M31 140H97M44 114V182M84 114V182M44 140L58 114M84 140L70 114" stroke="#6b4428" stroke-width="2.4"/>
<rect x="31" y="114" width="66" height="68" fill="none" stroke="{O}" stroke-width="2.5"/>
<path d="M56 182V160a8 8 0 0 1 16 0V182Z" fill="#6b4428" stroke="{O}" stroke-width="2"/>
<rect x="34" y="150" width="8" height="10" fill="{O}"/><rect x="34.5" y="155" width="7" height="4.5" fill="#f2b84b"/>
{outline_path("M22 118L44 62H86L108 118Z", "#a8412d", 3)}
<path d="M24.5 116.5L44.5 64L56 116.5Z" fill="#c75a3f"/><path d="M85.5 64L105.5 116.5H90Z" fill="#7f2f20"/>
<path d="M38 78H92M31 94H99M26 108H104" stroke="{O}" stroke-width="1.2" opacity="0.45"/>
<path d="M22 118L44 62H86L108 118Z" fill="none" stroke="{O}" stroke-width="3" stroke-linejoin="round"/>
<rect x="78" y="36" width="13" height="40" fill="#8f4a30" stroke="{O}" stroke-width="2"/><rect x="76" y="31" width="17" height="6" fill="#6f3a26" stroke="{O}" stroke-width="1.8"/>
<circle cx="86" cy="22" r="6" fill="#d9d4ca" stroke="{O}" stroke-width="1.3"/><circle cx="95" cy="12" r="5" fill="#e9e5dc" stroke="{O}" stroke-width="1.2"/><circle cx="103" cy="5" r="3.5" fill="#f2efe8" stroke="{O}" stroke-width="1.1"/>
<path d="M97 128H114" stroke="{O}" stroke-width="2.4"/><path d="M112 128V131" stroke="{O}" stroke-width="1.4"/>
<circle cx="112" cy="139" r="8" fill="#e3b04b" stroke="{O}" stroke-width="1.8"/><path d="M106 142q0-6 6-6q6 0 6 6Z" fill="#c98140" stroke="{O}" stroke-width="1.2"/>
<path d="M80 182l2-8h16l2 8Z" fill="#8f5f36" stroke="{O}" stroke-width="1.6" stroke-linejoin="round"/><ellipse cx="90" cy="173" rx="7" ry="3.5" fill="#c98140" stroke="{O}" stroke-width="1.4"/>''')

# Quarry 2x2
write('quarry', 128, 192, f'''<ellipse cx="64" cy="185" rx="62" ry="6" fill="{O}" opacity="0.28"/>
<rect x="4" y="100" width="120" height="84" rx="8" fill="#7d7a70" stroke="{O}" stroke-width="2.5"/>
<path d="M14 172h20M86 140h24M60 150h12" stroke="#6a675e" stroke-width="2.5" stroke-linecap="round"/>
{outline_path("M4 132L10 84L32 70L58 78L86 64L112 74L124 96V132Z", "#9d978a", 2.5)}
<path d="M11 85L32 71.5L30 96L12.5 104Z" fill="#c4bdaf"/><path d="M59 79L86 65.5L80 92L62 98Z" fill="#c4bdaf"/><path d="M111.5 75L122.5 96.5V130.5H108L104 96Z" fill="#6f6a60"/>
<path d="M8 112H58M60 104H120M14 124H118" stroke="{O}" stroke-width="1.6"/>
<path d="M4 132L10 84L32 70L58 78L86 64L112 74L124 96V132Z" fill="none" stroke="{O}" stroke-width="2.5" stroke-linejoin="round"/>
<rect x="12" y="150" width="20" height="14" fill="#c4bdaf" stroke="{O}" stroke-width="1.8"/><rect x="16" y="138" width="20" height="13" fill="#d6d0c4" stroke="{O}" stroke-width="1.8"/><rect x="30" y="156" width="16" height="12" fill="#b9b3a6" stroke="{O}" stroke-width="1.8"/>
<path d="M94 176L106 46L118 176" stroke="{O}" stroke-width="4.4" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M94 176L106 46L118 176" stroke="#8f5f36" stroke-width="2" fill="none" stroke-linejoin="round"/>
<path d="M106 48L72 66" stroke="{O}" stroke-width="4.4" stroke-linecap="round"/><path d="M106 48L72 66" stroke="#8f5f36" stroke-width="2" stroke-linecap="round"/>
<path d="M74 66V120" stroke="{O}" stroke-width="1.2"/><rect x="68" y="120" width="12" height="10" fill="#c4bdaf" stroke="{O}" stroke-width="1.6"/>
<rect x="48" y="156" width="32" height="26" fill="#a46e40" stroke="{O}" stroke-width="2"/>
{outline_path("M42 160L64 138L86 160Z", "#6b4428", 2.4)}
<path d="M45 158.6L64 141.2L58 158.6Z" fill="#8f5f36"/>
<path d="M42 160L64 138L86 160Z" fill="none" stroke="{O}" stroke-width="2.4" stroke-linejoin="round"/>
<rect x="58" y="166" width="12" height="16" fill="{O}"/>''')

# Orchard 3x3
def tree(cx, base, r=20):
    cc = base - 16 - r * 0.7
    apples = ''.join(f'<circle cx="{cx+dx:.1f}" cy="{cc+dy:.1f}" r="2.6" fill="#c23a2c" stroke="{O}" stroke-width="1"/>' for dx, dy in ((-8, 4), (6, -6), (9, 7), (-2, 10), (-10, -6)))
    return (f'<ellipse cx="{cx+2}" cy="{base}" rx="{r*0.75:.1f}" ry="4" fill="{O}" opacity="0.3"/>'
            f'<rect x="{cx-3.5}" y="{base-17}" width="7" height="17" fill="#6b4428" stroke="{O}" stroke-width="1.6"/>'
            f'<circle cx="{cx}" cy="{cc:.1f}" r="{r}" fill="#3e6b35" stroke="{O}" stroke-width="2.4"/>'
            f'<circle cx="{cx-r*0.35:.1f}" cy="{cc-r*0.35:.1f}" r="{r*0.45:.1f}" fill="#5f9142"/>'
            f'<circle cx="{cx}" cy="{cc:.1f}" r="{r}" fill="none" stroke="{O}" stroke-width="2.4"/>' + apples)
posts = ''.join(f'<rect x="{x}" y="238" width="7" height="14" rx="2" fill="#7a5233" stroke="{O}" stroke-width="1.6"/>' for x in (2, 40, 75, 110, 148, 183))
write('orchard', 192, 256, f'''<rect x="6" y="78" width="180" height="170" rx="8" fill="#9db063" stroke="{O}" stroke-width="2.5"/>
<path d="M20 100l2-5l2 5M150 214l2-5l2 5M60 230l2-5l2 5M130 150l2-5l2 5" stroke="#6a7c38" stroke-width="1.6" fill="none" stroke-linecap="round"/>
<path d="M96 250V176" stroke="#c9b07a" stroke-width="16"/>
{tree(40, 128)}{tree(96, 122)}{tree(152, 128)}
{tree(40, 198)}{tree(152, 198)}
<path d="M112 240l2-10h16l2 10Z" fill="#8f5f36" stroke="{O}" stroke-width="1.6" stroke-linejoin="round"/>
<circle cx="117" cy="229" r="3" fill="#c23a2c" stroke="{O}" stroke-width="1"/><circle cx="123" cy="228" r="3" fill="#c23a2c" stroke="{O}" stroke-width="1"/><circle cx="128" cy="230" r="3" fill="#c23a2c" stroke="{O}" stroke-width="1"/>
<path d="M6 246V82M186 246V82" stroke="#7a5233" stroke-width="3"/>
<path d="M5 245H82M110 245H187" stroke="#7a5233" stroke-width="3.5"/>
{posts}''')

# Units: sprite sheets 96x128, rows s, w, e, n, 4 frames each.
LEG_O, LEG_NEAR, LEG_FAR = O, '#5e4630', '#3d2d1e'
def leg(d, col):
    return (f'<path d="{d}" stroke="{LEG_O}" stroke-width="3.6" stroke-linecap="round"/>'
            f'<path d="{d}" stroke="{col}" stroke-width="2" stroke-linecap="round"/>')
def legs_front(f):
    l = 'M9.5 25V29.5' if f != 1 else 'M9.5 25V27.8'
    r = 'M14.5 25V29.5' if f != 3 else 'M14.5 25V27.8'
    return leg(l, LEG_NEAR) + leg(r, LEG_NEAR)
def legs_side(f):
    far, near = [('M11 25L10 29.5', 'M13 25L14 29.5'), ('M11 25L7.5 29.5', 'M13 25L16.5 29.5'),
                 ('M11.5 25L11 29.5', 'M13 25L14 28'), ('M11 25L16 29.5', 'M13 25L8 29.5')][f]
    return leg(far, LEG_FAR) + leg(near, LEG_NEAR)
def bob(f):
    return -0.6 if f in (2,) else 0
def strip_legs(s):
    return re.sub(r'<path d="M9\.5 25V31M14\.5 25V31"[^>]*/>', '', s).strip()

def sheet(name, top_e, body_s, body_n):
    parts = []
    rows = ['s', 'w', 'e', 'n']
    for ri, d in enumerate(rows):
        for f in range(4):
            x, y = f * 24, ri * 32
            b = bob(f)
            if d in ('s', 'n'):
                body = body_s if d == 's' else body_n
                inner = legs_front(f) + f'<g transform="translate(0 {b})">{body}</g>'
            else:
                inner = legs_side(f) + f'<g transform="translate(0 {b})">{top_e}</g>'
                if d == 'w':
                    inner = f'<g transform="translate(24 0) scale(-1 1)">{inner}</g>'
            parts.append(f'<g transform="translate({x} {y})">{inner}</g>')
    write(name, 96, 128, '\n'.join(parts))

sheet('peasant', sym['pe-top'], strip_legs(sym['peasant-s']), strip_legs(sym['peasant-n']))
sheet('hunter', sym['hu-top'], strip_legs(sym['hunter-s']), strip_legs(sym['hunter-n']))
def spear_fix(s):
    return s.replace('0.4l2 3.6h-4Z', '1.6l2 3.6h-4Z').replace('V3"', 'V4.5"')
sheet('soldier', spear_fix(sym['so-top']), spear_fix(strip_legs(sym['soldier-s'])), spear_fix(strip_legs(sym['soldier-n'])))

print(sorted(os.listdir(OUT)))
