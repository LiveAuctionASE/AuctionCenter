import os

import pg8000.dbapi
from dotenv import load_dotenv

load_dotenv()


def get_connection():
    return pg8000.dbapi.connect(
        host=os.environ["DB_HOST"],
        port=int(os.environ["DB_PORT"]),
        database=os.environ["DB_NAME"],
        user=os.environ["DB_USER"],
        password=os.environ["DB_PASSWORD"],
        timeout=5,
    )
