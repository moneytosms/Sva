#!/usr/bin/env bash
# Pre-render fixed Ayu phrases (apps/web/lib/voice/phrases.json) with pinned Piper voices.
# Needs Docker. Network is used for pip and for the voice files on first run; voice files
# are cached in assets/pipeline/voice/.cache (git-ignored) and checked against phrases.json.
set -euo pipefail
root="$(cd "$(dirname "$0")/../../.." && pwd)"
cache="$root/assets/pipeline/voice/.cache"
mkdir -p "$cache"
docker run --rm \
  --user "$(id -u):$(id -g)" \
  -e HOME=/tmp/home -e PIP_NO_CACHE_DIR=1 -e PIP_DISABLE_PIP_VERSION_CHECK=1 \
  -v "$root:/work" -w /work \
  python:3.12.12-slim-bookworm \
  bash -c 'set -e
    mkdir -p /tmp/home
    python -m venv /tmp/venv
    /tmp/venv/bin/pip install -q piper-tts==1.9.0 av==16.0.1 numpy==2.5.5
    /tmp/venv/bin/python -I assets/pipeline/voice/render_phrases.py /work assets/pipeline/voice/.cache'
