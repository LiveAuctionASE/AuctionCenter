# Media Service

The Media Service is a Python-based microservice for managing
file uploads, local file storage, file metadata, retrieval, and soft deletion.

## Current Status

FastAPI service with a health check endpoint, file upload,
file validation, local file storage, PostgreSQL metadata persistence,
file retrieval, and soft deletion by ID.

Automated tests are integrated into the backend CI pipeline.

## Requirements

- Python 3.14
- PostgreSQL 16

## Local Setup

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

## Database Configuration

The Media Service uses the existing shared PostgreSQL
infrastructure with a dedicated database user.

- Database: `auctioncenter_db`
- Database user: `media_service_user`
- Schema: `public`

Copy `.env.example` to `.env` and configure the database
connection settings.

Use the same media service password configured in
`backend/.env`.

Adjust the database port according to the local PostgreSQL
configuration.

For an existing PostgreSQL installation, the media service
database user and its permissions must be provisioned manually.

Never commit real credentials or `.env` files.

### Database Migration

Run the following command before starting the service locally:

```bash
python migrate.py
```

The migration creates the `media_files` table and can
be executed repeatedly.

## Run the Service

```bash
python -m uvicorn main:app --port 3002
```

## Docker Deployment

Run the following commands from the `backend/` directory.

Ensure that `backend/.env` is configured with the required
database password and shared JWT settings.

```bash
docker compose up -d --build --wait media-service
```

- The Media Service uses the existing PostgreSQL container.
- Database migrations run automatically before the service starts.
- The service runs as a non-root user.
- The API is available at http://localhost:3002.
- Uploaded files are stored in the `media_storage` named volume.
- File metadata persists in the `postgres_data` named volume.
- Container replacement preserves uploaded files and metadata.

For versioned deployment, rollback, and container smoke tests,
see the [Backend Docker documentation](../../README.md#docker).

Do not delete the named volumes unless permanent data deletion
is intended.

## Health Check

GET http://localhost:3002/api/health

Expected response:

```json
{"status": "ok"}
```

### Database Health Check

GET http://localhost:3002/api/health/database

Expected response:

```json
{
  "status": "connected",
  "database": {
    "current_user": "media_service_user",
    "current_database": "auctioncenter_db",
    "current_schema": "public"
  }
}
```

Database connectivity is verified through automated tests
and container smoke tests.

## File Upload

Endpoint: `POST /api/media/upload`

- Accepts files using multipart/form-data.
- Accepts JPEG, PNG, and WebP images only.
- Enforces a maximum file size of 5 MB (5,242,880 bytes).
- Validates the actual image format and content using Pillow.
- Rejects unsupported or mismatched image formats with HTTP 415.
- Rejects oversized files with HTTP 413.
- Rejects invalid or corrupted images with HTTP 422.
- Preserves the original image content.
- Does not persist rejected files or their metadata.
- Stores files locally in the `storage/` directory.
- Generates a unique UUID for each uploaded file.
- Stores file metadata in PostgreSQL.
- Returns the file ID and original filename.
- Returns HTTP 201 on successful upload.
- Removes the stored file if metadata persistence fails.

Uploaded files are excluded from Git.

## File Retrieval

Endpoint: `GET /api/media/{file_id}`

- Retrieves a file using its UUID.
- Returns the original file content, filename, and content type.
- Returns HTTP 200 on successful retrieval.
- Returns HTTP 422 for invalid file IDs.
- Returns HTTP 404 if the file is inactive, or if the metadata or stored file is missing.

## Media Reference Validation

Endpoint: `GET /api/media/{file_id}/validation`

- Returns JSON `{ "id": "<file_id>" }` when an active media record and its stored file exist.
- Returns HTTP 422 for invalid file IDs.
- Returns HTTP 404 with `detail.code` set to `MEDIA_NOT_FOUND` when the file is inactive or its metadata or stored file is missing.
- Keeps the file retrieval endpoint's original binary response unchanged.
- Auction Service uses this endpoint when associating media UUIDs with lots.

## File Deletion

Endpoint: `DELETE /api/media/{file_id}`

- Requires a valid JWT access token.
- Verifies file ownership using `created_by`.
- Marks the file as inactive without physically deleting the file or its metadata.
- Prevents retrieval of inactive files.
- Returns HTTP 204 on successful deletion.
- Returns HTTP 401 for unauthenticated requests.
- Returns HTTP 403 if the authenticated user is not the file owner.
- Returns HTTP 404 for unknown or inactive file IDs.
- Returns HTTP 422 for invalid file IDs.
- Performs ownership validation and status updates within a single database transaction.
- Role and session validation remain outside the Media Service.

Deletion rules for published lots will be clarified during Auction Service integration.

## File Metadata

The following metadata is stored in PostgreSQL:

- Unique file ID
- Original filename
- Relative storage path
- Content type
- File size in bytes
- Upload timestamp
- File status (`active` or `inactive`)
- File owner (`created_by`)

`GET /api/media/{file_id}/validation` returns the file ID as JSON for an active upload whose stored file exists. Auction Service uses this endpoint to validate media associations. File retrieval remains available as a binary response at `GET /api/media/{file_id}`.

## Architecture

The Media Service separates responsibilities into
independent modules:

- `main.py`: API endpoints and dependency configuration.
- `media_service.py`: File upload, retrieval, deletion, and related business logic.
- `media_validation.py`: File size, image format, and content validation.
- `media_repository.py`: Database operations for file metadata.
- `database.py`: PostgreSQL connection management.
- `migrate.py`: Database migration execution.
- `migrations/`: Database schema definitions.
- `tests/`: Automated tests.
- `performance/`: Performance test scripts, test data preparation, cleanup, and documentation.

## Run Tests

Ensure PostgreSQL is running and the database connection
settings are configured before executing integration tests.

```bash
python -m pytest -v
```

Automated tests cover:

- Health check endpoint.
- Database connectivity.
- Database migration.
- File upload and local storage.
- File metadata persistence.
- Upload and database integration.
- File cleanup when metadata persistence fails.
- File retrieval and response headers.
- Upload and retrieval integration.
- Invalid file IDs and missing files.
- Supported image formats and original content preservation.
- File size boundaries, invalid images, and mismatched image formats.
- Rejection of invalid uploads without file or metadata persistence.
- Soft deletion, file ownership, authentication, and inactive file retrieval.
- Complete file lifecycle: upload, retrieval, deletion, and retrieval after deletion.
- Repeated and concurrent file deletion.
- Preservation of the original upload timestamp during soft deletion.

## Performance Testing

Performance tests use k6 to evaluate the file retrieval
endpoint (`GET /api/media/{file_id}`) under normal and
peak workloads.

The tests measure response times, throughput, error rates,
and dropped iterations. CPU and memory usage are monitored
separately using Docker Stats.

For performance targets, test setup, execution instructions,
results, evaluation, limitations, and test data cleanup,
see the [Performance Testing README](performance/README.md).

## Continuous Integration

The backend CI pipeline provides an isolated PostgreSQL
instance, installs Python dependencies, runs database
migration, and executes automated tests.

The Media Service checks are included in the backend
quality gate. The Docker job also builds and smoke-tests
the versioned Media Service image.

## API Documentation

http://localhost:3002/docs

## Current Limitations

- Binary file retrieval by ID is not implemented yet.
- File type and size validation are not implemented yet.
- Media Service Docker deployment is not implemented yet.
http://localhost:3002/docs
