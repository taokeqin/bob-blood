# bob-blood

**Bob 1.3.1 rewritten in [Blood](https://github.com/anomalyco/blood).**

`bob-blood` is a standalone, independent Blood implementation of
[Bob](https://github.com/Bndrwe/bob) — a headless 3D modeling, lighting, rendering and animation
engine for AI agents. Upstream Bob is written in Rattle; this repository contains only the Blood
port and its documentation.

Bob is MIT licensed (`Copyright (c) 2026 Andrew`). This port keeps the same license; see
[`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).

## Repository layout

```text
package.blood       Blood package manifest (pins toolchain 0.0.22)
src/*.blood         Blood implementation (26 modules)
CONVENTIONS.md      Rattle -> Blood porting rules
PORTING.md          module map, deliberate differences, upstream sync workflow
UPSTREAM            upstream Bob commit this port is based on
upstream_diff.sh    report upstream Bob changes since UPSTREAM
.github/workflows   CI (check, test, release build, upstream drift report)
```

The upstream Rattle sources live in [Bndrwe/bob](https://github.com/Bndrwe/bob), not in this
repository.

## Build and test

Requirements: [Blood](https://github.com/anomalyco/blood) toolchain `0.0.22` (auto-selected by the
`toolchain` field in `package.blood`) and Clang 16+ on Linux. macOS arm64 is also supported.

```sh
blood check
blood test
blood build --release --lto=full bob.main -o bob
```

Or run from the package directly:

```sh
blood run bob.main -- spec
```

## Demo: Blood Eclipse

<a href="demos/blood_eclipse/hero.png"><img src="demos/blood_eclipse/hero.png" alt="Blood Eclipse hero render" width="720"></a>

![Blood Eclipse loop](demos/blood_eclipse/loop.gif)

A black moon in a blazing crimson corona between obsidian sentinels, mirrored in black water.
One Bob script: 1920×1080 path-traced hero still, a seamless 30-frame loop, and a single-file
offline **WebGL** page with live embers, rippling water and pointer parallax — see
[`demos/blood_eclipse/`](demos/blood_eclipse/).

```sh
open demos/blood_eclipse/index.html   # or root index.html; no server, no network
```

Live page: https://hacken.fun/bob-blood/ (https://taokeqin.github.io/bob-blood/ redirects there).

Earlier demos: [Blood Core](demos/blood_core/) (crimson porthole reactor, Three.js GLB viewer) and
[Armillary Reactor](demos/armillary_reactor/) (cyan/magenta orbital core).

## Quick use

```sh
./bob spec                                   # language reference
./bob eval --json model.pipe                 # build + report each part
./bob eval --json --render out.png model.pipe
./bob render --out out.gif anim.pipe         # animated GIF (script sets frames/fps)
./bob eval --fast --render draft.png scene.pipe
./bob inspect model.stl --json
```

Example script:

```
plate = box(4.0, 2.0, 0.4)
  | bevel(vertical, 0.3, segs=6)
  | cut(cyl(0.5, 0.6, segs=64))
  | mat("steel", roughness=0.28)

gem = sphere(0.55) | move(0, 0, 0.82) | mat("gold", roughness=0.12)

light("area", at=(-3, -4, 5), look=(0, 0, 0), power=900, size=3)
camera((4.2, -5.0, 3.4), (0, 0, 0.2), fov=34)
render(size=(800, 600), spp=24)
```

```sh
./bob eval --json --render demo.png demo.pipe
```

## Features

- **Modeling:** primitives, exact local boolean union/cut/intersect, bevel/fillet, inset, shell,
  solidify, offset, subsurf, loft, sweep, revolve, extrude2d, gear/thread, terrain, text3d, deform,
  remesh, decimate, smooth booleans (`smooth_add` / `smooth_cut` / `smooth_intersect`), `repair`,
  `scatter`, 2D `sketch`/`flat`, `unwrap`, `join`, groups and instances.
- **Checks:** every `bob eval` reports watertightness, components, genus, volume, bbox and warnings
  for near-touching parts or empty pieces.
- **Materials and look:** Principled-style BSDF, metals, glass, subsurface, clearcoat, sheen,
  procedural shaders (wood, marble, brick, windows, noise, voronoi, wave, ...), photo textures,
  `photo()`, `fur()`, `snow()`, `rain()`, `fog()`, `wind()`.
- **Rendering:** CPU path tracer with BVH, denoiser, HDRI/physical skies, depth of field, lens
  effects, bloom, AgX/ACES, transparent output, plus `--fast` raster drawing mode.
- **Animation and characters:** `render(frames=, fps=)`, `keys()`, animation clips, skeletal rigs,
  poses, walk/idle motions, jiggle hair/straps and animated GLB.
- **Formats:** read GLB/glTF, 3MF, PLY, OFF, STL, OBJ and STEP; write GLB, STL, OBJ, 3MF, STEP,
  USDZ, USDA, PLY, OFF, AMF, DAE, X3D and WRL.
- **CLI:** `eval` (single and batch, `--set` / `--variant`), `render`, `convert`, `inspect`, `spec`,
  `version`, `--out-dir`, `--ext`, `--fast`, `--preview`, `--scene`, JSON reports.

## Verification

- `blood check` and `blood test` pass.
- During the port, **53 runnable upstream `bench/test_*.py` suites passed** against the built Blood
  binary. Those suites live in [Bndrwe/bob](https://github.com/Bndrwe/bob); the only skipped ones
  were `test_cad_inspect.py` (optional `OCP` Python package), `test_fbx.py` (separate `bob-fbx`
  tool) and `test_live.py`'s sandbox-dependent network assertion.
- CI runs `blood check`, `blood test`, a release build and a smoke test.

## Known differences from upstream Bob

- Rattle's `.antt` proofs and `requires`/`ensures` contracts are not translated to Blood; runtime
  algorithms and checks are ported.
- The Blood binary is about 2.5 MB with `--lto=full` vs ~1.27 MB for upstream Bob's Rattle binary.
- Ownership, sharing and threading use Blood idioms (owned clones, `std.tasks`), not Rattle's
  `Arc`/reference model.
- Experimental GPU builds and the separate `bob-fbx` tool are not part of this port.
- See [`PORTING.md`](PORTING.md) for the full module map and deviations.

## Tracking upstream Bob

`UPSTREAM` records the ported Bob commit (`3cf0390`, Bob 1.3.1). To see upstream changes:

```sh
git fetch --no-tags https://github.com/Bndrwe/bob.git main:refs/remotes/upstream/main
./upstream_diff.sh
```

The weekly `upstream-drift` CI job reports new upstream commits without failing the build. See
[`PORTING.md`](PORTING.md) for how to map changed Rattle functions to the Blood sources.

## License

MIT. See [`LICENSE`](LICENSE) and [`NOTICE`](NOTICE).
