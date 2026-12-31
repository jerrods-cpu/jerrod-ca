from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).parent / "generated"
ROOT.mkdir(exist_ok=True)
SCALE = 16
NAVY = "#0B2F6B"
TEAL = "#18C8C8"


canvas = Image.new("RGBA", (64*SCALE, 64*SCALE), (0, 0, 0, 0))
draw = ImageDraw.Draw(canvas)
width = 7*SCALE

# Teal upper orbit.
draw.arc((9*SCALE, 7*SCALE, 55*SCALE, 53*SCALE), 140, 300, fill=TEAL, width=width)
for x, y in ((14.4, 42.8), (43.5, 10.1)):
    draw.ellipse((x*SCALE-width/2, y*SCALE-width/2,
                  x*SCALE+width/2, y*SCALE+width/2), fill=TEAL)

# Navy J-shaped lower orbit.
draw.line(((51*SCALE, 20*SCALE), (51*SCALE, 36*SCALE)), fill=NAVY, width=width)
draw.arc((7*SCALE, 12*SCALE, 55*SCALE, 60*SCALE), 0, 137, fill=NAVY, width=width)
for x, y in ((51, 20), (12.9, 52.1)):
    draw.ellipse((x*SCALE-width/2, y*SCALE-width/2,
                  x*SCALE+width/2, y*SCALE+width/2), fill=NAVY)

draw.ellipse(((51-5)*SCALE, (10.5-5)*SCALE, (51+5)*SCALE, (10.5+5)*SCALE), fill=TEAL)
draw.ellipse(((31-7.5)*SCALE, (34-7.5)*SCALE, (31+7.5)*SCALE, (34+7.5)*SCALE), fill=NAVY)

def save_png(name, size):
    canvas.resize((size, size), Image.Resampling.LANCZOS).save(ROOT / name)

for filename, size in (
    ("favicon-16x16.png", 16),
    ("favicon-32x32.png", 32),
    ("favicon-48x48.png", 48),
    ("apple-touch-icon.png", 180),
    ("android-chrome-192x192.png", 192),
    ("android-chrome-512x512.png", 512),
):
    save_png(filename, size)

canvas.resize((256, 256), Image.Resampling.LANCZOS).save(
    ROOT / "favicon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]
)
