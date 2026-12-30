import pytest
from pydantic import ValidationError

from schemas import CatalogDraftRequest, CatalogDraftResponse


def test_request_accepts_valid_notes():
    notes = "oak chest, 19th c?, replaced handles, worm holes back left, key missing"

    request = CatalogDraftRequest(notes=notes)

    assert request.model_dump() == {"notes": notes}, "Valid notes were not preserved"


@pytest.mark.parametrize(
    "payload",
    [
        {"notes": ""},
        {"notes": "   "},
        {},
        {"notes": 123},
    ],
    ids=[
        "empty-notes",
        "whitespace-only",
        "missing-notes",
        "invalid-type",
    ],
)
def test_request_rejects_invalid_notes(payload):
    with pytest.raises(ValidationError) as exc_info:
        CatalogDraftRequest(**payload)

    assert exc_info.value.errors()[0]["loc"] == ("notes",), (
        "Validation error must refer to the notes field"
    )


@pytest.fixture
def valid_draft():
    return {
        "title": "Oak Chest",
        "description": "An oak chest, possibly dating to the 19th century.",
        "conditionReport": "Replaced handles, worm holes on the back left, and missing key.",
        "missingDetails": ["Dimensions", "Confirmed date"],
    }


@pytest.mark.parametrize(
    "missing_details",
    [
        ["Dimensions", "Confirmed date"],
        [],
    ],
    ids=["with-missing-details", "without-missing-details"],
)
def test_response_accepts_valid_draft(valid_draft, missing_details):
    valid_draft["missingDetails"] = missing_details

    response = CatalogDraftResponse(**valid_draft)

    assert response.model_dump() == valid_draft, "Valid draft data was not preserved"


@pytest.mark.parametrize(
    "field",
    [
        "title",
        "description",
        "conditionReport",
        "missingDetails",
    ],
)
def test_response_rejects_missing_field(valid_draft, field):
    del valid_draft[field]

    with pytest.raises(ValidationError) as exc_info:
        CatalogDraftResponse(**valid_draft)

    assert exc_info.value.errors()[0]["loc"] == (field,), (
        f"Validation error must refer to missing field: {field}"
    )


@pytest.mark.parametrize(
    ("field", "invalid_value"),
    [
        ("title", 123),
        ("description", 123),
        ("conditionReport", 123),
        ("missingDetails", "Dimensions"),
        ("missingDetails", ["Dimensions", 123]),
    ],
    ids=[
        "invalid-title",
        "invalid-description",
        "invalid-condition-report",
        "invalid-missing-details",
        "invalid-list-item",
    ],
)
def test_response_rejects_invalid_field_type(valid_draft, field, invalid_value):
    valid_draft[field] = invalid_value

    with pytest.raises(ValidationError) as exc_info:
        CatalogDraftResponse(**valid_draft)

    assert exc_info.value.errors()[0]["loc"][0] == field, (
        f"Validation error must refer to invalid field: {field}"
    )
