# Catalog Assistant Service

The Catalog Assistant Service is a Python-based FastAPI microservice
that transforms cataloguers' rough notes into structured lot drafts
using an LLM.

## Current Status

The service supports structured draft generation, Gemini integration,
provider abstraction, request and response validation, authentication,
authorization, and error handling.

Generated drafts require human review and editing before saving.
The service does not persist lot data.

## Requirements

- Python 3.14
- Gemini API key
- Running Users Service for authentication and authorization

No dedicated database or database migration is required.

## Local Setup

Run the following commands from the service directory:

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m pip install -r requirements-dev.txt
```

## Environment Configuration

The service reads the following environment variables:

| Variable | Description | Default |
| --- | --- | --- |
| `GEMINI_API_KEY` | Gemini API credential | None |
| `GEMINI_MODEL` | Gemini model | `gemini-3.5-flash-lite` |
| `USERS_SERVICE_URL` | Users Service base URL | `http://127.0.0.1:3001` |
| `USERS_SERVICE_TIMEOUT_MS` | Session validation timeout | `5000` |
| `INTERNAL_SERVICE_TOKEN` | Shared internal service credential | None |

Use `.env.example` as a configuration reference.

For local execution, configure these variables in the terminal
or IDE run configuration. The application does not automatically
load a service-level `.env` file.

For Docker deployment, configure the required credentials in
`backend/.env`. The internal service token must match the token
configured for the Users Service.

Never commit real credentials, API keys, or `.env` files.

## Run the Service

```bash
python -m uvicorn main:app --port 3004
```

## Docker Deployment

From the `backend/` directory, after completing the shared
backend environment configuration:

```bash
docker compose up -d --wait users-service
docker compose up -d --build --wait catalog-assistant-service
```

- The service runs as a non-root user.
- The API is available at http://localhost:3004.
- The service communicates with Users Service over the Docker network.
- No persistent storage is required.

For versioned deployment and rollback, see the
[Backend Docker documentation](../../README.md#docker).

## Health Check

Endpoint: `GET /api/health`

Expected response:

```json
{
  "status": "ok"
}
```

The health endpoint does not require authentication or a Gemini API call.

## Catalog Draft Generation

Endpoint: `POST /api/catalog/drafts`

Requires a valid Bearer access token, an active session,
and the `cataloguer` role.

### Example Request

```json
{
  "notes": "oak chest, 19th c?, replaced handles, worm holes back left, key missing"
}
```

### Example Response

HTTP 200

```json
{
  "title": "Oak Chest",
  "description": "An oak chest, possibly dating to the 19th century, featuring replaced handles.",
  "conditionReport": "Replaced handles. Worm holes on the back left. Key is missing.",
  "missingDetails": [
    "Exact dimensions",
    "Maker or origin",
    "Lock functionality"
  ]
}
```

The system instructions require the LLM to:

- Interpret abbreviations and domain-specific terms.
- Preserve reported defects, repairs, replacements, and missing parts.
- Preserve uncertain information.
- Avoid inventing provenance, dates, values, or other facts.
- Identify relevant missing details.

The response structure is validated using Pydantic.
Semantic accuracy remains subject to human review.

### Error Responses

| Status | Description |
| --- | --- |
| 401 | Missing or invalid authentication, or inactive session |
| 403 | Cataloguer role required |
| 422 | Invalid request |
| 502 | Invalid LLM response |
| 503 | LLM provider or authentication service unavailable |

## Architecture

The service separates responsibilities into independent modules:

- `main.py`: API endpoints, dependency configuration, and error handling.
- `auth.py`: Session validation through Users Service and role authorization.
- `catalog_service.py`: Draft generation and structured output validation.
- `llm_provider.py`: Provider abstraction and provider exception.
- `gemini_provider.py`: Gemini SDK integration.
- `schemas.py`: Request and response models.
- `prompts.py`: Cataloguing system instructions.
- `tests/`: Automated tests and fixtures.

The LLM provider abstraction allows another provider to be introduced
without changing the draft-generation logic.

## LLM Model and Limitations

The initial provider is Google Gemini using `gemini-3.5-flash-lite`.

The model was selected for structured output support,
low-cost experimentation, and Free Tier availability.

Observed Free Tier limits on December 29, 2026:

- 15 requests per minute (RPM).
- 250,000 tokens per minute (TPM).
- 500 requests per day (RPD).

These limits are account-dependent and may change.

LLM responses are non-deterministic and may contain semantic errors.
Generated content must be reviewed before saving.

If Gemini is unavailable, the service returns HTTP 503.
Manual cataloguing remains independent of the LLM service.

## Run Tests

```bash
python -m pytest -v
python -m ruff check .
python -m ruff format --check .
```

Automated tests cover:

- Health check.
- Request and response validation.
- Draft generation and provider abstraction.
- Gemini configuration and error handling.
- Catalog draft API integration.
- Authentication, session validation, and role authorization.

External dependencies are mocked in automated tests.
A real Gemini API key and a running Users Service are not
required to execute the test suite.

## Continuous Integration

The service is integrated into the existing backend CI pipeline.

The pipeline includes:

- Ruff linting, formatting, and complexity checks.
- Code duplication analysis.
- Automated tests and coverage reporting.
- Service API smoke tests.
- Versioned Docker image builds and container smoke tests.

The service checks are included in the backend quality gate.

## API Documentation

http://localhost:3004/docs

## Current Limitations

- API Gateway routing and frontend integration are pending.
- Extended acceptance testing, representative LLM evaluation,
  and performance testing are planned under BS-17.