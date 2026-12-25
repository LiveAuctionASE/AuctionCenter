#!/usr/bin/env bash
set -euo pipefail

base_url="http://127.0.0.1:${FRONTEND_PORT:-8080}"

curl --fail --silent --show-error \
  --connect-timeout 2 --max-time 3 \
  --retry 20 --retry-delay 1 --retry-max-time 30 --retry-all-errors \
  --output /dev/null "$base_url/healthz"

home_html=$(curl --fail --silent --show-error "$base_url/")
[[ "$home_html" == *'id="root"'* ]]

for path in /auctions/a1 /auctions/a1/lots/l1 /login '/reset-password?token=smoke'; do
  route_html=$(curl --fail --silent --show-error "$base_url$path")
  [[ "$route_html" == "$home_html" ]]
done

# Check that the generated bundle can actually be fetched with a JS MIME type.
asset_path=$(printf '%s' "$home_html" | sed -n 's/.*src="\([^"]*\.js\)".*/\1/p')
[[ "$asset_path" == /assets/*.js ]]
curl --fail --silent --show-error --head "$base_url$asset_path" | grep -qi 'content-type:.*javascript'

for path in /assets/missing.js /images/missing.svg /api /api/auctions; do
  status=$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' "$base_url$path")
  [[ "$status" == 404 ]]
done

printf '\nFrontend container smoke tests passed.\n'
