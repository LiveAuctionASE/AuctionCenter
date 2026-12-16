from contextlib import closing
from uuid import uuid4

from database import get_connection
from migrate import migrate


def test_save_file_metadata():
    from media_repository import save_file_metadata

    migrate()

    file_id = uuid4()
    user_id = uuid4()

    with closing(get_connection()) as connection:
        try:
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
        finally:
            with closing(connection.cursor()) as cursor:
                cursor.execute(
                    "DELETE FROM public.media_files WHERE id = %s",
                    (file_id,),
                )
                connection.commit()
