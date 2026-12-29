from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

import main


@pytest.fixture
def client():
    with TestClient(main.app) as test_client:
        yield test_client


def test_retrieve_file(tmp_path, monkeypatch, client):
    file_id = uuid4()
    content = b"Hello LiveBid"

    (tmp_path / str(file_id)).write_bytes(content)

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(
        main,
        "load_metadata",
        lambda file_id: {
            "original_filename": "sample.txt",
            "storage_path": str(file_id),
            "content_type": "text/plain",
        },
    )

    response = client.get(f"/api/media/{file_id}")

    assert response.status_code == 200, "Expected successful file retrieval"
    assert response.content == content, "Retrieved file content is incorrect"
    assert response.headers["content-type"].startswith("text/plain"), (
        "Incorrect content type"
    )
    assert "sample.txt" in response.headers["content-disposition"], (
        "Original filename is missing"
    )


def test_file_lifecycle(
    tmp_path, monkeypatch, media_cleanup, create_image_bytes, client, auth_headers
):
    user_id = uuid4()
    content = create_image_bytes("PNG")
    headers = auth_headers(user_id)

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)

    original_persist_metadata = main.persist_metadata

    def persist_and_register(**metadata):
        media_cleanup.append(metadata["file_id"])
        return original_persist_metadata(**metadata)

    monkeypatch.setattr(main, "persist_metadata", persist_and_register)

    upload_response = client.post(
        "/api/media/upload",
        headers=headers,
        files={"file": ("sample.png", content, "image/png")},
    )

    assert upload_response.status_code == 201, "File upload failed"

    file_id = upload_response.json()["id"]

    retrieval_response = client.get(f"/api/media/{file_id}")

    assert retrieval_response.status_code == 200, "File retrieval failed"
    assert retrieval_response.content == content, "Retrieved file content is incorrect"

    deletion_response = client.delete(
        f"/api/media/{file_id}",
        headers=headers,
    )

    assert deletion_response.status_code == 204, "File deletion failed"

    inactive_response = client.get(f"/api/media/{file_id}")

    assert inactive_response.status_code == 404, (
        "Inactive files must not be retrievable"
    )


def test_retrieve_unknown_file_returns_404(migrated_database, client):
    response = client.get(f"/api/media/{uuid4()}")

    assert response.status_code == 404, "Unknown file ID must return HTTP 404"


def test_retrieve_invalid_id_returns_422(client):
    response = client.get("/api/media/invalid-id")

    assert response.status_code == 422, "Invalid file ID must return HTTP 422"


def test_retrieve_missing_file_returns_404(tmp_path, monkeypatch, client):
    file_id = uuid4()

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(
        main,
        "load_metadata",
        lambda _: {
            "original_filename": "sample.txt",
            "storage_path": str(file_id),
            "content_type": "text/plain",
        },
    )

    response = client.get(f"/api/media/{file_id}")

    assert response.status_code == 404, (
        "Missing file in local storage must return HTTP 404"
    )


def test_validate_media_reference_returns_json_for_existing_file(
    tmp_path, monkeypatch, client
):
    file_id = uuid4()
    (tmp_path / str(file_id)).write_bytes(b"media bytes")
    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(
        main,
        "load_metadata",
        lambda _: {
            "original_filename": "sample.png",
            "storage_path": str(file_id),
            "content_type": "image/png",
        },
    )

    response = client.get(f"/api/media/{file_id}/validation")

    assert response.status_code == 200, "Expected a successful validation response"
    assert response.json() == {"id": str(file_id)}, "Incorrect validation payload"


def test_validate_unknown_media_returns_a_structured_404(monkeypatch, client):
    file_id = uuid4()
    monkeypatch.setattr(main, "load_metadata", lambda _: None)

    response = client.get(f"/api/media/{file_id}/validation")

    assert response.status_code == 404, "Unknown media must return HTTP 404"
    assert response.json()["detail"]["code"] == "MEDIA_NOT_FOUND", (
        "Unknown media must use the documented validation error"
    )
