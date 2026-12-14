-- Allow services to connect to the shared database.

GRANT CONNECT ON DATABASE auctioncenter_db TO
    users_service_user,
    auction_service_user,
    bidding_service_user,
    notification_service_user,
    order_payment_service_user,
    realtime_service_user;

-- Allow services to use the shared public schema.
-- CREATE is needed so each service can create its own tables.

GRANT USAGE, CREATE ON SCHEMA public TO
    users_service_user,
    auction_service_user,
    bidding_service_user,
    notification_service_user,
    order_payment_service_user,
    realtime_service_user;

-- Prevent automatic access to future tables through PUBLIC.
REVOKE ALL ON SCHEMA public FROM PUBLIC;
