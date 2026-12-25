from contextlib import closing
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

import main
from database import get_connection


def test_upload_saves_metadata(
    tmp_path, monkeypatch, media_cleanup, create_image_bytes
):
    user_id = uuid4()

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(main, "get_user_id", lambda authorization: user_id)

    original_persist_metadata = main.persist_metadata

    def persist_and_register(**metadata):
        media_cleanup.append(metadata["file_id"])
        return original_persist_metadata(**metadata)

    monkeypatch.setattr(main, "persist_metadata", persist_and_register)

    content = create_image_bytes("PNG")

    with TestClient(main.app) as client:
        response = client.post(
            "/api/media/upload",
            headers={"Authorization": "Bearer test-token"},
            files={"file": ("sample.png", content, "image/png")},
        )

    assert response.status_code == 201, "File upload failed"

    file_id = UUID(response.json()["id"])

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute(
                """
                SELECT original_filename, storage_path,
                       content_type, size_bytes, status, created_by
                FROM public.media_files
                WHERE id = %s
                """,
                (file_id,),
            )

            row = cursor.fetchone()

            assert row is not None, "Uploaded file metadata was not saved"

            assert tuple(row) == (
                "sample.png",
                str(file_id),
                "image/png",
                len(content),
                "active",
                user_id,
            ), "Uploaded file metadata does not match expected values"
