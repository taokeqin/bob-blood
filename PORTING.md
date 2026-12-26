# Bob in Blood: port status and upstream tracking

This repository is a direct rewrite of Bob's Rattle sources (`src/` and `kernel/` in
https://github.com/Bndrwe/bob) in Blood. The upstream Rattle source is the reference; each Blood
module keeps the upstream module, type, function and field names so changes can be matched across
the two trees by name.

Baseline ported: Bob 1.3.1, upstream commit `3cf0390702a8fcc2bcec4c53d822e604b845525a` (tag `v1.3.1` plus the MCP text commit).

## Module map

| Rattle upstream | Blood port | Notes |
|---|---|---|
| `src/anim.rt` | `src/anim.blood` | `Place` alias inlined |
| `src/at.rt` | — | direct indexing `v[i]` / slices; Blood traps out of bounds |
| `src/blend.rt` | `src/blend.blood` | smooth_add/cut/intersect distance-field blend |
| `src/flat.rt` | `src/flat.blood` | 2D sketch loops/booleans/offsets/extrusion |
| `src/gauge.rt` | `src/gauge.blood` | clearance between parts and moving parts |
| `src/cli.rt` | `src/cli.blood` | IO through `std.sys.Fs` / `Stdio` / `Env` effects |
| `src/conv.rt` | — | native `.to_*` conversions; integer operators trap like `Strict` |
| `src/csg.rt` | `src/csg.blood` | |
| `src/decimate.rt` | `src/decimate.blood` | |
| `src/export.rt` | `src/export.blood` | all GLB/STL/OBJ/core export changes; new formats in `files` |
| `src/files.rt` | `src/files.blood` | new 1.3.1 writer/pattern module (STEP/USDZ/USDA/PLY/OFF/AMF/DAE/X3D/WRL/3MF) |
| `src/inset.rt` | `src/inset.blood` | `Rim` uses named fields |
| `src/lang.rt` | `src/lang.blood` | owned clones replace `Arc`/`Rc`/`Cell` |
| `src/main.rt` | `src/main.blood` | entry `bob.main` |
| `src/math.rt` | `src/math.blood` | `Real` is `f64`; `sat_i64` keeps Real's ±4.6e18 clamp; new radix sort/RNG |
| `src/mend.rt` | `src/mend.blood` | repair/noise deform/scatter |
| `src/read.rt` | `src/read.blood` | new 1.3.1 reader (GLB/glTF/3MF/PLY/OFF/STL/STEP) |
| `src/mesh.rt` | `src/mesh.blood` | `More`/`Bind` owned; `Box<Material>` accessed via `view()` |
| `src/num.rt` | `src/num.blood` | only `parse_f64`, delegated to `std.num.parse_f64`; formatting uses `std.text` |
| `src/ops.rt` | `src/ops.blood` | |
| `src/packed.rt` | `src/packed.blood` | updated `STARTS`/`DATA`/texts for spec, anim, files, lines, messages |
| `src/real.rt` | — | `Real` removed; `MaybeNan` is unnecessary for Blood `f64` arithmetic |
| `src/render.rt` | `src/render.blood` | `std.simd`; parallel rows; fur/weather/fast hooks |
| `src/render/draw.rt` | `src/draw.blood` | same `bob.render` namespace; `--fast` raster drawing |
| `src/rig.rt` | `src/rig.blood` | `Bind` owned; `Heat` flattened into `bob.rig` |
| `src/text.rt` | `src/text.blood` | `Piece` trait; `Tight`/`Packed`/`Fail` helpers; `catN`/`putN` |
| `src/unwrap.rt` | `src/unwrap.blood` | new UV unwrap/packer |
| `src/uv.rt` | `src/uv.blood` | `Near` owns its grid; Mesh methods qualified as `bob.mesh.Mesh.*` |
| `kernel/src/lib.rt` | `src/kernel.blood` | contracts/proofs (`.antt`) not translated |

## Deliberate deviations

- **Proofs/contracts**: Rattle `requires`/`ensures` and `.antt` proofs have no Blood equivalent.
  `bob.kernel.is_closed` and `glb` keep the same algorithms only.
- **Ownership**: Blood has no `Arc`/`Rc` implicit sharing. Shared immutable values (`Material.more`,
  `Rig` binds, `GlbPlacement.source`, scene parts passed to render/export) are owned clones.
  `Vec<(str, view Mesh)>` was changed to owned `Vec<(str, Mesh)>` because the current Blood
  compiler refuses to lower `Vec.push` for aggregates containing views. Hot loops avoid
  unnecessary clones (warnings, key/easing loops, rig edits, export lights).
- **Threads**: rendering (and 1.3.1 fast drawing, film frames) is parallel via
  `std.tasks.run_workers` (`main` provides `std.tasks.PoolTasks`; the default thread count is
  `std.tasks.Tasks.width()`). Trace rows are interleaved across workers, and tone/denoise rows are
  parallel too. Each worker's output is placed back by row index, so output is deterministic.
- **SIMD**: vector math uses `std.simd` (`simd<f64, 4>`, `simd<f64, 2>`, `simd<f32, 8>`) rather
  than Rust `std::simd`.
- **Strings/numbers**: `cat!`/`put!` map to `bob.text.catN`/`putN`; `w!` literals are ordinary
  `str` literals. Float formatting uses `std.text` (`push_f64_shortest_compact`, fixed formatting
  with ties-to-even). `parse_f64` wraps `std.num.parse_f64`.
- **CLI effects**: file/console access is declared with `needs { std.sys.Fs, std.sys.Stdio,
  std.sys.Env }` instead of `#[unconfined]`; failures return Blood error values/exit status rather
  than aborting on `std::process::exit`.
- **packed data**: `bob.packed` regenerates the 1.3.1 packed text ranges (`lines`, `anim`, `spec`,
  `files`, messages) and `DATA`; `bob spec`/`bob spec all` match `src/spec.txt`.

## Build and test

```sh
blood check
blood test
blood build --release --lto=full bob.main -o bob   # LTO is ~25% faster on the trace path
```

The package pins Blood `0.0.22` in `package.blood` (`toolchain: "0.0.22"`).
`.github/workflows/blood.yml` runs check/test/build on pushes and PRs, and a weekly
`upstream-drift` job compares upstream Bob with `UPSTREAM` and writes the upstream diff report
(without failing the build).

The Python regression suites run against the Blood binary through `BOB`:

```sh
BOB=/path/to/bob-blood/bob python3 bench/test_version_help.py
BOB=/path/to/bob-blood/bob python3 bench/test_batch.py
# run from a checkout of the upstream Bndrwe/bob regression suites.
```

All runnable upstream `bench/test_*.py` suites passed against the Blood build (excluding
`test_cad_inspect.py`, which lacks the `OCP`/CadQuery Python dependency; `test_fbx.py`, which tests
the separate `bob-fbx` tool; and `test_live.py`'s known sandbox network assertion). Those upstream
regression files live in https://github.com/Bndrwe/bob. `blood check` and `blood test` pass here.

## Syncing later upstream Bob changes

1. Compare upstream Rattle changes against the baseline (or last synced commit):

   ```sh
   git fetch --no-tags https://github.com/Bndrwe/bob.git main:refs/remotes/upstream/main
   ./upstream_diff.sh
   ```

   The repository history is a standalone snapshot (no upstream commits); `upstream_diff.sh` fetches
   the `UPSTREAM` baseline and upstream `main` on demand.

   Since this branch lives in the same repository, `git merge main` keeps the two trees together;
   resolve only the matching `.blood` files in `src/` that correspond to changed upstream files.
2. For each changed Rattle function, find the same-named Blood function in the mapped file and
   apply the semantic change. Keep names and signatures aligned; when adding Rattle helpers that
   disappear in Blood (`at`, `Strict`, `ToF64`, `rl`), use the rules in `CONVENTIONS.md`.
3. Windows/target caveats: this port targets Blood's supported hosts (macOS arm64/Linux); Bob's
   original Rattle output targets x86-64 Linux only.
4. Re-run `blood check`, `blood test`, and the `bench/test_*.py` suites. `test_version_help.py`
   checks that `bob spec all` still equals `src/spec.txt`, which catches drift in `bob.packed`.
