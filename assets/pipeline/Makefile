.PHONY: assets-tools assets-icons assets-check assets-smoke assets-render assets-encode assets-voice

assets-tools:
	@command -v node >/dev/null 2>&1 || { echo "node is required (>=22)" >&2; exit 1; }
	@node -e 'if (parseInt(process.versions.node.split(".")[0], 10) < 22) { console.error("Node >=22 required, got", process.versions.node); process.exit(1); }'
	@test -d node_modules/@resvg/resvg-js && test -d node_modules/svgo || npm ci
	@node -e 'const pkg=JSON.parse(require("fs").readFileSync("package.json","utf8")); console.log("node", process.version, "| @resvg/resvg-js", pkg.dependencies["@resvg/resvg-js"], "| svgo", pkg.dependencies["svgo"]);'

assets-icons:
	node icons/generate.mjs

assets-check:
	node tools/check_manifest.mjs

# Stubs for #192 (M6-02 Blender scene and video encodes)
assets-smoke:
	@echo "assets-smoke: not yet wired (reserved for M6-02 Blender scene)"

assets-render:
	@echo "assets-render: not yet wired (reserved for M6-02 Blender scene)"

assets-encode:
	@echo "assets-encode: not yet wired (reserved for M6-02 video encode)"

# Optional hook for #125 pre-rendered voice phrases
assets-voice:
	@if [ -x voice/render.sh ]; then bash voice/render.sh; else echo "assets-voice: voice/render.sh not found"; fi
