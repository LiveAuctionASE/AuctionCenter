# LiveBid Auction Center

Shared repository for the Advanced Software Engineering live auction project.
Each application lives in its own directory and manages its own dependencies.

| Directory            | Purpose                                                         |
| -------------------- | --------------------------------------------------------------- |
| `frontend/`          | React, TypeScript, and Vite web application using Atomic Design |
| `backend/`           | NestJS API gateway and users service                            |
| `.github/workflows/` | Frontend CI and its required quality gate                       |
| `docs/adr/`          | Architecture and delivery decisions                             |

`compose.yaml` at the repository root deploys the frontend serving layer only.
Backend containers are defined in `backend/docker-compose.yml`.

Run frontend npm commands inside `frontend/`, and backend npm commands inside
`backend/`. The repository root has no `package.json`; running npm there can
accidentally select a package in a parent directory.

## Start the frontend

Use Node.js 24 LTS and npm (see `frontend/.nvmrc`).

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open the address printed by Vite, normally <http://localhost:5173>.
The public layout and forms render without the backend. Auction reads and account/staff
operations require the API. See [the backend README](backend/README.md)
for the working authentication/account setup and [the remaining backend API handoff](docs/auth-backend-handoff.md)
for auction, bidding and staff workflow requirements.
For manual testing without a backend, use the development-only
[website demo mode](frontend/README.md#test-directly-in-the-website-without-a-backend).

See [frontend setup and structure](frontend/README.md) for environment settings,
Atomic Design conventions, checks, and acceptance tests.

## Start the backend in a terminal

Use Node.js 24 and npm. Postgres and the local mailbox run in Docker. The API
gateway and the users service run with `npm` on your machine so you can watch
logs and restart them yourself.

You need three terminals: one for Postgres and Mailpit, one for the users
service, and one for the gateway. Start the users service before the gateway.
The web app, if you want it too, is a fourth terminal in `frontend/`.

### One-time setup

From the repository root:

```bash
cd backend
npm ci
cp .env.example .env
cp apps/users-service/.env.example apps/users-service/.env
cp apps/api-gateway/.env.example apps/api-gateway/.env
```

Edit the three new `.env` files. Do not commit them.

1. In `backend/.env`, replace every `change_me` database password with a real
   value. `POSTGRES_PORT` is the port on your machine. Use `5433` when `5432`
   is already taken.
2. In `apps/users-service/.env`, set `DB_PORT` to that same `POSTGRES_PORT`,
   and set `DB_PASSWORD` to the same value as `USERS_SERVICE_DB_PASSWORD`.
3. Put the same `JWT_ACCESS_SECRET` and the same `INTERNAL_SERVICE_TOKEN` in
   both `apps/users-service/.env` and `apps/api-gateway/.env`. Each value must
   be at least 32 characters. The exact value `change_me` is rejected at
   startup. Generate one with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
   ```

4. Leave `COOKIE_SECURE=false` while you use `http://localhost`.
   `WEB_APP_ORIGIN` stays `http://localhost:5173` for the Vite app.

Postgres creates `users_service_user` only the first time its data volume is
empty. If you change `USERS_SERVICE_DB_PASSWORD` later, the running database
still has the old password. Either keep the password that was used on first
start, or remove the volume and start again:

```bash
docker compose down -v
```

That deletes local auction data.

To have an administrator on first startup, uncomment these lines in
`apps/users-service/.env` and choose a password of at least 8 characters.
This account is created only when no active admin exists:

```bash
BOOTSTRAP_ADMIN_EMAIL=admin@example.com
BOOTSTRAP_ADMIN_PASSWORD=choose-a-password
BOOTSTRAP_ADMIN_NAME=LiveBid Administrator
```

### Every time you work

Terminal 1, database and mailbox:

```bash
cd backend
docker compose stop users-service api-gateway
docker compose up -d postgres mailpit
```

The `stop` line matters when those two apps are already running as containers.
They bind port 3001, and the users service on your machine cannot start until
the container is stopped. Postgres and Mailpit stay up.

Mailpit's web mailbox is <http://localhost:8025>. Password-reset messages sent
by the users service appear there. Nothing is delivered to a real inbox.

Terminal 2, users service (port 3001):

```bash
cd backend
npm run start:users
```

Wait until the log says `Users service listening on 3001`. In another shell:

```bash
curl http://127.0.0.1:3001/api/health
```

You should see `{"status":"ok"}`.

Terminal 3, API gateway (port 3000):

```bash
cd backend
npm run start:gateway
```

Wait until the log says `API gateway listening on 3000`, then:

```bash
curl http://127.0.0.1:3000/api/health
curl http://127.0.0.1:3000/api/auth/session
```

Health returns `{"status":"ok"}`. The session call returns `user: null` and a
`csrfToken`. That is a guest session, not an error.

The frontend calls `http://localhost:3000/api` (`VITE_API_BASE_URL` in
`frontend/.env.local`). Start it from `frontend/` with `npm run dev` after the
gateway is up. Swagger is at <http://localhost:3000/api/docs>.

Stop a Node process with Control+C in its terminal. Stop Postgres and Mailpit
with:

```bash
cd backend
docker compose stop postgres mailpit
```

### If port 3000 is already in use

`curl http://127.0.0.1:3000/api/health` must return `{"status":"ok"}` from this
gateway. Another program listening on IPv4 port 3000 will answer instead, and
login will fail even when the gateway container or process is healthy. Find it
with:

```bash
lsof -nP -iTCP:3000 -sTCP:LISTEN
```

Stop that program, then start the gateway again.

### Checks

From `backend/`:

```bash
npm run lint
npm test
npm run test:e2e
npm run build
```

End-to-end tests need Postgres running and `apps/users-service/.env` pointing
at it.

Service design, cookies, and environment variables are documented in
[backend/README.md](backend/README.md).

## Contributing

Work on a feature branch, commit the lockfile with dependency changes, and open a
pull request for another team member to review before merging into `main`.

## Frontend CI and Docker

[Frontend CI](.github/workflows/frontend-ci.yml) runs on every pull request, pushes
to `main`, and manual dispatch. It checks ESLint, formatting, duplication, unit
coverage, the TypeScript production build, and Chromium acceptance tests. It then
builds and smoke-tests a Docker image tagged with the commit SHA. Reports, the
production bundle, and the image archive are downloadable from the Actions run.

Run the frontend container locally from this repository root:

```bash
docker compose up --build -d frontend
```

Open <http://localhost:8080>. Stop it with `docker compose down`.
See [frontend CI, quality gate, deployment, and rollback](frontend/README.md#ci-and-quality-gate)
and [the delivery decision](docs/adr/0001-frontend-ci-and-docker.md).

A repository administrator must protect `main`, require the **Frontend quality
gate** status check, require one other team member's approval, and disallow bypass
and direct pushes. Workflow files alone do not enable these GitHub settings.

## Backend CI

[Backend CI](.github/workflows/backend-ci.yml) runs on every pull request, on
pushes to `main`, and on manual dispatch. The job is named **Backend checks**.
It installs the backend, then runs lint, unit tests, end-to-end tests against
PostgreSQL 16, and the production build.

End-to-end tests use a database started by the workflow. They do not read a
local `.env` file. The database password in that workflow is only for CI.

To block a merge until those tests pass, a repository administrator opens
**Settings → Branches → Branch protection** for `main` and requires the status
check **Backend checks**. The workflow file does not turn that setting on by
itself. Direct pushes to `main` should stay disabled, so the check runs on the
pull request before merge.
