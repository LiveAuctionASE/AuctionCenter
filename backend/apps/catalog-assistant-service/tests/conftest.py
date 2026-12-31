import pytest


@pytest.fixture
def valid_draft():
    return {
        "title": "Oak Chest",
        "description": "An oak chest, possibly dating to the 19th century.",
        "conditionReport": "Replaced handles, worm holes on the back left, and missing key.",
        "missingDetails": ["Dimensions", "Confirmed date"],
    }
