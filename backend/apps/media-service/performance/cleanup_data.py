import os
from contextlib import closing
from uuid import UUID

from database import get_connection
from main import STORAGE_DIR


def main():
    owner_id = UUID(os.environ["PERF_OWNER_ID"])
    file_ids = {UUID(value) for value in os.environ["FILE_IDS"].split(",")}

    expected_names = {
        "performance-480x360.jpg",
        "performance-640x480.jpg",
        "performance-800x600.jpg",
        "performance-1024x768.jpg",
        "performance-1280x960.jpg",
    }

    if len(file_ids) != 5:
        raise RuntimeError("Exactly five test file IDs are required")

    paths = []

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute(
                """
                SELECT id, original_filename, storage_path, size_bytes
                FROM public.media_files
                WHERE created_by = %s
                FOR UPDATE
                """,
                (owner_id,),
            )
            rows = cursor.fetchall()

            if {row[0] for row in rows} != file_ids:
                raise RuntimeError("Unexpected file IDs")

            if {row[1] for row in rows} != expected_names:
                raise RuntimeError("Unexpected filenames")

            for file_id, _, storage_path, size in rows:
                path = STORAGE_DIR / str(file_id)

                if (
                    storage_path != str(file_id)
                    or path.is_symlink()
                    or not path.is_file()
                    or path.stat().st_size != size
                ):
                    raise RuntimeError(f"Unexpected stored file: {file_id}")

                paths.append(path)

            for file_id in file_ids:
                cursor.execute(
                    """
                    DELETE FROM public.media_files
                    WHERE id = %s AND created_by = %s
                    """,
                    (file_id, owner_id),
                )

                if cursor.rowcount != 1:
                    raise RuntimeError(f"Deletion failed: {file_id}")

        connection.commit()

    for path in paths:
        path.unlink()
        print(f"Removed: {path.name}")

    print("Performance test data cleanup completed")


if __name__ == "__main__":
    main()
