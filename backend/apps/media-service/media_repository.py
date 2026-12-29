from contextlib import closing


def find_active_file_for_user(connection, *, file_id, user_id):
    with closing(connection.cursor()) as cursor:
        cursor.execute(
            """
            SELECT id
            FROM public.media_files
            WHERE id = %s AND created_by = %s AND status = 'active'
            """,
            (file_id, user_id),
        )
        row = cursor.fetchone()
    return row[0] if row else None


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
