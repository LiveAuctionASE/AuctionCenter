#!/bin/bash
# Create one PostgreSQL user per microservice.
# Passwords come from env vars (see backend/.env); never commit real values.

set -euo pipefail

: "${USERS_SERVICE_DB_PASSWORD:?USERS_SERVICE_DB_PASSWORD is required}"
: "${AUCTION_SERVICE_DB_PASSWORD:?AUCTION_SERVICE_DB_PASSWORD is required}"
: "${BIDDING_SERVICE_DB_PASSWORD:?BIDDING_SERVICE_DB_PASSWORD is required}"
: "${NOTIFICATION_SERVICE_DB_PASSWORD:?NOTIFICATION_SERVICE_DB_PASSWORD is required}"
: "${ORDER_PAYMENT_SERVICE_DB_PASSWORD:?ORDER_PAYMENT_SERVICE_DB_PASSWORD is required}"
: "${REALTIME_SERVICE_DB_PASSWORD:?REALTIME_SERVICE_DB_PASSWORD is required}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<EOSQL
CREATE ROLE users_service_user
    LOGIN PASSWORD '${USERS_SERVICE_DB_PASSWORD}';

CREATE ROLE auction_service_user
    LOGIN PASSWORD '${AUCTION_SERVICE_DB_PASSWORD}';

CREATE ROLE bidding_service_user
    LOGIN PASSWORD '${BIDDING_SERVICE_DB_PASSWORD}';

CREATE ROLE notification_service_user
    LOGIN PASSWORD '${NOTIFICATION_SERVICE_DB_PASSWORD}';

CREATE ROLE order_payment_service_user
    LOGIN PASSWORD '${ORDER_PAYMENT_SERVICE_DB_PASSWORD}';

CREATE ROLE realtime_service_user
    LOGIN PASSWORD '${REALTIME_SERVICE_DB_PASSWORD}';
EOSQL

if [ -n "${MEDIA_SERVICE_DB_PASSWORD:-}" ]; then
    psql -v ON_ERROR_STOP=1 \
        --username "$POSTGRES_USER" \
        --dbname "$POSTGRES_DB" <<'SQL'
\getenv media_password MEDIA_SERVICE_DB_PASSWORD
CREATE ROLE media_service_user
    LOGIN PASSWORD :'media_password';
SQL
fi