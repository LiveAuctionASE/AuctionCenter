# Auction Service

NestJS service for auctions, lots, bidder registrations, lot media references, and immutable lot change history. It follows the backend's `/api` prefix and controller-level `v1` route convention. The service listens on port `3003`; Swagger is at `/api/docs`.

## Architecture and access

- PostgreSQL access uses `auction_service_user` and is limited in application queries to the five Auction Service tables.
- Every protected request asks Users Service to validate the Bearer token and active session over RabbitMQ request-response RPC (`users.auth.validate_access_token` on `users.rpc`). The shared internal service token is sent in an AMQP header; calls time out after `RABBITMQ_REQUEST_TIMEOUT_MS`.
- Roles are existing LiveBid roles: `cataloguer`, `auction-manager`, and `admin` manage auction content; `admin` and `auction-manager` review registrations; bidders manage their own registrations.
- Public auction and lot reads only return published content. Public lot responses omit reserve price.
- Media upload remains in Media Service. This service only stores media UUID references.
- The API Gateway does not proxy Auction Service routes yet. For now the service is directly available at `http://localhost:3003/api/v1`; gateway/frontend integration requires a separate gateway routing change.
- `GET /api/v1/internal/auctions/:auctionId/bidding-context?bidderId=:uuid` provides auction/lot lifecycle, pricing, and registration eligibility to Bidding Service using the existing internal service token. There is no Bidding Service consumer in this repository yet.
- RabbitMQ currently carries this Users Service authentication RPC only. `libs/messaging-contracts` contains the shared queue, pattern, and Zod contracts for future service RPCs. No event contract or Outbox Pattern is configured yet.

## Database setup

The migrations define only `auctions`, `lots`, `auction_registrations`, `lot_media`, and `lot_change_history`; they do not create or alter Media Service or Users Service tables. Migration 001 creates the enum-backed schema for new installations. Migration 002 also upgrades databases that already have the text-based Auction Service schema. Apply both in order with the Auction Service database role:

```bash
cd backend
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/auction-service/migrations/001_create_auction_service_tables.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f apps/auction-service/migrations/002_convert_status_columns_to_enums.sql
```

The service checks table presence at startup and never runs schema migrations automatically. Configure `DATABASE_URL` in the shell with the connection details for `auction_service_user`; do not commit credentials.

## Run

From `backend/`, configure `.env` as described in the backend README, then apply the SQL migration above and run:

```bash
npm run start:auction
```

For a direct local run, copy `.env.example` to `.env` in this directory and set `DB_PASSWORD`, `INTERNAL_SERVICE_TOKEN`, and `RABBITMQ_URL` to the values used by PostgreSQL, Users Service, and RabbitMQ. It uses `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD`; `MEDIA_SERVICE_URL` defaults to `http://127.0.0.1:3002`.

Docker Compose starts it on `http://localhost:3003/api`. The API Gateway remains unchanged and does not route these calls.

## HTTP API

All paths below are under `/api`; as in the Users Service, the service accepts both `/api/v1/...` and its `/api/...` alias. Protected endpoints require `Authorization: Bearer <accessToken>`.

| Method | Path | Access |
|---|---|---|
| POST | `/v1/auctions` | Auction staff; creates `DRAFT` |
| GET | `/v1/auctions` | Public published list; staff also see drafts |
| GET | `/v1/auctions/:id` | Public published detail; staff can read drafts |
| PATCH | `/v1/auctions/:id` | Auction staff; draft only |
| DELETE | `/v1/auctions/:id` | Auction staff; deactivates an empty draft |
| POST | `/v1/auctions/:id/publish` | Auction staff; requires terms and a published lot |
| POST | `/v1/auctions/:id/cancel` | Auction staff; before start only |
| POST | `/v1/auctions/:id/open` | Auction staff; published auction inside its scheduled window |
| POST | `/v1/auctions/:id/close` | Auction staff; at or after scheduled end |
| GET | `/v1/auctions/:id/lots` | Public published lots; staff can see drafts |
| GET | `/v1/auctions/:id/registrations` | Auction staff |
| POST | `/v1/auctions/:auctionId/lots` | Auction staff; creates `DRAFT`, optional media UUIDs |
| GET | `/v1/lots` | Public published lots; staff can see drafts |
| GET | `/v1/lots/:id` | Public published detail; staff can see drafts and reserve price |
| PATCH | `/v1/lots/:id` | Auction staff; while parent auction is draft |
| DELETE | `/v1/lots/:id` | Auction staff; draft soft deactivation with history |
| POST | `/v1/lots/:id/publish` | Auction staff; requires lot details and a valid closing time |
| POST | `/v1/lots/:id/withdraw` | Auction staff; unstarted draft auction only |
| GET | `/v1/lots/:id/history` | Auction staff; paginated, read-only |
| POST | `/v1/lots/:lotId/media` | Auction staff; UUID associations only |
| GET | `/v1/lots/:lotId/media` | Public for published lot, staff for drafts |
| PATCH | `/v1/lots/:lotId/media/:mediaId` | Auction staff; display order / primary media |
| DELETE | `/v1/lots/:lotId/media/:mediaId` | Auction staff; removes association only |
| POST | `/v1/auctions/:auctionId/registrations` | Authenticated bidder; current user is inferred |
| GET | `/v1/registrations/me` | Authenticated bidder |
| GET | `/v1/registrations/:id` | Owner or auction staff |
| POST | `/v1/registrations/:id/approve` | Admin or auction-manager |
| POST | `/v1/registrations/:id/reject` | Admin or auction-manager; reason required |
| POST | `/v1/registrations/:id/withdraw` | Registration owner, before auction start |
| GET | `/v1/internal/auctions/:auctionId/bidding-context?bidderId=:uuid` | Internal service token; Bidding Service contract |

Responses use camelCase JSON fields. Lists return `{ "data": [...], "pagination": { "page", "limit", "total", "totalPages" } }`. Errors follow `{ "statusCode", "code", "message" }`; request schema failures return Nest's `422` validation response. Full operation details and Bearer authentication are in Swagger.

Example create auction request:

```json
{
  "title": "European Antique Auction",
  "description": "A collection of antique furniture and artwork.",
  "currencyCode": "EUR",
  "startsAt": "2027-01-15T10:00:00Z",
  "endsAt": "2027-01-15T18:00:00Z",
  "termsAndConditions": "Auction terms...",
  "termsVersion": "1.0"
}
```

Example create lot request:

```json
{
  "lotNumber": "LOT-001",
  "title": "Antique Wooden Chair",
  "description": "An antique wooden chair.",
  "conditionReport": "Good condition with minor scratches.",
  "estimateMin": 100,
  "estimateMax": 200,
  "startingPrice": 80,
  "reservePrice": 120,
  "media": [
    {
      "mediaId": "a1b2c3d4-1111-4444-8888-123456789abc",
      "displayOrder": 0,
      "isPrimary": true,
      "attributes": { "caption": "Front view" }
    }
  ]
}
```

Upload media directly to Media Service first, then send the returned UUID in the lot's `media` array. The array controls display order, the single primary image, and per-image attributes. On lot update, supplying `media` replaces the full association list; send `[]` to remove every association. The older `mediaIds` shorthand remains supported and assigns array order with the first image as primary. Auction Service does not accept multipart files or delete Media Service files.

## Integration gaps

Media Service exposes a metadata lookup used by Auction Service to verify media UUIDs. The lookup only succeeds for active files uploaded by the authenticated user. Binary retrieval is still not implemented.

The API Gateway does not forward auction routes, and the frontend was not changed. The frontend currently calls the gateway and expects bare arrays for auction/lot lists, while this API returns the requested paginated `{ data, pagination }` object. Gateway routing and that response adaptation need a separate integration task. Lot output includes `closesAt` and auction output includes `lotCount` for current frontend field compatibility; `imageUrl` cannot be produced until Media Service exposes file metadata/retrieval.

The Users Service RPC is currently the only RabbitMQ contract. There is no event or Outbox setup and no Bidding Service consumer in the existing backend. The internal bidding-context REST contract is available, but its consumer and integration tests remain pending that service. Auction `OPEN` and `CLOSED` transitions and corresponding lot `OPEN` / `CLOSED` updates are available as validated staff operations, but they are not scheduled automatically. The `CLOSING`, `SOLD`, and `UNSOLD` transitions still need the lifecycle scheduler / Bidding event contract; the service does not invent an automated system actor or bid outcome.

## Checks

```bash
cd backend
npm run build:auction
npm run lint --workspace=apps/auction-service
npm run test --workspace=apps/auction-service
```

The Auction Service suite has unit, controller-contract, auth-guard, media-contract, and OpenAPI tests. It does not run PostgreSQL integration tests: no isolated Auction Service test database was provided, and the production/shared schema was deliberately left untouched.
