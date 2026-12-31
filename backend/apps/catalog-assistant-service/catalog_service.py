from llm_provider import LLMProvider
from prompts import SYSTEM_INSTRUCTIONS
from schemas import CatalogDraftRequest, CatalogDraftResponse


def generate_draft(
    request: CatalogDraftRequest,
    provider: LLMProvider,
) -> CatalogDraftResponse:

    raw_response = provider.generate(
        notes=request.notes,
        system_instruction=SYSTEM_INSTRUCTIONS,
        response_schema=CatalogDraftResponse.model_json_schema(),
    )

    return CatalogDraftResponse.model_validate_json(raw_response)
