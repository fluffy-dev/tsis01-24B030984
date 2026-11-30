#!/bin/sh
# Builds submission/01_Report.pdf and submission/03_AI_Evidence.pdf from docs/, ai/ and the CSV files.
set -eu
cd "$(dirname "$0")/.."
OUT=$(mktemp -d)
node tools/build-report.mjs "$OUT"
sh tools/md2pdf.sh "$OUT/docs/REPORT.md" "$PWD/submission/01_Report.pdf"
sh tools/md2pdf.sh "$OUT/docs/AI_EVIDENCE.md" "$PWD/submission/03_AI_Evidence.pdf"
rm -rf "$OUT"
