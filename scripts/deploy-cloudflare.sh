#!/usr/bin/env bash
# Deploy the static Recall landing page to Cloudflare (Workers static assets).
# Layla needs the Node server (practice bookings, live providers), so it is not included.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="$(mktemp -d)"
mkdir -p "$OUT/public/recall" "$OUT/public/dubai" "$OUT/public/assets"
cp recall/{index.html,app.js,engine.js,style.css,sample.json,inter.woff2,INTER-LICENSE.txt} "$OUT/public/recall/"
cp dubai/{phone.svg,whatsapp.svg,home.jpg,coast.jpg,dubai.jpg} "$OUT/public/dubai/"
cp assets/icon.svg "$OUT/public/assets/"
printf '/          /recall/  302\n/recall    /recall/  301\n' > "$OUT/public/_redirects"
printf '/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  X-Frame-Options: DENY\n' > "$OUT/public/_headers"
printf '<!doctype html><meta charset="utf-8"><title>Recall</title><meta http-equiv="refresh" content="0; url=/recall/"><a href="/recall/">Open Recall</a>\n' > "$OUT/public/index.html"
cat > "$OUT/wrangler.jsonc" <<'JSON'
{
  "name": "recall-concept",
  "compatibility_date": "2026-12-01",
  "assets": { "directory": "./public", "html_handling": "auto-trailing-slash", "not_found_handling": "404-page" }
}
JSON
cd "$OUT" && WRANGLER_HIDE_BANNER=true npx -y wrangler@4 deploy
