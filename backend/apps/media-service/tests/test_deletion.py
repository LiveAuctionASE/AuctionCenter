from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from uuid import uuid4

import jwt
import pytest
from fastapi.testclient import TestClient

import main
from database import get_connection
from media_repository import save_file_metadata


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)

    with TestClient(main.app) as test_client:
        yield test_client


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


@pytest.fixture
def stored_file(tmp_path, media_cleanup, create_image_bytes):
    file_id = uuid4()
    owner_id = uuid4()
    content = create_image_bytes("PNG")
    file_path = tmp_path / str(file_id)

    file_path.write_bytes(content)
    media_cleanup.append(file_id)

    with closing(get_connection()) as connection:
        save_file_metadata(
            connection,
            file_id=file_id,
            original_filename="sample.png",
            storage_path=str(file_id),
            content_type="image/png",
            size_bytes=len(content),
            created_by=owner_id,
        )
        connection.commit()

    return {
        "id": file_id,
        "owner_id": owner_id,
        "path": file_path,
        "content": content,
    }


def test_owner_can_soft_delete_file(client, stored_file, auth_headers):
    file_id = stored_file["id"]

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute(
                "SELECT uploaded_at FROM public.media_files WHERE id = %s",
                (file_id,),
            )
            row = cursor.fetchone()

    assert row is not None, "File metadata was not found before deletion"
    (uploaded_at_before,) = row

    response = client.delete(
        f"/api/media/{file_id}",
        headers=auth_headers(stored_file["owner_id"]),
    )

    assert response.status_code == 204, "File deletion failed"

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute(
                """
                SELECT original_filename, storage_path,
                       content_type, size_bytes, status, created_by,
                       uploaded_at
                FROM public.media_files
                WHERE id = %s
                """,
                (file_id,),
            )
            row = cursor.fetchone()

    assert row is not None, "File metadata was physically deleted"

    *metadata, uploaded_at_after = row

    assert tuple(metadata) == (
        "sample.png",
        str(file_id),
        "image/png",
        len(stored_file["content"]),
        "inactive",
        stored_file["owner_id"],
    ), "Deletion must only change the file status"

    assert uploaded_at_after == uploaded_at_before, (
        "Upload timestamp must remain unchanged after deletion"
    )

    assert stored_file["path"].is_file(), "Physical file was deleted"

    assert stored_file["path"].read_bytes() == stored_file["content"], (
        "Stored file content was modified"
    )


def test_repeated_deletion_returns_404(client, stored_file, auth_headers):
    file_id = stored_file["id"]
    headers = auth_headers(stored_file["owner_id"])

    first_response = client.delete(
        f"/api/media/{file_id}",
        headers=headers,
    )

    assert first_response.status_code == 204, "Initial deletion failed"

    second_response = client.delete(
        f"/api/media/{file_id}",
        headers=headers,
    )

    assert second_response.status_code == 404, "Repeated deletion must return HTTP 404"


def test_concurrent_deletion_returns_204_and_404(stored_file, auth_headers):
    file_id = stored_file["id"]
    headers = auth_headers(stored_file["owner_id"])

    def delete_file():
        with TestClient(main.app) as client:
            response = client.delete(
                f"/api/media/{file_id}",
                headers=headers,
            )
            return response.status_code

    with ThreadPoolExecutor(max_workers=2) as executor:
        first = executor.submit(delete_file)
        second = executor.submit(delete_file)

        statuses = sorted([first.result(), second.result()])

    assert statuses == [204, 404], "Concurrent deletion must succeed exactly once"


def test_inactive_file_cannot_be_retrieved(client, stored_file, auth_headers):
    file_id = stored_file["id"]

    deletion_response = client.delete(
        f"/api/media/{file_id}",
        headers=auth_headers(stored_file["owner_id"]),
    )

    assert deletion_response.status_code == 204, "File deletion failed"

    response = client.get(f"/api/media/{file_id}")

    assert response.status_code == 404, "Inactive files must not be retrievable"


def test_non_owner_cannot_delete_file(client, stored_file, auth_headers):
    file_id = stored_file["id"]

    response = client.delete(
        f"/api/media/{file_id}",
        headers=auth_headers(uuid4()),
    )

    assert response.status_code == 403, "Non-owner deletion must return HTTP 403"

    retrieval_response = client.get(f"/api/media/{file_id}")

    assert retrieval_response.status_code == 200, (
        "Unauthorized deletion must not deactivate the file"
    )


def test_delete_unknown_file_returns_404(client, migrated_database, auth_headers):
    response = client.delete(
        f"/api/media/{uuid4()}",
        headers=auth_headers(uuid4()),
    )

    assert response.status_code == 404, "Unknown file ID must return HTTP 404"


def test_delete_invalid_id_returns_422(client, auth_headers):
    response = client.delete(
        "/api/media/invalid-id",
        headers=auth_headers(uuid4()),
    )

    assert response.status_code == 422, "Invalid file ID must return HTTP 422"


@pytest.mark.usefixtures("auth_headers")
@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"Authorization": "Bearer invalid-token"},
    ],
    ids=["missing-token", "invalid-token"],
)
def test_unauthenticated_deletion_returns_401(client, headers):
    response = client.delete(
        f"/api/media/{uuid4()}",
        headers=headers,
    )

    assert response.status_code == 401, "Unauthenticated deletion must return HTTP 401"
