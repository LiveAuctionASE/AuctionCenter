from fastapi.testclient import TestClient

from main import app


def test_database_health_connected():
    with TestClient(app) as client:
        response = client.get("/api/health/database")

    assert response.status_code == 200, "Database health check failed"
    assert response.json() == {
        "status": "connected",
        "database": {
            "current_user": "media_service_user",
            "current_database": "auctioncenter_db",
            "current_schema": "public",
        },
    }, "Incorrect database connection information"
