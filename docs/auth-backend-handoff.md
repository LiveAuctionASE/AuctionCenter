# Authentication, account access, and permissions: backend handoff

Status: frontend contract implemented on `feat/frontend-auth-account-access`; backend integration required. This document proposes the shared HTTP contract for backend review. It does not claim that backend endpoints, SMTP delivery, database persistence, or mobile screens already exist.

## What the frontend now provides

- Web login, public bidder registration, server logout, cookie session restoration, CSRF headers, expiry handling, protected routes, and safe return after login.
- `/account`: name/email editing with current-password proof; authenticated password change followed by sign-in again.
- `/admin`: account search, role assignment, and active/disabled status.
- `/catalogue`: create/edit draft or ready lots in draft auctions.
- `/management` and `/management/auctions/:id`: terms preparation, publication, registration approval/rejection/revocation, and dispute resolution.
- Auction and lot pages: read terms, accept a specific version, request approval, view status/reasons, refresh status, submit an approved bid, raise disputes, and read resolutions.
- Existing forgot/reset password screens. Only the server can deliver email and enforce token expiry/single use.

Public auction reads now use the API by default. `VITE_USE_SAMPLE_AUCTIONS=true` enables fixtures only in Vite development mode. Browser tests opt into fixtures explicitly. Authentication, registration, and staff operations never automatically fall back to simulated success. An explicit development-only `VITE_USE_MOCK_API=true` mode is available for manual frontend testing, with a visible demo panel and a browser-only reset outbox. Turn it off for backend acceptance tests; it is excluded from production builds and does not implement real cookies, email or server security.

## Contract conventions

Base URL: `http://localhost:3000/api` locally, matching the current gateway prefix. URI versioning remains a future backend decision; do not add `/v1` until both clients and the gateway agree. Set `VITE_API_BASE_URL` before building. Endpoint paths below are relative to that base. Browser origin is normally `http://localhost:5173`, `http://127.0.0.1:5173` in Playwright, or `http://localhost:8080` in the container. Use the same hostname for web and API during local cookie testing.

Return the JSON object or array directly, without a `data` envelope. IDs are opaque strings. Dates are ISO 8601 UTC strings. Money is represented in euro units with at most two decimal places at the HTTP boundary; use integer cents/decimal arithmetic internally. All identifiers in paths must be checked for ownership and auction membership.

### User and role model

```ts
type Role = 'bidder' | 'cataloguer' | 'auction-manager' | 'admin';
type User = {
  id: string;
  name: string;
  email: string;
  roles: Role[];
  status: 'active' | 'disabled';
};
type Session = { user: User | null; csrfToken: string };
```

Roles are additive. `admin` manages accounts; it does not implicitly grant cataloguing, auction management, or bidding. Assign those roles explicitly if needed. Public registration must always create an active bidder and must ignore/reject supplied staff roles or account status. Bootstrap the first administrator through a protected seed/admin procedure. Preserve at least one active administrator; reject removal/disablement of the last one with 409.

### Cookies, sessions, CSRF, CORS

1. `GET /auth/session` always returns 200 with a fresh/current CSRF token and either a complete active User or `user: null`. It must establish an anonymous session if needed. Do not return 401 for a guest here. Return no cached personal data (`Cache-Control: no-store`).
2. Use an opaque server-side session cookie: HttpOnly, Secure in HTTPS environments, appropriate SameSite and Path settings, explicit expiry, and server-side invalidation. Development HTTP may require Secure=false. Production deployments should put web and API on the same site; cross-site cookies require SameSite=None; Secure and can be restricted by browsers.
3. The web client sends `withCredentials: true` and `X-CSRF-Token` on every POST/PATCH/PUT/DELETE, including login, registration, recovery, and logout. It bootstraps a token first and deduplicates concurrent bootstrap requests. Check the token against the session and validate allowed origins. Rotate the session identifier and CSRF token on successful login/registration. The client reloads CSRF before its next mutation.
4. Allow exact configured frontend origins with credentials. Never combine credentials with wildcard `Access-Control-Allow-Origin`. Allow `Content-Type`, `X-CSRF-Token` and GET/POST/PATCH/PUT/OPTIONS. OPTIONS must work without authentication or CSRF.
5. A protected request with a missing, expired, disabled or revoked session returns 401. The frontend clears access and redirects protected pages to login. Insufficient role/ownership returns 403. Do not use 401 for an incorrect current password: return 403 with `CURRENT_PASSWORD_INVALID`.
6. Logout invalidates the server session and clears its cookie before responding. Password changes and successful password recovery invalidate all account sessions and recovery tokens. Account disablement and role changes take effect on subsequent requests; do not rely on stale role claims from login.
7. Do not put credentials, session IDs, reset tokens or personal data in application logs. Redact token query parameters from gateway access logs. Do not cache authentication/recovery responses.

## Authentication and account endpoints

| Method and path | Request JSON | Success | Expected failure |
| --- | --- | --- | --- |
| GET `/auth/session` | none | 200 Session | 5xx for service failure, not a fabricated guest |
| POST `/auth/register` | `{name,email,password}` | 201 User; establishes session | 409 duplicate email; 422 validation |
| POST `/auth/login` | `{email,password}` | 200 User; establishes session | 401 generic invalid credentials; 429 throttled |
| POST `/auth/logout` | none | 204; invalidate cookie/session | Already expired can return 401; frontend treats it as logged out |
| PATCH `/account` | `{name,email,currentPassword}` | 200 complete updated User | 403 wrong password; 409 duplicate email; 422 invalid values |
| POST `/account/change-password` | `{currentPassword,password}` | 204; invalidate all sessions | 403 wrong current password; 422 invalid new password |
| POST `/auth/forgot-password` | `{email}` | 204 regardless of account existence | 429/5xx for operational failures |
| POST `/auth/reset-password` | `{token,password}` | 204; consume token and change password atomically | 400 invalid/expired/used token; 422 weak password |
| GET `/admin/accounts` | none | 200 User[] | Admin only |
| PATCH `/admin/accounts/:userId` | `{roles,status}` | 200 complete updated User | Admin only; 409 last active admin or conflicting update |

Trim names/emails and validate them server-side. Enforce case-insensitive normalized email uniqueness with a database constraint. Never trim or transform passwords. The UI currently requires at least eight characters for a new password; server policy must be at least as strict and agree with the UI. Use a maintained password-hashing implementation with per-password salts. Verify current-password proof for profile/email changes and password changes. A changed email becomes the registered recovery address; invalidate old recovery links when it changes. If email verification is added, agree on the pending-email schema and UI first; the current contract applies the email update immediately after password proof.

### Password recovery and local mailbox

Backend/notification developers must supply an SMTP test mailbox service, its browser URL, and SMTP host/port. Use a local mail sink; no real outbound provider is required for the demonstration. Configure a trusted `WEB_APP_ORIGIN` and generate links such as `http://localhost:5173/reset-password?token=<opaque-token>`. Never build this origin from an untrusted request Host or user-supplied redirect.

Generate high-entropy random tokens, store only their hashes with user ID, expiry, and consumed timestamp, and use a documented short expiry (proposed: 30 minutes). Check expiry with server time. Consume the token and update the password in one database transaction so two concurrent redemptions cannot both succeed. Invalid, expired, previously used, or invalidated tokens all return the same 400 response. A new request should invalidate prior outstanding tokens for that account. Rate-limit both request and redemption endpoints. Keep responses and observable timing comparable for known/unknown email addresses.

Demo sequence: register an account, request recovery, open the email in the local mailbox, follow the link, reset the password, prove the old password fails and the new password works, then prove replaying the same link fails. Repeat with an expired token using a controlled test clock. The web tests only mock these outcomes; they do not prove delivery or token lifecycle enforcement.

## Auction access and bidding endpoints

Types are defined exactly in `frontend/src/types/access.ts`; public auction/lot types are in `frontend/src/types/auction.ts`.

```ts
type AuctionTerms = { version: string; text: string };
type AuctionRegistration = {
  id: string; userId: string; bidderName: string; bidderEmail: string;
  termsVersion: string; acceptedAt: string;
  status: 'pending' | 'approved' | 'rejected' | 'revoked'; reason?: string;
};
type Dispute = {
  id: string; userId: string; bidderName: string; message: string;
  status: 'open' | 'resolved' | 'dismissed'; resolution?: string;
};
```

| Method and path | Request JSON | Success / authorization |
| --- | --- | --- |
| GET `/auctions` | none | Auction[]; published public auctions only |
| GET `/auctions/:id` | none | Auction; 404 if unavailable |
| GET `/auctions/:id/lots` | none | Lot[]; only lots belonging to this public auction |
| GET `/lots/:lotId` | none | Lot; 404 if unavailable |
| GET `/auctions/:id/terms` | none | AuctionTerms; public published auction |
| GET `/auctions/:id/registration` | none | Current bidder's AuctionRegistration or JSON null with 200 |
| POST `/auctions/:id/registration` | `{termsVersion,accepted:true}` | 201 pending AuctionRegistration; active bidder only |
| GET `/auctions/:id/disputes/mine` | none | Current bidder's Dispute[]; empty if none |
| POST `/auctions/:id/disputes` | `{message}` | 201 Dispute; registered bidder, current user owns it |
| POST `/lots/:lotId/bids` | `{amount}` | 201 `{id,amount}`; server must enforce every bid condition |

Use a uniqueness constraint on `(auctionId,userId)`. Record accepted terms version and server timestamp. Never accept approval state, user ID, accepted timestamp, bidder identity, or staff role from public request bodies. A duplicate registration for the same current terms is 409. If terms change, accepting the new version resets approval to pending. For rejected/revoked registrations under the same terms, the frontend shows the manager's reason; managers can reconsider them. Approval for one auction never grants access to another.

Before accepting **every** bid, check a valid active session, bidder role, auction/lot relationship, published/open auction and lot times, approval for that auction, current accepted terms, valid amount/currency precision, and current bid/increment rules. Check these against authoritative state in the same transaction/concurrency boundary as bid acceptance. A disabled button is only a convenience. Reject stale or closed-auction bids with 409 and role/approval failures with 403. Do not trust a stale gateway cache of registration approval. The provided BidForm is a basic submission entry point; live updates, proxy bidding, ordering rules and the complete bidding engine remain the bidding team's responsibility.

## Staff workflows

| Method and path | Request JSON | Success / required role |
| --- | --- | --- |
| GET `/catalogue/auctions` | none | ManagedAuction[]; cataloguer; available preparation auctions |
| GET `/catalogue/lots` | none | CatalogueLot[]; cataloguer |
| POST `/catalogue/lots` | LotInput | 201 CatalogueLot; cataloguer; draft auction only |
| PATCH `/catalogue/lots/:lotId` | LotInput | 200 CatalogueLot; cataloguer; unpublished lot in a draft auction |
| GET `/management/auctions` | none | ManagedAuction[]; auction-manager |
| GET `/management/auctions/:id/terms` | none | AuctionTerms or JSON null; auction-manager; supports draft auctions |
| PUT `/management/auctions/:id/terms` | `{text}` | 200 AuctionTerms; draft auction; server assigns a new opaque version |
| POST `/management/auctions/:id/publish` | none | 200 ManagedAuction; auction-manager; validate terms/lots/times first |
| GET `/management/auctions/:id/registrations` | none | AuctionRegistration[]; auction-manager |
| PATCH `/management/auctions/:id/registrations/:registrationId` | `{status,reason}` | 200 AuctionRegistration; approved/rejected/revoked; manager only |
| GET `/management/auctions/:id/disputes` | none | Dispute[]; auction-manager |
| PATCH `/management/auctions/:id/disputes/:disputeId` | `{status,resolution}` | 200 Dispute; resolved/dismissed; manager only |

`ManagedAuction = Auction & {status:'draft'|'published'|'closed'}`. `CatalogueLot = Lot & {status:'draft'|'ready'|'published'}`. `LotInput` contains `auctionId,lotNumber,title,description,startingPrice,closesAt,status` where client-selectable status is only draft/ready. Draft auction creation belongs to the auction feature; seed at least one draft auction so cataloguers can prepare lots and managers can publish it. The editor does not implement image upload; existing public lot image display remains supported.

Validate lot number uniqueness per auction, positive integer lot numbers, finite positive two-decimal prices, complete text, valid UTC timestamps, and closing times within the auction schedule. Return 409 on stale edits or disallowed lifecycle changes. Publish only after all required lots are ready; publish lots and auction atomically. Published terms are immutable in this UI. If another tool changes them, invalidate approval and require new acceptance. Require a reason on rejection/revocation and nonempty resolution on dispute closure. Validate each nested ID belongs to its auction. Record who changed roles, publication state, registration decisions, and dispute outcomes in a server audit trail.

## Error contract

Use JSON `{code: string}` (optional safe `message` and field error details). UI behavior uses HTTP statuses, except `CURRENT_PASSWORD_INVALID` for the specific current-password message. Login 401 maps to invalid credentials; registration 409 maps to email already used; recovery 400 maps to invalid link. Other forms display general safe messages for 400/401/403/404/409/422/429/5xx. Return `CURRENT_PASSWORD_INVALID` with 403 without invalidating the current session. Do not return HTML error pages or stack traces. This client does not automatically retry writes after timeouts or CSRF errors; backend operations still need duplicate/concurrency protection.

## Service ownership and integration order

1. Users service: account persistence, credential hashing, roles, active status, sessions, CSRF, admin APIs, password changes and recovery token lifecycle.
2. Gateway: `/api` routing, credentialed CORS, request limits, session validation and permission forwarding. Internal services must also enforce their own ownership/business permissions.
3. Notification service: local SMTP mailbox and reset email delivery, with a durable handoff/outbox if delivery is asynchronous.
4. Auction service: auction/lot lifecycle, immutable versioned terms, registrations, review decisions, disputes, and audit history.
5. Bidding service: authoritative approval/terms/account checks at bid acceptance, amount/increment rules, atomic/concurrent acceptance, live updates as a separate feature.
6. Frontend and backend developers together: run these browser flows against actual services without API interception before declaring the feature complete.

## Second application

This checkout contains only the web frontend. No mobile/second application was added. That team's implementation must expose registration, login/logout, account settings, password change, forgot password, and reset redemption using the same account identities and permission rules. Agree on native cookie storage or a separate native token transport without weakening server authorization. Add an allowlisted app/universal-link reset destination if required; do not accept arbitrary redirect URLs. Keep the web link as a working fallback. Test request/reset from both apps and cross-app password/session invalidation. This requirement remains open until the second app is implemented and tested.

## Acceptance checklist for backend delivery

- Real registration/login/logout with database state; normalized email conflicts; no public role escalation; password hashes never exposed.
- Session restoration on reload; expiry; CSRF rejection; credentialed CORS; no session after logout, password change/recovery, or disablement.
- API role matrix for every endpoint; users cannot read/update another account or another bidder's registrations/disputes; nested IDs cannot cross auctions.
- Local mailbox email delivery, trusted link origin, server-time expiry, invalid tokens, replay, and concurrent token redemption (exactly one success).
- Current-password validation, profile persistence, password-change old/new login behavior, and last-admin protection.
- Terms acceptance -> pending -> approved -> accepted bid; rejected/revoked/outdated terms/other auction all denied, including direct API calls and concurrent approval changes.
- Draft/ready/published lifecycle, publication validation, dispute creation/closure, and audit records.
- Both apps expose access/recovery flows; reset email links and session invalidation work across applications.

Frontend evidence lives in `tests/account-access.spec.ts`, `tests/auction-access.spec.ts`, `tests/staff-access.spec.ts`, existing `tests/auth.spec.ts`, and `tests/unit/`. These are mocked frontend/transport tests, not full-stack security or delivery tests. Add backend unit/integration tests and full-stack acceptance tests to the team's CI.
