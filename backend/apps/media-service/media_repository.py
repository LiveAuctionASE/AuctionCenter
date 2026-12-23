from contextlib import closing


def save_file_metadata(
    connection,
    *,
    file_id,
    original_filename,
    storage_path,
    content_type,
    size_bytes,
    created_by,
):
    with closing(connection.cursor()) as cursor:
        cursor.execute(
            """
            INSERT INTO public.media_files (
                id,
                original_filename,
                storage_path,
                content_type,
                size_bytes,
                created_by
            )
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                file_id,
                original_filename,
                storage_path,
                content_type,
                size_bytes,
                created_by,
            ),
        )


def get_file_metadata(connection, file_id):
    with closing(connection.cursor()) as cursor:
        cursor.execute(
            """
            SELECT original_filename, storage_path, content_type
            FROM public.media_files
            WHERE id = %s AND status = 'active'
            """,
            (file_id,),
        )

        row = cursor.fetchone()

        if row is None:
            return None

        return {
            "original_filename": row[0],
            "storage_path": row[1],
            "content_type": row[2],
        }
