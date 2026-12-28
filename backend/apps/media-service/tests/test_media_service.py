from io import BytesIO
from uuid import uuid4

import pytest

from media_service import (
    MediaFileOwnershipError,
    delete_file,
    retrieve_file,
    upload_file,
)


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


def test_delete_file_allows_owner():
    file_id = uuid4()
    owner_id = uuid4()
    inactive_files = []

    delete_file(
        file_id=file_id,
        user_id=owner_id,
        load_file=lambda _: {"created_by": owner_id},
        mark_inactive=inactive_files.append,
    )

    assert inactive_files == [file_id], "Owner must be allowed to deactivate the file"


def test_delete_file_rejects_non_owner():
    file_id = uuid4()
    inactive_files = []

    with pytest.raises(
        MediaFileOwnershipError,
        match="Only the file owner can delete it",
    ):
        delete_file(
            file_id=file_id,
            user_id=uuid4(),
            load_file=lambda _: {"created_by": uuid4()},
            mark_inactive=inactive_files.append,
        )

    assert inactive_files == [], "Non-owner must not deactivate the file"
