import os
from contextlib import closing
from pathlib import Path
from uuid import UUID

import jwt
from fastapi import FastAPI, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse, Response
from jwt.exceptions import InvalidTokenError

from database import get_connection
from media_repository import (
    get_file_for_deletion,
    get_file_metadata,
    mark_file_inactive,
    save_file_metadata,
)
from media_service import (
    MediaFileNotFoundError,
    MediaFileOwnershipError,
    delete_file,
    retrieve_file,
    upload_file,
)
from media_validation import FileValidationError

app = FastAPI(title="Media Service")

STORAGE_DIR = Path(__file__).resolve().parent / "storage"


def persist_metadata(**metadata):
    with closing(get_connection()) as connection:
        save_file_metadata(connection, **metadata)
        connection.commit()


def load_metadata(file_id):
    with closing(get_connection()) as connection:
        return get_file_metadata(connection, file_id)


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


@app.get("/api/health/database")
def database_health_check():
    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute("SELECT current_user, current_database(), current_schema()")
            user, database, schema = cursor.fetchone()

    return {
        "status": "connected",
        "database": {
            "current_user": user,
            "current_database": database,
            "current_schema": schema,
        },
    }


@app.post("/api/media/upload", status_code=201)
def upload(
    file: UploadFile,
    authorization: str | None = Header(default=None),
):
    created_by = get_user_id(authorization)

    try:
        return upload_file(
            stream=file.file,
            filename=file.filename or "unnamed",
            content_type=file.content_type or "application/octet-stream",
            storage_dir=STORAGE_DIR,
            persist_metadata=persist_metadata,
            created_by=created_by,
        )
    except FileValidationError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=str(exc),
        ) from exc


@app.get("/api/media/{file_id}")
def download(file_id: UUID):
    metadata = load_metadata(file_id)

    if metadata is None:
        raise HTTPException(status_code=404, detail="File not found")

    file_path = retrieve_file(metadata, STORAGE_DIR)

    if file_path is None:
        raise HTTPException(status_code=404, detail="File not found")

    return FileResponse(
        path=file_path,
        filename=metadata["original_filename"],
        media_type=metadata["content_type"],
    )


@app.get("/api/media/{file_id}/validation")
def validate_media_reference(file_id: UUID):
    metadata = load_metadata(file_id)

    if metadata is None or retrieve_file(metadata, STORAGE_DIR) is None:
        raise HTTPException(
            status_code=404,
            detail={"code": "MEDIA_NOT_FOUND", "message": "File not found"},
        )

    return {"id": str(file_id)}


@app.delete("/api/media/{file_id}", status_code=204)
def delete(
    file_id: UUID,
    authorization: str | None = Header(default=None),
):
    user_id = get_user_id(authorization)

    try:
        with closing(get_connection()) as connection:
            delete_file(
                file_id=file_id,
                user_id=user_id,
                load_file=lambda target_id: get_file_for_deletion(
                    connection, target_id
                ),
                mark_inactive=lambda target_id: mark_file_inactive(
                    connection, target_id
                ),
            )

            connection.commit()

    except MediaFileNotFoundError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    except MediaFileOwnershipError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc

    return Response(status_code=204)
