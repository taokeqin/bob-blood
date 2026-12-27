#!/usr/bin/env python3
"""Paint the world-mapped backdrop for the Blood Eclipse scene (halo + sky).

The `halo` plane in scene.pipe covers world x -12..12 and z 0..24 at y=24, with
tscale=48 (world-boxed).  This script paints the 48 m tile so the glow lands on
the eclipse (x=-0.08, z=8.06) while the rest of the plane turns into a crimson
horizon night-sky with sparse stars.
"""
import math
import random
import struct
import zlib

W = H = 1024
S = 48.0                 # tscale in scene.pipe (metres per tile)
XC, ZC = -0.08, 8.06     # world position of the eclipse halo on the plane

# Deterministic sparse stars in the visible sky corners of the tile.
# The camera sees world z ~ 0..12.5 on the plane, so stars live there, outside
# the halo's radius, and away from the 48 m tile seam.
rng = random.Random(1312)
stars = []
tries = 0
while len(stars) < 40 and tries < 4000:
    tries += 1
    sx = rng.uniform(-23.3, 23.3)
    sz = rng.uniform(2.8, 12.2)
    if math.hypot(sx - XC, sz - ZC) < 10.15:
        continue
    horizon_fade = max(0.0, min(1.0, (sz - 2.8) / 5.0))
    bright = (rng.random() ** 2.4) * (0.35 + 0.65 * horizon_fade)
    tint = rng.random()
    if tint < 0.55:
        col = (1.0, 0.84, 0.82)           # pale rose
    elif tint < 0.82:
        col = (0.90, 0.93, 1.0)           # cool white
    else:
        col = (1.0, 0.64, 0.56)           # ember
    sigma = 0.58 + 0.80 * bright          # pixels
    peak = 0.32 + 0.56 * bright
    stars.append((sx, sz, sigma, peak, col))

# Pre-resolve star pixel positions and paint them into a sparse overlay.
star_px = []
for sx, sz, sigma, peak, col in stars:
    px = (sx % S) / S * W
    py = (1.0 - sz / S) * H
    r = int(math.ceil(sigma * 4))
    for yy in range(max(0, int(py) - r), min(H, int(py) + r + 1)):
        for xx in range(max(0, int(px) - r), min(W, int(px) + r + 1)):
            d2 = (xx + 0.5 - px) ** 2 + (yy + 0.5 - py) ** 2
            a = peak * math.exp(-d2 / (2.0 * sigma * sigma))
            if a > 0.004:
                star_px.append((yy, xx, a * col[0], a * col[1], a * col[2]))

star_map = {}
for yy, xx, r, g, b in star_px:
    pr, pg, pb = star_map.get((yy, xx), (0.0, 0.0, 0.0))
    star_map[(yy, xx)] = (pr + r, pg + g, pb + b)

rows = []
for y in range(H):
    zw = (1.0 - (y + 0.5) / H) * S
    dz = ((zw - ZC + S * 0.5) % S) - S * 0.5
    # Horizon band fades up from world z=0; stronger near the eclipse's meridian.
    hor = math.exp(-max(zw, 0.0) / 3.0)
    mid = math.exp(-max(zw, 0.0) / 9.5)
    row = bytearray([0])
    for x in range(W):
        xw = (x + 0.5) / W * S
        dx = ((xw - XC + S * 0.5) % S) - S * 0.5
        r = math.hypot(dx, dz)
        if r < 12.0:
            t = max(0.0, min(1.0, (r - 3.40) / (9.6 - 3.40)))
            fall = (1.0 - t) ** 2.8
            hot = math.exp(-((r - 4.05) / 0.60) ** 2)
            ang = math.atan2(dz, dx)
            rays = 0.89 + 0.11 * (0.5 + 0.5 * math.sin(ang * 8.0 + 0.7))
            R = 1.00 * fall + 0.22 * hot
            G = 0.050 * fall ** 1.25 + 0.34 * hot
            B = 0.065 * fall ** 1.45 + 0.30 * hot
            R *= rays
            G *= rays
            B *= rays
        else:
            R = G = B = 0.0
        # Horizon night-sky glow + faint mid-sky crimson, with soft haze drifts.
        hx = 0.62 + 0.38 * math.exp(-(dx * dx) / (2.0 * 11.0 * 11.0))
        drift = (1.0 + 0.16 * math.sin(2.0 * math.pi * 3.0 * xw / S + zw * 0.21)
                     + 0.09 * math.sin(2.0 * math.pi * 7.0 * xw / S - zw * 0.57 + 1.3))
        if zw >= 0.0:
            hb = hor * hx * drift
            R += 0.205 * hb + 0.022 * mid
            G += 0.017 * hb + 0.0028 * mid
            B += 0.015 * hb + 0.0036 * mid
        if (y, x) in star_map:
            sr, sg, sb = star_map[(y, x)]
            R += sr
            G += sg
            B += sb
        row += bytes((
            min(255, int(255 * max(0.0, min(1.0, R)))),
            min(255, int(255 * max(0.0, min(1.0, G)))),
            min(255, int(255 * max(0.0, min(1.0, B)))),
        ))
    rows.append(bytes(row))
raw = b"".join(rows)


def chunk(tag, data):
    return (struct.pack(">I", len(data)) + tag + data +
            struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF))


png = (b"\x89PNG\r\n\x1a\n" +
       chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0)) +
       chunk(b"IDAT", zlib.compress(raw, 9)) +
       chunk(b"IEND", b""))
with open("demos/blood_eclipse/halo.png", "wb") as f:
    f.write(png)
print("wrote demos/blood_eclipse/halo.png", len(png), "bytes,", len(stars), "stars")
