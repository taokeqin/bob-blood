# Armillary Reactor

A neon orbital-core hero scene built entirely in Blood with `bob-blood`.

| File | What it is |
|---|---|
| `scene.pipe` | 1920×1080 hero still: 32 spp path traced, denoised, bloom + lens, ACES |
| `loop.pipe` | 720×405, 24-frame, 12 fps seamless 2-second loop (`t` 0..2 s) |
| `hero.png` | Rendered hero still (2.3 MB) |
| `loop.gif` | Rendered looping animation (1.8 MB) |
| `armillary_loop.glb` | Animated GLB exported by `bob eval --scene --out ...` (clip + lights + camera) |
| `web/` | Self-contained Three.js viewer (vendored three.js 0.169, no external requests) |

## Reproduce

```sh
# hero still
./bob render --out demos/armillary_reactor/hero.png demos/armillary_reactor/scene.pipe

# seamless animation loop
./bob render --out demos/armillary_reactor/loop.gif demos/armillary_reactor/loop.pipe

# quick draft
./bob render --fast --out /tmp/armillary-draft.png --size 640x360 demos/armillary_reactor/scene.pipe
```

Render time on the machine used for these files (8 logical threads, Apple silicon):

- hero: about **55 s** (trace 53.5 s, denoise 0.7 s)
- loop: about **72 s** for all 24 frames

## Interactive WebGL version

The repo root `index.html` is a single self-contained file: the bundled Three.js 0.169 runtime,
`app.js`, CSS and `armillary_loop.glb` are inlined, so it opens directly from `file://` with no
server and no network requests.

```sh
open index.html           # macOS, or drag index.html into any browser
```

Source for the viewer lives in `web/app.js` + `web/style.css` + `web/vendor/`; the inline build
was bundled with esbuild (`app.js` imports rewritten to the vendored files, GLB base64-encoded).

Published with GitHub Pages (branch `main`, path `/`):
https://hacken.fun/bob-blood/ (https://taokeqin.github.io/bob-blood/ redirects there).

## What it shows

- **Modeling:** beveled pedestal, involute spur gear halo (`gear()` with bore), tori, spheres,
  floating beveled shards, 36 radial floor ticks built in one comprehension.
- **Look:** glass orb with emissive plasma core, layered gold/chrome/copper metals, emissive
  neon rings, obsidian/brass base, reflective dark floor.
- **Scene:** 5 area/point lights, colored rim lights, volumetric `fog()`, bloom and lens effects,
  ACES tone mapping, depth of field and denoising.
- **Animation:** precessing rings, spinning gear, orbiting shards, drifting embers and a camera
  sway that all close exactly on the 2-second loop boundary.
