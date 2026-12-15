# Users service

Owns LiveBid accounts, password hashes, roles, sessions, JWT issuance, and password recovery. Login and registration return `{ accessToken, user }`. Protected routes require `Authorization: Bearer`. The API gateway is the public entry point. This process expects `x-internal-service-token` on every route except health and Swagger.

Default port: `3001`. Routes: `/api/...` and `/api/v1/...`. Swagger: `/api/docs`.

```bash
cp .env.example .env
# set DB_* and replace change_me secrets; use the same JWT and internal token as the gateway
npm run start:dev
```

From the `backend` directory: `npm run start:users`.

Migrations run on startup. See `../../README.md` and `../../../docs/adr/0002-backend-auth-and-versioning.md`.
