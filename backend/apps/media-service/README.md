# Media Service

The Media Service is a Python-based microservice for managing
file uploads, local file storage, file metadata, and retrieval.

## Current Status

FastAPI service with a health check endpoint,
file upload, local file storage, and automated testing.

Automated tests are integrated into the backend CI pipeline.

## Requirements

- Python 3.14

## Local Setup

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
```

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

## Run Tests

```bash
python -m pytest -v
```

## API Documentation

http://localhost:3002/docs

## File Upload

Endpoint: `POST /api/media/upload`

- Accepts files using multipart/form-data.
- Stores files locally in the `storage/` directory.
- Generates a unique UUID for each uploaded file.
- Returns the file ID and original filename.
- Returns HTTP 201 on successful upload.

Uploaded files are excluded from Git.

## Current Limitations

- Database integration is not implemented yet.
- File retrieval by ID is not implemented yet.
- File type and size validation are not implemented yet.