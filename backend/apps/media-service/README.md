# Media Service

The Media Service is a Python-based microservice for managing
file uploads, local file storage, file metadata, and retrieval.

## Current Status

FastAPI service with a health check endpoint, file upload,
local file storage, PostgreSQL metadata persistence,
and file retrieval by ID.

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

Run the following command before starting the service:

```bash
python migrate.py
```

The migration creates the `media_files` table and can
be executed repeatedly.

## Run the Service

```bash
python -m uvicorn main:app --port 3002
```

## Health Check

GET http://localhost:3002/api/health

Expected response:

```json
{"status": "ok"}
```

## File Upload

Endpoint: `POST /api/media/upload`

- Accepts files using multipart/form-data.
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
- Returns HTTP 404 if the metadata or stored file is missing.

## File Metadata

The following metadata is stored in PostgreSQL:

- Unique file ID
- Original filename
- Relative storage path
- Content type
- File size in bytes
- Upload timestamp

## Architecture

The Media Service separates responsibilities into
independent modules:

- `main.py`: API endpoints and dependency configuration.
- `media_service.py`: File upload and retrieval workflows and business logic.
- `media_repository.py`: Database operations for file metadata.
- `database.py`: PostgreSQL connection management.
- `migrate.py`: Database migration execution.
- `migrations/`: Database schema definitions.
- `tests/`: Automated tests.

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

## Continuous Integration

The backend CI pipeline provides an isolated PostgreSQL
instance, installs Python dependencies, runs database
migration, and executes automated tests.

The Media Service checks are included in the backend
quality gate.

## API Documentation

http://localhost:3002/docs

## Current Limitations

- File type and size validation are not implemented yet.
- Media Service Docker deployment is not implemented yet.