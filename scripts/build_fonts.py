# Builds app/fonts.css. Run it inside a folder holding the Google Fonts variable .ttf files
# (ofl_bigshouldersdisplay_..., ofl_instrumentsans_..., ofl_martianmono_...):
#   python build_fonts.py ../app/fonts.css
import base64, io, sys
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools import subset

LATIN = "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2190-2199,U+2212,U+2215,U+00B7,U+2264,U+2265,U+2248,U+2260,U+221A,U+03BB,U+03A3,U+2211"
jobs = [
    ("Big Shoulders Display", "ofl_bigshouldersdisplay_BigShouldersDisplay[wght].ttf", [800, 900], {}),
    ("Instrument Sans", "ofl_instrumentsans_InstrumentSans[wdth,wght].ttf", [400, 600, 700], {"wdth": 100}),
    ("Martian Mono", "ofl_martianmono_MartianMono[wdth,wght].ttf", [400, 600], {"wdth": 100}),
]
css = ["/* Fonts embedded as data: addresses so the site needs no network.",
       "   Big Shoulders Display, Instrument Sans and Martian Mono are licensed",
       "   under the SIL Open Font License 1.1 (see SOURCES.md). Latin subset. */"]
total = 0
for fam, path, weights, fixed in jobs:
    for w in weights:
        f = TTFont(path)
        inst = instancer.instantiateVariableFont(f, {"wght": w, **fixed})
        opts = subset.Options(); opts.flavor = "woff"; opts.layout_features = ["kern", "liga", "tnum", "lnum"]
        opts.name_IDs = [1, 2]; opts.notdef_outline = True
        s = subset.Subsetter(opts)
        s.populate(unicodes=subset.parse_unicodes(LATIN))
        s.subset(inst)
        buf = io.BytesIO(); inst.flavor = "woff"; inst.save(buf)
        b = buf.getvalue(); total += len(b)
        css.append("@font-face{font-family:'%s';font-style:normal;font-weight:%d;font-display:swap;src:url(data:font/woff;base64,%s) format('woff');}" % (fam, w, base64.b64encode(b).decode()))
        print(fam, w, len(b))
open(sys.argv[1], "w").write("\n".join(css) + "\n")
print("total bytes", total)
