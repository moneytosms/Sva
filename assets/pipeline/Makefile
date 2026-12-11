.PHONY: assets-tools assets-icons assets-check assets-smoke assets-render assets-encode assets-voice

assets-tools:
	@command -v node >/dev/null 2>&1 || { echo "node is required (>=22)" >&2; exit 1; }
	@node -e 'if (parseInt(process.versions.node.split(".")[0], 10) < 22) { console.error("Node >=22 required, got", process.versions.node); process.exit(1); }'
	@test -d node_modules/@resvg/resvg-js && test -d node_modules/svgo || npm ci
	@node -e 'const pkg=JSON.parse(require("fs").readFileSync("package.json","utf8")); console.log("node", process.version, "| @resvg/resvg-js", pkg.dependencies["@resvg/resvg-js"], "| svgo", pkg.dependencies["svgo"]);'
	@command -v ffmpeg >/dev/null && command -v ffprobe >/dev/null || { echo "ffmpeg and ffprobe are required" >&2; exit 1; }
	@binary=$$($(BLENDER)) && "$$binary" --version | awk 'NR == 1'

assets-icons:
	node icons/generate.mjs

assets-check:
	node tools/check_manifest.mjs

BLENDER := bash tools/fetch_blender.sh
BACKGROUND := -b --factory-startup --python-exit-code 1
TURN := -P blender/hero_turntable.py

assets-smoke:
	@binary=$$($(BLENDER)) && "$$binary" $(BACKGROUND) -t 4 $(TURN) -- --engine CYCLES --samples 4 --width 320 --height 180 --frames 2 --out ../out/smoke

assets-render:
	@binary=$$($(BLENDER)) && "$$binary" $(BACKGROUND) $(TURN) -- --engine BLENDER_EEVEE --samples 32 --width 1280 --height 720 --frames 72 --out ../out/hero --scene-out ../out/hero/ayu-hero.blend

assets-encode:
	bash encode/encode.sh

# Optional hook for #125 pre-rendered voice phrases
assets-voice:
	@if [ -x voice/render.sh ]; then bash voice/render.sh; else echo "assets-voice: voice/render.sh not found"; fi
