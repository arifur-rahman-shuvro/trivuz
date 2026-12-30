"""Night versions of the sky backgrounds, keeping their shapes and transparency."""
from PIL import Image

def night(src, out, low=(7, 9, 38), high=(28, 32, 94)):
    im = Image.open(src).convert("RGBA")
    a = im.getchannel("A")
    grey = im.convert("L")
    lo = 110
    t = grey.point(lambda v: max(0, min(255, (v - lo) * 255 // (255 - lo))))
    bands = [t.point(lambda v, i=i: low[i] + (high[i] - low[i]) * v // 255) for i in range(3)]
    Image.merge("RGBA", (*bands, a)).save(out, quality=82, method=6)

for name, src in [("sky-top", "practice/bg-top"), ("sky-bottom", "practice/bg-bottom"), ("home-top", "home/bg-top"), ("revise", "revise/bg"), ("brand-sky-mobile", "brand/sky-mobile"), ("brand-sky-desktop", "brand/sky-desktop"), ("brand-panel", "brand/auth-panel-bg")]:
    night(f"public/{src}.webp", f"public/dark/{name}.webp")

# The Compete picture has the trophy painted into the sky: only the pale sky and clouds turn to night.
im = Image.open("public/compete/hero.webp").convert("RGB")
_, sat, val = im.convert("HSV").split()
pale = Image.merge("RGB", (sat, val, val))
weight = Image.new("L", im.size)
weight.putdata([int(255 * max(0, min(1, (135 - s) / 60)) * max(0, min(1, (v - 150) / 60))) for s, v, _ in pale.get_flattened_data()] if hasattr(pale, "get_flattened_data") else [int(255 * max(0, min(1, (135 - s) / 60)) * max(0, min(1, (v - 150) / 60))) for s, v, _ in pale.getdata()])
grey = im.convert("L").point(lambda v: int(255 * max(0, min(1, (v - 180) / 75)) ** 2.2))
sky = Image.merge("RGB", [grey.point(lambda v, a=a, b=b: a + (b - a) * v // 255) for a, b in ((10, 105), (12, 120), (46, 225))])
dim = im.point(lambda v: v * 88 // 100)
Image.composite(sky, dim, weight).save("public/dark/compete.webp", quality=84, method=6)
