#!/usr/bin/env bash
set -euo pipefail

version=5.2.3
release=https://download.blender.org/release/Blender5.2
cache="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)/.cache/blender"

# Pinned from https://download.blender.org/release/Blender5.2/blender-5.2.3.sha256.
case "$(uname -s):$(uname -m)" in
  Linux:x86_64)
    stem=blender-$version-linux-x64
    archive=$stem.tar.xz
    expected=78486c018b4443efe5e75ab54c290ed8c15abafd249b862c2c9ce2530a918eec
    executable=$stem/blender
    ;;
  Darwin:arm64)
    stem=blender-$version-macos-arm64
    archive=$stem.dmg
    expected=acc05374485a272342d4b323c15ac01953e7f697da2f1bad8af9c3bf087267a4
    executable=$stem/Blender.app/Contents/MacOS/Blender
    ;;
  *)
    printf 'Blender %s cache supports Linux x64 and macOS arm64.\n' "$version" >&2
    exit 1
    ;;
esac

if [[ -x "$cache/$executable" ]]; then
  printf '%s\n' "$cache/$executable"
  exit 0
fi

mkdir -p "$cache"
stage=$(mktemp -d "$cache/.fetch.XXXXXX")
mounted=false
cleanup() {
  if [[ $mounted == true ]]; then
    hdiutil detach "$stage/volume" >&2 || return
  fi
  rm -r -- "$stage"
}
trap cleanup EXIT

verify() {
  local digest
  if command -v sha256sum >/dev/null 2>&1; then
    digest=$(sha256sum "$1") || return 1
  else
    digest=$(shasum -a 256 "$1") || return 1
  fi
  [[ ${digest%% *} == "$expected" ]]
}

if [[ ! -f "$cache/$archive" ]] || ! verify "$cache/$archive"; then
  curl --fail --location --silent --show-error --retry 3 "$release/$archive" -o "$stage/$archive"
  verify "$stage/$archive" || { printf 'Checksum mismatch for %s\n' "$archive" >&2; exit 1; }
  mv -- "$stage/$archive" "$cache/$archive"
fi

case "$archive" in
  *.tar.xz) tar -xJf "$cache/$archive" -C "$stage" ;;
  *.dmg)
    mkdir -p "$stage/volume" "$stage/$stem"
    hdiutil attach -nobrowse -readonly -mountpoint "$stage/volume" "$cache/$archive" >&2
    mounted=true
    ditto "$stage/volume/Blender.app" "$stage/$stem/Blender.app"
    hdiutil detach "$stage/volume" >&2
    mounted=false
    ;;
esac

if [[ -d "$cache/$stem" ]]; then
  printf 'Incomplete Blender installation at %s\n' "$cache/$stem" >&2
  exit 1
fi
test -x "$stage/$executable"
mv -- "$stage/$stem" "$cache/$stem"
printf '%s\n' "$cache/$executable"
