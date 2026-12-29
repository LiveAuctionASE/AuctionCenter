from contextlib import closing

from database import get_connection


def test_database_connection():
    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            cursor.execute("SELECT current_user, current_database()")

            row = cursor.fetchone()

            assert row is not None, "Database connection returned no result"

            assert tuple(row) == (
                "media_service_user",
                "auctioncenter_db",
            ), "Unexpected database user or database name"
