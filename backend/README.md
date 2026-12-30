# LiveBid backend

NestJS workspace for the LiveBid auction platform. This tree currently runs three NestJS applications against one PostgreSQL database:

- `apps/api-gateway` — public HTTP API on port 3000
- `apps/users-service` — users, passwords, roles, sessions, and token issuance on port 3001
- `apps/auction-service` — auction and lot management, bidder registrations, and media references on port 3003

The gateway never opens the users database. It verifies access JWTs locally and continues to use Users Service HTTP endpoints. Auction Service asks Users Service to validate protected sessions using RabbitMQ RPC.

## Architecture

```text
Browser or mobile client
        │  HTTPS /api and /api/v1
        ▼
API gateway :3000
  JWT signature, expiry, issuer, audience
  Bearer forwarding, CORS, error translation
        │  HTTP /api/v1 + x-internal-service-token
        ▼
Users service :3001
  JWT again, database session, current roles
        │
        ▼
PostgreSQL (users_service_user)

Auction service :3003
  protected HTTP routes
        │  RabbitMQ RPC: users.auth.validate_access_token
        ▼
RabbitMQ :5672 (users.rpc)
        │  request / response
        ▼
Users service :3001
  JWT and active-session validation
```

Other services named in the root `package.json` (bidding, notification, order-payment, realtime) are not implemented and are not started. Auction Service is available directly on port 3003; the existing gateway does not proxy its routes. The Docker build rewrites the workspace list inside each image so `npm ci` only installs workspaces whose `package.json` is in the build context. The repository files are unchanged.

The API Gateway continues to call Users Service over HTTP. Auction Service validates protected requests through RabbitMQ request-response RPC on the durable `users.rpc` queue. The shared `libs/messaging-contracts` workspace defines the RPC pattern and Zod request/response schemas; future service calls can add queue names, patterns, and contracts there.

## Auction Service

Auction Service asks Users Service to validate active JWT sessions and current roles over RabbitMQ RPC. RPC requests carry the shared internal service token in an AMQP header and have a bounded response timeout. Review and apply its SQL migration manually before starting it; startup verifies its five tables and never changes the schema. Its API, lifecycle rules, and known Media Service / gateway integration gaps are documented in [the Auction Service README](apps/auction-service/README.md). Swagger is at `http://localhost:3003/api/docs`.

The shared messaging package defines service-to-service contracts, but each app owns its JWT verification code and reads the same `JWT_ACCESS_SECRET`, issuer, and audience.

## Catalog Assistant Service

The Catalog Assistant Service is a stateless FastAPI microservice
running on port 3004. It generates structured lot drafts using Gemini
and validates the output with Pydantic.

It delegates session validation to Users Service over REST and
requires the cataloguer role.

For configuration, API endpoints, testing, and deployment, see the
[Catalog Assistant Service README](apps/catalog-assistant-service/README.md).

## JWT authentication

Access tokens are signed with `@nestjs/jwt` and `jsonwebtoken`, algorithm **HS256 only**. The secret comes from `JWT_ACCESS_SECRET` (at least 32 characters). The value `change_me` is rejected at startup. Secrets are not committed.

A valid signature is not enough. Every protected request also loads `user_sessions` and the user row. Revocation is immediate because that lookup is not cached.

### Payload

```json
{
  "sub": "user-uuid",
  "sessionId": "session-uuid",
  "jti": "unique-jwt-id",
  "iss": "livebid-auth",
  "aud": "livebid-api",
  "iat": 1797260000,
  "exp": 1797260900
}
```

| Claim | Meaning |
|---|---|
| `sub` | User id |
| `sessionId` | `user_sessions.id` |
| `jti` | Random id for this JWT. It is not stored. Revocation uses the session row. |
| `iss` | `JWT_ISSUER`, default `livebid-auth` |
| `aud` | `JWT_AUDIENCE`, default `livebid-api` |
| `iat` / `exp` | Issued-at and expiry |

The token does not carry roles, email, password material, or refresh tokens. Roles are read from `user_roles` on each authenticated request, so a role change applies on the next request.

Default access lifetime is `JWT_ACCESS_EXPIRES_IN=15m`.

### Signing

HS256 with a shared secret is the production strategy for this deployment. Both processes must receive the same secret. Rotating it invalidates every outstanding access JWT. The public API has no refresh endpoint; clients must log in again.

## User sessions

Migration `001_auth_sessions` creates the tables. `DatabaseService` applies it on startup and records the id in `schema_migrations`.

`user_sessions`

| Column | Notes |
|---|---|
| `id` | UUID, referenced by the JWT `sessionId` |
| `user_id` | FK to `users`, `ON DELETE CASCADE` |
| `refresh_token_hash` | SHA-256 of the refresh secret. Null after revocation. |
| `device_name`, `user_agent`, `ip_address` | Optional metadata |
| `created_at`, `last_activity_at`, `expires_at` | `expires_at` is required |
| `revoked_at` | Set on revocation. The row is kept. |
| `is_active` | Set false on revocation |
| `csrf_token` | Legacy internal session column; not returned by the Bearer API. |

Indexes: `user_sessions (user_id)` and a partial index on active, non-revoked sessions. Related tables: `users`, `user_roles`, `guest_sessions`, `password_reset_tokens`.

Raw JWTs and raw refresh tokens are not stored.

### Lifecycle

- **Register.** Validates name, email, and password. Email is trimmed, NFC-normalized, and lowercased. Extra role or status fields are stripped. The account is always an active bidder. Password is hashed, a session row is inserted, and the response is `{ "accessToken", "user" }` with HTTP 201.
- **Login.** Unknown email and a wrong password both return `401 INVALID_CREDENTIALS`. A correct password on a disabled account returns `401 ACCOUNT_DISABLED`. Each success inserts a new session and returns `{ "accessToken", "user" }`. Login is rate-limited (default 10 per minute per IP).
- **Authenticated request.** `Authorization: Bearer <accessToken>` only. Check signature, expiry, issuer, audience, `sub`, and `sessionId`. Then `validateSession` requires the row to exist, to belong to that user, to be active, to have `revoked_at` null, to have `expires_at` in the future (`now()` in PostgreSQL), and the user to be active. Current roles come from that query. The result is not cached.
- **Logout.** `POST /auth/logout` requires a valid Bearer token and revokes only that session. `204`. Other devices stay signed in.
- **Logout all.** `POST /auth/logout-all` revokes every session for the authenticated user.
- **Password change.** Updates the hash, revokes every session, and invalidates outstanding recovery tokens. The caller must sign in again.
- **Password recovery.** Consumes one token with a single `UPDATE ... WHERE consumed_at IS NULL AND expires_at > now()`, updates the password, revokes every session, and invalidates other recovery tokens.
- **Disable.** An admin status change to `disabled` revokes every session in the same transaction.
- **Session lookup.** `GET /auth/session` is public. A valid Bearer token returns `{ "user": { ... } }`. No token, or a rejected token, returns `200` and `{ "user": null }`.

`last_activity_at` is written at most once a minute. That write does not decide authorization.

### Revocation

`revokeSession(sessionId, userId)` updates only a row owned by that user. `revokeAllUserSessions(userId)` updates every active row for the user. `DELETE /auth/sessions/:sessionId` lets the owner revoke one of their own sessions. An administrator may revoke any session. A non-owner who is not an admin receives `404`, so other people's session ids are not confirmed.

The next request fails even if the access JWT has not expired.

### Multiple devices

Each login or registration creates its own `user_sessions` row and its own refresh secret. Revoking one row does not change the others. Logout-all, password change, password reset, and account disablement revoke all of them.

## Bearer authentication

Login and registration return the access JWT in the JSON body:

```json
{ "accessToken": "<jwt>", "user": { "id": "...", "name": "...", "email": "...", "roles": ["bidder"], "status": "active" } }
```

Protected requests send `Authorization: Bearer <accessToken>`. Swagger has an Authorize button. Paste the token only; Swagger adds the `Bearer` prefix. Public routes (register, login, forgot-password, reset-password, session, health) are not marked as authenticated.

CORS allows exact origins from `WEB_APP_ORIGIN` and `WEB_APP_ORIGINS`. There is no `*` origin. Allowed request headers include `Content-Type` and `Authorization`. Cookies and CSRF are not part of this API.

### Web frontend integration

The frontend now consumes `{accessToken,user}`, stores the token in tab-scoped sessionStorage, sends `Authorization: Bearer` and restores users through `/auth/session`. It preserves the `/api` base and unversioned paths. Cookies and CSRF headers are not used. See [the frontend README](../frontend/README.md) for browser configuration and checks.

## Roles

`bidder`, `cataloguer`, `auction-manager`, and `admin` are additive. `admin` does not imply the others.

Public registration creates only `bidder` / `active`. Admin routes use `@Roles('admin')` and read the roles loaded with the session, not claims from an old JWT.

`GET /admin/accounts` returns a user array (no password hash), with optional `search`, `page` (default 1), and `limit` (default 100).

`PATCH /admin/accounts/:userId` replaces roles and status. Disabling the account revokes its sessions. Removing or disabling the last active administrator returns `409 LAST_ADMIN`. The transaction locks active administrators `ORDER BY id FOR UPDATE` before changing the target.

If no active administrator exists at startup and `BOOTSTRAP_ADMIN_EMAIL` plus `BOOTSTRAP_ADMIN_PASSWORD` are set, the users service creates one admin account. The password is not logged. When those variables are absent, startup logs a warning and continues.

## API versioning

There is no global Nest versioning. The version is part of the controller path:

```ts
@Controller('v1/auth')
@Post('login')
```

With the `api` prefix, that route is `/api/v1/auth/login`. Swagger lists that path once.

The current web client calls `/api/auth/login`. A small alias rewrites that URL to `/api/v1/auth/login` before routing. It does not register a second controller. Health and Swagger stay at `/api/health` and `/api/docs`.

A later v2 is a new controller whose path starts with `v2/`. The gateway calls the users service at `/api/v1`.

The internal route `POST /api/v1/internal/sessions/validate` exists only on the users service.

## API endpoints

Base URL: `http://localhost:3000/api` and the same routes under `http://localhost:3000/api/v1`.

| Method | Path | Success | Auth |
|---|---|---|---|
| GET | `/auth/session` | 200 | Optional. Guests receive `user: null`. `Cache-Control: no-store`. |
| POST | `/auth/register` | 201 | Public. Body is `{ accessToken, user }`. |
| POST | `/auth/login` | 200 | Public. Body is `{ accessToken, user }`. |
| POST | `/auth/logout` | 204 | Bearer token. Current session only. |
| POST | `/auth/logout-all` | 204 | Bearer token. Every session. |
| POST | `/auth/forgot-password` | 204 | Public. Always, even when the email is unknown. |
| POST | `/auth/reset-password` | 204 | 400 when the token is invalid |
| GET | `/auth/sessions` | 200 | Authenticated. Own sessions only. |
| DELETE | `/auth/sessions/:sessionId` | 204 | Owner or admin |
| PATCH | `/account` | 200 | Authenticated. Wrong current password is 403 `CURRENT_PASSWORD_INVALID`. |
| POST | `/account/change-password` | 204 | Authenticated. Revokes all sessions. |
| GET | `/admin/accounts` | 200 | Admin |
| PATCH | `/admin/accounts/:userId` | 200 | Admin |

Health: `GET /api/health` on both apps. Users service also exposes `GET /api/health/database`.

### Errors

```json
{ "statusCode": 401, "code": "INVALID_CREDENTIALS", "message": "Invalid email or password" }
```

Validation errors use `422` and `code: VALIDATION_ERROR` with an `errors` array. Auth responses and errors send `Cache-Control: no-store`. Stack traces, SQL, password hashes, and reset tokens are not returned.

| Situation | Status | Code |
|---|---:|---|
| Guest session | 200 | |
| Invalid or missing JWT | 401 | `INVALID_TOKEN` or `UNAUTHENTICATED` |
| Expired JWT | 401 | `TOKEN_EXPIRED` |
| Revoked session | 401 | `SESSION_REVOKED` |
| Unknown session | 401 | `SESSION_NOT_FOUND` |
| Expired session | 401 | `SESSION_EXPIRED` |
| Disabled account | 401 | `ACCOUNT_DISABLED` |
| Bad login | 401 | `INVALID_CREDENTIALS` |
| Missing permission | 403 | `FORBIDDEN` |
| Wrong current password | 403 | `CURRENT_PASSWORD_INVALID` |
| Bad CSRF | 403 | `CSRF_INVALID` |
| Origin not allowed | 403 | `ORIGIN_NOT_ALLOWED` |
| Duplicate email | 409 | `EMAIL_TAKEN` |
| Last administrator | 409 | `LAST_ADMIN` |
| Validation | 422 | `VALIDATION_ERROR` |
| Bad recovery token | 400 | `INVALID_RECOVERY_TOKEN` |
| Rate limit | 429 | `RATE_LIMITED` |
| Users service down | 503 | `SERVICE_UNAVAILABLE` |
| Users service non-JSON | 502 | `BAD_GATEWAY` |

## Password hashing

Node `crypto.scrypt`, unique random salt, parameters `N` from `PASSWORD_SCRYPT_N` (default 32768), `r=8`, `p=1`, 64-byte key. Stored form: `scrypt$N$r$p$salt$hash`. Passwords are not trimmed. A new password must be 8 to 128 characters and include an uppercase letter, a lowercase letter, a number, and a symbol. Login against an unknown email still runs a comparison against a dummy hash created at startup.

Tests set `PASSWORD_SCRYPT_N=16384`.

## Password recovery email

`POST /auth/forgot-password` creates a high-entropy token, stores only its SHA-256, expires it after `PASSWORD_RESET_TTL` (default 30 minutes), and invalidates older unused tokens. The link is `{WEB_APP_ORIGIN}/reset-password?token=...`. The request `Host` header is never used.

Mail is sent with nodemailer when `SMTP_HOST` is set. Local Mailpit listens on SMTP `1025` and UI `http://localhost:8025`. If `SMTP_HOST` is empty, or the send fails, the handler still returns `204` and logs a warning that does not include the token or the address.

A Compose run of this stack delivered one reset message to Mailpit. The subject was `Reset your LiveBid password`, and the link used `WEB_APP_ORIGIN` (`http://localhost:5173/reset-password?token=...`), not the request host.

## Database migrations

Migrations are SQL strings in `apps/users-service/src/database/migrations.ts`. On module init the service creates `schema_migrations` if needed and applies any missing id inside a transaction. There is no separate migration CLI. Replacing a container does not drop data while the `postgres_data` volume exists.

The database role `users_service_user` is created by `infrastructure/postgres/init` the first time the Postgres volume is initialized. Tables live in `public`.

## Environment

Copy the example files and replace every `change_me` value:

- `backend/.env` — Postgres, and the shared JWT and internal token used by Docker Compose
- `apps/users-service/.env` — local users service
- `apps/api-gateway/.env` — local gateway

The gateway, users service, and Auction Service must use the same `JWT_ACCESS_SECRET`, `JWT_ISSUER`, `JWT_AUDIENCE`, and `INTERNAL_SERVICE_TOKEN`. RabbitMQ uses the separate `RABBITMQ_USER` and `RABBITMQ_PASSWORD`; `RABBITMQ_URL` points to localhost for direct runs and to the `rabbitmq` container in Compose.

`COOKIE_SECURE=false` is for local HTTP only.

## Local SMTP

```bash
docker compose up -d mailpit
```

From `backend/`, with the users service `.env` pointing at `SMTP_HOST=127.0.0.1` and `SMTP_PORT=1025`. Open `http://localhost:8025` to read captured mail. Compose overrides `SMTP_HOST` to the `mailpit` service name for the users container.

## Testing

From `backend/`, with Postgres reachable using the users service `.env`:

```bash
npm run lint
npm run test
npm run test:e2e
npm run build
```

Unit tests cover JWT issue and verify (signature, expiry, issuer, audience), session id checks, password hashing, rate limits, and the last-administrator rule.

End-to-end tests use the real Nest apps and the real database. They cover registration returning a JWT, Bearer access, missing and invalid tokens, two devices, single-session revocation, logout, logout-all, expired and bad signatures, unknown and cross-user session ids, disabled accounts, role changes, password change, recovery and reuse of a recovery token, last administrator, `/api` and `/api/v1`, and a concurrent pair of resets. The gateway suite checks Bearer login, a revoked token, and that Swagger marks login as public and logout as Bearer.

Jest runs as `node --experimental-vm-modules ../../node_modules/jest/bin/jest.js` because Nest 12 is ESM-only.

### Measured session validation

The users-service acceptance test times 50 sequential `validateSession` calls against local Postgres. A run on this machine recorded **p50 0.63 ms** and **p95 0.80 ms**. The test fails if p95 is 100 ms or higher.

Login latency is dominated by scrypt and was not given a separate budget. A multi-user throughput run and a separate gateway-overhead sample were not recorded. Each protected gateway call pays for a local JWT verify plus one HTTP request that checks the active session. Auction Service sends its session-validation request over RabbitMQ and uses a bounded RPC timeout.

## Docker

Postgres, Mailpit, RabbitMQ, Users Service, Auction Service, and the gateway are in `docker-compose.yml`. Images are tagged `auctioncenter-users-service:${IMAGE_VERSION:-dev}`, `auctioncenter-auction-service:${IMAGE_VERSION:-dev}`, and `auctioncenter-api-gateway:${IMAGE_VERSION:-dev}`.
Postgres, Mailpit, the users service, the gateway, and the media
service are in `docker-compose.yml`. Images are tagged
`auctioncenter-users-service:${IMAGE_VERSION:-dev}`,
`auctioncenter-api-gateway:${IMAGE_VERSION:-dev}`, and
`auctioncenter-media-service:${IMAGE_VERSION:-dev}`.

The Catalog Assistant Service is also included in `docker-compose.yml`.
Its image is tagged `auctioncenter-catalog-assistant-service:${IMAGE_VERSION:-dev}`.
Configure `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL` in `backend/.env`.
The service does not require a database or persistent storage.

```bash
docker compose build
docker compose up -d
```

Set `IMAGE_VERSION` to tag a build. The gateway waits until the
users health check passes. The users and media services wait
until Postgres is ready, then migrate on startup. Postgres data
stays in the `postgres_data` volume. Uploaded media files stay
in the `media_storage` volume.

### Local deployment

Run the following commands from the `backend/` directory. Before starting,
copy `.env.example` to `.env` if it does not exist and configure the local
passwords and shared secrets as described in the Environment section. Do not
commit `.env`. If port 5432 is already in use on the host, set
`POSTGRES_PORT=5433` in `.env`; the internal database port remains 5432.

```bash
docker compose up -d postgres rabbitmq users-service
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/auction-service/migrations/001_create_auction_service_tables.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/auction-service/migrations/002_convert_status_columns_to_enums.sql
docker compose up -d --build --wait
```

Apply the Auction Service migration with its database role before starting the
full Compose stack. Auction Service verifies the schema at startup and never
applies migrations automatically. PostgreSQL must be healthy before the users
service starts. The users service applies its own migrations, starts the
RabbitMQ RPC consumer, and bootstraps the administrator account; the gateway
and Auction Service wait for Users Service health.

The Media Service also waits for PostgreSQL and runs its database migrations
before starting Uvicorn on port 3002. Existing PostgreSQL installations must
have the dedicated media service database user and required permissions.

### Versioned deployment

From the `backend/` directory, using PowerShell:

```powershell
$env:IMAGE_VERSION = git rev-parse --short HEAD
docker compose build api-gateway users-service auction-service
docker compose build api-gateway users-service media-service
docker compose build catalog-assistant-service
docker compose up -d --no-build --wait
```

Build from a committed revision to keep the image tag traceable to the source.
The Auction Service tables must already have been created with the manual SQL
migration before starting the full Compose stack.

### Container smoke tests

From the `backend/` directory, with Bash and curl available:

```bash
bash scripts/smoke-container.sh
```

The script checks the gateway, users and Auction Service health endpoints and
both database connections.
The script checks the gateway, users service, and media service health
endpoints, as well as the users and media service database connections.
The smoke tests also verify the Catalog Assistant Service health
endpoint on port 3004 without calling Gemini.

### Rollback

To deploy a previously built and retained version of the backend images,
use PowerShell:

```powershell
$env:IMAGE_VERSION = "previous-commit-tag"
docker compose up -d --no-build --wait
```

Replace `previous-commit-tag` with the actual retained image tag. All required
application images must be available locally and compatible with the
current database schema and configuration. Database migrations are not
automatically rolled back.

Use `docker compose down` to stop the deployment while retaining named volumes.
Avoid `docker compose down -v` unless permanent deletion of database data
and uploaded media files is intended.

Kubernetes is not used.

## CI

Run the four npm scripts above. End-to-end tests need PostgreSQL and `apps/users-service/.env` (the gateway suite loads that file for the database password). The backend CI workflow is defined in `.github/workflows/backend-ci.yml` at the repository root.

## Commands

```bash
cd backend
docker compose up -d postgres mailpit
npm run start:users
npm run start:gateway
npm run start:auction
```

Gateway: `http://localhost:3000/api`  
Users service (internal): `http://localhost:3001/api/v1`  
Auction service (direct): `http://localhost:3003/api/v1`
Swagger: `http://localhost:3000/api/docs`, `http://localhost:3001/api/docs`, and `http://localhost:3003/api/docs`
Mailpit: `http://localhost:8025`

If another process is already listening on IPv4 port 3000, `http://127.0.0.1:3000` reaches that process even while the gateway container is healthy. Free the port, then start the gateway again.

Callers of the users service, other than its health and Swagger routes, must send `x-internal-service-token`. The gateway adds that header. Do not publish the users service port beyond the local machine.

Authentication and versioning decisions are in `../docs/adr/0002-backend-auth-and-versioning.md`.