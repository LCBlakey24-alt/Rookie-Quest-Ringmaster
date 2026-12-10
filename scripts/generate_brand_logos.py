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
mark='<path d="M80 10 146 45v70l-66 35-66-35V45Z" fill="none" stroke="CURRENT" stroke-width="5"/><path d="m32 48 24 15 24-27 24 27 24-15-9 45H41Z" fill="CURRENT"/><path d="M40 105h80M52 119h56" stroke="CURRENT" stroke-width="5"/>'
for name,color in [('gold','#E3BD4F'),('ivory','#F4F0E6'),('ink','#080E19')]:
    m=mark.replace('CURRENT',color)
    (p/f'ringmaster-mark-{name}.svg').write_text(svg(160,160,m,'Ringmaster crown and ring emblem'))
    body=f'<g transform="translate(8 8) scale(.86)">{m}</g>'+lettering('ROOKIE QUEST',170,43,20,color,4)+lettering('RINGMASTER',164,109,75,color,-2)+'<path d="M170 133h575" stroke="'+color+'" stroke-width="2"/>'
    (p/f'ringmaster-lockup-{name}.svg').write_text(svg(780,155,body,'Rookie Quest Ringmaster'))
(p/'ringmaster_logo.svg').write_text((p/'ringmaster-lockup-gold.svg').read_text())
(p/'favicon.svg').write_text(svg(160,160,'<rect width="160" height="160" rx="30" fill="#080E19"/>'+mark.replace('CURRENT','#E3BD4F'),'Ringmaster'))
