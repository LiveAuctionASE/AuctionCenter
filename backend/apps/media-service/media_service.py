from shutil import copyfileobj
from uuid import uuid4

from media_validation import validate_image


def upload_file(
    stream,
    filename,
    content_type,
    storage_dir,
    persist_metadata,
    created_by,
):
    validate_image(stream, content_type)

    storage_dir.mkdir(parents=True, exist_ok=True)

    file_id = uuid4()
    file_path = storage_dir / str(file_id)
    created = False

    try:
        with file_path.open("xb") as buffer:
            created = True
            copyfileobj(stream, buffer)

        persist_metadata(
            file_id=file_id,
            original_filename=filename,
            storage_path=str(file_id),
            content_type=content_type,
            size_bytes=file_path.stat().st_size,
            created_by=created_by,
        )
    except Exception:
        if created:
            file_path.unlink(missing_ok=True)
        raise

    return {
        "id": str(file_id),
        "filename": filename,
    }


def retrieve_file(metadata, storage_dir):
    file_path = storage_dir / metadata["storage_path"]

    if not file_path.is_file():
        return None

    return file_path


class MediaFileNotFoundError(Exception):
    pass


class MediaFileOwnershipError(Exception):
    pass


def delete_file(file_id, user_id, load_file, mark_inactive):
    metadata = load_file(file_id)

    if metadata is None:
        raise MediaFileNotFoundError("File not found")

    if metadata["created_by"] != user_id:
        raise MediaFileOwnershipError("Only the file owner can delete it")

    mark_inactive(file_id)
