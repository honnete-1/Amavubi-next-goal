"""Draw the 16:9 thumbnail (1280 x 720) as thumbnail/thumbnail.png.

Uses the variable font files from Google Fonts (SIL OFL). Pass the folder
that holds them:  python scripts/make_thumbnail.py <font-folder>
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
FONTS = Path(sys.argv[1])
NAVY, ROYAL, INK, LIME, MIST, SAGE, PITCH, PAPER, YELLOW = (
    "#10255a", "#133b87", "#090d10", "#a5b848", "#c2cfe0", "#627960", "#3a4f44", "#F3F5EE", "#FAD201")


def font(name, size, axes):
    """A static instance of a variable font at the given axis values."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib import instancer
    out = Path(sys.argv[1]) / f"{name}-{'-'.join(map(str, axes.values()))}.ttf"
    if not out.exists():
        instancer.instantiateVariableFont(TTFont(str(FONTS / name)), axes).save(str(out))
    return ImageFont.truetype(str(out), size)


big = font("ofl_bigshouldersdisplay_BigShouldersDisplay[wght].ttf", 190, {"wght": 900})
mono = font("ofl_martianmono_MartianMono[wdth,wght].ttf", 30, {"wdth": 100, "wght": 600})
num = font("ofl_instrumentsans_InstrumentSans[wdth,wght].ttf", 22, {"wdth": 100, "wght": 700})

W, H = 1280, 720
img = Image.new("RGB", (W, H), NAVY)
d = ImageDraw.Draw(img)

# title, inside the safe area
d.text((96, 70), "ATTACK OR", font=big, fill="#ffffff")
d.text((96, 250), "DEFENCE?", font=big, fill=LIME)
d.text((100, 470), "AMAVUBI · A PROBABILITY MODEL", font=mono, fill=MIST)

# a strip of pitch with numbered dots
top, bottom, left, right = 540, 690, 64, 1000
stripe = (right - left) / 8
for i in range(8):
    d.rectangle([left + i * stripe, top, left + (i + 1) * stripe, bottom], fill=SAGE if i % 2 else "#5a7158")
d.rectangle([left, top, right, bottom], outline=PAPER, width=3)
mid = (left + right) / 2
d.line([mid, top, mid, bottom], fill=PAPER, width=3)
d.ellipse([mid - 50, (top + bottom) / 2 - 50, mid + 50, (top + bottom) / 2 + 50], outline=PAPER, width=3)
d.rectangle([right - 90, top + 30, right, bottom - 30], outline=PAPER, width=3)


def dot(x, y, n, rwanda):
    r = 19
    fill, ring, txt = (ROYAL, LIME, "#ffffff") if rwanda else ("#ffffff", INK, INK)
    if n == 1 and not rwanda:
        fill = YELLOW
    d.ellipse([x - r, y - r, x + r, y + r], fill=fill, outline=ring, width=4)
    d.text((x, y + 1), str(n), font=num, fill=txt, anchor="mm")


for x, y, n in [(190, 580, 3), (260, 650, 2), (380, 600, 8), (470, 650, 7), (560, 575, 9), (640, 640, 10), (720, 600, 11)]:
    dot(x, y, n, True)
for x, y, n in [(830, 585, 4), (880, 650, 5), (960, 615, 1), (760, 660, 6)]:
    dot(x, y, n, False)
d.ellipse([683, 610, 699, 626], fill="#ffffff", outline=INK, width=2)

out = ROOT / "thumbnail" / "thumbnail.png"
img.save(out)
print("wrote", out.relative_to(ROOT), img.size)
