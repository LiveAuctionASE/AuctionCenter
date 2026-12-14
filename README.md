# LiveBid Auction Center

Shared repository for the Advanced Software Engineering live auction project.
Each application lives in its own directory and manages its own dependencies.

| Directory            | Purpose                                                         |
| -------------------- | --------------------------------------------------------------- |
| `frontend/`          | React, TypeScript, and Vite web application using Atomic Design |
| `.github/workflows/` | Frontend CI and its required quality gate                       |
| `docs/adr/`          | Architecture and delivery decisions                             |

`compose.yaml` currently deploys the frontend serving layer only.

The backend and mobile teams can add `backend/` and `mobile/` alongside the frontend.
Run frontend npm commands inside `frontend/`.
The repository root has no `package.json`; running npm there can accidentally
select a package in a parent directory.

## Start the frontend

Use Node.js 24 LTS and npm (see `frontend/.nvmrc`).

```bash
cd frontend
npm ci
cp .env.example .env.local
npm run dev
```

Open the address printed by Vite, normally <http://localhost:5173>.
The Home, Auctions, Login, and not-found placeholder pages work without the backend.

See [frontend setup and structure](frontend/README.md) for environment settings,
Atomic Design conventions, checks, and acceptance tests.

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
