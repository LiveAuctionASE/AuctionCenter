export const MIGRATIONS: { id: string; sql: string }[] = [
  {
    id: '001_auth_sessions',
    sql: `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        email VARCHAR(320) NOT NULL,
        password_hash TEXT NOT NULL,
        status VARCHAR(16) NOT NULL DEFAULT 'active',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CONSTRAINT users_status_check CHECK (status IN ('active', 'disabled')),
        CONSTRAINT users_email_unique UNIQUE (email)
      );

      CREATE TABLE IF NOT EXISTS user_roles (
        user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        role VARCHAR(32) NOT NULL,
        PRIMARY KEY (user_id, role),
        CONSTRAINT user_roles_role_check CHECK (
          role IN ('bidder', 'cataloguer', 'auction-manager', 'admin')
        )
      );

      CREATE TABLE IF NOT EXISTS user_sessions (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        refresh_token_hash VARCHAR(64),
        device_name VARCHAR(200),
        user_agent TEXT,
        ip_address VARCHAR(64),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        csrf_token TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS user_sessions_user_id_idx
        ON user_sessions (user_id);

      CREATE INDEX IF NOT EXISTS user_sessions_active_user_idx
        ON user_sessions (user_id)
        WHERE is_active = TRUE AND revoked_at IS NULL;

      CREATE TABLE IF NOT EXISTS guest_sessions (
        id UUID PRIMARY KEY,
        csrf_token TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL
      );

      CREATE INDEX IF NOT EXISTS guest_sessions_expires_idx
        ON guest_sessions (expires_at);

      CREATE TABLE IF NOT EXISTS password_reset_tokens (
        id UUID PRIMARY KEY,
        user_id UUID NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        token_hash VARCHAR(64) NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        consumed_at TIMESTAMPTZ,
        CONSTRAINT password_reset_tokens_hash_unique UNIQUE (token_hash)
      );

      CREATE INDEX IF NOT EXISTS password_reset_tokens_user_idx
        ON password_reset_tokens (user_id);
    `,
  },
];
