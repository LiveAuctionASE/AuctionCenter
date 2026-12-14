# LiveBid frontend

React, TypeScript, and Vite application for LiveBid Auction Center. This setup
provides the shared layout, the auction and lot pages (with sample data until
the backend is ready), the login, register, and password reset pages (which call
the backend API), and development tooling. Bidding comes in a later task.

## Local setup

Use Node.js 24 LTS and npm. If you use nvm, run `nvm use` in this directory.
Run all commands below from `AuctionCenter/frontend/`:

```bash
npm ci
cp .env.example .env.local
npm run dev
```

Open the URL Vite prints, normally <http://localhost:5173>. Stop the development
server with Control+C.

## Structure

```text
frontend/
├── src/
│   ├── app/                   # AppRouter (routes) and AuthProvider (signed-in user)
│   ├── components/
│   │   ├── atoms/             # Small UI elements: PageHeading, Button, Input, Spinner,
│   │   │                      # LotImage
│   │   ├── molecules/         # Small UI groups: Navigation, TextField, Card, Section,
│   │   │                      # Alert, LoadingState, EmptyState, TableContainer, LotCard
│   │   ├── organisms/         # Larger sections: Header
│   │   └── templates/         # Page layouts: MainLayout
│   ├── config/                # env.ts (environment) and navigation.ts (links by role)
│   ├── hooks/                 # Reusable React hooks: useAuth, useAsyncData
│   ├── pages/                 # Components for individual routes
│   ├── services/
│   │   ├── apiClient.ts       # Shared Axios instance
│   │   ├── auctionService.ts  # Auction and lot requests
│   │   ├── authService.ts     # Login, register, and password reset requests
│   │   └── sampleData.ts      # Sample auctions and lots used until the API is ready
│   ├── types/                 # Shared application types: User, Role, Auction, Lot
│   ├── utils/                 # format.ts (prices, dates), validation.ts (form checks)
│   ├── App.tsx                # Application component
│   ├── index.css              # Shared style variables, layout, and component styles
│   └── main.tsx               # React entry point and BrowserRouter
├── public/images/             # Static files, such as the lot image placeholder
├── tests/                     # Browser acceptance tests
├── .env.example               # Public configuration template
└── playwright.config.ts       # Acceptance test server and browser settings
```

Keep route-specific content in `pages/` and reusable UI in the Atomic Design
layers. Keep backend communication in `services/`.
Add `src/assets/` for imported images when needed.
Shared Git ignore rules live in the repository root `.gitignore`.

## Routes

| URL                                | Page                                            |
| ---------------------------------- | ----------------------------------------------- |
| `/`                                | Home                                            |
| `/auctions`                        | List of auctions                                |
| `/auctions/:auctionId`             | Auction details and its lots                    |
| `/auctions/:auctionId/lots/:lotId` | Lot details: image, description, price, closing |
| `/login`                           | Login                                           |
| `/register`                        | Register a new account                          |
| `/forgot-password`                 | Request a password reset link                   |
| `/reset-password?token=…`          | Choose a new password, opened from the link     |
| `/style-guide`                     | Shared components (development only)            |
| Any other path                     | Not found, with a link home                     |

`AppRouter` renders the matching page inside `MainLayout` through React Router's
`Outlet`. The layout keeps the shared header and navigation visible on every page.

On screens narrower than 48rem (768px) the navigation is behind a **Menu**
button. It closes after choosing a page, on browser Back/Forward, and with Escape.

## Shared components

Use these instead of writing new markup and styles. Open
<http://localhost:5173/style-guide> while `npm run dev` runs to see them all.

| Component         | Use it for                                                                                                          |
| ----------------- | ------------------------------------------------------------------------------------------------------------------- |
| `Button`          | Actions, `primary` or `secondary`. `isLoading` shows a spinner and disables it, so a form cannot be submitted twice |
| `ButtonLink`      | A link that looks like a button                                                                                     |
| `TextField`       | A labelled input with optional `hint` and `error`, linked for screen readers                                        |
| `Card`, `Section` | Grouped content and titled page sections. `Card` takes an optional `media` (an image above the title)               |
| `LoadingState`    | Content that is still loading                                                                                       |
| `Alert`           | `tone="error"` (optional `onRetry`) or `tone="success"` messages                                                    |
| `EmptyState`      | A list with nothing to show yet                                                                                     |
| `TableContainer`  | Wraps a `<table>` so it scrolls inside its frame on small screens                                                   |

Colours, spacing, borders, and the radius are CSS variables at the top of
`index.css`.

`config/navigation.ts` decides which links guests, members, and each role see.
The roles and member paths are placeholders until the backend defines them.

## Auctions and lots

The auction pages read their data through `services/auctionService.ts`:

| Function                    | Planned endpoint                |
| --------------------------- | ------------------------------- |
| `getAuctions()`             | `GET /auctions`                 |
| `getAuction(auctionId)`     | `GET /auctions/:auctionId`      |
| `getAuctionLots(auctionId)` | `GET /auctions/:auctionId/lots` |
| `getLot(lotId)`             | `GET /lots/:lotId`              |

Until the backend exists, these functions return the sample data in
`services/sampleData.ts`. When an endpoint is ready, replace the sample return
in that function with the `apiClient` line written above it in a comment. The
pages do not change. `getAuction` and `getLot` should return `null` for a 404
response so the pages show **not found**. Agree on the endpoints and the
`Auction` and `Lot` fields in `types/auction.ts` with the backend team first.

`hooks/useAsyncData.ts` gives each page its loading, error (with **Try again**),
and data states. A lot without `imageUrl` shows
`public/images/lot-placeholder.svg`. Prices are shown in euros and times in the
browser's time zone (`utils/format.ts`).

## Login, register, and password reset

`AuthProvider` keeps the signed-in user and gives pages `login`, `register`, and
`logout` through `useAuth()`. After logging in or registering, the user goes to
the home page and the header shows their name and **Log out**. The user is kept
in memory, so reloading the page signs out. How the session is kept (cookie or
token) needs to be agreed with the backend team.

The forms check the fields before sending: a valid email, a password of at least
8 characters for new passwords, and matching confirmation. Errors appear under
each field and the first one gets focus. While a form is sending, its button
shows a spinner and cannot be pressed again.

`services/authService.ts` sends the forms to the backend API. The endpoints and
error statuses are proposals; agree on them with the backend team:

| Function               | Request                      | Body                        | Answer                                     |
| ---------------------- | ---------------------------- | --------------------------- | ------------------------------------------ |
| `login`                | `POST /auth/login`           | `email`, `password`         | The `User`, or 401 for a wrong login       |
| `register`             | `POST /auth/register`        | `name`, `email`, `password` | The new `User`, or 409 if the email exists |
| `requestPasswordReset` | `POST /auth/forgot-password` | `email`                     | Success, whether or not the account exists |
| `resetPassword`        | `POST /auth/reset-password`  | `token`, `password`         | Success, or 400 for an invalid token       |

The backend sends the reset email with a link to
`/reset-password?token=…`. The forgot password page always shows the same
message, so it does not reveal which emails have accounts.

Until the backend is running, the forms show "Something went wrong. Please try
again." The browser tests answer these requests themselves, so they run without
a backend.

## Environment and API client

`.env.example` defines `VITE_API_BASE_URL=http://localhost:3000/api`.
This is a proposed local default: agree on the actual port and API prefix with
the backend team, then override it in your ignored `.env.local` file.
Restart Vite after changing environment files.

`src/config/env.ts` reads the variable and falls back to the same local default.
`src/services/apiClient.ts` exports an Axios instance with that base URL, a
10-second timeout, and an `Accept: application/json` header.

Once the backend endpoint is agreed, a service can use:

```ts
import { apiClient } from './apiClient';

const response = await apiClient.get('/auctions');
```

The auction pages use sample data and run without a backend. The login,
register, and password reset forms call the API, so they need the backend.
Authentication, CORS, and live-update transport need to be agreed with the backend
team before implementing those features.

Only public configuration belongs in `VITE_` variables because Vite includes
these values in the browser bundle. Keep secrets in the backend.
See [Vite environment variables](https://vite.dev/guide/env-and-mode).

## Development checks

| Command                       | Purpose                                                          |
| ----------------------------- | ---------------------------------------------------------------- |
| `npm run dev`                 | Start Vite with hot reload                                       |
| `npm run build`               | Type-check the app, configuration, and tests; build into `dist/` |
| `npm run preview`             | Preview the production build locally                             |
| `npm run lint`                | Check TypeScript and React rules with no warnings allowed        |
| `npm run lint:fix`            | Apply automatic ESLint fixes                                     |
| `npm run format`              | Format source and configuration with Prettier                    |
| `npm run format:check`        | Verify formatting without editing files                          |
| `npm run test:e2e`            | Run navigation acceptance tests in Chromium                      |
| `npm test`                    | Run unit tests once with Vitest                                  |
| `npm run test:coverage`       | Run unit tests and produce HTML and LCOV coverage                |
| `npm run quality:duplication` | Check source and test code for duplicate blocks                  |
| `npm run check`               | Run the complete frontend quality gate locally                   |

ESLint checks code quality. Prettier formats files. `eslint-config-prettier`
disables conflicting lint rules and is the last ESLint configuration entry.

Install the test browser once before running the acceptance tests:

```bash
npx playwright install chromium
npm run lint
npm run format:check
npm run build
npm run test:e2e
```

Stop a manually started Vite server on port 5173 before running the tests.
Playwright starts and stops its own server. Tests cover page navigation, active
links, refresh on nested routes, browser Back/Forward, runtime errors, the
not-found fallback, the shared components, the auction and lot pages, and the
login, register, and password reset forms. They do not require a backend.

For Linux CI, install Chromium with `npx playwright install --with-deps chromium`.
Run npm checks with `frontend/` as the working directory.

Commit `package-lock.json`; exclude `node_modules/`, `dist/`, local environment
files, and generated test results. Teammates and CI should use `npm ci` to install
the committed dependency versions.

## Deployment

Deploy `dist/` after `npm run build`. Configure the web server to serve
`index.html` for frontend routes such as `/auctions` and `/login`; preserve normal
handling for API requests and static assets. Set production `VITE_` values before
the build because they are embedded at build time.

## CI and quality gate

The root `.github/workflows/frontend-ci.yml` runs for every pull request, pushes
to `main`, and manual dispatch. It intentionally has no path filter, so a required
status check is always produced, including when another team changes its folder.
Node comes from `.nvmrc`, dependencies from `npm ci`, and npm downloads are cached
using `package-lock.json`. The workflow needs no backend, registry login, or secrets.

The **Frontend quality gate** passes only when both the checks and Docker jobs
succeed. Make this status required in the repository's `main` branch protection
or ruleset, together with approval by at least one other team member. An admin
must configure those settings; this change does not alter repository permissions.

| Gate                        | Policy                                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Defects and maintainability | ESLint TypeScript/React rules, zero warnings; TypeScript strict checks                                                      |
| Complexity                  | Maximum cyclomatic complexity 15 per function and nesting depth 4, including tests                                          |
| Formatting                  | Prettier must pass                                                                                                          |
| Duplication                 | At most 5% duplicated lines in `src/` and `tests/`; blocks must have at least 10 lines and 100 tokens                       |
| Unit tests                  | All Vitest tests pass; form validation has at least 80% lines, statements, branches, and functions                          |
| Acceptance tests            | All Chromium tests pass; no committed `test.only`; two CI retries with retained failure traces and screenshots              |
| Build and container         | Production build, Docker build, health endpoint, real JS asset, nested route fallback, and missing asset/API responses pass |

ESLint plus TypeScript and jscpd provide the frontend's combined analysis instead
of introducing a separately operated SonarQube server. The decision and limitations
are recorded in `docs/adr/0001-frontend-ci-and-docker.md` at repository root.
Review findings and test quality alongside the reports; a coverage percentage
alone does not demonstrate acceptance criteria.

Vitest tests validate email/password boundaries, focus behavior, euro/date
formatting, and the proposed authentication service contract, including API
failures and account recovery. Coverage reports include **all** frontend TS/TSX
source (except type declarations), so UI coverage gaps remain visible. The 80%
threshold currently applies to `src/utils/validation.ts` only; it is not an 80%
whole-application coverage claim. Extend the enforced scope when adding unit or
component tests. Browser test coverage is separate and is not merged into LCOV.

Playwright tests the development application, including the development-only style
guide. The Docker job separately tests the built serving layer. Mocked API tests
do not verify the real backend, CORS, token expiry, single-use recovery, bid
ordering, or concurrent bidding. Add full-stack acceptance and performance tests
with the backend team as these workflows become available. Link feature issues
and acceptance criteria to their tests and PRs as the project grows.

Each Actions run retains these artifacts for 14 days:

- `frontend-reports-<sha>`: coverage HTML/LCOV, duplication JSON/HTML, and Playwright HTML with failure details.
- `frontend-dist-<sha>`: the production web bundle.
- `frontend-image-<sha>`: `frontend-image.tar.gz`, containing `livebid-frontend:<sha>`.

Failed runs upload whichever reports were generated. No image is published to an
external registry and no server deployment is triggered automatically.
Preserve release images outside the short-lived Actions artifacts for long-term
rollback. The CI image uses the example local API URL until the team agrees on
its deployment endpoint.

## Docker deployment and rollback

Run Compose commands from the **repository root**. Docker builds the app with Node
24, then copies only `dist/` into Nginx. The serving process runs as `nginx` on
container port 8080, with a read-only filesystem, a temporary `/tmp`, and no Linux
capabilities. It has no application data or database migrations.

```bash
docker compose up --build -d frontend
docker compose ps
bash frontend/scripts/smoke-container.sh
docker compose down
```

Open <http://localhost:8080>. Docker is for production-style preview; continue
using `npm run dev` for hot reload. The health check is `/healthz`. Nginx serves
`index.html` for nested frontend URLs and returns 404 for missing assets and
`/api` requests. It does not proxy the backend.

Set public API configuration **before building**; container runtime environment
variables cannot change the compiled Vite bundle:

```bash
VITE_API_BASE_URL=https://api.example.com/api FRONTEND_IMAGE_TAG=demo-1 docker compose build frontend
FRONTEND_IMAGE_TAG=demo-1 docker compose up -d --no-build frontend
```

The URL is used by the user's browser, so it must be reachable from that browser;
Docker service names such as `backend` will not work there. The backend must allow
the frontend origin through CORS. Never put secrets in `VITE_` variables or build
arguments. Local `.env` files and generated results are excluded from the build
context. To use a different local port, prefix both Compose and the smoke script
with `FRONTEND_PORT=8081`. The default binds to localhost; a shared server needs
an agreed ingress, hostname, and TLS configuration.

To deploy the exact CI image, download and unzip the `frontend-image-<sha>` artifact
on a Docker host with the same architecture as the CI runner (Linux amd64):

```bash
docker image load --input frontend-image.tar.gz
FRONTEND_IMAGE_TAG=<sha> docker compose up -d --no-build frontend
bash frontend/scripts/smoke-container.sh
```

Replace `<sha>` with the artifact's commit SHA. For rollback, load a previously
retained image archive and run the same command with its SHA, then rerun the smoke
check. `docker compose logs frontend` shows serving failures. If the API URL
changes, create a new build rather than retagging an existing release. Backend,
database, monitoring, mobile packaging, and shared scaling/deployment remain team
integration work; this Compose file contains only the frontend service.
