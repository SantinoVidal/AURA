from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app, base_url="http://localhost")


def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.headers["cache-control"] == "no-store"


def test_translation():
    payload = {
        "company_name": "Northwind",
        "industry": "Retail",
        "challenge": "Sales are rising but gross margin has declined in recent quarters.",
        "desired_outcome": "Understand the drivers and identify actions to improve margin."
    }
    response = client.post("/api/v1/translation", json=payload)
    assert response.status_code == 200
    assert response.json()["approval_required"] is True
    assert len(response.json()["requirements"]) >= 1


def test_translation_rejects_whitespace_only_fields():
    payload = {
        "company_name": "   ",
        "industry": "Retail",
        "challenge": "Sales are rising but gross margin has declined in recent quarters.",
        "desired_outcome": "Understand the drivers and identify actions to improve margin."
    }
    assert client.post("/api/v1/translation", json=payload).status_code == 422


def test_csv_profile_accepts_valid_csv():
    from io import BytesIO
    response = client.post(
        "/api/v1/data/profile",
        files={"file": ("sample.csv", BytesIO(b"name,amount\nAna,10\nLuis,20\n"), "text/csv")}
    )
    assert response.status_code == 200
    body = response.json()
    assert body["rows"] == 2
    assert body["columns"] == 2


def test_csv_profile_rejects_duplicate_headers():
    from io import BytesIO
    response = client.post(
        "/api/v1/data/profile",
        files={"file": ("sample.csv", BytesIO(b"name,name\nAna,10\n"), "text/csv")}
    )
    assert response.status_code == 400


def test_cors_rejects_unlisted_origin():
    response = client.options(
        "/api/v1/translation",
        headers={
            "Origin": "https://attacker.example",
            "Access-Control-Request-Method": "POST"
        }
    )
    assert "access-control-allow-origin" not in response.headers
