from uuid import uuid4

from fastapi.testclient import TestClient

import main

client = TestClient(main.app)


def test_upload_file(tmp_path, monkeypatch):
    user_id = uuid4()

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(
        main, "persist_metadata", lambda **metadata: None
    )
    monkeypatch.setattr(
        main, "get_user_id", lambda authorization: user_id
    )

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={
            "file": ("sample.txt", b"Hello LiveBid", "text/plain")
        },
    )

    assert response.status_code == 201

    data = response.json()

    assert data["filename"] == "sample.txt"
    assert data["id"]

    saved_file = tmp_path / data["id"]

    assert saved_file.exists()
    assert saved_file.read_bytes() == b"Hello LiveBid"