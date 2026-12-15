# API gateway

Public HTTP API for LiveBid. Verifies `Authorization: Bearer` access JWTs, asks the users service whether the session is active, and proxies the request. Login and registration return `{ accessToken, user }`. Swagger Authorize sends the Bearer token.

Default port: `3000`. Client routes: `/api/...` and `/api/v1/...`. Swagger: `/api/docs`.

```bash
cp .env.example .env
# use the same JWT_ACCESS_SECRET and INTERNAL_SERVICE_TOKEN as the users service
npm run start:dev
```

From the `backend` directory: `npm run start:gateway`.

See `../../README.md`.
