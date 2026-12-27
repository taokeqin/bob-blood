# Blood Core

A crimson reactor demo for **bob-blood** — Bob 1.3.1 rewritten in Blood.

| File | What it is |
|---|---|
| `scene.pipe` | 1920×1080 still: 32 spp path traced, denoised, bloom + lens, ACES |
| `loop.pipe` | 720×405, 24 frames, 12 fps seamless 2 s loop |
| `hero.png` | Final hero still (1920×1080) |
| `loop.gif` | Final looping animation |
| `blood_core_loop.glb` | Animated GLB with clip, lights and camera (`bob eval --scene --out ...`) |
| `index.html` | Single-file offline Three.js viewer (Three.js + GLB inlined; double-click to open) |

## Reproduce

```sh
./bob render --out demos/blood_core/hero.png demos/blood_core/scene.pipe
./bob render --out demos/blood_core/loop.gif demos/blood_core/loop.pipe
./bob eval --scene --out demos/blood_core/blood_core_loop.glb demos/blood_core/loop.pipe
```

Open `demos/blood_core/index.html` directly in any modern browser — no server or network needed.

The page is also the repository's live GitHub Pages landing page:
https://hacken.fun/bob-blood/ (https://taokeqin.github.io/bob-blood/ redirects there).

## Look

- **Modeling:** beveled pedestal, involute gear halo, tori, glass-encased plasma core,
  floating shards, 36 radial stage ticks, all generated from one `.pipe` script.
- **Materials:** crimson/amber emissives, obsidian/gunmetal base, gold, brass, chrome and copper,
  soft glass, reflective wine-dark floor.
- **Scene:** warm key + crimson rim + amber kicker + violet fill, inner core light, volumetric fog,
  ACES, bloom, lens and noise-rounded denoising.
- **Animation:** spinning gear, precessing armillary rings, rotating shards and embers, gentle
  camera sway — every motion closes on the 2-second loop boundary.
