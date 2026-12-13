# LiveBid Auction Center

Shared repository for the Advanced Software Engineering live auction project.
Each application lives in its own directory and manages its own dependencies.

| Directory   | Purpose                                                         |
| ----------- | --------------------------------------------------------------- |
| `frontend/` | React, TypeScript, and Vite web application using Atomic Design |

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
