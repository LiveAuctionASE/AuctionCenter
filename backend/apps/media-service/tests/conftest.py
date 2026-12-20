from contextlib import closing

import pytest

from database import get_connection
from migrate import migrate


@pytest.fixture
def migrated_database():
    migrate()


@pytest.fixture
def media_cleanup(migrated_database):
    file_ids = []

    yield file_ids

    with closing(get_connection()) as connection:
        with closing(connection.cursor()) as cursor:
            for file_id in file_ids:
                cursor.execute(
                    "DELETE FROM public.media_files WHERE id = %s",
                    (file_id,),
                )
            connection.commit()
