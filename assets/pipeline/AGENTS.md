# Assets pipeline

Reproducible script-driven asset generation for Sva (`SPEC.md` 4.6, `docs/adr/0011-animated-ayu-and-asset-pipeline.md`).

## Layout

- `assets/masters/ayu.svg`: Canonical standalone Ayu SVG master (`120x120` viewBox, idle pose, exact palette from `apps/web/components/ayu/AyuAvatar.tsx`).
- `assets/pipeline/tokens.json`: Porcelain and Navy + Ayu design tokens synced against `apps/web/app/globals.css` and `AyuAvatar.tsx`.
- `assets/pipeline/icons/`: `svgo.config.mjs` and `generate.mjs` (writes `ayu-mark.svg`, `favicon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` under `assets/out/icons/` by default or `--out <dir>`).
- `assets/pipeline/tools/check_manifest.mjs`: Verifies `tokens.json` matches `globals.css` and `AyuAvatar.tsx`, input SHA-256 hashes match `manifest.json`, and output budgets (under 150 KB each) and PNG dimensions match when outputs exist (or always with `--require-outputs`).
- `assets/pipeline/voice/`: Owned by `assets/pipeline/voice/AGENTS.md`. Do not edit voice scripts or phrase outputs from icon/video pipeline work.

## Pinned tools

- Node `>=22`
- `@resvg/resvg-js`: `2.6.2` (`MPL-2.0`, build-time CLI rasterizer only, unmodified; never bundled into app runtime)
- `svgo`: `4.1.0` (`MIT`)

## Commands

```sh
cd assets/pipeline && npm ci
make -C assets/pipeline assets-tools assets-icons assets-check
```

Make targets:
- `assets-tools`: Checks Node `>=22` and pinned dependencies.
- `assets-icons`: Runs `node icons/generate.mjs` into `assets/out/icons/`.
- `assets-check`: Runs `node tools/check_manifest.mjs`.
- `assets-smoke`, `assets-render`, `assets-encode`: Stubs reserved for the Blender hero scene and video encoding.
- `assets-voice`: Runs `voice/render.sh` if present.

## Consumers and rules

- PWA/web icon sync runs: `cd assets/pipeline && node icons/generate.mjs --out ../../apps/web/public/icons`.
- Never commit `assets/out/`, `assets/pipeline/.cache/`, or `assets/pipeline/node_modules/`.
- Whenever `assets/masters/ayu.svg`, `assets/pipeline/tokens.json`, `assets/pipeline/icons/generate.mjs`, or `assets/pipeline/icons/svgo.config.mjs` changes, regenerate icons and update `assets/pipeline/manifest.json` before committing.
- `apple-touch-icon.png` must keep an opaque fill (no alpha transparency, which iOS renders black). `icon-maskable-512.png` must keep Ayu's gills inside the central 64% safe circle.
