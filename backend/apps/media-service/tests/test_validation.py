from io import BytesIO

import pytest
from PIL import Image
from PIL.PngImagePlugin import PngInfo


@pytest.mark.parametrize(
    ("filename", "content", "content_type", "expected_status"),
    [
        ("sample.txt", b"Hello LiveBid", "text/plain", 415),
        ("fake.jpg", b"Not an image", "image/jpeg", 422),
    ],
    ids=["unsupported-type", "invalid-image"],
)
def test_upload_rejects_invalid_files(
    upload_context,
    tmp_path,
    filename,
    content,
    content_type,
    expected_status,
):
    client, saved_metadata = upload_context

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={"file": (filename, content, content_type)},
    )

    assert response.status_code == expected_status, (
        f"Expected HTTP {expected_status} for {filename}"
    )
    assert list(tmp_path.iterdir()) == [], "Rejected file was stored"
    assert saved_metadata == [], "Rejected file metadata was saved"


def create_png(pnginfo):
    with BytesIO() as buffer:
        with Image.new("RGB", (10, 10)) as image:
            image.save(buffer, format="PNG", pnginfo=pnginfo)
        return buffer.getvalue()


def create_png_with_size(size):
    info = PngInfo()
    info.add_text("padding", "")
    base_size = len(create_png(info))

    info = PngInfo()
    info.add_text("padding", "x" * (size - base_size))
    return create_png(info)


@pytest.mark.parametrize(
    ("size", "expected_status", "expected_count"),
    [
        (5 * 1024 * 1024, 201, 1),
        (5 * 1024 * 1024 + 1, 413, 0),
    ],
    ids=["maximum-size", "above-maximum-size"],
)
def test_upload_file_size(
    upload_context,
    tmp_path,
    size,
    expected_status,
    expected_count,
):
    client, saved_metadata = upload_context
    content = create_png_with_size(size)

    assert len(content) == size, "Incorrect test image size"

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={"file": ("sample.png", content, "image/png")},
    )

    assert response.status_code == expected_status, "Incorrect HTTP status"
    assert len(list(tmp_path.iterdir())) == expected_count, (
        "Incorrect number of stored files"
    )
    assert len(saved_metadata) == expected_count, "Incorrect number of metadata records"


def test_upload_rejects_mismatched_format(upload_context, tmp_path, create_image_bytes):
    client, saved_metadata = upload_context
    content = create_image_bytes("JPEG")

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={"file": ("sample.png", content, "image/png")},
    )

    assert response.status_code == 415, "Mismatched image format was accepted"
    assert list(tmp_path.iterdir()) == [], "Rejected file was stored"
    assert saved_metadata == [], "Rejected file metadata was saved"
