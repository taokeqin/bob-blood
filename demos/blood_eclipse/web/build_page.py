#!/usr/bin/env python3
"""Bundle hero.png + CSS + JS into a single self-contained index.html.

Outputs:
  demos/blood_eclipse/index.html
  index.html   (repository root / GitHub Pages landing page)
"""
import base64
import pathlib

ROOT = pathlib.Path(__file__).resolve().parents[3]     # repo root
DEMO = ROOT / "demos" / "blood_eclipse"
WEB = DEMO / "web"

template = (WEB / "index.template.html").read_text()
css = (WEB / "style.css").read_text()
js = (WEB / "app.js").read_text()
assert "</script" not in js.lower()
b64 = base64.b64encode((DEMO / "hero.png").read_bytes()).decode()

html = (template
        .replace("__STYLE__", css)
        .replace("__SCRIPT__", js)
        .replace("__HERO_B64__", b64))

for out in (DEMO / "index.html", ROOT / "index.html"):
    out.write_text(html)
    print("wrote", out.relative_to(ROOT), f"{len(html) / 1e6:.2f} MB")
