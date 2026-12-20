from contextlib import closing
from uuid import uuid4

from database import get_connection
from media_repository import save_file_metadata


def test_save_file_metadata(media_cleanup):
    file_id = uuid4()
    user_id = uuid4()

    media_cleanup.append(file_id)

    with closing(get_connection()) as connection:
        save_file_metadata(
            connection,
            file_id=file_id,
            original_filename="sample.txt",
            storage_path=str(file_id),
            content_type="text/plain",
            size_bytes=13,
            created_by=user_id,
        )
        connection.commit()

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

            assert row is not None
            assert tuple(row) == (
                "sample.txt",
                str(file_id),
                "text/plain",
                13,
                "active",
                user_id,
            )
