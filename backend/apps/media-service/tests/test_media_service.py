from io import BytesIO
from uuid import uuid4

import pytest

from media_service import retrieve_file, upload_file


def test_upload_removes_file_when_persistence_fails(tmp_path, create_image_bytes):
    def failing_repository(**metadata):
        raise RuntimeError("Database unavailable")

    with BytesIO(create_image_bytes("PNG")) as stream:
        with pytest.raises(RuntimeError, match="Database unavailable"):
            upload_file(
                stream=stream,
                filename="sample.png",
                content_type="image/png",
                storage_dir=tmp_path,
                persist_metadata=failing_repository,
                created_by=uuid4(),
            )

    assert list(tmp_path.iterdir()) == [], (
        "File was not removed after persistence failure"
    )


def test_retrieve_file(tmp_path):
    file_path = tmp_path / "sample-id"
    file_path.write_bytes(b"Hello LiveBid")

    metadata = {
        "original_filename": "sample.txt",
        "storage_path": "sample-id",
        "content_type": "text/plain",
    }

    result = retrieve_file(metadata, tmp_path)

    assert result == file_path, "Incorrect path returned for existing file"


def test_retrieve_missing_file(tmp_path):
    metadata = {
        "original_filename": "sample.txt",
        "storage_path": "missing-id",
        "content_type": "text/plain",
    }

    assert retrieve_file(metadata, tmp_path) is None, "Missing file must return None"
