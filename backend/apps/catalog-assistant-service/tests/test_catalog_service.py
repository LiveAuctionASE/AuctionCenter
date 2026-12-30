import json
from unittest.mock import Mock, call

import pytest
from pydantic import ValidationError

from catalog_service import generate_draft
from llm_provider import LLMProvider
from prompts import SYSTEM_INSTRUCTIONS
from schemas import CatalogDraftRequest, CatalogDraftResponse


@pytest.fixture
def provider(valid_draft):
    mock_provider = Mock(spec=LLMProvider)
    mock_provider.generate.return_value = json.dumps(valid_draft)
    return mock_provider


def test_generate_draft_returns_valid_response(provider, valid_draft):
    request = CatalogDraftRequest(notes="oak chest, 19th c?")

    response = generate_draft(request, provider)

    assert response.model_dump() == valid_draft, "Generated draft was not preserved"


def test_generate_draft_passes_required_information_to_provider(provider):
    request = CatalogDraftRequest(notes="oak chest, 19th c?")

    generate_draft(request, provider)

    assert provider.generate.call_args_list == [
        call(
            notes=request.notes,
            system_instruction=SYSTEM_INSTRUCTIONS,
            response_schema=CatalogDraftResponse.model_json_schema(),
        )
    ], "Provider did not receive the expected notes, instructions, and schema"


@pytest.mark.parametrize(
    ("invalid_response", "expected_error"),
    [
        ("not valid JSON", "json_invalid"),
        ('{"title": "Oak Chest"}', "missing"),
    ],
    ids=["invalid-json", "incomplete-json"],
)
def test_generate_draft_rejects_invalid_response(
    provider,
    invalid_response,
    expected_error,
):
    provider.generate.return_value = invalid_response
    request = CatalogDraftRequest(notes="oak chest")

    with pytest.raises(ValidationError) as exc_info:
        generate_draft(request, provider)

    assert exc_info.value.errors()[0]["type"] == expected_error, (
        "Unexpected validation error for invalid provider response"
    )
