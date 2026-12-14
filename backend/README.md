# LiveBid backend

NestJS backend for LiveBid Auction Center. The current Docker setup
includes the API Gateway, Users Service, and shared PostgreSQL database.

## Docker setup

Docker and Docker Compose are required.

Run the following commands from the `backend/` directory.

Copy `.env.example` to `.env` and configure the database passwords.
Keep real passwords in `.env` and never commit this file.

```bash
docker compose up -d --build --wait
docker compose ps
```

## Services

| Service | Address | Purpose |
| --- | --- | --- |
| API Gateway | http://localhost:3000/api | Backend API entry point |
| Users Service | http://localhost:3001/api/v1/health/database | Database connection check |
| PostgreSQL | localhost:5432 | Shared database |

If PostgreSQL port 5432 is already in use, set
`POSTGRES_PORT=5433` in the local `.env` file.

Backend services communicate with PostgreSQL using its Docker
service name and internal port 5432.

## Docker configuration

Both backend applications use multi-stage Docker builds with Node.js 24.
The runtime images contain the compiled application and production
dependencies and run as a non-root user.

Docker health checks verify service availability and the Users Service
database connection.

PostgreSQL uses a named volume to preserve data across container
recreation. Existing database initialization scripts and separate
service accounts are reused.

## Image versioning

Docker images can be tagged with the Git commit SHA.

On Linux or macOS:

```bash
export BACKEND_IMAGE_TAG=$(git rev-parse --short HEAD)
```

On Windows PowerShell:

```powershell
$env:BACKEND_IMAGE_TAG = git rev-parse --short HEAD
```

Build and deploy the tagged images:

```bash
docker compose build api-gateway users-service
docker compose up -d --no-build --wait
docker compose ps
```

The default image tag is `local`.

## Rollback

To roll back, set `BACKEND_IMAGE_TAG` to a previously retained
image tag and run:

```bash
docker compose up -d --no-build --wait
docker compose ps
```

The corresponding images must already be available on the Docker host.
Application image rollback does not roll back database changes.

## Troubleshooting

Check service logs:

```bash
docker compose logs postgres
docker compose logs api-gateway
docker compose logs users-service
```

On Windows, ensure that PostgreSQL initialization shell scripts use
LF line endings instead of CRLF.

Stop the backend containers:

```bash
docker compose down
```

Do not use `docker compose down -v` unless you intentionally want
to delete the database volume and its stored data.

## Automated smoke test

Start the backend containers before running the smoke test.

Run the following command from the repository root using Bash
and curl:

```bash
bash backend/scripts/smoke-container.sh
```

The smoke test verifies:

- API Gateway HTTP availability.
- Users Service HTTP availability.
- Successful database connection.

The expected result is:

```text
Backend container smoke tests passed.
```

The script exits with a non-zero status if a check fails.

## Verification

The following checks passed during local testing:

- API Gateway and Users Service Docker builds.
- Docker Compose configuration validation.
- PostgreSQL container health check.
- API Gateway container health check.
- Users Service container health check.
- PostgreSQL service account verification.
- Users Service database connection.
- Database persistence after container recreation.
- Commit-tagged Docker image builds.
- Deployment of commit-tagged Docker images.
- Automated backend container smoke test.

Rollback instructions are documented but rollback has not yet
been tested.

Automated Docker smoke tests in CI and full-stack integration
testing remain follow-up work.