#!/usr/bin/env bash
set -euo pipefail

curl --fail --silent --show-error \
  http://127.0.0.1:3000/api/health

curl --fail --silent --show-error \
  http://127.0.0.1:3001/api/health

curl --fail --silent --show-error \
  http://127.0.0.1:3003/api/health

response=$(curl --fail --silent --show-error \
  http://127.0.0.1:3001/api/health/database)

[[ "$response" =~ \"status\"[[:space:]]*:[[:space:]]*\"connected\" ]]

response=$(curl --fail --silent --show-error \
  http://127.0.0.1:3003/api/health/database)

[[ "$response" =~ \"status\"[[:space:]]*:[[:space:]]*\"connected\" ]]

printf '\nBackend container smoke tests passed.\n'
media_response=$(curl --fail --silent --show-error \
  http://127.0.0.1:3002/api/health)

[[ "$media_response" =~ \"status\"[[:space:]]*:[[:space:]]*\"ok\" ]]

media_db_response=$(curl --fail --silent --show-error \
  http://127.0.0.1:3002/api/health/database)

[[ "$media_db_response" =~ \"status\"[[:space:]]*:[[:space:]]*\"connected\" ]]

printf '\nBackend container smoke tests passed.\n'
