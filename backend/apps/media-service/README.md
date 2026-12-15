# Media Service

The Media Service is a Python-based microservice for managing
file uploads, local file storage, file metadata, and retrieval.

## Current Status

Initial FastAPI setup with a health check endpoint and
automated testing.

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