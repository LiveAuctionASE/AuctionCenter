import os
from contextlib import closing
from pathlib import Path
from uuid import UUID

import jwt
from fastapi import FastAPI, Header, HTTPException, UploadFile
from jwt.exceptions import InvalidTokenError

from database import get_connection
from media_repository import find_active_file_for_user, save_file_metadata
from media_service import upload_file

app = FastAPI(title="Media Service")

STORAGE_DIR = Path(__file__).resolve().parent / "storage"


def persist_metadata(**metadata):
    with closing(get_connection()) as connection:
        save_file_metadata(connection, **metadata)
        connection.commit()


def get_user_id(authorization: str | None) -> UUID:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(
            status_code=401,
            detail="Authentication is required",
        )

    token = authorization.removeprefix("Bearer ").strip()

    try:
        payload = jwt.decode(
            token,
            os.environ["JWT_ACCESS_SECRET"],
            algorithms=["HS256"],
            issuer=os.getenv("JWT_ISSUER", "livebid-auth"),
            audience=os.getenv("JWT_AUDIENCE", "livebid-api"),
        )
    except InvalidTokenError as exc:
        raise HTTPException(
            status_code=401,
            detail="Invalid access token",
        ) from exc

    try:
        return UUID(payload["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=401,
            detail="Invalid user ID",
        ) from exc


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.post("/api/media/upload", status_code=201)
def upload(
    file: UploadFile,
    authorization: str | None = Header(default=None),
):
    created_by = get_user_id(authorization)

    return upload_file(
        stream=file.file,
        filename=file.filename or "unnamed",
        content_type=file.content_type or "application/octet-stream",
        storage_dir=STORAGE_DIR,
        persist_metadata=persist_metadata,
        created_by=created_by,
    )


@app.get("/api/media/{file_id}")
def get_media(
    file_id: UUID,
    authorization: str | None = Header(default=None),
):
    user_id = get_user_id(authorization)
    with closing(get_connection()) as connection:
        matching_id = find_active_file_for_user(
            connection,
            file_id=file_id,
            user_id=user_id,
        )
    if matching_id is None:
        raise HTTPException(status_code=404, detail="Media file was not found")
    return {"id": str(matching_id)}
