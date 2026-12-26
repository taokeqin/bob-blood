# Armillary Reactor — web viewer sources

- `app.js` — Three.js viewer: loads `armillary_loop.glb` (or the inlined `#glb-data` in the
  standalone page), plays the animation clip, orbit controls, bloom + ACES.
- `style.css` — HUD, loader and responsive layout.
- `vendor/` — vendored three.js `0.169.0` (`three.module.js` plus the minimal addons used by
  `app.js`); no CDN or network request at runtime.

The repository root `index.html` is the **self-contained production build**: CSS, the esbuild
IIFE bundle of `app.js` + `vendor/`, the GLB as base64 (`#glb-data`) and all markup are inlined,
so it opens directly from `file://` by double-click.

To rebuild the standalone page after editing these sources:

1. Bundle `app.js` with esbuild (`--bundle --format=iife --minify --target=es2020`), aliasing
   `three` to `vendor/three.module.js` and rewriting `three/addons/` imports to `vendor/addons/`.
2. Inline `style.css`, the bundle, and base64 of `armillary_loop.glb` into the HTML template.
