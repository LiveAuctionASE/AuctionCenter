# ADR: Backend container build and versioning

Date: 2026-12-14
Status: Proposed for team review

## Context

ADR-013 already defines Docker Compose as the backend
deployment approach. The current NestJS services need
reproducible, secure and independently deployable images.

## Decision

- Use multi-stage Docker builds to reduce runtime dependencies.
- Use Node.js 24 to match the backend runtime.
- Run applications as non-root users to reduce security risks.
- Tag images with Git commit identifiers for traceability.
- Use health checks and smoke tests to verify deployment.
- Exclude local environment files from Docker builds.
- Enforce LF line endings for backend shell scripts.

## Consequences

- Consistent application environments.
- Reduced runtime image contents.
- Traceable application versions.
- Rollback possible with retained images.
- Automated verification of basic service availability.

CI integration and production deployment remain follow-up work.

## Implementation Update – 2026-12-20

The Media Service follows the existing backend container build
and versioning decisions.

- Python 3.14 is used for the FastAPI runtime.
- The service uses a multi-stage Docker build and a non-root user.
- Uploaded files are preserved in a named Docker volume.
- Service availability and database connectivity are verified
  through separate health endpoints and container smoke tests.
- The Media Service image is built, versioned, and verified
  through the backend CI pipeline.

CI integration is implemented for the current backend services.
Production deployment remains follow-up work.