# Blood Eclipse

An eclipse over black water for **bob-blood** — Bob 1.3.1 rewritten in Blood.

| File | What it is |
|---|---|
| `scene.pipe` | Still scene: 1920×1080, 48 spp, denoised, bloom + lens, ACES |
| `loop.pipe` | Same scene animated: 30 frames @ 15 fps, seamless 2 s loop |
| `hero.png` | Final hero render (1920×1080) |
| `loop.gif` | Final looping GIF (720×405, 256-colour palette with error-diffusion dither) |
| `halo.png` | World-mapped backdrop: painted crimson halo, horizon glow and sparse stars |
| `make_halo.py` | Generates `halo.png` (pure standard-library Python) |
| `web/` | Standalone WebGL page sources (`app.js`, `style.css`, `index.template.html`, `build_page.py`) |
| `index.html` | Single-file offline page — hero render, CSS, JS and WebGL shader inlined (open by double-click) |

The root `index.html` and the GitHub Pages landing page are copies of this `index.html`.

## Reproduce

Run from the repository root (needs the built `./bob` binary):

```sh
# still
./bob render --out demos/blood_eclipse/hero.png demos/blood_eclipse/scene.pipe

# animated backdrop texture (only if editing it)
python3 demos/blood_eclipse/make_halo.py

# loop: PNG frames -> palette-optimised GIF (cleaner dark gradients than the built-in encoder)
mkdir -p /tmp/blood_eclipse_loop
./bob render --out /tmp/blood_eclipse_loop/f.png demos/blood_eclipse/loop.pipe
ffmpeg -y -framerate 15 -i /tmp/blood_eclipse_loop/f_%04d.png \
  -filter_complex "split[s0][s1];[s0]palettegen=max_colors=256:stats_mode=full:reserve_transparent=0[p];[s1][p]paletteuse=dither=sierra2_4a:diff_mode=rectangle" \
  -loop 0 demos/blood_eclipse/loop.gif

# rebuild the single-file WebGL page (writes demos/blood_eclipse/index.html and root index.html)
python3 demos/blood_eclipse/web/build_page.py
```

The browser page is fully offline: `hero.png` is embedded as a data URL and the animation runs in
a raw WebGL fragment shader (no three.js, no network requests).

## Look

- **Eclipse:** a black sphere in front of a graded corona — four concentric emissive tori and a
  painted radial halo (`halo.png`) with a hot pink-orange rim fading to deep crimson.
- **Sky:** the backdrop plane is world-mapped (`tscale=48`): horizon night-sky glow, soft haze
  drifts and 40 sparse stars wrap into 48 m tiles so the plane can cover the full frame without
  visible seams.
- **Water:** mirror ground with `shader="ripple"` and a low `bump`; the camera sits 0.55 m above
  the waterline, so the eclipse and its reflection fit the frame together.
- **Monoliths:** angular obsidian slabs extruded from a 2D silhouette, bevelled, rotated ±24° and
  shaded with a subtle `noise` shader. Thin emissive seams sit flush on their inner faces and
  carry into the reflection.
- **Lighting:** one deep crimson key, an amber kicker and a cold violet accent — all behind the
  camera so the dark stone keeps its silhouette while the bevels pick up colour.
- **WebGL:** animated water ripples in the reflection half, pointer parallax, pointer-driven water
  stir, breathing eclipse glow, 26 procedural drifting embers, chromatic separation, vignette and
  fine grain. Move the pointer or tap the canvas; press `Pause motion` / `Space` to stop.

## Notes

- `halo.png` is sampled by world position on the 60×24 m plane; its glow centre, horizon glow and
  star coordinates are defined in `make_halo.py`. If you change the plane's position or size,
  update the constants at the top of the script.
- The WebGL page uses `hero.png`, not the animated loop — the live motion is generated in the
  fragment shader, so it runs at native resolution on any screen with a tiny 10 KB script.
