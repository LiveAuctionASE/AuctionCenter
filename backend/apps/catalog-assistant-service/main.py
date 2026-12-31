import os

from fastapi import Depends, FastAPI, HTTPException
from google import genai
from pydantic import ValidationError

from auth import require_cataloguer
from catalog_service import generate_draft
from gemini_provider import GeminiProvider
from llm_provider import LLMProviderError
from schemas import CatalogDraftRequest, CatalogDraftResponse

app = FastAPI(title="Catalog Assistant Service")


@app.get("/api/health")
def health_check():
    return {"status": "ok"}


@app.post(
    "/api/catalog/drafts",
    response_model=CatalogDraftResponse,
    dependencies=[Depends(require_cataloguer)],
)
def create_catalog_draft(
    request: CatalogDraftRequest,
) -> CatalogDraftResponse:
    api_key = os.getenv("GEMINI_API_KEY")
    model = os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite"

    if not api_key or not api_key.strip():
        raise HTTPException(
            status_code=503,
            detail="LLM provider unavailable",
        )

    try:
        sdk_client = genai.Client(api_key=api_key)
    except Exception as exc:
        raise HTTPException(
            status_code=503,
            detail="LLM provider unavailable",
        ) from exc

    try:
        with sdk_client as client:
            provider = GeminiProvider(client=client, model=model)
            return generate_draft(request, provider)

    except ValidationError as exc:
        raise HTTPException(
            status_code=502,
            detail="Invalid LLM response",
        ) from exc

    except LLMProviderError as exc:
        raise HTTPException(
            status_code=503,
            detail="LLM provider unavailable",
        ) from exc
