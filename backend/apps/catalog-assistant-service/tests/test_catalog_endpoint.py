import json
from unittest.mock import MagicMock, Mock

import pytest
from fastapi.testclient import TestClient
from google import genai

from main import app

ENDPOINT = "/api/catalog/drafts"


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
def client(sdk_client):
    with TestClient(app) as test_client:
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
