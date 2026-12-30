import json
from unittest.mock import Mock, call

import pytest
from google import genai

from gemini_provider import GeminiProvider
from llm_provider import LLMProviderError
from prompts import SYSTEM_INSTRUCTIONS
from schemas import CatalogDraftResponse

MODEL_NAME = "gemini-3.5-flash-lite"


@pytest.fixture
def mock_client(valid_draft):
    client = Mock(spec=genai.Client)
    client.models.generate_content.return_value.text = json.dumps(valid_draft)
    return client


@pytest.fixture
def gemini_provider(mock_client):
    return GeminiProvider(client=mock_client, model=MODEL_NAME)


@pytest.fixture
def generation_args():
    return {
        "notes": "oak chest, 19th c?",
        "system_instruction": SYSTEM_INSTRUCTIONS,
        "response_schema": CatalogDraftResponse.model_json_schema(),
    }


def test_gemini_provider_returns_raw_response(
    gemini_provider,
    generation_args,
    valid_draft,
):
    response = gemini_provider.generate(**generation_args)

    assert response == json.dumps(valid_draft), "Gemini response text was not preserved"


def test_gemini_provider_sends_correct_configuration(
    gemini_provider,
    mock_client,
    generation_args,
):
    gemini_provider.generate(**generation_args)

    assert mock_client.models.generate_content.call_args_list == [
        call(
            model=MODEL_NAME,
            contents=generation_args["notes"],
            config={
                "system_instruction": generation_args["system_instruction"],
                "response_mime_type": "application/json",
                "response_json_schema": generation_args["response_schema"],
            },
        )
    ], "Gemini did not receive the expected request configuration"


@pytest.mark.parametrize(
    "empty_text",
    [None, ""],
    ids=["none-response", "empty-response"],
)
def test_gemini_provider_handles_empty_response(
    gemini_provider,
    mock_client,
    generation_args,
    empty_text,
):
    mock_client.models.generate_content.return_value.text = empty_text

    response = gemini_provider.generate(**generation_args)

    assert response == "", "Empty Gemini response was not handled correctly"


def test_gemini_provider_handles_connection_failure(
    gemini_provider,
    mock_client,
    generation_args,
):
    mock_client.models.generate_content.side_effect = TimeoutError(
        "Simulated connection timeout"
    )

    with pytest.raises(LLMProviderError) as exc_info:
        gemini_provider.generate(**generation_args)

    assert str(exc_info.value) == "LLM provider request failed", (
        "Provider failure was not converted to the expected error"
    )
