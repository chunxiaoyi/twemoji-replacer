#!/usr/bin/env bash
# Refresh bundled Twemoji SVGs and twemoji.min.js to a given jdecked/twemoji version.
# Usage: ./update-assets.sh 17.0.3
set -euo pipefail
VER="${1:?usage: $0 <version, e.g. 17.0.3>}"
HERE="$(cd "$(dirname "$0")" && pwd)"
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

git clone -q --depth 1 --branch "v$VER" --filter=blob:none --sparse \
  https://github.com/jdecked/twemoji.git "$TMP/tw"
git -C "$TMP/tw" sparse-checkout set assets/svg

(cd "$TMP" && npm pack "@twemoji/api@$VER" --silent >/dev/null && tar xzf "twemoji-api-$VER.tgz")

rm -rf "$HERE/assets/svg"
mkdir -p "$HERE/assets"
cp -r "$TMP/tw/assets/svg" "$HERE/assets/svg"
cp "$TMP/package/dist/twemoji.min.js" "$HERE/twemoji.min.js"

echo "Updated to Twemoji $VER: $(ls "$HERE/assets/svg" | wc -l) SVGs."
echo "Reload the extension in chrome://extensions."
