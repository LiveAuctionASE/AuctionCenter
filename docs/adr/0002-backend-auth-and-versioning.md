# AuctionCenter – Auth and Versioning

**Project:** AuctionCenter – Live Online Auction Platform

**Date:** 14 December 2026

**Status:** Proposed for team review

**Contains:**
- Bearer JWT checked against a database session
- Version written on the controller path

---

# ADR-001: Bearer JWT Checked Against a Database Session

## Context

AuctionCenter needs login, registration, logout, password recovery, and role checks.

A signed JWT that is trusted until it expires would stay valid after logout, a password change, or an account being disabled.

The API Gateway must not read the Users Service database. The client must not be trusted to send its own user id.

The earlier frontend handoff describes cookie sessions and a CSRF header. The authentication API implemented here uses a Bearer token instead.

## Decision

We decided to return the access token in the login and registration JSON body:

```json
{ "accessToken": "<jwt>", "user": { "id": "...", "name": "...", "email": "...", "roles": ["bidder"], "status": "active" } }
```

Protected requests send:

```http
Authorization: Bearer <accessToken>
```

The token contains `sub`, `sessionId`, `jti`, issuer, and audience. It does not contain roles, passwords, or other secrets.

Every protected request verifies the signature and then loads the matching `user_sessions` row and the current user. The session must belong to `sub`, be active, be unrevoked, and be unexpired. The user must be active. Roles are read from the database on that request.

Logout revokes the current session. Logout from every device, a password change, a password reset, and disabling an account revoke all of that user's sessions. Revoked rows stay in the table. Session checks are not cached.

The API Gateway verifies the token, then calls the Users Service at `POST /api/v1/internal/sessions/validate` with `x-internal-service-token`. That route is not exposed on the gateway. The gateway does not open the users database.

## Consequences

- A revoked or disabled account fails on the next request, even while the JWT has not expired.
- Each protected request reads the database. Redis is not used.
- The gateway and the Users Service share `JWT_ACCESS_SECRET` through environment configuration.
- The internal service token is a separate secret and is not sent to browsers.
- The current website still expects cookies and a user object from login. It does not work with this API until it stores `accessToken` and sends the Bearer header.

---

# ADR-002: Version Written on the Controller Path

## Context

The current website calls `/api/auth/...`.

New clients and Swagger should call `/api/v1/auth/...`.

ADR-010 in `0001-backend-architecture-decisions.md` chooses URI versioning. Turning on NestJS global versioning, and also keeping the unversioned path, listed every operation twice in Swagger.

## Decision

We decided not to enable NestJS global versioning for these routes.

The version is written on the controller:

```ts
@Controller('v1/auth')
@Post('login')
```

With the `api` prefix, the route is `/api/v1/auth/login`.

A request to `/api/auth/login` is rewritten to `/api/v1/auth/login` before routing. That rewrite is not a second route. `/api/health` and `/api/docs` are not rewritten.

A later breaking version is a new controller whose path starts with `v2/`.

## Consequences

- Swagger shows each operation once, at `/api/v1/...`.
- The current website path `/api/auth/...` still reaches the same operation.
- Health and Swagger stay unversioned.
- A future v2 is a new controller, not a second copy of the same route.

---