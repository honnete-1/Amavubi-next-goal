"""Draw the 16:9 thumbnail (1280 x 720) as thumbnail/thumbnail.png.

Layout follows the course's thumbnail template (title left, round picture
right, bottom-right corner kept clear for the 1:00 badge), in the site's
palette. Usage:
    python scripts/make_thumbnail_photo.py <font-folder> thumbnail/student_photo.jpg
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = Path(sys.argv[1])
PHOTO = Path(sys.argv[2])
NAVY, LIME, SKY, WHITE = "#10255a", "#a5b848", "#a3bbd7", "#ffffff"
LINE = "#1d3470"  # faint pitch lines, a little lighter than the navy


def font(name, size, axes):
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    out = FONTS / f"{name}-{'-'.join(map(str, axes.values()))}.ttf"
    if not out.exists():
        instancer.instantiateVariableFont(TTFont(str(FONTS / name)), axes).save(str(out))
    return ImageFont.truetype(str(out), size)


BIG = "ofl_bigshouldersdisplay_BigShouldersDisplay[wght].ttf"
SANS = "ofl_instrumentsans_InstrumentSans[wdth,wght].ttf"

W, H = 1280, 720
S = 2  # draw at 2x, then shrink, for smooth edges
img = Image.new("RGB", (W * S, H * S), NAVY)
d = ImageDraw.Draw(img)

# faint pitch: halfway line and centre circle behind the photo
cx, cy, r = 940, 340, 185
d.line([cx * S, 0, cx * S, H * S], fill=LINE, width=4 * S)
d.ellipse([(cx - 265) * S, (cy - 265) * S, (cx + 265) * S, (cy + 265) * S], outline=LINE, width=4 * S)

# title: two lines, the second in lime, sized to fit 560 px
def fit(text, maxw, start):
    size = start
    while True:
        f = font(BIG, size * S, {"wght": 800})
        if d.textlength(text, font=f) <= maxw * S:
            return f
        size -= 2

t1 = fit("AMAVUBI", 560, 190)
t2 = fit("THE NEXT GOAL", 560, 190)
d.text((104 * S, 170 * S), "AMAVUBI", font=t1, fill=WHITE)
y2 = 170 + t1.size // S - 10
d.text((104 * S, y2 * S), "THE NEXT GOAL", font=t2, fill=LIME)
line = font(SANS, 32 * S, {"wdth": 100, "wght": 600})
d.text((106 * S, (y2 + t2.size // S + 18) * S), "Attack or defence? A probability model",
       font=line, fill=SKY)

# round photo with a lime ring
src = Image.open(PHOTO).convert("RGB")
side = 1150
left, top = 810 - side // 2, 170
face = src.crop((left, top, left + side, top + side)).resize((2 * r * S, 2 * r * S), Image.LANCZOS)
mask = Image.new("L", face.size, 0)
ImageDraw.Draw(mask).ellipse([0, 0, face.size[0] - 1, face.size[1] - 1], fill=255)
img.paste(face, ((cx - r) * S, (cy - r) * S), mask)
d.ellipse([(cx - r - 6) * S, (cy - r - 6) * S, (cx + r + 6) * S, (cy + r + 6) * S], outline=LIME, width=8 * S)

out = ROOT / "thumbnail" / "thumbnail.png"
img.resize((W, H), Image.LANCZOS).save(out)
print("wrote", out.relative_to(ROOT), (W, H))
