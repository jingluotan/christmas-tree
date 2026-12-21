"""Render the enchanted forest cabin backdrop procedurally (no external art).

uv run --with pillow --with numpy python scripts/render-cabin.py
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
W, H = 1536, 1024
rng = np.random.default_rng(1219)


def noise(scale_x, scale_y, octaves=4, seed=0):
    out = np.zeros((H, W), np.float32)
    amp, total = 1.0, 0.0
    local = np.random.default_rng(seed)
    for o in range(octaves):
        gx, gy = max(2, int(W / scale_x * 2 ** o)), max(2, int(H / scale_y * 2 ** o))
        grid = Image.fromarray((local.random((gy, gx)) * 255).astype(np.uint8))
        out += amp * np.asarray(grid.resize((W, H), Image.BICUBIC), np.float32) / 255
        total += amp
        amp *= .5
    return out / total


def ridge(base, height, scale, seed, octaves=5):
    local = np.random.default_rng(seed)
    x = np.arange(W)
    y = np.zeros(W)
    amp = height
    for o in range(octaves):
        n = max(2, int(W / scale * 2 ** o))
        pts = local.random(n + 1)
        y += amp * np.interp(x, np.linspace(0, W, n + 1), pts)
        amp *= .5
    return base - y


def mix(img, color, alpha):
    a = np.clip(alpha, 0, 1)[..., None]
    img[:] = img * (1 - a) + np.asarray(color, np.float32) / 255 * a


Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
v, u = Y / H, X / W
img = np.zeros((H, W, 3), np.float32)
# Night sky: deep navy above, cold teal-indigo haze at the horizon.
top, horizon = np.array([4, 7, 20]) / 255, np.array([22, 38, 60]) / 255
t = np.clip(v / .62, 0, 1) ** 1.6
img[:] = top * (1 - t[..., None]) + horizon * t[..., None]

# Stars with a few soft-glowing bright ones.
stars = np.zeros((H, W), np.float32)
for _ in range(1400):
    x, y = rng.integers(0, W), int(rng.random() ** 1.4 * H * .6)
    stars[y, x] = max(stars[y, x], rng.random() ** 3)
glow = np.asarray(Image.fromarray((stars * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.6)), np.float32) / 255
img += (stars * .9 + glow * 2.2)[..., None] * np.array([.85, .9, 1.0])

# Aurora curtains: rays along x, sharp lower hem, fading upward.
rays = noise(9, 2000, 3, seed=4)
rays = .35 + .65 * np.clip((rays - .3) * 1.8, 0, 1) ** 1.3
rays *= .45 + .9 * noise(260, 400, 3, 5)
for centre, amp, phase, strength in [(.27, .07, 0, .55), (.36, .05, 2.1, .35)]:
    hem = centre + amp * np.sin(u * 5.2 + phase) + .025 * np.sin(u * 17 + phase * 3)
    above = hem - v
    curtain = np.where(above > 0, np.exp(-above / .085), np.exp(above / .01)) * rays
    curtain *= np.clip(1 - np.abs(u - .55) * 1.25, 0, 1) ** .7 * strength
    green = np.array([.24, 1.0, .68])
    violet = np.array([.55, .35, 1.0])
    hue = np.clip(above / .2, 0, 1)[..., None]
    img += curtain[..., None] * (green * (1 - hue) + violet * hue) * .75

# Distant mountains with haze.
mount = ridge(H * .63, H * .17, 520, 7)
mask = Y > mount[None, :]
mix(img, (18, 30, 48), mask * .92)
haze = np.exp(-np.abs(Y - H * .6) / 70) * (noise(400, 60, 4, 9) * .7 + .3)
mix(img, (98, 128, 156), haze * .28)


def pines(layer_seed, base, height, count, color, snow, blur, spread=1.0, xs=None):
    local = np.random.default_rng(layer_seed)
    sil = Image.new('L', (W, H), 0)
    lit = Image.new('L', (W, H), 0)
    ds, dl = ImageDraw.Draw(sil), ImageDraw.Draw(lit)
    for _ in range(count):
        x = xs.pop() if xs else local.random() * W * spread + W * (1 - spread) / 2
        h = height * (.6 + local.random() * .7)
        b = base + local.random() * height * .25
        w = h * (.26 + local.random() * .08)
        tiers = 7
        for k in range(tiers):
            f0, f1 = k / tiers, (k + 1.35) / tiers
            y0, y1 = b - h + f0 * h, b - h + min(1, f1) * h
            half = w * (.18 + .82 * min(1, f1)) / 2
            droop = half * .18
            poly = [(x, y0), (x + half, y1), (x + half * .35, y1 - droop), (x - half * .35, y1 - droop), (x - half, y1)]
            ds.polygon(poly, fill=255)
            dl.line([(x, y0 + 1), (x - half * .9, y1 - 1)], fill=150, width=max(1, int(half * .12)))
        ds.rectangle([x - w * .04, b - h * .05, x + w * .04, b + 6], fill=255)
    a = np.asarray(sil.filter(ImageFilter.GaussianBlur(blur)), np.float32) / 255
    s = np.asarray(lit.filter(ImageFilter.GaussianBlur(blur + .6)), np.float32) / 255 * a
    mix(img, color, a)
    mix(img, snow, s * .45)


ground_line = ridge(H * .74, H * .05, 700, 21, 3)
pines(31, H * .66, 150, 70, (14, 24, 38), (90, 118, 150), 2.2)
mix(img, (70, 98, 128), np.exp(-np.abs(Y - H * .66) / 45) * (noise(300, 40, 4, 12) * .8 + .2) * .3)
pines(32, H * .72, 230, 26, (9, 16, 27), (120, 148, 182), 1.2, spread=.98)

# Snowfield with moonlit undulation.
snow = Y > ground_line[None, :]
undulate = noise(380, 90, 4, 15)
ground = np.array([46, 62, 88]) / 255 * (.75 + .45 * undulate[..., None]) * (1 - .45 * np.clip((v - .74) / .26, 0, 1))[..., None]
img[snow] = ground[snow]

# Cabin in the left third: dark timber, pale snowy roof, warm windows.
cab = Image.new('RGBA', (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(cab)
cx, cy = 300, int(ground_line[300]) + 6
d.polygon([(cx - 96, cy), (cx - 96, cy - 70), (cx + 96, cy - 70), (cx + 96, cy)], fill=(17, 14, 15, 255))
d.polygon([(cx - 120, cy - 64), (cx, cy - 138), (cx + 120, cy - 64), (cx + 108, cy - 58), (cx, cy - 124), (cx - 108, cy - 58)], fill=(165, 186, 212, 255))
d.polygon([(cx - 108, cy - 58), (cx, cy - 124), (cx + 108, cy - 58), (cx + 96, cy - 66), (cx - 96, cy - 66)], fill=(24, 20, 22, 255))
d.rectangle([cx + 44, cy - 150, cx + 64, cy - 100], fill=(20, 17, 18, 255))
for k in range(6):
    d.line([(cx - 96, cy - 12 - k * 11), (cx + 96, cy - 12 - k * 11)], fill=(30, 24, 22, 255), width=1)
windows = [(cx - 70, cy - 52, cx - 36, cy - 22), (cx + 28, cy - 52, cx + 62, cy - 22), (cx - 14, cy - 56, cx + 10, cy - 1)]
for box in windows:
    d.rectangle(box, fill=(255, 176, 92, 255))
cab_arr = np.asarray(cab, np.float32) / 255
mix(img, (0, 0, 0), cab_arr[..., 3] * 0)
img[:] = img * (1 - cab_arr[..., 3:4]) + cab_arr[..., :3] * cab_arr[..., 3:4]
light = Image.new('L', (W, H), 0)
ImageDraw.Draw(light).ellipse([cx - 210, cy - 40, cx + 230, cy + 60], fill=120)
for box in windows:
    ImageDraw.Draw(light).rectangle(box, fill=255)
spill = np.asarray(light.filter(ImageFilter.GaussianBlur(38)), np.float32) / 255
img += spill[..., None] * np.array([1.0, .55, .22]) * .55
# Chimney smoke drifting into the mist.
smoke = noise(60, 60, 4, 44) * np.exp(-((X - (cx + 54 + (cy - 150 - Y) * .55)) / 26) ** 2) * (Y < cy - 150) * np.clip((Y - (cy - 420)) / 270, 0, 1)
mix(img, (120, 132, 150), smoke * .35)

# Magical motes: cyan and gold sparks drifting over the snow and through the trees.
motes = Image.new('RGB', (W, H), 0)
dm = ImageDraw.Draw(motes)
for _ in range(110):
    x, y = rng.random() * W, H * (.5 + rng.random() ** 1.6 * .3)
    r = .6 + rng.random() ** 3 * 2.4
    c = (255, 214, 140) if rng.random() < .55 else (150, 230, 255)
    dm.ellipse([x - r, y - r, x + r, y + r], fill=c)
m = np.asarray(motes.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255
img += m * .9 + np.asarray(motes.filter(ImageFilter.GaussianBlur(6)), np.float32) / 255 * 1.4

# Low ground mist and foreground trees framing the edges.
mist = np.exp(-np.abs(Y - H * .8) / 90) * (noise(500, 70, 5, 50) * .9 + .1)
mix(img, (120, 150, 180), mist * .22)
pines(33, H * 1.05, 640, 3, (5, 9, 15), (90, 110, 140), 3.5, xs=[-40, 70, W - 20])
pines(34, H * 1.02, 520, 2, (5, 9, 15), (90, 110, 140), 3.5, xs=[W + 60, W - 150])
# Gentle vignette and grain.
vig = np.clip(1 - ((u - .5) ** 2 * 1.1 + (v - .48) ** 2 * 1.4), 0, 1) ** .8
img *= (.55 + .45 * vig)[..., None]
img += (rng.random((H, W, 1)) - .5) * .018
out = Image.fromarray((np.clip(img, 0, 1) ** (1 / 1.04) * 255).astype(np.uint8))
out.save(ROOT / 'public/art/cabin.webp', quality=88, method=6)
out.resize((240, 160), Image.LANCZOS).save(ROOT / 'public/art/cabin-thumb.webp', quality=80)
out.resize((768, 512)).save(Path(__import__('tempfile').gettempdir()) / 'evl-cabin.png')
