from contextlib import closing
from pathlib import Path

from database import get_connection


def migrate():
    migrations_dir = Path(__file__).resolve().parent / "migrations"
    migration_files = sorted(migrations_dir.glob("*.sql"))

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            for migration_file in migration_files:
                sql = migration_file.read_text(encoding="utf-8")
                cursor.execute(sql)

            connection.commit()

    print("Database migration completed successfully.")


if __name__ == "__main__":
    migrate()
