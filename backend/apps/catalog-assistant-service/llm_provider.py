from typing import Any, Protocol


class LLMProvider(Protocol):
    def generate(
        self,
        *,
        notes: str,
        system_instruction: str,
        response_schema: dict[str, Any],
    ) -> str: ...


class LLMProviderError(Exception):
    pass
