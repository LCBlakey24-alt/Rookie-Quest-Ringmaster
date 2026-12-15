# Requires fonttools and the DejaVu Sans Condensed Bold font.
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from pathlib import Path
p=Path(__file__).resolve().parents[1] / 'assets' / 'branding'
p.mkdir(parents=True, exist_ok=True)
font=TTFont('/usr/share/fonts/truetype/dejavu/DejaVuSansCondensed-Bold.ttf'); glyphs=font.getGlyphSet(); cmap=font.getBestCmap()
def lettering(text,x,y,size,color,spacing=0):
    scale=size/font['head'].unitsPerEm; out=[]
    for ch in text:
        g=glyphs[cmap[ord(ch)]]; pen=SVGPathPen(glyphs); g.draw(pen)
        out.append(f'<path fill="{color}" transform="translate({x} {y}) scale({scale} {-scale})" d="{pen.getCommands()}"/>'); x+=g.width*scale+spacing
    return ''.join(out)
def svg(w,h,body,title):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" role="img"><title>{title}</title>{body}</svg>'
# The three stacked ropes converge at a corner post beneath the R.
mark = """
<path d="M9 49 79 16l71 33v12L79 29 9 62z"/>
<path d="m9 87 70 32 71-33v10l-71 33L9 97zm0 18 70 32 71-33v10l-71 33L9 115z"/>
<path fill-rule="evenodd" d="M42 87 53 45h43l21 11-5 23-17 8 20 13-17 8-25-21H63l-3 9zm25-14h19l11-5 2-7-7-4H71z"/>
"""
# Each silhouette is drawn on a 40 x 54 grid; repeat letters share geometry.
letters = {
    "R": "M0 0h32l8 8v18l-8 8 10 20H26l-9-19h-4v19H0z M13 11v13h12l3-3v-7l-3-3z",
    "I": "M0 0h14v54H0z",
    "N": "M0 0h13l15 28V0h12v54H28L12 26v28H0z",
    "G": "M9 0h31v12H16l-3 3v24l3 3h11v-9h-8V22h21v32H9l-9-9V9z",
    "M": "M0 0h15l10 22L35 0h15v54H37V24L26 45h-3L13 24v30H0z",
    "A": "M12 0h19l13 54H30l-2-11H15l-2 11H0z M17 32h9l-5-22z",
    "S": "M8 0h32v12H16l-3 3v4l3 2h16l8 8v17l-8 8H0V42h24l3-3v-4l-3-2H8l-8-8V8z",
    "T": "M0 0h42v12H28v42H14V12H0z",
    "E": "M0 0h38v12H13v9h21v11H13v10h25v12H0z",
}
widths = {"I": 14, "M": 50, "A": 44, "T": 42, "E": 38}
for name, color in [("gold","#E3BD4F"),("ivory","#F4F0E6"),("ink","#080E19")]:
    emblem = f'<g fill="{color}">{mark}</g>'
    (p/f"ringmaster-mark-{name}.svg").write_text(svg(160,160,emblem,"Ringmaster ring-corner emblem"))
    issuer = lettering("ROOKIE QUEST",180,41,21,color,5)
    glyphs_out = []
    x = 0
    for char in "RINGMASTER":
        glyphs_out.append(f'<path transform="translate({x})" d="{letters[char]}"/>')
        x += widths.get(char,40) + 4
    word = f'<g fill="{color}" fill-rule="evenodd" transform="translate(182 54) scale(1.38) skewX(-7)">{"".join(glyphs_out)}</g>'
    body = emblem + issuer + word
    (p/f"ringmaster-lockup-{name}.svg").write_text(svg(780,155,body,"Rookie Quest Ringmaster"))
(p/"ringmaster_logo.svg").write_text((p/"ringmaster-lockup-gold.svg").read_text())
(p/"favicon.svg").write_text(svg(160,160,'<rect width="160" height="160" rx="24" fill="#080E19"/><g fill="#E3BD4F">'+mark+'</g>',"Ringmaster"))
