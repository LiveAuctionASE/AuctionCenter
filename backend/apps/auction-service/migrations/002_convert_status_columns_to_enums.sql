-- Convert the original text/check columns without changing their values.
-- Apply after 001_create_auction_service_tables.sql with auction_service_user.
BEGIN;

DO $$ BEGIN
    CREATE TYPE public.auction_status_types AS ENUM ('DRAFT', 'PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.lot_status_types AS ENUM ('DRAFT', 'PUBLISHED', 'OPEN', 'CLOSING', 'CLOSED', 'SOLD', 'UNSOLD', 'WITHDRAWN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.registration_status_types AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'WITHDRAWN');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.record_status_types AS ENUM ('active', 'inactive');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.lot_change_types AS ENUM (
        'LOT_CREATED', 'LOT_UPDATED', 'LOT_PUBLISHED', 'LOT_WITHDRAWN', 'LOT_DEACTIVATED',
        'LOT_MEDIA_ATTACHED', 'LOT_MEDIA_UPDATED', 'LOT_MEDIA_REMOVED', 'LOT_OPENED', 'LOT_CLOSED'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.auctions DROP CONSTRAINT IF EXISTS auctions_auction_status_check;
ALTER TABLE public.auctions DROP CONSTRAINT IF EXISTS auctions_status_check;
ALTER TABLE public.auctions ALTER COLUMN auction_status DROP DEFAULT;
ALTER TABLE public.auctions ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.auctions ALTER COLUMN auction_status TYPE public.auction_status_types USING auction_status::text::public.auction_status_types;
ALTER TABLE public.auctions ALTER COLUMN status TYPE public.record_status_types USING status::text::public.record_status_types;
ALTER TABLE public.auctions ALTER COLUMN auction_status SET DEFAULT 'DRAFT';
ALTER TABLE public.auctions ALTER COLUMN status SET DEFAULT 'active';

ALTER TABLE public.lots DROP CONSTRAINT IF EXISTS lots_lot_status_check;
ALTER TABLE public.lots DROP CONSTRAINT IF EXISTS lots_status_check;
ALTER TABLE public.lots ALTER COLUMN lot_status DROP DEFAULT;
ALTER TABLE public.lots ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.lots ALTER COLUMN lot_status TYPE public.lot_status_types USING lot_status::text::public.lot_status_types;
ALTER TABLE public.lots ALTER COLUMN status TYPE public.record_status_types USING status::text::public.record_status_types;
ALTER TABLE public.lots ALTER COLUMN lot_status SET DEFAULT 'DRAFT';
ALTER TABLE public.lots ALTER COLUMN status SET DEFAULT 'active';

ALTER TABLE public.auction_registrations DROP CONSTRAINT IF EXISTS auction_registrations_registration_status_check;
ALTER TABLE public.auction_registrations DROP CONSTRAINT IF EXISTS auction_registrations_status_check;
ALTER TABLE public.auction_registrations ALTER COLUMN registration_status DROP DEFAULT;
ALTER TABLE public.auction_registrations ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.auction_registrations ALTER COLUMN registration_status TYPE public.registration_status_types USING registration_status::text::public.registration_status_types;
ALTER TABLE public.auction_registrations ALTER COLUMN status TYPE public.record_status_types USING status::text::public.record_status_types;
ALTER TABLE public.auction_registrations ALTER COLUMN registration_status SET DEFAULT 'PENDING';
ALTER TABLE public.auction_registrations ALTER COLUMN status SET DEFAULT 'active';

ALTER TABLE public.lot_media DROP CONSTRAINT IF EXISTS lot_media_status_check;
ALTER TABLE public.lot_media ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.lot_media ALTER COLUMN status TYPE public.record_status_types USING status::text::public.record_status_types;
ALTER TABLE public.lot_media ALTER COLUMN status SET DEFAULT 'active';

ALTER TABLE public.lot_change_history DROP CONSTRAINT IF EXISTS lot_change_history_status_check;
ALTER TABLE public.lot_change_history ALTER COLUMN status DROP DEFAULT;
ALTER TABLE public.lot_change_history ALTER COLUMN change_type TYPE public.lot_change_types USING change_type::text::public.lot_change_types;
ALTER TABLE public.lot_change_history ALTER COLUMN status TYPE public.record_status_types USING status::text::public.record_status_types;
ALTER TABLE public.lot_change_history ALTER COLUMN status SET DEFAULT 'active';

COMMIT;
