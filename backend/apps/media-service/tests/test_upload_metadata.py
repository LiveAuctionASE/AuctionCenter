from contextlib import closing
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

import main
from database import get_connection
from migrate import migrate

client = TestClient(main.app)


def test_upload_saves_metadata(tmp_path, monkeypatch):
    migrate()

    user_id = uuid4()

    monkeypatch.setattr(main, "STORAGE_DIR", tmp_path)
    monkeypatch.setattr(
        main, "get_user_id", lambda authorization: user_id
    )

    content = b"Hello LiveBid"

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={"file": ("sample.txt", content, "text/plain")},
    )

    assert response.status_code == 201
    file_id = UUID(response.json()["id"])

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            try:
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

                assert row is not None
                assert tuple(row) == (
                    "sample.txt",
                    str(file_id),
                    "text/plain",
                    len(content),
                    "active",
                    user_id,
                )
            finally:
                connection.rollback()
                cursor.execute(
                    "DELETE FROM public.media_files WHERE id = %s",
                    (file_id,),
                )
                connection.commit()