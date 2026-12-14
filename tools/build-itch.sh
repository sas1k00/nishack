#!/usr/bin/env bash
# Собирает архив для itch.io: dist/paragraf-itch.zip, index.html в корне архива.
# Запуск из любой папки:  tools/build-itch.sh
set -euo pipefail
cd "$(dirname "$0")/.."

out=dist/paragraf-itch.zip
mkdir -p dist
rm -f "$out"
(cd game && zip -qr -X "../$out" . -x 'README.md' -x '*.DS_Store')

files=$(unzip -Z1 "$out" | grep -vc '/$')
size=$(du -k "$out" | cut -f1)
echo "$out: $files файлов, $((size / 1024)) МБ"
# лимиты itch.io для HTML5: до 1000 файлов, до 500 МБ в распакованном виде
[ "$files" -le 1000 ] || { echo "больше 1000 файлов — itch.io не примет" >&2; exit 1; }
unzip -Z1 "$out" | grep -qx 'index.html' || { echo "нет index.html в корне архива" >&2; exit 1; }
