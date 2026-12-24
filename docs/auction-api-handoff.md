# Remaining auction, bidding and staff APIs: backend handoff

This handoff lists work still missing from the backend in this checkout. Authentication, sessions, profile/password changes, administrator account management and password-recovery email through Mailpit are implemented and are outside this remaining-work list. See [the backend README](../backend/README.md) for setup and API documentation; the existing Bearer contract is in [the authentication decision record](adr/0002-backend-auth-and-versioning.md).

The frontend already has the pages and service calls below. There are no auction or bidding service implementations or gateway controllers for these routes yet. The media service does not provide these operations. The contracts below describe what those services must supply; browser demos and mocked tests do not establish backend readiness.

## Shared conventions for the remaining APIs

- Keep the frontend base URL `/api` (`http://localhost:3000/api` locally). Follow the gateway's existing `/api/v1` routing and unversioned alias conventions when adding controllers; the frontend calls remain unversioned.
- Return the JSON object or array directly, without a `data` envelope. Path identifiers are opaque strings; validate them and check nested auction/lot/registration/dispute relationships.
- Use ISO 8601 UTC strings for dates. Money crosses HTTP in euro units with at most two decimal places; use integer cents or decimal arithmetic internally.
- Reuse the implemented Bearer/session validation and current account/role state. Do not introduce a second authentication mechanism. Return 401 for missing/expired/revoked access and 403 for insufficient role or ownership.
- Roles remain additive: `bidder`, `cataloguer`, `auction-manager`, `admin`. Administrator status alone does not grant cataloguing, management or bidding access.
- Reuse the existing error shape `{statusCode,code,message,errors?}`; 422 field errors are `[{field,message}]`. Use 404 for unavailable resources, 409 for conflicting/stale operations, and 5xx for service failures. The frontend does not automatically retry writes.

## 1. Public auction and lot reads

Owner: auction/catalogue backend team, with public gateway routing.

| Method and path          | Success         | Required behavior                          |
| ------------------------ | --------------- | ------------------------------------------ |
| GET `/auctions`          | 200 `Auction[]` | Published public auctions only             |
| GET `/auctions/:id`      | 200 `Auction`   | 404 when unavailable                       |
| GET `/auctions/:id/lots` | 200 `Lot[]`     | Only public lots belonging to this auction |
| GET `/lots`              | 200 `Lot[]`     | Search published lots; see below           |
| GET `/lots/:lotId`       | 200 `Lot`       | 404 when unavailable                       |

Types are maintained in [auction.ts](../frontend/src/types/auction.ts):

```ts
type Auction = {
  id: string;
  title: string;
  description: string;
  startsAt: string;
  endsAt: string;
  lotCount: number;
  status?: "published" | "closed";
  lifecycle?: "published" | "open" | "closing" | "closed"; // see FE-10 below
};
type Lot = {
  id: string;
  auctionId: string;
  lotNumber: number;
  title: string;
  description: string;
  imageUrl?: string; // the main photo
  startingPrice: number;
  closesAt: string;
  conditionReport?: string;
  estimateLow?: number;
  estimateHigh?: number;
  photos?: { id: string; url: string }[]; // in display order
  mainPhotoId?: string | null;
};
```

Frontend consumers: `/auctions`, `/auctions/:id`, `/auctions/:id/lots/:lotId` and [auctionService.ts](../frontend/src/services/auctionService.ts). Draft auctions/lots must not leak through public reads.

**Detail pages (FE-08).** The auction page shows the description, start and end times, a status, the terms (from `GET /auctions/:id/terms`) and the public lots. The lot page shows the lot number, description, condition report, estimate range, starting price, closing time, a status, and a gallery that starts on `mainPhotoId` (or the first photo, or `imageUrl`). The status comes from the auction's `lifecycle` (FE-10): published is shown as Upcoming, open as Open for bidding, closing as Closing and closed as Ended. Without `lifecycle`, the frontend works it out from the times. A lot is closed after its `closesAt` or when its auction has closed. The optional fields may be missing; the page then shows a fallback text or the placeholder image. Never include `reservePrice` in these responses. GET `/lots/:lotId` returning a lot of another auction is shown as not found.

**Lot search** (`GET /lots`, public, no login; used by the FE-07 `/lots` page). Query parameters, all optional: `search` (up to 100 characters) matches lots whose title or description contains every word, ignoring case and accents. `auctionId` limits results to one public auction; an unknown or non-public auction returns an empty list, not an error. `minPrice` and `maxPrice` filter the starting price, both limits included; they are numbers of 0 or more with at most two decimals, and `minPrice` must not be above `maxPrice`. `sort` is `closing` (closing time, soonest first; the default), `price-asc`, `price-desc` or `title` (A to Z); ties are ordered by closing time, then title. Reject invalid prices, a reversed range or an unknown `sort` with 422 `INVALID_INPUT`. Build results from the same public field list as `GET /lots/:lotId`, so `reservePrice` and preparation status never appear. Filtering by the current (live) price belongs to the bidding feature. `frontend/src/demo/catalogSearch.ts` shows the expected matching and order.

## 2. Versioned terms and per-auction bidder approval

Owner: auction backend team. Protected bidder routes require an active account with the bidder role.

| Method and path                   | Request JSON                   | Success / authorization                                              |
| --------------------------------- | ------------------------------ | -------------------------------------------------------------------- |
| GET `/auctions/:id/terms`         | none                           | 200 `AuctionTerms`; public published auction                         |
| GET `/auctions/:id/registration`  | none                           | 200 current bidder's `AuctionRegistration`, or JSON `null` when none |
| POST `/auctions/:id/registration` | `{termsVersion,accepted:true}` | 201 pending `AuctionRegistration`; bidder only                       |

```ts
type AuctionTerms = { version: string; text: string };
type AuctionRegistration = {
  id: string;
  userId: string;
  bidderName: string;
  bidderEmail: string;
  termsVersion: string;
  acceptedAt: string;
  status: "pending" | "approved" | "rejected" | "revoked";
  reason?: string;
};
```

Required server behavior:

- Enforce one registration per `(auctionId,userId)`. Record the accepted version and server timestamp; derive bidder identity from the authenticated account.
- Reject client-supplied approval state, user identity or accepted timestamp. Return 409 for a duplicate request under the same current terms.
- Accepting a new terms version resets approval to pending. Approval under old terms must never authorize a bid under new terms.
- Preserve rejection/revocation reasons for the bidder UI. Managers can reconsider those registrations through the review endpoint below.
- Approval is specific to one auction; it does not grant access to another. Users cannot read or change another bidder's registration.

Frontend consumer: the auction-access panel on auction and lot pages.

## 3. Catalogue preparation and auction management

Owner: auction/catalogue backend team. Types are maintained in [access.ts](../frontend/src/types/access.ts).

| Method and path                                                | Request JSON      | Success / required role                                                          |
| -------------------------------------------------------------- | ----------------- | -------------------------------------------------------------------------------- |
| GET `/catalogue/auctions`                                      | none              | 200 `ManagedAuction[]`; cataloguer; available preparation auctions               |
| GET `/catalogue/lots`                                          | none              | 200 `CatalogueLot[]`; cataloguer                                                 |
| POST `/catalogue/photos`                                       | multipart `file`  | 201 `LotPhoto`; cataloguer; 413 `FILE_TOO_LARGE`, 415 `UNSUPPORTED_FILE_TYPE`    |
| POST `/catalogue/lots`                                         | `LotInput`        | 201 `CatalogueLot`; cataloguer; draft auction only                               |
| PATCH `/catalogue/lots/:lotId`                                 | `LotInput`        | 200 `CatalogueLot`; cataloguer; unpublished lot in a draft auction               |
| GET `/management/auctions`                                     | none              | 200 `ManagedAuction[]`; auction-manager                                          |
| POST `/management/auctions`                                    | `AuctionInput`    | 201 `ManagedAuction` with status `draft`; auction-manager                        |
| PATCH `/management/auctions/:id`                               | `AuctionInput`    | 200 `ManagedAuction`; draft only, else 409 `ALREADY_PUBLISHED`; auction-manager  |
| GET `/management/auctions/:id/terms`                           | none              | 200 `AuctionTerms` or JSON `null`; auction-manager; supports draft auctions      |
| PUT `/management/auctions/:id/terms`                           | `{text}`          | 200 `AuctionTerms`; draft auction; server assigns a new opaque version           |
| GET `/management/auctions/:id/lots`                            | none              | 200 `ManagedLot[]` in lot-number order; auction-manager                          |
| PUT `/management/auctions/:id/closing-schedule`                | `ClosingSchedule` | 200 `ManagedAuction`; draft only; sets every lot's `closesAt`; auction-manager   |
| GET `/management/auctions/:id/publication-check`               | none              | 200 `PublicationCheck`; draft only; auction-manager                              |
| POST `/management/auctions/:id/publish`                        | none              | 200 `ManagedAuction`; 409 `PUBLICATION_BLOCKED` with `problems`; auction-manager |
| GET `/management/auctions/:id/registrations`                   | none              | 200 `AuctionRegistration[]`; auction-manager                                     |
| PATCH `/management/auctions/:id/registrations/:registrationId` | `{status,reason}` | 200 `AuctionRegistration`; status is approved/rejected/revoked; auction-manager  |

```ts
type ManagedAuction = Auction & {
  status: "draft" | "published" | "closed";
  lifecycle: "draft" | "published" | "open" | "closing" | "closed";
  closingSchedule: ClosingSchedule | null;
};
type ClosingSchedule = {
  firstClosesAt: string; // UTC ISO 8601, closing time of the lowest lot number
  intervalMinutes: number; // whole minutes, 1 or more, between successive lots
};
type ManagedLot = {
  id: string;
  lotNumber: number;
  title: string;
  status: "draft" | "ready" | "published";
  closesAt: string;
};
type PublicationCheck = { ready: boolean; problems: PublicationProblem[] };
type PublicationProblem = {
  code: string; // see the list below
  field?: string; // the missing field, such as "description" or "photos"
  lot?: { id: string; lotNumber: number; title: string };
  message?: string; // shown for codes the frontend does not know
};
type CatalogueLot = Lot & { status: "draft" | "ready" | "published" };
type LotInput = {
  auctionId: string;
  lotNumber: number;
  title: string;
  description: string;
  conditionReport: string;
  startingPrice: number;
  estimateLow: number;
  estimateHigh: number;
  reservePrice: number | null; // staff-only, never in public responses
  closesAt: string;
  status: "draft" | "ready";
  photoIds: string[]; // photo order
  mainPhotoId: string | null; // null or one of photoIds
};
type LotPhoto = { id: string; url: string };
// CatalogueLot also has every LotInput field except photoIds, plus photos: LotPhoto[] in display order.
type AuctionInput = {
  title: string;
  description: string;
  startsAt: string; // UTC ISO 8601
  endsAt: string; // UTC ISO 8601
};
```

Required server behavior:

- Until the auction creation endpoints below exist, supply at least one draft auction through an auction-team seed procedure.
- Auction creation and editing (FE-05: `/management/auctions/new` and `/management/auctions/:id/edit`) use `POST /management/auctions` and `PATCH /management/auctions/:id`. Always create auctions as `draft`, and never accept `id`, `status` or `lotCount` from the body. Reject missing text, or an `endsAt` that is not after `startsAt`, with 422. Only draft auctions can be edited; otherwise return 409 `ALREADY_PUBLISHED`. Lot scheduling and publication checks are FE-10, below.
- Validate positive integer lot numbers, uniqueness per auction, complete text, finite positive two-decimal prices, valid UTC timestamps and closing times within the auction schedule.
- Lot details (FE-06): also require a condition report, finite positive two-decimal EUR estimates with the lower estimate not above the upper one, and an optional reserve not below the starting price. Return 409 `LOT_NUMBER_TAKEN` for a lot number already used in the auction, 422 `CLOSING_TIME_OUTSIDE_AUCTION` for a closing time outside the schedule, and 409 `LOT_NOT_EDITABLE` when a published lot is edited.
- Lot photos (FE-06) are uploaded one by one with `POST /catalogue/photos` before the lot is saved; saving the lot attaches them by id in the given order. Accept only `image/jpeg`, `image/png` and `image/webp` (check the file content, not just the name), at most 5 MB each and at most 10 per lot; the frontend enforces the same limits. Return a `url` the browser can display. The gateway can forward uploads to the media service's `POST /api/media/upload`, which does not validate type or size or serve files yet. Delete uploads that are never attached to a lot. Marking a lot `ready` requires at least one photo (422 `PHOTO_REQUIRED`).
- `reservePrice` is staff-only. Return it only from catalogue endpoints, and build public lot responses (`GET /auctions/:id/lots`, `GET /lots/:id`) from an explicit list of public fields so it can never leak. Public lots may include `conditionReport`, the estimates, `photos` and `mainPhotoId` for FE-08, with `imageUrl` set to the main photo.
- Reject edits outside the allowed lifecycle with 409. Publish only after validating required terms, ready lots and times; publish the auction and its lots atomically.
- Staggered closing (FE-10): `PUT /management/auctions/:id/closing-schedule` sorts the auction's lots by lot number and sets their closing times to `firstClosesAt`, then every `intervalMinutes` after it. Store the schedule and return it as `closingSchedule`. Reject a missing or invalid time, or an interval that is not a whole number of 1 or more, with 422 `INVALID_INPUT`; reject any calculated time before `startsAt` or after `endsAt` with 422 `CLOSING_TIME_OUTSIDE_AUCTION` and change nothing. Only draft auctions: otherwise 409 `ALREADY_PUBLISHED`. The frontend shows a preview with the same calculation before saving.
- Publication checks (FE-10): `GET /management/auctions/:id/publication-check` returns `ready: true` only when nothing is missing, otherwise every problem. `POST .../publish` runs the same check and, if anything is missing, returns 409 `{code:"PUBLICATION_BLOCKED", problems}` and publishes nothing. Codes the frontend understands: `TERMS_MISSING`, `AUCTION_INFO_MISSING` (with `field`: `title`, `description`, `startsAt` or `endsAt`), `AUCTION_ENDED` (end time passed), `NO_LOTS`, `LOT_NOT_READY`, `LOT_INFO_MISSING` (with `field`: `title`, `description`, `conditionReport`, `startingPrice`, `estimateLow`, `estimateHigh` (a price that is missing or not above 0), `closesAt` or `photos`; check every required field, not only the ones a form would catch), `LOT_CLOSING_TIME_OUTSIDE_AUCTION` and `SCHEDULE_OUTDATED` (a lot's closing time no longer matches the saved schedule, for example after a lot was added). Lot problems include `lot`. Other codes are shown with their `message`. `frontend/src/demo/managementRoutes.ts` shows the expected rules.
- Lifecycle (FE-10): return `lifecycle` on every auction, worked out by the server: `draft`; `published` before `startsAt`; `open` from `startsAt` until the first lot closes; `closing` while lots are closing one after another; `closed` when the last lot has closed, the auction has ended or `status` is `closed`. Public auctions never have `draft`. The frontend shows it as is. Late-bid extensions (soft close) are a separate feature.
- Published terms are immutable in this UI. If another tool changes them, invalidate previous approval and require acceptance of the new version.
- Require reasons when rejecting or revoking a registration. Validate that each registration belongs to the auction in the path.
- Audit publication, terms and registration decisions with the acting staff account and time.

Frontend consumers: `/catalogue`, `/management`, `/management/auctions/new`, `/management/auctions/:id` and `/management/auctions/:id/edit`. The lot editor uploads photos with `POST /catalogue/photos` (rules above); public pages show the main photo as `imageUrl`.

## 4. Approved-bid submission

Owner: bidding backend team, coordinated with the auction and users services.

| Method and path          | Request JSON | Success / authorization                                       |
| ------------------------ | ------------ | ------------------------------------------------------------- |
| POST `/lots/:lotId/bids` | `{amount}`   | 201 `{id,amount}`; approved active bidder under current terms |

Before accepting **every** bid, check authoritative state for:

- A valid active session/account and bidder role.
- The lot's auction membership, publication state and open auction/lot times.
- Approval for that auction and acceptance of its current terms version.
- Valid amount/currency precision and the current bid/increment rules.

Enforce these within the transaction/concurrency boundary used for bid acceptance. An approval or account change must not leave a window for unauthorized bids. Reject stale or closed-auction bids with 409 and role/approval failures with 403. Do not trust a disabled frontend button or cached approval.

The frontend provides a basic bid form and displays success only after API confirmation. Live bid updates, proxy bidding, ordering rules and the complete bidding engine need separate frontend/API contracts; they are not implemented by this form.

## 5. Bidder disputes and manager resolutions

Owner: auction backend team.

| Method and path                                      | Request JSON          | Success / authorization                            |
| ---------------------------------------------------- | --------------------- | -------------------------------------------------- |
| GET `/auctions/:id/disputes/mine`                    | none                  | 200 current bidder's `Dispute[]`; empty when none  |
| POST `/auctions/:id/disputes`                        | `{message}`           | 201 `Dispute`; registered bidder in this auction   |
| GET `/management/auctions/:id/disputes`              | none                  | 200 `Dispute[]`; auction-manager                   |
| PATCH `/management/auctions/:id/disputes/:disputeId` | `{status,resolution}` | 200 `Dispute`; resolved/dismissed; auction-manager |

```ts
type Dispute = {
  id: string;
  userId: string;
  bidderName: string;
  message: string;
  status: "open" | "resolved" | "dismissed";
  resolution?: string;
};
```

Derive ownership from the authenticated account, check registration and auction membership, require a nonempty message and a nonempty resolution when closing a dispute, and audit the manager's decision. Bidders may only read their own disputes and resolutions. Nested dispute IDs must not cross auctions.

## 6. Persistent staff decision audit trail

Owner: users, auction and bidding backend teams for the operations each service owns.

The earlier handoff required a server audit trail, but this checkout has no persistent audit implementation. Administrator role/status updates work; recording who made those changes remains open. Auction publication, terms, registration decisions and dispute outcomes also need audit records when those services are added.

Record the acting staff account, target account/resource, action, relevant before/after state and server timestamp. Persist the audit event with the corresponding change so a failed operation does not appear successful in the audit history. Never include passwords, access tokens or recovery tokens. This does not require replacing the working admin endpoints; no new audit-view UI/API is specified by this handoff.

## Delivery order and acceptance still required

1. Implement auction persistence/public reads and gateway routes; supply a draft auction for preparation.
2. Implement catalogue preparation, terms and atomic publication.
3. Implement auction-specific registration and manager decisions.
4. Implement authoritative, concurrency-safe bid acceptance.
5. Implement disputes and resolutions, and persist staff audit events across the affected services.
6. Run the existing frontend against each real service and add full-stack tests without API interception or browser demo data.

Remaining acceptance scenarios:

- [ ] Public reads show published content only; missing resources and service failures produce correct frontend states.
- [ ] Cataloguer creates/edits a draft lot, marks it ready, and a manager publishes it with valid terms. Invalid lifecycle changes and stale edits are rejected.
- [ ] Bidder accepts terms, becomes pending, is approved by a manager and submits a confirmed bid.
- [ ] Pending, rejected, revoked, outdated-terms and other-auction registrations cannot bid, including through direct API calls.
- [ ] Concurrent approval/terms/account changes cannot permit an unauthorized bid; competing bids follow the bidding team's ordering rules.
- [ ] Manager reasons appear for the affected bidder; registration and dispute IDs cannot be substituted across users/auctions.
- [ ] Registered bidder opens a dispute, manager resolves/dismisses it, and the bidder sees the result.
- [ ] Each new protected route enforces its explicit role and ownership rules, including current disabled/revoked account state; audit records identify staff decisions.
- [ ] Existing administrator role/status changes and new auction staff decisions persist an audit event with the actor, target, change and time.

The existing [auction access tests](../frontend/tests/auction-access.spec.ts) and [staff access tests](../frontend/tests/staff-access.spec.ts) describe frontend behavior using intercepted responses. The [browser demo tests](../frontend/tests/demo.spec.ts) exercise simulated workflows. Neither suite proves these missing services work. Extend [the real-backend browser suite](../frontend/tests/backend.spec.ts) as each API becomes available.

## Related work outside these missing APIs

The second/mobile application is not present in this checkout. If required for the project, that client team must consume the already implemented users-service APIs, agree on secure token storage and approved reset-link destinations, and verify cross-application recovery/session invalidation. It does not need a duplicate authentication backend.

The local Mailpit recovery flow is delivered. Sending to real external inboxes is deployment configuration with a real SMTP provider; no new password-recovery endpoint is needed. A separate notification service/outbox can be planned if required for broader notifications or asynchronous delivery, but is not a blocker for the working local recovery flow.
