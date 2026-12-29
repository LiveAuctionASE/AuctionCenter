from contextlib import closing

from database import get_connection
from migrate import migrate


def test_media_files_migration():
    migrate()
    migrate()

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute("""
                SELECT column_name
                FROM information_schema.columns
                WHERE table_schema = 'public'
                  AND table_name = 'media_files'
            """)

            columns = {row[0] for row in cursor.fetchall()}

            assert columns == {
                "id",
                "original_filename",
                "storage_path",
                "content_type",
                "size_bytes",
                "uploaded_at",
                "status",
                "created_by",
            }, "Media files table has an incorrect schema"
