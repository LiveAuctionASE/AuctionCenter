from io import BytesIO
from uuid import uuid4

import pytest

from media_service import upload_file


def test_upload_removes_file_when_persistence_fails(tmp_path):
    def failing_repository(**metadata):
        raise RuntimeError("Database unavailable")

    with pytest.raises(RuntimeError, match="Database unavailable"):
        upload_file(
            stream=BytesIO(b"Hello LiveBid"),
            filename="sample.txt",
            content_type="text/plain",
            storage_dir=tmp_path,
            persist_metadata=failing_repository,
            created_by=uuid4(),
        )

    assert list(tmp_path.iterdir()) == []
