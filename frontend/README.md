# LiveBid frontend

React, TypeScript, and Vite application for LiveBid Auction Center. This setup
provides the shared layout, API-backed auction and lot pages, authentication,
account settings, staff permissions and auction access workflows.
Backend setup and authentication/account/admin APIs are documented in [the backend README](../backend/README.md). Remaining auction and staff API contracts are in [the backend handoff](../docs/auction-api-handoff.md).
Authentication, account/admin APIs and local recovery email are integrated. Auction/catalogue/bidding services, the second application and the live bidding engine remain team work.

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

## Test directly in the website without a backend

Enable the development demo in your ignored `.env.local`:

```env
VITE_API_BASE_URL=http://localhost:3000/api
VITE_USE_MOCK_API=true
VITE_USE_SAMPLE_AUCTIONS=false
```

Restart `npm run dev`. The yellow **Demo mode — no backend required** panel confirms that the browser is using a simulated API. All account, auction, registration, bid and dispute operations stay in the browser; it never falls back to the real API. Use made-up credentials only. This is frontend demonstration data, not secure authentication or an actual email service.

You can register an account and use the normal website forms. You can also select a seeded account in the panel and click **Use demo account**, or log in with one of these emails and the initial password `Demo1234!`:

| Role            | Email                       |
| --------------- | --------------------------- |
| Bidder          | `bidder@demo.test`          |
| Cataloguer      | `cataloguer@demo.test`      |
| Auction manager | `auction-manager@demo.test` |
| Administrator   | `admin@demo.test`           |

Demo data persists in local browser storage across reloads. Tabs in the same browser profile and origin share the active simulated session, including account switching, logout and password invalidation. The session itself stays in sessionStorage and is transferred between live tabs; it is not saved in localStorage. Use the same hostname/origin for tabs that should share demo data and sign-in. Click **Reset all demo data** inside **Demo tools and recovery outbox** to restore the initial accounts, auctions and password.

Try this complete sequence:

1. Select the bidder, open **Classic vehicles**, accept the terms and request approval. Bidding is blocked while pending.
2. Select the auction manager, open **Manage auctions -> Classic vehicles**, and approve the bidder.
3. Select the bidder again, reopen a lot and bid. Approval applies only to that auction. Managers can also reject/revoke registration, and registered bidders can raise disputes for manager resolution.
4. Select the cataloguer, edit **Draft lounge chair** and mark it ready. Select the manager, save terms for **Design furniture**, and publish it. The public auction list uses that same modified demo data.
5. Select the administrator to change roles or disable another account. The last active administrator cannot be removed.
6. Use **Forgot your password**, then expand **Demo tools and recovery outbox** to open the generated reset link. No email is sent. Links have a simulated 30-minute lifetime and can be used once; **Expire this reset link** lets you exercise expiry immediately.
7. Test account details, password changes, logout and page reload normally. Changing/resetting a password invalidates the simulated account sessions.

Keep the authentication demo as an opt-in tool for frontend regression tests and unfinished auction/staff workflows. Its simulated accounts and reset outbox are separate from real PostgreSQL accounts and Mailpit; use the real-backend suite to verify authentication integration.

Turn `VITE_USE_MOCK_API=false` and `VITE_USE_SAMPLE_AUCTIONS=false` when integrating with the actual backend. Restart Vite. Production builds always exclude the demo adapter, seeded accounts and demo controls, even if the development flag is accidentally true during the build. Backend hashing, Bearer validation, mail delivery, concurrency and authorization require real integration tests.

`npm run test:demo` exercises this browser demo on port 5174 without a backend or Playwright API interception, including new tabs, reloads, shared account switching, logout and password invalidation. `npm run test:backend` verifies new-tab restoration, reloads, shared logout and idle server revocation against the real API. These integration tests create disposable accounts in the configured local database. The regular `test:e2e` suite explicitly disables demo mode and continues testing HTTP contracts with route mocks. Both suites run in `npm run check` and CI.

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
│   │   ├── organisms/         # Reusable forms and workflow sections, plus Header
│   │   └── templates/         # Page layouts: MainLayout
│   ├── config/                # env.ts (environment) and navigation.ts (links by role)
│   ├── hooks/                 # Reusable React hooks: useAuth, useAsyncData
│   ├── pages/                 # Components for individual routes
│   ├── services/
│   │   ├── apiClient.ts       # Shared Axios instance
│   │   ├── auctionService.ts  # Auction and lot requests
│   │   ├── authService.ts     # Authentication and account requests
│   │   ├── accessService.ts   # Staff, auction registration, bids and disputes
│   │   └── sampleData.ts      # Sample auctions and lots used until the API is ready
│   ├── types/                 # User, roles, auction/lot and access workflow types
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

| URL                                    | Page                                                             |
| -------------------------------------- | ---------------------------------------------------------------- |
| `/`                                    | Home                                                             |
| `/auctions`                            | List of auctions                                                 |
| `/auctions/:auctionId`                 | Auction details and its lots                                     |
| `/auctions/:auctionId/lots/:lotId`     | Lot details: photo gallery, condition report, estimate, closing  |
| `/lots`                                | Search public lots by text, auction and starting price, sorted   |
| `/login`                               | Login                                                            |
| `/register`                            | Register a new account                                           |
| `/forgot-password`                     | Request a password reset link                                    |
| `/reset-password?token=…`              | Choose a new password, opened from the link                      |
| `/account`                             | Account details and password change (signed in)                  |
| `/admin`                               | Account/role administration (admin)                              |
| `/catalogue`                           | Lot preparation (cataloguer)                                     |
| `/management`                          | Auction management (auction-manager)                             |
| `/management/auctions/new`             | Create a draft auction (auction-manager)                         |
| `/management/auctions/:auctionId`      | Terms, publication, registrations and disputes (auction-manager) |
| `/management/auctions/:auctionId/edit` | Edit a draft auction's details (auction-manager)                 |
| `/style-guide`                         | Shared components (development only)                             |
| Any other path                         | Not found, with a link home                                      |

`AppRouter` renders the matching page inside `MainLayout` through React Router's
`Outlet`. The layout keeps the shared header and navigation visible on every page.

On screens narrower than 48rem (768px) the navigation is behind a **Menu**
button. It closes after choosing a page, on browser Back/Forward, and with Escape.

## Shared components

Use these instead of writing new markup and styles. Open
<http://localhost:5173/style-guide> while `npm run dev` runs to see them all.

| Component         | Use it for                                                                                                                                                  |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Button`          | Actions, `primary` or `secondary`. `isLoading` shows a spinner and disables it, so a form cannot be submitted twice                                         |
| `ButtonLink`      | A link that looks like a button                                                                                                                             |
| `TextField`       | A labelled input with optional `hint` and `error`, linked for screen readers                                                                                |
| `Card`, `Section` | Grouped content and titled page sections. `Card` accepts `media` and a `panel` variant; `Section` has full-width `panel` and two-column `settings` variants |
| `LoadingState`    | Content that is still loading                                                                                                                               |
| `Alert`           | `tone="error"` (optional `onRetry`) or `tone="success"` messages                                                                                            |
| `EmptyState`      | A list with nothing to show yet                                                                                                                             |
| `TableContainer`  | Wraps a `<table>` so it scrolls inside its frame on small screens                                                                                           |

Account and staff pages share the `settings-page` layout, `PageHeader` (title,
description and optional action), and `surface-panel` styles. Use `StatusBadge`
for text statuses with neutral, success, info or warning tones, and `FieldGroup` for
labelled groups of form fields. `CatalogueLotCard` and `ManagedAuctionCard`
compose the shared card, image, schedule and action primitives. `ActionForm`
accepts a `secondaryAction` beside its submit button and optional `stickyActions`
for long forms; both actions remain disabled while a submission is pending.
The catalogue uses accessible `TabList` / `TabPanel` components for its form and
lots views. The selected tab is kept in the address (`?tab=lots`); editing keeps
`?lot=…`. Hidden panels stay mounted so switching tabs preserves unsaved fields
and uploaded photos. On a new lot, **Back to lots** switches to the Lots tab
without saving. Return to **Create lot** to resume with the same entries and
photos. **Cancel editing** discards changes to an existing lot and opens a
blank form. Saving refreshes the list and opens the Lots tab.
The full-width form uses numbered `FieldGroup` sections, paired fields,
`FileUploadField` for selection or drag and drop, and sticky actions. The Lots tab
uses `SummaryStat`, status filtering, and a responsive grid of image cards.
`LotStatusBadge` preserves separate Draft, Ready for publication, and Published
statuses. Published cards link to the public lot view and have no edit action.

Colours, spacing, borders, and the radius are CSS variables at the top of
`index.css`.

`config/navigation.ts` decides which links guests, members, and each role see.
Roles are `bidder`, `cataloguer`, `auction-manager`, and `admin`; the corresponding routes are protected. Server authorization remains mandatory.

## Authentication, accounts and auction access

`AuthProvider` restores the session from `GET /auth/session`. Users are held in memory and restored from the server. Passwords and recovery tokens are not saved in browser storage. The Axios client sends the stored Bearer access token. Login/registration read `{accessToken,user}`; protected API 401 responses clear the token and account state. The token is stored in sessionStorage and revalidated on reload; no refresh endpoint exists. Before rendering, a new tab restores the active session from another live tab through a same-origin BroadcastChannel, isolated by API URL (or demo mode). Login, logout and detected invalidation propagate to other tabs. Only an opaque change marker is stored in localStorage, so suspended or restored tabs cannot revive an obsolete login. Sessions are checked again on focus, when a tab becomes visible, and every 30 seconds; server-side revocation is therefore detected on the next check or protected request. Background browser throttling can delay the periodic check. Sharing requires BroadcastChannel support and at least one live tab holding the current session; closing all site tabs ends browser-held credentials. Browsers without BroadcastChannel retain reload restoration in the current tab but cannot restore a session into a separate new tab. Failed logout leaves the local account visible until the server confirms logout. A failed initial session check shows a retry action and keeps protected routes closed. If a previously confirmed session cannot be rechecked because of a temporary service or network failure, the app keeps the signed-in state and open forms mounted, including during retry. Confirmed logout, expiry and cross-tab session changes still clear access; protected API requests continue to enforce server authorization.

`RequireAccess` guards signed-in and role-specific routes; safe local return paths restore the requested page after login. Navigation uses the same explicit role model. Administrators do not automatically receive other roles.

- Account settings update name/email with current-password proof. Password changes require confirmation and return to login.
- Administrators search accounts, assign additive roles, and enable/disable accounts.
- Cataloguers create/edit lots in draft auctions and mark them ready. A lot has a title, description, condition report, starting price, lower and upper estimates, an optional reserve that is hidden from bidders, a closing time within the auction schedule, and photos. Photos are uploaded, previewed, reordered, removed and one is chosen as the main photo. Photos must be JPEG, PNG or WebP, at most 5 MB each and at most 10 per lot (`utils/lotPhotos.ts`); a lot needs at least one photo before it is marked ready. Published lots cannot be edited here. In demo mode, photos are shrunk and kept in browser storage.
- Auction managers create draft auctions and edit their title, description and times, edit draft terms, publish auctions, review/revoke bidder registrations and resolve/dismiss disputes. Times are entered in the user's local time zone and sent to the API in UTC. Published auctions cannot be edited.
- **Closing schedule:** on a draft auction's page, managers choose when the first lot closes and how many minutes apart the next lots close. Lots close in lot-number order, lowest first. A preview shows each lot's new closing time (and the current one) before saving; times outside the auction are refused. Saving sets every lot's closing time. Rules are in `utils/closingSchedule.ts`.
- **Publication checks:** the page lists what the backend says is still missing (terms, auction or lot details, lots that are not ready, closing times outside the auction, a schedule that no longer matches the lots). **Publish auction** is enabled only when the backend reports that nothing is missing. A refused or failed publication shows the error and the problems, never a success message. **Check again** loads the check again without clearing anything typed in the terms or schedule forms; saving one of those forms keeps what was typed in the other.
- **Lifecycle:** management pages show the backend's lifecycle state for each auction: Draft, Published, Open, Closing or Closed. Public pages show the same state as Upcoming, Open for bidding, Closing or Ended (`utils/lifecycle.ts`).
- Bidders accept versioned terms separately for each auction, request approval, see status/reasons, and refresh approval. A bid form is available only with current approval/current terms. The server must recheck all conditions before accepting a bid.
- Registered bidders can raise disputes and see outcomes.
- Forgot/reset password pages use API endpoints; expiry, single use and actual email delivery belong to the backend.

Completed authentication/account/admin APIs and Mailpit recovery are documented in [the backend README](../backend/README.md). The [remaining backend handoff](../docs/auction-api-handoff.md) covers missing auction, catalogue, approval, bidding and dispute APIs, their permission rules and acceptance criteria. This checkout does not contain the second application.

## Atomic Design

Keep primitives in `atoms/` (`Button`, `Input`, `Select`, `TextArea`), labelled fields and small state groups in `molecules/`, complete reusable forms/workflow sections in `organisms/`, shared layouts in `templates/`, and route composition in `pages/`. `ActionForm` provides common pending/error/success states, field focus and duplicate-submit protection. Keep API calls in `services/`, shared access/form rules in `utils/`, and session state in the auth provider. The new staff pages compose these layers.

## Auctions and lots

Public auction/lot requests use the real API by default. A 404 resolves to a not-found page; other failures show a retry action. To preview the existing fixtures without the backend, explicitly set `VITE_USE_SAMPLE_AUCTIONS=true` in `.env.local`; this only works in development. It does not simulate authentication or staff operations. Keep it false when checking backend integration so IDs and registration state refer to real auctions.

**Auction and lot pages** show public information only. An auction page shows its description, start and end times, a status (Upcoming, Open for bidding, Ended), the terms and its lots. A lot page shows the lot number, description, condition report, estimate range, starting price, closing time and a status, with a link back to its auction. Its gallery starts on the main photo; the thumbnails below choose another photo with a click or the keyboard (Tab, then Enter or Space). A lot without photos shows the placeholder image. The status is the backend's lifecycle, or is worked out from the times when a response has none (`utils/lifecycle.ts`); live prices and countdowns belong to the bidding feature. Times are shown in the visitor's time zone with its name (for example `15 Jan 2027, 18:00 CET`) and prices in EUR. The pages never show a reserve price, even if a response contained one. The sample data includes photos (simple drawings in `public/images/samples`) for the scooter and the pocket watch.

**Search lots** (`/lots`) searches the titles and descriptions of all public lots, filters by auction and starting-price range, and sorts by closing time, starting price or title. Every choice is kept in the address (for example `/lots?search=watch&maxPrice=1500&sort=price-desc`), so reloading, sharing the link and Back/Forward show the same search. Only non-default values appear in the address. Price ranges are checked before searching. If the auction list cannot load, the page shows an error with **Try again**, and search still works across all auctions. The page always calls `GET /lots` (also with `VITE_USE_SAMPLE_AUCTIONS=true`); demo mode answers it. Rules are in `utils/catalogSearch.ts`; the demo's matching and sorting, which the backend should copy, is in `demo/catalogSearch.ts`.

The BidForm is a basic approved-bidder entry point. Live bidding, current bid streams, proxy bidding and the full bidding engine belong to the bidding feature.

## Environment and API client

`.env.example` defines `VITE_API_BASE_URL=http://localhost:3000/api` and `VITE_USE_SAMPLE_AUCTIONS=false`. Copy it to ignored `.env.local` and agree the endpoint with the backend team. Restart Vite after changing it. The API client uses a ten-second timeout, JSON responses and `Authorization: Bearer` when signed in. Cookies and CSRF headers are not used.

The backend must allow the exact frontend origin in `WEB_APP_ORIGINS` and allow `Authorization` in preflight requests, with credentials disabled. Public `VITE_` values are compiled into the bundle: never put secrets in them.

Follow [the backend README](../backend/README.md) for real services, admin bootstrap and mailbox recovery. Both demo/sample flags must be false for integration. The users/account/admin endpoints are implemented; auction/catalogue/management/bidding/dispute endpoints are still proposed.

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
using `package-lock.json`. The isolated checks need no backend. A separate integration job starts PostgreSQL, Mailpit, users-service and the gateway with generated local test secrets, then runs `npm run test:backend`. No shared deployment secrets or registry login are needed.

The **Frontend quality gate** passes only when the checks, Docker and integration jobs
succeed. Make this status required in the repository's `main` branch protection
or ruleset, together with approval by at least one other team member. An admin
must configure those settings; this change does not alter repository permissions.

| Gate                        | Policy                                                                                                                      |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Defects and maintainability | ESLint TypeScript/React rules, zero warnings; TypeScript strict checks                                                      |
| Complexity                  | Maximum cyclomatic complexity 15 per function and nesting depth 4, including tests                                          |
| Formatting                  | Prettier must pass                                                                                                          |
| Duplication                 | At most 5% duplicated lines in `src/` and `tests/`; blocks must have at least 10 lines and 100 tokens                       |
| Unit tests                  | All Vitest tests pass; core auth/access/transport rules meet 80% lines, statements, branches, and functions                 |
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
threshold applies separately to validation, role/return-path rules, bidding eligibility,
lot-form conversion, authentication services and Bearer transport; it is not an 80%
whole-application coverage claim. Browser test coverage is separate and is not merged into LCOV.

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
