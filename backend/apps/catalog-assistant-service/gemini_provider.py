from typing import Any

from google import genai

from llm_provider import LLMProviderError


class GeminiProvider:
    def __init__(self, client: genai.Client, model: str):
        self.client = client
        self.model = model

    def generate(
        self,
        *,
        notes: str,
        system_instruction: str,
        response_schema: dict[str, Any],
    ) -> str:

        try:
            response = self.client.models.generate_content(
                model=self.model,
                contents=notes,
                config={
                    "system_instruction": system_instruction,
                    "response_mime_type": "application/json",
                    "response_json_schema": response_schema,
                },
            )

            return response.text or ""

        except Exception as exc:
            raise LLMProviderError("LLM provider request failed") from exc
