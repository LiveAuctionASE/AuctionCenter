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
