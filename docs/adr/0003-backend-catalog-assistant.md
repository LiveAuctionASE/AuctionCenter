# ADR: Catalog Assistant Service architecture

Date: 2026-12-30
Status: Proposed for team review

## Context

The project requires an LLM-based catalog assistant that transforms
cataloguers' rough notes into structured lot drafts while preserving
reported defects and uncertainty and avoiding invented information.

The submitted technology stack requires structured output validation
with Pydantic, a replaceable LLM provider, and human review.

The service must integrate with the existing backend architecture
without duplicating authentication or lot persistence responsibilities.

## Decision

- Implement an independent, stateless FastAPI service, following the
  existing backend technology and data ownership decisions.

- Use Google Gemini with `gemini-3.5-flash-lite` as the initial model
  because it supports structured output and provides Free Tier access
  for development and evaluation without operating a local LLM.

- Introduce an `LLMProvider` protocol to separate draft-generation
  logic from the provider-specific implementation.

- Use system instructions and a JSON Schema to guide generation,
  and Pydantic to validate the returned structure independently.

- Return generated content as a draft for human review.
  Lot persistence remains the responsibility of Auction Service.

- Reuse the existing Users Service session validation endpoint
  through synchronous REST communication instead of implementing
  separate JWT and session validation logic. Enforce the cataloguer
  role within the Catalog Assistant Service.

- Follow the Media Service convention for internal API routes.
  External API versioning will be coordinated during API Gateway
  integration.

- Mock external dependencies in automated CI tests and keep the
  health endpoint independent of Gemini availability.

- Follow the existing backend Docker, versioning, and quality gate
  decisions.

## Consequences

- LLM providers can be replaced without changing draft-generation logic.
- The service does not require its own database or persistent storage.
- Authentication and session ownership remain centralized.
- Revoked sessions and unauthorized roles are rejected.
- Users Service availability is required for protected requests.
- Gemini availability, network latency, and provider limits affect
  draft generation.
- Structured output validation does not guarantee semantic accuracy.
  Human review remains necessary.
- Manual cataloguing remains independent of the LLM service.
- Automated CI tests do not require real Gemini credentials or
  consume API quotas.
- Representative LLM evaluation, acceptance testing, and performance
  testing are addressed separately under BS-17.

## References

- [Backend architecture decisions](0001-backend-architecture-decisions.md)
- [Backend authentication and versioning](0002-backend-auth-and-versioning.md)
- [Backend container build and versioning](0002-backend-container-build-and-versioning.md)
- [Catalog Assistant Service README](../../backend/apps/catalog-assistant-service/README.md)