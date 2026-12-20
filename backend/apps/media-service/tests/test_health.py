from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health_check():
    response = client.get("/api/health")

    assert response.status_code == 200, "Health endpoint did not return HTTP 200"
    assert response.json() == {"status": "ok"}, "Incorrect health status"
