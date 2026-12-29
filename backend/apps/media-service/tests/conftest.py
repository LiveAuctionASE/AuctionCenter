from contextlib import closing
from io import BytesIO
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient
from PIL import Image

import main
from database import get_connection
from migrate import migrate


@pytest.fixture
def migrated_database():
    migrate()


@pytest.fixture
def media_cleanup(migrated_database):
    file_ids = []

    yield file_ids

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            for file_id in file_ids:
                cursor.execute(
                    "DELETE FROM public.media_files WHERE id = %s",
                    (file_id,),
                )
            connection.commit()


@pytest.fixture
def upload_context(tmp_path, monkeypatch):
    saved_metadata = []
    user_id = uuid4()

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(main, "get_user_id", lambda authorization: user_id)
    monkeypatch.setattr(
        main,
        "persist_metadata",
        lambda **metadata: saved_metadata.append(metadata),
    )

    with TestClient(main.app) as client:
        yield client, saved_metadata


@pytest.fixture
def create_image_bytes():
    def create(image_format):
        with BytesIO() as buffer:
            with Image.new("RGB", (10, 10)) as image:
                image.save(buffer, format=image_format)
            return buffer.getvalue()

    return create


@pytest.fixture
def auth_headers(monkeypatch):
    secret = "test-secret-at-least-32-bytes-long"

    monkeypatch.setenv("JWT_ACCESS_SECRET", secret)
    monkeypatch.setenv("JWT_ISSUER", "livebid-auth")
    monkeypatch.setenv("JWT_AUDIENCE", "livebid-api")

    def create_headers(user_id):
        token = jwt.encode(
            {
                "sub": str(user_id),
                "iss": "livebid-auth",
                "aud": "livebid-api",
            },
            secret,
            algorithm="HS256",
        )

        return {"Authorization": f"Bearer {token}"}

    return create_headers
