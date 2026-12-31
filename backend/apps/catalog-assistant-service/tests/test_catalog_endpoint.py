import json
from unittest.mock import MagicMock, Mock, call

import pytest
import requests
from fastapi.testclient import TestClient
from google import genai

from main import app

ENDPOINT = "/api/catalog/drafts"

ACCESS_TOKEN = "test-access-token-123456789"
USERS_SERVICE_URL = "http://users-service:3001"
INTERNAL_TOKEN = "test-internal-token"


@pytest.fixture
def users_response(monkeypatch):
    response = Mock(spec=requests.Response)
    response.status_code = 201
    response.json.return_value = {
        "user": {
            "id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            "name": "Test Cataloguer",
            "email": "cataloguer@example.test",
            "roles": ["cataloguer"],
            "status": "active",
        },
        "sessionId": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    }

    monkeypatch.setattr(requests, "post", Mock(return_value=response))
    monkeypatch.setenv("USERS_SERVICE_URL", USERS_SERVICE_URL)
    monkeypatch.setenv("INTERNAL_SERVICE_TOKEN", INTERNAL_TOKEN)
    monkeypatch.setenv("USERS_SERVICE_TIMEOUT_MS", "5000")

    return response


@pytest.fixture
def sdk_client(monkeypatch, valid_draft):
    mock_client = MagicMock(spec=genai.Client)
    mock_client.__enter__.return_value = mock_client
    mock_client.__exit__.return_value = False

    mock_client.models.generate_content.return_value.text = json.dumps(valid_draft)

    monkeypatch.setattr(genai, "Client", Mock(return_value=mock_client))
    monkeypatch.setenv("GEMINI_API_KEY", "test-api-key")
    monkeypatch.setenv("GEMINI_MODEL", "gemini-3.5-flash-lite")

    return mock_client


@pytest.fixture
def client(sdk_client, users_response):
    with TestClient(
        app,
        headers={"Authorization": f"Bearer {ACCESS_TOKEN}"},
    ) as test_client:
        yield test_client


def test_catalog_endpoint_returns_valid_draft(client, valid_draft):
    response = client.post(
        ENDPOINT,
        json={"notes": "oak chest, 19th c?"},
    )

    assert response.status_code == 200, "Expected HTTP 200"
    assert response.json() == valid_draft, "Incorrect catalog draft"


def test_catalog_endpoint_rejects_empty_notes(client, sdk_client):
    response = client.post(
        ENDPOINT,
        json={"notes": ""},
    )

    assert response.status_code == 422, "Empty notes must be rejected"
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called for invalid input"
    )


def test_catalog_endpoint_handles_invalid_llm_response(client, sdk_client):
    sdk_client.models.generate_content.return_value.text = "not valid JSON"

    response = client.post(
        ENDPOINT,
        json={"notes": "oak chest"},
    )

    assert response.status_code == 502, "Expected HTTP 502"
    assert response.json() == {"detail": "Invalid LLM response"}, (
        "Incorrect error response"
    )


def test_catalog_endpoint_handles_provider_failure(client, sdk_client):
    sdk_client.models.generate_content.side_effect = ConnectionError(
        "Connection failed"
    )

    response = client.post(
        ENDPOINT,
        json={"notes": "oak chest"},
    )

    assert response.status_code == 503, "Expected HTTP 503"
    assert response.json() == {"detail": "LLM provider unavailable"}, (
        "Incorrect error response"
    )


def test_catalog_endpoint_handles_missing_api_key(client, monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    response = client.post(
        ENDPOINT,
        json={"notes": "oak chest"},
    )

    assert response.status_code == 503, "Missing API key must return HTTP 503"
    assert genai.Client.call_count == 0, (
        "Gemini Client must not be created without an API key"
    )


def test_catalog_endpoint_handles_client_initialization_failure(client):
    genai.Client.side_effect = RuntimeError("Client initialization failed")

    response = client.post(
        ENDPOINT,
        json={"notes": "oak chest"},
    )

    assert response.status_code == 503, "Expected HTTP 503"
    assert response.json() == {"detail": "LLM provider unavailable"}, (
        "Incorrect error response"
    )


def test_catalog_endpoint_validates_user_session(client):
    client.post(ENDPOINT, json={"notes": "oak chest"})

    assert requests.post.call_args_list == [
        call(
            f"{USERS_SERVICE_URL}/api/v1/internal/sessions/validate",
            json={"accessToken": ACCESS_TOKEN},
            headers={"x-internal-service-token": INTERNAL_TOKEN},
            timeout=5.0,
            allow_redirects=False,
        )
    ], "User session was not validated correctly"


def test_catalog_endpoint_rejects_missing_token(client, sdk_client):
    client.headers.pop("Authorization")

    response = client.post(ENDPOINT, json={"notes": "oak chest"})

    assert response.status_code == 401, "Authentication must be required"
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called for unauthenticated users"
    )


def test_catalog_endpoint_rejects_invalid_auth_header(client, sdk_client):
    response = client.post(
        ENDPOINT,
        json={"notes": "oak chest"},
        headers={"Authorization": "Basic invalid"},
    )

    assert response.status_code == 401, "Invalid authentication must be rejected"
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called with invalid authentication"
    )


@pytest.mark.parametrize(
    ("upstream_status", "error_code", "expected_status"),
    [
        (401, "SESSION_REVOKED", 401),
        (401, "INTERNAL_UNAUTHORIZED", 503),
        (500, "AUTH_SERVICE_UNAVAILABLE", 503),
        (422, "INVALID_INPUT", 401),
    ],
    ids=[
        "invalid-session",
        "invalid-internal-credentials",
        "users-service-error",
        "invalid-token-input",
    ],
)
def test_catalog_endpoint_handles_session_validation_failure(
    client,
    sdk_client,
    users_response,
    upstream_status,
    error_code,
    expected_status,
):
    users_response.status_code = upstream_status
    users_response.json.return_value = {"code": error_code}

    response = client.post(ENDPOINT, json={"notes": "oak chest"})

    assert response.status_code == expected_status, (
        "Incorrect session validation error status"
    )
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called when session validation fails"
    )


@pytest.mark.parametrize("role", ["bidder", "auction-manager", "admin"])
def test_catalog_endpoint_rejects_unauthorized_role(
    client,
    sdk_client,
    users_response,
    role,
):
    users_response.json.return_value["user"]["roles"] = [role]

    response = client.post(ENDPOINT, json={"notes": "oak chest"})

    assert response.status_code == 403, f"Role {role} must be rejected"
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called for unauthorized users"
    )


def test_catalog_endpoint_handles_users_service_timeout(client, sdk_client):
    requests.post.side_effect = requests.Timeout("Connection timed out")

    response = client.post(ENDPOINT, json={"notes": "oak chest"})

    assert response.status_code == 503, "Expected HTTP 503"
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called when Users Service is unavailable"
    )


@pytest.mark.parametrize(
    "invalid_response",
    [
        {"unexpected": "response"},
        {
            "user": {
                "status": "active",
                "roles": "cataloguer",
            }
        },
    ],
    ids=["missing-user", "invalid-roles-type"],
)
def test_catalog_endpoint_handles_invalid_users_response(
    client,
    sdk_client,
    users_response,
    invalid_response,
):
    users_response.json.return_value = invalid_response

    response = client.post(ENDPOINT, json={"notes": "oak chest"})

    assert response.status_code == 503, "Invalid Users response must be rejected"
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called before successful authorization"
    )


def test_catalog_endpoint_handles_missing_internal_token(
    client,
    sdk_client,
    monkeypatch,
):
    monkeypatch.delenv("INTERNAL_SERVICE_TOKEN", raising=False)

    response = client.post(ENDPOINT, json={"notes": "oak chest"})

    assert response.status_code == 503, "Missing internal token must be handled"
    assert requests.post.call_count == 0, (
        "Users Service must not be called without internal credentials"
    )
    assert sdk_client.models.generate_content.call_count == 0, (
        "Gemini must not be called without successful authorization"
    )
