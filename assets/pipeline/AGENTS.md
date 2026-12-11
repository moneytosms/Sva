# Assets pipeline

Reproducible script-driven asset generation for Sva (`SPEC.md` 4.6, `docs/adr/0011-animated-ayu-and-asset-pipeline.md`).

## Layout

- `assets/masters/ayu.svg`: Canonical standalone Ayu SVG master (`120x120` viewBox, idle pose, exact palette from `apps/web/components/ayu/AyuAvatar.tsx`).
- `assets/pipeline/tokens.json`: Porcelain and Navy + Ayu design tokens synced against `apps/web/app/globals.css` and `AyuAvatar.tsx`.
- `assets/pipeline/icons/`: `svgo.config.mjs` and `generate.mjs` (writes `ayu-mark.svg`, `favicon.svg`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` under `assets/out/icons/` by default or `--out <dir>`).
- `assets/pipeline/blender/` builds the keyframed Ayu and porcelain pond from primitives, curves and palette tokens.
- `assets/pipeline/encode/encode.sh` writes the four hero deliverables to `site/public/media/`.
- `assets/pipeline/tools/check_manifest.mjs`: Verifies `tokens.json` matches `globals.css` and `AyuAvatar.tsx`, input SHA-256 hashes match `manifest.json`, and output budgets (under 150 KB each) and PNG dimensions match when icon outputs exist (or always with `--require-outputs`). Hero media must always exist and match the manifest, size budgets and stream layout.
- `assets/pipeline/voice/`: Owned by `assets/pipeline/voice/AGENTS.md`. Do not edit voice scripts or phrase outputs from icon/video pipeline work.

## Pinned tools

- Node `>=22`
- `@resvg/resvg-js`: `2.6.2` (`MPL-2.0`, build-time CLI rasterizer only, unmodified; never bundled into app runtime)
- `svgo`: `4.1.0` (`MIT`)
- Blender `5.2.3` LTS, verified and cached by `tools/fetch_blender.sh` on Linux x64 and macOS arm64.
- ffmpeg and ffprobe. The encoder needs VP9, H.264, AVIF and WebP support. The manifest records the encoder version.

## Commands

```sh
cd assets/pipeline && npm ci
make -C assets/pipeline assets-tools assets-icons assets-smoke assets-check
make -C assets/pipeline assets-render assets-encode assets-check
```

Make targets:
- `assets-tools`: Checks Node `>=22`, pinned npm dependencies, ffmpeg/ffprobe, and Blender.
- `assets-icons`: Runs `node icons/generate.mjs` into `assets/out/icons/`.
- `assets-check`: Runs `node tools/check_manifest.mjs`.
- `assets-smoke`: Renders two 320 × 180, 4-sample Cycles CPU frames to `assets/out/smoke/`.
- `assets-render`: Renders 72 EEVEE frames at 1280 × 720 and saves the editable `assets/out/hero/ayu-hero.blend`, with the character and pond marked as reusable Blender collections.
- `assets-encode`: Encodes the 24 fps WebM/MP4 loop and first-frame AVIF/WebP posters, then updates the manifest. Output budgets are 700,000 bytes per video, 60,000 bytes for AVIF and 80,000 bytes for WebP. The media directory must stay below 3,000,000 bytes.
- `assets-voice`: Runs `voice/render.sh` if present.

## Consumers and rules

- PWA/web icon sync runs: `cd assets/pipeline && node icons/generate.mjs --out ../../apps/web/public/icons`.
- Commit only the encoded hero deliverables in `site/public/media/`. Never commit `assets/out/`, `assets/pipeline/.cache/`, or `assets/pipeline/node_modules/`.
- Whenever `assets/masters/ayu.svg`, `assets/pipeline/tokens.json`, `assets/pipeline/icons/generate.mjs`, or `assets/pipeline/icons/svgo.config.mjs` changes, regenerate icons and update `assets/pipeline/manifest.json` before committing.
- `apple-touch-icon.png` must keep an opaque fill (no alpha transparency, which iOS renders black). `icon-maskable-512.png` must keep Ayu's gills inside the central 64% safe circle.

- The loop is periodic over 72 frames. Frame 73 in the editable scene repeats the starting pose, so only frames 1 through 72 are encoded.
- To render a still and save an editable scene before a full render, run from `assets/pipeline`:

```sh
"$(bash tools/fetch_blender.sh)" -b --factory-startup --python-exit-code 1 -P blender/hero_still.py -- \
  --width 640 --height 360 --out ../out/preview/ayu.png --scene-out ../out/preview/ayu.blend
```
