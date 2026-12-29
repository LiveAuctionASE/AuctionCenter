-- Apply once with auction_service_user after confirming these five tables do
-- not already exist. This service intentionally does not auto-run migrations.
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

CREATE TABLE IF NOT EXISTS public.auctions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
    description TEXT NOT NULL DEFAULT '',
    currency_code CHAR(3) NOT NULL,
    starts_at TIMESTAMPTZ NOT NULL,
    ends_at TIMESTAMPTZ NOT NULL,
    auction_status public.auction_status_types NOT NULL DEFAULT 'DRAFT',
    published_at TIMESTAMPTZ,
    terms_and_conditions TEXT,
    terms_version TEXT,
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID NOT NULL,
    status public.record_status_types NOT NULL DEFAULT 'active',
    CONSTRAINT auctions_dates_check CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS auctions_status_starts_idx
    ON public.auctions (auction_status, starts_at) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS auctions_title_search_idx
    ON public.auctions (lower(title)) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.lots (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auction_id UUID NOT NULL REFERENCES public.auctions(id),
    lot_number TEXT NOT NULL,
    title TEXT NOT NULL CHECK (length(btrim(title)) > 0),
    description TEXT NOT NULL DEFAULT '',
    condition_report TEXT,
    estimate_min NUMERIC(14, 2),
    estimate_max NUMERIC(14, 2),
    starting_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    reserve_price NUMERIC(14, 2),
    closing_at TIMESTAMPTZ,
    lot_status public.lot_status_types NOT NULL DEFAULT 'DRAFT',
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID NOT NULL,
    status public.record_status_types NOT NULL DEFAULT 'active',
    CONSTRAINT lots_estimate_order_check CHECK (estimate_min IS NULL OR estimate_max IS NULL OR estimate_min <= estimate_max),
    CONSTRAINT lots_prices_nonnegative_check CHECK (starting_price >= 0 AND (reserve_price IS NULL OR reserve_price >= 0) AND (estimate_min IS NULL OR estimate_min >= 0) AND (estimate_max IS NULL OR estimate_max >= 0))
);

CREATE UNIQUE INDEX IF NOT EXISTS lots_auction_number_unique_idx
    ON public.lots (auction_id, lot_number);
CREATE INDEX IF NOT EXISTS lots_auction_status_idx
    ON public.lots (auction_id, lot_status) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS lots_title_search_idx
    ON public.lots (lower(title)) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.auction_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auction_id UUID NOT NULL REFERENCES public.auctions(id),
    bidder_id UUID NOT NULL,
    registration_status public.registration_status_types NOT NULL DEFAULT 'PENDING',
    terms_accepted BOOLEAN NOT NULL DEFAULT FALSE,
    terms_version TEXT,
    terms_accepted_at TIMESTAMPTZ,
    reviewed_by UUID,
    reviewed_at TIMESTAMPTZ,
    rejection_reason TEXT,
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID NOT NULL,
    status public.record_status_types NOT NULL DEFAULT 'active',
    CONSTRAINT registrations_terms_timestamp_check CHECK ((terms_accepted AND terms_accepted_at IS NOT NULL) OR NOT terms_accepted),
    CONSTRAINT registrations_review_check CHECK ((registration_status IN ('APPROVED', 'REJECTED')) = (reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS registrations_active_bidder_unique_idx
    ON public.auction_registrations (auction_id, bidder_id) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS registrations_auction_status_idx
    ON public.auction_registrations (auction_id, registration_status, created_at DESC)
    WHERE status = 'active';
CREATE INDEX IF NOT EXISTS registrations_bidder_idx
    ON public.auction_registrations (bidder_id, created_at DESC) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.lot_media (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lot_id UUID NOT NULL REFERENCES public.lots(id),
    media_id UUID NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0 CHECK (display_order >= 0),
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID NOT NULL,
    status public.record_status_types NOT NULL DEFAULT 'active'
);

CREATE UNIQUE INDEX IF NOT EXISTS lot_media_active_unique_idx
    ON public.lot_media (lot_id, media_id) WHERE status = 'active';
CREATE UNIQUE INDEX IF NOT EXISTS lot_media_one_primary_idx
    ON public.lot_media (lot_id) WHERE status = 'active' AND is_primary;
CREATE INDEX IF NOT EXISTS lot_media_order_idx
    ON public.lot_media (lot_id, display_order) WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.lot_change_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lot_id UUID NOT NULL REFERENCES public.lots(id),
    changed_by UUID NOT NULL,
    change_type public.lot_change_types NOT NULL,
    old_values JSONB NOT NULL DEFAULT '{}'::jsonb,
    new_values JSONB NOT NULL DEFAULT '{}'::jsonb,
    change_reason TEXT,
    changed_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    attributes JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    created_by UUID NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_by UUID NOT NULL,
    status public.record_status_types NOT NULL DEFAULT 'active'
);

CREATE INDEX IF NOT EXISTS lot_history_lot_changed_idx
    ON public.lot_change_history (lot_id, changed_at DESC);
