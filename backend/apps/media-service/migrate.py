from contextlib import closing
from pathlib import Path

from database import get_connection


def migrate():
    migration_file = (
        Path(__file__).resolve().parent
        / "migrations"
        / "001_create_media_files.sql"
    )

    sql = migration_file.read_text(encoding="utf-8")

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute(sql)
            connection.commit()

    print("Database migration completed successfully.")


if __name__ == "__main__":
    migrate()