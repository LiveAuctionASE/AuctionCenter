from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, UploadFile

from database import get_connection
from media_repository import save_file_metadata
from media_service import upload_file

app = FastAPI(title="Media Service")

STORAGE_DIR = Path(__file__).resolve().parent / "storage"


def persist_metadata(**metadata):
    with closing(get_connection()) as connection:
        save_file_metadata(connection, **metadata)
        connection.commit()


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/media/upload", status_code=201)
def upload(file: UploadFile):
    return upload_file(
        stream=file.file,
        filename=file.filename or "unnamed",
        content_type=file.content_type or "application/octet-stream",
        storage_dir=STORAGE_DIR,
        persist_metadata=persist_metadata,
    )
