import pytest


@pytest.mark.parametrize(
    ("image_format", "filename", "content_type"),
    [
        ("JPEG", "sample.jpg", "image/jpeg"),
        ("PNG", "sample.png", "image/png"),
        ("WEBP", "sample.webp", "image/webp"),
    ],
    ids=["jpeg", "png", "webp"],
)
def test_upload_file(
    upload_context,
    tmp_path,
    create_image_bytes,
    image_format,
    filename,
    content_type,
):
    client, _ = upload_context
    content = create_image_bytes(image_format)

    response = client.post(
        "/api/media/upload",
        headers={"Authorization": "Bearer test-token"},
        files={"file": (filename, content, content_type)},
    )

    assert response.status_code == 201, "File upload failed"

    data = response.json()

    assert data.get("filename") == filename, "Incorrect filename returned"
    assert data.get("id"), "Uploaded file ID is missing"

    saved_file = tmp_path / data["id"]

    assert saved_file.exists(), "Uploaded file was not saved"
    assert saved_file.read_bytes() == content, "Original file content was changed"
