# AuctionCenter – Backend Architecture Decisions

**Project:** AuctionCenter – Live Online Auction Platform

**Date:** 14 December 2026

**Status:** Proposed for team review

---

# ADR-001: Monorepo Structure for Backend Services

## Context

AuctionCenter backend consists of multiple microservices developed using different technologies, including NestJS with TypeScript and Python FastAPI.

Managing dependencies and configurations separately for every NestJS service would introduce unnecessary duplication.

At the same time, the backend must remain separated from the existing frontend project structure and dependencies.

## Decision

We decided to maintain all backend services inside a dedicated `backend/` directory within the existing project repository.

The backend will use:
- One shared npm workspace for all NestJS services.
- One shared `node_modules` directory for compatible Node.js dependencies.
- Independent Python virtual environments for FastAPI services.
- Separate configurations and application entry points for each microservice.

Each service will maintain its own `package.json` or Python dependency configuration.

## Consequences

- Backend dependencies can be managed centrally.
- Compatible Node.js dependencies can be shared.
- Python dependencies remain independent.
- Services can be developed and executed independently.
- Workspace configuration and dependency compatibility require maintenance.

---

# ADR-002: Polyglot Microservices Architecture

## Context

AuctionCenter contains different business and technical responsibilities, including user management, auction management, bidding, AI-assisted cataloguing, notifications and file processing.

These responsibilities have different technical requirements.

Using a single application for all functionality could increase coupling and make independent development and deployment more difficult.

Additionally, different programming language ecosystems provide advantages for different types of workloads.

## Decision

We decided to adopt a Polyglot Microservices Architecture.

Each microservice will have:
- A clearly defined responsibility.
- Its own business logic.
- Ownership of its data.
- Defined communication interfaces.
- Independent development and deployment capability.

We will use NestJS with TypeScript for the main business services and Python FastAPI for selected services where its ecosystem is more suitable.

## Consequences

- Services can be developed independently.
- Different technologies can be selected according to service requirements.
- Services can be deployed and scaled independently.
- Communication between services introduces network and messaging complexity.
- Distributed transactions, consistency and monitoring require additional consideration.
- More than one programming language and development environment must be maintained.

---

# ADR-003: NestJS with TypeScript for Main Backend Services

## Context

The project requires maintainable backend services with clear responsibilities, structured business logic, testing capabilities and communication interfaces.

Java is recommended in the project requirements, but teams are allowed to select their own technology stack.

Our development team has experience with JavaScript, TypeScript and Node.js.

## Decision

We decided to use NestJS with TypeScript for the main transactional backend services.

The planned services include:

- API Gateway.
- Users Service.
- Auction Service.
- Bidding Service.
- Notification Service.
- Order & Payment Service.
- Realtime Service.

NestJS provides a structured application architecture through modules, controllers, providers and dependency injection.

## Consequences

- TypeScript provides static typing and supports maintainable code.
- NestJS provides a consistent structure across business services.
- Dependency injection supports separation of responsibilities and testing.
- The team can use its existing technical experience.
- CPU-intensive operations may require additional processing strategies.
- Performance must be evaluated through actual workload testing.

Java with Spring Boot was considered as an alternative. It offers a mature enterprise ecosystem and strong support for backend development. However, NestJS was selected because of team experience, development productivity and its suitability for the planned architecture.

This decision does not imply that NestJS is universally faster or technically superior to Java.

---

# ADR-004: Python FastAPI for Selected Backend Services

## Context

Some AuctionCenter functionality requires artificial intelligence, natural language processing and image-processing capabilities.

Python provides a mature ecosystem for these domains, including libraries for machine learning, computer vision and language processing.

Implementing these functionalities using TypeScript is possible, but Python offers convenient integration with established AI and image-processing libraries.

## Decision

We decided to use Python FastAPI for selected backend services.

The initial services are:

**Catalog AI Service**
- LLM integration.
- Automatic lot title generation.
- Structured lot description generation.
- Condition report generation.
- Missing information identification.
- Uncertain information identification.

**Media Service**
- File validation.
- Image processing.
- Image resizing.
- Thumbnail generation.
- Image-related processing operations.

FastAPI will expose HTTP APIs and automatically generate OpenAPI documentation.

## Consequences

- Python libraries can be integrated directly.
- AI functionality remains independent of transactional business services.
- Services can be developed and deployed independently.
- Additional Python dependencies and environments must be maintained.
- Communication contracts between TypeScript and Python must be clearly defined.
- Performance depends on the workload and implementation, not simply the framework.

---

# ADR-005: RabbitMQ for Asynchronous Inter-Service Communication

## Context

Microservices need to exchange information without creating unnecessary direct dependencies.

Some operations do not require an immediate response from other services.

For example, after a bid is accepted, the Realtime Service and Notification Service need to receive information about the event.

Direct synchronous communication between all services would increase coupling and could make the system more dependent on the availability of individual services.

## Decision

We decided to use RabbitMQ as the message broker for asynchronous communication.

Services will publish and consume messages using defined exchanges, queues and routing keys.

Proposed events include:

- UserRegistered.
- AuctionPublished.
- LotPublished.
- BidAccepted.
- BidOutbid.
- LotExtended.
- LotClosed.
- PaymentCompleted.

Both NestJS and Python services will communicate through RabbitMQ using agreed message contracts.

## Consequences

- Services can communicate asynchronously.
- Producers do not need to wait for every consumer.
- Services can process events independently.
- Temporary consumer failures can be handled through message acknowledgements and retries.
- Duplicate message processing must be considered.
- Eventual consistency introduces additional complexity.
- Reliable event publishing and consumption require patterns such as Transactional Outbox and idempotent consumers.

---

# ADR-006: API Gateway Architecture

## Context

AuctionCenter contains multiple backend microservices.

Without a centralized entry point, each client would need to know the internal address and communication details of individual services.

This would increase integration complexity and expose internal service architecture.

## Decision

We decided to introduce a dedicated API Gateway developed using NestJS.

The API Gateway will serve as the public entry point for incoming API requests.

Its responsibilities will include:

- Request routing.
- Authentication validation.
- Request-level authorization where appropriate.
- Rate limiting.
- API entry-point management.
- Centralized request handling.

Business logic will remain inside the responsible microservices.

## Consequences

- Internal service addresses can remain private.
- API routing becomes centralized.
- Service integration becomes more manageable.
- The Gateway introduces an additional network component.
- Gateway availability and performance become important.
- It must avoid becoming a centralized location for business logic.

---

# ADR-007: Independent Data Ownership per Microservice

## Context

Microservices require clear data ownership.

Sharing databases directly between services would introduce dependencies on internal database structures.

For example, the Notification Service should not directly query the Bidding Service database to determine whether a bidder has been outbid.

## Decision

We decided that every microservice will own and manage its business data.

Proposed ownership:

| Service | Data ownership |
|---|---|
| Users Service | User accounts, credentials, roles and permissions |
| Auction Service | Auctions, lots and bidder registrations |
| Bidding Service | Bids, proxy bids and bidding results |
| Notification Service | Notifications and notification history |
| Order & Payment Service | Invoices, orders and payment records |
| Realtime Service | No independent authoritative business data initially |
| Catalog AI Service | No independent business database initially |
| Media Service | File metadata and storage references |

Other services must access required information through documented APIs or messaging events rather than directly querying another service's database.

## Consequences

- Services maintain independent data models.
- Internal database changes are less likely to affect other services.
- Data duplication may be necessary.
- Cross-service queries become more complicated.
- Eventual consistency must be considered.
- Each service is responsible for its own data integrity and persistence.

---

# ADR-008: Independent Database and ORM Selection

## Context

Different microservices have different data requirements.

Forcing every service to use the same database or ORM may introduce unnecessary technical restrictions.

The service owner should be able to select the persistence technology according to the service's responsibilities.

## Decision

We decided that database and ORM selection will be made independently by each microservice owner.

Each service owner must document:

- Selected database technology.
- Selected ORM or data-access approach.
- Reasons for the selection.
- Data model.
- Database migration strategy.
- Backup and recovery considerations.

No single ORM or database technology will be imposed on all services.

## Consequences

- Services can select suitable persistence technologies.
- Service owners have greater technical independence.
- Different database technologies may coexist.
- Maintenance and monitoring may become more complicated.
- Integration and operational conventions must be documented consistently.

---

# ADR-009: Local Filesystem for File Storage

## Context

AuctionCenter needs to store uploaded files, including auction lot images and user profile images.

The current project scope does not require a separate object-storage platform.

Introducing additional storage infrastructure would increase deployment and configuration complexity.

## Decision

We decided to use local filesystem storage managed by the Media Service.

The Media Service will:
- Receive uploaded files.
- Validate file types and sizes.
- Generate unique filenames.
- Store files in the designated storage directory.
- Maintain file metadata and storage references.
- Provide controlled file retrieval.

The storage directory will be mounted as a persistent Docker volume during containerized deployment.

## Consequences

- File storage is straightforward to implement.
- No separate object-storage service is required.
- Local development is simpler.
- Persistent storage must be configured correctly.
- Backup and file-access security must be implemented.
- Horizontal scaling across multiple machines will require additional storage considerations.

---

# ADR-010: URI-Based API Versioning

## Context

Backend API contracts may evolve during development.

Changes to existing endpoints can introduce compatibility problems for services and API consumers.

We need a clear versioning strategy that allows API changes without immediately breaking existing integrations.

## Decision

We decided to use URI-based API versioning.

Example:

`/api/v1/auth/register`

Future breaking changes can introduce:

`/api/v2/auth/register`

NestJS services will use NestJS URI versioning.

FastAPI services will follow the same URL convention for consistency.

## Consequences

- API versions are explicit.
- Different API versions can coexist.
- Frontend and mobile integrations can identify the required version.
- Versioned endpoints must be maintained.
- Breaking changes require an appropriate versioning strategy.

---

# ADR-011: Swagger / OpenAPI for API Documentation

## Context

AuctionCenter contains independently developed backend services using different programming languages.

Developers need a consistent way to understand API endpoints, request parameters, response structures and authentication requirements.

## Decision

We decided to use Swagger/OpenAPI for HTTP API documentation.

NestJS services will use `@nestjs/swagger`.

FastAPI services will use their built-in OpenAPI documentation capabilities.

Each service will maintain its own API documentation.

The API Gateway may later provide access to an aggregated API documentation portal.

## Consequences

- API documentation is available independently for every service.
- Developers can inspect and test endpoints interactively.
- API contracts are easier to communicate between service owners.
- Documentation can be generated from application definitions.
- API schemas and descriptions must be maintained.
- Additional integration may be needed to aggregate service specifications.

---

# ADR-012: npm Workspaces for NestJS Services

## Context

The backend contains multiple NestJS applications.

Installing compatible Node.js dependencies separately for every service would introduce unnecessary duplication.

However, the frontend and backend must maintain separate dependency environments.

Python services also require independent dependency management.

## Decision

We decided to use npm workspaces for the NestJS applications inside the backend directory.

The backend will contain:

- One root `package.json`.
- One root `package-lock.json`.
- One shared `node_modules` directory.
- Separate `package.json` files for individual NestJS services.

FastAPI services will maintain independent Python virtual environments and dependency configurations.

## Consequences

- Compatible Node.js dependencies can be shared.
- Backend dependency management becomes centralized.
- Individual services can declare their own dependencies and scripts.
- Dependency conflicts must be managed.
- Each microservice remains an independent runtime and deployment unit.
- Python dependencies remain separate from npm.

---

# ADR-013: Docker Compose for Backend Deployment

## Context

AuctionCenter requires multiple backend services and supporting infrastructure.

Running and configuring each service manually would make local deployment and integration testing more complicated.

The project requirements allow local server deployment and require Docker-based deployment of application services and supporting infrastructure.

## Decision

We decided to use Docker and Docker Compose for backend deployment.

Docker Compose will manage:
- NestJS microservices.
- FastAPI microservices.
- RabbitMQ.
- Database containers selected by service owners.
- Other required supporting services.

Persistent volumes will be configured for database data and local file storage.

## Consequences

- Services can be started and managed consistently.
- Local deployment becomes reproducible.
- Integration testing becomes easier.
- Container configuration must be maintained.
- Networking and persistent storage require careful configuration.
- Each service requires its own appropriate Docker build configuration.

---

# References

## Project requirements

**Advanced Software Engineering Project Work – Shared Technical Requirements and Course Framework**

Relevant requirements include:
- Technology stack selection.
- Architecture and Architecture Decision Records.
- Independent service responsibilities.
- Testing at all levels.
- Performance testing.
- LLM feature evaluation.
- Docker deployment.
- Continuous delivery.
- Requirements traceability.

## Official technical documentation

- NestJS: https://docs.nestjs.com/
- NestJS Microservices: https://docs.nestjs.com/microservices/basics
- NestJS Versioning: https://docs.nestjs.com/techniques/versioning
- NestJS Swagger: https://docs.nestjs.com/openapi/introduction
- FastAPI: https://fastapi.tiangolo.com/
- RabbitMQ: https://www.rabbitmq.com/docs
- Docker Compose: https://docs.docker.com/compose/
- OpenAPI: https://spec.openapis.org/oas/latest.html
- npm Workspaces: https://docs.npmjs.com/cli/using-npm/workspaces

---

**Document note:** All decisions in this document are proposed for team review. They should be reviewed and approved by the development team. Changes to accepted decisions should be reflected in this document as the architecture evolves.
