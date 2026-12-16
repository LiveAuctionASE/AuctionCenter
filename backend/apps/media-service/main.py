from pathlib import Path
from shutil import copyfileobj
from uuid import uuid4

from fastapi import FastAPI, UploadFile

app = FastAPI(title="Media Service")

STORAGE_DIR = Path(__file__).resolve().parent / "storage"


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/media/upload", status_code=201)
def upload_file(file: UploadFile):
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)

    file_id = str(uuid4())
    file_path = STORAGE_DIR / file_id

    with file_path.open("wb") as buffer:
        copyfileobj(file.file, buffer)

    return {
        "id": file_id,
        "filename": file.filename,
    }