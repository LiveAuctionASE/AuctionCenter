from uuid import uuid4

from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


def test_upload_file(tmp_path, monkeypatch):
    user_id = uuid4()

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(main, "persist_metadata", lambda **metadata: None)
    monkeypatch.setattr(main, "get_user_id", lambda authorization: user_id)

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={"file": ("sample.txt", b"Hello LiveBid", "text/plain")},
    )

    assert response.status_code == 201, "File upload failed"

    data = response.json()

    assert data.get("filename") == "sample.txt", "Incorrect filename returned"
    assert data.get("id"), "Uploaded file ID is missing"

    saved_file = tmp_path / data["id"]

    assert saved_file.exists(), "Uploaded file was not saved"
    assert saved_file.read_bytes() == b"Hello LiveBid", "Incorrect saved file content"
