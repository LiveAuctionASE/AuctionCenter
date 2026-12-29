from io import BytesIO
from warnings import catch_warnings, simplefilter

from PIL import Image

MAX_FILE_SIZE = 5 * 1024 * 1024

ALLOWED_CONTENT_TYPES = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}


class FileValidationError(Exception):
    def __init__(self, status_code, detail):
        super().__init__(detail)
        self.status_code = status_code


def validate_image(stream, content_type):
    if content_type not in ALLOWED_CONTENT_TYPES:
        raise FileValidationError(415, "Unsupported file type")

    stream.seek(0)
    content = stream.read(MAX_FILE_SIZE + 1)
    stream.seek(0)

    if len(content) > MAX_FILE_SIZE:
        raise FileValidationError(413, "File exceeds 5 MB")

    try:
        with catch_warnings():
            simplefilter("error", Image.DecompressionBombWarning)

            with BytesIO(content) as buffer, Image.open(buffer) as image:
                if image.format != ALLOWED_CONTENT_TYPES[content_type]:
                    raise FileValidationError(
                        415, "Image format does not match content type"
                    )
                image.verify()

            with BytesIO(content) as buffer, Image.open(buffer) as image:
                image.load()

    except (
        OSError,
        ValueError,
        SyntaxError,
        Image.DecompressionBombError,
        Image.DecompressionBombWarning,
    ) as exc:
        raise FileValidationError(422, "Invalid or corrupted image") from exc
