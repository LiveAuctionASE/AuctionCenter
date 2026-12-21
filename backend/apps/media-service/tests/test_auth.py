from uuid import uuid4

import jwt
import pytest
from fastapi import HTTPException

import main


def test_get_user_id_from_valid_token(monkeypatch):
    user_id = uuid4()
    secret = "test-secret-at-least-32-bytes-long"

    monkeypatch.setenv("JWT_ACCESS_SECRET", secret)

    token = jwt.encode(
        {
            "sub": str(user_id),
            "iss": "livebid-auth",
            "aud": "livebid-api",
        },
        secret,
        algorithm="HS256",
    )

    assert main.get_user_id(f"Bearer {token}") == user_id, (
        "Incorrect user ID extracted from valid token"
    )


def test_get_user_id_requires_authentication():
    with pytest.raises(HTTPException) as exc:
        main.get_user_id(None)

    assert exc.value.status_code == 401, "Missing authentication must return HTTP 401"


def test_get_user_id_rejects_invalid_token(monkeypatch):
    monkeypatch.setenv("JWT_ACCESS_SECRET", "test-secret-at-least-32-bytes-long")

    with pytest.raises(HTTPException) as exc:
        main.get_user_id("Bearer invalid-token")

    assert exc.value.status_code == 401, "Invalid token must return HTTP 401"


def test_get_user_id_rejects_invalid_user_id(monkeypatch):
    secret = "test-secret-at-least-32-bytes-long"

    monkeypatch.setenv("JWT_ACCESS_SECRET", secret)

    token = jwt.encode(
        {
            "sub": "not-a-uuid",
            "iss": "livebid-auth",
            "aud": "livebid-api",
        },
        secret,
        algorithm="HS256",
    )

    with pytest.raises(HTTPException) as exc:
        main.get_user_id(f"Bearer {token}")

    assert exc.value.status_code == 401, "Invalid user ID must return HTTP 401"
