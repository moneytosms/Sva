#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../apps/web" && npx vitest run tests/guides.test.ts
