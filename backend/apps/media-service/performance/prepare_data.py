import json
import os
from io import BytesIO
from random import Random
from uuid import uuid4

import httpx
import jwt
from PIL import Image


def main():
    owner_id = str(uuid4())
    rng = Random(42)

    token = jwt.encode(
        {
            "sub": owner_id,
            "iss": os.getenv("JWT_ISSUER", "livebid-auth"),
            "aud": os.getenv("JWT_AUDIENCE", "livebid-api"),
        },
        os.environ["JWT_ACCESS_SECRET"],
        algorithm="HS256",
    )

    headers = {"Authorization": f"Bearer {token}"}

    sizes = [
        (480, 360),
        (640, 480),
        (800, 600),
        (1024, 768),
        (1280, 960),
    ]

    with httpx.Client(
        base_url="http://localhost:3002",
        timeout=30,
    ) as client:
        for width, height in sizes:
            pixels = rng.randbytes(width * height * 3)

            with Image.frombytes("RGB", (width, height), pixels) as image:
                with BytesIO() as buffer:
                    image.save(buffer, format="JPEG", quality=85)
                    content = buffer.getvalue()

            filename = f"performance-{width}x{height}.jpg"

            response = client.post(
                "/api/media/upload",
                headers=headers,
                files={"file": (filename, content, "image/jpeg")},
            )

            response.raise_for_status()

            print(
                json.dumps(
                    {
                        "id": response.json()["id"],
                        "filename": filename,
                        "size_bytes": len(content),
                        "owner_id": owner_id,
                    }
                ),
                flush=True,
            )


if __name__ == "__main__":
    main()
