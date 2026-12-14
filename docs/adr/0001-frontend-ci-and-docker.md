# ADR 0001: Frontend CI and Docker serving layer

Date: 2026-12-14
Status: Proposed for team review

## Context

The shared course requirements call for automated analysis, substantial acceptance
testing, versioned Docker images, container deployment, architectural decisions,
and a visible quality gate before merging. The repository currently contains only
the React frontend. The frontend contributor should be able to check and deploy
that application while the backend and mobile teams implement their components.

## Decision

Use GitHub Actions in the shared repository with Node 24 and the npm lockfile.
Run ESLint, Prettier, strict TypeScript, jscpd, Vitest with V8 coverage, and the
existing Chromium acceptance tests. ESLint covers common defects and React rules,
plus complexity and nesting; jscpd adds duplication analysis. This combination is
the proposed frontend equivalent to the course's SonarQube option. Source and
test code are analyzed, and coverage includes every TS/TSX application source
file except declarations. See the frontend README for explicit thresholds.

Initially enforce coverage for existing form validation and keep other coverage
gaps visible. Extend enforcement with new behavior and tests. Do not exclude
untested product code to raise the displayed coverage. UI acceptance tests remain
separate from unit coverage. Mocking the authentication API permits independent
frontend checks; real integration still requires the backend.

Build the static bundle in a Node stage and serve it in a non-root Nginx stage.
Use root Compose configuration with just the frontend service for now. Verify
health, SPA deep links, bundle delivery, and API/static 404 behavior in CI. Save
the image as a commit-SHA-tagged artifact rather than requiring registry secrets
or automatically publishing it. Deployment and rollback select an exact retained
image through Compose. An administrator makes the single aggregate quality gate
and a peer's approval required on `main`.

## Consequences

The frontend is independently testable and containerized without assuming backend
technology or managing team services. CI images run on Linux amd64; other target
architectures need an appropriate build. Public API configuration is fixed at
build time. Actions artifacts expire, so releases need longer-term retention or
a registry when the team agrees on one. Base image tags receive upstream updates;
rebuilding a commit can change its base, whereas a retained image preserves its
original contents.

This establishes a frontend pipeline, not the complete course delivery system.
The team still needs full-stack workflows, backend/mobile pipelines, performance
and concurrency tests, LLM evaluation, support services and persistent data,
deployment/scaling demonstrations, and shared Definition of Done and traceability.
If the team or assessor requires SonarQube specifically, integrate that shared
service and import the generated LCOV rather than claiming ESLint alone replaces
all of its capabilities.
