import os
from typing import Annotated

import requests
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

bearer_scheme = HTTPBearer(auto_error=False)


def _authentication_required() -> HTTPException:
    return HTTPException(
        status_code=401,
        detail="Authentication is required",
        headers={"WWW-Authenticate": "Bearer"},
    )


def _auth_service_unavailable() -> HTTPException:
    return HTTPException(
        status_code=503,
        detail="Authentication service is unavailable",
    )


def require_cataloguer(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
) -> None:
    if credentials is None or not credentials.credentials.strip():
        raise _authentication_required()

    access_token = credentials.credentials.strip()

    users_service_url = os.getenv(
        "USERS_SERVICE_URL",
        "http://127.0.0.1:3001",
    ).rstrip("/")

    internal_token = os.getenv("INTERNAL_SERVICE_TOKEN")

    if not internal_token or not internal_token.strip():
        raise _auth_service_unavailable()

    try:
        timeout = int(os.getenv("USERS_SERVICE_TIMEOUT_MS", "5000")) / 1000

        if timeout <= 0:
            raise ValueError("Invalid timeout")

        response = requests.post(
            f"{users_service_url}/api/v1/internal/sessions/validate",
            json={"accessToken": access_token},
            headers={"x-internal-service-token": internal_token},
            timeout=timeout,
            allow_redirects=False,
        )

    except (requests.RequestException, ValueError) as exc:
        raise _auth_service_unavailable() from exc

    if response.status_code == 422:
        raise _authentication_required()

    if response.status_code not in (200, 201, 401):
        raise _auth_service_unavailable()

    try:
        data = response.json()
    except ValueError as exc:
        raise _auth_service_unavailable() from exc

    if not isinstance(data, dict):
        raise _auth_service_unavailable()

    if response.status_code == 401:
        if data.get("code") == "INTERNAL_UNAUTHORIZED":
            raise _auth_service_unavailable()

        raise _authentication_required()

    user = data.get("user")

    if not isinstance(user, dict):
        raise _auth_service_unavailable()

    if user.get("status") == "disabled":
        raise _authentication_required()

    if user.get("status") != "active":
        raise _auth_service_unavailable()

    roles = user.get("roles")

    if not isinstance(roles, list) or not all(isinstance(role, str) for role in roles):
        raise _auth_service_unavailable()

    if "cataloguer" not in roles:
        raise HTTPException(
            status_code=403,
            detail="Cataloguer role is required",
        )
