from pydantic import BaseModel, StrictStr, field_validator


class CatalogDraftRequest(BaseModel):
    notes: StrictStr

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Notes must not be empty")

        return value


class CatalogDraftResponse(BaseModel):
    title: StrictStr
    description: StrictStr
    conditionReport: StrictStr
    missingDetails: list[StrictStr]
