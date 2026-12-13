# LiveBid frontend

React, TypeScript, and Vite application for LiveBid Auction Center. This setup
provides placeholder navigation and development tooling; the auction and login
features will be implemented in later tasks.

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
│   ├── app/AppRouter.tsx       # Route definitions
│   ├── components/
│   │   ├── atoms/             # Small UI elements: PageHeading
│   │   ├── molecules/         # Small UI groups: Navigation
│   │   ├── organisms/         # Larger sections: Header
│   │   └── templates/         # Page layouts: MainLayout
│   ├── config/env.ts          # Public environment configuration
│   ├── hooks/                 # Reusable React hooks, added when needed
│   ├── pages/                 # Components for individual routes
│   ├── services/apiClient.ts  # Shared Axios instance
│   ├── types/                 # Shared application types, added when needed
│   ├── App.tsx                # Application component
│   ├── index.css              # Global and layout styles
│   └── main.tsx               # React entry point and BrowserRouter
├── tests/navigation.spec.ts   # Browser acceptance tests
├── .env.example               # Public configuration template
└── playwright.config.ts       # Acceptance test server and browser settings
```

Keep route-specific content in `pages/` and reusable UI in the Atomic Design
layers. Keep backend communication in `services/`. The empty `hooks/` and `types/`
directories contain `.gitkeep` so Git preserves them until they contain code.
Add `src/assets/` for imported images or `public/` for static files when needed.
Shared Git ignore rules live in the repository root `.gitignore`.

## Routes

| URL            | Page                        |
| -------------- | --------------------------- |
| `/`            | Home                        |
| `/auctions`    | Auction catalog placeholder |
| `/login`       | Login placeholder           |
| Any other path | Not found, with a link home |

`AppRouter` renders the matching page inside `MainLayout` through React Router's
`Outlet`. The layout keeps the shared header and navigation visible on every page.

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

The placeholder pages make no API requests and run without a backend.
Authentication, CORS, and live-update transport need to be agreed with the backend
team before implementing those features.

Only public configuration belongs in `VITE_` variables because Vite includes
these values in the browser bundle. Keep secrets in the backend.
See [Vite environment variables](https://vite.dev/guide/env-and-mode).

## Development checks

| Command                | Purpose                                                          |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run dev`          | Start Vite with hot reload                                       |
| `npm run build`        | Type-check the app, configuration, and tests; build into `dist/` |
| `npm run preview`      | Preview the production build locally                             |
| `npm run lint`         | Check TypeScript and React rules with no warnings allowed        |
| `npm run lint:fix`     | Apply automatic ESLint fixes                                     |
| `npm run format`       | Format source and configuration with Prettier                    |
| `npm run format:check` | Verify formatting without editing files                          |
| `npm run test:e2e`     | Run navigation acceptance tests in Chromium                      |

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
links, refresh on nested routes, browser Back/Forward, runtime errors, and the
not-found fallback. They do not require a backend.

For Linux CI, install Chromium with `npx playwright install --with-deps chromium`.
Run all checks with `frontend/` as the working directory. Coordinate the shared
workflow and course quality gate with the infrastructure owner.

Commit `package-lock.json`; exclude `node_modules/`, `dist/`, local environment
files, and generated test results. Teammates and CI should use `npm ci` to install
the committed dependency versions.

## Deployment

Deploy `dist/` after `npm run build`. Configure the web server to serve
`index.html` for frontend routes such as `/auctions` and `/login`; preserve normal
handling for API requests and static assets. Set production `VITE_` values before
the build because they are embedded at build time.
