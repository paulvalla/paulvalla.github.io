# paulvalla.github.io

Minimal zero-build **Three.js** starter shell for an upcoming interactive homepage and resume.

## Structure

- `index.html` — Semantic HTML5 shell, typography, and Three.js import map (`three@0.170.0`).
- `style.css` — Design tokens, warm charcoal theme, responsive HUD layout, and reduced-motion rules.
- `src/config.js` — Single file to edit the site mark, title, subtitle, and placeholder wheel sectors.
- `src/scene.js` — Modular Three.js renderer, procedural studio lighting, wheel assembly, and pointer/scroll physics.
- `src/main.js` — Connects the canvas scene, sector navigation, keyboard shortcuts, and WebGL fallback.
- `.nojekyll` — Tells GitHub Pages to serve the files directly without Jekyll processing.

## Run locally

Because the site uses native ES modules, serve it over HTTP rather than opening `index.html` via `file://`:

```bash
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## Controls

- **Drag** — Spin and gently tilt the wheel.
- **Scroll** — Apply rotational impulse.
- **Arrow keys** — Step between placeholder sectors (`01`–`04`).
- **R** — Reset camera and wheel angle.
- **Esc** — Close the active sector preview.

## Deployment note

GitHub Pages serves user sites (`<username>.github.io`) directly from the configured publishing branch. Note that this repository is currently **public**, so anything pushed to GitHub Pages will be publicly visible.
