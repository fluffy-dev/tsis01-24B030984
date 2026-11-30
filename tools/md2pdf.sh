#!/bin/sh
# Usage: tools/md2pdf.sh path/to/REPORT.md out.pdf   (images are resolved relative to the .md file)
set -eu
MD="$1"; OUT="$2"; DIR=$(cd "$(dirname "$MD")" && pwd)
HTML="$DIR/.report.html"
{
  TITLE=$(grep -m1 '^# ' "$MD" | sed 's/^# //; s/&/\&amp;/g; s/</\&lt;/g')
  printf '<!doctype html><html><head><meta charset="utf-8"><title>%s</title><style>' "$TITLE"
  printf '
  body{font:11pt/1.45 -apple-system,Helvetica,Arial,sans-serif;max-width:none;margin:0;color:#111}
  h1{font-size:20pt;margin:0 0 6pt} h2{font-size:15pt;border-bottom:1px solid #999;padding-bottom:2pt;margin-top:18pt;break-after:avoid}
  h3{font-size:12.5pt;margin-top:12pt;break-after:avoid} table{border-collapse:collapse;width:100%%;font-size:9pt;margin:6pt 0;break-inside:auto}
  th,td{border:1px solid #aaa;padding:3pt 5pt;vertical-align:top;text-align:left} th{background:#eee} tr{break-inside:avoid}
  code{font:8.5pt Menlo,monospace;background:#f3f3f3;padding:0 2px} pre{background:#f3f3f3;padding:6pt;font-size:8pt;white-space:pre-wrap;break-inside:avoid}
  pre code{background:none;padding:0} img{max-width:100%%;border:1px solid #ccc;break-inside:avoid} blockquote{border-left:3px solid #999;margin:0;padding-left:8pt;color:#333}
  @page{size:A4;margin:14mm}'
  [ "${STYLE:-}" = alt ] && printf '
  body{font:11.5pt/1.5 Georgia,"Times New Roman",serif;color:#1a1a2e} h1{font-size:22pt;color:#2b3a67;text-align:center}
  h2{font-size:14pt;color:#2b3a67;border:0;border-left:4px solid #2b3a67;padding-left:6pt} h3{font-style:italic;color:#2b3a67}
  th{background:#e3e8f4} th,td{border-color:#c5cbe0} code,pre{background:#f4f1ea} img{border:0;box-shadow:0 0 2px #999}
  @page{margin:18mm 16mm}'
  printf '</style></head><body>'
  npx -y marked@15.0.12 --gfm -i "$MD"
  printf '</body></html>'
} > "$HTML"
PROFILE=$(mktemp -d)
# always headless with a throwaway profile: no first-run, default-browser or keychain dialogs
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless --disable-gpu --no-first-run --no-default-browser-check --use-mock-keychain --password-store=basic --disable-features=Translate --user-data-dir="$PROFILE" --no-pdf-header-footer \
  --allow-file-access-from-files --print-to-pdf="$OUT" "file://$HTML" 2>/dev/null
rm -rf "$HTML" "$PROFILE"; echo "wrote $OUT"
