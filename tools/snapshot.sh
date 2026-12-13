#!/usr/bin/env bash
# Сохраняет текущую папку game/ как versions/vN и пересобирает versions/index.html.
# Запуск из любой папки:  tools/snapshot.sh "что изменилось"
set -euo pipefail
cd "$(dirname "$0")/.."

note="${1:-}"
n=1
while [ -d "versions/v$n" ]; do n=$((n + 1)); done

mkdir -p versions
cp -r game "versions/v$n"
rm -f "versions/v$n/README.md"

date=$(TZ=Asia/Almaty date '+%Y-%m-%d %H:%M')
note=${note//$'\t'/ }
printf '%s\t%s\t%s\n' "v$n" "$date" "$note" >> versions/list.tsv

esc() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g'; }

{
  cat <<'HTML'
<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Параграф: все версии</title>
<style>
  body { background:#120c1e; color:#e8e0f5; font:16px/1.5 system-ui, sans-serif; max-width:720px; margin:40px auto; padding:0 16px; }
  a { color:#b07cff; }
  table { border-collapse:collapse; width:100%; }
  td, th { padding:8px 10px; border-bottom:1px solid #2e2347; text-align:left; vertical-align:top; }
  th { color:#9a8cb8; font-weight:normal; }
</style>
</head>
<body>
<h1>Параграф: все версии</h1>
<p><a href="../game/">Текущая версия</a></p>
<table>
<tr><th>Версия</th><th>Дата (Алматы)</th><th>Что изменилось</th></tr>
HTML
  tac versions/list.tsv | while IFS=$'\t' read -r v d t; do
    printf '<tr><td><a href="%s/">%s</a></td><td>%s</td><td>%s</td></tr>\n' \
      "$v" "$v" "$d" "$(printf '%s' "$t" | esc)"
  done
  cat <<'HTML'
</table>
</body>
</html>
HTML
} > versions/index.html

echo "Сохранено: versions/v$n"
